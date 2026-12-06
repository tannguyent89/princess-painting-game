'use strict';
const test = require('node:test');
const assert = require('./helpers/assert');
const { loadPG } = require('./helpers/load');

const load = () => loadPG(['js/core/db.js', 'js/core/pages.js'], { Blob, setTimeout, clearTimeout });
const rec = (n = 1) => ({ name: 'Picture ' + n, w: 900, h: 1350, ink: new Blob(['ink' + n], { type: 'image/png' }), thumb: new Blob(['t'], { type: 'image/png' }) });

test('stores and lists pictures newest first', async () => {
  const PG = load();
  const pages = new PG.PageStore(await PG.DB.open(PG.DB.memoryBackend()));
  assert.equal(pages.available, true);
  const a = await pages.add(rec(1));
  await new Promise((r) => setTimeout(r, 5));
  const b = await pages.add(rec(2));
  assert.equal(a.ok, true);
  const list = await pages.list();
  assert.deepEqual(list.map((p) => p.id), [b.id, a.id]);
  assert.ok(list[0].createdAt);
  assert.equal(await (await pages.get(a.id)).ink.text(), 'ink1');
});

test('the 31st picture is refused as full', async () => {
  const PG = load();
  const pages = new PG.PageStore(await PG.DB.open(PG.DB.memoryBackend()));
  for (let i = 0; i < PG.PageStore.MAX; i++) assert.equal((await pages.add(rec(i))).ok, true);
  assert.equal(PG.PageStore.MAX, 30);
  assert.deepEqual(await pages.add(rec(31)), { ok: false, error: 'full' });
  assert.equal((await pages.list()).length, 30);
});

test('quota error is reported', async () => {
  const PG = load();
  const pages = new PG.PageStore(await PG.DB.open(PG.DB.memoryBackend({ quotaBytes: 50 })));
  assert.deepEqual(await pages.add({ ...rec(), ink: new Blob(['x'.repeat(500)]) }), { ok: false, error: 'quota' });
});

test('removing a picture removes its autosave', async () => {
  const PG = load();
  const db = await PG.DB.open(PG.DB.memoryBackend());
  const pages = new PG.PageStore(db);
  const { id } = await pages.add(rec());
  await db.put('autosave', { id: 'page-' + id, fills: {} });
  await db.put('autosave', { id: 'luna', fills: {} });
  assert.equal(await pages.remove(id), true);
  assert.equal(await pages.get(id), undefined);
  assert.equal(await db.get('autosave', 'page-' + id), undefined);
  assert.ok(await db.get('autosave', 'luna'), 'other work untouched');
  assert.equal(await pages.remove(id), false);
});

test('sessionId and pageIdOf', () => {
  const PG = load();
  assert.equal(PG.PageStore.sessionId('abc'), 'page-abc');
  assert.equal(PG.PageStore.pageIdOf('page-abc'), 'abc');
  assert.equal(PG.PageStore.pageIdOf('luna'), null);
  assert.equal(PG.PageStore.pageIdOf(undefined), null);
});

test('unavailable storage', async () => {
  const PG = load();
  const pages = new PG.PageStore(await PG.DB.open(PG.DB.memoryBackend({ failOpen: true })));
  assert.equal(pages.available, false);
  assert.deepEqual(await pages.add(rec()), { ok: false, error: 'unavailable' });
  assert.deepEqual(await pages.list(), []);
  assert.equal(await pages.remove('x'), false);
});
