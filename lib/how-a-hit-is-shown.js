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

const { dispatch } = require('./trait-reader');
const floatingPointsPopup = require('./hit-feedbacks/floating-points-popup');

const TRAIT = {
  name: 'how-a-hit-is-shown',
  env: 'HOW_A_HIT_IS_SHOWN',
  default: 'floating-points-popup',
  options: ['floating-points-popup'],
  takesEffect: 'each_use',
};

function howAHitIsShown(config, env = process.env) {
  return dispatch(TRAIT, env, (value) => {
    switch (value) {
      case 'floating-points-popup':
      default:
        return floatingPointsPopup.applyTo(config);
    }
  });
}

module.exports = { howAHitIsShown };
