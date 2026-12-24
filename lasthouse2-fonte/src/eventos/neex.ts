import * as THREE from 'three';
import type { Evento, Guardado } from './evento';
import type { Jogo } from '../jogo/jogo';
import { FALAS_OUTROS } from '../jogo/jogo';
import { FIM_MIN, CADEIRA_POS } from '../config';
import { zonaDe, type Porta } from '../mundo/casa';
import type { Passo } from '../jogo/navegacao';
import type { Som } from '../audio/motor';
import { clamp, formatarHora } from '../util';

// NEEX (2:00): três batidas lentas na porta da frente, e ninguém pediu pizza.
// Abriu: a música corta e ele faz 5 perguntas estranhas. Cada pergunta sobe o ESTRESSE (barra à direita);
// resposta ruim sobe muito mais. Barra não encheu: ele entrega a pizza e vai embora em paz.
// Barra cheia (ou a porta nunca abriu): ele vai embora com raiva e volta antes das 6:00, arrombando a
// porta dos fundos. Aí é correr para a floresta, aguentar 30 s e voltar para casa pela luz da janela.

type Qualidade = 'bom' | 'neutro' | 'ruim';
interface Pergunta { voz: string; respostas: [string, string, string] } // bom, neutro, ruim

const PERGUNTAS: Pergunta[] = [
  { voz: 'n_q1', respostas: ['Moro sim. Tá tudo bem com você?', 'Por que você quer saber?', 'Não é da sua conta. Me dá a pizza logo.'] },
  { voz: 'n_q2', respostas: ['Lembro sim. Você é o entregador daquele vídeo. Me desculpa.', 'Desculpa, eu atendo muita gente.', 'Devia lembrar? Você é só um entregador.'] },
  { voz: 'n_q3', respostas: ['O meu chat escuta. E eu não quero que ninguém precise gritar.', 'Ninguém. A estrada é vazia.', 'Quer testar?'] },
  { voz: 'n_q4', respostas: ['Ri na hora. Depois fiquei com vergonha. Não foi engraçado pra você.', 'Nem lembro direito.', 'Até hoje eu rio. Foi o vídeo mais visto do canal.'] },
  { voz: 'n_q5', respostas: ['Não sei. Mas foi tempo demais, e a culpa foi minha.', 'Era só uma brincadeira...', 'Problema seu. Ninguém mandou esperar.'] },
  { voz: 'n_q6', respostas: ['Não. Parei. Não faço mais isso com ninguém.', 'Às vezes. O público gosta.', 'Faço. E essa aqui vai pro canal também.'] },
  { voz: 'n_q7', respostas: ['O Bennet era um personagem. Quem fez aquilo fui eu, e eu sinto muito.', 'Não sei do que você tá falando.', 'Tá. E ele mandou você ir embora.'] },
  { voz: 'n_q8', respostas: ['Ia. Você merece ouvir um pedido de desculpa cara a cara.', 'Talvez. Não sei.', 'Nunca. Eu ia chamar a polícia.'] },
  { voz: 'n_q9', respostas: ['Eu faço live de madrugada. Pra não ficar sozinho.', 'Porque eu tô acordado, ué.', 'Pra atrair gente como você.'] },
  { voz: 'n_q10', respostas: ['Tô pedindo agora. Desculpa pelo que eu fiz com você.', 'Já. Acho que já.', 'Desculpa é pra quem errou.'] },
];

const HORA_NEEX = 26 * 60; // 2:00
const NA_PORTA = new THREE.Vector3(-5.15, 0, 2.6);
const BATIDA = new THREE.Vector3(-5.15, 1.25, 2.0);
const FUNDOS_FORA = new THREE.Vector3(-2.8, 0, -5.15);
const TEMPO_RESPOSTA = 12;
const SOBREVIVER = 30;

type Fase = 'espera' | 'batendo' | 'conversa' | 'indo' | 'longe' | 'invadindo' | 'caca' | 'perdido' | 'fim';

export class EventoNeex implements Evento {
  readonly nome = 'neex';
  fase: Fase = 'espera';
  private tFase = 0;
  estresse = 0;
  private relogio = 0;
  private agenda: { t: number; f: () => void }[] = [];
  private ordem: number[] = [];
  private nPergunta = 0;
  private opcoes: { texto: string; q: Qualidade }[] = [];
  private esperando = false;
  private tResposta = 0;
  private raivoso = false;
  private voltaMin = -1;
  private bateuDeNovo = false;
  private destino = new THREE.Vector3();
  private tFora = 0;
  private tDentro = 0;
  private musicaCaca: Som | null = null;
  private rota: Passo | null = null;
  private rotaT = 0;
  private tArromba = 0;
  private ultimaPos = new THREE.Vector3();
  private tPreso = 0;
  private desvioExtra = 0;
  private ladoDesvio = 1;
  private vTmp = new THREE.Vector3();

  constructor(private jogo: Jogo) {
    const porta = jogo.p.casa.portas.frente;
    porta.aoUsar = () => {
      if (this.fase === 'batendo' && porta.alvo < 0.5) { porta.definir(1, 1.1); this.abriu(); return true; }
      if (this.fase === 'conversa' && porta.alvo > 0.5) { porta.definir(0, 2.2); this.fechouNaCara(); return true; }
      return false;
    };
    jogo.p.hud.aoEscolher = (i) => this.responder(i);
  }

  // ---------- utilidades ----------
  private depois(seg: number, f: () => void): void { this.agenda.push({ t: this.relogio + seg, f }); }

  private dizer(id: string, filtro?: number): number {
    const { neex, hud } = this.jogo.p;
    const s = neex.falar(id, 1, filtro);
    const dur = s?.duracao ?? 2;
    const f = FALAS_OUTROS[id];
    if (f) hud.legenda(filtro ? `${f[0]} (atrás da porta)` : f[0], f[1], dur, 'bennet');
    return dur;
  }

  private posJogador(alvo = this.vTmp): THREE.Vector3 {
    const j = this.jogo.p.jogador;
    if (j.modo === 'em_pe') return alvo.set(j.pos.x, 0, j.pos.z);
    return alvo.set(CADEIRA_POS.x, 0, CADEIRA_POS.z);
  }

  private bater(volume: number): void {
    this.jogo.p.audio.tocar('batida_lenta', { pos: BATIDA, volume, distRef: 1.6, bus: 'efeitos' });
  }

  // ---------- 1) as batidas ----------
  private comecar(): void {
    const { neex, chat, hud } = this.jogo.p;
    this.jogo.travarAtaque('neex');
    this.fase = 'batendo';
    this.tFase = 0;
    this.bateuDeNovo = false;
    this.raivoso = false;
    neex.mostrar(NA_PORTA.x, NA_PORTA.z, Math.PI);
    neex.segurandoCaixa = true;
    neex.luzForca = 0.25;
    neex.alvoOlhar = new THREE.Vector3(-5.15, 1.55, 1.6);
    this.bater(1);
    this.jogo.falar('p_porta_pizza', false, 3.6);
    chat.avisar('neex');
    hud.objetivo('Bateram na porta da frente (na sala).');
  }

  // ---------- 2) a conversa na porta ----------
  private abriu(): void {
    const { audio, jogador, hud, chat, neex, pc } = this.jogo.p;
    this.fase = 'conversa';
    this.tFase = 0;
    this.estresse = 0;
    this.nPergunta = 0;
    this.ordem = this.jogo.rnd.embaralhar(PERGUNTAS.map((_, i) => i)).slice(0, 5);
    audio.volumeBus('musica', 0, 0.35); // a música corta
    audio.volumeBus('ambiente', 0.3, 1);
    if (jogador.modo === 'pc') { pc.pararDeDigitar(); jogador.sairDoPC(); }
    jogador.travarPasso = true;
    hud.objetivo(null);
    hud.barra('ESTRESSE', 0);
    neex.alvoOlhar = jogador.camera.position;
    chat.grupo('neex_porta', 3, 1.5, 7);
    this.depois(1.0, () => {
      const d = this.dizer('n_pizza');
      this.depois(d + 0.7, () => this.perguntar());
    });
  }

  private perguntar(): void {
    if (this.fase !== 'conversa') return;
    const q = PERGUNTAS[this.ordem[this.nPergunta]];
    const d = this.dizer(q.voz);
    this.depois(d + 0.25, () => {
      if (this.fase !== 'conversa') return;
      const quals: Qualidade[] = ['bom', 'neutro', 'ruim'];
      this.opcoes = this.jogo.rnd.embaralhar(q.respostas.map((texto, i) => ({ texto, q: quals[i] })));
      this.jogo.p.hud.dialogo(`${this.nPergunta + 1}/5 — "${FALAS_OUTROS[q.voz][1]}"`, this.opcoes.map((o) => o.texto));
      this.esperando = true;
      this.tResposta = 0;
    });
  }

  private responder(i: number): void {
    if (!this.esperando || this.fase !== 'conversa' || !this.opcoes[i]) return;
    const { hud, chat } = this.jogo.p;
    const o = this.opcoes[i];
    this.esperando = false;
    hud.dialogo(null);
    hud.legenda('Pablo', o.texto, 2.6);
    const r = this.jogo.rnd;
    const delta = 6 + (o.q === 'bom' ? r.entre(3, 6) : o.q === 'neutro' ? r.entre(12, 16) : r.entre(34, 40));
    chat.grupo(o.q === 'ruim' ? 'neex_ruim' : o.q === 'bom' ? 'neex_bom' : 'neex_porta', o.q === 'neutro' ? 1 : 2, 0.8, 4);
    this.estressar(delta, o.q);
  }

  private semResposta(): void {
    this.esperando = false;
    this.jogo.p.hud.dialogo(null);
    this.jogo.p.hud.legenda('Pablo', '...', 1.5);
    this.estressar(26, 'ruim');
  }

  private estressar(delta: number, q: Qualidade): void {
    const { hud, neex } = this.jogo.p;
    this.estresse = Math.min(100, this.estresse + delta);
    hud.barra('ESTRESSE', this.estresse / 100);
    neex.raiva = clamp(this.estresse / 100, 0, 1) * 0.8;
    this.depois(2.6, () => {
      if (this.fase !== 'conversa') return;
      if (this.estresse >= 100) { this.explodiu(); return; }
      let d = 0;
      if (q === 'ruim') d = this.dizer('n_ruim');
      else if (q === 'bom' && this.jogo.rnd.chance(0.6)) d = this.dizer('n_bom');
      this.nPergunta++;
      if (this.nPergunta >= 5) this.depois(d + 0.8, () => this.paz());
      else this.depois(d + 0.9, () => this.perguntar());
    });
  }

  private paz(): void {
    if (this.fase !== 'conversa') return;
    const { neex, casa, hud, chat } = this.jogo.p;
    this.jogo.historia.neexCalmo = true;
    neex.raiva = 0;
    const d = this.dizer('n_paz');
    hud.barra(null);
    chat.grupo('neex_paz', 4, 1, 8);
    this.depois(0.9, () => {
      neex.segurandoCaixa = false;
      casa.caixaPizzaMesa.visible = true;
      hud.aviso('Você pegou a pizza. A caixa fica na mesa do PC.', 4);
    });
    this.depois(d + 0.6, () => this.partir(false));
  }

  private explodiu(): void {
    const { hud, neex, chat } = this.jogo.p;
    this.esperando = false;
    hud.dialogo(null);
    neex.raiva = 1;
    this.estresse = 100;
    hud.barra('ESTRESSE', 1);
    const fechada = this.jogo.p.casa.portas.frente.alvo < 0.5;
    const d = this.dizer('n_raiva', fechada ? 900 : undefined);
    chat.grupo('neex_raiva', 4, 0.6, 6);
    this.depois(d + 0.5, () => this.partir(true));
  }

  private fechouNaCara(): void {
    this.estresse = 100;
    this.jogo.p.hud.barra('ESTRESSE', 1);
    this.explodiu();
  }

  // ---------- 3) ele vai embora (em paz ou com raiva) ----------
  private partir(raivoso: boolean): void {
    const { jogador, hud, neex } = this.jogo.p;
    this.fase = 'indo';
    this.tFase = 0;
    this.raivoso = raivoso;
    this.esperando = false;
    jogador.travarPasso = false;
    hud.dialogo(null);
    hud.objetivo(null);
    this.depois(1.2, () => hud.barra(null));
    neex.alvoOlhar = null;
    neex.segurandoCaixa = !this.jogo.historia.neexCalmo;
    this.destino.set(raivoso ? -3.2 : -6.8, 0, 15);
    if (raivoso) {
      const m = this.jogo.minuto;
      let volta = m + this.jogo.rnd.entre(25, 70);
      volta = Math.min(volta, FIM_MIN - 12);
      if (volta < m + 6) volta = Math.min(m + 6, FIM_MIN - 3);
      this.voltaMin = volta;
    }
  }

  private sumiuNaEstrada(): void {
    const { neex, audio } = this.jogo.p;
    neex.desaparecer();
    this.fase = this.raivoso ? 'longe' : 'fim';
    this.tFase = 0;
    this.jogo.soltarAtaque('neex', this.raivoso ? 25 : 30);
    audio.volumeBus('musica', 0.22, 3);
    audio.volumeBus('ambiente', 0.55, 3);
  }

  // ---------- 4) a volta: arromba a porta dos fundos ----------
  private invadir(): void {
    const { neex, casa, audio, chat, hud, jogador, pc, rend, opcoes } = this.jogo.p;
    this.jogo.travarAtaque('neex');
    this.fase = 'invadindo';
    this.tFase = 0;
    this.tFora = 0;
    this.tDentro = 0;
    this.rota = null;
    this.tPreso = 0;
    casa.portas.fundos.arrombar();
    audio.tocar('arrombar', { pos: new THREE.Vector3(-2.8, 1.0, -4.67), volume: 1, distRef: 2.2, bus: 'efeitos' });
    neex.mostrar(FUNDOS_FORA.x, FUNDOS_FORA.z, 0);
    neex.segurandoCaixa = false;
    neex.raiva = 1;
    neex.luzForca = 0.45;
    neex.alvoOlhar = jogador.camera.position;
    this.depois(0.6, () => this.dizer('n_voltei'));
    this.jogo.falar('p_corre', true, 1.7);
    audio.volumeBus('musica', 0, 0.2);
    this.musicaCaca?.parar(0.1);
    this.musicaCaca = audio.tocar('perseguicao', { loop: true, volume: 0.5, bus: 'efeitos' });
    chat.avisar('neex_caca');
    chat.grupo('neex_caca', 5, 0.4, 6);
    hud.aviso('Ele arrombou a porta dos fundos! Saia pela porta da FRENTE e fuja para a floresta.', 5);
    if (jogador.modo === 'pc') { pc.pararDeDigitar(); jogador.sairDoPC(); }
    jogador.travarPasso = false;
    if (!opcoes.reduzirFlashes) rend.u.falha.value = 0.5;
    this.ultimaPos.copy(neex.pos);
  }

  private cacar(dt: number): void {
    const { neex, jogador, hud, nav, mundo, audio } = this.jogo.p;
    const pj = this.posJogador(new THREE.Vector3());
    const zj = zonaDe(pj.x, pj.z);
    if (zj === 'fora') this.tFora += dt; else this.tDentro += dt;
    const falta = Math.max(0, Math.ceil(SOBREVIVER - this.tFora));
    hud.objetivo(zj === 'fora' ? `Aguente na floresta: ${falta} s` : 'FUJA! Saia pela porta da frente', true);
    if (this.tFora >= SOBREVIVER) { this.escapou(); return; }
    const fora = zonaDe(neex.pos.x, neex.pos.z) === 'fora';
    const vel = fora ? 2.25 : Math.min(2.7, 1.5 + Math.max(0, this.tDentro - 12) * 0.06);
    this.rotaT -= dt;
    if (this.rotaT <= 0 || !this.rota) { this.rota = nav.proximo(neex.pos, pj); this.rotaT = 0.2; }
    const rota = this.rota;
    const porta: Porta | null = rota.porta;
    if (porta && porta.aberta < 0.5 && Math.hypot(neex.pos.x - porta.centro.x, neex.pos.z - porta.centro.z) < 1.05) {
      // porta fechada no caminho: ele arromba
      neex.parar();
      neex.virarPara(porta.centro);
      this.tArromba += dt;
      if (this.tArromba > 0.55) {
        this.tArromba = 0;
        porta.arrombar();
        audio.tocar('arrombar', { pos: porta.centro, volume: 0.9, distRef: 2, bus: 'efeitos' });
      }
    } else {
      this.tArromba = 0;
      const dx = rota.ponto.x - neex.pos.x, dz = rota.ponto.z - neex.pos.z;
      const n = Math.hypot(dx, dz) || 1;
      const desvio = nav.desviar(neex.pos, dx / n, dz / n, 0.3);
      if (this.desvioExtra > 0) {
        this.desvioExtra -= dt;
        desvio[0] += -dz / n * this.ladoDesvio * 1.4;
        desvio[1] += dx / n * this.ladoDesvio * 1.4;
      }
      neex.irPara(rota.ponto, vel, dt, desvio);
      mundo.colidir(neex.pos, 0.28);
      // preso num móvel ou tronco: dá a volta
      const andou = Math.hypot(neex.pos.x - this.ultimaPos.x, neex.pos.z - this.ultimaPos.z);
      if (andou < vel * dt * 0.25) this.tPreso += dt; else this.tPreso = Math.max(0, this.tPreso - dt);
      if (this.tPreso > 0.8) { this.tPreso = 0; this.desvioExtra = 0.7; this.ladoDesvio = this.jogo.rnd.chance(0.5) ? 1 : -1; }
    }
    this.ultimaPos.copy(neex.pos);
    // pegou?
    const d = Math.hypot(neex.pos.x - pj.x, neex.pos.z - pj.z);
    if (d < 0.8 && (jogador.modo !== 'em_pe' || mundo.enxerga(neex.pos, pj))) this.pegou();
  }

  private pegou(): void {
    const { neex } = this.jogo.p;
    this.musicaCaca?.parar(0.05);
    this.musicaCaca = null;
    neex.luzForca = 0.9;
    this.fase = 'fim';
    this.jogo.derrotaMonstro({
      titulo: 'O ENTREGADOR VOLTOU',
      texto: 'Ele te alcançou antes do amanhecer.',
      dica: 'Dica: na porta, responda com calma e respeito (teclas 1, 2 e 3) para o estresse não encher. Se ele voltar, saia pela porta da frente e aguente 30 segundos na floresta.',
      alvo: neex,
      taxaGrito: 0.85,
    });
  }

  // ---------- 5) floresta: ele some; a luz da janela leva de volta ----------
  private escapou(): void {
    const { neex, casa, hud, chat } = this.jogo.p;
    neex.desaparecer();
    this.musicaCaca?.parar(2.5);
    this.musicaCaca = null;
    this.jogo.neblinaAlvo = 0.09;
    casa.farolForca = 1;
    this.jogo.falar('p_luz', true, 1.8);
    hud.aviso('Ele sumiu na neblina. Siga a luz da janela para voltar para casa.', 5);
    chat.grupo('neex_floresta', 4, 1, 8);
    this.fase = 'perdido';
    this.tFase = 0;
  }

  private emCasa(): void {
    const { casa, audio, hud, chat } = this.jogo.p;
    this.jogo.falar('p_em_casa', true, 0.3);
    this.jogo.neblinaAlvo = 0.05;
    casa.farolForca = 0;
    audio.volumeBus('musica', 0.22, 4);
    audio.volumeBus('ambiente', 0.55, 3);
    this.jogo.historia.neexFugiu = true;
    chat.grupo('neex_casa', 4, 0.8, 6);
    hud.objetivo(null);
    this.jogo.soltarAtaque('neex', 30);
    this.fase = 'fim';
  }

  // ---------- quadro ----------
  atualizar(dt: number): void {
    this.relogio += dt;
    this.tFase += dt;
    for (let i = 0; i < this.agenda.length; i++) {
      const a = this.agenda[i];
      if (this.relogio >= a.t) { this.agenda.splice(i--, 1); a.f(); }
    }
    const { jogador, neex, chat, hud } = this.jogo.p;
    const m = this.jogo.minuto;
    switch (this.fase) {
      case 'espera':
        if (m >= HORA_NEEX && this.jogo.podeAtacar('neex') && jogador.modo !== 'cinematica') this.comecar();
        break;
      case 'batendo': {
        const pj = this.posJogador(new THREE.Vector3());
        // deu a volta por fora e chegou nele: a conversa começa igual
        if (zonaDe(pj.x, pj.z) === 'fora' && Math.hypot(pj.x - neex.pos.x, pj.z - neex.pos.z) < 1.7) { neex.virarPara(pj); this.abriu(); break; }
        if (this.tFase > 22 && !this.bateuDeNovo) {
          this.bateuDeNovo = true;
          this.bater(1.1);
          chat.grupo('neex', 2, 0.6, 4);
        }
        if (this.tFase > 45) {
          // nunca abriu
          hud.objetivo(null);
          const d = this.dizer('n_raiva', 900);
          chat.grupo('neex_raiva', 3, 1, 6);
          this.fase = 'conversa'; // segura o estado até a fala acabar
          this.depois(d + 0.4, () => this.partir(true));
        }
        break;
      }
      case 'conversa':
        neex.virarPara(jogador.camera.position);
        if (this.esperando) {
          this.tResposta += dt;
          hud.dialogoTempo(1 - this.tResposta / TEMPO_RESPOSTA);
          if (this.tResposta > TEMPO_RESPOSTA) this.semResposta();
        }
        break;
      case 'indo': {
        const falta = neex.irPara(this.destino, this.raivoso ? 1.5 : 1.05, dt);
        if (this.tFase > 6 || falta < 0.4) this.sumiuNaEstrada();
        break;
      }
      case 'longe':
        if (this.voltaMin > 0 && m >= this.voltaMin && this.jogo.podeAtacar('neex') && jogador.modo !== 'cinematica') this.invadir();
        break;
      case 'invadindo':
        neex.virarPara(this.posJogador(new THREE.Vector3()));
        if (this.tFase > 2.3) { this.fase = 'caca'; this.tFase = 0; }
        break;
      case 'caca':
        this.cacar(dt);
        break;
      case 'perdido': {
        const pj = this.posJogador(new THREE.Vector3());
        hud.objetivo('Volte para casa: siga a luz da janela');
        if (zonaDe(pj.x, pj.z) !== 'fora') this.emCasa();
        break;
      }
      default:
        break;
    }
  }

  tecla(k: string): boolean {
    if (this.esperando && (k === '1' || k === '2' || k === '3')) { this.responder(Number(k) - 1); return true; }
    return false;
  }

  forcar(shift: boolean): void {
    if (shift || this.fase === 'longe') {
      if (this.fase === 'caca' || this.fase === 'invadindo') return;
      this.agenda = [];
      this.jogo.p.hud.dialogo(null);
      this.jogo.p.hud.barra(null);
      this.jogo.p.jogador.travarPasso = false;
      this.raivoso = true;
      this.invadir();
      return;
    }
    if (this.fase === 'espera' || this.fase === 'fim') { this.agenda = []; this.comecar(); }
  }

  descrever(): string | null {
    switch (this.fase) {
      case 'batendo': return 'alguém bateu três vezes, bem devagar, na porta da frente. ninguém pediu pizza.';
      case 'conversa': return `o entregador de pizza do vídeo antigo está na porta fazendo perguntas estranhas para o B3NNY; o estresse dele está em ${Math.round(this.estresse)}%`;
      case 'indo': return this.raivoso ? 'o entregador foi embora com muita raiva e disse que volta antes das seis' : 'o entregador aceitou o pedido de desculpas, entregou a pizza e foi embora em paz';
      case 'invadindo':
      case 'caca': return 'o entregador arrombou a porta dos fundos e está perseguindo o B3NNY; ele precisa sair pela porta da frente e aguentar 30 segundos na floresta';
      case 'perdido': return 'o B3NNY está perdido na floresta, no meio da neblina, procurando a luz da janela de casa';
      default: return null;
    }
  }

  encerrar(): void {
    const { hud, jogador, neex } = this.jogo.p;
    this.agenda = [];
    this.esperando = false;
    this.musicaCaca?.parar(0.3);
    this.musicaCaca = null;
    hud.dialogo(null);
    hud.barra(null);
    hud.objetivo(null);
    jogador.travarPasso = false;
    if (this.jogo.fim === 'amanheceu') { neex.desaparecer(); this.fase = 'fim'; }
  }

  guardar(): Guardado | null {
    if (this.fase !== 'espera' && this.fase !== 'longe' && this.fase !== 'fim') return null;
    return { fase: this.fase, volta: this.voltaMin, raivoso: this.raivoso };
  }

  retomar(g: Guardado): void {
    this.fase = g.fase as Fase;
    this.voltaMin = Number(g.volta);
    this.raivoso = !!g.raivoso;
    this.jogo.p.casa.caixaPizzaMesa.visible = this.jogo.historia.neexCalmo;
  }

  reiniciar(): void {
    const { neex } = this.jogo.p;
    this.encerrar();
    this.fase = 'espera';
    this.tFase = 0;
    this.estresse = 0;
    this.voltaMin = -1;
    this.raivoso = false;
    neex.sumir();
    neex.segurandoCaixa = true;
    neex.alvoOlhar = null;
  }

  previsao(): number | null { return this.fase === 'longe' && this.voltaMin > 0 ? this.voltaMin : null; }

  estado(): string {
    return `Neex: ${this.fase}${this.fase === 'conversa' ? ` estresse ${Math.round(this.estresse)}%` : ''}${this.fase === 'longe' ? ` volta ${formatarHora(this.voltaMin)}` : ''}${this.fase === 'caca' ? ` fora ${this.tFora.toFixed(0)}/30 s` : ''}`;
  }
}
