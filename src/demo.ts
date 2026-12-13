/**
 * Visual demo — built-in colormaps plus a place to add and inspect custom ones.
 * Inspired by the original example.js.
 */

import {AppNav, type NavNavigateDetail} from "./demo/nav/nav";
import {BuiltinColormaps} from "./demo/builtin-colormaps/builtin-colormaps";
import {SavedColormaps} from "./demo/saved-colormaps/saved-colormaps";
import {CustomColormap} from "./demo/custom-colormap/custom-colormap";
import {ShadesAlpha} from "./demo/shades-alpha/shades-alpha";
import {AppSection} from "./demo/section/section";
import {CustomComponent} from "./demo/custom-componet/custom-component";

declare global {
  interface HTMLElementTagNameMap {
    'app-nav': AppNav;
    'app-section': AppSection;
    'app-builtin-colormaps': BuiltinColormaps;
    'app-saved-colormaps': SavedColormaps;
    'app-custom-colormap': CustomColormap;
    'app-shades-alpha': ShadesAlpha;
    'app-custom-component': CustomComponent;
  }
}

declare global {
  interface HTMLElementEventMap {
    navigate: CustomEvent<NavNavigateDetail>;
    // change: CustomEvent<ShadesAlphaChangeDetail>;
    // input: CustomEvent<ShadesAlphaChangeDetail>;
  }
}
let selectedKey = 'builtin-colormaps';

const menu = document.getElementById('app-menu') as AppNav;
menu.addEventListener('navigate', (evt: CustomEvent<NavNavigateDetail>) => {
  evt.preventDefault();
  const key = evt.detail.key;
  const item: HTMLElement | null  = document.querySelector(`[data-nav-key="${CSS.escape(key)}"]`);
  const selected: HTMLElement | null = document.querySelector(`[data-nav-key="${CSS.escape(selectedKey)}"]`);

  if (item && selected && item !== selected) {
    selected.style.display = 'none';
    item.style.display = 'block';
    selectedKey = key;
  }
});

const themeToggle = document.getElementById('theme-toggle') as HTMLButtonElement | null;

function applyTheme(theme: 'light' | 'dark') {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem('colormap-theme', theme);
  if (themeToggle) {
    const isLight = theme === 'light';
    themeToggle.textContent = isLight ? 'Dark mode' : 'Light mode';
    themeToggle.setAttribute('aria-pressed', String(isLight));
  }
}

applyTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');

themeToggle?.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  applyTheme(next);
});
