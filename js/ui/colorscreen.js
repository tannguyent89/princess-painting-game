/**
 * colorscreen.js — Pieces of the touch-first coloring screen: completion stars, the
 * character strip, brush-size presets and the ✨ more sheet. script.js wires them to the stage.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  /**
   * Completion meter: 1 star at 33 %, 2 at 66 %, 3 at 100 %.
   * @param {number} completion 0–100
   * @returns {0|1|2|3}
   */
  function stars(completion) {
    return completion >= 100 ? 3 : completion >= 66 ? 2 : completion >= 33 ? 1 : 0;
  }

  /** Lights the meter's stars. */
  function renderMeter(el, completion) {
    const n = stars(completion);
    el.querySelectorAll('.star').forEach((s, i) => s.classList.toggle('on', i < n));
    el.setAttribute('aria-label', n + ' of 3 stars');
  }

  /**
   * Five portraits centred on the current character (wrapping around the list).
   * @param {HTMLElement} el
   * @param {{characters: object[], currentId: string, onSelect: (id: string) => void}} o
   */
  function renderStrip(el, o) {
    const list = o.characters;
    const n = list.length;
    const i = Math.max(0, list.findIndex((d) => d.id === o.currentId));
    const picks = [];
    for (let k = -2; k <= 2 && picks.length < Math.min(5, n); k++) picks.push(list[(((i + k) % n) + n) % n]);
    el.replaceChildren(...picks.map((def) => PG.Panels.h('button', {
      class: 'strip-card' + (def.id === o.currentId ? ' active' : ''),
      'data-id': def.id,
      'aria-label': def.name,
      'aria-pressed': String(def.id === o.currentId),
      onclick: () => o.onSelect(def.id),
    }, PG.Panels.thumb(def))));
  }

  /** Marks the active size preset. */
  function renderSizes(rootEl, size) {
    rootEl.querySelectorAll('[data-size]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.size) === size)));
  }

  /**
   * The ✨ more sheet: themes, random colors, backgrounds, neon, custom color, size slider.
   * @param {{size: number, neon: boolean, color: *, background: string,
   *          onTheme(map), onRandom(), onBackground(id), onNeon(on), onColor(hex), onSize(n)}} o
   * @returns {{close: () => void, el: HTMLElement}}
   */
  function openMore(o) {
    const h = PG.Panels.h;
    const themes = h('div', { class: 'theme-chips' }, PG.Colors.THEMES.map((t) => h('button', {
      class: 'theme-chip',
      'data-theme': t.id,
      'aria-label': t.name,
      title: t.name,
      onclick: () => o.onTheme(t.map),
    }, ['hair', 'top', 'bottom', 'accessory'].map((p) => h('i', { style: 'background:' + PG.Panels.fillCss(t.map[p]) })))));
    const bgs = h('div', { class: 'bg-chips' }, PG.Backgrounds.LIST.map((b) => h('button', {
      class: 'bg-chip' + (b.id === o.background ? ' active' : ''),
      'data-bg': b.id,
      'aria-label': b.name,
      onclick: () => o.onBackground(b.id),
    }, h('span', { class: 'bg-swatch', style: 'background:' + b.swatch }))));
    const neon = h('input', { type: 'checkbox', id: 'neon-toggle' });
    neon.checked = !!o.neon;
    neon.addEventListener('change', () => o.onNeon(neon.checked));
    const picker = h('input', { type: 'color', value: typeof o.color === 'string' ? o.color : '#ff7eb6', 'aria-label': 'Any color' });
    picker.addEventListener('input', () => o.onColor(picker.value));
    const slider = h('input', { type: 'range', min: '1', max: '60', value: String(o.size), 'aria-label': 'Brush size' });
    slider.addEventListener('input', () => o.onSize(Number(slider.value)));
    // themes and 🎲 color a character's named parts; a My Pictures page (o.page) has none
    const body = h('div', { class: 'more-sheet' },
      o.page ? null : h('div', { class: 'sheet-row' }, h('span', { class: 'sheet-icon' }, '🎨'), themes),
      o.page ? null : h('div', { class: 'sheet-row' }, h('button', { class: 'btn big-tap', 'data-action': 'random-colors', 'aria-label': 'Random colors', onclick: () => o.onRandom() }, '🎲')),
      h('div', { class: 'sheet-row' }, h('span', { class: 'sheet-icon' }, '🌄'), bgs),
      h('div', { class: 'sheet-row' },
        h('label', { class: 'switch big-tap', 'aria-label': 'Neon colors' }, neon, h('span', { class: 'slider' }), h('span', {}, '💡 Neon')),
        h('label', { class: 'picker big-tap rainbow-pick', 'aria-label': 'Any color' }, picker, h('span', {}, '🌈'))),
      h('div', { class: 'sheet-row' }, h('span', { class: 'sheet-icon' }, '🖌️'), slider));
    const m = PG.Panels.modal({ title: '✨', body, actions: [{ label: '✔' }] });
    m.el.classList.add('sheet');
    return m;
  }

  PG.ColorScreen = { stars, renderMeter, renderStrip, renderSizes, openMore };
})(typeof window !== 'undefined' ? window : globalThis);
