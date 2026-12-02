'use strict';

/**
 * lib/multi-ball.js — the one place the multi-ball Trait is read.
 *
 * MULTI_BALL switches the Multi-ball pickup of the Power-Ups fun mode on or
 * off; it is one of the switches of "which pickups are in the game". Each
 * option's code lives in lib/multi-balls/. The value is read per call (when
 * the server answers, never at build time); unset or unknown means 'on'.
 *
 * multiBall(set, request) takes a power-up set config ({ set, kinds }) and returns it
 * with the Multi-ball pickup added (on) or left out (off).
 */

const { readTrait } = require('./trait-reader');
const on = require('./multi-balls/on');
const off = require('./multi-balls/off');

function multiBall(set, request, env = process.env) {
  // Asked of the Trait Reader on every call, with the request being served, so
  // a changed choice (or the request's own mark) takes effect with no restart.
  const choice = readTrait({
    name: 'multi-ball',
    env: 'MULTI_BALL',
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

module.exports = { multiBall };
