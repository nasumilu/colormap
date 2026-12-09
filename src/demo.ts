/**
 * Visual demo — built-in colormaps plus a place to add and inspect custom ones.
 * Inspired by the original example.js.
 */

import colormap, { colormapNames } from './colorScale';
import type { ColorStop } from './colorScale';
import { colormapRegistry } from './colormap-registry';
import './colormap-select/colormap-select';

const STOP_COLORS = ['#ff6b6b', '#ffd93d', '#6bcb77', '#4d96ff', '#c77dff', '#ff922b'];

const canvas = must<HTMLCanvasElement>('canvas');
const ctx = canvas.getContext('2d')!;
const nshadesInput = must<HTMLInputElement>('nshades');
const nshadesVal = must<HTMLElement>('nshades-val');
const alphaInput = must<HTMLInputElement>('alpha');
const customForm = must<HTMLFormElement>('custom-form');
const customName = must<HTMLInputElement>('custom-name');
const stopRows = must<HTMLElement>('stop-rows');
const addStopButton = must<HTMLButtonElement>('add-stop');
const customError = must<HTMLElement>('custom-error');
const customStatus = must<HTMLElement>('custom-status');
const customPreview = must<HTMLCanvasElement>('custom-preview');
const customSettings = must<HTMLElement>('custom-settings');
const customList = must<HTMLElement>('custom-list');

const BAR_HEIGHT = 36;
const BAR_WIDTH = 480;
const LABEL_WIDTH = 180;
const PADDING = 8;

interface EditorStop {
  index: number;
  hex: string;
}

interface ColormapSettings {
  colormap: ColorStop[];
  nshades: number;
  format: 'rgbaString';
  alpha: number | [number, number];
}

type Sampled = { colors: string[] } | { error: string };

let editorStops: EditorStop[] = [
  { index: 0, hex: '#1b1b3a' },
  { index: 0.5, hex: '#e84d6a' },
  { index: 1, hex: '#f6e27a' }
];

function must<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el as T;
}

function currentNshades(): number {
  return parseInt(nshadesInput.value, 10);
}

function currentAlpha(): number | [number, number] {
  return alphaInput.checked ? [0, 1] : 1;
}

function settingsFor(stops: ColorStop[]): ColormapSettings {
  return {
    colormap: stops,
    nshades: currentNshades(),
    format: 'rgbaString',
    alpha: currentAlpha()
  };
}

function formatSettings(settings: ColormapSettings): string {
  const stops = settings.colormap
      .map((stop) => {
        const rgb = stop.rgb.join(', ');
        return `    {\n      "index": ${stop.index},\n      "rgb": [${rgb}]\n    }`;
      })
      .join(',\n');
  const alpha = Array.isArray(settings.alpha)
      ? `[${settings.alpha.join(', ')}]`
      : String(settings.alpha);
  return `{
  "colormap": [
${stops}
  ],
  "nshades": ${settings.nshades},
  "format": "${settings.format}",
  "alpha": ${alpha}
}`;
}

function sample(map: string | ColorStop[]): Sampled {
  try {
    const colors = colormap({
      colormap: map,
      nshades: currentNshades(),
      format: 'rgbaString',
      alpha: currentAlpha()
    }) as string[];
    return { colors };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not build this colormap.';
    return { error: message };
  }
}

function renderBuiltins() {
  const nshades = currentNshades();
  const useAlpha = alphaInput.checked;
  nshadesVal.textContent = String(nshades);

  const names = colormapNames;
  const totalHeight = names.length * (BAR_HEIGHT + PADDING) + 40;

  canvas.width = BAR_WIDTH + LABEL_WIDTH + 40;
  canvas.height = totalHeight;

  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  names.forEach((name, i) => {
    const y = i * (BAR_HEIGHT + PADDING) + 20;
    const sampled = sample(name);
    const colors = 'colors' in sampled ? sampled.colors : [];
    const step = BAR_WIDTH / Math.max(colors.length, 1);

    colors.forEach((color, j) => {
      ctx.fillStyle = color;
      ctx.fillRect(20 + j * step, y, step + 0.5, BAR_HEIGHT);
    });

    ctx.fillStyle = '#ddd';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(name + (useAlpha ? ' (alpha)' : ''), BAR_WIDTH + 32, y + BAR_HEIGHT / 2 + 4);
  });
}

function renderStopRows() {
  stopRows.innerHTML = editorStops
      .map((stop, i) => {
        const disabled = editorStops.length <= 2 ? 'disabled' : '';
        return `
        <div class="stop-row">
          <input type="number" class="stop-index" min="0" max="1" step="0.01" value="${stop.index}" aria-label="Stop ${i + 1} position" />
          <input type="color" class="stop-color" value="${stop.hex}" aria-label="Stop ${i + 1} color" />
          <button type="button" class="remove-stop" data-index="${i}" ${disabled}>Remove</button>
        </div>
      `;
      })
      .join('');
}

function readEditorStops(): EditorStop[] {
  return [...stopRows.querySelectorAll<HTMLElement>('.stop-row')].map((row) => ({
    index: Number(row.querySelector<HTMLInputElement>('.stop-index')!.value),
    hex: row.querySelector<HTMLInputElement>('.stop-color')!.value
  }));
}

function hexToRgb(hex: string): [number, number, number] {
  const normalized = hex.trim().replace(/^#/, '');
  const value = normalized.length === 3
      ? normalized.split('').map((channel) => channel + channel).join('')
      : normalized;
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16)
  ];
}

function buildStops(stops: EditorStop[]): { stops?: ColorStop[]; error?: string } {
  if (stops.length < 2) return { error: 'Add at least two stops.' };

  const parsed: ColorStop[] = [];
  for (const stop of stops) {
    if (!Number.isFinite(stop.index) || stop.index < 0 || stop.index > 1) {
      return { error: 'Positions must be numbers from 0 to 1.' };
    }
    const rgb = hexToRgb(stop.hex);
    if (rgb.some((channel) => Number.isNaN(channel))) {
      return { error: 'Each stop needs a color.' };
    }
    parsed.push({ index: stop.index, rgb });
  }

  parsed.sort((a, b) => a.index - b.index);
  for (let i = 1; i < parsed.length; i++) {
    if (parsed[i].index === parsed[i - 1].index) {
      return { stops: parsed, error: 'Each stop needs a different position.' };
    }
  }
  return { stops: parsed };
}

function nextStop(stops: EditorStop[]): EditorStop {
  const indexes = stops.map((stop) => stop.index).filter((index) => Number.isFinite(index));
  const points = [0, ...indexes, 1];
  let maxGap = -1;
  let at = 0.5;
  for (let i = 0; i < points.length - 1; i++) {
    const gap = points[i + 1] - points[i];
    if (gap > maxGap) {
      maxGap = gap;
      at = (points[i] + points[i + 1]) / 2;
    }
  }

  const taken = new Set(indexes.map((index) => Math.round(index * 100) / 100));
  let index = Math.round(at * 100) / 100;
  if (taken.has(index)) {
    for (let step = 1; step <= 100; step++) {
      const up = Math.round((index + step * 0.01) * 100) / 100;
      const down = Math.round((index - step * 0.01) * 100) / 100;
      if (up <= 1 && !taken.has(up)) {
        index = up;
        break;
      }
      if (down >= 0 && !taken.has(down)) {
        index = down;
        break;
      }
    }
  }

  return {
    index,
    hex: STOP_COLORS[stops.length % STOP_COLORS.length]
  };
}

function drawColors(target: HTMLCanvasElement, colors: string[]) {
  const cssWidth = target.clientWidth || 640;
  const cssHeight = 36;
  const dpr = window.devicePixelRatio || 1;
  target.width = Math.round(cssWidth * dpr);
  target.height = Math.round(cssHeight * dpr);
  const context = target.getContext('2d')!;
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, cssWidth, cssHeight);

  if (colors.length === 0) {
    context.fillStyle = '#2a2a2a';
    context.fillRect(0, 0, cssWidth, cssHeight);
    return;
  }

  const step = cssWidth / colors.length;
  colors.forEach((color, i) => {
    context.fillStyle = color;
    context.fillRect(i * step, 0, step + 0.5, cssHeight);
  });
}

function orderStopRows() {
  const rows = [...stopRows.querySelectorAll<HTMLElement>('.stop-row')];
  const indexed = rows.map((row) => ({
    row,
    index: Number(row.querySelector<HTMLInputElement>('.stop-index')!.value)
  }));
  indexed.sort((a, b) => {
    const aOk = Number.isFinite(a.index);
    const bOk = Number.isFinite(b.index);
    if (aOk && bOk) return a.index - b.index;
    if (aOk) return -1;
    if (bOk) return 1;
    return 0;
  });
  indexed.forEach(({ row }, i) => {
    stopRows.appendChild(row);
    const button = row.querySelector<HTMLButtonElement>('.remove-stop');
    const indexInput = row.querySelector<HTMLInputElement>('.stop-index');
    const colorInput = row.querySelector<HTMLInputElement>('.stop-color');
    if (button) button.dataset.index = String(i);
    if (indexInput) indexInput.setAttribute('aria-label', `Stop ${i + 1} position`);
    if (colorInput) colorInput.setAttribute('aria-label', `Stop ${i + 1} color`);
  });
}

function renderDraft() {
  const built = buildStops(readEditorStops());
  customSettings.textContent = built.stops ? formatSettings(settingsFor(built.stops)) : '';
  if (built.error || !built.stops) {
    customError.textContent = built.error ?? 'Check the stops.';
    drawColors(customPreview, []);
    return;
  }

  const sampled = sample(built.stops);
  if ('error' in sampled) {
    customError.textContent = sampled.error;
    drawColors(customPreview, []);
    return;
  }

  customError.textContent = '';
  drawColors(customPreview, sampled.colors);
}

function renderSaved() {
  const names = colormapRegistry.names();
  if (names.length === 0) {
    customList.innerHTML = '<p class="empty">No custom colormaps yet.</p>';
    return;
  }

  customList.innerHTML = names
      .map((name) => {
        const safe = escapeHtml(name);
        return `
        <article class="panel custom-card">
          <div class="card-head">
            <h3>${safe}</h3>
            <button type="button" data-remove="${safe}">Remove</button>
          </div>
          <canvas data-id="${safe}" width="640" height="36" aria-label="${safe} preview"></canvas>
          <p class="error card-error" data-error-for="${safe}"></p>
          <h3>Settings</h3>
          <pre></pre>
        </article>
      `;
      })
      .join('');

  names.forEach((name, index) => {
    const card = customList.children[index] as HTMLElement;
    const bar = card.querySelector('canvas');
    const errorEl = card.querySelector<HTMLElement>('[data-error-for]');
    const pre = card.querySelector('pre');
    if (!bar || !errorEl || !pre) return;

    const stops = colormapRegistry.get(name);
    if (!stops) return;

    pre.textContent = formatSettings(settingsFor(stops));
    const sampled = sample(stops);
    if ('error' in sampled) {
      errorEl.textContent = sampled.error;
      drawColors(bar, []);
      return;
    }
    errorEl.textContent = '';
    drawColors(bar, sampled.colors);
  });
}

function render() {
  renderBuiltins();
  renderDraft();
  renderSaved();
}

function setStatus(message: string) {
  customStatus.textContent = message;
}

function escapeHtml(value: string): string {
  return value
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
}

nshadesInput.addEventListener('input', render);
alphaInput.addEventListener('change', render);

addStopButton.addEventListener('click', () => {
  editorStops = readEditorStops();
  editorStops.push(nextStop(editorStops));
  editorStops.sort((a, b) => {
    const aOk = Number.isFinite(a.index);
    const bOk = Number.isFinite(b.index);
    if (aOk && bOk) return a.index - b.index;
    if (aOk) return -1;
    if (bOk) return 1;
    return 0;
  });
  renderStopRows();
  setStatus('');
  renderDraft();
});

stopRows.addEventListener('input', () => {
  setStatus('');
  renderDraft();
});

stopRows.addEventListener('change', () => {
  orderStopRows();
  renderDraft();
});

stopRows.addEventListener('click', (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const button = target.closest<HTMLButtonElement>('.remove-stop');
  if (!button || button.disabled) return;
  const index = Number(button.dataset.index);
  editorStops = readEditorStops();
  editorStops.splice(index, 1);
  renderStopRows();
  setStatus('');
  renderDraft();
});

customName.addEventListener('input', () => setStatus(''));

customForm.addEventListener('submit', (event) => {
  event.preventDefault();
  editorStops = readEditorStops();
  const name = customName.value.trim();
  const built = buildStops(editorStops);
  if (!name) {
    customError.textContent = 'Name the colormap.';
    setStatus('');
    return;
  }
  if (built.error || !built.stops) {
    customError.textContent = built.error ?? 'Check the stops.';
    setStatus('');
    return;
  }

  const sampled = sample(built.stops);
  if ('error' in sampled) {
    customError.textContent = sampled.error;
    setStatus('');
    return;
  }

  colormapRegistry.register(name, built.stops);

  customError.textContent = '';
  setStatus(`Added “${name}”.`);
  renderSaved();
});

customList.addEventListener('click', (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const button = target.closest<HTMLButtonElement>('[data-remove]');
  if (!button?.dataset.remove) return;
  colormapRegistry.unregister(button.dataset.remove);
  renderSaved();
});

window.addEventListener('resize', () => {
  renderDraft();
  renderSaved();
});

// Registry already loaded its own localStorage on construction
colormapRegistry.subscribe(renderSaved);

renderStopRows();
render();