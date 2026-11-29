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
      for (let waited = 0; !mutations && waited < 1500; waited += 30) await new Promise((r) => setTimeout(r, 30));
      mo.disconnect();
      if (!mutations) dead.push(b.dataset.action);
    }
    assert.deepEqual(errors, [], 'errors');
    assert.deepEqual(dead, [], 'buttons with no effect');
  });
})();
