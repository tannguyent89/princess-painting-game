/* Screen tests: router, Home, picker, coloring screen, My Art, grown-up corner. */
(function () {
  'use strict';

  test('splash shows until storage is restored, then Home', async () => {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'width:1180px;height:820px;border:0;position:absolute;left:0;top:0;';
    document.getElementById('fixtures').appendChild(frame);
    await new Promise((res) => { frame.onload = res; frame.src = '../index.html'; });
    const w = frame.contentWindow;
    const splash = frame.contentDocument.getElementById('splash');
    assert.ok(splash && !splash.classList.contains('hidden'), 'splash visible at start');
    await w.PGApp.restored;
    await sleep(700);
    assert.ok(splash.classList.contains('hidden'), 'splash hidden after restore');
    assert.equal(w.PG.Screens.current(), 'home');
  });

  test('Home shows exactly the working modes', async () => {
    const { d } = await openApp(1180, 820);
    const tiles = [...d.querySelectorAll('#screen-home .tile[data-action]')];
    assert.deepEqual(tiles.map((t) => t.dataset.action), ['go-color', 'challenge', 'go-myart']);
    for (const t of tiles) assert.ok(rectOk(t, 120, 120), t.dataset.action + ' tile is big');
  });

  test('screens switch and Home is always reachable', async () => {
    const { w, d } = await openApp(1180, 820);
    d.querySelector('#screen-home [data-action="go-color"]').click();
    await sleep(300);
    assert.equal(w.PG.Screens.current(), 'picker');
    d.querySelector('#screen-picker .char-card[data-id="luna"]').click();
    await sleep(300);
    assert.equal(w.PG.Screens.current(), 'color');
    assert.equal(w.PGApp.stage.def.id, 'luna');
    d.querySelector('#screen-color [data-action="home"]').click();
    await sleep(300);
    assert.equal(w.PG.Screens.current(), 'home');
  });

  test('leaving the coloring screen commits a stroke in progress', async () => {
    const { w } = await openApp(1180, 820);
    await w.PG.Screens.show('color', { characterId: 'mochi' });
    w.PGApp.setTool('brush');
    const r = w.PGApp.stage.layers().paint.getBoundingClientRect();
    appPointer(w, 'pointerdown', r.left + 30, r.top + 30);
    appPointer(w, 'pointermove', r.left + 80, r.top + 40);
    await w.PG.Screens.show('home');
    assert.equal(w.PGApp.stage.canUndo(), true, 'stroke committed');
    w.PGApp.stage.undo();
    assert.equal(w.PGApp.stage.canUndo(), false, 'exactly one entry');
    await w.PGApp.db.clear('autosave');
  });

  test('reduced motion switches screens instantly', async () => {
    const { w } = await openApp(1180, 820);
    const real = w.matchMedia.bind(w);
    w.matchMedia = (q) => (/reduce/.test(q) ? { matches: true, addEventListener() {}, removeEventListener() {} } : real(q));
    const t0 = performance.now();
    await w.PG.Screens.show('picker');
    assert.ok(performance.now() - t0 < 50, 'took ' + (performance.now() - t0));
    assert.equal(w.PG.Screens.current(), 'picker');
  });
})();
