// Configurações gerais do LAST HOUSE ONLINE.

export type Qualidade = 'baixo' | 'medio' | 'alto' | 'ultra';

export type EscolhaQualidade = Qualidade | 'auto';

export interface Opcoes {
  qualidade: EscolhaQualidade;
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
  luzes: number; // lâmpadas (pontos de luz) acesas ao mesmo tempo no shader
  area: boolean; // luz de área do monitor (reflexo mais suave, mais cara)
  peleCompleta: boolean; // pele e olhos com camada de brilho
}

export const PRESETS: Record<Qualidade, PresetQualidade> = {
  baixo: { escala: 0.8, dprMax: 1, sombra: 512, msaa: 0, bloom: false, webcamW: 400, webcamH: 225, webcamFps: 8, poeira: 90, arvores: 70, anisotropia: 2, sombraLua: false, luzes: 2, area: false, peleCompleta: false },
  medio: { escala: 1, dprMax: 1, sombra: 1024, msaa: 2, bloom: true, webcamW: 512, webcamH: 288, webcamFps: 12, poeira: 220, arvores: 110, anisotropia: 4, sombraLua: true, luzes: 2, area: false, peleCompleta: false },
  alto: { escala: 1, dprMax: 1.25, sombra: 2048, msaa: 4, bloom: true, webcamW: 640, webcamH: 360, webcamFps: 15, poeira: 450, arvores: 170, anisotropia: 8, sombraLua: true, luzes: 3, area: true, peleCompleta: true },
  ultra: { escala: 1, dprMax: 2, sombra: 2048, msaa: 4, bloom: true, webcamW: 854, webcamH: 480, webcamFps: 24, poeira: 800, arvores: 230, anisotropia: 16, sombraLua: true, luzes: 3, area: true, peleCompleta: true },
};

// Escolhe os gráficos pela placa de vídeo (o jogo ainda ajusta a resolução sozinho enquanto roda).
export function qualidadeDoPC(): Qualidade {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return 'baixo';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const nome = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    if (/RTX|GTX 1[06][6-8]\d|RX ?(5[67]00|[679]\d{3})|Apple M\d/i.test(nome)) return 'alto';
    if (/GTX|Quadro|Radeon (RX|Pro)|Arc\b|Iris.*Xe/i.test(nome)) return 'medio';
  } catch { /* sem informação da placa */ }
  return 'baixo'; // vídeo integrado, celular ou placa desconhecida
}

// "Automático": a placa dá o palpite; se numa noite ficou pesado mesmo assim, a próxima abre mais leve.
const CHAVE_AUTO = 'lho_auto_v1';
const NIVEIS: Qualidade[] = ['baixo', 'medio', 'alto', 'ultra'];
export function qualidadeAutomatica(): Qualidade {
  const palpite = qualidadeDoPC();
  try {
    const teto = localStorage.getItem(CHAVE_AUTO) as Qualidade | null;
    if (teto && NIVEIS.includes(teto) && NIVEIS.indexOf(teto) < NIVEIS.indexOf(palpite)) return teto;
  } catch { /* sem localStorage */ }
  return palpite;
}
export function rebaixarAutomatica(atual: Qualidade): void {
  try { localStorage.setItem(CHAVE_AUTO, NIVEIS[Math.max(0, NIVEIS.indexOf(atual) - 1)]); } catch { /* ignora */ }
}

// v2: a escolha guardada antes era sempre "alto", pesada demais para muito PC
const CHAVE = 'lho_opcoes_v2';

export function carregarOpcoes(): Opcoes {
  const padrao: Opcoes = { qualidade: 'auto', reduzirFlashes: false, legendas: true, volume: 0.8, sensibilidade: 1, modoTeste: false, chatNaTela: true };
  try {
    const s = localStorage.getItem(CHAVE);
    if (s) return { ...padrao, ...JSON.parse(s) };
  } catch { /* sem localStorage */ }
  return padrao;
}

export function salvarOpcoes(o: Opcoes): void {
  try { localStorage.setItem(CHAVE, JSON.stringify(o)); } catch { /* ignora */ }
}
