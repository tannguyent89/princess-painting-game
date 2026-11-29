/* Storage tests against the browser's real IndexedDB. */
(function () {
  'use strict';

  test('real IndexedDB stores and returns Blobs', async () => {
    const db = await PG.DB.openDefault();
    assert.equal(db.available, true);
    const thumb = new Blob(['x'.repeat(1234)], { type: 'image/png' });
    await db.put('art', { id: 'test-blob', thumb, createdAt: new Date().toISOString() });
    const back = await db.get('art', 'test-blob');
    assert.ok(back.thumb instanceof Blob, 'got a Blob back');
    assert.equal(back.thumb.size, 1234);
    assert.equal(await db.delete('art', 'test-blob'), true);
    assert.equal(await db.get('art', 'test-blob'), undefined);
  });
})();
