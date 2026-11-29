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

  async function compose(stage, scale = 1) {
    const { w, h } = PG.Stage.SIZE;
    const W = Math.round(w * scale);
    const H = Math.round(h * scale);
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const layers = stage.layers();

    // capture everything synchronously: the user may switch character while we await
    const def = stage.def;
    const background = stage.snapshot().background;
    const svg = layers.fillSvg.cloneNode(true);
    const paintCopy = document.createElement('canvas');
    paintCopy.width = w;
    paintCopy.height = h;
    paintCopy.getContext('2d').drawImage(layers.paint, 0, 0);

    // 1. background (same renderer as the stage, drawn at export resolution)
    ctx.save();
    ctx.scale(W / w, H / h);
    PG.Backgrounds.draw(ctx, background, w, h);
    ctx.restore();

    // 2. colored character: serialize the live fill layer (inline fills + gradient defs)
    svg.setAttribute('width', W);
    svg.setAttribute('height', H);
    svg.removeAttribute('style');
    const markup = new XMLSerializer().serializeToString(svg);
    const charImg = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup));
    ctx.drawImage(charImg, 0, 0, W, H);

    // 3. freehand paint
    ctx.drawImage(paintCopy, 0, 0, W, H);
    release(paintCopy);

    // 4. ink re-rasterized at export size so outlines stay sharp
    const ink = await PG.Stage.rasterizeInk(def, W);
    const inkCanvas = document.createElement('canvas');
    inkCanvas.width = W;
    inkCanvas.height = H;
    inkCanvas.getContext('2d').putImageData(ink, 0, 0);
    ctx.drawImage(inkCanvas, 0, 0);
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
      [l.bg, l.paint, l.ink].forEach(release);
    }
  }

  /**
   * Downloads the artwork as a 1200×1800 PNG.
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

  /** @returns {Promise<Blob>} 240×360 PNG */
  async function thumbnail(stage) {
    return pngAndRelease(await compose(stage, 240 / PG.Stage.SIZE.w));
  }

  /**
   * Builds a My Gallery entry for GalleryStore.save().
   * @returns {Promise<{kind: 'color', characterId, characterName, thumb: Blob, png: Blob, state: {fills, background, paint: Blob|null}}>}
   */
  async function entry(stage, def) {
    const snap = stage.snapshot();
    // copy the paint layer before any await: the player may keep drawing or switch character
    let paintCopy = null;
    if (snap.paint) {
      paintCopy = document.createElement('canvas');
      paintCopy.width = PG.Stage.SIZE.w;
      paintCopy.height = PG.Stage.SIZE.h;
      paintCopy.getContext('2d').drawImage(stage.layers().paint, 0, 0);
    }
    const [thumb, png, paint] = await Promise.all([
      thumbnail(stage),
      compose(stage, 4 / 3).then(pngAndRelease),
      paintCopy ? pngAndRelease(paintCopy) : null,
    ]);
    return {
      kind: 'color',
      characterId: def.id,
      characterName: def.name,
      thumb,
      png,
      state: { fills: { ...snap.fills }, background: snap.background, paint },
    };
  }

  PG.Exporter = { compose, composeState, fileName, download, downloadState, thumbnail, entry, toPng, release };
})(typeof window !== 'undefined' ? window : globalThis);
