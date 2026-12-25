import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { defineConfig } from 'vite';

// A marca muda quando algum arquivo de public/assets muda (veja arquivo() em src/config.ts).
const PASTA = new URL('./public/assets/', import.meta.url);
const soma = createHash('md5');
for (const f of readdirSync(PASTA, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => `${e.parentPath}/${e.name}`).sort()) soma.update(readFileSync(f));
const MARCA = soma.digest('hex').slice(0, 8);

// O primeiro arquivo que o jogo pede: o navegador já vai baixando enquanto lê o código (que tem a vez na frente).
const PRIMEIRO = 'personagens/pablo.glb';
const COMPRIMIR = [...readdirSync(new URL('personagens/', PASTA)).filter((f) => f.endsWith('.glb')).map((f) => `personagens/${f}`), 'casa/sondas.bin'];

// A versão do site sai em ../lasthouse (SAIDA=../lasthouse npm run build). A que vira um arquivo só sai numa
// pasta à parte e passa pelo ferramentas/arquivo_unico.py.
const SAIDA = process.env.SAIDA || 'dist';
export default defineConfig({
  base: './',
  define: { __MARCA__: JSON.stringify(MARCA) },
  plugins: [{
    name: 'last-house',
    transformIndexHtml: () => [{ tag: 'link', attrs: { rel: 'preload', as: 'fetch', crossorigin: 'anonymous', fetchpriority: 'low', href: `./assets/${PRIMEIRO}?v=${MARCA}` }, injectTo: 'head' as const }],
    // Na versão pronta os modelos e as sondas vão em gzip, com o mesmo nome (o jogo percebe e abre): 20% menos.
    closeBundle() {
      for (const f of COMPRIMIR) writeFileSync(`${SAIDA}/assets/${f}`, gzipSync(readFileSync(`${SAIDA}/assets/${f}`), { level: 9 }));
    },
  }],
  build: {
    outDir: SAIDA,
    emptyOutDir: true,
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
    assetsInlineLimit: 0,
  },
  server: { host: '127.0.0.1', port: 5174 },
});
