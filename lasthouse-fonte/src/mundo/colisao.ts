import * as THREE from 'three';
import { clamp } from '../util';

// Colisão no plano do chão (XZ) para o jogador e os monstros:
// caixas (paredes, móveis, portas fechadas) e círculos (troncos das árvores).

export interface Circulo { x: number; z: number; r: number }

export class Mundo {
  caixas: THREE.Box3[] = [];
  circulos: Circulo[] = [];
  // área onde dá para andar lá fora (círculo em volta da casa)
  centro = new THREE.Vector2(-2.4, -1.4);
  raioMax = 44;
  // altura do chão (casa = 0; terreno lá fora)
  chao: (x: number, z: number) => number = () => 0;

  // empurra p para fora de tudo (raio = tamanho do corpo)
  colidir(p: THREE.Vector3, raio: number): void {
    const dxc = p.x - this.centro.x, dzc = p.z - this.centro.y;
    const dc = Math.hypot(dxc, dzc);
    if (dc > this.raioMax - raio) { p.x = this.centro.x + (dxc / dc) * (this.raioMax - raio); p.z = this.centro.y + (dzc / dc) * (this.raioMax - raio); }
    for (let volta = 0; volta < 2; volta++) {
      for (const b of this.caixas) {
        if (b.min.y > 1.0) continue; // vazia (porta aberta) ou acima da cabeça
        const cx = clamp(p.x, b.min.x, b.max.x), cz = clamp(p.z, b.min.z, b.max.z);
        const dx = p.x - cx, dz = p.z - cz;
        const d = Math.hypot(dx, dz);
        if (d >= raio) continue;
        if (d > 1e-5) { p.x = cx + (dx / d) * raio; p.z = cz + (dz / d) * raio; }
        else {
          const saidas = [p.x - b.min.x + raio, b.max.x - p.x + raio, p.z - b.min.z + raio, b.max.z - p.z + raio];
          const m = Math.min(...saidas);
          if (m === saidas[0]) p.x = b.min.x - raio; else if (m === saidas[1]) p.x = b.max.x + raio;
          else if (m === saidas[2]) p.z = b.min.z - raio; else p.z = b.max.z + raio;
        }
      }
      for (const c of this.circulos) {
        const dx = p.x - c.x, dz = p.z - c.z;
        const d = Math.hypot(dx, dz), min = c.r + raio;
        if (d < min && d > 1e-5) { p.x = c.x + (dx / d) * min; p.z = c.z + (dz / d) * min; }
      }
    }
  }

  livre(p: THREE.Vector3, raio: number): boolean {
    for (const b of this.caixas) {
      if (b.min.y > 1.0) continue;
      if (p.x > b.min.x - raio && p.x < b.max.x + raio && p.z > b.min.z - raio && p.z < b.max.z + raio) return false;
    }
    for (const c of this.circulos) if (Math.hypot(p.x - c.x, p.z - c.z) < c.r + raio) return false;
    return true;
  }

  // linha de visão no plano (sem atravessar paredes)
  enxerga(a: THREE.Vector3, b: THREE.Vector3): boolean {
    const dir = new THREE.Vector3(b.x - a.x, 0, b.z - a.z);
    const dist = dir.length();
    if (dist < 1e-4) return true;
    dir.divideScalar(dist);
    const ray = new THREE.Ray(new THREE.Vector3(a.x, 0.9, a.z), dir);
    const hit = new THREE.Vector3();
    for (const c of this.caixas) {
      if (c.min.y > 1.0 || c.max.y < 1.5) continue; // só paredes altas e portas
      if (ray.intersectBox(c, hit) && hit.distanceTo(ray.origin) < dist) return false;
    }
    return true;
  }
}
