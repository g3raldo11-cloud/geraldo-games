import type { Comodo, Direto } from './sondas';

// De onde vem a luz. Cada lâmpada foi calculada sozinha, em branco e com uma força fixa ("w"); no jogo ela
// ganha a cor e a força do momento. A luz total de um cômodo é a soma dos seus canais.

export type Fonte = 'monitor' | 'ledA' | 'ledB' | 'abajur' | 'corredor' | 'banheiro' | 'sala' | 'tv' | 'lua' | 'sol' | 'ceuDia' | 'ceuNoite' | 'varanda' | 'janQuarto' | 'janSala' | 'portaQuarto' | 'portaCorredor' | 'nada';

// que fonte está em cada um dos 9 canais (três texturas, r g b)
const CASA: Fonte[] = ['corredor', 'banheiro', 'sala', 'tv', 'lua', 'portaQuarto', 'sol', 'ceuDia', 'nada'];
const FORA: Fonte[] = ['lua', 'varanda', 'janQuarto', 'janSala', 'ceuNoite', 'sol', 'nada', 'nada', 'nada'];
export const CANAIS: Record<Comodo, Fonte[]> = {
  quarto: ['monitor', 'ledA', 'ledB', 'abajur', 'lua', 'portaCorredor', 'sol', 'ceuDia', 'nada'],
  corredor: CASA, banheiro: CASA, sala: CASA, frente: FORA, fundos: FORA,
};

// Focos: as lâmpadas que têm lugar certo. Delas o material calcula de novo a direção da luz em cada ponto,
// para o relevo e o brilho acompanharem. tipo 0 = lâmpada, 1 = tela ou janela (retângulo), 2 = lua e sol
export interface Foco { fonte: Fonte; tipo: 0 | 1 | 2; pos: [number, number, number]; k: number; lado: [number, number, number]; meia: [number, number]; macia: number; cheia?: boolean }
const P2 = Math.PI * Math.PI;
const lamp = (fonte: Fonte, pos: [number, number, number], w: number, macia = 9, cheia = false): Foco => ({ fonte, tipo: 0, pos, k: w / (4 * P2), lado: [0, -1, 0], meia: [0.03, 0.03], macia, cheia });
const tela = (fonte: Fonte, pos: [number, number, number], w: number, lado: [number, number, number], meia: [number, number], macia = 3.5): Foco => ({ fonte, tipo: 1, pos, k: w / P2, lado, meia, macia });
const n = (x: number, y: number, z: number): [number, number, number] => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
export const DIR_LUA = n(0.28, 0.52, 0.81), DIR_SOL = n(0.55, 0.18, 0.82);
const astro = (fonte: Fonte, pos: [number, number, number]): Foco => ({ fonte, tipo: 2, pos, k: 1 / Math.PI, lado: [0, 0, 1], meia: [0.02, 0.02], macia: 16 });
const LUA = astro('lua', DIR_LUA), SOL = astro('sol', DIR_SOL);
export const POS_LAMPADA = { corredor: [-2.77, 2.38, -1.3], banheiro: [-0.9, 2.49, -3.27], sala: [-5.3, 2.38, -1.2], varanda: [-4.42, 2.13, 2.17], abajur: [0.82, 0.988, -1.55] } as const;
const p3 = (k: keyof typeof POS_LAMPADA): [number, number, number] => [...POS_LAMPADA[k]];
const CORREDOR = lamp('corredor', p3('corredor'), 16), BANHEIRO = lamp('banheiro', p3('banheiro'), 18), SALA = lamp('sala', p3('sala'), 30);
export const FOCOS: Record<Comodo, (Foco | null)[]> = {
  quarto: [tela('monitor', [-0.35, 1.105, -1.272], 10, [0, 0, 1], [0.35, 0.197], 3), lamp('abajur', p3('abajur'), 11, 4, true), LUA, SOL],
  corredor: [CORREDOR, SALA, BANHEIRO, LUA],
  banheiro: [BANHEIRO, CORREDOR, LUA, SOL],
  sala: [SALA, tela('tv', [-3.9, 0.775, 0.87], 8, [-1, 0, 0], [0.2, 0.15], 4), LUA, SOL],
  frente: [lamp('varanda', p3('varanda'), 26), LUA, SOL, tela('janQuarto', [1.15, 1.525, 1.99], 6, [0, 0, 1], [0.55, 0.52])],
  fundos: [LUA, SOL, tela('janSala', [-6.16, 1.62, -4.79], 4, [0, 0, -1], [0.4, 0.36]), null],
};

// a luz que chegaria num ponto sem nada na frente, somada nas seis direções (é assim que as sondas guardam)
export function diretos(q: Comodo): (Direto | null)[] {
  return FOCOS[q].map((f) => f && ({
    canal: CANAIS[q].indexOf(f.fonte), cheia: f.cheia,
    analitico: (x, y, z) => {
      if (f.tipo === 2) return f.k * (Math.abs(f.pos[0]) + Math.abs(f.pos[1]) + Math.abs(f.pos[2]));
      const a = f.pos[0] - x, b = f.pos[1] - y, c = f.pos[2] - z, d2 = Math.max(0.01, a * a + b * b + c * c), d = Math.sqrt(d2);
      const frente = f.tipo === 1 ? Math.max(0, -(a * f.lado[0] + b * f.lado[1] + c * f.lado[2]) / d) : 1;
      return f.k / d2 * frente * (Math.abs(a) + Math.abs(b) + Math.abs(c)) / d;
    },
  }));
}

// a caixa de cada cômodo: serve para os reflexos e para saber onde alguém está
export const CAIXA: Record<Comodo, { min: [number, number, number]; max: [number, number, number]; centro: [number, number, number] }> = {
  quarto: { min: [-2.1, 0, -1.8], max: [2.1, 2.65, 1.8], centro: [-0.1, 1.3, 0.1] },
  corredor: { min: [-3.3, 0, -4.6], max: [-2.24, 2.65, 1.8], centro: [-2.77, 1.35, -1.4] },
  banheiro: { min: [-2.1, 0, -4.6], max: [0.3, 2.65, -1.94], centro: [-0.9, 1.35, -3.0] },
  sala: { min: [-7, 0, -4.6], max: [-3.44, 2.65, 1.8], centro: [-5.3, 1.35, -1.0] },
  frente: { min: [-60, 0, 1.94], max: [60, 30, 60], centro: [-3, 1.4, 5] },
  fundos: { min: [-60, 0, -60], max: [60, 30, -4.74], centro: [-3, 1.4, -8] },
};
