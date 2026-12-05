'use strict';

/**
 * lib/ricochet-bumpers/off.js — the "off" option of the ricochet-bumper Trait.
 *
 * Leaves the ricochet bumper out of the product: it is never placed, so the
 * ball is never reflected by one and no bumper points are awarded. The other
 * targets are untouched.
 */

const OPTION = 'off';
const KIND = 'bumper';

function applyTo(config) {
  return Object.assign({}, config, { kinds: config.kinds.filter((k) => k !== KIND) });
}

module.exports = { OPTION, KIND, applyTo };
