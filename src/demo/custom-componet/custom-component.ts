import sectionHtml from './custom-component.html?raw';
import sectionCss from './custom-component.css?inline';
import {ColormapSelect} from "../../colormap-select/colormap-select";

const sheet = new CSSStyleSheet();
sheet.replaceSync(sectionCss);

const template = document.createElement('template');
template.innerHTML = sectionHtml;

export class CustomComponent extends HTMLElement {
    readonly #shadow: ShadowRoot;
    readonly #colormapSelect: ColormapSelect;
    readonly #withLabel: HTMLInputElement;
    readonly #withLabelChangeListener = () => {
        if (this.#colormapSelect.hasAttribute('label')) {
            this.#colormapSelect.removeAttribute('label');
        } else {
            this.#colormapSelect.setAttribute('label', '');
        }
    }

    constructor() {
        super();
        this.#shadow = this.attachShadow({ mode: 'open' });
        this.#shadow.adoptedStyleSheets = [sheet];
        this.#shadow.appendChild(template.content.cloneNode(true));

        this.#colormapSelect = this.#shadow.querySelector('#colormap-select')! as ColormapSelect;
        this.#withLabel = this.#shadow.querySelector('#with-label')! as HTMLInputElement;
    }

    connectedCallback() {
        this.#withLabel.addEventListener('change', this.#withLabelChangeListener);
    }

    disconnectedCallback() {
        this.#withLabel.removeEventListener('change', this.#withLabelChangeListener);
    }

}

if (!customElements.get('app-custom-component')) {
    customElements.define('app-custom-component', CustomComponent);
}