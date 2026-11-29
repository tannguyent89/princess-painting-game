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
  assert.equal(Geometry.clampZoom(3.4), 3);
  assert.equal(Geometry.clampZoom(1.13), 1.25);
  assert.equal(Geometry.clampZoom(1), 1);
});

test('mulberry32 is deterministic', () => {
  const a = Geometry.mulberry32(42), b = Geometry.mulberry32(42);
  const xs = [a(), a(), a()];
  assert.deepEqual(xs, [b(), b(), b()]);
  assert.ok(xs.every((x) => x >= 0 && x < 1));
});
