import * as THREE from 'three';
import { Humano, POSE_SENTADO, aplicarPose, type Pose } from '../personagens/humano';
import { CADEIRA_POS, TELA } from '../config';
import type { Jogador } from './jogador';
import { clamp, suave } from '../util';

// O corpo do Pablo (só a webcam vê; a câmera do jogador fica nos olhos dele).
// Segue o jogador: sentado, no PC, andando, tomando o remédio e o final "possuído".

export type EstadoPablo = 'normal' | 'remedio' | 'puxado' | 'possuido';

const POSE_PC: Pose = [
  ['spine05', 0, 1, -0.02], ['spine04', 0, 1, 0.08], ['spine03', 0, 1, 0.18], ['spine02', 0, 1, 0.26], ['spine01', 0, 1, 0.3],
  ['neck01', 0, 1, 0.28], ['neck02', 0, 1, 0.2], ['neck03', 0, 1, 0.12], ['head', 0, 1, 0.05],
  ['upperarm01.L', 0.3, -0.7, 0.6], ['upperarm02.L', 0.3, -0.7, 0.6], ['lowerarm01.L', -0.05, -0.12, 1], ['lowerarm02.L', -0.05, -0.12, 1],
  ['wrist.L', -0.1, -0.25, 1],
  ['upperarm01.R', -0.25, -0.72, 0.62], ['upperarm02.R', -0.25, -0.72, 0.62], ['lowerarm01.R', -0.12, -0.1, 1], ['lowerarm02.R', -0.12, -0.1, 1],
  ['wrist.R', -0.05, -0.25, 1],
];

const POSE_PUXADO: Pose = [
  ['spine05', 0, 1, -0.15], ['spine04', 0, 1, -0.15], ['spine03', 0, 1, -0.12], ['spine02', 0, 1, -0.1], ['spine01', 0, 1, -0.05],
  ['upperarm01.L', 0.55, -0.2, 0.6], ['upperarm02.L', 0.55, -0.2, 0.6], ['lowerarm01.L', -0.3, 0.75, 0.6], ['lowerarm02.L', -0.3, 0.75, 0.6],
  ['upperarm01.R', -0.55, -0.2, 0.6], ['upperarm02.R', -0.55, -0.2, 0.6], ['lowerarm01.R', 0.3, 0.75, 0.6], ['lowerarm02.R', 0.3, 0.75, 0.6],
];

export class Pablo {
  estado: EstadoPablo = 'normal';
  private tEstado = 0;
  private vQuadril = new THREE.Vector3();
  private vOlhar = new THREE.Vector3();
  nivelVoz = 0;
  medo = 0;
  sorriso = 0;
  cabecaBaixa = 0;
  viraNaLive = 0; // na live adiantada ele olha para trás antes de o jogador olhar

  constructor(public h: Humano) {
    // a luz do monitor vem de frente e entra na boca dele: sem a sombra do lábio dá para ver a língua na webcam
    h.quandoPronto(() => { for (const m of h.malhas) if (m.name.startsWith('boca')) m.receiveShadow = false; });
    h.expressao({ browInnerUp: 0.12, mouthFrownLeft: 0.1, mouthFrownRight: 0.1 }, true);
  }

  definir(e: EstadoPablo): void { this.estado = e; this.tEstado = 0; }

  atualizar(dt: number, j: Jogador, tempo: number): void {
    const h = this.h;
    this.tEstado += dt;
    h.resetarPose();
    const sentado = j.modo !== 'em_pe';
    if (sentado) {
      // quadril no assento, virado para onde a cadeira aponta
      const cy = j.cadeiraYaw;
      const lz = 0.07;
      this.vQuadril.set(CADEIRA_POS.x + lz * Math.sin(cy), 0.6, CADEIRA_POS.z + lz * Math.cos(cy));
      h.raiz.rotation.y = cy + Math.PI;
      h.raiz.position.set(0, 0, 0);
      h.raiz.updateMatrixWorld(true);
      const quadril = h.posOsso('root');
      h.raiz.position.copy(this.vQuadril).sub(quadril);
      h.resetarPose();
      if (this.estado === 'puxado') aplicarPose(h, POSE_SENTADO), aplicarPose(h, POSE_PUXADO);
      else if (j.modo === 'pc' || this.estado === 'possuido') aplicarPose(h, POSE_SENTADO), aplicarPose(h, POSE_PC);
      else aplicarPose(h, POSE_SENTADO);
    } else {
      // em pé andando
      h.raiz.rotation.y = j.yawEmPe + Math.PI;
      const v = clamp(j.velocidade / 1.25, 0, 1.6);
      const f = j.passoFase * Math.PI * 2;
      h.raiz.position.set(0, 0, 0);
      h.raiz.updateMatrixWorld(true);
      const quadril = h.posOsso('root');
      this.vQuadril.set(j.pos.x, 1.0 - Math.abs(Math.sin(f)) * 0.025 * v, j.pos.z);
      h.raiz.position.copy(this.vQuadril).sub(quadril);
      h.resetarPose();
      const pose: Pose = [];
      for (const [lado, sx, ph] of [['L', 1, 0], ['R', -1, Math.PI]] as const) {
        const s = Math.sin(f + ph) * 0.42 * v;
        const dobra = Math.max(0, Math.cos(f + ph)) * 0.75 * v;
        pose.push([`upperleg01.${lado}`, 0.04 * sx, -1, s], [`upperleg02.${lado}`, 0.04 * sx, -1, s]);
        pose.push([`lowerleg01.${lado}`, 0.02 * sx, -1, s - dobra], [`lowerleg02.${lado}`, 0.02 * sx, -1, s - dobra]);
        pose.push([`foot.${lado}`, 0.05 * sx, -0.45, 1]);
        const b = -Math.sin(f + ph) * 0.3 * v;
        pose.push([`upperarm01.${lado}`, 0.16 * sx, -1, b], [`upperarm02.${lado}`, 0.16 * sx, -1, b]);
        pose.push([`lowerarm01.${lado}`, 0.06 * sx, -1, b + 0.2], [`lowerarm02.${lado}`, 0.06 * sx, -1, b + 0.2]);
      }
      pose.push(['spine05', 0, 1, 0.02], ['spine03', 0, 1, 0.04], ['spine01', 0, 1, 0.05 + v * 0.05]);
      aplicarPose(h, pose);
    }
    // remédio: mão direita vai ao frasco e depois à boca
    if (this.estado === 'remedio') {
      const t = this.tEstado;
      if (t < 0.45) h.apontar('upperarm01.R', -0.4, -0.45, 0.8), h.apontar('lowerarm01.R', -0.3, -0.2, 1), h.apontar('lowerarm02.R', -0.3, -0.2, 1);
      else if (t < 1.4) {
        h.apontar('upperarm01.R', -0.35, -0.6, 0.5); h.apontar('upperarm02.R', -0.35, -0.6, 0.5);
        h.apontar('lowerarm01.R', 0.55, 0.8, 0.2); h.apontar('lowerarm02.R', 0.55, 0.8, 0.2);
      }
      if (t > 3.0) this.definir('normal');
    }
    // cabeça segue o olhar do jogador
    if (this.estado === 'possuido') {
      const sobe = suave(1.2, 3.2, this.tEstado);
      const alvo = this.vOlhar.set(TELA.x, TELA.centroY + 0.25 * sobe - 0.6 * (1 - sobe), TELA.z);
      h.olharPara(alvo, 1, 1.2, 0.9, 0.18 * sobe);
      this.sorriso = suave(1.8, 3.6, this.tEstado);
    } else if (this.estado === 'remedio' && this.tEstado > 0.9 && this.tEstado < 2.1) {
      const p = j.camera.position;
      this.vOlhar.set(p.x - Math.sin(j.yawVisao), p.y + 0.8, p.z - Math.cos(j.yawVisao));
      h.olharPara(this.vOlhar, 0.8);
    } else if (this.viraNaLive > 0) {
      this.vOlhar.set(CADEIRA_POS.x - 2.4, 1.3, CADEIRA_POS.z + 1.6);
      h.olharPara(this.vOlhar, suave(0, 0.35, this.viraNaLive) * suave(0, 0.35, 2.4 - this.viraNaLive), 1.45, 0.85);
    } else {
      j.camera.getWorldDirection(this.vOlhar).multiplyScalar(3).add(j.camera.position);
      h.olharPara(this.vOlhar, 1, 1.3, 0.85);
    }
    // rosto
    const m = this.medo;
    const sr = this.sorriso;
    h.expressao({
      browInnerUp: 0.12 + m * 0.75 - sr * 0.1,
      browDownLeft: sr * 0.25, browDownRight: sr * 0.25,
      eyeWideLeft: m * 0.65 + sr * 0.35, eyeWideRight: m * 0.65 + sr * 0.35,
      mouthStretchLeft: m * 0.35, mouthStretchRight: m * 0.35,
      mouthFrownLeft: 0.1 * (1 - sr), mouthFrownRight: 0.1 * (1 - sr),
      mouthSmileLeft: sr, mouthSmileRight: sr, cheekSquintLeft: sr * 0.55, cheekSquintRight: sr * 0.55,
      mouthUpperUpLeft: sr * 0.25, mouthUpperUpRight: sr * 0.25,
      jawOpen: m * 0.08,
    });
    h.boca = this.nivelVoz;
    h.atualizarRosto(dt);
    void tempo;
  }
}
