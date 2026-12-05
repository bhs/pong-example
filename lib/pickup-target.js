'use strict';

/**
 * lib/pickup-target.js — the one place the pickup-target Trait is read.
 *
 * PICKUP_TARGET switches the pickup target (a small target that vanishes when
 * the ball touches it and respawns elsewhere) on or off; it is one of the
 * switches of "kinds of hittable targets". Each option's code lives in
 * lib/pickup-targets/. The value is read per call (when the server answers,
 * never at build time); unset or unknown means 'on'.
 *
 * pickupTarget(config) takes a bonus-targets config ({ kinds, feedback }) and
 * returns it with the pickup kind added (on) or left out (off).
 */

const { dispatch } = require('./trait-reader');
const on = require('./pickup-targets/on');
const off = require('./pickup-targets/off');

const TRAIT = {
  name: 'pickup-target',
  env: 'PICKUP_TARGET',
  default: 'on',
  options: ['on', 'off'],
  takesEffect: 'each_use',
};

function pickupTarget(config, env = process.env) {
  return dispatch(TRAIT, env, (value) => (value === 'off' ? off : on).applyTo(config));
}

module.exports = { pickupTarget };
