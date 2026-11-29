/* Exporter tests: PNG composition, thumbnails and saved-entry round trips. */
(function () {
  'use strict';
  const luna = () => PG.Registry.byId('luna');

  function makeStage(def = luna()) {
    const el = fixture(400, 600);
    const stage = new PG.Stage(el, {});
    stage.load(def);
    return stage;
  }

  function memStorage() {
    const data = {};
    return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => (data[k] = String(v)), removeItem: (k) => delete data[k] };
  }

  /** Paints a blue horizontal stroke directly onto the paint layer and records it. */
  function paintStroke(stage) {
    const ctx = stage.layers().paint.getContext('2d');
    ctx.fillStyle = '#0000ff';
    ctx.fillRect(60, 1200, 120, 30); // viewBox (40..120, 800..820): empty area left of the boots
    stage.history.push(PG.State.withPaint(stage.snapshot(), PG.Paint.full(900, 1350, ctx.getImageData(0, 0, 900, 1350).data)));
  }

  const px = (canvas, x, y) => Array.from(canvas.getContext('2d').getImageData(x, y, 1, 1).data);

  test('export size ignores zoom', async () => {
    const stage = makeStage();
    stage.setZoom(2.5);
    const c = await PG.Exporter.compose(stage, 4 / 3);
    assert.equal(c.width, 1200);
    assert.equal(c.height, 1800);
  });

  test('export preserves fills, paint, ink and background', async () => {
    const stage = makeStage();
    stage.applyTheme({ bottom: '#ff0000' });
    paintStroke(stage);
    stage.setBackground('stage');
    const c = await PG.Exporter.compose(stage, 4 / 3); // 2 px per viewBox unit
    const skirt = px(c, 300 * 2, 560 * 2); // inside the skirt
    assert.ok(skirt[0] > 200 && skirt[1] < 60 && skirt[2] < 60, 'skirt red: ' + skirt);
    const blue = px(c, 80 * 2, 810 * 2);
    assert.ok(blue[2] > 200 && blue[0] < 60, 'stroke blue: ' + blue);
    const ink = px(c, 300 * 2, 282 * 2); // chin outline
    assert.ok(ink[0] < 90 && ink[1] < 90, 'ink dark: ' + ink);
    const corner = px(c, 4, 4);
    assert.ok(!(corner[0] > 240 && corner[1] > 240 && corner[2] > 240), 'background not white: ' + corner);
  });

  test('export canvas is not tainted', async () => {
    const stage = makeStage();
    stage.applyTheme({ hair: { type: 'gradient', from: '#ff0000', to: '#0000ff', angle: 90 } });
    const c = await PG.Exporter.compose(stage, 1);
    assert.ok(c.toDataURL('image/png').startsWith('data:image/png'));
  });

  test('fileName uses character id and timestamp', () => {
    assert.equal(PG.Exporter.fileName(luna(), new Date(2026, 10, 29, 9, 5)), 'luna-artwork-20261129-0905.png');
  });

  test('save → list → open restores fills and paint', async () => {
    const stage = makeStage();
    stage.applyTheme({ hair: '#00ff00' });
    paintStroke(stage);
    const entry = await PG.Exporter.entry(stage, luna());
    assert.ok(entry.thumb instanceof Blob && entry.thumb.type === 'image/png', 'thumb is a PNG Blob');
    assert.ok(entry.png instanceof Blob && entry.png.size > entry.thumb.size, 'full png Blob');
    assert.ok(entry.state.paint instanceof Blob, 'paint Blob');
    assert.equal(entry.kind, 'color');
    assert.equal(entry.characterName, 'Luna');
    const store = new PG.ArtStore(await PG.DB.open(PG.DB.memoryBackend()));
    assert.equal((await store.save(entry)).ok, true);

    document.getElementById('fixtures').innerHTML = '';
    const fresh = makeStage();
    await fresh.restore((await store.list())[0].state);
    assert.equal(fresh.snapshot().fills['luna-hair-back'], '#00ff00');
    const p = px(fresh.layers().paint, 100, 1210);
    assert.ok(p[2] > 200 && p[3] > 200, 'paint restored: ' + p);
  });

  test('composeState renders a saved entry without touching the live stage', async () => {
    const stage = makeStage();
    stage.applyTheme({ bottom: '#00ff00' });
    const before = stage.history.stack.length;
    const c = await PG.Exporter.composeState(luna(), { fills: { 'luna-bottom-skirt': '#ff0000' }, background: 'white', paint: null }, 4 / 3);
    assert.equal(c.width, 1200);
    const skirt = px(c, 300 * 2, 560 * 2);
    assert.ok(skirt[0] > 200 && skirt[1] < 60, 'saved red skirt: ' + skirt);
    assert.equal(stage.history.stack.length, before, 'no history change');
    assert.equal(stage.snapshot().fills['luna-bottom-skirt'], '#00ff00', 'live work kept');
  });

  test('export frees its temporary canvases', async () => {
    const stage = makeStage();
    paintStroke(stage);
    const made = [];
    const real = document.createElement.bind(document);
    document.createElement = (tag, ...rest) => {
      const el = real(tag, ...rest);
      if (String(tag).toLowerCase() === 'canvas') made.push(el);
      return el;
    };
    try {
      await PG.Exporter.entry(stage, luna());
    } finally {
      document.createElement = real;
    }
    assert.ok(made.length >= 4, 'made ' + made.length);
    const kept = made.filter((c) => c.width !== 0);
    assert.equal(kept.length, 0, kept.length + ' canvases still hold memory');
  });
})();
