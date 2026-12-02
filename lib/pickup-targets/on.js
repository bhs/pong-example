'use strict';

/**
 * lib/pickup-targets/on.js — the "on" option of the pickup-target Trait (the
 * default).
 *
 * A small target that vanishes when the ball touches it, awards its points and
 * respawns elsewhere after a delay (RESPAWN_S). The ball's path is unchanged.
 * A few (COUNT) are on the board at a time.
 *
 * The page loads this file as a plain script (PongPickupTargetOn);
 * game-logic.js requires it. The server side calls applyTo().
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PongPickupTargetOn = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  const OPTION = 'on';
  const KIND = 'pickup';

  const POINTS    = 3;    // bonus points per pickup
  const COUNT     = 2;    // pickup targets on the board at a time
  const RADIUS    = 11;   // px, half the side of the square target
  const RESPAWN_S = 4;    // seconds before a collected target comes back

  /** The targets config with the pickup kind added (once). The input is not mutated. */
  function applyTo(config) {
    const kinds = config.kinds.slice();
    if (kinds.indexOf(KIND) === -1) kinds.push(KIND);
    return Object.assign({}, config, { kinds });
  }

  function makePickup(cx, cy) {
    return { kind: KIND, cx, cy, r: RADIUS, x: cx - RADIUS, y: cy - RADIUS, w: 2 * RADIUS, h: 2 * RADIUS, flash: 0 };
  }

  /** The targets to put on the board; `spot(r)` gives a free centre or null. */
  function place(spot) {
    const targets = [];
    for (let i = 0; i < COUNT; i++) {
      const p = spot(RADIUS);
      if (p) targets.push(makePickup(p.cx, p.cy));
    }
    return targets;
  }

  /** A replacement target elsewhere, or null when no free spot was found. */
  function respawn(spot) {
    const p = spot(RADIUS);
    return p ? makePickup(p.cx, p.cy) : null;
  }

  /**
   * The ball touched the target (its box overlaps): it vanishes and its points
   * are awarded. The ball is not touched.
   */
  function hit(ball, target) {
    return { points: POINTS, x: target.cx, y: target.cy, vanish: true };
  }

  return { OPTION, KIND, POINTS, COUNT, RADIUS, RESPAWN_S, applyTo, place, respawn, hit };
}));
