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

| Area | What it does |
|---|---|
| **Left:** Characters | Search, filter by category (NOVA★BLADE · Midnight Fang · Supporting Cast · Cute Critters), click a card to paint it |
| **Center:** Canvas | Paint here. Zoom with − / + / fit (bottom-right) |
| **Right:** Tools | Fill, Brush, Pencil, Eraser, Rainbow, Sparkle, brush size, Undo / Redo / Clear |
| **Right:** Colors | 64 presets, 10 gradients, custom picker, recent colors, random color, Neon mode |
| **Right:** More | Color themes, Random colors, background scenes |
| **Top** | Home, character name, completion %, My Gallery, Save, sound on/off |
| **Bottom** | Previous / Random / Next character, Reset, Download PNG |

- **Fill** colors one enclosed area (hair, eyes, sleeves and so on) and never spills into its neighbours. Clicking
  empty space recolors the background.
- **Clear** removes freehand paint only. **Reset** returns the character to a blank page. Both can be undone.
- Each character keeps its own picture and undo history while you switch between them.
- **Coloring Challenge** (from Home): color a random character with only 5 colors before the 3-minute timer
  runs out and earn up to 3 stars.
- When a character reaches 100% you get a celebration.

**Keyboard:** `Ctrl/Cmd+Z` undo · `Ctrl/Cmd+Y` or `Ctrl/Cmd+Shift+Z` redo · `F` fill · `B` brush ·
`P` pencil · `E` eraser · `R` rainbow · `S` sparkle · `+` / `-` zoom.

## Project structure

```
index.html              page shell; its <script> list is also the character manifest
style.css               all styles (tokens, layout, components, responsive, animations)
script.js               app wiring: connects panels, stage, gallery, challenge
js/core/                pure logic, unit-tested in Node
  registry.js           character registry + validation
  artkit.js             SVG path helpers for character files
  colors.js             palette, gradients, themes, recent colors
  history.js            undo/redo
  state.js              fill/theme/completion functions, per-character sessions
  gallery.js            My Gallery storage (localStorage, quota-safe)
  challenge.js          challenge creation and scoring
  geometry.js           zoom + pointer mapping, seeded RNG
  backgrounds.js        background scenes (shared by canvas and PNG export)
js/ui/                  browser modules
  stage.js              4-layer painting stage (background, fills, paint, ink)
  brushes.js            freehand stroke painters
  panels.js             gallery cards, palette, tools, modals, toasts, sparkles
  exporter.js           PNG export, thumbnails, gallery entries
  sound.js              synthesized sound effects (Web Audio)
assets/characters/      one file per character (see its README to add more)
tests/                  Node unit tests + browser tests
tools/build-single.js   builds dist/painting-game-single.html
```

## Add a character

See [`assets/characters/README.md`](assets/characters/README.md). Copy a character file, draw your SVG with
`class="r"` regions, and add one `<script>` line. The tests validate the new file automatically.

## Tests

```bash
node --test "tests/*.test.js"   # 62 unit tests: core logic, all character art, single-file build
```

Browser tests (stage, panels, exporter, every button, phone layout): serve the folder with any static server
(for example `npx serve .`) and open `tests/browser.html`. The heading shows `PASS 36` when everything passes.
`tests/file-smoke.html` can be opened straight from disk to confirm the game works on `file://`.
