/**
 * grownups.js — The grown-up corner (hold ⚙ for 2 s) and the Add-to-Home-Screen picture guide.
 * Kept out of a child's way: nothing here is reachable with a quick tap.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  /**
   * @param {{isMuted: () => boolean, onSound(), onBackup(), onRestore(), onInstallHelp(),
   *          childName: string, onName(name: string)}} o
   * @returns {{close: () => void, el: HTMLElement}}
   */
  function open(o) {
    const h = PG.Panels.h;
    const soundBtn = h('button', { class: 'btn grown-btn', 'data-grownup': 'sound' });
    const syncSound = () => (soundBtn.textContent = o.isMuted() ? '🔇 Sound is off' : '🔊 Sound is on');
    syncSound();
    soundBtn.addEventListener('click', () => {
      o.onSound();
      syncSound();
    });
    const name = h('input', { type: 'text', name: 'childName', maxlength: '20', placeholder: 'Her name', 'aria-label': "Child's name", value: o.childName || '' });
    name.addEventListener('change', () => o.onName(name.value.trim()));
    const body = h('div', { class: 'grown-body' },
      soundBtn,
      h('button', { class: 'btn grown-btn', 'data-grownup': 'backup', onclick: () => o.onBackup() }, '💾 Back up all pictures'),
      h('button', { class: 'btn grown-btn', 'data-grownup': 'restore', onclick: () => o.onRestore() }, '📂 Restore from a backup'),
      h('button', { class: 'btn grown-btn', 'data-grownup': 'install', onclick: () => o.onInstallHelp() }, '📲 Add to Home Screen help'),
      h('label', { class: 'grown-name' }, h('span', {}, '👧 Name for stickers'), name));
    const m = PG.Panels.modal({ title: '⚙️ Grown-ups', body, actions: [{ label: '✔' }] });
    m.el.classList.add('grownups');
    return m;
  }

  /** Picture guide: Safari → Share → Add to Home Screen → open from the icon. */
  function installGuide() {
    const h = PG.Panels.h;
    const step = (icon, text) => h('div', { class: 'guide-step' }, h('span', { class: 'guide-icon' }, icon), h('span', {}, text));
    const body = h('div', { class: 'guide' },
      step('🧭', 'Open this page in Safari'),
      step('⬆️', 'Tap the Share button'),
      step('➕', 'Choose "Add to Home Screen"'),
      step('⭐', 'Always open the game from its new icon'));
    return PG.Panels.modal({ title: '📲', body, actions: [{ label: '✔' }] });
  }

  PG.GrownUps = { open, installGuide };
})(typeof window !== 'undefined' ? window : globalThis);
