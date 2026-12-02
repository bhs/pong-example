'use strict';

/**
 * lib/effect-badge-placement.js — the one place the where-the-effect-badge-sits
 * Trait is read.
 *
 * WHERE_THE_EFFECT_BADGE_SITS chooses where the active-effects badge is drawn.
 * Each option's code lives in lib/effect-badge-placements/. Unset or unknown
 * means 'bottom-right-corner'.
 *
 * The Trait Reader is asked every time this runs and nothing here keeps the
 * choice, so a changed choice takes effect with no restart.
 */

const { readTrait } = require('./trait-reader');
const bottomRightCorner = require('./effect-badge-placements/bottom-right-corner');
const besidePlayerPaddle = require('./effect-badge-placements/beside-player-paddle');

function effectBadgePlacement(env = process.env) {
  const choice = readTrait({
    name: 'where-the-effect-badge-sits',
    env: 'WHERE_THE_EFFECT_BADGE_SITS',
    default: 'bottom-right-corner',
    options: ['bottom-right-corner', 'beside-player-paddle'],
    takesEffect: 'each_use',
  }, env);
  switch (choice) {
    case 'beside-player-paddle':
      return besidePlayerPaddle.clientConfig();
    case 'bottom-right-corner':
    default:
      return bottomRightCorner.clientConfig();
  }
}

module.exports = { effectBadgePlacement };
