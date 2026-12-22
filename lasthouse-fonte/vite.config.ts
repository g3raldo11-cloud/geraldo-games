import { defineConfig } from 'vite';

// O site é publicado no GitHub Pages, na pasta ../lasthouse (caminhos relativos).
export default defineConfig({
  base: './',
  build: {
    outDir: '../lasthouse',
    emptyOutDir: true,
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
    assetsInlineLimit: 0,
  },
  server: { host: '127.0.0.1', port: 5173 },
});
