import * as THREE from 'three';
import type { Evento, Guardado } from './evento';
import type { Jogo } from '../jogo/jogo';
import type { Som } from '../audio/motor';
import { TELA, MESA_X } from '../config';
import { formatarHora } from '../util';

// RIP DUCK (secreto): mora no CLIPES DA LIVE, a rede social do PC. Quem manda mensagem para o
// ripduck_clips recebe "quer um clipe seu, b3nny?". SIM: "vou mandar a qualquer hora", e uma
// hora de jogo depois chega a notificação. O clipe toca em tela cheia por 1 minuto, com o som
// estourado (distorção com limitador, nunca volume alto). No fim ele pergunta "gostou?":
// SIM, vira aliado e avisa os perigos no chat. NÃO: 😡, o Pablo se afasta da mesa e o PC explode.

type Fase = 'nada' | 'perguntou' | 'esperando' | 'notificou' | 'video' | 'gostou' | 'aliado' | 'explodindo' | 'fim';

const SIM = /^(s|sim+|ss+|quero+|claro|pode|bora|manda|aham|uhum|yes|ok|blz|beleza|isso|com certeza|gostei|amei|curti|muito|top|demais|foi bom|legal)\b/i;
const NAO = /^(n|nao|não|nn+|nem|jamais|nunca|no|odiei|horr[ií]vel|ruim|chato|para|pare|sai)\b/i;
const MINUTOS_ESPERA = 60; // 1 hora de jogo
const DURACAO_CLIPE = 60;

export class EventoRipDuck implements Evento {
  readonly nome = 'ripduck';
  fase: Fase = 'nada';
  private tFase = 0;
  private alvoMinuto = 0;
  private agenda: { t: number; f: () => void }[] = [];
  private relogio = 0;
  private conversa: { meu: boolean; texto: string }[] = [];
  private digitando = false;
  private pergunta = false;
  private novoClipe = false;
  private zumbido: Som | null = null;
  private dicaMinuto = 0;
  private deuDica = false;
  private abriuAntes = false;
  private readonly monitor = new THREE.Vector3(TELA.x, TELA.centroY, TELA.z);

  constructor(private jogo: Jogo) {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const self = this;
    jogo.p.pc.clipes = {
      get conversa() { return self.conversa; },
      get digitandoPato() { return self.digitando; },
      get pergunta() { return self.pergunta; },
      get novoClipe() { return self.novoClipe; },
      aoAssistir: () => this.assistir(),
      aoResponder: (sim: boolean) => this.responderGostou(sim),
      aoEnviar: (texto: string) => this.recebeu(texto),
    };
  }

  private depois(seg: number, f: () => void): void { this.agenda.push({ t: this.relogio + seg, f }); }

  // o pato "digitando..." e depois a mensagem
  private pato(texto: string, atraso = 1.4, depois?: () => void): void {
    this.depois(atraso * 0.35, () => { this.digitando = true; this.jogo.p.pc.marcarSujo(); });
    this.depois(atraso, () => {
      this.digitando = false;
      this.conversa.push({ meu: false, texto });
      this.jogo.p.audio.tocar('notificacao', { pos: this.monitor, volume: 0.22, taxa: 1.25 });
      this.jogo.p.pc.marcarSujo();
      depois?.();
    });
  }

  // ---------- mensagens do jogador ----------
  private recebeu(texto: string): void {
    const j = this.jogo;
    this.conversa.push({ meu: true, texto });
    j.p.pc.marcarSujo();
    const t = texto.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const sim = SIM.test(t), nao = !sim && NAO.test(t);
    switch (this.fase) {
      case 'nada':
        this.fase = 'perguntou';
        this.pato('quer um clipe seu, b3nny?', 2.2);
        break;
      case 'perguntou':
        if (sim) {
          this.fase = 'esperando';
          this.alvoMinuto = j.minuto + MINUTOS_ESPERA;
          this.pato('vou mandar a qualquer hora', 1.8);
          j.p.clipe.preparar();
          j.p.chat.postar(j.p.chat.qualquerNick(), 'vc pediu clipe pro ripduck?? KKKKK', 'normal', 6);
        } else if (nao) {
          this.fase = 'nada';
          this.pato('🦆 beleza. se mudar de ideia é só falar.', 1.6);
        } else this.pato('é sim ou não, b3nny.', 1.4);
        break;
      case 'esperando':
      case 'notificou':
        this.pato(this.fase === 'esperando' ? 'calma. vou mandar a qualquer hora.' : 'já mandei. olha a notificação 🦆', 1.5);
        break;
      case 'gostou':
        if (sim || nao) this.responderGostou(sim);
        else this.pato('gostou? sim ou não.', 1.2);
        break;
      case 'aliado':
        this.pato(j.rnd.chance(0.5) ? '🦆 tô de olho no chat pra você.' : '🦆 qualquer coisa estranha eu aviso primeiro.', 1.6);
        break;
      default:
        break;
    }
  }

  // ---------- o clipe ----------
  private assistir(): void {
    const j = this.jogo;
    const { pc, clipe, chat, jogador } = j.p;
    if (this.fase !== 'notificou' || clipe.ativo) return;
    // outro susto acontecendo: o clipe espera
    if (!j.podeAtacar('ripduck')) {
      pc.notificacao = { texto: 'o clipe ainda está carregando... tenta daqui a pouco.', acao: () => this.assistir() };
      return;
    }
    if (jogador.modo !== 'pc') return;
    j.travarAtaque('ripduck');
    this.fase = 'video';
    this.tFase = 0;
    this.novoClipe = false;
    pc.notificacao = null;
    pc.pararDeDigitar();
    pc.abrir('clipes');
    j.falar('p_clipe', true, 0);
    this.depois(1.2, () => clipe.abrir(DURACAO_CLIPE));
    chat.postar(chat.qualquerNick(), 'que som é esse KKKKK', 'normal', 4);
    chat.postar(chat.qualquerNick(), 'MEU OUVIDO', 'normal', 7);
    chat.postar(chat.qualquerNick(), 'abaixa isso b3nny', 'normal', 12);
    chat.postar(chat.qualquerNick(), 'ele tá vendo o clipe do ripduck?', 'normal', 20);
  }

  private fimDoClipe(): void {
    const j = this.jogo;
    j.p.clipe.fechar();
    j.p.pc.abrir('clipes');
    this.fase = 'gostou';
    this.tFase = 0;
    this.pato('gostou?', 1.6, () => { this.pergunta = true; j.p.pc.marcarSujo(); });
  }

  private responderGostou(sim: boolean): void {
    const j = this.jogo;
    const { chat, pc } = j.p;
    if (this.fase !== 'gostou') return;
    this.pergunta = false;
    this.conversa.push({ meu: true, texto: sim ? 'sim, gostei' : 'não' });
    pc.marcarSujo();
    if (sim) {
      this.fase = 'aliado';
      j.historia.ripDuckAliado = true;
      chat.aliadoRipDuck = true;
      this.pato('🦆 sabia. agora eu fico de olho pra você.', 1.5);
      chat.postar('ripduck_clips', '🦆 tô com o b3nny hoje. qualquer coisa eu aviso.', 'fixo', 3, '#ffe066');
      chat.postar(chat.qualquerNick(), 'o ripduck tá do lado dele agora??', 'normal', 6);
      j.soltarAtaque('ripduck', 25);
    } else this.explodir();
  }

  // ---------- NÃO: o PC explode ----------
  private explodir(): void {
    const j = this.jogo;
    const { pc, audio, jogador, chat } = j.p;
    this.fase = 'explodindo';
    this.tFase = 0;
    this.pato('😡', 0.9);
    chat.postar(chat.qualquerNick(), 'ih', 'normal', 1.5);
    chat.postar(chat.qualquerNick(), 'não devia ter falado isso', 'normal', 2.5);
    this.depois(1.4, () => {
      pc.uniforms.falha.value = 0.6;
      this.zumbido = audio.tocar('zumbido_pc', { pos: this.monitor, volume: 0.35 });
      audio.volumeBus('musica', 0, 1);
    });
    this.depois(2.2, () => {
      j.falar('p_pc_explode', true, 0);
      // o Pablo levanta e se afasta da mesa, olhando para o PC
      jogador.colocarEmPe(MESA_X + 0.12, 0.42, 0, true);
      jogador.pitch = -0.2;
    });
    this.depois(4.0, () => {
      const { explosao } = j.p;
      this.zumbido?.parar(0.05);
      this.zumbido = null;
      audio.tocar('explosao', { pos: this.monitor, volume: 0.95 });
      explosao.disparar(this.monitor, j.p.opcoes.reduzirFlashes);
      pc.desligado = true;
      pc.aoVivo = false;
      j.p.chat.caiu = true; // a live caiu junto com o PC
      pc.clarao = j.p.opcoes.reduzirFlashes ? 0.9 : 2.2;
      j.p.hud.flash(j.p.opcoes.reduzirFlashes ? 0.08 : 0.55);
      jogador.tremor = 1;
      j.historia.pcExplodiu = true;
    });
    this.depois(9.5, () => { this.fase = 'fim'; j.finalSecreto(); });
  }

  // ---------- quadro ----------
  atualizar(dt: number): void {
    const j = this.jogo;
    const { pc, clipe, jogador, chat } = j.p;
    this.relogio += dt;
    this.tFase += dt;
    const prontos = this.agenda.filter((a) => a.t <= this.relogio);
    this.agenda = this.agenda.filter((a) => a.t > this.relogio);
    for (const a of prontos) a.f();

    // dica no chat (é secreto, mas dá para descobrir)
    if (!this.deuDica && this.fase === 'nada' && j.minuto >= this.dicaMinuto) {
      this.deuDica = true;
      chat.postar('igor_veio_dos_clipes', 'b3nny já pediu clipe pro ripduck_clips? ele faz clipe de todo mundo no CLIPES DA LIVE', 'normal', 0);
    }
    if (pc.aberto('clipes') && pc.appAtivo === 'clipes' && !this.abriuAntes) {
      this.abriuAntes = true;
      if (this.fase === 'nada') this.pato('🦆', 2.5);
    }

    if (this.fase === 'esperando' && j.minuto >= this.alvoMinuto) {
      this.fase = 'notificou';
      this.novoClipe = true;
      pc.notificacao = { texto: 'ripduck_clips te mandou um clipe: "um clipe seu, b3nny" 🦆', acao: () => { pc.abrir('clipes'); this.assistir(); } };
      j.p.audio.tocar('notificacao', { pos: this.monitor, volume: 0.5 });
      j.p.audio.tocar('quack', { pos: this.monitor, volume: 0.3 });
      chat.postar(chat.qualquerNick(), 'chegou notificação aí b3nny', 'normal', 3);
    }
    // abrir o app com clipe novo já toca o clipe
    if (this.fase === 'notificou' && jogador.modo === 'pc' && pc.appAtivo === 'clipes') this.assistir();

    if (this.fase === 'video') {
      // ninguém sai do PC no meio do clipe (o mouse segue preso na tela)
      if (jogador.modo !== 'pc' && jogador.modo === 'sentado') jogador.entrarNoPC();
      if (clipe.atualizar(dt)) this.fimDoClipe();
    }
    if (this.fase === 'gostou' && this.tFase > 45 && j.ataqueAtivo === 'ripduck') {
      // sem resposta: ele espera, mas solta os outros sustos
      this.pato('tá. depois você me fala. 🦆', 1.2);
      j.soltarAtaque('ripduck', 15);
    }
    if (this.fase === 'explodindo' || pc.desligado) {
      j.p.explosao.atualizar(dt);
      // fogo piscando no monitor estourado
      if (pc.desligado) pc.clarao = Math.max(0.15 + 0.12 * Math.sin(this.relogio * 23) * Math.sin(this.relogio * 7.3), pc.clarao - dt * 2.5);
    }
  }

  get prendeF(): boolean { return this.fase === 'video' || this.fase === 'explodindo'; }

  tecla(k: string): boolean {
    // durante o clipe e a explosão as teclas não fazem nada (Esc continua pausando)
    if (this.fase === 'video' || this.fase === 'explodindo') return k !== 'escape';
    return false;
  }

  forcar(shift: boolean): void {
    const j = this.jogo;
    const { pc, jogador } = j.p;
    if (this.fase === 'video' || this.fase === 'explodindo') return;
    if (j.ataqueAtivo && j.ataqueAtivo !== 'ripduck') j.soltarAtaque(j.ataqueAtivo, 0);
    j.respiroAte = 0;
    if (this.conversa.length === 0) {
      this.conversa.push({ meu: true, texto: 'oi' }, { meu: false, texto: 'quer um clipe seu, b3nny?' }, { meu: true, texto: 'sim' }, { meu: false, texto: 'vou mandar a qualquer hora' });
    }
    if (jogador.modo === 'em_pe') jogador.colocarEmPe(jogador.pos.x, jogador.pos.z, 0, false);
    if (jogador.modo !== 'pc') { if (jogador.modo !== 'sentado') jogador.sentar(); jogador.entrarNoPC(); }
    this.fase = 'notificou';
    this.novoClipe = true;
    j.p.clipe.preparar();
    pc.abrir('clipes');
    if (shift) this.assistir();
    else {
      pc.abrir('live');
      pc.notificacao = { texto: 'ripduck_clips te mandou um clipe: "um clipe seu, b3nny" 🦆', acao: () => { pc.abrir('clipes'); this.assistir(); } };
    }
  }

  descrever(): string | null {
    if (this.fase === 'video') return 'o B3NNY está vendo um clipe que o ripduck_clips mandou, com o som todo estourado';
    if (this.fase === 'gostou') return 'o ripduck_clips perguntou ao B3NNY se ele gostou do clipe';
    if (this.fase === 'explodindo') return 'o B3NNY disse que não gostou do clipe do ripduck_clips e o PC está soltando faísca';
    return null;
  }

  encerrar(): void {
    this.agenda = [];
    this.digitando = false;
    this.pergunta = false;
    this.zumbido?.parar(0.2);
    this.zumbido = null;
    if (this.jogo.p.clipe.ativo) this.jogo.p.clipe.fechar();
    if (this.fase === 'video' || this.fase === 'gostou') this.fase = 'fim';
  }

  estado(): string {
    const j = this.jogo;
    const nomes: Record<Fase, string> = {
      nada: this.deuDica ? 'sem conversa (dica dada)' : `sem conversa · dica às ${formatarHora(this.dicaMinuto)}`,
      perguntou: 'perguntou "quer um clipe?"', esperando: `clipe às ${formatarHora(this.alvoMinuto)}`,
      notificou: 'notificação esperando', video: `CLIPE ${Math.max(0, DURACAO_CLIPE - this.tFase + 1.2).toFixed(0)}s`,
      gostou: 'perguntou "gostou?"', aliado: 'ALIADO', explodindo: 'PC EXPLODINDO', fim: j.historia.pcExplodiu ? 'PC explodiu' : 'fim',
    };
    return `RipDuck: ${nomes[this.fase]}`;
  }

  guardar(): Guardado | null {
    if (this.fase === 'video' || this.fase === 'explodindo' || this.jogo.p.clipe.ativo) return null;
    // a notificação que já chegou e a pergunta sem resposta voltam como "o clipe está para chegar"
    const espera = this.fase === 'esperando' || this.fase === 'notificou' || this.fase === 'gostou';
    return { fase: espera ? 'esperando' : this.fase === 'perguntou' ? 'nada' : this.fase, alvo: this.fase === 'esperando' ? this.alvoMinuto : 0, dica: this.dicaMinuto, deuDica: this.deuDica };
  }

  retomar(g: Guardado): void {
    const { chat, clipe } = this.jogo.p;
    this.fase = g.fase as Fase;
    this.dicaMinuto = Number(g.dica);
    this.deuDica = !!g.deuDica;
    this.abriuAntes = this.fase !== 'nada';
    if (this.fase === 'esperando') {
      this.alvoMinuto = Math.max(Number(g.alvo), this.jogo.minuto + 3);
      this.conversa = [{ meu: false, texto: 'quer um clipe seu, b3nny?' }, { meu: true, texto: 'sim' }, { meu: false, texto: 'vou mandar a qualquer hora' }];
      clipe.preparar();
    }
    if (this.fase === 'aliado') {
      chat.aliadoRipDuck = true;
      this.conversa = [{ meu: false, texto: '🦆 tô de olho no chat pra você.' }];
    }
  }

  reiniciar(): void {
    const j = this.jogo;
    this.agenda = [];
    this.relogio = 0;
    this.fase = 'nada';
    this.tFase = 0;
    this.conversa = [];
    this.digitando = false;
    this.pergunta = false;
    this.novoClipe = false;
    this.zumbido?.parar(0.1);
    this.zumbido = null;
    this.deuDica = false;
    this.abriuAntes = false;
    this.dicaMinuto = 22 * 60 + j.rnd.inteiro(20, 140);
    if (j.p.clipe.ativo) j.p.clipe.fechar();
    j.p.explosao.parar();
  }
}
