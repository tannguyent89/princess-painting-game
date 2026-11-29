'use strict';
const test = require('node:test');
const assert = require('./helpers/assert');
const { loadPG } = require('./helpers/load');

const load = () => loadPG(['js/core/registry.js', 'js/core/colors.js']);

test('has at least 48 unique valid presets', () => {
  const { Colors } = load();
  const set = new Set(Colors.PRESETS.map((c) => c.hex.toLowerCase()));
  assert.ok(set.size >= 48, `only ${set.size}`);
  assert.ok(Colors.PRESETS.every((c) => Colors.isHex(c.hex) && c.name));
});

test('has at least 16 neon and 8 gradients', () => {
  const { Colors } = load();
  assert.ok(Colors.NEON.length >= 16 && Colors.NEON.every((c) => Colors.isHex(c.hex)));
  assert.ok(Colors.GRADIENTS.length >= 8);
  assert.ok(Colors.GRADIENTS.every((g) => Colors.isHex(g.from) && Colors.isHex(g.to) && typeof g.angle === 'number' && g.name));
});

test('every theme maps every PG.PARTS entry to a valid Fill', () => {
  const PG = load();
  assert.ok(PG.Colors.THEMES.length >= 6);
  for (const t of PG.Colors.THEMES) {
    for (const p of PG.PARTS) {
      const f = t.map[p];
      const ok = PG.Colors.isHex(f) || (f && f.type === 'gradient' && PG.Colors.isHex(f.from) && PG.Colors.isHex(f.to));
      assert.ok(ok, `${t.id} missing/invalid ${p}`);
    }
  }
});

test('hslToHex converts primaries', () => {
  const { Colors } = load();
  assert.equal(Colors.hslToHex(0, 100, 50), '#ff0000');
  assert.equal(Colors.hslToHex(120, 100, 50), '#00ff00');
  assert.equal(Colors.hslToHex(240, 100, 50), '#0000ff');
});

test('randomColor is deterministic with a fixed rng', () => {
  const { Colors } = load();
  assert.equal(Colors.randomColor(() => 0), Colors.PRESETS[0].hex);
});

test('RecentColors dedupes, caps and orders newest first', () => {
  const { Colors } = load();
  const r = new Colors.RecentColors();
  r.push('#aaaaaa');
  r.push('#bbbbbb');
  r.push('#AAAAAA');
  assert.deepEqual(r.list(), ['#AAAAAA', '#bbbbbb']);
  for (let i = 0; i < 12; i++) r.push(Colors.PRESETS[i].hex);
  assert.equal(r.list().length, 10);
  assert.equal(r.list()[0], Colors.PRESETS[11].hex);
});

test('RecentColors treats equal gradients as duplicates', () => {
  const { Colors } = load();
  const r = new Colors.RecentColors(10, ['#123456']);
  r.push({ type: 'gradient', from: '#ff0000', to: '#0000ff', angle: 90 });
  r.push({ type: 'gradient', from: '#FF0000', to: '#0000ff', angle: 90 });
  assert.equal(r.list().length, 2);
  assert.deepEqual(r.toJSON()[1], '#123456');
});
