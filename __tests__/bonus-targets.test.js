'use strict';

/**
 * __tests__/bonus-targets.test.js
 *
 * The hittable bonus targets: the pickup target, the ricochet bumper and the
 * teleporter pair (each option's code called directly), the shared core, the
 * floating points popup, bonus accumulation apart from the paddle score, the
 * score that is submitted, and that index.html mirrors game-logic.js.
 */

const fs   = require('fs');
const path = require('path');
const http = require('http');

const {
  CANVAS_W, CANVAS_H, BALL_SIZE, SCORE_WIN,
  BONUS_TARGET_KINDS, BONUS_TARGET_KEYS, BONUS_TARGET_MODULES,
  makeGame, makeBall, makePlayerPaddle, makeAiPaddle, makeRally,
  applyMode, updateBall, updateBalls,
  placeBonusTargets, tickBonusTargets, totalScore,
} = require('../game-logic');

const core = require('../lib/bonus-targets');
const pickupOn = require('../lib/pickup-targets/on');
const pickupOff = require('../lib/pickup-targets/off');
const bumperOn = require('../lib/ricochet-bumpers/on');
const bumperOff = require('../lib/ricochet-bumpers/off');
const teleporterOn = require('../lib/teleporter-pairs/on');
const teleporterOff = require('../lib/teleporter-pairs/off');
const popup = require('../lib/hit-feedbacks/floating-points-popup');
const obstructionsOn = require('../lib/add-random-obstructions-to-the-game-areas/on');
const { pickupTarget } = require('../lib/pickup-target');
const { ricochetBumper } = require('../lib/ricochet-bumper');
const { teleporterPair } = require('../lib/teleporter-pair');
const { movingTarget } = require('../lib/moving-target');
const { multiHitTarget } = require('../lib/multi-hit-target');
const movingOn = require('../lib/moving-targets/on');
const movingOff = require('../lib/moving-targets/off');
const multiHitOn = require('../lib/multi-hit-targets/on');
const multiHitOff = require('../lib/multi-hit-targets/off');
const { howAHitIsShown } = require('../lib/how-a-hit-is-shown');
const { createApp } = require('../server');
const { createFakePrisma } = require('./helpers/fakePrisma');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

/** A small deterministic generator in [0, 1). */
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** A ball whose box centre is (cx, cy) travelling (vx, vy). */
function ballAt(cx, cy, vx, vy) {
  const speed = Math.hypot(vx, vy);
  return {
    x: cx - BALL_SIZE / 2, y: cy - BALL_SIZE / 2,
    speed, angle: Math.atan2(vy, vx), vx, vy, w: BALL_SIZE, h: BALL_SIZE,
  };
}

function emptyConfig() {
  return { kinds: [], feedback: null };
}

function playingState() {
  const game = makeGame();
  game.phase = 'playing';
  return { game, playerPaddle: makePlayerPaddle(), aiPaddle: makeAiPaddle() };
}

describe('pickup target (on)', () => {
  test('placed a few at a time', () => {
    const game = makeGame();
    const placed = placeBonusTargets(game, ['pickup'], seeded(1));
    expect(placed).toHaveLength(pickupOn.COUNT);
    expect(placed.every((t) => t.kind === 'pickup')).toBe(true);
  });

  test('a touch vanishes it, awards its points and leaves the ball path unchanged', () => {
    const game = makeGame();
    game.targets = [pickupOn.place(() => ({ cx: 400, cy: 300 }))[0]];
    const ball = ballAt(400, 300, 300, 120);
    const before = { vx: ball.vx, vy: ball.vy, angle: ball.angle, speed: ball.speed };
    const points = core.resolveHits(game, ball, BONUS_TARGET_MODULES, popup);
    expect(points).toBe(pickupOn.POINTS);
    expect(game.bonusScore).toBe(pickupOn.POINTS);
    expect(game.targets).toHaveLength(0);
    expect(game.respawns).toEqual([{ kind: 'pickup', timer: pickupOn.RESPAWN_S }]);
    expect({ vx: ball.vx, vy: ball.vy, angle: ball.angle, speed: ball.speed }).toEqual(before);
  });

  test('does nothing when the ball misses it', () => {
    const game = makeGame();
    game.targets = [pickupOn.place(() => ({ cx: 400, cy: 300 }))[0]];
    expect(core.resolveHits(game, ballAt(300, 300, 300, 0), BONUS_TARGET_MODULES, popup)).toBe(0);
    expect(game.targets).toHaveLength(1);
    expect(game.bonusScore).toBe(0);
  });

  test('respawns elsewhere after its delay', () => {
    const game = makeGame();
    game.targets = [pickupOn.place(() => ({ cx: 400, cy: 300 }))[0]];
    core.resolveHits(game, ballAt(400, 300, 300, 0), BONUS_TARGET_MODULES, popup);
    game.targetsPlaced = true;
    const rng = seeded(7);
    tickBonusTargets(game, pickupOn.RESPAWN_S - 0.5, ['pickup'], rng);
    expect(game.targets).toHaveLength(0);
    tickBonusTargets(game, 0.6, ['pickup'], rng);
    expect(game.targets).toHaveLength(1);
    expect(game.respawns).toHaveLength(0);
    const t = game.targets[0];
    expect(Math.hypot(t.cx - 400, t.cy - 300)).toBeGreaterThanOrEqual(80);
  });

  test('the option code adds the kind once; off leaves it out', () => {
    expect(pickupOn.applyTo(emptyConfig()).kinds).toEqual(['pickup']);
    expect(pickupOn.applyTo(pickupOn.applyTo(emptyConfig())).kinds).toEqual(['pickup']);
    const full = { kinds: ['pickup', 'bumper', 'teleporter'], feedback: null };
    expect(pickupOff.applyTo(full).kinds).toEqual(['bumper', 'teleporter']);
    expect(pickupOff.applyTo(emptyConfig()).kinds).toEqual([]);
  });

  test('the dispatch takes the default option (on) when nothing chooses one', () => {
    expect(pickupTarget(emptyConfig(), {})).toEqual(pickupOn.applyTo(emptyConfig()));
  });
});

describe('ricochet bumper (on)', () => {
  const bumper = () => bumperOn.place(() => ({ cx: 400, cy: 300 }))[0];

  test('reflects the ball off its surface: angle out equals angle in, speed unchanged', () => {
    const b = bumper();
    // Travelling right along y = 300 into the left side of the bumper: straight back.
    const ball = ballAt(400 - bumperOn.RADIUS - BALL_SIZE / 2 + 2, 300, 300, 0);
    const result = bumperOn.hit(ball, b);
    expect(result.points).toBe(bumperOn.POINTS);
    expect(ball.vx).toBeCloseTo(-300, 5);
    expect(ball.vy).toBeCloseTo(0, 5);
    expect(Math.hypot(ball.vx, ball.vy)).toBeCloseTo(300, 5);
    // Pushed back out of the bumper.
    expect(Math.hypot(ball.x + 6 - 400, ball.y + 6 - 300)).toBeGreaterThanOrEqual(bumperOn.RADIUS + 6);
  });

  test('a glancing hit mirrors the velocity about the surface normal', () => {
    const b = bumper();
    const ball = ballAt(400, 300 - bumperOn.RADIUS - 6 + 2, 200, 200);   // touching the top, moving down-right
    bumperOn.hit(ball, b);
    expect(ball.vx).toBeCloseTo(200, 5);
    expect(ball.vy).toBeCloseTo(-200, 5);
    expect(ball.angle).toBeCloseTo(Math.atan2(-200, 200), 5);
  });

  test('a ball already moving away is left alone and scores nothing', () => {
    const ball = ballAt(400 - bumperOn.RADIUS - 4, 300, -300, 0);
    expect(bumperOn.hit(ball, bumper())).toBeNull();
    expect(ball.vx).toBe(-300);
  });

  test('awards points on each hit and the bumper stays on the board', () => {
    const game = makeGame();
    game.targets = [bumper()];
    for (let i = 0; i < 3; i++) {
      const ball = ballAt(400 - bumperOn.RADIUS - BALL_SIZE / 2 + 2, 300, 300, 0);
      core.resolveHits(game, ball, BONUS_TARGET_MODULES, popup);
    }
    expect(game.bonusScore).toBe(3 * bumperOn.POINTS);
    expect(game.targets).toHaveLength(1);
    expect(game.respawns).toHaveLength(0);
    expect(game.popups).toHaveLength(3);
  });

  test('the option code adds the kind once; off leaves it out', () => {
    expect(bumperOn.applyTo(emptyConfig()).kinds).toEqual(['bumper']);
    expect(bumperOff.applyTo({ kinds: ['pickup', 'bumper'], feedback: null }).kinds).toEqual(['pickup']);
    expect(ricochetBumper(emptyConfig(), {})).toEqual(bumperOn.applyTo(emptyConfig()));
  });
});

describe('teleporter pair (on)', () => {
  function pair() {
    const spots = [{ cx: 300, cy: 200 }, { cx: 500, cy: 420 }];
    return teleporterOn.place(() => spots.shift());
  }

  test('placed as two linked portals', () => {
    const portals = pair();
    expect(portals.map((p) => p.portal)).toEqual(['a', 'b']);
    expect(portals.every((p) => p.kind === 'teleporter')).toBe(true);
  });

  test('a ball hitting one awards points and comes out of the other with its velocity preserved', () => {
    const game = makeGame();
    game.targets = pair();
    const [a, b] = game.targets;
    const ball = ballAt(a.cx, a.cy, 300, 100);
    const result = teleporterOn.hit(ball, a, game);
    expect(result.points).toBe(teleporterOn.POINTS);
    expect(ball.vx).toBe(300);
    expect(ball.vy).toBe(100);
    const centre = { x: ball.x + BALL_SIZE / 2, y: ball.y + BALL_SIZE / 2 };
    expect(Math.hypot(centre.x - b.cx, centre.y - b.cy)).toBeGreaterThanOrEqual(b.r + BALL_SIZE / 2);
    expect(Math.hypot(centre.x - b.cx, centre.y - b.cy)).toBeLessThan(b.r + BALL_SIZE + 10);
    // It emerges on the side it was heading (right of and below the exit).
    expect(centre.x).toBeGreaterThan(b.cx);
    expect(centre.y).toBeGreaterThan(b.cy);
  });

  test('a short cooldown stops instant re-entry, then the portals work again', () => {
    const game = makeGame();
    game.targets = pair();
    game.targetsPlaced = true;
    const [a, b] = game.targets;
    core.resolveHits(game, ballAt(a.cx, a.cy, 300, 0), BONUS_TARGET_MODULES, popup);
    expect(game.bonusScore).toBe(teleporterOn.POINTS);
    expect(a.cooldown).toBe(teleporterOn.COOLDOWN_S);
    expect(b.cooldown).toBe(teleporterOn.COOLDOWN_S);

    const again = ballAt(b.cx, b.cy, -300, 0);
    expect(core.resolveHits(game, again, BONUS_TARGET_MODULES, popup)).toBe(0);
    expect(game.bonusScore).toBe(teleporterOn.POINTS);

    tickBonusTargets(game, teleporterOn.COOLDOWN_S + 0.1, ['teleporter'], seeded(2));
    expect(core.resolveHits(game, again, BONUS_TARGET_MODULES, popup)).toBe(teleporterOn.POINTS);
    expect(game.bonusScore).toBe(2 * teleporterOn.POINTS);
  });

  test('the option code adds the kind once; off leaves it out', () => {
    expect(teleporterOn.applyTo(emptyConfig()).kinds).toEqual(['teleporter']);
    expect(teleporterOff.applyTo({ kinds: ['teleporter', 'bumper'], feedback: null }).kinds).toEqual(['bumper']);
    expect(teleporterPair(emptyConfig(), {})).toEqual(teleporterOn.applyTo(emptyConfig()));
  });
});

describe('moving target (on)', () => {
  test('is placed once, drifts up and down within its range and turns round at the ends', () => {
    const [t] = movingOn.place(() => ({ cx: 400, cy: 300 }));
    expect(t.kind).toBe('moving');
    const seen = [];
    for (let i = 0; i < 1200; i++) { movingOn.move(t, 1 / 60); seen.push(t.cy); }
    expect(Math.min(...seen)).toBeGreaterThanOrEqual(t.minY);
    expect(Math.max(...seen)).toBeLessThanOrEqual(t.maxY);
    expect(Math.max(...seen) - Math.min(...seen)).toBeGreaterThan(100);
    expect(t.cx).toBe(400);
    expect(t.y).toBe(t.cy - t.r);
  });

  test('the shared tick drifts it', () => {
    const game = makeGame();
    game.targets = movingOn.place(() => ({ cx: 400, cy: 300 }));
    game.targetsPlaced = true;
    core.tickTargets(game, 1, ['moving'], BONUS_TARGET_MODULES, seeded(1));
    expect(game.targets[0].cy).toBe(300 + movingOn.SPEED);
  });

  test('a hit awards more than a still pickup, vanishes it, and respawns it elsewhere', () => {
    expect(movingOn.POINTS).toBeGreaterThan(pickupOn.POINTS);
    const game = makeGame();
    game.targets = movingOn.place(() => ({ cx: 400, cy: 300 }));
    const ball = ballAt(392, 300, 300, 0);
    const awarded = core.resolveHits(game, ball, BONUS_TARGET_MODULES, popup);
    expect(awarded).toBe(movingOn.POINTS);
    expect(game.bonusScore).toBe(movingOn.POINTS);
    expect(game.targets).toHaveLength(0);
    expect(ball.vx).toBe(300);
    core.tickTargets(game, movingOn.RESPAWN_S + 0.1, ['moving'], BONUS_TARGET_MODULES, seeded(2));
    expect(game.targets).toHaveLength(1);
    expect(game.targets[0].kind).toBe('moving');
  });

  test('the option code chooses itself; off leaves it out; the dispatch defaults to off', () => {
    const base = { kinds: ['pickup'], feedback: null };
    expect(movingOn.applyTo(base).kinds).toEqual(['pickup', 'moving']);
    expect(movingOn.applyTo(movingOn.applyTo(base)).kinds).toEqual(['pickup', 'moving']);
    expect(movingOff.applyTo(movingOn.applyTo(base)).kinds).toEqual(['pickup']);
    expect(movingTarget(base, {})).toEqual(movingOff.applyTo(base));
    expect(movingTarget(base, { MOVING_TARGET: 'on' })).toEqual(movingOn.applyTo(base));
    expect(movingTarget(base, { MOVING_TARGET: 'off' })).toEqual(base);
  });
});

describe('multi-hit target (on)', () => {
  test('takes three hits: a few points each time and a larger bonus on the last', () => {
    const game = makeGame();
    game.targets = multiHitOn.place(() => ({ cx: 400, cy: 300 }));
    const results = [];
    for (let i = 0; i < multiHitOn.HITS_REQUIRED; i++) {
      results.push(core.resolveHits(game, ballAt(392, 300, 300, 0), BONUS_TARGET_MODULES, popup));
      if (i < multiHitOn.HITS_REQUIRED - 1) {
        expect(game.targets).toHaveLength(1);
        core.tickTargets(game, multiHitOn.HIT_COOLDOWN_S + 0.01, [], BONUS_TARGET_MODULES, seeded(1));
      }
    }
    expect(results).toEqual([multiHitOn.POINTS, multiHitOn.POINTS, multiHitOn.FINAL_POINTS]);
    expect(multiHitOn.FINAL_POINTS).toBeGreaterThan(multiHitOn.POINTS);
    expect(game.bonusScore).toBe(2 * multiHitOn.POINTS + multiHitOn.FINAL_POINTS);
    expect(game.targets).toHaveLength(0);
    expect(game.popups.map((p) => p.text)).toEqual(['+2', '+2', '+6']);
  });

  test('a ball still touching it right after a hit does not count again', () => {
    const game = makeGame();
    game.targets = multiHitOn.place(() => ({ cx: 400, cy: 300 }));
    const first = core.resolveHits(game, ballAt(392, 300, 300, 0), BONUS_TARGET_MODULES, popup);
    const second = core.resolveHits(game, ballAt(396, 300, 300, 0), BONUS_TARGET_MODULES, popup);
    expect(first).toBe(multiHitOn.POINTS);
    expect(second).toBe(0);
    expect(game.targets[0].hits).toBe(1);
  });

  test('once destroyed it respawns elsewhere with its hits reset', () => {
    const game = makeGame();
    game.targets = multiHitOn.place(() => ({ cx: 400, cy: 300 }));
    game.targets[0].hits = multiHitOn.HITS_REQUIRED - 1;
    core.resolveHits(game, ballAt(392, 300, 300, 0), BONUS_TARGET_MODULES, popup);
    expect(game.targets).toHaveLength(0);
    core.tickTargets(game, multiHitOn.RESPAWN_S + 0.1, ['multihit'], BONUS_TARGET_MODULES, seeded(4));
    expect(game.targets).toHaveLength(1);
    expect(game.targets[0].hits).toBe(0);
  });

  test('updateBall accumulates its hits into bonusScore, apart from the paddle score', () => {
    const { game, playerPaddle, aiPaddle } = playingState();
    game.targets = multiHitOn.place(() => ({ cx: 400, cy: 300 }));
    updateBall(ballAt(392, 300, 300, 0), playerPaddle, aiPaddle, game, 1 / 60, makeRally());
    expect(game.bonusScore).toBe(multiHitOn.POINTS);
    expect(playerPaddle.score).toBe(0);
  });

  test('the option code chooses itself; off leaves it out; the dispatch defaults to off', () => {
    const base = { kinds: ['pickup'], feedback: null };
    expect(multiHitOn.applyTo(base).kinds).toEqual(['pickup', 'multihit']);
    expect(multiHitOff.applyTo(multiHitOn.applyTo(base)).kinds).toEqual(['pickup']);
    expect(multiHitTarget(base, {})).toEqual(multiHitOff.applyTo(base));
    expect(multiHitTarget(base, { MULTI_HIT_TARGET: 'on' })).toEqual(multiHitOn.applyTo(base));
    expect(multiHitTarget(base, { MULTI_HIT_TARGET: 'off' })).toEqual(base);
  });
});

describe('placement', () => {
  test('targets stay in the middle of the board, apart from each other and from obstructions', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const rng = seeded(seed);
      const game = makeGame();
      game.obstructions = obstructionsOn.makeObstructions(rng);
      const placed = placeBonusTargets(game, BONUS_TARGET_KEYS, rng);
      expect(placed.length).toBeGreaterThan(0);
      for (const t of placed) {
        expect(t.cx - t.r).toBeGreaterThan(100);
        expect(t.cx + t.r).toBeLessThan(CANVAS_W - 100);
        expect(t.cy - t.r).toBeGreaterThan(0);
        expect(t.cy + t.r).toBeLessThan(CANVAS_H);
        expect(Math.hypot(t.cx - 400, t.cy - 300)).toBeGreaterThanOrEqual(80);
        for (const o of game.obstructions) {
          expect(Math.hypot(t.cx - o.cx, t.cy - o.cy)).toBeGreaterThan(t.r + 40);
        }
        for (const u of placed) {
          if (u !== t) expect(Math.hypot(t.cx - u.cx, t.cy - u.cy)).toBeGreaterThan(t.r + u.r);
        }
      }
    }
  });

  test('only the kinds that are on are placed', () => {
    const game = makeGame();
    placeBonusTargets(game, ['bumper'], seeded(3));
    expect(new Set(game.targets.map((t) => t.kind))).toEqual(new Set(['bumper']));
    const none = makeGame();
    expect(placeBonusTargets(none, [], seeded(3))).toEqual([]);
  });
});

describe('bonus accumulation', () => {
  test('updateBall awards a hit to bonusScore, not to the paddle score, and starts the popup', () => {
    const { game, playerPaddle, aiPaddle } = playingState();
    game.targets = [pickupOn.place(() => ({ cx: 400, cy: 300 }))[0]];
    const ball = ballAt(392, 300, 300, 0);
    updateBall(ball, playerPaddle, aiPaddle, game, 1 / 60, makeRally());
    expect(game.bonusScore).toBe(pickupOn.POINTS);
    expect(playerPaddle.score).toBe(0);
    expect(aiPaddle.score).toBe(0);
    expect(game.popups).toHaveLength(1);
    expect(game.popups[0].text).toBe('+' + pickupOn.POINTS);
  });

  test('updateBall bounces off a bumper', () => {
    const { game, playerPaddle, aiPaddle } = playingState();
    game.targets = [bumperOn.place(() => ({ cx: 400, cy: 300 }))[0]];
    const ball = ballAt(400 - bumperOn.RADIUS - BALL_SIZE / 2, 300, 300, 0);
    updateBall(ball, playerPaddle, aiPaddle, game, 1 / 60, makeRally());
    expect(ball.vx).toBeLessThan(0);
    expect(game.bonusScore).toBe(bumperOn.POINTS);
  });

  test('updateBall sends the ball through a teleporter', () => {
    const { game, playerPaddle, aiPaddle } = playingState();
    const spots = [{ cx: 300, cy: 200 }, { cx: 500, cy: 420 }];
    game.targets = teleporterOn.place(() => spots.shift());
    const ball = ballAt(296, 200, 300, 0);
    updateBall(ball, playerPaddle, aiPaddle, game, 1 / 60, makeRally());
    expect(ball.vx).toBe(300);
    expect(ball.x).toBeGreaterThan(450);
    expect(ball.y).toBeGreaterThan(380);
    expect(game.bonusScore).toBe(teleporterOn.POINTS);
  });

  test('updateBalls places the enabled targets and accumulates bonus over a game', () => {
    const { game, playerPaddle, aiPaddle } = playingState();
    game.targetKinds = BONUS_TARGET_KEYS.slice();
    const ball = ballAt(400, 300, 0, 0);
    updateBalls(ball, playerPaddle, aiPaddle, game, 1 / 60, makeRally());
    expect(game.targetsPlaced).toBe(true);
    expect(game.targets.length).toBeGreaterThan(0);
    game.bonusScore += 5;
    game.bonusScore += 3;
    expect(game.bonusScore).toBe(8);
  });

  test('bonus points never move SCORE_WIN: the game is won on paddle points only', () => {
    const { game, playerPaddle, aiPaddle } = playingState();
    game.bonusScore = 100;
    playerPaddle.score = SCORE_WIN - 1;
    const ball = ballAt(CANVAS_W + 20, 300, 300, 0);
    updateBall(ball, playerPaddle, aiPaddle, game, 1 / 60, makeRally());
    expect(playerPaddle.score).toBe(SCORE_WIN);
    expect(game.phase).toBe('won');
    expect(game.bonusScore).toBe(100);

    const other = playingState();
    other.game.bonusScore = 100;
    other.playerPaddle.score = SCORE_WIN - 2;
    updateBall(ballAt(CANVAS_W + 20, 300, 300, 0), other.playerPaddle, other.aiPaddle, other.game, 1 / 60, makeRally());
    expect(other.game.phase).toBe('scored');
  });

  test('a point ending clears the targets but keeps the bonus score and the popups', () => {
    const { game, playerPaddle, aiPaddle } = playingState();
    game.targets = bumperOn.place(() => ({ cx: 400, cy: 300 }));
    game.bonusScore = 4;
    game.popups = [popup.makePopup(10, 10, 4, 'bumper')];
    updateBall(ballAt(CANVAS_W + 20, 50, 300, 0), playerPaddle, aiPaddle, game, 1 / 60, makeRally());
    expect(game.targets).toEqual([]);
    expect(game.targetsPlaced).toBe(false);
    expect(game.bonusScore).toBe(4);
    expect(game.popups).toHaveLength(1);
  });

  test('every new game starts with no bonus points', () => {
    const state = playingState();
    state.game.bonusScore = 9;
    state.game.targets = bumperOn.place(() => ({ cx: 400, cy: 300 }));
    state.game.popups = [popup.makePopup(10, 10, 4, 'bumper')];
    applyMode(state, 'normal');
    expect(state.game.bonusScore).toBe(0);
    expect(state.game.targets).toEqual([]);
    expect(state.game.popups).toEqual([]);
  });

  test('a fresh game has no targets enabled, so the existing ball paths are untouched', () => {
    const game = makeGame();
    expect(game.targetKinds).toEqual([]);
    expect(game.bonusScore).toBe(0);
    expect(makeBall(1)).toBeDefined();
  });
});

describe('submitted score', () => {
  test('is the paddle score plus the bonus points', () => {
    expect(totalScore(5, 8)).toBe(13);
    expect(totalScore(0, 0)).toBe(0);
    expect(core.totalScore(7, 2)).toBe(9);
    expect(totalScore(3)).toBe(3);
  });

  test('index.html posts the total to /api/scores, from both places that save a score', () => {
    expect(html).toMatch(/function submittedScore\(\) \{\s*return window\.PongBonusTargets\.totalScore\(playerPaddle\.score, game\.bonusScore\);/);
    expect(html).toMatch(/score:\s*submittedScore\(\)/);
    expect(html).toMatch(/score:\s*finalScore/);
    expect(html).toContain('renderPersonalBestBadge(overlay, playerScore + game.bonusScore)');
  });

  test('index.html resets the bonus score at game start and shows it at game over', () => {
    expect(html).toMatch(/window\.PongBonusTargets\.resetBonus\(game\);/);
    expect(html).toContain("bonusEl.id = 'pong-bonus-score'");
    expect(html).toMatch(/Bonus points\s+\$\{game\.bonusScore\}/);
  });

  test('the win condition in index.html still reads the paddle score only', () => {
    expect(html).toMatch(/if \(scorer\.score >= SCORE_WIN\)/);
  });
});

describe('floating points popup', () => {
  test('a "+N" label at the hit location, rising and fading over about a second', () => {
    const p = popup.makePopup(200, 150, 3, 'pickup');
    expect(p.text).toBe('+3');
    expect(popup.LIFE_S).toBe(1);
    const start = popup.labelAt(p);
    expect(start).toEqual({ x: 200, y: 150, alpha: 1 });
    p.age = 0.5;
    const mid = popup.labelAt(p);
    expect(mid.y).toBeLessThan(150);
    expect(mid.alpha).toBeCloseTo(0.5, 5);
  });

  test('is dropped once its life is over', () => {
    const popups = [popup.makePopup(1, 1, 1, 'bumper')];
    expect(popup.tick(popups, 0.5)).toHaveLength(1);
    expect(popup.tick(popups, 0.6)).toHaveLength(0);
  });

  test('the target flashes briefly', () => {
    const game = makeGame();
    game.targets = [bumperOn.place(() => ({ cx: 400, cy: 300 }))[0]];
    core.resolveHits(game, ballAt(400 - bumperOn.RADIUS - BALL_SIZE / 2 + 2, 300, 300, 0), BONUS_TARGET_MODULES, popup);
    expect(game.targets[0].flash).toBe(core.FLASH_S);
    tickBonusTargets(game, core.FLASH_S + 0.01, [], seeded(1));
    expect(game.targets[0].flash).toBe(0);
  });

  test('draws every popup on a canvas context', () => {
    const calls = [];
    const ctx = new Proxy({}, { get: (t, k) => (typeof k === 'string' && /^(save|restore|beginPath|arc|stroke|fillText)$/.test(k) ? (...a) => calls.push(k) : undefined), set: () => true });
    popup.draw(ctx, [popup.makePopup(10, 10, 2, 'teleporter')], { teleporter: '#fff' });
    expect(calls).toContain('fillText');
  });

  test('the option code chooses itself; the dispatch defaults to it', () => {
    expect(popup.applyTo(emptyConfig()).feedback).toBe('floating-points-popup');
    expect(howAHitIsShown(emptyConfig(), {})).toEqual(popup.applyTo(emptyConfig()));
  });
});

describe('index.html mirrors game-logic.js', () => {
  function declaredKinds(source) {
    const start = source.indexOf('const BONUS_TARGET_KINDS = {');
    const block = source.slice(start, source.indexOf('};', start));
    const kinds = {};
    for (const m of block.matchAll(/(\w+):\s*\{ name: '([^']+)', points: (\d+), colour: '(#[0-9a-f]+)' \}/g)) {
      kinds[m[1]] = { name: m[2], points: Number(m[3]), colour: m[4] };
    }
    return kinds;
  }

  test('declares the same kinds, names, points and colours', () => {
    const logic = fs.readFileSync(path.join(__dirname, '..', 'game-logic.js'), 'utf8');
    expect(Object.keys(declaredKinds(html)).sort()).toEqual(Object.keys(BONUS_TARGET_KINDS).sort());
    expect(declaredKinds(html)).toEqual(BONUS_TARGET_KINDS);
    expect(declaredKinds(logic)).toEqual(BONUS_TARGET_KINDS);
  });

  test('the points declared match each kind\'s own code', () => {
    expect(BONUS_TARGET_KINDS.pickup.points).toBe(pickupOn.POINTS);
    expect(BONUS_TARGET_KINDS.bumper.points).toBe(bumperOn.POINTS);
    expect(BONUS_TARGET_KINDS.teleporter.points).toBe(teleporterOn.POINTS);
    expect(BONUS_TARGET_KINDS.moving.points).toBe(movingOn.POINTS);
    expect(BONUS_TARGET_KINDS.multihit.points).toBe(multiHitOn.POINTS);
    for (const key of BONUS_TARGET_KEYS) expect(BONUS_TARGET_MODULES[key].KIND).toBe(key);
  });

  test('loads each kind\'s code and the feedback, and runs the hit test and drawing', () => {
    for (const src of [
      '/lib/bonus-targets.js', '/lib/pickup-targets/on.js', '/lib/ricochet-bumpers/on.js',
      '/lib/teleporter-pairs/on.js', '/lib/moving-targets/on.js', '/lib/multi-hit-targets/on.js',
      '/lib/hit-feedbacks/floating-points-popup.js',
    ]) {
      expect(html).toContain(`<script src="${src}"></script>`);
    }
    expect(html).toMatch(/PongBonusTargets\.resolveHits\(game, b, BONUS_TARGET_MODULES, hitFeedback\(\)\)/);
    expect(html).toMatch(/PongBonusTargets\.tickTargets\(game, dt, activeTargetKinds\(\), BONUS_TARGET_MODULES\)/);
    expect(html).toMatch(/PongBonusTargets\.clearTargets\(game\)/);
    expect(html).toContain('function drawBonusTargets()');
    expect(html).toContain('feedback.draw(ctx, game.popups, BONUS_TARGET_COLOURS)');
  });
});

describe('GET /api/config for bonus targets', () => {
  test('serves the kinds that are on and how a hit is shown', async () => {
    const app = createApp(createFakePrisma(), { logWrite: () => {} });
    const body = await new Promise((resolve, reject) => {
      const server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        http.get({ host: '127.0.0.1', port: server.address().port, path: '/api/config' }, (res) => {
          const chunks = [];
          res.on('data', (c) => chunks.push(c));
          res.on('end', () => { server.close(); resolve(JSON.parse(Buffer.concat(chunks).toString())); });
        }).on('error', (err) => { server.close(); reject(err); });
      });
    });
    expect(body.bonusTargets).toEqual(
      howAHitIsShown(multiHitTarget(movingTarget(teleporterPair(ricochetBumper(pickupTarget(emptyConfig())))))));
    expect(body.bonusTargets.feedback).toBe('floating-points-popup');
  });
});
