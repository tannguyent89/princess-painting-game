# v2 Phase 2a: Kid Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the game's screens for a 6-year-old on an iPad: a picture-tile Home, a big picture character picker, a touch-first coloring screen with pinch-zoom and pan, a My Art screen with separate editing copies, a hidden grown-up corner, first-time hints, an install hint and a loading splash.

**Architecture:** The v1 single-page layout becomes four full-screen views (`home`, `picker`, `color`, `myart`), switched by a small router `PG.Screens`. The painting engine (`PG.Stage`, history, autosave, storage) stays. It gains a session id (so a saved picture can be edited as its own copy), anchored zoom, and two-finger pinch/pan. Pure logic (pinch math, install-hint rule, hint counting) lives in `js/core` and is Node-tested; screens are browser-tested.

**Tech Stack:** HTML/CSS/vanilla JS classic scripts on `window.PG`, IndexedDB via `PG.DB`, `node --test`, the browser harness `tests/browser.html` run in real Chrome (claude-in-chrome; headless stalls on IndexedDB), and the iPad checklist run by the requester.

**Spec:** `docs/superpowers/specs/2026-11-29-kids-ipad-game-design.md`. This plan covers §5 (Home and coloring screen), §6.0 (v1 features in v2, completion stars, separate editing copy), §6.3 (touch), §6.8 (splash, transitions, errors), and the install help and grown-up corner from §6.2. My Pictures (§6.9) is Phase 2b.

## Global Constraints

- Vanilla JS classic scripts on `window.PG`. No frameworks, no modules, no build step. The single-file build and `file://` still run.
- Target: **iPad (A16, 11th generation)**, Safari standalone, mostly **landscape**, portrait supported. Phone and desktop keep working.
- **Every tap target ≥ 56×56 CSS px; primary tools ≥ 72 px.** No hover-only UI, no keyboard needed.
- Almost no reading: icons carry meaning, with at most two words under each for the grown-up.
- **Home shows only modes that work now:** 🎨 Color, 🏆 Challenge, 🖼 My Art. Magic, Stickers, Sticker Book and Today's idea appear in their own phases (spec anti-goal: nothing that looks tappable and does nothing).
- **Fill bucket is the default tool.** Brush sizes are three big presets **S/M/L (8/20/40)**, with the slider in the ✨ more sheet.
- Pinch zoom range **50–400 %**, around the pinch center; two-finger pan. Zoom buttons and "fit" stay.
- Completion meter ⭐⭐☆ fills at **33 / 66 / 100 %**.
- Screen transitions **~250 ms** slide or fade; with `prefers-reduced-motion`, switch instantly.
- First-time hints show **at most twice each**.
- Grown-up corner opens only after holding ⚙ for **2 s**.
- Prevent iOS double-tap zoom and pull-to-refresh bounce inside the game.
- All art stays original; never draw or bundle copyrighted characters.
- Save always adds a new My Art entry, and opening a saved picture never touches her live work (spec §6.0).
- Tests:
  - `node --test "tests/*.test.js"`
  - the browser suite in real Chrome at `http://127.0.0.1:8123/tests/browser.html`; the title becomes `PASS n`

## Review Focus

1. **Rotating the iPad mid-session** (landscape ↔ portrait) → the layout refits, the canvas re-centres, no horizontal scroll, no control is pushed off-screen. Test in Task 2 (`coloring screen fits landscape and portrait iPad sizes`).
2. **Pinching while a stroke is under way** (>150 ms) → the stroke is kept as one step and the view zooms around the fingers; no stray marks. Test in Task 3 (`pinch after a stroke started keeps the stroke and zooms around the fingers`).
3. **Leaving the coloring screen mid-stroke** (tapping Home while drawing) → the stroke is committed as one step and autosaved. Test in Task 1 (`leaving the coloring screen commits a stroke in progress`).
4. **Holding ⚙ less than 2 s, or sliding the finger off** → no grown-up corner opens. Test in Task 5 (`grown-up corner needs a full 2-second hold`).
5. **Opening the same saved picture twice** → the second open continues the same editing copy; it doesn't make another one or touch the character's own picture. Test in Task 4 (`reopening a saved picture continues its editing copy`).

---

## File Structure

```
js/ui/screens.js         PG.Screens: register/show/current, transitions, back-to-home
js/ui/home.js            Home screen tiles + splash
js/ui/picker.js          character picker grid with picture category tabs
js/ui/colorscreen.js     coloring screen layout: tool rail, palette, size presets, more sheet, bottom bar
js/ui/myart.js           My Art screen (replaces the My Gallery modal)
js/ui/grownups.js        grown-up corner (hold ⚙ 2 s), install help, install banner
js/ui/hints.js           animated hand hints (shown ≤ 2×)
js/core/geometry.js      (modify) ZOOM max 4, pinchZoom(), zoomAnchorScroll()
js/core/install.js       PG.Install.needsHint() (pure)
js/core/hints.js         PG.HintStore: per-hint show counts in the 'progress' store
js/ui/stage.js           (modify) sessionId, anchored setZoom, pinch/pan, pen pressure
js/core/autosave.js      (modify) records keyed by session id, carrying characterId
index.html, style.css    (rewrite) four screens + new components
script.js                (slim down) boot + wiring only
tests/geometry.test.js, tests/install.test.js, tests/hints.test.js, tests/autosave.test.js (Node)
tests/browser/screens.test.js (new), stage/panels tests (updated for the new DOM)
```

Shared names, used by every task:

```js
PG.Screens.show(name: 'home'|'picker'|'color'|'myart', params?: object) -> Promise<void>
PG.Screens.current() -> string
// coloring screen params: { characterId } or { entryId } (opening a My Art copy)
// session ids: a character's own picture = characterId; a saved picture's editing copy = 'art:' + entryId
```

---

### Task 1: Screen router, Home tiles, splash, iOS gesture guards

**Files:**
- Create: `js/ui/screens.js`, `js/ui/home.js`, `tests/browser/screens.test.js`
- Modify: `index.html`, `style.css`, `script.js`, `tests/browser.html`, `sw.js` (PRECACHE + `VERSION = 'v2.2.0'`)

**Interfaces:**
- Produces:
  - `PG.Screens.register(name, { el: HTMLElement, onShow?(params): void|Promise, onHide?(): void })`
  - `PG.Screens.show(name, params)`: calls the old screen's `onHide`, then the new one's `onShow`. It toggles the `.screen.active` class with a 250 ms slide/fade (instant under reduced motion) and resolves when visible. Showing the current screen again just re-runs `onShow`.
  - `PG.Screens.current() -> string`
  - The coloring screen's `onHide` calls `stage.commitStroke()`, a new public alias of `_endStroke(true)` on `PG.Stage`.
  - Home tiles have `data-action`: `go-color` (→ picker), `challenge`, `go-myart`.
  - The splash `#splash` shows from page load until `PGApp.restored` resolves (minimum 600 ms, so it doesn't flash). Then it fades and Home appears.
  - iOS guards:
    - CSS: `html, body { overscroll-behavior: none; }`, `touch-action: manipulation` on buttons, `touch-action: none` on the canvas.
    - JS: `document.addEventListener('gesturestart', e => e.preventDefault())`, plus a `dblclick` preventDefault on the app root.

- [ ] **Step 1: Write failing browser tests** in `tests/browser/screens.test.js` (index.html in an iframe, same `appFrame` helper as panels.test.js, moved to `tests/browser/helpers.js` and loaded first):

```js
test('splash shows until storage is restored, then Home', …)
// in a fresh iframe: #splash visible right after load; after PGApp.restored + 700ms → #splash hidden, current() === 'home'
test('Home shows exactly the working modes', …)
// tiles [data-action] = ['go-color','challenge','go-myart']; each tile ≥ 120×120 px
test('screens switch and Home is always reachable', …)
// click go-color → current 'picker'; pick luna → 'color'; click [data-action="home"] → 'home'
test('leaving the coloring screen commits a stroke in progress', …)
// on color screen: brush pointerdown+move (no up) → PG.Screens.show('home') → stage.history canUndo true, one entry
test('reduced motion switches screens instantly', …)
// matchMedia stub reduced → show() resolves in < 50 ms
```

- [ ] **Step 2: Run the browser suite.** Expected: the 5 new tests FAIL.
- [ ] **Step 3: Implement** `screens.js` and `home.js`. Restructure `index.html` into `<section class="screen" id="screen-home|picker|color|myart">`. Task 2 builds the coloring screen's contents; this task moves the existing stage and tools into `#screen-color` unchanged, so painting keeps working. Remove the v1 top bar. Each screen has its own header, and Home has the ⚙ (wired in Task 5). Add the new scripts to `index.html` and `tests/browser.html`, and the new files to `sw.js` PRECACHE (the `sw.test.js` coverage test enforces this).
- [ ] **Step 4: Run both suites.** Expected: all PASS. Update the v1 panels tests that relied on the old top bar to use the new screens. The every-button test now visits each screen and clicks its visible `[data-action]` buttons.
- [ ] **Step 5: Commit** `feat: screen router, picture-tile Home, splash and iOS gesture guards`

---

### Task 2: Character picker and the touch-first coloring screen

**Files:**
- Create: `js/ui/picker.js`, `js/ui/colorscreen.js`
- Modify: `index.html`, `style.css`, `script.js`, `js/ui/panels.js` (palette and tools render into the new containers), `sw.js` PRECACHE, `tests/browser/screens.test.js`

**Interfaces:**
- Consumes: `PG.Screens`, `PG.Stage`, `PG.Panels.renderPalette/renderTools/thumbnail`
- Produces:
  - **Picker:** picture category tabs (✨ All + the 4 `PG.CATEGORIES`, emoji + one word). It shows a grid of big character cards (thumbnail, name), at least 160 px wide. Tapping a card → `PG.Screens.show('color', { characterId })`. No search box.
  - **Coloring screen regions** (spec §5 sketch):
    - Top bar: 🏠 (`data-action="home"`), completion meter `#meter` (3 star spans with class `on`), character name, 💾 Save (`data-action="save"`).
    - Left rail: the 6 tools (`data-tool`), each ≥ 72 px, in the order Fill, Brush, Pencil, Eraser, Rainbow, Sparkle.
    - Right panel: palette swatches ≥ 44 px, recent colors, size presets `data-size="8|20|40"` labelled S/M/L, and ✨ more (`data-action="more"`).
    - Bottom bar:
      - ↶ Undo and ↷ Redo
      - a character strip: ◀ (`data-action="prev"`), 5 portrait buttons centred on the current character, ▶ (`data-action="next"`)
      - 🧽 Clear (`data-action="clear"`)
      - 🧹 Start over (`data-action="reset"`), which opens a picture confirmation: a big ✔ and ✖, no sentence needed
  - **More sheet** (`PG.Panels.modal`, class `sheet`): themes as picture swatch chips (each applies on tap), 🎲 Random colors, background chips, a Neon colors toggle, a 🌈 custom-color swatch (`input type=color`), and the size slider 1–60.
  - **Completion meter:** `PG.ColorScreen.stars(completion: number) -> 0|1|2|3`. Thresholds are 33 / 66 / 100, meaning 1 star at ≥ 33, 2 at ≥ 66, 3 at 100.
  - Fill is selected when the screen first opens in a session.
- [ ] **Step 1: Write failing browser tests** in `screens.test.js`:

```js
test('picker shows big cards with picture category tabs and no search', …)
// 10 cards, each ≥ 160px wide; tabs count 5; no input[type=search]; tab 'cute' → 2 cards
test('coloring screen has the kid layout with big targets', …)
// 6 [data-tool] each ≥ 72×72; every visible button ≥ 56×56; fill aria-pressed true; size presets 8/20/40 present
test('completion meter fills at 33, 66 and 100 percent', …)
// PG.ColorScreen.stars(32)=0, (33)=1, (65)=1, (66)=2, (99)=2, (100)=3; after applyTheme → 3 .on stars in #meter
test('size presets set the brush size', …)        // tap data-size=40 → stage.size === 40
test('start over asks with a picture confirmation', …) // click reset → modal with ✔/✖; ✖ keeps fills; ✔ empties them (undoable)
test('more sheet holds themes, random colors, backgrounds, neon and custom color', …) // each control changes stage state
test('coloring screen fits landscape and portrait iPad sizes', …)
// iframe 1180×820 and 820×1180: documentElement.scrollWidth ≤ width+1; every [data-action] and [data-tool] rect inside the viewport; stage-zoom fully visible at zoom 1
```

- [ ] **Step 2: Run the browser suite.** Expected: the new tests FAIL.
- [ ] **Step 3: Implement** `picker.js` and `colorscreen.js`, and restyle `style.css` for the screens (landscape grid: rail | canvas | panel; portrait: rail on top as a row, panel as a bottom drawer). The `#meter` replaces the % ring. Remove the v1 left gallery panel, the top-bar progress ring and the bottom-bar Download (Download moves to My Art, Task 4).
- [ ] **Step 4: Run both suites.** Expected: all PASS.
- [ ] **Step 5: Commit** `feat: big picture character picker and touch-first coloring screen`

---

### Task 3: Pinch-zoom, two-finger pan, anchored zoom, Pencil pressure

**Files:**
- Modify: `js/core/geometry.js`, `js/ui/stage.js`, `tests/geometry.test.js`, `tests/browser/stage.test.js`

**Interfaces:**
- Produces:
  - `PG.Geometry.ZOOM = { min: 0.5, max: 4, step: 0.25 }`. `clampZoom` still snaps; buttons use it.
  - `PG.Geometry.pinchZoom(startZoom: number, startDist: number, dist: number) -> number`: `startZoom * dist / startDist`, clamped to [0.5, 4], not snapped.
  - `PG.Geometry.zoomAnchorScroll(anchor: {x,y} /*client*/, hostRect, scroll: {left,top}, zoomBefore, zoomAfter, contentOffset: {x,y}) -> {left, top}`: the new scroll position that keeps the content point under `anchor` fixed.
  - `stage.setZoom(z, anchor?: {x,y})`: with an anchor, adjusts `container.scrollLeft/Top` using `zoomAnchorScroll`. Without one, it keeps the view centre.
  - While `stage.gesture` is true with two pointers:
    - Each `pointermove` updates the zoom with `pinchZoom` around the midpoint.
    - It also pans by the midpoint's movement (scrolls the container).
    - Neither ever paints.
  - Pencil: when `e.pointerType === 'pen'` and `e.pressure > 0`, the segment width is `size * SCALE * (0.4 + 0.9 * pressure)`. Fingers and mouse keep the fixed width.

- [ ] **Step 1: Write failing tests:**

```js
// tests/geometry.test.js
test('pinchZoom scales by finger distance and clamps to 50–400%', …) // (1,100,200)=2; (1,100,10)=0.5; (2,100,400)=4; (1.3,100,100)=1.3
test('zoomAnchorScroll keeps the point under the fingers still', …)
// anchor (300,300), hostRect {left:0,top:0}, scroll {0,0}, zoom 1→2, contentOffset {0,0} → {left:300, top:300}
test('clampZoom allows up to 400%', …) // clampZoom(4)=4, clampZoom(5)=4
// tests/browser/stage.test.js
test('pinch zooms around the fingers and never paints', …)
// two touch pointers 100px apart, move them to 200px apart → getZoom() ≈ 2 (±0.05); paint canvas has 0 painted pixels
test('two-finger pan moves the view', …) // set zoom 2; both pointers move +50,+30 → container scrollLeft/Top decrease by ≈50/30
test('pinch after a stroke started keeps the stroke and zooms around the fingers', async …)
// finger 7 strokes 200ms, finger 8 lands, pinch out → canUndo true (one entry), zoom > 1, no marks along finger 8's path
test('Apple Pencil pressure changes brush width', …)
// pen pressure 0.2 vs 1.0 strokes at size 20 → painted band height for 1.0 > 1.8× that for 0.2
```

- [ ] **Step 2: Run both suites.** Expected: the new tests FAIL.
- [ ] **Step 3: Implement** per the Interfaces. Keep the pointer positions of active pointers in a `Map(id → {x,y})`. Record the start distance and zoom when the second pointer lands.
- [ ] **Step 4: Run both suites.** Expected: all PASS.
- [ ] **Step 5: Commit** `feat: pinch-zoom up to 400%, two-finger pan, anchored zoom, Pencil pressure`

---

### Task 4: My Art screen and separate editing copies

**Files:**
- Create: `js/ui/myart.js`
- Modify: `js/ui/stage.js`, `js/core/autosave.js`, `script.js`, `index.html`, `style.css`, `sw.js` PRECACHE, `tests/autosave.test.js`, `tests/browser/screens.test.js`

**Interfaces:**
- Produces:
  - `stage.load(def, sessionId = def.id)`, with `stage.sessionId` exposing it. The history lives under `sessions.get(sessionId)`. Everything that today uses `def.id` for the session uses `sessionId`.
  - Opening a saved picture creates an editing copy:
    - It runs `PG.Screens.show('color', { entryId })`.
    - On the first open, it loads the def with session `'art:' + entryId` and seeds it from the entry's state.
    - Reopening the same entry continues that session (in memory and from autosave).
    - The character's own session is never touched.
    - The Phase 1 "keep current work in My Art first" step is removed.
  - Saving from an editing copy adds a new entry; the original entry is unchanged.
  - The coloring screen shows a small 🖼 badge next to the name while editing a copy.
  - Autosave:
    - Records are keyed by session id, with a `characterId` field.
    - `restoreAll(registry, decodePaint) -> {[sessionId]: {characterId, snapshot}}`. It skips records whose `characterId` (or, for old records, `id`) isn't registered.
    - Deleting a My Art entry also deletes the `'art:' + id` autosave record.
  - **My Art screen** (`#screen-myart`): a grid of saved pictures, newest first, with cards ≥ 180 px.
    - Tapping a card opens its editing copy.
    - Each card has ⬇ (Download PNG, as before) and 🗑. Delete shows a picture confirmation (✔/✖).
    - Damaged entries keep their placeholder and can still be deleted.
    - The empty state is a picture of a blank canvas with a big 🎨 button to the picker.
    - Back up and Restore move to the grown-up corner (Task 5).
  - The v1 My Gallery modal and its top-bar button are removed.

- [ ] **Step 1: Write failing tests:**

```js
// tests/autosave.test.js
test('records are keyed by session and carry the character id', …)
// schedule('art:e1', snap with characterId 'luna' via opts) → record id 'art:e1', characterId 'luna'; restoreAll → {'art:e1': {characterId:'luna', snapshot}}
test('old records without characterId still restore by id', …)
// tests/browser/screens.test.js
test('opening a saved picture edits a copy and leaves the character alone', …)
// luna has hair red; save; change luna hair blue; open entry from My Art → stage.sessionId 'art:<id>', hair red; back to picker → luna → hair blue
test('reopening a saved picture continues its editing copy', …)
// open entry, color skirt green, go home, open entry again → skirt green, art list length unchanged
test('saving an editing copy adds a new picture', …) // art list +1, original entry state unchanged
test('My Art delete asks first and removes the editing copy too', …) // 🗑 → ✔ → entry gone, autosave 'art:<id>' gone
```

- [ ] **Step 2: Run both suites.** Expected: the new tests FAIL.
- [ ] **Step 3: Implement** per the Interfaces. `Autosave.schedule(sessionId, snap, characterId)` gains a third parameter.
- [ ] **Step 4: Run both suites.** Expected: all PASS.
- [ ] **Step 5: Commit** `feat: My Art screen with separate editing copies`

---

### Task 5: Grown-up corner, install help, first-time hints

**Files:**
- Create: `js/ui/grownups.js`, `js/ui/hints.js`, `js/core/install.js`, `js/core/hints.js`, `tests/install.test.js`, `tests/hints.test.js`
- Modify: `index.html`, `style.css`, `script.js`, `sw.js` PRECACHE, `tests/browser/screens.test.js`

**Interfaces:**
- Produces:
  - `PG.Panels.holdButton(el, ms = 2000, onHold)`:
    - On pointerdown it starts a ring-fill animation and a timer.
    - pointerup, pointercancel or pointerleave before `ms` cancels it.
    - At `ms` it calls `onHold` once.
  - The ⚙ on Home (small, bottom-right, `aria-label="Grown-ups"`) uses `holdButton`.
  - **Grown-up corner** (modal):
    - 🔊 Sound on/off
    - 💾 Back up my art and 📂 Restore (the Phase 1 functions, moved here)
    - 📲 Install help: a picture guide, Safari Share → Add to Home Screen
    - 👧 Her name: a text field stored in the progress store (`{id:'settings', childName}`) for later sticker text
  - `PG.Install.needsHint({ ua, maxTouchPoints, standalone, displayModeStandalone, dismissed }) -> boolean`:
    - true for iPad, iPhone, or "Macintosh" with `maxTouchPoints > 1`, when not standalone and not dismissed
    - false for other browsers, for standalone, and when dismissed
  - Install banner on Home when `needsHint` is true: a picture of Share → Add to Home Screen, plus ✖ (sets `{id:'settings', installHintDismissed:true}`).
  - `new PG.HintStore(db)`: `shouldShow(id) -> Promise<boolean>` (show count < 2), `markShown(id) -> Promise<void>`. Counts live in the progress record `{id:'hints', counts:{}}`. With an unavailable db: shouldShow → true once per page load, never throws.
  - Hints (`hints.js`), an animated 👆 hand plus an icon, no text:
    - `tap-part`: first time on the coloring screen, pointing at a region centre
    - `pinch`: after 3 fills in a session, two hands
    - `hold-gear`: never shown to the child

- [ ] **Step 1: Write failing tests:**

```js
// tests/install.test.js
test('install hint shows for iPad Safari not yet installed', …)
// ua 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15', maxTouchPoints 5, standalone false → true
test('install hint hides when standalone, dismissed, or not an Apple touch device', …) // each → false
// tests/hints.test.js  (memory db)
test('a hint shows at most twice', …)          // shouldShow true, mark, true, mark, false
test('hints still work without storage', …)    // unavailable db → shouldShow resolves true, markShown resolves
// tests/browser/screens.test.js
test('grown-up corner needs a full 2-second hold', async …)
// pointerdown on ⚙, up at 500ms → no modal; pointerdown, pointerleave at 1500ms → no modal; hold 2100ms → modal with backup/restore/sound/install
test('first coloring visit shows the tap hint, then never more than twice', …)
// fresh hints store: open color → .hint visible; reopen twice more → shown on 2 visits only
test('install banner can be dismissed for good', …) // stub needsHint inputs → banner shows; ✖ → gone; reload → not shown
```

- [ ] **Step 2: Run both suites.** Expected: the new tests FAIL.
- [ ] **Step 3: Implement** per the Interfaces.
- [ ] **Step 4: Run both suites.** Expected: all PASS.
- [ ] **Step 5: Commit** `feat: grown-up corner, install help and first-time hints`

---

### Task 6: Kid-friendly Challenge, final pass, deploy

**Files:**
- Modify: `script.js` (challenge flow), `style.css`, `index.html`, `sw.js` (PRECACHE check), `README.md`, `docs/ipad-checklist.md`, `tests/browser/screens.test.js`

**Interfaces:**
- Produces:
  - The Challenge tile on Home starts a challenge. It runs the Phase 1 challenge logic, kept as is: blank characters preferred, prior work restored.
  - It opens the coloring screen with a challenge strip: 5 big swatches (the palette is restricted to these), a **timer ring** (SVG circle whose stroke shrinks over 180 s; it turns pink in the last 20 s), and ✔ Finish / ✖ Exit icons.
  - The result is shown with big stars and the two buttons ▶ (play again) and 🏠. Reading isn't needed.
  - README: the structure section is refreshed (also closes the Phase 1 deferred minor), and the play section is updated for the new screens.
  - `docs/ipad-checklist.md` gets a Phase 2a section:
    - landscape and portrait
    - pinch and pan
    - Pencil pressure, if available
    - the 2-second grown-up hold
    - the install banner
    - My Art editing copies
    - hints

- [ ] **Step 1: Write failing browser tests:**

```js
test('challenge from Home shows a timer ring and five big swatches', …)
// click challenge tile → current 'color'; .ch-ring svg present; 5 .swatch in palette, each ≥ 56px; ✔ and ✖ present
test('every button on every screen does something', …)
// visit home, picker, color, myart (with one saved entry); click each visible enabled [data-action]; mutation within 5s; no errors
```

- [ ] **Step 2: Run the browser suite.** Expected: FAIL (no ring yet; the every-screen test is new).
- [ ] **Step 3: Implement** the challenge strip, ring and result per the Interfaces. Bump `sw.js` `VERSION` to `'v2.2.0'` if Task 1 didn't, and confirm `node --test` passes the precache coverage test.
- [ ] **Step 4: Run both suites.** Expected: all PASS. Take screenshots at 1180×820 and 820×1180 (iframe in the Chrome tab) of Home, picker, coloring and My Art. They should match the layout rules: big targets, nothing clipped, no horizontal scroll.
- [ ] **Step 5: Commit** `feat: kid-friendly challenge; docs for phase 2a`
- [ ] **Step 6: Final review** (whole branch) before deploying, then fast-forward `master`, `git push origin master`. Confirm the Pages build is `built` and the live URL shows the Home tiles. Expected: the live page's `PGApp` reports `PG.Screens.current() === 'home'` and the cache `idol-hunters-v2.2.0` exists.
