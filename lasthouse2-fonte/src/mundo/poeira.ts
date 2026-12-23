import * as THREE from 'three';
import { SALA, TELA } from '../config';
import { Aleatorio } from '../util';

// Poeira no ar: partículas que só aparecem quando passam pela luz do monitor, do abajur ou do luar.

export class Poeira {
  pontos: THREE.Points;
  private mat: THREE.ShaderMaterial;
  private vel: Float32Array;

  constructor(cena: THREE.Scene, n: number, posAbajur: THREE.Vector3) {
    const r = new Aleatorio(99);
    const pos = new Float32Array(n * 3);
    this.vel = new Float32Array(n * 3);
    const fase = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = r.entre(SALA.x0 + 0.1, SALA.x1 - 0.1);
      pos[i * 3 + 1] = r.entre(0.3, SALA.altura - 0.1);
      pos[i * 3 + 2] = r.entre(SALA.z0 + 0.1, SALA.z1 - 0.1);
      this.vel[i * 3] = r.entre(-0.006, 0.006);
      this.vel[i * 3 + 1] = r.entre(-0.004, 0.003);
      this.vel[i * 3 + 2] = r.entre(-0.006, 0.006);
      fase[i] = r.entre(0, 6.28);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('fase', new THREE.BufferAttribute(fase, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        tempo: { value: 0 },
        corMonitor: { value: new THREE.Color(0.5, 0.6, 0.8) },
        brilhoMonitor: { value: 0.4 },
        posTela: { value: new THREE.Vector3(TELA.x, TELA.centroY, TELA.z) },
        posAbajur: { value: posAbajur.clone() },
        abajur: { value: 1 },
        escala: { value: 1 },
      },
      vertexShader: /* glsl */ `
        attribute float fase;
        uniform float tempo, brilhoMonitor, abajur, escala;
        uniform vec3 corMonitor, posTela, posAbajur;
        varying vec3 vCor;
        void main() {
          vec3 p = position;
          p.x += sin(tempo * 0.21 + fase) * 0.05;
          p.y += sin(tempo * 0.17 + fase * 1.7) * 0.04;
          p.z += cos(tempo * 0.19 + fase) * 0.05;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          // luz do monitor: um cone para o sul
          vec3 d = p - posTela;
          float dist = length(d);
          float cone = smoothstep(0.35, 0.8, d.z / max(dist, 0.001));
          float lm = cone * brilhoMonitor * 1.6 / (1.0 + dist * dist * 0.7);
          float la = abajur * 0.9 / (1.0 + pow(length(p - posAbajur) * 2.2, 2.0));
          vCor = corMonitor * lm + vec3(1.0, 0.62, 0.32) * la;
          gl_PointSize = min(3.5, escala * (0.7 + fract(fase * 3.7) * 0.9) * (1.5 / -mv.z));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vCor;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float a = smoothstep(0.5, 0.1, length(c));
          gl_FragColor = vec4(vCor * a * 0.35, 1.0);
        }
      `,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.pontos = new THREE.Points(g, this.mat);
    this.pontos.frustumCulled = false;
    this.pontos.layers.set(2); // só a câmera do jogador vê (na webcam virava "neve")
    cena.add(this.pontos);
  }

  atualizar(dt: number, tempo: number, cor: THREE.Color, brilho: number, abajur: number, alturaTela: number): void {
    const u = this.mat.uniforms;
    u.tempo.value = tempo;
    u.corMonitor.value.copy(cor);
    u.brilhoMonitor.value = brilho;
    u.abajur.value = abajur;
    u.escala.value = alturaTela / 720;
    const p = this.pontos.geometry.getAttribute('position') as THREE.BufferAttribute;
    const a = p.array as Float32Array;
    for (let i = 0; i < a.length; i += 3) {
      a[i] += this.vel[i] * dt;
      a[i + 1] += this.vel[i + 1] * dt;
      a[i + 2] += this.vel[i + 2] * dt;
      if (a[i + 1] < 0.2) a[i + 1] = SALA.altura - 0.15;
      if (a[i + 1] > SALA.altura - 0.05) a[i + 1] = 0.3;
      if (a[i] < SALA.x0) a[i] = SALA.x1; else if (a[i] > SALA.x1) a[i] = SALA.x0;
      if (a[i + 2] < SALA.z0) a[i + 2] = SALA.z1; else if (a[i + 2] > SALA.z1) a[i + 2] = SALA.z0;
    }
    p.needsUpdate = true;
  }
}
