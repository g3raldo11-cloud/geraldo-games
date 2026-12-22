import { Aleatorio, clamp } from '../util';
import { R, F, NICKS, CORES, FIXOS, MOD, CHAVES } from './respostas';
import { filtrar, normalizar, MSG_APOIO, MSG_REMOVIDA } from './filtro';

// Chat da live com respostas prontas: espectadores falando sozinhos, reagindo aos sustos,
// respondendo ao que o B3NNY escreve e os quatro nicks fixos (o que acerta, o troll,
// o que acha que é teatro e o fã do Bennet).

export type TipoMsg = 'normal' | 'pablo' | 'mod' | 'fixo' | 'stef';
export interface Msg { id: number; nick: string; cor: string; texto: string; tipo: TipoMsg }
interface Agendada { t: number; nick: string; cor: string; texto: string; tipo: TipoMsg }

export type Tensao = 'calmo' | 'aviso' | 'ataque';

export class Chat {
  msgs: Msg[] = [];
  espectadores = 150;
  private alvoEspect = 170;
  private fila: Agendada[] = [];
  private t = 0;
  private proxAleatoria = 2;
  private proxCerto = 35;
  private proxTroll = 55;
  private proxTeatro = 40;
  private proxFa = 70;
  private proxSilencio = 0;
  private usados = new Map<string, string[]>();
  private id = 0;
  private r = new Aleatorio(1);
  tensao: Tensao = 'calmo';
  ultimoJogador = 0;
  private ouvintes: ((m: Msg) => void)[] = [];
  removerUltimoJogador = false;

  reiniciar(semente: number): void {
    this.r = new Aleatorio(semente);
    this.msgs = [];
    this.fila = [];
    this.t = 0;
    this.espectadores = this.r.inteiro(120, 190);
    this.alvoEspect = this.espectadores + 30;
    this.proxAleatoria = 1.5;
    this.proxCerto = this.r.entre(30, 60);
    this.proxTroll = this.r.entre(45, 80);
    this.proxTeatro = this.r.entre(35, 70);
    this.proxFa = this.r.entre(60, 100);
    this.proxSilencio = 0;
    this.ultimoJogador = 0;
    this.tensao = 'calmo';
    this.usados.clear();
  }

  private corDe(nick: string): string {
    let h = 0;
    for (let i = 0; i < nick.length; i++) h = (h * 31 + nick.charCodeAt(i)) >>> 0;
    return CORES[h % CORES.length];
  }

  private nickAleatorio(): string { return this.r.um(NICKS); }

  // escolhe uma frase do grupo sem repetir as últimas usadas
  escolher(grupo: string, lista?: string[]): string {
    const l = lista ?? R[grupo] ?? R.generico;
    const usados = this.usados.get(grupo) ?? [];
    let s = this.r.um(l);
    for (let i = 0; i < 6 && usados.includes(s); i++) s = this.r.um(l);
    usados.push(s);
    if (usados.length > Math.min(10, Math.floor(l.length * 0.6))) usados.shift();
    this.usados.set(grupo, usados);
    return s;
  }

  // deixa a frase com cara de gente digitando rápido
  private humanizar(s: string): string {
    const r = this.r;
    let t = s;
    if (r.chance(0.35)) t = t.replace(/\bvocê\b/g, 'vc').replace(/\bporque\b/g, 'pq').replace(/\btambém\b/g, 'tb').replace(/\bmuito\b/g, 'mt');
    if (r.chance(0.25)) t = t.replace(/\bnão\b/g, r.chance(0.5) ? 'n' : 'nao');
    if (r.chance(0.2)) t = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (r.chance(0.07) && t.length > 6) {
      const i = r.inteiro(1, t.length - 3);
      t = t.slice(0, i) + t[i + 1] + t[i] + t.slice(i + 2);
    }
    if (r.chance(0.08) && /[a-z]$/.test(t)) t += t[t.length - 1].repeat(r.inteiro(1, 3));
    if (r.chance(0.08)) t += r.um([' kkk', ' kkkkk', ' 😅', ' 😳', ' 💀', ' slk']);
    return t;
  }

  postar(nick: string, texto: string, tipo: TipoMsg = 'normal', atraso = 0, cor?: string): void {
    this.fila.push({ t: this.t + atraso, nick, cor: cor ?? this.corDe(nick), texto, tipo });
  }

  // n mensagens de um grupo, de nicks aleatórios, espalhadas no tempo
  grupo(nome: string, n: number, atrasoMin = 0.4, atrasoMax = 4, hora = ''): void {
    let at = atrasoMin;
    for (let i = 0; i < n; i++) {
      at += this.r.entre(0.2, (atrasoMax - atrasoMin) / Math.max(1, n) + 0.3);
      const txt = this.escolher(nome).replace('{hora}', hora);
      this.postar(this.nickAleatorio(), this.humanizar(txt), 'normal', at);
    }
  }

  fixo(qual: keyof typeof FIXOS, texto: string, atraso = 0): void {
    const f = FIXOS[qual];
    this.postar(f.nick, texto, 'fixo', atraso, f.cor);
  }

  // Aviso de perigo. Mais espectadores = aviso mais cedo.
  avisar(tipo: 'janela' | 'canto'): number {
    const pressa = clamp(1 - (this.espectadores - 80) / 600, 0.35, 1);
    const atrasoCerto = this.r.entre(2.5, 6) * pressa;
    this.fixo('certo', this.escolher('certo_' + tipo, F.certo[tipo]), atrasoCerto);
    this.grupo(tipo, this.r.inteiro(2, 4), atrasoCerto + 0.8 * pressa, atrasoCerto + 7 * pressa);
    if (this.r.chance(0.5)) this.grupo('webcam', 1, atrasoCerto + 2, atrasoCerto + 6);
    if (this.r.chance(0.35)) this.fixo('teatro', this.escolher('teatro', F.teatro), atrasoCerto + this.r.entre(3, 8));
    return atrasoCerto;
  }

  ataque(): void {
    this.tensao = 'ataque';
    this.grupo('ataque', this.r.inteiro(5, 8), 0.2, 6);
    this.fixo('certo', this.escolher('certo_ataque', F.certo.ataque), this.r.entre(0.8, 2));
    if (this.r.chance(0.5)) this.fixo('troll', this.r.um(F.troll.serio), this.r.entre(2, 5));
    this.alvoEspect += this.r.inteiro(15, 45);
  }

  sobreviveu(): void {
    this.tensao = 'calmo';
    this.grupo('sobreviveu', this.r.inteiro(4, 7), 0.6, 8);
    if (this.r.chance(0.6)) this.fixo('teatro', this.r.um(F.teatro_abalado), this.r.entre(4, 9));
    if (this.r.chance(0.5)) this.fixo('certo', this.escolher('certo_calmo', F.certo.calmo), this.r.entre(6, 11));
    this.alvoEspect += this.r.inteiro(10, 30);
  }

  // B3NNY escreveu no chat. Devolve o veredito do filtro.
  jogadorEscreveu(texto: string): string {
    const limpo = texto.trim().slice(0, 140);
    if (!limpo) return 'vazio';
    this.ultimoJogador = this.t;
    this.proxSilencio = this.t + 90;
    const v = filtrar(limpo);
    if (v === 'preconceito' || v === 'sexual') {
      this.postar('B3NNY', '[mensagem removida]', 'pablo', 0, '#ffffff');
      this.postar(MOD.nick, MSG_REMOVIDA, 'mod', 0.8, MOD.cor);
      this.postar(this.nickAleatorio(), this.humanizar(this.r.um(['eita b3nny', '??', 'q isso mano', 'b3nny??'])), 'normal', 2);
      return v;
    }
    this.postar('B3NNY', limpo, 'pablo', 0, '#ffffff');
    if (v === 'autolesao') {
      this.postar(MOD.nick, MSG_APOIO, 'mod', 1.2, MOD.cor);
      this.postar(this.nickAleatorio(), 'ei, a gente se importa com vc ❤', 'normal', 3);
      this.postar(this.nickAleatorio(), 'conversa com alguém de confiança, sério. vc não tá sozinho', 'normal', 5);
      return v;
    }
    const n = normalizar(limpo);
    let grupo = 'generico';
    for (const [g, re] of CHAVES) if (re.test(n)) { grupo = g; break; }
    if (grupo === 'generico' && /\?\s*$/.test(limpo)) grupo = 'pergunta';
    const total = this.r.inteiro(2, 4);
    let at = this.r.entre(0.8, 1.8);
    for (let i = 0; i < total; i++) {
      const g = i < 2 || grupo === 'generico' ? grupo : 'generico';
      this.postar(this.nickAleatorio(), this.humanizar(this.escolher(g)), 'normal', at);
      at += this.r.entre(0.6, 2.2);
    }
    if (grupo === 'bennet' && this.r.chance(0.7)) this.fixo('fa', this.escolher('fa', F.fa), at + 0.5);
    if (grupo === 'medo' && this.r.chance(0.5)) this.fixo('certo', 'fica perto do PC. eu aviso quando ele vier.', at + 0.8);
    if (grupo === 'loucura' && this.r.chance(0.4)) this.fixo('teatro', 'louco não, ator. kkk', at + 1);
    this.alvoEspect += this.r.inteiro(2, 6);
    return 'ok';
  }

  atualizar(dt: number): Msg[] {
    this.t += dt;
    const novas: Msg[] = [];
    // ritmo do chat
    const ritmo = this.tensao === 'ataque' ? 0.35 : this.tensao === 'aviso' ? 0.6 : 1;
    this.proxAleatoria -= dt;
    if (this.proxAleatoria <= 0) {
      this.proxAleatoria = this.r.entre(2.2, 5.5) * ritmo * clamp(260 / Math.max(60, this.espectadores), 0.6, 1.6);
      if (this.tensao === 'calmo') {
        const x = this.r.next();
        if (x < 0.62) this.postar(this.nickAleatorio(), this.humanizar(this.escolher('geral')));
        else if (x < 0.82) this.postar(this.nickAleatorio(), this.humanizar(this.escolher('perguntas')));
        else {
          const [a, b] = this.escolher('discussao').split('|');
          this.postar(this.nickAleatorio(), this.humanizar(a));
          this.postar(this.nickAleatorio(), this.humanizar(b), 'normal', this.r.entre(1.2, 3));
        }
      }
    }
    if (this.tensao === 'calmo') {
      if (this.t > this.proxCerto) { this.proxCerto = this.t + this.r.entre(50, 90); this.fixo('certo', this.escolher('certo_calmo', F.certo.calmo)); }
      if (this.t > this.proxTroll) {
        this.proxTroll = this.t + this.r.entre(55, 110);
        this.fixo('troll', this.escolher('troll', F.troll.falso));
        if (this.r.chance(0.55)) this.fixo('troll', this.r.um(F.troll.extra), this.r.entre(2.5, 5));
      }
      if (this.t > this.proxTeatro) { this.proxTeatro = this.t + this.r.entre(50, 95); this.fixo('teatro', this.escolher('teatro', F.teatro)); }
      if (this.t > this.proxFa) {
        this.proxFa = this.t + this.r.entre(55, 105);
        this.fixo('fa', this.escolher('fa', F.fa));
        if (this.r.chance(0.5)) this.postar(this.nickAleatorio(), this.humanizar(this.escolher('defesa_fa')), 'normal', this.r.entre(1.5, 4));
      }
      if (this.t > 60 && this.t - this.ultimoJogador > 90 && this.t > this.proxSilencio) {
        this.proxSilencio = this.t + this.r.entre(35, 60);
        this.grupo('silencio', this.r.inteiro(1, 2), 0, 3);
        this.alvoEspect -= this.r.inteiro(3, 9);
      }
    }
    // espectadores
    this.alvoEspect = clamp(this.alvoEspect + (this.r.next() - 0.5) * dt * 4, 40, 4000);
    this.espectadores += (this.alvoEspect - this.espectadores) * Math.min(1, dt * 0.4);
    // entrega
    if (this.fila.length) {
      this.fila.sort((a, b) => a.t - b.t);
      while (this.fila.length && this.fila[0].t <= this.t) {
        const a = this.fila.shift()!;
        const m: Msg = { id: ++this.id, nick: a.nick, cor: a.cor, texto: a.texto, tipo: a.tipo };
        this.msgs.push(m);
        novas.push(m);
        for (const f of this.ouvintes) f(m);
      }
      if (this.msgs.length > 80) this.msgs.splice(0, this.msgs.length - 80);
    }
    return novas;
  }

  // avisa quem quiser (tela do PC, chat na tela do jogo) a cada mensagem nova
  ouvir(f: (m: Msg) => void): void { this.ouvintes.push(f); }

  get tempo(): number { return this.t; }
}
