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

  test('service worker registers and caches the app', async () => {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'width:1300px;height:850px;border:0;position:absolute;left:0;top:0;';
    document.getElementById('fixtures').appendChild(frame);
    await new Promise((res) => { frame.onload = res; frame.src = '../index.html'; });
    const w = frame.contentWindow;
    try {
      const reg = await Promise.race([
        w.navigator.serviceWorker.ready,
        new Promise((_, rej) => setTimeout(() => rej(new Error('service worker never became ready')), 15000)),
      ]);
      assert.ok(reg.active, 'worker active');
      let keys = [];
      for (let i = 0; i < 50 && !keys.includes('idol-hunters-v2.2.0'); i++) {
        keys = await caches.keys();
        await new Promise((r) => setTimeout(r, 100));
      }
      assert.ok(keys.includes('idol-hunters-v2.2.0'), 'cache created: ' + keys.join(','));
      const cache = await caches.open('idol-hunters-v2.2.0');
      assert.ok(await cache.match(new URL('../js/core/db.js', location.href).href), 'app scripts precached');
    } finally {
      // never leave a cache-first worker controlling the dev/test pages
      for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
      for (const k of await caches.keys()) if (k.startsWith('idol-hunters-')) await caches.delete(k);
    }
  });

  test('database upgrades to version 2 keeping old pictures', async () => {
    const name = 'idol-hunters-upgrade-test';
    await new Promise((res) => { const r = indexedDB.deleteDatabase(name); r.onsuccess = r.onerror = r.onblocked = res; });
    const v1 = PG.DB.idbBackend(name, 1);
    await v1.open();
    await v1.put('art', { id: 'old', n: 1 });
    v1.close();
    const v2 = PG.DB.idbBackend(name, 2);
    await v2.open();
    try {
      assert.equal((await v2.get('art', 'old')).n, 1, 'old picture kept');
      await v2.put('pages', { id: 'p', w: 900, h: 1350 });
      assert.equal((await v2.get('pages', 'p')).w, 900);
    } finally {
      v2.close();
      indexedDB.deleteDatabase(name);
    }
  });
})();
