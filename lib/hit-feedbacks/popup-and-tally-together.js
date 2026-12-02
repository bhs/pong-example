'use strict';

/**
 * lib/hit-feedbacks/popup-and-tally-together.js — the
 * "popup-and-tally-together" option of the how-a-hit-is-shown Trait.
 *
 * The floating '+N' popup appears at the hit (the floating-points-popup
 * option's code) and the HUD bonus tally also updates and flashes (the
 * bonus-tally-in-the-hud option's code), so the reward is visible both where
 * it happened and in the total.
 *
 * The page loads this file as a plain script (PongPopupAndTallyTogether) after
 * the two it combines. The server side calls applyTo().
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./floating-points-popup'), require('./bonus-tally-in-the-hud'));
  } else {
    root.PongPopupAndTallyTogether = factory(root.PongFloatingPointsPopup, root.PongBonusTallyInTheHud);
  }
}(typeof self !== 'undefined' ? self : this, function (popup, tally) {
  const OPTION = 'popup-and-tally-together';

  /** The targets config with this feedback chosen. The input is not mutated. */
  function applyTo(config) {
    return Object.assign({}, config, { feedback: OPTION });
  }

  /** A popup entry (it lives as long as the popup; the tally flashes while it is young). */
  function makePopup(x, y, points, kind, flashS) {
    return popup.makePopup(x, y, points, kind, flashS);
  }

  return {
    OPTION,
    applyTo,
    makePopup,
    tick: popup.tick,
    labelAt: popup.labelAt,
    draw: popup.draw,
    drawTally: tally.drawTally,
    tallyColour: tally.tallyColour,
  };
}));
