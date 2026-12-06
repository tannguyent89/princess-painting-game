# ✦ Idol Hunters Paint Studio

A K-pop-styled coloring game that runs entirely in the browser. Pick one of ten hand-drawn idol-hunter
characters, then color them with a bucket fill, brushes, gradients, themes and sparkle effects. Save your
work to an in-game gallery or download it as a PNG.

The characters are **original, fan-inspired designs** made for this game (NOVA★BLADE, Midnight Fang and
friends). They are not official artwork from any film or franchise.

## Run it

- **Play online:** https://tannguyent89.github.io/princess-painting-game/
- **On iPad (recommended):** open that address in Safari, tap **Share → Add to Home Screen**, then
  always launch it from the new **Idol Hunters** icon. It runs full-screen and works offline after the first
  visit. Pictures and progress stay on that iPad. Launching from the icon also keeps Safari from clearing them.
- **Double-click `index.html`** on a computer. The game runs straight from disk, but browsers don't allow
  saving for pages opened from disk, so My Gallery and autosave only work from the web address.
- Or open **`dist/painting-game-single.html`**, a single self-contained file that is easy to share.
  Rebuild it any time with `node tools/build-single.js`.

Tested in Chrome and Edge. Any current browser with SVG, Canvas and Pointer Events works.

## How to play

The game is built for a 6-year-old on an iPad: big picture buttons, almost no reading.

| Screen | What she can do |
|---|---|
| **Home** | 🎨 Color · 🏆 Challenge · 🖼️ My Art · 📷 My Pictures |
| **Pick a friend** | Big character cards with picture category tabs, plus a 📷 tab for My Pictures |
| **Coloring** | Tools on the left, big color swatches and S/M/L brush sizes on the right, ✨ More for themes, random colors, backgrounds, neon colors, any color and a size slider |
| **My Art** | Her saved pictures. Tap one to keep coloring it, ⬇ downloads it, 🗑 asks ✖/✔ before deleting |

- **Fill** (the default tool) colors one enclosed area and never spills into its neighbours. Tapping empty
  space recolors the background.
- **Pinch** with two fingers to zoom (50–400 %) and drag with two fingers to move around. A resting hand or
  second finger never paints. With an Apple Pencil, pressing harder draws thicker lines.
- ⭐⭐☆ at the top fill up as the picture gets colored (33 %, 66 %, 100 %).
- 🧽 clears brush strokes only. 🧹 starts over after a ✖/✔ picture question. Both can be undone.
- Everything saves automatically. Opening a picture from My Art edits its own copy, so her other work is
  never touched. 💾 Save always adds a new picture.
- **Challenge:** color a character with 5 colors before the timer ring runs out, then see your stars.
- **My Pictures:** a grown-up adds any line drawing (a printed coloring page, a photo of one, her own
  drawing) from the grown-up corner. The game finds the lines (a slider fixes faint or thick ones) and she
  colors it like the built-in characters. Pictures stay on this device only: they are never uploaded, never
  part of the site, and only the line drawing is kept (not the photo). Up to 30 pictures.
- **Grown-ups:** hold ⚙️ on Home for 2 seconds for 📷 add a picture, 🗂 my pictures, sound, backup/restore, Add-to-Home-Screen help, and her
  name for stickers.

**Keyboard (computer):** `Ctrl/Cmd+Z` undo · `Ctrl/Cmd+Y` redo · `F` `B` `P` `E` `R` `S` tools · `+`/`-` zoom.

## Project structure

```
index.html              page shell; its <script> list is also the character manifest
style.css               all styles (tokens, layout, components, responsive, animations)
script.js               app wiring: screens, stage, saving, challenge, grown-up corner
sw.js                   offline service worker (bump VERSION on every release)
manifest.webmanifest    install-to-Home-Screen metadata
js/core/                pure logic, unit-tested in Node
  registry.js           character registry + validation
  artkit.js             SVG path helpers for character files
  colors.js             palette, gradients, themes, recent colors
  history.js            undo/redo
  state.js              fill/theme/completion functions, per-character sessions
  paint.js              compact brush-stroke history (patches + keyframes)
  db.js                 IndexedDB wrapper (art, autosave, progress stores)
  artstore.js           My Art saved pictures
  autosave.js           autosave + restore per editing session
  backup.js             backup/restore file
  challenge.js          challenge creation and scoring
  geometry.js           zoom, pinch and pointer maths, seeded RNG
  backgrounds.js        background scenes (shared by canvas and PNG export)
  install.js            when to show the Add-to-Home-Screen hint
  hints.js              first-time hint counts
js/ui/                  browser modules
  screens.js            Home / picker / coloring / My Art screens and transitions
  home.js               splash and iPad gesture guards
  colorscreen.js        completion stars, character strip, size presets, ✨ sheet
  myart.js              My Art screen
  grownups.js           grown-up corner and install guide
  hints.js              animated hand hints
  stage.js              painting stage (background, fills, paint, ink), pinch/pan
  brushes.js            freehand stroke painters
  panels.js             cards, palette, tools, modals, toasts, sparkles, hold button
  exporter.js           PNG export, thumbnails, saved entries
  sound.js              synthesized sound effects (Web Audio)
assets/characters/      one file per character (see its README to add more)
assets/icons/           app icon
tests/                  Node unit tests + browser tests (tests/browser.html)
tools/                  single-file build, icon renderer
```

## Add a character

See [`assets/characters/README.md`](assets/characters/README.md). Copy a character file, draw your SVG with
`class="r"` regions, and add one `<script>` line. The tests validate the new file automatically.

## Tests

```bash
node --test "tests/*.test.js"   # 99 unit tests: core logic, storage, all character art, offline app
```

Browser tests (stage, panels, exporter, every button, phone layout): serve the folder with any static server
(for example `npx serve .`) and open `tests/browser.html`. The heading shows `PASS 82` when everything passes.
`tests/file-smoke.html` can be opened straight from disk to confirm the game works on `file://`.
