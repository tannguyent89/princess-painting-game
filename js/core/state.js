/**
 * state.js — Pure functions over Snapshot objects, plus per-character sessions.
 * Snapshot = { fills: {regionId: Fill}, paint: ImageData|null, background: string }
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  /** @returns {object} a blank snapshot */
  function empty() {
    return { fills: {}, paint: null, background: 'white' };
  }

  /** @returns {object} copy of snap with one region filled */
  function withFill(snap, regionId, fill) {
    return { ...snap, fills: { ...snap.fills, [regionId]: fill } };
  }

  /**
   * Applies a theme: every region whose part is mapped gets that fill.
   * @param {object} snap
   * @param {{id:string, part:string}[]} regions
   * @param {Object<string, *>} themeMap part -> Fill
   */
  function withTheme(snap, regions, themeMap) {
    const fills = { ...snap.fills };
    for (const r of regions) if (themeMap[r.part]) fills[r.id] = themeMap[r.part];
    return { ...snap, fills };
  }

  function withBackground(snap, background) {
    return { ...snap, background };
  }

  function withPaint(snap, paint) {
    return { ...snap, paint };
  }

  /** @returns {number} integer 0–100: share of regions that have a fill */
  function completion(snap, regions) {
    if (!regions.length) return 0;
    const filled = regions.filter((r) => snap.fills[r.id]).length;
    return Math.round((100 * filled) / regions.length);
  }

  /**
   * Fills every region with pick(rng).
   * @param {(rng: () => number) => *} pick
   */
  function randomize(snap, regions, rng, pick) {
    const fills = { ...snap.fills };
    for (const r of regions) fills[r.id] = pick(rng);
    return { ...snap, fills };
  }

  PG.State = { empty, withFill, withTheme, withBackground, withPaint, completion, randomize };

  /** Keeps an independent undo history per character for the session. */
  class SessionStore {
    constructor() {
      this.map = new Map();
    }
    /** @returns {{history: PG.History}} */
    get(characterId) {
      if (!this.map.has(characterId)) {
        const history = new PG.History();
        history.reset(empty());
        this.map.set(characterId, { history });
      }
      return this.map.get(characterId);
    }
    clear(characterId) {
      this.map.delete(characterId);
    }
  }

  PG.SessionStore = SessionStore;
})(typeof window !== 'undefined' ? window : globalThis);
