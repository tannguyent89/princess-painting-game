# Idol Hunters Paint Studio, v2 for a 6-year-old on iPad: Design

Date: 2026-11-29 · Status: draft for approval (after builder review) · Builds on the shipped v1 (`master` @ 7551944)

## 1. Intent

The game is for the requester's **6-year-old daughter**, who plays on an **iPad**. Success means she can open it
from her home screen and play alone with nothing to read and nothing that frustrates her. She should make
pictures she's proud of and want to come back. A grown-up should be able to print a picture or save it to
Photos.

The six-mode feature list in the request came from ChatGPT, not from watching her play. The requester asked
for a recommendation, and **approved Option A** (section 4): go deep on what a 6-year-old enjoys most,
instead of spreading the work thinly over six modes.

## 2. Goals, non-goals, anti-goals

**Goals**
1. Fix the 8 known issues from v1 (section 6.1).
2. Installable, offline iPad app: GitHub Pages plus Add to Home Screen, with work that never gets lost.
3. Kid-first, touch-first redesign: big picture buttons, almost no reading, pinch-zoom and pan, autosave.
4. Richer coloring: glitter and pattern fills, transparent-background export, Save to Photos and Print.
5. **Sticker Studio:** decorate a picture with stickers, sparkles, frames and simple text.
6. **Magic Transformation:** turn a character magical with glow, wings or aura, animated particles and
   magical backgrounds.
7. Rewards a 6-year-old feels: stars, a sticker-book collection, a daily picture idea, and unlockable extras.

**Non-goals (for now, may come later if she asks)**
- Fashion/dress-up mode, Character Creator, Concert mode.
- Multiple poses per character. Every pose is a brand-new drawing; the 10 current characters keep one pose each.
- XP numbers, levels, percentages shown to the child. Progress is shown as stars and a filling sticker book.
- A layer panel for the child. The engine keeps its internal layers; she never manages layers.
- Accounts, cloud sync, sharing to the internet, analytics, ads.

**Anti-goals (would make it a failure even if it "works")**
- Any screen she can't use without reading.
- Losing a picture: a crash, Safari clearing storage, an accidental tap.
- Locking her out of her favourite character or making her grind.
- Anything scary. "Demon hunters" stay sparkly and magical, with no monsters.
- Copying the KPop Demon Hunters / HUNTR/X characters, names or look. All art stays original, as in v1.
- Buttons or modes that look tappable but do nothing (carried over from v1).

## 3. Constraints

- **Tech stays as v1:** HTML, CSS and vanilla JS classic scripts sharing the `window.PG` namespace. No
  frameworks, no build step required to run. Keep the existing structure (`js/core` pure and Node-tested,
  `js/ui` DOM, `assets/characters/*.js` art) and its tests (62 Node, 36 browser).
- **Target device:** **iPad (A16, 11th generation)** on a current iPadOS, using Safari launched from the home
  screen (standalone mode), mostly **landscape**, portrait supported. It's a modern device, so Web Share
  with files, `storage.persist()` and smooth canvas animation are all available; no legacy fallbacks are needed
  beyond a plain download if sharing is cancelled. Desktop and phone keep working but are secondary.
- **Hosting:** GitHub Pages from `github.com/tannguyent89/princess-painting-game` (root of `master`). The
  requester didn't object. Builder: if Pages can't be enabled, stop and report rather than picking another host.
- **Offline:** a service worker caches every file, so after the first visit it runs with no internet.
  `file://` (desktop) must still work; the service worker simply isn't registered there.
- **Storage:** IndexedDB for artwork, autosave and progress, because localStorage's ~5 MB is too small for
  pictures. Call `navigator.storage.persist()`. Safari can evict data from sites not opened for weeks; a
  home-screen app is exempt, so the in-app install hint matters.
- **Safari memory:** iPad Safari limits total canvas memory (roughly 384 MB) and kills pages that exceed
  it. Keep live canvases few and at the current 900×1350 size. Free hidden canvases (set width/height to 0)
  after export. Keep the v1 patch-based paint history.
- **Touch:** every tap target is at least 56×56 CSS px; the primary tools are 72 px or more. No hover-only UI,
  no keyboard needed. Prevent iOS double-tap zoom and the pull-to-refresh bounce inside the game.
- **Assets:** all new art (stickers, frames, wings, backgrounds, icons) is original SVG, either hand-made
  or generated in code. No downloaded clip art. Sounds stay synthesized.

## 4. Approaches (requester picked A)

| | What | Trade-off |
|---|---|---|
| **A, picked** | Fix bugs, make it an iPad app, kid redesign, richer coloring, plus **Sticker Studio**, **Magic Transformation** and kid rewards | Fashion, Concert and Creator are deferred. Reuses existing art, so effort goes into polish and delight |
| B | All six modes from the request | Needs a whole new dress-up art system (shared bodies, every outfit redrawn per pose) and about 30 new pose drawings. Many times the work, with a high risk of thin modes; XP and percentages mean little at 6 |
| C | Bug fixes, iPad install and a kid-friendly redesign only | Fast, but still feels like a coloring page rather than a game |

Why A: a 6-year-old feels easy taps, sparkles, stickers, celebrations and seeing her pictures in Photos.
A delivers all of that, and leaves room to add dress-up later if she asks for it.

## 5. Experience overview

```
Home (big picture tiles)
 ├─ 🎨 Color      → pick a character → coloring screen
 ├─ ✨ Magic      → pick a character (or a saved picture) → transformation screen
 ├─ 🌟 Stickers   → pick a saved picture or a character → sticker screen
 ├─ 🖼 My Art     → her saved pictures (open, add stickers, make magic, save to Photos, delete)
 ├─ 📒 Sticker Book → collection of everything she has earned
 └─ 💡 Today's idea bubble (daily picture mission)
Grown-up corner (hold the ⚙ button for 2 s): sound, backup/restore, install help, reset progress
```

Every screen has a big **Home** button (top left) and **Save** (top right) where saving applies. Icons
carry the meaning, with one or two words underneath for the grown-up. First-time hints are a short animated
hand pointing (for example, tap a part, then pinch). Each hint shows at most twice.

Coloring screen sketch (landscape):
```
┌────────────────────────────────────────────────────────────────┐
│ 🏠                    ⭐⭐☆   Luna                   💾 Save  │
├──────┬───────────────────────────────────────────────┬──────────┤
│ 🪣   │                                               │ ● ● ● ● │
│ 🖌   │                                               │ ● ● ● ● │
│ ✏️   │              [ character canvas ]             │ ● ● ● ● │
│ 🧽   │          pinch = zoom, 2 fingers = pan        │ ✨ ▦ ♥  │ ← glitter / pattern / recent
│ 🌈   │                                               │  [size]  │
│ ⭐   │                                               │          │
├──────┴───────────────────────────────────────────────┴──────────┤
│  ↶ Undo   ↷ Redo        ◀  👤👤👤👤👤  ▶           🧹 Start over │
└────────────────────────────────────────────────────────────────┘
```

## 6. Design by area

### 6.0 Decisions settled after review (builder's calls unless noted)
- **Opening a saved picture never touches her live work.** Opening an entry from My Art starts a separate
  editing copy, not that character's autosaved state. **Save always adds a new entry**, never overwrites;
  deleting happens only in My Art. Re-saving the same picture earns no extra star. The character's own
  autosave continues untouched underneath.
- **v1 features in v2:**
  - kept, kid-first, in a ✨ "more" sheet on the coloring screen: themes, Random colors, background
    scenes, Neon colors (a palette tab), and a rainbow custom-color swatch
  - Challenge becomes a Home tile, with picture swatches and a timer ring
  - Download becomes Save (Photos / Print / Share)
  - Reset becomes "Start over" with a picture confirmation; Clear (freehand paint only) stays
  - character search text box is dropped in favour of a big picture grid with picture category tabs
- **Two kinds of stars:** the ⭐⭐☆ in the coloring header is a **completion meter** (fills at 33/66/100%),
  replacing the % ring. **Reward stars** are the counter on Home. Challenge stars count toward reward
  stars, at most 3 per day.
- **Second finger after 150 ms:** the first stroke is kept and committed, painting stops, and the two
  fingers zoom/pan. No new marks start until all fingers lift. Sticker Studio uses the same pointer
  state machine.
- **Deploys (requester to confirm at approval):** each finished phase is pushed to `master` and goes live on
  GitHub Pages. Work continues to the next phase without waiting; the requester tries it on the iPad
  whenever convenient and reports issues, which are fixed in the following phase.
- **v1 migration:** v1 was only ever opened from disk or localhost, so its saved data lives at a different
  address and can't reach the Pages app. No migration code; the backup import (6.2) covers any future need.

### 6.1 The 8 v1 fixes
1. Double-tapping Save or Download makes duplicates. Ignore taps while one is in flight.
2. Keyboard shortcuts act behind dialogs and Home. Ignore them while any overlay is open.
3. One Escape closes stacked dialogs. Only the topmost dialog handles Escape. Also, don't open the
   challenge result over another dialog; queue it.
4. `redo()` mid-stroke. End the stroke first, like `undo()`.
5. Opening a saved picture whose character no longer exists applies it to the current character. Show a
   friendly message and do nothing.
6. A corrupt saved picture, or a failed delete, gives no feedback. Show a friendly error.
7. Colors that were undone still cost a challenge star. Count off-palette colors from the final picture,
   plus a flag for off-palette or rainbow strokes that are still visible.
8. A second finger commits the first stroke. A second touch never paints; two fingers mean pinch or pan
   (6.3).

The existing challenge mode stays, but simplified for her: picture swatches, a big timer ring, and no
reading.

### 6.2 Install, offline, storage, autosave
- `manifest.webmanifest` (name "Idol Hunters", standalone display, landscape-preferred, theme colors),
  plus PNG icons (180 and 512 px) drawn from an original star/mic emblem, plus apple-touch-icon and
  `apple-mobile-web-app-capable` meta tags.
- `sw.js`: cache-first for app files, using a versioned cache name tied to a constant bumped on each
  release. It updates in the background, and a new version activates on the next launch. No network
  requests beyond the app's own files.
- **IndexedDB store** (`PG.DB`, a small promise wrapper) with these object stores:
  - `art`: saved pictures. Each has an id, kind (`color` | `sticker` | `magic`), characterId, thumb Blob,
    full PNG Blob, editable state, and createdAt.
  - `autosave`: one record per character, holding fills, background, paint PNG and the pattern/glitter
    choices.
  - `progress`: stars, unlocked items, sticker-book entries, daily-idea status, hints seen, settings.
- **Autosave**: 1 s after each committed change, and when the app goes to the background
  (`visibilitychange`). On launch, restore every character's last state. Undo history isn't persisted.
- **Backup** (grown-up corner): export all data as a single `.json` file through the share sheet, and
  import it back (merging; no duplicates by id).
- **Install help** (grown-up corner, and a one-time banner when Safari isn't in standalone mode): a picture
  guide showing Share → Add to Home Screen.

### 6.3 Touch and canvas
- One finger: the current tool. Two fingers: pinch zoom (50–400%, around the pinch center) and pan. Zoom
  buttons stay. A "fit" button resets the view.
- A stroke never commits from an accidental tap by a second finger. If a second finger lands within 150 ms
  of the first, the first finger's marks are discarded and it becomes a gesture.
- Fill bucket is the default tool. Brush sizes are 3 big presets (S/M/L) plus the slider in a "more" sheet.
- Apple Pencil: if `pointerType === 'pen'`, brush width follows pressure.
- Haptics are unavailable in Safari; sound and animation give the feedback.

### 6.4 Richer coloring
- **New Fill kinds**, added to `PG.Colors` and handled by the stage, exporter and thumbnails:
  - `{type:'pattern', pattern, color, color2}`, where pattern is one of `stripes`, `dots`, `hearts`,
    `stars`, `checks`, `zigzag`, built as SVG `<pattern>` defs in objectBoundingBox-independent user space.
  - `{type:'glitter', color}`: a base color plus a fixed, seeded sparkle pattern. The on-screen version may
    shimmer with a CSS animation; the export is the static frame.
- Palette: a big swatch grid (the current 64 colors, but bigger on iPad), plus "special" tabs for Gradients,
  Glitter and Patterns. A pattern uses the current color plus white, or a second picked color.
- **Export**: "Save" stores the picture in My Art and offers **Save to Photos / Print / Share** through
  `navigator.share({files:[png]})`, falling back to a download. A grown-up toggle allows a **transparent
  background** (no background layer).

### 6.5 Sticker Studio
- Base: a saved picture from My Art (its full PNG) or a character's current coloring.
- Tray of **at least 60 original stickers** in tabs:
  - hearts, stars, sparkles, bows, crowns
  - music: mics, notes
  - food: boba, donuts
  - critter faces (Mochi, Boba)
  - speech bubbles
  - **8 decorative frames** (whole-picture borders)
  - text stickers: preset words like "Love", "Wow!", "Best!", and her name, typed once by a grown-up and
    stored in settings. Any text uses big fun system fonts.
- Interactions:
  - Tap a sticker to drop it in the middle.
  - Drag to move.
  - The selected sticker shows big handles: a corner handle rotates and resizes together, plus a 🗑
    delete button and a ⬆ bring-to-front button.
  - Two-finger pinch or rotate on a sticker also works.
  - Frames replace the previous frame.
  - Undo and redo cover every sticker action.
- Save renders the base and the stickers to a PNG, stored as kind `sticker` with editable sticker state,
  so it can be reopened and edited.

### 6.6 Magic Transformation
- Base: a character's current coloring or a saved color picture.
- Picture choices in rows (no text needed):
  - **aura/glow color**: a glowing outline traced around the character silhouette
  - **wings**: at least 6 original wing styles — fairy, angel, butterfly, star, crystal, ribbon
  - **headpiece**: at least 4 — tiara, star halo, crescent, flower crown
  - **particles**: sparkles, hearts, stars, petals, music notes — animated
  - **magic background**: at least 6, animated, plus the existing static ones
- A big **"Transform!"** button plays a ~2 s sequence: spin of sparkles, flash, then reveal. After that
  she can keep changing choices live.
- Save stores a static poster PNG (kind `magic`) and an editable state.
- Animation stops when the app is hidden, and respects reduced motion.

### 6.7 Rewards
- **Stars:** finishing a picture earns 1 star the first time each character reaches 100% colored. Saving
  a sticker or magic picture earns 1 star, at most 5 per day. Completing today's idea earns 2 stars. The
  stars total shows on Home as a big star counter.
- **Sticker book:** every unlockable has a slot, shown as a grey silhouette until earned and full color
  after. Unlocks come every few stars:
  - at 3, 6, 10, 15, 20, 30, 40, 50, then every 10
  - each unlock grants a sticker pack, a wing style, a glitter color, or a background
  - start generously: about 60% of extras are unlocked from day one
- **Characters:** all 10 are always available (a deliberate choice, so she's never locked out).
  "Collection completion" is shown as the sticker book filling up.
- **Today's idea:** one mission a day from a list of at least 30, shown as a picture bubble with a short
  spoken-style hint icon. Examples: "make someone pink", "put 3 hearts on a picture", "give Mochi wings".
  They're checked automatically from what she saves. Today's idea can be swapped up to twice a day.
- **Celebrations:** confetti and a jingle for every star and unlock, and a "new!" badge on the unlocked item.

### 6.8 Quality
- Loading state: a short animated splash while scripts and the IndexedDB data load.
- Error states use friendly pictures, not error text, and never trap her. There's always a Home button.
- Transitions between screens are short (~250 ms) slides or fades, and respect reduced motion.
- **Testing:**
  - Keep and extend the Node and browser suites. Every new button is covered by the "every button does
    something" test.
  - Add tests for IndexedDB storage (with a fake in Node, real in the browser), the service worker
    registration path, pattern and glitter fills in export, sticker transforms, magic export, the rewards
    rules, and the 8 fixes.
  - Real-iPad checks can't be automated from here. The builder writes a short checklist that the requester
    runs on the iPad after each phase.

### 6.9 Color my own picture (added 2026-11-30, approved by the requester)

**Why:** she loves characters the game can't ship. Copyrighted designs are never drawn or bundled, and the
site is public. A grown-up can instead give the game any line drawing they have: a printed or bought
coloring page, a photo of one, or one of her own drawings. That picture becomes a coloring page on her iPad
only. It is never uploaded, never part of the repo or site, and never shared by the app.

**Approaches considered:**

| | What | Trade-off |
|---|---|---|
| **A, picked** | Raster coloring: turn the picture into a black line mask; the bucket floods inside the lines on a fill canvas | Works for any picture, including photos; robust; reuses the brushes and history |
| B | Auto-trace the picture into SVG regions like the built-in characters | Fragile on photos and sketchy lines; slow on iPad; regions often merge or split wrongly |
| C | Brushes only, no bucket | Too fiddly for a 6-year-old; misses the point of a coloring game |

**Design:**
- **Adding a picture:** a 📷 **My Pictures** tile on Home. Its **+** button is in the grown-up corner, so she
  can't accidentally fill the iPad with photos. It opens the iPad picker (`<input type="file" accept="image/*">`,
  which offers Photo Library, Take Photo, and Files).
- **Preparing the page (in the browser, on the iPad):**
  - Downscale to fit 900×1350 (portrait) or 1350×900 (landscape), whichever matches the picture's shape,
    with a white margin.
  - Grayscale, then an adaptive (local-mean) threshold, so paper shading and shadows in a photo don't turn
    into black blobs.
  - A **line-strength slider** (preview before saving) for pictures where the lines come out too thin or too
    thick.
  - Close small gaps by thickening lines 1 px, so the bucket doesn't leak through a broken outline.
  - The result is an **ink mask** (black lines, transparent elsewhere), stored as a PNG. The original photo is
    not kept.
- **Coloring:**
  - Same screen and tools as the characters, same layer order: background, fill canvas, freehand paint, ink mask on top.
  - **Bucket = scanline flood fill** on the fill canvas, bounded by the ink mask, never painting onto line
    pixels. Gradient, glitter and pattern fills (Phase 3) are applied by using the filled area as a clip.
  - Filled pixels sit under the ink, so lines stay crisp.
  - A tap on a line itself does nothing, with a gentle wobble animation.
  - A fill that would leak into more than ~70% of the page shows a picture-hint ("the line has a gap") and is
    undone automatically, unless the page is mostly empty space.
- **Undo, autosave, save:**
  - The fill canvas uses the same patch-based history as the paint layer, so undo and redo work for both.
  - Autosave keeps each picture's fill and paint layers.
  - Save, My Gallery, Photos and Print work exactly as for the characters.
  - The completion meter shows the share of the enclosed area that is colored.
- **Storage:** a new IndexedDB store `pages` (DB version 2, created by the existing upgrade path):
  `{id, name, createdAt, w, h, ink: Blob, thumb: Blob}`. Up to 30 pictures; past that, the grown-up corner asks
  to delete one. Pages are included in Backup and Restore.
- **Expandable collection:** built-in characters (bundled SVG files) and My Pictures (on-device raster pages)
  both show up in the character picker under their own tabs. The painting engine takes either kind of
  "coloring page" through one interface, so either side can grow to 50+ entries without engine changes.

## 7. Phases (each finished, tested and deployed before the next)

1. **Foundation:** the 8 fixes, IndexedDB storage and migration, autosave, PWA (manifest, service worker,
   icons), GitHub Pages deployment, and the iPad checklist v1.
2. **2a, Kid redesign (first, requester's choice):** new Home with mode tiles, touch-first coloring screen,
   pinch and pan, the grown-up corner, hints, splash, transitions.
   **2b, My Pictures:** Color my own picture (6.9), built on the redesigned screens.
3. **Richer coloring:** glitter and pattern fills, the share sheet and Photos, transparent export.
4. **Sticker Studio.**
5. **Magic Transformation.**
6. **Rewards:** stars, sticker book, unlocks, today's idea, celebrations.
7. **Polish:** performance pass on iPad (memory, frame rate), full test pass, bug fixing.

The requester can try each phase on the iPad as it goes live; reported issues are fixed in the next phase.

## 8. Left to the builder

- Exact visual styling of the new screens, within the existing pink/purple/neon K-pop look and the size rules.
- Sticker, wing, headpiece, frame and background artwork, as long as it's original and stays within the
  counts in 6.5–6.6.
- The exact list of daily ideas and the unlock order.
- File and module breakdown, and the IndexedDB schema details beyond 6.2.
- Animation implementation (CSS vs canvas). Keep particles smooth on the A16 iPad, at up to
  ~300 particles on canvas.
