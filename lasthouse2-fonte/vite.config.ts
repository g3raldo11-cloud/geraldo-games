import { defineConfig } from 'vite';

// Jogo novo: a versão pronta NÃO vai para o site. Ela sai numa pasta à parte (SAIDA) e vira um arquivo HTML só.
export default defineConfig({
  base: './',
  build: {
    outDir: process.env.SAIDA || 'dist',
    emptyOutDir: true,
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
    assetsInlineLimit: 0,
  },
  server: { host: '127.0.0.1', port: 5174 },
});
