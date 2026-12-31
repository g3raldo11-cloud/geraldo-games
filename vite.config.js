import { defineConfig } from 'vite';

// duas páginas no jogo final: a escolha de personagem e a luta. As páginas de teste das outras partes ficam de fora
export default defineConfig( { base: './', server: { port: 5173, host: '127.0.0.1' }, build: { target: 'esnext', chunkSizeWarningLimit: 4000, rollupOptions: { input: { index: 'index.html', jogo: 'jogo.html' } } } } );
