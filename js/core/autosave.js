/**
 * autosave.js — Saves every character's current picture to the DB ("autosave" store)
 * shortly after each change and immediately when the app is hidden, then restores
 * them all on the next launch. Undo history is not persisted.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  class Autosave {
    /**
     * @param {object} db from PG.DB.open
     * @param {{delayMs?: number, setTimer?: Function, clearTimer?: Function,
     *          encodePaint?: (snap: object) => Promise<Blob|null>}} [opts]
     *        timers and the encoder are injectable for tests
     */
    constructor(db, opts = {}) {
      this.db = db;
      this.delayMs = opts.delayMs !== undefined ? opts.delayMs : 1000;
      this.setTimer = opts.setTimer || ((fn, ms) => setTimeout(fn, ms));
      this.clearTimer = opts.clearTimer || ((id) => clearTimeout(id));
      this.encodePaint = opts.encodePaint || (async () => null);
      this.pending = new Map(); // characterId → snapshot waiting to be written
      this.timers = new Map();
    }

    get enabled() {
      return !!this.db && this.db.available;
    }

    /** Queues a save for this character, replacing any earlier pending one. */
    schedule(characterId, snap) {
      if (!this.enabled) return;
      this.pending.set(characterId, snap);
      if (this.timers.has(characterId)) this.clearTimer(this.timers.get(characterId));
      this.timers.set(characterId, this.setTimer(() => this._write(characterId), this.delayMs));
    }

    async _write(characterId) {
      const snap = this.pending.get(characterId);
      this.pending.delete(characterId);
      if (this.timers.has(characterId)) this.clearTimer(this.timers.get(characterId));
      this.timers.delete(characterId);
      if (!snap) return;
      try {
        const paint = snap.paint ? await this.encodePaint(snap) : null;
        await this.db.put('autosave', {
          id: characterId,
          fills: snap.fills,
          background: snap.background,
          paint,
          strokeColors: paint ? snap.strokeColors || [] : [],
          savedAt: new Date().toISOString(),
        });
      } catch (e) {
        /* storage full or gone: keep playing; the next change tries again */
      }
    }

    /** Writes every pending save now (used when the app goes to the background). */
    async flush() {
      await Promise.all([...this.pending.keys()].map((id) => this._write(id)));
    }

    /**
     * @param {{byId: Function, regions: Function}} registry PG.Registry
     * @param {(blob: Blob) => Promise<object|null>} decodePaint PNG Blob → PaintRef
     * @returns {Promise<Object<string, object>>} characterId → Snapshot
     */
    async restoreAll(registry, decodePaint) {
      if (!this.enabled) return {};
      let records = [];
      try {
        records = await this.db.all('autosave');
      } catch (e) {
        return {};
      }
      const out = {};
      for (const rec of records) {
        const def = registry.byId(rec.id);
        if (!def) continue; // character no longer exists
        const known = new Set(registry.regions(def).map((r) => r.id));
        const fills = {};
        for (const [id, f] of Object.entries(rec.fills || {})) if (known.has(id)) fills[id] = f;
        let paint = null;
        if (rec.paint) {
          try {
            paint = await decodePaint(rec.paint);
          } catch (e) {
            paint = null; // a damaged image never blocks the rest of the picture
          }
        }
        out[rec.id] = { fills, background: rec.background || 'white', paint, strokeColors: paint ? rec.strokeColors || [] : [] };
      }
      return out;
    }
  }

  PG.Autosave = Autosave;
})(typeof window !== 'undefined' ? window : globalThis);
