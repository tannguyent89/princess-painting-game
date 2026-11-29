/* Panel tests: gallery, palette, tools, plus a smoke test of every button on index.html. */
(function () {
  'use strict';
  const all = () => PG.Registry.all();

  function gallery(opts = {}) {
    const el = fixture(320, 800);
    const picked = [];
    PG.Panels.renderGallery(el, Object.assign({ characters: all(), activeId: 'luna', query: '', category: 'all', onSelect: (id) => picked.push(id), onQuery: () => {}, onCategory: () => {} }, opts));
    return { el, picked };
  }

  test('gallery renders a card with unique thumbnail per character', () => {
    const { el, picked } = gallery();
    const cards = el.querySelectorAll('.char-card');
    assert.equal(cards.length, 10);
    const thumbs = [...cards].map((c) => c.querySelector('svg').innerHTML);
    assert.equal(new Set(thumbs).size, 10);
    assert.ok(el.querySelector('.char-card.active[data-id="luna"]'));
    assert.ok(cards[0].textContent.includes('Luna'));
    cards[3].click();
    assert.equal(picked[0], all()[3].id);
  });

  test('category chip filters cards', () => {
    const el = fixture(320, 800);
    let cat = 'all';
    const render = () => PG.Panels.renderGallery(el, { characters: PG.Registry.search('', cat), activeId: 'luna', query: '', category: cat, onSelect() {}, onQuery() {}, onCategory: (c) => { cat = c; render(); } });
    render();
    el.querySelector('.chip[data-category="cute"]').click();
    assert.equal(el.querySelectorAll('.char-card').length, 2);
    assert.ok(el.querySelector('.chip[data-category="cute"]').classList.contains('active'));
  });

  test('search filters and shows empty message', () => {
    const el = fixture(320, 800);
    const queries = [];
    PG.Panels.renderGallery(el, { characters: [], activeId: 'luna', query: 'zzz', category: 'all', onSelect() {}, onQuery: (q) => queries.push(q), onCategory() {} });
    assert.equal(el.querySelectorAll('.char-card').length, 0);
    assert.ok(el.textContent.includes('No characters match'));
    const input = el.querySelector('input[type="search"]');
    input.value = 'kai';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    assert.equal(queries[0], 'kai');
  });

  test('palette shows ≥48 presets and switches to neon', () => {
    const el = fixture(320, 800);
    PG.Panels.renderPalette(el, { mode: 'normal', recent: ['#123456'], onPick() {} });
    assert.ok(el.querySelectorAll('.swatch[data-group="preset"]').length >= 48);
    assert.ok(el.querySelectorAll('.swatch[data-group="gradient"]').length >= 8);
    assert.equal(el.querySelectorAll('.swatch[data-group="recent"]').length, 1);
    PG.Panels.renderPalette(el, { mode: 'neon', recent: [], onPick() {} });
    assert.equal(el.querySelectorAll('.swatch[data-group="preset"]').length, PG.Colors.NEON.length);
  });

  test('custom picker, swatches and random button call onPick', () => {
    const el = fixture(320, 800);
    const picks = [];
    PG.Panels.renderPalette(el, { mode: 'normal', recent: [], onPick: (f) => picks.push(f) });
    const input = el.querySelector('input[type="color"]');
    input.value = '#abcdef';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    el.querySelector('[data-action="random-color"]').click();
    el.querySelector('.swatch[data-group="gradient"]').click();
    assert.equal(picks[0], '#abcdef');
    assert.ok(PG.Colors.isHex(picks[1]));
    assert.equal(picks[2].type, 'gradient');
  });

  test('palette restrict mode shows only the given colors', () => {
    const el = fixture(320, 800);
    PG.Panels.renderPalette(el, { mode: 'normal', recent: [], onPick() {}, restrict: ['#111111', '#222222'] });
    assert.equal(el.querySelectorAll('.swatch').length, 2);
    assert.equal(el.querySelectorAll('.swatch[data-group="gradient"]').length, 0);
  });

  test('tool buttons set aria-pressed and size slider reports', () => {
    const el = fixture(320, 400);
    const calls = [];
    PG.Panels.renderTools(el, { tool: 'brush', size: 12, onTool: (t) => calls.push(t), onSize: (s) => calls.push(s) });
    assert.equal(el.querySelector('[data-tool="brush"]').getAttribute('aria-pressed'), 'true');
    assert.equal(el.querySelector('[data-tool="fill"]').getAttribute('aria-pressed'), 'false');
    assert.equal(el.querySelectorAll('[data-tool]').length, 6);
    el.querySelector('[data-tool="eraser"]').click();
    const range = el.querySelector('input[type="range"]');
    range.value = '30';
    range.dispatchEvent(new Event('input', { bubbles: true }));
    assert.deepEqual(calls, ['eraser', 30]);
  });

  test('toast, modal and sparkleBurst create and clean up elements', async () => {
    PG.Panels.toast('Hello', 'success');
    assert.ok([...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('Hello')));
    const body = document.createElement('p');
    body.textContent = 'Body';
    let clicked = false;
    const m = PG.Panels.modal({ title: 'T', body, actions: [{ label: 'OK', onClick: () => { clicked = true; } }] });
    assert.ok(document.querySelector('.modal'));
    document.querySelector('.modal .modal-actions button').click();
    assert.ok(clicked);
    assert.ok(!document.querySelector('.modal'), 'closed after action');
    m.close();
    PG.Panels.sparkleBurst(100, 100, 5);
    assert.equal(document.querySelectorAll('.sparkle').length >= 5, true);
  });

  test('phone layout fits 390px and the gallery drawer opens on top', async () => {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'width:390px;height:844px;border:0;position:absolute;left:0;top:0;';
    document.getElementById('fixtures').appendChild(frame);
    await new Promise((res) => { frame.onload = res; frame.src = '../index.html'; });
    const w = frame.contentWindow;
    const d = frame.contentDocument;
    await new Promise((r) => setTimeout(r, 50));
    w.PGApp.closeHome();
    const top = d.getElementById('topbar');
    assert.ok(top.scrollWidth <= top.clientWidth + 1, 'top bar overflows: ' + top.scrollWidth + ' > ' + top.clientWidth);
    const bottom = d.getElementById('bottombar');
    assert.ok(bottom.scrollWidth <= bottom.clientWidth + 1, 'bottom bar overflows');
    assert.ok(d.documentElement.scrollWidth <= 391, 'page scrolls sideways');
    const mute = d.querySelector('[data-action="mute"]').getBoundingClientRect();
    assert.ok(mute.right <= 390, 'mute button visible');
    // headless virtual time does not finish CSS transitions; we test stacking, not animation
    d.getElementById('left-panel').style.transition = 'none';
    d.querySelector('[data-action="toggle-gallery"]').click();
    await new Promise((r) => setTimeout(r, 50));
    const hit = d.elementFromPoint(150, 400);
    assert.ok(hit && hit.closest('#left-panel'), 'drawer is on top, got ' + (hit && hit.className));
  });

  test('switching character ends a running challenge', async () => {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'width:1300px;height:850px;border:0;position:absolute;left:0;top:0;';
    document.getElementById('fixtures').appendChild(frame);
    await new Promise((res) => { frame.onload = res; frame.src = '../index.html'; });
    const w = frame.contentWindow;
    await new Promise((r) => setTimeout(r, 50));
    w.PGApp.actions.challenge();
    const id = w.PGApp.app.challenge.characterId;
    assert.ok(!w.document.getElementById('challenge-bar').hidden);
    w.PGApp.select(w.PG.Registry.neighbor(id, 1).id);
    assert.equal(w.PGApp.app.challenge, null, 'challenge ended');
    assert.ok(w.document.getElementById('challenge-bar').hidden, 'bar hidden');
    w.PGApp.actions.challenge();
    w.PGApp.select(w.PGApp.app.challenge.characterId);
    assert.ok(w.PGApp.app.challenge, 're-selecting the challenge character keeps it');
    w.PGApp.actions['exit-challenge']();
  });

  /** Loads index.html in a desktop-size iframe; resolves {w, d, errors}. */
  async function appFrame() {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'width:1300px;height:850px;border:0;position:absolute;left:0;top:0;';
    document.getElementById('fixtures').appendChild(frame);
    await new Promise((res) => { frame.onload = res; frame.src = '../index.html'; });
    const w = frame.contentWindow;
    const errors = [];
    w.addEventListener('error', (e) => errors.push(e.message));
    w.addEventListener('unhandledrejection', (e) => errors.push(String(e.reason)));
    await new Promise((r) => setTimeout(r, 60));
    if (w.PGApp.ready) await w.PGApp.ready;
    w.PGApp.closeHome();
    return { w, d: frame.contentDocument, errors };
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const key = (w, k, opts = {}) => w.document.dispatchEvent(new w.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true }, opts)));

  test('double-tapping Save stores one picture', async () => {
    const { w, d } = await appFrame();
    let calls = 0;
    const real = w.PG.Exporter.entry;
    w.PG.Exporter.entry = (...a) => { calls++; return real(...a); };
    const save = d.querySelector('[data-action="save"]');
    save.click();
    save.click();
    await sleep(800);
    assert.equal(calls, 1);
  });

  test('shortcuts are ignored while a dialog or Home is open', async () => {
    const { w } = await appFrame();
    w.PGApp.stage.applyTheme({ hair: '#ff0000' });
    const before = w.PGApp.stage.history.index;
    w.PGApp.actions.reset();
    key(w, 'e');
    key(w, 'z', { ctrlKey: true });
    assert.equal(w.PGApp.app.tool, 'fill', 'tool unchanged');
    assert.equal(w.PGApp.stage.history.index, before, 'undo blocked');
    w.document.querySelectorAll('.modal').forEach((m) => m.remove());
    w.PGApp.openHome();
    key(w, 'z', { ctrlKey: true });
    assert.equal(w.PGApp.stage.history.index, before, 'undo blocked behind Home');
  });

  test('Escape closes only the top dialog', async () => {
    const { w, d } = await appFrame();
    w.PG.Panels.modal({ title: 'A', body: d.createElement('p') });
    w.PG.Panels.modal({ title: 'B', body: d.createElement('p') });
    key(w, 'Escape');
    assert.equal(d.querySelectorAll('.modal').length, 1);
    assert.ok(d.querySelector('.modal').textContent.includes('A'));
  });

  test('challenge result waits for an open dialog', async () => {
    const { w, d } = await appFrame();
    w.PGApp.actions.challenge();
    w.PGApp.actions.gallery();
    await sleep(50);
    w.PGApp.actions['finish-challenge']();
    assert.equal(d.querySelectorAll('.modal').length, 1, 'only the gallery');
    key(w, 'Escape');
    await sleep(20);
    assert.equal(d.querySelectorAll('.modal').length, 1);
    assert.ok(d.querySelector('.modal').textContent.includes('Challenge complete'));
  });

  test('opening a picture of a missing character does nothing', async () => {
    const { w, d } = await appFrame();
    w.PGApp.stage.applyTheme({ hair: '#ff0000' });
    const fills = JSON.stringify(w.PGApp.stage.snapshot().fills);
    await w.PGApp.openEntry({ characterId: 'ghost', characterName: 'Ghost', state: { fills: { x: '#ffffff' }, background: 'white', paint: null } });
    assert.equal(JSON.stringify(w.PGApp.stage.snapshot().fills), fills);
    assert.ok([...d.querySelectorAll('.toast')].some((t) => t.textContent.includes("isn't here")));
  });

  test('corrupt saved picture shows a friendly error', async () => {
    const { w, d, errors } = await appFrame();
    await w.PGApp.openEntry({ characterId: 'luna', characterName: 'Luna', state: { fills: {}, background: 'white', paint: 'data:image/png;base64,AAAA' } });
    await sleep(50);
    assert.ok([...d.querySelectorAll('.toast')].some((t) => t.textContent.includes("couldn't be opened")));
    assert.deepEqual(errors, []);
  });

  test('edits survive a reload', async () => {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'width:1300px;height:850px;border:0;position:absolute;left:0;top:0;';
    document.getElementById('fixtures').appendChild(frame);
    const loadFrame = (src) => new Promise((res) => { frame.onload = res; frame.src = src; });
    await loadFrame('../index.html');
    let w = frame.contentWindow;
    await sleep(60);
    await w.PGApp.ready;
    await w.PGApp.restored;
    w.PGApp.select('seri');
    w.PGApp.stage.applyTheme({ hair: '#13579b' });
    await w.PGApp.autosave.flush();
    await loadFrame('../index.html?reload=' + Date.now());
    w = frame.contentWindow;
    await sleep(60);
    await w.PGApp.ready;
    await w.PGApp.restored;
    w.PGApp.select('seri');
    const fills = w.PGApp.stage.snapshot().fills;
    const hairIds = w.PG.Registry.regions(w.PG.Registry.byId('seri')).filter((r) => r.part === 'hair').map((r) => r.id);
    assert.ok(hairIds.every((id) => fills[id] === '#13579b'), 'hair color restored');
    await w.PGApp.db.clear('autosave');
  });


  test('a challenge never wipes the work on its character', async () => {
    const { w } = await appFrame();
    await w.PGApp.restored;
    w.PGApp.select('luna');
    w.PGApp.stage.applyTheme({ hair: '#ff0000' });
    w.PGApp.startChallenge('luna');
    assert.equal(Object.keys(w.PGApp.stage.snapshot().fills).length, 0, 'challenge starts blank');
    w.PGApp.actions['exit-challenge']();
    await sleep(50);
    assert.equal(w.PGApp.stage.snapshot().fills['luna-hair-back'], '#ff0000', 'work is back after the challenge');
    await w.PGApp.db.clear('autosave');
  });

  test('opening a saved picture keeps the current work in My Art first', async () => {
    const { w } = await appFrame();
    await w.PGApp.restored;
    await w.PGApp.db.clear('art');
    w.PGApp.select('luna');
    w.PGApp.stage.applyTheme({ hair: '#00aa00' });
    await w.PGApp.openEntry({ characterId: 'luna', characterName: 'Luna', state: { fills: { 'luna-hair-back': '#0000ff' }, background: 'white', paint: null } });
    const art = await w.PGApp.artStore.list();
    assert.equal(art.length, 1, 'previous work saved');
    assert.equal(art[0].state.fills['luna-hair-back'], '#00aa00');
    assert.equal(w.PGApp.stage.snapshot().fills['luna-hair-back'], '#0000ff', 'saved picture opened');
    await w.PGApp.db.clear('art');
    await w.PGApp.db.clear('autosave');
  });

  test('just looking at a character writes no blank autosave', async () => {
    const { w } = await appFrame();
    await w.PGApp.restored;
    await w.PGApp.db.clear('autosave');
    w.PGApp.select('kai');
    w.PGApp.select('dex');
    await w.PGApp.autosave.flush();
    assert.equal((await w.PGApp.db.all('autosave')).length, 0);
  });

  test('backup only says ready when the share sheet succeeded', async () => {
    const { w, d } = await appFrame();
    await w.PGApp.ready;
    w.navigator.canShare = () => true;
    w.navigator.share = () => Promise.reject(new w.DOMException('cancelled', 'AbortError'));
    await w.PGApp.backupArt();
    assert.ok(![...d.querySelectorAll('.toast')].some((t) => t.textContent.includes('Backup ready')), 'no success after cancel');
    w.navigator.share = () => Promise.reject(new w.DOMException('needs a tap', 'NotAllowedError'));
    await w.PGApp.backupArt();
    const modal = d.querySelector('.modal');
    assert.ok(modal && modal.textContent.includes('Share backup'), 'offers a fresh tap to share');
    let shared = 0;
    w.navigator.share = () => (shared++, Promise.resolve());
    [...modal.querySelectorAll('button')].find((b) => b.textContent.includes('Share backup')).click();
    await sleep(50);
    assert.equal(shared, 1);
    assert.ok([...d.querySelectorAll('.toast')].some((t) => t.textContent.includes('Backup ready')));
  });

  test('a damaged saved picture never breaks My Gallery', async () => {
    const { w, d } = await appFrame();
    await w.PGApp.ready;
    await w.PGApp.db.clear('art');
    await w.PGApp.db.put('art', { id: 'broken', characterId: 'luna', characterName: 'Luna', createdAt: new Date().toISOString() });
    w.PGApp.actions.gallery();
    await sleep(300);
    const grid = d.querySelector('.saved-grid');
    assert.ok(!grid.textContent.includes('Loading'), 'gallery rendered');
    assert.equal(grid.querySelectorAll('.saved').length, 1, 'damaged card shown with a placeholder so it can be deleted');
    await w.PGApp.db.clear('art');
  });

  test('every button in index.html does something', async () => {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'width:1300px;height:850px;border:0;position:absolute;left:0;top:0;';
    document.getElementById('fixtures').appendChild(frame);
    await new Promise((res) => { frame.onload = res; frame.src = '../index.html'; });
    const w = frame.contentWindow;
    const d = frame.contentDocument;
    const errors = [];
    w.addEventListener('error', (e) => errors.push(e.message));
    w.addEventListener('unhandledrejection', (e) => errors.push(String(e.reason)));
    await new Promise((r) => setTimeout(r, 50));
    assert.ok(d.querySelectorAll('.char-card').length >= 10, 'gallery rendered in app');
    const buttons = [...d.querySelectorAll('[data-action]')];
    assert.ok(buttons.length >= 15, 'found ' + buttons.length + ' buttons');
    const dead = [];
    for (const b of buttons) {
      d.querySelectorAll('.modal').forEach((m) => m.remove());
      // only controls a player can see at this (desktop) breakpoint
      if (b.disabled || !b.isConnected || !b.getClientRects().length) continue;
      let mutations = 0;
      const mo = new w.MutationObserver((list) => { mutations += list.length; });
      mo.observe(d.body, { subtree: true, childList: true, attributes: true, characterData: true });
      b.click();
      // async actions (PNG export, saving) may take a moment to touch the DOM
      for (let waited = 0; !mutations && waited < 5000; waited += 30) await new Promise((r) => setTimeout(r, 30));
      mo.disconnect();
      if (!mutations) dead.push(b.dataset.action);
    }
    assert.deepEqual(errors, [], 'errors');
    assert.deepEqual(dead, [], 'buttons with no effect');
  });
})();
