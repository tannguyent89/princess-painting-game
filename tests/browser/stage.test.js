/* Stage tests: real characters, synthetic pointer events. */
(function () {
  'use strict';
  const luna = () => PG.Registry.byId('luna');
  const mochi = () => PG.Registry.byId('mochi');

  function makeStage(def = luna(), w = 400, h = 600) {
    const el = fixture(w, h);
    const changes = [];
    const stage = new PG.Stage(el, { onChange: (info) => changes.push(info) });
    stage.load(def);
    return { el, stage, changes };
  }

  /** A point strictly inside region `id` (verified with elementsFromPoint). */
  function pointIn(stage, id) {
    const el = stage.layers().fillSvg.querySelector('#' + id);
    const r = el.getBoundingClientRect();
    for (let fy = 0.5; fy < 0.95; fy += 0.07) {
      for (let fx = 0.5; fx < 0.95; fx += 0.07) {
        for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
          const x = r.left + r.width * (0.5 + sx * (fx - 0.5));
          const y = r.top + r.height * (0.5 + sy * (fy - 0.5));
          const top = document.elementsFromPoint(x, y).find((e) => e.classList && e.classList.contains('r'));
          if (top === el) return { x, y };
        }
      }
    }
    throw new Error('no visible point in ' + id);
  }

  function fire(type, x, y, target) {
    const t = target || document.elementFromPoint(x, y);
    t.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 7, bubbles: true, isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1 }));
  }

  function drag(stage, pts) {
    fire('pointerdown', pts[0].x, pts[0].y);
    const inner = stage.layers().paint.parentNode;
    for (const p of pts.slice(1)) fire('pointermove', p.x, p.y, inner);
    fire('pointerup', pts[pts.length - 1].x, pts[pts.length - 1].y, inner);
  }

  function alphaAt(stage, clientX, clientY) {
    const c = stage.layers().paint;
    const p = PG.Geometry.clientToCanvas(clientX, clientY, c.getBoundingClientRect(), c.width, c.height);
    return c.getContext('2d').getImageData(Math.round(p.x), Math.round(p.y), 1, 1).data[3];
  }

  const fillOf = (stage, id) => stage.snapshot().fills[id];

  test('load renders four layers with all regions', () => {
    const { stage } = makeStage();
    const L = stage.layers();
    assert.ok(L.bg instanceof HTMLCanvasElement && L.paint instanceof HTMLCanvasElement && L.ink instanceof HTMLCanvasElement);
    assert.equal(L.fillSvg.querySelectorAll('.r').length, PG.Registry.regions(luna()).length);
    assert.equal(L.paint.width, 900);
    assert.equal(getComputedStyle(L.ink).pointerEvents, 'none');
  });

  /** Max ink alpha in a 5x5 canvas-pixel neighborhood of viewBox point (x, y). */
  function inkAlpha(stage, x, y) {
    const c = stage.layers().ink;
    const d = c.getContext('2d').getImageData(Math.round(x * 1.5) - 2, Math.round(y * 1.5) - 2, 5, 5).data;
    let m = 0;
    for (let i = 3; i < d.length; i += 4) m = Math.max(m, d[i]);
    return m;
  }

  test('ink layer shows only visible outlines', async () => {
    const { stage } = makeStage();
    await stage.inkReady;
    assert.ok(inkAlpha(stage, 300, 282) > 128, 'chin outline visible');
    assert.ok(inkAlpha(stage, 300, 262) < 40, 'neck top edge hidden behind the face');
    assert.ok(inkAlpha(stage, 300, 200) < 40, 'face interior has no ink');
  });

  test('bucket fills only the clicked region', () => {
    const { stage } = makeStage();
    stage.setTool('fill');
    stage.setColor('#ff66aa');
    const p = pointIn(stage, 'luna-top-corset');
    fire('pointerdown', p.x, p.y);
    fire('pointerup', p.x, p.y);
    assert.equal(fillOf(stage, 'luna-top-corset'), '#ff66aa');
    assert.equal(Object.keys(stage.snapshot().fills).length, 1);
    const el = stage.layers().fillSvg.querySelector('#luna-top-corset');
    assert.equal(getComputedStyle(el).fill, 'rgb(255, 102, 170)');
    const other = stage.layers().fillSvg.querySelector('#luna-bottom-skirt');
    assert.equal(getComputedStyle(other).fill, 'rgb(255, 255, 255)');
  });

  test('bucket on ink line fills region beneath', () => {
    const { stage } = makeStage();
    stage.setTool('fill');
    stage.setColor('#00aa00');
    const skirt = stage.layers().fillSvg.querySelector('#luna-bottom-skirt').getBoundingClientRect();
    const line = stage.layers().fillSvg.querySelector('.lines path[d^="M270 482"]');
    assert.ok(line, 'pleat line exists');
    const lr = line.getBoundingClientRect();
    const x = lr.left + lr.width / 2;
    const y = lr.top + lr.height / 2;
    assert.ok(y > skirt.top && y < skirt.bottom);
    fire('pointerdown', x, y);
    fire('pointerup', x, y);
    assert.equal(fillOf(stage, 'luna-bottom-skirt'), '#00aa00');
  });

  test('bucket on empty area sets background', () => {
    const { stage } = makeStage();
    stage.setTool('fill');
    stage.setColor('#ff66aa');
    const r = stage.layers().paint.getBoundingClientRect();
    fire('pointerdown', r.left + 5, r.top + 5);
    fire('pointerup', r.left + 5, r.top + 5);
    assert.equal(stage.snapshot().background, 'solid:#ff66aa');
    assert.equal(Object.keys(stage.snapshot().fills).length, 0);
  });

  test('gradient fill creates a linearGradient def', () => {
    const { stage } = makeStage();
    stage.setTool('fill');
    stage.setColor({ type: 'gradient', from: '#ff0000', to: '#0000ff', angle: 90 });
    const p = pointIn(stage, 'luna-bottom-skirt');
    fire('pointerdown', p.x, p.y);
    fire('pointerup', p.x, p.y);
    const g = stage.layers().fillSvg.querySelector('linearGradient#g-luna-bottom-skirt');
    assert.ok(g, 'gradient def');
    assert.ok(stage.layers().fillSvg.querySelector('#luna-bottom-skirt').style.fill.includes('g-luna-bottom-skirt'));
  });

  test('brush stroke paints pixels and adds one history entry', () => {
    const { stage } = makeStage();
    stage.setTool('brush');
    stage.setColor('#0000ff');
    stage.setSize(20);
    const r = stage.layers().paint.getBoundingClientRect();
    drag(stage, [{ x: r.left + 100, y: r.top + 300 }, { x: r.left + 150, y: r.top + 300 }, { x: r.left + 200, y: r.top + 300 }]);
    assert.ok(alphaAt(stage, r.left + 150, r.top + 300) > 0, 'painted');
    assert.equal(stage.canUndo(), true);
    stage.undo();
    assert.equal(alphaAt(stage, r.left + 150, r.top + 300), 0, 'undo clears');
    assert.equal(stage.canUndo(), false);
  });

  test('stroke ends on pointercancel with one history entry', () => {
    const { stage } = makeStage();
    stage.setTool('brush');
    stage.setColor('#0000ff');
    const r = stage.layers().paint.getBoundingClientRect();
    const inner = stage.layers().paint.parentNode;
    fire('pointerdown', r.left + 100, r.top + 200);
    fire('pointermove', r.left + 160, r.top + 220, inner);
    fire('pointercancel', r.left + 160, r.top + 220, inner);
    inner.dispatchEvent(new PointerEvent('lostpointercapture', { pointerId: 7, bubbles: true }));
    fire('pointermove', r.left + 250, r.top + 260, inner);
    assert.equal(alphaAt(stage, r.left + 250, r.top + 260), 0, 'no painting after cancel');
    assert.equal(stage.canUndo(), true);
    stage.undo();
    assert.equal(stage.canUndo(), false, 'exactly one entry');
  });

  test('eraser removes paint but not fills', () => {
    const { stage } = makeStage();
    stage.setTool('fill');
    stage.setColor('#ff0000');
    const p = pointIn(stage, 'luna-bottom-skirt');
    fire('pointerdown', p.x, p.y);
    fire('pointerup', p.x, p.y);
    stage.setTool('brush');
    stage.setSize(30);
    drag(stage, [p, { x: p.x + 20, y: p.y }]);
    assert.ok(alphaAt(stage, p.x + 10, p.y) > 0);
    stage.setTool('eraser');
    stage.setSize(60);
    drag(stage, [p, { x: p.x + 20, y: p.y }]);
    assert.equal(alphaAt(stage, p.x + 10, p.y), 0);
    assert.equal(fillOf(stage, 'luna-bottom-skirt'), '#ff0000');
  });

  test('undo/redo across fill, stroke and reset', () => {
    const { stage } = makeStage();
    stage.setTool('fill');
    stage.setColor('#ff0000');
    const p = pointIn(stage, 'luna-top-corset');
    fire('pointerdown', p.x, p.y);
    fire('pointerup', p.x, p.y);
    stage.setTool('brush');
    drag(stage, [p, { x: p.x + 30, y: p.y }]);
    stage.resetCharacter();
    assert.equal(Object.keys(stage.snapshot().fills).length, 0);
    assert.equal(alphaAt(stage, p.x + 15, p.y), 0);
    stage.undo();
    assert.ok(alphaAt(stage, p.x + 15, p.y) > 0, 'stroke back');
    assert.equal(fillOf(stage, 'luna-top-corset'), '#ff0000');
    stage.undo();
    stage.undo();
    assert.equal(fillOf(stage, 'luna-top-corset'), undefined);
    stage.redo();
    assert.equal(fillOf(stage, 'luna-top-corset'), '#ff0000');
    assert.equal(getComputedStyle(stage.layers().fillSvg.querySelector('#luna-top-corset')).fill, 'rgb(255, 0, 0)');
  });

  test('clearPaint keeps fills and is undoable', () => {
    const { stage } = makeStage();
    stage.setTool('fill');
    stage.setColor('#ff0000');
    const p = pointIn(stage, 'luna-top-corset');
    fire('pointerdown', p.x, p.y);
    fire('pointerup', p.x, p.y);
    stage.setTool('brush');
    drag(stage, [p, { x: p.x + 30, y: p.y }]);
    stage.clearPaint();
    assert.equal(alphaAt(stage, p.x + 15, p.y), 0);
    assert.equal(fillOf(stage, 'luna-top-corset'), '#ff0000');
    stage.undo();
    assert.ok(alphaAt(stage, p.x + 15, p.y) > 0);
  });

  test('switching characters preserves work', () => {
    const { stage } = makeStage();
    stage.setTool('fill');
    stage.setColor('#123456');
    const p = pointIn(stage, 'luna-top-corset');
    fire('pointerdown', p.x, p.y);
    fire('pointerup', p.x, p.y);
    stage.load(mochi());
    assert.equal(Object.keys(stage.snapshot().fills).length, 0);
    assert.equal(stage.layers().fillSvg.querySelectorAll('#mochi-fur-body').length, 1);
    stage.load(luna());
    assert.equal(fillOf(stage, 'luna-top-corset'), '#123456');
    assert.equal(stage.canUndo(), true);
  });

  test('zoom maps strokes under the cursor', () => {
    const { stage, el } = makeStage();
    stage.setZoom(2);
    assert.equal(stage.getZoom(), 2);
    assert.ok(el.scrollWidth > el.clientWidth, 'container scrolls when zoomed');
    el.scrollLeft = 120;
    el.scrollTop = 200;
    stage.setTool('brush');
    stage.setSize(10);
    stage.setColor('#000000');
    const r = el.getBoundingClientRect();
    drag(stage, [{ x: r.left + 150, y: r.top + 250 }, { x: r.left + 190, y: r.top + 250 }]);
    assert.ok(alphaAt(stage, r.left + 170, r.top + 250) > 0);
    stage.setZoom(9);
    assert.equal(stage.getZoom(), 4); // 400% max since phase 2a
  });

  test('completion reported through onChange and theme fills all mapped parts', () => {
    const { stage, changes } = makeStage();
    stage.applyTheme(PG.Colors.THEMES[0].map);
    assert.equal(changes[changes.length - 1].completion, 100);
    assert.equal(changes[changes.length - 1].canUndo, true);
    stage.undo();
    assert.equal(changes[changes.length - 1].completion, 0);
  });

  test('randomize fills every region and records used colors', () => {
    const { stage } = makeStage(mochi());
    stage.randomize(PG.Geometry.mulberry32(3));
    assert.equal(PG.State.completion(stage.snapshot(), PG.Registry.regions(mochi())), 100);
    assert.ok(PG.State.usedColors(stage.snapshot()).length > 0);
  });

  test('restore loads fills, background and paint', async () => {
    const { stage } = makeStage();
    const c = document.createElement('canvas');
    c.width = 900;
    c.height = 1350;
    const cx = c.getContext('2d');
    cx.fillStyle = '#00ff00';
    cx.fillRect(0, 0, 50, 50);
    await stage.restore({ fills: { 'luna-top-corset': '#abcdef' }, background: 'stars', paint: c.toDataURL() });
    assert.equal(fillOf(stage, 'luna-top-corset'), '#abcdef');
    assert.equal(stage.snapshot().background, 'stars');
    assert.equal(stage.layers().paint.getContext('2d').getImageData(10, 10, 1, 1).data[1], 255);
    assert.equal(stage.canUndo(), true);
  });

  test('rainbow, sparkle and pencil tools paint', () => {
    for (const tool of ['rainbow', 'sparkle', 'pencil']) {
      document.getElementById('fixtures').innerHTML = '';
      const { stage } = makeStage();
      stage.setTool(tool);
      stage.setSize(24);
      stage.setColor('#ff00ff');
      const r = stage.layers().paint.getBoundingClientRect();
      const pts = [];
      for (let i = 0; i <= 10; i++) pts.push({ x: r.left + 80 + i * 20, y: r.top + 300 });
      drag(stage, pts);
      const c = stage.layers().paint;
      const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 3; i < data.length; i += 4) if (data[i]) n++;
      assert.ok(n > 50, tool + ' painted ' + n);
    }
  });

  test('stroke snapshots store only the changed area', () => {
    const { stage } = makeStage();
    stage.setTool('brush');
    stage.setSize(8);
    const r = stage.layers().paint.getBoundingClientRect();
    drag(stage, [{ x: r.left + 100, y: r.top + 300 }, { x: r.left + 120, y: r.top + 305 }]);
    assert.ok(PG.Paint.bytes(stage.snapshot().paint) < 400000, 'stored ' + PG.Paint.bytes(stage.snapshot().paint) + ' bytes');
    stage.undo();
    stage.redo();
    assert.ok(alphaAt(stage, r.left + 110, r.top + 302) > 0, 'redo restores stroke');
  });

  test('restore finishing after a character switch stays on its own character', async () => {
    const { stage } = makeStage();
    const c = document.createElement('canvas');
    c.width = 900;
    c.height = 1350;
    c.getContext('2d').fillRect(0, 0, 40, 40);
    const p = stage.restore({ fills: { 'luna-top-corset': '#abcdef' }, background: 'stars', paint: c.toDataURL() });
    stage.load(mochi());
    await p;
    assert.deepEqual(stage.snapshot().fills, {}, 'mochi untouched');
    assert.equal(stage.layers().paint.getContext('2d').getImageData(10, 10, 1, 1).data[3], 0, 'mochi canvas untouched');
    stage.load(luna());
    assert.equal(stage.snapshot().fills['luna-top-corset'], '#abcdef', 'luna got the restore');
  });

  function fireId(type, x, y, id, target) {
    const t = target || document.elementFromPoint(x, y);
    t.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: id, bubbles: true, isPrimary: id === 7, button: 0, buttons: type === 'pointerup' ? 0 : 1, pointerType: 'touch' }));
  }

  test('redo during a stroke ends the stroke first', () => {
    const { stage } = makeStage();
    stage.setTool('fill');
    stage.setColor('#ff0000');
    const p = pointIn(stage, 'luna-top-corset');
    fire('pointerdown', p.x, p.y);
    fire('pointerup', p.x, p.y);
    stage.undo();
    stage.setTool('brush');
    const r = stage.layers().paint.getBoundingClientRect();
    const inner = stage.layers().paint.parentNode;
    fire('pointerdown', r.left + 40, r.top + 500);
    fire('pointermove', r.left + 80, r.top + 500, inner);
    stage.redo();
    fire('pointermove', r.left + 200, r.top + 520, inner);
    fire('pointerup', r.left + 200, r.top + 520, inner);
    assert.equal(alphaAt(stage, r.left + 150, r.top + 510), 0, 'no marks after redo');
    assert.ok(alphaAt(stage, r.left + 60, r.top + 500) > 0, 'stroke kept');
  });

  test('second finger within 150ms discards the first stroke', () => {
    const { stage } = makeStage();
    stage.setTool('brush');
    stage.setSize(20);
    const r = stage.layers().paint.getBoundingClientRect();
    const inner = stage.layers().paint.parentNode;
    fireId('pointerdown', r.left + 100, r.top + 300, 7);
    fireId('pointermove', r.left + 160, r.top + 300, 7, inner);
    fireId('pointerdown', r.left + 250, r.top + 300, 8);
    assert.equal(stage.gesture, true);
    assert.equal(stage.canUndo(), false);
    assert.equal(alphaAt(stage, r.left + 130, r.top + 300), 0, 'marks discarded');
    fireId('pointermove', r.left + 220, r.top + 340, 7, inner);
    fireId('pointermove', r.left + 280, r.top + 340, 8, inner);
    assert.equal(alphaAt(stage, r.left + 220, r.top + 340), 0, 'no new marks');
    fireId('pointerup', r.left + 220, r.top + 340, 7, inner);
    fireId('pointerup', r.left + 280, r.top + 340, 8, inner);
    assert.equal(stage.gesture, false);
    assert.equal(stage.canUndo(), false);
  });

  test('second finger after 150ms keeps the stroke as one entry', async () => {
    const { stage } = makeStage();
    stage.setTool('brush');
    stage.setSize(20);
    const r = stage.layers().paint.getBoundingClientRect();
    const inner = stage.layers().paint.parentNode;
    fireId('pointerdown', r.left + 100, r.top + 300, 7);
    fireId('pointermove', r.left + 160, r.top + 300, 7, inner);
    await new Promise((res) => setTimeout(res, 200));
    fireId('pointerdown', r.left + 250, r.top + 380, 8);
    fireId('pointermove', r.left + 300, r.top + 380, 8, inner);
    fireId('pointerup', r.left + 160, r.top + 300, 7, inner);
    fireId('pointerup', r.left + 300, r.top + 380, 8, inner);
    // the second finger zooms/pans the view (phase 2a), so check the canvas itself, not a screen point
    assert.ok(painted(stage) > 0, 'stroke kept');
    stage.undo();
    assert.equal(stage.canUndo(), false, 'one entry');
  });

  test('undone strokes no longer count as used colors', () => {
    const { stage } = makeStage();
    stage.setTool('brush');
    stage.setColor('#123456');
    const r = stage.layers().paint.getBoundingClientRect();
    drag(stage, [{ x: r.left + 100, y: r.top + 300 }, { x: r.left + 150, y: r.top + 300 }]);
    assert.ok(PG.State.usedColors(stage.snapshot()).includes('#123456'));
    stage.undo();
    assert.ok(!PG.State.usedColors(stage.snapshot()).includes('#123456'));
  });

  test('seed with onlyIfUntouched never replaces fresh work', () => {
    const { stage } = makeStage();
    stage.applyTheme({ hair: '#ff0000' });
    const seeded = stage.seed('luna', { ...PG.State.empty(), fills: { 'luna-hair-back': '#0000ff' } }, { onlyIfUntouched: true });
    assert.equal(seeded, false);
    assert.equal(stage.snapshot().fills['luna-hair-back'], '#ff0000');
    assert.equal(stage.seed('mochi', { ...PG.State.empty(), fills: { 'mochi-fur-body': '#00ff00' } }, { onlyIfUntouched: true }), true);
  });

  test('a missed finger lift never leaves painting stuck', () => {
    const { stage } = makeStage();
    stage.setTool('brush');
    stage.setSize(20);
    const r = stage.layers().paint.getBoundingClientRect();
    const inner = stage.layers().paint.parentNode;
    fireId('pointerdown', r.left + 100, r.top + 300, 7);
    fireId('pointerdown', r.left + 200, r.top + 300, 8);
    fireId('pointerup', r.left + 200, r.top + 300, 8, inner); // the lift of finger 7 is never delivered
    assert.equal(stage.gesture, true);
    fireId('pointerdown', r.left + 100, r.top + 400, 7); // a new primary touch
    fireId('pointermove', r.left + 180, r.top + 400, 7, inner);
    fireId('pointerup', r.left + 180, r.top + 400, 7, inner);
    assert.ok(alphaAt(stage, r.left + 140, r.top + 400) > 0, 'painting works again');
  });

  // —— Phase 2a Task 3: pinch, pan, Pencil ——

  function painted(stage) {
    const c = stage.layers().paint;
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
    return n;
  }

  test('pinch zooms around the fingers and never paints', () => {
    const { stage } = makeStage();
    stage.setTool('brush');
    const r = stage.layers().paint.getBoundingClientRect();
    const inner = stage.layers().paint.parentNode;
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    fireId('pointerdown', cx - 50, cy, 7);
    fireId('pointerdown', cx + 50, cy, 8);
    fireId('pointermove', cx - 100, cy, 7, inner);
    fireId('pointermove', cx + 100, cy, 8, inner);
    assert.ok(Math.abs(stage.getZoom() - 2) < 0.05, 'zoom ' + stage.getZoom());
    fireId('pointerup', cx - 100, cy, 7, inner);
    fireId('pointerup', cx + 100, cy, 8, inner);
    assert.equal(painted(stage), 0, 'no marks');
  });

  test('two-finger pan moves the view', () => {
    const { stage, el } = makeStage();
    stage.setZoom(2);
    el.scrollLeft = 200;
    el.scrollTop = 300;
    const r = el.getBoundingClientRect();
    const inner = stage.layers().paint.parentNode;
    fireId('pointerdown', r.left + 150, r.top + 250, 7);
    fireId('pointerdown', r.left + 250, r.top + 250, 8);
    fireId('pointermove', r.left + 200, r.top + 280, 7, inner);
    fireId('pointermove', r.left + 300, r.top + 280, 8, inner);
    assert.ok(Math.abs(el.scrollLeft - 150) <= 3, 'scrollLeft ' + el.scrollLeft);
    assert.ok(Math.abs(el.scrollTop - 270) <= 3, 'scrollTop ' + el.scrollTop);
    assert.ok(Math.abs(stage.getZoom() - 2) < 0.05, 'zoom unchanged');
    fireId('pointerup', r.left + 200, r.top + 280, 7, inner);
    fireId('pointerup', r.left + 300, r.top + 280, 8, inner);
  });

  test('pinch after a stroke started keeps the stroke and zooms around the fingers', async () => {
    const { stage } = makeStage();
    stage.setTool('brush');
    stage.setSize(20);
    const r = stage.layers().paint.getBoundingClientRect();
    const inner = stage.layers().paint.parentNode;
    fireId('pointerdown', r.left + 60, r.top + 100, 7);
    fireId('pointermove', r.left + 120, r.top + 100, 7, inner);
    await new Promise((res) => setTimeout(res, 200));
    fireId('pointerdown', r.left + 200, r.top + 400, 8);
    fireId('pointermove', r.left + 60, r.top + 100, 7, inner);
    fireId('pointermove', r.left + 300, r.top + 480, 8, inner);
    fireId('pointerup', r.left + 60, r.top + 100, 7, inner);
    fireId('pointerup', r.left + 300, r.top + 480, 8, inner);
    assert.ok(stage.getZoom() > 1.05, 'zoomed in: ' + stage.getZoom());
    assert.equal(stage.canUndo(), true, 'stroke kept');
    stage.undo();
    assert.equal(stage.canUndo(), false, 'one entry');
    assert.equal(painted(stage), 0, 'finger 8 never painted');
  });

  test('Apple Pencil pressure changes brush width', () => {
    const { stage } = makeStage();
    stage.setTool('brush');
    stage.setSize(20);
    const r = stage.layers().paint.getBoundingClientRect();
    const inner = stage.layers().paint.parentNode;
    const strokeAt = (y, pressure) => {
      const opts = { pointerType: 'pen', pressure };
      const ev = (type, x, target) => (target || document.elementFromPoint(x, r.top + y)).dispatchEvent(new PointerEvent(type, Object.assign({ clientX: x, clientY: r.top + y, pointerId: 21, bubbles: true, isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1 }, opts)));
      ev('pointerdown', r.left + 60);
      ev('pointermove', r.left + 200, inner);
      ev('pointerup', r.left + 200, inner);
    };
    strokeAt(150, 0.2);
    strokeAt(400, 1.0);
    const c = stage.layers().paint;
    const band = (yClient) => {
      const p = PG.Geometry.clientToCanvas(r.left + 130, yClient, c.getBoundingClientRect(), c.width, c.height);
      const col = c.getContext('2d').getImageData(Math.round(p.x), 0, 1, c.height).data;
      let n = 0;
      const y0 = Math.round(p.y);
      for (let y = Math.max(0, y0 - 80); y < Math.min(c.height, y0 + 80); y++) if (col[y * 4 + 3]) n++;
      return n;
    };
    const light = band(r.top + 150);
    const hard = band(r.top + 400);
    assert.ok(light > 0, 'light stroke painted');
    assert.ok(hard > light * 1.8, 'hard ' + hard + ' vs light ' + light);
  });

  // —— Phase 2a final review fixes ——

  test('pinching with the fill bucket never colors a part', () => {
    const { stage } = makeStage();
    stage.setTool('fill');
    stage.setColor('#ff0000');
    const p = pointIn(stage, 'luna-top-corset');
    const inner = stage.layers().paint.parentNode;
    fireId('pointerdown', p.x, p.y, 7);
    fireId('pointerdown', p.x + 60, p.y + 40, 8);
    fireId('pointermove', p.x - 40, p.y, 7, inner);
    fireId('pointermove', p.x + 100, p.y + 40, 8, inner);
    fireId('pointerup', p.x - 40, p.y, 7, inner);
    fireId('pointerup', p.x + 100, p.y + 40, 8, inner);
    assert.deepEqual(Object.keys(stage.snapshot().fills), [], 'no stray fill');
    assert.equal(stage.canUndo(), false);
    stage.setZoom(1); // the pinch zoomed in: find the part again at its new place
    const q = pointIn(stage, 'luna-top-corset');
    fireId('pointerdown', q.x, q.y, 7);
    fireId('pointerup', q.x, q.y, 7, inner);
    assert.equal(stage.snapshot().fills['luna-top-corset'], '#ff0000', 'a single tap still fills');
  });

  test('lifting one of three fingers keeps the zoom steady', () => {
    const { stage } = makeStage();
    stage.setTool('brush');
    const r = stage.layers().paint.getBoundingClientRect();
    const inner = stage.layers().paint.parentNode;
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    fireId('pointerdown', cx - 50, cy, 7);
    fireId('pointerdown', cx + 50, cy, 8);
    fireId('pointermove', cx - 80, cy, 7, inner);
    fireId('pointermove', cx + 80, cy, 8, inner);
    fireId('pointerdown', cx + 80, cy + 150, 9);
    const before = stage.getZoom();
    fireId('pointerup', cx - 80, cy, 7, inner);
    fireId('pointermove', cx + 80, cy, 8, inner); // fingers 8 and 9 haven't moved
    assert.ok(Math.abs(stage.getZoom() - before) < 0.02, 'zoom jumped from ' + before + ' to ' + stage.getZoom());
    fireId('pointerup', cx + 80, cy, 8, inner);
    fireId('pointerup', cx + 80, cy + 150, 9, inner);
  });

  test('a second finger beside the picture still starts a pinch', () => {
    const { stage, el } = makeStage(luna(), 800, 600);
    stage.setTool('brush');
    stage.setSize(10);
    const r = stage.layers().paint.getBoundingClientRect();
    const host = el.getBoundingClientRect();
    const inner = stage.layers().paint.parentNode;
    assert.ok(r.left - host.left > 120, 'grey margin beside the picture');
    fireId('pointerdown', r.left + 60, r.top + 300, 7);
    fireId('pointermove', r.left + 80, r.top + 300, 7, inner);
    const grey = { x: host.left + 40, y: r.top + 300 };
    assert.equal(document.elementFromPoint(grey.x, grey.y).closest('.stage-inner'), null, 'finger lands off the picture');
    fireId('pointerdown', grey.x, grey.y, 8);
    assert.equal(stage.gesture, true, 'pinch started');
    fireId('pointermove', r.left + 200, r.top + 300, 7, inner);
    fireId('pointerup', r.left + 200, r.top + 300, 7, inner);
    fireId('pointerup', grey.x, grey.y, 8, el);
    stage.undo();
    assert.equal(stage.canUndo(), false);
  });
})();
