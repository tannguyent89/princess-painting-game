'use strict';
const test = require('node:test');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');
const assert = require('./helpers/assert');
const { ROOT } = require('./helpers/load');

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

/** Evaluates sw.js's PRECACHE and VERSION without running the worker. */
function swConstants() {
  const src = read('sw.js');
  const ctx = { self: { addEventListener() {} }, caches: {}, fetch() {}, location: { origin: 'x' } };
  vm.createContext(ctx);
  vm.runInContext(src + '\n;globalThis.__out = { PRECACHE, VERSION };', ctx);
  return ctx.__out;
}

function filesIndexLoads() {
  const html = read('index.html');
  const out = [];
  for (const m of html.matchAll(/<script src="([^"]+)"/g)) out.push(m[1]);
  for (const m of html.matchAll(/<link rel="(stylesheet|manifest|apple-touch-icon)" href="([^"]+)"/g)) out.push(m[2]);
  return out;
}

test('service worker precache covers every file index.html loads', () => {
  const { PRECACHE } = swConstants();
  const loaded = filesIndexLoads();
  assert.ok(loaded.length > 20, 'found ' + loaded.length);
  for (const f of loaded) assert.ok(PRECACHE.includes(f), 'not precached: ' + f);
  assert.ok(PRECACHE.includes('./') && PRECACHE.includes('index.html'));
});

test('precache entries all exist on disk and version is set', () => {
  const { PRECACHE, VERSION } = swConstants();
  assert.match(VERSION, /^v\d+\.\d+\.\d+$/);
  for (const f of PRECACHE) {
    const p = f === './' ? 'index.html' : f;
    assert.ok(fs.existsSync(path.join(ROOT, p)), 'missing file ' + f);
  }
  assert.equal(new Set(PRECACHE).size, PRECACHE.length, 'no duplicates');
});

test('manifest has required fields and icons exist', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.equal(m.name, 'Idol Hunters Paint Studio');
  assert.equal(m.short_name, 'Idol Hunters');
  assert.equal(m.display, 'standalone');
  assert.equal(m.start_url, './');
  assert.equal(m.scope, './');
  assert.equal(m.orientation, 'landscape');
  const sizes = m.icons.map((i) => i.sizes).sort();
  assert.deepEqual(sizes, ['180x180', '512x512']);
  for (const i of m.icons) assert.ok(fs.existsSync(path.join(ROOT, i.src)), 'icon missing ' + i.src);
  const html = read('index.html');
  assert.ok(html.includes('<meta name="apple-mobile-web-app-capable" content="yes">'));
  assert.ok(html.includes('<meta name="apple-mobile-web-app-title" content="Idol Hunters">'));
});

test('single-file build has no service worker or manifest', () => {
  // own output file: node --test runs test files in parallel with build.test.js
  execFileSync(process.execPath, [path.join(ROOT, 'tools/build-single.js'), 'dist/sw-check.html'], { cwd: ROOT });
  const html = read('dist/sw-check.html');
  assert.ok(!html.includes('rel="manifest"'), 'manifest link stripped');
  assert.ok(html.includes('window.PG_SINGLE_FILE = true;'), 'single-file flag set so the app skips service worker registration');
  assert.ok(read('script.js').includes('if (window.PG_SINGLE_FILE) return;'), 'registration honours the flag');
});
