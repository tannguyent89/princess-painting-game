# Adding a character

Each character is one self-registering JavaScript file in this folder. They are JS files (not .svg)
so the game still works when `index.html` is opened straight from disk, where browsers block loading local files.

1. Copy an existing file, e.g. `luna.js`, to `assets/characters/<id>.js`.
2. Change the `PG.Registry.register({...})` fields:

| field | meaning |
|---|---|
| `id` | kebab-case, unique (`"star-lee"`) |
| `name`, `role`, `bio` | card text |
| `category` | `nova` · `fang` · `support` · `cute` |
| `signature` | `{ part: "#rrggbb" or {type:'gradient',from,to,angle} }`, the colors used on the gallery thumbnail |
| `svg` | inner markup of an `<svg viewBox="0 0 600 900">` |

3. Add `<script src="assets/characters/<id>.js"></script>` to `index.html` under `<!-- characters -->`.
4. Run `node --test "tests/*.test.js"`. The character tests validate every file automatically.

## Drawing rules

- Every colorable shape is `<path class="r" id="<id>-<part>-<name>" data-part="<part>" d="..."/>`.
  Use `PG.Art.region(id, part, name, d)` to build it. Close every path with `Z`.
- `data-part` must be one of: hair, skin, eyes, eyewhite, eyebrows, lips, blush, top, sleeves, bottom,
  shoes, socks, jewelry, accessory, weapon, fur, markings.
- People need at least 28 regions, at least 5 hair regions, and the parts hair, skin, eyes, eyewhite, eyebrows,
  lips, top, sleeves, bottom, shoes, jewelry, accessory. Cute characters need at least 14 regions,
  eyes + accessory, and at least 5 distinct parts.
- Draw back to front: back hair → skin → clothes → accessories → face → front hair.
- Wrap regions in `PG.Art.inkGroup(...)` (white fill, 3.5px `#2a1f3d` outline). Put non-colorable
  details (strands, folds, lashes, pupils) in `PG.Art.lines(...)`, the `<g class="lines">` group.
- Helpers: `PG.Art.circle`, `ellipse`, `star`, `heart` return path strings.
