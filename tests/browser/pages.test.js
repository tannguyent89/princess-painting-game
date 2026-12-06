/* My Pictures: a grown-up's own coloring page on the stage, adding pictures, coloring them in the app. */
(function () {
  'use strict';

  /**
   * A page def made in the app window: two outlined boxes side by side (6 px lines).
   * gap: a 6-px break in the left box's left side.
   */
  window.makePageDef = function (w, opts = {}) {
    const W = opts.w || 900;
    const H = opts.h || 1350;
    const c = w.document.createElement('canvas');
    c.width = W;
    c.height = H;
    const cx = c.getContext('2d');
    cx.fillStyle = '#fff';
    cx.fillRect(0, 0, W, H);
    cx.fillStyle = '#000';
    const box = (x0, y0, x1, y1, gap) => {
      cx.fillRect(x0, y0, x1 - x0, 6);
      cx.fillRect(x0, y1 - 6, x1 - x0, 6);
      cx.fillRect(x1 - 6, y0, 6, y1 - y0);
      const mid = (y0 + y1) / 2;
      if (gap) {
        cx.fillRect(x0, y0, 6, mid - 3 - y0); // a 6-px break: small enough that it is surely a gap
        cx.fillRect(x0, mid + 3, 6, y1 - mid - 3);
      } else cx.fillRect(x0, y0, 6, y1 - y0);
    };
    box(Math.round(W * 0.1), Math.round(H * 0.2), Math.round(W * 0.45), Math.round(H * 0.8), opts.gap);
    box(Math.round(W * 0.55), Math.round(H * 0.2), Math.round(W * 0.9), Math.round(H * 0.8));
    const px = cx.getImageData(0, 0, W, H).data;
    const LA = w.PG.LineArt;
    const ink = new w.ImageData(LA.maskToInk(LA.prepare(px, W, H, 50), W, H), W, H);
    return { id: opts.id || 'page-test', kind: 'page', name: 'Test picture', w: W, h: H, ink };
  };

  /** Client point for a canvas point on the stage. */
  window.pageClient = function (stage, x, y) {
    const r = stage.layers().paint.getBoundingClientRect();
    return { x: r.left + (x * r.width) / stage.W, y: r.top + (y * r.height) / stage.H };
  };

  window.tapPage = async function (w, stage, x, y) {
    const p = pageClient(stage, x, y);
    appPointer(w, 'pointerdown', p.x, p.y);
    appPointer(w, 'pointerup', p.x, p.y);
    await sleep(30);
  };

  const fillPixel = (stage, x, y) => stage.layers().fillCanvas.getContext('2d').getImageData(x, y, 1, 1).data;
  const inkPixel = (stage, x, y) => stage.layers().ink.getContext('2d').getImageData(x, y, 1, 1).data;

  async function pageApp(opts) {
    const app = await openApp(1194, 834);
    const stage = app.w.PGApp.stage;
    await app.w.PG.Screens.show('color');
    app.w.PG.Hints.hide(app.d.getElementById('screen-color'));
    app.w.PGApp.setTool('fill');
    stage.setColor('#ff0000');
    const def = makePageDef(app.w, opts);
    stage.load(def);
    return { ...app, stage, def };
  }

  test('bucket fills the tapped area of a picture under the lines', async () => {
    const { w, stage, frame } = await pageApp();
    try {
      await tapPage(w, stage, 250, 675);
      const p = fillPixel(stage, 250, 675);
      assert.deepEqual([...p], [255, 0, 0, 255], 'tapped area colored');
      assert.equal(fillPixel(stage, 650, 675)[3], 0, 'other box untouched');
      assert.equal(fillPixel(stage, 30, 30)[3], 0, 'outside untouched');
      assert.equal(inkPixel(stage, 92, 675)[3], 255, 'the line stays on top');
      assert.equal(stage.canUndo(), true);
    } finally {
      frame.remove();
    }
  });

  test('tapping a line does nothing and wobbles', async () => {
    const { w, stage, frame } = await pageApp();
    try {
      await tapPage(w, stage, 92, 675);
      assert.equal(stage.canUndo(), false);
      assert.ok(stage.inner.classList.contains('wobble'));
      await sleep(500);
      assert.ok(!stage.inner.classList.contains('wobble'), 'wobble ends');
    } finally {
      frame.remove();
    }
  });

  test('leaking fill is not kept and shows the gap hint', async () => {
    const { w, d, stage, frame } = await pageApp({ gap: true });
    try {
      await tapPage(w, stage, 250, 675);
      assert.equal(stage.canUndo(), false, 'nothing in history');
      assert.equal(fillPixel(stage, 250, 675)[3], 0, 'nothing painted');
      assert.ok(d.querySelector('.hint-gap'), 'gap hint shown');
      await tapPage(w, stage, 650, 675);
      assert.equal(stage.canUndo(), true, 'a closed box still fills');
    } finally {
      frame.remove();
    }
  });

  test('undo and redo work for picture fills and brush strokes together', async () => {
    const { w, stage, frame } = await pageApp();
    try {
      await tapPage(w, stage, 250, 675);
      w.PGApp.setTool('brush');
      const a = pageClient(stage, 600, 300);
      const b = pageClient(stage, 800, 300);
      appPointer(w, 'pointerdown', a.x, a.y);
      appPointer(w, 'pointermove', b.x, b.y);
      appPointer(w, 'pointerup', b.x, b.y);
      await sleep(30);
      const paintAt = () => stage.layers().paint.getContext('2d').getImageData(700, 300, 1, 1).data[3];
      assert.ok(paintAt() > 0);
      stage.undo();
      assert.equal(paintAt(), 0, 'stroke undone');
      assert.equal(fillPixel(stage, 250, 675)[3], 255, 'fill stays');
      stage.undo();
      assert.equal(fillPixel(stage, 250, 675)[3], 0, 'fill undone');
      stage.redo();
      assert.equal(fillPixel(stage, 250, 675)[3], 255, 'fill redone');
      stage.resetCharacter();
      assert.equal(fillPixel(stage, 250, 675)[3], 0, 'start over clears the fill');
    } finally {
      frame.remove();
    }
  });

  test('completion counts the colored enclosed area', async () => {
    const { w, d, stage, frame } = await pageApp();
    try {
      const stars = () => d.querySelectorAll('#meter .star.on').length;
      assert.equal(stage._info().completion, 0);
      await tapPage(w, stage, 250, 675);
      assert.ok(Math.abs(stage._info().completion - 50) <= 2, 'half: ' + stage._info().completion);
      assert.equal(stars(), 1, 'meter shows one star');
      await tapPage(w, stage, 650, 675);
      assert.equal(stage._info().completion, 100);
      await sleep(50);
      assert.ok([...d.querySelectorAll('.toast')].some((t) => /Fully colored/.test(t.textContent)), 'celebration');
    } finally {
      frame.remove();
    }
  });

  test('a landscape picture uses a 1350×900 canvas and fits the screen', async () => {
    const { w, stage, frame } = await pageApp({ w: 1350, h: 900 });
    try {
      assert.equal(stage.W, 1350);
      assert.equal(stage.H, 900);
      assert.equal(stage.layers().paint.width, 1350);
      const z = stage.zoomEl.getBoundingClientRect();
      assert.ok(Math.abs(z.width / z.height - 1.5) < 0.02, 'wide: ' + z.width + '×' + z.height);
      const host = stage.container.getBoundingClientRect();
      assert.ok(z.width <= host.width + 1 && z.height <= host.height + 1, 'fits');
      await tapPage(w, stage, 300, 450);
      assert.equal(fillPixel(stage, 300, 450)[3], 255);
      stage.load(w.PG.Registry.byId('luna'));
      assert.equal(stage.W, 900);
      assert.equal(stage.layers().paint.height, 1350);
      assert.equal(stage.layers().fillCanvas, null);
    } finally {
      frame.remove();
    }
  });

  test('a picture exports with its fills and makes a My Art entry', async () => {
    const { w, stage, def, frame } = await pageApp({ w: 1350, h: 900 });
    try {
      await tapPage(w, stage, 300, 450);
      const entry = await w.PG.Exporter.entry(stage, def);
      assert.equal(entry.characterId, 'page-test');
      assert.ok(entry.state.fill instanceof w.Blob, 'fill layer saved');
      const bmp = await w.createImageBitmap(entry.png);
      assert.equal(bmp.width, 1800);
      assert.equal(bmp.height, 1200);
      const c = w.document.createElement('canvas');
      c.width = 1800;
      c.height = 1200;
      c.getContext('2d').drawImage(bmp, 0, 0);
      assert.deepEqual([...c.getContext('2d').getImageData(400, 600, 1, 1).data].slice(0, 3), [255, 0, 0], 'fill in the PNG');
      assert.equal(c.getContext('2d').getImageData(Math.round(1350 * 0.1 * 4 / 3) + 2, 600, 1, 1).data[0] < 60, true, 'line in the PNG');
      const thumb = await w.createImageBitmap(entry.thumb);
      assert.equal(thumb.width, 240);
      const again = await w.PG.Exporter.composeState(def, entry.state, 1);
      assert.deepEqual([...again.getContext('2d').getImageData(300, 450, 1, 1).data].slice(0, 3), [255, 0, 0], 'saved state renders');
    } finally {
      frame.remove();
    }
  });

  // —— Task 4: adding pictures (grown-up corner) ——

  /** A picture as a PNG Blob made in the app window: outlined boxes on white, optional gray level. */
  async function pictureBlob(w, W, H, gray = 0) {
    const c = w.document.createElement('canvas');
    c.width = W;
    c.height = H;
    const cx = c.getContext('2d');
    cx.fillStyle = '#fff';
    cx.fillRect(0, 0, W, H);
    cx.strokeStyle = 'rgb(' + gray + ',' + gray + ',' + gray + ')';
    cx.lineWidth = Math.max(2, Math.round(W / 300));
    cx.strokeRect(W * 0.1, H * 0.1, W * 0.35, H * 0.8);
    cx.strokeRect(W * 0.55, H * 0.1, W * 0.35, H * 0.8);
    return new Promise((res) => c.toBlob(res, 'image/png'));
  }

  async function freshApp() {
    const app = await openApp(1194, 834);
    await app.w.PGApp.db.clear('pages');
    await app.w.PGApp.refreshPages();
    return app;
  }

  async function waitFor(fn, ms = 4000) {
    for (let t = 0; t < ms; t += 25) {
      const v = fn();
      if (v) return v;
      await sleep(25);
    }
    throw new Error('timed out waiting');
  }

  const inkCount = (canvas) => {
    const d = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] < 128) n++;
    return n;
  };

  test('a 4000×3000 picture becomes a 1350×900 page', async () => {
    const { w, d, frame } = await freshApp();
    try {
      const adding = w.PGApp.addPage(await pictureBlob(w, 4000, 3000));
      const yes = await waitFor(() => d.querySelector('.page-import .modal-actions .yes'));
      const preview = d.querySelector('.page-import .import-preview');
      assert.equal(preview.width, 1350);
      assert.equal(preview.height, 900);
      yes.click();
      assert.equal(await adding, true);
      const list = await w.PGApp.pageStore.list();
      assert.equal(list.length, 1);
      const rec = list[0];
      assert.equal(rec.w, 1350);
      assert.equal(rec.h, 900);
      assert.ok(rec.ink instanceof w.Blob && rec.thumb instanceof w.Blob);
      assert.deepEqual(Object.keys(rec).sort(), ['createdAt', 'h', 'id', 'ink', 'name', 'thumb', 'w'], 'only the line mask and thumbnail are kept');
      const ink = await w.createImageBitmap(rec.ink);
      assert.equal(ink.width, 1350);
      const th = await w.createImageBitmap(rec.thumb);
      assert.equal(th.width, 240);
      assert.equal(th.height, 160);
      assert.equal(w.PGApp.app.pages.length, 1, 'the app knows the new picture');
      assert.ok(!d.querySelector('.page-import'), 'dialog closed');
    } finally {
      await w.PGApp.db.clear('pages');
      frame.remove();
    }
  });

  test('line strength changes the preview', async () => {
    const { w, d, frame } = await freshApp();
    try {
      const adding = w.PGApp.addPage(await pictureBlob(w, 600, 900, 215));
      const slider = await waitFor(() => d.querySelector('.page-import input[name="strength"]'));
      const preview = d.querySelector('.page-import .import-preview');
      slider.value = '5';
      slider.dispatchEvent(new w.Event('input'));
      await sleep(300);
      const thin = inkCount(preview);
      slider.value = '95';
      slider.dispatchEvent(new w.Event('input'));
      await sleep(300);
      assert.ok(inkCount(preview) > thin, 'stronger finds more line: ' + thin + ' → ' + inkCount(preview));
      d.querySelector('.page-import .modal-actions .no').click();
      assert.equal(await adding, false);
      assert.equal((await w.PGApp.pageStore.list()).length, 0, 'cancel stores nothing');
    } finally {
      frame.remove();
    }
  });

  /** Holds the Home ⚙ for 2 s and returns the grown-up corner. */
  async function openGrownUps(w, d) {
    const gear = d.querySelector('#screen-home .gear');
    const r = gear.getBoundingClientRect();
    gear.dispatchEvent(new w.PointerEvent('pointerdown', { clientX: r.left + 5, clientY: r.top + 5, pointerId: 3, bubbles: true }));
    await waitFor(() => d.querySelector('.grownups'), 4000);
    gear.dispatchEvent(new w.PointerEvent('pointerup', { clientX: r.left + 5, clientY: r.top + 5, pointerId: 3, bubbles: true }));
    await sleep(400); // the dialog's pop-in animation
    return d.querySelector('.grownups');
  }

  test('the add button lives only in the grown-up corner', async () => {
    const { w, d, frame } = await freshApp();
    try {
      assert.ok(!d.querySelector('#screen-home [data-grownup="add-page"]'));
      const corner = await openGrownUps(w, d);
      const add = corner.querySelector('[data-grownup="add-page"]');
      assert.ok(add, 'add button in the corner');
      assert.ok(await waitFor(() => rectOk(add, 56, 56), 3000).catch(() => false), 'big add button (after the pop-in animation)');
      assert.ok(corner.querySelector('[data-grownup="pages"]'), 'manage pictures button');
      let clicked = false;
      d.getElementById('page-file').click = () => (clicked = true);
      add.click();
      await sleep(50);
      assert.equal(clicked, true, 'opens the iPad picture picker');
      assert.equal(d.getElementById('page-file').getAttribute('accept'), 'image/*');
    } finally {
      frame.remove();
    }
  });

  async function seedPages(w, n) {
    const store = w.PGApp.pageStore;
    const blob = await pictureBlob(w, 90, 135);
    for (let i = 0; i < n; i++) await store.add({ name: 'Picture ' + (i + 1), w: 900, h: 1350, ink: blob, thumb: blob });
    await w.PGApp.refreshPages();
  }

  test('the 31st picture asks to delete one first', async () => {
    const { w, d, frame } = await freshApp();
    try {
      await seedPages(w, 30);
      const corner = await openGrownUps(w, d);
      let clicked = false;
      d.getElementById('page-file').click = () => (clicked = true);
      corner.querySelector('[data-grownup="add-page"]').click();
      const manage = await waitFor(() => d.querySelector('.pages-manage'));
      assert.equal(clicked, false, 'no picture picker');
      assert.ok(manage.querySelector('.pages-limit'), 'says why');
      assert.equal(manage.querySelectorAll('[data-delete-page]').length, 30);
    } finally {
      await w.PGApp.db.clear('pages');
      frame.remove();
    }
  });

  test('deleting a picture from the grown-up corner', async () => {
    const { w, d, frame } = await freshApp();
    try {
      await seedPages(w, 2);
      const corner = await openGrownUps(w, d);
      corner.querySelector('[data-grownup="pages"]').click();
      const manage = await waitFor(() => d.querySelector('.pages-manage'));
      const btn = manage.querySelector('[data-delete-page]');
      const id = btn.dataset.deletePage;
      btn.click();
      const yes = await waitFor(() => [...d.querySelectorAll('.modal')].pop().querySelector('.modal-actions .yes'));
      yes.click();
      await waitFor(() => w.PGApp.app.pages.length === 1);
      assert.equal(await w.PGApp.pageStore.get(id), undefined);
      await waitFor(() => d.querySelectorAll('.pages-manage [data-delete-page]').length === 1);
    } finally {
      await w.PGApp.db.clear('pages');
      frame.remove();
    }
  });

  test('a file that is not a picture shows a friendly message', async () => {
    const { w, d, frame } = await freshApp();
    try {
      const res = await w.PGApp.addPage(new w.Blob(['hello'], { type: 'text/plain' }));
      assert.equal(res, false);
      assert.ok(!d.querySelector('.page-import'), 'no dialog');
      assert.ok([...d.querySelectorAll('.toast')].some((t) => /couldn.t be opened/.test(t.textContent)));
      assert.equal((await w.PGApp.pageStore.list()).length, 0);
    } finally {
      frame.remove();
    }
  });

  // —— Task 5: coloring My Pictures in the app ——

  /** Adds n real pictures (two-box drawings) to the store; returns their ids, newest first. */
  async function seedRealPages(w, n, opts = {}) {
    for (let i = 0; i < n; i++) {
      const def = makePageDef(w, opts);
      const c = w.document.createElement('canvas');
      c.width = def.w;
      c.height = def.h;
      c.getContext('2d').putImageData(def.ink, 0, 0);
      const ink = await new Promise((res) => c.toBlob(res, 'image/png'));
      await w.PGApp.pageStore.add({ name: 'Picture ' + (i + 1), w: def.w, h: def.h, ink, thumb: ink });
      await sleep(3);
    }
    return (await w.PGApp.refreshPages()).map((p) => p.id);
  }

  async function cleanPages(w) {
    for (const p of await w.PGApp.pageStore.list()) await w.PGApp.pageStore.remove(p.id);
    for (const a of await w.PGApp.artStore.list()) if (/^page-/.test(a.characterId)) await w.PGApp.artStore.remove(a.id);
  }

  async function pagesApp() {
    const app = await openApp(1194, 834);
    await cleanPages(app.w);
    await app.w.PGApp.refreshPages();
    return app;
  }

  async function openPage(w, id) {
    await w.PG.Screens.show('color', { pageId: id });
    w.PG.Hints.hide(w.document.getElementById('screen-color'));
    w.PGApp.setTool('fill');
    w.PGApp.stage.setColor('#ff0000');
  }

  test('Home shows the My Pictures tile and it opens the 📷 tab', async () => {
    const { w, d, frame } = await pagesApp();
    try {
      const tiles = [...d.querySelectorAll('#screen-home .tile')].map((t) => t.dataset.action);
      assert.deepEqual(tiles, ['go-color', 'challenge', 'go-myart', 'go-pages']);
      d.querySelector('[data-action="go-pages"]').click();
      await waitFor(() => w.PG.Screens.current() === 'picker');
      const chip = await waitFor(() => d.querySelector('#picker .chip[data-category="mine"]'));
      assert.ok(chip.classList.contains('active'), 'the 📷 tab is open');
    } finally {
      frame.remove();
    }
  });

  test('the 📷 tab shows a wordless empty card when there are no pictures', async () => {
    const { w, d, frame } = await pagesApp();
    try {
      await w.PG.Screens.show('picker', { category: 'mine' });
      const empty = await waitFor(() => d.querySelector('#picker .page-empty'));
      assert.ok(/📷/.test(empty.textContent));
      assert.equal(d.querySelectorAll('#picker .char-card').length, 0, 'no characters on this tab');
      d.querySelector('#picker .chip[data-category="all"]').click();
      await waitFor(() => d.querySelectorAll('#picker .char-card').length === 10);
    } finally {
      frame.remove();
    }
  });

  test('tapping a picture card colors it, and ◀ ▶ move between pictures', async () => {
    const { w, d, frame } = await pagesApp();
    try {
      const ids = await seedRealPages(w, 2);
      await w.PG.Screens.show('picker', { category: 'mine' });
      const card = await waitFor(() => d.querySelector('#picker [data-page-id="' + ids[0] + '"]'));
      assert.ok(card.querySelector('img'), 'shows the picture');
      card.click();
      await waitFor(() => w.PG.Screens.current() === 'color' && w.PGApp.stage.def && w.PGApp.stage.def.kind === 'page');
      const stage = w.PGApp.stage;
      assert.equal(stage.sessionId, 'page-' + ids[0]);
      assert.equal(d.getElementById('char-name').textContent, 'Picture 2');
      d.querySelector('[data-action="next"]').click();
      await waitFor(() => stage.sessionId === 'page-' + ids[1]);
      d.querySelector('[data-action="prev"]').click();
      await waitFor(() => stage.sessionId === 'page-' + ids[0]);
    } finally {
      await cleanPages(w);
      frame.remove();
    }
  });

  test('picture coloring survives a reload', async () => {
    let app = await pagesApp();
    let id;
    try {
      [id] = await seedRealPages(app.w, 1);
      await openPage(app.w, id);
      await tapPage(app.w, app.w.PGApp.stage, 250, 675);
      await app.w.PGApp.autosave.flush();
      app.frame.remove();
      app = await openApp(1194, 834);
      await openPage(app.w, id);
      const stage = app.w.PGApp.stage;
      assert.equal(stage.layers().fillCanvas.getContext('2d').getImageData(250, 675, 1, 1).data[3], 255, 'fill came back');
      assert.equal(stage._info().completion, 50);
    } finally {
      await cleanPages(app.w);
      app.frame.remove();
    }
  });

  test('a saved picture opens as its own copy', async () => {
    const { w, d, frame } = await pagesApp();
    try {
      const [id] = await seedRealPages(w, 1);
      await openPage(w, id);
      const stage = w.PGApp.stage;
      await tapPage(w, stage, 250, 675);
      await w.PGApp.saveArtwork();
      const entry = (await w.PGApp.artStore.list())[0];
      assert.equal(entry.characterId, 'page-' + id);
      await tapPage(w, stage, 650, 675);
      await w.PGApp.openEntry(entry);
      await waitFor(() => stage.sessionId === 'art:' + entry.id);
      await sleep(100);
      assert.equal(d.querySelector('.copy-badge').hidden, false);
      const fill = () => stage.layers().fillCanvas.getContext('2d');
      assert.equal(fill().getImageData(250, 675, 1, 1).data[3], 255, 'saved colors');
      assert.equal(fill().getImageData(650, 675, 1, 1).data[3], 0, 'later colors are not in the copy');
      assert.ok(stage.sessions.get('page-' + id).history.current().fill, 'the picture itself keeps its work');
      await w.PGApp.openEntry(entry);
      assert.equal(stage.sessions.get('art:' + entry.id).history.canUndo(), false, 'reopening continues the same copy');
    } finally {
      await cleanPages(w);
      frame.remove();
    }
  });

  test('deleting a picture removes its autosave and its copies open safely', async () => {
    const { w, d, frame, errors } = await pagesApp();
    try {
      const [id] = await seedRealPages(w, 1);
      await openPage(w, id);
      await tapPage(w, w.PGApp.stage, 250, 675);
      await w.PGApp.saveArtwork();
      await w.PGApp.autosave.flush();
      const entry = (await w.PGApp.artStore.list())[0];
      assert.ok(await w.PGApp.db.get('autosave', 'page-' + id));
      await w.PGApp.deletePage(id);
      await w.PGApp.autosave.flush();
      assert.equal(await w.PGApp.db.get('autosave', 'page-' + id), undefined, 'autosave gone');
      assert.ok(w.PGApp.stage.def.kind !== 'page', 'the stage moved to a character');
      await w.PGApp.openEntry(entry);
      await sleep(50);
      assert.ok([...d.querySelectorAll('.toast')].some((t) => /isn.t here anymore/.test(t.textContent)), 'friendly message');
      assert.deepEqual(errors, []);
      assert.ok((await w.PGApp.artStore.list()).some((a) => a.id === entry.id), 'My Art keeps the saved art');
    } finally {
      await cleanPages(w);
      frame.remove();
    }
  });

  test('the ✨ sheet has no themes or 🎲 on a picture', async () => {
    const { w, d, frame } = await pagesApp();
    try {
      const [id] = await seedRealPages(w, 1);
      await openPage(w, id);
      w.PGApp.actions.more();
      const sheet = await waitFor(() => d.querySelector('.more-sheet'));
      assert.ok(!sheet.querySelector('.theme-chips'), 'no themes');
      assert.ok(!sheet.querySelector('[data-action="random-colors"]'), 'no 🎲');
      assert.ok(sheet.querySelector('.bg-chips'), 'backgrounds still there');
    } finally {
      await cleanPages(w);
      frame.remove();
    }
  });

  // —— final review fixes ——

  test('after visiting 📷, the 🎨 tile still opens the characters', async () => {
    const { w, d, frame } = await pagesApp();
    try {
      d.querySelector('[data-action="go-pages"]').click();
      await waitFor(() => d.querySelector('#picker .chip[data-category="mine"].active'));
      await w.PG.Screens.show('home');
      d.querySelector('[data-action="go-color"]').click();
      await waitFor(() => d.querySelectorAll('#picker .char-card:not(.page-card)').length === 10);
      assert.ok(!d.querySelector('#picker .page-empty'));
    } finally {
      frame.remove();
    }
  });

  test('a quick character tap after ▶ is not replaced by the picture', async () => {
    const { w, frame } = await pagesApp();
    try {
      const [id] = await seedRealPages(w, 1);
      const loading = w.PGApp.selectPage(id); // decoding takes a moment
      w.PGApp.select('mochi');
      await loading;
      await sleep(50);
      assert.equal(w.PGApp.stage.def.id, 'mochi');
    } finally {
      await cleanPages(w);
      frame.remove();
    }
  });

  test('saved picture work is decoded only when the picture is opened', async () => {
    let app = await pagesApp();
    let id;
    try {
      [id] = await seedRealPages(app.w, 1);
      await openPage(app.w, id);
      await tapPage(app.w, app.w.PGApp.stage, 250, 675);
      await app.w.PGApp.autosave.flush();
      app.frame.remove();
      app = await openApp(1194, 834);
      assert.ok(!app.w.PGApp.stage.sessions.map.has('page-' + id), 'not decoded at launch');
      await openPage(app.w, id);
      assert.equal(app.w.PGApp.stage.layers().fillCanvas.getContext('2d').getImageData(250, 675, 1, 1).data[3], 255, 'decoded on open');
      assert.equal(app.w.PGApp.stage.canUndo(), false, 'restored, not an undo step');
    } finally {
      await cleanPages(app.w);
      app.frame.remove();
    }
  });

  test('tapping the open background of a frameless picture colors it', async () => {
    const app = await openApp(1194, 834);
    try {
      const { w } = app;
      const stage = w.PGApp.stage;
      await w.PG.Screens.show('color');
      w.PG.Hints.hide(app.d.getElementById('screen-color'));
      w.PGApp.setTool('fill');
      stage.setColor('#00ff00');
      // a tall figure with arms: its lines span most of the page, the background is open all around
      const W = 900, H = 1350;
      const c = w.document.createElement('canvas');
      c.width = W;
      c.height = H;
      const cx = c.getContext('2d');
      cx.fillStyle = '#fff';
      cx.fillRect(0, 0, W, H);
      cx.strokeStyle = '#000';
      cx.lineWidth = 6;
      cx.strokeRect(400, 60, 100, 1230);
      cx.strokeRect(80, 600, 740, 80);
      const LA = w.PG.LineArt;
      const ink = new w.ImageData(LA.maskToInk(LA.prepare(cx.getImageData(0, 0, W, H).data, W, H, 50), W, H), W, H);
      stage.load({ id: 'page-frameless', kind: 'page', name: 'x', w: W, h: H, ink });
      await tapPage(w, stage, 150, 200);
      assert.equal(stage.layers().fillCanvas.getContext('2d').getImageData(150, 200, 1, 1).data[3], 255, 'background colored');
      assert.ok(!app.d.querySelector('.hint-gap'), 'no gap hint');
    } finally {
      app.frame.remove();
    }
  });
})();
