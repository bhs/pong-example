'use strict';

/**
 * lib/moving-targets/on.js — the "on" option of the moving-target Trait.
 *
 * A target that drifts slowly up and down the board (SPEED px per second,
 * turning round at the ends of its RANGE) and awards more points than a still
 * pickup when hit. It vanishes when the ball touches it and respawns
 * elsewhere after RESPAWN_S. The ball's path is unchanged.
 *
 * The page loads this file as a plain script (PongMovingTargetOn);
 * game-logic.js requires it. The server side calls applyTo().
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PongMovingTargetOn = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  const OPTION = 'on';
  const KIND = 'moving';

  const POINTS    = 5;     // bonus points per hit (a still pickup gives 3)
  const COUNT     = 1;     // moving targets on the board at a time
  const RADIUS    = 12;    // px, half the side of the square target
  const SPEED     = 45;    // px per second, up or down
  const RANGE     = 100;   // px the target drifts either side of where it was placed
  const RESPAWN_S = 5;     // seconds before a hit target comes back
  const Y_MIN     = 80;    // px, the drift stays inside the middle of the board
  const Y_MAX     = 520;

  /** The targets config with the moving kind added (once). The input is not mutated. */
  function applyTo(config) {
    const kinds = config.kinds.slice();
    if (kinds.indexOf(KIND) === -1) kinds.push(KIND);
    return Object.assign({}, config, { kinds });
  }

  function makeMoving(cx, cy, dir) {
    return {
      kind: KIND, cx, cy, r: RADIUS, x: cx - RADIUS, y: cy - RADIUS, w: 2 * RADIUS, h: 2 * RADIUS, flash: 0,
      vy: SPEED * dir,
      minY: Math.max(Y_MIN, cy - RANGE),
      maxY: Math.min(Y_MAX, cy + RANGE),
    };
  }

  /** The targets to put on the board; `spot(r)` gives a free centre or null. */
  function place(spot) {
    const targets = [];
    for (let i = 0; i < COUNT; i++) {
      const p = spot(RADIUS);
      if (p) targets.push(makeMoving(p.cx, p.cy, i % 2 === 0 ? 1 : -1));
    }
    return targets;
  }

  /** A replacement target elsewhere, or null when no free spot was found. */
  function respawn(spot) {
    const p = spot(RADIUS);
    return p ? makeMoving(p.cx, p.cy, 1) : null;
  }

  /** Drift `target` for dt seconds, turning round at the ends of its range. */
  function move(target, dt) {
    let cy = target.cy + target.vy * dt;
    if (cy >= target.maxY) { cy = target.maxY; target.vy = -Math.abs(target.vy); }
    else if (cy <= target.minY) { cy = target.minY; target.vy = Math.abs(target.vy); }
    target.cy = cy;
    target.y = cy - target.r;
  }

  /** The ball touched the target (its box overlaps): it vanishes and its points are awarded. */
  function hit(ball, target) {
    return { points: POINTS, x: target.cx, y: target.cy, vanish: true };
  }

  return { OPTION, KIND, POINTS, COUNT, RADIUS, SPEED, RANGE, RESPAWN_S, applyTo, place, respawn, move, hit };
}));
