import type { ModoJogo } from '../config';
import type { Guardado } from '../eventos/evento';
import type { Historia } from './jogo';

// O ponto salvo da noite (um só, trocado a cada hora cheia). Fica no próprio navegador.

export interface Salvo {
  semente: number;
  modo?: ModoJogo; // as noites guardadas antes de existir modo não têm
  minuto: number;
  t: number;
  doses: number;
  visitas: number;
  aguentou: number;
  historia: Historia;
  proxVisita: number;
  eventos: Record<string, Guardado>;
}

const CHAVE = 'lho2_salvo';

export function lerSalvo(): Salvo | null {
  try {
    const s = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as Salvo | null;
    return s && Number.isFinite(s.minuto) && Number.isFinite(s.semente) && s.eventos ? s : null;
  } catch { return null; }
}

export function guardarSalvo(s: Salvo): void {
  try { localStorage.setItem(CHAVE, JSON.stringify(s)); } catch { /* navegador sem armazenamento: a noite só não fica guardada */ }
}

export function apagarSalvo(): void {
  try { localStorage.removeItem(CHAVE); } catch { /* idem */ }
}
