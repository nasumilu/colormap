import colormap, { colormapNames } from '../../colorScale';
import builtinHtml from './builtin-colormaps.html?raw';
import builtinCss from './builtin-colormaps.css?inline';
import {ShadesAlpha, type ShadesAlphaChangeDetail} from '../shades-alpha/shades-alpha';

const BAR_HEIGHT = 36;
const BAR_WIDTH = 480;
const LABEL_WIDTH = 180;
const PADDING = 8;

const sheet = new CSSStyleSheet();
sheet.replaceSync(builtinCss);

const template = document.createElement('template');
template.innerHTML = builtinHtml;

export class BuiltinColormaps extends HTMLElement {

    readonly #shadow: ShadowRoot;
    readonly #shadesAlpha: ShadesAlpha;
    #canvas: HTMLCanvasElement | null = null;

    constructor() {
        super();
        this.#shadow = this.attachShadow({ mode: 'open' });
        this.#shadow.adoptedStyleSheets = [sheet];
        this.#shadow.append(template.content.cloneNode(true));
        this.#shadesAlpha = this.#shadow.querySelector<ShadesAlpha>('#shades-alpha') as ShadesAlpha;
        this.#canvas = this.#shadow.querySelector<HTMLCanvasElement>('#canvas');
    }

    connectedCallback(): void {
        this.#shadesAlpha.addEventListener('input', (evt: Event) => {
            if (!(evt as CustomEvent<ShadesAlphaChangeDetail>).detail) return;
            this.#redraw();
        });
        this.#redraw();
    }

    attributeChangedCallback(): void {
        this.#redraw();
    }


    #redraw(): void {
        const canvas = this.#canvas;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const totalHeight = colormapNames.length * (BAR_HEIGHT + PADDING) + 40;

        canvas.width = BAR_WIDTH + LABEL_WIDTH + 40;
        canvas.height = totalHeight;

        ctx.fillStyle = '#1a1a1a';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        colormapNames.forEach((name, i) => {
            const y = i * (BAR_HEIGHT + PADDING) + 20;
            try {
                const colors = colormap({
                    colormap: name,
                    nshades: this.#shadesAlpha.shades,
                    format: 'rgbaString',
                    alpha: this.#shadesAlpha.alphaState.alpha
                });
                const step = BAR_WIDTH / Math.max(colors.length, 1);

                colors.forEach((color, j) => {
                    ctx.fillStyle = color;
                    ctx.fillRect(20 + j * step, y, step + 0.5, BAR_HEIGHT);
                });
            } catch (error) {
                const message = error instanceof Error ? error.message : String(error);

                ctx.save();
                ctx.fillStyle = '#2a1618';
                ctx.fillRect(20, y, BAR_WIDTH, BAR_HEIGHT);
                ctx.strokeStyle = '#ff6b6b';
                ctx.lineWidth = 1;
                ctx.strokeRect(20.5, y + 0.5, BAR_WIDTH - 1, BAR_HEIGHT - 1);

                ctx.beginPath();
                ctx.rect(24, y, BAR_WIDTH - 8, BAR_HEIGHT);
                ctx.clip();

                ctx.fillStyle = '#ff8b8b';
                ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, monospace';
                ctx.textBaseline = 'middle';
                ctx.fillText(message, 26, y + BAR_HEIGHT / 2);
                ctx.restore();
            }

            ctx.fillStyle = '#ddd';
            ctx.font = '13px system-ui, sans-serif';
            ctx.fillText(name, BAR_WIDTH + 32, y + BAR_HEIGHT / 2 + 4);
        });
    }
}

if (!customElements.get('app-builtin-colormaps')) {
    customElements.define('app-builtin-colormaps', BuiltinColormaps);
}
