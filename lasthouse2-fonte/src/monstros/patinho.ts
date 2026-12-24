import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { Humano } from '../personagens/humano';
import { amortecerAngulo } from '../util';

// O patinho de borracha em cima da mesa: é a cara do ripduck_clips, com um olho de câmera. Ele nunca se mexe
// enquanto alguém olha. Quando ninguém olha, muda de lugar ou vira para o que está vindo.

const LUGARES: [number, number, number][] = [[0.36, -1.0, -0.5], [-1.14, -0.94, 0.75], [0.02, -1.36, -0.2], [0.42, -1.4, -0.6], [-0.86, -1.42, 0.35]]; // x, z, para onde olha
const MESA = 0.787, ESCALA = 0.17;

export class Patinho {
  h = new Humano({ camada: 0 });
  raiz = this.h.raiz;
  aliado = false;
  perigo: THREE.Vector3 | null = null; // de onde vem o próximo susto (só quando ele é aliado)
  private lugar = 0;
  private aperto = 0;
  private rumo = LUGARES[0][2];
  private parado = 0;
  private proximo = 40;
  private cone = new THREE.Frustum();
  private m4 = new THREE.Matrix4();
  private esfera = new THREE.Sphere(new THREE.Vector3(), 0.08);

  constructor() {
    this.raiz.scale.setScalar(ESCALA);
    this.por(0);
  }

  receber(g: GLTF): void { this.h.receber(g); }

  // apertaram o patinho: ele amassa e volta
  apertar(): void { this.aperto = 1; }

  private por(n: number): void {
    this.lugar = n;
    const [x, z, r] = LUGARES[n];
    this.raiz.position.set(x, MESA - 0.018 * ESCALA, z);
    this.rumo = r;
    this.raiz.rotation.y = r;
  }

  reiniciar(): void { this.aliado = false; this.perigo = null; this.proximo = 40; this.por(0); }

  // devolve true quando ele acabou de trocar de lugar
  atualizar(dt: number, cam: THREE.PerspectiveCamera, visivel: boolean): boolean {
    this.raiz.visible = visivel;
    if (!visivel) return false;
    if (this.aperto > 0) {
      this.aperto = Math.max(0, this.aperto - dt * 2.6);
      const k = Math.sin(this.aperto * Math.PI);
      this.raiz.scale.set(ESCALA * (1 + k * 0.16), ESCALA * (1 - k * 0.34), ESCALA * (1 + k * 0.16));
    }
    this.proximo -= dt;
    this.esfera.center.copy(this.raiz.position); this.esfera.center.y += 0.05;
    this.cone.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const visto = this.cone.intersectsSphere(this.esfera);
    this.parado = visto ? 0 : this.parado + dt;
    if (this.parado < 0.6) return false;
    if (this.aliado && this.perigo) {
      const a = Math.atan2(this.perigo.x - this.raiz.position.x, this.perigo.z - this.raiz.position.z);
      this.raiz.rotation.y = this.rumo = amortecerAngulo(this.rumo, a, 20, dt);
      return false;
    }
    if (this.proximo > 0) return false;
    this.proximo = 50 + Math.random() * 70;
    this.por((this.lugar + 1 + Math.floor(Math.random() * (LUGARES.length - 1))) % LUGARES.length);
    return true;
  }
}
