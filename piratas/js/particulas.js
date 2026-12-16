// ============================================================
// Partículas leves (um único THREE.Points por sistema).
// Usadas no fogo do personagem, nos poderes das frutas, explosões etc.
//
//   const p = new Particulas(300);  cena.add(p);
//   p.emitir(10, { pos, vel, espalhar, vida, tam, cor, cor2, gravidade });
//   p.atualizar(dt);  // todo quadro
// ============================================================
import * as THREE from 'three';

let _texturas = {};
function textura(tipo) {
  if (_texturas[tipo]) return _texturas[tipo];
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  if (tipo === 'estrela') {
    x.translate(32, 32); x.fillStyle = '#fff';
    x.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 11 : 30, a = (i / 10) * Math.PI * 2 - Math.PI / 2; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    x.fill();
  } else if (tipo === 'quadrado') {
    x.fillStyle = '#fff'; x.fillRect(10, 10, 44, 44);
  } else { // suave (bolinha com borda esfumada)
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  }
  const t = new THREE.CanvasTexture(c);
  return (_texturas[tipo] = t);
}

const VS = `
attribute vec4 aCor; attribute float aTam;
uniform float uEscala;
varying vec4 vCor;
void main() {
  vCor = aCor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aTam * uEscala / max(0.05, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const FS = `
uniform sampler2D uMapa;
varying vec4 vCor;
void main() {
  vec4 t = texture2D(uMapa, gl_PointCoord);
  gl_FragColor = vec4(vCor.rgb, vCor.a * t.a);
  if (gl_FragColor.a < 0.01) discard;
}`;

const _c0 = new THREE.Color(), _c1 = new THREE.Color(), _tam = new THREE.Vector2();

export class Particulas extends THREE.Points {
  constructor(max = 300, { tipo = 'suave', aditivo = true } = {}) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aCor', new THREE.BufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aTam', new THREE.BufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage));
    geo.setDrawRange(0, 0);
    const mat = new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false,
      blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uMapa: { value: textura(tipo) }, uEscala: { value: 400 } },
    });
    super(geo, mat);
    this.frustumCulled = false;
    this.max = max; this.n = 0;
    // dados de cada partícula (posição, velocidade, idade, vida, tamanhos, cores, gravidade, arrasto)
    this.p = new Float32Array(max * 3); this.v = new Float32Array(max * 3);
    this.idade = new Float32Array(max); this.vida = new Float32Array(max);
    this.t0 = new Float32Array(max); this.t1 = new Float32Array(max);
    this.c0 = new Float32Array(max * 3); this.c1 = new Float32Array(max * 3);
    this.a0 = new Float32Array(max); this.g = new Float32Array(max); this.arr = new Float32Array(max);
    this.onBeforeRender = (renderer, cena, camera) => {
      renderer.getDrawingBufferSize(_tam);
      mat.uniforms.uEscala.value = _tam.y * 0.5 * camera.projectionMatrix.elements[5];
    };
  }

  // Cria n partículas. pos/vel: Vector3 ou [x,y,z]; espalhar: raio de sorteio da posição;
  // velEsp: sorteio extra de velocidade; tam: [início, fim]; cor/cor2: início e fim.
  emitir(n, o = {}) {
    const pos = o.pos || [0, 0, 0], vel = o.vel || [0, 0, 0];
    const px = pos.x ?? pos[0], py = pos.y ?? pos[1], pz = pos.z ?? pos[2];
    const vx = vel.x ?? vel[0], vy = vel.y ?? vel[1], vz = vel.z ?? vel[2];
    const esp = o.espalhar ?? 0, ve = o.velEsp ?? 0;
    const tam = o.tam || [0.3, 0.1];
    _c0.set(o.cor || '#ffffff'); _c1.set(o.cor2 || o.cor || '#ffffff');
    for (let k = 0; k < n; k++) {
      if (this.n >= this.max) this.remover(0); // cheio: troca a mais velha
      const i = this.n++;
      const r = () => (Math.random() * 2 - 1);
      this.p[i * 3] = px + r() * esp; this.p[i * 3 + 1] = py + r() * esp * (o.espalharY ?? 1); this.p[i * 3 + 2] = pz + r() * esp;
      this.v[i * 3] = vx + r() * ve; this.v[i * 3 + 1] = vy + r() * ve; this.v[i * 3 + 2] = vz + r() * ve;
      this.idade[i] = 0; this.vida[i] = (o.vida ?? 0.8) * (0.75 + Math.random() * 0.5);
      this.t0[i] = tam[0]; this.t1[i] = tam[1];
      this.c0[i * 3] = _c0.r; this.c0[i * 3 + 1] = _c0.g; this.c0[i * 3 + 2] = _c0.b;
      this.c1[i * 3] = _c1.r; this.c1[i * 3 + 1] = _c1.g; this.c1[i * 3 + 2] = _c1.b;
      this.a0[i] = o.alfa ?? 1; this.g[i] = o.gravidade ?? 0; this.arr[i] = o.arrasto ?? 0;
    }
  }

  remover(i) { // troca a partícula i pela última
    const u = --this.n;
    if (i === u) return;
    for (let k = 0; k < 3; k++) { this.p[i * 3 + k] = this.p[u * 3 + k]; this.v[i * 3 + k] = this.v[u * 3 + k]; this.c0[i * 3 + k] = this.c0[u * 3 + k]; this.c1[i * 3 + k] = this.c1[u * 3 + k]; }
    this.idade[i] = this.idade[u]; this.vida[i] = this.vida[u]; this.t0[i] = this.t0[u]; this.t1[i] = this.t1[u];
    this.a0[i] = this.a0[u]; this.g[i] = this.g[u]; this.arr[i] = this.arr[u];
  }

  atualizar(dt) {
    const pos = this.geometry.attributes.position.array, cor = this.geometry.attributes.aCor.array, tam = this.geometry.attributes.aTam.array;
    for (let i = 0; i < this.n; i++) {
      this.idade[i] += dt;
      if (this.idade[i] >= this.vida[i]) { this.remover(i); i--; continue; }
      const k = 1 - this.arr[i] * dt;
      this.v[i * 3 + 1] -= this.g[i] * dt;
      for (let e = 0; e < 3; e++) { this.v[i * 3 + e] *= k; this.p[i * 3 + e] += this.v[i * 3 + e] * dt; }
    }
    for (let i = 0; i < this.n; i++) {
      const t = this.idade[i] / this.vida[i];
      pos[i * 3] = this.p[i * 3]; pos[i * 3 + 1] = this.p[i * 3 + 1]; pos[i * 3 + 2] = this.p[i * 3 + 2];
      for (let e = 0; e < 3; e++) cor[i * 4 + e] = this.c0[i * 3 + e] + (this.c1[i * 3 + e] - this.c0[i * 3 + e]) * t;
      cor[i * 4 + 3] = this.a0[i] * (t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85);
      tam[i] = this.t0[i] + (this.t1[i] - this.t0[i]) * t;
    }
    const g = this.geometry;
    g.attributes.position.needsUpdate = g.attributes.aCor.needsUpdate = g.attributes.aTam.needsUpdate = true;
    g.setDrawRange(0, this.n);
  }
}
