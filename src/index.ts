export { default } from './colorScale';
export * from './colorScale';
export { colormapRegistry } from './colormap-registry';
export * from './colormap-select/colormap-select';

declare global {
  interface HTMLElementTagNameMap {
    'colormap-select': import('./colormap-select/colormap-select').ColormapSelect;
  }
}
