'use strict';

/**
 * lib/hit-feedbacks/bonus-tally-in-the-hud.js — the "bonus-tally-in-the-hud"
 * option of the how-a-hit-is-shown Trait.
 *
 * A separate 'Bonus: N' counter is drawn beside the score on the canvas and
 * flashes its colour each time it increases. Nothing is drawn at the hit
 * itself (the target's own brief flash still happens). Each hit leaves an
 * entry in game.popups that lives FLASH_S seconds; the tally flashes while a
 * young entry exists.
 *
 * The page loads this file as a plain script (PongBonusTallyInTheHud) and
 * calls drawTally() instead of the plain 'Bonus N' line; game-logic.js-style
 * callers use makePopup / tick. The server side calls applyTo().
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PongBonusTallyInTheHud = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  const OPTION = 'bonus-tally-in-the-hud';

  const FLASH_S      = 0.5;         // seconds the tally flashes after a hit
  const BASE_COLOUR  = '#ffd54f';   // the tally at rest
  const FLASH_COLOUR = '#69f0ae';   // the tally while it flashes

  /** The targets config with this feedback chosen. The input is not mutated. */
  function applyTo(config) {
    return Object.assign({}, config, { feedback: OPTION });
  }

  /** A new entry for a hit worth `points` at (x, y) on a target of `kind`; it is only a marker for the tally. */
  function makePopup(x, y, points, kind, flashS = 0.25) {
    return { x, y, kind, text: '+' + points, points, age: 0, life: FLASH_S, flashS };
  }

  /** Age every entry by dt seconds; returns those still alive. */
  function tick(popups, dt) {
    const alive = [];
    for (const p of popups) {
      p.age += dt;
      if (p.age < p.life) alive.push(p);
    }
    return alive;
  }

  /** How strongly the tally is flashing: 1 right after a hit, fading to 0 after `flashS`. */
  function flashLevel(popups, flashS = FLASH_S) {
    let level = 0;
    for (const p of popups) level = Math.max(level, 1 - p.age / flashS);
    return Math.max(0, Math.min(1, level));
  }

  /** The colour the tally is drawn in for `popups`. */
  function tallyColour(popups) {
    return flashLevel(popups) > 0 ? FLASH_COLOUR : BASE_COLOUR;
  }

  /** Nothing is drawn at the hit: the reward shows in the tally. */
  function draw() {}

  /** Draw 'Bonus: N' with its left edge at (x, y). */
  function drawTally(ctx, popups, bonusScore, x, y) {
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = 'bold 20px monospace';
    ctx.fillStyle = tallyColour(popups);
    ctx.fillText('Bonus: ' + bonusScore, x, y);
    ctx.restore();
  }

  return { OPTION, FLASH_S, BASE_COLOUR, FLASH_COLOUR, applyTo, makePopup, tick, flashLevel, tallyColour, draw, drawTally };
}));
