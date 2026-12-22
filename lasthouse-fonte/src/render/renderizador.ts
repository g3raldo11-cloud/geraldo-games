import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { PRESETS, type Qualidade, type PresetQualidade } from '../config';

// Passo final: grão de câmera, vinheta, aberração cromática leve, correção de cor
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

export class Renderizador {
  renderer: THREE.WebGLRenderer;
  composer: EffectComposer;
  renderPass: RenderPass;
  bloom: UnrealBloomPass | null = null;
  final: ShaderPass;
  preset: PresetQualidade;
  private largura = 1;
  private altura = 1;

  constructor(canvas: HTMLCanvasElement, qualidade: Qualidade, cena: THREE.Scene, camera: THREE.Camera) {
    this.preset = PRESETS[qualidade];
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    const r = this.renderer;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false;

    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: this.preset.msaa });
    this.composer = new EffectComposer(r, rt);
    this.renderPass = new RenderPass(cena, camera);
    this.composer.addPass(this.renderPass);
    if (this.preset.bloom) {
      this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.55, 0.82);
      this.composer.addPass(this.bloom);
    }
    this.composer.addPass(new OutputPass());
    this.final = new ShaderPass(FinalShader);
    this.composer.addPass(this.final);
    this.redimensionar();
    window.addEventListener('resize', () => this.redimensionar());
  }

  get u(): Record<string, THREE.IUniform> { return this.final.uniforms; }

  redimensionar(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, this.preset.dprMax) * this.preset.escala;
    this.largura = window.innerWidth;
    this.altura = window.innerHeight;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.largura, this.altura, false);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(this.largura, this.altura);
    this.final.uniforms.resolucao.value.set(this.largura * dpr, this.altura * dpr);
    const evento = new CustomEvent('redimensionou', { detail: { w: this.largura, h: this.altura } });
    window.dispatchEvent(evento);
  }

  get aspecto(): number { return this.largura / Math.max(1, this.altura); }

  render(camera: THREE.Camera, tempo: number): void {
    this.renderPass.camera = camera;
    this.final.uniforms.tempo.value = tempo;
    this.renderer.shadowMap.needsUpdate = true;
    this.composer.render();
  }
}
