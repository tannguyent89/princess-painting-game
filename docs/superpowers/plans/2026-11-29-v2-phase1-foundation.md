# v2 Phase 1: Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the 8 known v1 issues, move saving to IndexedDB with autosave and backup, and make the game an installable offline web app served from GitHub Pages for the iPad.

**Architecture:** This builds on the v1 codebase: classic scripts on `window.PG`, `js/core` pure and Node-tested, `js/ui` DOM and browser-tested. A new storage layer, `PG.DB`, sits over a swappable backend: real IndexedDB in the browser, an in-memory fake in Node. `PG.ArtStore`, `PG.Autosave` and `PG.Backup` build on it and replace the localStorage `PG.GalleryStore`. A service worker precaches every app file. It registers only on http(s), so `file://` keeps working. The v1 UI stays in this phase; the kid redesign is Phase 2.

**Tech Stack:** HTML/CSS/vanilla JS (ES2020), IndexedDB, Service Worker, Web App Manifest, `node --test`, the in-browser harness `tests/browser.html` (run headless via Edge `--dump-dom`), `gh` CLI for Pages.

**Spec:** `docs/superpowers/specs/2026-11-29-kids-ipad-game-design.md` (sections 3, 6.0, 6.1, 6.2, 7 Phase 1). The install-help banner and grown-up corner from 6.2 ship in Phase 2 with the redesign; Phase 1 puts Backup/Restore in the My Gallery dialog.

## Global Constraints

- HTML, CSS and vanilla JS classic scripts on `window.PG`. No frameworks, no modules, no build step needed to run. `file://` must still work, without the service worker.
- Target: **iPad (A16, 11th generation)**, current iPadOS, Safari launched from the home screen (standalone).
- Hosting: GitHub Pages from the root of `master` of `github.com/tannguyent89/princess-painting-game`. If Pages can't be enabled, stop and report; don't pick another host.
- Storage: IndexedDB object stores `art`, `autosave`, `progress`. Call `navigator.storage.persist()`. No v1 localStorage migration.
- Opening a saved picture never touches live work. **Save always adds a new entry**, never overwrites. Deleting happens only in My Art.
- Autosave fires 1 s after each committed change, and on `visibilitychange` → hidden. Undo history isn't persisted.
- Service worker: cache-first, versioned cache name from a `VERSION` constant bumped every release. No network requests beyond the app's own files.
- All art stays original. Never use the KPop Demon Hunters / HUNTR/X characters, names or look.
- No button may look tappable and do nothing. The every-button browser test must stay green.
- Test commands:
  - `node --test "tests/*.test.js"`
  - the browser suite: serve the repo root on `http://127.0.0.1:8123/` and dump `tests/browser.html` with headless Edge; the `#summary` heading reads `PASS n`

## Review Focus

1. **IndexedDB unavailable** (open throws or is blocked) → painting still works, Save shows "Saving is unavailable in this browser", autosave quietly does nothing. Test in Task 3 (`db with failing backend reports unavailable`) and Task 4 (`autosave with no db is a no-op`).
2. **App killed right after an edit** → the last committed state comes back on relaunch, because the hidden-page flush writes immediately. Test in Task 4 (`visibility hidden flushes pending save immediately`).
3. **A new version deployed while an old one is cached** → every file the page loads is precached, so the offline app never mixes versions. Test in Task 5 (`service worker precache covers every file index.html loads`).
4. **A malformed or foreign backup file imported** → friendly error and no data changed. Test in Task 4 (`import rejects malformed file without writing`).
5. **Autosave restored after artwork changed** (a saved region id no longer exists) → unknown ids are ignored and the character loads. Test in Task 4 (`restore drops fills for unknown regions`).

---

## File Structure

```
js/core/db.js           PG.DB: promise API over a backend; PG.DB.memoryBackend(); PG.DB.idbBackend(name)
js/core/artstore.js     PG.ArtStore: saved pictures (art store); messages; quota handling
js/core/autosave.js     PG.Autosave: debounced per-character autosave + restore
js/core/backup.js       PG.Backup: export all stores to JSON Blob, import with merge
js/core/state.js        (modify) add strokeColors to Snapshot, PG.State.usedColors(snap)
js/core/gallery.js      (delete) replaced by artstore.js
js/ui/stage.js          (modify) redo ends stroke; second-finger state machine; strokeColors; seed()
js/ui/panels.js         (modify) modal stack: only topmost handles Escape; PG.Panels.anyOverlayOpen()
script.js               (modify) in-flight guards, overlay-aware shortcuts, ArtStore/Autosave/Backup wiring, SW registration
sw.js                   service worker (precache list + VERSION)
manifest.webmanifest    web app manifest
assets/icons/icon.svg, icon-180.png, icon-512.png   original star+mic emblem
tools/make-icons.sh     renders icon PNGs from icon.svg with headless Edge
.nojekyll               serve files as-is on Pages
docs/ipad-checklist.md  manual iPad check list run by the requester
tests/db.test.js, tests/artstore.test.js, tests/autosave.test.js, tests/backup.test.js, tests/sw.test.js (Node)
tests/browser/storage.test.js (browser, real IndexedDB) + additions to stage/panels tests
```

Shared shapes, used by every task:

```js
// Snapshot (v2): strokeColors = lowercase hexes / 'rainbow' of strokes currently visible in paint
{ fills: {[regionId]: Fill}, paint: PaintRef|null, background: string, strokeColors: string[] }

// ArtEntry stored in 'art'
{ id: string, kind: 'color'|'sticker'|'magic', characterId: string, characterName: string,
  createdAt: string /*ISO*/, thumb: Blob, png: Blob, state: { fills, background, paint: Blob|null } }

// AutosaveRecord stored in 'autosave' (key = characterId)
{ id: characterId, fills, background, paint: Blob|null, strokeColors: string[], savedAt: string }
```

---

### Task 1: Stage fixes: redo mid-stroke, second finger, visible stroke colors

**Files:**
- Modify: `js/core/state.js`, `js/ui/stage.js`, `script.js` (challenge scoring)
- Test: `tests/state.test.js`, `tests/browser/stage.test.js`

**Interfaces:**
- Produces:
  - `PG.State.empty()` now includes `strokeColors: []`.
  - `PG.State.withStroke(snap, paint, color: string) -> Snapshot`: sets paint and adds color (deduped, lowercase) to strokeColors.
  - `PG.State.withPaint(snap, null)` also clears strokeColors.
  - `PG.State.usedColors(snap) -> string[]`: lowercase hexes from fills (gradient → from/to; unknown kinds ignored) ∪ strokeColors, deduped.
  - `Stage.seed(characterId: string, snap: Snapshot) -> void`: resets that character's history to `snap`, and applies it if that character is on screen.
  - `Stage.usedColors` is removed. Challenge scoring uses `PG.Challenge.offPalette(PG.State.usedColors(snapshot), palette)`.
  - Pointer rules (spec 6.0, 6.1 #8):
    - A second pointer never paints.
    - If it lands ≤150 ms after the stroke's pointerdown, the first stroke's marks are discarded (the canvas is restored from the current snapshot) and nothing is committed.
    - If it lands >150 ms after, the stroke so far is committed as one entry.
    - Either way, no new marks start until all pointers lift. `Stage.gesture` is `true` meanwhile; Phase 2 hooks pinch/pan onto it.

- [ ] **Step 1: Write failing Node tests** in `tests/state.test.js`:

```js
test('withStroke records stroke colors and clearing paint resets them', …)
// s1 = withStroke(empty(), {fake:1}, '#AA0000') → strokeColors ['#aa0000']; withStroke(s1, p, '#aa0000') still length 1
// withPaint(s1, null).strokeColors deepEqual []
test('usedColors merges fills, gradients and visible strokes', …)
// fills {a:'#FF0000', b:{type:'gradient',from:'#00FF00',to:'#0000FF',angle:90}}, strokeColors ['rainbow']
// → sorted equals ['#0000ff','#00ff00','#ff0000','rainbow']
```

- [ ] **Step 2: Write failing browser tests** in `tests/browser/stage.test.js`:

```js
test('redo during a stroke ends the stroke first', …)
// fill region, undo; pointerdown+move (stroke in progress); stage.redo(); pointermove further
// → snapshot has the fill again AND history holds a separate committed stroke entry; no marks from the post-redo move
test('second finger within 150ms discards the first stroke', …)
// pointerdown id 7, move, pointerdown id 8 immediately → canUndo false, paint alpha 0 at stroke midpoint, stage.gesture true
// pointermove id 7 further → still alpha 0; pointerup both → stage.gesture false
test('second finger after 150ms keeps the stroke as one entry', async …)
// pointerdown id 7, move, await 200ms, pointerdown id 8 → canUndo true; one undo clears it; moves of id 8 never paint
test('undone strokes no longer count as used colors', …)
// brush '#123456' stroke → usedColors includes '#123456'; undo → not included
```

- [ ] **Step 3: Run both suites.** Expected: the new tests FAIL (`withStroke` undefined; the redo and second-finger assertions fail).
- [ ] **Step 4: Implement** in `state.js` and `stage.js` per the Interfaces. Track the active pointer ids in a `Set`. Record `strokeStart = performance.now()` on stroke pointerdown. Strokes commit through `withStroke(prev, paint, tool==='rainbow' ? 'rainbow' : hexOf(color))`; the eraser commits through `withPaint` and keeps existing strokeColors. Update `finishChallenge` in `script.js`. Delete `_noteColor`/`usedColors` and their uses (`stage.usedColors.clear()` in `startChallenge` goes; a challenge starts from `resetCharacter()`).
- [ ] **Step 5: Run both suites.** Expected: all PASS.
- [ ] **Step 6: Commit** `fix: redo ends strokes, second finger never paints, challenge counts visible colors`

---

### Task 2: App fixes: in-flight guards, overlay-aware shortcuts, modal stack, friendly errors

**Files:**
- Modify: `js/ui/panels.js`, `js/ui/stage.js` (`bindKeyboard`), `script.js`
- Test: `tests/browser/panels.test.js`

**Interfaces:**
- Produces:
  - `PG.Panels.modal(...)` keeps a module-level stack. Only the top modal reacts to Escape.
  - `PG.Panels.anyOverlayOpen() -> boolean`: true if any `.modal` exists or `#home.open`.
  - `PG.Panels.whenNoModal(fn)`: runs `fn` now if no modal is open, otherwise right after the last one closes. `finishChallenge` uses it to show its result.
  - `stage.bindKeyboard(target, onTool, isBlocked = () => false)`: returns early when `isBlocked()`. `script.js` passes `PG.Panels.anyOverlayOpen`.
  - `once(key, asyncFn)` in `script.js`: ignores calls while a promise for the same key is pending. It wraps save, download and downloadEntry.
  - Opening or downloading an entry whose `characterId` isn't registered: toast "This picture's character isn't here anymore" and do nothing.
  - A failed restore (corrupt image) or delete: toast "Oops! That picture couldn't be opened" / "Couldn't delete that picture". No unhandled rejection.

- [ ] **Step 1: Write failing browser tests** in `tests/browser/panels.test.js`, using the index.html iframe pattern already in that file:

```js
test('double-tapping Save stores one picture', async …)    // click save twice synchronously → after settle, art list length +1
test('shortcuts are ignored while a dialog or Home is open', async …)
// open Reset dialog, dispatch keydown 'e' and ctrl+z on document → app.tool unchanged, history length unchanged
test('Escape closes only the top dialog', async …)          // open modal A, then B; keydown Escape → exactly 1 .modal left
test('challenge result waits for an open dialog', async …)  // start challenge, open gallery modal, call finish → 1 modal; close it → result modal appears
test('opening a picture of a missing character does nothing', async …) // openEntry({characterId:'ghost',…}) → current fills unchanged, toast shown
test('corrupt saved picture shows a friendly error', async …) // openEntry with state.paint = Blob of 'not a png' → toast, no unhandledrejection
```

- [ ] **Step 2: Run the browser suite.** Expected: the 6 new tests FAIL.
- [ ] **Step 3: Implement** per the Interfaces. Expose `openEntry` and `downloadEntry` on `window.PGApp` for tests.
- [ ] **Step 4: Run both suites.** Expected: all PASS.
- [ ] **Step 5: Commit** `fix: guard double taps, block shortcuts behind dialogs, stack modals, friendly errors`

---

### Task 3: IndexedDB storage layer and ArtStore

**Files:**
- Create: `js/core/db.js`, `js/core/artstore.js`, `tests/db.test.js`, `tests/artstore.test.js`, `tests/browser/storage.test.js`
- Delete: `js/core/gallery.js`, `tests/gallery.test.js`
- Modify: `index.html`, `tests/browser.html`, `tests/file-smoke.html` (script lists), `script.js` (My Gallery uses ArtStore), `js/ui/exporter.js`

**Interfaces:**
- Produces:
  - `PG.DB.open(backend) -> Promise<DB>`. DB has `get(store, key)`, `put(store, value)` (keyPath `id`), `delete(store, key) -> boolean`, `all(store) -> value[]`, `clear(store)`, and `available: boolean`. Every method rejects with `Error` named `'QuotaExceededError'` or `'UnavailableError'`.
  - `PG.DB.STORES = ['art','autosave','progress']`.
  - `PG.DB.memoryBackend({ failOpen?: boolean, quotaBytes?: number })`: an in-memory backend for tests. It approximates size as JSON length plus Blob sizes.
  - `PG.DB.idbBackend(name = 'idol-hunters', version = 1)`: real IndexedDB that creates the 3 stores.
  - `PG.DB.openDefault() -> Promise<DB>`: idbBackend. When opening fails it resolves to a DB with `available:false`, whose methods reject with `UnavailableError`.
  - `new PG.ArtStore(db)` has:
    - `save(entry) -> Promise<{ok:true,id}|{ok:false,error:'quota'|'unavailable'}>`. It adds id and createdAt, and **always adds a new entry**. On quota it retries without `state.paint` and returns `{ok:true,id,paintDropped:true}`.
    - `list() -> Promise<ArtEntry[]>` (newest first; `[]` on error), `get(id)`, `remove(id) -> Promise<boolean>`.
  - `PG.ArtStore.MESSAGES` = `{ quota: 'Gallery is full — delete an old artwork', unavailable: 'Saving is unavailable in this browser', paintDropped: 'Saved without brush strokes — the gallery is nearly full' }`
  - `PG.Exporter.entry(stage, def) -> Promise<ArtEntry minus id/createdAt>`. It now returns `thumb` and `png` as Blobs (via `canvas.toBlob`), `state.paint` as a Blob, and `kind:'color'`.
  - `stage.restore(state)` accepts `state.paint` as a Blob or a data URL.
  - The 24-entry cap is removed (IndexedDB has room); quota handling covers the limit.

- [ ] **Step 1: Write failing Node tests:**

```js
// tests/db.test.js
test('put/get/all/delete round-trip per store', …)
test('stores are independent', …)                               // put art 'x' → autosave get 'x' undefined
test('db with failing backend reports unavailable', …)          // open(memoryBackend({failOpen:true})) → available false; put rejects name 'UnavailableError'
test('quota errors reject with QuotaExceededError', …)          // quotaBytes 50, put big value → rejects name 'QuotaExceededError'
// tests/artstore.test.js  (port of the v1 gallery cases onto ArtStore + memory db)
test('save always adds a new entry and lists newest first', …)
test('quota: retries without paint and reports paintDropped', …)
test('tiny quota reports quota', …)
test('unavailable db reports unavailable and list is []', …)
test('remove deletes by id', …)
```

- [ ] **Step 2: Write failing browser test** in `tests/browser/storage.test.js`: `real IndexedDB stores and returns Blobs` (openDefault, put an art entry with Blob thumb, `get` returns a Blob of the same size; clean up with `delete`). Then update `exporter.test.js`'s save round-trip to use `ArtStore` over `PG.DB.open(PG.DB.memoryBackend())`.
- [ ] **Step 3: Run both suites.** Expected: FAIL (`PG.DB` undefined).
- [ ] **Step 4: Implement** `db.js`, `artstore.js` and the exporter changes. Rewire My Gallery in `script.js`: thumbnails via `URL.createObjectURL(entry.thumb)`, revoked when the modal closes. The opening path follows spec 6.0: it loads the entry onto its character without overwriting other characters and pushes one undo step. Phase 2 adds the separate editing copy. Remove `gallery.js` from every script list.
- [ ] **Step 5: Run both suites.** Expected: all PASS, including the every-button test.
- [ ] **Step 6: Commit** `feat: IndexedDB storage and ArtStore replace localStorage gallery`

---

### Task 4: Autosave, restore on launch, backup and restore

**Files:**
- Create: `js/core/autosave.js`, `js/core/backup.js`, `tests/autosave.test.js`, `tests/backup.test.js`
- Modify: `script.js` (boot sequence, Backup / Restore buttons in the My Gallery modal footer; Phase 2 moves them to the grown-up corner), `index.html`, `tests/browser.html`

**Interfaces:**
- Consumes: `PG.DB`, `Stage.seed`, `PG.Registry.regions`, `PG.Paint.full`.
- Produces:
  - `new PG.Autosave(db, { delayMs = 1000, now, setTimer, clearTimer, encodePaint: (snap) => Promise<Blob|null> })`. The timer, clock and encoder are injectable for Node tests. Methods:
    - `schedule(characterId, snap)`: debounced per character.
    - `flush() -> Promise<void>`: writes every pending record now.
    - `restoreAll(registry, decodePaint: (blob) => Promise<PaintRef|null>) -> Promise<{[characterId]: Snapshot}>`: drops fills whose region id isn't in `PG.Registry.regions(def)` and skips records for unregistered characters.
    - With `db.available === false`, every method is a resolved no-op.
  - `PG.Backup.export(db) -> Promise<Blob>`: JSON `{ app:'idol-hunters', version:1, exportedAt, stores:{art:[…],autosave:[…],progress:[…]} }`, with Blobs encoded as `{__blob: dataURL, type}`.
  - `PG.Backup.import(db, blob) -> Promise<{ok:true, added:number}|{ok:false, error:'invalid'}>`: validates `app` and `version` and the shape before writing anything, then merges by id (existing ids are kept, not overwritten).
  - Boot in `script.js`:
    1. `await PG.DB.openDefault()`
    2. `navigator.storage?.persist?.()`
    3. `restoreAll` → `stage.seed` for each character
    4. load the first character
    5. `onChange` → `autosave.schedule(id, stage.snapshot())`
    6. `document.visibilitychange` (hidden) → `autosave.flush()`
  - Backup buttons: "Back up my art" shares or downloads `idol-hunters-backup-YYYYMMDD.json`. "Restore" opens a file `<input accept="application/json">`, then shows a toast: "Restored N pictures" or "That file isn't an Idol Hunters backup".

- [ ] **Step 1: Write failing Node tests:**

```js
// tests/autosave.test.js  (fake timers + memory db + encodePaint stub returning null)
test('schedule debounces to one write after 1000ms', …)          // 3 schedules within 500ms → 0 writes; advance 1000 → 1 write with latest fills
test('visibility hidden flushes pending save immediately', …)    // schedule, flush() → record present without advancing timers
test('restore drops fills for unknown regions', …)               // record fills {'luna-hair-back':'#f00','luna-ghost-x':'#0f0'} → snapshot fills has only luna-hair-back
test('restore skips unknown characters', …)
test('autosave with no db is a no-op', …)                        // db available:false → schedule/flush/restoreAll resolve; restoreAll → {}
// tests/backup.test.js
test('export then import into an empty db round-trips all stores including blobs', …)
test('import merges by id without overwriting', …)
test('import rejects malformed file without writing', …)         // Blob('{"app":"other"}') and Blob('not json') → {ok:false,error:'invalid'}, store counts unchanged
```

- [ ] **Step 2: Write failing browser test** in `tests/browser/panels.test.js`: `edits survive a reload`. In an index.html iframe, fill a region, trigger the hidden flush via `PGApp.autosave.flush()`, reload the iframe, and the region still has its fill. Clean up by clearing the `autosave` store.
- [ ] **Step 3: Run both suites.** Expected: FAIL.
- [ ] **Step 4: Implement** per the Interfaces. Encode paint with `stage.layers().paint.toBlob` only when `snap.paint` is non-null. Decode with `createImageBitmap(blob)` → drawImage → `PG.Paint.full`. Expose `autosave` on `window.PGApp`.
- [ ] **Step 5: Run both suites.** Expected: all PASS.
- [ ] **Step 6: Commit** `feat: autosave every character, restore on launch, backup and restore`

---

### Task 5: Installable offline app: manifest, icons, service worker

**Files:**
- Create: `manifest.webmanifest`, `sw.js`, `assets/icons/icon.svg`, `assets/icons/icon-180.png`, `assets/icons/icon-512.png`, `tools/make-icons.sh`, `.nojekyll`, `tests/sw.test.js`
- Modify: `index.html` (head tags), `script.js` (registration), `README.md` (install section), `tools/build-single.js` (strip the manifest link and SW registration from the single file)

**Interfaces:**
- Produces:
  - Manifest: `name` "Idol Hunters Paint Studio", `short_name` "Idol Hunters", `start_url` "./", `scope` "./", `display` "standalone", `orientation` "landscape", `background_color` "#ffe4f1", `theme_color` "#8b5cf6", icons 180 and 512 (`purpose: "any"`).
  - Head tags:
    - `<link rel="manifest" href="manifest.webmanifest">`
    - `<link rel="apple-touch-icon" href="assets/icons/icon-180.png">`
    - `<meta name="apple-mobile-web-app-capable" content="yes">`
    - `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">`
    - `<meta name="apple-mobile-web-app-title" content="Idol Hunters">`
  - `sw.js` contents:
    - `const VERSION = 'v2.1.0';` and `const PRECACHE = [ ... ]`, listing every same-origin file the app loads: `./`, `index.html`, `style.css`, `script.js`, each `js/**`, each `assets/characters/*.js`, the manifest and icons.
    - `install`: `cache.addAll(PRECACHE)` into the cache `'idol-hunters-' + VERSION`.
    - `activate`: delete other `idol-hunters-*` caches.
    - `fetch` (GET, same-origin): cache-first, falling back to network. Navigation requests that fail offline get `index.html`.
    - No `skipWaiting`, so a new version activates on next launch, per spec.
  - `PG.registerServiceWorker()` in `script.js`: called at boot only if `location.protocol` is `http:` or `https:` and `'serviceWorker' in navigator`. Errors are swallowed with a `console.warn`.
  - Icon: an original emblem, a pink-to-purple gradient rounded square with a white star and a small microphone. `tools/make-icons.sh` renders `icon.svg` to the two PNGs with headless Edge (`--screenshot --window-size=512,512`, then a 180 px pass).

- [ ] **Step 1: Write failing Node test** `tests/sw.test.js`:

```js
test('service worker precache covers every file index.html loads', …)
// parse index.html for script src, link href (stylesheet, manifest, apple-touch-icon) → every path is in PRECACHE (read sw.js, eval the array)
test('precache entries all exist on disk', …)
test('manifest has required fields and icons exist', …)  // name, short_name, display 'standalone', start_url './', icons 180 & 512 files present
test('single-file build has no service worker or manifest', …)
```

- [ ] **Step 2: Run** `node --test "tests/*.test.js"`. Expected: FAIL (no `sw.js`).
- [ ] **Step 3: Implement** the files above and run `bash tools/make-icons.sh`, then view the PNGs to confirm they're crisp.
- [ ] **Step 4: Verify the service worker over localhost.** Write a browser test `service worker registers and caches the app` in `storage.test.js`. In an index.html iframe, await `navigator.serviceWorker.ready`, then `caches.keys()` includes `idol-hunters-v2.1.0`. Unregister it afterward so later test runs stay clean. Then run the `file://` smoke page with headless Edge. Expected: it still prints `OK …`, and there are no service worker errors in the summary.
- [ ] **Step 5: Run both suites.** Expected: all PASS.
- [ ] **Step 6: Commit** `feat: installable offline app with manifest, icons and service worker`

---

### Task 6: Deploy to GitHub Pages and iPad checklist

**Files:**
- Create: `docs/ipad-checklist.md`
- Modify: `README.md` (live URL plus how to add it to the iPad home screen)

**Interfaces:**
- Consumes: everything above, merged to `master`.
- Produces: a live site at `https://tannguyent89.github.io/princess-painting-game/`.

- [ ] **Step 1: Run both suites one last time.** Expected: all PASS.
- [ ] **Step 2: Merge and push.** Merge the phase branch into `master` (fast-forward) and `git push origin master`.
- [ ] **Step 3: Enable Pages** (only if it isn't already) with `gh api -X POST repos/tannguyent89/princess-painting-game/pages -f "source[branch]=master" -f "source[path]=/"`. If `gh api repos/tannguyent89/princess-painting-game/pages` already returns a site, skip this. If the API refuses (for example, the plan doesn't allow Pages), stop and report to the requester.
- [ ] **Step 4: Verify it's live.** Poll `gh api repos/tannguyent89/princess-painting-game/pages/builds/latest` until `status` is `built`. Then confirm `curl -sI https://tannguyent89.github.io/princess-painting-game/sw.js` returns `200`. Finally, run headless Edge `--dump-dom` on the live URL; it should show 10 `char-card` elements.
- [ ] **Step 5: Write `docs/ipad-checklist.md`**, short and with checkboxes. It covers:
  - Open the URL in Safari, then Share → Add to Home Screen; the icon looks right.
  - Launch from the icon: full-screen, no Safari bars.
  - Color something, close the app from the app switcher, reopen: the work is still there.
  - Turn on Airplane Mode, then launch: it still opens and paints.
  - Save a picture, then reopen it from My Gallery.
  - Back up my art: the share sheet appears and a file can be saved.
  - Two fingers on the canvas never leave marks.
- [ ] **Step 6: Commit and push** `docs: iPad checklist and live URL`, then `git push origin master`.
