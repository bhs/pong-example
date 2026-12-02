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

const on = require('./ricochet-bumpers/on');
const off = require('./ricochet-bumpers/off');

function ricochetBumper(config, env = process.env) {
  switch (String(env.RICOCHET_BUMPER || '').trim().toLowerCase()) {
    case 'off':
      return off.applyTo(config);
    case 'on':
    default:
      return on.applyTo(config);
  }
}

module.exports = { ricochetBumper };
