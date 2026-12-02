'use strict';

/**
 * lib/bonus-targets.js — the shared, pure core of the hittable bonus targets.
 *
 * Targets sit in the middle of the board, clear of the paddles and of the
 * random obstructions, in every game. Each kind's own behaviour lives in its
 * option's code (lib/pickup-targets/on.js, lib/ricochet-bumpers/on.js,
 * lib/teleporter-pairs/on.js); this module handles what they share: finding
 * free spots, placing targets, the hit test (aabbOverlap on each target's box),
 * awarding points into game.bonusScore, respawn timers and clearing.
 *
 * The state lives on `game`:
 *   targets      the targets on the board { kind, cx, cy, r, x, y, w, h, flash, ... }
 *   respawns     vanished targets waiting to come back { kind, timer }
 *   popups       hit feedback entries (shape is the feedback option's)
 *   bonusScore   bonus points earned this game (kept apart from the paddle scores)
 *   targetsPlaced  true once this point's targets have been placed
 *
 * `modules` maps a kind to its option code, `feedback` is the hit-feedback
 * option's code (or null). `rng` returns [0, 1) and is injectable for tests.
 *
 * The page loads this file as a plain script (PongBonusTargets); game-logic.js
 * requires it.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PongBonusTargets = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  const AREA = { x1: 250, x2: 550, y1: 80, y2: 520 };   // where centres may fall (middle of the board, clear of the paddles)
  const CENTRE = { x: 400, y: 300 };
  const SERVE_CLEARANCE = 80;     // px kept clear around the serve point
  const DEFAULT_GAP = 20;         // px between one target's edge and another's
  const OBSTRUCTION_REACH = 46;   // px, a circle that covers an obstruction bar
  const MAX_ATTEMPTS = 60;
  const FLASH_S = 0.25;           // how long a hit target flashes
  const RESPAWN_RETRY_S = 0.5;    // retry delay when no free spot was found

  /** Axis-aligned bounding-box overlap test (the same as game-logic.js's). */
  function aabbOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx &&
           ay < by + bh && ay + ah > by;
  }

  /** A target centred on (cx, cy) with radius r; x/y/w/h is its box. */
  function makeTarget(kind, cx, cy, r, extra) {
    return Object.assign({ kind, cx, cy, r, x: cx - r, y: cy - r, w: 2 * r, h: 2 * r, flash: 0 }, extra);
  }

  /**
   * A free centre for a circle of radius `r`, or null when none was found: in
   * AREA, off the serve point and `gap` px clear of every `taken` circle
   * ({ cx, cy, r }).
   */
  function freeSpot(rng, taken, r, gap = DEFAULT_GAP) {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const cx = AREA.x1 + rng() * (AREA.x2 - AREA.x1);
      const cy = AREA.y1 + rng() * (AREA.y2 - AREA.y1);
      if (Math.hypot(cx - CENTRE.x, cy - CENTRE.y) < SERVE_CLEARANCE + r) continue;
      if (taken.some((t) => Math.hypot(cx - t.cx, cy - t.cy) < r + t.r + gap)) continue;
      return { cx: Math.round(cx), cy: Math.round(cy) };
    }
    return null;
  }

  /** The circles a new target must stay clear of: placed targets and obstructions. */
  function takenCircles(game) {
    const taken = (game.targets || []).map((t) => ({ cx: t.cx, cy: t.cy, r: t.r }));
    for (const o of game.obstructions || []) taken.push({ cx: o.cx, cy: o.cy, r: OBSTRUCTION_REACH });
    return taken;
  }

  /** A spot finder that remembers what it hands out, for one placement. */
  function makeSpotFinder(game, rng) {
    const taken = takenCircles(game);
    return function spot(r, gap) {
      const p = freeSpot(rng, taken, r, gap);
      if (p) taken.push({ cx: p.cx, cy: p.cy, r });
      return p;
    };
  }

  /** Place a few targets of every kind in `kinds`. Returns the new targets. */
  function placeTargets(game, kinds, modules, rng = Math.random) {
    if (!game.targets) game.targets = [];
    const spot = makeSpotFinder(game, rng);
    const placed = [];
    for (const kind of kinds || []) {
      const mod = modules[kind];
      if (!mod) continue;
      for (const t of mod.place(spot)) {
        game.targets.push(t);
        placed.push(t);
      }
    }
    game.targetsPlaced = true;
    return placed;
  }

  /** Remove every target and pending respawn (point end, game end). Popups and the bonus score stay. */
  function clearTargets(game) {
    game.targets = [];
    game.respawns = [];
    game.targetsPlaced = false;
  }

  /** Start a game's bonus state from scratch: no targets, no popups, no bonus points. */
  function resetBonus(game) {
    clearTargets(game);
    game.popups = [];
    game.bonusScore = 0;
  }

  /**
   * Test `ball` ({ x, y, w, h, vx, vy, angle, speed }) against every target.
   * The box test is aabbOverlap; the kind's own `hit` then decides whether it
   * counts (a round bumper checks its circle) and what it does to the ball. A
   * hit awards its points to game.bonusScore, flashes the target and starts
   * the feedback. Returns the points awarded by this call.
   */
  function resolveHits(game, ball, modules, feedback, kinds) {
    let awarded = 0;
    for (const t of (game.targets || []).slice()) {
      if (!aabbOverlap(ball.x, ball.y, ball.w, ball.h, t.x, t.y, t.w, t.h)) continue;
      const mod = modules[t.kind];
      const result = mod && mod.hit(ball, t, game);
      if (!result) continue;
      awarded += result.points;
      game.bonusScore = (game.bonusScore || 0) + result.points;
      t.flash = FLASH_S;
      if (result.also) result.also.flash = FLASH_S;
      if (result.vanish) {
        game.targets = game.targets.filter((x) => x !== t);
        if (!game.respawns) game.respawns = [];
        game.respawns.push({ kind: t.kind, timer: mod.RESPAWN_S });
      }
      if (feedback) {
        if (!game.popups) game.popups = [];
        game.popups.push(feedback.makePopup(result.x, result.y, result.points, t.kind, FLASH_S));
      }
    }
    return awarded;
  }

  /**
   * Advance the target timers by dt seconds: flashes fade, cooldowns count
   * down, vanished targets come back elsewhere when their delay is up. The
   * kinds whose option code has a `move(target, dt)` drift on every call. The
 * first call of a point places its targets (so the random obstructions are
   * already down and the targets keep clear of them).
   */
  function tickTargets(game, dt, kinds, modules, rng = Math.random) {
    if (!game.targetsPlaced && kinds && kinds.length > 0) placeTargets(game, kinds, modules, rng);
    for (const t of game.targets || []) {
      if (t.flash > 0) t.flash = Math.max(0, t.flash - dt);
      if (t.cooldown > 0) t.cooldown = Math.max(0, t.cooldown - dt);
      const mod = modules[t.kind];
      if (mod && mod.move) mod.move(t, dt);   // optional: a kind that drifts moves itself
    }
    const waiting = [];
    let spot = null;
    for (const r of game.respawns || []) {
      r.timer -= dt;
      if (r.timer > 0) { waiting.push(r); continue; }
      const mod = modules[r.kind];
      if (!mod || !mod.respawn) continue;
      if (!spot) spot = makeSpotFinder(game, rng);
      const t = mod.respawn(spot);
      if (t) game.targets.push(t);
      else { r.timer = RESPAWN_RETRY_S; waiting.push(r); }
    }
    game.respawns = waiting;
  }

  /** Age the feedback entries by dt seconds; finished ones are dropped. */
  function tickPopups(game, dt, feedback) {
    game.popups = feedback ? feedback.tick(game.popups || [], dt) : [];
  }

  /** The score that is saved and ranked: the paddle score plus the bonus points. */
  function totalScore(playerScore, bonusScore) {
    return playerScore + (bonusScore || 0);
  }

  return {
    AREA, FLASH_S,
    aabbOverlap, makeTarget, freeSpot, placeTargets, clearTargets, resetBonus,
    resolveHits, tickTargets, tickPopups, totalScore,
  };
}));
