'use strict';

/**
 * lib/multi-hit-target.js — the one place the multi-hit-target Trait is read.
 *
 * MULTI_HIT_TARGET switches the multi-hit target (a sturdy target that needs
 * three hits, with a larger bonus on the last) on or off; it is one of the
 * switches of "kinds of hittable targets". Each option's code lives in
 * lib/multi-hit-targets/. The value is read per call (when the server
 * answers, never at build time); unset or unknown means 'off'.
 *
 * multiHitTarget(config) takes a bonus-targets config ({ kinds, feedback })
 * and returns it with the multi-hit kind added (on) or left out (off).
 */

const { dispatch } = require('./trait-reader');
const on = require('./multi-hit-targets/on');
const off = require('./multi-hit-targets/off');

const TRAIT = {
  name: 'multi-hit-target',
  env: 'MULTI_HIT_TARGET',
  default: 'off',
  options: ['on', 'off'],
  takesEffect: 'each_use',
};

function multiHitTarget(config, env = process.env) {
  return dispatch(TRAIT, env, (value) => (value === 'on' ? on : off).applyTo(config));
}

module.exports = { multiHitTarget };
