/**
 * Application Bootstrap for Conduit Spectroscope.
 */
(function (global) {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    const game = new global.Conduit.Game('gameCanvas');
    game.start();

    // Expose active instance for diagnostics and phase verification
    global.__conduitGame = game;
  });
})(window);
