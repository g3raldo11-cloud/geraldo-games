import * as THREE from 'three';
import { INICIO_MIN, FIM_MIN, BENNET_INICIO_MIN, SEG_POR_MIN, TELA, JANELA, SALA, MESA_X, CADEIRA_POS, MODOS, modoValido, type ModoJogo, type Opcoes } from '../config';
import type { Renderizador } from '../render/renderizador';
import type { Quarto } from '../mundo/quarto';
import { animarQuarto } from '../mundo/quarto';
import type { Luzes } from '../mundo/luzes';
import type { Fora } from '../mundo/fora';
import { animarFora } from '../mundo/fora';
import type { Poeira } from '../mundo/poeira';
import type { Jogador } from './jogador';
import type { Pablo } from './pablo';
import type { Bennet, TipoAviso } from '../monstros/bennet';
import { TEXTOS_BENNET } from '../monstros/bennet';
import type { Chat } from '../chat/chat';
import type { Computador } from '../pc/computador';
import type { Webcam } from '../pc/webcam';
import type { MotorAudio, Som } from '../audio/motor';
import type { Hud } from '../ui/hud';
import type { ChatHud } from '../ui/chatHud';
import type { Voz } from '../chat/voz';
import type { Casa } from '../mundo/casa';
import { animarCasa, zonaDe } from '../mundo/casa';
import type { Mundo } from '../mundo/colisao';
import type { Neex } from '../monstros/neex';
import type { Geraldo } from '../monstros/geraldo';
import type { Stef } from '../monstros/stef';
import type { Cavalo } from '../monstros/cavalo';
import type { Celular, Qte } from '../ui/celular';
import type { Navegacao } from './navegacao';
import type { Evento, Guardado } from '../eventos/evento';
import type { Visao } from '../mundo/visao';
import type { Chegadas } from '../mundo/chegadas';
import type { Vultos } from '../mundo/vultos';
import type { Patinho } from '../monstros/patinho';
import { lerSalvo, guardarSalvo, apagarSalvo } from './salvo';
import { EventoNeex } from '../eventos/neex';
import { EventoGeraldo } from '../eventos/geraldo';
import { EventoCavalo } from '../eventos/cavalo';
import { EventoDollzita } from '../eventos/dollzita';
import { EventoRipDuck } from '../eventos/ripduck';
import type { TelaClipe } from '../ui/clipe';
import type { ExplosaoPC } from '../mundo/explosao';
import type { Robloxo } from '../pc/robloxo';
import type { DollzitaCabeca } from '../monstros/dollzita';
import { EventoStef } from '../eventos/stef';
import { EventoSustos } from '../eventos/sustos';
import { painel, el } from '../ui/hud';
import { alvo } from '../mundo/alvos';
import { CenaFinal } from './finais';
import { AtrasoLive } from './atraso';
import { Aleatorio, anguloDif, clamp, formatarHora, lerp, suave, amortecer } from '../util';

// A noite: relógio, remédio, o diretor dos sustos (um ataque mortal por vez, com respiro),
// as falas do Pablo, o amanhecer e a derrota.

// falas que ainda tocam depois que a noite acabou (nos finais)
const FALAS_DO_FIM = new Set(['p_amanheceu', 'p_gravacao', 'p_ja_fui', 'p_encerrar']);

export const FALAS: Record<string, string> = {
  p_abertura: 'e aí, chat. boa noite. mais uma live até amanhecer.',
  p_remedio_hoje: 'tomei o remédio hoje, tá? tô fazendo tudo certinho.',
  p_fala_comigo: 'fala comigo, chat. se vocês ficarem quietos, eu fico sozinho aqui.',
  p_ta_vindo: 'ele tá vindo. eu juro que ele tá vindo.',
  p_nao_e_loucura: 'não é loucura. se vocês também virem, não é loucura.',
  p_tao_vendo: 'vocês tão vendo isso? fala que vocês tão vendo.',
  p_olha_tela: 'não olha pra trás. olha pra tela, pablo.',
  p_respira: 'respira. a doutora falou: respira fundo e conta até quatro.',
  p_apaguei: 'eu apaguei tudo daquela época. tudo.',
  p_personagem: 'o bennet era só um personagem. era só um personagem.',
  p_tomei: 'tomei.',
  p_ja_tomei: 'já tomei. tem que esperar o horário certo.',
  p_solta: 'não! solta a cadeira!',
  p_foi_embora: 'foi embora... acho que foi embora.',
  p_viram: 'chat... vocês viram, né?',
  p_amanheceu: 'amanheceu. a gente conseguiu, chat.',
  p_volta_cadeira: 'volta pra cadeira. volta pra cadeira.',
  p_janela: 'alguém bateu na janela.',
  p_canto: 'tem alguma coisa no canto. eu não vou olhar.',
  p_obrigado: 'obrigado por ficarem aqui, sério.',
  p_quem_chegou: 'quem chegou agora: aqui é o b3nny. a gente fica acordado até as seis.',
  p_to_bem: 'eu tô bem. eu tô bem. só tá frio aqui.',
  p_travou: 'não mexe... não mexe!',
  p_conversa_fantasma: 'chat, vocês acreditam em fantasma? sério, respondam.',
  p_conversa_madrugada: 'qual foi a coisa mais estranha que já aconteceu com vocês de madrugada?',
  p_conversa_comida: 'tô com fome. o que vocês tão comendo aí?',
  p_conversa_jogo: 'depois eu abro um jogo pra gente. qual vocês querem?',
  p_conversa_sono: 'quem aí tem aula ou trabalho amanhã e tá aqui comigo?',
  p_conversa_bennet: 'vocês lembram do canal antigo? eu não gosto de lembrar.',
  p_juro: 'eu juro que ele vem hoje. eu sinto quando ele vem.',
  p_nao_e_loucura2: 'eu tô tomando o remédio, eu tô indo na terapia. não é loucura. é ele.',
  p_caiu_live: 'a live caiu? chat? alguém?',
  p_voltou_live: 'voltou. voltou a live. vocês tão aí?',
  p_porta_pizza: 'alguém bateu na porta... eu não pedi pizza.',
  p_corre: 'corre. corre!',
  p_luz: 'a luz da janela... a casa é por ali.',
  p_em_casa: 'tô em casa. tô em casa.',
  p_respiracao: 'vocês tão ouvindo essa respiração? tem alguém aqui dentro.',
  p_doutora_nao: 'a doutora nunca viria aqui de madrugada. eu não vou abrir.',
  p_nao_olha_stef: 'não olha pra ela. joga. só joga.',
  p_banheiro: 'preciso ir ao banheiro. já volto, chat.',
  p_cavalo: 'que... que isso?!',
  p_nao_atende: 'não atende. não atende.',
  p_atraso: 'ué... o atraso da live sumiu. eu nunca vi isso.',
  p_adiantada: 'a live tá... adiantada? como assim, adiantada?',
  p_futuro: 'a câmera mostrou antes. ela mostra antes de acontecer.',
  p_vazia: 'cadê eu? chat... cadê eu na câmera?',
  p_robloxo: 'esse jogo tá todo bugado...',
  p_clipe: 'um clipe meu? deixa eu ver.',
  p_pc_explode: 'o pc... sai de perto!',
  p_gravacao: 'vamos ver a gravação de ontem.',
  p_ja_fui: 'eu já fui você. não sou mais.',
  p_encerrar: 'obrigado, chat. vou encerrar a live. boa noite.',
};

// falas dos outros (legenda com o nome de quem fala)
export const FALAS_OUTROS: Record<string, [string, string]> = {
  n_pizza: ['Neex', 'boa noite. pizza.'],
  n_q1: ['Neex', 'você mora sozinho?'],
  n_q2: ['Neex', 'não lembra de mim, né?'],
  n_q3: ['Neex', 'se alguém gritar aqui, quem escuta?'],
  n_q4: ['Neex', 'quanto tempo você riu daquele vídeo?'],
  n_q5: ['Neex', 'você sabe quanto tempo eu fiquei naquele portão?'],
  n_q6: ['Neex', 'você ainda faz pegadinha com entregador?'],
  n_q7: ['Neex', 'o Bennet tá aí dentro?'],
  n_q8: ['Neex', 'você ia abrir a porta se soubesse que era eu?'],
  n_q9: ['Neex', 'por que a sua janela é a única acesa na estrada?'],
  n_q10: ['Neex', 'você já pediu desculpa pra alguém?'],
  n_bom: ['Neex', 'hm.'],
  n_ruim: ['Neex', 'resposta errada.'],
  n_paz: ['Neex', 'tá pago. boa noite, Pablo.'],
  n_raiva: ['Neex', 'eu volto antes das seis.'],
  n_voltei: ['Neex', 'voltei.'],
  n_achei: ['Neex', 'achei você.'],
  g_demorou: ['Geraldo', 'demorou.'],
  g_minha_vez: ['Geraldo', 'agora é a minha vez de procurar.'],
  s_doutora: ['Voz atrás da porta', 'Pablo? é a doutora Helena. abre a porta, eu vim ver como você tá.'],
  s_abre: ['Voz atrás da porta', 'abre, Pablo. sou eu. abre a porta.'],
  s_amigos: ['Stef', 'a gente ia ser amigos.'],
  s_fica: ['Stef', 'fica comigo, B3NNY.'],
  d_vamos: ['Dollzita', 'VAMOS JOGAR, B3NNY?'],
  b_sem_mim: ['Bennet', 'você não consegue sem mim.'],
};

// o que o Pablo fala sozinho quando a casa está quieta (puxa conversa com o chat)
const FALAS_SOLTAS = ['p_obrigado', 'p_quem_chegou', 'p_to_bem', 'p_respira', 'p_conversa_fantasma', 'p_conversa_madrugada',
  'p_conversa_comida', 'p_conversa_jogo', 'p_conversa_sono', 'p_conversa_bennet', 'p_juro', 'p_nao_e_loucura2', 'p_nao_e_loucura'];

const EFEITO_REMEDIO = 60; // segundos reais
type Motivo = 'puxou' | 'olhou' | 'cadeira' | 'monstro';

// derrota por outro monstro: quem dá o susto e o que o painel diz
export interface AlvoSusto { mostrarSusto(cam: THREE.Camera, dist: number, t: number): void; sumir(): void }
export interface InfoDerrota { titulo: string; texto: string; dica: string; alvo: AlvoSusto | null; taxaGrito?: number; somExtra?: string }

// o que aconteceu na noite (decide os finais)
export interface Historia { neexCalmo: boolean; neexFugiu: boolean; dollzitaVencida: boolean; ripDuckAliado: boolean; pcExplodiu: boolean }
const historiaNova = (): Historia => ({ neexCalmo: false, neexFugiu: false, dollzitaVencida: false, ripDuckAliado: false, pcExplodiu: false });

export interface Partes {
  rend: Renderizador; cena: THREE.Scene; quarto: Quarto; luzes: Luzes; fora: Fora; poeira: Poeira;
  jogador: Jogador; pablo: Pablo; bennet: Bennet; chat: Chat; pc: Computador; webcam: Webcam;
  audio: MotorAudio; hud: Hud; chatHud: ChatHud; voz: Voz; opcoes: Opcoes;
  casa: Casa; mundo: Mundo; nav: Navegacao; neex: Neex; geraldo: Geraldo; stef: Stef; lanterna: THREE.SpotLight;
  visao: Visao; cavalo: Cavalo; celular: Celular; qte: Qte; robloxo: Robloxo; dollzita: DollzitaCabeca; clipe: TelaClipe; explosao: ExplosaoPC;
  chegadas: Chegadas; vultos: Vultos; patinho: Patinho;
}

export class Jogo {
  minuto = INICIO_MIN;
  t = 0; // segundos reais de noite
  velocidade = 1;
  rodando = false;
  fim: 'nao' | 'derrota' | 'amanheceu' | 'secreto' = 'nao';
  modo: ModoJogo = 'medio';
  private r = new Aleatorio(1);
  semente = 1;
  private esperaFim = 0; // segundos parado em 5:59 esperando arquivos
  private salvarHora = 0; // hora cheia esperando um momento calmo para ser guardada
  // remédio
  private remedioAte = -1;
  private tomando = -1;
  doses = 0;
  private avisouRemedio = false;
  // diretor
  private proxVisita = 0;
  visitas = 0;
  aguentou = 0;
  private tAviso = 0;
  private duracaoAviso = 10;
  private olhandoBennet = 0;
  private olhouFora = 0;
  private tPuxao = 0;
  private puxaoDe = 0;
  private tentouSemRemedio = false;
  private avisouDefesa = false;
  private olhoPuxado = new THREE.Vector3();
  private duracaoAtras = 12;
  private tForaDaCadeira = 0;
  private pediuCadeira = false;
  private falouCanto = false;
  // derrota / amanhecer
  private tFim = 0;
  private motivo: Motivo = 'puxou';
  private camSusto = new THREE.Vector3();
  private dirSusto = new THREE.Vector3();
  private camQuat = new THREE.Quaternion();
  // luz do bote: vem de baixo, perto da câmera, para o rosto e a boca do monstro aparecerem no escuro
  readonly luzSusto = new THREE.PointLight(0xe8ecff, 0, 1.8, 2);
  // falas
  private falando: Som | null = null;
  private filaFalas: { id: string; prio: boolean }[] = [];
  private alvoPato = alvo(-0.07, 0, -0.07, 0.07, 0.12, 0.08); // onde a mira acerta o patinho (anda com ele)
  private falasDepois: { t: number; id: string; prio: boolean }[] = []; // com hora marcada (no tempo do jogo)
  private proxFalaSolta = 45;
  private ultimaFalaComigo = -999;
  private ditas = new Set<string>();
  final!: CenaFinal;
  live: AtrasoLive;
  private modoAntes = '';
  private horaAnunciada = 21;
  // som ambiente
  private musica: Som | null = null;
  private ambiente: Som[] = [];
  private coracao: Som | null = null;
  private proxTique = 0;
  tempoTotal = 0;
  private abriuFantasia = false;
  testeTexto = '';
  // um ataque mortal por vez, com respiro entre eles
  ataqueAtivo: string | null = null;
  respiroAte = 0;
  // público: a live cai com zero espectadores e o Bennet entra
  private bennetForcado = false;
  private visitaForcada = false;
  private reconectarEm = -1;
  private falasSoltas: string[] = [];
  // casa, floresta e os outros monstros
  historia: Historia = historiaNova();
  eventos: Evento[] = [];
  readonly cavalo: EventoCavalo;
  readonly sustos: EventoSustos;
  // cena em andamento que não deixa entrar no PC (a Stef saindo da tela)
  pcBloqueado = false;
  neblinaAlvo = 0.05;
  private infoDerrota: InfoDerrota | null = null;
  private ambFora: Som[] = [];
  private foraAgora = 0;
  private olhoCam = new THREE.Vector3();

  get rnd(): Aleatorio { return this.r; }

  constructor(readonly p: Partes) {
    const { jogador, quarto, pc, casa, audio } = p;
    p.cena.add(this.luzSusto);
    p.luzes.registrar(this.luzSusto, 40);
    p.mundo.caixas.push(...quarto.colisores);
    // portas: rangem ao abrir e batem ao fechar
    for (const porta of Object.values(casa.portas)) {
      porta.aoMexer = (abrindo) => {
        if (abrindo) audio.tocar('rangido', { pos: porta.centro, volume: 0.45, taxa: 0.75 + Math.random() * 0.1 });
        else audio.tocar('porta_fecha', { pos: porta.centro, volume: 0.7, atraso: 0.42 });
      };
    }
    // internet devagar: enquanto o corredor não chega, a porta do quarto emperra
    casa.portas.quarto.aoUsar = () => {
      if (p.chegadas.chegou('casa')) return false;
      p.hud.aviso('A porta emperrou: o resto da casa ainda está chegando pela internet.', 2.5);
      audio.tocar('interruptor', { pos: casa.portas.quarto.centro, volume: 0.5, taxa: 0.6 });
      return true;
    };
    window.addEventListener('interruptor', () => audio.tocar('interruptor', { pos: jogador.camera.position.clone(), volume: 0.6 }));
    // interações extras: PC e cadeira
    quarto.interacoes.adicionar({
      alvo: quarto.tela, nome: 'pc', alcance: 1.7, ativo: () => !this.pcBloqueado,
      dica: () => (jogador.modo === 'sentado' ? 'Usar o PC' : 'Sente na cadeira para usar o PC'),
      acao: () => {
        if (jogador.modo !== 'sentado') return;
        const hit = this.raioTela();
        if (hit) pc.posicionarCursorUV(hit.x, hit.y);
        jogador.entrarNoPC();
      },
    });
    quarto.interacoes.adicionar({
      alvo: quarto.cadeira, nome: 'cadeira', alcance: 1.6, ativo: () => jogador.modo === 'em_pe',
      dica: () => 'Sentar (clique ou E)', acao: () => this.sentar(),
    });
    jogador.aoClicar = () => this.clique();
    jogador.aoBotaoDireito = () => {
      if (jogador.modo !== 'pc') return;
      if (pc.digitando) pc.pararDeDigitar();
      else if (this.fim === 'nao' && !this.fPreso) p.hud.aviso('Para sair do PC, aperte F', 1.8);
    };
    pc.aoSegurarF = () => this.sairDoPC();
    jogador.aoMoverMousePC = (dx, dy) => pc.moverCursor(dx * 0.9, dy * 0.9);
    jogador.aoTecla = (k) => this.tecla(k);
    jogador.aoPasso = () => {
      const fora = zonaDe(jogador.pos.x, jogador.pos.z) === 'fora';
      p.audio.tocar(fora ? 'passo_mato' : 'passo', { pos: new THREE.Vector3(jogador.pos.x, jogador.pos.y + 0.05, jogador.pos.z), volume: fora ? 0.5 : 0.35, taxa: 0.9 + Math.random() * 0.2 });
    };
    p.neex.aoPasso = (pos, correndo) => {
      const fora = zonaDe(pos.x, pos.z) === 'fora';
      p.audio.tocar(fora ? 'passo_mato' : 'passo', { pos: new THREE.Vector3(pos.x, pos.y + 0.05, pos.z), volume: correndo ? 0.95 : 0.6, taxa: 0.7 + Math.random() * 0.1, distRef: 1.4 });
    };
    p.neex.chao = p.mundo.chao;
    p.neex.enxerga = (a, b) => p.mundo.enxerga(a, b);
    // o Cavalo vem primeiro: no QTE e com o celular tocando, as teclas são dele
    this.final = new CenaFinal(this);
    this.live = new AtrasoLive(this);
    this.cavalo = new EventoCavalo(this);
    this.sustos = new EventoSustos(this);
    this.eventos = [this.cavalo, new EventoDollzita(this), new EventoRipDuck(this), new EventoNeex(this), new EventoGeraldo(this), new EventoStef(this), this.sustos];
    pc.aoAbrir = (oque) => this.abriuNoPC(oque);
    p.chat.contexto = () => ({ hora: formatarHora(this.minuto), evento: this.descreverEvento(), stef: p.chat.stefAtiva, aliado: p.chat.aliadoRipDuck });
    p.chat.aoCair = () => this.liveCaiu();
    window.addEventListener('tomarRemedio', () => this.tomarRemedio());
    // a TV velha da sala só pega chuvisco
    window.addEventListener('tv', (e) => {
      audio.tocar('interruptor', { pos: casa.tv.pos, volume: 0.7, taxa: 0.7 });
      this.ligarSomDaTv((e as CustomEvent).detail as boolean);
    });
    window.addEventListener('falaPablo', (e) => {
      const d = (e as CustomEvent).detail as string;
      if (d === 'janela') p.hud.legenda('Pablo', 'lá fora é só mato e a estrada de terra. a minha janela é a única luz.', 4);
    });
    window.addEventListener('abajur', (e) => {
      p.luzes.abajurLigado = (e as CustomEvent).detail as boolean;
      p.audio.tocar('tecla', { pos: quarto.abajur.posLuz, volume: 0.8, taxa: 0.6 });
      if (!p.luzes.abajurLigado) p.chat.grupo('abajur', 2, 0.8, 4);
    });
    quarto.interacoes.adicionar({
      alvo: this.alvoPato, nome: 'patinho', alcance: 1.7, dica: () => 'Apertar o patinho',
      acao: () => {
        this.p.patinho.apertar();
        audio.tocar('quack', { pos: this.p.patinho.raiz.position, volume: 0.42, taxa: 1.3 + Math.random() * 0.15 });
        if (this.r.chance(0.35)) p.chat.postar(p.chat.qualquerNick(), this.r.um(['quack', 'KKKKK o patinho', 'aperta de novo', 'ele olhou feio pra vc']), 'normal', this.r.entre(1, 2.5));
      },
    });
    window.addEventListener('guardaRoupa', (e) => {
      const aberto = (e as CustomEvent).detail as number;
      p.audio.tocar('rangido', { pos: new THREE.Vector3(SALA.x0 + 0.6, 1.0, SALA.z0 + 0.5), volume: 0.6, taxa: aberto ? 1 : 1.2 });
      if (aberto && !this.abriuFantasia) {
        this.abriuFantasia = true;
        this.falar('p_personagem', false, 1.4);
        p.chat.grupo('fantasia', 3, 1.5, 7);
        p.chat.fixo('fa', 'A FANTASIA. veste ela, só uma vez', 4);
      }
    });
  }

  private somTv: Som | null = null;
  ligarSomDaTv(sim: boolean): void {
    this.somTv?.parar(0.08);
    this.somTv = sim ? this.p.audio.tocar('chiado', { pos: this.p.casa.tv.pos, loop: true, volume: 0.5, distRef: 0.9, bus: 'ambiente' }) : null;
  }

  // ---------- início / reinício ----------
  iniciarNoite(semente = Date.now(), abertura = true): void {
    const { jogador, pablo, bennet, chat, pc, luzes, hud, quarto } = this.p;
    this.r = new Aleatorio(semente);
    this.semente = semente;
    this.esperaFim = 0;
    this.salvarHora = 0;
    this.minuto = INICIO_MIN;
    this.t = 0;
    this.velocidade = 1;
    this.fim = 'nao';
    this.remedioAte = -1;
    this.tomando = -1;
    this.doses = 0;
    this.avisouRemedio = false;
    this.visitas = 0;
    this.aguentou = 0;
    this.horaAnunciada = 21;
    this.ditas.clear();
    this.final.reiniciar();
    this.falasDepois = [];
    this.filaFalas = [];
    this.falando?.parar(0.1);
    this.falando = null;
    this.proxFalaSolta = this.r.entre(40, 60);
    this.ultimaFalaComigo = -999;
    this.abriuFantasia = false;
    this.ataqueAtivo = null;
    this.respiroAte = 0;
    this.bennetForcado = false;
    this.visitaForcada = false;
    this.reconectarEm = -1;
    this.falasSoltas = this.r.embaralhar([...FALAS_SOLTAS]);
    this.live.reiniciar();
    pc.aoVivo = true;
    // casa: portas fechadas, luzes como no começo, neblina normal, sem pizza na mesa
    const { casa, lanterna } = this.p;
    for (const porta of Object.values(casa.portas)) { porta.aberta = 0; porta.alvo = 0; porta.trancada = false; porta.atualizar(0); }
    for (const c of casa.cortinas) c.fechar();
    for (const l of casa.luzes) { l.ligada = l.nome === 'sala'; l.tremer = 0; }
    casa.farolForca = 0;
    casa.varandaTremer = 0;
    casa.tv.ligada = false;
    this.ligarSomDaTv(false);
    this.p.luzes.perigo = 0;
    this.p.patinho.reiniciar();
    casa.caixaPizzaMesa.visible = false;
    casa.vaso.abertura = 0;
    this.neblinaAlvo = 0.05;
    if (this.p.cena.fog instanceof THREE.FogExp2) this.p.cena.fog.density = 0.05;
    lanterna.intensity = 0;
    jogador.lanterna = false;
    this.modoAntes = '';
    jogador.travarPasso = false;
    jogador.pos.set(CADEIRA_POS.x, 0, CADEIRA_POS.z);
    this.historia = historiaNova();
    this.infoDerrota = null;
    hud.objetivo(null);
    hud.barra(null);
    hud.dialogo(null);
    for (const ev of this.eventos) ev.reiniciar();
    // primeira visita do Bennet entre 22:30 e 22:50
    this.proxVisita = (BENNET_INICIO_MIN - INICIO_MIN) * SEG_POR_MIN + this.r.entre(0, 40);
    bennet.sumir();
    jogador.modo = 'sentado';
    jogador.cadeiraYaw = 0;
    jogador.cabecaYaw = 0;
    jogador.pitch = -0.08;
    jogador.cadeiraTravada = false;
    this.pcBloqueado = false;
    jogador.tremor = 0;
    jogador.limparTeclas();
    pablo.definir('normal');
    pablo.medo = 0;
    pablo.sorriso = 0;
    chat.reiniciar(semente);
    this.p.chatHud.limpar();
    pc.reiniciar();
    luzes.amanhecer = 0;
    luzes.abajurLigado = true;
    quarto.abajur.ligado = true;
    quarto.guardaRoupa.alvoAberto = 0;
    hud.limparLegenda();
    const u = this.p.rend.u;
    u.flash.value = 0; u.escuro.value = 0; u.falha.value = 0; u.vermelho.value = 0; u.calma.value = 0;
    pc.uniforms.falha.value = 0;
    pc.uniforms.ruidoCam.value = 0;
    this.pararCoracao();
    this.ligarSons();
    this.rodando = true;
    if (!abertura) return;
    apagarSalvo(); // noite nova: o ponto salvo antigo não vale mais
    chat.grupo('abertura', 4, 0.5, 6);
    this.falar('p_abertura', false, 2.5);
    hud.hora(formatarHora(this.minuto));
  }

  // "Continuar": a mesma noite, a partir da última hora cheia guardada
  continuarNoite(): void {
    const s = lerSalvo();
    if (!s) { this.iniciarNoite(); return; }
    this.iniciarNoite(s.semente, false);
    const { chat, hud } = this.p;
    this.minuto = s.minuto;
    this.t = s.t;
    this.horaAnunciada = Math.floor(s.minuto / 60);
    this.doses = s.doses;
    this.visitas = s.visitas;
    this.aguentou = s.aguentou;
    this.historia = { ...historiaNova(), ...s.historia };
    this.modo = modoValido(s.modo);
    this.proxVisita = Math.max(s.proxVisita, s.t + 12);
    this.avisouRemedio = true;
    this.avisouDefesa = true;
    this.respiroAte = s.t + 10; // um respiro para se situar
    for (const ev of this.eventos) if (s.eventos[ev.nome]) ev.retomar(s.eventos[ev.nome]);
    chat.grupo('hora', 3, 0.6, 5, formatarHora(s.minuto));
    this.falar('p_quem_chegou', false, 2.2);
    hud.hora(formatarHora(s.minuto));
  }

  // hora cheia: guarda assim que nada estiver acontecendo
  private tentarSalvar(): void {
    const { jogador, bennet, chat } = this.p;
    if (this.ataqueAtivo || bennet.fase !== 'ausente' || chat.caiu || this.bennetForcado || jogador.modo === 'cinematica') return;
    const eventos: Record<string, Guardado> = {};
    for (const ev of this.eventos) {
      const g = ev.guardar();
      if (!g) return;
      eventos[ev.nome] = g;
    }
    guardarSalvo({ semente: this.semente, modo: this.modo, minuto: this.salvarHora * 60, t: this.t, doses: this.doses, visitas: this.visitas, aguentou: this.aguentou, historia: this.historia, proxVisita: this.proxVisita, eventos });
    this.salvarHora = 0;
    this.p.hud.salvou();
  }

  private ligarSons(): void {
    const { audio } = this.p;
    if (!this.ambiente.length) {
      const g = audio.tocar('grilos', { loop: true, volume: 0.35, bus: 'ambiente', filtro: 2600 });
      const v = audio.tocar('vento', { loop: true, volume: 0.5, bus: 'ambiente', filtro: 900 });
      const f = audio.tocar('ventoinha', { loop: true, volume: 0.3, bus: 'ambiente', pos: new THREE.Vector3(MESA_X + 0.62, 0.3, SALA.z0 + 0.43), distRef: 0.4 });
      for (const s of [g, v, f]) if (s) this.ambiente.push(s);
      // lado de fora: grilos e vento sem o abafado das paredes (volume segue onde o jogador está)
      const gf = audio.tocar('grilos', { loop: true, volume: 0, bus: 'ambiente', taxa: 1.04 });
      const vf = audio.tocar('vento', { loop: true, volume: 0, bus: 'ambiente', filtro: 2400 });
      for (const s of [gf, vf]) if (s) this.ambFora.push(s);
    }
    if (!this.musica) this.musica = audio.tocar('musica', { loop: true, volume: 0.7, bus: 'musica', pos: new THREE.Vector3(TELA.x, TELA.centroY, TELA.z + 0.05), distRef: 0.9 });
    audio.volumeBus('musica', 0.22, 1);
    audio.volumeBus('ambiente', 0.55, 1);
  }

  // ---------- entrada ----------
  private raioTela(): THREE.Vector2 | null {
    const ray = new THREE.Raycaster();
    ray.layers.enableAll();
    ray.setFromCamera(new THREE.Vector2(0, 0), this.p.jogador.camera);
    const h = ray.intersectObject(this.p.quarto.tela, false)[0];
    return h?.uv ? h.uv.clone() : null;
  }

  private clique(): void {
    if (!this.rodando || this.fim !== 'nao') return;
    const { jogador, pc, quarto } = this.p;
    if (jogador.modo === 'pc') { pc.clicar(); return; }
    if (jogador.modo === 'cinematica') return;
    const alvo = quarto.interacoes.mirar(jogador.camera, quarto.bloqueadores);
    if (alvo) alvo.item.acao();
  }

  private tecla(k: string): void {
    if (!this.rodando) return;
    const { jogador, bennet, hud, opcoes } = this.p;
    if (this.fim === 'nao') for (const ev of this.eventos) if (ev.tecla(k)) return;
    if (k === 'q') { this.tomarRemedio(); return; }
    if (k === 'f' && this.fim === 'nao') {
      if (jogador.modo === 'pc') { this.sairDoPC(); return; }
      jogador.lanterna = !jogador.lanterna;
      this.p.audio.tocar('interruptor', { volume: 0.4, taxa: 1.3 });
      return;
    }
    if (k === 'm') { this.p.voz.alternar(); if (this.p.voz.estado === 'indisponivel' || this.p.voz.estado === 'negado') hud.aviso('Microfone indisponível aqui: ' + this.p.voz.motivo, 3.5); return; }
    if (k === 'enter' && jogador.modo === 'pc' && this.fim === 'nao') { this.p.pc.focarChat(); return; }
    if (k === 'e') {
      if (bennet.fase === 'puxando') { this.empurrarCadeira(); return; }
      if (jogador.modo === 'sentado') jogador.virarParaPC();
      else if (jogador.modo === 'em_pe' && jogador.pertoDaCadeira()) this.sentar();
      return;
    }
    if (!opcoes.modoTeste || this.fim !== 'nao') return;
    const shift = jogador.tecla('shift');
    const porTecla: Record<string, string> = { '2': 'neex', '3': 'geraldo', '4': 'stef', '5': 'cavalo', '6': 'dollzita', '7': 'ripduck', '9': 'sustos' };
    const quem = k === '1' ? 'bennet' : porTecla[k];
    if (quem && !this.chegou(quem)) hud.aviso(`Modo teste: ${quem} ainda está chegando`, 1.5);
    else if (k === '1') this.chamarBennet();
    else if (porTecla[k]) {
      const ev = this.eventos.find((e) => e.nome === porTecla[k]);
      if (ev) { ev.forcar(shift); hud.aviso(`Modo teste: ${ev.nome}${shift ? ' (parte perigosa)' : ''}`, 1.5); }
    } else if (k === 't') { this.minuto = Math.min(FIM_MIN, this.minuto + 30); hud.aviso('Modo teste: +30 minutos', 1.5); }
    else if (k === '8') {
      // pula para 5:59 (Shift: com o Neex calmo e a Dollzita vencida, para ver o final verdadeiro)
      if (shift) { this.historia.neexCalmo = true; this.historia.dollzitaVencida = true; }
      for (const ev of this.eventos) ev.encerrar();
      if (this.ataqueAtivo) this.ataqueAtivo = null;
      this.p.bennet.sumir();
      this.minuto = FIM_MIN - 0.6;
      hud.aviso(`Modo teste: indo para as 6:00 (${shift ? 'final verdadeiro' : 'final normal'})`, 2);
    }
    else if (k === '0') { this.velocidade = this.velocidade === 1 ? 10 : 1; hud.aviso(`Modo teste: relógio ${this.velocidade}×`, 1.5); }
  }

  private get fPreso(): boolean { return this.eventos.some((e) => e.prendeF); }

  // tecla F no PC (escrevendo no chat, segurar o F)
  private sairDoPC(): boolean {
    const { jogador, pc } = this.p;
    if (!this.rodando || jogador.modo !== 'pc' || this.fPreso) return false;
    pc.pararDeDigitar();
    jogador.sairDoPC();
    return true;
  }

  private sentar(): void {
    this.p.jogador.sentar();
    this.p.audio.tocar('rangido', { pos: new THREE.Vector3(CADEIRA_POS.x, 0.5, CADEIRA_POS.z), volume: 0.35, taxa: 1.4 });
  }

  // ---------- remédio ----------
  medicado(): boolean { return this.t < this.remedioAte; }

  private tomarRemedio(): void {
    const { jogador, hud, audio, pablo, quarto } = this.p;
    if (!this.rodando || this.fim !== 'nao' || this.tomando >= 0 || jogador.modo === 'cinematica') return;
    const frasco = quarto.frascoRemedio.getWorldPosition(new THREE.Vector3());
    if (jogador.modo === 'em_pe' && jogador.camera.position.distanceTo(frasco) > 1.6) {
      hud.aviso('O remédio está na mesa do PC.', 2);
      return;
    }
    if (this.medicado()) {
      this.falar('p_ja_tomei', true);
      hud.aviso('Já tomou. Não se dobra a dose: espere o efeito passar.', 2.5);
      return;
    }
    this.tomando = 0;
    pablo.definir('remedio');
    audio.tocar('comprimidos', { pos: frasco, volume: 0.9 });
    audio.tocar('engolir', { volume: 0.7, atraso: 1.05 });
    this.doses++;
  }

  // 1,4 s depois de pegar o frasco: engoliu
  private engoliu(): void {
    if (this.fim !== 'nao') return;
    this.remedioAte = this.t + EFEITO_REMEDIO;
    if (!this.ditas.has('p_remedio_hoje')) { this.ditas.add('p_remedio_hoje'); this.falar('p_remedio_hoje', false); }
    else if (this.r.chance(0.6)) this.falar('p_tomei', false);
    this.p.chat.grupo('remedio_tomou', this.r.inteiro(2, 3), 0.8, 5);
  }

  // ---------- falas do Pablo ----------
  falar(id: string, prio = false, atraso = 0): void {
    if (atraso > 0) { this.falasDepois.push({ t: this.tempoTotal + atraso, id, prio }); return; }
    if (this.fim !== 'nao' && !FALAS_DO_FIM.has(id)) return;
    if (prio) { this.filaFalas = this.filaFalas.filter((f) => f.prio); this.filaFalas.unshift({ id, prio }); if (this.falando) this.falando.parar(0.15); this.falando = null; }
    else if (this.filaFalas.length < 2) this.filaFalas.push({ id, prio });
  }

  private atualizarFalas(): void {
    const { audio, hud } = this.p;
    for (let i = 0; i < this.falasDepois.length; i++) {
      const d = this.falasDepois[i];
      if (this.tempoTotal >= d.t) { this.falasDepois.splice(i--, 1); this.falar(d.id, d.prio); }
    }
    if (this.falando) return;
    const f = this.filaFalas.shift();
    if (!f) return;
    const s = audio.tocar(f.id, { volume: 1, bus: 'vozes', analisar: true });
    this.ditas.add(f.id);
    hud.legenda('Pablo', FALAS[f.id] ?? '', s?.duracao ?? 2.5);
    if (this.fim === 'nao') this.p.chat.pabloFalou(f.id, FALAS[f.id] ?? '');
    if (!s) return; // a voz ainda não chegou: fica só a legenda
    this.falando = s;
    s.fonte.onended = () => { if (this.falando === s) this.falando = null; };
  }

  // fala de outro personagem, com som 3D e legenda com o nome
  voz(id: string, pos?: THREE.Vector3, volume = 1): Som | null {
    const { audio, hud } = this.p;
    const s = audio.tocar(id, { pos, volume, bus: 'vozes', distRef: 1.2 });
    const f = FALAS_OUTROS[id];
    if (f) hud.legenda(f[0], f[1], s?.duracao ?? 2.5, id.startsWith('b_') || id.startsWith('s_') || id.startsWith('d_') ? 'bennet' : undefined);
    return s;
  }

  // ---------- diretor geral ----------
  // já baixou? Quem anda pela casa espera por ela também
  chegou(quem: string): boolean {
    const c = this.p.chegadas;
    return c.chegou(quem) && (!['neex', 'geraldo', 'stef', 'cavalo'].includes(quem) || (c.chegou('casa') && c.chegou('fora')));
  }
  podeAtacar(quem: string): boolean {
    return this.fim === 'nao' && this.chegou(quem) && (this.ataqueAtivo === null || this.ataqueAtivo === quem) && (this.ataqueAtivo === quem || this.t >= this.respiroAte);
  }
  travarAtaque(quem: string): void { this.ataqueAtivo = quem; }
  soltarAtaque(quem: string, respiro = 22): void {
    if (this.ataqueAtivo !== quem) return;
    this.ataqueAtivo = null;
    this.respiroAte = this.t + respiro;
  }

  // o que está acontecendo agora (vai para a IA do chat)
  descreverEvento(): string {
    const { bennet, chat } = this.p;
    if (chat.caiu) return 'a live caiu, ninguém está vendo';
    for (const ev of this.eventos) { const d = ev.descrever(); if (d) return d; }
    if (bennet.fase === 'aviso') return bennet.tipo === 'janela' ? 'uma criatura alta, magra e sorridente está na janela, olhando para dentro' : 'uma criatura alta e sorridente está parada no canto do quarto, perto da porta';
    if (bennet.fase === 'puxando') return 'a criatura agarrou a cadeira do B3NNY e está puxando ele para longe do PC';
    if (bennet.fase === 'atras') return 'a criatura está atrás do B3NNY sussurrando no ouvido dele; ele não pode olhar para trás';
    return 'nada de estranho agora; a casa está quieta';
  }

  // ---------- público ----------
  private liveCaiu(): void {
    const { pc, hud, audio } = this.p;
    if (this.fim !== 'nao') return;
    pc.aoVivo = false;
    pc.tituloLive = 'TRANSMISSÃO ENCERRADA — 0 espectadores';
    pc.tituloAlerta = true;
    pc.marcarSujo();
    hud.aviso('A live caiu: ninguém está assistindo. Você está sozinho com ele.', 4.5);
    this.falar('p_caiu_live', true, 0.6);
    audio.volumeBus('musica', 0, 2);
    this.bennetForcado = true;
  }

  private voltarLive(): void {
    const { pc, chat, audio } = this.p;
    this.reconectarEm = -1;
    pc.aoVivo = true;
    pc.tituloLive = 'MADRUGADA ATÉ AS 6 | conversando com vcs 💬';
    pc.tituloAlerta = false;
    pc.marcarSujo();
    chat.reconectar(this.r.inteiro(22, 30));
    audio.volumeBus('musica', 0.22, 3);
    this.falar('p_voltou_live', false, 0.5);
  }

  // ---------- PC ----------
  private abriuNoPC(oque: string): void {
    const { chat } = this.p;
    if (oque === 'lixeira' && !this.ditas.has('p_apaguei')) {
      this.falar('p_apaguei', false, 0.8);
      chat.grupo('lixeira', 3, 1, 6);
      chat.fixo('fa', 'ABRE OS VÍDEOS. eu sei que vc ainda tem', 5);
    } else if (oque === 'notas' && !this.ditas.has('notas')) {
      this.ditas.add('notas');
      chat.grupo('notas', 2, 1, 5);
    } else if (oque.startsWith('arquivo:') && this.r.chance(0.5)) {
      chat.grupo('lixeira', 1, 0.8, 3);
    }
  }

  // ---------- diretor do Bennet ----------
  private progresso(): number { return clamp((this.minuto - BENNET_INICIO_MIN) / (FIM_MIN - BENNET_INICIO_MIN), 0, 1); }

  private agendarProxima(minimo = 25): void {
    const pr = this.progresso();
    let intervalo = lerp(100, 46, pr) * this.r.entre(0.8, 1.2) * MODOS[this.modo].folga;
    if (this.medicado()) intervalo *= 1.25; // o remédio deixa ele mais fraco
    this.proxVisita = this.t + Math.max(minimo, intervalo);
  }

  chamarBennet(): void {
    const { bennet } = this.p;
    if (bennet.fase === 'ausente') this.iniciarVisita(this.r.chance(0.5) ? 'janela' : 'canto');
    else if (bennet.fase === 'aviso') this.comecarAtaque();
  }

  // se a live adiantada já mostrou onde ele aparece, é lá mesmo
  private ondeBennet(): TipoAviso { const t = this.live.tipoBennet; this.live.tipoBennet = null; return t ?? (this.r.chance(0.5) ? 'janela' : 'canto'); }
  get proximoBennet(): number { return this.proxVisita; }
  // tem ataque, visita ou coisa acontecendo agora?
  get ocupado(): boolean { return !!this.ataqueAtivo || this.p.bennet.fase !== 'ausente' || this.t < this.respiroAte || !this.p.pc.aoVivo || this.p.pc.desligado || this.eventos.some((e) => e.descrever() !== null && e.nome !== 'stef' && e.nome !== 'ripduck'); }

  private iniciarVisita(tipo: TipoAviso): void {
    const { bennet, chat, audio, luzes, jogador } = this.p;
    this.travarAtaque('bennet');
    this.visitas++;
    bennet.fase = 'aviso';
    bennet.tFase = 0;
    this.tAviso = 0;
    this.olhandoBennet = 0;
    this.tForaDaCadeira = 0;
    this.pediuCadeira = false;
    this.falouCanto = false;
    this.duracaoAviso = lerp(13, 8, this.progresso()) * this.r.entre(0.9, 1.15);
    chat.tensao = 'aviso';
    if (tipo === 'janela') {
      bennet.mostrarJanela();
      audio.tocar('batida_janela', { pos: new THREE.Vector3((JANELA.x0 + JANELA.x1) / 2, 1.5, SALA.z1 + 0.08), volume: 1, distRef: 0.8 });
      if (this.r.chance(0.6)) this.falar('p_janela', false, 1.6);
      luzes.piscarAbajur = 0.8;
    } else {
      bennet.mostrarCanto();
      audio.tocar('rangido', { pos: new THREE.Vector3(-1.7, 0.1, 1.3), volume: 0.5, taxa: 0.7 });
      luzes.piscarAbajur = 1.6;
    }
    bennet.comecarDrone();
    bennet.olharPara(jogador.camera.position);
    chat.avisar(tipo);
    if (this.r.chance(0.35)) this.falar(this.r.chance(0.5) ? 'p_tao_vendo' : 'p_nao_e_loucura', false, this.r.entre(4, 7));
  }

  // O ATAQUE É UM JUMPSCARE: a cadeira gira de uma vez e a cara dele aparece colada na sua,
  // com o grito. Depois ele fica agarrado na cadeira e começa a defesa (Q e depois E, E, E...).
  private comecarAtaque(): void {
    const { bennet, jogador, pc, audio, pablo, chat, hud, rend, opcoes } = this.p;
    if (jogador.modo === 'pc') { pc.pararDeDigitar(); jogador.sairDoPC(); }
    if (jogador.modo === 'em_pe') return;
    bennet.fase = 'puxando';
    bennet.tFase = 0;
    this.tPuxao = 0;
    this.avisouDefesa = false;
    this.tentouSemRemedio = false;
    jogador.agarrar();
    this.puxaoDe = jogador.cadeiraYaw;
    jogador.cabecaYaw = 0;
    jogador.pitch = -0.04;
    // onde o olho vai estar depois do puxão (cadeira virada para o sul)
    const yaw = jogador.cadeiraYaw;
    jogador.cadeiraYaw = Math.PI;
    this.olhoPuxado = jogador.olhoSentado(new THREE.Vector3(), 0);
    jogador.cadeiraYaw = yaw;
    bennet.mostrarPuxando(Math.PI);
    bennet.ancora = this.olhoPuxado.clone().add(new THREE.Vector3(0, 0, 0.36));
    bennet.pesoAncora = 1;
    bennet.agito = 1;
    bennet.queixo = 0.62;
    bennet.olharPara(this.olhoPuxado);
    const forte = !opcoes.reduzirFlashes;
    audio.tocar('susto', { volume: 0.9, taxa: 1.12, bus: 'efeitos' });
    audio.tocar('cadeira', { pos: new THREE.Vector3(CADEIRA_POS.x, 0.4, CADEIRA_POS.z), volume: 1 });
    audio.volumeBus('musica', 0, 0.05);
    audio.volumeBus('ambiente', 0.15, 0.3);
    hud.flash(forte ? 0.85 : 0.5);
    rend.u.vermelho.value = forte ? 0.55 : 0.25;
    rend.u.falha.value = forte ? 0.8 : 0.25;
    this.comecarCoracao();
    pablo.definir('puxado');
    pablo.medo = 1;
    hud.limparLegenda();
    this.falar('p_solta', true, 0.95);
    chat.ataque();
    jogador.tremor = forte ? 3 : 1.4;
  }

  private empurrarCadeira(): void {
    const { jogador, hud, audio } = this.p;
    if (this.tPuxao < 1.05) return;
    if (!this.medicado()) {
      jogador.tremor = 2;
      if (!this.tentouSemRemedio) {
        this.tentouSemRemedio = true;
        this.falar('p_travou', true);
        hud.aviso('Sem o remédio você não tem força. Aperte Q!', 2.5);
      }
      return;
    }
    const d = anguloDif(jogador.cadeiraYaw, 0);
    jogador.cadeiraYaw += Math.sign(d || 1) * Math.min(Math.abs(d), 0.27);
    audio.tocar('rangido', { pos: new THREE.Vector3(CADEIRA_POS.x, 0.5, CADEIRA_POS.z), volume: 0.25, taxa: 1.6 + Math.random() * 0.4 });
  }

  private comecarAtras(): void {
    const { bennet, jogador, pablo, pc, hud } = this.p;
    bennet.fase = 'atras';
    bennet.tFase = 0;
    this.olhouFora = 0;
    jogador.tremor = 0.25;
    bennet.mostrarAtras();
    bennet.pararRespiracao(0.2);
    bennet.comecarRespiracao(0.95);
    bennet.proxSussurro = 2.2;
    this.duracaoAtras = lerp(10, 17, this.progresso());
    pablo.definir('normal');
    pablo.medo = 0.85;
    pc.uniforms.ruidoCam.value = 0.6;
    this.falar('p_olha_tela', true, 0.4);
    hud.aviso('Olhe só para a tela. Não olhe para ele.', 3.5);
  }

  private terminouVisita(foiEmbora: boolean): void {
    const { bennet, jogador, pablo, chat, pc, audio } = this.p;
    bennet.sumir();
    jogador.cadeiraTravada = false;
    jogador.tremor = 0;
    pablo.medo = 0.25;
    pc.uniforms.falha.value = 0;
    pc.uniforms.ruidoCam.value = 0;
    this.pararCoracao();
    audio.volumeBus('musica', 0.22, 4);
    audio.volumeBus('ambiente', 0.55, 3);
    this.soltarAtaque('bennet', 20);
    this.visitaForcada = false;
    if (!this.p.pc.aoVivo) this.reconectarEm = this.t + 4;
    if (foiEmbora) {
      this.aguentou++;
      this.falar('p_foi_embora', false, 0.6);
      if (this.r.chance(0.5)) this.falar('p_viram', false, 3);
      else this.falar('p_respira', false, 3);
      chat.sobreviveu();
    } else {
      chat.tensao = 'calmo';
      chat.grupo('sobreviveu', 2, 1, 5);
    }
    this.agendarProxima(28);
  }

  comecarCoracao(): void {
    if (this.coracao) return;
    this.coracao = this.p.audio.tocar('coracao', { loop: true, volume: 0.5, bus: 'efeitos', taxa: 1.15 });
  }

  pararCoracao(): void { this.coracao?.parar(1.5); this.coracao = null; }

  private atualizarBennet(dt: number): void {
    const { bennet, jogador, chat, hud, pc, luzes, rend, opcoes } = this.p;
    const u = rend.u;
    const flashes = opcoes.reduzirFlashes ? 0.35 : 1;
    if (bennet.fase === 'ausente') {
      if (this.minuto >= BENNET_INICIO_MIN - 10 && !this.ditas.has('p_ta_vindo')) this.falar('p_ta_vindo', false);
      if (this.bennetForcado && this.podeAtacar('bennet') && jogador.modo !== 'cinematica') {
        // live caiu: ele entra sem esperar
        this.bennetForcado = false;
        this.visitaForcada = true;
        this.iniciarVisita(this.ondeBennet());
        this.duracaoAviso = 3.5;
      } else if (this.minuto >= BENNET_INICIO_MIN && this.t >= this.proxVisita && this.podeAtacar('bennet') && jogador.modo !== 'cinematica') {
        this.iniciarVisita(this.ondeBennet());
      } else if (this.t >= this.proxVisita && !this.podeAtacar('bennet')) this.proxVisita = this.t + 8;
      u.falha.value = amortecer(u.falha.value, 0, 3, dt);
      return;
    }
    bennet.olharPara(bennet.fase === 'atras' ? this.posOuvido() : jogador.camera.position);
    if (bennet.fase === 'aviso') {
      this.tAviso += dt;
      // olhar direto para ele por muito tempo é um convite
      const cabeca = bennet.h.posOsso('head');
      const ang = jogador.olhandoPara(cabeca);
      if (ang < 0.2 && jogador.modo !== 'pc') {
        this.olhandoBennet += dt;
        if (bennet.tipo === 'canto' && !this.falouCanto) { this.falouCanto = true; this.falar('p_canto', false); }
      } else this.olhandoBennet = Math.max(0, this.olhandoBennet - dt * 0.5);
      pc.uniforms.falha.value = 0.08 * flashes * (0.5 + 0.5 * Math.sin(this.tAviso * 7));
      if (jogador.modo === 'em_pe') {
        this.tForaDaCadeira += dt;
        if (!this.pediuCadeira && this.tAviso > this.duracaoAviso * 0.5) {
          this.pediuCadeira = true;
          this.falar('p_volta_cadeira', true);
          chat.grupo('levantou', 2, 0.5, 3);
          chat.fixo('certo', 'volta pra cadeira, ele quer ela.', 1.2);
          hud.aviso('Volte para a cadeira!', 3);
        }
        if (this.tAviso > this.duracaoAviso + 15) { this.derrota('cadeira'); return; }
      }
      if (this.olhandoBennet > 1.8 || this.tAviso > this.duracaoAviso) {
        if (jogador.modo === 'em_pe') return; // espera ele sentar (com limite acima)
        if (!this.visitaForcada && this.medicado() && this.olhandoBennet < 1.8 && this.r.chance(0.45)) { this.terminouVisita(true); return; }
        this.comecarAtaque();
      }
      return;
    }
    if (bennet.fase === 'puxando') {
      this.tPuxao += dt;
      const tp = this.tPuxao;
      // jumpscare: a cadeira gira de uma vez (0,15 s), a cara dele fica colada e depois ele recua até agarrar a cadeira
      const susto = 1 - suave(0.7, 1.2, tp);
      bennet.ancora?.set(this.olhoPuxado.x + Math.sin(tp * 1.9) * 0.05 * (1 - susto), this.olhoPuxado.y - 0.07 * (1 - susto), this.olhoPuxado.z + lerp(0.66 - 0.16 * suave(2, 12, tp), 0.36, susto));
      bennet.agito = susto;
      bennet.queixo = lerp(0.1, 0.62 + Math.sin(tp * 37) * 0.06, susto);
      if (tp < 1.2) {
        jogador.tremor = lerp(0.6, opcoes.reduzirFlashes ? 1.4 : 3, susto);
        jogador.cabecaYaw = amortecer(jogador.cabecaYaw, 0, 12, dt);
        jogador.pitch = amortecer(jogador.pitch, -0.04, 12, dt);
      }
      if (tp >= 1.2 && !this.avisouDefesa) {
        this.avisouDefesa = true;
        hud.aviso(this.medicado() ? 'Aperte E várias vezes para voltar ao PC!' : 'Q: remédio. Depois E várias vezes para voltar ao PC!', 4);
      }
      if (tp < 0.15) {
        jogador.cadeiraYaw = this.puxaoDe + anguloDif(this.puxaoDe, Math.PI) * suave(0, 1, tp / 0.15);
        luzes.brilhoMonitor *= 0.4;
      } else if (tp < 1.2) {
        jogador.cadeiraYaw = Math.PI;
      } else {
        // ele puxa de volta
        const forca = lerp(0.22, 0.42, this.progresso()) * MODOS[this.modo].puxao;
        const d = anguloDif(jogador.cadeiraYaw, Math.PI);
        if (Math.abs(d) > 0.02) jogador.cadeiraYaw += Math.sign(d) * Math.min(Math.abs(d), forca * dt);
        if (Math.abs(anguloDif(jogador.cadeiraYaw, 0)) < 0.3) { this.comecarAtras(); return; }
        if (this.tPuxao > 12) { this.derrota('puxou'); return; }
      }
      u.vermelho.value = amortecer(u.vermelho.value, 0.25 * flashes, 4, dt);
      u.falha.value = amortecer(u.falha.value, 0.15 * flashes, 3, dt);
      pc.uniforms.falha.value = 0.4 * flashes;
      return;
    }
    if (bennet.fase === 'atras') {
      jogador.cadeiraYaw = amortecer(jogador.cadeiraYaw, 0, 8, dt);
      u.vermelho.value = amortecer(u.vermelho.value, 0, 2, dt);
      u.falha.value = 0.05 * flashes;
      pc.uniforms.falha.value = (0.18 + 0.12 * Math.sin(bennet.tFase * 9)) * flashes;
      luzes.brilhoMonitor *= 0.75 + 0.25 * Math.sin(bennet.tFase * 17) * flashes;
      const fora = jogador.modo === 'pc' ? 0 : jogador.anguloParaTela();
      if (fora > 0.62) this.olhouFora += dt; else this.olhouFora = Math.max(0, this.olhouFora - dt * 0.6);
      if (this.olhouFora > 0.55) { this.derrota('olhou'); return; }
      bennet.proxSussurro -= dt;
      if (bennet.proxSussurro <= 0 && bennet.tFase < this.duracaoAtras - 2) {
        bennet.proxSussurro = this.r.entre(3.2, 4.6);
        const s = bennet.sussurrar();
        hud.legenda('Bennet', TEXTOS_BENNET[s], 2.2, 'bennet');
      }
      if (bennet.tFase > this.duracaoAtras) this.terminouVisita(true);
    }
  }

  private posOuvido(): THREE.Vector3 {
    const cam = this.p.jogador.camera;
    const dir = new THREE.Vector3(1, 0, 0.35).applyQuaternion(cam.quaternion);
    return cam.position.clone().addScaledVector(dir, 0.12);
  }

  // ---------- derrota ----------
  // outro monstro pegou o jogador: o susto é dele, o painel fala dele
  derrotaMonstro(info: InfoDerrota): void {
    if (this.fim !== 'nao') return;
    this.infoDerrota = info;
    this.derrota('monstro');
  }

  derrota(motivo: Motivo): void {
    const { jogador, bennet, audio, hud, pc, rend, opcoes, chat } = this.p;
    if (this.fim !== 'nao') return;
    this.fim = 'derrota';
    this.motivo = motivo;
    this.tFim = 0;
    for (const ev of this.eventos) ev.encerrar();
    pc.pararDeDigitar();
    if (jogador.modo === 'pc') jogador.sairDoPC();
    jogador.modo = 'cinematica';
    jogador.cadeiraTravada = true;
    this.camSusto.copy(jogador.camera.position);
    this.camQuat.copy(jogador.camera.quaternion);
    bennet.pararRespiracao(0.1);
    if (motivo === 'monstro') {
      bennet.sumir();
      this.infoDerrota?.alvo?.mostrarSusto(jogador.camera, 1.0, 0);
      audio.tocar('susto', { volume: 1, bus: 'efeitos', taxa: this.infoDerrota?.taxaGrito ?? 1 });
      if (this.infoDerrota?.somExtra) audio.tocar(this.infoDerrota.somExtra, { volume: 0.9, bus: 'efeitos' });
    } else {
      bennet.fase = 'susto';
      bennet.mostrarSusto(jogador.camera, 1.1);
      bennet.olharPara(jogador.camera.position);
      bennet.queixo = 0.66;
      audio.tocar('susto', { volume: 1, bus: 'efeitos' });
    }
    audio.volumeBus('musica', 0, 0.1);
    hud.flash(0.7);
    hud.limparLegenda();
    rend.u.falha.value = opcoes.reduzirFlashes ? 0.3 : 1;
    rend.u.vermelho.value = opcoes.reduzirFlashes ? 0.2 : 0.6;
    chat.tensao = 'ataque';
    this.filaFalas = [];
    this.falando?.parar(0.05);
    this.falando = null;
  }

  private iluminarSusto(t: number): void {
    const cam = this.p.jogador.camera;
    if (t >= 1.3) { this.luzSusto.intensity = 0; return; }
    this.luzSusto.position.copy(cam.position).addScaledVector(cam.getWorldDirection(this.dirSusto), 0.04);
    this.luzSusto.position.y -= 0.2;
    const calmo = this.p.opcoes.reduzirFlashes;
    // a pele do Bennet é escura e ele chega contra a luz do monitor: precisa de mais
    const forca = this.motivo === 'monstro' ? 0.42 : 1.7;
    this.luzSusto.intensity = forca * suave(0, 0.1, t) * (calmo ? 1 : 0.85 + 0.15 * Math.sin(t * 70));
    // o chuvisco e o vermelho entram com tudo e baixam logo, para dar tempo de ver o rosto
    const u = this.p.rend.u, passou = suave(0.08, 0.34, t);
    u.falha.value = calmo ? lerp(0.3, 0.1, passou) : lerp(1, 0.22, passou);
    u.vermelho.value = calmo ? 0.15 : lerp(0.6, 0.28, passou);
  }

  private atualizarDerrota(dt: number): void {
    const { jogador, bennet, rend, pc, pablo, audio, chat, hud, opcoes } = this.p;
    this.tFim += dt;
    const t = this.tFim;
    const u = rend.u;
    const cam = jogador.camera;
    this.iluminarSusto(t);
    if (this.motivo === 'monstro') {
      const alvo = this.infoDerrota?.alvo ?? null;
      if (t < 1.3) {
        cam.position.copy(this.camSusto);
        cam.quaternion.copy(this.camQuat);
        alvo?.mostrarSusto(cam, lerp(1.0, 0.34, suave(0, 0.22, t)), t);
        const treme = (opcoes.reduzirFlashes ? 0.004 : 0.016) * (1 - t / 1.3);
        cam.position.add(new THREE.Vector3((Math.random() - 0.5) * treme, (Math.random() - 0.5) * treme, 0));
        return;
      }
      u.escuro.value = 1;
      u.falha.value = 0;
      u.vermelho.value = 0;
      alvo?.sumir();
      if (t > 3.0 && !this.ditas.has('painel_derrota')) {
        this.ditas.add('painel_derrota');
        audio.volumeBus('ambiente', 0.2, 1);
        this.mostrarDerrota();
      }
      return;
    }
    if (t < 1.3) {
      // o bote: ele avança até o rosto, de boca aberta
      cam.position.copy(this.camSusto);
      const d = lerp(1.1, 0.36, suave(0, 0.22, t));
      bennet.mostrarSusto(cam, d);
      bennet.olharPara(cam.position);
      bennet.queixo = 0.66 + Math.sin(t * 40) * 0.07;
      const treme = (opcoes.reduzirFlashes ? 0.004 : 0.016) * (1 - t / 1.3);
      cam.position.add(new THREE.Vector3((Math.random() - 0.5) * treme, (Math.random() - 0.5) * treme, 0));
      return;
    }
    if (t < 2.4) {
      u.escuro.value = 1;
      bennet.sumir();
      u.falha.value = 0;
      u.vermelho.value = 0;
      return;
    }
    // final: a live mostra o Pablo sorrindo para a webcam
    {
      if (pablo.estado !== 'possuido') {
        jogador.cadeiraYaw = 0;
        jogador.cabecaYaw = 0;
        pablo.definir('possuido');
        pablo.medo = 0;
        pc.abrir('live');
        pc.uniforms.ruidoCam.value = 0.3;
        audio.volumeBus('ambiente', 0.25, 1);
      }
      u.escuro.value = amortecer(u.escuro.value, 0, 3, dt);
      cam.position.set(TELA.x, TELA.centroY + 0.01, TELA.z + 0.42);
      cam.lookAt(TELA.x, TELA.centroY, TELA.z);
      cam.fov = 52;
      cam.updateProjectionMatrix();
      if (t > 5.2 && !this.ditas.has('b_boa_noite')) {
        this.ditas.add('b_boa_noite');
        const s = audio.tocar('b_boa_noite', { volume: 1, bus: 'vozes', analisar: true });
        hud.legenda('Pablo?', TEXTOS_BENNET.b_boa_noite, s?.duracao ?? 3, 'bennet');
        pc.tituloLive = 'BENNET VOLTOU';
        pc.tituloAlerta = true;
        pc.marcarSujo();
        chat.grupo('derrota', 10, 0.5, 9);
        chat.fixo('fa', 'ELE VOLTOU!!! EU SABIA', 1.5);
        chat.fixo('teatro', '...isso não tá no roteiro', 4);
      }
      pc.uniforms.falha.value = t > 5.2 ? 0.12 * (opcoes.reduzirFlashes ? 0.3 : 1) : 0;
      if (t > 12.5 && !this.ditas.has('painel_derrota')) {
        this.ditas.add('painel_derrota');
        this.mostrarDerrota();
      }
    }
  }

  private mostrarDerrota(): void {
    const textos: Record<Motivo, string> = {
      puxou: 'Você não voltou para o PC a tempo. Ele queria a cadeira, e agora ela é dele.',
      olhou: 'Você olhou para ele. Uma vez já bastou.',
      cadeira: 'Você deixou a cadeira vazia. Ele sentou.',
      monstro: '',
    };
    if (this.motivo === 'monstro' && this.infoDerrota) {
      el('derrota-titulo').textContent = this.infoDerrota.titulo;
      el('derrota-texto').textContent = `${this.infoDerrota.texto} ${this.infoDerrota.dica} Ao recomeçar, os sustos da noite são sorteados de novo.`;
    } else {
      el('derrota-titulo').textContent = 'BENNET VOLTOU';
      el('derrota-texto').textContent = textos[this.motivo] + ' Dica: Q toma o remédio. Depois aperte E várias vezes para voltar ao PC e olhe só para a tela até a respiração sumir.';
    }
    el('derrota-stats').innerHTML = this.estatisticas();
    const salvo = lerSalvo();
    el('btn-continuar-hora').classList.toggle('escondido', !salvo);
    if (salvo) el('btn-continuar-hora').textContent = `CONTINUAR DAS ${formatarHora(salvo.minuto)}`;
    this.rodando = false;
    document.exitPointerLock();
    painel('derrota', true);
  }

  estatisticas(): string {
    return `Modo: <b>${MODOS[this.modo].nome}</b><br>Chegou até: <b>${formatarHora(this.minuto)}</b><br>Visitas do Bennet que você aguentou: <b>${this.aguentou}</b> de ${this.visitas}<br>Sustos à toa: <b>${this.sustos.levados}</b><br>Remédio tomado: <b>${this.doses}</b> ${this.doses === 1 ? 'vez' : 'vezes'}`;
  }

  // ---------- final secreto: o PC explodiu e a live caiu ----------
  finalSecreto(): void {
    if (this.fim !== 'nao') return;
    const { chat, audio } = this.p;
    this.fim = 'secreto';
    apagarSalvo();
    this.tFim = 0;
    this.historia.pcExplodiu = true;
    for (const ev of this.eventos) ev.encerrar();
    this.filaFalas = [];
    chat.caiu = true;
    this.pararCoracao();
    audio.volumeBus('musica', 0, 1);
  }

  private atualizarSecreto(dt: number): void {
    this.tFim += dt;
    const u = this.p.rend.u;
    u.escuro.value = suave(1.5, 4.5, this.tFim);
    this.p.explosao.atualizar(dt);
    if (this.tFim > 5.5 && !this.ditas.has('painel_fim')) {
      this.ditas.add('painel_fim');
      this.final.mostrarPainel('FINAL SECRETO', 'O PC explodiu e a live caiu no meio da madrugada. O ripduck_clips não aceita crítica. Ninguém viu o resto da noite.',
        'Quando o ripduck_clips perguntar se você gostou, pense bem na resposta.');
    }
  }

  // ---------- amanhecer ----------
  private amanhecer(): void {
    const { bennet, jogador, audio, chat, hud } = this.p;
    this.fim = 'amanheceu';
    apagarSalvo();
    this.tFim = 0;
    for (const ev of this.eventos) ev.encerrar();
    this.neblinaAlvo = 0.05;
    this.p.casa.farolForca = 0;
    bennet.sumir();
    jogador.cadeiraTravada = false;
    jogador.tremor = 0;
    this.pararCoracao();
    audio.volumeBus('musica', 0.22, 2);
    audio.volumeBus('ambiente', 0.55, 2);
    this.p.rend.u.vermelho.value = 0;
    this.p.rend.u.falha.value = 0;
    this.p.pc.uniforms.falha.value = 0;
    hud.hora('06:00');
    this.filaFalas = [];
    void chat;
    this.final.comecar(this.historia.neexCalmo && this.historia.dollzitaVencida ? 'verdadeiro' : 'normal');
  }

  private atualizarAmanhecer(dt: number): void {
    this.tFim += dt;
    this.final.atualizar(dt);
  }

  // ---------- quadro ----------
  atualizar(dt: number): void {
    const P = this.p;
    const { jogador, pablo, bennet, chat, pc, luzes, hud, quarto, audio, rend, poeira, fora, opcoes } = P;
    this.tempoTotal += dt;
    this.live.esconder();
    if (this.rodando) {
      this.t += dt;
      if (this.fim === 'nao') {
        this.minuto = Math.min(FIM_MIN, this.minuto + (dt * this.velocidade) / SEG_POR_MIN);
        if (this.minuto >= FIM_MIN) {
          // o final usa os monstros: se a internet ainda está trazendo algum, o relógio espera um pouco em 5:59
          if (!this.p.chegadas.completo && this.esperaFim < 60) { this.esperaFim += dt; this.minuto = FIM_MIN - 0.01; } else this.amanhecer();
        }
      }
      // hora cheia
      const hora = Math.floor(this.minuto / 60);
      if (hora > this.horaAnunciada && this.fim === 'nao') {
        this.horaAnunciada = hora;
        if (hora < FIM_MIN / 60) this.salvarHora = hora;
        hud.hora(formatarHora(hora * 60));
        chat.grupo('hora', this.r.inteiro(1, 2), 0.5, 4, formatarHora(hora * 60));
      }
      if (this.fim === 'nao') {
        this.atualizarBennet(dt);
        if (this.fim === 'nao') for (const ev of this.eventos) ev.atualizar(dt);
        if (this.fim === 'nao' && this.salvarHora) this.tentarSalvar();
      } else if (this.fim === 'derrota') this.atualizarDerrota(dt);
      else if (this.fim === 'secreto') this.atualizarSecreto(dt);
      else this.atualizarAmanhecer(dt);
      // remédio
      if (this.tomando >= 0) {
        const antes = this.tomando;
        this.tomando += dt;
        if (antes < 1.4 && this.tomando >= 1.4) this.engoliu();
        const k = this.tomando < 0.6 ? suave(0, 0.6, this.tomando) : 1 - suave(1.2, 1.7, this.tomando);
        quarto.frascoRemedio.position.y = 0.787 + k * 0.08;
        quarto.frascoRemedio.rotation.z = k * 0.5;
        if (this.tomando > 1.8) { this.tomando = -1; quarto.frascoRemedio.position.y = 0.787; quarto.frascoRemedio.rotation.z = 0; }
      }
      const med = this.medicado();
      rend.u.calma.value = amortecer(rend.u.calma.value, med ? 0.55 : 0, 1.5, dt);
      if (this.fim === 'nao') {
        const resta = Math.ceil(this.remedioAte - this.t);
        const perigo = bennet.fase === 'puxando' || bennet.fase === 'aviso';
        hud.remedio(med ? `💊 Remédio fazendo efeito (${resta} s)` : perigo ? '💊 Remédio: TOME AGORA (Q)' : '💊 Remédio: pode tomar (Q)');
        if (!this.avisouRemedio && this.t > 30 && this.doses === 0) {
          this.avisouRemedio = true;
          hud.aviso('Dica: Q toma o remédio (o frasco fica na mesa).', 4);
        }
      } else hud.remedio('');
      // falas soltas
      if (this.reconectarEm > 0 && this.t >= this.reconectarEm && this.fim === 'nao') this.voltarLive();
      if (this.fim === 'nao' && bennet.fase === 'ausente' && !this.ataqueAtivo && !chat.caiu) {
        this.proxFalaSolta -= dt;
        if (this.proxFalaSolta <= 0) {
          this.proxFalaSolta = this.r.entre(70, 120);
          const silencioso = chat.tempo - chat.ultimoJogador > 70;
          if (silencioso && this.t - this.ultimaFalaComigo > 120) { this.ultimaFalaComigo = this.t; this.falar('p_fala_comigo'); }
          else {
            if (!this.falasSoltas.length) this.falasSoltas = this.r.embaralhar([...FALAS_SOLTAS]);
            this.falar(this.falasSoltas.pop()!);
          }
        }
      }
      this.atualizarFalas();
      chat.atualizar(dt);
    }
    // relógio que faz tique
    this.proxTique -= dt;
    if (this.proxTique <= 0 && this.rodando) {
      this.proxTique = 1;
      audio.tocar('tique', { pos: new THREE.Vector3(MESA_X + 0.72, 1.82, SALA.z0 + 0.05), volume: 0.18, distRef: 0.5 });
    }
    // jogador e corpos (a cadeira gira junto com o jogador sentado)
    jogador.atualizar(dt, this.tempoTotal);
    quarto.cadeira.rotation.y = jogador.cadeiraYaw;
    // a boca do Pablo mexe com a voz dele (e com a do jogador no microfone)
    pablo.nivelVoz = Math.max(audio.nivelVoz(), P.voz.parcial ? 0.22 + 0.3 * Math.abs(Math.sin(this.tempoTotal * 13)) : 0);
    pablo.atualizar(dt, jogador, this.tempoTotal);
    bennet.atualizar(dt, this.tempoTotal);
    // PC e luzes
    pc.atualizar(dt, this.minuto);
    luzes.corMonitor.copy(pc.corMedia);
    if (bennet.fase !== 'puxando' && bennet.fase !== 'atras') luzes.brilhoMonitor = pc.brilhoMedio;
    luzes.atualizar(dt, this.tempoTotal, opcoes.reduzirFlashes);
    luzes.brilhoMonitor = pc.brilhoMedio;
    quarto.abajur.ligado = luzes.abajurLigado;
    animarQuarto(quarto, this.minuto, this.t, dt);
    animarFora(fora, this.tempoTotal, luzes.amanhecer, jogador.camera.position);
    // casa: portas, lâmpadas, luz da janela vista de fora; neblina e som do lado de fora
    const zonaJog = jogador.modo === 'em_pe' ? zonaDe(jogador.pos.x, jogador.pos.z) : 'quarto';
    const estaFora = zonaJog === 'fora';
    animarCasa(P.casa, dt, this.tempoTotal, opcoes.reduzirFlashes, estaFora);
    if (P.cena.fog instanceof THREE.FogExp2) P.cena.fog.density = amortecer(P.cena.fog.density, this.neblinaAlvo + luzes.amanhecer * 0.035, 0.6, dt);
    this.foraAgora = amortecer(this.foraAgora, estaFora ? 1 : 0, 2.5, dt);
    for (const s of this.ambFora) s.ganho.gain.value = this.foraAgora * (s === this.ambFora[0] ? 0.55 : 0.5);
    // a luz da CAM 2 acende quando ele levanta da cadeira e apaga quando senta (F liga e desliga);
    // apagada, sobra a luzinha da câmera, que mostra só o que está a um passo
    if (jogador.modo !== this.modoAntes) {
      if (jogador.modo === 'em_pe' && this.modoAntes !== 'cinematica') jogador.lanterna = true;
      else if (jogador.modo === 'sentado' || jogador.modo === 'pc') jogador.lanterna = false;
      this.modoAntes = jogador.modo;
      hud.modo(jogador.modo);
    }
    P.lanterna.intensity = amortecer(P.lanterna.intensity, this.fim !== 'nao' ? 0 : (jogador.lanterna ? 14 : jogador.modo === 'em_pe' ? 0.45 : 0) * luzes.apagao, luzes.apagao < 1 ? 40 : 18, dt);
    P.neex.atualizar(dt, this.tempoTotal);
    P.geraldo.atualizar(dt, this.tempoTotal);
    P.stef.atualizar(dt, this.tempoTotal, jogador.camera);
    P.cavalo.atualizar(dt);
    pc.mostrarCursor = this.rodando && this.fim === 'nao' && jogador.modo === 'pc';
    poeira.atualizar(dt, this.tempoTotal, luzes.corMonitor, luzes.brilhoMonitor, luzes.abajurLigado ? 1 : 0, window.innerHeight);
    if (quarto.ventilador) quarto.ventilador.rotation.y += dt * 1.1;
    // o patinho da mesa: aliado, ele olha para o lado de onde o próximo susto vem
    P.patinho.aliado = this.historia.ripDuckAliado;
    P.patinho.perigo = bennet.visivel ? bennet.h.raiz.position : P.neex.visivel ? P.neex.pos : P.stef.visivel ? P.stef.h.raiz.position : P.geraldo.visivel ? P.geraldo.pos : null;
    this.alvoPato.position.copy(P.patinho.raiz.position).y += 0.06;
    this.alvoPato.updateMatrixWorld();
    if (P.patinho.atualizar(dt, jogador.camera, !pc.desligado) && this.rodando) {
      if (this.r.chance(0.4)) audio.tocar('quack', { pos: P.patinho.raiz.position, volume: 0.12, taxa: 1.5 });
      if (this.r.chance(0.3)) chat.postar(chat.qualquerNick(), this.r.um(['esse pato da mesa não tava do outro lado?', 'o patinho mudou de lugar kkkkk', 'b3nny quem mexeu no pato']), 'normal', 3);
    }
    this.live.atualizar(dt, this.fim === 'nao');
    // de pé, a imagem é a da câmera da cabeça: lente aberta, mais ruído e os dados na tela
    const corpo = jogador.modo === 'em_pe' ? 1 : 0;
    rend.u.corpo.value = amortecer(rend.u.corpo.value, corpo, 5, dt);
    rend.u.lente.value = amortecer(rend.u.lente.value, jogador.modo === 'pc' ? 0 : corpo ? 0.2 : 0.05, 5, dt);
    hud.camera(corpo > 0 && this.rodando && this.fim === 'nao', this.minuto, this.t, jogador.lanterna);
    // mira e dica
    if (this.rodando && this.fim === 'nao') {
      if (jogador.modo === 'pc') {
        hud.esconderMira(true);
        const sai = !this.fPreso;
        hud.dica(pc.digitando ? `Enter envia · botão direito para de escrever${sai ? ' · segure F: sair do PC' : ''}` : pc.dicaAtual || (sai ? 'F: sair do PC' : null), false);
      } else {
        hud.esconderMira(false);
        const alvo = quarto.interacoes.mirar(jogador.camera, quarto.bloqueadores);
        if (alvo) hud.dica(alvo.item.dica(), true);
        else if (bennet.fase === 'puxando') hud.dica(this.medicado() ? 'E E E E — volte para o PC!' : 'Q — tome o remédio!', false);
        else hud.dica(null, false);
      }
    } else hud.dica(null, false);
    this.prepararDesenho(dt);
    audio.ouvinte(jogador.camera);
    hud.atualizar(dt);
    P.chatHud.atualizar(dt, this.rodando && this.fim === 'nao' && jogador.modo !== 'pc', chat.espectadores, pc.aoVivo);
    if (opcoes.modoTeste) {
      hud.teste(`${formatarHora(this.minuto)}  modo ${MODOS[this.modo].nome}  relógio ${this.velocidade}×  ataque: ${this.ataqueAtivo ?? '-'}\nBennet: ${bennet.fase}${bennet.fase === 'ausente' ? `  próxima em ${Math.max(0, Math.round(this.proxVisita - this.t))} s` : ''}\n${this.eventos.map((e) => e.estado()).join('\n')}\nremédio: ${this.medicado() ? 'ativo' : 'não'}  modo: ${jogador.modo}  lugar: ${zonaJog}\n1 Bennet · 2-7 outros (shift = perigo) · 9 susto (shift = na cara) · 8 fim (shift = verdadeiro) · T +30min · 0 rápido`);
    } else hud.teste(null);
    void CADEIRA_POS;
  }

  // o que precisa ser desenhado neste quadro: cômodos à vista, as lâmpadas de cada um e a sombra dos corpos
  private prepararDesenho(dt: number): void {
    const { jogador, visao, luzes, vultos } = this.p;
    const c = jogador.camera.getWorldPosition(this.olhoCam);
    const zona = zonaDe(c.x, c.z);
    visao.atualizar(zona, zona === 'fora' && Math.hypot(c.x + 2.45, c.z + 1.4) > 28);
    luzes.distribuir(dt, c, zona, visao.comodos);
    vultos.quadro(dt, c);
  }

  // de volta ao menu principal: a noite para onde está (o ponto salvo continua valendo)
  parar(): void {
    this.rodando = false;
    this.luzSusto.intensity = 0;
    this.ligarSomDaTv(false);
    this.filaFalas = [];
    this.falando?.parar(0.05);
    this.falando = null;
    this.pararCoracao();
    for (const ev of this.eventos) ev.encerrar();
  }

  pausar(): void { this.p.audio.pausar(); }
  continuar(): void { this.p.audio.continuar(); }
}
