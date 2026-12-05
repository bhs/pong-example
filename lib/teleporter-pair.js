'use strict';

/**
 * lib/teleporter-pair.js — the one place the teleporter-pair Trait is read.
 *
 * TELEPORTER_PAIR switches the teleporter pair (two linked portals) on or
 * off; it is one of the switches of "kinds of hittable targets". Each
 * option's code lives in lib/teleporter-pairs/. The value is read per call
 * (when the server answers, never at build time); unset or unknown means 'on'.
 *
 * teleporterPair(config) takes a bonus-targets config ({ kinds, feedback })
 * and returns it with the teleporter kind added (on) or left out (off).
 */

const { dispatch } = require('./trait-reader');
const on = require('./teleporter-pairs/on');
const off = require('./teleporter-pairs/off');

const TRAIT = {
  name: 'teleporter-pair',
  env: 'TELEPORTER_PAIR',
  default: 'on',
  options: ['on', 'off'],
  takesEffect: 'each_use',
};

function teleporterPair(config, env = process.env) {
  return dispatch(TRAIT, env, (value) => (value === 'off' ? off : on).applyTo(config));
}

module.exports = { teleporterPair };
