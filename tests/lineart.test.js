'use strict';
const test = require('node:test');
const assert = require('./helpers/assert');
const { loadPG } = require('./helpers/load');

const { LineArt } = loadPG(['js/core/lineart.js'], { Uint8Array, Uint8ClampedArray, Int32Array, Uint32Array });

/** White RGBA image with helpers to draw gray rectangles. */
function img(w, h, paper = 255) {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    rgba[i * 4] = rgba[i * 4 + 1] = rgba[i * 4 + 2] = paper;
    rgba[i * 4 + 3] = 255;
  }
  const set = (x, y, g) => {
    const i = (y * w + x) * 4;
    rgba[i] = rgba[i + 1] = rgba[i + 2] = g;
  };
  const rect = (x0, y0, x1, y1, g = 0) => {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) set(x, y, g);
  };
  /** outline of thickness t; gap = [gy0, gy1) cut in the left side */
  const box = (x0, y0, x1, y1, t = 2, g = 0, gap) => {
    rect(x0, y0, x1, y0 + t, g);
    rect(x0, y1 - t, x1, y1, g);
    rect(x1 - t, y0, x1, y1, g);
    if (gap) {
      rect(x0, y0, x0 + t, gap[0], g);
      rect(x0, gap[1], x0 + t, y1, g);
    } else rect(x0, y0, x0 + t, y1, g);
  };
  return { w, h, rgba, set, rect, box };
}

const count = (m) => m.reduce((n, v) => n + v, 0);

test('fit keeps the shape and picks landscape', () => {
  const f = LineArt.fit(4032, 3024);
  assert.equal(f.w, 1350);
  assert.equal(f.h, 900);
  assert.ok(Math.abs(f.dw / f.dh - 4032 / 3024) < 0.01, 'aspect kept');
  assert.ok(f.x >= 40 && f.y >= 40 && f.x + f.dw <= 1310 && f.y + f.dh <= 860, 'inside the margin');
  const p = LineArt.fit(600, 900);
  assert.equal(p.w, 900);
  assert.equal(p.h, 1350);
  assert.equal(LineArt.fit(100, 100).w, 900, 'square counts as portrait');
  const s = LineArt.fit(100, 100);
  assert.ok(Math.abs(s.x + s.dw / 2 - 450) <= 1 && Math.abs(s.y + s.dh / 2 - 675) <= 1, 'centred');
});

test('dark lines become ink, white paper does not', () => {
  const t = img(100, 100);
  t.box(20, 20, 80, 80);
  const m = LineArt.toMask(t.rgba, 100, 100);
  assert.equal(m[20 * 100 + 50], 1, 'top edge');
  assert.equal(m[50 * 100 + 21], 1, 'left edge');
  assert.equal(m[50 * 100 + 50], 0, 'centre');
  assert.equal(m[5 * 100 + 5], 0, 'corner');
});

test('shaded paper does not become ink', () => {
  const W = 300;
  const t = img(W, W);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) t.set(x, y, Math.round(250 - (100 * x) / W));
  for (let x = 0; x < W; x++) for (let y = 150; y < 152; y++) t.set(x, y, Math.round(250 - (100 * x) / W) - 90);
  const m = LineArt.toMask(t.rgba, W, W);
  let lineHits = 0;
  let other = 0;
  for (let x = 0; x < W; x++) if (m[150 * W + x] || m[151 * W + x]) lineHits++;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) if ((y < 149 || y > 152) && m[y * W + x]) other++;
  assert.ok(lineHits >= W * 0.98, 'line found along its whole length: ' + lineHits);
  assert.ok(other < W * W * 0.01, 'paper stays white: ' + other);
});

test('higher line strength never removes line pixels', () => {
  const t = img(120, 120);
  t.box(10, 10, 110, 110, 3, 225);
  t.rect(30, 60, 90, 61, 235);
  assert.ok(count(LineArt.toMask(t.rgba, 120, 120, 80)) >= count(LineArt.toMask(t.rgba, 120, 120, 20)));
  assert.ok(count(LineArt.toMask(t.rgba, 120, 120, 100)) > count(LineArt.toMask(t.rgba, 120, 120, 0)), 'the slider does something');
});

test('one-pixel gap is closed', () => {
  const t = img(100, 100);
  t.box(20, 20, 80, 80, 2, 0, [49, 50]);
  const inside = 50 * 100 + 50;
  const open = LineArt.analyze(LineArt.toMask(t.rgba, 100, 100), 100, 100);
  assert.equal(open.outside[open.labels[inside]], true, 'without thickening the inside leaks out');
  const closed = LineArt.analyze(LineArt.prepare(t.rgba, 100, 100, 50), 100, 100);
  assert.equal(closed.outside[closed.labels[inside]], false, 'thickening closes the gap');
});

test('thicken grows lines by one pixel', () => {
  const m = new Uint8Array(25);
  m[12] = 1;
  const t = LineArt.thicken(m, 5, 5);
  assert.deepEqual([...t].map((v, i) => (v ? i : -1)).filter((i) => i >= 0), [7, 11, 12, 13, 17]);
  assert.equal(m[7], 0, 'input untouched');
});

test('analyze finds enclosed areas and ignores specks', () => {
  const t = img(200, 100);
  t.box(10, 10, 90, 90);
  t.box(110, 10, 190, 90);
  t.box(40, 40, 47, 47, 2); // 3×3 inside: a speck
  const an = LineArt.analyze(LineArt.toMask(t.rgba, 200, 100), 200, 100);
  const a = an.labels[20 * 200 + 20];
  const b = an.labels[50 * 200 + 150];
  assert.ok(a > 0 && b > 0 && a !== b);
  assert.deepEqual([...an.counted].sort(), [a, b].sort());
  assert.equal(an.outside[an.labels[0]], true);
  assert.equal(an.labels[10 * 200 + 50], 0, 'line pixel has label 0');
  assert.deepEqual(an.lineBox, { x0: 10, y0: 10, x1: 189, y1: 89 });
});

test('regionPixels covers the area and its outline rim', () => {
  const t = img(100, 100);
  t.box(20, 20, 80, 80, 2);
  const an = LineArt.analyze(LineArt.toMask(t.rgba, 100, 100), 100, 100);
  const r = LineArt.regionPixels(an, an.labels[50 * 100 + 50]);
  const set = new Set(r.idx);
  assert.ok(set.has(50 * 100 + 50) && set.has(22 * 100 + 22), 'interior');
  assert.ok(set.has(21 * 100 + 50), 'rim of the outline');
  assert.ok(!set.has(20 * 100 + 50), 'outer side of the line');
  assert.ok(!set.has(10 * 100 + 10), 'outside');
  assert.deepEqual(r.box, { x: 21, y: 21, w: 58, h: 58 });
});

test('regionAt is 0 on a line and out of bounds', () => {
  const t = img(50, 50);
  t.box(10, 10, 40, 40);
  const an = LineArt.analyze(LineArt.toMask(t.rgba, 50, 50), 50, 50);
  assert.equal(LineArt.regionAt(an, 10, 25), 0);
  assert.equal(LineArt.regionAt(an, -1, 5), 0);
  assert.equal(LineArt.regionAt(an, 50, 5), 0);
  assert.ok(LineArt.regionAt(an, 25.6, 25.2) > 0, 'fractional points round down');
});

test('a fill over 70 % of the open page is a leak unless the page is mostly empty', () => {
  const big = img(100, 100);
  big.box(5, 5, 95, 95, 2, 0, [10, 90]); // big drawing with a wide gap
  const an = LineArt.analyze(LineArt.toMask(big.rgba, 100, 100), 100, 100);
  assert.equal(LineArt.isLeak(an, an.labels[0]), true);
  const ok = img(100, 100);
  ok.box(5, 5, 95, 95, 2);
  const an2 = LineArt.analyze(LineArt.toMask(ok.rgba, 100, 100), 100, 100);
  assert.equal(LineArt.isLeak(an2, an2.labels[50 * 100 + 50]), true, 'even a closed area over 70 % counts');
  assert.equal(LineArt.isLeak(an2, an2.labels[0]), false, 'the thin border outside is fine');
  const small = img(100, 100);
  small.box(2, 2, 30, 30);
  const an3 = LineArt.analyze(LineArt.toMask(small.rgba, 100, 100), 100, 100);
  assert.equal(LineArt.isLeak(an3, an3.labels[99 * 100 + 99]), false, 'mostly empty page: filling around it is fine');
});

test('completion is area-weighted over enclosed areas', () => {
  const t = img(200, 100);
  t.box(10, 10, 90, 90); // inside 76×76
  t.box(110, 10, 150, 50); // inside 36×36
  const an = LineArt.analyze(LineArt.toMask(t.rgba, 200, 100), 200, 100);
  const fill = new Uint8ClampedArray(200 * 100 * 4);
  assert.equal(LineArt.completion(an, fill), 0);
  const paint = (label) => an.labels.forEach((l, i) => l === label && (fill[i * 4 + 3] = 255));
  paint(an.labels[50 * 200 + 50]);
  const A = 76 * 76;
  const B = 36 * 36;
  assert.equal(LineArt.completion(an, fill), Math.round((100 * A) / (A + B)));
  paint(an.labels[30 * 200 + 130]);
  assert.equal(LineArt.completion(an, fill), 100);
});

test('completion falls back to all large areas when nothing is enclosed', () => {
  const t = img(100, 100);
  t.rect(0, 49, 100, 51); // a line across the whole page: two open halves
  const an = LineArt.analyze(LineArt.toMask(t.rgba, 100, 100), 100, 100);
  assert.equal(an.counted.length, 2);
  const fill = new Uint8ClampedArray(100 * 100 * 4);
  an.labels.forEach((l, i) => l === an.labels[0] && (fill[i * 4 + 3] = 255));
  assert.equal(LineArt.completion(an, fill), 50);
});

test('ink and mask round-trip', () => {
  const m = new Uint8Array([0, 1, 1, 0, 1, 0]);
  const ink = LineArt.maskToInk(m, 3, 2);
  assert.deepEqual([...ink.slice(4, 8)], [0, 0, 0, 255]);
  assert.deepEqual([...ink.slice(0, 4)], [0, 0, 0, 0]);
  assert.deepEqual([...LineArt.inkToMask(ink, 3, 2)], [...m]);
});

test('labelling a full-size page does not overflow the stack', () => {
  const t = img(1350, 900);
  for (let x = 0; x < 1350; x += 4) t.rect(x, 0, x + 1, 899); // a comb: one long snaking open area
  const an = LineArt.analyze(LineArt.toMask(t.rgba, 1350, 900), 1350, 900);
  assert.ok(an.sizes.length > 1);
});

test('a dark shadow can be cleared with the line-strength slider', () => {
  const W = 300;
  const t = img(W, W);
  // paper darkens 200 → 70 left to right (a strong hand shadow), a 2-px line 90 darker
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) t.set(x, y, Math.round(200 - (130 * x) / W));
  for (let x = 0; x < W; x++) for (let y = 150; y < 152; y++) t.set(x, y, Math.max(0, Math.round(200 - (130 * x) / W) - 90));
  const m = LineArt.toMask(t.rgba, W, W, 15);
  let other = 0;
  let lineHits = 0;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) if ((y < 149 || y > 152) && m[y * W + x]) other++;
  for (let x = 0; x < W; x++) if (m[150 * W + x] || m[151 * W + x]) lineHits++;
  assert.ok(other < W * W * 0.01, 'shaded paper stays white at low strength: ' + other);
  assert.ok(lineHits >= W * 0.98, 'the line is still found: ' + lineHits);
});

test('a tap in open background is not a leak; a small broken outline is', () => {
  // frameless page: a tall thin figure spanning most of the page, background open all around
  const W = 200, H = 300;
  const t = img(W, H);
  t.box(20, 10, 180, 290, 2); // lines span ~85 % of the page
  t.rect(20, 150, 180, 152); // splits it: two enclosed halves, background outside is the thin border
  const fig = img(W, H);
  fig.box(90, 10, 110, 290, 2); // a tall thin figure: line box ≈ 10 % wide, but tall
  fig.box(20, 140, 180, 160, 2); // arms reaching both sides: line box now spans most of the page
  const an = LineArt.analyze(LineArt.prepare(fig.rgba, W, H, 50), W, H);
  const bg = an.labels[5 * W + 5];
  assert.equal(LineArt.isLeak(an, bg), true, 'by size alone the background looks like a leak');
  assert.equal(LineArt.isRealLeak(an, 5, 5), false, 'but closing small gaps does not enclose it: it is background');
  // a big box with a 5-px break: closing the break encloses the tap point → a real leak
  const gap = img(W, H);
  gap.box(10, 10, 190, 290, 2, 0, [148, 153]);
  const an2 = LineArt.analyze(LineArt.prepare(gap.rgba, W, H, 50), W, H);
  const inside = an2.labels[150 * W + 100];
  assert.equal(LineArt.isLeak(an2, inside), true);
  assert.equal(LineArt.isRealLeak(an2, 100, 150), true);
});
