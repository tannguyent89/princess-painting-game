/**
 * exporter.js — Turns the stage into a PNG: background → colored character →
 * freehand paint → crisp ink, rendered at a fixed resolution independent of zoom.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('image failed to load'));
      img.src = src;
    });
  }

  /**
   * Composes all layers onto one canvas.
   * @param {PG.Stage} stage
   * @param {number} [scale=1] 1 → 900×1350, 4/3 → 1200×1800
   * @returns {Promise<HTMLCanvasElement>}
   */
  /** Frees a canvas's pixel memory now instead of waiting for GC (iPad Safari caps total canvas memory). */
  function release(canvas) {
    if (canvas) canvas.width = canvas.height = 0;
  }

  /** Copies a canvas (so later drawing on the live one doesn't change the export). */
  function copyCanvas(src) {
    const c = document.createElement('canvas');
    c.width = src.width;
    c.height = src.height;
    c.getContext('2d').drawImage(src, 0, 0);
    return c;
  }

  /**
   * The finished picture: background, colors, brush strokes, lines on top.
   * Works for characters (SVG fill layer) and My Pictures pages (fill canvas), at the stage's size.
   */
  async function compose(stage, scale = 1) {
    const w = stage.W;
    const h = stage.H;
    const W = Math.round(w * scale);
    const H = Math.round(h * scale);
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const layers = stage.layers();

    // capture everything synchronously: the user may switch character while we await
    const def = stage.def;
    const isPage = !!layers.fillCanvas;
    const background = stage.snapshot().background;
    const svg = isPage ? null : layers.fillSvg.cloneNode(true);
    const fillCopy = isPage ? copyCanvas(layers.fillCanvas) : null;
    const paintCopy = copyCanvas(layers.paint);

    // 1. background (same renderer as the stage, drawn at export resolution)
    ctx.save();
    ctx.scale(W / w, H / h);
    PG.Backgrounds.draw(ctx, background, w, h);
    ctx.restore();

    // 2. colors: a page's fill canvas, or the character's live fill layer (inline fills + gradient defs)
    if (isPage) {
      ctx.drawImage(fillCopy, 0, 0, W, H);
      release(fillCopy);
    } else {
      svg.setAttribute('width', W);
      svg.setAttribute('height', H);
      svg.removeAttribute('style');
      const markup = new XMLSerializer().serializeToString(svg);
      const charImg = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup));
      ctx.drawImage(charImg, 0, 0, W, H);
    }

    // 3. freehand paint
    ctx.drawImage(paintCopy, 0, 0, W, H);
    release(paintCopy);

    // 4. lines on top: a character's ink re-rasterized at export size so outlines stay sharp;
    //    a page's ink mask is scaled
    const ink = isPage ? def.ink : await PG.Stage.rasterizeInk(def, W);
    const inkCanvas = document.createElement('canvas');
    inkCanvas.width = ink.width;
    inkCanvas.height = ink.height;
    inkCanvas.getContext('2d').putImageData(ink, 0, 0);
    ctx.drawImage(inkCanvas, 0, 0, W, H);
    release(inkCanvas);
    return canvas;
  }

  /** @returns {string} e.g. "luna-artwork-20261129-0905.png" */
  function fileName(def, date = new Date()) {
    const p = (n) => String(n).padStart(2, '0');
    return def.id + '-artwork-' + date.getFullYear() + p(date.getMonth() + 1) + p(date.getDate()) + '-' + p(date.getHours()) + p(date.getMinutes()) + '.png';
  }

  /**
   * Renders saved state (a My Gallery entry) on a hidden stage, leaving the live stage untouched.
   * @param {object} def CharacterDef
   * @param {{fills: object, background: string, paint: string|null}} state
   * @returns {Promise<HTMLCanvasElement>}
   */
  async function composeState(def, state, scale = 1) {
    const host = document.createElement('div');
    const hidden = new PG.Stage(host, {});
    try {
      hidden.load(def);
      await hidden.restore(state);
      return await compose(hidden, scale);
    } finally {
      const l = hidden.layers();
      [l.bg, l.paint, l.ink, l.fillCanvas].forEach(release);
    }
  }

  /**
   * Downloads the artwork as a 1200×1800 PNG (1800×1200 for a landscape page).
   * @returns {Promise<string>} the file name
   */
  async function download(stage, def) {
    return downloadCanvas(await compose(stage, 4 / 3), def);
  }

  /** Downloads a saved entry's artwork without changing the live stage. */
  async function downloadState(def, state) {
    return downloadCanvas(await composeState(def, state, 4 / 3), def);
  }

  async function downloadCanvas(canvas, def) {
    const blob = await pngAndRelease(canvas);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName(def);
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return a.download;
  }

  /** Synchronous PNG encode (toDataURL) turned into a Blob. */
  function pngViaDataURL(canvas) {
    const bin = atob(canvas.toDataURL('image/png').split(',')[1]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: 'image/png' });
  }

  /**
   * @returns {Promise<Blob>} PNG of a canvas. Uses async toBlob, but falls back to toDataURL if
   * toBlob never calls back (seen in headless/background browsers), so Save can't hang forever.
   */
  function toPng(canvas, timeoutMs = 4000) {
    return new Promise((res, rej) => {
      let done = false;
      const finish = (fn) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        fn();
      };
      const timer = setTimeout(() => finish(() => {
        try {
          res(pngViaDataURL(canvas));
        } catch (e) {
          rej(e);
        }
      }), timeoutMs);
      canvas.toBlob((b) => finish(() => (b ? res(b) : rej(new Error('PNG encoding failed')))), 'image/png');
    });
  }

  /** Encodes a temporary canvas, then frees it. */
  async function pngAndRelease(canvas) {
    try {
      return await toPng(canvas);
    } finally {
      release(canvas);
    }
  }

  /** @returns {Promise<Blob>} PNG 240 px wide (240×360 for characters) */
  async function thumbnail(stage) {
    return pngAndRelease(await compose(stage, 240 / stage.W));
  }

  /**
   * Builds a My Gallery entry for GalleryStore.save().
   * @returns {Promise<{kind: 'color', characterId, characterName, thumb: Blob, png: Blob,
   *          state: {fills, background, paint: Blob|null, fill: Blob|null}}>} fill = a page's bucket layer
   */
  async function entry(stage, def) {
    const snap = stage.snapshot();
    // copy the layers before any await: the player may keep drawing or switch character
    const layers = stage.layers();
    const paintCopy = snap.paint ? copyCanvas(layers.paint) : null;
    const fillCopy = snap.fill && layers.fillCanvas ? copyCanvas(layers.fillCanvas) : null;
    const [thumb, png, paint, fill] = await Promise.all([
      thumbnail(stage),
      compose(stage, 4 / 3).then(pngAndRelease),
      paintCopy ? pngAndRelease(paintCopy) : null,
      fillCopy ? pngAndRelease(fillCopy) : null,
    ]);
    return {
      kind: 'color',
      characterId: def.id,
      characterName: def.name,
      thumb,
      png,
      state: { fills: { ...snap.fills }, background: snap.background, paint, fill },
    };
  }

  PG.Exporter = { compose, composeState, fileName, download, downloadState, thumbnail, entry, toPng, release };
})(typeof window !== 'undefined' ? window : globalThis);
