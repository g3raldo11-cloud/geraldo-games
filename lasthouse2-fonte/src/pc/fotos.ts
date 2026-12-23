import * as THREE from 'three';

// Fotos da casa tiradas com a própria cena (para o captcha da Stef e o rosto dela nos minijogos).
// Usa a câmera do jogador e a lanterna presa nela como flash: nenhuma luz nova entra na cena
// (luz nova recompilaria todos os materiais no meio do jogo). O render vai para um alvo de
// render em linear; aqui faz o tom (ACES) e a curva sRGB, mais grão e o carimbo de data.

export interface OpcoesFoto { fov?: number; flash?: number; exposicao?: number; carimbo?: string; grao?: number }

const W0 = 300, H0 = 210;

function aces(x: number): number { return Math.min(1, Math.max(0, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14))); }
function srgb(x: number): number { return x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055; }

export class Fotografo {
  private rt: THREE.WebGLRenderTarget | null = null;

  constructor(private renderer: THREE.WebGLRenderer, private cena: THREE.Scene, private cam: THREE.PerspectiveCamera, private flash: THREE.SpotLight, private mostrarTudo: (sim: boolean) => void) {}

  tirar(pos: THREE.Vector3, alvo: THREE.Vector3, w = W0, h = H0, op: OpcoesFoto = {}): HTMLCanvasElement {
    const { renderer, cam, flash } = this;
    if (!this.rt || this.rt.width !== w || this.rt.height !== h) {
      this.rt?.dispose();
      this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, depthBuffer: true });
    }
    // guarda tudo que vai mexer
    const p0 = cam.position.clone(), q0 = cam.quaternion.clone(), fov0 = cam.fov, asp0 = cam.aspect;
    const fi = flash.intensity, fa = flash.angle, fd = flash.distance, fp = flash.penumbra;
    const rt0 = renderer.getRenderTarget();
    // a foto volta em branco e se revela sozinha quando a placa entrega os pontos: esperar por eles
    // aqui parava o jogo
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const buf = new Uint8Array(w * h * 4);
    try {
      this.mostrarTudo(true);
      cam.position.copy(pos);
      cam.lookAt(alvo);
      cam.fov = op.fov ?? 58;
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld(true);
      flash.intensity = op.flash ?? 9;
      flash.angle = 0.85;
      flash.penumbra = 0.7;
      flash.distance = 14;
      flash.updateMatrixWorld(true);
      flash.target.updateMatrixWorld(true);
      // as sombras da lanterna precisam sair do lugar novo do flash
      if (flash.castShadow) { flash.shadow.needsUpdate = true; renderer.shadowMap.needsUpdate = true; }
      renderer.setRenderTarget(this.rt);
      renderer.clear();
      renderer.render(this.cena, cam);
      renderer.readRenderTargetPixelsAsync(this.rt, 0, 0, w, h, buf).then(() => this.revelar(cv, buf, op), () => { /* fica preta */ });
    } finally {
      renderer.setRenderTarget(rt0);
      cam.position.copy(p0);
      cam.quaternion.copy(q0);
      cam.fov = fov0;
      cam.aspect = asp0;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld(true);
      this.mostrarTudo(false);
      if (flash.castShadow) flash.shadow.needsUpdate = true;
      flash.intensity = fi; flash.angle = fa; flash.distance = fd; flash.penumbra = fp;
    }
    return cv;
  }

  // linear -> tela, com cara de foto de celular com flash
  private revelar(cv: HTMLCanvasElement, b: Uint8Array, op: OpcoesFoto): void {
    const w = cv.width, h = cv.height;
    const exp = op.exposicao ?? 1.6;
    const lut = new Uint8ClampedArray(256);
    for (let i = 0; i < 256; i++) lut[i] = Math.round(srgb(aces((i / 255) * exp)) * 255);
    const c = cv.getContext('2d')!;
    const img = c.createImageData(w, h);
    const d = img.data;
    const grao = op.grao ?? 10;
    for (let y = 0; y < h; y++) {
      const src = (h - 1 - y) * w * 4; // o alvo de render vem de cabeça para baixo
      const dst = y * w * 4;
      for (let x = 0; x < w; x++) {
        const k = src + x * 4, o = dst + x * 4;
        const vx = (x / w - 0.5), vy = (y / h - 0.5);
        const vin = 1 - 0.55 * (vx * vx + vy * vy) * 2;
        const n = (Math.random() - 0.5) * grao;
        d[o] = lut[b[k]] * vin + n;
        d[o + 1] = lut[b[k + 1]] * vin + n;
        d[o + 2] = lut[b[k + 2]] * vin + n * 1.1;
        d[o + 3] = 255;
      }
    }
    c.putImageData(img, 0, 0);
    if (op.carimbo) {
      c.font = `bold ${Math.round(h * 0.07)}px Consolas, "Courier New", monospace`;
      c.fillStyle = '#ff9a3c';
      c.shadowColor = 'rgba(0,0,0,0.8)';
      c.shadowBlur = 3;
      c.textAlign = 'right';
      c.fillText(op.carimbo, w - 8, h - 8);
    }
  }

  descartar(): void { this.rt?.dispose(); this.rt = null; }
}
