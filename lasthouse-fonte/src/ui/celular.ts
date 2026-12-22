// O celular do Pablo (ligações do CAVALO) e o QTE de empurrar a cabeça de volta para a privada.
// Os botões de atender e recusar trocam de lugar: ← aperta o da esquerda, → o da direita.

export type Lado = 'esq' | 'dir';

function div(classe: string, pai?: HTMLElement, texto = ''): HTMLDivElement {
  const d = document.createElement('div');
  d.className = classe;
  if (texto) d.textContent = texto;
  pai?.appendChild(d);
  return d;
}

const ICONE_FONE = '<svg viewBox="0 0 24 24" width="30" height="30"><path fill="#fff" d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1L6.6 10.8z"/></svg>';

export class Celular {
  private raiz = div('celular escondido');
  private tela = div('cel-tela', this.raiz);
  private horaEl = div('cel-hora', this.tela, '00:00');
  private nomeEl: HTMLDivElement;
  private statusEl: HTMLDivElement;
  private botoes: Record<Lado, HTMLDivElement>;
  private avisoEl = div('cel-aviso escondido');
  private tAviso = 0;
  ladoAtender: Lado = 'esq';
  aberto = false;

  constructor() {
    div('cel-foto', this.tela, '🐴');
    this.nomeEl = div('cel-nome', this.tela, 'CAVALO');
    this.statusEl = div('cel-status', this.tela, 'chamando…');
    const linha = div('cel-botoes', this.tela);
    this.botoes = { esq: div('cel-b', linha), dir: div('cel-b', linha) };
    document.getElementById('hud')!.append(this.raiz, this.avisoEl);
    this.pintar();
  }

  private pintar(): void {
    for (const lado of ['esq', 'dir'] as Lado[]) {
      const atende = lado === this.ladoAtender;
      const b = this.botoes[lado];
      b.className = `cel-b ${atende ? 'atender' : 'recusar'}`;
      b.innerHTML = `<span class="cel-bola">${ICONE_FONE}</span><span class="cel-rot">${atende ? 'Atender' : 'Recusar'}</span><kbd>${lado === 'esq' ? '←' : '→'}</kbd>`;
    }
  }

  tocar(nome: string, hora: string, ladoAtender: Lado): void {
    this.ladoAtender = ladoAtender;
    this.nomeEl.textContent = nome;
    this.horaEl.textContent = hora;
    this.statusEl.textContent = 'chamando…';
    this.raiz.classList.remove('escondido', 'em-chamada', 'glitch');
    this.raiz.classList.add('tocando');
    this.aberto = true;
    this.pintar();
  }

  // os botões trocam de lugar no meio da ligação (com um tremor na tela)
  trocar(): void {
    this.ladoAtender = this.ladoAtender === 'esq' ? 'dir' : 'esq';
    this.raiz.classList.remove('glitch');
    void this.raiz.offsetWidth;
    this.raiz.classList.add('glitch');
    this.pintar();
  }

  emChamada(): void {
    this.statusEl.textContent = '00:01';
    this.raiz.classList.remove('tocando');
    this.raiz.classList.add('em-chamada');
  }

  fechar(): void {
    this.raiz.classList.add('escondido');
    this.raiz.classList.remove('tocando', 'em-chamada', 'glitch');
    this.aberto = false;
  }

  aviso(texto: string, duracao = 2.6): void {
    this.avisoEl.textContent = texto;
    this.avisoEl.classList.remove('escondido');
    this.tAviso = duracao;
  }

  atualizar(dt: number): void {
    if (this.tAviso > 0) {
      this.tAviso -= dt;
      if (this.tAviso <= 0) this.avisoEl.classList.add('escondido');
    }
  }
}

// QTE: a tecla no meio da tela, com um anel que fecha (o tempo para apertar)
export class Qte {
  private raiz = div('qte escondido');
  private rotulo = div('qte-rotulo', this.raiz, 'EMPURRE DE VOLTA!');
  private anel = div('qte-anel', this.raiz);
  private teclaEl = div('qte-tecla', this.anel);
  private contaEl = div('qte-conta', this.raiz);

  constructor() { document.getElementById('hud')!.appendChild(this.raiz); }

  mostrar(tecla: string, frac: number, n: number, total: number): void {
    this.raiz.classList.remove('escondido');
    this.teclaEl.textContent = tecla.toUpperCase();
    const graus = Math.max(0, Math.min(1, frac)) * 360;
    this.anel.style.background = `conic-gradient(${frac < 0.3 ? '#ff4d3d' : '#ffd166'} ${graus}deg, rgba(255,255,255,0.12) ${graus}deg)`;
    this.contaEl.textContent = `${n} / ${total}`;
  }

  acertou(): void { this.raiz.classList.remove('acerto'); void this.raiz.offsetWidth; this.raiz.classList.add('acerto'); }
  errou(): void { this.raiz.classList.add('erro'); }
  rotuloTexto(t: string): void { this.rotulo.textContent = t; }
  esconder(): void { this.raiz.classList.add('escondido'); this.raiz.classList.remove('erro', 'acerto'); }
}
