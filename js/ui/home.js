/**
 * home.js — Home screen helpers: the loading splash and iOS gesture guards.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  const MIN_SPLASH_MS = 600; // long enough not to flash

  /**
   * Shows Home behind the splash, then fades the splash out once `ready` settles
   * (and at least MIN_SPLASH_MS has passed).
   * @param {Promise} ready
   */
  function bootSplash(ready) {
    const splash = document.getElementById('splash');
    const started = Date.now();
    PG.Screens.show('home');
    const done = () => {
      const wait = Math.max(0, MIN_SPLASH_MS - (Date.now() - started));
      setTimeout(() => splash && splash.classList.add('hidden'), wait);
    };
    Promise.resolve(ready).then(done, done);
  }

  /** Stops iPad Safari's pinch-the-page, double-tap zoom and bounce inside the game. */
  function guardGestures(rootEl = document) {
    rootEl.addEventListener('gesturestart', (e) => e.preventDefault());
    rootEl.addEventListener('gesturechange', (e) => e.preventDefault());
    rootEl.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
  }

  PG.Home = { bootSplash, guardGestures, MIN_SPLASH_MS };
})(typeof window !== 'undefined' ? window : globalThis);
