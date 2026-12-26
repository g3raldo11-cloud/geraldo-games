import * as THREE from 'three';
import type { Evento, Guardado } from './evento';
import type { Jogo } from '../jogo/jogo';
import { MODOS } from '../config';
import { zonaDe } from '../mundo/casa';
import { formatarHora, lerp } from '../util';
import type { Lado } from '../ui/celular';

// CAVALO (uma vez por noite, em hora sorteada). Ele não tem explicação.
// O Pablo avisa o chat que precisa ir ao banheiro. Ao abrir a tampa da privada, sai a cabeça de um cavalo.
// Defesa: empurrar de volta, apertando as teclas que aparecem. Quantas são e quanto tempo há para cada uma depende
// do modo do jogo (MODOS, em config.ts). Errar é derrota.
// Depois o celular não para de tocar até as 6:00 ("CAVALO chamando"), nos piores momentos,
// e os botões de atender e recusar trocam de lugar. Atender é derrota.

type Fase = 'espera' | 'vontade' | 'indo' | 'tampa' | 'qte' | 'voltando' | 'ligacoes' | 'fim';

const TECLAS = 'asdfghjklzxcvbnmrtyuiop'.split('');
const TEMPO_IDA = 70; // segundos até o Pablo ir sozinho (não aguenta mais)
const TOQUE = 11; // segundos tocando até cair na caixa postal

export class EventoCavalo implements Evento {
  readonly nome = 'cavalo';
  fase: Fase = 'espera';
  private hora = 24 * 60;
  private relogio = 0;
  private tFase = 0;
  private agenda: { t: number; f: () => void }[] = [];
  private noite = 0;
  // QTE
  private total = 5;
  private seq: string[] = [];
  private iQte = 0;
  private tTecla = 0;
  private janela = 1.5;
  // ligações
  private proxLigacao = Infinity;
  private tocando = false;
  private tToque = 0;
  private ligacoes = 0;
  private perdidas = 0;
  private trocaEm = -1;
  private ultimaLigacao = -999;
  private ultimoAtaque: string | null = null;
  private toque: { parar(f?: number): void } | null = null;
  private vibra: { parar(f?: number): void } | null = null;
  private atendeu = false;
  private camDe = new THREE.Vector3();
  private quatDe = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private v2 = new THREE.Vector3();
  private mat = new THREE.Matrix4();
  private quatAlvo = new THREE.Quaternion();
  private apareceu = false;
  private apareceuNesta = false;
  private avisouPressa = false;

  constructor(private jogo: Jogo) {
    const { quarto, casa } = jogo.p;
    const alvo = casa.vaso.alvo;
    quarto.interacoes.adicionar({
      alvo, nome: 'vaso', alcance: 1.7, ativo: () => this.fase === 'vontade',
      dica: () => 'Abrir a tampa (clique)', acao: () => this.abrirTampa(),
    });
  }

  // segundos que ainda há para ele ir andando até o banheiro (0 = não está indo)
  get aCaminho(): number { return this.fase === 'vontade' ? TEMPO_IDA - this.tFase : 0; }

  private depois(seg: number, f: () => void): void {
    const n = this.noite;
    this.agenda.push({ t: this.relogio + seg, f: () => { if (n === this.noite) f(); } });
  }

  // posição de quem está em pé na frente do vaso (olhando para ele)
  private frenteDoVaso(): { x: number; z: number } {
    const b = this.jogo.p.casa.vaso.boca;
    return { x: b.x, z: b.z + 0.62 };
  }

  // ---------- a vontade ----------
  private comecarVontade(): void {
    const { hud, chat } = this.jogo.p;
    this.jogo.travarAtaque('cavalo');
    this.fase = 'vontade';
    this.tFase = 0;
    this.jogo.falar('p_banheiro', true);
    hud.objetivo('Pablo precisa ir ao banheiro');
    chat.grupo('generico', 2, 2, 5);
    this.depois(3.5, () => { if (this.fase === 'vontade') hud.aviso('O banheiro fica no corredor, saindo do quarto. Abra a tampa da privada.', 4); });
  }

  private abrirTampa(): void {
    if (this.fase !== 'vontade' && this.fase !== 'indo') return;
    const { jogador, pc, casa, audio } = this.jogo.p;
    pc.pararDeDigitar();
    if (jogador.modo === 'pc') jogador.sairDoPC();
    jogador.modo = 'cinematica';
    // o Pablo acende a luz do banheiro antes de abrir a tampa
    const luz = casa.luzes.find((l) => l.nome === 'banheiro');
    if (luz && !luz.ligada) { luz.ligada = true; window.dispatchEvent(new CustomEvent('interruptor', { detail: 'banheiro' })); }
    this.camDe.copy(jogador.camera.position);
    this.quatDe.copy(jogador.camera.quaternion);
    this.fase = 'tampa';
    this.tFase = 0;
    this.apareceuNesta = false;
    this.jogo.p.hud.objetivo(null);
    this.jogo.p.hud.dica(null);
    audio.tocar('rangido', { pos: casa.vaso.boca, volume: 0.25, taxa: 1.8 });
  }

  // o Pablo não aguenta mais: tela preta e ele já está na frente do vaso
  private irSozinho(): void {
    const { jogador, rend, hud } = this.jogo.p;
    this.fase = 'indo';
    this.tFase = 0;
    hud.aviso('Pablo não aguenta mais e vai ao banheiro.', 2.5);
    this.depois(0.7, () => {
      const f = this.frenteDoVaso();
      jogador.colocarEmPe(f.x, f.z, 0, false);
      jogador.pitch = -0.55;
      rend.u.escuro.value = 1;
      this.abrirTampa();
    });
  }

  // ---------- a cabeça e o QTE ----------
  private sair(): void {
    const { cavalo, casa, audio, jogador, hud, opcoes, chat } = this.jogo.p;
    this.apareceu = true;
    cavalo.naPrivada(casa.vaso.boca);
    cavalo.encarar(jogador.camera.position);
    cavalo.agitacao = 1;
    audio.tocar('agua', { pos: casa.vaso.boca, volume: 1, taxa: 0.8 });
    audio.tocar('relincho', { pos: casa.vaso.boca.clone().setY(1.0), volume: 1, taxa: 0.82, bus: 'efeitos' });
    audio.tocar('susto', { volume: 0.55, taxa: 0.9, bus: 'efeitos' });
    hud.flash(opcoes.reduzirFlashes ? 0.15 : 0.45);
    const luz = casa.luzes.find((l) => l.nome === 'banheiro');
    if (luz) luz.tremer = 2.2;
    this.jogo.falar('p_cavalo', true, 0.9);
    chat.tensao = 'ataque';
  }

  private comecarQte(): void {
    this.fase = 'qte';
    this.tFase = 0;
    this.total = MODOS[this.jogo.modo].teclas;
    this.seq = [];
    let ult = '';
    for (let i = 0; i < this.total; i++) {
      let k = this.jogo.rnd.um(TECLAS);
      while (k === ult) k = this.jogo.rnd.um(TECLAS);
      this.seq.push(k);
      ult = k;
    }
    this.iQte = 0;
    this.novaTecla();
    this.jogo.p.qte.rotuloTexto('EMPURRE DE VOLTA!');
  }

  private novaTecla(): void {
    // o tempo de cada tecla vai do primeiro valor ao último
    const [de, ate] = MODOS[this.jogo.modo].tempo;
    this.janela = lerp(de, ate, this.iQte / (this.total - 1));
    this.tTecla = this.janela;
  }

  private acertou(): void {
    const { qte, cavalo, audio, casa } = this.jogo.p;
    qte.acertou();
    this.iQte++;
    cavalo.empurrao = 1;
    audio.tocar('agua', { pos: casa.vaso.boca, volume: 0.6, taxa: 1.1 + Math.random() * 0.3 });
    if (this.iQte % 3 === 0) audio.tocar('relincho', { pos: casa.vaso.boca.clone().setY(0.8), volume: 0.6, taxa: 1.05 + Math.random() * 0.2, filtro: 2400 });
    if (this.iQte >= this.total) { this.venceu(); return; }
    this.novaTecla();
  }

  private errou(motivo: string): void {
    const { qte, cavalo } = this.jogo.p;
    if (this.fase !== 'qte') return;
    qte.errou();
    this.fase = 'fim';
    cavalo.agitacao = 1.6;
    this.depois(0.25, () => {
      qte.esconder();
      this.jogo.derrotaMonstro({
        titulo: 'CAVALO', alvo: cavalo, taxaGrito: 0.75, somExtra: 'relincho',
        texto: motivo === 'tempo' ? 'Você demorou para apertar a tecla, e ele saiu da privada.' : 'Você apertou a tecla errada, e ele saiu da privada.',
        dica: 'Aperte exatamente a tecla que aparece, antes do anel fechar.' + (this.jogo.modo === 'dificil' ? ` O ritmo acelera no fim. No modo Médio são só ${MODOS.medio.teclas} teclas, com mais tempo.` : ''),
      });
    });
  }

  private venceu(): void {
    const { qte, cavalo, audio, casa, chat } = this.jogo.p;
    this.fase = 'voltando';
    this.tFase = 0;
    qte.esconder();
    cavalo.agitacao = 0.4;
    audio.tocar('agua', { pos: casa.vaso.boca, volume: 0.9, taxa: 0.7 });
    this.depois(0.55, () => audio.tocar('porta_fecha', { pos: casa.vaso.boca, volume: 0.55, taxa: 1.7 }));
    // ninguém comenta: o chat muda de assunto
    chat.tensao = 'calmo';
    chat.grupo('muda_assunto', 3, 2.5, 8);
  }

  private terminarVolta(): void {
    const { jogador, cavalo, hud } = this.jogo.p;
    cavalo.sumir();
    const f = this.frenteDoVaso();
    jogador.colocarEmPe(f.x, f.z + 0.15, 0, true);
    jogador.pitch = -0.2;
    hud.aviso('Volte para o PC.', 2.5);
    this.fase = 'ligacoes';
    this.tFase = 0;
    this.jogo.soltarAtaque('cavalo', 24);
    this.proxLigacao = this.jogo.t + this.jogo.rnd.entre(26, 40);
  }

  // ---------- o celular ----------
  private tocar(): void {
    const { celular, audio, pc, chat } = this.jogo.p;
    const r = this.jogo.rnd;
    this.ligacoes++;
    this.tocando = true;
    this.tToque = 0;
    this.atendeu = false;
    this.ultimaLigacao = this.jogo.t;
    const lado: Lado = r.chance(0.5) ? 'esq' : 'dir';
    celular.tocar('CAVALO', formatarHora(this.jogo.minuto), lado);
    // a partir da terceira, os botões podem trocar no meio do toque
    this.trocaEm = this.ligacoes >= 3 && r.chance(0.5) ? r.entre(2, 7) : -1;
    pc.pararDeDigitar();
    this.toque?.parar(0.05);
    this.vibra?.parar(0.05);
    this.toque = audio.tocar('telefone', { volume: 0.5, loop: true, bus: 'efeitos' });
    this.vibra = audio.tocar('vibrar', { volume: 0.35, loop: true, bus: 'efeitos' });
    if (this.ligacoes === 1) {
      this.jogo.falar('p_nao_atende', true, 1.2);
      this.jogo.p.hud.aviso('Celular: ← aperta o botão da esquerda, → o da direita.', 4);
    }
    if (r.chance(0.5)) chat.grupo('muda_assunto', 1, 1.5, 4);
  }

  private pararToque(): void {
    this.toque?.parar(0.08);
    this.vibra?.parar(0.08);
    this.toque = null;
    this.vibra = null;
    this.tocando = false;
  }

  private escolher(lado: Lado): void {
    const { celular, audio, chat } = this.jogo.p;
    if (!this.tocando || this.atendeu) return;
    if (lado === celular.ladoAtender) { this.atender(); return; }
    this.pararToque();
    celular.fechar();
    audio.tocar('bip', { volume: 0.4, taxa: 0.8 });
    celular.aviso('Chamada recusada', 1.6);
    if (this.jogo.rnd.chance(0.3)) chat.fixo('certo', 'isso. nunca atende.', this.jogo.rnd.entre(1, 2.5));
    this.agendar();
  }

  private atender(): void {
    const { celular, audio, cavalo } = this.jogo.p;
    this.atendeu = true;
    this.pararToque();
    celular.emChamada();
    const ouvido = this.jogo.p.jogador.camera.position.clone().add(new THREE.Vector3(0.15, 0, 0));
    audio.tocar('respiracao', { pos: ouvido, volume: 0.9, taxa: 0.75, filtro: 2200 });
    audio.tocar('relincho', { pos: ouvido, volume: 0.9, taxa: 0.7, filtro: 1800, atraso: 0.9 });
    this.fase = 'fim';
    this.depois(1.7, () => {
      celular.fechar();
      this.jogo.derrotaMonstro({
        titulo: 'CAVALO', alvo: cavalo, taxaGrito: 0.75, somExtra: 'relincho',
        texto: 'Você atendeu a ligação do CAVALO.',
        dica: 'Os botões de atender e recusar trocam de lugar. Recusar é o vermelho: olhe a cor antes de apertar ← ou →.',
      });
    });
  }

  private perdeu(): void {
    const { celular, chat } = this.jogo.p;
    this.pararToque();
    celular.fechar();
    this.perdidas++;
    celular.aviso(`Chamada perdida: CAVALO (${this.perdidas})`, 2.4);
    // o toque irrita quem está assistindo
    chat.mudarPublico(-this.jogo.rnd.inteiro(8, 18));
    if (this.jogo.rnd.chance(0.6)) chat.postar(chat.qualquerNick(), this.jogo.rnd.um(['recusa logo esse celular mano', 'esse toque tá me dando dor de cabeça', 'desliga esse celular b3nny', 'q toque irritante kkk']), 'normal', 1.2);
    this.agendar();
  }

  private agendar(): void {
    this.proxLigacao = this.jogo.t + this.jogo.rnd.entre(30, 62);
  }

  private atualizarLigacoes(dt: number): void {
    const { jogador, celular } = this.jogo.p;
    const j = this.jogo;
    if (this.tocando) {
      this.tToque += dt;
      if (this.trocaEm > 0 && this.tToque >= this.trocaEm) {
        this.trocaEm = -1;
        celular.trocar();
        j.p.audio.tocar('erro', { volume: 0.35, taxa: 0.7 });
      }
      if (this.tToque >= TOQUE) this.perdeu();
      return;
    }
    if (jogador.modo === 'cinematica' || j.minuto >= 6 * 60 + 24 * 60 - 3) return;
    // o pior momento: logo depois de outro perigo começar (um susto à toa não conta, e o telefone espera ele passar)
    if (j.ataqueAtivo === 'sustos') return;
    const at = j.ataqueAtivo;
    if (at !== this.ultimoAtaque) {
      this.ultimoAtaque = at;
      if (at && at !== 'cavalo' && j.t - this.ultimaLigacao > 22 && j.rnd.chance(0.55)) this.proxLigacao = Math.min(this.proxLigacao, j.t + j.rnd.entre(3, 8));
    }
    if (j.t >= this.proxLigacao) {
      const outro = at !== null && at !== 'cavalo';
      if (outro || j.t >= this.proxLigacao + 20) this.tocar();
    }
  }

  // ---------- quadro a quadro ----------
  atualizar(dt: number): void {
    const j = this.jogo;
    const { jogador, casa, cavalo, qte, rend } = j.p;
    this.relogio += dt;
    this.tFase += dt;
    if (this.agenda.length) {
      const vencidos = this.agenda.filter((a) => this.relogio >= a.t);
      if (vencidos.length) {
        this.agenda = this.agenda.filter((a) => this.relogio < a.t);
        for (const a of vencidos) a.f();
      }
    }
    j.p.celular.atualizar(dt);
    if (j.fim !== 'nao') return;
    switch (this.fase) {
      case 'espera':
        if (j.minuto >= this.hora && j.podeAtacar('cavalo') && jogador.modo !== 'cinematica' && zonaDe(jogador.pos.x, jogador.pos.z) !== 'fora') this.comecarVontade();
        break;
      case 'vontade':
        if (this.tFase > TEMPO_IDA * 0.55 && !this.avisouPressa) { this.avisouPressa = true; j.p.hud.aviso('Pablo: "chat, sério, eu preciso ir..."', 3); }
        if (this.tFase > TEMPO_IDA) this.irSozinho();
        break;
      case 'tampa': {
        const t = this.tFase;
        // a câmera vai para a frente do vaso e olha para a tampa
        const f = this.frenteDoVaso();
        const b = casa.vaso.boca;
        this.v.set(f.x, 1.5, f.z);
        const k = Math.min(1, t / 0.6);
        const s = k * k * (3 - 2 * k);
        jogador.camera.position.lerpVectors(this.camDe, this.v, s);
        this.mat.lookAt(jogador.camera.position, this.v2.set(b.x, b.y + 0.15, b.z), jogador.camera.up);
        this.quatAlvo.setFromRotationMatrix(this.mat);
        jogador.camera.quaternion.slerpQuaternions(this.quatDe, this.quatAlvo, s);
        if (rend.u.escuro.value > 0) rend.u.escuro.value = Math.max(0, rend.u.escuro.value - dt * 1.5);
        casa.vaso.abertura = Math.min(1, Math.max(0, (t - 0.5) / 0.45));
        if (t > 1.35 && !this.apareceuNesta) { this.apareceuNesta = true; this.sair(); }
        if (this.apareceuNesta) cavalo.subida = Math.min(1, cavalo.subida + dt * 3.2);
        if (t > 2.6) this.comecarQte();
        break;
      }
      case 'qte': {
        this.tTecla -= dt;
        qte.mostrar(this.seq[this.iQte], this.tTecla / this.janela, this.iQte, this.total);
        // ele força para subir de novo; cada acerto afunda um pouco
        cavalo.empurrao = Math.max(0, cavalo.empurrao - dt * 3);
        cavalo.subida = Math.max(0.15, 1 - this.iQte / this.total * 0.8) + Math.sin(this.relogio * 7) * 0.02;
        cavalo.agitacao = 0.7 + this.iQte / this.total;
        cavalo.encarar(jogador.camera.position);
        const b = casa.vaso.boca;
        jogador.camera.position.set(b.x + Math.sin(this.relogio * 40) * 0.004, 1.42, b.z + 0.55);
        jogador.camera.lookAt(b.x, b.y + 0.2, b.z);
        if (this.tTecla <= 0) this.errou('tempo');
        break;
      }
      case 'voltando': {
        cavalo.subida = Math.max(0, cavalo.subida - dt * 1.6);
        cavalo.empurrao = 0;
        casa.vaso.abertura = this.tFase > 0.45 ? Math.max(0, casa.vaso.abertura - dt * 6) : casa.vaso.abertura;
        if (this.tFase > 1.6) this.terminarVolta();
        break;
      }
      case 'ligacoes':
        this.atualizarLigacoes(dt);
        break;
      default:
        break;
    }
  }

  tecla(k: string): boolean {
    if (this.fase === 'qte') {
      if (k.length !== 1 || !/[a-z]/.test(k)) return k !== 'escape';
      if (k === this.seq[this.iQte]) this.acertou();
      else this.errou('tecla');
      return true;
    }
    if (this.fase === 'tampa' || this.fase === 'voltando') return k.length === 1;
    if (this.tocando && (k === 'arrowleft' || k === 'arrowright')) {
      this.escolher(k === 'arrowleft' ? 'esq' : 'dir');
      return true;
    }
    return false;
  }

  forcar(shift: boolean): void {
    const j = this.jogo;
    if (this.fase === 'ligacoes' || (shift && this.apareceu)) {
      if (this.fase !== 'ligacoes') { this.fase = 'ligacoes'; }
      if (!this.tocando) this.tocar();
      return;
    }
    if (this.fase !== 'espera' && this.fase !== 'vontade') return;
    if (j.ataqueAtivo && j.ataqueAtivo !== 'cavalo') j.soltarAtaque(j.ataqueAtivo, 0);
    if (this.fase === 'espera') this.comecarVontade();
    if (shift) {
      const f = this.frenteDoVaso();
      j.p.pc.pararDeDigitar();
      if (j.p.jogador.modo === 'pc') j.p.jogador.sairDoPC();
      j.p.jogador.colocarEmPe(f.x, f.z, 0, false);
      j.p.jogador.pitch = -0.55;
      this.abrirTampa();
    }
  }

  descrever(): string | null {
    if (this.fase === 'vontade' || this.fase === 'indo') return 'o B3NNY avisou que precisa ir ao banheiro';
    if (this.fase === 'tampa' || this.fase === 'qte') return 'no banheiro, o B3NNY está empurrando alguma coisa de volta para dentro da privada';
    if (this.tocando) return 'o celular do B3NNY está tocando sem parar (CAVALO chamando)';
    return null;
  }

  previsao(): number | null { return this.fase === 'espera' ? this.hora : null; }

  estado(): string {
    const nomes: Record<Fase, string> = {
      espera: `vem às ${formatarHora(this.hora)}`, vontade: `banheiro ${Math.round(this.tFase)}/${TEMPO_IDA}s`, indo: 'indo sozinho', tampa: 'abrindo a tampa',
      qte: `QTE ${this.iQte}/${this.total} (${this.seq[this.iQte] ?? ''}, ${this.janela.toFixed(2)}s)`, voltando: 'voltou para o vaso',
      ligacoes: this.tocando ? `TOCANDO ${this.tToque.toFixed(0)}s (atender: ${this.jogo.p.celular.ladoAtender})` : `ligações ${this.ligacoes}, próxima em ${Math.max(0, this.proxLigacao - this.jogo.t).toFixed(0)}s`,
      fim: 'fim',
    };
    return `Cavalo: ${nomes[this.fase]}`;
  }

  encerrar(): void {
    const { celular, qte, cavalo, casa, hud } = this.jogo.p;
    this.agenda = [];
    this.pararToque();
    celular.fechar();
    qte.esconder();
    if (this.fase === 'vontade' || this.fase === 'indo') hud.objetivo(null);
    if (this.jogo.fim === 'amanheceu') { cavalo.sumir(); casa.vaso.abertura = 0; }
    this.fase = 'fim';
  }

  guardar(): Guardado | null {
    if (this.fase === 'espera' || this.fase === 'fim') return { fase: this.fase, hora: this.hora };
    if (this.fase === 'ligacoes' && !this.tocando) return { fase: 'ligacoes', hora: this.hora, n: this.ligacoes, perdidas: this.perdidas };
    return null;
  }

  retomar(g: Guardado): void {
    this.hora = Number(g.hora);
    this.fase = g.fase as Fase;
    if (this.fase === 'ligacoes') { this.ligacoes = Number(g.n); this.perdidas = Number(g.perdidas); this.agendar(); }
  }

  reiniciar(): void {
    const j = this.jogo;
    this.noite++;
    this.agenda = [];
    this.pararToque();
    j.p.celular.fechar();
    j.p.qte.esconder();
    j.p.cavalo.sumir();
    j.p.casa.vaso.abertura = 0;
    this.fase = 'espera';
    this.tFase = 0;
    this.ligacoes = 0;
    this.perdidas = 0;
    this.proxLigacao = Infinity;
    this.ultimoAtaque = null;
    this.apareceu = false;
    this.apareceuNesta = false;
    this.avisouPressa = false;
    // uma vez por noite, em hora sorteada (entre 23:00 e 4:15)
    this.hora = Math.round(j.rnd.entre(23 * 60, 28 * 60 + 15));
  }
}
