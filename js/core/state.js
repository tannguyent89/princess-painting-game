/**
 * state.js — Pure functions over Snapshot objects, plus per-character sessions.
 * Snapshot = { fills: {regionId: Fill}, paint: PaintRef|null, fill: PaintRef|null, fillColors: string[],
 *              background: string, strokeColors: string[] }
 * fill is the bucket layer of a grown-up's own picture (My Pictures); characters use fills instead.
 * strokeColors lists the colors of strokes currently visible in the paint layer (lowercase hex or 'rainbow').
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  /** @returns {object} a blank snapshot */
  function empty() {
    return { fills: {}, paint: null, fill: null, fillColors: [], background: 'white', strokeColors: [] };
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

  /** Sets the paint layer; clearing it (null) also forgets the stroke colors. */
  function withPaint(snap, paint) {
    return paint ? { ...snap, paint } : { ...snap, paint: null, strokeColors: [] };
  }

  /**
   * Records a finished stroke: new paint plus the stroke's color(s).
   * @param {string|string[]} color hex or 'rainbow' (a gradient stroke passes both ends)
   */
  function withStroke(snap, paint, color) {
    const add = [].concat(color).map((c) => String(c).toLowerCase());
    const strokeColors = [...new Set((snap.strokeColors || []).concat(add))];
    return { ...snap, paint, strokeColors };
  }

  /**
   * Records a bucket fill on a picture's fill layer.
   * @param {string|string[]} color hex (a gradient passes both ends)
   */
  function withLayerFill(snap, fill, color) {
    const add = [].concat(color).map((c) => String(c).toLowerCase());
    return { ...snap, fill, fillColors: [...new Set((snap.fillColors || []).concat(add))] };
  }

  /** @returns {string[]} every color visible in the picture: fills (gradient ends) and strokes */
  function usedColors(snap) {
    const out = new Set((snap.strokeColors || []).concat(snap.fillColors || []));
    for (const f of Object.values(snap.fills)) {
      if (typeof f === 'string') out.add(f.toLowerCase());
      else if (f && f.type === 'gradient') {
        out.add(f.from.toLowerCase());
        out.add(f.to.toLowerCase());
      }
    }
    return [...out];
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

  PG.State = { empty, withLayerFill, withFill, withTheme, withBackground, withPaint, withStroke, usedColors, completion, randomize };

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
