'use strict';

/**
 * lib/moving-targets/off.js — the "off" option of the moving-target Trait (the
 * default).
 *
 * Leaves the moving target out of the product: it is never placed, so nothing
 * drifts and no moving-target points are awarded. The other targets are
 * untouched.
 */

const OPTION = 'off';
const KIND = 'moving';

function applyTo(config) {
  return Object.assign({}, config, { kinds: config.kinds.filter((k) => k !== KIND) });
}

module.exports = { OPTION, KIND, applyTo };
