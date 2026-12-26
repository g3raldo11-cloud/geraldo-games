import { el } from './hud';
import { MODOS, modoValido, type ModoJogo } from '../config';
import { formatarHora } from '../util';
import { lerSalvo } from '../jogo/salvo';

// Menu principal: chiado de TV, título de máquina de escrever e alguém meio escondido no escuro.
// Aparece logo que a página abre, com "Novo jogo" já valendo: ele troca a lista pelos modos do jogo. Se escolherem
// um antes de o jogo carregar, o pedido fica guardado e a noite começa assim que ficar pronto.

const LARG = 320, ALT = 200;

// chiado em riscos deitados, como fita velha
function quadroDeChiado(): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = LARG; cv.height = ALT;
  const c = cv.getContext('2d')!;
  const img = c.createImageData(LARG, ALT);
  const d = img.data;
  for (let y = 0; y < ALT; y++) {
    const linha = 0.55 + Math.random() * 0.45;
    for (let x = 0; x < LARG;) {
      const fim = Math.min(LARG, x + 2 + Math.floor(Math.random() * Math.random() * 26));
      const v = Math.pow(Math.random(), 2.6) * 235 * linha;
      for (; x < fim; x++) { const k = (y * LARG + x) * 4; d[k] = d[k + 1] = d[k + 2] = v; d[k + 3] = 255; }
    }
  }
  c.putImageData(img, 0, 0);
  return cv;
}

type Pedido = 'continuar' | ModoJogo;
const DOIS_CLIQUES = 350; // ms: o segundo clique de quem clica duas vezes em "Novo jogo" não escolhe o modo

export class Menu {
  private raiz = el('menu');
  private c = el<HTMLCanvasElement>('menu-chiado').getContext('2d')!;
  private quadros = Array.from({ length: 5 }, quadroDeChiado);
  private fotos = [...document.querySelectorAll<HTMLImageElement>('#menu-monstro img')];
  private itens = [...document.querySelectorAll<HTMLButtonElement>('#menu-itens button')];
  private modos = [...document.querySelectorAll<HTMLButtonElement>('#menu-modos button')];
  private nosModos = false;
  private trocouEm = -DOIS_CLIQUES;
  private texto = el('carregando-texto');
  private barra = el('carregando-barra');
  private frac = 0;
  private visivel = true;
  private pronto = false;
  private falhou = false;
  private quer: Pedido | null = null; // o que clicaram enquanto carregava
  aoJogar: (continuar: boolean, modo?: ModoJogo) => void = () => { /* o jogo liga quando fica pronto */ };
  private proxTique = 0; // quando o monstro mexe
  private voltar = 0;
  calmo = false; // "reduzir flashes": chiado fraco e lento, sem piscadas

  // "ultimo": o modo da última noite, que já vem apontado
  constructor(calmo: boolean, private ultimo: ModoJogo) {
    this.definirCalmo(calmo);
    this.foto(0);
    for (const b of [...this.itens, ...this.modos]) {
      b.addEventListener('mouseenter', () => { this.apontar(b); b.focus({ preventScroll: true }); }); // o Enter faz sempre o que está apontado
      b.addEventListener('focus', () => this.apontar(b));
    }
    this.apontar(this.itens[0]);
    window.addEventListener('keydown', (e) => {
      if (!this.visivel || this.temFolha()) return;
      if (e.key === 'Escape' && this.nosModos) { this.verModos(false); return; }
      const passo = e.key === 'ArrowDown' || e.key === 's' ? 1 : e.key === 'ArrowUp' || e.key === 'w' ? -1 : 0;
      if (passo) { e.preventDefault(); this.andar(passo); }
    });
    // estes cliques já funcionavam no próprio HTML; daqui em diante quem responde é o menu
    el('mi-novo').onclick = () => { if (this.falhou) location.reload(); else this.verModos(true); };
    el('mm-voltar').onclick = () => this.verModos(false);
    const escolhas = this.modos.filter((b) => b.dataset.modo);
    for (const b of escolhas) {
      b.onclick = () => { if (performance.now() - this.trocouEm > DOIS_CLIQUES) this.escolher(modoValido(b.dataset.modo)); };
    }
    el('mi-continuar').addEventListener('click', () => this.escolher('continuar'));
    this.atualizarSalvo();
    // clicaram antes mesmo de este código chegar
    if (!el('menu-modos').classList.contains('escondido')) { this.verModos(true); this.trocouEm = -DOIS_CLIQUES; }
    const quero = escolhas.find((b) => b.dataset.quero);
    if (quero) this.escolher(modoValido(quero.dataset.modo));
    this.tique();
  }

  // a lista principal ou, no lugar dela, os modos do jogo
  private verModos(v: boolean): void {
    if (!v && this.quer && this.quer !== 'continuar') { this.quer = null; this.mostrarEspera(); } // voltou: desistiu do que pediu
    this.nosModos = v;
    this.trocouEm = performance.now();
    el('menu-itens').classList.toggle('escondido', v);
    el('menu-modos').classList.toggle('escondido', !v);
    const b = v ? this.botao(this.ultimo) : this.itens[0];
    this.apontar(b);
    if (!this.temFolha()) b.focus({ preventScroll: true });
  }

  private botao(o: Pedido): HTMLButtonElement { return o === 'continuar' ? el<HTMLButtonElement>('mi-continuar') : this.modos.find((b) => b.dataset.modo === o)!; }

  private escolher(o: Pedido): void {
    if (this.falhou) { location.reload(); return; }
    if (this.pronto) { this.jogar(o); return; }
    this.quer = o;
    this.apontar(this.botao(o));
    this.mostrarEspera();
  }

  private jogar(o: Pedido): void {
    if (o === 'continuar') { this.aoJogar(true); return; }
    this.ultimo = o;
    this.aoJogar(false, o);
  }

  // ao lado do que foi clicado: quanto falta
  private mostrarEspera(): void {
    const falta = `carregando ${Math.round(this.frac * 100)}%`;
    for (const b of this.modos) if (b.dataset.modo) b.querySelector('small')!.textContent = b.dataset.modo === this.quer ? falta : '';
    el('mi-hora').textContent = [this.rotuloSalvo(), this.quer === 'continuar' ? falta : ''].filter(Boolean).join(' · ');
  }

  // a hora e o modo da noite guardada
  private rotuloSalvo(): string {
    const s = lerSalvo();
    return s ? `${formatarHora(s.minuto)} · ${MODOS[modoValido(s.modo)].nome}` : '';
  }

  private temFolha(): boolean { return ['aviso-inicial', 'config', 'manual', 'creditos'].some((id) => !el(id).classList.contains('escondido')); }

  private apontar(b: HTMLButtonElement): void { for (const i of [...this.itens, ...this.modos]) i.classList.toggle('aqui', i === b); }

  private andar(passo: number): void {
    const livres = (this.nosModos ? this.modos : this.itens).filter((b) => !b.disabled);
    if (!livres.length) return;
    const i = livres.findIndex((b) => b.classList.contains('aqui'));
    livres[(i + passo + livres.length) % livres.length].focus();
  }

  private foto(n: number): void { this.fotos.forEach((f, i) => f.classList.toggle('vendo', i === n)); }

  definirCalmo(v: boolean): void {
    this.calmo = v || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.raiz.classList.toggle('calmo', this.calmo);
    this.c.canvas.style.opacity = this.calmo ? '0.24' : '';
    if (this.calmo) this.foto(0);
  }

  // o chiado e as mexidas do monstro (para quando o menu some)
  private tique = (): void => {
    if (!this.visivel) return;
    const q = this.quadros[Math.floor(Math.random() * this.quadros.length)];
    const dx = Math.floor(Math.random() * LARG), dy = Math.floor(Math.random() * ALT);
    for (const x of [dx - LARG, dx]) for (const y of [dy - ALT, dy]) this.c.drawImage(q, x, y);
    const t = performance.now();
    if (!this.calmo) {
      if (t > this.proxTique) {
        // quase sempre parado; de repente vira o rosto por um instante
        this.foto(1 + Math.floor(Math.random() * (this.fotos.length - 1)));
        this.voltar = t + 60 + Math.random() * 170;
        this.proxTique = t + (Math.random() < 0.35 ? 260 : 1400 + Math.random() * 4200);
      } else if (this.voltar && t > this.voltar) { this.voltar = 0; this.foto(0); }
    }
    window.setTimeout(this.tique, this.calmo ? 180 : 48);
  };

  progresso(texto: string, frac: number): void {
    this.frac = Math.max(this.frac, Math.min(1, frac));
    this.texto.textContent = `${texto} ${Math.round(this.frac * 100)}%`;
    this.barra.style.width = `${this.frac * 100}%`;
    if (this.quer) this.mostrarEspera();
  }

  liberar(): void {
    this.pronto = true;
    this.raiz.dataset.pronto = '1';
    try { sessionStorage.removeItem('lho2_recarregou'); } catch { /* sem memória: nada a apagar */ } // abriu: ver index.html
    this.chegando(0);
    const quer = this.quer;
    this.quer = null;
    this.mostrarEspera();
    this.atualizarSalvo();
    if (!quer) return;
    // o navegador só prende o mouse logo depois de um clique; se já passou, pede outro
    if (navigator.userActivation?.isActive && !this.temFolha()) { this.jogar(quer); return; }
    const b = el<HTMLButtonElement>('menu-comecar');
    b.onclick = () => { b.classList.add('escondido'); this.jogar(quer); };
    b.classList.remove('escondido');
    if (!this.temFolha()) b.focus();
  }

  aviso(texto: string): void { this.texto.textContent = texto; }

  // já dá para jogar: a barra passa a mostrar o que ainda está chegando por trás
  chegando(frac: number): void {
    if (!this.pronto) return;
    this.texto.textContent = `já pode jogar! o resto está chegando ${Math.floor(frac * 100)}%`;
    this.barra.style.width = `${frac * 100}%`;
    el('menu-carga').style.visibility = frac < 1 ? 'visible' : 'hidden';
  }

  // não deu para carregar: diz o que houve, e clicar em "Novo jogo" tenta de novo
  erro(texto: string): void {
    this.falhou = true;
    this.quer = null;
    this.mostrarEspera();
    if (this.nosModos) this.verModos(false);
    this.aviso(texto);
    el('menu-carga').classList.add('erro');
    el('menu-carga').style.visibility = 'visible';
  }

  // "Continuar" só funciona quando existe uma noite salva
  atualizarSalvo(): void {
    el<HTMLButtonElement>('mi-continuar').disabled = !lerSalvo();
    el('mi-hora').textContent = this.rotuloSalvo();
  }

  mostrar(v: boolean): void {
    if (v === this.visivel) return;
    this.visivel = v;
    this.raiz.classList.toggle('escondido', !v);
    if (v) { this.atualizarSalvo(); this.verModos(false); this.tique(); }
  }
}
