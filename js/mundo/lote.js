// ============================================================
// Lote: junta milhares de formas simples (caixas, cones, esferas...)
// em poucas "InstancedMesh" — assim o mundo fica leve para o PC.
// Todas as posições são de MUNDO. y = base (exceto esferas: centro).
// ============================================================
import * as THREE from 'three';
import { material } from '../personagem.js';

const GEOS = {
  caixa: () => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
  cone: () => new THREE.ConeGeometry(1, 1, 8).translate(0, 0.5, 0),
  piramide: () => new THREE.ConeGeometry(0.7071, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0),
  cilindro: () => new THREE.CylinderGeometry(1, 1, 1, 10).translate(0, 0.5, 0),
  esfera: () => new THREE.SphereGeometry(1, 10, 8),
  octaedro: () => new THREE.OctahedronGeometry(1, 0),
};
const cacheGeo = {};
let matBase, matNeon;

export class Lote {
  constructor() { this.l = {}; }
  add(tipo, cor, x, y, z, sx, sy, sz, ry = 0, neon = false, rx = 0, rz = 0) {
    const k = (neon ? 'n_' : 't_') + tipo;
    (this.l[k] ||= []).push([cor, x, y, z, sx, sy, sz, ry, rx, rz]);
  }
  caixa(cor, x, y, z, w, h, d, ry = 0, neon = false) { this.add('caixa', cor, x, y, z, w, h, d, ry, neon); }
  cil(cor, x, y, z, r, h, neon = false) { this.add('cilindro', cor, x, y, z, r, h, r, 0, neon); }
  cone(cor, x, y, z, r, h, neon = false) { this.add('cone', cor, x, y, z, r, h, r, 0, neon); }
  piramide(cor, x, y, z, w, h, d, ry = 0) { this.add('piramide', cor, x, y, z, w, h, d, ry); }
  esf(cor, x, y, z, r, neon = false, sy = 1) { this.add('esfera', cor, x, y, z, r, r * sy, r, 0, neon); }
  octa(cor, x, y, z, r, sy = 1, ry = 0) { this.add('octaedro', cor, x, y, z, r, r * sy, r, ry); }

  construir(pai) {
    matBase ||= material('#ffffff');
    matNeon ||= new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ');
    const p = new THREE.Vector3(), s = new THREE.Vector3(), cor = new THREE.Color();
    for (const [k, itens] of Object.entries(this.l)) {
      const tipo = k.slice(2);
      const geo = (cacheGeo[tipo] ||= GEOS[tipo]());
      const mesh = new THREE.InstancedMesh(geo, k[0] === 'n' ? matNeon : matBase, itens.length);
      itens.forEach(([c, x, y, z, sx, sy, sz, ry, rx, rz], i) => {
        e.set(rx, ry, rz);
        q.setFromEuler(e);
        m4.compose(p.set(x, y, z), q, s.set(sx, sy, sz));
        mesh.setMatrixAt(i, m4);
        mesh.setColorAt(i, cor.set(c));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      pai.add(mesh);
    }
    this.l = {};
  }
}

// Gerador de números aleatórios com semente (mundo igual para todos).
export function rng(semente) {
  let s = semente | 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
