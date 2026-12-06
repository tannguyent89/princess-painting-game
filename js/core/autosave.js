/**
 * autosave.js — Saves every character's current picture to the DB ("autosave" store)
 * shortly after each change and immediately when the app is hidden, then restores
 * them all on the next launch. Undo history is not persisted. Two raster layers are saved as PNGs:
 * the brush layer (paint) and, for a grown-up's own picture, the bucket layer (fill).
 *
 * iPad Safari freezes a hidden page quickly, so the slow part (PNG-encoding the layers)
 * starts as soon as a change is scheduled and is reused for later fill-only
 * changes; the hidden-page flush then only has to write.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  class Autosave {
    /**
     * @param {object} db from PG.DB.open
     * @param {{delayMs?: number, setTimer?: Function, clearTimer?: Function,
     *          encodeLayer?: (ref: object) => Promise<Blob|null>}} [opts]
     *        timers and the encoder are injectable for tests
     */
    constructor(db, opts = {}) {
      this.db = db;
      this.delayMs = opts.delayMs !== undefined ? opts.delayMs : 1000;
      this.setTimer = opts.setTimer || ((fn, ms) => setTimeout(fn, ms));
      this.clearTimer = opts.clearTimer || ((id) => clearTimeout(id));
      this.encodeLayer = opts.encodeLayer || (async () => null);
      this.pending = new Map(); // characterId → snapshot waiting to be written
      this.timers = new Map();
      this.chains = new Map(); // characterId → promise of the last write, so writes land in order
      this.encoded = new WeakMap(); // PaintRef → Promise<Blob|null>
    }

    get enabled() {
      return !!this.db && this.db.available;
    }

    /** Encodes a layer state (PaintRef) once; later snapshots sharing it reuse the same promise. */
    _encode(ref) {
      if (!ref) return Promise.resolve(null);
      if (!this.encoded.has(ref)) {
        let p;
        try {
          p = Promise.resolve(this.encodeLayer(ref)); // start now, synchronously
        } catch (e) {
          p = Promise.resolve(null);
        }
        this.encoded.set(ref, p.catch(() => null));
      }
      return this.encoded.get(ref);
    }

    /**
     * Queues a save for one editing session, replacing any earlier pending one.
     * @param {string} sessionId a character id, or 'art:<entryId>' for a saved picture's editing copy
     * @param {object} snap Snapshot
     * @param {string} [characterId] defaults to sessionId
     */
    schedule(sessionId, snap, characterId) {
      if (!this.enabled) return;
      this._encode(snap.paint); // start the slow part now
      this._encode(snap.fill);
      this.pending.set(sessionId, { snap, characterId: characterId || sessionId });
      if (this.timers.has(sessionId)) this.clearTimer(this.timers.get(sessionId));
      this.timers.set(sessionId, this.setTimer(() => this._write(sessionId), this.delayMs));
    }

    _write(sessionId) {
      const job = this.pending.get(sessionId);
      this.pending.delete(sessionId);
      if (this.timers.has(sessionId)) this.clearTimer(this.timers.get(sessionId));
      this.timers.delete(sessionId);
      if (!job) return this.chains.get(sessionId) || Promise.resolve();
      const { snap, characterId } = job;
      const encoding = Promise.all([this._encode(snap.paint), this._encode(snap.fill)]);
      const prev = this.chains.get(sessionId) || Promise.resolve();
      const next = prev.then(async () => {
        try {
          const [paint, fill] = await encoding;
          // a layer that failed to encode must not replace a good save with a blank one
          if ((snap.paint && !paint) || (snap.fill && !fill)) return;
          await this.db.put('autosave', {
            id: sessionId,
            characterId,
            fills: snap.fills,
            background: snap.background,
            paint,
            strokeColors: paint ? snap.strokeColors || [] : [],
            fill,
            fillColors: fill ? snap.fillColors || [] : [],
            savedAt: new Date().toISOString(),
          });
        } catch (e) {
          /* storage full or gone: keep playing; the next change tries again */
        }
      });
      this.chains.set(sessionId, next);
      return next;
    }

    /**
     * Forgets a pending save (e.g. its picture was deleted) and waits for any write in flight.
     * @returns {Promise<void>}
     */
    cancel(sessionId) {
      this.pending.delete(sessionId);
      if (this.timers.has(sessionId)) this.clearTimer(this.timers.get(sessionId));
      this.timers.delete(sessionId);
      return Promise.resolve(this.chains.get(sessionId));
    }

    /** Writes every pending save now (used when the app goes to the background). */
    async flush() {
      const ids = new Set([...this.pending.keys()]);
      await Promise.all([...ids].map((id) => this._write(id)).concat([...this.chains.values()]));
    }

    /**
     * @param {{byId: Function, regions: Function}} registry PG.Registry, or a lookup that also knows
     *        My Pictures (byId('page-…') → {id, kind: 'page', w, h}, regions → [])
     * @param {(blob: Blob, w: number, h: number) => Promise<object|null>} decodeLayer PNG Blob → PaintRef of that size
     * @param {{lazy?: (sessionId: string, characterId: string) => boolean}} [opts] lazy sessions are not
     *        decoded now: they come back as {characterId, snapshot: null, load: () => Promise<snapshot>}
     *        (a 1350×900 layer is ~5 MB in memory, so My Pictures are decoded when opened)
     * @returns {Promise<Object<string, {characterId: string, snapshot: object|null, load?: Function}>>} by session id
     */
    async restoreAll(registry, decodeLayer, opts = {}) {
      if (!this.enabled) return {};
      let records = [];
      try {
        records = await this.db.all('autosave');
      } catch (e) {
        return {};
      }
      const out = {};
      for (const rec of records) {
        const characterId = rec.characterId || rec.id; // records from phase 1 have no characterId
        const def = registry.byId(characterId);
        if (!def) continue; // character no longer exists
        const known = new Set(registry.regions(def).map((r) => r.id));
        const fills = {};
        for (const [id, f] of Object.entries(rec.fills || {})) if (known.has(id) && validFill(f)) fills[id] = f;
        const W = def.w || 900;
        const H = def.h || 1350;
        const decode = async (blob) => {
          if (!blob) return null;
          try {
            return await decodeLayer(blob, W, H);
          } catch (e) {
            return null; // a damaged image never blocks the rest of the picture
          }
        };
        const build = async () => {
          const paint = await decode(rec.paint);
          const fill = await decode(rec.fill);
          return { fills, background, paint, strokeColors: paint ? rec.strokeColors || [] : [], fill, fillColors: fill ? rec.fillColors || [] : [] };
        };
        const background = typeof rec.background === 'string' ? rec.background : 'white';
        if (opts.lazy && opts.lazy(rec.id, characterId)) out[rec.id] = { characterId, snapshot: null, load: build };
        else out[rec.id] = { characterId, snapshot: await build() };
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
