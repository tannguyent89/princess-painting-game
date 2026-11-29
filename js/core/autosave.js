/**
 * autosave.js — Saves every character's current picture to the DB ("autosave" store)
 * shortly after each change and immediately when the app is hidden, then restores
 * them all on the next launch. Undo history is not persisted.
 *
 * iPad Safari freezes a hidden page quickly, so the slow part (PNG-encoding the brush
 * layer) starts as soon as a change is scheduled and is reused for later fill-only
 * changes; the hidden-page flush then only has to write.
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
      this.chains = new Map(); // characterId → promise of the last write, so writes land in order
      this.encoded = new WeakMap(); // PaintRef → Promise<Blob|null>
    }

    get enabled() {
      return !!this.db && this.db.available;
    }

    /** Encodes a paint state once; later snapshots sharing it reuse the same promise. */
    _encode(snap) {
      if (!snap.paint) return Promise.resolve(null);
      if (!this.encoded.has(snap.paint)) {
        let p;
        try {
          p = Promise.resolve(this.encodePaint(snap)); // start now, synchronously
        } catch (e) {
          p = Promise.resolve(null);
        }
        this.encoded.set(snap.paint, p.catch(() => null));
      }
      return this.encoded.get(snap.paint);
    }

    /** Queues a save for this character, replacing any earlier pending one. */
    schedule(characterId, snap) {
      if (!this.enabled) return;
      this._encode(snap); // start the slow part now
      this.pending.set(characterId, snap);
      if (this.timers.has(characterId)) this.clearTimer(this.timers.get(characterId));
      this.timers.set(characterId, this.setTimer(() => this._write(characterId), this.delayMs));
    }

    _write(characterId) {
      const snap = this.pending.get(characterId);
      this.pending.delete(characterId);
      if (this.timers.has(characterId)) this.clearTimer(this.timers.get(characterId));
      this.timers.delete(characterId);
      if (!snap) return this.chains.get(characterId) || Promise.resolve();
      const encoding = this._encode(snap);
      const prev = this.chains.get(characterId) || Promise.resolve();
      const next = prev.then(async () => {
        try {
          const paint = await encoding;
          // a brush layer that failed to encode must not replace a good save with a blank one
          if (snap.paint && !paint) return;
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
      });
      this.chains.set(characterId, next);
      return next;
    }

    /** Writes every pending save now (used when the app goes to the background). */
    async flush() {
      const ids = new Set([...this.pending.keys()]);
      await Promise.all([...ids].map((id) => this._write(id)).concat([...this.chains.values()]));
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
        for (const [id, f] of Object.entries(rec.fills || {})) if (known.has(id) && validFill(f)) fills[id] = f;
        let paint = null;
        if (rec.paint) {
          try {
            paint = await decodePaint(rec.paint);
          } catch (e) {
            paint = null; // a damaged image never blocks the rest of the picture
          }
        }
        const background = typeof rec.background === 'string' ? rec.background : 'white';
        out[rec.id] = { fills, background, paint, strokeColors: paint ? rec.strokeColors || [] : [] };
      }
      return out;
    }
  }

  /** A fill value the stage can draw: "#rrggbb" or a gradient with both ends. */
  function validFill(f) {
    if (typeof f === 'string') return /^#[0-9a-f]{6}$/i.test(f);
    return !!f && f.type === 'gradient' && typeof f.from === 'string' && typeof f.to === 'string';
  }

  Autosave.validFill = validFill;
  PG.Autosave = Autosave;
})(typeof window !== 'undefined' ? window : globalThis);
