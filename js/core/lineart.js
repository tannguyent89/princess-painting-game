/**
 * lineart.js — Turns a grown-up's picture (a coloring page, a photo of one, a child's drawing)
 * into a coloring page, and answers questions about it. Pure functions on pixel arrays, so
 * Node can test them.
 *
 * mask = Uint8Array(w*h), 1 = line pixel. rgba = Uint8ClampedArray(w*h*4).
 *
 * Preparing: grayscale, then an adaptive threshold against the local mean (so paper shading
 * and photo shadows don't turn into black blobs), then lines thickened by 1 px so a small
 * break in an outline doesn't let the bucket leak.
 *
 * A big fill is only a leak when closing small gaps would enclose the tapped point (isRealLeak).
 *
 * Coloring: the open (non-line) pixels are labelled once into connected areas; the bucket
 * fills the area under the finger, the completion meter measures how much of the enclosed
 * area is colored.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  const PAGE = { portrait: { w: 900, h: 1350 }, landscape: { w: 1350, h: 900 }, margin: 40 };
  const MIN_REGION = 200; // enclosed areas smaller than this are specks between lines
  const LEAK = 0.7; // a fill over this share of the open page is a leak
  const MOSTLY_EMPTY = 0.3; // a drawing whose lines span less than this share of the page
  const RADIUS = 12; // local-mean window is (2R+1)²
  // always ink, whatever the surroundings, below this gray: 30 + strength (80 by default), so a
  // dark photo shadow can be cleared by sliding the strength down
  const darkFor = (strength) => 30 + strength;
  const CLOSE_PX = 4; // gaps up to ~2×this wide count as broken outlines (see isRealLeak)

  /**
   * Page size for a picture and where to draw it: aspect kept, centred inside the margin.
   * @returns {{w, h, x, y, dw, dh}}
   */
  function fit(srcW, srcH) {
    const page = srcW > srcH ? PAGE.landscape : PAGE.portrait;
    const bw = page.w - 2 * PAGE.margin;
    const bh = page.h - 2 * PAGE.margin;
    const s = Math.min(bw / srcW, bh / srcH);
    const dw = Math.max(1, Math.round(srcW * s));
    const dh = Math.max(1, Math.round(srcH * s));
    return { w: page.w, h: page.h, x: Math.round((page.w - dw) / 2), y: Math.round((page.h - dh) / 2), dw, dh };
  }

  /**
   * @param {number} [strength=50] 0–100: higher keeps fainter lines (and makes lines thicker)
   * @returns {Uint8Array} mask
   */
  function toMask(rgba, w, h, strength = 50) {
    const n = w * h;
    const gray = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = rgba[i * 4 + 3] / 255;
      const g = 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2];
      gray[i] = g * a + 255 * (1 - a); // transparent counts as white paper
    }
    // integral image, one extra row and column of zeros
    const W1 = w + 1;
    const sum = new Float64Array(W1 * (h + 1));
    for (let y = 0; y < h; y++) {
      let row = 0;
      for (let x = 0; x < w; x++) {
        row += gray[y * w + x];
        sum[(y + 1) * W1 + x + 1] = sum[y * W1 + x + 1] + row;
      }
    }
    const st = Math.max(0, Math.min(100, strength));
    const offset = 32 - 0.28 * st;
    const DARK = darkFor(st);
    const mask = new Uint8Array(n);
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - RADIUS);
      const y1 = Math.min(h, y + RADIUS + 1);
      for (let x = 0; x < w; x++) {
        const g = gray[y * w + x];
        if (g < DARK) {
          mask[y * w + x] = 1;
          continue;
        }
        const x0 = Math.max(0, x - RADIUS);
        const x1 = Math.min(w, x + RADIUS + 1);
        const s = sum[y1 * W1 + x1] - sum[y0 * W1 + x1] - sum[y1 * W1 + x0] + sum[y0 * W1 + x0];
        const mean = s / ((x1 - x0) * (y1 - y0));
        if (g < mean - offset) mask[y * w + x] = 1;
      }
    }
    return mask;
  }

  /** @returns {Uint8Array} a new mask with every line grown by 1 px (4-neighbours) */
  function thicken(mask, w, h) {
    const out = new Uint8Array(mask);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (!mask[i]) continue;
        if (x > 0) out[i - 1] = 1;
        if (x < w - 1) out[i + 1] = 1;
        if (y > 0) out[i - w] = 1;
        if (y < h - 1) out[i + w] = 1;
      }
    }
    return out;
  }

  function prepare(rgba, w, h, strength) {
    return thicken(toMask(rgba, w, h, strength), w, h);
  }

  /** @returns {Uint8ClampedArray} black, opaque lines on transparent */
  function maskToInk(mask, w, h) {
    const out = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) if (mask[i]) out[i * 4 + 3] = 255;
    return out;
  }

  function inkToMask(rgba, w, h) {
    const out = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) out[i] = rgba[i * 4 + 3] >= 128 ? 1 : 0;
    return out;
  }

  /**
   * Labels the open areas (4-connected) with an iterative scanline flood.
   * @returns {{w, h, mask, labels: Int32Array, sizes: number[], boxes: object[], outside: boolean[],
   *            open: number, lineBox: {x0,y0,x1,y1}|null, counted: number[]}}
   */
  function analyze(mask, w, h) {
    const labels = new Int32Array(w * h);
    const sizes = [0];
    const boxes = [null];
    const outside = [false];
    let open = 0;
    let lb = null;
    const stack = [];
    for (let start = 0; start < w * h; start++) {
      if (mask[start]) {
        const x = start % w;
        const y = (start - x) / w;
        if (!lb) lb = { x0: x, y0: y, x1: x, y1: y };
        else {
          if (x < lb.x0) lb.x0 = x;
          if (x > lb.x1) lb.x1 = x;
          lb.y1 = y;
        }
        continue;
      }
      if (labels[start]) continue;
      const k = sizes.length;
      let size = 0;
      let out = false;
      const box = { x0: w, y0: h, x1: -1, y1: -1 };
      stack.push(start);
      while (stack.length) {
        const seed = stack.pop();
        if (labels[seed]) continue;
        const sy = Math.floor(seed / w);
        const rowStart = sy * w;
        let l = seed - rowStart;
        let r = l;
        while (l > 0 && !mask[rowStart + l - 1] && !labels[rowStart + l - 1]) l--;
        while (r < w - 1 && !mask[rowStart + r + 1] && !labels[rowStart + r + 1]) r++;
        for (let x = l; x <= r; x++) labels[rowStart + x] = k;
        size += r - l + 1;
        if (l < box.x0) box.x0 = l;
        if (r > box.x1) box.x1 = r;
        if (sy < box.y0) box.y0 = sy;
        if (sy > box.y1) box.y1 = sy;
        if (l === 0 || r === w - 1 || sy === 0 || sy === h - 1) out = true;
        for (const ny of [sy - 1, sy + 1]) {
          if (ny < 0 || ny >= h) continue;
          const ns = ny * w;
          let inRun = false;
          for (let x = l; x <= r; x++) {
            const free = !mask[ns + x] && !labels[ns + x];
            if (free && !inRun) stack.push(ns + x);
            inRun = free;
          }
        }
      }
      sizes.push(size);
      boxes.push(box);
      outside.push(out);
      open += size;
    }
    let counted = [];
    for (let k = 1; k < sizes.length; k++) if (!outside[k] && sizes[k] >= MIN_REGION) counted.push(k);
    if (!counted.length) for (let k = 1; k < sizes.length; k++) if (sizes[k] >= MIN_REGION) counted.push(k);
    return { w, h, mask, labels, sizes, boxes, outside, open, lineBox: lb, counted };
  }

  /** @returns {number} area label under a canvas point; 0 on a line or outside the page */
  function regionAt(an, x, y) {
    const px = Math.floor(x);
    const py = Math.floor(y);
    if (px < 0 || py < 0 || px >= an.w || py >= an.h) return 0;
    return an.labels[py * an.w + px];
  }

  /**
   * The area's pixels plus the line pixels touching it, so the color tucks under the ink.
   * @returns {{idx: Uint32Array, box: {x, y, w, h}}}
   */
  function regionPixels(an, label) {
    const { w, h, labels, mask } = an;
    const b = an.boxes[label];
    const X0 = Math.max(0, b.x0 - 1);
    const Y0 = Math.max(0, b.y0 - 1);
    const X1 = Math.min(w - 1, b.x1 + 1);
    const Y1 = Math.min(h - 1, b.y1 + 1);
    const idx = [];
    let x0 = w;
    let y0 = h;
    let x1 = -1;
    let y1 = -1;
    for (let y = Y0; y <= Y1; y++) {
      for (let x = X0; x <= X1; x++) {
        const i = y * w + x;
        const hit = labels[i] === label || (mask[i] && ((x > 0 && labels[i - 1] === label) || (x < w - 1 && labels[i + 1] === label) || (y > 0 && labels[i - w] === label) || (y < h - 1 && labels[i + w] === label)));
        if (!hit) continue;
        idx.push(i);
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
    return { idx: Uint32Array.from(idx), box: { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } };
  }

  /** @returns {boolean} the fill would cover most of the page through a gap in a drawing */
  function isLeak(an, label) {
    if (!label || an.sizes[label] <= LEAK * an.open) return false;
    const lb = an.lineBox;
    const lineArea = lb ? (lb.x1 - lb.x0 + 1) * (lb.y1 - lb.y0 + 1) : 0;
    return lineArea >= MOSTLY_EMPTY * an.w * an.h;
  }

  /**
   * Whether a fill that isLeak() flagged really leaks through a small break in an outline:
   * closing gaps (lines grown CLOSE_PX more) encloses the tapped point. Open background around a
   * frameless drawing stays open, so tapping it fills the background instead of showing the gap hint.
   * The closed analysis is computed on first use and kept on the analysis.
   */
  function isRealLeak(an, x, y) {
    if (!an.closed) {
      let m = an.mask;
      for (let i = 0; i < CLOSE_PX; i++) m = thicken(m, an.w, an.h);
      an.closed = analyze(m, an.w, an.h);
    }
    const label = regionAt(an.closed, x, y);
    return label > 0 && !an.closed.outside[label];
  }

  /** @returns {number} 0–100: share of the counted (enclosed) area that has color */
  function completion(an, fillRgba) {
    const flag = new Uint8Array(an.sizes.length);
    let total = 0;
    for (const k of an.counted) {
      flag[k] = 1;
      total += an.sizes[k];
    }
    if (!total) return 0;
    let colored = 0;
    const L = an.labels;
    for (let i = 0; i < L.length; i++) if (flag[L[i]] && fillRgba[i * 4 + 3] > 0) colored++;
    return Math.round((100 * colored) / total);
  }

  PG.LineArt = { PAGE, MIN_REGION, LEAK, fit, toMask, thicken, prepare, maskToInk, inkToMask, analyze, regionAt, regionPixels, isLeak, isRealLeak, completion };
})(typeof window !== 'undefined' ? window : globalThis);
