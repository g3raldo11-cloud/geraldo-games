// ============================================================
// Salvamento automático no navegador (localStorage)
// Guarda tudo do jogador: customização, Berries, nível, fruta, códigos
// resgatados, conquistas, itens e o que está equipado.
// ============================================================
import { CHAVE_SAVE } from '../config/jogo.js';
import { APARENCIA_PADRAO } from '../config/personagem.js';
import { JOGADOR } from '../config/progressao.js';

// Estrutura do save (versão 2). Saves antigos são completados com isto.
function saveNovo() {
  return {
    versao: 2,
    aparencia: { ...APARENCIA_PADRAO },
    desbloqueios: { corpos: [] },   // ex.: ['gordo'] depois do código do corpo
    berries: JOGADOR.berriesIniciais,
    nivel: 1,
    xp: 0,
    fruta: null,                    // id da fruta comida (config/frutas.js)
    codigos: [],                    // hashes dos códigos já resgatados
    conquistas: [],                 // ids das conquistas desbloqueadas
    itens: { skins: [], acessorios: [], armas: [], veiculos: [] },
    equipado: { skin: null, ombro: null, costas: null, arma: null, veiculo: null },
    estat: { inimigos: 0, chefes: [], ilhas: [], mortes: 0, navios: 0 },
  };
}

// junta o save lido com o padrão, campo por campo (1 nível de profundidade)
function mesclar(novo, lido) {
  const r = { ...novo, ...lido };
  for (const k of ['aparencia', 'desbloqueios', 'itens', 'equipado', 'estat']) {
    r[k] = { ...novo[k], ...(lido[k] && typeof lido[k] === 'object' ? lido[k] : {}) };
  }
  r.versao = 2;
  return r;
}

export function carregarSave() {
  const novo = saveNovo();
  try {
    const bruto = localStorage.getItem(CHAVE_SAVE);
    if (!bruto) return novo;
    return mesclar(novo, JSON.parse(bruto));
  } catch {
    return novo; // save corrompido ou localStorage bloqueado
  }
}

export function salvarSave(save) {
  try { localStorage.setItem(CHAVE_SAVE, JSON.stringify(save)); } catch { /* ignora */ }
}
