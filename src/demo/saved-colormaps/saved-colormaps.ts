import savedHtml from './saved-colormaps.html?raw';
import savedCss from './saved-colormaps.css?inline';

export interface SavedColormapItem {
    id: string;
    name: string;
    settings: unknown;
    drawPreview?: (canvas: HTMLCanvasElement) => void;
}

const sheet = new CSSStyleSheet();
sheet.replaceSync(savedCss);

const template = document.createElement('template');
template.innerHTML = savedHtml;

export class SavedColormaps extends HTMLElement {
    readonly #shadow: ShadowRoot;
    readonly #listEl: HTMLElement;
    readonly #cardTemplate: HTMLTemplateElement;
    readonly #emptyTemplate: HTMLTemplateElement;
    #items: SavedColormapItem[] = [];

    constructor() {
        super();
        this.#shadow = this.attachShadow({ mode: 'open' });
        this.#shadow.adoptedStyleSheets = [sheet];
        this.#shadow.appendChild(template.content.cloneNode(true));
        this.#listEl = this.#shadow.querySelector<HTMLElement>('[data-list]')!;
        this.#cardTemplate = this.#shadow.querySelector<HTMLTemplateElement>('#card')!;
        this.#emptyTemplate = this.#shadow.querySelector<HTMLTemplateElement>('#empty')!;
    }

    connectedCallback(): void {
        this.#render();
    }

    setItems(items: SavedColormapItem[]): void {
        this.#items = items;
        this.#render();
    }

    #render(): void {
        const listEl = this.#listEl;
        const cardTemplate = this.#cardTemplate;
        if (!listEl || !cardTemplate) return;

        if (this.#items.length === 0) {
            const empty = this.#emptyTemplate?.content.cloneNode(true);
            listEl.replaceChildren(...(empty ? [empty] : []));
            return;
        }

        const painted: Array<{ item: SavedColormapItem; canvas: HTMLCanvasElement }> = [];
        const fragment = document.createDocumentFragment();

        for (const item of this.#items) {
            const card = cardTemplate.content.cloneNode(true) as DocumentFragment;
            card.querySelector<HTMLElement>('[data-name]')!.textContent = item.name;
            card.querySelector<HTMLElement>('[data-settings]')!.textContent = JSON.stringify(item.settings, null, 2);

            const canvas = card.querySelector<HTMLCanvasElement>('canvas')!;
            canvas.setAttribute('aria-label', `${item.name} colormap preview`);

            card.querySelector<HTMLButtonElement>('[data-remove]')!.addEventListener('click', () => {
                this.dispatchEvent(
                    new CustomEvent('remove-colormap', {
                        detail: { id: item.id, name: item.name },
                        bubbles: true,
                        composed: true,
                    })
                );
            });

            fragment.append(card);
            painted.push({ item, canvas });
        }

        listEl.replaceChildren(fragment);
        for (const { item, canvas } of painted) {
            item.drawPreview?.(canvas);
        }
    }
}

if (!customElements.get('app-saved-colormaps')) {
    customElements.define('app-saved-colormaps', SavedColormaps);
}
