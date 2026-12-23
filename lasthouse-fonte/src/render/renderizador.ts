import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { PRESETS, type Qualidade, type PresetQualidade } from '../config';

// Uma luz apagada (ou que não alcança o ponto) não precisa da conta de brilho do material:
// pular essa conta é o que mais alivia a placa de vídeo num quarto escuro.
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(
  /\bRE_Direct\( directLight,/g, 'if ( dot( directLight.color, vec3( 1.0 ) ) > 0.0 ) RE_Direct( directLight,');

// Passo final (junta a curva de cinema ACES, que antes era um passo separado): grão de câmera, vinheta, aberração cromática leve, correção de cor
// "noite de cinema", flash/escurecimento de susto, falhas (glitch) e modo webcam.
const FinalShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    tempo: { value: 0 },
    resolucao: { value: new THREE.Vector2(1, 1) },
    grao: { value: 0.055 },
    vinheta: { value: 0.42 },
    aberracao: { value: 0.0012 },
    flash: { value: 0 },
    escuro: { value: 0 },
    calma: { value: 0 },
    falha: { value: 0 },
    webcam: { value: 0 },
    vermelho: { value: 0 },
    exposicao: { value: 1 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float tempo, grao, vinheta, aberracao, flash, escuro, calma, falha, webcam, vermelho;
    uniform vec2 resolucao;
    varying vec2 vUv;
    uniform float exposicao;
    // mesma curva ACES do three.js (de Stephen Hill), seguida da curva sRGB
    vec3 aces(vec3 c) {
      const mat3 entra = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
      const mat3 sai = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
      c = entra * (c * exposicao / 0.6);
      c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
      c = clamp(sai * c, 0.0, 1.0);
      return mix(pow(c, vec3(0.41666)) * 1.055 - vec3(0.055), c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308))));
    }
    float hash(vec2 p) { p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
    void main() {
      vec2 uv = vUv;
      // falha: linhas horizontais deslocadas
      if (falha > 0.0) {
        float linha = floor(uv.y * 90.0 + floor(tempo * 24.0) * 7.0);
        float h = hash(vec2(linha, floor(tempo * 30.0)));
        if (h > 1.0 - falha * 0.35) uv.x += (hash(vec2(linha, 3.1)) - 0.5) * 0.09 * falha;
      }
      // webcam: blocos de compressão e leve tremor
      if (webcam > 0.0) {
        vec2 bloco = floor(uv * resolucao / 6.0) * 6.0 / resolucao;
        uv = mix(uv, bloco + 3.0 / resolucao, 0.25 * webcam);
      }
      vec2 c = uv - 0.5;
      float r2 = dot(c, c);
      float ab = aberracao * (1.0 + falha * 6.0) * (0.3 + r2 * 2.5);
      vec3 cor;
      cor.r = texture2D(tDiffuse, uv + c * ab).r;
      cor.g = texture2D(tDiffuse, uv).g;
      cor.b = texture2D(tDiffuse, uv - c * ab).b;
      cor = aces(max(cor, 0.0));
      // correção de cor: sombras levemente frias, luzes quentes, contraste suave
      float lum = dot(cor, vec3(0.2126, 0.7152, 0.0722));
      vec3 sombraTom = vec3(0.92, 1.0, 1.08);
      vec3 luzTom = vec3(1.05, 1.0, 0.94);
      cor *= mix(sombraTom, luzTom, smoothstep(0.05, 0.6, lum));
      cor = mix(cor, vec3(lum), 0.12 + calma * 0.25 + webcam * 0.15);
      cor = pow(max(cor, 0.0), vec3(1.0 + calma * 0.05));
      cor += vec3(0.006, 0.007, 0.010); // preto levemente levantado (filme)
      // vinheta
      float v = smoothstep(0.85, 0.15, sqrt(r2) * (1.0 + vinheta * 0.9 + calma * 0.2));
      cor *= mix(1.0, v, vinheta + webcam * 0.2);
      // grão
      float g = hash(vUv * resolucao + fract(tempo * 61.7) * 1000.0) - 0.5;
      cor += g * (grao + webcam * 0.06) * (0.35 + 0.65 * (1.0 - lum));
      // vermelho (perigo) e susto
      cor = mix(cor, cor * vec3(1.25, 0.55, 0.5), vermelho);
      cor = mix(cor, vec3(1.0), flash);
      cor *= 1.0 - escuro;
      gl_FragColor = vec4(cor, 1.0);
    }
  `,
};

// degraus de resolução: o jogo desce quando a placa não aguenta e sobe quando sobra
const DEGRAUS = [1, 0.88, 0.76, 0.66, 0.57, 0.5];

export class Renderizador {
  renderer: THREE.WebGLRenderer;
  bloom: UnrealBloomPass | null = null;
  comBrilho = false; // liga quando os shaders do brilho ficam prontos (depois de abrir)
  preset: PresetQualidade;
  private alvo: THREE.WebGLRenderTarget;
  private final: THREE.ShaderMaterial;
  private quad: FullScreenQuad;
  private largura = 1;
  private altura = 1;
  // resolução automática
  private degrau = 0;
  private soma = 0;
  private quadros: number[] = [];
  private folga = 0;
  private teto = 0; // melhor degrau que esta máquina já mostrou aguentar
  private tTeto = 0;
  private tLento = 0;
  lento = false; // no degrau mais baixo e ainda assim devagar

  constructor(canvas: HTMLCanvasElement, qualidade: Qualidade, private cena: THREE.Scene) {
    this.preset = PRESETS[qualidade];
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    const r = this.renderer;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    // conferir cada shader obriga o navegador a esperar a placa: só no desenvolvimento
    r.debug.checkShaderErrors = import.meta.env.DEV;

    this.alvo = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: this.preset.msaa });
    if (this.preset.bloom) this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.55, 0.82);
    this.final = new THREE.ShaderMaterial({ name: 'Final', uniforms: THREE.UniformsUtils.clone(FinalShader.uniforms), vertexShader: FinalShader.vertexShader, fragmentShader: FinalShader.fragmentShader, depthTest: false, depthWrite: false, toneMapped: false });
    this.quad = new FullScreenQuad(this.final);
    this.redimensionar();
    window.addEventListener('resize', () => this.redimensionar());
    document.addEventListener('visibilitychange', () => { this.soma = 0; this.quadros.length = 0; });
  }

  get u(): Record<string, THREE.IUniform> { return this.final.uniforms; }
  get escalaAtual(): number { return DEGRAUS[this.degrau]; }

  redimensionar(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, this.preset.dprMax) * this.preset.escala * DEGRAUS[this.degrau];
    this.largura = window.innerWidth;
    this.altura = window.innerHeight;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.largura, this.altura, false);
    const w = Math.max(1, Math.floor(this.largura * dpr)), h = Math.max(1, Math.floor(this.altura * dpr));
    this.alvo.setSize(w, h);
    // o brilho em volta das luzes é borrado: metade da resolução basta
    this.bloom?.setSize(w / 2, h / 2);
    this.final.uniforms.resolucao.value.set(w, h);
    const evento = new CustomEvent('redimensionou', { detail: { w: this.largura, h: this.altura } });
    window.dispatchEvent(evento);
  }

  get aspecto(): number { return this.largura / Math.max(1, this.altura); }

  // a cada quadro jogado: mede o tempo real e muda a resolução quando precisa
  // "chegando": há peças entrando na cena agora, e um quadro ou outro demora por causa delas. Aí vale o
  // quadro do meio, e não a média, e nada decide que o computador é lento
  medir(dt: number, chegando: boolean): void {
    if (dt <= 0) return;
    this.soma += Math.min(dt, 0.5);
    this.quadros.push(dt);
    this.tTeto += dt;
    const n = this.quadros.length;
    if (this.soma < 1.2 || n < 4) return;
    const media = chegando ? this.quadros.sort((a, b) => a - b)[n >> 1] : this.soma / n;
    this.soma = 0;
    this.quadros.length = 0;
    const ultimo = DEGRAUS.length - 1;
    if (media > 1 / 43 && this.degrau < ultimo) {
      // muito lento desce mais de um degrau de uma vez
      this.degrau = Math.min(ultimo, this.degrau + (media > 1 / 24 ? 2 : 1));
      this.teto = this.degrau;
      this.tTeto = 0;
      this.folga = 0;
      this.redimensionar();
    } else if (media < 1 / 56 && this.degrau > 0) {
      this.folga++;
      // só tenta subir depois de um tempo bom; o degrau que já falhou espera mais
      const espera = this.degrau - 1 < this.teto ? 40 : 6;
      if (this.folga >= 4 && this.tTeto > espera) { this.degrau--; this.folga = 0; this.tTeto = 0; this.redimensionar(); }
    } else this.folga = 0;
    this.tLento = !chegando && media > 1 / 26 && this.degrau === ultimo ? this.tLento + 1 : 0;
    this.lento = this.tLento >= 5;
  }

  // prepara os shaders do jeito que o jogo usa (alvo em alta faixa, sem curva de cor)
  comAlvo<T>(f: () => T): T {
    const antes = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.alvo);
    try { return f(); } finally { this.renderer.setRenderTarget(antes); }
  }

  render(camera: THREE.Camera, tempo: number): void {
    const r = this.renderer;
    r.setRenderTarget(this.alvo);
    r.render(this.cena, camera);
    if (this.comBrilho) this.bloom?.render(r, this.alvo, this.alvo, 0, false);
    this.final.uniforms.tDiffuse.value = this.alvo.texture;
    this.final.uniforms.tempo.value = tempo;
    this.final.uniforms.exposicao.value = r.toneMappingExposure;
    r.setRenderTarget(null);
    this.quad.render(r);
  }
}
