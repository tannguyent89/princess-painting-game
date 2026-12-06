# v2 Phase 2b: My Pictures (Color my own picture) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A grown-up turns any line drawing (a coloring page, a photo of one, a child's drawing) into a coloring page that lives only on the iPad, and the child colors it with the same screen, tools, undo, autosave, Save and My Art as the built-in characters.

**Architecture:** A pure module `PG.LineArt` (Node-tested) converts a picture into a binary ink mask (adaptive threshold, 1 px gap closing), labels the enclosed areas once, and answers "which area is under this point", "is this a leak" and "how much is colored". The stage gains a second kind of coloring page (`def.kind === 'page'`): a fill **canvas** instead of the fill SVG, sized per page (900×1350 or 1350×900). Fills on that canvas use the same patch history as the brush layer, so undo, autosave and Save treat both layers alike. Pages are stored in a new IndexedDB store `pages` (DB version 2), managed from the grown-up corner, and shown in the picker under a 📷 tab.

**Tech Stack:** HTML/CSS/vanilla JS classic scripts on `window.PG`, IndexedDB via `PG.DB`, `node --test`, the browser harness `tests/browser.html` in real Chrome (claude-in-chrome; headless stalls on IndexedDB), the iPad checklist run by the requester.

**Spec:** `docs/superpowers/specs/2026-11-29-kids-ipad-game-design.md` §6.9 (plus §5/§6.0 for the screens it plugs into, §6.2 for storage and backup).

## Global Constraints

- Vanilla JS classic scripts on `window.PG`. No frameworks, modules or build step. The single-file build and `file://` still run (on `file://` storage is unavailable, so adding a picture shows the friendly "unavailable" message).
- Target: iPad (A16), Safari standalone, landscape first, portrait supported. Tap targets ≥ 56 px; primary tools ≥ 72 px. Child-facing UI has almost no reading.
- **Imported pictures stay on the device.** Never uploaded, never fetched from or sent to a server, never part of the repo or site. Only the ink mask is kept; the original photo is discarded after preparing.
- **The + (add) button lives only in the grown-up corner** (hold ⚙ 2 s). The child-facing 📷 tile only opens pictures already added.
- Page size: fit into **900×1350** (portrait) or **1350×900** (landscape), whichever matches the picture's shape, with a white margin.
- Preparing: grayscale → adaptive (local-mean) threshold → **line-strength slider** with live preview → thicken lines **1 px** → ink mask PNG (black lines, transparent elsewhere).
- Bucket: fills the enclosed area under the tap on the fill canvas, never on line pixels; lines stay crisp on top. A tap on a line does nothing except a gentle wobble. A fill covering **more than 70 %** of the page's open area is a leak: show the "gap" picture-hint and don't keep it, unless the page is mostly empty space.
- Completion meter = share of the enclosed area that is colored.
- Store `pages` (DB **version 2**): `{id, name, createdAt, w, h, ink: Blob, thumb: Blob}`. **At most 30 pictures**; past that the grown-up corner asks to delete one. Pages are included in Backup and Restore.
- All bundled art stays original; never draw or bundle copyrighted characters.
- Tests: `node --test "tests/*.test.js"`; browser suite in real Chrome at `http://127.0.0.1:8123/tests/browser.html` (title becomes `PASS n`).

## Review Focus

1. **A phone photo of a printed page with a shadow across it** → lines come out, the shaded paper does not turn into black blobs. Test in Task 1 (`shaded paper does not become ink`).
2. **A gap in an outline** → a 1 px gap is closed; a big gap is a leak that's undone with the gap hint, and nothing changes in history. Tests in Task 1 (`one-pixel gap is closed`) and Task 3 (`leaking fill is not kept and shows the gap hint`).
3. **A large or landscape photo (4032×3024)** → becomes a 1350×900 page, not stretched, not rotated. Tests in Task 1 (`fit keeps the shape and picks landscape`) and Task 4 (`a 4000×3000 picture becomes a 1350×900 page`).
4. **Deleting a picture that has autosaved work and My Art copies** → its autosave goes too; My Art still lists the saved art, and opening it shows the friendly "isn't here anymore" message instead of crashing. Test in Task 5 (`deleting a picture removes its autosave and its copies open safely`).
5. **Restoring a backup** → a backup with pages brings them back; a Phase 1/2a backup without `pages` still imports. Test in Task 2 (`backup round-trips pages and accepts old backups`).

---

## File Structure

```
js/core/lineart.js     PG.LineArt — pure: fit, toMask, thicken, prepare, ink<->mask, analyze, regionAt,
                       regionPixels, isLeak, completion
js/core/pages.js       PG.PageStore — the 'pages' store: add (30 cap), list, get, remove (+ its autosave)
js/core/db.js          (modify) STORES += 'pages'; idbBackend default version 2
js/core/paint.js       (modify) every PaintRef carries the layer size W,H
js/core/state.js       (modify) snapshot gains fill: PaintRef|null and fillColors: string[]
js/core/autosave.js    (modify) saves/restores the fill layer; encoder/decoder take the layer size
js/core/backup.js      (modify) validates 'pages' records and autosave/art fill blobs
js/ui/stage.js         (modify) page mode: per-page size, fill canvas, raster bucket, wobble, leak, completion
js/ui/exporter.js      (modify) compose/entry/composeState work for pages and both sizes
js/ui/pageimport.js    PG.PageImport — decode a file, prepare preview with the line-strength slider, make a record
js/ui/grownups.js      (modify) 📷 Add a picture, 🗂 My pictures (delete), "full" prompt
js/ui/panels.js        (modify) renderGallery: extra tabs + prebuilt cards + empty element
js/ui/hints.js         (modify) 'gap' picture-hint
index.html, style.css  📷 Home tile, wobble/gap styles, page cards, import dialog; script tags
script.js              wiring: page defs, selectPage, picker tab, copies, autosave lookup
sw.js                  PRECACHE new scripts; VERSION 'v2.3.0'
tests/lineart.test.js, tests/pages.test.js (new, Node); db/paint/state/autosave/backup tests (modify)
tests/browser/pages.test.js (new): stage page mode, import, picker, copies, delete
docs/ipad-checklist.md (modify) Phase 2b section
```

---

### Task 1: `PG.LineArt` — preparing line art and finding areas (pure, Node)

**Files:**
- Create: `js/core/lineart.js`, `tests/lineart.test.js`

**Interfaces:**
- Produces (mask = `Uint8Array(w*h)`, 1 = line pixel; rgba = `Uint8ClampedArray(w*h*4)`):
  - `LineArt.PAGE = {portrait: {w: 900, h: 1350}, landscape: {w: 1350, h: 900}, margin: 40}`, `LineArt.MIN_REGION = 200`, `LineArt.LEAK = 0.7`
  - `fit(srcW, srcH) → {w, h, x, y, dw, dh}` — page size (landscape when srcW > srcH) and where to draw the picture: aspect kept, centred, inside the margin, never upscaled past the margin box.
  - `toMask(rgba, w, h, strength = 50) → mask` — gray = 0.299r+0.587g+0.114b (transparent counts as white); local mean over a 25×25 box via an integral image; line when `gray < 90 || gray < mean - (32 - 0.28 * strength)`. Higher strength ⇒ never fewer line pixels.
  - `thicken(mask, w, h) → mask` — 4-neighbour dilation by 1 px (new array).
  - `prepare(rgba, w, h, strength) → mask` = `thicken(toMask(...))`.
  - `maskToInk(mask, w, h) → rgba` (line = `0,0,0,255`, else `0,0,0,0`); `inkToMask(rgba, w, h) → mask` (alpha ≥ 128).
  - `analyze(mask, w, h) → {w, h, labels: Int32Array, sizes: number[], boxes: {x0,y0,x1,y1}[], outside: boolean[], open: number, lineBox: {x0,y0,x1,y1}|null, counted: number[]}` — 4-connected labelling of non-line pixels with an iterative scanline flood (label 0 = line, components from 1); `outside[k]` when component k touches the border; `open` = non-line pixel count; `counted` = labels of enclosed components with size ≥ `MIN_REGION` (all components ≥ `MIN_REGION` when there are no enclosed ones).
  - `regionAt(an, x, y) → number` — label under the canvas point (0 for line or out of bounds).
  - `regionPixels(an, label) → {idx: Uint32Array, box: {x, y, w, h}}` — the component's pixels plus the line pixels 4-adjacent to it (so no white halo under the ink); box covers both.
  - `isLeak(an, label) → boolean` — `sizes[label] > LEAK * open` and the page is not mostly empty (`lineBox` area ≥ 30 % of `w*h`).
  - `completion(an, fillRgba) → 0..100` — integer, area-weighted: colored (alpha > 0) pixels of `counted` components ÷ their total size; 0 when nothing is counted.

- [ ] **Step 1: Write the failing tests** (`tests/lineart.test.js`, loading `js/core/lineart.js` with `loadPG`; build test images with a small helper that paints a white RGBA buffer and draws gray/black rectangles)

```js
test('fit keeps the shape and picks landscape', () => {
  const f = LineArt.fit(4032, 3024);
  assert.equal(f.w, 1350); assert.equal(f.h, 900);
  assert.ok(Math.abs(f.dw / f.dh - 4032 / 3024) < 0.01);
  assert.ok(f.x >= 40 && f.y >= 40 && f.x + f.dw <= 1310 && f.y + f.dh <= 860);
  const p = LineArt.fit(600, 900);
  assert.equal(p.w, 900); assert.equal(p.h, 1350);
  assert.equal(LineArt.fit(100, 100).w, 900, 'square counts as portrait');
});
test('dark lines become ink, white paper does not', () => { /* 2-px black square outline on white: every outline px is 1 in toMask, centre and corners 0 */ });
test('shaded paper does not become ink', () => {
  // 300×300: paper gray goes smoothly 250 → 150 left to right, one 2-px line of (paper - 90)
  // assert: line pixels detected along the whole line; < 1 % of non-line pixels marked
});
test('higher line strength never removes line pixels', () => { /* count(toMask(s=80)) >= count(toMask(s=20)) on a faint-gray drawing */ });
test('one-pixel gap is closed', () => {
  // square outline with a 1-px gap; analyze(prepare(...)) gives an enclosed component inside the square
  // without thicken (toMask only) the inside is part of the outside component
});
test('analyze finds enclosed areas and ignores specks', () => {
  // two separate squares + a 3×3 enclosed speck: counted has exactly the two squares' labels; outside[ label at (0,0) ] true
});
test('regionPixels covers the area and its outline rim', () => { /* every interior px in idx; adjacent outline px in idx; px across the line not */ });
test('regionAt is 0 on a line and out of bounds', () => {});
test('a fill over 70 % of the open page is a leak unless the page is mostly empty', () => {
  // big drawing (lineBox ≥ 30 %) with the outline broken wide: outside label → isLeak true
  // small drawing in a corner (lineBox < 30 %): outside label → isLeak false
});
test('completion is area-weighted over enclosed areas', () => {
  // two enclosed squares of sizes A and B; fillRgba alpha > 0 on square A only → round(100*A/(A+B)); both → 100; none → 0
});
test('ink and mask round-trip', () => { /* inkToMask(maskToInk(m)) deepEquals m */ });
```

- [ ] **Step 2: Run** `node --test tests/lineart.test.js` — Expected: FAIL (`Cannot read properties of undefined (reading 'fit')`).
- [ ] **Step 3: Implement `js/core/lineart.js`** with the interface above. The labelling must be iterative (explicit stack of scanline spans), never recursive: a 1350×900 page would overflow the call stack.
- [ ] **Step 4: Run** `node --test tests/lineart.test.js` — Expected: all PASS. Then `node --test "tests/*.test.js"` — Expected: all PASS.
- [ ] **Step 5: Commit** `feat: line-art preparation and area analysis for My Pictures`

---

### Task 2: Storage — DB v2 `pages`, PageStore, layer-size-aware history, autosave and backup of the fill layer

**Files:**
- Create: `js/core/pages.js`, `tests/pages.test.js`
- Modify: `js/core/db.js`, `js/core/paint.js`, `js/core/state.js`, `js/core/autosave.js`, `js/core/backup.js`, `script.js` (encode/decode callers), and tests `tests/db.test.js`, `tests/paint.test.js`, `tests/state.test.js`, `tests/autosave.test.js`, `tests/backup.test.js`, `tests/browser/storage.test.js`

**Interfaces:**
- Produces:
  - `PG.DB.STORES = ['art', 'autosave', 'progress', 'pages']`; `idbBackend(name = 'idol-hunters', version = 2)` (the existing upgrade handler creates any missing store, so v1 data is kept).
  - `PG.Paint.full(W, H, data)` and `PG.Paint.patch(base, W, H, rect, data)` → refs also carry `W` and `H` (the whole layer's size). Existing fields unchanged.
  - `PG.State.empty()` → `{fills: {}, paint: null, fill: null, fillColors: [], background: 'white', strokeColors: []}`; `PG.State.withLayerFill(snap, fillRef, color)` → `{...snap, fill: fillRef, fillColors: [...new Set([...snap.fillColors||[], ...[].concat(color).map(lowercase)])]}`; `usedColors` includes `fillColors`. `withPaint(snap, null)` leaves `fill` alone.
  - `new PG.Autosave(db, {encodeLayer?: (ref) => Promise<Blob|null>, ...})` — replaces `encodePaint(snap)`; the WeakMap cache is keyed by ref and used for both `paint` and `fill`. Record adds `fill: Blob|null`, `fillColors: string[]`. A layer present in the snapshot that fails to encode skips the write (same rule as paint).
  - `autosave.restoreAll(lookup, decodeLayer)` where `lookup = {byId(id) → def|undefined, regions(def) → {id}[]}` and `decodeLayer(blob, W, H) → Promise<PaintRef>`; W/H = `def.w || 900`, `def.h || 1350`. Restored snapshot includes `fill` and `fillColors`.
  - `script.js`: `encodeLayer(ref)` renders `ref` at `ref.W × ref.H`; `decodeLayer(blob, W, H)`. (Rename of `encodePaint`/`decodePaint`.)
  - `new PG.PageStore(db)`: `available`; `add({name, w, h, ink, thumb}) → {ok: true, id} | {ok: false, error: 'full'|'quota'|'unavailable'}` (error `'full'` when 30 already stored; id like ArtStore's; adds `createdAt`); `list() → records newest first ([] on failure)`; `get(id)`; `remove(id) → boolean` (also deletes autosave `PageStore.sessionId(id)`); statics `MAX = 30`, `sessionId(id) = 'page-' + id`, `pageIdOf(characterId) → id|null` (strips `'page-'`, null for characters).
  - Backup: `RECORD_OK.pages = (r) => Number.isInteger(r.w) && Number.isInteger(r.h) && isBlob(r.ink) && isBlob(r.thumb)`; autosave records also accept `fill` null/undefined/Blob; art records unchanged (their `state.fill` may be a Blob). `isBlankAutosave` also requires no `fill`.

- [ ] **Step 1: Write the failing tests**
  - `tests/db.test.js`: STORES equals `['art', 'autosave', 'progress', 'pages']`.
  - `tests/paint.test.js`: `next(...)` refs (patch and keyframe) have `W === 900 && H === 1350`; a 1350×900 render round-trips.
  - `tests/state.test.js`: `empty()` has `fill: null, fillColors: []`; `withLayerFill` adds `#ff0000` to `usedColors`; `withPaint(snap, null)` keeps `fill`.
  - `tests/autosave.test.js` — `fill layer is saved and restored`: schedule a snapshot with `fill` ref → record has `fill` Blob and `fillColors`; `restoreAll` with a lookup whose `byId('page-p1')` returns `{id: 'page-p1', kind: 'page', w: 1350, h: 900}` calls `decodeLayer` with `(blob, 1350, 900)` and returns `snapshot.fill`. `a fill that fails to encode never replaces a good save`.
  - `tests/pages.test.js`: `stores and lists pictures newest first`; `the 31st picture is refused as full` (`{ok: false, error: 'full'}`, count stays 30); `quota error is reported` (memory backend with small `quotaBytes`); `removing a picture removes its autosave`; `sessionId and pageIdOf`; `unavailable storage` (`failOpen`) → add gives `'unavailable'`, list gives `[]`.
  - `tests/backup.test.js` — `backup round-trips pages and accepts old backups`: a `pages` record with `ink`/`thumb` Blobs survives export → import into an empty DB (Blob sizes equal); a document without `stores.pages` imports `{ok: true}`; a page record missing `ink` makes the import `invalid`.
  - `tests/browser/storage.test.js` — `database upgrades to version 2 keeping old pictures`: delete a scratch DB name, open it with `idbBackend(name, 1)`, put an `art` record, close; open with `idbBackend(name, 2)` → the art record is still there and `put('pages', …)` works.
- [ ] **Step 2: Run** `node --test "tests/*.test.js"` — Expected: the new/changed tests FAIL (missing store, missing fields, `PageStore is not a constructor`).
- [ ] **Step 3: Implement** the interfaces above. Add `close()` to `idbBackend` only if the upgrade test needs it to reopen. Update `script.js` to the renamed `encodeLayer`/`decodeLayer` and pass `PG.Registry` as the lookup for now (Task 5 swaps in the page-aware lookup).
- [ ] **Step 4: Run** `node --test "tests/*.test.js"` — Expected: all PASS. Run the browser suite — Expected: `PASS n`, no failures.
- [ ] **Step 5: Commit** `feat: pages store (DB v2), fill layer in history, autosave and backup`

---

### Task 3: Stage page mode — fill canvas, raster bucket, wobble, leak hint, completion, export

**Files:**
- Modify: `js/ui/stage.js`, `js/ui/exporter.js`, `js/ui/hints.js`, `style.css`, `index.html` (script tag for `js/core/lineart.js`, `js/core/pages.js`), `sw.js` (PRECACHE both)
- Create: `tests/browser/pages.test.js` (+ add it to `tests/browser.html`)

**Interfaces:**
- Consumes: Task 1 `PG.LineArt.*`; Task 2 `PG.Paint` refs with `W/H`, `PG.State.withLayerFill`, snapshot `fill`.
- Produces:
  - Page def: `{id: 'page-<pageId>', kind: 'page', name: string, w, h, ink: ImageData}` (ink = `maskToInk` output).
  - `stage.W`, `stage.H` — current page size (900×1350 for characters). `load(def, sessionId)` resizes the bg/paint/ink canvases when the size changes; `_layout` uses the `H / W` aspect.
  - In page mode: `<canvas class="layer-fillc">` replaces the fill SVG (same layer order: bg, fill, paint, ink); ink is drawn from `def.ink` synchronously; `stage.page = {analysis}` from `LineArt.analyze(LineArt.inkToMask(def.ink.data, W, H), W, H)`.
  - Bucket on a page (on lift, as today): `regionAt` 0 → add class `wobble` to `.stage-inner` for 400 ms, `onAction('nofill')`, no history; `isLeak` → `onAction('leak')`, no history; otherwise paint `regionPixels` with the color (gradient fills interpolate across the region box along `angle`), push `PG.State.withLayerFill(prev, PG.Paint.next(prev.fill, W, H, box, read), colorKey)` and `onAction('fill')`. Re-filling a colored area recolors it (areas come from the ink only).
  - `_info().completion` for pages = cached `LineArt.completion(analysis, fill pixels)`, recomputed only in `_apply` and after a fill commit (never during pinch moves).
  - `resetCharacter()` clears fill and paint; `clearPaint()` keeps the fill; `randomize()`/`applyTheme()` do nothing on pages.
  - `layers()` adds `fillCanvas` (null for characters). `restore(state)` also decodes `state.fill`.
  - `PG.Exporter.compose(stage, scale)` uses `stage.W/H`; for pages it draws bg, fill canvas, paint, then the ink canvas scaled (no SVG). `thumbnail` scales to width 240; `entry()` adds `state.fill` (PNG Blob or null) and works with page defs; `composeState(def, state, scale)` works with page defs.
  - `PG.Hints.show('gap', host, at)` — a 🚧 picture-hint that fades after 2.5 s; `script.js` shows it on `onAction('leak')` without counting it in the HintStore.
- Test fixture (in `tests/browser/pages.test.js`): `makePageDef({w, h, gap})` draws two 6-px black rectangles (one left, one right, each ~30 % of the width) on a white canvas, runs `LineArt.prepare` + `maskToInk`, and returns a page def; `gap: true` cuts a 60-px gap in the left rectangle.

- [ ] **Step 1: Write the failing browser tests** (each loads the page def onto `PGApp.stage` inside `openApp(1194, 834)` and taps with `appPointer`)

```js
test('bucket fills the tapped area of a picture under the lines', ...)   // tap inside left box → fill canvas pixel there has the color; a line pixel's ink stays opaque black; right box still transparent
test('tapping a line does nothing and wobbles', ...)                     // tap on the outline → history unchanged, .stage-inner has class wobble
test('leaking fill is not kept and shows the gap hint', ...)             // gap:true, tap inside left box → canUndo false, fill canvas empty, a .hint-gap element appears
test('undo and redo work for picture fills and brush strokes together', ...)
test('completion counts the colored enclosed area', ...)                 // fill left box → meter value ≈ left/(left+right) share (±2); fill both → 100 and the celebration toast
test('a landscape picture uses a 1350×900 canvas and fits the screen', ...) // stage.W 1350, H 900; zoom wrapper aspect 1.5 wide; back to a character → 900×1350
test('saving a picture makes a My Art entry with its fills', ...)        // PGApp.saveArtwork → newest art entry has characterId 'page-…', state.fill is a Blob, png decodes at 1800×1200
```

- [ ] **Step 2: Run** the browser suite — Expected: the new tests FAIL (`stage.load` throws on a def without `svg`), the rest PASS.
- [ ] **Step 3: Implement** the interfaces above in `stage.js`, `exporter.js`, `hints.js`; add `.wobble` (small ±3° shake, 400 ms, disabled under reduced motion) and `.hint-gap` styles; script tags and PRECACHE entries for `js/core/lineart.js` and `js/core/pages.js`.
- [ ] **Step 4: Run** browser suite and `node --test "tests/*.test.js"` — Expected: all PASS (the `sw.test.js` coverage test confirms PRECACHE lists the new scripts).
- [ ] **Step 5: Commit** `feat: color your own picture on the stage — fill canvas, bucket inside the lines, gap hint`

---

### Task 4: Adding a picture — grown-up corner, prepare preview with the line-strength slider, 30-picture limit, manage/delete

**Files:**
- Create: `js/ui/pageimport.js`
- Modify: `js/ui/grownups.js`, `script.js`, `index.html` (script tag), `style.css`, `sw.js` (PRECACHE), `tests/browser/pages.test.js`

**Interfaces:**
- Consumes: `PG.LineArt.fit/prepare/maskToInk`, `PG.PageStore`.
- Produces:
  - `PG.PageImport.readImage(file: Blob) → Promise<{rgba, w, h}>` — decodes via `<img>` + object URL (keeps the photo's orientation; HEIC works where Safari decodes it), draws onto a white page canvas at `LineArt.fit`, returns its pixels, frees the URL and canvas; rejects with an Error named `'DecodeError'`.
  - `PG.PageImport.makeRecord(rgba, w, h, strength) → Promise<{w, h, ink: Blob, thumb: Blob}>` — ink PNG at full size; thumb PNG = ink on white, width 240.
  - `PG.PageImport.open(file, {onSave(record) → Promise<void>})` → modal: preview canvas (ink on white), `<input type="range" name="strength" min="0" max="100" value="50">` re-preparing within ~150 ms of the last move, ✖ cancel, ✔ save. While decoding shows a spinner; a decode failure shows "This picture couldn't be opened" and closes.
  - Grown-up corner buttons: `data-grownup="add-page"` (📷 Add a picture → hidden `<input type="file" accept="image/*">`), `data-grownup="pages"` (🗂 My pictures → grid of thumbs, each with a 🗑 that asks ✖/✔ then calls `pageStore.remove`). When 30 are stored, `add-page` opens the 🗂 grid with the line "30 pictures is the limit — delete one to add another" instead of the file picker. Storage unavailable → toast `PG.ArtStore.MESSAGES.unavailable`.
  - `script.js`: `pageStore` (created in `openStorage`, exported on `PGApp`), `app.pages` (meta list `{id, name, w, h, createdAt}` refreshed after add/remove/restore), `addPage(file)` (test hook on `PGApp`), names `'Picture ' + n`.

- [ ] **Step 1: Write the failing browser tests**

```js
test('a 4000×3000 picture becomes a 1350×900 page', ...)   // canvas → toBlob → PGApp.addPage(blob) with the dialog's ✔ → pageStore.list()[0] has w 1350, h 900, ink & thumb Blobs; no other field holds image data
test('line strength changes the preview', ...)             // open dialog with a faint drawing; ink pixel count of the preview at strength 90 > at 10
test('the add button lives only in the grown-up corner', ...) // Home has no [data-grownup="add-page"]; holding ⚙ 2 s shows it
test('the 31st picture asks to delete one first', ...)     // seed 30 records → add-page shows the 🗂 grid and the limit line, no file input click
test('deleting a picture from the grown-up corner', ...)   // 🗑 then ✔ → gone from list and from app.pages
test('a file that is not a picture shows a friendly message', ...) // text Blob → toast, nothing stored
```

- [ ] **Step 2: Run** browser suite — Expected: new tests FAIL (`PG.PageImport` undefined).
- [ ] **Step 3: Implement** the interfaces above.
- [ ] **Step 4: Run** browser suite and Node suite — Expected: all PASS.
- [ ] **Step 5: Commit** `feat: grown-ups add their own coloring pages with a line-strength preview`

---

### Task 5: Coloring My Pictures — Home tile, picker tab, open/next, copies, autosave restore, delete safety

**Files:**
- Modify: `index.html` (📷 tile), `script.js`, `js/ui/panels.js`, `js/ui/colorscreen.js`, `style.css`, `tests/browser/pages.test.js`, `tests/browser/screens.test.js` (Home tile list)

**Interfaces:**
- Consumes: everything above.
- Produces:
  - Home tile `<button class="tile tile-pages" data-action="go-pages">📷 My Pictures</button>` → `Screens.show('picker', {category: 'mine'})`.
  - `PG.Panels.renderGallery(el, o)` accepts `o.extraTabs` (chips appended after the categories, same `onCategory`), `o.items: HTMLElement[]` (rendered instead of character cards when given) and `o.empty: HTMLElement` (shown when `items` is empty). The picker's 📷 tab shows page cards (thumb image from a blob URL, revoked when the picker re-renders or hides; `data-page-id`) or, when there are none, a wordless empty card (📷 ➜ ⚙ "Ask a grown-up").
  - `getPageDef(pageId) → Promise<def|null>` — decodes the ink Blob into ImageData; keeps at most the 3 most recent defs in memory.
  - `selectPage(pageId, sessionId = PageStore.sessionId(pageId)) → Promise<boolean>` — ends a running challenge like `select()`, loads the def on the stage, shows the page name, the copy badge for `'art:'` sessions, and stays on a character when the page is missing (toast `MISSING`). `Screens.show('color', {pageId})` uses it.
  - ◀ ▶ step through My Pictures while a page is on screen (through characters otherwise). The ✨ sheet omits themes and 🎲 for pages (`openMore({..., page: true})`).
  - `openEntry`/`openCopy` handle entries whose `characterId` starts with `'page-'` (seeding `fill` too); a missing page shows `MISSING`.
  - `restoreWork` passes a lookup whose `byId` also answers `'page-…'` ids from `app.pages` (`{id, kind: 'page', w, h}`) with `regions → []`; `restoreWork` waits for `app.pages` to load.
  - Deleting a page also drops its in-memory session and cached def; if it is on screen, the stage switches to the first character.

- [ ] **Step 1: Write the failing browser tests**

```js
test('Home shows the My Pictures tile and it opens the 📷 tab', ...)       // tiles [go-color, challenge, go-myart, go-pages]; tap → picker with chip 'mine' active
test('the 📷 tab shows a wordless empty card when there are no pictures', ...)
test('tapping a picture card colors it, and ◀ ▶ move between pictures', ...)
test('picture coloring survives a reload', ...)                            // fill, flush autosave, reload app frame → same fill pixel colored
test('a saved picture opens as its own copy', ...)                         // save, recolor, open the My Art entry → copy badge, fill from the save, the page's own session untouched
test('deleting a picture removes its autosave and its copies open safely', ...) // remove → no autosave 'page-…'; open its My Art entry → MISSING toast, no exception, stage on a character
test('the ✨ sheet has no themes or 🎲 on a picture', ...)
```

- [ ] **Step 2: Run** browser suite — Expected: new tests FAIL.
- [ ] **Step 3: Implement** the interfaces above.
- [ ] **Step 4: Run** browser suite and Node suite — Expected: all PASS.
- [ ] **Step 5: Commit** `feat: My Pictures on Home and in the picker, with copies and autosave`

---

### Task 6: Checklist, version, final review, deploy

**Files:**
- Modify: `docs/ipad-checklist.md` (Phase 2b section), `sw.js` (`VERSION = 'v2.3.0'`), `tests/browser/storage.test.js` (cache name `idol-hunters-v2.3.0`), `README.md` (one paragraph: My Pictures stay on the device)

- [ ] **Step 1:** Update the storage test's cache name to `v2.3.0`; run the browser suite — Expected: that test FAILS (cache still v2.2.0).
- [ ] **Step 2:** Set `VERSION = 'v2.3.0'`; write the checklist section: add a photo of a printed coloring page (with a shadow), a screenshot, a landscape page; slide line strength; color, undo, gap hint, wobble; close the app fully and reopen (work is back); save, open the copy; back up and restore; delete a picture; try adding a 31st.
- [ ] **Step 3: Run** `node --test "tests/*.test.js"` and the browser suite — Expected: all PASS; `node tools/build-single.js` succeeds.
- [ ] **Step 4: Commit** `docs: phase 2b checklist; v2.3.0`
- [ ] **Step 5:** Final whole-branch review, fix pass, then fast-forward `master`, push, wait for Pages `status=built`, verify the live site in a fresh tab (Home has 4 tiles, cache `idol-hunters-v2.3.0`).
