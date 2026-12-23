// O que chega com o jogo já aberto: o resto dos móveis, as texturas grandes, as vozes e os monstros.
// Cada coisa é baixada na ordem da fila, montada escondida, preparada na placa e só então aparece. Vai uma
// por vez, sempre a mais importante das que já chegaram. Um arquivo que falha não para o jogo: quem depende
// dele só não entra em cena.

// quem precisa de mais do que o próprio corpo (a fuga do Neex é na floresta)
const PRECISA: Record<string, string[]> = { neex: ['neex', 'floresta'] };

interface Chegada { nivel: number; abrir: () => unknown; aberta?: Promise<unknown>; encaixar: (x: unknown) => Promise<void> | void; fim: (e?: unknown) => void }

export class Chegadas {
  private falta = new Map<string, number>();
  private falhou = new Set<string>();
  private total = 0;
  private feitas = 0;
  private naPorta: Chegada[] = [];
  private aberto = false;
  private avisarTudo!: () => void;
  readonly tudo = new Promise<void>((r) => { this.avisarTudo = r; });
  aoAndar: (fracao: number) => void = () => { /* o menu liga */ };
  // tem alguma coisa sendo montada agora (e não só baixando)?
  ocupado = false;

  // "inicio": nada disto mexe na cena antes de o jogo abrir
  constructor(inicio: Promise<void>) { void inicio.then(() => { this.aberto = true; void this.andar(); }); }

  // "nivel" menor entra primeiro (ver NIVEL em recursos.ts). "abrir" lê o arquivo (demora, mas quase não
  // pesa na tela) e "encaixar" põe na cena
  esperar<T>(grupo: string, nivel: number, vem: Promise<T>, encaixar: (x: T) => Promise<void> | void): void;
  esperar<T, U>(grupo: string, nivel: number, vem: Promise<T>, encaixar: (x: U) => Promise<void> | void, abrir: (x: T) => Promise<U>): void;
  esperar(grupo: string, nivel: number, vem: Promise<unknown>, encaixar: (x: never) => Promise<void> | void, abrir?: (x: never) => Promise<unknown>): void {
    this.falta.set(grupo, (this.falta.get(grupo) ?? 0) + 1);
    this.total++;
    const fim = (e?: unknown): void => {
      if (e !== undefined) { console.warn('não chegou:', grupo, e); this.falhou.add(grupo); }
      this.falta.set(grupo, this.falta.get(grupo)! - 1);
      this.feitas++;
      this.aoAndar(this.feitas / this.total);
      if (this.completo) this.avisarTudo();
    };
    vem.then((x) => {
      this.naPorta.push({ nivel, abrir: () => (abrir ? abrir(x as never) : x), encaixar: encaixar as (x: unknown) => Promise<void> | void, fim });
      void this.andar();
    }, (e: unknown) => fim(e ?? 'erro'));
  }

  private async andar(): Promise<void> {
    if (!this.aberto || this.ocupado) return;
    this.ocupado = true;
    const ler = (c: Chegada): Promise<unknown> => {
      c.aberta ??= Promise.resolve().then(c.abrir);
      c.aberta.catch(() => { /* aparece na vez dela */ });
      return c.aberta;
    };
    while (this.naPorta.length) {
      this.naPorta.sort((a, b) => a.nivel - b.nivel);
      const c = this.naPorta.shift()!;
      const lida = ler(c);
      if (this.naPorta.length) void ler(this.naPorta[0]); // enquanto esta entra, a próxima já vai sendo lida
      try { await c.encaixar(await lida); c.fim(); } catch (e) { c.fim(e ?? 'erro'); }
    }
    this.ocupado = false;
  }

  get completo(): boolean { return this.feitas === this.total; }

  // tudo de que "quem" precisa para entrar em cena já está na casa?
  chegou(quem: string): boolean {
    return !this.falhou.has(quem) && (PRECISA[quem] ?? [quem]).every((g) => !this.falta.get(g));
  }
}
