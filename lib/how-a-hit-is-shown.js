'use strict';

/**
 * lib/how-a-hit-is-shown.js — the one place the how-a-hit-is-shown Trait is
 * read.
 *
 * HOW_A_HIT_IS_SHOWN chooses the feedback a target hit gets. Each option's
 * code lives in lib/hit-feedbacks/. The value is read per call (when the
 * server answers, never at build time); unset or unknown means
 * 'floating-points-popup'.
 *
 * howAHitIsShown(config) takes a bonus-targets config ({ kinds, feedback })
 * and returns it with `feedback` set to the chosen option.
 */

const floatingPointsPopup = require('./hit-feedbacks/floating-points-popup');

function howAHitIsShown(config, env = process.env) {
  switch (String(env.HOW_A_HIT_IS_SHOWN || '').trim().toLowerCase()) {
    case 'floating-points-popup':
    default:
      return floatingPointsPopup.applyTo(config);
  }
}

module.exports = { howAHitIsShown };
