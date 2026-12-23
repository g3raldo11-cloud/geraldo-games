import { Aleatorio } from '../util';

// Os minijogos da Stef no PC ("joga_comigo.exe"). O jogador precisa vencer 3 enquanto ela insiste e atrapalha.
// Tudo é desenhado no canvas da tela do PC (1280x720). "rostos" são os lugares onde a imagem dela aparece:
// cursor em cima = olhando para ela (enche a barra OLHAR).

export interface Ret { x: number; y: number; w: number; h: number }
export const dentroDe = (r: Ret, x: number, y: number): boolean => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

const W = 1280, H = 720, BARRA = 40;
const UI = '"Segoe UI", Roboto, Arial, sans-serif';

export interface Foto { img: HTMLCanvasElement; stef: boolean }
export interface Ctx {
  cursor: { x: number; y: number };
  rosto: HTMLCanvasElement | null;
  fotos: Foto[];
  r: Aleatorio;
  som: (id: string, volume?: number, taxa?: number) => void;
}

export type Resultado = 'jogando' | 'venceu' | 'perdeu';

export abstract class MiniJogo {
  abstract readonly nome: string;
  abstract readonly titulo: string;
  abstract readonly duracao: number;
  resultado: Resultado = 'jogando';
  rostos: Ret[] = [];
  cursorProprio = false;
  tela = false; // usa a tela inteira (não só a janela)
  usaLetras = false; // joga com o teclado: o F é do jogo e não sai do PC
  abstract iniciar(cx: Ctx, area: Ret): void;
  abstract atualizar(dt: number, cx: Ctx, t: number): void;
  abstract desenhar(c: CanvasRenderingContext2D, cx: Ctx, t: number): void;
  clicar(_x: number, _y: number, _cx: Ctx): void { /* nada */ }
  tecla(_k: string, _cx: Ctx): boolean { return false; }
  mexeuMouse(_dx: number, _dy: number): void { /* nada */ }
  // o tempo acabou sem decidir
  tempoAcabou(): Resultado { return 'perdeu'; }
  // texto curto do progresso (canto da janela)
  progresso(): string { return ''; }
}

// ---------- desenho ----------
// rosto da Stef (retrato renderizado; sem ele, um desenho simples)
export function desenharRosto(c: CanvasRenderingContext2D, rosto: HTMLCanvasElement | null, x: number, y: number, w: number, h: number, alfa = 1): void {
  c.save();
  c.globalAlpha = alfa;
  if (rosto) {
    const s = Math.max(w / rosto.width, h / rosto.height);
    const sw = w / s, sh = h / s;
    c.drawImage(rosto, (rosto.width - sw) / 2, (rosto.height - sh) / 2, sw, sh, x, y, w, h);
  } else {
    c.fillStyle = '#050506';
    c.fillRect(x, y, w, h);
    const cx = x + w / 2, cy = y + h * 0.52, rx = w * 0.26, ry = h * 0.36;
    c.fillStyle = '#d8d2cc';
    c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#0b0b0d';
    c.beginPath(); c.ellipse(cx, cy - ry * 0.55, rx * 1.15, ry * 0.6, 0, Math.PI, 0); c.fill();
    c.fillRect(cx - rx * 1.15, cy - ry * 0.55, rx * 0.32, ry * 1.6);
    c.fillRect(cx + rx * 0.83, cy - ry * 0.55, rx * 0.32, ry * 1.6);
    c.beginPath(); c.ellipse(cx - rx * 0.38, cy - ry * 0.05, rx * 0.17, ry * 0.11, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(cx + rx * 0.38, cy - ry * 0.05, rx * 0.17, ry * 0.11, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#4a1d1d'; c.lineWidth = Math.max(1, w * 0.012);
    c.beginPath(); c.arc(cx, cy + ry * 0.35, rx * 0.35, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
  }
  // grão de webcam
  c.globalAlpha = alfa * 0.12;
  c.fillStyle = '#fff';
  for (let i = 0; i < (w * h) / 900; i++) c.fillRect(x + Math.random() * w, y + Math.random() * h, 1.5, 1.5);
  c.restore();
}

// mão pálida de dedos compridos, apontando para "ang"
function desenharMao(c: CanvasRenderingContext2D, x: number, y: number, ang: number, s: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  c.scale(s, s);
  c.shadowColor = 'rgba(0,0,0,0.6)';
  c.shadowBlur = 18;
  c.fillStyle = '#d9d0c6';
  c.beginPath(); c.ellipse(0, 0, 46, 38, 0, 0, Math.PI * 2); c.fill();
  c.shadowBlur = 0;
  const dedos: [number, number, number][] = [[-30, 92, -0.18], [-10, 104, -0.05], [12, 100, 0.06], [32, 82, 0.2]];
  for (const [dx, comp, a] of dedos) {
    c.save();
    c.translate(dx, -20);
    c.rotate(a);
    c.fillStyle = '#d4cabf';
    c.beginPath(); c.roundRect(-8, -comp, 16, comp, 8); c.fill();
    c.fillStyle = '#5b4b4b';
    c.beginPath(); c.roundRect(-6, -comp + 2, 12, 14, 5); c.fill();
    c.restore();
  }
  c.save();
  c.translate(40, 12); c.rotate(0.9);
  c.fillStyle = '#d4cabf';
  c.beginPath(); c.roundRect(-8, -58, 16, 58, 8); c.fill();
  c.restore();
  c.restore();
}

// seta do mouse (igual à do monitor)
export function desenharSeta(c: CanvasRenderingContext2D, x: number, y: number): void {
  c.save();
  c.translate(x, y);
  c.beginPath();
  c.moveTo(1, 1); c.lineTo(1, 23); c.lineTo(7, 17); c.lineTo(11, 27); c.lineTo(15, 25); c.lineTo(11, 16); c.lineTo(19, 16); c.closePath();
  c.fillStyle = '#fff'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = '#000'; c.stroke();
  c.restore();
}

function botaoTexto(c: CanvasRenderingContext2D, r: Ret, texto: string, cor: string, sob: boolean): void {
  c.fillStyle = sob ? '#3d7bff' : cor;
  c.beginPath(); c.roundRect(r.x, r.y, r.w, r.h, 6); c.fill();
  c.fillStyle = '#fff';
  c.font = `bold 17px ${UI}`;
  c.textAlign = 'center';
  c.fillText(texto, r.x + r.w / 2, r.y + r.h / 2 + 6);
  c.textAlign = 'left';
}

// ---------- 1. digitar com as mãos dela na frente ----------
const FRASES = ['eu nao vou olhar pra ela', 'a live continua ate as seis', 'ninguem entra nesse quarto', 'so mais um pouco b3nny', 'fica tudo bem no final', 'eu nao estou sozinho'];

class Digitar extends MiniJogo {
  readonly nome = 'digitar';
  readonly titulo = 'Digite a frase';
  readonly duracao = 22;
  usaLetras = true;
  private frase = '';
  private i = 0;
  private erroT = 0;
  private area!: Ret;
  private fase = 0;
  iniciar(cx: Ctx, area: Ret): void { this.area = area; this.frase = cx.r.um(FRASES); this.fase = cx.r.entre(0, 6); }
  atualizar(dt: number, _cx: Ctx, t: number): void {
    this.erroT = Math.max(0, this.erroT - dt);
    const a = this.area;
    const v = 0.9 + (this.i / this.frase.length) * 1.4;
    const yLinha = a.y + a.h * 0.42;
    this.rostos = [0, 1].map((k) => {
      const ph = t * v + this.fase + k * 2.4;
      const x = a.x + a.w / 2 + Math.sin(ph) * a.w * 0.36 + (k ? 60 : -60);
      const y = yLinha + Math.sin(ph * 1.7 + k) * 26 + 18;
      return { x: x - 70, y: y - 120, w: 140, h: 170 };
    });
  }
  desenhar(c: CanvasRenderingContext2D, _cx: Ctx, t: number): void {
    const a = this.area;
    c.fillStyle = '#0f1218';
    c.fillRect(a.x, a.y + a.h * 0.25, a.w, a.h * 0.32);
    c.font = `30px Consolas, "Courier New", monospace`;
    const larg = c.measureText('m').width;
    const total = larg * this.frase.length;
    const x0 = a.x + (a.w - total) / 2, y = a.y + a.h * 0.42 + 10;
    for (let k = 0; k < this.frase.length; k++) {
      const ch = this.frase[k];
      c.fillStyle = k < this.i ? '#4cd07d' : k === this.i ? (this.erroT > 0 ? '#ff5a5a' : '#ffffff') : '#c9ced8';
      c.fillText(ch === ' ' ? '·' : ch, x0 + k * larg, y);
      if (k === this.i && Math.sin(t * 9) > -0.3) { c.fillStyle = '#ffd24a'; c.fillRect(x0 + k * larg, y + 8, larg - 2, 3); }
    }
    c.font = `15px ${UI}`;
    c.fillStyle = '#8b93a3';
    c.fillText('Digite no teclado. Errar não apaga nada.', a.x + 16, a.y + a.h - 18);
    this.rostos.forEach((r, k) => desenharMao(c, r.x + 70, r.y + 120, (k ? 0.35 : -0.35) + Math.sin(t * 2 + k) * 0.15, 0.95));
  }
  tecla(k: string, cx: Ctx): boolean {
    if (k.length !== 1) return k === 'backspace' || k === 'enter';
    if (k === this.frase[this.i]) {
      this.i++;
      cx.som('tecla', 0.5, cx.r.entre(0.9, 1.15));
      if (this.i >= this.frase.length) this.resultado = 'venceu';
    } else { this.erroT = 0.35; cx.som('erro', 0.35); }
    return true;
  }
  progresso(): string { return `${this.i}/${this.frase.length}`; }
}

// ---------- 2. fechar os pop-ups com o rosto dela ----------
interface Popup { x: number; y: number; w: number; h: number; titulo: string; t: number }
const TITULOS_POPUP = ['STEF ❤', 'olha aqui', 'me responde', 'B3NNY??', 'amigos?', 'tô aqui', 'por que vc n me olha'];

class Popups extends MiniJogo {
  readonly nome = 'popups';
  readonly titulo = 'Feche as janelas antes que encham a tela';
  readonly duracao = 16;
  tela = true;
  private lista: Popup[] = [];
  private prox = 0.4;
  private tTotal = 0;
  iniciar(): void { this.lista = []; this.prox = 0.3; this.tTotal = 0; }
  private xis(p: Popup): Ret { return { x: p.x + p.w - 34, y: p.y + 2, w: 32, h: 26 }; }
  private abrir(cx: Ctx): void {
    const w = cx.r.entre(200, 250), h = w * 0.78;
    this.lista.push({ x: cx.r.entre(10, W - w - 10), y: cx.r.entre(10, H - BARRA - h - 10), w, h, titulo: cx.r.um(TITULOS_POPUP), t: 0 });
    cx.som('notificacao', 0.35, cx.r.entre(0.8, 1.2));
  }
  atualizar(dt: number, cx: Ctx, t: number): void {
    this.tTotal = t;
    this.prox -= dt;
    if (this.prox <= 0) { this.prox = Math.max(0.42, 1.15 - t * 0.055) * cx.r.entre(0.7, 1.2); this.abrir(cx); }
    for (const p of this.lista) p.t += dt;
    if (this.lista.length >= 9) this.resultado = 'perdeu';
    this.rostos = this.lista.map((p) => ({ x: p.x + 8, y: p.y + 32, w: p.w - 16, h: p.h - 40 }));
  }
  desenhar(c: CanvasRenderingContext2D, cx: Ctx): void {
    for (const p of this.lista) {
      const e = Math.min(1, p.t / 0.12);
      c.save();
      c.translate(p.x + p.w / 2, p.y + p.h / 2);
      c.scale(0.8 + 0.2 * e, 0.8 + 0.2 * e);
      c.translate(-p.w / 2, -p.h / 2);
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(5, 6, p.w, p.h);
      c.fillStyle = '#e9e4ee'; c.fillRect(0, 0, p.w, p.h);
      c.fillStyle = '#c64a8a'; c.fillRect(0, 0, p.w, 30);
      c.fillStyle = '#fff'; c.font = `bold 13px ${UI}`; c.fillText(p.titulo, 10, 20);
      c.fillStyle = '#7d1f4f'; c.fillRect(p.w - 34, 2, 32, 26);
      c.strokeStyle = '#fff'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(p.w - 25, 9); c.lineTo(p.w - 11, 23); c.moveTo(p.w - 11, 9); c.lineTo(p.w - 25, 23); c.stroke();
      desenharRosto(c, cx.rosto, 8, 32, p.w - 16, p.h - 40);
      c.restore();
    }
    c.font = `bold 22px ${UI}`;
    c.fillStyle = this.lista.length >= 6 ? '#ff5a5a' : '#ffffff';
    c.fillText(`janelas abertas: ${this.lista.length}/9`, 24, H - BARRA - 16);
  }
  clicar(x: number, y: number, cx: Ctx): void {
    for (let i = this.lista.length - 1; i >= 0; i--) {
      const p = this.lista[i];
      if (dentroDe(this.xis(p), x, y)) { this.lista.splice(i, 1); cx.som('tique', 0.5, 1.6); return; }
      if (dentroDe(p, x, y)) {
        // clicou no rosto dela: ela gosta. abre mais duas.
        this.abrir(cx); this.abrir(cx);
        return;
      }
    }
  }
  tempoAcabou(): Resultado { return 'venceu'; }
  progresso(): string { return `${Math.max(0, Math.ceil(this.duracao - this.tTotal))} s`; }
}

// ---------- 3. manter o mouse num ponto que foge ----------
class Ponto extends MiniJogo {
  readonly nome = 'ponto';
  readonly titulo = 'Segure o mouse dentro do círculo';
  readonly duracao = 16;
  private area!: Ret;
  private p = { x: 0, y: 0 };
  private v = { x: 0, y: 0 };
  private dentroT = 0;
  private readonly meta = 6;
  private raio = 36;
  private canto = { x: 0, y: 0 };
  private dentroAgora = false;
  iniciar(cx: Ctx, area: Ret): void {
    this.area = area;
    this.p = { x: area.x + area.w / 2, y: area.y + area.h / 2 };
    this.v = { x: cx.r.entre(-60, 60), y: cx.r.entre(-60, 60) };
    this.dentroT = 0;
    const cantoX = cx.r.chance(0.5) ? area.x + 10 : area.x + area.w - 150;
    const cantoY = cx.r.chance(0.5) ? area.y + 10 : area.y + area.h - 150;
    this.canto = { x: cantoX, y: cantoY };
    this.rostos = [{ x: cantoX, y: cantoY, w: 140, h: 140 }];
  }
  atualizar(dt: number, cx: Ctx, t: number): void {
    const a = this.area;
    const dx = cx.cursor.x - this.p.x, dy = cx.cursor.y - this.p.y;
    const d = Math.hypot(dx, dy);
    this.dentroAgora = d < this.raio;
    if (this.dentroAgora) {
      this.dentroT += dt;
      // foge do cursor
      const k = (70 + t * 9) / Math.max(1, d);
      this.v.x -= dx * k * dt * 4; this.v.y -= dy * k * dt * 4;
    }
    // às vezes ele corre para perto do rosto dela
    const atrai = Math.sin(t * 0.8) > 0.55 ? 1 : 0;
    this.v.x += ((this.canto.x + 70 - this.p.x) * 0.6 * atrai + (cx.r.next() - 0.5) * 260) * dt;
    this.v.y += ((this.canto.y + 70 - this.p.y) * 0.6 * atrai + (cx.r.next() - 0.5) * 260) * dt;
    const vmax = 150 + t * 12;
    const vm = Math.hypot(this.v.x, this.v.y);
    if (vm > vmax) { this.v.x *= vmax / vm; this.v.y *= vmax / vm; }
    this.p.x += this.v.x * dt; this.p.y += this.v.y * dt;
    if (this.p.x < a.x + this.raio || this.p.x > a.x + a.w - this.raio) { this.v.x *= -1; this.p.x = Math.min(a.x + a.w - this.raio, Math.max(a.x + this.raio, this.p.x)); }
    if (this.p.y < a.y + this.raio || this.p.y > a.y + a.h - this.raio) { this.v.y *= -1; this.p.y = Math.min(a.y + a.h - this.raio, Math.max(a.y + this.raio, this.p.y)); }
    if (this.dentroT >= this.meta) this.resultado = 'venceu';
  }
  desenhar(c: CanvasRenderingContext2D, cx: Ctx, t: number): void {
    const r = this.rostos[0];
    desenharRosto(c, cx.rosto, r.x, r.y, r.w, r.h, 0.55 + 0.25 * Math.sin(t * 3));
    c.beginPath(); c.arc(this.p.x, this.p.y, this.raio, 0, Math.PI * 2);
    c.fillStyle = this.dentroAgora ? 'rgba(76,208,125,0.35)' : 'rgba(255,210,74,0.2)';
    c.fill();
    c.lineWidth = 3; c.strokeStyle = this.dentroAgora ? '#4cd07d' : '#ffd24a'; c.stroke();
    c.beginPath(); c.arc(this.p.x, this.p.y, 4, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill();
    const a = this.area;
    c.fillStyle = '#2a2f3a'; c.fillRect(a.x + 16, a.y + a.h - 26, a.w - 32, 12);
    c.fillStyle = '#4cd07d'; c.fillRect(a.x + 16, a.y + a.h - 26, (a.w - 32) * Math.min(1, this.dentroT / this.meta), 12);
  }
  progresso(): string { return `${this.dentroT.toFixed(1)} / ${this.meta} s`; }
}

// ---------- 4. captcha: clique nas fotos sem a Stef ----------
class Captcha extends MiniJogo {
  readonly nome = 'captcha';
  readonly titulo = 'Selecione todas as imagens SEM a Stef';
  readonly duracao = 24;
  private grade: { r: Ret; foto: Foto; marcada: boolean }[] = [];
  private verificar: Ret = { x: 0, y: 0, w: 0, h: 0 };
  iniciar(cx: Ctx, area: Ret): void {
    // sempre de 3 a 5 fotos com ela (nunca todas, nunca nenhuma)
    const com = cx.r.embaralhar(cx.fotos.filter((f) => f.stef));
    const sem = cx.r.embaralhar(cx.fotos.filter((f) => !f.stef));
    let k = Math.min(com.length, cx.r.inteiro(3, 5));
    if (sem.length < 9 - k) k = 9 - sem.length;
    const fotos = cx.r.embaralhar([...com.slice(0, k), ...sem.slice(0, 9 - k)]);
    const fw = 158, fh = 112, g = 8;
    const x0 = area.x + (area.w - (fw * 3 + g * 2)) / 2, y0 = area.y + 18;
    this.grade = fotos.map((foto, i) => ({ r: { x: x0 + (i % 3) * (fw + g), y: y0 + Math.floor(i / 3) * (fh + g), w: fw, h: fh }, foto, marcada: false }));
    this.verificar = { x: area.x + area.w / 2 - 80, y: y0 + 3 * (fh + g) + 10, w: 160, h: 42 };
    this.rostos = this.grade.filter((q) => q.foto.stef).map((q) => q.r);
  }
  atualizar(): void { /* espera o clique */ }
  desenhar(c: CanvasRenderingContext2D, cx: Ctx): void {
    for (const q of this.grade) {
      c.drawImage(q.foto.img, q.r.x, q.r.y, q.r.w, q.r.h);
      if (q.marcada) {
        c.lineWidth = 5; c.strokeStyle = '#3d7bff'; c.strokeRect(q.r.x + 2, q.r.y + 2, q.r.w - 4, q.r.h - 4);
        c.fillStyle = '#3d7bff'; c.beginPath(); c.arc(q.r.x + 16, q.r.y + 16, 12, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#fff'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(q.r.x + 10, q.r.y + 16); c.lineTo(q.r.x + 15, q.r.y + 21); c.lineTo(q.r.x + 23, q.r.y + 11); c.stroke();
      }
    }
    botaoTexto(c, this.verificar, 'VERIFICAR', '#2f6fe4', dentroDe(this.verificar, cx.cursor.x, cx.cursor.y));
  }
  clicar(x: number, y: number, cx: Ctx): void {
    for (const q of this.grade) if (dentroDe(q.r, x, y)) { q.marcada = !q.marcada; cx.som('tique', 0.4, 1.4); return; }
    if (dentroDe(this.verificar, x, y)) {
      const certo = this.grade.every((q) => q.marcada === !q.foto.stef);
      this.resultado = certo ? 'venceu' : 'perdeu';
    }
  }
  progresso(): string { return `${this.grade.filter((q) => q.marcada).length} marcadas`; }
}

// ---------- 5. teclas no ritmo enquanto ela cantarola fora do tempo ----------
const PISTAS = ['d', 'f', 'j', 'k'];
class Ritmo extends MiniJogo {
  readonly nome = 'ritmo';
  readonly titulo = 'Aperte D F J K no ritmo';
  readonly duracao = 17;
  usaLetras = true;
  private area!: Ret;
  private notas: { t: number; pista: number; feita: boolean; errou: boolean }[] = [];
  private acertos = 0;
  private erros = 0;
  private agora = 0;
  private proxBatida = 0;
  private brilho = [0, 0, 0, 0];
  private readonly batida = 0.6; // 100 bpm
  private readonly inicio = 2.2;
  iniciar(cx: Ctx, area: Ret): void {
    this.area = area;
    this.notas = [];
    for (let b = 0; b < 22; b++) {
      if (b > 3 && cx.r.chance(0.18)) continue;
      this.notas.push({ t: this.inicio + b * this.batida * (b > 12 && cx.r.chance(0.3) ? 0.5 : 1) + (b > 12 ? 0 : 0), pista: cx.r.inteiro(0, 3), feita: false, errou: false });
    }
    this.notas.sort((a, b) => a.t - b.t);
    this.acertos = 0; this.erros = 0; this.proxBatida = this.inicio - this.batida * 4;
    // o rosto dela já existe antes do primeiro quadro (a tela pode ser desenhada antes de atualizar)
    this.rostos = [{ x: area.x + area.w - 150, y: area.y + 40, w: 130, h: 150 }];
    cx.som('cantarola', 0.7, 1);
  }
  private get meta(): number { return Math.ceil(this.notas.length * 0.7); }
  atualizar(dt: number, cx: Ctx, t: number): void {
    this.agora = t;
    for (let i = 0; i < 4; i++) this.brilho[i] = Math.max(0, this.brilho[i] - dt * 5);
    // metrônomo no tempo certo (ela cantarola em outro tempo)
    if (t >= this.proxBatida && this.proxBatida < this.inicio + 22 * this.batida) { cx.som('tique', 0.28, 1.0); this.proxBatida += this.batida; }
    for (const n of this.notas) if (!n.feita && !n.errou && t > n.t + 0.16) { n.errou = true; this.erros++; }
    if (this.acertos >= this.meta) this.resultado = 'venceu';
    else if (this.erros > this.notas.length - this.meta) this.resultado = 'perdeu';
    const a = this.area;
    this.rostos = [{ x: a.x + a.w - 150, y: a.y + 40 + Math.sin(t * 1.3) * 30, w: 130, h: 150 }];
  }
  desenhar(c: CanvasRenderingContext2D, cx: Ctx): void {
    const a = this.area;
    const lx = a.x + 40, lw = 74, yAlvo = a.y + a.h - 70, vel = 230;
    for (let i = 0; i < 4; i++) {
      c.fillStyle = i % 2 ? '#141821' : '#181c26';
      c.fillRect(lx + i * lw, a.y + 6, lw - 4, a.h - 12);
      c.fillStyle = `rgba(255,210,74,${0.15 + this.brilho[i] * 0.6})`;
      c.fillRect(lx + i * lw, yAlvo - 16, lw - 4, 32);
      c.fillStyle = '#e6e9ef'; c.font = `bold 20px ${UI}`; c.textAlign = 'center';
      c.fillText(PISTAS[i].toUpperCase(), lx + i * lw + (lw - 4) / 2, a.y + a.h - 20);
      c.textAlign = 'left';
    }
    for (const n of this.notas) {
      if (n.feita) continue;
      const y = yAlvo - (n.t - this.agora) * vel;
      if (y < a.y - 20 || y > a.y + a.h) continue;
      c.fillStyle = n.errou ? '#6b2a2a' : '#6aa0ff';
      c.beginPath(); c.roundRect(lx + n.pista * lw + 6, y - 11, lw - 16, 22, 8); c.fill();
    }
    const r = this.rostos[0];
    desenharRosto(c, cx.rosto, r.x, r.y, r.w, r.h, 0.8);
    c.fillStyle = '#c9ced8'; c.font = `italic 15px ${UI}`;
    c.fillText('♪ hmm hm hmmm ♪', r.x, r.y + r.h + 22);
  }
  tecla(k: string, cx: Ctx): boolean {
    const pista = PISTAS.indexOf(k);
    if (pista < 0) return k.length === 1;
    this.brilho[pista] = 1;
    let melhor: (typeof this.notas)[number] | null = null;
    for (const n of this.notas) if (!n.feita && !n.errou && n.pista === pista && Math.abs(n.t - this.agora) < 0.16) { melhor = n; break; }
    if (melhor) { melhor.feita = true; this.acertos++; cx.som('tecla', 0.6, 1.2); }
    else { this.erros++; cx.som('erro', 0.25, 1.3); }
    return true;
  }
  tempoAcabou(): Resultado { return this.acertos >= this.meta ? 'venceu' : 'perdeu'; }
  progresso(): string { return `${this.acertos}/${this.meta}`; }
}

// ---------- 6. achar o cursor verdadeiro entre dez falsos ----------
interface Falso { x: number; y: number; giro: number; espelho: number; escala: number }
class Cursores extends MiniJogo {
  readonly nome = 'cursores';
  readonly titulo = 'Ache o cursor verdadeiro e clique no botão';
  readonly duracao = 20;
  cursorProprio = true;
  tela = true;
  private falsos: Falso[] = [];
  private alvo: Ret = { x: 0, y: 0, w: 150, h: 48 };
  private acertos = 0;
  private erros = 0;
  private flash = 0;
  private rnd: Aleatorio | null = null;
  iniciar(cx: Ctx): void {
    this.rnd = cx.r;
    this.falsos = [];
    const giros = [Math.PI / 2, Math.PI, -Math.PI / 2, 0, 0, Math.PI / 4, -Math.PI / 4, Math.PI * 0.75, 0];
    for (let i = 0; i < 9; i++) {
      this.falsos.push({ x: cx.r.entre(80, W - 80), y: cx.r.entre(80, H - BARRA - 80), giro: giros[i], espelho: i === 3 ? -1 : 1, escala: i === 4 ? 1.6 : i === 8 ? 0.6 : 1 });
    }
    this.acertos = 0; this.erros = 0;
    this.moverAlvo();
    this.rostos = [{ x: W / 2 - 110, y: (H - BARRA) / 2 - 120, w: 220, h: 240 }];
  }
  private moverAlvo(): void {
    const r = this.rnd!;
    for (let k = 0; k < 20; k++) {
      this.alvo = { x: r.entre(40, W - 190), y: r.entre(60, H - BARRA - 90), w: 150, h: 48 };
      const f = this.rostos[0];
      if (!f || !(this.alvo.x < f.x + f.w && this.alvo.x + this.alvo.w > f.x && this.alvo.y < f.y + f.h && this.alvo.y + this.alvo.h > f.y)) break;
    }
  }
  mexeuMouse(dx: number, dy: number): void {
    for (const f of this.falsos) {
      const c = Math.cos(f.giro), s = Math.sin(f.giro);
      const mx = dx * f.espelho;
      f.x = Math.min(W - 20, Math.max(0, f.x + (mx * c - dy * s) * f.escala));
      f.y = Math.min(H - BARRA - 20, Math.max(0, f.y + (mx * s + dy * c) * f.escala));
    }
  }
  atualizar(dt: number, _cx: Ctx, t: number): void {
    this.flash = Math.max(0, this.flash - dt);
    // os falsos gostam de rodear o rosto dela
    const f = this.rostos[0];
    for (let i = 0; i < this.falsos.length; i++) {
      const q = this.falsos[i];
      q.x += Math.sin(t * 1.3 + i) * 12 * dt + ((f.x + f.w / 2) - q.x) * 0.04 * dt;
      q.y += Math.cos(t * 1.1 + i * 2) * 12 * dt + ((f.y + f.h / 2) - q.y) * 0.04 * dt;
    }
  }
  desenhar(c: CanvasRenderingContext2D, cx: Ctx, t: number): void {
    const f = this.rostos[0];
    desenharRosto(c, cx.rosto, f.x, f.y, f.w, f.h, 0.35 + 0.1 * Math.sin(t * 2));
    botaoTexto(c, this.alvo, 'CLIQUE AQUI', this.flash > 0 ? '#c0392b' : '#2f6fe4', false);
    // os dez cursores (o verdadeiro no meio, igualzinho)
    const todos = [...this.falsos.map((q) => ({ x: q.x, y: q.y })), { x: cx.cursor.x, y: cx.cursor.y }];
    const ordem = todos.map((p, i) => ({ p, k: (i * 7919) % 11 })).sort((a, b) => a.k - b.k);
    for (const { p } of ordem) desenharSeta(c, p.x, p.y);
    c.font = `bold 18px ${UI}`; c.fillStyle = '#fff';
    c.fillText(`acertos: ${this.acertos}/2   erros: ${this.erros}/3`, 24, H - BARRA - 16);
  }
  clicar(x: number, y: number, cx: Ctx): void {
    if (dentroDe(this.alvo, x, y)) {
      this.acertos++;
      cx.som('bip', 0.4, 1.2);
      if (this.acertos >= 2) this.resultado = 'venceu'; else this.moverAlvo();
    } else {
      this.erros++;
      this.flash = 0.3;
      cx.som('erro', 0.35);
      if (this.erros >= 3) this.resultado = 'perdeu';
    }
  }
  progresso(): string { return `${this.acertos}/2`; }
}

export const MINIJOGOS: (() => MiniJogo)[] = [() => new Digitar(), () => new Popups(), () => new Ponto(), () => new Captcha(), () => new Ritmo(), () => new Cursores()];

// ---------- a janela "joga_comigo.exe" por cima de tudo na tela do PC ----------
export interface Sobreposicao {
  desenhar(c: CanvasRenderingContext2D): void;
  clicar(x: number, y: number): void;
  mexeuMouse(dx: number, dy: number): void;
  cursorProprio(): boolean;
}

const JAN: Ret = { x: 700, y: 54, w: 564, h: 610 };
const AREA: Ret = { x: JAN.x + 12, y: JAN.y + 112, w: JAN.w - 24, h: JAN.h - 124 };

export class PainelStef implements Sobreposicao {
  jogo: MiniJogo | null = null;
  vitorias = 0;
  readonly precisa = 3;
  derrotas = 0;
  olhando = false;
  rosto: HTMLCanvasElement | null = null;
  fotos: Foto[] = [];
  private t = 0;
  private tJogo = 0;
  private placa: { texto: string; cor: string; t: number } | null = null;
  private fila: number[] = [];
  private espiada: { x: number; y: number; w: number; h: number; t: number; dur: number } | null = null;
  private proxEspiada = 5;
  aoVencerTudo: (() => void) | null = null;
  aoResultado: ((r: Resultado) => void) | null = null;
  private cx: Ctx;

  constructor(som: Ctx['som'], private cursor: { x: number; y: number }) {
    this.cx = { cursor, rosto: null, fotos: [], r: new Aleatorio(7), som };
  }

  // nova noite: sorteios novos
  semear(n: number): void { this.cx.r.semente(n); }

  comecar(): void {
    this.vitorias = 0;
    this.derrotas = 0;
    this.t = 0;
    this.fila = this.cx.r.embaralhar([0, 1, 2, 3, 4, 5]);
    this.placa = null;
    this.espiada = null;
    this.proxEspiada = 5;
    this.proximo();
  }

  parar(): void { this.jogo = null; this.placa = null; this.espiada = null; this.olhando = false; }

  private proximo(): void {
    if (!this.fila.length) this.fila = this.cx.r.embaralhar([0, 1, 2, 3, 4, 5]);
    this.cx.rosto = this.rosto;
    this.cx.fotos = this.fotos;
    const j = MINIJOGOS[this.fila.shift()!]();
    // sem fotos da casa não dá para fazer o captcha
    if (j.nome === 'captcha' && this.fotos.length < 9) { this.proximo(); return; }
    this.jogo = j;
    this.tJogo = 0;
    j.iniciar(this.cx, AREA);
  }

  atualizar(dt: number): void {
    this.t += dt;
    if (this.placa) {
      this.placa.t -= dt;
      if (this.placa.t <= 0) {
        this.placa = null;
        if (this.vitorias >= this.precisa) { this.jogo = null; this.aoVencerTudo?.(); return; }
        this.proximo();
      }
    } else if (this.jogo) {
      const j = this.jogo;
      this.tJogo += dt;
      j.atualizar(dt, this.cx, this.tJogo);
      if (j.resultado === 'jogando' && this.tJogo >= j.duracao) j.resultado = j.tempoAcabou();
      if (j.resultado !== 'jogando') {
        const venceu = j.resultado === 'venceu';
        if (venceu) this.vitorias++; else this.derrotas++;
        this.placa = { texto: venceu ? 'VENCEU' : 'PERDEU', cor: venceu ? '#4cd07d' : '#ff5a5a', t: 1.4 };
        this.cx.som(venceu ? 'bip' : 'erro', 0.5, venceu ? 1.5 : 0.9);
        this.aoResultado?.(j.resultado);
      }
    }
    // ela espia pelas bordas da tela
    this.proxEspiada -= dt;
    if (!this.espiada && this.proxEspiada <= 0) {
      const r = this.cx.r;
      const lado = r.inteiro(0, 3);
      const s = r.entre(150, 230);
      const x = lado === 0 ? -s * 0.35 : lado === 1 ? W - s * 0.65 : r.entre(40, 600);
      const y = lado === 2 ? -s * 0.35 : lado === 3 ? H - BARRA - s * 0.65 : r.entre(30, H - BARRA - s - 30);
      this.espiada = { x, y, w: s, h: s, t: 0, dur: r.entre(1.4, 2.4) };
      this.proxEspiada = r.entre(5, 9);
    }
    if (this.espiada) { this.espiada.t += dt; if (this.espiada.t > this.espiada.dur) this.espiada = null; }
    // olhando para ela: o cursor em cima de qualquer imagem dela
    const cur = this.cursor;
    this.olhando = !!this.jogo && !this.placa && (this.jogo.rostos.some((r) => dentroDe(r, cur.x, cur.y)) || (!!this.espiada && dentroDe(this.espiada, cur.x, cur.y)));
  }

  cursorProprio(): boolean { return !!this.jogo && this.jogo.cursorProprio && !this.placa; }

  mexeuMouse(dx: number, dy: number): void { this.jogo?.mexeuMouse(dx, dy); }

  clicar(x: number, y: number): void {
    if (!this.jogo || this.placa) return;
    if (!this.jogo.tela && !dentroDe(JAN, x, y)) return;
    this.jogo.clicar(x, y, this.cx);
  }

  get usaLetras(): boolean { return !!this.jogo && (!!this.placa || this.jogo.usaLetras); }

  tecla(k: string): boolean {
    if (!this.jogo) return false;
    if (this.placa) return k.length === 1;
    return this.jogo.tecla(k, this.cx);
  }

  desenhar(c: CanvasRenderingContext2D): void {
    const j = this.jogo;
    c.save();
    // janela
    c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(JAN.x + 6, JAN.y + 8, JAN.w, JAN.h);
    c.fillStyle = '#12151c'; c.fillRect(JAN.x, JAN.y, JAN.w, JAN.h);
    c.fillStyle = '#5a1d3d'; c.fillRect(JAN.x, JAN.y, JAN.w, 30);
    c.fillStyle = '#f1dbe7'; c.font = `13px ${UI}`;
    c.fillText('joga_comigo.exe — B3NNY ❤ STEF', JAN.x + 12, JAN.y + 20);
    // as três vitórias
    for (let i = 0; i < this.precisa; i++) {
      const x = JAN.x + 16 + i * 40, y = JAN.y + 42;
      c.fillStyle = i < this.vitorias ? '#4cd07d' : '#2a2f3a';
      c.beginPath(); c.roundRect(x, y, 32, 32, 6); c.fill();
      if (i < this.vitorias) {
        c.strokeStyle = '#fff'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(x + 8, y + 17); c.lineTo(x + 14, y + 23); c.lineTo(x + 25, y + 10); c.stroke();
      }
    }
    c.fillStyle = '#e6e9ef'; c.font = `bold 17px ${UI}`;
    c.fillText(j ? j.titulo : '', JAN.x + 144, JAN.y + 56);
    if (j) {
      c.fillStyle = '#9aa3b2'; c.font = `14px ${UI}`;
      c.fillText(j.progresso(), JAN.x + 144, JAN.y + 78);
      const resta = Math.max(0, 1 - this.tJogo / j.duracao);
      c.fillStyle = '#2a2f3a'; c.fillRect(JAN.x + 16, JAN.y + 90, JAN.w - 32, 8);
      c.fillStyle = resta < 0.25 ? '#ff5a5a' : '#ffd24a'; c.fillRect(JAN.x + 16, JAN.y + 90, (JAN.w - 32) * resta, 8);
    }
    c.fillStyle = '#0b0d12'; c.fillRect(AREA.x, AREA.y, AREA.w, AREA.h);
    c.restore();
    if (j) {
      c.save();
      if (!j.tela) { c.beginPath(); c.rect(AREA.x, AREA.y, AREA.w, AREA.h); c.clip(); }
      j.desenhar(c, this.cx, this.tJogo);
      c.restore();
    }
    if (this.espiada) {
      const e = this.espiada;
      const k = Math.min(1, e.t / 0.25, (e.dur - e.t) / 0.25);
      desenharRosto(c, this.rosto, e.x, e.y, e.w, e.h, Math.max(0, k) * 0.9);
    }
    if (this.placa) {
      c.save();
      c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(AREA.x, AREA.y + AREA.h / 2 - 50, AREA.w, 100);
      c.fillStyle = this.placa.cor; c.font = `bold 44px ${UI}`; c.textAlign = 'center';
      c.fillText(this.placa.texto, AREA.x + AREA.w / 2, AREA.y + AREA.h / 2 + 16);
      c.restore();
    }
    if (this.cursorProprio()) { /* o próprio minijogo desenhou as setas */ }
  }
}
