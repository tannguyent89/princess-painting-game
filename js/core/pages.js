/**
 * pages.js — "My Pictures": coloring pages a grown-up made from their own pictures, kept in the
 * DB's "pages" store on this device only. A record is {id, name, createdAt, w, h, ink: Blob, thumb: Blob}:
 * just the line mask and a thumbnail, never the original photo.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  class PageStore {
    /** @param {object} db from PG.DB.open */
    constructor(db) {
      this.db = db;
    }

    get available() {
      return !!this.db && this.db.available;
    }

    /**
     * @param {{name: string, w: number, h: number, ink: Blob, thumb: Blob}} page
     * @returns {Promise<{ok: true, id: string} | {ok: false, error: 'full'|'quota'|'unavailable'}>}
     */
    async add(page) {
      if (!this.available) return { ok: false, error: 'unavailable' };
      try {
        if ((await this.db.all('pages')).length >= PageStore.MAX) return { ok: false, error: 'full' };
        const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
        await this.db.put('pages', { ...page, id, createdAt: new Date().toISOString() });
        return { ok: true, id };
      } catch (e) {
        return { ok: false, error: e && e.name === 'QuotaExceededError' ? 'quota' : 'unavailable' };
      }
    }

    /** @returns {Promise<object[]>} newest first; [] when storage fails */
    async list() {
      try {
        const all = await this.db.all('pages');
        return all.sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : b.id.localeCompare(a.id)));
      } catch (e) {
        return [];
      }
    }

    async get(id) {
      try {
        return await this.db.get('pages', id);
      } catch (e) {
        return undefined;
      }
    }

    /** Deletes a picture and its autosaved coloring. @returns {Promise<boolean>} true when it existed */
    async remove(id) {
      try {
        const had = await this.db.delete('pages', id);
        await this.db.delete('autosave', PageStore.sessionId(id));
        return had;
      } catch (e) {
        return false;
      }
    }
  }

  PageStore.MAX = 30;
  /** The character id / session id a picture is colored under. */
  PageStore.sessionId = (id) => 'page-' + id;
  /** @returns {string|null} the picture id inside a 'page-…' id, null for characters */
  PageStore.pageIdOf = (characterId) => (typeof characterId === 'string' && characterId.startsWith('page-') ? characterId.slice(5) : null);

  PG.PageStore = PageStore;
})(typeof window !== 'undefined' ? window : globalThis);
