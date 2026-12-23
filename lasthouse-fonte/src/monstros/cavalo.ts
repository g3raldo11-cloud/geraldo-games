import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';

// CAVALO: só a cabeça (feita a partir do modelo 3D do usuário), molhada, saindo da privada.
// Ele não tem explicação. A raiz fica com o focinho para +Z: lookAt() aponta o focinho.

export type ModoCavalo = 'oculto' | 'privada' | 'susto';

export class Cavalo {
  raiz = new THREE.Group();
  modo: ModoCavalo = 'oculto';
  // 0 = escondido dentro do vaso, 1 = cabeça e pescoço para fora
  subida = 0;
  // empurrão do jogador (afunda e treme) e quanto ele se debate
  empurrao = 0;
  agitacao = 0;
  private boca = new THREE.Vector3();
  private olhar = new THREE.Vector3();
  private rosto = new THREE.Vector3(); // ponto entre os olhos, no espaço da raiz
  private altura = 0.85;
  private tempo = 0;
  private v = new THREE.Vector3();
  private q = new THREE.Quaternion();

  constructor() { this.raiz.visible = false; }

  receber(gltf: GLTF): void {
    const corpo = gltf.scene;
    // o modelo vem com o focinho para -Z: meia volta
    corpo.rotation.y = Math.PI;
    this.raiz.add(corpo);
    corpo.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      m.frustumCulled = false;
      const mat = m.material as THREE.MeshStandardMaterial;
      // pelo encharcado: mais escuro e brilhante
      mat.color.setRGB(0.62, 0.56, 0.52);
      mat.roughness = 0.3;
      mat.metalness = 0;
      mat.envMapIntensity = 0.7;
      mat.side = THREE.DoubleSide;
    });
    // medido com ele na origem, onde quer que o jogo já o tenha posto
    const p = this.raiz.position.clone(), q = this.raiz.quaternion.clone();
    this.raiz.position.set(0, 0, 0);
    this.raiz.quaternion.identity();
    this.raiz.updateMatrixWorld(true);
    const caixa = new THREE.Box3().setFromObject(corpo);
    this.raiz.position.copy(p);
    this.raiz.quaternion.copy(q);
    this.altura = caixa.max.y - caixa.min.y;
    // olhos: perto do alto da cabeça, um terço do caminho da nuca até o focinho
    this.rosto.set(0, caixa.min.y + this.altura * 0.87, caixa.max.z - 0.41);
  }

  naPrivada(boca: THREE.Vector3): void {
    this.modo = 'privada';
    this.boca.copy(boca);
    this.subida = 0;
    this.empurrao = 0;
    this.agitacao = 0;
  }

  // vira o focinho para alguém (a câmera do jogador)
  encarar(p: THREE.Vector3): void { this.olhar.copy(p); }

  atualizar(dt: number): void {
    this.tempo += dt;
    if (this.modo !== 'privada') return;
    const s = Math.max(0, this.subida - this.empurrao * 0.35);
    this.raiz.visible = s > 0.01;
    if (!this.raiz.visible) return;
    const t = this.tempo;
    const a = this.agitacao;
    // a base do pescoço fica dentro do vaso; em cima só aparece da nuca para cima
    this.raiz.position.set(
      this.boca.x + Math.sin(t * 23) * 0.012 * a,
      this.boca.y - 0.6 + s * 0.5 + Math.sin(t * 31) * 0.01 * a,
      this.boca.z + Math.sin(t * 17 + 1) * 0.01 * a,
    );
    const yaw = Math.atan2(this.olhar.x - this.raiz.position.x, this.olhar.z - this.raiz.position.z);
    // o pescoço sobe do vaso inclinado para a frente; a cabeça aponta para quem está olhando
    this.raiz.scale.setScalar(0.85);
    this.raiz.rotation.set(0.04 + 0.12 * s + Math.sin(t * 9) * 0.06 * a, yaw + Math.sin(t * 13) * 0.08 * a, Math.sin(t * 11) * 0.07 * a, 'YXZ');
  }

  // susto: a cabeça avança até a câmera, de frente
  mostrarSusto(cam: THREE.Camera, dist: number, t: number): void {
    this.modo = 'susto';
    this.raiz.visible = true;
    cam.getWorldDirection(this.v);
    // a cabeça é grande: para no dobro da distância de um rosto humano
    this.raiz.scale.setScalar(1);
    const alvo = cam.position.clone().addScaledVector(this.v, dist * 1.15 + 0.12);
    // a raiz olha para a câmera; o rosto (entre os olhos) fica no centro da tela
    this.raiz.position.copy(alvo);
    this.raiz.lookAt(cam.position);
    this.raiz.rotateX(0.5);
    this.raiz.updateMatrixWorld(true);
    const r = this.rosto.clone().applyQuaternion(this.raiz.getWorldQuaternion(this.q));
    this.raiz.position.sub(r);
    const tremor = 0.012 * (1 - Math.min(1, t / 1.3));
    this.raiz.position.x += (Math.random() - 0.5) * tremor;
    this.raiz.position.y += (Math.random() - 0.5) * tremor;
  }

  sumir(): void {
    this.modo = 'oculto';
    this.raiz.visible = false;
    this.subida = 0;
  }
}
