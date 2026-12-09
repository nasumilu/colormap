/**
 * TypeScript version of the colormap generator.
 * Original by Ben Postlethwaite (MIT).
 */

import colorScale, { type ColorStop } from './colorScale.ts';

export type Format = 'hex' | 'rgbaString' | 'rgba' | 'float';

export interface ColormapOptions {
  colormap?: string | ColorStop[];
  nshades?: number;
  format?: Format;
  alpha?: number | [number, number];
}

/** Linear interpolation. */
function lerp(a: number, b: number, t: number): number {
  return a * (1 - t) + b * t;
}

/**
 * Generate a color map.
 */
export default function createColormap(spec: ColormapOptions = {}): (string | number[])[] {
  const nshadesParam = spec.nshades ?? 72;
  const nshades = nshadesParam - 1;
  const format: Format = spec.format ?? 'hex';

  let colormap = spec.colormap;
  if (!colormap) colormap = 'jet';

  let cmap: ColorStop[];
  let mapName: string;

  if (typeof colormap === 'string') {
    mapName = colormap.toLowerCase();
    const found = colorScale[mapName];
    if (!found) {
      throw new Error(`${mapName} not a supported colorscale`);
    }
    cmap = found;
  } else if (Array.isArray(colormap)) {
    mapName = 'custom';
    cmap = colormap.slice();
  } else {
    throw new Error('unsupported colormap option');
  }

  if (cmap.length > nshades + 1) {
    throw new Error(
      `${mapName} map requires nshades to be at least size ${cmap.length}`
    );
  }

  // Normalize alpha
  let alpha: [number, number];
  if (!Array.isArray(spec.alpha)) {
    alpha = typeof spec.alpha === 'number' ? [spec.alpha, spec.alpha] : [1, 1];
  } else if (spec.alpha.length !== 2) {
    alpha = [1, 1];
  } else {
    alpha = [spec.alpha[0], spec.alpha[1]];
  }
  alpha[0] = Math.min(Math.max(alpha[0], 0), 1);
  alpha[1] = Math.min(Math.max(alpha[1], 0), 1);

  // Map 0..1 indices to integer steps
  const indices = cmap.map((c) => Math.round(c.index * nshades));

  // Build RGBA stops
  const steps = cmap.map((c) => {
    const rgba = c.rgb.slice();
    if (rgba.length === 4 && rgba[3] >= 0 && rgba[3] <= 1) {
      return rgba;
    }
    rgba[3] = alpha[0] + (alpha[1] - alpha[0]) * c.index;
    return rgba;
  });

  // Interpolate
  const colors: number[][] = [];
  for (let i = 0; i < indices.length - 1; i++) {
    const nsteps = indices[i + 1] - indices[i];
    const fromrgba = steps[i];
    const torgba = steps[i + 1];

    for (let j = 0; j < nsteps; j++) {
      const amt = j / nsteps;
      colors.push([
        Math.round(lerp(fromrgba[0], torgba[0], amt)),
        Math.round(lerp(fromrgba[1], torgba[1], amt)),
        Math.round(lerp(fromrgba[2], torgba[2], amt)),
        lerp(fromrgba[3], torgba[3], amt)
      ]);
    }
  }

  // Final stop
  colors.push(cmap[cmap.length - 1].rgb.concat(alpha[1]));

  // Format output
  if (format === 'hex') return colors.map(rgb2hex);
  if (format === 'rgbaString') return colors.map(rgbaStr);
  if (format === 'float') return colors.map(rgb2float);
  return colors; // rgba arrays
}

function rgb2float(rgba: number[]): number[] {
  return [rgba[0] / 255, rgba[1] / 255, rgba[2] / 255, rgba[3]];
}

function rgb2hex(rgba: number[]): string {
  let hex = '#';
  for (let i = 0; i < 3; i++) {
    const dig = Math.round(rgba[i]).toString(16);
    hex += ('00' + dig).slice(-2);
  }
  return hex;
}

function rgbaStr(rgba: number[]): string {
  const r = Math.round(rgba[0]);
  const g = Math.round(rgba[1]);
  const b = Math.round(rgba[2]);
  const a = rgba[3];
  return `rgba(${r},${g},${b},${a})`;
}

/** List of available named colormaps. */
export const colormapNames = Object.keys(colorScale);
