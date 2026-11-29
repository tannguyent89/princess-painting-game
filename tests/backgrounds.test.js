'use strict';
const test = require('node:test');
const assert = require('./helpers/assert');
const { loadPG } = require('./helpers/load');

const PG = loadPG(['js/core/geometry.js', 'js/core/backgrounds.js']);

/** Recording fake 2D context. */
function fakeCtx() {
  const calls = [];
  const grad = () => ({ addColorStop: (o, c) => calls.push(['stop', o, c]) });
  const handler = {
    get(t, prop) {
      if (prop === 'calls') return calls;
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return (...a) => (calls.push([prop, ...a]), grad());
      if (prop in t) return t[prop];
      return (...a) => calls.push([prop, ...a]);
    },
    set(t, prop, v) {
      calls.push(['set:' + prop, typeof v === 'object' ? 'obj' : v]);
      t[prop] = v;
      return true;
    },
  };
  return new Proxy({}, handler);
}

test('has the six backgrounds', () => {
  assert.deepEqual(PG.Backgrounds.LIST.map((b) => b.id), ['white', 'pastel', 'stage', 'stars', 'grid', 'sakura']);
});

test('every background draws without throwing and covers the canvas first', () => {
  for (const b of PG.Backgrounds.LIST) {
    const ctx = fakeCtx();
    PG.Backgrounds.draw(ctx, b.id, 900, 1350);
    const first = ctx.calls.find((c) => c[0] === 'fillRect');
    assert.deepEqual(first.slice(1), [0, 0, 900, 1350], b.id);
  }
});

test('solid:#hex uses that color', () => {
  const ctx = fakeCtx();
  PG.Backgrounds.draw(ctx, 'solid:#123456', 10, 10);
  assert.ok(ctx.calls.some((c) => c[0] === 'set:fillStyle' && c[1] === '#123456'));
});

test('unknown id falls back to white', () => {
  const ctx = fakeCtx();
  PG.Backgrounds.draw(ctx, 'nope', 10, 10);
  assert.ok(ctx.calls.some((c) => c[0] === 'set:fillStyle' && c[1] === '#ffffff'));
});

test('decorated backgrounds are deterministic', () => {
  for (const id of ['stars', 'sakura', 'grid', 'stage']) {
    const a = fakeCtx(), b = fakeCtx();
    PG.Backgrounds.draw(a, id, 900, 1350);
    PG.Backgrounds.draw(b, id, 900, 1350);
    assert.deepEqual(a.calls, b.calls, id);
    assert.ok(a.calls.length > 20, id + ' has decorations');
  }
});
