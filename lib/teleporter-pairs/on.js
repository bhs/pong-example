'use strict';

/**
 * lib/teleporter-pairs/on.js — the "on" option of the teleporter-pair Trait
 * (the default).
 *
 * Two linked portals. A ball that touches one awards POINTS and reappears from
 * the other with its velocity (direction and speed) preserved. Both portals
 * then rest for COOLDOWN_S so the ball cannot go straight back in.
 *
 * The page loads this file as a plain script (PongTeleporterPairOn);
 * game-logic.js requires it. The server side calls applyTo().
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PongTeleporterPairOn = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  const OPTION = 'on';
  const KIND = 'teleporter';

  const POINTS     = 2;     // bonus points per teleport
  const RADIUS     = 18;    // px, each portal
  const COOLDOWN_S = 0.6;   // seconds both portals rest after a teleport
  const MIN_GAP    = 140;   // px kept between the two portals
  const CANVAS_H   = 600;

  /** The targets config with the teleporter kind added (once). The input is not mutated. */
  function applyTo(config) {
    const kinds = config.kinds.slice();
    if (kinds.indexOf(KIND) === -1) kinds.push(KIND);
    return Object.assign({}, config, { kinds });
  }

  function makePortal(portal, cx, cy) {
    return {
      kind: KIND, portal, cx, cy, r: RADIUS,
      x: cx - RADIUS, y: cy - RADIUS, w: 2 * RADIUS, h: 2 * RADIUS, flash: 0, cooldown: 0,
    };
  }

  /** The two portals to put on the board; `spot(r, gap)` gives a free centre or null. */
  function place(spot) {
    const a = spot(RADIUS);
    if (!a) return [];
    const b = spot(RADIUS, MIN_GAP);
    if (!b) return [];
    return [makePortal('a', a.cx, a.cy), makePortal('b', b.cx, b.cy)];
  }

  /**
   * Send `ball` ({ x, y, w, h, vx, vy, angle }) through `portal` when it
   * touches it and the pair is not resting: it comes out of the other portal,
   * just outside it, travelling the way it was. Returns { points, x, y, also }
   * on a teleport (`also` is the exit portal) and null otherwise.
   */
  function hit(ball, portal, game) {
    if (portal.cooldown > 0) return null;
    const br = ball.w / 2;
    const dist = Math.hypot(ball.x + br - portal.cx, ball.y + ball.h / 2 - portal.cy);
    if (dist >= portal.r + br) return null;
    const exit = (game.targets || []).find((t) => t.kind === KIND && t !== portal);
    if (!exit) return null;

    const speed = Math.hypot(ball.vx, ball.vy);
    const ux = speed > 0 ? ball.vx / speed : Math.cos(ball.angle);
    const uy = speed > 0 ? ball.vy / speed : Math.sin(ball.angle);
    const reach = exit.r + br + 4;
    ball.x = exit.cx + ux * reach - br;
    ball.y = Math.max(0, Math.min(CANVAS_H - ball.h, exit.cy + uy * reach - ball.h / 2));
    portal.cooldown = COOLDOWN_S;
    exit.cooldown = COOLDOWN_S;
    return { points: POINTS, x: portal.cx, y: portal.cy, also: exit };
  }

  return { OPTION, KIND, POINTS, RADIUS, COOLDOWN_S, applyTo, place, hit };
}));
