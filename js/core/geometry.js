/**
 * geometry.js — Coordinate mapping, zoom limits and a seeded RNG.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  const ZOOM = { min: 0.5, max: 4, step: 0.25 };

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

  /**
   * Zoom while pinching: proportional to the change in finger distance, clamped, not snapped.
   * @returns {number}
   */
  function pinchZoom(startZoom, startDist, dist) {
    const z = startZoom * (dist / Math.max(1, startDist));
    return Math.min(ZOOM.max, Math.max(ZOOM.min, z));
  }

  /**
   * New scroll position that keeps the content point under `anchor` still when zooming.
   * @param {{x,y}} anchor client coordinates (e.g. the pinch centre)
   * @param {{left,top}} hostRect the scrolling container's client rect
   * @param {{left,top}} scroll the container's scroll position before zooming
   * @param {number} zoomBefore
   * @param {number} zoomAfter
   * @param {{x,y}} contentOffset where the zoomed content starts inside the scrolled area
   * @returns {{left: number, top: number}}
   */
  function zoomAnchorScroll(anchor, hostRect, scroll, zoomBefore, zoomAfter, contentOffset) {
    const ax = anchor.x - hostRect.left;
    const ay = anchor.y - hostRect.top;
    const cx = (ax + scroll.left - contentOffset.x) / zoomBefore;
    const cy = (ay + scroll.top - contentOffset.y) / zoomBefore;
    return { left: cx * zoomAfter + contentOffset.x - ax, top: cy * zoomAfter + contentOffset.y - ay };
  }

  PG.Geometry = { ZOOM, clientToCanvas, clampZoom, pinchZoom, zoomAnchorScroll, mulberry32 };
})(typeof window !== 'undefined' ? window : globalThis);
