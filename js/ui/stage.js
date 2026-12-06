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
 * A grown-up's own picture (My Pictures, def.kind === 'page') swaps layer 2 for a
 * <canvas class="layer-fillc">: the bucket floods the enclosed area under the finger
 * (PG.LineArt) and the fill canvas keeps the same patch history as the brush layer.
 * Pages are 900×1350 or 1350×900; this.W × this.H is the current size.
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
      this.W = SIZE.w;
      this.H = SIZE.h;
      this.fillCanvas = null; // My Pictures fill layer (null for characters)
      this.page = null; // {analysis} while a My Pictures page is shown
      this._pageDone = 0; // cached completion of the page (recomputed only when the fill changes)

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

    _canvas(cls, W = SIZE.w, H = SIZE.h) {
      const c = document.createElement('canvas');
      c.className = cls;
      c.width = W;
      c.height = H;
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

    /** Sizes the zoom wrapper: the picture fitted into the container × zoom. */
    _layout() {
      const cw = this.container.clientWidth - 16;
      const ch = this.container.clientHeight - 16;
      const aspect = this.H / this.W;
      const base = Math.max(120, Math.min(cw, ch / aspect));
      this.zoomEl.style.width = Math.round(base * this.zoom) + 'px';
      this.zoomEl.style.height = Math.round(base * aspect * this.zoom) + 'px';
    }

    /** Resizes the bg, paint and ink canvases when the picture size changes. */
    _resize(W, H) {
      if (W === this.W && H === this.H) return;
      this.W = W;
      this.H = H;
      [this.bg, this.paint, this.ink].forEach((c) => {
        c.width = W;
        c.height = H;
      });
      this._layout();
    }

    _info() {
      const snap = this.snapshot();
      return {
        characterId: this.def && this.def.id,
        sessionId: this.sessionId,
        completion: !this.def ? 0 : this.page ? this._pageDone : PG.State.completion(snap, this.regions),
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
      const isPage = def.kind === 'page';
      this._resize(isPage ? def.w : SIZE.w, isPage ? def.h : SIZE.h);
      this.regions = isPage ? [] : PG.Registry.regions(def);
      if (this.fillSvg) this.fillSvg.remove();
      this.fillSvg = null;
      if (this.fillCanvas) this.fillCanvas.width = this.fillCanvas.height = 0;
      this.fillCanvas = null;
      this.fillCtx = null;
      this.page = null;
      const inkCtx = this.ink.getContext('2d');
      inkCtx.clearRect(0, 0, this.W, this.H);
      const token = (this._inkToken = {});
      if (isPage) {
        this.fillCanvas = this._canvas('layer-fillc', this.W, this.H);
        this.fillCtx = this.fillCanvas.getContext('2d', { willReadFrequently: true });
        this.inner.replaceChildren(this.bg, this.fillCanvas, this.paint, this.ink);
        inkCtx.putImageData(def.ink, 0, 0);
        this.page = { analysis: Stage.analyzePage(def) };
        this.inkReady = Promise.resolve();
      } else {
        this.fillSvg = this._svg('layer-fill', def);
        this.fillSvg.style.pointerEvents = 'auto';
        this.inner.replaceChildren(this.bg, this.fillSvg, this.paint, this.ink);
        this.inkReady = Stage.rasterizeInk(def).then((img) => {
          if (this._inkToken === token) inkCtx.putImageData(img, 0, 0);
        }).catch(() => {
          /* if rasterizing fails the fill layer still shows its own outlines */
        });
      }
      this._apply(this.history.current());
      this._emit();
    }

    /** Renders a snapshot onto the layers. */
    _apply(snap) {
      const { W, H } = this;
      if (this.page) this._applyPageFill(snap.fill);
      else this._applyFills(snap);
      if (!snap.paint) this.paintCtx.clearRect(0, 0, W, H);
      else {
        const img = this.paintCtx.createImageData(W, H);
        PG.Paint.render(snap.paint, img.data, W, H);
        this.paintCtx.putImageData(img, 0, 0);
      }
      PG.Backgrounds.draw(this.bg.getContext('2d'), snap.background, W, H);
    }

    /** Draws a page's fill layer and re-measures how much of it is colored. */
    _applyPageFill(ref) {
      const img = this.fillCtx.createImageData(this.W, this.H);
      if (ref) PG.Paint.render(ref, img.data, this.W, this.H);
      this.fillCtx.putImageData(img, 0, 0);
      this._pageDone = PG.LineArt.completion(this.page.analysis, img.data);
    }

    /** Recolors a character's SVG regions. */
    _applyFills(snap) {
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
      return PG.Geometry.clientToCanvas(e.clientX, e.clientY, this.paint.getBoundingClientRect(), this.W, this.H);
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
      const rect = { x, y, w: Math.max(1, Math.min(this.W, Math.ceil(box.x1 + m)) - x), h: Math.max(1, Math.min(this.H, Math.ceil(box.y1 + m)) - y) };
      const prev = this.snapshot();
      const paint = PG.Paint.next(prev.paint, this.W, this.H, rect, (r) => this.paintCtx.getImageData(r.x, r.y, r.w, r.h).data);
      const c = this.color;
      const colorKey = this.tool === 'rainbow' ? 'rainbow' : typeof c === 'string' ? c : [c.from, c.to];
      const snap = this.tool === 'eraser' ? PG.State.withPaint(prev, paint) : PG.State.withStroke(prev, paint, colorKey);
      this.history.push(snap);
      this._emit();
      this.onAction(this.tool === 'eraser' ? 'erase' : 'stroke');
    }

    /** Bucket: topmost region under the point, else the background. */
    _bucket(clientX, clientY) {
      if (this.page) return this._pageBucket(clientX, clientY);
      const hit = document.elementsFromPoint(clientX, clientY).find((n) => n.classList && n.classList.contains('r') && this.fillSvg.contains(n));
      const snap = this.snapshot();
      if (hit) this._commit(PG.State.withFill(snap, hit.id, this.color), 'fill');
      else {
        const hex = typeof this.color === 'string' ? this.color : this.color.from;
        this._commit(PG.State.withBackground(snap, 'solid:' + hex), 'fill');
      }
    }

    /**
     * Bucket on a My Pictures page: floods the enclosed area under the point. A tap on a line
     * wobbles the picture; a fill that would leak through a gap over most of the page is not kept.
     */
    _pageBucket(clientX, clientY) {
      const { W, H } = this;
      const p = PG.Geometry.clientToCanvas(clientX, clientY, this.paint.getBoundingClientRect(), W, H);
      const an = this.page.analysis;
      const label = PG.LineArt.regionAt(an, p.x, p.y);
      if (!label) {
        this._wobble();
        this.onAction('nofill');
        return;
      }
      // a huge fill is only refused when a small break in an outline caused it (open background fills)
      if (PG.LineArt.isLeak(an, label) && PG.LineArt.isRealLeak(an, p.x, p.y)) {
        this.onAction('leak');
        return;
      }
      const { idx, box } = PG.LineArt.regionPixels(an, label);
      const ctx = this.fillCtx;
      const img = ctx.getImageData(box.x, box.y, box.w, box.h);
      const colorAt = colorFn(this.color, box);
      const d = img.data;
      for (let k = 0; k < idx.length; k++) {
        const i = idx[k];
        const x = i % W;
        const y = (i - x) / W;
        const o = ((y - box.y) * box.w + (x - box.x)) * 4;
        const c = colorAt(x, y);
        d[o] = c[0];
        d[o + 1] = c[1];
        d[o + 2] = c[2];
        d[o + 3] = 255;
      }
      ctx.putImageData(img, box.x, box.y);
      const prev = this.snapshot();
      const ref = PG.Paint.next(prev.fill, W, H, box, (r) => ctx.getImageData(r.x, r.y, r.w, r.h).data);
      const c = this.color;
      this._commit(PG.State.withLayerFill(prev, ref, typeof c === 'string' ? c : [c.from, c.to]), 'fill');
    }

    /** A gentle shake: "that's a line, tap inside it". */
    _wobble() {
      const el = this.inner;
      el.classList.remove('wobble');
      void el.offsetWidth; // restart the animation
      el.classList.add('wobble');
      clearTimeout(this._wobbleTimer);
      this._wobbleTimer = setTimeout(() => el.classList.remove('wobble'), 400);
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
      if (!this.def || this.page) return; // pages have no named parts
      this._commit(PG.State.withTheme(this.snapshot(), this.regions, themeMap), 'fill');
    }
    /** Random palette color for every region. */
    randomize(rng = Math.random) {
      if (!this.def || this.page) return;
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
      const { W, H } = this;
      const [paint, fill] = await Promise.all([decodeImage(state.paint, W, H), decodeImage(state.fill, W, H)]);
      const snap = { ...PG.State.empty(), fills: { ...(state.fills || {}) }, background: state.background || 'white', paint, fill };
      if (this.def && this.sessionId === id) this._commit(snap, 'fill');
      else this.sessions.get(id).history.push(snap);
    }

    /** @returns {{bg: HTMLCanvasElement, fillSvg: SVGSVGElement|null, fillCanvas: HTMLCanvasElement|null, paint: HTMLCanvasElement, ink: HTMLCanvasElement}} */
    layers() {
      return { bg: this.bg, fillSvg: this.fillSvg, fillCanvas: this.fillCanvas, paint: this.paint, ink: this.ink };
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

  const analyses = new WeakMap(); // page def → its area analysis (labelling a page takes a moment)

  /** @returns {object} PG.LineArt analysis of a My Pictures page, computed once per def */
  Stage.analyzePage = function (def) {
    if (!analyses.has(def)) analyses.set(def, PG.LineArt.analyze(PG.LineArt.inkToMask(def.ink.data, def.w, def.h), def.w, def.h));
    return analyses.get(def);
  };

  /** "#rgb"/"#rrggbb" → [r, g, b] */
  function rgb(hex) {
    let h = String(hex || '#000000').replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16) || 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  /**
   * Color of each pixel for a bucket fill: a solid color, or a gradient across the area's box
   * along its angle (90 = left → right, the same as the characters' SVG gradients).
   * @returns {(x: number, y: number) => number[]}
   */
  function colorFn(fill, box) {
    if (typeof fill === 'string') {
      const c = rgb(fill);
      return () => c;
    }
    const a = rgb(fill.from);
    const b = rgb(fill.to);
    const rad = (((fill.angle || 90) - 90) * Math.PI) / 180;
    const dx = Math.cos(rad);
    const dy = Math.sin(rad);
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    return (x, y) => {
      const t = Math.max(0, Math.min(1, 0.5 + ((x - cx) / box.w) * dx + ((y - cy) / box.h) * dy));
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    };
  }

  /**
   * Saved layer image (PNG Blob or data URL) → full PaintRef of a W×H layer; null when there is none.
   * @returns {Promise<object|null>}
   */
  async function decodeImage(src, W, H) {
    if (!src) return null;
    const img = new Image();
    const isBlob = typeof Blob !== 'undefined' && src instanceof Blob;
    const url = isBlob ? URL.createObjectURL(src) : src;
    try {
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = () => rej(new Error('saved picture could not be decoded'));
        img.src = url;
      });
    } finally {
      if (isBlob) URL.revokeObjectURL(url);
    }
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const cx = c.getContext('2d');
    cx.drawImage(img, 0, 0, W, H);
    const ref = PG.Paint.full(W, H, cx.getImageData(0, 0, W, H).data);
    c.width = c.height = 0;
    return ref;
  }

  Stage.SIZE = SIZE;
  PG.Stage = Stage;
})(typeof window !== 'undefined' ? window : globalThis);
