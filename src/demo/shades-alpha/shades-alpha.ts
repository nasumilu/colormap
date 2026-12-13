import shadesAlphaHtml from './shades-alpha.html?raw';
import shadesAlphaCss from './shades-alpha.css?inline';
import type {AlphaValue} from "../../colorScale";



export interface ShadesAlphaChangeDetail {
    shades: number;
    alpha?: AlphaValue;
    error?: string;
}

const DEFAULT_MIN_SHADES = 8;
const DEFAULT_MAX_SHADES = 256;
const DEFAULT_SHADES = 48;

const sheet = new CSSStyleSheet();
sheet.replaceSync(shadesAlphaCss);

const template = document.createElement('template');
template.innerHTML = shadesAlphaHtml;

export class ShadesAlpha extends HTMLElement {
    static get observedAttributes(): string[] {
        return ['min-shades', 'max-shades', 'shades'];
    }

    readonly #shadow: ShadowRoot;
    readonly #shadesInput: HTMLInputElement;
    readonly #shadesValEl: HTMLElement;
    readonly #alphaStartInput: HTMLInputElement;
    readonly #alphaStartValEl: HTMLElement;
    readonly #alphaEndInput: HTMLInputElement;
    readonly #alphaEndValEl: HTMLElement;
    readonly #changeEmitter = () => this.#emitChange('change');
    readonly #inputEmitter = () => this.#emitChange('input');


    constructor() {
        super();
        this.#shadow = this.attachShadow({ mode: 'open' });
        this.#shadow.adoptedStyleSheets = [sheet];
        this.#shadow.appendChild(template.content.cloneNode(true));

        this.#shadesInput = this.#shadow.querySelector<HTMLInputElement>('[data-nshades]')!;
        this.#shadesValEl = this.#shadow.querySelector<HTMLElement>('[data-nshades-val]')!;
        this.#alphaStartInput = this.#shadow.querySelector<HTMLInputElement>('[data-alpha-start]')!;
        this.#alphaStartValEl = this.#shadow.querySelector<HTMLElement>('[data-alpha-start-val]')!;
        this.#alphaEndInput = this.#shadow.querySelector<HTMLInputElement>('[data-alpha-end]')!;
        this.#alphaEndValEl = this.#shadow.querySelector<HTMLElement>('[data-alpha-end-val]')!;
    }

    connectedCallback(): void {
        this.#alphaStartInput.min = '0';
        this.#alphaStartInput.max = '1';
        this.#alphaStartInput.step = '0.01';
        if (!this.#alphaStartInput.value) this.#alphaStartInput.value = '1';

        this.#alphaEndInput.min = '0';
        this.#alphaEndInput.max = '1';
        this.#alphaEndInput.step = '0.01';
        if (!this.#alphaEndInput.value) this.#alphaEndInput.value = '1';
        this.#bindEvents();
    }

    disconnectedCallback(): void {
        this.#unbindEvents();
    }

    attributeChangedCallback(name: string, oldValue: string, newValue: string): void {
        if (oldValue === newValue) return;
        if (name === 'min-shades' || name === 'max-shades' || name === 'shades') {
            this.#syncFromAttributes();
            this.#syncLabels();
        }
    }

    get minShades(): number {
        const raw = Number(this.getAttribute('min-shades'));
        return Number.isFinite(raw) ? raw : DEFAULT_MIN_SHADES;
    }

    set minShades(value: number) {
        this.setAttribute('min-shades', String(value));
    }

    get maxShades(): number {
        const raw = Number(this.getAttribute('max-shades'));
        return Number.isFinite(raw) ? raw : DEFAULT_MAX_SHADES;
    }

    set maxShades(value: number) {
        this.setAttribute('max-shades', String(value));
    }

    get shades(): number {
        const parsed = parseInt(this.#shadesInput.value, 10);
        return Number.isFinite(parsed) ? parsed : DEFAULT_SHADES;
    }

    set shades(value: number) {
        const clamped = Math.min(this.maxShades, Math.max(this.minShades, value));
        this.setAttribute('shades', String(clamped));
    }

    get alphaState(): { alpha?: AlphaValue; error?: string } {
        const start = Number(this.#alphaStartInput.value);
        const end = Number(this.#alphaEndInput.value);
        if (
            !Number.isFinite(start) ||
            !Number.isFinite(end) ||
            start < 0 ||
            start > 1 ||
            end < 0 ||
            end > 1
        ) {
            return {error: 'Fade alpha values must be numbers from 0 to 1.' };
        }

        const alpha: AlphaValue = start === end ? start : [start, end];
        return { alpha };
    }

    #syncFromAttributes(): void {
        try {
            const minVal = this.minShades;
            const maxVal = Math.max(minVal, this.maxShades);

            if (this.#shadesInput.min !== String(minVal)) {
                this.#shadesInput.min = String(minVal);
            }
            if (this.#shadesInput.max !== String(maxVal)) {
                this.#shadesInput.max = String(maxVal);
            }

            const attrShades = this.getAttribute('shades');
            const candidate =
                attrShades !== null && Number.isFinite(Number(attrShades))
                    ? Number(attrShades)
                    : Number(this.#shadesInput.value) || DEFAULT_SHADES;

            const clamped = Math.min(maxVal, Math.max(minVal, candidate));
            if (Number(this.#shadesInput.value) !== clamped) {
                this.#shadesInput.value = String(clamped);
            }
        } finally {
        }
    }

    #syncLabels(): void {
        this.#shadesValEl.textContent = String(this.shades);
        this.#alphaStartValEl.textContent = String(Number(this.#alphaStartInput.value));
        this.#alphaEndValEl.textContent = String(Number(this.#alphaEndInput.value));
    }

    #emitChange(type: string): void {
        this.#syncLabels();
        const { alpha, error } = this.alphaState;
        const detail: ShadesAlphaChangeDetail = {
            shades: this.shades,
            alpha,
            ...(error ? { error } : {}),
        };

        this.dispatchEvent(
            new CustomEvent<ShadesAlphaChangeDetail>(type, {
                detail,
                bubbles: true,
                composed: type === 'change',
            })
        );
    }

    #bindEvents(): void {
        this.#shadesInput.addEventListener('input', this.#inputEmitter);
        this.#alphaStartInput.addEventListener('input', this.#inputEmitter);
        this.#alphaEndInput.addEventListener('input', this.#inputEmitter);

        this.#shadesInput.addEventListener('change', this.#changeEmitter);
        this.#alphaStartInput.addEventListener('change', this.#changeEmitter);
        this.#alphaEndInput.addEventListener('change', this.#changeEmitter);

    }

    #unbindEvents(): void {
        this.#shadesInput.removeEventListener('input', this.#inputEmitter);
        this.#alphaStartInput.removeEventListener('input', this.#inputEmitter);
        this.#alphaEndInput.removeEventListener('input', this.#inputEmitter);

        this.#shadesInput.removeEventListener('change', this.#changeEmitter);
        this.#alphaStartInput.removeEventListener('change', this.#changeEmitter);
        this.#alphaEndInput.removeEventListener('change', this.#changeEmitter);
    }
}

if (!customElements.get('app-shades-alpha')) {
    customElements.define('app-shades-alpha', ShadesAlpha);
}