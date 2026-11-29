'use strict';
const test = require('node:test');
const assert = require('./helpers/assert');
const { loadPG } = require('./helpers/load');

const load = () => loadPG(['js/core/registry.js', 'js/core/colors.js', 'js/core/challenge.js']);
/** small deterministic rng for tests */
function seq() { let x = 0.137; return () => (x = (x * 9301 + 0.49297) % 1); }
const chars = [{ id: 'luna' }, { id: 'kai' }, { id: 'mochi' }];

test('Challenge.create is deterministic and palette has 5 distinct hexes', () => {
  const PG = load();
  const a = PG.Challenge.create(seq(), chars);
  const b = PG.Challenge.create(seq(), chars);
  assert.deepEqual(a, b);
  assert.equal(a.palette.length, 5);
  assert.equal(new Set(a.palette.map((h) => h.toLowerCase())).size, 5);
  assert.ok(a.palette.every(PG.Colors.isHex));
  assert.ok(chars.some((c) => c.id === a.characterId));
  assert.equal(a.durationSec, 180);
  assert.ok(a.title.length > 3);
});

test('Challenge.score thresholds and off-palette penalty', () => {
  const { Challenge } = load();
  assert.equal(Challenge.score({ completion: 96, offPaletteUses: 0 }).stars, 3);
  assert.equal(Challenge.score({ completion: 96, offPaletteUses: 2 }).stars, 2);
  assert.equal(Challenge.score({ completion: 70, offPaletteUses: 0 }).stars, 2);
  assert.equal(Challenge.score({ completion: 39, offPaletteUses: 0 }).stars, 0);
  assert.equal(Challenge.score({ completion: 40, offPaletteUses: 1 }).stars, 0);
  assert.ok(Challenge.score({ completion: 0, offPaletteUses: 0 }).message);
});

test('Challenge.offPalette counts colors outside the palette', () => {
  const { Challenge } = load();
  const palette = ['#AA0000', '#00bb00'];
  assert.equal(Challenge.offPalette(['#aa0000', '#00BB00'], palette), 0);
  assert.equal(Challenge.offPalette(['#aa0000', '#123456', 'rainbow'], palette), 2);
  assert.equal(Challenge.offPalette([], palette), 0);
});
