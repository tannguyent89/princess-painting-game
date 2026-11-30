/**
 * install.js — Should Home show the "add me to your Home Screen" picture guide?
 * Only on iPad/iPhone Safari that isn't already running as an installed app.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  /**
   * @param {{ua: string, maxTouchPoints: number, standalone: boolean,
   *          displayModeStandalone: boolean, dismissed: boolean}} env
   * @returns {boolean}
   */
  function needsHint(env) {
    if (env.dismissed || env.standalone || env.displayModeStandalone) return false;
    const ua = env.ua || '';
    // iPadOS Safari reports itself as a Mac; a touch screen gives it away
    const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && env.maxTouchPoints > 1);
    const iphone = /iPhone|iPod/.test(ua);
    const safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|Chrome|Android/.test(ua);
    return (ipad || iphone) && safari;
  }

  /** Reads the current browser's values for needsHint. */
  function currentEnv(dismissed) {
    const nav = root.navigator || {};
    return {
      ua: nav.userAgent || '',
      maxTouchPoints: nav.maxTouchPoints || 0,
      standalone: nav.standalone === true,
      displayModeStandalone: !!(root.matchMedia && root.matchMedia('(display-mode: standalone)').matches),
      dismissed: !!dismissed,
    };
  }

  PG.Install = { needsHint, currentEnv };
})(typeof window !== 'undefined' ? window : globalThis);
