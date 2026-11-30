'use strict';
const test = require('node:test');
const assert = require('./helpers/assert');
const { loadPG } = require('./helpers/load');

const load = () => loadPG(['js/core/db.js', 'js/core/hints.js'], { Blob, setTimeout, clearTimeout });

test('a hint shows at most twice', async () => {
  const PG = load();
  const hints = new PG.HintStore(await PG.DB.open(PG.DB.memoryBackend()));
  assert.equal(await hints.shouldShow('tap-part'), true);
  await hints.markShown('tap-part');
  assert.equal(await hints.shouldShow('tap-part'), true);
  await hints.markShown('tap-part');
  assert.equal(await hints.shouldShow('tap-part'), false);
  assert.equal(await hints.shouldShow('pinch'), true, 'hints are counted separately');
});

test('hint counts survive a new store on the same database', async () => {
  const PG = load();
  const db = await PG.DB.open(PG.DB.memoryBackend());
  const a = new PG.HintStore(db);
  await a.markShown('pinch');
  await a.markShown('pinch');
  assert.equal(await new PG.HintStore(db).shouldShow('pinch'), false);
});

test('hints still work without storage', async () => {
  const PG = load();
  const hints = new PG.HintStore(await PG.DB.open(PG.DB.memoryBackend({ failOpen: true })));
  assert.equal(await hints.shouldShow('tap-part'), true);
  await hints.markShown('tap-part');
  await hints.markShown('tap-part');
  assert.equal(await hints.shouldShow('tap-part'), false, 'counted in memory for this visit');
});
