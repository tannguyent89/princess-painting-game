/**
 * hints.js (ui) — Animated, wordless hints: a pointing hand for "tap a part",
 * two hands for "pinch to zoom", a 🚧 for "this outline has a gap" (My Pictures).
 * They vanish on the next touch or after a few seconds.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  const LIFETIME_MS = 4000;
  const GAP_MS = 2500;

  /**
   * @param {'tap-part'|'pinch'|'gap'} kind
   * @param {HTMLElement} host positioned container (the coloring screen)
   * @param {{x: number, y: number}} at client point the hint points at
   * @returns {HTMLElement}
   */
  function show(kind, host, at) {
    hide(host);
    const hr = host.getBoundingClientRect();
    const el = PG.Panels.h('div', {
      class: 'hint hint-' + kind,
      'aria-hidden': 'true',
      style: 'left:' + (at.x - hr.left) + 'px;top:' + (at.y - hr.top) + 'px',
    }, kind === 'pinch' ? [PG.Panels.h('span', { class: 'hand hand-a' }, '👆'), PG.Panels.h('span', { class: 'hand hand-b' }, '👆')]
      : kind === 'gap' ? PG.Panels.h('span', { class: 'gap-sign' }, '🚧')
        : PG.Panels.h('span', { class: 'hand' }, '👆'));
    host.appendChild(el);
    const gone = () => el.remove();
    setTimeout(gone, kind === 'gap' ? GAP_MS : LIFETIME_MS);
    host.addEventListener('pointerdown', gone, { once: true });
    return el;
  }

  /** Removes any hint in host. */
  function hide(host) {
    host.querySelectorAll('.hint').forEach((el) => el.remove());
  }

  PG.Hints = { show, hide, LIFETIME_MS };
})(typeof window !== 'undefined' ? window : globalThis);
