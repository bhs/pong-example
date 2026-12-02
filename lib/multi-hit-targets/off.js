'use strict';

/**
 * lib/multi-hit-targets/off.js — the "off" option of the multi-hit-target
 * Trait (the default).
 *
 * Leaves the multi-hit target out of the product: it is never placed, so no
 * multi-hit points are awarded. The other targets are untouched.
 */

const OPTION = 'off';
const KIND = 'multihit';

function applyTo(config) {
  return Object.assign({}, config, { kinds: config.kinds.filter((k) => k !== KIND) });
}

module.exports = { OPTION, KIND, applyTo };
