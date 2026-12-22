import { Aleatorio, clamp } from '../util';
import { R, F, NICKS, CORES, FIXOS, MOD, CHAVES } from './respostas';
import { filtrar, normalizar, MSG_APOIO, MSG_REMOVIDA } from './filtro';
import type { IA } from './ia';
import type { PedidoChat } from './prompt';

// Chat da live com respostas prontas: espectadores falando sozinhos, reagindo aos sustos,
// respondendo ao que o B3NNY escreve e os quatro nicks fixos (o que acerta, o troll,
// o que acha que é teatro e o fã do Bennet).

export type TipoMsg = 'normal' | 'pablo' | 'mod' | 'fixo' | 'stef';
export interface Msg { id: number; nick: string; cor: string; texto: string; tipo: TipoMsg }
interface Agendada { t: number; nick: string; cor: string; texto: string; tipo: TipoMsg }

export type Tensao = 'calmo' | 'aviso' | 'ataque';

// o que o chat precisa saber da noite para conversar (a IA recebe isso)
export interface ContextoNoite { hora: string; evento: string; stef: boolean; aliado: boolean }

// falas do Pablo que puxam conversa (a IA responde; sem IA, respostas prontas)
const PUXA_ASSUNTO = new Set(['p_conversa_fantasma', 'p_conversa_madrugada', 'p_conversa_comida', 'p_conversa_jogo',
  'p_conversa_sono', 'p_conversa_bennet', 'p_juro', 'p_nao_e_loucura2', 'p_fala_comigo', 'p_ta_vindo', 'p_nao_e_loucura', 'p_to_bem']);

const NICKS_FIXOS = new Map<string, keyof typeof FIXOS>(Object.entries(FIXOS).map(([k, v]) => [v.nick, k as keyof typeof FIXOS]));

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
  ia: IA | null = null;
  contexto: (() => ContextoNoite) | null = null;
  // público: a live cai quando ninguém mais está assistindo
  caiu = false;
  aoCair: (() => void) | null = null;
  pausarSilencio = false;
  stefAtiva = false;
  aliadoRipDuck = false;
  private avisouPoucos = false;
  falasDoJogador = 0;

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
    this.caiu = false;
    this.pausarSilencio = false;
    this.stefAtiva = false;
    this.banidos.clear();
    this.ultimaMsgStef = '';
    this.aliadoRipDuck = false;
    this.avisouPoucos = false;
    this.falasDoJogador = 0;
  }

  private corDe(nick: string): string {
    let h = 0;
    for (let i = 0; i < nick.length; i++) h = (h * 31 + nick.charCodeAt(i)) >>> 0;
    return CORES[h % CORES.length];
  }

  private nickAleatorio(): string {
    for (let i = 0; i < 12; i++) { const n = this.r.um(NICKS); if (!this.banidos.has(n)) return n; }
    return this.r.um(NICKS);
  }

  // a Stef some com quem xinga o B3NNY: o nick sai da lista e não fala mais nada
  private banidos = new Set<string>();
  banir(nick: string): void {
    if (this.banidos.has(nick)) return;
    this.banidos.add(nick);
    this.fila = this.fila.filter((a) => a.nick !== nick);
    this.alvoEspect = Math.max(0, this.alvoEspect - 1);
    this.espectadores = Math.max(0, this.espectadores - 1);
  }
  banido(nick: string): boolean { return this.banidos.has(nick); }
  // um nick qualquer da plateia (para os eventos)
  qualquerNick(): string { return this.nickAleatorio(); }
  // tira e põe gente na live (eventos)
  mudarPublico(delta: number): void { this.alvoEspect = Math.max(0, this.alvoEspect + delta); }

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

  // quanto o chat demora para perceber o perigo: mais espectadores = aviso mais cedo
  get pressa(): number { return clamp(1.25 - this.espectadores / 400, 0.3, 1.25); }

  // Aviso de perigo (qualquer monstro). Devolve em quantos segundos o aviso certo chega.
  avisar(tipo: string): number {
    if (this.caiu) return 99;
    const pressa = this.pressa;
    const atrasoCerto = this.r.entre(2.5, 6) * pressa;
    const certo = (F.certo as Record<string, string[]>)[tipo];
    if (certo) this.fixo('certo', this.escolher('certo_' + tipo, certo), atrasoCerto);
    const n = this.espectadores < 30 ? 1 : this.espectadores > 300 ? this.r.inteiro(3, 5) : this.r.inteiro(2, 4);
    if (R[tipo]) this.grupo(tipo, n, atrasoCerto + 0.8 * pressa, atrasoCerto + 7 * pressa);
    if ((tipo === 'janela' || tipo === 'canto') && this.r.chance(0.5)) this.grupo('webcam', 1, atrasoCerto + 2, atrasoCerto + 6);
    if (this.aliadoRipDuck) this.postar('ripduck_clips', this.escolher('ripduck_' + tipo, R['ripduck_' + tipo] ?? R.ripduck_geral), 'fixo', atrasoCerto * 0.6, '#ffe066');
    if (this.r.chance(0.35)) this.fixo('teatro', this.escolher('teatro', F.teatro), atrasoCerto + this.r.entre(3, 8));
    return atrasoCerto;
  }

  ataque(): void {
    if (this.caiu) { this.tensao = 'ataque'; return; }
    this.tensao = 'ataque';
    this.grupo('ataque', this.r.inteiro(5, 8), 0.2, 6);
    this.fixo('certo', this.escolher('certo_ataque', F.certo.ataque), this.r.entre(0.8, 2));
    if (this.r.chance(0.5)) this.fixo('troll', this.r.um(F.troll.serio), this.r.entre(2, 5));
    this.alvoEspect += this.r.inteiro(15, 45);
  }

  sobreviveu(): void {
    this.tensao = 'calmo';
    this.ultimoJogador = Math.max(this.ultimoJogador, this.t - 20); // um respiro antes de o silêncio pesar
    if (this.caiu) return;
    this.grupo('sobreviveu', this.r.inteiro(4, 7), 0.6, 8);
    if (this.r.chance(0.6)) this.fixo('teatro', this.r.um(F.teatro_abalado), this.r.entre(4, 9));
    if (this.r.chance(0.5)) this.fixo('certo', this.escolher('certo_calmo', F.certo.calmo), this.r.entre(6, 11));
    this.alvoEspect += this.r.inteiro(10, 30);
  }

  // B3NNY escreveu (ou falou no microfone). Devolve o veredito do filtro.
  jogadorEscreveu(texto: string, voz = false): string {
    const limpo = texto.trim().slice(0, 140);
    if (!limpo) return 'vazio';
    this.ultimoJogador = this.t;
    this.proxSilencio = this.t + 45;
    this.falasDoJogador++;
    const v = filtrar(limpo);
    if (v === 'preconceito' || v === 'sexual') {
      this.postar('B3NNY', '[mensagem removida]', 'pablo', 0, '#ffffff');
      this.postar(MOD.nick, MSG_REMOVIDA, 'mod', 0.8, MOD.cor);
      this.postar(this.nickAleatorio(), this.humanizar(this.r.um(['eita b3nny', '??', 'q isso mano', 'b3nny??'])), 'normal', 2);
      return v;
    }
    this.postar('B3NNY', voz ? '🎤 ' + limpo : limpo, 'pablo', 0, '#ffffff');
    this.ouviuAlguem(this.ultimaMsgStef, limpo);
    if (this.caiu) return 'offline'; // ninguém está vendo
    if (v === 'autolesao') {
      this.postar(MOD.nick, MSG_APOIO, 'mod', 1.2, MOD.cor);
      this.postar(this.nickAleatorio(), 'ei, a gente se importa com vc ❤', 'normal', 3);
      this.postar(this.nickAleatorio(), 'conversa com alguém de confiança, sério. vc não tá sozinho', 'normal', 5);
      return v;
    }
    // conversar traz gente; com pouca gente, cada fala pesa mais
    this.alvoEspect += (this.espectadores < 30 ? this.r.inteiro(6, 12) : this.r.inteiro(3, 7)) + (voz ? 2 : 0);
    if (this.ia?.livre) {
      this.pedirIA(limpo, voz ? 'jogador_falou' : 'jogador_digitou');
      return 'ok';
    }
    this.respostasProntas(limpo);
    return 'ok';
  }

  // respostas prontas ao que o B3NNY disse
  private respostasProntas(limpo: string): void {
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
    if (grupo === 'cavalo') this.postar(this.nickAleatorio(), this.humanizar(this.escolher('muda_assunto')), 'normal', at + 0.6);
  }

  private pedido(fala: string, quem: PedidoChat['quem']): PedidoChat {
    const c = this.contexto?.() ?? { hora: '00:00', evento: 'nada de estranho agora', stef: false, aliado: false };
    return {
      tipo: 'chat', hora: c.hora, espectadores: Math.round(this.espectadores), evento: c.evento,
      historico: this.msgs.slice(-14).map((m) => ({ nick: m.nick, texto: m.texto })),
      fala, quem, stef: c.stef, aliadoRipDuck: c.aliado,
    };
  }

  // pede à IA e, se não vier nada, usa as respostas prontas
  private pedirIA(fala: string, quem: PedidoChat['quem']): void {
    const ia = this.ia!;
    const t0 = this.t;
    // alguém sempre reage rápido enquanto o resto do chat digita
    if (quem !== 'pablo_puxou_assunto' && this.r.chance(0.45)) {
      this.postar(this.nickAleatorio(), this.humanizar(this.escolher(/\?\s*$/.test(fala) ? 'pergunta' : 'reacao_rapida')), 'normal', this.r.entre(0.6, 1.4));
    }
    void ia.chat(this.pedido(fala, quem)).then((msgs) => {
      if (this.caiu) return;
      if (!msgs) { if (quem !== 'pablo_puxou_assunto') this.respostasProntas(fala); else this.reacaoPronta(fala); return; }
      let at = Math.max(0.2, 1.2 - (this.t - t0));
      for (const m of msgs) {
        const fixo = NICKS_FIXOS.get(m.nick);
        const nick = m.nick.toLowerCase();
        if (nick === 'b3nny' || nick === 'pablo' || nick === MOD.nick.toLowerCase()) continue;
        if (fixo) this.fixo(fixo, m.texto, at);
        else if (nick === 'stef_sempre_aqui') { if (this.stefAtiva) this.postar('stef_sempre_aqui', m.texto, 'stef', at, '#e9ecef'); }
        else if (nick === 'ripduck_clips') { if (this.aliadoRipDuck) this.postar('ripduck_clips', m.texto, 'fixo', at, '#ffe066'); }
        else this.postar(m.nick, m.texto, 'normal', at);
        at += this.r.entre(0.7, 2.1);
      }
    });
  }

  // o Pablo falou sozinho no microfone: o chat reage
  pabloFalou(id: string, texto: string): void {
    if (this.caiu) return;
    this.alvoEspect += this.r.inteiro(0, 2);
    if (PUXA_ASSUNTO.has(id) && this.ia?.livre) { this.pedirIA(texto, 'pablo_puxou_assunto'); return; }
    this.reacaoPronta(texto, id);
  }

  private reacaoPronta(texto: string, id = ''): void {
    const g = R['re_' + id] ? 're_' + id : null;
    if (g) this.grupo(g, this.r.inteiro(2, 3), 1, 6);
    else this.respostasProntas(texto);
    const fixos = (F.reage as Record<string, [keyof typeof FIXOS, string][]>)[id];
    if (fixos) for (const [quem, txt] of fixos) if (this.r.chance(0.6)) this.fixo(quem, txt, this.r.entre(2, 6));
  }

  // ---------- público ----------
  // a live caiu (zero espectadores): ninguém responde até reconectar
  reconectar(n = 25): void {
    this.caiu = false;
    this.espectadores = n;
    this.alvoEspect = n + 8;
    this.ultimoJogador = this.t;
    this.proxSilencio = this.t + 45;
    this.avisouPoucos = false;
    this.grupo('voltou', this.r.inteiro(3, 4), 0.8, 6);
  }

  // ---------- Stef (fase 4 usa) ----------
  ultimaMsgStef = '';
  aoResponderStef: ((pergunta: string, resposta: string) => void) | null = null;
  private ouviuAlguem(pergunta: string, resposta: string): void {
    if (this.stefAtiva && pergunta) this.aoResponderStef?.(pergunta, resposta);
  }

  atualizar(dt: number): Msg[] {
    this.t += dt;
    const novas: Msg[] = [];
    // ritmo do chat
    const ritmo = this.tensao === 'ataque' ? 0.35 : this.tensao === 'aviso' ? 0.6 : 1;
    this.proxAleatoria -= dt;
    if (this.proxAleatoria <= 0 && !this.caiu) {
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
    if (this.tensao === 'calmo' && !this.caiu) {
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
      // silêncio espanta o público: sem conversar, a live esvazia até cair
      if (!this.caiu && !this.pausarSilencio && this.t > 50 && this.t - this.ultimoJogador > 45 && this.t > this.proxSilencio) {
        this.proxSilencio = this.t + this.r.entre(10, 16);
        this.alvoEspect -= Math.max(2, this.alvoEspect * this.r.entre(0.05, 0.09)) + this.r.inteiro(0, 3);
        if (this.r.chance(0.55)) this.grupo('silencio', 1, 0, 2.5);
      }
    }
    if (!this.caiu && this.espectadores < 25 && !this.avisouPoucos) {
      this.avisouPoucos = true;
      this.grupo('poucos', 2, 0.5, 5);
      this.fixo('certo', 'b3nny, fala com a gente. se a live cair vc fica sozinho com ele.', 3);
    } else if (this.espectadores > 45) this.avisouPoucos = false;
    // espectadores
    if (this.caiu) { this.alvoEspect = 0; this.espectadores = 0; }
    else {
      this.alvoEspect = clamp(this.alvoEspect + (this.r.next() - 0.5) * dt * 4, 0, 4000);
      this.espectadores += (this.alvoEspect - this.espectadores) * Math.min(1, dt * 0.4);
      if (this.alvoEspect <= 0.5 && this.espectadores < 0.6) {
        this.caiu = true;
        this.espectadores = 0;
        this.fila = [];
        this.aoCair?.();
      }
    }
    // entrega
    if (this.fila.length) {
      this.fila.sort((a, b) => a.t - b.t);
      while (this.fila.length && this.fila[0].t <= this.t) {
        const a = this.fila.shift()!;
        if (this.banidos.has(a.nick)) continue;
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
