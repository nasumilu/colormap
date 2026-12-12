import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  base: '/colormap',
  server: {
    port: 5173,
    open: true
  },
  build: {
    lib: {
      entry: resolve(import.meta.dirname, 'src/index.ts'),
      name: '@nasumilu/colormap',
      fileName: 'index',
      formats: ['es'],
    },
  },
});
