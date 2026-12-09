# colormap-vite

Vite + TypeScript port of [bpostlethwaite/colormap](https://github.com/bpostlethwaite/colormap).

## Quick start

```bash
npm install
npm run dev
```

Open the browser (usually http://localhost:5173). You will see every built-in colormap rendered as a bar. Use the slider to change the number of shades and the checkbox to fade alpha from 0 to 1.

## Using the library

```ts
import colormap, { colormapNames } from './src/index.ts';

const colors = colormap({
  colormap: 'viridis',
  nshades: 20,
  format: 'hex'
});

console.log(colormapNames);
```

### Options

| Property   | Default | Meaning |
|------------|---------|---------|
| `colormap` | `'jet'` | Name or custom `ColorStop[]` |
| `nshades`  | `72`    | Number of colors (≥ number of stops) |
| `format`   | `'hex'` | `'hex'`, `'rgbaString'`, `'rgba'`, `'float'` |
| `alpha`    | `1`     | Number or `[start, end]` |

## Build

```bash
npm run build
npm run preview
```

MIT licensed (original author: Ben Postlethwaite).
