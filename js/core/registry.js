/**
 * registry.js — Character registry.
 *
 * Every character file in assets/characters/ calls PG.Registry.register(def).
 * The registry validates each definition (fields, region ids, part vocabulary,
 * minimum detail) so a broken character fails loudly instead of rendering badly.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  /** Vocabulary for the data-part attribute of every colorable region. */
  PG.PARTS = ['hair', 'skin', 'eyes', 'eyewhite', 'eyebrows', 'lips', 'blush', 'top', 'sleeves', 'bottom', 'shoes', 'socks', 'jewelry', 'accessory', 'weapon', 'fur', 'markings'];

  /** Gallery categories, in display order. */
  PG.CATEGORIES = [
    { id: 'nova', label: 'NOVA★BLADE', emoji: '⭐' },
    { id: 'fang', label: 'Midnight Fang', emoji: '🌙' },
    { id: 'support', label: 'Supporting Cast', emoji: '💼' },
    { id: 'cute', label: 'Cute Critters', emoji: '🐾' },
  ];

  const HUMAN_PARTS = ['hair', 'skin', 'eyes', 'eyewhite', 'eyebrows', 'lips', 'top', 'sleeves', 'bottom', 'shoes', 'jewelry', 'accessory'];
  const CUTE_PARTS = ['eyes', 'accessory'];
  const MIN_HUMAN = 28;
  const MIN_CUTE = 14;
  const MIN_CUTE_DISTINCT = 3;

  let characters = [];

  /**
   * Extracts colorable regions (elements with class="r") from a def's SVG.
   * @param {{svg: string}} def
   * @returns {{id: string, part: string}[]} in order of appearance
   */
  function regions(def) {
    const out = [];
    const tagRe = /<[a-zA-Z]+\s[^>]*>/g;
    let m;
    while ((m = tagRe.exec(def.svg || ''))) {
      const tag = m[0];
      if (!/\sclass="r"/.test(tag)) continue;
      const id = (tag.match(/\sid="([^"]*)"/) || [])[1] || '';
      const part = (tag.match(/\sdata-part="([^"]*)"/) || [])[1] || '';
      out.push({ id, part });
    }
    return out;
  }

  /**
   * Validates a character definition.
   * @param {object} def CharacterDef
   * @returns {string[]} list of problems; empty when valid
   */
  function validate(def) {
    const errs = [];
    if (!def || typeof def !== 'object') return ['definition must be an object'];
    for (const f of ['id', 'name', 'role', 'bio', 'svg']) {
      if (typeof def[f] !== 'string' || !def[f].trim()) errs.push(`missing field: ${f}`);
    }
    if (def.id && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(def.id)) errs.push(`id must be kebab-case: ${def.id}`);
    if (!PG.CATEGORIES.some((c) => c.id === def.category)) errs.push(`unknown category: ${def.category}`);
    if (!def.signature || typeof def.signature !== 'object') errs.push('missing field: signature');
    if (errs.length) return errs;

    const regs = regions(def);
    const seen = new Set();
    const prefix = new RegExp(`^${def.id}-[a-z0-9-]+$`);
    for (const r of regs) {
      if (!prefix.test(r.id)) errs.push(`region id must start with "${def.id}-": ${r.id || '(empty)'}`);
      if (seen.has(r.id)) errs.push(`duplicate region id: ${r.id}`);
      seen.add(r.id);
      if (!PG.PARTS.includes(r.part)) errs.push(`unknown data-part "${r.part}" on ${r.id}`);
    }
    const parts = new Set(regs.map((r) => r.part));
    if (def.category === 'cute') {
      if (regs.length < MIN_CUTE) errs.push(`cute characters need at least ${MIN_CUTE} regions (has ${regs.length})`);
      for (const p of CUTE_PARTS) if (!parts.has(p)) errs.push(`missing required part: ${p}`);
      if (parts.size < MIN_CUTE_DISTINCT + CUTE_PARTS.length) errs.push(`cute characters need at least ${MIN_CUTE_DISTINCT + CUTE_PARTS.length} distinct parts`);
    } else {
      if (regs.length < MIN_HUMAN) errs.push(`characters need at least ${MIN_HUMAN} regions (has ${regs.length})`);
      for (const p of HUMAN_PARTS) if (!parts.has(p)) errs.push(`missing required part: ${p}`);
    }
    return errs;
  }

  /**
   * Registers a character. Throws on invalid or duplicate definitions.
   * @param {object} def CharacterDef
   */
  function register(def) {
    const errs = validate(def);
    if (errs.length) throw new Error(`Invalid character ${def && def.id}: ${errs.join('; ')}`);
    if (characters.some((c) => c.id === def.id)) throw new Error(`Duplicate character id: ${def.id}`);
    characters.push(Object.freeze(Object.assign({}, def)));
  }

  /** @returns {object[]} all characters in registration order */
  function all() {
    return characters.slice();
  }

  /** @returns {object|undefined} */
  function byId(id) {
    return characters.find((c) => c.id === id);
  }

  /**
   * Case-insensitive search over name, role and bio, optionally by category.
   * @param {string} query
   * @param {string} category category id or 'all'
   */
  function search(query, category) {
    const q = (query || '').trim().toLowerCase();
    return characters.filter((c) => {
      if (category && category !== 'all' && c.category !== category) return false;
      if (!q) return true;
      return [c.name, c.role, c.bio].some((s) => s.toLowerCase().includes(q));
    });
  }

  /**
   * Next/previous character, wrapping around.
   * @param {string} id current id
   * @param {1|-1} dir
   * @param {object[]} [list] defaults to all()
   */
  function neighbor(id, dir, list) {
    const arr = list && list.length ? list : characters;
    const i = arr.findIndex((c) => c.id === id);
    const n = arr.length;
    return arr[(((i < 0 ? 0 : i + dir) % n) + n) % n];
  }

  PG.Registry = { register, validate, all, byId, search, neighbor, regions, _reset: () => (characters = []) };
})(typeof window !== 'undefined' ? window : globalThis);
