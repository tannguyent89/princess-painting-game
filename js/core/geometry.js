/**
 * geometry.js — Coordinate mapping, zoom limits and a seeded RNG.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  const ZOOM = { min: 0.5, max: 3, step: 0.25 };

  /**
   * Maps a pointer position to canvas pixels using the element's on-screen rect,
   * which already reflects zoom and scroll.
   * @returns {{x: number, y: number}}
   */
  function clientToCanvas(clientX, clientY, rect, canvasW, canvasH) {
    return {
      x: ((clientX - rect.left) * canvasW) / rect.width,
      y: ((clientY - rect.top) * canvasH) / rect.height,
    };
  }

  /** @returns {number} zoom clamped to [min,max] and snapped to step */
  function clampZoom(z) {
    const snapped = Math.round(z / ZOOM.step) * ZOOM.step;
    return Math.min(ZOOM.max, Math.max(ZOOM.min, snapped));
  }

  /**
   * Small fast seeded PRNG.
   * @param {number} seed
   * @returns {() => number} values in [0, 1)
   */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  PG.Geometry = { ZOOM, clientToCanvas, clampZoom, mulberry32 };
})(typeof window !== 'undefined' ? window : globalThis);
