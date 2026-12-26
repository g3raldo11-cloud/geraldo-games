import * as THREE from 'three';
import { Humano, type Pose } from '../personagens/humano';
import { CADEIRA_POS, JANELA, SALA, CANTO_BENNET } from '../config';
import type { MotorAudio, Som } from '../audio/motor';
import { Aleatorio } from '../util';

// BENNET: a criatura alta e magra do sorriso que não mexe.
// Aparece na janela (batidas) ou parado no canto do quarto; depois puxa a cadeira.
// Defesa: remédio (Q), apertar E até voltar para o PC, e olhar só para a tela até a respiração sumir.

export type FaseBennet = 'ausente' | 'aviso' | 'puxando' | 'atras' | 'indo' | 'susto';
export type TipoAviso = 'janela' | 'canto';

export const ESCALA_BENNET = 0.92;
const ALTURA_TORNOZELO = 0.095;

function espelhar(p: Pose): Pose {
  const out: Pose = [];
  for (const [n, x, y, z] of p) {
    out.push([n, x, y, z]);
    if (n.endsWith('.L')) out.push([n.replace('.L', '.R'), -x, y, z]);
  }
  return out;
}

// poses (direções no espaço do personagem: +Z frente, +X esquerda dele, +Y cima)
const PERNAS_RETAS: Pose = espelhar([
  ['upperleg01.L', 0.07, -1, 0.02], ['upperleg02.L', 0.07, -1, 0.02], ['lowerleg01.L', 0.04, -1, -0.04], ['lowerleg02.L', 0.04, -1, -0.04],
  ['foot.L', 0.08, -0.5, 1],
]);
const BRACOS_CAIDOS: Pose = espelhar([
  ['clavicle.L', 1, -0.12, 0.05],
  ['upperarm01.L', 0.22, -1, 0.06], ['upperarm02.L', 0.22, -1, 0.06], ['lowerarm01.L', 0.1, -1, 0.14], ['lowerarm02.L', 0.1, -1, 0.14],
  ['wrist.L', 0.06, -1, 0.1],
]);

function curvas(spine: [number, number][]): Pose {
  // spine05 (baixo) -> spine01 (alto) e pescoço
  const nomes = ['spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'neck02', 'neck03'];
  return spine.map(([y, z], i) => [nomes[i], 0, y, z] as [string, number, number, number]);
}

const POSE_CANTO: Pose = [
  ...PERNAS_RETAS, ...BRACOS_CAIDOS,
  ...curvas([[1, 0.04], [1, 0.1], [1, 0.18], [1, 0.3], [1, 0.42], [1, 0.75], [1, 0.9], [1, 1]]),
];

// agachado e curvado, os braços soltos: quem está sentado dá de cara com o rosto dele, e não com o peito
const POSE_AGACHADO: Pose = [
  ...espelhar([
    ['upperleg01.L', 0.3, -0.66, 0.7], ['upperleg02.L', 0.3, -0.66, 0.7], ['lowerleg01.L', 0.06, -0.78, -0.6], ['lowerleg02.L', 0.06, -0.78, -0.6],
    ['foot.L', 0.12, -0.4, 1],
  ]),
  ...BRACOS_CAIDOS,
  ...curvas([[1, 0.45], [1, 0.55], [1, 0.7], [1, 0.85], [1, 0.95], [0.5, 1], [0.3, 1], [0.2, 1]]),
];

const POSE_JANELA: Pose = [
  ...espelhar([
    ['upperleg01.L', 0.1, -1, 0.18], ['upperleg02.L', 0.1, -1, 0.18], ['lowerleg01.L', 0.04, -1, -0.12], ['lowerleg02.L', 0.04, -1, -0.12],
    ['foot.L', 0.08, -0.5, 1],
  ]),
  ...curvas([[1, 0.5], [1, 0.6], [1, 0.75], [1, 0.85], [1, 0.95], [0.4, 1], [0.2, 1], [0.1, 1]]),
  ['clavicle.L', 1, -0.1, 0.1], ['upperarm01.L', 0.25, -1, 0.15], ['upperarm02.L', 0.25, -1, 0.15], ['lowerarm01.L', 0.1, -1, 0.3], ['lowerarm02.L', 0.1, -1, 0.3],
  ['clavicle.R', -1, 0.05, 0.15], ['upperarm01.R', -0.35, 0.15, 1], ['upperarm02.R', -0.35, 0.15, 1], ['lowerarm01.R', 0.05, 0.95, 0.35], ['lowerarm02.R', 0.05, 0.95, 0.35],
  ['wrist.R', 0.0, 1, 0.1],
];

const POSE_PUXAR: Pose = [
  ...espelhar([
    ['upperleg01.L', 0.42, -0.55, 0.72], ['upperleg02.L', 0.42, -0.55, 0.72], ['lowerleg01.L', 0.12, -1, -0.28], ['lowerleg02.L', 0.12, -1, -0.28],
    ['foot.L', 0.15, -0.4, 1],
    ['clavicle.L', 1, 0.05, 0.25],
    ['upperarm01.L', 0.3, -0.45, 0.85], ['upperarm02.L', 0.3, -0.45, 0.85], ['lowerarm01.L', 0.05, -0.75, 0.66], ['lowerarm02.L', 0.05, -0.75, 0.66],
    ['wrist.L', 0.0, -0.85, 0.5],
  ]),
  ...curvas([[0.45, 1], [0.38, 1], [0.32, 1], [0.28, 1], [0.25, 1], [0.05, 1], [0, 1], [0, 1]]),
];

const POSE_ATRAS: Pose = [
  ...espelhar([
    ['upperleg01.L', 0.1, -1, 0.12], ['upperleg02.L', 0.1, -1, 0.12], ['lowerleg01.L', 0.05, -1, -0.1], ['lowerleg02.L', 0.05, -1, -0.1],
    ['foot.L', 0.08, -0.5, 1],
  ]),
  ...curvas([[0.75, 1], [0.6, 1], [0.45, 1], [0.32, 1], [0.22, 1], [-0.55, 1], [-0.7, 1], [-0.75, 1]]),
  // mão esquerda dele no encosto da cadeira, a direita caída perto do ombro do Pablo
  ['clavicle.L', 1, 0, 0.2], ['upperarm01.L', 0.15, -0.6, 0.8], ['upperarm02.L', 0.15, -0.6, 0.8], ['lowerarm01.L', -0.15, -0.9, 0.35], ['lowerarm02.L', -0.15, -0.9, 0.35],
  ['wrist.L', -0.1, -1, 0.1],
  ['clavicle.R', -1, 0, 0.2], ['upperarm01.R', -0.35, -0.55, 0.75], ['upperarm02.R', -0.35, -0.55, 0.75], ['lowerarm01.R', 0.1, -0.85, 0.5], ['lowerarm02.R', 0.1, -0.85, 0.5],
  ['wrist.R', 0.05, -1, 0.2],
];

const POSE_SUSTO: Pose = [
  ...espelhar([
    ['upperleg01.L', 0.2, -0.85, 0.5], ['upperleg02.L', 0.2, -0.85, 0.5], ['lowerleg01.L', 0.05, -1, -0.2], ['lowerleg02.L', 0.05, -1, -0.2],
    ['foot.L', 0.1, -0.5, 1],
    ['clavicle.L', 1, 0.25, 0.2],
    ['upperarm01.L', 0.6, 0.35, 0.75], ['upperarm02.L', 0.6, 0.35, 0.75], ['lowerarm01.L', 0.25, 0.3, 1], ['lowerarm02.L', 0.25, 0.3, 1],
    ['wrist.L', 0.1, 0.2, 1],
  ]),
  ...curvas([[0.7, 1], [0.6, 1], [0.5, 1], [0.4, 1], [0.35, 1], [0.15, 1], [0.05, 1], [0, 1]]),
];

const SUSSURROS = ['b_olha', 'b_gostavam', 'b_descansa', 'b_cadeira', 'b_atuando', 'b_lembra'];
export const TEXTOS_BENNET: Record<string, string> = {
  b_olha: 'olha pra mim. só uma vez.', b_gostavam: 'eles gostavam mais de mim.', b_descansa: 'descansa. eu termino a live.',
  b_cadeira: 'a cadeira é minha, pablo.', b_atuando: 'você não sabe mais quando tá atuando.', b_lembra: 'lembra de mim?',
  b_boa_noite: 'boa noite, chat. sentiram saudade?',
};

export class Bennet {
  fase: FaseBennet = 'ausente';
  tipo: TipoAviso = 'canto';
  tFase = 0;
  private respiracao: Som | null = null;
  private drone: Som | null = null;
  private r = new Aleatorio(7);
  private tremida = 0;
  private proxTremida = 1;
  private vTmp = new THREE.Vector3();
  private vTmp2 = new THREE.Vector3();
  private cimaInclinado = new THREE.Vector3();
  // posição/rumo atuais
  private base = new THREE.Vector3();
  private rumo = 0;
  private poseAtual: Pose = POSE_CANTO;
  private alvoOlhar = new THREE.Vector3();
  private inclinacao = 0.35;
  queixo = 0;
  proxSussurro = 0;
  ultimoSussurro = '';
  // âncora: põe o meio do rosto num ponto do mundo (usada nos sustos), com peso 0..1
  ancora: THREE.Vector3 | null = null;
  pesoAncora = 1;
  agito = 0; // tremedeira violenta da cabeça (jumpscare)
  // susto com o jogador ainda no controle: a cara fica colada na câmera, a tantos metros, para onde ela for
  colado: { camera: THREE.Camera; dist: number } | null = null;
  // luz fraca e fria na frente dele (o reflexo do monitor no quarto): deixa ver a silhueta e o sorriso
  luz = new THREE.PointLight(0x9aa8c8, 0, 2.4, 2);
  private luzAlvo = 0;

  constructor(public h: Humano, private audio: MotorAudio) {
    h.raiz.parent?.add(this.luz);
    h.raiz.visible = false;
    h.piscar = false;
  }

  get visivel(): boolean { return this.h.raiz.visible; }

  bocaMundo(alvo = new THREE.Vector3()): THREE.Vector3 {
    this.h.posOsso('head', alvo);
    alvo.x += Math.sin(this.rumo) * 0.08;
    alvo.z += Math.cos(this.rumo) * 0.08;
    return alvo;
  }

  // some da vista, sem mexer no resto (as aparições que piscam)
  apagar(): void { this.h.raiz.visible = false; this.luz.intensity = 0; this.colado = null; }

  sumir(): void {
    this.apagar();
    this.luzAlvo = 0;
    this.fase = 'ausente';
    this.tFase = 0;
    this.respiracao?.parar(0.8);
    this.respiracao = null;
    this.drone?.parar(1.5);
    this.drone = null;
    this.queixo = 0;
  }

  // ---------- encenação ----------
  private mostrar(pose: Pose, inclinacao: number, luz = 0): void {
    this.luzAlvo = luz;
    this.poseAtual = pose;
    this.inclinacao = inclinacao;
    this.ancora = null;
    this.pesoAncora = 1;
    this.agito = 0;
    this.colado = null;
    this.h.raiz.visible = true;
  }

  // de pé em qualquer lugar da casa, virado para "para" (e agachado, se for alguém sentado)
  mostrarEm(x: number, z: number, para: THREE.Vector3): void {
    this.base.set(x, 0, z);
    this.rumo = Math.atan2(para.x - x, para.z - z);
    this.mostrar(para.y < 1.3 ? POSE_AGACHADO : POSE_CANTO, 0.5, 0.9);
  }

  // a luz do rosto já no ponto (ela costuma subir devagar)
  acender(): void { this.luz.intensity = this.luzAlvo; }

  mostrarJanela(): void {
    this.tipo = 'janela';
    this.base.set((JANELA.x0 + JANELA.x1) / 2 + 0.05, 0, SALA.z1 + 0.62);
    this.rumo = Math.PI; // olhando para dentro (norte)
    this.mostrar(POSE_JANELA, 0.45, 0.25);
  }

  mostrarCanto(): void {
    this.tipo = 'canto';
    this.base.set(CANTO_BENNET.x, 0, CANTO_BENNET.z);
    this.rumo = Math.atan2(CADEIRA_POS.x - CANTO_BENNET.x, CADEIRA_POS.z - CANTO_BENNET.z);
    this.mostrar(POSE_CANTO, 0.55, 0.9);
  }

  // na frente da cadeira (que foi virada para ele), agarrando os braços dela
  mostrarPuxando(cadeiraYaw: number, dist = 1.32): void {
    const fx = -Math.sin(cadeiraYaw), fz = -Math.cos(cadeiraYaw);
    this.base.set(CADEIRA_POS.x + fx * dist, 0, CADEIRA_POS.z + fz * dist);
    this.rumo = Math.atan2(-fx, -fz);
    this.mostrar(POSE_PUXAR, 0.25, 0.45);
  }

  // atrás da cadeira, debruçado sobre o ombro direito do Pablo (aparece na webcam)
  mostrarAtras(): void {
    this.base.set(CADEIRA_POS.x + 0.3, 0, CADEIRA_POS.z + 1.0);
    this.rumo = Math.PI;
    this.mostrar(POSE_ATRAS, 0.6, 0.55);
    this.ancora = new THREE.Vector3(CADEIRA_POS.x + 0.36, 1.4, CADEIRA_POS.z + 0.14);
  }

  // luz no rosto dele (nos finais)
  realcar(v: number): void { this.luzAlvo = v; }

  // final normal: na gravação, debruçado ao lado da cabeça do Pablo, com o rosto iluminado pela tela
  mostrarNaGravacao(): void {
    this.mostrarAtras();
    this.ancora = new THREE.Vector3(CADEIRA_POS.x + 0.5, 1.37, CADEIRA_POS.z + 0.1);
    this.luzAlvo = 1.8;
  }

  // jumpscare: a cara dele colada na câmera, a "dist" metros
  mostrarSusto(camera: THREE.Camera, dist: number): void {
    const f = camera.getWorldDirection(this.vTmp);
    const fh = this.vTmp2.set(f.x, 0, f.z).normalize();
    this.base.set(camera.position.x + fh.x * (dist + 0.5), 0, camera.position.z + fh.z * (dist + 0.5));
    this.rumo = Math.atan2(-fh.x, -fh.z);
    this.mostrar(POSE_SUSTO, 0.15, 0.7);
    this.ancora = camera.position.clone().addScaledVector(f, dist).add(new THREE.Vector3(0, 0.03, 0));
    this.agito = 1;
  }

  olharPara(p: THREE.Vector3): void { this.alvoOlhar.copy(p); }

  // ---------- sons ----------
  comecarRespiracao(vol = 0.9): void {
    if (this.respiracao) return;
    this.respiracao = this.audio.tocar('respiracao', { pos: this.bocaMundo(), loop: true, volume: vol, distRef: 0.35, bus: 'efeitos' });
  }

  pararRespiracao(fade = 2): void { this.respiracao?.parar(fade); this.respiracao = null; }

  comecarDrone(): void {
    if (this.drone) return;
    this.drone = this.audio.tocar('drone', { loop: true, volume: 0.0, bus: 'ambiente' });
    this.drone?.ganho.gain.setTargetAtTime(0.55, this.audio.ctx.currentTime, 1.2);
  }

  sussurrar(): string {
    let s = this.r.um(SUSSURROS);
    for (let i = 0; i < 4 && s === this.ultimoSussurro; i++) s = this.r.um(SUSSURROS);
    this.ultimoSussurro = s;
    this.audio.tocar(s, { pos: this.bocaMundo(), volume: 1.0, distRef: 0.3, bus: 'vozes' });
    return s;
  }

  // ---------- pose a cada quadro ----------
  atualizar(dt: number, tempo: number): void {
    const cola = this.colado;
    if (cola) { this.mostrarSusto(cola.camera, cola.dist); this.olharPara(cola.camera.position); this.colado = cola; }
    if (!this.h.raiz.visible) return;
    this.tFase += dt;
    const h = this.h;
    h.raiz.scale.setScalar(ESCALA_BENNET);
    h.raiz.rotation.set(0, this.rumo, 0);
    h.raiz.position.copy(this.base);
    h.resetarPose();
    for (const [n, x, y, z] of this.poseAtual) h.apontar(n, x, y, z);
    // respiração lenta e balanço
    const resp = Math.sin(tempo * 1.3) * 0.025;
    h.girar('spine02', new THREE.Vector3(1, 0, 0), resp);
    h.girar('spine04', new THREE.Vector3(0, 0, 1), Math.sin(tempo * 0.7) * 0.02);
    // dedos compridos meio curvados
    for (const lado of ['L', 'R']) {
      for (let d = 2; d <= 5; d++) for (let s = 1; s <= 3; s++) h.dobrar(`finger${d}-${s}.${lado}`, 0.28 + s * 0.06);
      h.dobrar(`finger1-2.${lado}`, 0.2);
    }
    // pés no chão
    h.raiz.updateMatrixWorld(true);
    const pe = Math.min(h.posOsso('foot.L', this.vTmp2).y, h.posOsso('foot.R', this.vTmp).y);
    h.raiz.position.y += this.base.y + ALTURA_TORNOZELO * ESCALA_BENNET - pe;
    h.raiz.updateMatrixWorld(true);
    // âncora da cabeça (sustos): desloca o corpo todo para a cabeça cair no ponto
    // cabeça: encara o alvo com a cabeça torta, com trancos de vez em quando
    this.proxTremida -= dt;
    if (this.proxTremida <= 0) { this.tremida = 0.12; this.proxTremida = this.r.entre(1.2, 3.5); }
    let torto = this.inclinacao + Math.sin(tempo * 63) * 0.22 * this.agito;
    if (this.tremida > 0) { this.tremida -= dt; torto += Math.sin(tempo * 80) * 0.18; }
    const fr = this.vTmp.set(Math.sin(this.rumo), 0, Math.cos(this.rumo));
    this.cimaInclinado.set(0, 1, 0).applyAxisAngle(fr, torto);
    if (this.ancora && this.pesoAncora > 0) {
      const p = this.vTmp2.copy(this.ancora), a = 0.025 * this.agito;
      p.x += (Math.random() - 0.5) * a; p.y += (Math.random() - 0.5) * a; p.z += (Math.random() - 0.5) * a;
      h.levarRosto(p, this.alvoOlhar, this.cimaInclinado, this.pesoAncora);
    } else h.encararPonto(this.alvoOlhar, this.cimaInclinado);
    h.dobrar('jaw', -0.25 + this.queixo * 0.5); // parado, só o sorriso; no bote, escancara
    // no bote, de boca escancarada, a língua sai e balança
    h.lingua += ((this.queixo > 0.45 ? 1 : 0) - h.lingua) * Math.min(1, dt * 7);
    h.moverLingua(dt, 0.25);
    if (this.respiracao) this.respiracao.mover(this.bocaMundo(this.vTmp2));
    // luz de preenchimento na frente do rosto
    const cab = h.posOsso('head', this.vTmp2);
    this.luz.position.set(cab.x + Math.sin(this.rumo) * 0.9, cab.y - 0.25, cab.z + Math.cos(this.rumo) * 0.9);
    this.luz.intensity += (this.luzAlvo * (0.85 + 0.15 * Math.sin(tempo * 9.1)) - this.luz.intensity) * Math.min(1, dt * 4);
  }
}
