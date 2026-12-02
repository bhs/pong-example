'use strict';

/**
 * lib/slow-mo.js — the one place the slow-mo Trait is read.
 *
 * SLOW_MO switches the Slow-Mo pickup of the Power-Ups fun mode on or off; it
 * is one of the switches of "which pickups are in the game". Each option's code
 * lives in lib/slow-mos/. The value is read per call (when the server answers,
 * never at build time); unset or unknown means 'on'.
 *
 * slowMo(set, request) takes a power-up set config ({ set, kinds }) and returns it with
 * the Slow-Mo pickup kept (on) or left out (off).
 */

const { readTrait } = require('./trait-reader');
const on = require('./slow-mos/on');
const off = require('./slow-mos/off');

function slowMo(set, request, env = process.env) {
  // Asked of the Trait Reader on every call, with the request being served, so
  // a changed choice (or the request's own mark) takes effect with no restart.
  const choice = readTrait({
    name: 'slow-mo',
    env: 'SLOW_MO',
    default: 'on',
    options: ['on', 'off'],
    takesEffect: 'each_request',
  }, env, request);
  switch (choice) {
    case 'off':
      return off.applyTo(set);
    case 'on':
    default:
      return on.applyTo(set);
  }
}

module.exports = { slowMo };
