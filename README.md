# @nasumilu/colormap

Vite + TypeScript port of [bpostlethwaite/colormap](https://github.com/bpostlethwaite/colormap). It interpolates a built-in or custom scale into an array of colors, and it registers a `<colormap-select>` element.

## Quick start

```bash
npm install
npm run dev
```

Open http://localhost:5173/colormap/ (`vite.demo.config.js` sets the base path to `/colormap/`).

The page has four parts:

- **Shades** and **Fade alpha**. The slider runs from 8 to 128 and starts at 48. The checkbox sets alpha to `[0, 1]`. Both apply to the built-in bars, the custom preview, and saved maps.
- **Custom colormaps**. Each stop is a position from 0 to 1 and a color. The preview and the settings object (the argument passed to `colormap()`) update as you edit. **Add colormap** stores the map in this browser under the `localStorage` key `colormap-registry`. Saved maps can be removed.
- **Built-in**. Every name in `colormapNames`, drawn as a labeled bar.
- **`<colormap-select>`**. A dropdown of built-in names plus any custom maps saved in this browser. With no `value` attribute it selects `viridis`.

A built-in scale throws if the shade count is below its number of stops (the densest built-in, `cubehelix`, has 16). The demo draws an empty bar in that case.

## Using the library

`npm run build` writes `dist/index.js` and `dist/index.d.ts`. The package entry is `@nasumilu/colormap`:

```ts
import colormap, { colormapNames, type ColorStop } from '@nasumilu/colormap';

const colors = colormap({
  colormap: 'viridis',
  nshades: 20,
  format: 'hex',
  alpha: 1
});

const custom: ColorStop[] = [
  { index: 0, rgb: [27, 27, 58] },
  { index: 0.5, rgb: [232, 77, 106] },
  { index: 1, rgb: [246, 226, 122] }
];

colormap({ colormap: custom, nshades: 32, format: 'rgbaString' });

console.log(colormapNames);
```

Inside this repository, before a build, import from `src/index.ts` the same way `src/demo.ts` does. Either import defines `<colormap-select>`.

### Options

`colormap(options?)` returns `(string | number[])[]`.

| Property   | Default | Meaning |
|------------|---------|---------|
| `colormap` | `'jet'` | Built-in name, a name registered on `colormapRegistry`, or a `ColorStop[]`. Names are matched case-insensitively. An unknown name throws. A value that is neither a string nor an array throws. |
| `nshades`  | `72`    | How many colors to return. Must be at least the number of stops, or the call throws. |
| `format`   | `'hex'` | See the formats below. |
| `alpha`    | `1`     | A number, or `[start, end]`. Each end is clamped to 0–1. A non-pair array is treated as `1`. |

Formats:

| `format`      | Each item |
|---------------|-----------|
| `'hex'`       | `#rrggbb` (alpha is not written into the string) |
| `'rgbaString'`| `rgba(r,g,b,a)` with `r,g,b` in 0–255 and `a` in 0–1 |
| `'rgba'`      | `[r, g, b, a]` with `r,g,b` in 0–255 and `a` in 0–1 |
| `'float'`     | `[r/255, g/255, b/255, a]` |

A `ColorStop` is `{ index: number; rgb: number[] }`. `index` runs from 0 to 1. `rgb` is `[r, g, b]` or `[r, g, b, a]`. When `rgb[3]` is already in 0–1, that stop keeps its own alpha. Otherwise alpha is taken from the `alpha` option.

Also exported:

- `colormapNames` — built-in names, in `colorScale` key order.
- `colorScale` — the built-in stop tables (`ColorScale`).
- `colormapRegistry` — the singleton that stores named custom maps. See below.
- `ColorStop`, `ColorScale`, `Format`, `ColormapOptions`.
- `ColormapSelect` — the custom element class.

### `colormapRegistry`

`colormapRegistry` keeps named custom maps for this browser. `register` copies the stops, lowercases the name, writes the `localStorage` key `colormap-registry`, and notifies listeners. The same name again replaces those stops. Maps already in storage are loaded when the singleton is constructed. Quota errors, private-mode storage failures, and corrupt entries are ignored. A loaded entry is kept only when every stop has a numeric `index` and an `rgb` array of at least three numbers.

`colormap()` resolves a string against `colorScale` first, then `colormapRegistry.get`. A registered name that matches a built-in leaves the built-in in use. `nshades` must still be at least the number of stops.

```ts
import colormap, { colormapRegistry, type ColorStop } from '@nasumilu/colormap';

const dusk: ColorStop[] = [
  { index: 0, rgb: [27, 27, 58] },
  { index: 0.5, rgb: [232, 77, 106] },
  { index: 1, rgb: [246, 226, 122] }
];

colormapRegistry.register('dusk', dusk);

colormap({ colormap: 'dusk', nshades: 32, format: 'hex' });
```

| Method | Behavior |
|--------|----------|
| `register(name, stops)` | Stores a copy of the stops and writes `localStorage`. |
| `unregister(name)` | Removes that name when it is present, then writes `localStorage`. |
| `get(name)` | Returns the stored stops, or `undefined`. |
| `names()` | Returns the registered names. |
| `subscribe(fn)` | Calls `fn` after a change. The return value removes that listener. |

`<colormap-select>` subscribes to the registry, so a register or unregister updates its list. The demo **Add colormap** and remove buttons call the same methods.

### `<colormap-select>`

```html
<colormap-select value="plasma"></colormap-select>
```

```ts
const picker = document.querySelector('colormap-select')!;
picker.addEventListener('change', () => {
  console.log(picker.value);
});
```

`value` is the colormap name, as an attribute and as a property. Use the lowercase name stored by `colormapNames` or `colormapRegistry`. Choosing an item sets `value` and dispatches a bubbling `change` event. The list is `colormapNames` plus `colormapRegistry.names()` (the `localStorage` key `colormap-registry`). If the current name leaves that list, the element selects a neighboring name, or clears `value` when none remains, and fires `change`.

## Build

```bash
npm run build        # library: dist/index.js (ES) and dist/index.d.ts
npm run build:demo   # static demo, base path /colormap/
```

MIT licensed. See [license.md](license.md). Original project: [bpostlethwaite/colormap](https://github.com/bpostlethwaite/colormap).
