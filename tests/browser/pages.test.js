/* My Pictures: a grown-up's own coloring page on the stage, adding pictures, coloring them in the app. */
(function () {
  'use strict';

  /**
   * A page def made in the app window: two outlined boxes side by side (6 px lines).
   * gap: a 60-px break in the left box's left side.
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
        cx.fillRect(x0, y0, 6, mid - 30 - y0);
        cx.fillRect(x0, mid + 30, 6, y1 - mid - 30);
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
})();
