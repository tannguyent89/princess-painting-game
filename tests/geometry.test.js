'use strict';
const test = require('node:test');
const assert = require('./helpers/assert');
const { loadPG } = require('./helpers/load');

const { Geometry } = loadPG(['js/core/geometry.js']);

test('clientToCanvas at 100%', () => {
  assert.deepEqual(Geometry.clientToCanvas(300, 450, { left: 0, top: 0, width: 600, height: 900 }, 900, 1350), { x: 450, y: 675 });
});

test('clientToCanvas at 200% scrolled', () => {
  assert.deepEqual(Geometry.clientToCanvas(300, 800, { left: -300, top: -100, width: 1200, height: 1800 }, 900, 1350), { x: 450, y: 675 });
});

test('clampZoom clamps and snaps', () => {
  assert.equal(Geometry.clampZoom(0.1), 0.5);
  assert.equal(Geometry.clampZoom(3.4), 3.5); // max is 4 since phase 2a
  assert.equal(Geometry.clampZoom(4.6), 4);
  assert.equal(Geometry.clampZoom(1.13), 1.25);
  assert.equal(Geometry.clampZoom(1), 1);
});

test('mulberry32 is deterministic', () => {
  const a = Geometry.mulberry32(42), b = Geometry.mulberry32(42);
  const xs = [a(), a(), a()];
  assert.deepEqual(xs, [b(), b(), b()]);
  assert.ok(xs.every((x) => x >= 0 && x < 1));
});

test('pinchZoom scales by finger distance and clamps to 50–400%', () => {
  assert.equal(Geometry.pinchZoom(1, 100, 200), 2);
  assert.equal(Geometry.pinchZoom(1, 100, 10), 0.5);
  assert.equal(Geometry.pinchZoom(2, 100, 400), 4);
  assert.equal(Geometry.pinchZoom(1.3, 100, 100), 1.3);
});

test('zoomAnchorScroll keeps the point under the fingers still', () => {
  assert.deepEqual(Geometry.zoomAnchorScroll({ x: 300, y: 300 }, { left: 0, top: 0 }, { left: 0, top: 0 }, 1, 2, { x: 0, y: 0 }), { left: 300, top: 300 });
  // content starts 20px inside the host, already scrolled 100px
  assert.deepEqual(Geometry.zoomAnchorScroll({ x: 220, y: 120 }, { left: 0, top: 0 }, { left: 100, top: 0 }, 1, 2, { x: 20, y: 20 }), { left: 400, top: 100 });
});

test('clampZoom allows up to 400%', () => {
  assert.equal(Geometry.ZOOM.max, 4);
  assert.equal(Geometry.clampZoom(4), 4);
  assert.equal(Geometry.clampZoom(5), 4);
});
