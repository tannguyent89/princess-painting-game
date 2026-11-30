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

  // —— Task 2: picker + coloring screen ——

  test('picker shows big cards with picture category tabs and no search', async () => {
    const { w, d } = await openApp(1180, 820);
    await w.PG.Screens.show('picker');
    const cards = d.querySelectorAll('#screen-picker .char-card');
    assert.equal(cards.length, 10);
    for (const c of cards) assert.ok(c.getBoundingClientRect().width >= 160, 'card ≥160 wide');
    assert.equal(d.querySelectorAll('#screen-picker .chip').length, 5);
    assert.equal(d.querySelectorAll('#screen-picker input[type="search"]').length, 0, 'no search box');
    d.querySelector('#screen-picker .chip[data-category="cute"]').click();
    assert.equal(d.querySelectorAll('#screen-picker .char-card').length, 2);
  });

  test('coloring screen has the kid layout with big targets', async () => {
    const { w, d } = await openApp(1180, 820);
    await w.PG.Screens.show('color', { characterId: 'luna' });
    const tools = [...d.querySelectorAll('#screen-color button[data-tool]')];
    assert.deepEqual(tools.map((t) => t.dataset.tool), ['fill', 'brush', 'pencil', 'eraser', 'rainbow', 'sparkle']);
    for (const t of tools) assert.ok(rectOk(t, 72, 72), t.dataset.tool + ' is ≥72');
    assert.equal(d.querySelector('#screen-color [data-tool="fill"]').getAttribute('aria-pressed'), 'true');
    for (const b of d.querySelectorAll('#screen-color button')) {
      if (!b.getClientRects().length || b.closest('.swatches')) continue;
      assert.ok(rectOk(b, 56, 56), 'button ≥56: ' + (b.dataset.action || b.dataset.size || b.textContent.trim()));
    }
    assert.deepEqual([...d.querySelectorAll('#screen-color [data-size]')].map((b) => b.dataset.size), ['8', '20', '40']);
    for (const s of d.querySelectorAll('#screen-color .swatches .swatch')) if (s.getClientRects().length) assert.ok(rectOk(s, 44, 44), 'swatch ≥44');
    for (const a of ['home', 'save', 'undo', 'redo', 'prev', 'next', 'clear', 'reset', 'more']) assert.ok(d.querySelector('#screen-color [data-action="' + a + '"]'), a + ' present');
    assert.equal(d.querySelectorAll('#screen-color .strip-card').length, 5, 'five portraits in the strip');
  });

  test('completion meter fills at 33, 66 and 100 percent', async () => {
    const { w, d } = await openApp(1180, 820);
    const s = w.PG.ColorScreen.stars;
    assert.deepEqual([32, 33, 65, 66, 99, 100].map(s), [0, 1, 1, 2, 2, 3]);
    await w.PG.Screens.show('color', { characterId: 'kai' });
    w.PGApp.stage.applyTheme(w.PG.Colors.THEMES[0].map);
    assert.equal(d.querySelectorAll('#meter .star.on').length, 3);
    w.PGApp.stage.undo();
    assert.equal(d.querySelectorAll('#meter .star.on').length, 0);
    await w.PGApp.db.clear('autosave');
  });

  test('size presets set the brush size', async () => {
    const { w, d } = await openApp(1180, 820);
    await w.PG.Screens.show('color', { characterId: 'luna' });
    d.querySelector('#screen-color [data-size="40"]').click();
    assert.equal(w.PGApp.stage.size, 40);
    assert.equal(d.querySelector('#screen-color [data-size="40"]').getAttribute('aria-pressed'), 'true');
  });

  test('start over asks with a picture confirmation', async () => {
    const { w, d } = await openApp(1180, 820);
    await w.PG.Screens.show('color', { characterId: 'dex' });
    w.PGApp.stage.applyTheme({ hair: '#ff0000' });
    d.querySelector('#screen-color [data-action="reset"]').click();
    const btns = [...d.querySelectorAll('.modal .modal-actions button')];
    assert.deepEqual(btns.map((b) => b.textContent.trim()), ['✖', '✔']);
    btns[0].click();
    assert.ok(Object.keys(w.PGApp.stage.snapshot().fills).length > 0, '✖ keeps the picture');
    d.querySelector('#screen-color [data-action="reset"]').click();
    [...d.querySelectorAll('.modal .modal-actions button')][1].click();
    assert.equal(Object.keys(w.PGApp.stage.snapshot().fills).length, 0, '✔ starts over');
    assert.equal(w.PGApp.stage.canUndo(), true, 'undoable');
    await w.PGApp.db.clear('autosave');
  });

  test('more sheet holds themes, random colors, backgrounds, neon and custom color', async () => {
    const { w, d } = await openApp(1180, 820);
    await w.PG.Screens.show('color', { characterId: 'ren' });
    d.querySelector('#screen-color [data-action="more"]').click();
    const sheet = d.querySelector('.modal.sheet');
    assert.ok(sheet, 'sheet open');
    sheet.querySelector('[data-theme]').click();
    assert.ok(Object.keys(w.PGApp.stage.snapshot().fills).length > 0, 'theme applied');
    w.PGApp.stage.resetCharacter();
    sheet.querySelector('[data-action="random-colors"]').click();
    assert.ok(Object.keys(w.PGApp.stage.snapshot().fills).length > 0, 'random colors');
    sheet.querySelector('.bg-chip[data-bg="stars"]').click();
    assert.equal(w.PGApp.stage.snapshot().background, 'stars');
    sheet.querySelector('#neon-toggle').click();
    assert.equal(w.PGApp.stage.neon, true);
    const picker = sheet.querySelector('input[type="color"]');
    picker.value = '#123456';
    picker.dispatchEvent(new w.Event('input', { bubbles: true }));
    assert.equal(w.PGApp.stage.color, '#123456');
    const slider = sheet.querySelector('input[type="range"]');
    slider.value = '33';
    slider.dispatchEvent(new w.Event('input', { bubbles: true }));
    assert.equal(w.PGApp.stage.size, 33);
    await w.PGApp.db.clear('autosave');
  });

  test('coloring screen fits landscape and portrait iPad sizes', async () => {
    for (const [W, H] of [[1180, 820], [820, 1180]]) {
      document.getElementById('fixtures').innerHTML = '';
      const { w, d } = await openApp(W, H);
      await w.PG.Screens.show('color', { characterId: 'mochi' });
      await sleep(150);
      assert.ok(d.documentElement.scrollWidth <= W + 1, W + 'x' + H + ' no sideways scroll');
      for (const el of d.querySelectorAll('#screen-color [data-action], #screen-color [data-tool]')) {
        if (!el.getClientRects().length || el.closest('#challenge-bar')) continue;
        const r = el.getBoundingClientRect();
        assert.ok(r.left >= -1 && r.top >= -1 && r.right <= W + 1 && r.bottom <= H + 1, W + 'x' + H + ' ' + (el.dataset.action || el.dataset.tool) + ' on screen');
      }
      const z = d.querySelector('#screen-color .stage-zoom').getBoundingClientRect();
      assert.ok(z.top >= 0 && z.bottom <= H && z.left >= 0 && z.right <= W, 'canvas fully visible');
    }
  });
})();
