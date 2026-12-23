import * as THREE from 'three';
import type { Evento, Guardado } from './evento';
import type { Jogo } from '../jogo/jogo';
import type { Som } from '../audio/motor';
import { TELA } from '../config';

// DOLLZITA (semissecreta): só aparece para quem abre o ROBLOXO no PC. Depois de um tempo no
// servidor vazio ela entra, pergunta "VAMOS JOGAR, B3NNY?" e prende o avatar num labirinto
// que muda a cada partida. 15 segundos para achar a saída verde.
// Saiu: susto na tela, mas vivo (o jogo trava e fecha). Não saiu: a cabeça dela sai do monitor.

type Fase = 'espera' | 'entrou' | 'labirinto' | 'susto_pc' | 'fim';

const TEMPO_LAB = 15;
const PASSO_BONECA = 1.5; // segundos entre os saltos dela no labirinto

export class EventoDollzita implements Evento {
  readonly nome = 'dollzita';
  fase: Fase = 'espera';
  private tFase = 0;
  private tNoJogo = 0;
  private limiar = 12;
  private veio = false;
  private tLab = 0;
  private tPasso = 0;
  private musica: Som | null = null;
  private abertoAntes = false;
  private aviso = '';
  private tAviso = 0;
  private falouRobloxo = false;
  private agenda: { t: number; f: () => void }[] = [];
  private relogio = 0;
  private pegou = 0;
  private readonly monitor = new THREE.Vector3(TELA.x, TELA.centroY, TELA.z);

  constructor(private jogo: Jogo) {
    const { pc, robloxo } = jogo.p;
    pc.definirJogo(robloxo.rt.texture);
    pc.jogoHud = (c) => robloxo.desenharHud(c, this.fase === 'labirinto' ? TEMPO_LAB - this.tLab : null, this.tAviso > 0 ? this.aviso : '');
    // durante o labirinto não dá para fechar o jogo
    pc.podeFechar = (app) => {
      if (app !== 'robloxo') return true;
      if (this.fase === 'entrou' || this.fase === 'labirinto' || this.fase === 'susto_pc') {
        this.avisar('NÃO VAI EMBORA, B3NNY.', 1.6);
        this.jogo.p.audio.tocar('erro', { pos: this.monitor, volume: 0.4 });
        return false;
      }
      return true;
    };
    robloxo.aoSom = (id: string, volume = 0.5, taxa = 1) => { this.jogo.p.audio.tocar(id, { pos: this.monitor, volume, taxa, bus: 'efeitos' }); };
  }

  private depois(seg: number, f: () => void): void { this.agenda.push({ t: this.relogio + seg, f }); }
  private avisar(texto: string, seg: number): void { this.aviso = texto; this.tAviso = seg; }

  private get usando(): boolean {
    const { jogador, pc } = this.jogo.p;
    return jogador.modo === 'pc' && pc.appAtivo === 'robloxo' && !pc.digitando && !pc.dialogo;
  }

  // ---------- música do servidor (ao contrário) ----------
  private ligarMusica(taxa: number): void {
    if (this.musica) { this.musica.fonte.playbackRate.value = taxa; return; }
    this.musica = this.jogo.p.audio.tocar('robloxo_musica', { pos: this.monitor, volume: 0.32, loop: true, taxa, bus: 'efeitos' });
  }
  private desligarMusica(): void { this.musica?.parar(0.3); this.musica = null; }

  // ---------- a Dollzita entra ----------
  private comecar(direto: boolean): void {
    const j = this.jogo;
    const { robloxo, pc, chat } = j.p;
    j.travarAtaque('dollzita');
    this.veio = true;
    this.fase = 'entrou';
    this.tFase = 0;
    if (!pc.aberto('robloxo') || pc.appAtivo !== 'robloxo') pc.abrir('robloxo');
    robloxo.servidor('Dollzita entrou no servidor.', '#ff7ab8');
    robloxo.bonecaEntra();
    pc.tituloJogo = 'ROBLOXO — Servidor: Baseplate (2/50)';
    j.p.audio.tocar('notificacao', { pos: this.monitor, volume: 0.6, taxa: 0.7 });
    this.ligarMusica(0.55);
    chat.postar(chat.qualquerNick(), 'entrou alguém no servidor', 'normal', 1.2);
    chat.postar(chat.qualquerNick(), 'DOLLZITA??', 'normal', 2.4);
    if (direto) { this.entrarNoLabirinto(); return; }
    this.depois(1.6, () => {
      robloxo.falarBoneca('VAMOS JOGAR B3NNY?');
      robloxo.servidor('Dollzita: VAMOS JOGAR B3NNY?', '#ff7ab8');
      j.voz('d_vamos', this.monitor, 1);
    });
    this.depois(4.4, () => this.entrarNoLabirinto());
  }

  private entrarNoLabirinto(): void {
    const j = this.jogo;
    const { robloxo, pc, jogador, hud, audio, opcoes } = j.p;
    if (this.fase === 'labirinto') return;
    this.fase = 'labirinto';
    this.tLab = 0;
    this.tPasso = PASSO_BONECA;
    this.pegou = 0;
    robloxo.iniciarLabirinto(Math.floor(j.rnd.next() * 1e9));
    robloxo.servidor('Partida: LABIRINTO. Tempo: 15 s.', '#ffd23f');
    pc.tituloJogo = 'ROBLOXO — Servidor: ???????? (2/50)';
    if (pc.appAtivo !== 'robloxo') pc.abrir('robloxo');
    pc.uniforms.falha.value = opcoes.reduzirFlashes ? 0.3 : 1;
    this.depois(0.35, () => { pc.uniforms.falha.value = 0; });
    audio.tocar('estatica', { pos: this.monitor, volume: 0.5 });
    audio.tocar('caixinha', { pos: this.monitor, volume: 0.5 });
    this.ligarMusica(0.8);
    if (jogador.modo !== 'pc') hud.aviso('A Dollzita te puxou para o labirinto do ROBLOXO. Volte para o PC!', 4);
  }

  private venceu(): void {
    const j = this.jogo;
    const { robloxo, audio, hud, chat, pc, opcoes } = j.p;
    this.fase = 'susto_pc';
    this.tFase = 0;
    this.desligarMusica();
    robloxo.sustoNaTela();
    // susto na tela (mais fraco: ela não sai do monitor)
    audio.tocar('susto', { pos: this.monitor, volume: 0.75, taxa: 1.35, bus: 'efeitos' });
    hud.flash(opcoes.reduzirFlashes ? 0.08 : 0.3);
    pc.uniforms.falha.value = opcoes.reduzirFlashes ? 0.25 : 0.8;
    j.historia.dollzitaVencida = true;
    chat.postar(chat.qualquerNick(), 'QUE SUSTO', 'normal', 0.5);
    chat.postar(chat.qualquerNick(), 'ele saiu!! ele saiu do labirinto', 'normal', 1.3);
    chat.postar(chat.qualquerNick(), 'o labirinto mudou sozinho??', 'normal', 2.6);
    this.depois(1.15, () => {
      pc.uniforms.falha.value = 0;
      robloxo.travar();
      this.desligarMusica();
      pc.fechar('robloxo', true);
      pc.tituloJogo = 'ROBLOXO — Servidor: Baseplate (1/50)';
      pc.dialogo = { titulo: 'ROBLOXO', texto: 'O ROBLOXO parou de funcionar.\n\nDollzita saiu do servidor.' };
      audio.tocar('erro', { pos: this.monitor, volume: 0.5 });
      this.fase = 'fim';
      j.soltarAtaque('dollzita', 30);
      robloxo.reiniciar();
    });
  }

  private perdeu(): void {
    const j = this.jogo;
    const { robloxo, pc, opcoes, dollzita } = j.p;
    this.fase = 'fim';
    this.desligarMusica();
    robloxo.servidor('TEMPO ESGOTADO.', '#ff3b3b');
    robloxo.falarBoneca('PERDEU, B3NNY.');
    pc.uniforms.falha.value = opcoes.reduzirFlashes ? 0.3 : 1;
    this.depois(0.4, () => {
      pc.uniforms.falha.value = 0;
      j.derrotaMonstro({
        titulo: 'DOLLZITA', alvo: dollzita, taxaGrito: 1.4, somExtra: 'estatica',
        texto: 'O tempo do labirinto acabou e ela saiu do monitor.',
        dica: 'Olhe o labirinto inteiro antes de andar: a saída é o quadrado verde. Se ela encostar em você, o avatar trava por um segundo: dê a volta por outro corredor.',
      });
    });
  }

  // ---------- quadro a quadro ----------
  atualizar(dt: number): void {
    const j = this.jogo;
    const { robloxo, pc, jogador, rend, chat, hud } = j.p;
    this.relogio += dt;
    this.tFase += dt;
    if (this.tAviso > 0) this.tAviso -= dt;
    if (this.agenda.length) {
      const vencidos = this.agenda.filter((a) => this.relogio >= a.t);
      if (vencidos.length) { this.agenda = this.agenda.filter((a) => this.relogio < a.t); for (const a of vencidos) a.f(); }
    }
    const aberto = pc.aberto('robloxo');
    // abriu o jogo agora
    if (aberto && !this.abertoAntes) {
      if (robloxo.modo === 'travado') robloxo.reiniciar();
      if (this.fase === 'espera' || this.fase === 'fim') this.ligarMusica(1);
      if (!this.falouRobloxo) { this.falouRobloxo = true; j.falar('p_robloxo', true, 0.6); chat.postar(chat.qualquerNick(), 'ROBLOXO kkkkk que jogo é esse', 'normal', 2); }
    }
    if (!aberto && this.abertoAntes && this.fase !== 'labirinto' && this.fase !== 'entrou') this.desligarMusica();
    this.abertoAntes = aberto;
    // entrada do avatar
    let ix = 0, iz = 0;
    if (this.usando) {
      ix = (jogador.tecla('d') || jogador.tecla('arrowright') ? 1 : 0) - (jogador.tecla('a') || jogador.tecla('arrowleft') ? 1 : 0);
      iz = (jogador.tecla('s') || jogador.tecla('arrowdown') ? 1 : 0) - (jogador.tecla('w') || jogador.tecla('arrowup') ? 1 : 0);
    }
    if (aberto) {
      robloxo.atualizar(dt, ix, iz);
      if (pc.appAtivo === 'robloxo') robloxo.render(rend.renderer, dt);
    }
    switch (this.fase) {
      case 'espera': {
        if (this.usando) this.tNoJogo += dt;
        const hora = j.minuto;
        const naHora = hora >= 22 * 60 + 30 && hora <= 29 * 60 + 40;
        if (!this.veio && this.usando && this.tNoJogo >= this.limiar && naHora && j.podeAtacar('dollzita')) this.comecar(false);
        break;
      }
      case 'labirinto': {
        this.tLab += dt;
        this.tPasso -= dt;
        if (this.tPasso <= 0) {
          this.tPasso = PASSO_BONECA;
          robloxo.bonecaAproxima();
          j.p.audio.tocar('estatica', { pos: this.monitor, volume: 0.18, taxa: 1.6 });
        }
        // ela encostou: o avatar trava e ela some para longe
        if (robloxo.distBoneca() < 3.4 && robloxo.presoAteFim()) {
          this.pegou++;
          robloxo.prender(1.1);
          robloxo.falarBoneca('PEGUEI!');
          this.depois(1.0, () => { if (this.fase === 'labirinto') { robloxo.falarBoneca(''); robloxo.bonecaRecua(3); } });
          this.tPasso = PASSO_BONECA + 1.2;
          j.p.audio.tocar('caixinha', { pos: this.monitor, volume: 0.4, taxa: 1.2 });
        }
        if (robloxo.chegou) this.venceu();
        else if (this.tLab >= TEMPO_LAB) this.perdeu();
        else if (jogador.modo !== 'pc' && Math.floor(this.tLab) !== Math.floor(this.tLab - dt) && Math.floor(this.tLab) % 4 === 0) hud.aviso(`ROBLOXO: ${Math.ceil(TEMPO_LAB - this.tLab)} s para sair do labirinto. Volte para o PC!`, 2.5);
        break;
      }
      default: break;
    }
  }

  // no labirinto o F fica colado no D: sair do PC sem querer seria perder
  get prendeF(): boolean { return this.fase === 'labirinto'; }

  tecla(k: string): boolean {
    if (!this.usando) return false;
    if (k === ' ') { this.jogo.p.robloxo.pular(); return true; }
    return ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k);
  }

  forcar(shift: boolean): void {
    const j = this.jogo;
    const { pc, jogador } = j.p;
    if (this.fase === 'labirinto' || this.fase === 'entrou' || this.fase === 'susto_pc') return;
    if (j.ataqueAtivo && j.ataqueAtivo !== 'dollzita') j.soltarAtaque(j.ataqueAtivo, 0);
    j.respiroAte = 0;
    this.veio = false;
    this.fase = 'espera';
    pc.dialogo = null;
    pc.abrir('robloxo');
    if (jogador.modo === 'sentado') jogador.entrarNoPC();
    if (shift) this.comecar(true);
    else this.tNoJogo = Math.max(this.tNoJogo, this.limiar - 2);
  }

  descrever(): string | null {
    if (this.fase === 'entrou') return 'no jogo ROBLOXO, uma boneca chamada Dollzita entrou no servidor vazio e chamou o B3NNY para jogar';
    if (this.fase === 'labirinto') return 'a Dollzita prendeu o avatar do B3NNY num labirinto no ROBLOXO; ele tem 15 segundos para sair';
    return null;
  }

  encerrar(): void {
    this.agenda = [];
    this.desligarMusica();
    this.tAviso = 0;
    if (this.fase !== 'fim' && this.fase !== 'espera') this.fase = 'fim';
  }

  estado(): string {
    const nomes: Record<Fase, string> = {
      espera: this.veio ? 'já veio' : `ROBLOXO ${this.tNoJogo.toFixed(0)}/${this.limiar.toFixed(0)}s (22:30-05:40)`,
      entrou: 'entrou no servidor', labirinto: `LABIRINTO ${Math.max(0, TEMPO_LAB - this.tLab).toFixed(1)}s · pegou ${this.pegou}x`,
      susto_pc: 'susto na tela', fim: this.jogo.historia.dollzitaVencida ? 'vencida' : 'fim',
    };
    return `Dollzita: ${nomes[this.fase]}`;
  }

  guardar(): Guardado | null {
    if (this.fase !== 'espera' && this.fase !== 'fim') return null;
    return { fase: this.fase, veio: this.veio, tNoJogo: this.tNoJogo, limiar: this.limiar, falou: this.falouRobloxo };
  }

  retomar(g: Guardado): void {
    this.fase = g.fase as Fase;
    this.veio = !!g.veio;
    this.tNoJogo = Number(g.tNoJogo);
    this.limiar = Number(g.limiar);
    this.falouRobloxo = !!g.falou;
  }

  reiniciar(): void {
    const { robloxo, pc } = this.jogo.p;
    this.agenda = [];
    this.desligarMusica();
    this.fase = 'espera';
    this.tFase = 0;
    this.tNoJogo = 0;
    this.veio = false;
    this.tAviso = 0;
    this.falouRobloxo = false;
    this.abertoAntes = false;
    this.limiar = this.jogo.rnd.entre(9, 16);
    pc.tituloJogo = 'ROBLOXO — Servidor: Baseplate (1/50)';
    robloxo.reiniciar();
  }
}
