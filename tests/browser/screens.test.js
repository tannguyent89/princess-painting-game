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
    assert.deepEqual(tiles.map((t) => t.dataset.action), ['go-color', 'challenge', 'go-myart', 'go-pages']);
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
    assert.equal(d.querySelectorAll('#screen-picker .chip').length, 6, 'All, four categories, 📷 My Pictures');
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

  // —— Phase 2a Task 4: My Art + editing copies ——

  async function freshApp() {
    const app = await openApp(1180, 820);
    await app.w.PGApp.db.clear('art');
    await app.w.PGApp.db.clear('autosave');
    return app;
  }
  const hairOf = (w, id) => w.PGApp.stage.snapshot().fills[id + '-hair-back'];

  test('opening a saved picture edits a copy and leaves the character alone', async () => {
    const { w } = await freshApp();
    await w.PG.Screens.show('color', { characterId: 'luna' });
    w.PGApp.stage.applyTheme({ hair: '#ff0000' });
    await w.PGApp.saveArtwork();
    const [entry] = await w.PGApp.artStore.list();
    w.PGApp.stage.applyTheme({ hair: '#0000ff' });
    await w.PGApp.openEntry(entry);
    assert.equal(w.PG.Screens.current(), 'color');
    assert.equal(w.PGApp.stage.sessionId, 'art:' + entry.id);
    assert.equal(hairOf(w, 'luna'), '#ff0000', 'the saved picture');
    await w.PG.Screens.show('color', { characterId: 'luna' });
    assert.equal(w.PGApp.stage.sessionId, 'luna');
    assert.equal(hairOf(w, 'luna'), '#0000ff', 'her own Luna untouched');
    assert.equal((await w.PGApp.artStore.list()).length, 1, 'nothing extra saved');
  });

  test('reopening a saved picture continues its editing copy', async () => {
    const { w } = await freshApp();
    await w.PG.Screens.show('color', { characterId: 'kiki' });
    w.PGApp.stage.applyTheme({ hair: '#ff0000' });
    await w.PGApp.saveArtwork();
    const [entry] = await w.PGApp.artStore.list();
    await w.PGApp.openEntry(entry);
    w.PGApp.stage.applyTheme({ bottom: '#00aa00' });
    await w.PG.Screens.show('home');
    await w.PGApp.openEntry(entry);
    const skirtIds = w.PG.Registry.regions(w.PG.Registry.byId('kiki')).filter((r) => r.part === 'bottom').map((r) => r.id);
    assert.ok(skirtIds.every((id) => w.PGApp.stage.snapshot().fills[id] === '#00aa00'), 'copy continued');
    assert.equal(w.PGApp.stage.canUndo(), true, 'its undo steps are still there');
    assert.equal((await w.PGApp.artStore.list()).length, 1);
  });

  test('saving an editing copy adds a new picture', async () => {
    const { w } = await freshApp();
    await w.PG.Screens.show('color', { characterId: 'seri' });
    w.PGApp.stage.applyTheme({ hair: '#ff0000' });
    await w.PGApp.saveArtwork();
    const [entry] = await w.PGApp.artStore.list();
    await w.PGApp.openEntry(entry);
    w.PGApp.stage.applyTheme({ hair: '#00ff00' });
    await w.PGApp.saveArtwork();
    const list = await w.PGApp.artStore.list();
    assert.equal(list.length, 2);
    const original = list.find((e) => e.id === entry.id);
    assert.equal(original.state.fills['seri-hair-back'], '#ff0000', 'original unchanged');
  });

  test('My Art delete asks first and removes the editing copy too', async () => {
    const { w, d } = await freshApp();
    await w.PG.Screens.show('color', { characterId: 'mina' });
    w.PGApp.stage.applyTheme({ hair: '#ff0000' });
    await w.PGApp.saveArtwork();
    const [entry] = await w.PGApp.artStore.list();
    await w.PGApp.openEntry(entry);
    w.PGApp.stage.applyTheme({ top: '#00ff00' });
    await w.PGApp.autosave.flush();
    assert.ok(await w.PGApp.db.get('autosave', 'art:' + entry.id), 'copy autosaved');
    await w.PG.Screens.show('myart');
    await sleep(200);
    const cards = d.querySelectorAll('#screen-myart .art-card');
    assert.equal(cards.length, 1);
    assert.ok(rectOk(cards[0], 180, 180), 'big card');
    cards[0].querySelector('[data-action="delete-art"]').click();
    const btns = [...d.querySelectorAll('.modal .modal-actions button')];
    assert.deepEqual(btns.map((b) => b.textContent.trim()), ['✖', '✔']);
    btns[1].click();
    await sleep(200);
    assert.equal((await w.PGApp.artStore.list()).length, 0);
    assert.equal(await w.PGApp.db.get('autosave', 'art:' + entry.id), undefined, 'editing copy gone');
    assert.equal(d.querySelectorAll('#screen-myart .art-card').length, 0);
    assert.ok(d.querySelector('#screen-myart [data-action="go-color"]'), 'empty state offers coloring');
  });

  test('tapping a My Art card opens its editing copy', async () => {
    const { w, d } = await freshApp();
    await w.PG.Screens.show('color', { characterId: 'bo' });
    w.PGApp.stage.applyTheme({ hair: '#ff0000' });
    await w.PGApp.saveArtwork();
    await w.PG.Screens.show('myart');
    await sleep(200);
    d.querySelector('#screen-myart .art-card .art-open').click();
    await sleep(300);
    assert.equal(w.PG.Screens.current(), 'color');
    assert.ok(w.PGApp.stage.sessionId.startsWith('art:'));
    assert.ok(d.querySelector('#screen-color .copy-badge:not([hidden])'), '🖼 badge shown');
  });

  // —— Phase 2a Task 5: grown-up corner, hints, install banner ——

  function holdOn(w, el, type) {
    const r = el.getBoundingClientRect();
    el.dispatchEvent(new w.PointerEvent(type, { clientX: r.left + 10, clientY: r.top + 10, pointerId: 31, bubbles: true, isPrimary: true, button: 0, buttons: type === 'pointerdown' ? 1 : 0 }));
  }

  test('grown-up corner needs a full 2-second hold', async () => {
    const { w, d } = await openApp(1180, 820);
    const gear = d.querySelector('#screen-home .gear');
    assert.ok(gear, 'gear on Home');
    assert.ok(rectOk(gear, 56, 56), 'gear is finger-sized');
    holdOn(w, gear, 'pointerdown');
    await sleep(500);
    holdOn(w, gear, 'pointerup');
    await sleep(1800);
    assert.equal(d.querySelectorAll('.modal').length, 0, 'short tap does nothing');
    holdOn(w, gear, 'pointerdown');
    await sleep(1500);
    holdOn(w, gear, 'pointerleave');
    await sleep(800);
    assert.equal(d.querySelectorAll('.modal').length, 0, 'sliding off cancels');
    // iPad keeps a touch captured by the element it started on: no pointerleave until lift,
    // only pointermove with coordinates outside the gear
    holdOn(w, gear, 'pointerdown');
    await sleep(500);
    const gr = gear.getBoundingClientRect();
    gear.dispatchEvent(new w.PointerEvent('pointermove', { clientX: gr.left - 120, clientY: gr.top - 120, pointerId: 31, bubbles: true, isPrimary: true, buttons: 1 }));
    await sleep(1800);
    assert.equal(d.querySelectorAll('.modal').length, 0, 'dragging the finger away cancels');
    holdOn(w, gear, 'pointerup');
    holdOn(w, gear, 'pointerdown');
    await sleep(2150);
    // background tabs throttle the app's timer separately from this test's: poll briefly
    for (let i = 0; i < 30 && !d.querySelector('.modal.grownups'); i++) await sleep(100);
    holdOn(w, gear, 'pointerup');
    const m = d.querySelector('.modal.grownups');
    assert.ok(m, 'corner opens after 2 s');
    for (const k of ['sound', 'backup', 'restore', 'install']) assert.ok(m.querySelector('[data-grownup="' + k + '"]'), k + ' present');
    assert.ok(m.querySelector('input[name="childName"]'), 'name field');
    const before = w.PG.Sound.isMuted();
    m.querySelector('[data-grownup="sound"]').click();
    assert.equal(w.PG.Sound.isMuted(), !before, 'sound toggles');
    w.PG.Sound.setMuted(before);
  });

  test('first coloring visit shows the tap hint, then never more than twice', async () => {
    const { w, d } = await openApp(1180, 820);
    try {
      await w.PGApp.db.delete('progress', 'hints');
    } catch (e) {
      /* none yet */
    }
    w.PGApp.hints.counts = null;
    const visit = async () => {
      await w.PG.Screens.show('home');
      await w.PG.Screens.show('color', { characterId: 'luna' });
      await sleep(150);
      return !!d.querySelector('.hint.hint-tap-part');
    };
    assert.equal(await visit(), true, 'first visit');
    assert.equal(await visit(), true, 'second visit');
    assert.equal(await visit(), false, 'third visit: no hint');
  });

  test('install banner can be dismissed for good', async () => {
    const env = { ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15', maxTouchPoints: 5, standalone: false, displayModeStandalone: false };
    let { w, d } = await openApp(1180, 820);
    try {
      await w.PGApp.db.delete('progress', 'settings');
    } catch (e) {
      /* none yet */
    }
    await w.PGApp.checkInstallHint(env);
    const banner = d.querySelector('#install-banner');
    assert.ok(banner && !banner.hidden, 'banner shown');
    banner.querySelector('[data-action="dismiss-install"]').click();
    await sleep(100);
    assert.ok(banner.hidden, 'banner hidden');
    document.getElementById('fixtures').innerHTML = '';
    ({ w, d } = await openApp(1180, 820));
    await w.PGApp.checkInstallHint(env);
    assert.ok(d.querySelector('#install-banner').hidden, 'stays dismissed after reload');
    await w.PGApp.db.delete('progress', 'settings');
  });

  // —— Phase 2a Task 6: challenge + every screen ——

  test('challenge from Home shows a timer ring and five big swatches', async () => {
    const { w, d } = await openApp(1180, 820);
    d.querySelector('#screen-home [data-action="challenge"]').click();
    await sleep(400);
    assert.equal(w.PG.Screens.current(), 'color');
    assert.ok(d.querySelector('#challenge-bar .ch-ring svg circle.ring-bar'), 'timer ring');
    const sw = [...d.querySelectorAll('#palette .swatch')];
    assert.equal(sw.length, 5);
    for (const s of sw) assert.ok(rectOk(s, 56, 56), 'swatch ≥56');
    const finish = d.querySelector('#challenge-bar [data-action="finish-challenge"]');
    const exit = d.querySelector('#challenge-bar [data-action="exit-challenge"]');
    assert.ok(finish && finish.textContent.includes('✔') && rectOk(finish, 56, 56), 'big ✔');
    assert.ok(exit && exit.textContent.includes('✖') && rectOk(exit, 56, 56), 'big ✖');
    finish.click();
    await sleep(800);
    const result = d.querySelector('.modal .result');
    assert.ok(result && result.querySelector('.stars'), 'stars result');
    assert.deepEqual([...d.querySelectorAll('.modal .modal-actions button')].map((b) => b.textContent.trim()), ['🏠', '▶']);
    await w.PGApp.db.clear('art');
    await w.PGApp.db.clear('autosave');
  });

  test('every button on every screen does something', async () => {
    const { w, d, errors } = await openApp(1180, 820);
    await w.PGApp.db.clear('art');
    await w.PG.Screens.show('color', { characterId: 'luna' });
    w.PGApp.stage.applyTheme({ hair: '#ff00ff' });
    await w.PGApp.saveArtwork();
    const dead = [];
    for (const screen of ['home', 'picker', 'color', 'myart']) {
      await w.PG.Screens.show(screen, screen === 'color' ? { characterId: 'luna' } : {});
      await sleep(250);
      const buttons = [...d.querySelectorAll('#screen-' + screen + ' [data-action]')].filter((b) => b.getClientRects().length && !b.disabled);
      for (const b of buttons) {
        d.querySelectorAll('.modal').forEach((m) => m.remove());
        await w.PG.Screens.show(screen, screen === 'color' ? { characterId: 'luna' } : {});
        await sleep(120);
        if (!b.isConnected || !b.getClientRects().length || b.disabled) continue;
        let mutations = 0;
        const mo = new w.MutationObserver((list) => { mutations += list.length; });
        mo.observe(d.body, { subtree: true, childList: true, attributes: true, characterData: true });
        b.click();
        for (let waited = 0; !mutations && waited < 5000; waited += 30) await sleep(30);
        mo.disconnect();
        if (!mutations) dead.push(screen + ':' + b.dataset.action);
        w.PGApp.actions['exit-challenge'] && w.PGApp.actions['exit-challenge']();
      }
    }
    d.querySelectorAll('.modal').forEach((m) => m.remove());
    assert.deepEqual(errors, [], 'errors');
    assert.deepEqual(dead, [], 'buttons with no effect');
    await w.PGApp.db.clear('art');
    await w.PGApp.db.clear('autosave');
  });
})();
