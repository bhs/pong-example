'use strict';

/**
 * lib/ricochet-bumpers/on.js — the "on" option of the ricochet-bumper Trait
 * (the default).
 *
 * A round bumper that reflects the ball off its surface like a pinball
 * bumper: the ball's velocity is mirrored about the normal at the point of
 * contact (angle out equals angle in, speed unchanged) and the ball is pushed
 * back out. Each hit awards POINTS; the bumper stays on the board. A few
 * (COUNT) are placed at a time.
 *
 * The page loads this file as a plain script (PongRicochetBumperOn);
 * game-logic.js requires it. The server side calls applyTo().
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PongRicochetBumperOn = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  const OPTION = 'on';
  const KIND = 'bumper';

  const POINTS = 1;    // bonus points per hit
  const COUNT  = 2;    // bumpers on the board at a time
  const RADIUS = 22;   // px

  /** The targets config with the bumper kind added (once). The input is not mutated. */
  function applyTo(config) {
    const kinds = config.kinds.slice();
    if (kinds.indexOf(KIND) === -1) kinds.push(KIND);
    return Object.assign({}, config, { kinds });
  }

  /** The bumpers to put on the board; `spot(r)` gives a free centre or null. */
  function place(spot) {
    const targets = [];
    for (let i = 0; i < COUNT; i++) {
      const p = spot(RADIUS);
      if (p) {
        targets.push({
          kind: KIND, cx: p.cx, cy: p.cy, r: RADIUS,
          x: p.cx - RADIUS, y: p.cy - RADIUS, w: 2 * RADIUS, h: 2 * RADIUS, flash: 0,
        });
      }
    }
    return targets;
  }

  /**
   * Reflect `ball` ({ x, y, w, h, vx, vy, angle }; box top-left, treated as a
   * circle through its centre) off `bumper` when it touches the surface while
   * moving into it. Returns { points, x, y } (the contact point) on a hit and
   * null otherwise; a ball already moving away is left alone so it cannot
   * stick.
   */
  function hit(ball, bumper) {
    const br = ball.w / 2;
    const dx = ball.x + br - bumper.cx;
    const dy = ball.y + ball.h / 2 - bumper.cy;
    const dist = Math.hypot(dx, dy);
    if (dist >= bumper.r + br) return null;

    let nx;
    let ny;
    if (dist > 0) {
      nx = dx / dist; ny = dy / dist;
    } else {                       // centre on centre: leave against the direction of travel
      const v = Math.hypot(ball.vx, ball.vy) || 1;
      nx = -ball.vx / v; ny = -ball.vy / v;
    }
    const dot = ball.vx * nx + ball.vy * ny;
    if (dot >= 0) return null;

    ball.vx -= 2 * dot * nx;
    ball.vy -= 2 * dot * ny;
    ball.angle = Math.atan2(ball.vy, ball.vx);
    const reach = bumper.r + br + 0.5;
    ball.x = bumper.cx + nx * reach - br;
    ball.y = bumper.cy + ny * reach - ball.h / 2;
    return { points: POINTS, x: bumper.cx + nx * bumper.r, y: bumper.cy + ny * bumper.r };
  }

  return { OPTION, KIND, POINTS, COUNT, RADIUS, applyTo, place, hit };
}));
