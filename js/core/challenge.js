/**
 * challenge.js — Coloring Challenge: a random character, a 5-color palette
 * and a countdown. Scoring turns completion into 0–3 stars.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  const TITLES = [
    'Neon Night Concert', 'Cherry Blossom Fan Meet', 'Midnight Hunt', 'Summer Festival Stage',
    'Winter Wonderland Showcase', 'Galaxy World Tour', 'Rainy Day Dance Practice', 'Sunset Rooftop Encore',
    'Candy Pop Music Video', 'Ocean Breeze Photoshoot',
  ];

  /**
   * @param {() => number} rng
   * @param {{id: string}[]} characters
   * @returns {{characterId: string, title: string, palette: string[], durationSec: number}}
   */
  function create(rng, characters) {
    const pick = (arr) => arr[Math.floor(rng() * arr.length) % arr.length];
    const pool = PG.Colors.PRESETS.concat(PG.Colors.NEON).map((c) => c.hex).filter((h) => h !== '#ffffff');
    const palette = [];
    while (palette.length < 5) {
      const h = pick(pool);
      if (!palette.includes(h)) palette.push(h);
    }
    return { characterId: pick(characters).id, title: pick(TITLES), palette, durationSec: 180 };
  }

  /**
   * @param {{completion: number, offPaletteUses: number}} result
   * @returns {{stars: number, message: string}}
   */
  function score({ completion, offPaletteUses }) {
    let stars = completion >= 95 ? 3 : completion >= 70 ? 2 : completion >= 40 ? 1 : 0;
    if (offPaletteUses > 0) stars = Math.max(0, stars - 1);
    const messages = ['Keep practicing, rookie hunter!', 'Nice start — the fans noticed!', 'Great job — encore worthy!', 'Perfect performance — superstar!'];
    let message = messages[stars];
    if (offPaletteUses > 0) message += ' (−1★ for colors outside the challenge palette)';
    return { stars, message };
  }

  /**
   * Counts used colors that are not in the challenge palette.
   * @param {Iterable<string>} used lowercase hexes (or markers like 'rainbow')
   * @param {string[]} palette
   * @returns {number}
   */
  function offPalette(used, palette) {
    const allowed = new Set(palette.map((h) => h.toLowerCase()));
    let n = 0;
    for (const u of used) if (!allowed.has(String(u).toLowerCase())) n++;
    return n;
  }

  PG.Challenge = { create, score, offPalette, TITLES };
})(typeof window !== 'undefined' ? window : globalThis);
