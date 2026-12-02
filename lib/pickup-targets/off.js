'use strict';

/**
 * lib/pickup-targets/off.js — the "off" option of the pickup-target Trait.
 *
 * Leaves the pickup target out of the product: it is never placed, so nothing
 * vanishes and no pickup points are awarded. The other targets are untouched.
 */

const OPTION = 'off';
const KIND = 'pickup';

function applyTo(config) {
  return Object.assign({}, config, { kinds: config.kinds.filter((k) => k !== KIND) });
}

module.exports = { OPTION, KIND, applyTo };
