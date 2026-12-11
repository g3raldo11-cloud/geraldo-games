// ============================================================
// Barcos: modelo 3D e física simples (aceleração, giro, colisão com ilhas).
// O barco aponta para +Z local (rot = ângulo em Y).
// ============================================================
import * as THREE from 'three';
import { material } from '../personagem.js';
import { alturaChao, MUNDO } from './terreno.js';
import { waveY } from './mar.js';

export function criarBarco(cor = '#7a4a21', velaCor = '#f5efe0') {
  const g = new THREE.Group();
  const m = (geo, c, x, y, z) => { const o = new THREE.Mesh(geo, material(c)); o.position.set(x, y, z); g.add(o); return o; };
  m(new THREE.BoxGeometry(2.8, 1.1, 5.2), cor, 0, 0.55, -0.4);
  const proa = m(new THREE.ConeGeometry(1.98, 3, 4), cor, 0, 0.55, 3.3);
  proa.rotation.set(Math.PI / 2, Math.PI / 4, 0); proa.scale.set(1, 1, 0.55);
  m(new THREE.BoxGeometry(2.3, 0.12, 5), '#c9a46a', 0, 1.12, -0.4);   // convés
  m(new THREE.BoxGeometry(3, 0.25, 0.4), '#4a2c17', 0, 1.1, -3.0);    // popa
  m(new THREE.CylinderGeometry(0.1, 0.14, 6.5, 8), '#4a2c17', 0, 4.2, 0.6);
  const vela = m(new THREE.BoxGeometry(3.6, 3.8, 0.06), velaCor, 0, 4.6, 0.85);
  m(new THREE.BoxGeometry(1.1, 0.7, 0.05), '#161616', 0.6, 7.7, 0.6); // bandeira
  m(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 10), '#4a2c17', 0, 1.9, -2.2).rotation.x = Math.PI / 2; // leme
  vela.userData.vela = true;
  return g;
}

export class Barco {
  constructor(x, z, rot, cor) {
    this.x = x; this.z = z; this.rot = rot; this.v = 0; this.y = 0;
    this.piloto = false;
    this.malha = criarBarco(cor);
    this.roll = 0; this.pitch = 0;
  }
  // entrada: { frente, tras, esq, dir, turbo }
  atualizar(dt, t, ent) {
    if (this.piloto && ent) {
      const max = ent.turbo ? 34 : 22;
      if (ent.frente) this.v = Math.min(max, this.v + 16 * dt);
      else if (ent.tras) this.v = Math.max(-7, this.v - 18 * dt);
      else this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), 5 * dt);
      const giro = (ent.esq ? 1 : 0) - (ent.dir ? 1 : 0);
      this.rot += giro * 1.1 * dt * Math.min(1, Math.abs(this.v) / 6 + 0.2) * Math.sign(this.v || 1);
      this.roll += ((-giro * Math.min(1, Math.abs(this.v) / 20) * 0.2) - this.roll) * 0.1;
    } else {
      this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), 8 * dt);
      this.roll *= 0.9;
    }
    if (this.v) {
      const sx = Math.sin(this.rot), cz = Math.cos(this.rot);
      const nx = this.x + sx * this.v * dt, nz = this.z + cz * this.v * dt;
      // pontos do casco: se algum bater em terra, para (sem atravessar)
      const pts = [[0, 0], [0, 3.6], [0, -3], [1.5, 0.5], [-1.5, 0.5]];
      let bateu = false;
      for (const [lx, lz] of pts) {
        const wx = nx + cz * lx + sx * lz, wz = nz - sx * lx + cz * lz;
        if (alturaChao(wx, wz) > -0.5 || Math.hypot(wx, wz) > MUNDO.raio) { bateu = true; break; }
      }
      if (bateu) this.v *= -0.25; else { this.x = nx; this.z = nz; }
    }
    // balanço nas ondas
    const sx = Math.sin(this.rot), cz = Math.cos(this.rot);
    const yc = waveY(this.x, this.z, t);
    const yf = waveY(this.x + sx * 3, this.z + cz * 3, t), yt = waveY(this.x - sx * 3, this.z - cz * 3, t);
    this.y = yc + 0.1;
    this.pitch = Math.atan2(yt - yf, 6);
    const m = this.malha;
    m.position.set(this.x, this.y, this.z);
    m.rotation.set(0, 0, 0);
    m.rotateY(this.rot); m.rotateX(this.pitch); m.rotateZ(this.roll);
  }
}
