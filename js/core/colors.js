/**
 * colors.js — Palette data and color helpers.
 *
 * A Fill is either a "#rrggbb" string or
 * { type: 'gradient', from: '#rrggbb', to: '#rrggbb', angle: degrees }.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  const c = (name, hex) => ({ name, hex });

  /** 56 preset colors in rows of 8. */
  const PRESETS = [
    // pinks
    c('Blush', '#ffd6e7'), c('Bubblegum', '#ffb3d1'), c('Idol Pink', '#ff7eb6'), c('Hot Pink', '#ff4f9a'),
    c('Raspberry', '#e0307a'), c('Rose', '#c2185b'), c('Peony', '#f8a5c2'), c('Coral Pink', '#ff8fa3'),
    // purples
    c('Lavender', '#e6d5ff'), c('Lilac', '#cdb4ff'), c('Orchid', '#b388ff'), c('Violet', '#8b5cf6'),
    c('Grape', '#6d28d9'), c('Plum', '#4c1d95'), c('Mauve', '#c08497'), c('Wisteria', '#a78bfa'),
    // blues
    c('Baby Blue', '#cfe8ff'), c('Sky', '#8ecae6'), c('Azure', '#4ea8de'), c('Cobalt', '#2563eb'),
    c('Navy', '#1e3a8a'), c('Midnight', '#172554'), c('Periwinkle', '#a5b4fc'), c('Teal', '#14b8a6'),
    // greens
    c('Mint', '#c7f9cc'), c('Pistachio', '#a7e8a0'), c('Matcha', '#84cc16'), c('Emerald', '#10b981'),
    c('Jade', '#047857'), c('Forest', '#14532d'), c('Sage', '#9caf88'), c('Aqua', '#7ee8fa'),
    // yellows & oranges
    c('Cream', '#fff4cc'), c('Lemon', '#fde68a'), c('Sunshine', '#facc15'), c('Gold', '#e0a800'),
    c('Peach', '#ffcba4'), c('Apricot', '#fdba74'), c('Tangerine', '#fb923c'), c('Amber', '#d97706'),
    // reds & browns
    c('Cherry', '#ef4444'), c('Ruby', '#b91c1c'), c('Wine', '#7f1d1d'), c('Brick', '#a3472a'),
    c('Caramel', '#b5651d'), c('Chocolate', '#6b3e26'), c('Espresso', '#3b2416'), c('Salmon', '#fa8072'),
    // skin tones
    c('Porcelain', '#ffe9dc'), c('Ivory', '#fbd9c2'), c('Fair', '#f5c6a5'), c('Light Tan', '#e8b08a'),
    c('Tan', '#d39b72'), c('Golden Brown', '#b07a52'), c('Deep Brown', '#7d4f33'), c('Ebony', '#4a2c1d'),
    // neutrals
    c('White', '#ffffff'), c('Snow', '#f4f4f8'), c('Silver', '#cbd5e1'), c('Gray', '#94a3b8'),
    c('Slate', '#64748b'), c('Charcoal', '#334155'), c('Ink', '#1f1b2e'), c('Black', '#000000'),
  ];

  /** Saturated neon set used in Neon Mode. */
  const NEON = [
    c('Neon Pink', '#ff2bd6'), c('Laser Magenta', '#ff00a8'), c('Electric Rose', '#ff3d7f'), c('Neon Red', '#ff1744'),
    c('Neon Orange', '#ff6d00'), c('Volt Yellow', '#f9ff00'), c('Acid Lime', '#b6ff00'), c('Neon Green', '#39ff14'),
    c('Toxic Mint', '#00ffa3'), c('Cyber Cyan', '#00f0ff'), c('Electric Blue', '#2979ff'), c('Ultraviolet', '#7c4dff'),
    c('Neon Purple', '#b026ff'), c('Plasma Violet', '#d500f9'), c('Glow White', '#f5f0ff'), c('Blacklight', '#14001f'),
  ];

  const g = (name, from, to, angle) => ({ name, from, to, angle });
  const GRADIENTS = [
    g('Cotton Candy', '#ffb3d9', '#b3d9ff', 90), g('Galaxy', '#3a0ca3', '#f72585', 135),
    g('Sunset Idol', '#ff7e5f', '#feb47b', 90), g('Mermaid', '#43e8d8', '#7b2ff7', 135),
    g('Lavender Haze', '#e0c3fc', '#8ec5fc', 90), g('Peach Soda', '#ffd1a9', '#ff8fb1', 45),
    g('Mint Pop', '#d4fc79', '#96e6a1', 90), g('Midnight Neon', '#0f0c29', '#ff00cc', 135),
    g('Golden Hour', '#f6d365', '#fda085', 90), g('Rose Gold', '#f4c4c4', '#b76e79', 45),
  ];

  const grad = (from, to, angle = 90) => ({ type: 'gradient', from, to, angle });

  /** Pre-designed themes: every part in PG.PARTS gets a fill. */
  const THEMES = [
    { id: 'pastel-dream', name: 'Pastel Dream', map: { hair: '#cdb4ff', skin: '#ffe9dc', eyes: '#8ecae6', eyewhite: '#ffffff', eyebrows: '#a78bfa', lips: '#ff8fa3', blush: '#ffd6e7', top: '#ffb3d1', sleeves: '#e6d5ff', bottom: '#cfe8ff', shoes: '#ffffff', socks: '#fff4cc', jewelry: '#fde68a', accessory: '#c7f9cc', weapon: grad('#ffb3d9', '#b3d9ff'), fur: '#fff4cc', markings: '#ffb3d1' } },
    { id: 'neon-stage', name: 'Neon Stage', map: { hair: '#ff2bd6', skin: '#fbd9c2', eyes: '#00f0ff', eyewhite: '#ffffff', eyebrows: '#b026ff', lips: '#ff1744', blush: '#ff3d7f', top: '#14001f', sleeves: '#7c4dff', bottom: '#2979ff', shoes: '#39ff14', socks: '#f9ff00', jewelry: '#f9ff00', accessory: '#00ffa3', weapon: grad('#0f0c29', '#ff00cc', 135), fur: '#00f0ff', markings: '#ff2bd6' } },
    { id: 'midnight-hunter', name: 'Midnight Hunter', map: { hair: '#1f1b2e', skin: '#f5c6a5', eyes: '#8b5cf6', eyewhite: '#ffffff', eyebrows: '#1f1b2e', lips: '#c2185b', blush: '#f8a5c2', top: '#172554', sleeves: '#4c1d95', bottom: '#334155', shoes: '#000000', socks: '#64748b', jewelry: '#cbd5e1', accessory: '#b91c1c', weapon: grad('#cbd5e1', '#6d28d9', 135), fur: '#334155', markings: '#8b5cf6' } },
    { id: 'cherry-blossom', name: 'Cherry Blossom', map: { hair: '#6b3e26', skin: '#ffe9dc', eyes: '#b5651d', eyewhite: '#ffffff', eyebrows: '#3b2416', lips: '#e0307a', blush: '#ffb3d1', top: '#ffd6e7', sleeves: '#ffffff', bottom: '#f8a5c2', shoes: '#c2185b', socks: '#ffffff', jewelry: '#e0a800', accessory: '#a7e8a0', weapon: grad('#f4c4c4', '#b76e79', 45), fur: '#ffd6e7', markings: '#ff7eb6' } },
    { id: 'ocean-pop', name: 'Ocean Pop', map: { hair: '#4ea8de', skin: '#fbd9c2', eyes: '#14b8a6', eyewhite: '#ffffff', eyebrows: '#1e3a8a', lips: '#fa8072', blush: '#ffcba4', top: '#7ee8fa', sleeves: '#cfe8ff', bottom: '#2563eb', shoes: '#fde68a', socks: '#ffffff', jewelry: '#c7f9cc', accessory: '#fb923c', weapon: grad('#43e8d8', '#7b2ff7', 135), fur: '#8ecae6', markings: '#2563eb' } },
    { id: 'golden-hour', name: 'Golden Hour', map: { hair: '#e0a800', skin: '#d39b72', eyes: '#6b3e26', eyewhite: '#ffffff', eyebrows: '#6b3e26', lips: '#a3472a', blush: '#fdba74', top: '#fb923c', sleeves: '#fde68a', bottom: '#7f1d1d', shoes: '#3b2416', socks: '#fff4cc', jewelry: '#facc15', accessory: '#b91c1c', weapon: grad('#f6d365', '#fda085'), fur: '#fdba74', markings: '#b5651d' } },
  ];

  /** @returns {boolean} true for "#rrggbb" */
  function isHex(s) {
    return typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s);
  }

  /**
   * HSL (h 0–360, s/l 0–100) to "#rrggbb".
   * @returns {string}
   */
  function hslToHex(h, s, l) {
    s /= 100;
    l /= 100;
    const k = (n) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    const to = (x) => Math.round(x * 255).toString(16).padStart(2, '0');
    return `#${to(f(0))}${to(f(8))}${to(f(4))}`;
  }

  /**
   * Random palette color (presets ∪ neon).
   * @param {() => number} rng returns [0,1)
   * @returns {string}
   */
  function randomColor(rng = Math.random) {
    const pool = PRESETS.concat(NEON);
    return pool[Math.floor(rng() * pool.length) % pool.length].hex;
  }

  /** @returns {string} comparison key for a Fill */
  function fillKey(f) {
    if (typeof f === 'string') return f.toLowerCase();
    return `g:${f.from.toLowerCase()}:${f.to.toLowerCase()}:${f.angle}`;
  }

  /** Most-recently-used fills, newest first, without duplicates. */
  class RecentColors {
    constructor(max = 10, initial = []) {
      this.max = max;
      this.items = [];
      (initial || []).slice().reverse().forEach((f) => this.push(f));
    }
    /** @param {string|object} fill */
    push(fill) {
      if (!fill || (typeof fill === 'string' && !isHex(fill))) return;
      const key = fillKey(fill);
      this.items = [fill].concat(this.items.filter((f) => fillKey(f) !== key)).slice(0, this.max);
    }
    list() {
      return this.items.slice();
    }
    toJSON() {
      return this.list();
    }
  }

  PG.Colors = { PRESETS, NEON, GRADIENTS, THEMES, isHex, hslToHex, randomColor, fillKey, RecentColors };
})(typeof window !== 'undefined' ? window : globalThis);
