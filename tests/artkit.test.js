'use strict';
const test = require('node:test');
const assert = require('./helpers/assert');
const { loadPG } = require('./helpers/load');

const { Art } = loadPG(['js/core/artkit.js']);

test('region() builds a class="r" path with id and part', () => {
  assert.equal(Art.region('luna', 'hair', 'bun-l', 'M0 0Z'), '<path class="r" id="luna-hair-bun-l" data-part="hair" d="M0 0Z"/>');
});

test('circle/ellipse produce closed arc paths', () => {
  assert.equal(Art.circle(10, 20, 5), 'M5 20A5 5 0 1 0 15 20A5 5 0 1 0 5 20Z');
  assert.equal(Art.ellipse(10, 20, 5, 3), 'M5 20A5 3 0 1 0 15 20A5 3 0 1 0 5 20Z');
});

test('star has 2n points and is closed', () => {
  const d = Art.star(0, 0, 10, 5);
  assert.equal((d.match(/[ML]/g) || []).length, 10);
  assert.ok(d.endsWith('Z'));
});
