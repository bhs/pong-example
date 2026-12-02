'use strict';

/**
 * lib/multi-hit-targets/on.js — the "on" option of the multi-hit-target Trait.
 *
 * A sturdy target that needs HITS_REQUIRED hits. Each hit awards POINTS; the
 * last awards FINAL_POINTS instead, and the target then vanishes and respawns
 * elsewhere after RESPAWN_S. After a hit the target rests for HIT_COOLDOWN_S
 * so one pass of the ball counts once. The ball's path is unchanged.
 *
 * The page loads this file as a plain script (PongMultiHitTargetOn);
 * game-logic.js requires it. The server side calls applyTo().
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PongMultiHitTargetOn = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  const OPTION = 'on';
  const KIND = 'multihit';

  const POINTS        = 2;     // bonus points for each hit before the last
  const FINAL_POINTS  = 6;     // bonus points for the last hit
  const HITS_REQUIRED = 3;     // hits it takes
  const COUNT         = 1;     // multi-hit targets on the board at a time
  const RADIUS        = 16;    // px, half the side of the square target
  const RESPAWN_S     = 5;     // seconds before a destroyed target comes back
  const HIT_COOLDOWN_S = 0.5;  // seconds after a hit before the next one can count

  /** The targets config with the multi-hit kind added (once). The input is not mutated. */
  function applyTo(config) {
    const kinds = config.kinds.slice();
    if (kinds.indexOf(KIND) === -1) kinds.push(KIND);
    return Object.assign({}, config, { kinds });
  }

  function makeMultiHit(cx, cy) {
    return {
      kind: KIND, cx, cy, r: RADIUS, x: cx - RADIUS, y: cy - RADIUS, w: 2 * RADIUS, h: 2 * RADIUS, flash: 0,
      hits: 0, hitsRequired: HITS_REQUIRED, cooldown: 0,
    };
  }

  /** The targets to put on the board; `spot(r)` gives a free centre or null. */
  function place(spot) {
    const targets = [];
    for (let i = 0; i < COUNT; i++) {
      const p = spot(RADIUS);
      if (p) targets.push(makeMultiHit(p.cx, p.cy));
    }
    return targets;
  }

  /** A replacement target elsewhere, or null when no free spot was found. */
  function respawn(spot) {
    const p = spot(RADIUS);
    return p ? makeMultiHit(p.cx, p.cy) : null;
  }

  /**
   * The ball touched the target (its box overlaps). Counts a hit unless the
   * target is still resting from the last one (null). The last hit awards
   * FINAL_POINTS and makes the target vanish. The ball is not touched.
   */
  function hit(ball, target) {
    if (target.cooldown > 0) return null;
    target.hits += 1;
    target.cooldown = HIT_COOLDOWN_S;
    if (target.hits >= target.hitsRequired) {
      return { points: FINAL_POINTS, x: target.cx, y: target.cy, vanish: true };
    }
    return { points: POINTS, x: target.cx, y: target.cy };
  }

  return {
    OPTION, KIND, POINTS, FINAL_POINTS, HITS_REQUIRED, COUNT, RADIUS, RESPAWN_S, HIT_COOLDOWN_S,
    applyTo, place, respawn, hit,
  };
}));
