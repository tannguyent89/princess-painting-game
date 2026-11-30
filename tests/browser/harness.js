/**
 * Minimal in-browser test harness. Tests run sequentially after load.
 * document.title becomes "PASS <n>" or "FAIL <failed>/<total>"; #summary mirrors it.
 */
(function () {
  'use strict';
  const tests = [];
  window.test = (name, fn) => tests.push({ name, fn });
  const fmt = (v) => {
    try {
      return JSON.stringify(v);
    } catch (e) {
      return String(v);
    }
  };
  window.assert = {
    ok(v, msg) {
      if (!v) throw new Error(msg || 'expected truthy, got ' + fmt(v));
    },
    equal(a, b, msg) {
      if (a !== b) throw new Error((msg ? msg + ': ' : '') + 'expected ' + fmt(b) + ', got ' + fmt(a));
    },
    deepEqual(a, b, msg) {
      if (fmt(a) !== fmt(b)) throw new Error((msg ? msg + ': ' : '') + 'expected ' + fmt(b) + ', got ' + fmt(a));
    },
  };
  /** Fresh fixture element for a test. */
  window.fixture = (w = 400, h = 600) => {
    const el = document.createElement('div');
    el.className = 'fixture';
    el.style.cssText = 'width:' + w + 'px;height:' + h + 'px;position:relative;overflow:auto;';
    document.getElementById('fixtures').appendChild(el);
    return el;
  };
  /** App iframes register the offline service worker for the whole origin; never let one serve stale files to tests. */
  async function clearServiceWorkers() {
    if (!navigator.serviceWorker) return false;
    const controlled = !!navigator.serviceWorker.controller;
    for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
    for (const k of await caches.keys()) if (k.startsWith('idol-hunters-')) await caches.delete(k);
    return controlled;
  }

  window.addEventListener('load', async () => {
    if (await clearServiceWorkers()) {
      location.reload(); // this page was served by a stale worker: start again from the network
      return;
    }
    const list = document.getElementById('results');
    let failed = 0;
    for (const t of tests) {
      window.scrollTo(0, 0); // fixtures sit at the page top; a restored scroll position would hide them
      const li = document.createElement('li');
      try {
        await t.fn();
        li.textContent = '✔ ' + t.name;
      } catch (e) {
        failed++;
        li.textContent = '✖ ' + t.name + ' — ' + (e && e.message);
        li.style.color = '#c00';
      }
      list.appendChild(li);
      document.getElementById('fixtures').innerHTML = '';
    }
    await clearServiceWorkers();
    const summary = failed ? 'FAIL ' + failed + '/' + tests.length : 'PASS ' + tests.length;
    document.title = summary;
    document.getElementById('summary').textContent = summary;
  });
})();
