/**
 * myart.js — "My Art": her saved pictures as big cards. Tap a card to keep coloring it
 * (as its own editing copy); ⬇ downloads it; 🗑 asks with ✖/✔ before deleting.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  /**
   * @param {HTMLElement} el grid container
   * @param {{entries: object[], available: boolean,
   *          onOpen(entry), onDownload(entry), onDelete(entry), urlFor(blob): string}} o
   */
  function render(el, o) {
    const h = PG.Panels.h;
    if (!o.available) {
      el.replaceChildren(h('div', { class: 'art-empty' }, h('div', { class: 'art-empty-pic' }, '🔒'), h('p', {}, PG.ArtStore.MESSAGES.unavailable)));
      return;
    }
    if (!o.entries.length) {
      el.replaceChildren(h('div', { class: 'art-empty' },
        h('div', { class: 'art-empty-pic' }, '🖼️'),
        h('button', { class: 'tile tile-color art-empty-go', 'data-action': 'go-color', 'aria-label': 'Color something' }, h('span', { class: 'tile-icon' }, '🎨'))));
      return;
    }
    el.replaceChildren(...o.entries.map((e) => {
      const def = PG.Registry.byId(e.characterId);
      const pic = e.thumb instanceof Blob
        ? h('img', { src: o.urlFor(e.thumb), alt: (e.characterName || 'Saved') + ' picture' })
        : h('span', { class: 'saved-missing', role: 'img', 'aria-label': 'Picture unavailable' }, '🖼️');
      return h('figure', { class: 'art-card', 'data-id': e.id },
        h('button', { class: 'art-open', 'aria-label': 'Color ' + (e.characterName || 'this picture'), onclick: () => o.onOpen(e) }, pic),
        h('figcaption', {},
          h('span', { class: 'art-name' }, def ? def.name : e.characterName || ''),
          h('span', { class: 'art-actions' },
            h('button', { class: 'icon-btn art-btn', 'aria-label': 'Download', onclick: () => o.onDownload(e) }, '⬇'),
            h('button', { class: 'icon-btn art-btn', 'data-action': 'delete-art', 'aria-label': 'Delete', onclick: () => o.onDelete(e) }, '🗑'))));
    }));
  }

  PG.MyArt = { render };
})(typeof window !== 'undefined' ? window : globalThis);
