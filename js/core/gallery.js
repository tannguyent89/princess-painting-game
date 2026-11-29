/**
 * gallery.js — "My Gallery": saved artworks persisted in localStorage.
 * Every storage access is guarded so private mode / quota errors never break painting.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  const KEY = 'pg.gallery.v1';
  const MAX = 24;

  /** @returns {Storage|null} localStorage, or null when access throws */
  function safeLocalStorage() {
    try {
      return root.localStorage || null;
    } catch (e) {
      return null;
    }
  }

  const isQuota = (e) => e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22);

  class GalleryStore {
    /** @param {Storage|null} [storage] */
    constructor(storage = safeLocalStorage()) {
      this.storage = storage;
    }

    /** @returns {object[]} saved entries, newest first ([] on any error) */
    list() {
      if (!this.storage) return [];
      try {
        const arr = JSON.parse(this.storage.getItem(KEY) || '[]');
        return Array.isArray(arr) ? arr : [];
      } catch (e) {
        return [];
      }
    }

    get(id) {
      return this.list().find((e) => e.id === id);
    }

    /**
     * Saves an artwork. On quota errors retries once without the paint layer.
     * @param {{characterId, characterName, thumb, state: {fills, background, paint}}} entry
     * @returns {{ok: true, id: string, paintDropped?: true} | {ok: false, error: 'quota'|'unavailable'}}
     */
    save(entry) {
      if (!this.storage) return { ok: false, error: 'unavailable' };
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      const full = { ...entry, id, createdAt: new Date().toISOString() };
      const attempt = (e) => this.storage.setItem(KEY, JSON.stringify([e].concat(this.list()).slice(0, MAX)));
      try {
        attempt(full);
        return { ok: true, id };
      } catch (e) {
        if (!isQuota(e)) return { ok: false, error: 'unavailable' };
      }
      try {
        attempt({ ...full, state: { ...full.state, paint: null } });
        return { ok: true, id, paintDropped: true };
      } catch (e) {
        return { ok: false, error: isQuota(e) ? 'quota' : 'unavailable' };
      }
    }

    /** @returns {boolean} true when an entry was removed */
    remove(id) {
      try {
        const list = this.list();
        const next = list.filter((e) => e.id !== id);
        if (next.length === list.length) return false;
        this.storage.setItem(KEY, JSON.stringify(next));
        return true;
      } catch (e) {
        return false;
      }
    }
  }

  GalleryStore.MESSAGES = {
    quota: 'Gallery is full — delete an old artwork',
    unavailable: 'Saving is unavailable in this browser',
    paintDropped: 'Saved without brush strokes — the gallery is nearly full',
  };
  GalleryStore.safeLocalStorage = safeLocalStorage;

  PG.GalleryStore = GalleryStore;
})(typeof window !== 'undefined' ? window : globalThis);
