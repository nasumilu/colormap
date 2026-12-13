import colormap, { colormapNames } from '../colorScale';
import style from './colormap-select.css?inline';
import tplHtml from './colormap-select.html?raw';
import { colormapRegistry } from '../colormap-registry';

const sheet = new CSSStyleSheet();
sheet.replaceSync(style);

const template = document.createElement('template');
template.innerHTML = tplHtml;

export class ColormapSelect extends HTMLElement {
    readonly #shadow: ShadowRoot;
    readonly #labelEl: HTMLSpanElement;
    readonly #trigger: HTMLButtonElement;
    readonly #preview: HTMLCanvasElement;
    readonly #name: HTMLSpanElement;
    readonly #list: HTMLUListElement;
    #open = false;
    #value = 'viridis';
    #unsubscribe?: () => void;
    readonly #onDocumentClick = (e: MouseEvent) => {
        if (!this.#open) return;
        if (!e.composedPath().includes(this)) {
            this.#close();
        }
    };
    readonly #onViewportChange = () => {
        if (this.#open) this.#position();
    };

    static get observedAttributes() {
        return ['value', 'label'];
    }

    constructor() {
        super();
        this.#shadow = this.attachShadow({ mode: 'open' });
        this.#shadow.adoptedStyleSheets = [sheet];
        this.#shadow.appendChild(template.content.cloneNode(true));

        this.#labelEl = this.#shadow.querySelector('.field-label')!;
        this.#trigger = this.#shadow.querySelector('.trigger')!;
        this.#list = this.#shadow.querySelector('.list')!;
        this.#preview = this.#shadow.querySelector('.preview')!;
        this.#name = this.#shadow.querySelector('.name')!;

        this.#syncLabel();
        this.#buildOptions();
        this.#bindEvents();
    }

    connectedCallback() {
        if (!this.hasAttribute('value')) this.setAttribute('value', 'viridis');
        this.#syncLabel();
        this.#update();
        this.#unsubscribe = colormapRegistry.subscribe(() => this.#buildOptions());
        document.addEventListener('click', this.#onDocumentClick);
        window.addEventListener('resize', this.#onViewportChange);
        window.addEventListener('scroll', this.#onViewportChange, true);
    }

    disconnectedCallback() {
        this.#unsubscribe?.();
        document.removeEventListener('click', this.#onDocumentClick);
        window.removeEventListener('resize', this.#onViewportChange);
        window.removeEventListener('scroll', this.#onViewportChange, true);
    }

    attributeChangedCallback(name: string, _old: string | null, value: string | null) {
        if (name === 'value' && value && value !== this.#value) {
            this.#value = value;
        } else if (name === 'label') {
            this.#syncLabel();
        }
        this.#update();
    }

    get value(): string | undefined {
        return this.#value || undefined;
    }

    set value(v: string | undefined) {
        if (v === undefined || v === '') {
            this.#value = '';
            this.removeAttribute('value');
        } else {
            this.#value = v;
            this.setAttribute('value', v);
        }
        this.#update();
    }

    get label(): string {
        return this.getAttribute('label') ?? '';
    }

    set label(v: string | undefined) {
        if (v && v.trim()) {
            this.setAttribute('label', v);
        } else {
            this.removeAttribute('label');
        }
    }

    #syncLabel() {
        const text = (this.getAttribute('label') ?? '').trim();
        this.#labelEl.textContent = text;
        this.#labelEl.hidden = text.length === 0;
        this.#trigger.setAttribute('aria-label', text || 'Select colormap');
    }

    #buildOptions() {
        const previous = [...this.#list.querySelectorAll('li')].map((li) => li.dataset.value!);
        this.#list.innerHTML = '';

        const all = [...new Set([...colormapNames, ...colormapRegistry.names()])];

        for (const name of all) {
            const li = document.createElement('li');
            li.dataset.value = name;
            li.role = 'option';
            li.tabIndex = -1;

            const canvas = document.createElement('canvas');
            canvas.width = 80;
            canvas.height = 16;
            canvas.className = 'opt-preview';

            const span = document.createElement('span');
            span.textContent = this.#normalize(name);

            li.append(canvas, span);
            this.#list.appendChild(li);

            this.#paint(canvas, name);
        }

        if (this.#value && !all.includes(this.#value)) {
            const oldIndex = previous.indexOf(this.#value);
            let next: string | undefined;

            for (let i = oldIndex + 1; i < previous.length; i++) {
                if (all.includes(previous[i])) {
                    next = previous[i];
                    break;
                }
            }

            if (!next) {
                for (let i = oldIndex - 1; i >= 0; i--) {
                    if (all.includes(previous[i])) {
                        next = previous[i];
                        break;
                    }
                }
            }

            if (next) {
                this.#value = next;
                this.setAttribute('value', next);
            } else {
                this.#value = '';
                this.removeAttribute('value');
            }

            this.dispatchEvent(new Event('change', { bubbles: true }));
        }

        this.#update();
    }

    #bindEvents() {
        this.#trigger.addEventListener('click', (e) => {
            e.stopPropagation();
            this.#toggle();
        });

        this.#list.addEventListener('click', (e) => {
            e.stopPropagation();
            const li = (e.target as HTMLElement).closest('li');
            if (!li) return;
            this.value = li.dataset.value!;
            this.#close();
            this.dispatchEvent(new Event('change', { bubbles: true }));
        });
    }

    #toggle() {
        this.#open ? this.#close() : this.#openList();
    }

    #openList() {
        this.#open = true;
        this.#list.hidden = false;
        this.#trigger.setAttribute('aria-expanded', 'true');
        this.#position();
    }

    #close() {
        this.#open = false;
        this.#list.hidden = true;
        this.#trigger.setAttribute('aria-expanded', 'false');
        this.#list.style.top = '';
        this.#list.style.bottom = '';
        this.#list.style.left = '';
        this.#list.style.width = '';
        this.#list.style.maxHeight = '';
    }

    #position() {
        const triggerRect = this.#trigger.getBoundingClientRect();
        const listHeight = this.#list.offsetHeight || 280;
        const spaceBelow = window.innerHeight - triggerRect.bottom;
        const spaceAbove = triggerRect.top;

        const openUp = spaceBelow < listHeight && spaceAbove > spaceBelow;

        this.#list.classList.toggle('placement-top', openUp);
        this.#list.classList.toggle('placement-bottom', !openUp);

        this.#list.style.position = 'fixed';
        this.#list.style.left = `${triggerRect.left}px`;
        this.#list.style.width = `${Math.max(triggerRect.width, 220)}px`;
        this.#list.style.maxHeight = '280px';

        if (openUp) {
            this.#list.style.top = 'auto';
            this.#list.style.bottom = `${window.innerHeight - triggerRect.top}px`;
        } else {
            this.#list.style.bottom = 'auto';
            this.#list.style.top = `${triggerRect.bottom}px`;
        }
    }

    #normalize(name: string) {
        return name
            .replace(/[-_]/g, ' ')
            .replace(/\b\w/g, (c) => c.toUpperCase());
    }

    #paint(canvas: HTMLCanvasElement, name: string) {
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const w = canvas.width;
        const h = canvas.height;
        try {
            const colors = colormap({
                colormap: name,
                nshades: w,
                format: 'rgbaString',
            }) as string[];
            for (let i = 0; i < colors.length; i++) {
                ctx.fillStyle = colors[i];
                ctx.fillRect(i, 0, 1, h);
            }
        } catch {
            ctx.fillStyle = '#333';
            ctx.fillRect(0, 0, w, h);
        }
    }

    #update() {
        const name = this.#value;
        const showName = this.hasAttribute('label');

        if (!name) {
            this.#name.textContent = '';
            this.#name.hidden = true;
            const ctx = this.#preview.getContext('2d');
            if (ctx) {
                ctx.fillStyle = '#333';
                ctx.fillRect(0, 0, this.#preview.width, this.#preview.height);
            }
            this.#list.querySelectorAll('li').forEach((li) => {
                li.setAttribute('aria-selected', 'false');
            });
            return;
        }

        this.#name.textContent = showName ? this.#normalize(name) : '';
        this.#name.hidden = !showName;
        this.#paint(this.#preview, name);

        this.#list.querySelectorAll('li').forEach((li) => {
            li.setAttribute('aria-selected', li.dataset.value === name ? 'true' : 'false');
        });
    }
}

if (!customElements.get('colormap-select')) {
    customElements.define('colormap-select', ColormapSelect);
}