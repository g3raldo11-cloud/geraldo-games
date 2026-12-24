import * as THREE from 'three';
import type { Evento, Guardado } from './evento';
import type { Jogo } from '../jogo/jogo';
import { FALAS_OUTROS } from '../jogo/jogo';
import { CADEIRA_POS, TELA } from '../config';
import { zonaDe } from '../mundo/casa';
import { PainelStef, type Foto, type Resultado } from '../pc/minijogos';
import { Fotografo } from '../pc/fotos';
import { julgarSemIA } from '../chat/ia';
import type { Veredito } from '../chat/prompt';
import { MOD, R } from '../chat/respostas';
import type { Msg } from '../chat/chat';
import type { Som } from '../audio/motor';
import { formatarHora } from '../util';

// STEF (no chat desde as 22:00): a primeira seguidora do Bennet. Nunca perdeu uma live.
// Quer ser amiga do B3NNY e não deixa ninguém xingar ele: quem xinga some da lista de espectadores.
// As perguntas vão ficando estranhas; a última é "VOCÊ É GADO?". A IA avalia a resposta:
// agradou = ela pula para a parte da porta; grossa ou fria = o monitor chia e ela sai da tela, rastejando.
// Defesa: ignorar. Vencer 3 minijogos no PC enquanto ela insiste. Olhar para ela enche a barra OLHAR.
// Mais tarde ela bate na porta imitando a voz da psicóloga. NÃO ABRIR. Aguentou: ela some de vez.
// A pista é o ritmo: as batidas dela são rápidas e tortas; as do Neex são três e lentas.

type Fase = 'espera' | 'chat' | 'pergunta' | 'julgando' | 'saindo' | 'jogos' | 'voltando' | 'antes_porta' | 'porta' | 'abriu' | 'fim';

const NICK = 'stef_sempre_aqui';
const COR = '#e9ecef';
const PERGUNTA_FINAL = 'VOCÊ É GADO?';
const HORA_CHEGA = 22 * 60;
const ESPERA_RESPOSTA = 25;
const TEMPO_PORTA = 55;
const BATIDA = new THREE.Vector3(-5.15, 1.25, 2.0);
const NA_PORTA = new THREE.Vector3(-5.15, 0, 2.38);
// do lado esquerdo de quem está sentado no PC
const AO_LADO = new THREE.Vector3(CADEIRA_POS.x - 0.62, 0, CADEIRA_POS.z - 0.14);
const TELA_POS = new THREE.Vector3(TELA.x, TELA.centroY, TELA.z);
const XINGOU = /(chat[oa]|horr[ií]vel|palha[cç]o|ruim|fake|sem gra[cç]a|lixo|fraco|idiota|bob[oa]|odeio|p[eé]ssim)/i;
const SOBRE_ELE = /(b3nny|benny|live|canal|\bvc\b|voc[eê]|esse cara)/i;

// fotos da casa para o captcha (de onde, para onde)
interface Vista { cam: THREE.Vector3; alvo: THREE.Vector3 }
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const VISTAS: Vista[] = [
  { cam: v3(1.6, 1.55, 1.3), alvo: v3(-0.6, 1.0, -1.2) },
  { cam: v3(-1.6, 1.6, 1.25), alvo: v3(1.2, 0.9, -0.6) },
  { cam: v3(-1.9, 1.6, 0.1), alvo: v3(1.5, 1.0, 0.4) },
  { cam: v3(-2.75, 1.6, 1.45), alvo: v3(-2.75, 1.1, -3.5) },
  { cam: v3(-2.75, 1.6, -4.3), alvo: v3(-2.8, 1.1, 1.0) },
  { cam: v3(-1.85, 1.6, -3.1), alvo: v3(0.2, 1.0, -3.3) },
  { cam: v3(-3.7, 1.6, 1.4), alvo: v3(-6.5, 1.0, -3.5) },
  { cam: v3(-6.7, 1.6, -4.3), alvo: v3(-4.0, 1.0, 1.2) },
  { cam: v3(-5.1, 1.6, 5.2), alvo: v3(-5.1, 1.2, 1.9) },
  { cam: v3(1.1, 1.6, 5.0), alvo: v3(1.15, 1.4, 1.9) },
  { cam: v3(-1.0, 1.6, -8.0), alvo: v3(-1.5, 1.0, -4.7) },
];

export class EventoStef implements Evento {
  readonly nome = 'stef';
  fase: Fase = 'espera';
  private tFase = 0;
  private relogio = 0;
  private agenda: { t: number; f: () => void }[] = [];
  private noite = 0;
  // chat
  private horaPergunta = 24 * 60;
  private horasEstranhas: number[] = [];
  private nEstranha = 0;
  private proxAmiga = 0;
  private proxXinga = 0;
  private proxComenta = 0;
  private protegendo = false;
  private haters = new Set<string>();
  private tPergunta = -1;
  private respondeu = false;
  // jogos
  painel: PainelStef;
  olhar = 0;
  private olhando = false;
  private proxInclinar = 0;
  private tInclinar = -1;
  private durInclinar = 3;
  private proxInsiste = 0;
  private proxPlateia = 0;
  private sussurros = 0;
  private proxSussurro = 0;
  private fotografo: Fotografo | null = null;
  private fotos: Foto[] = [];
  private rosto: HTMLCanvasElement | null = null;
  // as fotos são tiradas uma por quadro (no meio da estática), para não travar o jogo
  private filaFotos: (() => void)[] | null = null;
  private fotosPedidas = false;
  private chiado: Som | null = null;
  // porta
  private horaPorta = 28 * 60;
  private avisouChegando = 0;
  private proxBatida = 0;
  private vTmp = new THREE.Vector3();
  private vTmp2 = new THREE.Vector3();
  private vCur = new THREE.Vector3();

  constructor(private jogo: Jogo) {
    const { chat, pc, casa, audio } = jogo.p;
    this.painel = new PainelStef(
      (id, volume = 0.5, taxa = 1) => { audio.tocar(id, { pos: TELA_POS, volume, taxa, bus: 'efeitos', distRef: 0.8 }); },
      pc.cursor,
    );
    this.painel.aoVencerTudo = () => this.venceuJogos();
    this.painel.aoResultado = (r) => this.resultadoJogo(r);
    chat.ouvir((m) => this.viuMensagem(m));
    chat.aoResponderStef = (pergunta, resposta) => this.respondido(pergunta, resposta);
    // a porta da frente também é do Neex: quem não estiver batendo deixa passar
    const porta = casa.portas.frente;
    const anterior = porta.aoUsar;
    porta.aoUsar = () => {
      if (this.fase === 'porta' && porta.alvo < 0.5) { this.abriuPorta(); return true; }
      return anterior ? anterior() : false;
    };
  }

  // ---------- utilidades ----------
  private depois(seg: number, f: () => void): void {
    const n = this.noite;
    this.agenda.push({ t: this.relogio + seg, f: () => { if (n === this.noite) f(); } });
  }

  private escrever(texto: string, atraso = 0): void { this.jogo.p.chat.postar(NICK, texto, 'stef', atraso, COR); }

  private escolher(grupo: string): string { return this.jogo.p.chat.escolher(grupo, R[grupo]); }

  private legenda(id: string, dur: number, atras = false): void {
    const f = FALAS_OUTROS[id];
    if (f) this.jogo.p.hud.legenda(atras ? `${f[0]} (atrás da porta)` : f[0], f[1], dur, 'bennet');
  }

  private camera(): THREE.PerspectiveCamera { return this.jogo.p.jogador.camera; }

  // o jogador está olhando para este ponto? (cone de 25° e nada na frente)
  private vendo(p: THREE.Vector3, cone = 25): boolean {
    const cam = this.camera();
    const o = cam.getWorldPosition(this.vTmp);
    const d = this.vTmp2.copy(p).sub(o);
    const dist = d.length();
    if (dist > 7 || dist < 1e-3) return false;
    const f = cam.getWorldDirection(this.vCur);
    if (f.dot(d.divideScalar(dist)) < Math.cos(THREE.MathUtils.degToRad(cone))) return false;
    return this.jogo.p.mundo.enxerga(o.clone(), p.clone());
  }

  // ---------- 1) chegou no chat ----------
  private chegar(): void {
    const { chat } = this.jogo.p;
    const r = this.jogo.rnd;
    this.fase = 'chat';
    this.tFase = 0;
    chat.stefAtiva = true;
    this.escrever(this.escolher('stef_oi'));
    if (r.chance(0.6)) this.escrever(this.escolher('stef_amiga'), r.entre(4, 8));
    chat.grupo('stef_chat', 1, 6, 12);
    this.proxAmiga = this.relogio + r.entre(35, 60);
    this.proxXinga = this.relogio + r.entre(40, 70);
    this.proxComenta = this.relogio + r.entre(90, 140);
  }

  private atualizarChat(m: number): void {
    const { chat } = this.jogo.p;
    const r = this.jogo.rnd;
    if (chat.caiu) return;
    if (this.relogio > this.proxAmiga) { this.proxAmiga = this.relogio + r.entre(40, 75); this.escrever(this.escolher('stef_amiga')); }
    if (this.relogio > this.proxComenta) { this.proxComenta = this.relogio + r.entre(100, 160); chat.grupo('stef_chat', 1, 0.5, 3); }
    if (this.relogio > this.proxXinga && !this.protegendo) {
      // alguém xinga o B3NNY (a Stef vai "cuidar disso")
      this.proxXinga = this.relogio + r.entre(75, 130);
      const nick = chat.qualquerNick();
      this.haters.add(nick);
      chat.postar(nick, this.escolher('xinga_b3nny'), 'normal', 0);
    }
    if (this.fase !== 'chat') return;
    if (this.nEstranha < this.horasEstranhas.length && m >= this.horasEstranhas[this.nEstranha]) {
      const q = R.stef_estranha[Math.min(this.nEstranha, R.stef_estranha.length - 1)];
      this.nEstranha++;
      this.escrever(q);
      this.depois(1.2, () => { chat.ultimaMsgStef = q; });
      if (r.chance(0.5)) chat.grupo('stef_chat', 1, 3, 7);
    }
    if (m >= this.horaPergunta && this.jogo.podeAtacar('stef') && this.jogo.p.jogador.modo !== 'cinematica') this.perguntar();
  }

  // quem xinga o B3NNY some da lista de espectadores
  private viuMensagem(m: Msg): void {
    if (!this.jogo.p.chat.stefAtiva || this.protegendo || m.tipo !== 'normal' || m.nick === NICK) return;
    const ehHater = this.haters.has(m.nick);
    if (!ehHater && !(XINGOU.test(m.texto) && SOBRE_ELE.test(m.texto))) return;
    this.haters.delete(m.nick);
    this.protegendo = true;
    const { chat } = this.jogo.p;
    const r = this.jogo.rnd;
    const nick = m.nick;
    this.escrever(this.escolher('stef_protege').replace('{nick}', nick), r.entre(1.4, 2.4));
    this.depois(r.entre(4, 5.5), () => {
      chat.banir(nick);
      chat.postar(chat.qualquerNick(), this.escolher('sumiu_da_lista').replace('{nick}', nick), 'normal', r.entre(3, 7));
      this.protegendo = false;
    });
  }

  private respondido(pergunta: string, resposta: string): void {
    const { chat } = this.jogo.p;
    if (pergunta === PERGUNTA_FINAL) {
      if (this.fase === 'pergunta' && !this.respondeu) this.julgar(resposta);
      return;
    }
    if (this.fase !== 'chat' && this.fase !== 'antes_porta') return;
    // uma das perguntas estranhas: ela reage (uma vez por pergunta)
    chat.ultimaMsgStef = '';
    const v = julgarSemIA(resposta);
    this.escrever(this.escolher(v === 'agradou' ? 'stef_reage_bem' : 'stef_reage_mal'), this.jogo.rnd.entre(1.5, 3));
  }

  // ---------- 2) a pergunta final ----------
  private perguntar(): void {
    const { chat, hud } = this.jogo.p;
    this.jogo.travarAtaque('stef');
    this.fase = 'pergunta';
    this.tFase = 0;
    this.respondeu = false;
    this.tPergunta = -1;
    chat.ultimaMsgStef = '';
    this.escrever('B3NNY.');
    this.escrever('me responde uma coisa.', 1.6);
    this.escrever(PERGUNTA_FINAL, 3.4);
    this.depois(3.5, () => {
      chat.ultimaMsgStef = PERGUNTA_FINAL;
      this.tPergunta = 0;
      hud.objetivo('A Stef perguntou no chat: "VOCÊ É GADO?" — responda (Enter no PC ou M no microfone)');
    });
    chat.grupo('stef_gado', 3, 4.5, 10);
    chat.fixo('certo', 'cuidado com o que vc responde pra ela.', 8);
  }

  private julgar(resposta: string): void {
    const { chat, hud } = this.jogo.p;
    this.respondeu = true;
    this.fase = 'julgando';
    this.tFase = 0;
    chat.ultimaMsgStef = '';
    hud.objetivo(null);
    if (!resposta) { this.decidir('frio'); return; }
    const n = this.noite;
    const ia = chat.ia;
    if (!ia) { this.decidir(julgarSemIA(resposta)); return; }
    void ia.julgarStef({ tipo: 'stef', pergunta: PERGUNTA_FINAL, resposta }).then((v) => {
      if (n !== this.noite || this.fase !== 'julgando') return;
      this.decidir(v ?? julgarSemIA(resposta));
    }).catch(() => { if (n === this.noite && this.fase === 'julgando') this.decidir(julgarSemIA(resposta)); });
  }

  private decidir(v: Veredito): void {
    if (this.fase !== 'julgando') return;
    const { chat } = this.jogo.p;
    const r = this.jogo.rnd;
    if (v === 'agradou') {
      this.escrever('eu sabia 🥰🥰', r.entre(0.8, 1.6));
      this.escrever('a gente vai ser amigos pra sempre ❤', r.entre(3, 4));
      this.escrever('um dia eu vou te visitar.', r.entre(6, 7.5));
      chat.grupo('stef_agradou', 3, 2, 9);
      this.agendarPorta();
      this.jogo.soltarAtaque('stef', 20);
      return;
    }
    if (v === 'grosso') {
      this.escrever('por que vc fala assim comigo?', r.entre(0.8, 1.4));
      this.escrever('eu só queria ser sua amiga.', r.entre(2.6, 3.2));
    } else {
      this.escrever('...', r.entre(0.8, 1.4));
      this.escrever('tá.', r.entre(2.4, 3));
    }
    this.depois(4, () => this.sair());
  }

  // ---------- 3) o monitor chia e ela sai da tela ----------
  private sair(): void {
    const { pc, chat, audio, stef } = this.jogo.p;
    this.jogo.travarAtaque('stef');
    this.fase = 'saindo';
    this.tFase = 0;
    pc.pararDeDigitar();
    chat.tensao = 'ataque';
    chat.ultimaMsgStef = '';
    this.jogo.p.hud.objetivo(null);
    this.chiado?.parar(0.1);
    this.chiado = audio.tocar('estatica', { pos: TELA_POS, loop: true, volume: 0.2, bus: 'efeitos', distRef: 0.8 });
    chat.grupo('stef_saindo', 5, 1.2, 6);
    stef.sumir();
    this.fotosPedidas = false;
    this.filaFotos = null;
    // quem está sentado fica preso na cadeira olhando ela sair
    if (this.jogo.p.jogador.modo === 'sentado' || this.jogo.p.jogador.modo === 'pc') this.jogo.p.jogador.cadeiraTravada = true;
    this.jogo.pcBloqueado = true;
  }

  // monta a fila de fotos: a casa de vários cantos (metade com ela parada no meio) e o rosto dela
  private prepararFotos(): void {
    const { rend, cena, jogador, lanterna, stef, mundo } = this.jogo.p;
    if (!this.fotografo) this.fotografo = new Fotografo(rend.renderer, cena, jogador.camera, lanterna, (sim) => this.jogo.p.visao.mostrarTudo(sim));
    const f = this.fotografo;
    const r = this.jogo.rnd;
    const vistas = r.embaralhar([...VISTAS]);
    const hora = (): string => `22/12 0${r.inteiro(1, 4)}:${String(r.inteiro(0, 59)).padStart(2, '0')}`;
    this.fotos = [];
    this.rosto = null;
    const fila: (() => void)[] = vistas.map((v, i) => () => {
      const cam = v.cam.clone();
      cam.y += mundo.chao(cam.x, cam.z);
      const alvo = v.alvo.clone();
      alvo.y += mundo.chao(alvo.x, alvo.z);
      let comStef = i % 2 === 0;
      if (comStef) {
        const p = this.lugarNaFoto(cam, alvo);
        if (p) stef.posarParaFoto(p, Math.atan2(cam.x - p.x, cam.z - p.z), cam);
        else comStef = false;
      }
      if (!comStef) stef.sumir();
      try { this.fotos.push({ img: f.tirar(cam, alvo, 300, 210, { carimbo: hora(), exposicao: 1.7 }), stef: comStef }); } catch { /* sem foto */ }
      stef.sumir();
    });
    // o rosto dela (bem de perto, no corredor escuro)
    fila.push(() => {
      stef.posarParaFoto(v3(-2.75, 0, -2.2), 0, v3(-2.75, 1.5, -1.4));
      const cab = stef.cabeca(new THREE.Vector3());
      try { this.rosto = f.tirar(cab.clone().add(v3(0.02, 0.02, 0.62)), cab, 240, 240, { fov: 34, flash: 5, exposicao: 1.9, grao: 14 }); } catch { this.rosto = null; }
      stef.sumir();
    });
    this.filaFotos = fila;
  }

  private tirarFotos(todas: boolean): void {
    const fila = this.filaFotos;
    if (!fila) return;
    do {
      const f = fila.shift();
      if (!f) break;
      f();
    } while (todas);
    if (!fila.length) this.filaFotos = null;
  }

  // onde ela fica de pé para aparecer inteira na foto
  private lugarNaFoto(cam: THREE.Vector3, alvo: THREE.Vector3): THREE.Vector3 | null {
    const { mundo } = this.jogo.p;
    const dir = alvo.clone().sub(cam).setY(0).normalize();
    const lado = new THREE.Vector3(-dir.z, 0, dir.x);
    for (const d of [2.3, 1.9, 2.8, 3.3, 1.6]) {
      for (const o of [0.35, -0.35, 0, 0.7, -0.7]) {
        const p = cam.clone().addScaledVector(dir, d).addScaledVector(lado, o);
        p.y = mundo.chao(p.x, p.z);
        if (!mundo.livre(p, 0.28)) continue;
        if (zonaDe(p.x, p.z) !== zonaDe(cam.x, cam.z)) continue;
        if (!mundo.enxerga(cam.clone(), new THREE.Vector3(p.x, p.y + 1.35, p.z))) continue;
        return p;
      }
    }
    return null;
  }

  private atualizarSaida(): void {
    const { pc, stef, rend, opcoes, hud } = this.jogo.p;
    const t = this.tFase;
    const flashes = opcoes.reduzirFlashes ? 0.35 : 1;
    // as fotos: uma por quadro logo no começo do chiado; o que sobrar sai tudo antes de ela aparecer
    if (t > 0.12 && !this.fotosPedidas) { this.fotosPedidas = true; this.prepararFotos(); }
    if (this.filaFotos) this.tirarFotos(t > 0.82);
    // o susto empurra o Pablo para trás: sai do PC e olha a tela de longe
    if (t > 0.8 && this.jogo.p.jogador.modo === 'pc') this.jogo.p.jogador.sairDoPC();
    pc.uniforms.falha.value = Math.min(1, 0.25 + t * 0.25) * flashes;
    pc.uniforms.ruidoCam.value = 0.8;
    this.chiado?.ganho.gain.setTargetAtTime(Math.min(0.85, 0.2 + t * 0.2), 0, 0.1);
    if (t > 0.9 && stef.modo !== 'saindo') stef.sairDaTela();
    if (stef.modo === 'saindo') {
      const e = Math.min(1, Math.max(0, (t - 0.9) / 2.4));
      stef.emergir = e * e * (3 - 2 * e);
      stef.investida = Math.min(1, Math.max(0, (t - 3.3) / 0.6));
      if (t > 3.0) rend.u.falha.value = Math.max(rend.u.falha.value, 0.15 * flashes);
    }
    if (t > 3.9) {
      hud.flash(0.55);
      rend.u.falha.value = 0.6 * flashes;
      this.chiado?.parar(0.15);
      this.chiado = null;
      pc.uniforms.falha.value = 0;
      pc.uniforms.ruidoCam.value = 0;
      this.comecarJogos();
    }
  }

  // ---------- 4) os minijogos (sem olhar para ela) ----------
  private comecarJogos(): void {
    const { pc, stef, hud, chat, jogador } = this.jogo.p;
    const r = this.jogo.rnd;
    this.fase = 'jogos';
    this.tFase = 0;
    this.olhar = 0;
    this.tInclinar = -1;
    this.proxInclinar = r.entre(5, 8);
    this.proxInsiste = r.entre(3, 6);
    this.proxPlateia = r.entre(5, 9);
    this.sussurros = 0;
    this.proxSussurro = r.entre(6, 10);
    jogador.cadeiraTravada = false;
    this.jogo.pcBloqueado = false;
    if (jogador.modo === 'sentado') jogador.entrarNoPC();
    stef.ficarPerto(AO_LADO, this.rumoPara(AO_LADO));
    this.painel.rosto = this.rosto;
    this.painel.fotos = this.fotos;
    this.painel.comecar();
    pc.sobreposicao = this.painel;
    pc.pararDeDigitar();
    pc.marcarSujo();
    hud.barra('OLHAR', 0);
    hud.objetivo('Vença 3 jogos no PC sem olhar para a Stef', true);
    if (jogador.modo !== 'pc') hud.aviso('Volte para o PC e jogue. Não olhe para ela.', 3.5);
    this.jogo.falar('p_nao_olha_stef', true, 0.9);
    chat.fixo('certo', 'não olha pra ela. ganha os 3 jogos no PC.', 2.5);
    this.escrever('joga comigo B3NNY ❤', 1.5);
  }

  private rumoPara(p: THREE.Vector3): number {
    const c = this.camera().position;
    return Math.atan2(c.x - p.x, c.z - p.z);
  }

  private resultadoJogo(r: Resultado): void {
    const { chat } = this.jogo.p;
    const rr = this.jogo.rnd;
    if (r === 'venceu') {
      chat.grupo('stef_jogo_ganhou', rr.inteiro(1, 2), 0.3, 2);
      if (this.painel.vitorias < this.painel.precisa) this.escrever(rr.um(['de novo.', 'mais uma.', 'hehe. de novo.']), rr.entre(0.8, 1.6));
    } else {
      chat.grupo('stef_jogo_perdeu', rr.inteiro(1, 2), 0.3, 2);
      this.escrever(rr.um(['hehe 🙂', 'de novo ❤', 'perdeu. fica mais.']), rr.entre(0.6, 1.4));
    }
  }

  private atualizarJogos(dt: number): void {
    const { jogador, stef, hud, chat, mundo } = this.jogo.p;
    const r = this.jogo.rnd;
    this.painel.atualizar(dt);
    if (this.fase !== 'jogos') return; // venceu os 3 neste quadro
    const cam = this.camera();
    // onde ela fica: do lado da cadeira; se o jogador sai andando, ela aparece atrás dele
    if (jogador.modo === 'em_pe') {
      const pj = jogador.pos;
      const d = Math.hypot(pj.x - stef.pos.x, pj.z - stef.pos.z);
      if (d > 2.4 && !this.vendo(stef.cabeca(this.vTmp).clone(), 40)) {
        const f = cam.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
        const lado = new THREE.Vector3(-f.z, 0, f.x);
        busca: for (const dist of [1.1, 0.9, 1.4]) for (const o of [0, 0.5, -0.5]) {
          const p = new THREE.Vector3(pj.x - f.x * dist + lado.x * o, 0, pj.z - f.z * dist + lado.z * o);
          p.y = mundo.chao(p.x, p.z);
          if (!mundo.livre(p, 0.25) || zonaDe(p.x, p.z) !== zonaDe(pj.x, pj.z)) continue;
          stef.pos.copy(p);
          break busca;
        }
      }
      stef.rumo = Math.atan2(pj.x - stef.pos.x, pj.z - stef.pos.z);
    } else if (stef.pos.distanceTo(AO_LADO) > 0.05 && !this.vendo(stef.cabeca(this.vTmp).clone(), 40)) {
      stef.pos.copy(AO_LADO);
      stef.rumo = this.rumoPara(AO_LADO);
    }
    // no PC ela enfia a cabeça na frente da tela de vez em quando
    const noPC = jogador.modo === 'pc';
    if (noPC) {
      if (this.tInclinar < 0) {
        this.proxInclinar -= dt;
        if (this.proxInclinar <= 0) { this.tInclinar = 0; this.durInclinar = r.entre(2.5, 4); }
      } else {
        this.tInclinar += dt;
        if (this.tInclinar > this.durInclinar + 1.6) { this.tInclinar = -1; this.proxInclinar = r.entre(6, 11); }
      }
      const ti = this.tInclinar;
      stef.inclinar = ti < 0 ? 0 : Math.min(1, ti / 0.8, Math.max(0, (this.durInclinar + 1.6 - ti) / 0.8));
      const f = cam.getWorldDirection(this.vTmp2);
      const esq = new THREE.Vector3(f.z, 0, -f.x).normalize();
      stef.alvoInclinar.copy(cam.position).addScaledVector(f, 0.3).addScaledVector(esq, 0.17);
      stef.alvoInclinar.y -= 0.03;
    } else {
      stef.inclinar = Math.max(0, stef.inclinar - dt * 2);
      this.tInclinar = -1;
    }
    // olhando para ela?
    const cab = stef.cabeca(new THREE.Vector3());
    let olha3D = false;
    if (noPC) {
      if (stef.inclinar > 0.35) {
        // o cursor está em cima do rosto dela (que está na frente da tela)?
        const pc = this.jogo.p.pc;
        const cur = this.vCur.set(TELA.x + (pc.cursor.x / 1280 - 0.5) * TELA.largura, TELA.centroY + (0.5 - pc.cursor.y / 720) * TELA.altura, TELA.z);
        const o = cam.position;
        const a = cur.clone().sub(o).normalize();
        const b = cab.clone().sub(o);
        const dist = b.length();
        olha3D = a.angleTo(b) < Math.atan(0.12 / Math.max(0.05, dist));
      }
    } else olha3D = this.vendo(cab, 25);
    const olhaImg = noPC && this.painel.olhando;
    this.olhando = olha3D || olhaImg;
    if (olha3D) this.olhar += dt * 0.36;
    else if (olhaImg) this.olhar += dt * 0.15;
    else this.olhar = Math.max(0, this.olhar - dt * 0.1);
    hud.barra('OLHAR', Math.min(1, this.olhar));
    if (this.olhar >= 1) { this.olhou(); return; }
    // ela insiste
    this.proxInsiste -= dt;
    if (this.proxInsiste <= 0) { this.proxInsiste = r.entre(6, 10); this.escrever(this.escolher('stef_insiste')); }
    this.proxPlateia -= dt;
    if (this.proxPlateia <= 0) { this.proxPlateia = r.entre(8, 14); chat.grupo('stef_jogos', r.inteiro(1, 2), 0.2, 2); }
    this.proxSussurro -= dt;
    if (this.proxSussurro <= 0 && this.sussurros < 2) {
      this.sussurros++;
      this.proxSussurro = r.entre(14, 22);
      const s = stef.falar('s_fica', 0.85);
      this.legenda('s_fica', s?.duracao ?? 2);
    }
  }

  private olhou(): void {
    const { stef } = this.jogo.p;
    this.fase = 'fim';
    this.jogo.derrotaMonstro({
      titulo: 'Você olhou para a Stef.',
      texto: 'Ela só queria que você olhasse para ela. Agora ela não vai mais embora.',
      dica: 'Nos jogos dela, ignore: não vire para ela e não deixe o mouse em cima do rosto dela (a barra OLHAR enche). Vença 3 jogos.',
      alvo: stef, taxaGrito: 1.3,
    });
  }

  private venceuJogos(): void {
    const { pc, hud, stef, chat } = this.jogo.p;
    this.fase = 'voltando';
    this.tFase = 0;
    pc.sobreposicao = null;
    pc.marcarSujo();
    hud.barra(null);
    hud.objetivo(null);
    stef.inclinar = 0;
    const s = stef.falar('s_amigos', 0.9);
    const d = s?.duracao ?? 2;
    this.legenda('s_amigos', d);
    this.depois(d + 0.4, () => {
      // volta para dentro da tela num chiado
      stef.desaparecer();
      pc.uniforms.falha.value = 0.7 * (this.jogo.p.opcoes.reduzirFlashes ? 0.35 : 1);
      this.jogo.p.audio.tocar('estatica', { pos: TELA_POS, volume: 0.7, bus: 'efeitos', distRef: 0.8 });
      chat.grupo('stef_foi', 3, 1, 6);
      chat.tensao = 'calmo';
    });
    this.depois(d + 1.4, () => {
      pc.uniforms.falha.value = 0;
      this.agendarPorta();
      this.jogo.soltarAtaque('stef', 30);
    });
  }

  // ---------- 5) mais tarde, na porta ----------
  private agendarPorta(): void {
    const m = this.jogo.minuto;
    const base = this.jogo.rnd.entre(27 * 60, 28 * 60 + 30);
    this.horaPorta = Math.round(Math.min(29 * 60 + 20, Math.max(base, m + 40)));
    this.avisouChegando = 0;
    this.fase = 'antes_porta';
    this.tFase = 0;
  }

  private comecarPorta(): void {
    const { casa, chat, hud } = this.jogo.p;
    const r = this.jogo.rnd;
    this.jogo.travarAtaque('stef');
    this.fase = 'porta';
    this.tFase = 0;
    const porta = casa.portas.frente;
    if (porta.alvo > 0.5) porta.definir(0, 2.4); // a porta fecha sozinha antes das batidas
    this.bater(porta.alvo > 0.5 ? 1.2 : 0);
    this.proxBatida = r.entre(6.5, 8.5);
    hud.objetivo('Bateram na porta da frente (na sala).');
    chat.grupo('stef_porta', 3, 2, 9);
    chat.fixo('certo', 'presta atenção no ritmo das batidas.', 10);
    this.depois(5, () => {
      const s = this.vozNaPorta('s_doutora');
      this.depois((s?.duracao ?? 4) + 0.8, () => this.jogo.falar('p_doutora_nao', true));
    });
    this.depois(28, () => { this.vozNaPorta('s_abre'); });
  }

  private bater(atraso = 0): void {
    this.jogo.p.audio.tocar('batida_torta', { pos: BATIDA, volume: 1, distRef: 1.6, bus: 'efeitos', atraso, taxa: 0.95 + this.jogo.rnd.next() * 0.12 });
  }

  private vozNaPorta(id: string): Som | null {
    const s = this.jogo.p.audio.tocar(id, { pos: BATIDA, volume: 1, bus: 'vozes', distRef: 1.2, filtro: 1400 });
    this.legenda(id, s?.duracao ?? 3, true);
    return s;
  }

  private atualizarPorta(dt: number): void {
    this.proxBatida -= dt;
    if (this.proxBatida <= 0 && this.tFase < TEMPO_PORTA - 6) {
      this.proxBatida = this.tFase > 38 ? this.jogo.rnd.entre(3.5, 5) : this.jogo.rnd.entre(6.5, 8.5);
      this.bater();
    }
    if (this.tFase > TEMPO_PORTA) this.desistiu();
  }

  // aguentou: ela some de vez
  private desistiu(): void {
    const { chat, hud } = this.jogo.p;
    this.fase = 'fim';
    hud.objetivo(null);
    chat.postar(NICK, 'tudo bem. eu entendo.', 'stef', 1.5, COR);
    chat.postar(MOD.nick, `${NICK} saiu da live.`, 'mod', 4.5, MOD.cor);
    chat.grupo('stef_porta_foi', 3, 5.5, 11);
    this.depois(4.6, () => { chat.stefAtiva = false; chat.mudarPublico(-1); });
    this.jogo.soltarAtaque('stef', 25);
  }

  // abriu: era ela
  private abriuPorta(): void {
    const { casa, stef, jogador } = this.jogo.p;
    this.fase = 'abriu';
    casa.portas.frente.definir(1, 1.3);
    stef.naPorta(NA_PORTA, Math.atan2(jogador.camera.position.x - NA_PORTA.x, jogador.camera.position.z - NA_PORTA.z));
    this.jogo.p.audio.tocar('estatica', { pos: NA_PORTA.clone().setY(1.5), volume: 0.5, bus: 'efeitos', distRef: 1 });
    this.depois(0.6, () => {
      this.jogo.derrotaMonstro({
        titulo: 'Não era a doutora.',
        texto: 'Era a Stef, imitando a voz da psicóloga. Você abriu a porta.',
        dica: 'A Stef bate rápido e torto; o Neex bate três vezes, devagar. Quando for ela, não abra: aguente até ela desistir.',
        alvo: stef, taxaGrito: 1.2,
      });
    });
  }

  // ---------- quadro ----------
  atualizar(dt: number): void {
    this.relogio += dt;
    this.tFase += dt;
    for (let i = 0; i < this.agenda.length; i++) {
      const a = this.agenda[i];
      if (this.relogio >= a.t) { this.agenda.splice(i--, 1); a.f(); }
    }
    const { jogador } = this.jogo.p;
    const m = this.jogo.minuto;
    switch (this.fase) {
      case 'espera':
        if (m >= HORA_CHEGA) this.chegar();
        break;
      case 'chat':
        this.atualizarChat(m);
        break;
      case 'pergunta':
        if (this.tPergunta >= 0) {
          this.tPergunta += dt;
          if (this.tPergunta > ESPERA_RESPOSTA && !this.respondeu) this.julgar('');
        }
        break;
      case 'julgando':
        // a IA demorou demais: decide sozinho
        if (this.tFase > 14) this.decidir('frio');
        break;
      case 'saindo':
        this.atualizarSaida();
        break;
      case 'jogos':
        this.atualizarJogos(dt);
        break;
      case 'antes_porta':
        this.atualizarChat(m);
        if (this.avisouChegando === 0 && m >= this.horaPorta - 8) { this.avisouChegando = 1; this.escrever('tô chegando ❤'); }
        if (this.avisouChegando === 1 && m >= this.horaPorta - 2) { this.avisouChegando = 2; this.escrever('cheguei.'); }
        if (m >= this.horaPorta && this.jogo.podeAtacar('stef') && jogador.modo !== 'cinematica' && zonaDe(jogador.pos.x, jogador.pos.z) !== 'fora') this.comecarPorta();
        break;
      case 'porta':
        this.atualizarPorta(dt);
        break;
      default:
        break;
    }
  }

  get prendeF(): boolean { return this.fase === 'jogos' && this.painel.usaLetras; }

  tecla(k: string): boolean {
    if (this.fase !== 'jogos') return false;
    // jogando: as teclas vão para o minijogo (até o Enter, para não abrir o chat)
    if (this.jogo.p.jogador.modo === 'pc') return this.painel.tecla(k) || k === 'enter';
    return false;
  }

  forcar(shift: boolean): void {
    const { chat } = this.jogo.p;
    const m = this.jogo.minuto;
    if (this.fase === 'saindo' || this.fase === 'jogos' || this.fase === 'voltando' || this.fase === 'porta' || this.fase === 'abriu') return;
    this.agenda = [];
    if (!chat.stefAtiva) { chat.stefAtiva = true; this.escrever(this.escolher('stef_oi')); }
    if (shift) {
      // parte perigosa: ela sai da tela (ou, depois dos jogos, vai direto para a porta)
      if (this.fase === 'antes_porta') { this.horaPorta = m; this.comecarPorta(); return; }
      this.escrever(PERGUNTA_FINAL);
      this.sair();
      return;
    }
    if (this.fase === 'antes_porta') { this.horaPorta = m; return; }
    if (this.fase === 'espera' || this.fase === 'fim') {
      this.fase = 'chat';
      this.tFase = 0;
      this.proxAmiga = this.relogio + 20;
      this.proxXinga = this.relogio + 6;
      this.proxComenta = this.relogio + 30;
    }
    // a pergunta final já
    this.horasEstranhas = [];
    this.horaPergunta = m;
    if (this.fase === 'pergunta' || this.fase === 'julgando') return;
    this.fase = 'chat';
  }

  descrever(): string | null {
    switch (this.fase) {
      case 'pergunta':
      case 'julgando': return 'a fã stef_sempre_aqui perguntou em caps no chat "VOCÊ É GADO?" e está esperando a resposta do B3NNY';
      case 'saindo': return 'o monitor chiou e a Stef está saindo de dentro da tela do PC, rastejando';
      case 'jogos': return 'a Stef saiu da tela e está agachada do lado do B3NNY; ele precisa vencer 3 joguinhos no PC sem olhar para ela';
      case 'voltando': return 'o B3NNY venceu os jogos e a Stef voltou para dentro da tela';
      case 'porta': return 'alguém bate rápido e torto na porta da frente dizendo ser a doutora Helena, a psicóloga do Pablo; é madrugada e o chat desconfia';
      default: return null;
    }
  }

  encerrar(): void {
    const { pc, hud, stef } = this.jogo.p;
    this.agenda = [];
    this.chiado?.parar(0.2);
    this.chiado = null;
    pc.sobreposicao = null;
    this.painel.parar();
    hud.barra(null);
    if (this.fase === 'porta' || this.fase === 'pergunta' || this.fase === 'jogos') hud.objetivo(null);
    stef.pararSons();
    stef.inclinar = 0;
    this.filaFotos = null;
    if (this.fase === 'saindo') this.jogo.p.jogador.cadeiraTravada = false;
    this.jogo.pcBloqueado = false;
    if (this.jogo.fim === 'amanheceu') { stef.desaparecer(); this.fase = 'fim'; this.jogo.p.chat.stefAtiva = false; }
  }

  guardar(): Guardado | null {
    if (this.fase !== 'espera' && this.fase !== 'chat' && this.fase !== 'antes_porta' && this.fase !== 'fim') return null;
    return { fase: this.fase, estranha: this.nEstranha, pergunta: this.horaPergunta, porta: this.horaPorta, chegando: this.avisouChegando };
  }

  retomar(g: Guardado): void {
    const r = this.jogo.rnd;
    this.fase = g.fase as Fase;
    this.nEstranha = Number(g.estranha);
    this.horaPergunta = Number(g.pergunta);
    this.horaPorta = Number(g.porta);
    this.avisouChegando = Number(g.chegando);
    if (this.fase === 'chat' || this.fase === 'antes_porta') {
      this.jogo.p.chat.stefAtiva = true;
      this.proxAmiga = r.entre(20, 45);
      this.proxXinga = r.entre(35, 65);
      this.proxComenta = r.entre(60, 110);
    }
  }

  reiniciar(): void {
    const { stef, chat } = this.jogo.p;
    this.noite++;
    this.encerrar();
    const r = this.jogo.rnd;
    this.fase = 'espera';
    this.tFase = 0;
    this.relogio = 0;
    this.olhar = 0;
    this.protegendo = false;
    this.haters.clear();
    this.nEstranha = 0;
    this.respondeu = false;
    this.tPergunta = -1;
    this.horaPergunta = Math.round(r.entre(23 * 60 + 30, 24 * 60 + 15));
    // perguntas estranhas entre 22:35 e um pouco antes da final
    const ini = 22 * 60 + 35, fim = this.horaPergunta - 8;
    const n = fim - ini >= 60 ? 6 : 5;
    this.horasEstranhas = [];
    for (let i = 0; i < n; i++) this.horasEstranhas.push(Math.round(ini + ((i + 0.5) * (fim - ini)) / n + r.entre(-2, 2)));
    this.painel.semear(r.inteiro(1, 1_000_000_000));
    this.fotos = [];
    this.rosto = null;
    stef.sumir();
    chat.stefAtiva = false;
    chat.ultimaMsgStef = '';
  }

  previsao(): number | null { return this.fase === 'antes_porta' ? this.horaPorta : null; }

  estado(): string {
    switch (this.fase) {
      case 'espera': return 'Stef: chega às 22:00';
      case 'chat': return `Stef: no chat · pergunta ${this.nEstranha}/${this.horasEstranhas.length} · GADO? às ${formatarHora(this.horaPergunta)}`;
      case 'pergunta': return `Stef: esperando a resposta ${this.tPergunta < 0 ? '' : `${Math.max(0, ESPERA_RESPOSTA - this.tPergunta).toFixed(0)} s`}`;
      case 'jogos': return `Stef: jogos ${this.painel.vitorias}/3 (${this.painel.jogo?.nome ?? '-'}) · olhar ${Math.round(this.olhar * 100)}%${this.olhando ? ' OLHANDO' : ''}`;
      case 'antes_porta': return `Stef: bate na porta às ${formatarHora(this.horaPorta)}`;
      case 'porta': return `Stef: na porta ${Math.max(0, TEMPO_PORTA - this.tFase).toFixed(0)} s`;
      default: return `Stef: ${this.fase}`;
    }
  }
}
