'use strict';
const test = require('node:test');
const assert = require('./helpers/assert');
const { loadPG } = require('./helpers/load');

const CORE = ['js/core/registry.js', 'js/core/artkit.js', 'js/core/colors.js', 'js/core/history.js', 'js/core/state.js', 'js/core/db.js', 'js/core/autosave.js', 'assets/characters/luna.js'];

/** Manual clock: timers fire only when advance() passes their due time. */
function fakeTimers() {
  let now = 0;
  let seq = 0;
  const timers = new Map();
  return {
    setTimer: (fn, ms) => (timers.set(++seq, { fn, at: now + ms }), seq),
    clearTimer: (id) => timers.delete(id),
    async advance(ms) {
      now += ms;
      for (const [id, t] of [...timers]) if (t.at <= now) {
        timers.delete(id);
        await t.fn();
      }
    },
  };
}

async function setup(dbOpts) {
  const PG = loadPG(CORE, { Blob, setTimeout, clearTimeout });
  const db = await PG.DB.open(PG.DB.memoryBackend(dbOpts));
  const clock = fakeTimers();
  const auto = new PG.Autosave(db, { delayMs: 1000, setTimer: clock.setTimer, clearTimer: clock.clearTimer, encodeLayer: async () => null });
  return { PG, db, clock, auto };
}
const snapWith = (PG, fills) => ({ ...PG.State.empty(), fills });

test('schedule debounces to one write after 1000ms', async () => {
  const { PG, db, clock, auto } = await setup();
  auto.schedule('luna', snapWith(PG, { 'luna-hair-back': '#111111' }));
  await clock.advance(300);
  auto.schedule('luna', snapWith(PG, { 'luna-hair-back': '#222222' }));
  await clock.advance(300);
  auto.schedule('luna', snapWith(PG, { 'luna-hair-back': '#333333' }));
  await clock.advance(500);
  assert.equal((await db.all('autosave')).length, 0);
  await clock.advance(600);
  const all = await db.all('autosave');
  assert.equal(all.length, 1);
  assert.equal(all[0].id, 'luna');
  assert.equal(all[0].fills['luna-hair-back'], '#333333');
  assert.ok(all[0].savedAt);
});

test('visibility hidden flushes pending save immediately', async () => {
  const { PG, db, auto } = await setup();
  auto.schedule('luna', snapWith(PG, { 'luna-hair-back': '#abcdef' }));
  await auto.flush();
  assert.equal((await db.get('autosave', 'luna')).fills['luna-hair-back'], '#abcdef');
});

test('restore drops fills for unknown regions', async () => {
  const { PG, db, auto } = await setup();
  await db.put('autosave', { id: 'luna', fills: { 'luna-hair-back': '#ff0000', 'luna-ghost-x': '#00ff00' }, background: 'stars', paint: null, strokeColors: ['#123456'], savedAt: 'x' });
  const out = await auto.restoreAll(PG.Registry, async () => null);
  assert.deepEqual(out.luna.snapshot.fills, { 'luna-hair-back': '#ff0000' });
  assert.equal(out.luna.snapshot.background, 'stars');
  assert.deepEqual(out.luna.snapshot.strokeColors, [], 'no paint → no stroke colors');
});

test('restore skips unknown characters and decodes paint', async () => {
  const { PG, db, auto } = await setup();
  await db.put('autosave', { id: 'ghost', fills: {}, background: 'white', paint: null, strokeColors: [], savedAt: 'x' });
  await db.put('autosave', { id: 'luna', fills: {}, background: 'white', paint: new Blob(['png']), strokeColors: ['#aa0000'], savedAt: 'x' });
  const out = await auto.restoreAll(PG.Registry, async (blob) => ({ kind: 'full', depth: 0, data: blob.size }));
  assert.deepEqual(Object.keys(out), ['luna']);
  assert.equal(out.luna.snapshot.paint.data, 3);
  assert.deepEqual(out.luna.snapshot.strokeColors, ['#aa0000']);
});

test('a paint that fails to decode restores without paint', async () => {
  const { PG, db, auto } = await setup();
  await db.put('autosave', { id: 'luna', fills: { 'luna-hair-back': '#ff0000' }, background: 'white', paint: new Blob(['bad']), strokeColors: ['#aa0000'], savedAt: 'x' });
  const out = await auto.restoreAll(PG.Registry, async () => { throw new Error('bad png'); });
  assert.equal(out.luna.snapshot.paint, null);
  assert.equal(out.luna.snapshot.fills['luna-hair-back'], '#ff0000');
});

test('autosave with no db is a no-op', async () => {
  const { PG, clock, auto } = await setup({ failOpen: true });
  auto.schedule('luna', snapWith(PG, { 'luna-hair-back': '#111111' }));
  await clock.advance(2000);
  await auto.flush();
  assert.deepEqual(await auto.restoreAll(PG.Registry, async () => null), {});
});

test('paint is encoded once per paint state and encoding starts when scheduled', async () => {
  const PG = loadPG(CORE, { Blob, setTimeout, clearTimeout, WeakMap });
  const db = await PG.DB.open(PG.DB.memoryBackend());
  const clock = fakeTimers();
  let encodes = 0;
  const auto = new PG.Autosave(db, { setTimer: clock.setTimer, clearTimer: clock.clearTimer, encodeLayer: async () => (encodes++, new Blob(['png'])) });
  const paint = { kind: 'full', depth: 0, data: [] };
  auto.schedule('luna', { ...PG.State.empty(), paint, fills: { 'luna-hair-back': '#111111' } });
  assert.equal(encodes, 1, 'encoding started before the timer fires');
  auto.schedule('luna', { ...PG.State.empty(), paint, fills: { 'luna-hair-back': '#222222' } });
  await clock.advance(1000);
  assert.equal(encodes, 1, 'a fill-only change reuses the encoded paint');
  const rec = await db.get('autosave', 'luna');
  assert.equal(rec.fills['luna-hair-back'], '#222222');
  assert.equal(await rec.paint.text(), 'png');
});

test('a failed paint encode keeps the previous autosave instead of saving no brush strokes', async () => {
  const PG = loadPG(CORE, { Blob, setTimeout, clearTimeout, WeakMap });
  const db = await PG.DB.open(PG.DB.memoryBackend());
  await db.put('autosave', { id: 'luna', fills: { 'luna-hair-back': '#abcdef' }, background: 'white', paint: new Blob(['good']), strokeColors: [], savedAt: 'x' });
  const auto = new PG.Autosave(db, { encodeLayer: async () => null });
  auto.schedule('luna', { ...PG.State.empty(), paint: { kind: 'full', depth: 0, data: [] }, fills: {} });
  await auto.flush();
  const rec = await db.get('autosave', 'luna');
  assert.equal(await rec.paint.text(), 'good', 'old record kept');
});

test('writes for one character land in order', async () => {
  const PG = loadPG(CORE, { Blob, setTimeout, clearTimeout, WeakMap });
  const db = await PG.DB.open(PG.DB.memoryBackend());
  let release;
  const slow = new Promise((r) => (release = r));
  const auto = new PG.Autosave(db, { encodeLayer: () => slow.then(() => new Blob(['old'])) });
  auto.schedule('luna', { ...PG.State.empty(), paint: { kind: 'full', depth: 0, data: [] }, fills: { 'luna-hair-back': '#000001' } });
  const first = auto.flush();
  auto.schedule('luna', { ...PG.State.empty(), fills: { 'luna-hair-back': '#000002' } });
  const second = auto.flush();
  release();
  await Promise.all([first, second]);
  assert.equal((await db.get('autosave', 'luna')).fills['luna-hair-back'], '#000002', 'newest change wins');
});

test('records are keyed by session and carry the character id', async () => {
  const { PG, db, auto } = await setup();
  auto.schedule('art:e1', snapWith(PG, { 'luna-hair-back': '#123456' }), 'luna');
  await auto.flush();
  const rec = await db.get('autosave', 'art:e1');
  assert.equal(rec.characterId, 'luna');
  const out = await auto.restoreAll(PG.Registry, async () => null);
  assert.equal(out['art:e1'].characterId, 'luna');
  assert.equal(out['art:e1'].snapshot.fills['luna-hair-back'], '#123456');
});

test('old records without characterId still restore by id', async () => {
  const { PG, db, auto } = await setup();
  await db.put('autosave', { id: 'luna', fills: { 'luna-hair-back': '#00ff00' }, background: 'white', paint: null, strokeColors: [], savedAt: 'x' });
  const out = await auto.restoreAll(PG.Registry, async () => null);
  assert.equal(out.luna.characterId, 'luna');
  assert.equal(out.luna.snapshot.fills['luna-hair-back'], '#00ff00');
});

test('fill layer is saved and restored', async () => {
  const PG = loadPG(CORE, { Blob, setTimeout, clearTimeout, WeakMap });
  const db = await PG.DB.open(PG.DB.memoryBackend());
  const encoded = [];
  const auto = new PG.Autosave(db, { encodeLayer: async (ref) => (encoded.push(ref), new Blob([ref.tag])) });
  const fill = { kind: 'full', depth: 0, W: 1350, H: 900, tag: 'fill' };
  auto.schedule('page-p1', { ...PG.State.empty(), fill, fillColors: ['#ff0000'] });
  await auto.flush();
  const rec = await db.get('autosave', 'page-p1');
  assert.equal(await rec.fill.text(), 'fill');
  assert.equal(rec.paint, null);
  assert.deepEqual(rec.fillColors, ['#ff0000']);
  assert.deepEqual(encoded.map((r) => r.tag), ['fill']);
  const lookup = { byId: (id) => (id === 'page-p1' ? { id, kind: 'page', w: 1350, h: 900 } : PG.Registry.byId(id)), regions: () => [] };
  const calls = [];
  const out = await auto.restoreAll(lookup, async (blob, w, h) => (calls.push([w, h]), { kind: 'full', W: w, H: h }));
  assert.deepEqual(calls, [[1350, 900]]);
  assert.equal(out['page-p1'].snapshot.fill.W, 1350);
  assert.deepEqual(out['page-p1'].snapshot.fillColors, ['#ff0000']);
});

test('a fill that fails to encode never replaces a good save', async () => {
  const PG = loadPG(CORE, { Blob, setTimeout, clearTimeout, WeakMap });
  const db = await PG.DB.open(PG.DB.memoryBackend());
  await db.put('autosave', { id: 'page-p1', fills: {}, background: 'white', paint: null, fill: new Blob(['good']), savedAt: 'x' });
  const auto = new PG.Autosave(db, { encodeLayer: async () => null });
  auto.schedule('page-p1', { ...PG.State.empty(), fill: { kind: 'full', depth: 0, W: 900, H: 1350 } });
  await auto.flush();
  assert.equal(await (await db.get('autosave', 'page-p1')).fill.text(), 'good');
});

test('characters restore with their own size', async () => {
  const { PG, db, auto } = await setup();
  await db.put('autosave', { id: 'luna', fills: {}, background: 'white', paint: new Blob(['p']), savedAt: 'x' });
  const calls = [];
  await auto.restoreAll(PG.Registry, async (b, w, h) => (calls.push([w, h]), { kind: 'full' }));
  assert.deepEqual(calls, [[900, 1350]]);
});

test('cancel drops a pending save so a deleted picture is not written back', async () => {
  const { PG, db, clock, auto } = await setup();
  auto.schedule('page-p1', snapWith(PG, {}));
  auto.schedule('luna', snapWith(PG, { 'luna-hair-back': '#111111' }));
  await auto.cancel('page-p1');
  await clock.advance(2000);
  await auto.flush();
  assert.equal(await db.get('autosave', 'page-p1'), undefined);
  assert.ok(await db.get('autosave', 'luna'), 'other saves still happen');
});

test('lazy sessions are decoded only when asked for', async () => {
  const PG = loadPG(CORE, { Blob, setTimeout, clearTimeout, WeakMap });
  const db = await PG.DB.open(PG.DB.memoryBackend());
  await db.put('autosave', { id: 'page-p1', characterId: 'page-p1', fills: {}, background: 'stars', paint: null, fill: new Blob(['f']), fillColors: ['#ff0000'], savedAt: 'x' });
  await db.put('autosave', { id: 'luna', fills: {}, background: 'white', paint: new Blob(['p']), savedAt: 'x' });
  const lookup = { byId: (id) => (id === 'page-p1' ? { id, kind: 'page', w: 1350, h: 900 } : PG.Registry.byId(id)), regions: (d) => (d.kind === 'page' ? [] : PG.Registry.regions(d)) };
  let decodes = 0;
  const out = await new PG.Autosave(db).restoreAll(lookup, async (b, w, h) => (decodes++, { kind: 'full', W: w, H: h }), { lazy: (sid, characterId) => characterId.startsWith('page-') });
  assert.equal(decodes, 1, 'only the character was decoded');
  assert.equal(out['page-p1'].snapshot, null);
  const snap = await out['page-p1'].load();
  assert.equal(decodes, 2);
  assert.equal(snap.fill.W, 1350);
  assert.equal(snap.background, 'stars');
  assert.deepEqual(snap.fillColors, ['#ff0000']);
});
