'use strict';

/**
 * lib/ricochet-bumper.js — the one place the ricochet-bumper Trait is read.
 *
 * RICOCHET_BUMPER switches the ricochet bumper (a round bumper that reflects
 * the ball like a pinball bumper) on or off; it is one of the switches of
 * "kinds of hittable targets". Each option's code lives in
 * lib/ricochet-bumpers/. The value is read per call (when the server answers,
 * never at build time); unset or unknown means 'on'.
 *
 * ricochetBumper(config) takes a bonus-targets config ({ kinds, feedback })
 * and returns it with the bumper kind added (on) or left out (off).
 */

const { dispatch } = require('./trait-reader');
const on = require('./ricochet-bumpers/on');
const off = require('./ricochet-bumpers/off');

const TRAIT = {
  name: 'ricochet-bumper',
  env: 'RICOCHET_BUMPER',
  default: 'on',
  options: ['on', 'off'],
  takesEffect: 'each_use',
};

function ricochetBumper(config, env = process.env) {
  return dispatch(TRAIT, env, (value) => (value === 'off' ? off : on).applyTo(config));
}

module.exports = { ricochetBumper };
