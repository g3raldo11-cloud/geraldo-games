// ============================================================
// Salvamento automático no navegador (localStorage)
// Guarda tudo do jogador: customização, Berries, nível, códigos etc.
// ============================================================
import { CHAVE_SAVE } from '../config/jogo.js';
import { APARENCIA_PADRAO } from '../config/personagem.js';

// Estrutura inicial do save. Etapas futuras acrescentam campos aqui.
function saveNovo() {
  return {
    versao: 1,
    aparencia: { ...APARENCIA_PADRAO },
    desbloqueios: { corpos: [] }, // ex.: ['gordo'] depois do Geraldo44
  };
}

export function carregarSave() {
  const novo = saveNovo();
  try {
    const bruto = localStorage.getItem(CHAVE_SAVE);
    if (!bruto) return novo;
    const lido = JSON.parse(bruto);
    // Mescla com o padrão para não quebrar saves antigos.
    return {
      ...novo, ...lido,
      aparencia: { ...novo.aparencia, ...(lido.aparencia || {}) },
      desbloqueios: { ...novo.desbloqueios, ...(lido.desbloqueios || {}) },
    };
  } catch {
    return novo; // save corrompido ou localStorage bloqueado
  }
}

export function salvarSave(save) {
  try { localStorage.setItem(CHAVE_SAVE, JSON.stringify(save)); } catch { /* ignora */ }
}
