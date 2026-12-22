// Configurações gerais do LAST HOUSE ONLINE.

export type Qualidade = 'baixo' | 'medio' | 'alto' | 'ultra';

export interface Opcoes {
  qualidade: Qualidade;
  reduzirFlashes: boolean;
  legendas: boolean;
  volume: number;
  sensibilidade: number;
  modoTeste: boolean;
  chatNaTela: boolean;
}

export const BASE = import.meta.env.BASE_URL;
export const ASSETS = `${BASE}assets/`;

// Relógio: 1 hora do jogo = 2 minutos reais (2 s por minuto do jogo).
export const SEG_POR_MIN = 2;
export const INICIO_MIN = 21 * 60 + 30; // 21:30
export const FIM_MIN = 30 * 60; // 6:00 do dia seguinte
export const BENNET_INICIO_MIN = 22 * 60 + 30; // 22:30

// Sala: limites internos (metros). Norte = -Z (parede do PC), Sul = +Z (janela).
export const SALA = { x0: -2.1, x1: 2.1, z0: -1.8, z1: 1.8, altura: 2.65 };
export const MESA_X = -0.35; // centro da mesa do PC
export const CADEIRA_POS = { x: MESA_X, z: -0.48 };
export const TELA = { x: MESA_X, largura: 0.7, altura: 0.394, centroY: 1.105, z: -1.2845 };
export const WEBCAM_POS = { x: MESA_X, y: 1.334, z: -1.276 };
export const CANTO_BENNET = { x: -1.72, y: 0, z: 1.38 }; // canto sudoeste, perto da porta, de pé
export const JANELA = { x0: 0.55, x1: 1.75, y0: 0.95, y1: 2.1 };
export const PORTA = { z0: -0.35, z1: 0.55, altura: 2.05 };

export interface PresetQualidade {
  escala: number; // multiplicador da resolução
  dprMax: number;
  sombra: number;
  msaa: number;
  bloom: boolean;
  webcamW: number;
  webcamH: number;
  webcamFps: number;
  poeira: number;
  arvores: number;
  anisotropia: number;
  sombraLua: boolean;
}

export const PRESETS: Record<Qualidade, PresetQualidade> = {
  baixo: { escala: 0.7, dprMax: 1, sombra: 512, msaa: 0, bloom: false, webcamW: 400, webcamH: 225, webcamFps: 15, poeira: 120, arvores: 70, anisotropia: 1, sombraLua: false },
  medio: { escala: 0.9, dprMax: 1, sombra: 1024, msaa: 2, bloom: true, webcamW: 512, webcamH: 288, webcamFps: 24, poeira: 300, arvores: 120, anisotropia: 4, sombraLua: true },
  alto: { escala: 1, dprMax: 1.5, sombra: 2048, msaa: 4, bloom: true, webcamW: 640, webcamH: 360, webcamFps: 30, poeira: 600, arvores: 180, anisotropia: 8, sombraLua: true },
  ultra: { escala: 1, dprMax: 2, sombra: 2048, msaa: 4, bloom: true, webcamW: 854, webcamH: 480, webcamFps: 30, poeira: 900, arvores: 240, anisotropia: 16, sombraLua: true },
};

const CHAVE = 'lho_opcoes_v1';

export function carregarOpcoes(): Opcoes {
  const padrao: Opcoes = { qualidade: 'alto', reduzirFlashes: false, legendas: true, volume: 0.8, sensibilidade: 1, modoTeste: false, chatNaTela: true };
  try {
    const s = localStorage.getItem(CHAVE);
    if (s) return { ...padrao, ...JSON.parse(s) };
  } catch { /* sem localStorage */ }
  return padrao;
}

export function salvarOpcoes(o: Opcoes): void {
  try { localStorage.setItem(CHAVE, JSON.stringify(o)); } catch { /* ignora */ }
}
