// ============================================================
// Qualidade automática: mede o FPS de verdade e, se o jogo estiver
// pesado, desliga o brilho (pós-processamento), baixa a resolução e
// por último as sombras. Se sobrar folga por um bom tempo, sobe de novo.
// Para desligar (testes): abra o jogo com ?qualidade=fixa
// Sem brilho: ?pos=0
// ============================================================
let renderer = null, sol = null, niveis = [], nivel = 0, aoMudar = null;
let tIni = 0, quadros = 0, ultimo = 0, bons = 0, desligado = false;

export function iniciarQualidade(r, cena, movel, mudou) {
  renderer = r; aoMudar = mudou || null;
  cena.traverse((o) => { if (o.isDirectionalLight && o.castShadow) sol = o; });
  const dpr = window.devicePixelRatio || 1;
  const posOk = !movel && !/[?&]pos=0/.test(location.search);
  const resolucoes = [...new Set([Math.min(dpr, 1.5), Math.min(dpr, 1.25), 1, 0.85, 0.7].map((x) => Math.round(x * 100) / 100))].sort((a, b) => b - a);
  niveis = [];
  for (const pr of resolucoes) {
    if (posOk && pr >= 1) niveis.push({ pr, pos: true, sombra: true });
    niveis.push({ pr, pos: false, sombra: pr > 0.85 }); // sem sombras só nos níveis mais baixos
  }
  // no celular começa mais leve
  nivel = movel ? Math.max(0, niveis.findIndex((n) => n.pr === 1 && !n.pos)) : 0;
  desligado = /[?&]qualidade=fixa/.test(location.search);
  aplicar();
}

function aplicar() {
  const n = niveis[nivel];
  renderer.setPixelRatio(n.pr);
  if (sol) sol.castShadow = n.sombra;
  aoMudar?.(n);
}

// agora = performance.now() do quadro
export function atualizarQualidade(agora) {
  if (desligado || !renderer) return;
  if (!tIni || agora - ultimo > 500) { tIni = agora; quadros = 0; } // aba voltou do segundo plano
  ultimo = agora; quadros++;
  const passou = (agora - tIni) / 1000;
  if (passou < 2.5) return;
  const fps = quadros / passou;
  tIni = agora; quadros = 0;
  if (fps < 34 && nivel < niveis.length - 1) { nivel++; bons = 0; aplicar(); }
  else if (fps > 57) { if (++bons >= 5 && nivel > 0) { nivel--; bons = 0; aplicar(); } }
  else bons = 0;
}

export const nivelQualidade = () => ({ nivel, pixelRatio: niveis[nivel]?.pr, sombras: !!sol?.castShadow, brilho: !!niveis[nivel]?.pos });
