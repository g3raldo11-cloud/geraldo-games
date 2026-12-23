import * as THREE from 'three';
import { WEBCAM_POS, TELA, type PresetQualidade } from '../config';

// Webcam em cima do monitor: filma o Pablo e o quarto atrás dele.
// Renderiza a cena (camadas 0 = mundo e 1 = Pablo) numa textura que aparece na tela da live.

export class Webcam {
  camera: THREE.PerspectiveCamera;
  rt: THREE.WebGLRenderTarget;
  private acum = 0;
  private intervalo: number;
  quadros = 0;
  private tela = new THREE.Box3(
    new THREE.Vector3(TELA.x - TELA.largura / 2, TELA.centroY - TELA.altura / 2, TELA.z - 0.01),
    new THREE.Vector3(TELA.x + TELA.largura / 2, TELA.centroY + TELA.altura / 2, TELA.z + 0.01));
  private cone = new THREE.Frustum();
  private mat = new THREE.Matrix4();
  private olho = new THREE.Vector3();

  constructor(preset: PresetQualidade) {
    this.camera = new THREE.PerspectiveCamera(50, preset.webcamW / preset.webcamH, 0.05, 80);
    this.camera.position.set(WEBCAM_POS.x, WEBCAM_POS.y, WEBCAM_POS.z + 0.02);
    this.camera.lookAt(WEBCAM_POS.x + 0.03, WEBCAM_POS.y - 0.03, WEBCAM_POS.z + 3);
    this.camera.layers.set(0);
    this.camera.layers.enable(1);
    this.rt = new THREE.WebGLRenderTarget(preset.webcamW, preset.webcamH, { type: THREE.HalfFloatType, samples: 0, depthBuffer: true });
    this.rt.texture.generateMipmaps = false;
    this.rt.texture.minFilter = THREE.LinearFilter;
    this.intervalo = 1 / preset.webcamFps;
  }

  desacelerar(): void { this.intervalo = Math.max(this.intervalo, 1 / 6); }

  // dá para ver o monitor daqui? (senão a imagem da live não precisa ser refeita)
  naVista(cam: THREE.PerspectiveCamera): boolean {
    cam.getWorldPosition(this.olho);
    if (this.olho.z < TELA.z || this.olho.distanceToSquared(this.tela.min) > 90) return false;
    this.mat.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    return this.cone.setFromProjectionMatrix(this.mat).intersectsBox(this.tela);
  }

  render(renderer: THREE.WebGLRenderer, cena: THREE.Scene, dt: number, forcar = false, olho?: THREE.PerspectiveCamera): void {
    this.acum += dt;
    if (!forcar && (this.acum < this.intervalo || (olho && !this.naVista(olho)))) return;
    this.acum = forcar ? 0 : this.acum % this.intervalo;
    const anterior = renderer.getRenderTarget();
    renderer.setRenderTarget(this.rt);
    renderer.render(cena, this.camera);
    renderer.setRenderTarget(anterior);
    this.quadros++;
  }
}
