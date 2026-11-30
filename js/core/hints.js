/**
 * hints.js — Counts how often each first-time hint was shown, so each shows at most twice.
 * Counts live in the 'progress' store as {id: 'hints', counts: {}}; without storage they are
 * kept in memory for the current visit.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  const MAX_SHOWS = 2;

  class HintStore {
    /** @param {object} db from PG.DB.open */
    constructor(db) {
      this.db = db;
      this.counts = null; // loaded lazily
    }

    async _load() {
      if (this.counts) return this.counts;
      this.counts = {};
      try {
        const rec = this.db && this.db.available ? await this.db.get('progress', 'hints') : null;
        if (rec && rec.counts) this.counts = { ...rec.counts };
      } catch (e) {
        /* storage unavailable: count in memory */
      }
      return this.counts;
    }

    /** @returns {Promise<boolean>} true while the hint has been shown fewer than 2 times */
    async shouldShow(id) {
      const counts = await this._load();
      return (counts[id] || 0) < MAX_SHOWS;
    }

    /** Records one showing of a hint. Never throws. */
    async markShown(id) {
      const counts = await this._load();
      counts[id] = (counts[id] || 0) + 1;
      try {
        if (this.db && this.db.available) await this.db.put('progress', { id: 'hints', counts: { ...counts } });
      } catch (e) {
        /* keep the in-memory count */
      }
    }
  }

  HintStore.MAX_SHOWS = MAX_SHOWS;
  PG.HintStore = HintStore;
})(typeof window !== 'undefined' ? window : globalThis);
