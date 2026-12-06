/**
 * pageimport.js — Turns a grown-up's picture into a My Pictures coloring page, in the browser,
 * on the device: decode → fit onto a white 900×1350 / 1350×900 page → line mask with a
 * line-strength slider and live preview → ink PNG + thumbnail. The original photo is never kept.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  const PREVIEW_DELAY_MS = 150;
  const THUMB_W = 240;

  const named = (name, message) => Object.assign(new Error(message), { name });

  /**
   * Decodes a picture and draws it onto a white page of the right shape.
   * @param {Blob} file
   * @returns {Promise<{rgba: Uint8ClampedArray, w: number, h: number}>} rejects with a 'DecodeError'
   */
  async function readImage(file) {
    const url = URL.createObjectURL(file);
    const img = new Image();
    try {
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = () => rej(named('DecodeError', 'not a picture'));
        img.src = url; // an <img> keeps the photo's orientation, and Safari decodes HEIC
      });
      if (!img.naturalWidth || !img.naturalHeight) throw named('DecodeError', 'empty picture');
      const f = PG.LineArt.fit(img.naturalWidth, img.naturalHeight);
      const c = document.createElement('canvas');
      c.width = f.w;
      c.height = f.h;
      const cx = c.getContext('2d', { willReadFrequently: true });
      cx.fillStyle = '#fff';
      cx.fillRect(0, 0, f.w, f.h);
      cx.imageSmoothingQuality = 'high';
      cx.drawImage(img, f.x, f.y, f.dw, f.dh);
      const rgba = cx.getImageData(0, 0, f.w, f.h).data;
      c.width = c.height = 0;
      return { rgba, w: f.w, h: f.h };
    } catch (e) {
      throw e && e.name === 'DecodeError' ? e : named('DecodeError', String(e && e.message));
    } finally {
      URL.revokeObjectURL(url);
      img.src = '';
    }
  }

  /** Draws a mask as black lines on white paper into a canvas of the mask's size. */
  function paintPreview(canvas, mask, w, h) {
    canvas.width = w;
    canvas.height = h;
    const cx = canvas.getContext('2d');
    const img = cx.createImageData(w, h);
    const d = img.data;
    for (let i = 0; i < w * h; i++) {
      const v = mask[i] ? 0 : 255;
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v;
      d[i * 4 + 3] = 255;
    }
    cx.putImageData(img, 0, 0);
  }

  /**
   * @returns {Promise<{w, h, ink: Blob, thumb: Blob}>} ink = black lines on transparent (full size);
   *          thumb = lines on white, 240 px wide
   */
  async function makeRecord(rgba, w, h, strength) {
    const mask = PG.LineArt.prepare(rgba, w, h, strength);
    const inkCanvas = document.createElement('canvas');
    inkCanvas.width = w;
    inkCanvas.height = h;
    inkCanvas.getContext('2d').putImageData(new ImageData(PG.LineArt.maskToInk(mask, w, h), w, h), 0, 0);
    const paper = document.createElement('canvas');
    paintPreview(paper, mask, w, h);
    const thumb = document.createElement('canvas');
    thumb.width = THUMB_W;
    thumb.height = Math.round((THUMB_W * h) / w);
    const tx = thumb.getContext('2d');
    tx.imageSmoothingQuality = 'high';
    tx.drawImage(paper, 0, 0, thumb.width, thumb.height);
    PG.Exporter.release(paper);
    const [ink, th] = await Promise.all([PG.Exporter.toPng(inkCanvas), PG.Exporter.toPng(thumb)]);
    PG.Exporter.release(inkCanvas);
    PG.Exporter.release(thumb);
    return { w, h, ink, thumb: th };
  }

  /**
   * The prepare dialog: preview + line-strength slider, ✖ cancel / ✔ save.
   * @param {{rgba, w, h}} image from readImage
   * @param {{onSave: (record: {w, h, ink: Blob, thumb: Blob}) => Promise<void>}} o
   * @returns {Promise<boolean>} true when saved, false when cancelled
   */
  function open(image, o) {
    const h = PG.Panels.h;
    const { rgba, w, h: H } = image;
    const preview = h('canvas', { class: 'import-preview', 'aria-label': 'Preview of the coloring page' });
    const slider = h('input', { type: 'range', name: 'strength', min: '0', max: '100', value: '50', 'aria-label': 'Line strength' });
    let timer = null;
    const render = () => {
      timer = null;
      paintPreview(preview, PG.LineArt.prepare(rgba, w, H, Number(slider.value)), w, H);
    };
    render();
    slider.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(render, PREVIEW_DELAY_MS);
    });
    const body = h('div', { class: 'import-body' },
      h('div', { class: 'import-frame' }, preview),
      h('label', { class: 'import-strength' }, h('span', { class: 'strength-thin' }, '✏️'), slider, h('span', { class: 'strength-thick' }, '🖊️')),
      h('p', { class: 'import-help' }, 'Slide until the lines look right'));
    return new Promise((resolve) => {
      let saving = false;
      let saved = false;
      const m = PG.Panels.modal({
        title: '📷',
        body,
        onClose: () => {
          clearTimeout(timer);
          preview.width = preview.height = 0;
          resolve(saved);
        },
        actions: [
          { label: '✖', kind: 'no' },
          {
            label: '✔',
            kind: 'yes',
            onClick: () => {
              if (saving) return false;
              saving = true;
              m.el.classList.add('busy');
              makeRecord(rgba, w, H, Number(slider.value))
                .then((rec) => o.onSave(rec))
                .then(() => (saved = true))
                .catch(() => PG.Panels.toast('Could not save this picture', 'error'))
                .finally(() => m.close());
              return false; // the dialog closes once the picture is stored
            },
          },
        ],
      });
      m.el.classList.add('page-import');
    });
  }

  PG.PageImport = { readImage, makeRecord, open };
})(typeof window !== 'undefined' ? window : globalThis);
