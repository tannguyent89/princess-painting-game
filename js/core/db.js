/**
 * db.js — Small promise API over a storage backend.
 *
 * In the browser the backend is IndexedDB (room for many pictures, unlike localStorage's ~5 MB);
 * in Node tests it is an in-memory fake with an optional quota. Every method rejects with an
 * Error named 'UnavailableError' (storage could not be opened) or 'QuotaExceededError' (full),
 * so callers can show a friendly message instead of crashing.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  const STORES = ['art', 'autosave', 'progress', 'pages'];

  function named(name, message) {
    const e = new Error(message || name);
    e.name = name;
    return e;
  }

  const isBlob = (v) => typeof Blob !== 'undefined' && v instanceof Blob;

  /** Approximate stored size: JSON text plus the bytes of any Blobs. */
  function sizeOf(value) {
    let blobs = 0;
    const json = JSON.stringify(value, (k, v) => {
      if (isBlob(v)) {
        blobs += v.size;
        return 0;
      }
      return v;
    });
    return (json ? json.length : 0) + blobs;
  }

  /**
   * In-memory backend for tests.
   * @param {{failOpen?: boolean, quotaBytes?: number}} [opts]
   */
  function memoryBackend(opts = {}) {
    const data = {};
    STORES.forEach((s) => (data[s] = new Map()));
    const total = () => STORES.reduce((n, s) => n + [...data[s].values()].reduce((m, v) => m + sizeOf(v), 0), 0);
    return {
      async open() {
        if (opts.failOpen) throw named('UnavailableError', 'storage blocked');
      },
      async get(store, key) {
        return data[store].get(key);
      },
      async put(store, value) {
        const prev = data[store].get(value.id);
        const next = total() - (prev ? sizeOf(prev) : 0) + sizeOf(value);
        if (opts.quotaBytes !== undefined && next > opts.quotaBytes) throw named('QuotaExceededError', 'quota exceeded');
        data[store].set(value.id, { ...value });
      },
      async delete(store, key) {
        return data[store].delete(key);
      },
      async all(store) {
        return [...data[store].values()];
      },
      async clear(store) {
        data[store].clear();
      },
    };
  }

  /** Real IndexedDB backend; creates any missing object store (keyPath "id") when opened at a newer version, keeping existing data. Version 2 added "pages". */
  function idbBackend(name = 'idol-hunters', version = 2) {
    let db = null;
    const req = (r) => new Promise((res, rej) => {
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    // resolve after the transaction commits so quota errors surface here
    const run = (store, mode, fn) => new Promise((res, rej) => {
      const tx = db.transaction(store, mode);
      let out;
      Promise.resolve(fn(tx.objectStore(store))).then((v) => (out = v), rej);
      tx.oncomplete = () => res(out);
      tx.onabort = tx.onerror = () => rej(tx.error || named('UnavailableError'));
    });
    return {
      open() {
        return new Promise((res, rej) => {
          if (!root.indexedDB) return rej(named('UnavailableError', 'no IndexedDB'));
          let r;
          try {
            r = root.indexedDB.open(name, version);
          } catch (e) {
            return rej(named('UnavailableError', e.message));
          }
          r.onupgradeneeded = () => STORES.forEach((s) => {
            if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' });
          });
          r.onsuccess = () => {
            db = r.result;
            res();
          };
          r.onerror = () => rej(named('UnavailableError', r.error && r.error.message));
          r.onblocked = () => rej(named('UnavailableError', 'blocked'));
        });
      },
      get: (store, key) => run(store, 'readonly', (os) => req(os.get(key))),
      put: (store, value) => run(store, 'readwrite', (os) => req(os.put(value)).then(() => undefined)),
      delete: (store, key) => run(store, 'readwrite', async (os) => {
        const had = (await req(os.count(key))) > 0;
        if (had) await req(os.delete(key));
        return had;
      }),
      all: (store) => run(store, 'readonly', (os) => req(os.getAll())),
      clear: (store) => run(store, 'readwrite', (os) => req(os.clear()).then(() => undefined)),
      /** Closes the connection (lets a newer version open). */
      close: () => db && db.close(),
    };
  }

  /**
   * Opens a DB over a backend. Never rejects: on failure the DB has available=false
   * and its methods reject with UnavailableError. An open that never answers (Chrome on
   * file:// pages) gives up after timeoutMs, so the game never waits forever for storage.
   * @param {{timeoutMs?: number}} [opts]
   * @returns {Promise<{available: boolean, get, put, delete, all, clear}>}
   */
  async function open(backend, opts = {}) {
    const timeoutMs = opts.timeoutMs !== undefined ? opts.timeoutMs : 3000;
    let available = true;
    let timer;
    try {
      await Promise.race([
        backend.open(),
        new Promise((_, rej) => (timer = setTimeout(() => rej(named('UnavailableError', 'storage did not open')), timeoutMs))),
      ]);
    } catch (e) {
      available = false;
    } finally {
      clearTimeout(timer);
    }
    const wrap = (method) => async (...args) => {
      if (!available) throw named('UnavailableError', 'storage unavailable');
      try {
        return await backend[method](...args);
      } catch (e) {
        if (e && (e.name === 'QuotaExceededError' || e.code === 22)) throw named('QuotaExceededError', e.message);
        throw e && e.name ? e : named('UnavailableError', String(e));
      }
    };
    return { available, get: wrap('get'), put: wrap('put'), delete: wrap('delete'), all: wrap('all'), clear: wrap('clear') };
  }

  /** The app's default store: IndexedDB "idol-hunters". */
  function openDefault() {
    return open(idbBackend());
  }

  PG.DB = { STORES, open, openDefault, memoryBackend, idbBackend, sizeOf };
})(typeof window !== 'undefined' ? window : globalThis);
