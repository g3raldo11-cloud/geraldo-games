import { el } from './hud';
import { formatarHora } from '../util';
import { lerSalvo } from '../jogo/salvo';

// Menu principal: chiado de TV, título de máquina de escrever e alguém meio escondido no escuro.
// Aparece logo que a página abre; o jogo carrega por trás e libera "Novo jogo" quando fica pronto.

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

export class Menu {
  private raiz = el('menu');
  private c = el<HTMLCanvasElement>('menu-chiado').getContext('2d')!;
  private quadros = Array.from({ length: 5 }, quadroDeChiado);
  private fotos = [...document.querySelectorAll<HTMLImageElement>('#menu-monstro img')];
  private itens = [...document.querySelectorAll<HTMLButtonElement>('#menu-itens button')];
  private texto = el('carregando-texto');
  private barra = el('carregando-barra');
  private frac = 0;
  private visivel = true;
  private pronto = false;
  private proxTique = 0; // quando o monstro mexe
  private voltar = 0;
  calmo = false; // "reduzir flashes": chiado fraco e lento, sem piscadas

  constructor(calmo: boolean) {
    this.definirCalmo(calmo);
    this.foto(0);
    this.itens.forEach((b) => {
      b.addEventListener('mouseenter', () => this.apontar(b));
      b.addEventListener('focus', () => this.apontar(b));
    });
    this.apontar(this.itens[0]);
    window.addEventListener('keydown', (e) => {
      if (!this.visivel || this.temFolha()) return;
      const passo = e.key === 'ArrowDown' || e.key === 's' ? 1 : e.key === 'ArrowUp' || e.key === 'w' ? -1 : 0;
      if (passo) { e.preventDefault(); this.andar(passo); }
    });
    this.atualizarSalvo();
    this.tique();
  }

  private temFolha(): boolean { return ['aviso-inicial', 'config', 'manual', 'creditos'].some((id) => !el(id).classList.contains('escondido')); }

  private apontar(b: HTMLButtonElement): void { for (const i of this.itens) i.classList.toggle('aqui', i === b); }

  private andar(passo: number): void {
    const livres = this.itens.filter((b) => !b.disabled);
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
  }

  liberar(): void {
    this.pronto = true;
    el('menu-carga').style.visibility = 'hidden';
    el<HTMLButtonElement>('mi-novo').disabled = false;
    this.atualizarSalvo();
    if (!this.temFolha()) this.apontar(this.itens[0]);
  }

  erro(texto: string): void { this.texto.textContent = texto; }

  // "Continuar" só funciona quando existe uma noite salva
  atualizarSalvo(): void {
    const s = lerSalvo();
    el<HTMLButtonElement>('mi-continuar').disabled = !s || !this.pronto;
    el('mi-hora').textContent = s ? formatarHora(s.minuto) : '';
  }

  mostrar(v: boolean): void {
    if (v === this.visivel) return;
    this.visivel = v;
    this.raiz.classList.toggle('escondido', !v);
    if (v) { this.atualizarSalvo(); this.apontar(this.itens[0]); this.tique(); }
  }
}
