import * as THREE from 'three';
import { WEBCAM_POS, type PresetQualidade } from '../config';

// Webcam em cima do monitor: filma o Pablo e o quarto atrás dele.
// Renderiza a cena (camadas 0 = mundo e 1 = Pablo) numa textura que aparece na tela da live.

export class Webcam {
  camera: THREE.PerspectiveCamera;
  rt: THREE.WebGLRenderTarget;
  private acum = 0;
  private intervalo: number;
  quadros = 0;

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

  render(renderer: THREE.WebGLRenderer, cena: THREE.Scene, dt: number, forcar = false): void {
    this.acum += dt;
    if (!forcar && this.acum < this.intervalo) return;
    this.acum = forcar ? 0 : this.acum % this.intervalo;
    const anterior = renderer.getRenderTarget();
    renderer.setRenderTarget(this.rt);
    renderer.render(cena, this.camera);
    renderer.setRenderTarget(anterior);
    this.quadros++;
  }
}
