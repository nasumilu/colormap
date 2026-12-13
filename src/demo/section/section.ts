import sectionHtml from './section.html?raw';
import sectionCss from './section.css?inline';


const sheet = new CSSStyleSheet();
sheet.replaceSync(sectionCss);

const template = document.createElement('template');
template.innerHTML = sectionHtml;

export class AppSection extends HTMLElement {
    readonly #shadow: ShadowRoot;

    constructor() {
        super();
        this.#shadow = this.attachShadow({ mode: 'open' });
        this.#shadow.adoptedStyleSheets = [sheet];
        this.#shadow.appendChild(template.content.cloneNode(true));
    }
}

if (!customElements.get('app-section')) {
    customElements.define('app-section', AppSection);
}