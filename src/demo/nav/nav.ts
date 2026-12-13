import navHtml from './nav.html?raw';
import navCss from './nav.css?inline';

export interface NavNavigateDetail {
    key: string;
    href: string;
}

interface NavLinkItem {
    href: string;
    label: string;
    key: string;
}

function withBase(subpath: string): string {
    const base = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');
    const clean = subpath.replace(/^\/+/, '');
    return clean ? `${base}/${clean}` : `${base}/`;
}

function normalizePath(path: string): string {
    if (path.length > 1 && path.endsWith('/')) {
        return path.slice(0, -1);
    }
    return path || '/';
}

const LINKS: NavLinkItem[] = [
    { href: withBase(''), label: 'Built-in Colormaps', key: 'builtin-colormaps' },
    { href: withBase('custom-colormaps'), label: 'Custom Colormaps', key: 'custom-colormaps' },
    { href: withBase('web-components'), label: 'Web Component(s)', key: 'web-components' },
];


const sheet = new CSSStyleSheet();
sheet.replaceSync(navCss);

const template = document.createElement('template');
template.innerHTML = navHtml;


export class AppNav extends HTMLElement {
    private readonly shadow: ShadowRoot;
    #initialSynced = false;

    constructor() {
        super();
        this.shadow = this.attachShadow({ mode: 'open' });
        this.shadow.adoptedStyleSheets = [sheet];
        this.shadow.append(template.content.cloneNode(true));
        this.shadow.addEventListener('click', (event) => this.#onLinkClick(event));
    }

    connectedCallback(): void {
        this.setAttribute('aria-label', this.getAttribute('aria-label') || 'Pages');
        this.#render();

        if (!this.#initialSynced) {
            this.#initialSynced = true;
            queueMicrotask(() => {
                if (!this.isConnected) return;
                this.#syncInitialRoute();
            });
        }
    }

    #matchCurrentRoute(): NavLinkItem {
        const current = normalizePath(window.location.pathname);
        return (
            LINKS.find((link) => normalizePath(link.href) === current) ??
            LINKS[0]
        );
    }

    #syncInitialRoute(): void {
        const matched = this.#matchCurrentRoute();
        this.#navigateTo(matched.key, matched.href, { pushState: false });
    }

    #setActiveKey(key: string): void {
        this.shadow
            .querySelectorAll<HTMLAnchorElement>('[data-nav-links] a')
            .forEach((a) => {
                a.classList.toggle('active', a.dataset.key === key);
            });
    }

    #navigateTo(key: string, href: string, options: { pushState: boolean }): void {
        this.#setActiveKey(key);
        if (options.pushState) {
            window.history.pushState({ path: href }, '', href);
        }
        this.dispatchEvent(
            new CustomEvent<NavNavigateDetail>('navigate', {
                bubbles: true,
                composed: true,
                detail: { key, href },
            })
        );
    }

    #render(): void {
        const listEl = this.shadow.querySelector<HTMLUListElement>('[data-nav-links]');
        if (!listEl) return;

        const current = normalizePath(window.location.pathname);

        listEl.innerHTML = LINKS
            .map((link) => {
                const activeClass = normalizePath(link.href) === current ? ' class="active"' : '';
                return `<li><a href="${link.href}" data-key="${link.key}"${activeClass}>${link.label}</a></li>`;
            })
            .join('');
    }

    #onLinkClick(event: Event): void {
        event.preventDefault();
        event.stopPropagation();
        const target = event.target;
        if (!(target instanceof Element)) return;
        const anchor = target.closest('a');
        if (!anchor) return;
        const key = anchor.dataset.key;
        if (!key) return;
        const href = anchor.getAttribute('href') ?? '';
        this.#navigateTo(key, href, { pushState: true });
    }
}

if (!customElements.get('app-nav')) {
    customElements.define('app-nav', AppNav);
}