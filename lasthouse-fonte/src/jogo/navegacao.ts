import * as THREE from 'three';
import { PASSAGENS, zonaDe, type Zona, type Passagem, type Porta } from '../mundo/casa';
import type { Mundo } from '../mundo/colisao';

// Para onde um monstro anda para chegar até alguém: atravessa os cômodos pelas portas
// (busca em largura entre as zonas) e, do lado de fora, contorna a casa pelos cantos.

const CANTOS_FORA = [
  new THREE.Vector3(-7.85, 0, 2.6), new THREE.Vector3(2.95, 0, 2.6), new THREE.Vector3(2.95, 0, -5.45),
  new THREE.Vector3(-7.85, 0, -5.45), new THREE.Vector3(-2.8, 0, -5.45), new THREE.Vector3(-5.15, 0, 2.65),
  new THREE.Vector3(0.75, 0, -5.45), new THREE.Vector3(2.95, 0, -1.6),
];

export interface Passo { ponto: THREE.Vector3; porta: Porta | null }

export class Navegacao {
  constructor(private mundo: Mundo, private portas: Record<string, Porta>) {}

  private caminhoZonas(a: Zona, b: Zona): Passagem[] | null {
    if (a === b) return [];
    const ant = new Map<Zona, { de: Zona; p: Passagem }>();
    const fila: Zona[] = [a];
    const visto = new Set<Zona>([a]);
    while (fila.length) {
      const z = fila.shift()!;
      for (const p of PASSAGENS) {
        const viz = p.a === z ? p.b : p.b === z ? p.a : null;
        if (!viz || visto.has(viz)) continue;
        visto.add(viz);
        ant.set(viz, { de: z, p });
        if (viz === b) {
          const out: Passagem[] = [];
          let cur: Zona = b;
          while (cur !== a) { const x = ant.get(cur)!; out.unshift(x.p); cur = x.de; }
          return out;
        }
        fila.push(viz);
      }
    }
    return null;
  }

  // do lado de fora: vai direto se enxerga o alvo, senão pelo canto da casa que dá o menor caminho
  private rotaFora(de: THREE.Vector3, para: THREE.Vector3): THREE.Vector3 {
    if (this.mundo.enxerga(de, para)) return para;
    const nos = [de, ...CANTOS_FORA, para];
    const n = nos.length;
    const dist = new Array(n).fill(Infinity);
    const ant = new Array(n).fill(-1);
    const feito = new Array(n).fill(false);
    dist[0] = 0;
    for (let k = 0; k < n; k++) {
      let u = -1;
      for (let i = 0; i < n; i++) if (!feito[i] && (u < 0 || dist[i] < dist[u])) u = i;
      if (u < 0 || dist[u] === Infinity) break;
      feito[u] = true;
      if (u === n - 1) break;
      for (let v = 1; v < n; v++) {
        if (feito[v] || v === u) continue;
        const d = nos[u].distanceTo(nos[v]);
        if (dist[u] + d < dist[v] && this.mundo.enxerga(nos[u], nos[v])) { dist[v] = dist[u] + d; ant[v] = u; }
      }
    }
    if (ant[n - 1] < 0) return para;
    let v = n - 1;
    while (ant[v] !== 0 && ant[v] >= 0) v = ant[v];
    return nos[v];
  }

  // próximo ponto a seguir (e a porta que está no caminho, se houver)
  proximo(de: THREE.Vector3, para: THREE.Vector3): Passo {
    const za = zonaDe(de.x, de.z), zb = zonaDe(para.x, para.z);
    if (za === zb) return { ponto: za === 'fora' ? this.rotaFora(de, para) : para, porta: null };
    const cam = this.caminhoZonas(za, zb);
    if (!cam || !cam.length) return { ponto: para, porta: null };
    const p = cam[0];
    const lado = p.a === za ? p.pa : p.pb;
    const outro = p.a === za ? p.pb : p.pa;
    const porta = p.porta ? this.portas[p.porta] ?? null : null;
    // perto da passagem ou já atravessando (entre o ponto deste lado e o do outro, perto da linha): segue
    const dLado = Math.hypot(de.x - lado.x, de.z - lado.z);
    const ux = outro.x - lado.x, uz = outro.z - lado.z;
    const comp2 = ux * ux + uz * uz || 1;
    const t = ((de.x - lado.x) * ux + (de.z - lado.z) * uz) / comp2;
    const lateral = Math.abs((de.x - lado.x) * uz - (de.z - lado.z) * ux) / Math.sqrt(comp2);
    if (dLado < 0.45 || (t > -0.05 && t < 1.2 && lateral < 0.5)) return { ponto: outro, porta };
    if (za === 'fora') return { ponto: this.rotaFora(de, lado), porta: dLado < 1.6 ? porta : null };
    return { ponto: lado, porta: dLado < 1.6 ? porta : null };
  }

  // desvio de troncos e móveis à frente (soma uma força para o lado)
  desviar(de: THREE.Vector3, dirX: number, dirZ: number, raio: number): [number, number] {
    let ox = 0, oz = 0;
    for (const c of this.mundo.circulos) {
      const rx = c.x - de.x, rz = c.z - de.z;
      const frente = rx * dirX + rz * dirZ;
      if (frente < 0 || frente > 1.6) continue;
      const lat = rx * -dirZ + rz * dirX;
      const folga = c.r + raio + 0.25;
      if (Math.abs(lat) > folga) continue;
      const s = lat >= 0 ? -1 : 1; // passa pelo lado de fora do tronco
      const k = (1 - frente / 1.6) * (1 - Math.abs(lat) / folga);
      ox += -dirZ * s * k * 1.6;
      oz += dirX * s * k * 1.6;
    }
    return [ox, oz];
  }
}
