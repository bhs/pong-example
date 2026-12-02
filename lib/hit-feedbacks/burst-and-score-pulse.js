'use strict';

/**
 * lib/hit-feedbacks/burst-and-score-pulse.js — the "burst-and-score-pulse"
 * option of the how-a-hit-is-shown Trait.
 *
 * The target breaks into a short particle burst at the hit location (over
 * BURST_S seconds) and the main score text briefly scales up (over PULSE_S)
 * and shows the new total (paddle points plus bonus points).
 *
 * The page loads this file as a plain script (PongBurstAndScorePulse), draws
 * the burst with draw() and the score with drawScore(). The server side calls
 * applyTo().
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PongBurstAndScorePulse = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  const OPTION = 'burst-and-score-pulse';

  const BURST_S   = 0.5;    // seconds the particles live
  const PULSE_S   = 0.35;   // seconds the score text pulses
  const PARTICLES = 10;     // particles per burst
  const SPREAD_PX = 46;     // px a particle travels over its life (slowest)
  const PULSE_MAX = 0.6;    // extra scale at the top of the pulse

  /** The targets config with this feedback chosen. The input is not mutated. */
  function applyTo(config) {
    return Object.assign({}, config, { feedback: OPTION });
  }

  /** A new burst for a hit worth `points` at (x, y) on a target of `kind`. */
  function makePopup(x, y, points, kind, flashS = 0.25) {
    const particles = [];
    for (let i = 0; i < PARTICLES; i++) {
      particles.push({
        angle: (i / PARTICLES) * Math.PI * 2,
        reach: SPREAD_PX * (i % 2 === 0 ? 1 : 0.65),   // alternate long and short sparks
      });
    }
    return { x, y, kind, text: '+' + points, points, age: 0, life: BURST_S, flashS, particles };
  }

  /** Age every burst by dt seconds; returns those still alive. */
  function tick(popups, dt) {
    const alive = [];
    for (const p of popups) {
      p.age += dt;
      if (p.age < p.life) alive.push(p);
    }
    return alive;
  }

  /** Where one particle of `burst` is now, and how opaque (1 at birth, 0 at the end of its life). */
  function particleAt(burst, particle) {
    const t = Math.min(1, burst.age / burst.life);
    return {
      x: burst.x + Math.cos(particle.angle) * particle.reach * t,
      y: burst.y + Math.sin(particle.angle) * particle.reach * t,
      alpha: 1 - t,
    };
  }

  /** The scale of the score text: 1 at rest, peaking mid-pulse after a hit. */
  function scoreScale(popups) {
    let scale = 1;
    for (const p of popups) {
      if (p.age >= PULSE_S) continue;
      scale = Math.max(scale, 1 + PULSE_MAX * Math.sin(Math.PI * p.age / PULSE_S));
    }
    return scale;
  }

  /** True while the score text is pulsing. */
  function isPulsing(popups) {
    return popups.some((p) => p.age < PULSE_S);
  }

  /** Draw every burst on `ctx`; `colours` maps a target kind to its colour. */
  function draw(ctx, popups, colours) {
    ctx.save();
    for (const p of popups) {
      ctx.fillStyle = (colours && colours[p.kind]) || '#ffffff';
      for (const particle of p.particles) {
        const at = particleAt(p, particle);
        ctx.globalAlpha = at.alpha;
        ctx.fillRect(at.x - 2, at.y - 2, 4, 4);
      }
    }
    ctx.restore();
  }

  /**
   * Draw the player's score centred on (x, y) (the top of the text): while it
   * pulses it is scaled up and shows the total. Returns true when it drew, false
   * when the caller should draw the score as usual.
   */
  function drawScore(ctx, popups, playerScore, bonusScore, x, y) {
    if (!isPulsing(popups)) return false;
    const scale = scoreScale(popups);
    ctx.save();
    ctx.translate(x, y + 24);
    ctx.scale(scale, scale);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 48px monospace';
    ctx.fillStyle = '#ffd54f';
    ctx.fillText(String(playerScore + (bonusScore || 0)), 0, 0);
    ctx.restore();
    return true;
  }

  return {
    OPTION, BURST_S, PULSE_S, PARTICLES,
    applyTo, makePopup, tick, particleAt, scoreScale, isPulsing, draw, drawScore,
  };
}));
