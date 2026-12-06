'use strict';
const test = require('node:test');
const assert = require('./helpers/assert');
const { loadPG } = require('./helpers/load');

const load = () => loadPG(['js/core/db.js'], { Blob, setTimeout, clearTimeout });

test('put/get/all/delete round-trip per store', async () => {
  const { DB } = load();
  const db = await DB.open(DB.memoryBackend());
  assert.equal(db.available, true);
  await db.put('art', { id: 'a', n: 1 });
  await db.put('art', { id: 'b', n: 2 });
  assert.equal((await db.get('art', 'a')).n, 1);
  assert.equal((await db.all('art')).length, 2);
  assert.equal(await db.delete('art', 'a'), true);
  assert.equal(await db.delete('art', 'a'), false);
  assert.equal(await db.get('art', 'a'), undefined);
  await db.clear('art');
  assert.deepEqual(await db.all('art'), []);
});

test('stores are independent', async () => {
  const { DB } = load();
  const db = await DB.open(DB.memoryBackend());
  await db.put('art', { id: 'x' });
  assert.equal(await db.get('autosave', 'x'), undefined);
  assert.deepEqual(DB.STORES, ['art', 'autosave', 'progress', 'pages']);
});

test('db with failing backend reports unavailable', async () => {
  const { DB } = load();
  const db = await DB.open(DB.memoryBackend({ failOpen: true }));
  assert.equal(db.available, false);
  await assert.rejects(db.put('art', { id: 'a' }), (e) => e.name === 'UnavailableError');
  await assert.rejects(db.all('art'), (e) => e.name === 'UnavailableError');
});

test('quota errors reject with QuotaExceededError', async () => {
  const { DB } = load();
  const db = await DB.open(DB.memoryBackend({ quotaBytes: 50 }));
  await assert.rejects(db.put('art', { id: 'big', s: 'x'.repeat(200) }), (e) => e.name === 'QuotaExceededError');
  await db.put('art', { id: 's' });
  assert.equal((await db.all('art')).length, 1);
});

test('blob sizes count toward the memory quota', async () => {
  const { DB } = load();
  const db = await DB.open(DB.memoryBackend({ quotaBytes: 100 }));
  await assert.rejects(db.put('art', { id: 'b', png: new Blob(['y'.repeat(500)]) }), (e) => e.name === 'QuotaExceededError');
});

test('a backend that never opens times out as unavailable', async () => {
  const { DB } = load();
  const hanging = { ...DB.memoryBackend(), open: () => new Promise(() => {}) };
  const started = Date.now();
  const db = await DB.open(hanging, { timeoutMs: 50 });
  assert.equal(db.available, false);
  assert.ok(Date.now() - started < 1000);
  await assert.rejects(db.get('art', 'x'), (e) => e.name === 'UnavailableError');
});
