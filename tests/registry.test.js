'use strict';
const test = require('node:test');
const assert = require('./helpers/assert');
const { loadPG } = require('./helpers/load');

const HUMAN_PARTS = ['hair', 'skin', 'eyes', 'eyewhite', 'eyebrows', 'lips', 'top', 'sleeves', 'bottom', 'shoes', 'jewelry', 'accessory'];

function region(id, part) {
  return `<path class="r" id="${id}" data-part="${part}" d="M0 0Z"/>`;
}

/** Builds a valid human def with >= 28 regions. */
function makeDef(overrides = {}) {
  const id = overrides.id || 'a';
  let svg = '';
  let n = 0;
  while (n < 28) {
    const part = HUMAN_PARTS[n % HUMAN_PARTS.length];
    svg += region(`${id}-${part}-${n}`, part);
    n++;
  }
  svg += '<g class="lines" fill="none"><path d="M1 1L2 2"/></g>';
  return Object.assign({ id, name: 'Alpha', category: 'nova', role: 'Leader', bio: 'Sings loudly.', signature: { hair: '#ff00ff' }, svg }, overrides);
}

function makeCute(overrides = {}) {
  const id = overrides.id || 'c';
  const parts = ['fur', 'eyes', 'eyewhite', 'accessory', 'markings'];
  let svg = '';
  for (let i = 0; i < 14; i++) svg += region(`${id}-${parts[i % parts.length]}-${i}`, parts[i % parts.length]);
  return Object.assign({ id, name: 'Critter', category: 'cute', role: 'Mascot', bio: 'Fluffy.', signature: {}, svg }, overrides);
}

function fresh() {
  return loadPG(['js/core/registry.js']);
}

test('registers and lists characters in order', () => {
  const PG = fresh();
  PG.Registry.register(makeDef({ id: 'a' }));
  PG.Registry.register(makeDef({ id: 'b', name: 'Beta' }));
  assert.deepEqual(PG.Registry.all().map((d) => d.id), ['a', 'b']);
  assert.equal(PG.Registry.byId('b').name, 'Beta');
});

test('rejects duplicate id', () => {
  const PG = fresh();
  PG.Registry.register(makeDef({ id: 'a' }));
  assert.throws(() => PG.Registry.register(makeDef({ id: 'a' })), /duplicate/i);
});

test('validate reports missing fields and bad category', () => {
  const PG = fresh();
  const errs = PG.Registry.validate(makeDef({ name: '', category: 'aliens' }));
  assert.ok(errs.some((e) => e.includes('name')), errs.join('|'));
  assert.ok(errs.some((e) => e.includes('category')), errs.join('|'));
});

test('validate requires human parts for nova/fang/support', () => {
  const PG = fresh();
  const def = makeDef();
  def.svg = def.svg.replace(/data-part="lips"/g, 'data-part="skin"');
  const errs = PG.Registry.validate(def);
  assert.ok(errs.some((e) => e.includes('lips')), errs.join('|'));
});

test('validate requires cute parts', () => {
  const PG = fresh();
  assert.deepEqual(PG.Registry.validate(makeCute()), []);
  const def = makeCute();
  def.svg = def.svg.replace(/data-part="accessory"/g, 'data-part="fur"');
  assert.ok(PG.Registry.validate(def).some((e) => e.includes('accessory')));
  const few = makeCute();
  few.svg = few.svg.replace(/data-part="(markings|eyewhite)"/g, 'data-part="fur"');
  assert.ok(PG.Registry.validate(few).some((e) => /distinct/.test(e)));
});

test('validate enforces region id prefix and uniqueness', () => {
  const PG = fresh();
  const bad = makeDef();
  bad.svg += region('x-hair-1', 'hair');
  assert.ok(PG.Registry.validate(bad).some((e) => e.includes('x-hair-1')));
  const dup = makeDef();
  dup.svg += region('a-hair-0', 'hair');
  assert.ok(PG.Registry.validate(dup).some((e) => /duplicate/i.test(e)));
});

test('validate rejects unknown data-part', () => {
  const PG = fresh();
  const def = makeDef();
  def.svg += region('a-cape-1', 'cape');
  assert.ok(PG.Registry.validate(def).some((e) => e.includes('cape')));
});

test('validate enforces minimum region counts', () => {
  const PG = fresh();
  const def = makeDef();
  def.svg = def.svg.replace(region('a-shoes-9', 'shoes'), '');
  assert.ok(PG.Registry.validate(def).some((e) => /28/.test(e)));
  const cute = makeCute();
  cute.svg = cute.svg.replace(region('c-fur-0', 'fur'), '');
  assert.ok(PG.Registry.validate(cute).some((e) => /14/.test(e)));
});

test('regions() parses id and part in order', () => {
  const PG = fresh();
  const def = { id: 'z', svg: '<g><path data-part="hair" class="r" id="z-hair-a" d="M0Z"/><ellipse class="r" id="z-eyes-l" data-part="eyes" cx="1"/><path d="M0 0"/></g>' };
  assert.deepEqual(PG.Registry.regions(def), [{ id: 'z-hair-a', part: 'hair' }, { id: 'z-eyes-l', part: 'eyes' }]);
});

test('search matches name/role/bio case-insensitively and filters category', () => {
  const PG = fresh();
  PG.Registry.register(makeDef({ id: 'a', name: 'Luna', role: 'Leader' }));
  PG.Registry.register(makeDef({ id: 'b', name: 'Kai', role: 'Vocal', bio: 'Mysterious leader', category: 'fang' }));
  assert.deepEqual(PG.Registry.search('LEADER', 'all').map((d) => d.id), ['a', 'b']);
  assert.deepEqual(PG.Registry.search('leader', 'fang').map((d) => d.id), ['b']);
  assert.deepEqual(PG.Registry.search('', 'nova').map((d) => d.id), ['a']);
});

test('neighbor wraps both directions', () => {
  const PG = fresh();
  ['a', 'b', 'c'].forEach((id) => PG.Registry.register(makeDef({ id })));
  assert.equal(PG.Registry.neighbor('c', 1).id, 'a');
  assert.equal(PG.Registry.neighbor('a', -1).id, 'c');
  assert.equal(PG.Registry.neighbor('a', 1).id, 'b');
});
