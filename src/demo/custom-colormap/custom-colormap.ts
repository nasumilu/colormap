import customHtml from './custom-colormap.html?raw';
import customCss from './custom-colormap.css?inline';
import colormap, { type ColorStop } from '../../colorScale';
import type {ShadesAlpha} from "../shades-alpha/shades-alpha";
import {colormapRegistry} from "../../colormap-registry";

export interface EditorStop {
    index: number;
    hex: string;
}

export interface ColormapSettings {
    colormap: ColorStop[];
    nshades: number;
    format: 'rgbaString';
    alpha: number | [number, number];
}

export interface CustomColormapAddDetail {
    name: string;
    stops: ColorStop[];
}

const STOP_COLORS = ['#ff6b6b', '#ffd93d', '#6bcb77', '#4d96ff', '#c77dff', '#ff922b'];
const DEFAULT_STOPS: EditorStop[] = [
    { index: 0, hex: '#1b1b3a' },
    { index: 0.5, hex: '#e84d6a' },
    { index: 1, hex: '#f6e27a' },
];

function compareStopIndex(a: number, b: number): number {
    const aOk = Number.isFinite(a);
    const bOk = Number.isFinite(b);
    if (aOk && bOk) return a - b;
    if (aOk) return -1;
    if (bOk) return 1;
    return 0;
}

function hexToRgb(hex: string): [number, number, number] {
    const normalized = hex.trim().replace(/^#/, '');
    const expanded =
        normalized.length === 3
            ? normalized
                .split('')
                .map((ch) => ch + ch)
                .join('')
            : normalized;

    if (!/^[0-9a-fA-F]{6}$/.test(expanded)) {
        return [NaN, NaN, NaN];
    }

    return [
        parseInt(expanded.slice(0, 2), 16),
        parseInt(expanded.slice(2, 4), 16),
        parseInt(expanded.slice(4, 6), 16),
    ];
}

function buildStops(stops: EditorStop[]): { stops?: ColorStop[]; error?: string } {
    if (stops.length < 2) {
        return { error: 'Add at least two stops.' };
    }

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
        hex: STOP_COLORS[stops.length % STOP_COLORS.length],
    };
}

function formatSettings(settings: ColormapSettings): string {
    const stops = settings.colormap
        .map((stop) => `    {\n      "index": ${stop.index},\n      "rgb": [${stop.rgb.join(', ')}]\n    }`)
        .join(',\n');
    const alpha = Array.isArray(settings.alpha) ? `[${settings.alpha.join(', ')}]` : String(settings.alpha);
    return `{\n  "colormap": [\n${stops}\n  ],\n  "nshades": ${settings.nshades},\n  "format": "${settings.format}",\n  "alpha": ${alpha}\n}`;
}

export function drawColorStrip(target: HTMLCanvasElement, colors: string[]): void {
    const cssWidth = target.clientWidth || 640;
    const cssHeight = 36;
    const dpr = window.devicePixelRatio || 1;
    target.width = Math.round(cssWidth * dpr);
    target.height = Math.round(cssHeight * dpr);

    const context = target.getContext('2d');
    if (!context) return;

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

const sheet = new CSSStyleSheet();
sheet.replaceSync(customCss);

const template = document.createElement('template');
template.innerHTML = customHtml;

export class CustomColormap extends HTMLElement {
    static get observedAttributes(): string[] {
        return ['shades', 'alpha'];
    }

    readonly #shadow: ShadowRoot;
    readonly #formEl: HTMLFormElement;
    readonly #nameInput: HTMLInputElement;
    readonly #stopRowsEl: HTMLElement;
    readonly #addStopBtn: HTMLButtonElement;
    readonly #errorEl: HTMLElement;
    readonly #statusEl: HTMLElement;
    readonly #previewCanvas: HTMLCanvasElement;
    readonly #settingsPre: HTMLElement;
    readonly #shadesAlphaEl: ShadesAlpha | null;

    #editorStops: EditorStop[] = DEFAULT_STOPS.map((stop) => ({ ...stop }));
    #abortController?: AbortController;

    constructor() {
        super();
        this.#shadow = this.attachShadow({ mode: 'open' });
        this.#shadow.adoptedStyleSheets = [sheet];
        this.#shadow.appendChild(template.content.cloneNode(true));

        this.#formEl = this.#shadow.querySelector<HTMLFormElement>('[data-form]')!;
        this.#nameInput = this.#shadow.querySelector<HTMLInputElement>('[data-name]')!;
        this.#stopRowsEl = this.#shadow.querySelector<HTMLElement>('[data-stop-rows]')!;
        this.#addStopBtn = this.#shadow.querySelector<HTMLButtonElement>('[data-add-stop]')!;
        this.#errorEl = this.#shadow.querySelector<HTMLElement>('[data-error]')!;
        this.#statusEl = this.#shadow.querySelector<HTMLElement>('[data-status]')!;
        this.#previewCanvas = this.#shadow.querySelector<HTMLCanvasElement>('[data-preview]')!;
        this.#settingsPre = this.#shadow.querySelector<HTMLElement>('[data-settings]')!;
        this.#shadesAlphaEl = this.#shadow.querySelector<ShadesAlpha>('#shades-alpha');
    }

    connectedCallback(): void {
        this.#abortController = new AbortController();
        this.#bindEvents(this.#abortController.signal);
        this.#renderStopRows();
        this.renderDraft();
    }

    disconnectedCallback(): void {
        this.#abortController?.abort();
        this.#abortController = undefined;
    }

    attributeChangedCallback(): void {
        this.renderDraft();
    }

    redraw(): void {
        this.renderDraft();
    }

    get nshades(): number {
        const attrValue = this.#shadesAlphaEl?.getAttribute('shades') ?? this.getAttribute('shades');
        const propValue = typeof this.#shadesAlphaEl?.shades === 'number' ? this.#shadesAlphaEl.shades : undefined;
        const parsed = propValue ?? Number(attrValue ?? '48');
        return Number.isFinite(parsed) && parsed > 0 ? parsed : 48;
    }

    get alpha(): number | [number, number] {
        if (this.#shadesAlphaEl && Array.isArray(this.#shadesAlphaEl.alphaState.alpha)) {
            return this.#shadesAlphaEl.alphaState.alpha;
        }
        return this.hasAttribute('alpha') || this.#shadesAlphaEl?.hasAttribute('alpha') ? [0, 1] : 1;
    }

    #settingsFor(stops: ColorStop[]): ColormapSettings {
        return {
            colormap: stops,
            nshades: this.nshades,
            format: 'rgbaString',
            alpha: this.alpha,
        };
    }

    #sample(map: string | ColorStop[]): { colors: string[] } | { error: string } {
        try {
            const colors = colormap({
                colormap: map,
                nshades: this.nshades,
                format: 'rgbaString',
                alpha: this.alpha,
            }) as string[];
            return { colors };
        } catch (err) {
            return { error: err instanceof Error ? err.message : 'Could not build this colormap.' };
        }
    }

    #evaluateStops(stops: EditorStop[]): { stops: ColorStop[]; colors: string[] } | { error: string } {
        const built = buildStops(stops);
        if (built.error || !built.stops) {
            return { error: built.error ?? 'Check the stops.' };
        }

        const sampled = this.#sample(built.stops);
        if ('error' in sampled) {
            return { error: sampled.error };
        }

        return { stops: built.stops, colors: sampled.colors };
    }

    #setFeedback(error: string, status = ''): void {
        this.#errorEl.textContent = error;
        this.#statusEl.textContent = status;
    }

    #renderStopRows(): void {
        const canRemove = this.#editorStops.length > 2;
        this.#stopRowsEl.innerHTML = this.#editorStops
            .map((stop, i) => {
                const disabled = canRemove ? '' : 'disabled';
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

    #readEditorStops(): EditorStop[] {
        return [...this.#stopRowsEl.querySelectorAll<HTMLElement>('.stop-row')].map((row) => ({
            index: Number(row.querySelector<HTMLInputElement>('.stop-index')!.value),
            hex: row.querySelector<HTMLInputElement>('.stop-color')!.value,
        }));
    }

    #orderStopRows(): void {
        const rows = [...this.#stopRowsEl.querySelectorAll<HTMLElement>('.stop-row')];
        const indexed = rows.map((row) => ({
            row,
            index: Number(row.querySelector<HTMLInputElement>('.stop-index')!.value),
        }));

        indexed.sort((a, b) => compareStopIndex(a.index, b.index));

        indexed.forEach(({ row }, i) => {
            this.#stopRowsEl.appendChild(row);
            const button = row.querySelector<HTMLButtonElement>('.remove-stop');
            const indexInput = row.querySelector<HTMLInputElement>('.stop-index');
            const colorInput = row.querySelector<HTMLInputElement>('.stop-color');
            if (button) button.dataset.index = String(i);
            if (indexInput) indexInput.setAttribute('aria-label', `Stop ${i + 1} position`);
            if (colorInput) colorInput.setAttribute('aria-label', `Stop ${i + 1} color`);
        });
    }

    renderDraft(): void {
        const rawStops = this.#readEditorStops();
        const built = buildStops(rawStops);
        this.#settingsPre.textContent = built.stops ? formatSettings(this.#settingsFor(built.stops)) : '';

        const result = this.#evaluateStops(rawStops);
        if ('error' in result) {
            this.#setFeedback(result.error);
            drawColorStrip(this.#previewCanvas, []);
            return;
        }

        this.#setFeedback('');
        drawColorStrip(this.#previewCanvas, result.colors);
    }

    #bindEvents(signal: AbortSignal): void {
        this.#addStopBtn.addEventListener(
            'click',
            () => {
                const updated = [...this.#readEditorStops(), nextStop(this.#editorStops)];
                updated.sort((a, b) => compareStopIndex(a.index, b.index));
                this.#editorStops = updated;
                this.#renderStopRows();
                this.#setFeedback('');
                this.renderDraft();
            },
            { signal }
        );

        this.#stopRowsEl.addEventListener(
            'input',
            () => {
                this.#setFeedback('');
                this.renderDraft();
            },
            { signal }
        );

        this.#stopRowsEl.addEventListener(
            'change',
            () => {
                this.#orderStopRows();
                this.renderDraft();
            },
            { signal }
        );

        this.#stopRowsEl.addEventListener(
            'click',
            (event) => {
                const target = event.target;
                if (!(target instanceof HTMLElement)) return;
                const button = target.closest<HTMLButtonElement>('.remove-stop');
                if (!button || button.disabled) return;

                const index = Number(button.dataset.index);
                const next = this.#readEditorStops();
                next.splice(index, 1);
                this.#editorStops = next;
                this.#renderStopRows();
                this.#setFeedback('');
                this.renderDraft();
            },
            { signal }
        );

        this.#shadesAlphaEl?.addEventListener(
            'input',
            () => {
                this.#setFeedback('');
                this.renderDraft();
            },
            { signal }
        );

        this.#nameInput.addEventListener(
            'input',
            () => {
                this.#statusEl.textContent = '';
            },
            { signal }
        );

        this.#formEl.addEventListener(
            'submit',
            (event) => {
                event.preventDefault();
                this.#editorStops = this.#readEditorStops();
                const name = this.#nameInput.value.trim();

                if (!name) {
                    this.#setFeedback('Name the colormap.');
                    return;
                }

                const result = this.#evaluateStops(this.#editorStops);
                if ('error' in result) {
                    this.#setFeedback(result.error);
                    return;
                }

                this.#setFeedback('', `Added “${name}”.`);
                colormapRegistry.register(name, result.stops);
                this.dispatchEvent(
                    new CustomEvent<CustomColormapAddDetail>('colormap-add', {
                        detail: { name, stops: result.stops },
                        bubbles: true,
                        composed: true,
                    })
                );
            },
            { signal }
        );
    }
}

if (!customElements.get('app-custom-colormap')) {
    customElements.define('app-custom-colormap', CustomColormap);
}