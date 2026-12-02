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
const bonusTallyInTheHud = require('./hit-feedbacks/bonus-tally-in-the-hud');
const burstAndScorePulse = require('./hit-feedbacks/burst-and-score-pulse');
const popupAndTallyTogether = require('./hit-feedbacks/popup-and-tally-together');

const TRAIT = {
  name: 'how-a-hit-is-shown',
  env: 'HOW_A_HIT_IS_SHOWN',
  default: 'floating-points-popup',
  options: [
    'floating-points-popup',
    'bonus-tally-in-the-hud',
    'burst-and-score-pulse',
    'popup-and-tally-together',
  ],
  takesEffect: 'each_use',
};

function howAHitIsShown(config, env = process.env) {
  return dispatch(TRAIT, env, (value) => {
    switch (value) {
      case 'bonus-tally-in-the-hud':
        return bonusTallyInTheHud.applyTo(config);
      case 'burst-and-score-pulse':
        return burstAndScorePulse.applyTo(config);
      case 'popup-and-tally-together':
        return popupAndTallyTogether.applyTo(config);
      case 'floating-points-popup':
      default:
        return floatingPointsPopup.applyTo(config);
    }
  });
}

module.exports = { howAHitIsShown };
