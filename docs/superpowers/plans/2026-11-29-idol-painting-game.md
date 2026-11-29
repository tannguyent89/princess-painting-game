# Idol Hunters Paint Studio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a browser-only coloring game (works by double-clicking `index.html`) where players pick one of 10 hand-drawn SVG idol-hunter characters and color them with bucket fill, brushes, gradients, themes and effects, then save to an in-app gallery or download a PNG.

**Architecture:** Classic `<script>` files (no ES modules, no `fetch`, so `file://` works) sharing one global namespace `window.PG`. Pure logic lives in `js/core/` and is unit-tested in Node by loading the same files into a `vm` context. Each character is one self-registering file in `assets/characters/` holding an SVG string whose fillable shapes are `class="r"` elements with unique ids and a `data-part`. The stage stacks four layers: background canvas → fill SVG (bucket targets) → freehand paint canvas → ink SVG (outlines on top, pointer-events none).

**Tech Stack:** HTML5, CSS3, vanilla JS (ES2020), inline SVG, Canvas 2D, Web Audio API, localStorage. Tests: `node --test` (Node 24, no npm deps) + an in-browser test page for DOM code.

**Spec:** The user's request in this session ("Create a Complete HUNTR/X Character Painting Game"), sections 1–8. `docs/superpowers/specs/2026-11-29-idol-painting-game-request.md`

## Global Constraints

- Runs by opening `index.html` directly from disk: no server, no backend, no install, no build step required.
- HTML5 + CSS3 + vanilla JavaScript only. No React, Vue, Angular or any framework/library; no CDN scripts.
- No `type="module"`, no `fetch`/XHR of local files, no external `<use href="file.svg#id">` (all blocked on `file://`). Icons are inline SVG; sounds are synthesized with Web Audio (so `assets/sounds/` holds only a README explaining this).
- **Original characters only.** The franchise's characters, names, group names and designs are copyrighted, so the game ships an original "fan-inspired" idol-hunter cast (roster in Task 6). Spec's categories map to: HUNTR/X → `nova` "NOVA★BLADE", Saja Boys → `fang` "Midnight Fang", Supporting Characters → `support`, Cute Characters → `cute`. Players can add their own characters later (Task 6 README).
- Every character has its own hand-authored SVG; no shared body template, no name-swapping over the same drawing.
- Art style: `viewBox="0 0 600 900"`, ink `#2a1f3d`, outline stroke 3.5, detail lines 2, `stroke-linecap/linejoin="round"`, all regions start `fill="#ffffff"`.
- Palette: ≥ 48 preset colors, custom picker, 10 recent colors, ≥ 8 gradients.
- UI direction: K-pop aesthetic, pink/purple/lavender/neon, soft gradients, rounded buttons, smooth animations, sparkles.
- Layout: LEFT gallery/categories/search · CENTER canvas + zoom · RIGHT palette/tools/brush size/undo-redo · TOP logo/home/character name/save · BOTTOM prev/next/random character, reset, download. Responsive for desktop (≥1200px), tablet (768–1199px), phone (<768px).
- No broken buttons, no fake functionality: every visible control does what its label says.
- Code organized and commented (file header comment + JSDoc on every exported function).

## Review Focus

1. **Pointer leaves the stage mid-stroke / `pointercancel` (touch scroll, alt-tab)** → the stroke ends cleanly and exactly one undo entry is recorded. Test in Task 9 (`stroke ends on pointercancel with one history entry`).
2. **Painting while zoomed (50–300%) or scrolled** → the mark lands under the cursor, and the PNG export is full-resolution regardless of zoom. Test in Task 5 (`clientToCanvas` cases) and Task 11 (`export size ignores zoom`).
3. **Switching to another character and back** → the earlier character's fills, paint, background and undo stack are still there. Test in Task 3 (`SessionStore keeps per-character state`) and Task 9 (`switching characters preserves work`).
4. **localStorage unavailable or full (private mode, quota)** → the game still paints; saving shows "Gallery is full — delete an old artwork" or "Saving is unavailable in this browser" instead of throwing. Test in Task 4 (`throwing storage` and `quota` cases).
5. **Bucket click on an outline, between regions, or on empty space** → fills the topmost region under the pointer, or recolors the background when no region is there; never colors a neighbouring region. Test in Task 9 (`bucket on empty area sets background`, `bucket on ink line fills region beneath`).

---

## File Structure

```
index.html                     page shell, all <script> tags in load order (this list is the character manifest)
style.css                      all styles: tokens, layout, components, animations, responsive
script.js                      app entry: wires UI panels to core + stage (no logic of its own beyond wiring)
js/core/registry.js            PG.PARTS, PG.CATEGORIES, PG.Registry (register/validate/search/navigate)
js/core/colors.js              PG.Colors: presets, neon, gradients, themes, RecentColors, randomColor
js/core/history.js             PG.History: bounded undo/redo of snapshots
js/core/state.js               PG.State: fill/theme/completion pure functions + PG.SessionStore
js/core/gallery.js             PG.GalleryStore: localStorage-backed saved artworks
js/core/challenge.js           PG.Challenge: challenge creation + scoring
js/core/geometry.js            PG.Geometry: clientToCanvas, clampZoom, rng (seeded)
js/core/backgrounds.js         PG.Backgrounds: list + drawBackground(ctx, bg, w, h)
js/ui/sound.js                 PG.Sound: Web Audio effects + mute
js/ui/stage.js                 PG.Stage: layer rendering, tools, pointer input, zoom, history wiring
js/ui/brushes.js               PG.Brushes: brush/pencil/eraser/rainbow/sparkle stroke painters
js/ui/exporter.js              PG.Exporter: compose layers to PNG, thumbnails, download
js/ui/panels.js                PG.Panels: gallery cards, palette, tools, modals, toasts, sparkles
assets/characters/<id>.js      one file per character: PG.Registry.register({...svg...})
assets/characters/README.md    how to add a character (format + rules)
assets/icons/README.md         icons are inline in index.html (file:// note)
assets/sounds/README.md        sounds are synthesized (file:// note)
tests/helpers/load.js          loads browser scripts into a Node vm context, returns PG
tests/*.test.js                Node unit tests for js/core and character art validation
tests/browser.html             in-browser test runner for js/ui (title becomes "PASS n" / "FAIL n")
tests/browser/*.test.js        DOM tests
tools/build-single.js          inlines everything into dist/painting-game-single.html
README.md                      how to run, play, add characters, run tests
```

### Shared data shapes (all tasks use these exact names)

```js
// Fill: what a region is painted with
type Fill = string /* "#rrggbb" */ | { type: 'gradient', from: string, to: string, angle: number /* deg */ };

// CharacterDef: what each assets/characters/<id>.js registers
type CharacterDef = {
  id: string,            // kebab-case, unique, e.g. "luna"
  name: string,          // display name
  category: 'nova'|'fang'|'support'|'cute',
  role: string,          // short subtitle, e.g. "Leader · Main Vocal"
  bio: string,           // one sentence for the card tooltip / info
  signature: { [part: string]: Fill },  // colors used for the gallery thumbnail
  svg: string            // inner markup of <svg viewBox="0 0 600 900">; regions: <path class="r" id="luna-hair-bun-l" data-part="hair" .../>; ink-only details in <g class="lines">
};

// Snapshot: what History stores and SessionStore keeps per character
type Snapshot = { fills: { [regionId: string]: Fill }, paint: ImageData|null, background: string /* bg id or "solid:#rrggbb" */ };
```

---

### Task 1: Scaffold, Node test harness, character registry

**Files:**
- Create: `index.html` (skeleton: header/aside/main/aside/footer landmarks with ids `topbar`, `left-panel`, `stage-wrap`, `right-panel`, `bottombar`; script tags), `style.css` (empty with header comment), `script.js` (header comment + `document.addEventListener('DOMContentLoaded', …)` stub), `js/core/registry.js`, `tests/helpers/load.js`, `tests/registry.test.js`, `.gitignore` (`dist/`), `docs/superpowers/specs/2026-11-29-idol-painting-game-request.md` (already written — summary of the request).

**Interfaces:**
- Produces:
  - `loadPG(relPaths: string[]) -> PG` in `tests/helpers/load.js` — creates `vm.createContext({ console, Math, Date })`, sets `context.window = context.globalThis = context`, runs each file (path relative to repo root) with `vm.runInContext`, returns `context.PG`.
  - Every browser file uses the wrapper `(function (root) { const PG = (root.PG = root.PG || {}); … })(typeof window !== 'undefined' ? window : globalThis);`
  - `PG.PARTS: string[]` = `['hair','skin','eyes','eyewhite','eyebrows','lips','blush','top','sleeves','bottom','shoes','socks','jewelry','accessory','weapon','fur','markings']`
  - `PG.CATEGORIES: {id,label,emoji}[]` = nova "NOVA★BLADE" ⭐, fang "Midnight Fang" 🌙, support "Supporting Cast" 💼, cute "Cute Critters" 🐾
  - `PG.Registry.register(def: CharacterDef) -> void` (throws `Error("Invalid character <id>: <errors joined by '; '>")` when `validate` returns errors; throws on duplicate id)
  - `PG.Registry.validate(def) -> string[]` (empty = valid)
  - `PG.Registry.all() -> CharacterDef[]` (registration order), `byId(id) -> CharacterDef|undefined`
  - `PG.Registry.search(query: string, category: string|'all') -> CharacterDef[]` (case-insensitive match on name, role, bio)
  - `PG.Registry.neighbor(id: string, dir: 1|-1, list?: CharacterDef[]) -> CharacterDef` (wraps around; `list` defaults to `all()`)
  - `PG.Registry.regions(def) -> {id: string, part: string}[]` (parses `class="r"` elements from `def.svg` with a regex over tags containing `class="r"`; order of appearance)
  - `PG.Registry._reset()` (tests only)

- [ ] **Step 1: `git init`, create `.gitignore` and the empty shell files listed above; commit the existing `docs/` with them.**

- [ ] **Step 2: Write the failing tests** in `tests/registry.test.js` (use `node:test` + `node:assert/strict`; a tiny inline fixture `makeDef(overrides)` builds a valid human def with one region per required part):

```js
test('registers and lists characters in order', …)            // all().map(d=>d.id) deepEqual ['a','b']
test('rejects duplicate id', …)                               // throws /duplicate/i
test('validate reports missing fields and bad category', …)   // errors include 'name', 'category'
test('validate requires human parts for nova/fang/support', …) // missing 'lips' → error mentions 'lips'
test('validate requires cute parts', …)                        // cute must have eyes, accessory and ≥3 distinct parts
test('validate enforces region id prefix and uniqueness', …)   // id "x-hair-1" on def "a" → error; duplicate region id → error
test('validate rejects unknown data-part', …)                  // data-part="cape" → error mentions 'cape'
test('validate enforces minimum region counts', …)             // human < 28 regions → error; cute < 14 → error
test('regions() parses id and part in order', …)
test('search matches name/role/bio case-insensitively and filters category', …)
test('neighbor wraps both directions', …)                      // neighbor(last,1) is first; neighbor(first,-1) is last
```

Human required parts: `hair, skin, eyes, eyewhite, eyebrows, lips, top, sleeves, bottom, shoes, jewelry, accessory`. Minimums: human 28 regions, cute 14. Region id must match `^<def.id>-[a-z0-9-]+$`.

- [ ] **Step 3: Run** `node --test tests/` — Expected: FAIL (`PG.Registry` undefined).
- [ ] **Step 4: Implement `js/core/registry.js` and `tests/helpers/load.js`** per the Interfaces block.
- [ ] **Step 5: Run** `node --test tests/` — Expected: all registry tests PASS.
- [ ] **Step 6: Commit** `git add -A && git commit -m "feat: scaffold project, test harness and character registry"`

---

### Task 2: Colors, gradients, themes, recent colors

**Files:**
- Create: `js/core/colors.js`, `tests/colors.test.js`

**Interfaces:**
- Consumes: `PG.PARTS` (Task 1)
- Produces:
  - `PG.Colors.PRESETS: {name: string, hex: string}[]` — ≥ 48 entries grouped in rows of 8 (pinks, purples, blues, greens, yellows/oranges, reds, skin tones ×8 from porcelain to deep brown, neutrals incl. white/black)
  - `PG.Colors.NEON: {name, hex}[]` — ≥ 16 saturated neon hexes
  - `PG.Colors.GRADIENTS: {name, from, to, angle}[]` — ≥ 8 (e.g. "Cotton Candy" #ffb3d9→#b3d9ff 90, "Galaxy" #3a0ca3→#f72585 135, "Sunset Idol", "Mermaid", "Lavender Haze", "Peach Soda", "Mint Pop", "Midnight Neon")
  - `PG.Colors.THEMES: {id, name, map: {[part]: Fill}}[]` — ≥ 6 themes: `pastel-dream`, `neon-stage`, `midnight-hunter`, `cherry-blossom`, `ocean-pop`, `golden-hour`; each maps every human part plus `fur` and `markings`
  - `PG.Colors.isHex(s) -> boolean` (`/^#[0-9a-f]{6}$/i`), `PG.Colors.hslToHex(h,s,l) -> string`
  - `PG.Colors.randomColor(rng: () => number) -> string` (picks from PRESETS ∪ NEON)
  - `new PG.Colors.RecentColors(max = 10, initial = [])` with `.push(fill) -> void` (moves duplicates to front; compares hex case-insensitively, gradients by from/to/angle), `.list() -> Fill[]`, `.toJSON() -> Fill[]`

- [ ] **Step 1: Write the failing tests:**

```js
test('has at least 48 unique valid presets', …)      // Set of lowercase hex size ≥ 48, all isHex
test('has at least 16 neon and 8 gradients', …)
test('every theme maps every PG.PARTS entry to a valid Fill', …)
test('hslToHex converts primaries', …)                // (0,100,50)→'#ff0000', (120,100,50)→'#00ff00', (240,100,50)→'#0000ff'
test('randomColor is deterministic with a fixed rng', …) // rng ()=>0 returns PRESETS[0].hex
test('RecentColors dedupes, caps and orders newest first', …) // push a,b,A → list ['#AAAAAA'(a form),'b']; 12 pushes → length 10
test('RecentColors treats equal gradients as duplicates', …)
```

- [ ] **Step 2: Run** `node --test tests/colors.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement `js/core/colors.js`.**
- [ ] **Step 4: Run** `node --test tests/` — Expected: PASS.
- [ ] **Step 5: Commit** `feat: add palette, gradients, themes and recent colors`

---

### Task 3: History, fill state, completion, per-character sessions

**Files:**
- Create: `js/core/history.js`, `js/core/state.js`, `tests/history.test.js`, `tests/state.test.js`

**Interfaces:**
- Consumes: `PG.Colors.THEMES` shape, `PG.Registry.regions` shape (`{id, part}[]`)
- Produces:
  - `new PG.History(limit = 30)`: `.reset(snapshot)`, `.push(snapshot)` (drops redo branch; drops oldest beyond `limit`, never the current), `.undo() -> Snapshot|null`, `.redo() -> Snapshot|null`, `.current() -> Snapshot`, `.canUndo() -> boolean`, `.canRedo() -> boolean`. Stores snapshots by reference (caller passes fresh objects).
  - `PG.State.empty() -> Snapshot` = `{ fills: {}, paint: null, background: 'white' }`
  - `PG.State.withFill(snap, regionId, fill) -> Snapshot` (new object, new `fills`, same `paint` reference)
  - `PG.State.withTheme(snap, regions, themeMap) -> Snapshot` (fills every region whose part is in the map; other fills kept)
  - `PG.State.withBackground(snap, bg) -> Snapshot`, `PG.State.withPaint(snap, imageData) -> Snapshot`
  - `PG.State.completion(snap, regions) -> number` integer 0–100 = round(100 × filled regions / regions.length); 0 when no regions
  - `PG.State.randomize(snap, regions, rng, pick: (rng)=>Fill) -> Snapshot` (fills every region)
  - `new PG.SessionStore()`: `.get(characterId) -> {history: History}` (creates with `History.reset(State.empty())` on first access), `.clear(characterId)`

- [ ] **Step 1: Write the failing tests:**

```js
// history.test.js
test('undo/redo walk snapshots', …)                  // reset(s0) push(s1) push(s2): undo→s1, undo→s0, undo→null, redo→s1
test('push after undo drops the redo branch', …)      // reset s0, push s1, undo, push s2 → canRedo false, undo→s0
test('limit drops oldest but keeps current', …)       // limit 3, push 5 → 3 undos max then null; current is last
test('canUndo/canRedo reflect position', …)
// state.test.js
test('withFill is immutable and keeps paint reference', …)
test('withTheme fills only mapped parts and keeps others', …)
test('completion rounds and handles zero regions', …)  // 1 of 3 filled → 33; 0 regions → 0
test('randomize fills all regions', …)                 // completion → 100
test('SessionStore keeps per-character state', …)      // push on 'a', get('b') is fresh, get('a').history.canUndo() true
```

- [ ] **Step 2: Run** `node --test tests/` — Expected: FAIL.
- [ ] **Step 3: Implement both files.**
- [ ] **Step 4: Run** `node --test tests/` — Expected: PASS.
- [ ] **Step 5: Commit** `feat: add undo history, fill state and per-character sessions`

---

### Task 4: Saved-artwork gallery store and challenge mode logic

**Files:**
- Create: `js/core/gallery.js`, `js/core/challenge.js`, `tests/gallery.test.js`, `tests/challenge.test.js`

**Interfaces:**
- Consumes: `PG.Colors` (PRESETS, NEON, GRADIENTS), `PG.Registry.all()`
- Produces:
  - `new PG.GalleryStore(storage = safeLocalStorage())` where `safeLocalStorage()` returns `window.localStorage` or `null` if access throws. Key `'pg.gallery.v1'`, max 24 entries (oldest dropped on save).
  - `.save(entry: {characterId, characterName, thumb: string /*dataURL*/, state: {fills, background, paint: string|null /*dataURL*/}}) -> {ok: true, id} | {ok: false, error: 'quota'|'unavailable'}` (adds `id` = `Date.now().toString(36)+random`, `createdAt` ISO). On quota error, retries once without `state.paint`; if that fails returns `'quota'`.
  - `.list() -> Entry[]` newest first (corrupt JSON → `[]`), `.remove(id) -> boolean`, `.get(id) -> Entry|undefined`
  - `PG.GalleryStore.MESSAGES = { quota: 'Gallery is full — delete an old artwork', unavailable: 'Saving is unavailable in this browser' }`
  - `PG.Challenge.create(rng, characters: CharacterDef[]) -> {characterId, title, palette: string[5], durationSec: 180}` (title from a fixed list of ≥ 8 prompts like "Neon Night Concert", "Cherry Blossom Fan Meet"; palette = 5 distinct preset/neon hexes)
  - `PG.Challenge.score({completion: number, offPaletteUses: number}) -> {stars: 0|1|2|3, message: string}`: stars = completion ≥ 95 → 3, ≥ 70 → 2, ≥ 40 → 1, else 0; minus 1 star (min 0) if `offPaletteUses > 0`.

- [ ] **Step 1: Write the failing tests** (use an in-memory storage fake `{getItem,setItem,removeItem}`; a quota fake whose `setItem` throws `Object.assign(new Error('x'), {name:'QuotaExceededError'})` when the value length > N; a throwing fake whose every method throws):

```js
test('save then list returns newest first', …)
test('caps at 24 entries dropping oldest', …)
test('quota: retries without paint, then reports quota', …)  // small N → ok with state.paint null; tiny N → {ok:false,error:'quota'}
test('throwing storage reports unavailable and list() is []', …)
test('null storage reports unavailable', …)
test('corrupt JSON lists as empty', …)
test('remove deletes by id', …)
test('Challenge.create is deterministic and palette has 5 distinct hexes', …)
test('Challenge.score thresholds and off-palette penalty', …) // (96,0)→3, (96,2)→2, (39,0)→0, (40,1)→0
```

- [ ] **Step 2: Run** `node --test tests/` — Expected: FAIL.
- [ ] **Step 3: Implement both files.**
- [ ] **Step 4: Run** `node --test tests/` — Expected: PASS.
- [ ] **Step 5: Commit** `feat: add saved gallery store and challenge mode logic`

---

### Task 5: Geometry helpers and backgrounds

**Files:**
- Create: `js/core/geometry.js`, `js/core/backgrounds.js`, `tests/geometry.test.js`, `tests/backgrounds.test.js`

**Interfaces:**
- Produces:
  - `PG.Geometry.clientToCanvas(clientX, clientY, rect: {left, top, width, height}, canvasW, canvasH) -> {x, y}` — maps the on-screen (already zoomed/scrolled) bounding rect to canvas pixels: `x = (clientX - rect.left) * canvasW / rect.width`.
  - `PG.Geometry.ZOOM = {min: 0.5, max: 3, step: 0.25}`; `clampZoom(z) -> number` (clamped, rounded to step)
  - `PG.Geometry.mulberry32(seed: number) -> () => number` (seeded rng, values in [0,1))
  - `PG.Backgrounds.LIST: {id, name, swatch: string /*CSS for the picker chip*/}[]` = `white` White, `pastel` Pastel Dream, `stage` Concert Stage, `stars` Starry Night, `grid` Neon Grid, `sakura` Cherry Blossom
  - `PG.Backgrounds.draw(ctx, bg: string, w, h) -> void` — single source of truth used by both the stage background canvas and the exporter. `bg` is a LIST id or `"solid:#rrggbb"`. Decorations (stars, petals, grid lines) use `mulberry32(fixed seed per bg)` so stage and export match exactly. Unknown id falls back to `white`.

- [ ] **Step 1: Write the failing tests** (backgrounds use a recording fake ctx: object whose methods push their name to `calls` and whose `createLinearGradient/createRadialGradient` return `{addColorStop(){}}`):

```js
test('clientToCanvas at 100%', …)        // rect {0,0,600,900}, canvas 900x1350: (300,450)→{450,675}
test('clientToCanvas at 200% scrolled', …) // rect {left:-300,top:-100,width:1200,height:1800}: (300,800)→{450,675}
test('clampZoom clamps and snaps', …)    // 0.1→0.5, 3.4→3, 1.13→1.25
test('mulberry32 is deterministic', …)
test('every background draws without throwing and fills the canvas first', …) // calls[0] is fillRect or the first fillStyle set then fillRect covers 0,0,w,h
test('solid:#hex uses that color', …)    // fake records fillStyle '#123456'
test('unknown id falls back to white', …)
test('decorated backgrounds are deterministic', …) // two runs record identical call lists for 'stars'
```

- [ ] **Step 2: Run** `node --test tests/` — Expected: FAIL.
- [ ] **Step 3: Implement both files.**
- [ ] **Step 4: Run** `node --test tests/` — Expected: PASS.
- [ ] **Step 5: Commit** `feat: add zoom geometry and background renderers`

---

### Task 6: Character art pipeline + Luna and Seri

This task sets the art bar every later art task follows.

**Files:**
- Create: `assets/characters/luna.js`, `assets/characters/seri.js`, `assets/characters/README.md`, `tests/characters.test.js`, `tests/browser/art-preview.html` (renders every registered character side by side with signature colors, for visual review)
- Modify: `index.html` (add the two character script tags after `js/core/*`)

**Interfaces:**
- Consumes: `PG.Registry.register/validate/regions`, `PG.PARTS`, `CharacterDef`
- Produces: registered characters `luna`, `seri`. `tests/characters.test.js` loads `js/core/*.js` plus every file matching `assets/characters/*.js` (via `fs.readdirSync`), so later art tasks get validation for free.

**Art rules (apply to all ten characters):**
- Full-body, front or three-quarter view, idol proportions (head ≈ 1/5 of height), character spans y ≈ 40–880 and is horizontally centered.
- Order inside `svg`: back hair → body/skin → clothing → accessories/weapon → face features → front hair (fringe) → `<g class="lines" fill="none">` (hair strands, fabric folds, lashes, nose, mouth line, eye highlights as ink circles).
- Hair split into ≥ 5 regions (e.g. back mass, fringe left/right, side locks, buns/ponytail); eyes = separate `eyewhite` + `eyes` (iris) regions per eye; eyebrows, lips, blush each their own regions; clothing split into top / sleeves (L and R separately) / bottom / shoes (L and R) / socks where present; ≥ 2 jewelry regions; ≥ 2 accessory regions; weapon regions where listed.
- Every region closed (`Z`), black ink outline from the region's own stroke attrs (`stroke="#2a1f3d" stroke-width="3.5"`), no gaps that make a region look like two.
- Each character gets a distinct pose, silhouette and facial expression as listed below. Signature colors give each card a strong look.

**Roster (original designs):**

| id | name | cat | role | design |
|---|---|---|---|---|
| luna | Luna | nova | Leader · Main Vocal | Twin space buns with star hairpins and long side locks; cropped bomber jacket over corset top, pleated mini skirt, thigh-high boots; crescent-blade mic staff raised in right hand, left hand on hip; confident wink |
| seri | Seri | nova | Main Dancer | Asymmetric wavy bob, one side tucked with hair cuffs; halter top, wide-leg cargo pants with strap belts, chunky sneakers, layered chains + hoop earrings; twin fan blades held open; dance stance, weight on one leg; calm smirk |
| kiki | Kiki | nova | Rapper · Maknae | High side ponytail with big scrunchie, choppy bangs, cat-ear beanie; off-shoulder oversized hoodie, bike shorts, striped knee socks, platform sneakers; star throwing charms; mid-jump with peace sign; open grin |
| kai | Kai | fang | Leader · Vocal | Swept-back hair with one loose strand; long tailcoat with epaulettes, high-collar shirt, choker, slim trousers, chelsea boots, gloves; one hand extended toward viewer; mysterious half-smile |
| dex | Dex | fang | Rapper | Spiky textured hair with headband; varsity jacket over tank top, ripped jeans, high-tops, ear cuffs, chain wallet; arms crossed; smug grin |
| ren | Ren | fang | Sub Vocal | Soft curtain bangs, round glasses; knit cardigan with heart patch, collared shirt + ribbon tie, straight trousers, loafers; holds a paper lantern; shy wave; gentle smile |
| mina | Mina | support | Group Manager | Low bun with pencil through it; blazer over turtleneck, pencil skirt, heels, lanyard badge, wristwatch; reading a clipboard; focused look |
| bo | Grandma Bo | support | Noodle Shop Owner · Retired Hunter | Curly grey perm, round cheeks; short jacket with bow tie front, apron with bowl motif, long skirt, slippers, jade bracelet; holds a steaming noodle bowl and ladle; warm laugh |
| mochi | Mochi | cute | Group Mascot | Round bunny-cat with long floppy ears, big bow, star belly patch, tiny cape, heart-tipped tail; sitting, waving paw |
| boba | Boba | cute | Fox Spirit | Fox with three fluffy tails, bell collar, leaf on head, paw pads; holding a boba tea cup with straw; head tilt |

- [ ] **Step 1: Write the failing tests** in `tests/characters.test.js`:

```js
test('every character file registers a valid character', …)     // Registry.validate(def) deepEqual [] for each
test('every svg has balanced tags', …)                            // tiny tag-stack parser over def.svg (ignores self-closing and comments)
test('every svg contains a lines group', …)                       // /<g class="lines"/
test('no two characters share artwork', …)                        // Set of def.svg strings size === all().length; and no two share >50% of path d strings
test('hair is split into at least 5 regions for humans', …)
test('signature colors only use known parts and valid fills', …)
test('expected roster present', …)                                // updated each art task; this task: ['luna','seri']
```

- [ ] **Step 2: Run** `node --test tests/characters.test.js` — Expected: FAIL (no character files).
- [ ] **Step 3: Draw `luna.js` and `seri.js`** following the art rules and roster rows. Write `assets/characters/README.md`: the `CharacterDef` format, region/id rules, the parts list, minimum counts, and "add a `<script>` tag in `index.html` under `<!-- characters -->`".
- [ ] **Step 4: Run** `node --test tests/` — Expected: PASS.
- [ ] **Step 5: Visual check:** open `tests/browser/art-preview.html` in Chrome, screenshot. Pass = both characters read clearly as the described designs, outlines closed, no stray shapes outside the figure, faces show the listed expression. Fix and repeat until it passes.
- [ ] **Step 6: Commit** `feat: add character art pipeline with Luna and Seri`

### Task 7: Characters Kiki, Kai, Dex

**Files:** Create `assets/characters/kiki.js`, `kai.js`, `dex.js`; Modify `index.html` (script tags), `tests/characters.test.js` (roster list adds the three).
**Interfaces:** same as Task 6.

- [ ] **Step 1:** Update the `expected roster present` test to include `kiki, kai, dex`. Run `node --test tests/characters.test.js` — Expected: FAIL.
- [ ] **Step 2:** Draw the three characters per the Task 6 art rules and roster rows.
- [ ] **Step 3:** Run `node --test tests/` — Expected: PASS.
- [ ] **Step 4:** Visual check in `art-preview.html` as in Task 6 Step 5.
- [ ] **Step 5: Commit** `feat: add Kiki, Kai and Dex artwork`

### Task 8: Characters Ren, Mina, Grandma Bo, Mochi, Boba

**Files:** Create `assets/characters/ren.js`, `mina.js`, `bo.js`, `mochi.js`, `boba.js`; Modify `index.html`, `tests/characters.test.js`.
**Interfaces:** same as Task 6. Cute characters use `fur`, `markings`, `eyes`, `eyewhite`, `blush`, `accessory` (+ `weapon` slot unused).

- [ ] **Step 1:** Update roster test to all 10 ids. Run — Expected: FAIL.
- [ ] **Step 2:** Draw the five characters.
- [ ] **Step 3:** Run `node --test tests/` — Expected: PASS.
- [ ] **Step 4:** Visual check of all 10 in `art-preview.html`; confirm each card is distinguishable at 120px thumbnail width.
- [ ] **Step 5: Commit** `feat: add Ren, Mina, Grandma Bo, Mochi and Boba artwork`

---

### Task 9: Stage — layers, tools, input, zoom, undo/redo

**Files:**
- Create: `js/ui/stage.js`, `js/ui/brushes.js`, `tests/browser.html`, `tests/browser/harness.js` (≈40 lines: `test(name, fn)`, `assert.equal/deepEqual/ok`, runs async tests sequentially, renders results list, sets `document.title` to `PASS <n>` or `FAIL <n>`), `tests/browser/stage.test.js`

**Interfaces:**
- Consumes: Registry, History, State, SessionStore, Geometry, Backgrounds, Colors (Tasks 1–5)
- Produces:
  - `new PG.Stage(container: HTMLElement, {onChange: (info) => void})` where `info = {characterId, completion, canUndo, canRedo, zoom}`; fires after every committed action, undo/redo, zoom, load.
  - Canvas resolution constant `PG.Stage.SIZE = {w: 900, h: 1350}` (viewBox 600×900 × 1.5).
  - `.load(def: CharacterDef)` — renders layers into `container`: `<canvas class="layer-bg">`, `<svg class="layer-fill">` (def.svg with current fills applied; gradient fills become `<linearGradient id="g-<regionId>">` in a `<defs>`), `<canvas class="layer-paint">`, `<svg class="layer-ink">` (clone; CSS `.layer-ink .r { fill: none }`, `pointer-events: none`). Restores that character's session from `SessionStore`.
  - `.setTool(tool: 'fill'|'brush'|'pencil'|'eraser'|'rainbow'|'sparkle')`, `.setColor(fill: Fill)`, `.setSize(px: number)` (brush 2–60, pencil clamps to 1–6), `.setNeon(on: boolean)` (brush strokes get `shadowBlur = size` and `shadowColor = color`)
  - `.undo()`, `.redo()`, `.clearPaint()` (clears freehand layer, keeps fills; undoable), `.resetCharacter()` (back to `State.empty()`; undoable), `.applyTheme(themeMap)`, `.randomize(rng)`, `.setBackground(bg)`
  - `.setZoom(z)`, `.zoomBy(delta)` (via `clampZoom`; CSS `transform: scale()` on an inner wrapper sized to zoom so the center pane scrolls), `.getZoom()`
  - `.snapshot() -> Snapshot`, `.restore(state: {fills, background, paint: string|null})` (async; loads dataURL into paint layer; pushes one history entry)
  - `.layers() -> {bg, fillSvg, paint, inkSvg}` (for Exporter)
  - `.usedColors: Set<string>` (hexes used since load — challenge mode reads this)
  - `PG.Brushes.stroke(ctx, tool, points: {x,y}[], {color, size, neon, hueStart})` — draws the segment between the last two points: `brush` round caps alpha 1; `pencil` 1–6px alpha 0.9; `eraser` `globalCompositeOperation='destination-out'`; `rainbow` hue advances 4° per point from `hueStart`; `sparkle` stamps a 5-point star (and 2 small dots) every ~size px along the path in the current color. Returns the next `hueStart`.
- Input rules: pointer events on `container` with `touch-action: none`; `setPointerCapture` on `pointerdown`; stroke commits on `pointerup`, `pointercancel` or `lostpointercapture` — whichever first — exactly once. Fill tool: on `pointerdown`, `document.elementsFromPoint` → first element with `class="r"` inside `.layer-fill` → `State.withFill`; none → `State.withBackground(snap, 'solid:'+hex)` (gradient fill on background uses `from`). History snapshots after a stroke use `ctx.getImageData` of the paint layer; fill-only actions reuse the previous `paint` reference.
- Keyboard: Ctrl/Cmd+Z undo, Ctrl/Cmd+Y and Ctrl/Cmd+Shift+Z redo, `F` fill, `B` brush, `P` pencil, `E` eraser, `+`/`-` zoom (ignored while typing in an input).

- [ ] **Step 1: Write the failing browser tests** in `tests/browser/stage.test.js` (load real characters `luna` and `mochi`; dispatch synthetic `PointerEvent`s at coordinates computed from a region's `getBoundingClientRect()` center — pick regions whose center lies inside their own shape, verified by `elementsFromPoint`):

```js
test('load renders four layers with all regions', …)            // fillSvg .r count === Registry.regions(luna).length
test('bucket fills only the clicked region', …)                  // that region fill === '#ff66aa'; every other .r stays '#ffffff'
test('bucket on ink line fills region beneath', …)               // click on a point of a .lines path; a .r under it gets filled, ink unchanged
test('bucket on empty area sets background', …)                  // click at (5,5) of stage → snapshot().background === 'solid:#ff66aa'
test('gradient fill creates a linearGradient def', …)
test('brush stroke paints pixels and adds one history entry', …) // alpha>0 at the stroke midpoint; canUndo true; one undo clears it
test('stroke ends on pointercancel with one history entry', …)   // down, move, pointercancel, then lostpointercapture → exactly one undo step
test('eraser removes paint but not fills', …)
test('undo/redo across fill, stroke and reset', …)
test('switching characters preserves work', …)                   // fill on luna, load mochi, load luna → fill still there, canUndo true
test('zoom maps strokes under the cursor', …)                    // setZoom(2); stroke at region center paints pixel at clientToCanvas(center)
test('completion reported through onChange', …)                  // after theme apply, completion === 100
```

- [ ] **Step 2: Open** `tests/browser.html` in Chrome (via the claude-in-chrome tools) — Expected: title `FAIL 12` (or a load error for missing `PG.Stage`).
- [ ] **Step 3: Implement `js/ui/brushes.js` and `js/ui/stage.js`.** Add stage-layer CSS to `style.css` (`.stage-inner{position:relative}` layers `position:absolute; inset:0; width:100%; height:100%`).
- [ ] **Step 4: Reload** `tests/browser.html` — Expected: title `PASS 12`; also `node --test tests/` still PASS.
- [ ] **Step 5: Commit** `feat: add painting stage with bucket, brushes, zoom and undo`

---

### Task 10: UI shell, panels, responsive layout and visual polish

**Files:**
- Modify: `index.html` (full markup + inline SVG icon sprite `<svg hidden><symbol id="i-…">`), `style.css`, `script.js`
- Create: `js/ui/panels.js`, `js/ui/sound.js`, `tests/browser/panels.test.js` (add to `tests/browser.html`)

**Interfaces:**
- Consumes: `PG.Stage` (Task 9), Registry, Colors, Backgrounds
- Produces:
  - `PG.Panels.renderGallery(el, {characters, activeId, query, category, onSelect})` — category chips ("All" + 4 categories), search input, cards (thumbnail = inline SVG of `def.svg` with `def.signature` applied by part, name, role, category badge; hover lift + glow; active ring). Empty search result shows "No characters match “<query>”".
  - `PG.Panels.renderPalette(el, {mode: 'normal'|'neon', recent, onPick})` — presets grid (or NEON grid in neon mode), gradients row, recent row, `<input type="color">` custom picker, random-color button.
  - `PG.Panels.renderTools(el, {tool, size, onTool, onSize})` — buttons Fill/Brush/Pencil/Eraser/Rainbow/Sparkle with icon + label + `aria-pressed`, size slider 1–60 with live preview dot.
  - `PG.Panels.toast(message, kind = 'info'|'success'|'error')`, `PG.Panels.modal({title, body: HTMLElement, actions})` → `{close()}`, `PG.Panels.sparkleBurst(x, y, count = 14)` (CSS-animated ✦ particles, removed on `animationend`)
  - `PG.Sound.play(name: 'pop'|'brush'|'click'|'undo'|'success'|'tada')` (short Web Audio oscillator envelopes; AudioContext created on first user gesture), `PG.Sound.setMuted(b)`, `PG.Sound.isMuted()` (persisted in localStorage key `pg.muted`, wrapped in try/catch).
  - Top bar: logo "Idol Hunters ✦ Paint Studio", Home button (opens a welcome/home overlay with big character cards, Play, Challenge and My Gallery buttons), current character name + role, completion ring %, Save button, mute toggle.
  - Right panel: tools, brush size, palette, neon-mode toggle, themes select + Apply, Random colors button, background picker chips, Undo/Redo/Clear buttons (disabled per `canUndo/canRedo`).
  - Center: stage + zoom −/%/+/fit controls.
  - Bottom bar: Prev, Random character, Next, Reset character (confirm modal), Download PNG.
  - `script.js` wiring: selection updates top bar + gallery active card; `onChange` updates completion ring, undo/redo disabled state; color picks push to `RecentColors` (persisted `pg.recent`); 100% completion triggers `sparkleBurst` + `tada` once per character session.
- Visual direction: CSS tokens on `:root` (`--pink:#ff5fa2; --purple:#8b5cf6; --lavender:#e9d5ff; --neon:#00f0ff; --ink:#2a1f3d; --radius:18px`), animated soft-gradient page background with drifting sparkle layer, glassy panels, rounded pill buttons with hover scale and press bounce, display font stack `"Baloo 2", "Trebuchet MS", system-ui` (no web font download). Respect `prefers-reduced-motion`.
- Responsive: ≥1200px three columns (280px | 1fr | 320px); 768–1199px left panel becomes a slide-in drawer opened by a "Characters" button, right panel 280px; <768px single column: top bar, stage, bottom bar, and a bottom sheet with tabs "Tools" / "Colors" / "More"; gallery drawer full-width. No horizontal page scroll at 360px width.

- [ ] **Step 1: Write the failing browser tests** in `tests/browser/panels.test.js`:

```js
test('gallery renders a card with unique thumbnail per character', …) // 10 cards; thumbnail innerHTML differs pairwise
test('category chip filters cards', …)                                // 'cute' → 2 cards
test('search filters and shows empty message', …)                     // 'zzz' → 0 cards + message
test('palette shows ≥48 presets and switches to neon', …)
test('custom picker and random button call onPick with a hex', …)
test('tool buttons set aria-pressed', …)
test('every button in index.html has a click handler effect', …)      // in an iframe of index.html: click each enabled [data-action] button, assert no error thrown and state/DOM changed or a modal/toast appeared
```

- [ ] **Step 2: Open** `tests/browser.html` — Expected: new tests FAIL.
- [ ] **Step 3: Implement** markup, CSS, `panels.js`, `sound.js`, and `script.js` wiring.
- [ ] **Step 4: Reload** `tests/browser.html` — Expected: `PASS <all>`.
- [ ] **Step 5: Visual check** of `index.html` in Chrome at 1440×900, 1024×768, 390×844 (resize window): screenshot each; pass = layout matches the spec regions, no overlap or horizontal scroll, cards and buttons look polished.
- [ ] **Step 6: Commit** `feat: add game UI shell, panels, sounds and responsive layout`

---

### Task 11: PNG export, saved gallery, challenge mode, backgrounds wiring

**Files:**
- Create: `js/ui/exporter.js`, `tests/browser/exporter.test.js`
- Modify: `script.js`, `js/ui/panels.js`, `style.css`, `index.html`

**Interfaces:**
- Consumes: `Stage.layers()`, `Stage.snapshot()`, `Stage.restore()`, `Stage.usedColors`, `Backgrounds.draw`, `GalleryStore`, `Challenge`
- Produces:
  - `PG.Exporter.compose(stage, scale = 1) -> Promise<HTMLCanvasElement>` — canvas `SIZE.w*scale × SIZE.h*scale`: `Backgrounds.draw` → fill SVG serialized (`XMLSerializer`, fills inlined as attributes, `xmlns` added) drawn via `Image` from `data:image/svg+xml;charset=utf-8,` URL → paint canvas → ink SVG. Independent of zoom.
  - `PG.Exporter.download(stage, def) -> Promise<void>` — `compose(stage, 4/3)` (1200×1800), `toBlob('image/png')`, anchor download named `<id>-artwork-YYYYMMDD-HHMM.png`.
  - `PG.Exporter.thumbnail(stage) -> Promise<string>` — 240×360 PNG dataURL.
  - Save button → `GalleryStore.save({characterId, characterName, thumb, state: {fills, background, paint: paintCanvas.toDataURL()}})`; success toast "Saved to My Gallery ✦"; error toast uses `GalleryStore.MESSAGES[error]`.
  - My Gallery modal (from Home and a top-bar button): grid of thumbnails with character name + date; actions Open (loads character, `stage.restore(entry.state)`), Download (PNG of the thumbnail-free full restore: open then download), Delete. Empty state "No saved artworks yet — tap Save to keep your creations!".
  - Challenge mode (Home → Challenge): `Challenge.create(Math.random, Registry.all())` → loads that character, shows banner with title, 5-swatch palette and mm:ss countdown, palette panel restricted to those 5 + gradients off; at 0:00 or "Finish" → `Challenge.score({completion, offPaletteUses: count of stage.usedColors not in palette})` → result modal with stars, sparkles, "Play again"/"Exit challenge".
  - Background picker chips call `stage.setBackground(id)` (undoable, exported).

- [ ] **Step 1: Write the failing browser tests:**

```js
test('export size ignores zoom', …)                  // setZoom(2.5); compose(stage,4/3) → 1200×1800
test('export preserves fills, paint, ink and background', …) // fill a region red, stroke blue, bg 'stage' → sample pixels: region center red, stroke blue, an ink outline pixel dark, a corner pixel ≠ white
test('export canvas is not tainted', …)              // toDataURL() does not throw
test('save → list → open restores fills and paint', …) // with in-memory storage fake injected
test('challenge scoring counts off-palette colors', …)
```

- [ ] **Step 2: Open** `tests/browser.html` — Expected: new tests FAIL.
- [ ] **Step 3: Implement** exporter, gallery modal, challenge flow, background chips.
- [ ] **Step 4: Reload** — Expected: `PASS <all>`; `node --test tests/` PASS.
- [ ] **Step 5: Commit** `feat: add PNG export, saved gallery, challenge mode and backgrounds`

---

### Task 12: End-to-end QA, single-file build, README

**Files:**
- Create: `tools/build-single.js`, `tests/build.test.js`, `README.md`, `assets/icons/README.md`, `assets/sounds/README.md`

**Interfaces:**
- Produces: `node tools/build-single.js` → `dist/painting-game-single.html`: reads `index.html`, replaces every `<link rel="stylesheet" href="X">` with `<style>` contents and every `<script src="X"></script>` with inline `<script>` contents (escape `</script` as `<\/script`).

- [ ] **Step 1: Write failing** `tests/build.test.js`: runs the build via `child_process.execFileSync('node', ['tools/build-single.js'])`; asserts the output exists, contains no `src="` script tags and no stylesheet `<link>`, and contains every character id string `PG.Registry.register` call (10).
- [ ] **Step 2: Run** `node --test tests/` — Expected: FAIL. **Step 3:** Implement build script. **Step 4:** Run — Expected: PASS.
- [ ] **Step 5: Manual QA in Chrome on `file:///…/index.html` and on `dist/painting-game-single.html`**, recording a GIF (`qa_full_flow.gif`). Checklist — every item must pass; fix and re-run on failure:
  - Select each of the 10 characters from the gallery; prev/next/random cycle through all.
  - Bucket-fill hair, skin, eyes, eyebrows, lips, top, sleeves, bottom, shoes, jewelry, accessory on Luna — each independently.
  - Brush, pencil, eraser, rainbow, sparkle, neon mode all draw as labeled; size slider changes width.
  - Undo ×5 then redo ×5 returns to the same picture; Clear keeps fills; Reset returns to blank.
  - Themes, random colors, gradient fill, background chips, zoom −/+/fit.
  - Save → My Gallery → Open → Download; downloaded PNG opened and matches the screen.
  - Challenge: start, timer counts, finish shows stars.
  - Mute toggle silences sounds; completion ring hits 100% with sparkles.
  - Console has zero errors (`read_console_messages`).
  - 390×844 and 1024×768 layouts usable (drawer/bottom sheet open and close).
- [ ] **Step 6: Write `README.md`**: run (double-click `index.html` or open the single-file build), controls & shortcuts, feature list, project structure, how to add a character (points to `assets/characters/README.md`), how to run tests (`node --test tests/`, open `tests/browser.html`), note that characters are original fan-inspired designs.
- [ ] **Step 7: Commit** `feat: add single-file build, QA fixes and README`
