/**
 * stage.js — The painting stage.
 *
 * Layers (bottom → top):
 *   1. <canvas class="layer-bg">    background scene (PG.Backgrounds.draw)
 *   2. <svg class="layer-fill">     the character; bucket fills recolor its .r regions
 *   3. <canvas class="layer-paint"> freehand brush / pencil / eraser / rainbow / sparkle
 *   4. <canvas class="layer-ink">   the line art rasterized once per character: only the
 *                                   ink pixels, so outlines stay on top of paint and edges
 *                                   hidden behind other shapes stay hidden
 *
 * Only the fill layer receives pointer hits, so the bucket always targets the topmost
 * region under the pointer. Every committed action becomes one Snapshot in the
 * character's History (kept per character for the session).
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const SIZE = { w: 900, h: 1350 };
  const SCALE = SIZE.w / 600; // canvas px per viewBox unit
  const LAYER_CSS = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block;pointer-events:none;';

  class Stage {
    /**
     * @param {HTMLElement} container scrollable host element
     * @param {{onChange?: (info: object) => void, onAction?: (type: string) => void}} [opts]
     */
    constructor(container, opts = {}) {
      this.container = container;
      this.onChange = opts.onChange || (() => {});
      this.onAction = opts.onAction || (() => {});
      this.sessions = new PG.SessionStore();
      this.tool = 'brush';
      this.color = '#ff7eb6';
      this.size = 12;
      this.neon = false;
      this.zoom = 1;
      this.pointers = new Set(); // pointer ids currently down on the stage
      this.touches = new Map(); // pointer id → latest client position (for pinch and pan)
      this.pinch = null; // {startDist, startZoom, cx, cy}: content point held under the fingers
      this.pendingFill = null; // {id, x, y}: a bucket tap waits for the finger to lift (it may become a pinch)
      this.gesture = false; // true while two or more fingers are down: nothing paints
      this.def = null;
      this.stroking = null;

      container.classList.add('stage-host');
      container.style.display = 'flex';
      container.style.overflow = 'auto';
      container.style.touchAction = 'none'; // the whole canvas area belongs to the game's own pinch/pan

      this.zoomEl = document.createElement('div');
      this.zoomEl.className = 'stage-zoom';
      this.zoomEl.style.cssText = 'margin:auto;flex:none;position:relative;';
      this.inner = document.createElement('div');
      this.inner.className = 'stage-inner';
      this.inner.style.cssText = 'position:relative;width:100%;height:100%;touch-action:none;user-select:none;';
      this.zoomEl.appendChild(this.inner);
      container.appendChild(this.zoomEl);

      this.bg = this._canvas('layer-bg');
      this.paint = this._canvas('layer-paint');
      this.paintCtx = this.paint.getContext('2d', { willReadFrequently: true });
      this.ink = this._canvas('layer-ink');
      this.inkReady = Promise.resolve();
      this.fillSvg = null;

      this._bindPointer();
      this._layout();
      if (root.ResizeObserver) new ResizeObserver(() => this._layout()).observe(container);
    }

    _canvas(cls) {
      const c = document.createElement('canvas');
      c.className = cls;
      c.width = SIZE.w;
      c.height = SIZE.h;
      c.style.cssText = LAYER_CSS;
      return c;
    }

    _svg(cls, def) {
      const s = document.createElementNS(SVG_NS, 'svg');
      s.setAttribute('class', cls);
      s.setAttribute('viewBox', '0 0 600 900');
      s.setAttribute('xmlns', SVG_NS);
      s.style.cssText = LAYER_CSS;
      // def.svg is trusted, bundled artwork from assets/characters/
      s.innerHTML = '<defs></defs>' + def.svg;
      return s;
    }

    /** Sizes the zoom wrapper: fit-to-container width × zoom. */
    _layout() {
      const cw = this.container.clientWidth - 16;
      const ch = this.container.clientHeight - 16;
      const base = Math.max(120, Math.min(cw, ch / 1.5));
      this.zoomEl.style.width = Math.round(base * this.zoom) + 'px';
      this.zoomEl.style.height = Math.round(base * 1.5 * this.zoom) + 'px';
    }

    _info() {
      const snap = this.snapshot();
      return {
        characterId: this.def && this.def.id,
        sessionId: this.sessionId,
        completion: this.def ? PG.State.completion(snap, this.regions) : 0,
        canUndo: this.canUndo(),
        canRedo: this.canRedo(),
        zoom: this.zoom,
      };
    }

    _emit() {
      this.onChange(this._info());
    }

    get history() {
      return this.sessions.get(this.sessionId).history;
    }

    /**
     * Shows a character, restoring its session (fills, paint, background, undo stack).
     * @param {object} def CharacterDef
     */
    /**
     * @param {object} def CharacterDef
     * @param {string} [sessionId] whose picture to show: the character's own (default) or
     *        'art:<entryId>' for a saved picture's editing copy
     */
    load(def, sessionId = def.id) {
      this.sessionId = sessionId;
      this._endStroke(false);
      this.def = def;
      this.regions = PG.Registry.regions(def);
      if (this.fillSvg) this.fillSvg.remove();
      this.fillSvg = this._svg('layer-fill', def);
      this.fillSvg.style.pointerEvents = 'auto';
      this.inner.replaceChildren(this.bg, this.fillSvg, this.paint, this.ink);
      const inkCtx = this.ink.getContext('2d');
      inkCtx.clearRect(0, 0, SIZE.w, SIZE.h);
      const token = (this._inkToken = {});
      this.inkReady = Stage.rasterizeInk(def).then((img) => {
        if (this._inkToken === token) inkCtx.putImageData(img, 0, 0);
      }).catch(() => {
        /* if rasterizing fails the fill layer still shows its own outlines */
      });
      this._apply(this.history.current());
      this._emit();
    }

    /** Renders a snapshot onto the layers. */
    _apply(snap) {
      const defs = this.fillSvg.querySelector('defs');
      defs.replaceChildren();
      this.fillSvg.querySelectorAll('.r').forEach((el) => {
        const f = snap.fills[el.id];
        if (!f) el.style.fill = '';
        else if (typeof f === 'string') el.style.fill = f;
        else {
          const g = document.createElementNS(SVG_NS, 'linearGradient');
          g.setAttribute('id', 'g-' + el.id);
          g.setAttribute('gradientTransform', 'rotate(' + ((f.angle || 90) - 90) + ' .5 .5)');
          [[0, f.from], [1, f.to]].forEach(([o, c]) => {
            const s = document.createElementNS(SVG_NS, 'stop');
            s.setAttribute('offset', o);
            s.setAttribute('stop-color', c);
            g.appendChild(s);
          });
          defs.appendChild(g);
          el.style.fill = 'url(#g-' + el.id + ')';
        }
      });
      if (!snap.paint) this.paintCtx.clearRect(0, 0, SIZE.w, SIZE.h);
      else {
        const img = this.paintCtx.createImageData(SIZE.w, SIZE.h);
        PG.Paint.render(snap.paint, img.data, SIZE.w, SIZE.h);
        this.paintCtx.putImageData(img, 0, 0);
      }
      PG.Backgrounds.draw(this.bg.getContext('2d'), snap.background, SIZE.w, SIZE.h);
    }

    _commit(snap, action) {
      this.history.push(snap);
      this._apply(snap);
      this._emit();
      if (action) this.onAction(action);
    }

    // —— pointer input ——

    _bindPointer() {
      // listen on the whole canvas area (not just the picture), so a second finger landing on the
      // grey border beside the picture still starts a pinch
      const el = this.container;
      el.addEventListener('pointerdown', (e) => this._down(e));
      el.addEventListener('pointermove', (e) => this._move(e));
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => el.addEventListener(t, (e) => {
        if (this.stroking && e.pointerId === this.stroking.id) this._endStroke(true);
        // a bucket tap fills on lift, unless the touch turned into a pinch
        const fill = this.pendingFill;
        if (fill && fill.id === e.pointerId) {
          this.pendingFill = null;
          if (t === 'pointerup' && !this.gesture) this._bucket(fill.x, fill.y);
        }
        const wasTouch = this.touches.delete(e.pointerId);
        this.pointers.delete(e.pointerId);
        if (wasTouch) this.pinch = null; // the remaining fingers start a fresh pinch on their next move
        if (!this.pointers.size) this.gesture = false;
      }));
    }

    _point(e) {
      return PG.Geometry.clientToCanvas(e.clientX, e.clientY, this.paint.getBoundingClientRect(), SIZE.w, SIZE.h);
    }

    _down(e) {
      if (!this.def || (e.button !== undefined && e.button > 0)) return;
      e.preventDefault();
      // a new primary touch means every earlier finger has lifted, even if a lift event was lost
      if (e.isPrimary) {
        this._endStroke(true);
        this.pointers.clear();
        this.touches.clear();
        this.pinch = null;
        this.pendingFill = null;
        this.gesture = false;
      }
      this.pointers.add(e.pointerId);
      this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      // A second finger never paints. Within 150 ms it means the first touch was the start of a
      // pinch, so its marks are thrown away; later, the stroke so far is kept as one step.
      if (this.pointers.size > 1 || this.gesture) {
        if (this.stroking && this.stroking.id !== e.pointerId) {
          const early = performance.now() - this.stroking.startedAt <= 150;
          this._endStroke(!early);
          if (early) this._apply(this.snapshot());
        }
        this.gesture = true;
        this.pendingFill = null;
        this._startPinch();
        return;
      }
      if (!this.inner.contains(e.target)) return; // one finger on the grey border: nothing to paint
      if (this.tool === 'fill') {
        this.pendingFill = { id: e.pointerId, x: e.clientX, y: e.clientY };
        return;
      }
      this._endStroke(true);
      const p0 = this._point(e);
      this.stroking = { id: e.pointerId, startedAt: performance.now(), pen: e.pointerType === 'pen', pressure: e.pressure, points: [p0], hue: Math.floor(Math.random() * 360), state: {}, box: { x0: p0.x, y0: p0.y, x1: p0.x, y1: p0.y } };
      try {
        this.container.setPointerCapture(e.pointerId);
      } catch (err) {
        /* synthetic or already-released pointers cannot be captured; strokes still work */
      }
      this._drawSegment();
    }

    _move(e) {
      if (this.touches.has(e.pointerId)) this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.gesture) return this._pinchMove();
      if (!this.stroking || e.pointerId !== this.stroking.id) return;
      this.stroking.pressure = e.pressure;
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      (evs.length ? evs : [e]).forEach((ev) => {
        const p = this._point(ev);
        const b = this.stroking.box;
        b.x0 = Math.min(b.x0, p.x);
        b.y0 = Math.min(b.y0, p.y);
        b.x1 = Math.max(b.x1, p.x);
        b.y1 = Math.max(b.y1, p.y);
        this.stroking.points.push(p);
        this._drawSegment();
      });
    }

    /** Two fingers down: remember the content point under their midpoint and their spread. */
    _startPinch() {
      if (this.touches.size < 2) return;
      const [a, b] = [...this.touches.values()];
      const zr = this.zoomEl.getBoundingClientRect();
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      this.pinch = {
        startDist: Math.hypot(a.x - b.x, a.y - b.y),
        startZoom: this.zoom,
        cx: (mx - zr.left) / this.zoom, // content point (unzoomed px) held under the fingers
        cy: (my - zr.top) / this.zoom,
      };
    }

    /** Pinch zooms around the fingers; moving both fingers pans. Never paints. */
    _pinchMove() {
      if (this.touches.size < 2) return;
      if (!this.pinch) this._startPinch();
      const [a, b] = [...this.touches.values()];
      const p = this.pinch;
      const z = PG.Geometry.pinchZoom(p.startZoom, p.startDist, Math.hypot(a.x - b.x, a.y - b.y));
      this._zoomKeeping(z, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, { x: p.cx, y: p.cy });
    }

    /**
     * Sets the zoom and scrolls so the content point `content` (unzoomed px inside the picture)
     * ends up under the client point `anchor`.
     */
    _zoomKeeping(z, anchor, content) {
      this.zoom = z;
      this._layout();
      const zr = this.zoomEl.getBoundingClientRect();
      this.container.scrollLeft += zr.left + content.x * z - anchor.x;
      this.container.scrollTop += zr.top + content.y * z - anchor.y;
      this._emit();
    }

    _drawSegment() {
      const s = this.stroking;
      // Apple Pencil: pressing harder draws a thicker line
      const pressure = s.pen && s.pressure > 0 ? 0.4 + 0.9 * s.pressure : 1;
      s.hue = PG.Brushes.stroke(this.paintCtx, this.tool, s.points, {
        color: this.color,
        size: this.size * SCALE * pressure,
        neon: this.neon,
        hueStart: s.hue,
        state: s.state,
      });
    }

    /** Ends the current stroke; when commit is true it becomes one history entry. */
    _endStroke(commit) {
      if (!this.stroking) return;
      const box = this.stroking.box;
      this.stroking = null;
      if (!commit || !this.def) return;
      // store only the area the stroke touched (brush radius + glow + sparkle spread)
      const m = Math.ceil(this.size * SCALE * 1.6) + 4;
      const x = Math.max(0, Math.floor(box.x0 - m));
      const y = Math.max(0, Math.floor(box.y0 - m));
      const rect = { x, y, w: Math.max(1, Math.min(SIZE.w, Math.ceil(box.x1 + m)) - x), h: Math.max(1, Math.min(SIZE.h, Math.ceil(box.y1 + m)) - y) };
      const prev = this.snapshot();
      const paint = PG.Paint.next(prev.paint, SIZE.w, SIZE.h, rect, (r) => this.paintCtx.getImageData(r.x, r.y, r.w, r.h).data);
      const c = this.color;
      const colorKey = this.tool === 'rainbow' ? 'rainbow' : typeof c === 'string' ? c : [c.from, c.to];
      const snap = this.tool === 'eraser' ? PG.State.withPaint(prev, paint) : PG.State.withStroke(prev, paint, colorKey);
      this.history.push(snap);
      this._emit();
      this.onAction(this.tool === 'eraser' ? 'erase' : 'stroke');
    }

    /** Bucket: topmost region under the point, else the background. */
    _bucket(clientX, clientY) {
      const hit = document.elementsFromPoint(clientX, clientY).find((n) => n.classList && n.classList.contains('r') && this.fillSvg.contains(n));
      const snap = this.snapshot();
      if (hit) this._commit(PG.State.withFill(snap, hit.id, this.color), 'fill');
      else {
        const hex = typeof this.color === 'string' ? this.color : this.color.from;
        this._commit(PG.State.withBackground(snap, 'solid:' + hex), 'fill');
      }
    }

    // —— public API ——

    /** Finishes a stroke in progress as one undo step (e.g. when leaving the screen). */
    commitStroke() {
      this._endStroke(true);
    }

    /** @param {'fill'|'brush'|'pencil'|'eraser'|'rainbow'|'sparkle'} tool */
    setTool(tool) {
      this._endStroke(true);
      this.tool = tool;
    }
    /** @param {*} fill "#rrggbb" or gradient Fill */
    setColor(fill) {
      this.color = fill;
    }
    /** @param {number} px brush size in viewBox units (1–60) */
    setSize(px) {
      this.size = Math.min(60, Math.max(1, Number(px) || 1));
    }
    setNeon(on) {
      this.neon = !!on;
    }

    snapshot() {
      return this.history.current();
    }
    canUndo() {
      return !!this.def && this.history.canUndo();
    }
    canRedo() {
      return !!this.def && this.history.canRedo();
    }

    undo() {
      if (!this.def) return;
      this._endStroke(true);
      const s = this.history.undo();
      if (s) {
        this._apply(s);
        this._emit();
        this.onAction('undo');
      }
    }
    redo() {
      if (!this.def) return;
      this._endStroke(true);
      const s = this.history.redo();
      if (s) {
        this._apply(s);
        this._emit();
        this.onAction('undo');
      }
    }
    /** Clears freehand paint only (fills stay). Undoable. */
    clearPaint() {
      if (this.def) this._commit(PG.State.withPaint(this.snapshot(), null), 'clear');
    }
    /** Back to a blank white character. Undoable. */
    resetCharacter() {
      if (this.def) this._commit(PG.State.empty(), 'clear');
    }
    /** @param {Object<string,*>} themeMap part → Fill */
    applyTheme(themeMap) {
      if (!this.def) return;
      this._commit(PG.State.withTheme(this.snapshot(), this.regions, themeMap), 'fill');
    }
    /** Random palette color for every region. */
    randomize(rng = Math.random) {
      if (!this.def) return;
      const snap = PG.State.randomize(this.snapshot(), this.regions, rng, (r) => PG.Colors.randomColor(r));
      this._commit(snap, 'fill');
    }
    /**
     * Replaces a character's history with one snapshot (used when restoring autosave).
     * Shows it right away if that character is on screen.
     * @param {{onlyIfUntouched?: boolean}} [opts] skip characters with undo steps or a stroke in progress
     * @returns {boolean} whether the snapshot was applied
     */
    seed(characterId, snap, opts = {}) {
      const history = this.sessions.get(characterId).history;
      // never replace work the player has already started this session
      if (opts.onlyIfUntouched && (history.canUndo() || history.canRedo() || (this.stroking && this.sessionId === characterId))) return false;
      history.reset(snap);
      if (this.def && this.sessionId === characterId) {
        this._apply(snap);
        this._emit();
      }
      return true;
    }

    /** @param {string} bg Backgrounds id or "solid:#rrggbb" */
    setBackground(bg) {
      if (this.def) this._commit(PG.State.withBackground(this.snapshot(), bg), 'click');
    }

    /**
     * @param {number} z zoom (snapped to 25 % steps, 50–400 %)
     * @param {{x: number, y: number}} [anchor] client point to keep still; defaults to the view centre
     */
    setZoom(z, anchor) {
      const zoom = PG.Geometry.clampZoom(z);
      const hr = this.container.getBoundingClientRect();
      const at = anchor || { x: hr.left + hr.width / 2, y: hr.top + hr.height / 2 };
      const zr = this.zoomEl.getBoundingClientRect();
      if (!zr.width) {
        this.zoom = zoom;
        this._layout();
        return this._emit();
      }
      this._zoomKeeping(zoom, at, { x: (at.x - zr.left) / this.zoom, y: (at.y - zr.top) / this.zoom });
    }

    zoomBy(delta) {
      this.setZoom(this.zoom + delta);
    }
    getZoom() {
      return this.zoom;
    }

    /**
     * Restores saved state (from My Gallery) as one undoable step.
     * @param {{fills: object, background: string, paint: Blob|string|null}} state paint is a PNG Blob or data URL
     * @returns {Promise<void>}
     */
    async restore(state) {
      const id = this.sessionId; // the session this restore belongs to, even if the user switches meanwhile
      let paint = null;
      if (state.paint) {
        const img = new Image();
        const isBlob = typeof Blob !== 'undefined' && state.paint instanceof Blob;
        const src = isBlob ? URL.createObjectURL(state.paint) : state.paint;
        try {
          await new Promise((res, rej) => {
            img.onload = res;
            img.onerror = () => rej(new Error('saved paint could not be decoded'));
            img.src = src;
          });
        } finally {
          if (isBlob) URL.revokeObjectURL(src);
        }
        const c = document.createElement('canvas');
        c.width = SIZE.w;
        c.height = SIZE.h;
        const cx = c.getContext('2d');
        cx.drawImage(img, 0, 0, SIZE.w, SIZE.h);
        paint = PG.Paint.full(SIZE.w, SIZE.h, cx.getImageData(0, 0, SIZE.w, SIZE.h).data);
        c.width = c.height = 0;
      }
      const snap = { fills: { ...(state.fills || {}) }, background: state.background || 'white', paint };
      if (this.def && this.sessionId === id) this._commit(snap, 'fill');
      else this.sessions.get(id).history.push(snap);
    }

    /** @returns {{bg: HTMLCanvasElement, fillSvg: SVGSVGElement, paint: HTMLCanvasElement, ink: HTMLCanvasElement}} */
    layers() {
      return { bg: this.bg, fillSvg: this.fillSvg, paint: this.paint, ink: this.ink };
    }

    /**
     * Keyboard shortcuts: Ctrl/Cmd+Z undo, Ctrl/Cmd+Y or Ctrl/Cmd+Shift+Z redo,
     * F/B/P/E tools, +/- zoom. Ignored while typing in form fields.
     * @param {(tool: string) => void} [onTool] notified when a tool key is pressed
     * @param {() => boolean} [isBlocked] shortcuts are ignored while this returns true (dialogs, Home)
     */
    bindKeyboard(target = document, onTool = () => {}, isBlocked = () => false) {
      target.addEventListener('keydown', (e) => {
        if (isBlocked()) return;
        const tag = (e.target && e.target.tagName) || '';
        if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
        const mod = e.ctrlKey || e.metaKey;
        const k = e.key.toLowerCase();
        if (mod && k === 'z' && !e.shiftKey) {
          e.preventDefault();
          this.undo();
        } else if (mod && (k === 'y' || (k === 'z' && e.shiftKey))) {
          e.preventDefault();
          this.redo();
        } else if (!mod && !e.altKey) {
          const tools = { f: 'fill', b: 'brush', p: 'pencil', e: 'eraser', r: 'rainbow', s: 'sparkle' };
          if (tools[k]) {
            this.setTool(tools[k]);
            onTool(tools[k]);
          } else if (k === '+' || k === '=') this.zoomBy(PG.Geometry.ZOOM.step);
          else if (k === '-') this.zoomBy(-PG.Geometry.ZOOM.step);
        }
      });
    }
  }

  /**
   * Renders a character's uncolored line art and keeps only the ink: each pixel's
   * distance from white becomes its alpha, and its color is un-blended from white.
   * Because the browser composites the shapes in order, occluded edges never appear.
   * @param {object} def CharacterDef
   * @param {number} [w=SIZE.w] output width (height keeps the 2:3 ratio)
   * @returns {Promise<ImageData>}
   */
  Stage.rasterizeInk = function (def, w = SIZE.w) {
    const W = Math.round(w);
    const H = Math.round(w * 1.5);
    const src = '<svg xmlns="' + SVG_NS + '" viewBox="0 0 600 900" width="' + W + '" height="' + H + '">' + def.svg + '</svg>';
    const img = new Image();
    return new Promise((resolve, reject) => {
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = W;
        c.height = H;
        const cx = c.getContext('2d', { willReadFrequently: true });
        cx.drawImage(img, 0, 0, W, H);
        const data = cx.getImageData(0, 0, W, H);
        c.width = c.height = 0; // free the scratch canvas right away
        const p = data.data;
        for (let i = 0; i < p.length; i += 4) {
          const a = p[i + 3] / 255;
          const w = (255 - Math.min(p[i], p[i + 1], p[i + 2])) / 255;
          if (a === 0 || w < 0.03) {
            p[i + 3] = 0;
            continue;
          }
          for (let k = 0; k < 3; k++) p[i + k] = Math.max(0, Math.min(255, (p[i + k] - (1 - w) * 255) / w));
          p[i + 3] = Math.min(255, a * w * 1.14 * 255);
        }
        resolve(data);
      };
      img.onerror = reject;
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src);
    });
  };

  Stage.SIZE = SIZE;
  PG.Stage = Stage;
})(typeof window !== 'undefined' ? window : globalThis);
