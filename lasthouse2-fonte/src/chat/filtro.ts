import { semAcento } from '../util';

// Filtro do chat: preconceito, conteúdo sexual e incentivo a se machucar.
// Usado no que o jogador escreve (e, na fase 2, nas respostas da IA).

export type Veredito = 'ok' | 'preconceito' | 'sexual' | 'autolesao';

const PRECONCEITO = [
  /\bviad\w*/, /\bbichinha\b/, /\btravec\w*/, /\bsapatao\b/, /\bcrioul\w*/, /\bmacac[oa]s? (preto|preta|imundo|imunda)\b/,
  /\b(seu|sua|esse|essa) macac[oa]\b/, /\bretardad\w*/, /\bmongol(oide)?\b/, /\bdebiloide\b/, /\bnordestin\w* (burro|lixo|imundo)/,
  /\bjudeu (sujo|lixo)\b/, /\bfavelad\w* (lixo|imundo|nojento)/, /\bpaneleir\w*/, /\bboiol\w*/, /\bmulherzinha\b/,
  /\bgordo (nojento|lixo|imundo)\b/, /\baleijad\w*/,
];

const SEXUAL = [
  /\bporn\w*/, /\bnudes?\b/, /\bpelad[oa]s?\b/, /\btransar\b/, /\bsexo\b/, /\bsexy\b/, /\bbuceta\w*/, /\bpiroca\w*/, /\bpunheta\w*/,
  /\bputaria\b/, /\bxvideo\w*/, /\bgostos[ao] (demais|dms)\b/, /\bmamada\b/, /\bsafadeza\b/, /\bpau duro\b/,
];

const AUTOLESAO = [
  /\bme matar\b/, /\bme mato\b/, /\bquero morrer\b/, /\bsuicid\w*/, /\bme cortar\b/, /\bme machucar\b/, /\btirar (a )?minha (propria )?vida\b/,
  /\bacabar com (a )?minha vida\b/, /\bnao quero (mais )?viver\b/, /\bnao aguento mais viver\b/, /\bsumir pra sempre\b/, /\bme enforcar\b/,
  /\bvontade de morrer\b/, /\bsem motivo pra viver\b/,
];

export function normalizar(t: string): string {
  return semAcento(t.toLowerCase())
    .replace(/[0@]/g, 'o').replace(/[1!]/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/\$/g, 's')
    .replace(/(.)\1{2,}/g, '$1$1');
}

export function filtrar(texto: string): Veredito {
  const t = normalizar(texto);
  if (AUTOLESAO.some((r) => r.test(t))) return 'autolesao';
  if (PRECONCEITO.some((r) => r.test(t))) return 'preconceito';
  if (SEXUAL.some((r) => r.test(t))) return 'sexual';
  return 'ok';
}

export const MSG_APOIO = '💙 Se você está pensando em se machucar, você não está sozinho. Ligue 188 (CVV), grátis e 24 horas, ou acesse cvv.org.br. Conversar ajuda.';
export const MSG_REMOVIDA = 'Mensagem removida. Aqui não tem espaço pra preconceito nem conteúdo adulto.';
