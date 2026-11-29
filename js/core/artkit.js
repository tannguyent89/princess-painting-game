/**
 * artkit.js — Tiny SVG path builders used by character files.
 * Only primitive shapes live here; every character's drawing is hand-authored
 * in its own file under assets/characters/.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  const r1 = (n) => Math.round(n * 10) / 10;

  /**
   * A colorable region element.
   * @param {string} charId e.g. "luna"
   * @param {string} part one of PG.PARTS
   * @param {string} name unique within the character, e.g. "bun-l"
   * @param {string} d path data
   * @returns {string} `<path class="r" id="<charId>-<part>-<name>" data-part="<part>" d="…"/>`
   */
  function region(charId, part, name, d) {
    return `<path class="r" id="${charId}-${part}-${name}" data-part="${part}" d="${d}"/>`;
  }

  /** @returns {string} closed circle path */
  function circle(cx, cy, r) {
    return ellipse(cx, cy, r, r);
  }

  /** @returns {string} closed ellipse path */
  function ellipse(cx, cy, rx, ry) {
    return `M${r1(cx - rx)} ${r1(cy)}A${rx} ${ry} 0 1 0 ${r1(cx + rx)} ${r1(cy)}A${rx} ${ry} 0 1 0 ${r1(cx - rx)} ${r1(cy)}Z`;
  }

  /**
   * @param {number} points number of tips
   * @param {number} [inner=0.45] inner radius as a fraction of r
   * @param {number} [rot=0] rotation in degrees
   * @returns {string} closed star path
   */
  function star(cx, cy, r, points = 5, inner = 0.45, rot = 0) {
    let d = '';
    for (let i = 0; i < points * 2; i++) {
      const rad = i % 2 ? r * inner : r;
      const a = (Math.PI * i) / points - Math.PI / 2 + (rot * Math.PI) / 180;
      d += `${i ? 'L' : 'M'}${r1(cx + Math.cos(a) * rad)} ${r1(cy + Math.sin(a) * rad)}`;
    }
    return d + 'Z';
  }

  /**
   * Heart centred at (cx, cy) with half-width s.
   * @returns {string}
   */
  function heart(cx, cy, s) {
    return `M${r1(cx)} ${r1(cy + s)}C${r1(cx - s * 1.6)} ${r1(cy)} ${r1(cx - s * 0.9)} ${r1(cy - s * 1.1)} ${r1(cx)} ${r1(cy - s * 0.35)}C${r1(cx + s * 0.9)} ${r1(cy - s * 1.1)} ${r1(cx + s * 1.6)} ${r1(cy)} ${r1(cx)} ${r1(cy + s)}Z`;
  }

  /** Wraps markup in the standard ink style group. */
  function inkGroup(inner) {
    return `<g fill="#ffffff" stroke="#2a1f3d" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">${inner}</g>`;
  }

  /** Non-colorable detail lines (hair strands, folds, lashes). */
  function lines(inner) {
    return `<g class="lines" fill="none" stroke="#2a1f3d" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${inner}</g>`;
  }

  PG.Art = { region, circle, ellipse, star, heart, inkGroup, lines };
})(typeof window !== 'undefined' ? window : globalThis);
