'use strict';
const test = require('node:test');
const assert = require('./helpers/assert');
const { loadPG } = require('./helpers/load');

const { Paint } = loadPG(['js/core/paint.js']);
const W = 20, H = 10;

/** Full RGBA buffer where pixel (x,y) has red = v inside rect, else 0. */
function canvasWith(rects) {
  const d = new Uint8ClampedArray(W * H * 4);
  for (const [x, y, w, h, v] of rects) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { d[(j * W + i) * 4] = v; d[(j * W + i) * 4 + 3] = 255; }
  return d;
}
const readRect = (full, r) => {
  const out = new Uint8ClampedArray(r.w * r.h * 4);
  for (let j = 0; j < r.h; j++) out.set(full.subarray(((r.y + j) * W + r.x) * 4, ((r.y + j) * W + r.x + r.w) * 4), j * r.w * 4);
  return out;
};

test('patch on empty base renders the changed area only', () => {
  const full = canvasWith([[2, 2, 3, 3, 200]]);
  const rect = { x: 1, y: 1, w: 5, h: 5 };
  const ref = Paint.patch(null, W, H, rect, readRect(full, rect));
  assert.equal(ref.kind, 'patch');
  assert.ok(Paint.bytes(ref) < W * H * 4);
  const out = new Uint8ClampedArray(W * H * 4);
  Paint.render(ref, out, W, H);
  assert.deepEqual(Array.from(out), Array.from(full));
});

test('chained patches render the latest state and earlier refs still render theirs', () => {
  const s1 = canvasWith([[0, 0, 4, 4, 100]]);
  const r1 = { x: 0, y: 0, w: 4, h: 4 };
  const a = Paint.patch(null, W, H, r1, readRect(s1, r1));
  const s2 = canvasWith([[0, 0, 4, 4, 100], [10, 5, 4, 4, 50]]);
  const r2 = { x: 10, y: 5, w: 4, h: 4 };
  const b = Paint.patch(a, W, H, r2, readRect(s2, r2));
  const out = new Uint8ClampedArray(W * H * 4);
  Paint.render(b, out, W, H);
  assert.deepEqual(Array.from(out), Array.from(s2));
  Paint.render(a, out, W, H);
  assert.deepEqual(Array.from(out), Array.from(s1));
});

test('a full keyframe is taken every KEYFRAME_EVERY patches so chains stay short', () => {
  let ref = null;
  const full = canvasWith([[1, 1, 2, 2, 9]]);
  for (let i = 0; i < Paint.KEYFRAME_EVERY + 1; i++) ref = Paint.next(ref, W, H, { x: 1, y: 1, w: 2, h: 2 }, (r) => readRect(full, r));
  assert.equal(ref.kind, 'full');
  assert.equal(ref.depth, 0);
  const out = new Uint8ClampedArray(W * H * 4);
  Paint.render(ref, out, W, H);
  assert.deepEqual(Array.from(out), Array.from(full));
});

test('full() wraps a whole buffer', () => {
  const full = canvasWith([[0, 0, W, H, 7]]);
  const ref = Paint.full(W, H, full);
  const out = new Uint8ClampedArray(W * H * 4);
  Paint.render(ref, out, W, H);
  assert.deepEqual(Array.from(out), Array.from(full));
  Paint.render(null, out, W, H);
  assert.equal(out.reduce((a, b) => a + b, 0), 0);
});

test('every ref carries the whole layer size', () => {
  let ref = null;
  for (let i = 0; i < Paint.KEYFRAME_EVERY + 2; i++) {
    ref = Paint.next(ref, W, H, { x: 0, y: 0, w: 2, h: 2 }, (r) => readRect(canvasWith([[0, 0, 2, 2, i + 1]]), r));
    assert.equal(ref.W, W);
    assert.equal(ref.H, H);
  }
  const f = Paint.full(30, 20, new Uint8ClampedArray(30 * 20 * 4));
  assert.equal(f.W, 30);
  assert.equal(f.H, 20);
});

test('a landscape layer renders', () => {
  const LW = 30, LH = 20;
  const p = Paint.patch(null, LW, LH, { x: 29, y: 19, w: 1, h: 1 }, new Uint8ClampedArray([9, 0, 0, 255]));
  const out = new Uint8ClampedArray(LW * LH * 4);
  Paint.render(p, out, LW, LH);
  assert.equal(out[(19 * LW + 29) * 4], 9);
});
