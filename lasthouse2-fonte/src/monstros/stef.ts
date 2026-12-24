import * as THREE from 'three';
import { Humano, alturaTornozelo, POSE_EM_PE, aplicarPose, espelhar, type Pose } from '../personagens/humano';
import { colarNaCamera, pesNoChao, raizNaFrente } from '../personagens/susto';
import type { MotorAudio, Som } from '../audio/motor';
import { TELA } from '../config';
import { CabeloSolto } from '../personagens/cabelo';
import { materialCabelo } from '../personagens/pele';

// STEF: a primeira seguidora do Bennet. Nunca perdeu uma live. Cabelo preto comprido cobrindo o rosto,
// vestido comprido. Sai de dentro da tela rastejando, fica do lado do jogador insistindo, bate na porta.

export type ModoStef = 'oculto' | 'saindo' | 'perto' | 'porta' | 'foto' | 'susto';

const EIXO_X = new THREE.Vector3(1, 0, 0);

// rastejando para fora da tela: o corpo deitado (a raiz gira 90°), costas arqueadas, braços esticados
// para fora agarrando a moldura do monitor
const POSE_SAINDO: Pose = espelhar([
  ['spine05', 0, 1, -0.04], ['spine04', 0, 1, -0.12], ['spine03', 0, 1, -0.26], ['spine02', 0, 1, -0.36], ['spine01', 0, 1, -0.42],
  ['neck01', 0, 1, -0.55], ['neck02', 0, 1, -0.65],
  ['upperleg01.L', 0.05, -1, 0], ['upperleg02.L', 0.05, -1, 0], ['lowerleg01.L', 0.03, -1, 0.05], ['lowerleg02.L', 0.03, -1, 0.05],
  ['upperarm01.L', 0.55, 0.75, 0.38], ['upperarm02.L', 0.55, 0.75, 0.38],
  ['lowerarm01.L', 0.22, 0.88, 0.5], ['lowerarm02.L', 0.22, 0.88, 0.5], ['wrist.L', 0.08, 0.7, 0.75],
]);

// agachada do lado da cadeira, curvada para a frente, braços pendurados
const POSE_PERTO: Pose = espelhar([
  ['spine05', 0, 1, 0.12], ['spine04', 0, 1, 0.28], ['spine03', 0, 1, 0.42], ['spine02', 0, 1, 0.48], ['spine01', 0, 1, 0.5],
  ['neck01', 0, 1, 0.42], ['neck02', 0, 1, 0.3], ['head', 0, 1, 0.12],
  ['upperleg01.L', 0.1, -0.78, 0.55], ['upperleg02.L', 0.1, -0.78, 0.55], ['lowerleg01.L', 0.04, -1, -0.28], ['lowerleg02.L', 0.04, -1, -0.28],
  ['foot.L', 0.05, -0.4, 1],
  ['upperarm01.L', 0.12, -0.95, 0.28], ['upperarm02.L', 0.12, -0.95, 0.28],
  ['lowerarm01.L', 0.05, -1, 0.18], ['lowerarm02.L', 0.05, -1, 0.18], ['wrist.L', 0.0, -1, 0.06],
]);

// em pé, parada, ombros caídos (porta e fotos)
const POSE_PARADA: Pose = espelhar([
  ['spine03', 0, 1, 0.08], ['spine02', 0, 1, 0.1], ['spine01', 0, 1, 0.12], ['neck01', 0, 1, 0.18],
  ['upperarm01.L', 0.1, -1, 0.02], ['upperarm02.L', 0.1, -1, 0.02], ['lowerarm01.L', 0.04, -1, 0.06], ['lowerarm02.L', 0.04, -1, 0.06],
]);

export class Stef {
  modo: ModoStef = 'oculto';
  // abre uma fresta no cabelo na frente do olho esquerdo dela (0 = fechado, 1 = aberto; 2 = aparece também a boca, no susto)
  fresta = 0;
  // a cortina de cabelo cai solta e balança; a fresta empurra as mechas para os lados
  private solto: CabeloSolto | null = null;
  pos = new THREE.Vector3();
  rumo = 0;
  // saindo da tela: 0 = atrás do vidro, 1 = cabeça para fora; investida = o bote na direção da câmera
  emergir = 0;
  investida = 0;
  // perto: 0 = parada do lado, 1 = cabeça enfiada na frente da tela do jogador
  inclinar = 0;
  alvoInclinar = new THREE.Vector3();
  olhar: THREE.Vector3 | null = null;
  // corte no vidro do monitor: o que está atrás da tela não aparece
  plano = new THREE.Plane(new THREE.Vector3(0, 0, 1), 1000);
  private respiracao: Som | null = null;
  private fala: Som | null = null;
  private tornozelo = 0.08;
  private sumindo = -1;
  private sustoCam: THREE.Camera | null = null;
  private sustoDist = 1;
  private sustoT = 0;
  private tModo = 0;
  // luz fraca e fria na frente do rosto dela, para a pele pálida aparecer no escuro
  luz = new THREE.PointLight(0xbfd0ff, 0, 1.8, 2);
  private vTmp = new THREE.Vector3();
  private vTmp2 = new THREE.Vector3();
  private vAlvo = new THREE.Vector3();
  private vBote = new THREE.Vector3();
  private pontoTela = new THREE.Vector3(TELA.x, TELA.centroY - 0.03, TELA.z);

  constructor(public h: Humano, private audio: MotorAudio) {
    h.raiz.visible = false;
    h.quandoPronto(() => this.vestir());
  }

  // tudo medido na pose de descanso, com ela na origem
  private vestir(): void {
    const h = this.h;
    h.resetarPose();
    h.raiz.position.set(0, 0, 0);
    h.raiz.rotation.set(0, 0, 0);
    h.raiz.updateMatrixWorld(true);
    const cabelo = h.malhas.find((m) => m.name.startsWith('cabelo')) as THREE.SkinnedMesh | undefined, cabeca = h.ossos.get('head');
    if (cabelo && cabeca) {
      this.solto = new CabeloSolto(cabelo, cabeca, 1.50, 1.57);
      cabelo.material = materialCabelo(0x0a0808, 0.34, this.solto);
    }
    for (const m of h.malhas) {
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        mat.clippingPlanes = [this.plano];
        mat.clipShadows = true;
      }
    }
    this.tornozelo = alturaTornozelo(h);
  }

  get visivel(): boolean { return this.h.raiz.visible; }

  cabeca(alvo = new THREE.Vector3()): THREE.Vector3 { return this.h.posOsso('head', alvo); }

  private mudar(m: ModoStef): void {
    this.modo = m;
    this.tModo = 0;
    this.sumindo = -1;
    this.h.raiz.visible = true;
  }

  // ---------- comandos ----------
  sairDaTela(): void {
    this.mudar('saindo');
    this.emergir = 0;
    this.investida = 0;
    // corta tudo que estiver atrás do vidro (um tico na frente, para não brigar com a imagem da tela)
    this.plano.constant = -(TELA.z + 0.004);
  }

  ficarPerto(pos: THREE.Vector3, rumo: number): void {
    this.mudar('perto');
    this.pos.copy(pos);
    this.rumo = rumo;
    this.inclinar = 0;
    this.plano.constant = 1000;
    this.respirar(true);
  }

  naPorta(pos: THREE.Vector3, rumo: number): void {
    this.mudar('porta');
    this.pos.copy(pos);
    this.rumo = rumo;
    this.plano.constant = 1000;
  }

  // pose na hora, para tirar foto (o diretor chama o fotógrafo logo depois)
  posarParaFoto(pos: THREE.Vector3, rumo: number, olhar: THREE.Vector3): void {
    this.mudar('foto');
    this.pos.copy(pos);
    this.rumo = rumo;
    this.olhar = olhar;
    this.plano.constant = 1000;
    this.atualizar(0, 0);
  }

  desaparecer(): void { if (this.sumindo < 0 && this.visivel) this.sumindo = 0; }

  sumir(): void {
    this.modo = 'oculto';
    this.h.raiz.visible = false;
    this.sumindo = -1;
    this.sustoCam = null;
    this.plano.constant = 1000;
    this.respirar(false);
    this.luz.intensity = 0;
  }

  pararSons(): void {
    this.respirar(false);
    this.fala?.parar(0.2);
    this.fala = null;
  }

  private respirar(sim: boolean): void {
    if (!sim) { this.respiracao?.parar(0.3); this.respiracao = null; return; }
    if (this.respiracao) return;
    this.respiracao = this.audio.tocar('respiracao', { pos: this.cabeca(this.vTmp).clone(), loop: true, volume: 0.55, taxa: 1.3, distRef: 0.7, bus: 'efeitos' });
  }

  falar(id: string, volume = 1, filtro?: number, pos?: THREE.Vector3): Som | null {
    this.fala?.parar(0.1);
    const s = this.audio.tocar(id, { pos: (pos ?? this.cabeca(this.vTmp)).clone(), volume, bus: 'vozes', distRef: 0.9, filtro, analisar: false });
    this.fala = s;
    if (s) s.fonte.addEventListener('ended', () => { if (this.fala === s) this.fala = null; });
    return s;
  }

  mostrarSusto(cam: THREE.Camera, dist: number, t: number): void {
    if (this.modo !== 'susto') this.respirar(false);
    this.sustoCam = cam;
    this.sustoDist = dist;
    this.sustoT = t;
    this.modo = 'susto';
    this.sumindo = -1;
    this.plano.constant = 1000;
    this.h.raiz.visible = true;
  }

  // ---------- quadro ----------
  atualizar(dt: number, tempo: number, cam?: THREE.Camera): void {
    const h = this.h;
    if (this.sumindo >= 0) {
      this.sumindo += dt;
      h.raiz.visible = Math.sin(this.sumindo * 50) > -0.25 || this.sumindo < 0.12;
      if (this.sumindo > 0.7) { this.sumir(); return; }
    } else if (!h.raiz.visible) return;
    this.tModo += dt;
    const camPos = cam ? cam.getWorldPosition(this.vTmp2) : null;
    switch (this.modo) {
      case 'saindo': this.poseSaindo(camPos, tempo); break;
      case 'perto': this.posePerto(camPos, tempo); break;
      case 'susto': this.poseSusto(tempo); break;
      default: this.poseParada(camPos, tempo); break;
    }
    // rosto: olhos arregalados e um meio sorriso por trás do cabelo
    const susto = this.modo === 'susto' ? 1 : 0;
    h.expressao({
      eyeWideLeft: 0.55 + susto * 0.4, eyeWideRight: 0.55 + susto * 0.4, browInnerUp: 0.35,
      mouthSmileLeft: susto ? 0 : 0.42, mouthSmileRight: susto ? 0 : 0.36, jawOpen: susto ? 0 : 0.04,
    });
    h.lingua = susto * 0.7;
    h.atualizarRosto(dt);
    const frestaAlvo = this.modo === 'susto' ? 2 : this.modo === 'perto' ? 0.55 * this.inclinar : this.modo === 'saindo' ? 0.6 * this.investida : this.modo === 'porta' ? 0.45 : 0;
    this.fresta += (frestaAlvo - this.fresta) * Math.min(1, dt * (this.modo === 'susto' ? 12 : frestaAlvo > this.fresta ? 6 : 3));
    if (this.solto) {
      const f = Math.min(1, this.fresta), g = Math.max(0, this.fresta - 1);
      this.solto.abrir(0.03 * (1 - g), 0.014 * f + 0.036 * g, 1.57 - 0.02 * g, 0.12 + 0.05 * g);
      this.solto.atualizar(dt);
    }
    // a luz fica entre ela e quem olha
    const cab = this.cabeca(this.vTmp);
    if (camPos) this.luz.position.copy(camPos).sub(cab).normalize().multiplyScalar(0.42).add(cab); else this.luz.position.set(cab.x + Math.sin(this.rumo) * 0.42, cab.y, cab.z + Math.cos(this.rumo) * 0.42);
    this.luz.position.y -= 0.12;
    this.luz.intensity += ((this.modo === 'susto' ? 0 : this.modo === 'porta' ? 0.16 : this.modo === 'foto' ? 0.05 : 0.09) - this.luz.intensity) * Math.min(1, dt * 5);
    if (this.respiracao) this.respiracao.mover(this.cabeca(this.vTmp));
    if (this.fala) this.fala.mover(this.cabeca(this.vTmp));
  }

  private poseSaindo(camPos: THREE.Vector3 | null, tempo: number): void {
    const h = this.h;
    // deitada de bruços, a cabeça na direção do quarto (+Z)
    h.raiz.position.set(TELA.x, 0, TELA.z - 1.5);
    h.raiz.rotation.set(Math.PI / 2 * 0.94, 0, 0, 'YXZ');
    h.resetarPose();
    aplicarPose(h, POSE_SAINDO);
    // os dedos tremem agarrando a moldura
    const tr = Math.sin(tempo * 31) * 0.03;
    h.girar('lowerarm02.L', EIXO_X, tr);
    h.girar('lowerarm02.R', EIXO_X, -tr);
    // a cabeça vai do vidro até a frente da tela e, no bote, até a cara de quem está olhando
    const e = this.emergir;
    const alvo = this.vAlvo.copy(this.pontoTela);
    alvo.z += -0.16 + e * 0.32;
    if (camPos && this.investida > 0) {
      // o bote para a uns 30 cm do rosto de quem está olhando (mais perto a câmera entra no cabelo e fica tudo preto)
      this.vBote.copy(this.pontoTela).sub(camPos).normalize().multiplyScalar(0.3).add(camPos);
      this.vBote.y -= 0.03;
      alvo.lerp(this.vBote, this.investida * this.investida);
    }
    const cab = h.posOsso('head', this.vTmp);
    h.raiz.position.add(alvo.sub(cab));
    h.raiz.updateMatrixWorld(true);
    if (camPos) h.encararPonto(camPos, new THREE.Vector3(Math.sin(tempo * 1.7) * 0.12, 1, 0).normalize());
  }

  private posePerto(camPos: THREE.Vector3 | null, tempo: number): void {
    const h = this.h;
    h.raiz.position.copy(this.pos);
    h.raiz.rotation.set(0, this.rumo, 0, 'YXZ');
    h.resetarPose();
    aplicarPose(h, POSE_PERTO);
    // balança devagar, como quem espera uma resposta
    h.girar('spine03', EIXO_X, Math.sin(tempo * 0.9) * 0.04);
    pesNoChao(h, this.pos.y, this.tornozelo);
    if (this.inclinar > 0.001) {
      // enfia a cabeça na frente da tela do jogador
      const k = this.inclinar * this.inclinar * (3 - 2 * this.inclinar);
      const cab = h.posOsso('head', this.vTmp);
      const d = this.vAlvo.copy(this.alvoInclinar).sub(cab).multiplyScalar(k);
      h.raiz.position.add(d);
      h.raiz.updateMatrixWorld(true);
    }
    if (camPos) h.olharPara(camPos, 1, 1.5, 0.9, 0.38 + Math.sin(tempo * 0.6) * 0.06);
  }

  private poseParada(camPos: THREE.Vector3 | null, tempo: number): void {
    const h = this.h;
    h.raiz.position.copy(this.pos);
    h.raiz.rotation.set(0, this.rumo, 0, 'YXZ');
    h.resetarPose();
    aplicarPose(h, POSE_EM_PE);
    aplicarPose(h, POSE_PARADA);
    pesNoChao(h, this.pos.y, this.tornozelo);
    const alvo = this.modo === 'foto' ? this.olhar : camPos;
    if (alvo) h.olharPara(alvo, 0.9, 1.2, 0.7, 0.42 + (this.modo === 'porta' ? Math.sin(tempo * 0.7) * 0.05 : 0));
  }

  private poseSusto(tempo: number): void {
    const h = this.h;
    const cam = this.sustoCam!;
    this.rumo = raizNaFrente(h, cam, this.sustoDist, 0);
    h.resetarPose();
    aplicarPose(h, POSE_EM_PE);
    for (const [l, s] of [['L', 1], ['R', -1]] as const) {
      h.apontar(`upperarm01.${l}`, 0.5 * s, 0.25, 1);
      h.apontar(`upperarm02.${l}`, 0.5 * s, 0.25, 1);
      h.apontar(`lowerarm01.${l}`, 0.15 * s, 0.3, 1);
      h.apontar(`lowerarm02.${l}`, 0.15 * s, 0.3, 1);
    }
    for (const n of ['spine04', 'spine03']) h.girar(n, EIXO_X, 0.18);
    pesNoChao(h, 0, this.tornozelo);
    colarNaCamera(h, cam, this.sustoDist, this.sustoT, tempo, 0.5, 0.05);
  }
}
