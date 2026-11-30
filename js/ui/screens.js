/**
 * screens.js — Full-screen views (Home, picker, coloring, My Art) and the switches between them.
 * Each view is a <section class="screen">; only the active one is shown. Switches slide/fade
 * for ~250 ms, or happen instantly when the device asks for reduced motion.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  const DURATION = 250;
  const screens = new Map();
  let current = null;

  const reducedMotion = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /**
   * @param {string} name
   * @param {{el: HTMLElement, onShow?: (params: object) => (void|Promise), onHide?: () => void}} def
   */
  function register(name, def) {
    screens.set(name, def);
  }

  /**
   * Shows a screen. Re-showing the current screen re-runs its onShow.
   * @param {string} name
   * @param {object} [params] passed to onShow
   * @returns {Promise<void>} resolves when the screen is visible
   */
  async function show(name, params = {}) {
    const next = screens.get(name);
    if (!next) throw new Error('Unknown screen: ' + name);
    const prev = current && current !== name ? screens.get(current) : null;
    if (prev && prev.onHide) prev.onHide();
    current = name;
    if (prev) prev.el.classList.remove('active', 'entering');
    next.el.classList.add('active');
    if (next.onShow) await next.onShow(params);
    if (!prev || reducedMotion()) return;
    next.el.classList.add('entering');
    await new Promise((r) => setTimeout(r, DURATION));
    next.el.classList.remove('entering');
  }

  PG.Screens = { register, show, current: () => current, DURATION };
})(typeof window !== 'undefined' ? window : globalThis);
