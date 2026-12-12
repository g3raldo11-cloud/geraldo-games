// ============================================================
// Barcos: navios 3D reais (modelos GLB), física simples (aceleração,
// giro, colisão com ilhas e docas) e balanço nas ondas.
// O barco aponta para +Z local (rot = ângulo em Y).
// ============================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { material } from '../personagem.js';
import { alturaChao, MUNDO } from './terreno.js';
import { waveY } from './mar.js';
import { TIPOS_BARCO } from '../../config/barcos.js';
import { urlArquivo } from '../arquivos.js';

// ---------- Carregamento dos modelos (uma vez; depois só clona) ----------
const cacheModelos = {};
export let modelosProntos = null; // promessa: os navios 3D já carregaram
export function carregarModelos() {
  const loader = new GLTFLoader();
  return modelosProntos = Promise.all(Object.entries(TIPOS_BARCO).map(([id, t]) => new Promise((ok) => {
    loader.load(urlArquivo(`assets/barcos/${t.arquivo}`), (gltf) => {
      const o = gltf.scene;
      o.traverse((m) => {
        if (!m.isMesh) return;
        m.geometry.computeVertexNormals();   // normais suaves
        m.castShadow = true; m.receiveShadow = true;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mt) => { mt.envMapIntensity = 0.8; if (mt.map) mt.map.anisotropy = 8; });
      });
      const caixa = new THREE.Box3().setFromObject(o);
      cacheModelos[id] = { cena: o, caixa };
      ok();
    }, undefined, () => ok()); // se falhar, fica o barco simples
  })));
}

// Barco simples de reserva (enquanto o modelo carrega ou se falhar)
function barcoSimples(cor) {
  const g = new THREE.Group();
  const m = (geo, c, x, y, z) => { const o = new THREE.Mesh(geo, material(c)); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  m(new THREE.BoxGeometry(2.8, 1.1, 5.2), cor, 0, 0.55, -0.4);
  m(new THREE.CylinderGeometry(0.1, 0.14, 6.5, 8), '#4a2c17', 0, 4.2, 0.6);
  m(new THREE.BoxGeometry(3.6, 3.8, 0.06), '#f5efe0', 0, 4.6, 0.85);
  return g;
}

export class Barco {
  constructor(x, z, rot, tipo = 'pirata') {
    this.x = x; this.z = z; this.rot = rot; this.v = 0; this.y = 0;
    this.tipo = tipo; this.cfg = TIPOS_BARCO[tipo];
    this.piloto = false;
    this.roll = 0; this.pitch = 0;
    this.malha = new THREE.Group();      // recebe posição/rotação de física
    this.interno = new THREE.Group();    // modelo (escala, orientação)
    this.malha.add(this.interno);
    this.aplicarModelo();
  }
  aplicarModelo() {
    this.interno.clear();
    const info = cacheModelos[this.tipo];
    if (!info) { this.interno.add(barcoSimples('#7a4a21')); return; }
    const c = this.cfg, m = info.cena.clone(true);
    // comprimento nativo = maior dimensão horizontal
    const tam = info.caixa.getSize(new THREE.Vector3()), centro = info.caixa.getCenter(new THREE.Vector3());
    const esc = c.comp / Math.max(tam.x, tam.z);
    const wrap = new THREE.Group();
    m.position.set(-centro.x, -c.agua, -centro.z);  // centraliza e coloca a linha d'água em y = 0
    wrap.add(m); wrap.rotation.y = c.rot; wrap.scale.setScalar(esc);
    this.interno.add(wrap);
  }
  // posição do piloto (leme) no mundo
  get assento() {
    const sx = Math.sin(this.rot), cz = Math.cos(this.rot), d = this.cfg.popa;
    return { x: this.x - sx * d, z: this.z - cz * d, y: this.y + this.cfg.convesY };
  }
  // entrada: { frente, tras, esq, dir, turbo }
  atualizar(dt, t, ent) {
    const c = this.cfg;
    if (this.piloto && ent) {
      const max = c.velMax * (ent.turbo ? 1.4 : 1);
      if (ent.frente) this.v = Math.min(max, this.v + c.acel * dt);
      else if (ent.tras) this.v = Math.max(-7, this.v - c.acel * 1.1 * dt);
      else this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), 4 * dt);
      const giro = (ent.esq ? 1 : 0) - (ent.dir ? 1 : 0);
      this.rot += giro * c.giro * dt * Math.min(1, Math.abs(this.v) / 6 + 0.2) * Math.sign(this.v || 1);
      this.roll += ((-giro * Math.min(1, Math.abs(this.v) / 25) * 0.12) - this.roll) * 0.08;
    } else {
      this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), 8 * dt);
      this.roll *= 0.92;
    }
    const sx = Math.sin(this.rot), cz = Math.cos(this.rot);
    if (this.v) {
      const nx = this.x + sx * this.v * dt, nz = this.z + cz * this.v * dt;
      // pontos do casco: se algum bater em terra, para (sem atravessar)
      const L = c.comp * 0.46, W = c.larg * 0.45;
      const pts = [[0, 0], [0, L], [0, -L], [W, L * 0.4], [-W, L * 0.4], [W, -L * 0.5], [-W, -L * 0.5]];
      let bateu = false;
      for (const [lx, lz] of pts) {
        const wx = nx + cz * lx + sx * lz, wz = nz - sx * lx + cz * lz;
        if (alturaChao(wx, wz) > -0.5 || Math.hypot(wx, wz) > MUNDO.raio) { bateu = true; break; }
      }
      if (bateu) this.v *= -0.25; else { this.x = nx; this.z = nz; }
    }
    // balanço nas ondas
    const yc = waveY(this.x, this.z, t), a = c.comp * 0.33;
    const yf = waveY(this.x + sx * a, this.z + cz * a, t), yt = waveY(this.x - sx * a, this.z - cz * a, t);
    this.y = yc + 0.05;
    this.pitch = Math.atan2(yt - yf, a * 2) * 0.8 - Math.min(0.05, Math.abs(this.v) * 0.002);
    const m = this.malha;
    m.position.set(this.x, this.y, this.z);
    m.rotation.set(0, 0, 0);
    m.rotateY(this.rot); m.rotateX(this.pitch); m.rotateZ(this.roll);
  }
}
