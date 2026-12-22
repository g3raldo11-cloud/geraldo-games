import * as THREE from 'three';
import { Humano, POSE_EM_PE, aplicarPose, type Pose } from '../personagens/humano';
import { colarNaCamera, corpoNoChao, pesNoChao, raizNaFrente } from '../personagens/susto';
import type { PoseEscondido } from '../mundo/casa';
import type { MotorAudio, Som } from '../audio/motor';

// GERALDO: o convidado que o Bennet mandou se esconder num esconde-esconde ao vivo. A live acabou e
// ninguém foi procurar. Ele continua escondido, respirando forte, em algum canto da casa.

export type ModoGeraldo = 'oculto' | 'escondido' | 'achado' | 'susto';

const EIXO_X = new THREE.Vector3(1, 0, 0);
const EIXO_Z = new THREE.Vector3(0, 0, 1);

// agachado atrás de um móvel: coxas para a frente, canelas para baixo, braços em volta dos joelhos
const POSE_AGACHADO: Pose = [
  ['spine01', 0, 1, 0.35], ['spine02', 0, 1, 0.42], ['spine03', 0, 1, 0.45], ['spine04', 0, 1, 0.4], ['spine05', 0, 1, 0.3],
  ['neck01', 0, 1, 0.35], ['neck02', 0, 1, 0.25], ['head', 0, 1, 0.12],
  ['upperleg01.L', 0.28, 0.2, 1], ['upperleg02.L', 0.28, 0.2, 1], ['lowerleg01.L', 0.06, -1, -0.12], ['lowerleg02.L', 0.06, -1, -0.12],
  ['upperleg01.R', -0.28, 0.2, 1], ['upperleg02.R', -0.28, 0.2, 1], ['lowerleg01.R', -0.06, -1, -0.12], ['lowerleg02.R', -0.06, -1, -0.12],
  ['foot.L', 0.12, -0.2, 1], ['foot.R', -0.12, -0.2, 1],
  ['upperarm01.L', 0.35, -0.55, 0.75], ['upperarm02.L', 0.35, -0.55, 0.75], ['lowerarm01.L', -0.55, -0.25, 0.8], ['lowerarm02.L', -0.55, -0.25, 0.8],
  ['upperarm01.R', -0.35, -0.55, 0.75], ['upperarm02.R', -0.35, -0.55, 0.75], ['lowerarm01.R', 0.55, -0.25, 0.8], ['lowerarm02.R', 0.55, -0.25, 0.8],
];

// encolhido de lado (debaixo da mesa): joelhos no peito, braços abraçando as pernas, cabeça baixa
const POSE_ENCOLHIDO: Pose = [
  ['spine01', 0, 1, 0.45], ['spine02', 0, 1, 0.55], ['spine03', 0, 1, 0.6], ['spine04', 0, 1, 0.55], ['spine05', 0, 1, 0.5],
  ['neck01', 0, 1, 0.7], ['neck02', 0, 1, 0.6], ['head', 0, 0.7, 1],
  ['upperleg01.L', 0.12, 0.45, 1], ['upperleg02.L', 0.12, 0.45, 1], ['lowerleg01.L', 0.04, -1, -0.05], ['lowerleg02.L', 0.04, -1, -0.05],
  ['upperleg01.R', -0.12, 0.45, 1], ['upperleg02.R', -0.12, 0.45, 1], ['lowerleg01.R', -0.04, -1, -0.05], ['lowerleg02.R', -0.04, -1, -0.05],
  ['foot.L', 0.05, -0.3, 1], ['foot.R', -0.05, -0.3, 1],
  ['upperarm01.L', 0.25, -0.35, 0.9], ['upperarm02.L', 0.25, -0.35, 0.9], ['lowerarm01.L', -0.7, 0.1, 0.55], ['lowerarm02.L', -0.7, 0.1, 0.55],
  ['upperarm01.R', -0.25, -0.35, 0.9], ['upperarm02.R', -0.25, -0.35, 0.9], ['lowerarm01.R', 0.7, 0.1, 0.55], ['lowerarm02.R', 0.7, 0.1, 0.55],
];

export class Geraldo {
  modo: ModoGeraldo = 'oculto';
  pose: PoseEscondido = 'em_pe';
  pos = new THREE.Vector3();
  rumo = 0;
  alvoOlhar: THREE.Vector3 | null = null;
  luz = new THREE.PointLight(0xc9d6ff, 0, 2.6, 2);
  private respiracao: Som | null = null;
  private fala: Som | null = null;
  private tornozelo = 0.08;
  private sumindo = -1;
  private sustoCam: THREE.Camera | null = null;
  private sustoDist = 1;
  private sustoT = 0;
  private tModo = 0;
  private vTmp = new THREE.Vector3();

  constructor(public h: Humano, private audio: MotorAudio) {
    h.raiz.visible = false;
    h.raiz.traverse((o) => { o.frustumCulled = false; });
    h.raiz.position.set(0, 0, 0);
    h.resetarPose();
    aplicarPose(h, POSE_EM_PE);
    h.raiz.updateMatrixWorld(true);
    this.tornozelo = Math.min(h.posOsso('foot.L').y, h.posOsso('foot.R').y);
    h.resetarPose();
  }

  adicionarLuz(cena: THREE.Scene): void { cena.add(this.luz); }

  get visivel(): boolean { return this.h.raiz.visible; }

  cabeca(alvo = new THREE.Vector3()): THREE.Vector3 { return this.h.posOsso('head', alvo); }

  // entra no esconderijo e começa a respirar forte (som 3D na cabeça dele)
  esconder(pos: THREE.Vector3, rumo: number, pose: PoseEscondido): void {
    this.pos.copy(pos);
    this.rumo = rumo;
    this.pose = pose;
    this.modo = 'escondido';
    this.tModo = 0;
    this.sumindo = -1;
    this.alvoOlhar = null;
    this.h.raiz.visible = true;
    this.atualizar(0, 0);
    this.respiracao?.parar(0.1);
    this.respiracao = this.audio.tocar('respiracao', { pos: this.cabeca(this.vTmp).clone(), loop: true, volume: 1.15, taxa: 0.82, distRef: 1.1, bus: 'efeitos' });
  }

  // o jogador achou: ele olha, sussurra "demorou" e some
  achado(olhar: THREE.Vector3): number {
    this.modo = 'achado';
    this.tModo = 0;
    this.alvoOlhar = olhar;
    this.respiracao?.parar(0.6);
    this.respiracao = null;
    const s = this.falar('g_demorou', 1.1);
    return s?.duracao ?? 1.2;
  }

  falar(id: string, volume = 1): Som | null {
    this.fala?.parar(0.1);
    const s = this.audio.tocar(id, { pos: this.cabeca(this.vTmp).clone(), volume, bus: 'vozes', distRef: 0.9, analisar: false });
    this.fala = s;
    if (s) s.fonte.addEventListener('ended', () => { if (this.fala === s) this.fala = null; });
    return s;
  }

  desaparecer(): void { if (this.sumindo < 0 && this.visivel) this.sumindo = 0; }

  sumir(): void {
    this.modo = 'oculto';
    this.h.raiz.visible = false;
    this.luz.intensity = 0;
    this.sumindo = -1;
    this.sustoCam = null;
    this.respiracao?.parar(0.2);
    this.respiracao = null;
  }

  pararSons(): void {
    this.respiracao?.parar(0.2);
    this.respiracao = null;
    this.fala?.parar(0.2);
    this.fala = null;
  }

  mostrarSusto(cam: THREE.Camera, dist: number, t: number): void {
    if (this.modo !== 'susto') { this.respiracao?.parar(0.05); this.respiracao = null; }
    this.sustoCam = cam;
    this.sustoDist = dist;
    this.sustoT = t;
    this.modo = 'susto';
    this.sumindo = -1;
    this.h.raiz.visible = true;
  }

  atualizar(dt: number, tempo: number): void {
    const h = this.h;
    if (this.sumindo >= 0) {
      this.sumindo += dt;
      h.raiz.visible = Math.sin(this.sumindo * 50) > -0.25 || this.sumindo < 0.12;
      if (this.sumindo > 0.8) { this.sumir(); return; }
    } else if (!h.raiz.visible) { this.luz.intensity = 0; return; }
    this.tModo += dt;
    const susto = this.modo === 'susto' && this.sustoCam;
    if (susto) {
      this.rumo = raizNaFrente(h, this.sustoCam!, this.sustoDist, 0);
    } else {
      h.raiz.position.copy(this.pos);
      if (this.pose === 'encolhido') h.raiz.rotation.set(0, this.rumo, Math.PI / 2, 'YXZ');
      else h.raiz.rotation.set(0, this.rumo, 0, 'YXZ');
    }
    h.resetarPose();
    const pose: PoseEscondido = susto ? 'em_pe' : this.pose;
    if (pose === 'agachado') aplicarPose(h, POSE_AGACHADO);
    else if (pose === 'encolhido') aplicarPose(h, POSE_ENCOLHIDO);
    else {
      aplicarPose(h, POSE_EM_PE);
      // encolhido em pé, ombros caídos
      h.girar('spine03', EIXO_X, 0.08);
      h.girar('neck01', EIXO_X, 0.12);
    }
    // respiração: o peito e os ombros sobem e descem forte
    const resp = Math.sin(tempo * 2 * Math.PI / 2.6);
    h.girar('spine04', EIXO_X, -0.035 * resp);
    h.girar('clavicle.L', EIXO_Z, 0.04 * resp);
    h.girar('clavicle.R', EIXO_Z, -0.04 * resp);
    if (susto) {
      // braços abertos vindo na sua direção
      for (const [l, s] of [['L', 1], ['R', -1]] as const) {
        h.apontar(`upperarm01.${l}`, 0.55 * s, 0.1, 1);
        h.apontar(`upperarm02.${l}`, 0.55 * s, 0.1, 1);
        h.apontar(`lowerarm01.${l}`, 0.2 * s, 0.2, 1);
        h.apontar(`lowerarm02.${l}`, 0.2 * s, 0.2, 1);
      }
      for (const n of ['spine04', 'spine03']) h.girar(n, EIXO_X, 0.15);
      pesNoChao(h, 0, this.tornozelo);
      colarNaCamera(h, this.sustoCam!, this.sustoDist, this.sustoT, tempo, 0.45);
    } else {
      if (pose === 'encolhido') corpoNoChao(h, this.pos.x, this.pos.z, this.pos.y, 0.17);
      else pesNoChao(h, this.pos.y, this.tornozelo);
      if (this.alvoOlhar) h.olharPara(this.alvoOlhar, 0.95, 1.4, 0.8);
    }
    // rosto: medo e cansaço de quem ficou escondido tempo demais
    const achado = this.modo === 'achado' ? 1 : 0;
    h.expressao({
      browInnerUp: 0.6 - achado * 0.2, browDownLeft: 0.1 + (susto ? 0.6 : 0), browDownRight: 0.1 + (susto ? 0.6 : 0),
      eyeWideLeft: 0.25 + (susto ? 0.7 : 0), eyeWideRight: 0.25 + (susto ? 0.7 : 0),
      mouthOpen: 0.15 + 0.1 * Math.max(0, resp), jawOpen: (susto ? 0.75 : 0.12 + 0.06 * Math.max(0, resp)),
      mouthSmileLeft: achado * 0.35, mouthSmileRight: achado * 0.35,
    });
    h.atualizarRosto(dt);
    // som da respiração acompanha a cabeça; uma luz fria e fraca para ele não sumir no breu
    if (this.respiracao) this.respiracao.mover(this.cabeca(this.vTmp));
    if (this.fala) this.fala.mover(this.cabeca(this.vTmp));
    const cab = this.cabeca(this.vTmp);
    this.luz.position.set(cab.x + Math.sin(this.rumo) * 0.35, cab.y + 0.25, cab.z + Math.cos(this.rumo) * 0.35);
    const alvoLuz = this.modo === 'achado' ? 0.35 : this.modo === 'escondido' ? 0.06 : susto ? 0.8 : 0;
    this.luz.intensity += (alvoLuz - this.luz.intensity) * Math.min(1, dt * 5);
  }
}
