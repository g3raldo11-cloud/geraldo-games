import * as THREE from 'three';
import type { Evento, Guardado } from './evento';
import type { Jogo } from '../jogo/jogo';
import { FALAS_OUTROS } from '../jogo/jogo';
import type { Comodo, Esconderijo } from '../mundo/casa';

// GERALDO (por volta de 1:00): um convidado que o Bennet mandou se esconder num esconde-esconde ao vivo.
// A live acabou e ninguém foi procurar. Ele continua escondido.
// Aviso: uma respiração muito forte em algum lugar da casa (som 3D na cabeça dele).
// Defesa: achar ele em 20 segundos. Achou: ele sussurra "demorou" e some.
// Derrota: o tempo acaba e é ele quem acha o jogador.

const TEMPO = 20;
const CARENCIA = 2.2; // o Pablo percebe a respiração antes do relógio começar

const FRENTE_ROUPEIRO = -1.46; // x das portas do guarda-roupa

type Fase = 'espera' | 'respirando' | 'achado' | 'atras' | 'fim';

const ONDE: Record<Comodo, string> = {
  quarto: 'no quarto', banheiro: 'no banheiro', sala: 'na sala', corredor: 'no corredor', fora: 'lá fora, atrás da casa',
};

export class EventoGeraldo implements Evento {
  readonly nome = 'geraldo';
  fase: Fase = 'espera';
  private hora = 25 * 60;
  private relogio = 0;
  private tFase = 0;
  private falta = TEMPO;
  private agenda: { t: number; f: () => void }[] = [];
  private esc: Esconderijo | null = null;
  private raio = new THREE.Ray();
  private vCam = new THREE.Vector3();
  private vCab = new THREE.Vector3();
  private vDir = new THREE.Vector3();
  private vPara = new THREE.Vector3();
  private vHit = new THREE.Vector3();
  private tVisto = 0;
  private caixaFolha = new THREE.Box3();

  constructor(private jogo: Jogo) {}

  private depois(seg: number, f: () => void): void { this.agenda.push({ t: this.relogio + seg, f }); }

  private sortear(): void {
    // entre 0:45 e 1:30
    this.hora = Math.round(this.jogo.rnd.entre(24 * 60 + 45, 25 * 60 + 30));
  }

  // ---------- começa: a respiração ----------
  private comecar(): void {
    const { geraldo, casa, chat, quarto } = this.jogo.p;
    this.jogo.travarAtaque('geraldo');
    const lista = casa.esconderijos;
    const esc = this.escolher();
    this.esc = esc;
    // a porta fica aberta (ele está atrás dela); a cortina e o guarda-roupa ficam fechados com ele dentro
    if (esc.porta) { const pt = casa.portas[esc.porta]; pt.trancada = false; pt.alvo = 1; pt.aberta = 1; pt.atualizar(0); }
    if (esc.cortina) esc.cortina.fechar();
    if (esc.guardaRoupa) { quarto.guardaRoupa.alvoAberto = 0; quarto.guardaRoupa.aberto = 0; }
    quarto.guardaRoupa.interior.visible = !esc.guardaRoupa; // a fantasia pendurada fica no mesmo lugar que ele
    geraldo.esconder(esc.pos, esc.rumo, esc.pose, esc.lado, esc.sai);
    this.desencostar();
    this.fase = 'respirando';
    this.tFase = 0;
    this.tVisto = 0;
    this.falta = TEMPO + CARENCIA;
    this.jogo.falar('p_respiracao', true, 1.4);
    const atrasoCerto = chat.avisar('geraldo');
    if (chat.caiu) return;
    // o zoeiro sempre chuta um lugar errado; o corujão diz o cômodo certo; o fã antigo lembra quem é
    const errados = lista.filter((e) => e.comodo !== esc.comodo);
    if (errados.length) {
      const e = errados[Math.floor(this.jogo.rnd.next() * errados.length) % errados.length];
      chat.fixo('troll', this.jogo.rnd.um([`tá ${e.nome} kkkk confia`, `ele tá ${e.nome}. juro`, `${e.nome.toUpperCase()}!!!`]), this.jogo.rnd.entre(3, 5));
    }
    chat.fixo('certo', this.jogo.rnd.um([
      `a respiração tá vindo ${ONDE[esc.comodo]}.`, `${ONDE[esc.comodo]}. confia, fica ouvindo.`, `é ${ONDE[esc.comodo]}, b3nny. olha embaixo e atrás das coisas.`,
    ]), atrasoCerto + this.jogo.rnd.entre(4, 6));
    chat.fixo('fa', this.jogo.rnd.um([
      'GERALDO?? o do esconde-esconde da live antiga? o bennet mandou ele se esconder e encerrou a live kkkkk',
      'gente é o geraldo... ninguém foi procurar ele naquele dia',
      'o bennet sempre esquecia o geraldo escondido. clássico.',
    ]), this.jogo.rnd.entre(8, 11));
    if (chat.aliadoRipDuck) chat.postar('ripduck_clips', `🦆 ${esc.nome}. vai rápido.`, 'fixo', this.jogo.rnd.entre(2, 3.5), '#ffe066');
  }

  // sorteia um esconderijo que não esteja colado no jogador; porta fechada só abre se ele não estiver olhando
  private escolher(): Esconderijo {
    const { casa, jogador } = this.jogo.p;
    const cam = jogador.camera;
    cam.getWorldPosition(this.vCam);
    cam.getWorldDirection(this.vDir);
    const livres = casa.esconderijos.filter((e) => {
      const d = Math.hypot(e.pos.x - this.vCam.x, e.pos.z - this.vCam.z);
      if (e.pose !== 'encolhido' && d < 2.2) return false;
      if (e.porta) {
        const pt = casa.portas[e.porta];
        if (pt.aberta < 0.9) {
          this.vPara.copy(pt.centro).sub(this.vCam);
          const dp = this.vPara.length();
          if (dp < 4 && this.vPara.normalize().dot(this.vDir) > 0.2) return false;
        }
      }
      return true;
    });
    const lista = livres.length ? livres : casa.esconderijos;
    return lista[Math.floor(this.jogo.rnd.next() * lista.length) % lista.length];
  }

  // colisão do corpo com os móveis e paredes: tira o corpo inteiro de dentro das caixas
  // (menos a caixa que é o próprio esconderijo, como o guarda-roupa, o box e a mesa)
  private desencostar(): void {
    const { geraldo, mundo } = this.jogo.p;
    const esc = this.esc;
    if (!esc) return;
    const base = new THREE.Vector3(esc.pos.x, 0.5, esc.pos.z);
    const caixas = mundo.caixas.filter((c) => !c.isEmpty() && c.min.y < 1.6 && !c.containsPoint(base));
    const pontos: THREE.Vector3[] = [];
    const folga = 0.04;
    const naAltura = (p: THREE.Vector3, c: THREE.Box3): boolean => p.y >= c.min.y - 0.02 && p.y <= c.max.y + 0.02;
    // quanto o corpo fica enfiado nas caixas se andar (dx, dz)
    const enfiado = (dx: number, dz: number, folga = 0.04): number => {
      let soma = 0;
      for (const c of caixas) for (const p of pontos) {
        if (!naAltura(p, c)) continue;
        const x = p.x + dx, z = p.z + dz;
        if (x <= c.min.x - folga || x >= c.max.x + folga || z <= c.min.z - folga || z >= c.max.z + folga) continue;
        soma += Math.min(x - c.min.x + folga, c.max.x + folga - x, z - c.min.z + folga, c.max.z + folga - z);
      }
      return soma;
    };
    const x0 = geraldo.pos.x, z0 = geraldo.pos.z;
    for (let volta = 0; volta < 10; volta++) {
      geraldo.pontosDoCorpo(pontos);
      if (enfiado(0, 0, 0) <= 0) break; // encostar pode; entrar não
      // candidatos: sair de cada caixa invadida por um dos lados (ou pela quina), com todos os pontos de uma vez
      let melhor = { dx: 0, dz: 0, nota: Infinity };
      for (const c of caixas) {
        let px = 0, nx = 0, pz = 0, nz = 0, dentro = false;
        for (const p of pontos) {
          if (!naAltura(p, c)) continue;
          if (p.x <= c.min.x - folga || p.x >= c.max.x + folga || p.z <= c.min.z - folga || p.z >= c.max.z + folga) continue;
          dentro = true;
          px = Math.max(px, c.max.x + folga - p.x); nx = Math.max(nx, p.x - c.min.x + folga);
          pz = Math.max(pz, c.max.z + folga - p.z); nz = Math.max(nz, p.z - c.min.z + folga);
        }
        if (!dentro) continue;
        for (const [dx, dz] of [[px, 0], [-nx, 0], [0, pz], [0, -nz], [px, pz], [px, -nz], [-nx, pz], [-nx, -nz]]) {
          const nota = enfiado(dx, dz) * 10 + Math.hypot(dx, dz);
          if (nota < melhor.nota) melhor = { dx, dz, nota };
        }
      }
      // nunca sai do esconderijo: no máximo 70 cm
      if (!Number.isFinite(melhor.nota) || Math.hypot(geraldo.pos.x + melhor.dx - x0, geraldo.pos.z + melhor.dz - z0) > 0.7) break;
      geraldo.pos.x += melhor.dx;
      geraldo.pos.z += melhor.dz;
      geraldo.atualizar(0, 0);
    }
  }

  // a câmera vê a cabeça dele: perto, mais ou menos na frente, sem parede ou porta no caminho
  private visto(): boolean {
    const { jogador, geraldo, mundo, quarto, casa } = this.jogo.p;
    const esc = this.esc;
    if (!esc || jogador.modo === 'pc' || jogador.modo === 'cinematica') return false;
    const cam = jogador.camera;
    cam.getWorldPosition(this.vCam);
    const cab = geraldo.cabeca(this.vCab);
    const d = this.vCam.distanceTo(cab);
    // fechado na cortina ou no guarda-roupa: só vendo depois de abrir
    if (esc.cortina && esc.cortina.aberta < 0.6) return false;
    if (esc.guardaRoupa) {
      // só pela porta aberta: o olhar tem que passar pelo vão
      if (quarto.guardaRoupa.aberto < 0.5 || this.vCam.x <= FRENTE_ROUPEIRO) return false;
      const z = this.vCam.z + (cab.z - this.vCam.z) * (this.vCam.x - FRENTE_ROUPEIRO) / (this.vCam.x - cab.x);
      if (z < -1.3 || z > -0.74) return false;
    }
    const limite = esc.pose === 'em_pe' ? 2.8 : 2.3;
    if (d > limite) return false;
    cam.getWorldDirection(this.vDir);
    this.vPara.copy(cab).sub(this.vCam).normalize();
    if (this.vPara.dot(this.vDir) < Math.cos(THREE.MathUtils.degToRad(d < 1.2 ? 42 : 30))) return false;
    this.raio.set(this.vCam, this.vPara);
    for (const c of mundo.caixas) {
      if (c.isEmpty() || c.containsPoint(cab) || c.containsPoint(this.vCam)) continue;
      const hit = this.raio.intersectBox(c, this.vHit);
      if (hit && hit.distanceTo(this.vCam) < d - 0.3) return false;
    }
    // portas abertas também escondem (a folha não tem colisão quando está aberta)
    for (const pt of Object.values(casa.portas)) {
      if (pt.aberta < 0.12) continue;
      this.caixaFolha.setFromObject(pt.folha);
      if (this.caixaFolha.containsPoint(this.vCam)) continue;
      const hit = this.raio.intersectBox(this.caixaFolha, this.vHit);
      if (hit && hit.distanceTo(this.vCam) < d - 0.15) return false;
    }
    return true;
  }

  // ---------- achou ----------
  private achou(): void {
    const { geraldo, hud, chat, jogador, quarto } = this.jogo.p;
    this.fase = 'achado';
    this.tFase = 0;
    hud.objetivo(null);
    const cam = jogador.camera.getWorldPosition(new THREE.Vector3());
    const dur = geraldo.achado(cam);
    const f = FALAS_OUTROS.g_demorou;
    hud.legenda(f[0], f[1], dur + 0.8, 'bennet');
    chat.grupo('geraldo_achou', 4, 1, 7);
    this.depois(dur + 0.6, () => geraldo.desaparecer());
    this.depois(dur + 1.8, () => {
      this.fase = 'fim';
      quarto.guardaRoupa.interior.visible = true;
      this.jogo.soltarAtaque('geraldo', 30);
      this.jogo.falar('p_foi_embora');
    });
  }

  // ---------- o tempo acabou: agora é ele quem procura ----------
  private tempoAcabou(): void {
    const { geraldo, hud, jogador, audio, chat } = this.jogo.p;
    this.fase = 'atras';
    this.tFase = 0;
    this.tVisto = 0;
    hud.objetivo(null);
    geraldo.pararSons(); // a respiração para. silêncio.
    const cam = jogador.camera.getWorldPosition(new THREE.Vector3());
    const tras = jogador.camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(-0.45).add(cam);
    // some do esconderijo e reaparece em pé atrás do jogador: quem virar para olhar toma o susto na hora
    geraldo.sumir();
    this.depois(1.1, () => {
      this.pertoDoJogador();
      const s = audio.tocar('g_minha_vez', { pos: tras, volume: 1.15, bus: 'vozes', distRef: 0.5 });
      const dur = s?.duracao ?? 2.2;
      const f = FALAS_OUTROS.g_minha_vez;
      hud.legenda(f[0], f[1], dur + 0.4, 'bennet');
      chat.grupo('geraldo_perdeu', 3, 0.2, 2);
      this.depois(dur + 0.25, () => this.pegou());
    });
  }

  // procura um lugar livre logo atrás do jogador e deixa o Geraldo lá, olhando para a nuca dele
  private pertoDoJogador(): void {
    const { geraldo, jogador, mundo } = this.jogo.p;
    if (jogador.modo === 'cinematica') return;
    const cam = jogador.camera.getWorldPosition(this.vCam);
    const d = jogador.camera.getWorldDirection(this.vDir);
    const atras = Math.atan2(-d.x, -d.z);
    const q = new THREE.Vector3();
    for (const dist of [0.95, 1.15, 0.8]) for (const ang of [0, 0.35, -0.35, 0.7, -0.7]) {
      const a = atras + ang;
      q.set(cam.x + Math.sin(a) * dist, 0, cam.z + Math.cos(a) * dist);
      if (!mundo.livre(q, 0.3) || !mundo.enxerga(cam, q)) continue;
      q.y = mundo.chao(q.x, q.z);
      geraldo.atras(q, a + Math.PI, cam.clone());
      return;
    }
  }

  private pegou(): void {
    if (this.fase !== 'atras') return;
    this.fase = 'fim';
    this.agenda = [];
    this.jogo.derrotaMonstro({
      titulo: 'GERALDO TE ACHOU',
      texto: 'O tempo acabou, e foi ele quem achou você.',
      dica: 'Use fone de ouvido e siga a respiração: quanto mais forte, mais perto. Abra o guarda-roupa, olhe embaixo da mesa e atrás dos móveis. O corujão do chat diz o cômodo certo; o zoeiro mente.',
      alvo: this.jogo.p.geraldo,
      taxaGrito: 0.8,
    });
  }

  // o jogador virou e deu de cara com ele
  private olhouParaTras(): boolean {
    const { geraldo, jogador } = this.jogo.p;
    if (!geraldo.visivel || jogador.modo === 'pc') return false;
    jogador.camera.getWorldPosition(this.vCam);
    jogador.camera.getWorldDirection(this.vDir);
    this.vPara.copy(geraldo.cabeca(this.vCab)).sub(this.vCam).normalize();
    return this.vPara.dot(this.vDir) > 0.78;
  }

  atualizar(dt: number): void {
    this.relogio += dt;
    this.tFase += dt;
    for (let i = 0; i < this.agenda.length; i++) {
      const a = this.agenda[i];
      if (this.relogio >= a.t) { this.agenda.splice(i--, 1); a.f(); }
    }
    const { jogador, hud } = this.jogo.p;
    switch (this.fase) {
      case 'espera':
        if (this.jogo.minuto >= this.hora && this.jogo.podeAtacar('geraldo') && jogador.modo !== 'cinematica') this.comecar();
        break;
      case 'respirando': {
        this.falta -= dt;
        const seg = Math.min(TEMPO, Math.ceil(this.falta));
        hud.objetivo(`Ache quem está respirando: ${Math.max(0, seg)} s`, this.falta < 7);
        // precisa ver por um instante (não basta passar a câmera correndo)
        if (this.visto()) this.tVisto += dt; else this.tVisto = Math.max(0, this.tVisto - dt * 2);
        if (this.tVisto > 0.18) { this.achou(); break; }
        if (this.falta <= 0) this.tempoAcabou();
        break;
      }
      case 'atras':
        if (this.olhouParaTras()) { this.tVisto += dt; if (this.tVisto > 0.12) this.pegou(); } else this.tVisto = 0;
        break;
      default:
        break;
    }
  }

  tecla(): boolean { return false; }

  forcar(shift: boolean): void {
    if (this.fase === 'espera' || this.fase === 'fim') { this.agenda = []; this.comecar(); }
    if (shift && this.fase === 'respirando') this.falta = Math.min(this.falta, 4);
  }

  descrever(): string | null {
    switch (this.fase) {
      case 'respirando':
        return 'tem uma respiração muito forte em algum lugar da casa: é o Geraldo, um convidado que o Bennet mandou se esconder num esconde-esconde ao vivo e nunca foi procurar; o B3NNY tem poucos segundos para achar ele seguindo o som';
      case 'achado': return 'o B3NNY achou o Geraldo escondido; ele sussurrou "demorou" e sumiu';
      case 'atras': return 'o tempo acabou e o Geraldo está logo atrás do B3NNY';
      default: return null;
    }
  }

  encerrar(): void {
    const { hud, geraldo } = this.jogo.p;
    this.agenda = [];
    if (this.fase === 'respirando') hud.objetivo(null);
    geraldo.pararSons();
    if (this.jogo.fim === 'amanheceu') { geraldo.desaparecer(); this.fase = 'fim'; }
  }

  guardar(): Guardado | null { return this.fase === 'espera' || this.fase === 'fim' ? { fase: this.fase, hora: this.hora } : null; }

  retomar(g: Guardado): void {
    this.fase = g.fase as Fase;
    this.hora = Number(g.hora);
  }

  reiniciar(): void {
    this.encerrar();
    this.jogo.p.geraldo.sumir();
    this.jogo.p.quarto.guardaRoupa.interior.visible = true;
    this.fase = 'espera';
    this.esc = null;
    this.sortear();
  }

  estado(): string {
    const e = this.esc ? ` (${this.esc.nome})` : '';
    if (this.fase === 'espera') return `Geraldo: espera ${Math.floor(this.hora / 60) % 24}:${String(this.hora % 60).padStart(2, '0')}`;
    return `Geraldo: ${this.fase}${e}${this.fase === 'respirando' ? ` ${Math.max(0, this.falta).toFixed(0)} s` : ''}`;
  }
}
