/**
 * sw.js — Service worker: caches every app file so the game opens offline from the iPad home screen.
 *
 * Bump VERSION on every release. A new version installs in the background and takes over on the
 * next launch (no skipWaiting), so a game in progress never mixes old and new files.
 * Only the app's own files are fetched; nothing else ever leaves the device.
 */
const VERSION = 'v2.2.0';
const CACHE = 'idol-hunters-' + VERSION;

// Every file index.html loads (tests/sw.test.js checks this list stays complete).
const PRECACHE = [
  './',
  'index.html',
  'manifest.webmanifest',
  'assets/icons/icon-180.png',
  'style.css',
  'js/core/registry.js',
  'js/core/artkit.js',
  'js/core/colors.js',
  'js/core/history.js',
  'js/core/state.js',
  'js/core/db.js',
  'js/core/artstore.js',
  'js/core/autosave.js',
  'js/core/backup.js',
  'js/core/challenge.js',
  'js/core/geometry.js',
  'js/core/backgrounds.js',
  'js/core/install.js',
  'js/core/hints.js',
  'js/core/paint.js',
  'js/core/lineart.js',
  'js/core/pages.js',
  'assets/characters/luna.js',
  'assets/characters/seri.js',
  'assets/characters/kiki.js',
  'assets/characters/kai.js',
  'assets/characters/dex.js',
  'assets/characters/ren.js',
  'assets/characters/mina.js',
  'assets/characters/bo.js',
  'assets/characters/mochi.js',
  'assets/characters/boba.js',
  'js/ui/sound.js',
  'js/ui/brushes.js',
  'js/ui/stage.js',
  'js/ui/panels.js',
  'js/ui/screens.js',
  'js/ui/home.js',
  'js/ui/colorscreen.js',
  'js/ui/myart.js',
  'js/ui/grownups.js',
  'js/ui/hints.js',
  'js/ui/pageimport.js',
  'js/ui/exporter.js',
  'script.js',
  'assets/icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  // cache: 'reload' skips the browser's HTTP cache (GitHub Pages sends max-age=600), so a new
  // version never stores files left over from the previous one
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE.map((u) => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('idol-hunters-') && k !== CACHE).map((k) => caches.delete(k)))),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then((cache) => cache.match(req, { ignoreSearch: req.mode === 'navigate' }).then((hit) => {
      if (hit) return hit;
      return fetch(req).catch(() => (req.mode === 'navigate' ? cache.match('index.html') : Response.error()));
    })),
  );
});
