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
  async function compose(stage, scale = 1) {
    const { w, h } = PG.Stage.SIZE;
    const W = Math.round(w * scale);
    const H = Math.round(h * scale);
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const layers = stage.layers();

    // 1. background (same renderer as the stage, drawn at export resolution)
    ctx.save();
    ctx.scale(W / w, H / h);
    PG.Backgrounds.draw(ctx, stage.snapshot().background, w, h);
    ctx.restore();

    // 2. colored character: serialize the live fill layer (inline fills + gradient defs)
    const svg = layers.fillSvg.cloneNode(true);
    svg.setAttribute('width', W);
    svg.setAttribute('height', H);
    svg.removeAttribute('style');
    const markup = new XMLSerializer().serializeToString(svg);
    const charImg = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup));
    ctx.drawImage(charImg, 0, 0, W, H);

    // 3. freehand paint
    ctx.drawImage(layers.paint, 0, 0, W, H);

    // 4. ink re-rasterized at export size so outlines stay sharp
    const ink = await PG.Stage.rasterizeInk(stage.def, W);
    const inkCanvas = document.createElement('canvas');
    inkCanvas.width = W;
    inkCanvas.height = H;
    inkCanvas.getContext('2d').putImageData(ink, 0, 0);
    ctx.drawImage(inkCanvas, 0, 0);
    return canvas;
  }

  /** @returns {string} e.g. "luna-artwork-20261129-0905.png" */
  function fileName(def, date = new Date()) {
    const p = (n) => String(n).padStart(2, '0');
    return def.id + '-artwork-' + date.getFullYear() + p(date.getMonth() + 1) + p(date.getDate()) + '-' + p(date.getHours()) + p(date.getMinutes()) + '.png';
  }

  /**
   * Downloads the artwork as a 1200×1800 PNG.
   * @returns {Promise<string>} the file name
   */
  async function download(stage, def) {
    const canvas = await compose(stage, 4 / 3);
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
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

  /** @returns {Promise<string>} 240×360 PNG data URL */
  async function thumbnail(stage) {
    return (await compose(stage, 240 / PG.Stage.SIZE.w)).toDataURL('image/png');
  }

  /**
   * Builds a My Gallery entry for GalleryStore.save().
   * @returns {Promise<{characterId, characterName, thumb, state: {fills, background, paint}}>}
   */
  async function entry(stage, def) {
    const snap = stage.snapshot();
    return {
      characterId: def.id,
      characterName: def.name,
      thumb: await thumbnail(stage),
      state: { fills: { ...snap.fills }, background: snap.background, paint: snap.paint ? stage.layers().paint.toDataURL('image/png') : null },
    };
  }

  PG.Exporter = { compose, fileName, download, thumbnail, entry };
})(typeof window !== 'undefined' ? window : globalThis);
