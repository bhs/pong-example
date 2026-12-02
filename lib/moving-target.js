'use strict';

/**
 * lib/moving-target.js — the one place the moving-target Trait is read.
 *
 * MOVING_TARGET switches the moving target (a target that drifts up and down
 * the board and awards more points than a still pickup) on or off; it is one
 * of the switches of "kinds of hittable targets". Each option's code lives in
 * lib/moving-targets/. The value is read per call (when the server answers,
 * never at build time); unset or unknown means 'off'.
 *
 * movingTarget(config) takes a bonus-targets config ({ kinds, feedback }) and
 * returns it with the moving kind added (on) or left out (off).
 */

const { dispatch } = require('./trait-reader');
const on = require('./moving-targets/on');
const off = require('./moving-targets/off');

const TRAIT = {
  name: 'moving-target',
  env: 'MOVING_TARGET',
  default: 'off',
  options: ['on', 'off'],
  takesEffect: 'each_use',
};

function movingTarget(config, env = process.env) {
  return dispatch(TRAIT, env, (value) => (value === 'on' ? on : off).applyTo(config));
}

module.exports = { movingTarget };
