// HUD: mira, dica, legendas, hora, status do remédio, avisos, flash e painel do modo teste.

const $ = (id: string): HTMLElement => document.getElementById(id)!;

export class Hud {
  private raiz = $('hud');
  private mira = $('mira');
  private dicaEl = $('dica');
  private legendaEl = $('legenda');
  private horaEl = $('hora-toast');
  private remedioEl = $('remedio-status');
  private avisoEl = $('aviso-toast');
  private testeEl = $('teste-info');
  private flashEl = $('flash');
  private legendaAte = 0;
  private horaAte = 0;
  private avisoAte = 0;
  private flashV = 0;
  legendasLigadas = true;
  reduzirFlashes = false;
  private tempo = 0;

  mostrar(v: boolean): void { this.raiz.classList.toggle('escondido', !v); }

  dica(texto: string | null, ativa = false): void {
    this.dicaEl.textContent = texto ?? '';
    this.mira.classList.toggle('ativa', ativa);
  }

  esconderMira(v: boolean): void { this.mira.classList.toggle('oculta', v); }

  legenda(quem: string, texto: string, duracao: number, classe = ''): void {
    if (!this.legendasLigadas) return;
    this.legendaEl.innerHTML = '';
    const q = document.createElement('span');
    q.className = `quem ${classe}`;
    q.textContent = `${quem}: `;
    const t = document.createElement('span');
    t.textContent = texto;
    this.legendaEl.append(q, t);
    this.legendaAte = this.tempo + Math.max(1.6, duracao + 0.4);
  }

  limparLegenda(): void { this.legendaEl.innerHTML = ''; this.legendaAte = 0; }

  hora(texto: string): void {
    this.horaEl.textContent = texto;
    this.horaEl.classList.add('visivel');
    this.horaAte = this.tempo + 3.5;
  }

  aviso(texto: string, duracao = 3): void {
    this.avisoEl.textContent = texto;
    this.avisoEl.classList.add('visivel');
    this.avisoAte = this.tempo + duracao;
  }

  remedio(texto: string): void { this.remedioEl.textContent = texto; }

  teste(texto: string | null): void {
    this.testeEl.classList.toggle('escondido', texto === null);
    if (texto !== null) this.testeEl.textContent = texto;
  }

  // flash branco (susto). Com "reduzir flashes", vira um escurecimento rápido.
  flash(forca = 1): void { this.flashV = Math.max(this.flashV, forca); }

  atualizar(dt: number): void {
    this.tempo += dt;
    if (this.legendaAte && this.tempo > this.legendaAte) this.limparLegenda();
    if (this.horaAte && this.tempo > this.horaAte) { this.horaEl.classList.remove('visivel'); this.horaAte = 0; }
    if (this.avisoAte && this.tempo > this.avisoAte) { this.avisoEl.classList.remove('visivel'); this.avisoAte = 0; }
    this.flashV = Math.max(0, this.flashV - dt * 2.2);
    if (this.reduzirFlashes) {
      this.flashEl.style.background = '#000';
      this.flashEl.style.opacity = String(this.flashV * 0.5);
    } else {
      this.flashEl.style.background = '#fff';
      this.flashEl.style.opacity = String(this.flashV * 0.9);
    }
  }
}

export function painel(id: string, visivel: boolean): void {
  $(id).classList.toggle('escondido', !visivel);
}

export function el<T extends HTMLElement = HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}
