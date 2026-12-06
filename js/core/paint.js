/**
 * paint.js — Compact undo history for the freehand paint layer.
 *
 * Storing a full 900×1350 RGBA copy per stroke costs ~4.9 MB each, which can crash
 * tablets after a few hundred strokes. Instead each stroke stores only the rectangle
 * it changed, layered on the previous state ("patch"). Every KEYFRAME_EVERY strokes a
 * full copy is taken so a chain never gets long and old patches can be freed.
 *
 * Every ref also carries W, H: the size of the whole layer it belongs to.
 * PaintRef = null                                   (empty canvas)
 *          | { kind: 'full', depth: 0, data }        (whole RGBA buffer)
 *          | { kind: 'patch', depth, base, x, y, w, h, data }
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  const KEYFRAME_EVERY = 10;

  /** @returns {object} a full keyframe owning `data` (W×H RGBA) */
  function full(W, H, data) {
    return { kind: 'full', depth: 0, w: W, h: H, W, H, data };
  }

  /**
   * @param {object|null} base previous PaintRef
   * @param {{x:number,y:number,w:number,h:number}} rect changed area
   * @param {Uint8ClampedArray} data RGBA of that area after the change
   */
  function patch(base, W, H, rect, data) {
    return { kind: 'patch', depth: (base ? base.depth : 0) + 1, base, x: rect.x, y: rect.y, w: rect.w, h: rect.h, W, H, data };
  }

  /**
   * Next PaintRef after a stroke: a patch, or a full keyframe when the chain is long.
   * @param {(rect) => Uint8ClampedArray} read reads RGBA of a rect from the live canvas
   */
  function next(base, W, H, rect, read) {
    if ((base ? base.depth : 0) + 1 > KEYFRAME_EVERY) return full(W, H, read({ x: 0, y: 0, w: W, h: H }));
    return patch(base, W, H, rect, read(rect));
  }

  /** Writes the image a PaintRef describes into `out` (W×H RGBA). */
  function render(ref, out, W, H) {
    if (!ref) {
      out.fill(0);
      return;
    }
    if (ref.kind === 'full') {
      out.set(ref.data);
      return;
    }
    render(ref.base, out, W, H);
    for (let j = 0; j < ref.h; j++) {
      out.set(ref.data.subarray(j * ref.w * 4, (j + 1) * ref.w * 4), ((ref.y + j) * W + ref.x) * 4);
    }
  }

  /** @returns {number} bytes held by this ref's own chain down to its keyframe */
  function bytes(ref) {
    let n = 0;
    for (let r = ref; r; r = r.kind === 'patch' ? r.base : null) n += r.data.length;
    return n;
  }

  PG.Paint = { KEYFRAME_EVERY, full, patch, next, render, bytes };
})(typeof window !== 'undefined' ? window : globalThis);
