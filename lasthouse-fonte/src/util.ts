// Utilidades: números aleatórios com semente, interpolação e formatação.

export class Aleatorio {
  private s: number;
  constructor(semente: number) { this.s = semente >>> 0; }
  semente(n: number): void { this.s = n >>> 0; }
  // mulberry32
  next(): number {
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  entre(a: number, b: number): number { return a + (b - a) * this.next(); }
  inteiro(a: number, b: number): number { return Math.floor(this.entre(a, b + 1)); }
  chance(p: number): boolean { return this.next() < p; }
  um<T>(lista: readonly T[]): T { return lista[Math.floor(this.next() * lista.length) % lista.length]; }
  embaralhar<T>(lista: T[]): T[] {
    for (let i = lista.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [lista[i], lista[j]] = [lista[j], lista[i]];
    }
    return lista;
  }
}

export const rnd = new Aleatorio(Date.now());

export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const suave = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
// aproximação exponencial independente do fps
export const amortecer = (atual: number, alvo: number, velocidade: number, dt: number): number =>
  lerp(atual, alvo, 1 - Math.exp(-velocidade * dt));

export function anguloDif(a: number, b: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function amortecerAngulo(atual: number, alvo: number, velocidade: number, dt: number): number {
  return atual + anguloDif(atual, alvo) * (1 - Math.exp(-velocidade * dt));
}

export function formatarHora(minutos: number): string {
  const m = Math.floor(minutos) % (24 * 60);
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function semAcento(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function esperar(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
