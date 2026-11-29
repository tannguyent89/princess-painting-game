'use strict';
const test = require('node:test');
const assert = require('./helpers/assert');
const { loadPG } = require('./helpers/load');

const load = () => loadPG(['js/core/gallery.js']);

function memStorage(limit = Infinity) {
  const data = {};
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      if (String(v).length > limit) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' });
      data[k] = String(v);
    },
    removeItem: (k) => delete data[k],
  };
}
const throwing = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() { throw new Error('denied'); } };
const entry = (n, paint = 'data:image/png;base64,' + 'A'.repeat(500)) => ({ characterId: 'luna', characterName: 'Luna', thumb: 'data:t' + n, state: { fills: { x: '#ffffff' }, background: 'white', paint } });

test('save then list returns newest first', () => {
  const g = new (load().GalleryStore)(memStorage());
  const a = g.save(entry(1));
  const b = g.save(entry(2));
  assert.equal(a.ok, true);
  assert.deepEqual(g.list().map((e) => e.id), [b.id, a.id]);
  assert.ok(g.list()[0].createdAt);
  assert.equal(g.get(a.id).thumb, 'data:t1');
});

test('caps at 24 entries dropping oldest', () => {
  const g = new (load().GalleryStore)(memStorage());
  const first = g.save(entry(0));
  for (let i = 1; i <= 24; i++) g.save(entry(i));
  assert.equal(g.list().length, 24);
  assert.equal(g.get(first.id), undefined);
});

test('quota: retries without paint, then reports quota', () => {
  const PG = load();
  const g = new PG.GalleryStore(memStorage(400));
  const r = g.save(entry(1));
  assert.equal(r.ok, true);
  assert.equal(g.get(r.id).state.paint, null);
  assert.equal(r.paintDropped, true);
  assert.equal(new PG.GalleryStore(memStorage()).save(entry(2)).paintDropped, undefined);
  assert.ok(PG.GalleryStore.MESSAGES.paintDropped.includes('without brush strokes'));
  const tiny = new PG.GalleryStore(memStorage(10));
  assert.deepEqual(tiny.save(entry(1)), { ok: false, error: 'quota' });
});

test('throwing storage reports unavailable and list() is []', () => {
  const g = new (load().GalleryStore)(throwing);
  assert.deepEqual(g.save(entry(1)), { ok: false, error: 'unavailable' });
  assert.deepEqual(g.list(), []);
  assert.equal(g.remove('x'), false);
});

test('null storage reports unavailable', () => {
  const g = new (load().GalleryStore)(null);
  assert.deepEqual(g.save(entry(1)), { ok: false, error: 'unavailable' });
});

test('corrupt JSON lists as empty', () => {
  const s = memStorage();
  s.setItem('pg.gallery.v1', '{not json');
  assert.deepEqual(new (load().GalleryStore)(s).list(), []);
});

test('remove deletes by id', () => {
  const PG = load();
  const g = new PG.GalleryStore(memStorage());
  const a = g.save(entry(1));
  assert.equal(g.remove(a.id), true);
  assert.equal(g.list().length, 0);
  assert.ok(PG.GalleryStore.MESSAGES.quota.includes('Gallery is full'));
});
