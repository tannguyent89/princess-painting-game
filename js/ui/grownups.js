/**
 * grownups.js — The grown-up corner (hold ⚙ for 2 s) and the Add-to-Home-Screen picture guide.
 * Kept out of a child's way: nothing here is reachable with a quick tap.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  /**
   * @param {{isMuted: () => boolean, onSound(), onBackup(), onRestore(), onInstallHelp(),
   *          onAddPage(), onPages(), childName: string, onName(name: string)}} o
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
      h('button', { class: 'btn grown-btn', 'data-grownup': 'add-page', onclick: () => o.onAddPage() }, '📷 Add a picture to color'),
      h('button', { class: 'btn grown-btn', 'data-grownup': 'pages', onclick: () => o.onPages() }, '🗂 My pictures'),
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

  /**
   * My pictures, for grown-ups: every added picture with a 🗑 (asks first).
   * @param {{pages: {id, thumb: Blob}[], full: boolean, onDelete(id: string): Promise<void>}} o
   * @returns {{close: () => void, el: HTMLElement, render(pages: object[]): void}}
   */
  function managePages(o) {
    const h = PG.Panels.h;
    const grid = h('div', { class: 'manage-grid' });
    let urls = [];
    const free = () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls = [];
    };
    const render = (pages) => {
      free();
      if (!pages.length) return grid.replaceChildren(h('p', { class: 'empty' }, 'No pictures yet — tap 📷 Add a picture to color'));
      grid.replaceChildren(...pages.map((p) => {
        const url = URL.createObjectURL(p.thumb);
        urls.push(url);
        return h('div', { class: 'manage-page' },
          h('img', { src: url, alt: p.name || '' }),
          h('button', {
            class: 'btn manage-del',
            'data-delete-page': p.id,
            'aria-label': 'Delete this picture',
            onclick: () => PG.Panels.modal({
              title: '🗑',
              body: h('div', { class: 'confirm-pic' }, h('img', { class: 'confirm-thumb', src: url, alt: '' }), h('span', { class: 'confirm-arrow' }, '➜'), h('span', { class: 'confirm-blank' }, '🗑')),
              actions: [{ label: '✖', kind: 'no' }, { label: '✔', kind: 'yes', onClick: () => { o.onDelete(p.id); } }],
            }),
          }, '🗑'));
      }));
    };
    const body = h('div', { class: 'pages-manage-body' },
      o.full ? h('p', { class: 'pages-limit' }, PG.PageStore.MAX + ' pictures is the limit — delete one to add another') : null,
      grid);
    const m = PG.Panels.modal({ title: '🗂', body, actions: [{ label: '✔' }], onClose: free });
    m.el.classList.add('pages-manage');
    render(o.pages);
    return { ...m, render };
  }

  PG.GrownUps = { open, installGuide, managePages };
})(typeof window !== 'undefined' ? window : globalThis);
