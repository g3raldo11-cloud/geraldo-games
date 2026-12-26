import * as THREE from 'three';
import type { Evento, Guardado } from './evento';
import type { Jogo } from '../jogo/jogo';
import { BENNET_INICIO_MIN, CADEIRA_POS } from '../config';
import { TEXTOS_BENNET } from '../monstros/bennet';
import { zonaDe } from '../mundo/casa';
import { Aleatorio, amortecer, clamp, lerp, suave } from '../util';

// SUSTOS À TOA: entre um perigo e outro a casa não fica quieta. Nada daqui mata.
//  pisca       a luz cai e volta, e a cada volta o Bennet está mais perto. Com o jogador olhando para o PC, ele fica
//              atrás da cadeira e quem mostra é a webcam (com o atraso da live)
//  cara        do nada, a cara dele na frente da do Pablo, com o grito. No PC, ele sai da tela e só o Pablo vê
//  pisca_cara  a luz volta, parece que acabou, e aí vem a cara
//  casa        passos no corredor, a porta abre sozinha, a TV liga sozinha, o abajur apaga
//  sussurro    uma frase no ouvido
//  banheiro    no caminho do banheiro ele está no fim do corredor; a luz cai, e ele já está na frente
// Só acontecem na calmaria: nunca junto de um ataque, de um minijogo ou do telefone, nem logo antes de um deles.
// O remédio ajuda: com ele fazendo efeito demoram mais e metade das caras não vem.
// "Reduzir flashes": em vez de piscar, a luz baixa devagar, uma vez só.

type Cena = 'pisca' | 'cara' | 'pisca_cara' | 'banheiro';
type Tipo = Exclude<Cena, 'banheiro'> | 'casa' | 'sussurro';
type Onde = 'longe' | 'meio' | 'perto';
type Passo = [quando: number, luz: number, onde: Onde | null];

// a luz nunca pisca mais que duas vezes por segundo
const ROTEIROS: Passo[][] = [
  // a luz cai e volta, e ele cada vez mais perto
  [[0, 0, null], [0.35, 1, 'longe'], [0.9, 0, null], [1.15, 1, 'meio'], [1.65, 0, null], [1.9, 1, 'perto'], [2.4, 0, null], [2.7, 1, null]],
  // uma queda só, e ele já está do lado
  [[0, 0, null], [0.55, 1, 'perto'], [1.4, 0, null], [1.75, 1, null]],
  // a luz fica: é ele que falha, como uma imagem com defeito
  [[0, 1, 'longe'], [0.14, 1, null], [0.3, 1, 'longe'], [0.8, 1, null], [0.95, 1, 'longe'], [1.05, 1, null], [1.3, 1, 'meio'], [1.8, 1, null], [1.9, 1, 'meio'], [2.0, 1, null]],
];
const MANSO: Passo[] = [[0, 0.22, null], [0.9, 0.22, 'meio'], [2.4, 0.03, null], [2.8, 1, null]]; // "reduzir flashes"
const IDA: Passo[] = [[0, 0, null], [0.28, 1, 'longe'], [0.85, 0, null]];
// a quantos metros ele aparece (de, até). "meio" e "perto" também dependem de quão longe deu para começar
const DISTANCIAS: Record<Onde, [number, number]> = { longe: [1.5, 4.6], meio: [1.2, 2.6], perto: [0.95, 1.35] };
const ENCURTA: Record<Onde, number> = { longe: 9, meio: 0.72, perto: 0.8 };

// a cara: quanto tempo antes a luz cai, quanto tempo ela fica, o preto depois dela e a volta da imagem (segundos)
const QUEDA = 0.22, CARA = 0.78, PRETO = 0.22, VOLTA = 0.4;
const SACOLA: Tipo[] = ['pisca', 'pisca', 'pisca', 'cara', 'cara', 'cara', 'pisca_cara', 'casa', 'sussurro'];
const FALAS_CARA = ['p_cavalo', 'p_viram', 'p_respira', 'p_nao_e_loucura', 'p_to_bem', 'p_juro'];
const FALAS_PISCA = ['p_tao_vendo', 'p_viram', 'p_nao_e_loucura', 'p_respira'];
const SUSSURROS = ['b_olha', 'b_lembra', 'b_gostavam', 'b_cadeira'];
const CORREDOR_X = -2.77;
const RESPIRO = 8; // segundos quietos depois de um perigo de verdade (outro ataque só vem depois de uns 30: é aí que a casa mais assusta)

export class EventoSustos implements Evento {
  readonly nome = 'sustos';
  fase: 'espera' | Cena | 'fim' = 'espera';
  levados = 0;
  private r = new Aleatorio(1);
  private noite = 0;
  private relogio = 0;
  private agenda: { t: number; f: () => void }[] = [];
  // quando vem o próximo (só conta na calmaria) e qual é
  private falta = 30;
  private sacola: Tipo[] = [];
  private ultimo: Tipo | null = null;
  private tentativas = 0;
  private perigoEm = -99; // a última vez que havia um perigo de verdade
  private daCasa: string[] = [];
  private jaFoi = new Set<string>(); // o que só acontece uma vez por noite
  private falas: string[] = [];
  // a ida ao banheiro
  private foraDoQuarto = false;
  private querCorredor = false;
  private ultimaIda = -999;
  // a cena de agora
  private t = 0;
  private roteiro: Passo[] = [];
  private i = -1; // passo em que a luz está
  private iTela = -1; // passo que a imagem da live está mostrando
  private luz = 1;
  private caraEm = Infinity; // em que segundo vem a cara
  private dono = false; // a trava dos ataques é nossa (no caminho do banheiro ela é do cavalo)
  private nasCostas = false;
  private soEle = false;
  private atraso = 0;
  private chuvisco = 0;
  private somEm = -9;
  private gritou = false;
  private lugar: { x: number; z: number } | null = null;
  private comecou = 9; // a que distância foi a primeira aparição desta cena
  // depois dela
  private coracaoAte = 0;
  private assustado = 0;
  private comentarAte = 0;
  private ultimaCena: Cena | 'casa' | 'sussurro' = 'pisca';
  private nTeste = 0;
  private raio = new THREE.Ray();
  private v = new THREE.Vector3();
  private v2 = new THREE.Vector3();

  constructor(private jogo: Jogo) {}

  private depois(seg: number, f: () => void): void {
    const n = this.noite;
    this.agenda.push({ t: this.relogio + seg, f: () => { if (n === this.noite) f(); } });
  }

  private get emCena(): boolean { return this.fase !== 'espera' && this.fase !== 'fim'; }
  private get calma(): boolean { return this.jogo.p.opcoes.reduzirFlashes; }
  private get olhandoOPC(): boolean { const c = this.jogo.p.jogador; return c.modo === 'pc' || (c.modo === 'sentado' && c.anguloParaTela() < 0.6); }

  // ---------- quando ----------
  private calmo(): boolean {
    const j = this.jogo, { bennet, jogador, chat, pc, celular, clipe } = j.p;
    if (j.ataqueAtivo || j.t - this.perigoEm < RESPIRO || bennet.visivel || jogador.modo === 'cinematica') return false;
    if (chat.caiu || !pc.aoVivo || pc.desligado || pc.sobreposicao || j.pcBloqueado || celular.aberto || clipe.ativo || j.live.mostrando) return false;
    if (jogador.modo === 'em_pe' && zonaDe(jogador.pos.x, jogador.pos.z) === 'fora') return false;
    // um perigo de verdade está para chegar: a vez é dele
    if (j.minuto >= BENNET_INICIO_MIN - 3 && j.proximoBennet - j.t < 6) return false;
    return !j.eventos.some((e) => { const m = e.previsao?.(); return e.prendeF || (m != null && m - j.minuto < 4 && m - j.minuto > -8); });
  }

  private proximo(): void {
    const j = this.jogo, { pc } = j.p;
    if (!this.sacola.length) this.encherSacola();
    let tipo = this.sacola[0];
    const guardado = !j.chegou('bennet') && tipo !== 'casa'; // ele ainda está sendo baixado: por enquanto, só a casa
    if (guardado) tipo = 'casa';
    else if (j.medicado() && (tipo === 'cara' || tipo === 'pisca_cara') && this.r.chance(0.5)) tipo = 'pisca'; // o remédio segura ele longe
    // com a live escondida atrás do ROBLOXO ele não teria onde piscar: ou vem a cara, ou é a casa que mexe
    const semCam = this.olhandoOPC && !pc.camAVista;
    if (tipo === 'pisca_cara' && semCam) tipo = 'cara';
    else if (tipo === 'pisca' && semCam) tipo = j.medicado() || this.ultimo === 'cara' || this.ultimo === 'pisca_cara' ? 'casa' : 'cara';
    const foi = tipo === 'casa' ? this.mexerNaCasa() : tipo === 'sussurro' ? this.sussurrar() : this.comecar(tipo);
    // não deu agora (ele está de cara para a parede, por exemplo): tenta daqui a pouco, ou passa para outro
    if (!foi) { this.falta = 2.5; if (++this.tentativas < 4) return; }
    this.tentativas = 0;
    if (!guardado) { this.sacola.shift(); this.ultimo = tipo; }
    if (!foi) return;
    const tarde = suave(24 * 60, 28 * 60, j.minuto);
    this.falta = this.r.entre(lerp(17, 11, tarde), lerp(28, 21, tarde)) + (tipo === 'cara' || tipo === 'pisca_cara' ? 5 : 0);
  }

  // todos os tipos, embaralhados, sem duas caras seguidas
  private encherSacola(): void {
    const cara = (t: Tipo | null): boolean => t === 'cara' || t === 'pisca_cara';
    do this.sacola = this.r.embaralhar([...SACOLA]);
    while (this.sacola.some((t, i) => cara(t) && cara(i ? this.sacola[i - 1] : this.ultimo)) || (!this.ultimo && this.sacola[0] !== 'pisca'));
  }

  // No caminho do banheiro. Na hora do cavalo ele vem sempre; quando o jogador vai porque quis, às vezes.
  private noCorredor(): void {
    const j = this.jogo, { jogador } = j.p;
    if (jogador.modo !== 'em_pe') { this.foraDoQuarto = this.querCorredor = false; return; }
    const { x, z } = jogador.pos, zona = zonaDe(x, z);
    if (zona !== 'corredor' && zona !== 'banheiro') { if (zona === 'quarto') this.foraDoQuarto = false; return; }
    if (zona === 'corredor' && z > -0.9) return; // ainda na porta do quarto
    const indo = j.cavalo.aCaminho > 4 && !this.jaFoi.has('ida');
    if (!this.foraDoQuarto) {
      this.foraDoQuarto = true;
      this.querCorredor = j.t - this.ultimaIda > 100 && this.r.chance((this.ultimaIda < 0 ? 1 : 0.5) * (j.medicado() ? 0.5 : 1));
    }
    if (!j.chegou('bennet') || !(indo || (this.querCorredor && this.calmo()))) return;
    if (this.espaco() < (zona === 'corredor' ? 1.4 : 0.8) || !this.comecar('banheiro')) return;
    if (indo) this.jaFoi.add('ida');
    this.querCorredor = false;
    this.ultimaIda = j.t;
    this.falta = Math.max(this.falta, 25);
  }

  // ---------- onde ----------
  // um lugar livre para onde ele está olhando, do mais longe para o mais perto
  private achar(onde: Onde): { x: number; z: number } | null {
    const { jogador, mundo } = this.jogo.p, olho = jogador.camera.position, yaw = jogador.yawVisao, [de, ate] = DISTANCIAS[onde];
    // de preferência perto do meio da tela: mais para a esquerda ele ficaria atrás do chat
    for (const lados of [[0, -0.12, 0.12, -0.24, 0.24], [-0.38, 0.38]]) for (let d = Math.min(ate, this.comecou * ENCURTA[onde]); d >= de; d -= 0.12) for (const a of lados) {
      const x = olho.x - Math.sin(yaw + a) * d, z = olho.z - Math.cos(yaw + a) * d;
      if (zonaDe(x, z) === 'fora' || Math.hypot(x - CADEIRA_POS.x, z - CADEIRA_POS.z) < 0.5) continue;
      if (mundo.livre(this.v.set(x, 0, z), 0.26) && mundo.enxerga(olho, this.v)) return { x, z };
    }
    return null;
  }

  // quantos metros há livres na frente dos olhos
  private espaco(): number {
    const { jogador, mundo } = this.jogo.p, cam = jogador.camera;
    this.raio.set(cam.position, cam.getWorldDirection(this.v2));
    let perto = 9;
    for (const c of mundo.caixas) if (!c.isEmpty() && !c.containsPoint(cam.position) && this.raio.intersectBox(c, this.v)) perto = Math.min(perto, this.v.distanceTo(cam.position));
    return perto;
  }

  private por(onde: Onde): void {
    const { bennet, jogador, webcam } = this.jogo.p, olho = this.nasCostas ? webcam.camera.position : jogador.camera.position;
    if (this.nasCostas) {
      if (onde === 'longe') bennet.mostrarCanto(); else if (onde === 'meio') bennet.mostrarEm(-1.0, 0.75, olho); else bennet.mostrarAtras();
      bennet.realcar(onde === 'perto' ? 1.5 : 2.6); // a webcam é ruim no escuro: sem isto só daria para ver um vulto
    } else {
      this.lugar = this.achar(onde) ?? this.lugar;
      if (!this.lugar) return;
      this.comecou = Math.min(this.comecou, Math.hypot(this.lugar.x - olho.x, this.lugar.z - olho.z) / (onde === 'longe' ? 1 : ENCURTA[onde]));
      bennet.mostrarEm(this.lugar.x, this.lugar.z, olho);
    }
    bennet.olharPara(olho);
    bennet.queixo = 0;
    bennet.acender();
  }

  // ---------- a cena ----------
  private comecar(cena: Cena): boolean {
    const j = this.jogo, { jogador, pc, webcam } = j.p, cara = cena !== 'pisca';
    this.nasCostas = this.olhandoOPC;
    this.comecou = 9;
    if (cena !== 'cara') {
      if (this.nasCostas ? !pc.camAVista : !(this.lugar = this.achar('longe') ?? this.achar('meio') ?? this.achar('perto'))) return false;
    }
    if (cara && jogador.modo !== 'pc' && this.espaco() < 0.75) return false;
    this.dono = j.ataqueAtivo !== 'cavalo';
    if (this.dono) j.travarAtaque('sustos');
    this.fase = cena;
    this.ultimaCena = cena;
    this.t = 0;
    this.i = this.iTela = -1;
    this.luz = 1;
    this.chuvisco = 0;
    this.gritou = false;
    this.atraso = this.nasCostas ? webcam.atrasoNaTela : 0;
    this.roteiro = cena === 'cara' ? [] : cena === 'banheiro' ? IDA : this.calma ? MANSO : cena === 'pisca_cara' ? ROTEIROS[this.r.inteiro(0, 1)] : this.r.um(ROTEIROS);
    const fim = this.roteiro.at(-1)?.[0] ?? 0;
    this.caraEm = cena === 'pisca' ? Infinity : cena === 'pisca_cara' ? fim + this.atraso + QUEDA + this.r.entre(0.5, 1.1) : fim + QUEDA;
    // sentado, só o Pablo vê a cara dele; de pé, a câmera da cabeça mostra tudo ao chat
    this.soEle = cara && jogador.modo !== 'em_pe';
    if (cena === 'banheiro') jogador.travarPasso = true;
    return true;
  }

  // ainda dá para continuar? (um ataque de verdade ou uma cena passa na frente)
  private vale(): boolean {
    const j = this.jogo, { bennet, jogador } = j.p;
    return bennet.fase === 'ausente' && jogador.modo !== 'cinematica' && (this.dono ? j.ataqueAtivo === 'sustos' : j.cavalo.aCaminho > 0);
  }

  private passar([, luz, onde]: Passo): void {
    const { audio, bennet, luzes } = this.jogo.p;
    if (luz !== this.luz) audio.tocar('interruptor', { volume: luz < this.luz ? 0.7 : 0.45, taxa: luz < this.luz ? 0.55 : 0.8 });
    this.luz = luz;
    if (!this.calma) luzes.apagao = luz;
    if (onde) this.por(onde); else bennet.apagar();
    // de frente, o som vem junto com ele; pela webcam, quando a imagem chega
    if (onde && !this.nasCostas) this.somDaAparicao(onde);
  }

  private somDaAparicao(onde: Onde): void {
    this.chuvisco = 1;
    if (this.relogio - this.somEm < 0.5) return;
    this.somEm = this.relogio;
    const v = onde === 'longe' ? 0.5 : onde === 'meio' ? 0.65 : 0.85;
    this.jogo.p.audio.tocar('aparicao', { volume: v * (this.calma ? 0.6 : 1), taxa: this.r.entre(0.92, 1.08) });
  }

  private quadro(dt: number): void {
    const { luzes, pc, rend, webcam } = this.jogo.p, calma = this.calma, forca = calma ? 0.3 : 1;
    this.t += dt;
    const t = this.t, c = t - this.caraEm;
    while (this.i + 1 < this.roteiro.length && t >= this.roteiro[this.i + 1][0]) this.passar(this.roteiro[++this.i]);
    if (calma) luzes.apagao = amortecer(luzes.apagao, this.luz, 3.5, dt);
    // a tela do PC sente a queda, mas não apaga: quem está nela só vê a imagem escurecer
    luzes.apagaoTela = lerp(0.55, 1, luzes.apagao);
    this.chuvisco = Math.max(0, this.chuvisco - dt * 3.5);
    if (this.nasCostas && this.roteiro.length) {
      // na live tudo isso chega com o atraso dela: vale a hora em que a imagem da tela foi filmada
      while (this.iTela + 1 < this.roteiro.length && t - webcam.atrasoNaTela >= this.roteiro[this.iTela + 1][0]) { const onde = this.roteiro[++this.iTela][2]; if (onde) this.somDaAparicao(onde); }
      const noAr = this.iTela >= 0 && this.iTela < this.roteiro.length - 1;
      pc.uniforms.ruidoCam.value = noAr ? (0.2 + 0.6 * this.chuvisco) * forca : 0;
      pc.uniforms.falha.value = 0.4 * this.chuvisco * forca;
    } else rend.u.falha.value = Math.max(rend.u.falha.value, 0.3 * this.chuvisco * forca);
    if (c >= -QUEDA) this.cara(c, dt);
    else if (this.caraEm === Infinity && t > this.roteiro.at(-1)![0] + this.atraso + 0.3) this.terminar();
  }

  // "c": segundos desde que a cara apareceu (negativo: a luz acabou de cair)
  private cara(c: number, dt: number): void {
    const j = this.jogo, { luzes, rend, jogador, bennet, audio, pablo, hud } = j.p, u = rend.u, cam = jogador.camera, calma = this.calma;
    const noEscuro = c < CARA + PRETO;
    if (c < 0 && this.luz > 0) { this.luz = 0; audio.tocar('interruptor', { volume: 0.7, taxa: 0.5 }); audio.tocar('estatica', { volume: 0.3, taxa: 1.2 }); }
    luzes.apagao = luzes.apagaoTela = noEscuro ? (calma ? amortecer(luzes.apagao, 0, 9, dt) : 0) : 1;
    if (jogador.modo === 'em_pe') jogador.travarPasso = noEscuro;
    hud.limparTela(c > 0 && c < CARA);
    if (c < 0) { bennet.apagar(); return; }
    if (!this.gritou) {
      this.gritou = true;
      bennet.h.definirCamada(this.soEle ? 2 : 0);
      audio.tocar('susto', { volume: calma ? 0.7 : 0.95, taxa: this.r.entre(1, 1.18), bus: 'efeitos' });
      audio.volumeBus('musica', 0, 0.05);
      audio.volumeBus('ambiente', 0.15, 0.2);
      hud.flash(calma ? 0.25 : 0.38);
      j.comecarCoracao();
      pablo.medo = 1;
      this.assustado = 7;
      this.coracaoAte = this.relogio + 6;
    }
    if (c < CARA) {
      const passou = suave(0.08, 0.34, c);
      bennet.colado = { camera: cam, dist: lerp(0.95, jogador.modo === 'pc' ? 0.3 : 0.36, suave(0, calma ? 0.4 : 0.17, c)) };
      bennet.queixo = 0.66 + Math.sin(c * 40) * 0.07;
      j.luzSusto.position.copy(cam.position).addScaledVector(cam.getWorldDirection(this.v2), 0.04).y -= 0.2;
      j.luzSusto.intensity = 1.7 * suave(0, 0.08, c) * (calma ? 1 : 0.85 + 0.15 * Math.sin(c * 70));
      u.falha.value = calma ? lerp(0.25, 0.08, passou) : lerp(1, 0.22, passou);
      u.vermelho.value = calma ? 0.12 : lerp(0.5, 0.2, passou);
      jogador.abalo = (calma ? 0.25 : 1.3) * (1 - c / CARA);
      return;
    }
    // some no escuro e a imagem volta, sem ninguém
    bennet.apagar();
    j.luzSusto.intensity = 0;
    jogador.abalo = 0;
    u.vermelho.value = 0;
    u.falha.value = 0;
    u.escuro.value = 1 - suave(PRETO, PRETO + VOLTA, c - CARA);
    if (c > CARA + PRETO + VOLTA) this.terminar();
  }

  // tudo volta ao normal, tenha a cena acabado ou sido cortada
  private limpar(): void {
    if (!this.emCena) return;
    const j = this.jogo, { bennet, luzes, rend, pc, jogador, audio, hud } = j.p, u = rend.u;
    if (bennet.fase === 'ausente') bennet.sumir();
    bennet.colado = null;
    bennet.h.definirCamada(0);
    hud.limparTela(false);
    luzes.apagao = luzes.apagaoTela = 1;
    j.luzSusto.intensity = 0;
    jogador.abalo = 0;
    if (jogador.travarPasso) jogador.travarPasso = false;
    u.escuro.value = 0;
    u.vermelho.value = 0;
    pc.uniforms.falha.value = 0;
    pc.uniforms.ruidoCam.value = 0;
    if (this.gritou) { audio.volumeBus('musica', 0.22, 3); audio.volumeBus('ambiente', 0.55, 2); }
    if (this.dono) {
      const ate = j.respiroAte;
      j.soltarAtaque('sustos', 8);
      j.respiroAte = Math.max(ate, j.respiroAte);
    }
    this.dono = false;
    this.fase = 'espera';
  }

  private terminar(): void {
    const j = this.jogo, { chat, hud } = j.p, r = this.r, cena = this.fase as Cena, cara = this.gritou, costas = this.nasCostas, soEle = this.soEle;
    this.limpar();
    this.levados++;
    this.comentarAte = this.relogio + 7;
    if (cara && !this.jaFoi.has('aviso')) { this.jaFoi.add('aviso'); hud.aviso('Foi só um susto. Ele ainda não veio de verdade.', 3.5); }
    const at = cara ? Math.max(0, j.live.valor) : 0.2; // o que a câmera mostrou leva esse tempo para chegar ao chat
    this.falar(cena === 'banheiro' ? ['p_respira', 'p_cavalo'] : cara ? FALAS_CARA : FALAS_PISCA, cara ? 0.5 : 0.8);
    if (cena === 'banheiro') chat.grupo('susto_banheiro', r.inteiro(3, 5), at + 0.4, at + 5);
    else if (soEle) {
      if (cena === 'pisca_cara') chat.grupo('susto_pisca', 2, 0.2, 2);
      chat.grupo('susto_so_ele', r.inteiro(3, 5), at + 0.6, at + 6);
    } else if (cara) chat.grupo('susto_cara', r.inteiro(4, 6), at + 0.3, at + 5);
    else {
      chat.grupo('susto_pisca', r.inteiro(3, 5), at, at + 4.5);
      if (costas) chat.grupo('webcam', 1, at, at + 1);
    }
    if (r.chance(0.4)) chat.fixo('certo', chat.escolher('certo_susto', ['esse era só pra assustar. quando ele vem de verdade, bate na janela ou para no canto.', 'ele tá testando vc. ainda não é a hora.', 'respira. esse não encosta em ninguém.', 'ele faz isso pra vc sair da cadeira. fica.']), at + r.entre(3, 6));
    else if (r.chance(0.5)) chat.fixo('teatro', chat.escolher('teatro_susto', ['tá, o eletricista tá no roteiro tb', 'susto barato. (eu pulei)', 'edição ao vivo, impressionante', 'ok, essa eu não vi vindo']), at + r.entre(3, 7));
    else if (r.chance(0.4)) chat.fixo('fa', chat.escolher('fa_susto', ['ELE TÁ BRINCANDO COM VC ❤', 'o bennet sempre fez isso kkk clássico', 'faz de novo bennet']), at + r.entre(2, 6));
    chat.mudarPublico(cara ? r.inteiro(9, 22) : r.inteiro(4, 10));
  }

  // uma fala da lista, sem repetir as últimas
  private falar(lista: string[], atraso: number): void {
    const livres = lista.filter((f) => !this.falas.includes(f)), id = this.r.um(livres.length ? livres : lista);
    this.falas.push(id);
    if (this.falas.length > 4) this.falas.shift();
    this.jogo.falar(id, true, atraso);
  }

  // ---------- a casa mexe sozinha ----------
  private sussurrar(): boolean {
    const { audio, jogador, hud } = this.jogo.p, livres = SUSSURROS.filter((s) => !this.jaFoi.has(s) && audio.duracao(s) > 0);
    if (!livres.length) return this.mexerNaCasa();
    const id = this.r.um(livres), lado = this.r.chance(0.5) ? 1 : -1;
    this.jaFoi.add(id);
    this.ultimaCena = 'sussurro';
    this.comentarAte = this.relogio + 7;
    audio.tocar(id, { pos: this.v.set(0.16 * lado, 0, 0.05).applyQuaternion(jogador.camera.quaternion).add(jogador.camera.position).clone(), volume: 1, distRef: 0.3, bus: 'vozes' });
    hud.legenda('Bennet', TEXTOS_BENNET[id], 2.4, 'bennet');
    this.assustado = 4;
    this.depois(2.8, () => { if (!this.jogo.ataqueAtivo) this.falar(['p_respira', 'p_nao_e_loucura', 'p_to_bem', 'p_personagem'], 0); });
    return true;
  }

  private mexerNaCasa(): boolean {
    const j = this.jogo, { casa, audio, luzes, jogador, chat } = j.p, r = this.r;
    const noQuarto = jogador.modo !== 'em_pe' || zonaDe(jogador.pos.x, jogador.pos.z) === 'quarto', porta = casa.portas.quarto, temCasa = j.chegou('casa');
    const pode: Record<string, boolean> = {
      passos: noQuarto && temCasa, abajur: noQuarto && luzes.abajurLigado,
      porta: noQuarto && temCasa && porta.alvo < 0.5 && !porta.trancada && !this.jaFoi.has('porta'), tv: temCasa && !casa.tv.ligada && !this.jaFoi.has('tv'),
    };
    let que = this.daCasa.findIndex((c) => pode[c]);
    if (que < 0) { this.daCasa = r.embaralhar(Object.keys(pode)); que = this.daCasa.findIndex((c) => pode[c]); }
    if (que < 0) return false;
    const [qual] = this.daCasa.splice(que, 1);
    const quieto = (f: () => void) => (): void => { if (!j.ataqueAtivo && j.fim === 'nao') f(); };
    let ate = 2;
    if (qual === 'passos') {
      // vêm do fundo do corredor e param do outro lado da porta
      for (let i = 0; i < 6; i++) this.depois(i * 0.66, quieto(() => audio.tocar('passo', { pos: new THREE.Vector3(CORREDOR_X, 0.05, lerp(-3.6, -0.1, i / 5)), volume: 1, taxa: 0.6 + Math.random() * 0.06, distRef: 1.6 })));
      ate = 5.2;
    } else if (qual === 'porta') {
      this.jaFoi.add('porta');
      porta.definir(1, 0.3);
      ate = 3;
    } else if (qual === 'tv') {
      this.jaFoi.add('tv');
      const ligar = (sim: boolean): void => { casa.tv.ligada = sim; j.ligarSomDaTv(sim); audio.tocar('interruptor', { pos: casa.tv.pos, volume: 0.8, taxa: 0.7 }); };
      ligar(true);
      this.depois(r.entre(22, 40), () => { if (casa.tv.ligada && j.fim === 'nao') ligar(false); });
      ate = 3;
    } else {
      luzes.piscarAbajur = 1.5;
      const estalo = (): void => { audio.tocar('tecla', { pos: j.p.quarto.abajur.posLuz, volume: 0.8, taxa: 0.6 }); };
      this.depois(1.4, quieto(() => { if (!luzes.abajurLigado) return; luzes.abajurLigado = false; estalo(); this.depois(r.entre(4.5, 7), () => { if (!luzes.abajurLigado) { luzes.abajurLigado = true; estalo(); } }); }));
    }
    this.ultimaCena = 'casa';
    this.comentarAte = this.relogio + ate + 6;
    this.depois(ate, quieto(() => {
      chat.grupo(qual === 'abajur' ? 'abajur' : 'susto_casa', r.inteiro(2, 3), 0.5, 5);
      this.assustado = 3;
      if (r.chance(0.5)) this.falar(['p_to_bem', 'p_respira', 'p_nao_e_loucura'], 0.6);
    }));
    return true;
  }

  // ---------- quadro a quadro ----------
  atualizar(dt: number): void {
    const j = this.jogo, { bennet, pablo } = j.p;
    this.relogio += dt;
    if (this.agenda.length) {
      const vencidos = this.agenda.filter((a) => this.relogio >= a.t);
      if (vencidos.length) { this.agenda = this.agenda.filter((a) => this.relogio < a.t); for (const a of vencidos) a.f(); }
    }
    if (this.coracaoAte && this.relogio > this.coracaoAte) { this.coracaoAte = 0; if (bennet.fase !== 'puxando' && bennet.fase !== 'atras') j.pararCoracao(); }
    if (this.assustado > 0) { this.assustado -= dt; if (bennet.fase === 'ausente') pablo.medo = 0.2 + 0.8 * clamp(this.assustado / 6, 0, 1); }
    if ((j.ataqueAtivo && j.ataqueAtivo !== 'sustos') || bennet.fase !== 'ausente') this.perigoEm = j.t;
    if (j.fim !== 'nao' || this.fase === 'fim') return;
    if (this.emCena) { if (this.vale()) this.quadro(dt); else { this.limpar(); this.falta = Math.max(this.falta, 12); } return; }
    this.noCorredor();
    if (this.emCena || !this.calmo()) return;
    this.falta -= dt * (j.medicado() ? 0.8 : 1);
    if (this.falta <= 0) this.proximo();
  }

  tecla(): boolean { return false; }

  forcar(shift: boolean): void {
    const j = this.jogo, { bennet, jogador, hud } = j.p;
    if (this.emCena) return;
    if (bennet.fase !== 'ausente' || (j.ataqueAtivo && !j.cavalo.aCaminho)) { hud.aviso('Modo teste: espere o perigo de agora passar', 1.5); return; }
    if (j.cavalo.aCaminho && jogador.modo === 'em_pe') { this.comecar('banheiro'); return; }
    if (j.ataqueAtivo) j.soltarAtaque(j.ataqueAtivo, 0);
    if (shift) { this.comecar('cara'); return; }
    const vez = (['pisca', 'pisca_cara', 'casa', 'sussurro'] as const)[this.nTeste++ % 4];
    if (vez === 'casa') this.mexerNaCasa(); else if (vez === 'sussurro') this.sussurrar(); else this.comecar(vez);
  }

  descrever(): string | null {
    if (!this.emCena && this.relogio > this.comentarAte) return null;
    switch (this.ultimaCena) {
      case 'pisca': return 'a luz da casa piscou e, a cada piscada, a criatura sorridente aparecia mais perto do B3NNY; depois sumiu';
      case 'banheiro': return 'no caminho do banheiro, a criatura sorridente apareceu no corredor e gritou na cara do B3NNY; depois sumiu';
      case 'casa': return 'a casa está mexendo sozinha: passos no corredor, porta abrindo, TV ligando ou o abajur apagando, sem ninguém lá';
      case 'sussurro': return 'o B3NNY ouviu uma voz sussurrar no ouvido dele; o chat não ouviu nada';
      default: return this.soEle ? 'o B3NNY levou um susto enorme olhando para a tela; o chat não viu nada na câmera' : 'a criatura sorridente apareceu do nada na cara do B3NNY, gritou e sumiu';
    }
  }

  estado(): string {
    if (this.emCena) return `Sustos: ${this.fase} ${this.t.toFixed(1)}s`;
    return `Sustos: ${this.fase === 'fim' ? 'fim' : `${this.sacola[0] ?? 'sorteio'} em ${Math.max(0, this.falta).toFixed(0)}s de calma${this.calmo() ? '' : ' (parado)'}`}, ${this.levados} até agora`;
  }

  encerrar(): void {
    this.agenda = [];
    this.limpar();
    this.coracaoAte = 0;
    this.assustado = 0;
    this.fase = 'fim';
  }

  guardar(): Guardado | null { return this.emCena ? null : { n: this.levados, ja: [...this.jaFoi].join() }; }

  retomar(g: Guardado): void {
    this.levados = Number(g.n);
    this.jaFoi = new Set(String(g.ja).split(',').filter(Boolean));
  }

  reiniciar(): void {
    this.noite++;
    this.agenda = [];
    this.limpar();
    this.r = new Aleatorio((this.jogo.semente ^ 0x5a17c3) >>> 0);
    this.fase = 'espera';
    this.levados = 0;
    this.falta = this.r.entre(24, 34);
    this.sacola = [];
    this.ultimo = null;
    this.tentativas = 0;
    this.daCasa = [];
    this.jaFoi.clear();
    this.falas = [];
    this.foraDoQuarto = this.querCorredor = false;
    this.ultimaIda = -999;
    this.perigoEm = -99;
    this.coracaoAte = this.assustado = this.comentarAte = 0;
  }
}
