import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { WEBCAM_POS, TELA, type PresetQualidade } from '../config';

// Webcam em cima do monitor: filma o Pablo e o quarto atrás dele.
// Renderiza a cena (camadas 0 = mundo e 1 = Pablo) numa textura que aparece na tela da live.
// Toda live chega com atraso: enquanto ele existe, os últimos segundos ficam num rolo de quadros e a tela
// mostra o quadro de antes.

export class Webcam {
  camera: THREE.PerspectiveCamera;
  rt: THREE.WebGLRenderTarget;
  private acum = 0;
  private intervalo: number;
  quadros = 0;
  antes: () => void = () => { /* o jogo decide o que aparece para ela */ };
  private caixa = new THREE.Box3(
    new THREE.Vector3(TELA.x - TELA.largura / 2, TELA.centroY - TELA.altura / 2, TELA.z - 0.01),
    new THREE.Vector3(TELA.x + TELA.largura / 2, TELA.centroY + TELA.altura / 2, TELA.z + 0.01));
  private cone = new THREE.Frustum();
  private mat = new THREE.Matrix4();
  private olho = new THREE.Vector3();
  // ---------- atraso ----------
  atraso = 0; // em segundos; de zero para baixo a tela mostra a imagem de agora
  tela: Record<string, THREE.IUniform> | null = null; // recebe tCam e camLadrilho
  private rolo: THREE.WebGLRenderTarget | null = null;
  private horas: Float64Array = new Float64Array(0);
  private colunas = 1;
  private vez = 0;
  private agora = 0;
  private mostrado = 0;
  private inicio = 0; // desde quando a imagem corre sem buraco
  private ultimo = -9;
  private guardado = -9;
  private copia: FullScreenQuad | null = null;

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
    if (this.olho.z < TELA.z || this.olho.distanceToSquared(this.caixa.min) > 90) return false;
    this.mat.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    return this.cone.setFromProjectionMatrix(this.mat).intersectsBox(this.caixa);
  }

  render(renderer: THREE.WebGLRenderer, cena: THREE.Scene, dt: number, forcar = false, olho?: THREE.PerspectiveCamera): void {
    this.acum += dt;
    this.agora += dt;
    this.escolher(dt);
    if (!forcar && (this.acum < this.intervalo || (olho && !this.naVista(olho)))) return;
    this.acum = forcar ? 0 : this.acum % this.intervalo;
    this.antes();
    const anterior = renderer.getRenderTarget();
    renderer.setRenderTarget(this.rt);
    renderer.render(cena, this.camera);
    renderer.setRenderTarget(anterior);
    this.quadros++;
    if (this.agora - this.ultimo > 0.7) { this.inicio = this.agora; this.mostrado = this.agora; }
    this.ultimo = this.agora;
    if (this.atraso > 0.05) this.guardar(renderer); else if (this.rolo) this.soltarRolo();
    this.escolher(0);
  }

  private guardar(renderer: THREE.WebGLRenderer): void {
    const { width: w, height: h } = this.rt, passo = Math.max(this.intervalo, 1 / 13);
    if (!forcaPasso(this.agora - this.guardado, passo)) return;
    this.guardado = this.agora;
    if (!this.rolo) {
      const n = Math.ceil((this.atraso + 0.4) / passo) + 1;
      this.colunas = Math.ceil(Math.sqrt(n));
      this.horas = new Float64Array(n).fill(-1);
      this.vez = 0;
      const leve = renderer.extensions.has('EXT_color_buffer_float'); // metade da memória
      this.rolo = new THREE.WebGLRenderTarget(this.colunas * w, Math.ceil(n / this.colunas) * h, {
        depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
        ...(leve ? { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type } : { type: THREE.HalfFloatType }),
      });
      this.rolo.scissorTest = true;
      this.copia ??= new FullScreenQuad(new THREE.ShaderMaterial({
        name: 'Rolo', uniforms: { t: { value: this.rt.texture } }, depthTest: false, depthWrite: false, toneMapped: false,
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main() { gl_FragColor = vec4(max(texture2D(t, vUv).rgb, 0.0), 1.0); }',
      }));
    }
    const i = this.vez, x = (i % this.colunas) * w, y = Math.floor(i / this.colunas) * h, antes = renderer.getRenderTarget();
    this.rolo.viewport.set(x, y, w, h);
    this.rolo.scissor.set(x, y, w, h);
    renderer.setRenderTarget(this.rolo);
    this.copia!.render(renderer);
    renderer.setRenderTarget(antes);
    this.horas[i] = this.agora;
    this.vez = (i + 1) % this.horas.length;
  }

  private soltarRolo(): void { this.rolo?.dispose(); this.rolo = null; this.horas = new Float64Array(0); }

  // qual quadro a tela mostra. Depois de um tempo sem olhar para ela, a imagem recomeça de agora e vai
  // andando mais devagar até ficar atrasada de novo (como uma live que engasga)
  private escolher(dt: number): void {
    const u = this.tela;
    if (!u) return;
    const l = u.camLadrilho.value as THREE.Vector4;
    let i = -1;
    if (this.atraso > 0.05 && this.rolo) {
      const alvo = this.agora - this.atraso;
      this.mostrado = Math.max(this.inicio, alvo - 0.2, this.mostrado + dt * (this.mostrado > alvo ? 0.6 : 1));
      let melhor = -1;
      for (let k = 0; k < this.horas.length; k++) {
        const h = this.horas[k];
        if (h >= this.inicio && h <= this.mostrado + 1e-4 && h > melhor) { melhor = h; i = k; }
      }
    }
    if (i < 0 || !this.rolo) { u.tCam.value = this.rt.texture; l.set(0, 0, 1, 1); return; }
    const { width: w, height: h } = this.rt, W = this.rolo.width, H = this.rolo.height;
    u.tCam.value = this.rolo.texture;
    l.set(((i % this.colunas) * w + 1) / W, (Math.floor(i / this.colunas) * h + 1) / H, (w - 2) / W, (h - 2) / H);
  }
}

// o relógio dos quadros não é exato: aceita um pouco antes da hora
function forcaPasso(passou: number, passo: number): boolean { return passou >= passo * 0.9; }
