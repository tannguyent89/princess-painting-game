'use strict';
const test = require('node:test');
const fs = require('fs');
const path = require('path');
const assert = require('./helpers/assert');
const { loadPG, ROOT } = require('./helpers/load');

const core = fs.readdirSync(path.join(ROOT, 'js/core')).sort().map((f) => 'js/core/' + f);
const charFiles = fs.readdirSync(path.join(ROOT, 'assets/characters')).filter((f) => f.endsWith('.js')).sort().map((f) => 'assets/characters/' + f);
const PG = loadPG(core.concat(charFiles));
const all = PG.Registry.all();

const EXPECTED = ['luna', 'seri', 'kiki', 'kai', 'dex', 'ren', 'mina', 'bo', 'mochi', 'boba'];

/** Returns null when tags are balanced, else a description of the first problem. */
function tagProblem(svg) {
  const stack = [];
  const re = /<(\/?)([a-zA-Z][\w-]*)[^>]*?(\/?)>/g;
  let m;
  const src = svg.replace(/<!--[\s\S]*?-->/g, '');
  while ((m = re.exec(src))) {
    const [, close, name, self] = m;
    if (self) continue;
    if (!close) stack.push(name);
    else if (stack.pop() !== name) return `unexpected </${name}> at ${m.index}`;
  }
  return stack.length ? `unclosed <${stack.pop()}>` : null;
}

test('expected roster present', () => {
  for (const id of EXPECTED) assert.ok(PG.Registry.byId(id), `missing ${id}`);
  assert.equal(all.length, charFiles.length);
});

test('every character file registers a valid character', () => {
  for (const def of all) assert.deepEqual(PG.Registry.validate(def), [], def.id);
});

test('every svg has balanced tags', () => {
  for (const def of all) assert.equal(tagProblem(def.svg), null, def.id);
});

test('every svg contains a lines group', () => {
  for (const def of all) assert.ok(/<g class="lines"/.test(def.svg), def.id);
});

test('no two characters share artwork', () => {
  const ds = all.map((d) => new Set((d.svg.match(/\sd="[^"]+"/g) || [])));
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const shared = [...ds[i]].filter((x) => ds[j].has(x)).length;
      const ratio = shared / Math.min(ds[i].size, ds[j].size);
      assert.ok(ratio <= 0.5, `${all[i].id} and ${all[j].id} share ${Math.round(ratio * 100)}% of paths`);
    }
  }
});

test('hair is split into at least 5 regions for humans', () => {
  for (const def of all.filter((d) => d.category !== 'cute')) {
    const n = PG.Registry.regions(def).filter((r) => r.part === 'hair').length;
    assert.ok(n >= 5, `${def.id} has ${n} hair regions`);
  }
});

test('signature colors only use known parts and valid fills', () => {
  for (const def of all) {
    for (const [part, fill] of Object.entries(def.signature)) {
      assert.ok(PG.PARTS.includes(part), `${def.id}: ${part}`);
      const ok = PG.Colors.isHex(fill) || (fill.type === 'gradient' && PG.Colors.isHex(fill.from) && PG.Colors.isHex(fill.to));
      assert.ok(ok, `${def.id}: ${part}`);
    }
  }
});
