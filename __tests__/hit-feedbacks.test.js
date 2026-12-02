'use strict';

/**
 * __tests__/hit-feedbacks.test.js
 *
 * The options of the how-a-hit-is-shown Trait beside the floating points
 * popup: the bonus tally in the HUD, the burst and score pulse, and the popup
 * and tally together. Each option's code is called directly.
 */

const fs   = require('fs');
const path = require('path');

const { BALL_SIZE, BONUS_TARGET_MODULES, makeGame } = require('../game-logic');
const core    = require('../lib/bonus-targets');
const popup   = require('../lib/hit-feedbacks/floating-points-popup');
const tally   = require('../lib/hit-feedbacks/bonus-tally-in-the-hud');
const burst   = require('../lib/hit-feedbacks/burst-and-score-pulse');
const together = require('../lib/hit-feedbacks/popup-and-tally-together');
const { howAHitIsShown } = require('../lib/how-a-hit-is-shown');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

function recorder() {
  const calls = [];
  const ctx = new Proxy({}, {
    get: (t, k) => {
      if (k === 'calls') return calls;
      if (typeof k !== 'string') return undefined;
      return (...a) => calls.push([k, ...a]);
    },
    set: (t, k, v) => { calls.push(['set:' + k, v]); return true; },
  });
  return ctx;
}

function ballAt(cx, cy, vx, vy) {
  return {
    x: cx - BALL_SIZE / 2, y: cy - BALL_SIZE / 2,
    speed: Math.hypot(vx, vy), angle: Math.atan2(vy, vx), vx, vy, w: BALL_SIZE, h: BALL_SIZE,
  };
}

function emptyConfig() {
  return { kinds: [], feedback: null };
}

describe('how-a-hit-is-shown options', () => {
  test.each([
    ['floating-points-popup', popup],
    ['bonus-tally-in-the-hud', tally],
    ['burst-and-score-pulse', burst],
    ['popup-and-tally-together', together],
  ])('%s chooses itself and does not mutate the config', (value, mod) => {
    const config = emptyConfig();
    expect(mod.applyTo(config).feedback).toBe(value);
    expect(config.feedback).toBeNull();
  });

  test('the dispatch defaults to the floating points popup', () => {
    expect(howAHitIsShown(emptyConfig(), {})).toEqual(popup.applyTo(emptyConfig()));
  });
});

describe('bonus tally in the HUD', () => {
  test('a hit leaves a short-lived entry that is dropped after FLASH_S', () => {
    let popups = [tally.makePopup(10, 10, 3, 'pickup')];
    popups = tally.tick(popups, tally.FLASH_S - 0.1);
    expect(popups).toHaveLength(1);
    popups = tally.tick(popups, 0.2);
    expect(popups).toHaveLength(0);
  });

  test('the tally flashes its colour after a hit and rests afterwards', () => {
    expect(tally.tallyColour([])).toBe(tally.BASE_COLOUR);
    const popups = [tally.makePopup(10, 10, 3, 'pickup')];
    expect(tally.tallyColour(popups)).toBe(tally.FLASH_COLOUR);
    expect(tally.flashLevel(popups)).toBe(1);
    tally.tick(popups, 0.3);
    expect(tally.flashLevel(popups)).toBeGreaterThan(0);
    expect(tally.flashLevel(popups)).toBeLessThan(1);
    expect(tally.flashLevel([])).toBe(0);
  });

  test('draws "Bonus: N" with the flash colour, and nothing at the hit', () => {
    const ctx = recorder();
    tally.drawTally(ctx, [tally.makePopup(10, 10, 3, 'pickup')], 7, 240, 34);
    expect(ctx.calls).toContainEqual(['fillText', 'Bonus: 7', 240, 34]);
    expect(ctx.calls).toContainEqual(['set:fillStyle', tally.FLASH_COLOUR]);
    const quiet = recorder();
    tally.draw(quiet, [tally.makePopup(10, 10, 3, 'pickup')], {});
    expect(quiet.calls).toEqual([]);
  });

  test('a hit resolved by the core adds to the bonus and starts the flash', () => {
    const game = makeGame();
    game.targets = [core.makeTarget('pickup', 400, 300, 12)];
    core.resolveHits(game, ballAt(400, 300, 300, 0), BONUS_TARGET_MODULES, tally);
    expect(game.bonusScore).toBe(3);
    expect(game.popups).toHaveLength(1);
    expect(tally.flashLevel(game.popups)).toBe(1);
  });
});

describe('burst and score pulse', () => {
  test('a hit makes a ring of particles that spread and fade', () => {
    const b = burst.makePopup(200, 150, 3, 'pickup');
    expect(b.particles).toHaveLength(burst.PARTICLES);
    const start = burst.particleAt(b, b.particles[0]);
    expect(start).toEqual({ x: 200, y: 150, alpha: 1 });
    b.age = b.life / 2;
    const mid = burst.particleAt(b, b.particles[0]);
    expect(mid.x).toBeGreaterThan(200);
    expect(mid.alpha).toBeCloseTo(0.5);
  });

  test('bursts are dropped when their life is over', () => {
    const popups = [burst.makePopup(1, 1, 1, 'bumper')];
    expect(burst.tick(popups, burst.BURST_S - 0.1)).toHaveLength(1);
    expect(burst.tick(popups, 0.2)).toHaveLength(0);
  });

  test('the score scales up while pulsing and is back to 1 afterwards', () => {
    expect(burst.scoreScale([])).toBe(1);
    const popups = [burst.makePopup(1, 1, 1, 'bumper')];
    popups[0].age = burst.PULSE_S / 2;
    expect(burst.scoreScale(popups)).toBeGreaterThan(1.5);
    popups[0].age = burst.PULSE_S + 0.01;
    expect(burst.scoreScale(popups)).toBe(1);
    expect(burst.isPulsing(popups)).toBe(false);
  });

  test('drawScore shows the new total while pulsing, and leaves the score alone otherwise', () => {
    const ctx = recorder();
    expect(burst.drawScore(ctx, [], 2, 5, 200, 20)).toBe(false);
    expect(ctx.calls).toEqual([]);
    const popups = [burst.makePopup(1, 1, 3, 'pickup')];
    popups[0].age = 0.1;
    expect(burst.drawScore(ctx, popups, 2, 5, 200, 20)).toBe(true);
    expect(ctx.calls).toContainEqual(['fillText', '7', 0, 0]);
    expect(ctx.calls.some((c) => c[0] === 'scale')).toBe(true);
  });

  test('draws every particle on a canvas context', () => {
    const ctx = recorder();
    burst.draw(ctx, [burst.makePopup(10, 10, 2, 'teleporter')], { teleporter: '#fff' });
    expect(ctx.calls.filter((c) => c[0] === 'fillRect')).toHaveLength(burst.PARTICLES);
  });
});

describe('popup and tally together', () => {
  test('a hit shows the floating popup and the tally flashes', () => {
    const game = makeGame();
    game.targets = [core.makeTarget('pickup', 400, 300, 12)];
    core.resolveHits(game, ballAt(400, 300, 300, 0), BONUS_TARGET_MODULES, together);
    expect(game.popups.map((p) => p.text)).toEqual(['+3']);
    const ctx = recorder();
    together.draw(ctx, game.popups, { pickup: '#ffd54f' });
    expect(ctx.calls).toContainEqual(['fillText', '+3', expect.any(Number), expect.any(Number)]);
    const hud = recorder();
    together.drawTally(hud, game.popups, game.bonusScore, 240, 34);
    expect(hud.calls).toContainEqual(['fillText', 'Bonus: 3', 240, 34]);
    expect(together.tallyColour(game.popups)).toBe(tally.FLASH_COLOUR);
  });

  test('the popup outlives the tally flash', () => {
    let popups = [together.makePopup(1, 1, 2, 'bumper', 0.25)];
    popups = together.tick(popups, 0.6);
    expect(popups).toHaveLength(1);
    expect(together.tallyColour(popups)).toBe(tally.BASE_COLOUR);
  });
});

describe('index.html loads and draws the feedback options', () => {
  test('loads each option and calls its hooks', () => {
    for (const src of [
      '/lib/hit-feedbacks/bonus-tally-in-the-hud.js',
      '/lib/hit-feedbacks/burst-and-score-pulse.js',
      '/lib/hit-feedbacks/popup-and-tally-together.js',
    ]) {
      expect(html).toContain(`<script src="${src}"></script>`);
    }
    // the combined option is loaded after the two it uses
    expect(html.indexOf('popup-and-tally-together.js')).toBeGreaterThan(html.indexOf('bonus-tally-in-the-hud.js'));
    expect(html.indexOf('popup-and-tally-together.js')).toBeGreaterThan(html.indexOf('floating-points-popup.js'));
    expect(html).toContain('scoreFeedback.drawScore(');
    expect(html).toContain('scoreFeedback.drawTally(');
    for (const value of ['bonus-tally-in-the-hud', 'burst-and-score-pulse', 'popup-and-tally-together']) {
      expect(html).toContain(`'${value}'`);
    }
  });
});
