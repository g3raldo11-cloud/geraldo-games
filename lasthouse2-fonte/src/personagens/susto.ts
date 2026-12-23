import * as THREE from 'three';
import type { Humano } from './humano';

// Jumpscare: depois de posar o corpo, desloca a raiz para a cabeça ficar colada na frente da câmera,
// tremendo, virada para o jogador e de boca aberta. t = segundos desde o começo do susto.
const vA = new THREE.Vector3();
const vB = new THREE.Vector3();
const vC = new THREE.Vector3();

export function raizNaFrente(h: Humano, cam: THREE.Camera, dist: number, chao = 0): number {
  const f = cam.getWorldDirection(vA);
  const fh = vB.set(f.x, 0, f.z).normalize();
  h.raiz.position.set(cam.position.x + fh.x * (dist + 0.35), chao, cam.position.z + fh.z * (dist + 0.35));
  const rumo = Math.atan2(-fh.x, -fh.z);
  h.raiz.rotation.set(0, rumo, 0);
  return rumo;
}

export function colarNaCamera(h: Humano, cam: THREE.Camera, dist: number, t: number, tempo: number, boca = 0.55, tremor = 0.03): void {
  const f = cam.getWorldDirection(vA);
  const alvo = vB.copy(cam.position).addScaledVector(f, dist).add(vC.set(0, -0.08, 0));
  const cab = h.posOsso('head', vC);
  const d = alvo.sub(cab);
  const k = tremor * (1 - Math.min(1, t / 1.3));
  d.x += (Math.random() - 0.5) * k; d.y += (Math.random() - 0.5) * k; d.z += (Math.random() - 0.5) * k;
  h.raiz.position.add(d);
  h.raiz.updateMatrixWorld(true);
  h.encararPonto(cam.position, new THREE.Vector3(Math.sin(tempo * 60) * 0.25, 1, 0).normalize());
  h.dobrar('jaw', boca + Math.sin(tempo * 45) * 0.08);
}

// pés no chão: sobe ou desce a raiz até o pé mais baixo encostar no chão
export function pesNoChao(h: Humano, chao: number, tornozelo: number): void {
  h.raiz.updateMatrixWorld(true);
  const pe = Math.min(h.posOsso('foot.L', vA).y, h.posOsso('foot.R', vB).y);
  h.raiz.position.y += chao + tornozelo - pe;
  h.raiz.updateMatrixWorld(true);
}

// corpo deitado ou encolhido: o ponto mais baixo do corpo fica a "folga" do chão, centrado em (x, z)
const OSSOS_CORPO = ['head', 'spine05', 'spine03', 'spine01', 'upperleg02.L', 'upperleg02.R', 'lowerleg01.L', 'lowerleg01.R',
  'foot.L', 'foot.R', 'upperarm02.L', 'upperarm02.R', 'lowerarm02.L', 'lowerarm02.R'];
export function corpoNoChao(h: Humano, x: number, z: number, chao: number, folga: number): void {
  h.raiz.updateMatrixWorld(true);
  let minY = Infinity, cx = 0, cz = 0;
  for (const n of OSSOS_CORPO) {
    const p = h.posOsso(n, vA);
    minY = Math.min(minY, p.y);
    cx += p.x; cz += p.z;
  }
  cx /= OSSOS_CORPO.length; cz /= OSSOS_CORPO.length;
  h.raiz.position.x += x - cx;
  h.raiz.position.z += z - cz;
  h.raiz.position.y += chao + folga - minY;
  h.raiz.updateMatrixWorld(true);
}
