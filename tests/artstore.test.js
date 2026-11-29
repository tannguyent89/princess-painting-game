'use strict';
const test = require('node:test');
const assert = require('./helpers/assert');
const { loadPG } = require('./helpers/load');

const load = () => loadPG(['js/core/db.js', 'js/core/artstore.js'], { Blob, setTimeout, clearTimeout });

const entry = (n, paintSize = 400) => ({
  kind: 'color',
  characterId: 'luna',
  characterName: 'Luna',
  thumb: new Blob(['t' + n]),
  png: new Blob(['p' + n]),
  state: { fills: { x: '#ffffff' }, background: 'white', paint: paintSize ? new Blob(['z'.repeat(paintSize)]) : null },
});

async function store(opts) {
  const PG = load();
  return { PG, art: new PG.ArtStore(await PG.DB.open(PG.DB.memoryBackend(opts))) };
}

test('save always adds a new entry and lists newest first', async () => {
  const { art } = await store();
  const a = await art.save(entry(1));
  await new Promise((r) => setTimeout(r, 5));
  const b = await art.save(entry(1));
  assert.equal(a.ok, true);
  assert.notEqual(a.id, b.id);
  const list = await art.list();
  assert.deepEqual(list.map((e) => e.id), [b.id, a.id]);
  assert.ok(list[0].createdAt);
  assert.equal((await art.get(a.id)).characterName, 'Luna');
});

test('quota: retries without paint and reports paintDropped', async () => {
  const { art } = await store({ quotaBytes: 600 });
  const r = await art.save(entry(1, 2000));
  assert.equal(r.ok, true);
  assert.equal(r.paintDropped, true);
  assert.equal((await art.get(r.id)).state.paint, null);
});

test('tiny quota reports quota', async () => {
  const { art } = await store({ quotaBytes: 5 });
  assert.deepEqual(await art.save(entry(1)), { ok: false, error: 'quota' });
});

test('unavailable db reports unavailable and list is []', async () => {
  const { art } = await store({ failOpen: true });
  assert.deepEqual(await art.save(entry(1)), { ok: false, error: 'unavailable' });
  assert.deepEqual(await art.list(), []);
  assert.equal(await art.remove('nope'), false);
});

test('remove deletes by id and messages exist', async () => {
  const { PG, art } = await store();
  const a = await art.save(entry(1));
  assert.equal(await art.remove(a.id), true);
  assert.deepEqual(await art.list(), []);
  assert.equal(PG.ArtStore.MESSAGES.quota, 'Gallery is full — delete an old artwork');
  assert.equal(PG.ArtStore.MESSAGES.unavailable, 'Saving is unavailable in this browser');
  assert.equal(PG.ArtStore.MESSAGES.paintDropped, 'Saved without brush strokes — the gallery is nearly full');
});
