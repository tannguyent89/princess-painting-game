/**
 * panels.js — UI building blocks: character gallery, palette, tool bar,
 * toasts, modals and sparkle bursts. Pure DOM; callers own the state.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});
  const SVG_NS = 'http://www.w3.org/2000/svg';

  /** Small element helper: h('button', {class:'x', onclick}, 'text', child) */
  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'style') el.style.cssText = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of children.flat()) if (c !== null && c !== undefined) el.append(c.nodeType ? c : document.createTextNode(String(c)));
    return el;
  }

  /** CSS background for a Fill (swatches). */
  function fillCss(f) {
    return typeof f === 'string' ? f : 'linear-gradient(' + f.angle + 'deg,' + f.from + ',' + f.to + ')';
  }

  /**
   * Thumbnail SVG of a character colored with its signature palette.
   * @param {object} def CharacterDef
   * @returns {SVGSVGElement}
   */
  function thumbnail(def) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 600 900');
    svg.setAttribute('aria-hidden', 'true');
    // def.svg is trusted, bundled artwork from assets/characters/
    svg.innerHTML = '<defs></defs>' + def.svg;
    const defs = svg.querySelector('defs');
    svg.querySelectorAll('.r').forEach((el) => {
      const f = def.signature[el.dataset.part];
      if (!f) return;
      if (typeof f === 'string') {
        el.style.fill = f;
        return;
      }
      const id = 't-' + el.id;
      const g = document.createElementNS(SVG_NS, 'linearGradient');
      g.setAttribute('id', id);
      g.setAttribute('gradientTransform', 'rotate(' + (f.angle - 90) + ' .5 .5)');
      [[0, f.from], [1, f.to]].forEach(([o, c]) => {
        const s = document.createElementNS(SVG_NS, 'stop');
        s.setAttribute('offset', o);
        s.setAttribute('stop-color', c);
        g.appendChild(s);
      });
      defs.appendChild(g);
      el.style.fill = 'url(#' + id + ')';
    });
    return svg;
  }

  const thumbCache = new Map();
  function cachedThumb(def) {
    if (!thumbCache.has(def.id)) thumbCache.set(def.id, thumbnail(def));
    return thumbCache.get(def.id).cloneNode(true);
  }

  /**
   * Character gallery: search box, category chips and character cards.
   * The search box is created once so typing keeps focus; cards re-render each call.
   * @param {HTMLElement} el
   * @param {{characters: object[], activeId: string, query: string, category: string,
   *          onSelect: (id: string) => void, onQuery: (q: string) => void, onCategory: (c: string) => void}} o
   */
  function renderGallery(el, o) {
    if (!el._gallery) {
      // o.search === false: the kid picker has no text search (she can't read yet)
      const search = o.search === false ? null : h('input', { type: 'search', class: 'search', placeholder: 'Search characters…', 'aria-label': 'Search characters' });
      const chips = h('div', { class: 'chips', role: 'tablist', 'aria-label': 'Categories' });
      const cards = h('div', { class: 'cards' });
      el.replaceChildren(...(search ? [h('div', { class: 'search-wrap' }, search)] : []), chips, cards);
      el._gallery = { search, chips, cards, o };
      if (search) search.addEventListener('input', () => el._gallery.o.onQuery(search.value));
    }
    const g = el._gallery;
    g.o = o;
    if (g.search && document.activeElement !== g.search) g.search.value = o.query || '';

    // o.extraTabs: more chips after the categories (the picker's 📷 My Pictures)
    const cats = [{ id: 'all', label: 'All', emoji: '✨' }].concat(PG.CATEGORIES, o.extraTabs || []);
    g.chips.replaceChildren(...cats.map((c) => h('button', {
      class: 'chip' + (c.id === o.category ? ' active' : ''),
      'data-category': c.id,
      role: 'tab',
      'aria-selected': String(c.id === o.category),
      onclick: () => g.o.onCategory(c.id),
    }, c.emoji + ' ' + c.label)));

    // o.items: prebuilt cards shown instead of characters (o.empty when there are none)
    if (o.items) {
      g.cards.replaceChildren(...(o.items.length ? o.items : [o.empty || h('p', { class: 'empty' }, '—')]));
      return;
    }
    if (!o.characters.length) {
      g.cards.replaceChildren(h('p', { class: 'empty' }, 'No characters match “' + (o.query || '') + '”'));
      return;
    }
    g.cards.replaceChildren(...o.characters.map((def) => {
      const cat = PG.CATEGORIES.find((c) => c.id === def.category);
      return h('button', {
        class: 'char-card' + (def.id === o.activeId ? ' active' : ''),
        'data-id': def.id,
        title: def.bio,
        'aria-pressed': String(def.id === o.activeId),
        onclick: () => g.o.onSelect(def.id),
      },
      h('span', { class: 'thumb' }, cachedThumb(def)),
      h('span', { class: 'card-text' },
        h('strong', {}, def.name),
        h('small', {}, def.role),
        h('span', { class: 'badge badge-' + def.category }, cat ? cat.emoji + ' ' + cat.label : '')));
    }));
  }

  /**
   * Color palette.
   * @param {HTMLElement} el
   * @param {{mode: 'normal'|'neon', recent: *[], onPick: (fill) => void, restrict?: string[], current?: *}} o
   *        restrict: show only these colors (challenge mode)
   */
  function renderPalette(el, o) {
    const sw = (fill, group, name) => h('button', {
      class: 'swatch' + (o.current && PG.Colors.fillKey(o.current) === PG.Colors.fillKey(fill) ? ' active' : ''),
      'data-group': group,
      title: name || (typeof fill === 'string' ? fill : fill.name || 'gradient'),
      'aria-label': name || 'color',
      style: 'background:' + fillCss(fill),
      onclick: () => o.onPick(fill),
    });
    if (o.restrict) {
      el.replaceChildren(h('div', { class: 'swatches challenge' }, o.restrict.map((hex) => sw(hex, 'challenge', hex))));
      return;
    }
    const base = o.mode === 'neon' ? PG.Colors.NEON : PG.Colors.PRESETS;
    const picker = h('input', { type: 'color', value: typeof o.current === 'string' ? o.current : '#ff7eb6', 'aria-label': 'Custom color' });
    picker.addEventListener('input', () => o.onPick(picker.value));
    if (o.compact) {
      // kid layout: big swatches only; the custom color lives in the ✨ more sheet
      el.replaceChildren(
        h('div', { class: 'swatches recent' }, o.recent.slice(0, 5).map((f) => sw(f, 'recent'))),
        h('div', { class: 'swatches' + (o.mode === 'neon' ? ' neon' : '') }, base.map((c) => sw(c.hex, 'preset', c.name))),
        h('div', { class: 'swatches gradients' }, PG.Colors.GRADIENTS.map((g) => sw({ type: 'gradient', from: g.from, to: g.to, angle: g.angle }, 'gradient', g.name))));
      return;
    }
    el.replaceChildren(
      h('div', { class: 'swatches' + (o.mode === 'neon' ? ' neon' : '') }, base.map((c) => sw(c.hex, 'preset', c.name))),
      h('div', { class: 'sub-title' }, 'Gradients'),
      h('div', { class: 'swatches gradients' }, PG.Colors.GRADIENTS.map((g) => sw({ type: 'gradient', from: g.from, to: g.to, angle: g.angle }, 'gradient', g.name))),
      h('div', { class: 'sub-title' }, 'Recent'),
      h('div', { class: 'swatches recent' }, o.recent.length ? o.recent.map((f) => sw(f, 'recent')) : h('span', { class: 'hint' }, 'Colors you use appear here')),
      h('div', { class: 'picker-row' },
        h('label', { class: 'picker' }, picker, h('span', {}, 'Custom')),
        h('button', { class: 'btn small', 'data-action': 'random-color', onclick: () => o.onPick(PG.Colors.randomColor()) }, '🎲 Random color')));
  }

  const TOOLS = [
    { id: 'fill', label: 'Fill', icon: 'i-bucket' },
    { id: 'brush', label: 'Brush', icon: 'i-brush' },
    { id: 'pencil', label: 'Pencil', icon: 'i-pencil' },
    { id: 'eraser', label: 'Eraser', icon: 'i-eraser' },
    { id: 'rainbow', label: 'Rainbow', icon: 'i-rainbow' },
    { id: 'sparkle', label: 'Sparkle', icon: 'i-star' },
  ];

  function icon(id) {
    const s = document.createElementNS(SVG_NS, 'svg');
    s.setAttribute('class', 'icon');
    s.setAttribute('aria-hidden', 'true');
    const u = document.createElementNS(SVG_NS, 'use');
    u.setAttribute('href', '#' + id);
    s.appendChild(u);
    return s;
  }

  /**
   * Tool buttons and brush size slider.
   * @param {HTMLElement} el
   * @param {{tool: string, size: number, color?: *, onTool: (t: string) => void, onSize: (n: number) => void}} o
   */
  function renderTools(el, o) {
    const range = h('input', { type: 'range', min: '1', max: '60', value: String(o.size), 'aria-label': 'Brush size' });
    const dot = h('span', { class: 'size-dot' });
    const label = h('span', { class: 'size-label' }, o.size + 'px');
    const sync = (n) => {
      const px = Math.max(4, Math.min(40, n * 0.7));
      dot.style.width = dot.style.height = px + 'px';
      dot.style.background = o.color ? fillCss(o.color) : 'var(--pink)';
      label.textContent = n + 'px';
    };
    range.addEventListener('input', () => {
      const n = Number(range.value);
      sync(n);
      o.onSize(n);
    });
    sync(o.size);
    const grid = h('div', { class: 'tool-grid' }, TOOLS.map((t) => h('button', {
        class: 'tool' + (t.id === o.tool ? ' active' : ''),
        'data-tool': t.id,
        'aria-pressed': String(t.id === o.tool),
        title: t.label,
        onclick: () => o.onTool(t.id),
      }, icon(t.icon), h('span', {}, t.label))));
    // o.slider === false: the kid layout uses S/M/L presets instead (slider is in the more sheet)
    if (o.slider === false) el.replaceChildren(grid);
    else el.replaceChildren(grid, h('div', { class: 'size-row' }, h('span', { class: 'size-preview' }, dot), range, label));
  }

  function host(id) {
    let el = document.getElementById(id);
    if (!el) {
      el = h('div', { id });
      document.body.appendChild(el);
    }
    return el;
  }

  /** Short message at the bottom of the screen. */
  function toast(message, kind = 'info') {
    const t = h('div', { class: 'toast toast-' + kind, role: 'status' }, message);
    host('toasts').appendChild(t);
    setTimeout(() => t.classList.add('out'), 2400);
    setTimeout(() => t.remove(), 2900);
    return t;
  }

  /**
   * Modal dialog. Esc or the backdrop closes it.
   * @param {{title: string, body: Node, actions?: {label: string, kind?: string, onClick?: () => (void|false)}[], onClose?: () => void}} o
   *        an action returning false keeps the modal open
   * @returns {{close: () => void, el: HTMLElement}}
   */
  const modalStack = [];
  const afterModals = [];

  function modal(o) {
    let closed = false;
    const me = {};
    const close = () => {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKey);
      wrap.remove();
      if (o.onClose) o.onClose();
      modalStack.splice(modalStack.indexOf(me), 1);
      if (!modalStack.length) afterModals.splice(0).forEach((fn) => fn());
    };
    // only the topmost dialog reacts to Escape
    const onKey = (e) => {
      if (e.key === 'Escape' && modalStack[modalStack.length - 1] === me) {
        e.stopImmediatePropagation();
        close();
      }
    };
    const box = h('div', { class: 'modal-box', role: 'dialog', 'aria-modal': 'true', 'aria-label': o.title },
      h('button', { class: 'modal-x', 'aria-label': 'Close', onclick: close }, '×'),
      h('h2', {}, o.title),
      o.body,
      h('div', { class: 'modal-actions' }, (o.actions || []).map((a) => h('button', {
        class: 'btn ' + (a.kind || ''),
        onclick: () => {
          if (a.onClick && a.onClick() === false) return;
          close();
        },
      }, a.label))));
    const wrap = h('div', { class: 'modal', onclick: (e) => e.target === wrap && close() }, box);
    modalStack.push(me);
    document.body.appendChild(wrap);
    document.addEventListener('keydown', onKey);
    const first = box.querySelector('.modal-actions button') || box.querySelector('button');
    if (first) first.focus();
    return { close, el: wrap };
  }

  /**
   * A button that only acts after being held down for `ms` (for grown-ups); a ring fills while held.
   * Lifting, cancelling or sliding off before then does nothing.
   */
  function holdButton(el, ms, onHold) {
    let timer = null;
    const cancel = () => {
      clearTimeout(timer);
      timer = null;
      el.classList.remove('holding');
    };
    el.style.setProperty('--hold-ms', ms + 'ms');
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      cancel();
      el.classList.add('holding');
      timer = setTimeout(() => {
        cancel();
        onHold();
      }, ms);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => el.addEventListener(t, cancel));
    // iPad keeps a touch captured by the element it started on, so pointerleave only comes on lift:
    // cancel as soon as the finger moves off the button
    el.addEventListener('pointermove', (e) => {
      if (!timer) return;
      const r = el.getBoundingClientRect();
      const slop = 12;
      if (e.clientX < r.left - slop || e.clientX > r.right + slop || e.clientY < r.top - slop || e.clientY > r.bottom + slop) cancel();
    });
    el.addEventListener('contextmenu', (e) => e.preventDefault()); // iPad long-press menu
  }

  /** @returns {boolean} true while a dialog or the Home screen covers the stage */
  function anyOverlayOpen() {
    return modalStack.length > 0 || !!document.querySelector('.modal, #home.open');
  }

  /** Runs fn now if no dialog is open, otherwise right after the last one closes. */
  function whenNoModal(fn) {
    if (modalStack.length) afterModals.push(fn);
    else fn();
  }

  /** Burst of ✦ particles at viewport coordinates (x, y). */
  function sparkleBurst(x, y, count = 14) {
    const layer = host('sparkles');
    const colors = ['#ff5fa2', '#8b5cf6', '#00f0ff', '#facc15', '#ffffff'];
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const dist = 40 + Math.random() * 70;
      const s = h('span', {
        class: 'sparkle',
        style: 'left:' + x + 'px;top:' + y + 'px;color:' + colors[i % colors.length] + ';--dx:' + Math.cos(a) * dist + 'px;--dy:' + Math.sin(a) * dist + 'px;font-size:' + (10 + Math.random() * 14) + 'px',
      }, i % 3 ? '✦' : '★');
      s.addEventListener('animationend', () => s.remove());
      setTimeout(() => s.remove(), 1500);
      layer.appendChild(s);
    }
  }

  PG.Panels = { h, fillCss, thumbnail, thumb: cachedThumb, holdButton, renderGallery, renderPalette, renderTools, toast, modal, anyOverlayOpen, whenNoModal, sparkleBurst, icon, TOOLS };
})(typeof window !== 'undefined' ? window : globalThis);
