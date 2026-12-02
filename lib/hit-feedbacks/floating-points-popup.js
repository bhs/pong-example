'use strict';

/**
 * lib/hit-feedbacks/floating-points-popup.js — the "floating-points-popup"
 * option of the how-a-hit-is-shown Trait (the default).
 *
 * A '+N' label appears at the hit location, rises and fades over LIFE_S (about
 * a second), and the target flashes briefly: a short ring is drawn at the hit
 * location for FLASH_S even when the target itself has vanished.
 *
 * The page loads this file as a plain script (PongFloatingPointsPopup) and
 * draws with draw(); game-logic.js requires it for makePopup / tick. The
 * server side calls applyTo().
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PongFloatingPointsPopup = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  const OPTION = 'floating-points-popup';

  const LIFE_S  = 1;      // seconds the label is visible
  const RISE_PX = 40;     // px the label rises over its life
  const FLASH_S = 0.25;   // seconds the hit flash lasts

  /** The targets config with this feedback chosen. The input is not mutated. */
  function applyTo(config) {
    return Object.assign({}, config, { feedback: OPTION });
  }

  /** A new popup for a hit worth `points` at (x, y) on a target of `kind`. */
  function makePopup(x, y, points, kind, flashS = FLASH_S) {
    return { x, y, kind, text: '+' + points, age: 0, life: LIFE_S, rise: RISE_PX, flashS };
  }

  /** Age every popup by dt seconds; returns those still alive. */
  function tick(popups, dt) {
    const alive = [];
    for (const p of popups) {
      p.age += dt;
      if (p.age < p.life) alive.push(p);
    }
    return alive;
  }

  /** Where the label is now, and how opaque (1 at birth, 0 at the end of its life). */
  function labelAt(popup) {
    const t = Math.min(1, popup.age / popup.life);
    return { x: popup.x, y: popup.y - popup.rise * t, alpha: 1 - t };
  }

  /** Draw every popup on `ctx`; `colours` maps a target kind to its colour. */
  function draw(ctx, popups, colours) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 20px monospace';
    for (const p of popups) {
      const colour = (colours && colours[p.kind]) || '#ffffff';
      if (p.age < p.flashS) {
        const f = p.age / p.flashS;
        ctx.globalAlpha = 1 - f;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 10 + 22 * f, 0, Math.PI * 2);
        ctx.stroke();
      }
      const l = labelAt(p);
      ctx.globalAlpha = l.alpha;
      ctx.fillStyle = colour;
      ctx.fillText(p.text, l.x, l.y);
    }
    ctx.restore();
  }

  return { OPTION, LIFE_S, RISE_PX, FLASH_S, applyTo, makePopup, tick, labelAt, draw };
}));
