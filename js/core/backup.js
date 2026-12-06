/**
 * backup.js — Grown-up backup: every store exported to one JSON file (images inlined as
 * data URLs) and imported back, merging by id without overwriting anything already there.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  const APP = 'idol-hunters';
  const VERSION = 1;
  const isBlob = (v) => typeof Blob !== 'undefined' && v instanceof Blob;

  async function blobToDataURL(blob) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return 'data:' + (blob.type || 'application/octet-stream') + ';base64,' + btoa(bin);
  }

  function dataURLToBlob(url, type) {
    const b64 = String(url).split(',')[1] || '';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: type || '' });
  }

  /** Deep copy with Blobs replaced by {__blob, type}. */
  async function encode(v) {
    if (isBlob(v)) return { __blob: await blobToDataURL(v), type: v.type };
    if (Array.isArray(v)) return Promise.all(v.map(encode));
    if (v && typeof v === 'object') {
      const out = {};
      for (const [k, x] of Object.entries(v)) out[k] = await encode(x);
      return out;
    }
    return v;
  }

  function decode(v) {
    if (v && typeof v === 'object' && typeof v.__blob === 'string') return dataURLToBlob(v.__blob, v.type);
    if (Array.isArray(v)) return v.map(decode);
    if (v && typeof v === 'object') {
      const out = {};
      for (const [k, x] of Object.entries(v)) out[k] = decode(x);
      return out;
    }
    return v;
  }

  /** @returns {Promise<Blob>} application/json backup of every store */
  async function exportAll(db) {
    const stores = {};
    for (const s of PG.DB.STORES) stores[s] = await encode(await db.all(s));
    const doc = { app: APP, version: VERSION, exportedAt: new Date().toISOString(), stores };
    return new Blob([JSON.stringify(doc)], { type: 'application/json' });
  }

  function valid(doc) {
    if (!doc || doc.app !== APP || doc.version !== VERSION || !doc.stores || typeof doc.stores !== 'object') return false;
    return PG.DB.STORES.every((s) => doc.stores[s] === undefined || (Array.isArray(doc.stores[s]) && doc.stores[s].every((r) => r && typeof r.id === 'string')));
  }

  const optBlob = (v) => v === null || v === undefined || isBlob(v);
  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

  /** Shape checks per store, run on decoded records so a broken record never reaches the device. */
  const RECORD_OK = {
    art: (r) => typeof r.characterId === 'string' && isBlob(r.thumb) && isBlob(r.png) && isObj(r.state) && isObj(r.state.fills),
    autosave: (r) => isObj(r.fills) && optBlob(r.paint) && optBlob(r.fill),
    progress: () => true,
    pages: (r) => Number.isInteger(r.w) && Number.isInteger(r.h) && isBlob(r.ink) && isBlob(r.thumb),
  };

  /** An autosave with nothing in it (just looked at, never colored) may be replaced by a backup. */
  const isBlankAutosave = (r) => !r.paint && !r.fill && (!r.fills || Object.keys(r.fills).length === 0);

  /**
   * Imports a backup. Decodes and checks every record before writing anything; merges by id
   * without overwriting existing pictures (a blank autosave on this device may be replaced).
   * @returns {Promise<{ok: true, added: number} | {ok: false, error: 'invalid'|'quota'}>} added = new pictures
   */
  async function importAll(db, blob) {
    let doc;
    try {
      doc = JSON.parse(await blob.text());
    } catch (e) {
      return { ok: false, error: 'invalid' };
    }
    if (!valid(doc)) return { ok: false, error: 'invalid' };
    const decoded = {};
    try {
      for (const s of PG.DB.STORES) {
        decoded[s] = (doc.stores[s] || []).map(decode);
        if (!decoded[s].every((r) => RECORD_OK[s](r))) return { ok: false, error: 'invalid' };
      }
    } catch (e) {
      return { ok: false, error: 'invalid' }; // e.g. an image that isn't valid base64
    }
    let added = 0;
    try {
      for (const s of PG.DB.STORES) {
        for (const rec of decoded[s]) {
          const existing = await db.get(s, rec.id);
          if (existing && !(s === 'autosave' && isBlankAutosave(existing))) continue; // never overwrite real work
          await db.put(s, rec);
          if (s === 'art') added++;
        }
      }
    } catch (e) {
      return { ok: false, error: e && e.name === 'QuotaExceededError' ? 'quota' : 'invalid' };
    }
    return { ok: true, added };
  }

  PG.Backup = { export: exportAll, import: importAll };
})(typeof window !== 'undefined' ? window : globalThis);
