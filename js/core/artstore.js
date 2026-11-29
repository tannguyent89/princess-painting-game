/**
 * artstore.js — "My Art": saved pictures kept in the DB's "art" store.
 * Saving always adds a new picture (nothing is ever overwritten); deleting is explicit.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  class ArtStore {
    /** @param {object} db from PG.DB.open */
    constructor(db) {
      this.db = db;
    }

    get available() {
      return !!this.db && this.db.available;
    }

    /**
     * @param {{kind, characterId, characterName, thumb: Blob, png: Blob, state: {fills, background, paint: Blob|null}}} entry
     * @returns {Promise<{ok: true, id: string, paintDropped?: true} | {ok: false, error: 'quota'|'unavailable'}>}
     */
    async save(entry) {
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      const full = { ...entry, id, createdAt: new Date().toISOString() };
      try {
        await this.db.put('art', full);
        return { ok: true, id };
      } catch (e) {
        if (e.name !== 'QuotaExceededError') return { ok: false, error: 'unavailable' };
      }
      try {
        // nearly full: keep the picture and its colors, drop the editable brush layer
        await this.db.put('art', { ...full, state: { ...full.state, paint: null } });
        return { ok: true, id, paintDropped: true };
      } catch (e) {
        return { ok: false, error: e.name === 'QuotaExceededError' ? 'quota' : 'unavailable' };
      }
    }

    /** @returns {Promise<object[]>} newest first; [] when storage fails */
    async list() {
      try {
        const all = await this.db.all('art');
        return all.sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : b.id.localeCompare(a.id)));
      } catch (e) {
        return [];
      }
    }

    async get(id) {
      try {
        return await this.db.get('art', id);
      } catch (e) {
        return undefined;
      }
    }

    /** @returns {Promise<boolean>} true when a picture was removed */
    async remove(id) {
      try {
        return await this.db.delete('art', id);
      } catch (e) {
        return false;
      }
    }
  }

  ArtStore.MESSAGES = {
    quota: 'Gallery is full — delete an old artwork',
    unavailable: 'Saving is unavailable in this browser',
    paintDropped: 'Saved without brush strokes — the gallery is nearly full',
  };

  PG.ArtStore = ArtStore;
})(typeof window !== 'undefined' ? window : globalThis);
