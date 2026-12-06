'use strict';
const test = require('node:test');
const assert = require('./helpers/assert');
const { loadPG } = require('./helpers/load');

const load = () => loadPG(['js/core/db.js', 'js/core/backup.js'], { Blob, btoa, atob, setTimeout, clearTimeout });

async function filledDb(PG) {
  const db = await PG.DB.open(PG.DB.memoryBackend());
  await db.put('art', { id: 'a1', characterId: 'luna', thumb: new Blob(['thumb-bytes'], { type: 'image/png' }), png: new Blob(['png-bytes'], { type: 'image/png' }), state: { fills: { x: '#fff' }, paint: null } });
  await db.put('autosave', { id: 'luna', fills: { y: '#000' }, paint: new Blob([new Uint8Array([0, 255, 128])], { type: 'image/png' }) });
  await db.put('progress', { id: 'stars', count: 4 });
  return db;
}

test('export then import into an empty db round-trips all stores including blobs', async () => {
  const PG = load();
  const src = await filledDb(PG);
  const file = await PG.Backup.export(src);
  assert.equal(file.type, 'application/json');
  const parsed = JSON.parse(await file.text());
  assert.equal(parsed.app, 'idol-hunters');
  assert.equal(parsed.version, 1);

  const dst = await PG.DB.open(PG.DB.memoryBackend());
  const res = await PG.Backup.import(dst, file);
  assert.deepEqual(res, { ok: true, added: 1 });
  const art = await dst.get('art', 'a1');
  assert.equal(await art.thumb.text(), 'thumb-bytes');
  assert.equal(art.thumb.type, 'image/png');
  const auto = await dst.get('autosave', 'luna');
  assert.deepEqual(Array.from(new Uint8Array(await auto.paint.arrayBuffer())), [0, 255, 128]);
  assert.equal((await dst.get('progress', 'stars')).count, 4);
});

test('import merges by id without overwriting', async () => {
  const PG = load();
  const file = await PG.Backup.export(await filledDb(PG));
  const dst = await PG.DB.open(PG.DB.memoryBackend());
  await dst.put('art', { id: 'a1', characterId: 'kept' });
  await dst.put('art', { id: 'a2', characterId: 'mine' });
  const res = await PG.Backup.import(dst, file);
  assert.equal(res.added, 0);
  assert.equal((await dst.get('art', 'a1')).characterId, 'kept');
  assert.equal((await dst.all('art')).length, 2);
});

test('import rejects malformed file without writing', async () => {
  const PG = load();
  const dst = await PG.DB.open(PG.DB.memoryBackend());
  for (const text of ['{"app":"other","version":1,"stores":{}}', 'not json', '{"app":"idol-hunters","version":1,"stores":{"art":[{"noid":1}]}}']) {
    assert.deepEqual(await PG.Backup.import(dst, new Blob([text])), { ok: false, error: 'invalid' });
  }
  assert.equal((await dst.all('art')).length, 0);
});

test('import validates every record before writing anything', async () => {
  const PG = load();
  const dst = await PG.DB.open(PG.DB.memoryBackend());
  const good = { id: 'ok', characterId: 'luna', thumb: { __blob: 'data:image/png;base64,AAAA', type: 'image/png' }, png: { __blob: 'data:image/png;base64,AAAA', type: 'image/png' }, state: { fills: {}, background: 'white', paint: null } };
  const files = [
    { art: [good, { ...good, id: 'bad', thumb: { __blob: 'data:image/png;base64,%%%not-base64', type: 'image/png' } }] },
    { art: [good, { id: 'nothumb', characterId: 'luna', state: { fills: {} } }] },
    { art: [good], autosave: [{ id: 'luna', fills: 'nope' }] },
  ];
  for (const stores of files) {
    const res = await PG.Backup.import(dst, new Blob([JSON.stringify({ app: 'idol-hunters', version: 1, stores })]));
    assert.deepEqual(res, { ok: false, error: 'invalid' });
  }
  assert.equal((await dst.all('art')).length, 0, 'nothing written');
});

test('an empty autosave on this device does not block the backup\'s picture', async () => {
  const PG = load();
  const file = await PG.Backup.export(await filledDb(PG));
  const dst = await PG.DB.open(PG.DB.memoryBackend());
  await dst.put('autosave', { id: 'luna', fills: {}, background: 'white', paint: null, strokeColors: [], savedAt: 'x' });
  await PG.Backup.import(dst, file);
  assert.equal((await dst.get('autosave', 'luna')).fills.y, '#000', 'backup autosave replaced the blank one');
});

test('backup round-trips pages and accepts old backups', async () => {
  const PG = load();
  const src = await PG.DB.open(PG.DB.memoryBackend());
  await src.put('pages', { id: 'p1', name: 'Picture 1', createdAt: 'x', w: 1350, h: 900, ink: new Blob(['ink-bytes'], { type: 'image/png' }), thumb: new Blob(['th'], { type: 'image/png' }) });
  await src.put('autosave', { id: 'page-p1', characterId: 'page-p1', fills: {}, paint: null, fill: new Blob(['fill'], { type: 'image/png' }) });
  const dst = await PG.DB.open(PG.DB.memoryBackend());
  assert.deepEqual(await PG.Backup.import(dst, await PG.Backup.export(src)), { ok: true, added: 0 });
  const page = await dst.get('pages', 'p1');
  assert.equal(page.ink.size, 9);
  assert.equal(page.w, 1350);
  assert.equal(await (await dst.get('autosave', 'page-p1')).fill.text(), 'fill');
  const old = new Blob([JSON.stringify({ app: 'idol-hunters', version: 1, stores: { art: [], autosave: [], progress: [] } })]);
  assert.equal((await PG.Backup.import(dst, old)).ok, true);
  const doc = JSON.parse(await (await PG.Backup.export(src)).text());
  delete doc.stores.pages[0].ink;
  assert.deepEqual(await PG.Backup.import(await PG.DB.open(PG.DB.memoryBackend()), new Blob([JSON.stringify(doc)])), { ok: false, error: 'invalid' });
});

test('an autosave with picture fills is not blank', async () => {
  const PG = load();
  const src = await PG.DB.open(PG.DB.memoryBackend());
  await src.put('autosave', { id: 'page-p1', fills: {}, paint: null, fill: new Blob(['backup']) });
  const dst = await PG.DB.open(PG.DB.memoryBackend());
  await dst.put('autosave', { id: 'page-p1', fills: {}, paint: null, fill: new Blob(['mine']) });
  await PG.Backup.import(dst, await PG.Backup.export(src));
  assert.equal(await (await dst.get('autosave', 'page-p1')).fill.text(), 'mine', 'colored picture kept');
});
