'use strict';

/**
 * lib/teleporter-pairs/off.js — the "off" option of the teleporter-pair Trait.
 *
 * Leaves the teleporter pair out of the product: no portals are placed, so the
 * ball is never moved and no teleport points are awarded. The other targets
 * are untouched.
 */

const OPTION = 'off';
const KIND = 'teleporter';

function applyTo(config) {
  return Object.assign({}, config, { kinds: config.kinds.filter((k) => k !== KIND) });
}

module.exports = { OPTION, KIND, applyTo };
