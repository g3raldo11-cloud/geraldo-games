import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { Humano } from '../personagens/humano';
import { lerp, suave } from '../util';

// CAVALO: só a cabeça e o pescoço, encharcados, saindo da privada. Ele não tem explicação.
// Sobe de focinho para cima e, com o pescoço para fora, baixa a cabeça e encara quem está na frente.

export type ModoCavalo = 'oculto' | 'privada' | 'susto';

const FUNDO = 0.13; // quanto a água fica abaixo da borda do vaso

export class Cavalo {
  h = new Humano({ camada: 0 });
  raiz = this.h.raiz;
  modo: ModoCavalo = 'oculto';
  // 0 = escondido dentro do vaso, 1 = cabeça e pescoço para fora
  subida = 0;
  // empurrão do jogador (afunda e treme) e quanto ele se debate
  empurrao = 0;
  agitacao = 0;
  private boca = new THREE.Vector3();
  private olhar = new THREE.Vector3();
  private tempo = 0;
  private v = new THREE.Vector3();
  private v2 = new THREE.Vector3();
  // o que está debaixo da água não aparece (e não atravessa a louça)
  private agua = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1000);

  constructor() { this.raiz.visible = false; }

  receber(gltf: GLTF): void {
    this.h.receber(gltf);
    for (const m of this.h.malhas) for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      mat.clippingPlanes = [this.agua];
      if (m.name.startsWith('esculpido')) (mat as THREE.MeshStandardMaterial).roughness = 0.72; // pelo encharcado
    }
  }

  naPrivada(boca: THREE.Vector3): void {
    this.modo = 'privada';
    this.boca.copy(boca);
    this.agua.constant = -(boca.y - FUNDO);
    this.subida = 0;
    this.empurrao = 0;
    this.agitacao = 0;
  }

  // vira o focinho para alguém (a câmera do jogador)
  encarar(p: THREE.Vector3): void { this.olhar.copy(p); }

  // boca, orelhas e língua: o bicho nunca fica parado
  private rosto(boca: number, orelhas: number, forca: number): void {
    const h = this.h, t = this.tempo;
    h.dobrar('jaw', boca);
    h.dobrar('ear.L', orelhas + Math.sin(t * 5.3) * 0.08 + Math.sin(t * 31) * 0.1 * forca);
    h.dobrar('ear.R', orelhas + Math.sin(t * 4.1 + 2) * 0.08 + Math.sin(t * 27) * 0.1 * forca);
    const l = Math.sin(t * 9) * 0.12 + Math.sin(t * 23) * 0.2 * forca;
    h.dobrar('lingua01', l);
    h.dobrar('lingua02', l * 1.3);
  }

  atualizar(dt: number): void {
    this.tempo += dt;
    if (this.modo !== 'privada') return;
    const s = Math.max(0, this.subida - this.empurrao * 0.35);
    this.raiz.visible = s > 0.01;
    if (!this.raiz.visible) return;
    const h = this.h, t = this.tempo, a = this.agitacao, r = this.raiz;
    const yaw = Math.atan2(this.olhar.x - this.boca.x, this.olhar.z - this.boca.z);
    r.scale.setScalar(0.86);
    r.position.set(
      this.boca.x + Math.sin(t * 23) * 0.012 * a,
      this.boca.y + lerp(-1.0, -0.24, suave(0, 1, s)) + Math.sin(t * 31) * 0.01 * a,
      this.boca.z + Math.sin(t * 17 + 1) * 0.01 * a,
    );
    r.rotation.set(0.05 * s + Math.sin(t * 9) * 0.05 * a, yaw + Math.sin(t * 13) * 0.08 * a, Math.sin(t * 11) * 0.06 * a, 'YXZ');
    h.resetarPose();
    const baixa = suave(0.35, 0.9, s);
    for (const n of ['neck02', 'neck03']) h.dobrar(n, 0.1 * baixa + Math.sin(t * 7.3) * 0.05 * a);
    // a cara acompanha a altura de quem olha: de pé na frente do vaso, o jogador vê os olhos e a boca, não a nuca
    const sobe = Math.atan2(this.olhar.y - this.boca.y - 0.36, Math.hypot(this.olhar.x - this.boca.x, this.olhar.z - this.boca.z));
    h.dobrar('head', lerp(-1.95, -0.5 - Math.min(1.1, Math.max(0.1, sobe)), baixa) + Math.sin(t * 6.1) * 0.05 * a);
    this.rosto(0.04 + 0.34 * a * Math.abs(Math.sin(t * 8)), -0.15 - 0.4 * a, a);
    h.atualizarRosto(0);
  }

  // susto: a cabeça avança até a câmera, de frente, relinchando
  mostrarSusto(cam: THREE.Camera, dist: number, t: number): void {
    const h = this.h, r = this.raiz;
    this.modo = 'susto';
    this.agua.constant = 1000;
    r.visible = true;
    r.scale.setScalar(1);
    r.position.copy(cam.position);
    const f = cam.getWorldDirection(this.v);
    // de focinho para você, um pouco de lado: aparecem os olhos, as ventas e a boca escancarada
    r.rotation.set(0.24, Math.atan2(-f.x, -f.z) - 0.14 + Math.sin(t * 19) * 0.03, Math.sin(t * 23) * 0.04, 'YXZ');
    h.resetarPose();
    h.dobrar('head', -0.42);
    this.rosto(0.36 + Math.sin(t * 41) * 0.08, -0.5, 1);
    r.updateMatrixWorld(true);
    // o meio da cara (entre os olhos e a boca) fica no centro da tela
    const meio = r.localToWorld(this.v2.set(0, 0.44, 0.2));
    r.position.add(cam.position).sub(meio).addScaledVector(f, dist + 0.24);
    const tremor = 0.012 * (1 - Math.min(1, t / 1.3));
    r.position.x += (Math.random() - 0.5) * tremor;
    r.position.y += (Math.random() - 0.5) * tremor;
  }

  sumir(): void {
    this.modo = 'oculto';
    this.raiz.visible = false;
    this.subida = 0;
  }
}
