import * as THREE from 'three';
import type { Humano } from '../personagens/humano';
import type { Cenario } from './cenario';
import { Iluminado, iluminar } from './iluminar';
import { MAX_CAPSULAS, MAX_VULTOS } from './tinta';

// Quem faz sombra na casa. Cada corpo é um punhado de cápsulas entre os ossos, em posição do mundo.
export interface Corpo {
  raiz: THREE.Object3D;
  ilum: Iluminado;
  // escreve as cápsulas a partir da posição "o" (8 números cada) e devolve quantas foram
  capsulas(para: Float32Array, o: number): number;
}

const PARTES: [string, string, number][] = [
  ['upperarm01', 'lowerarm01', 0.045], ['lowerarm01', 'wrist', 0.036], ['upperleg01', 'lowerleg01', 0.07], ['lowerleg01', 'foot', 0.048],
];
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion();
// o corpo de uma pessoa: tronco, cabeça, braços e pernas
export function capsulasDe(h: Humano, tronco = 0.125, grosso = 1): Corpo['capsulas'] {
  return (para, o) => {
    if (!h.ossos.size) return 0;
    const e = h.raiz.scale.x * grosso;
    let n = 0;
    const por = (a: THREE.Vector3, b: THREE.Vector3, r: number): void => { para.set([a.x, a.y, a.z, r * e, b.x, b.y, b.z, 0], o + n++ * 8); };
    por(h.posOsso('spine05', _a), h.posOsso('spine01', _b), tronco);
    const cab = h.ossos.get('head')!; h.posOsso('head', _a); _b.set(0, 1, 0).applyQuaternion(cab.getWorldQuaternion(_q));
    por(_a.addScaledVector(_b, 0.05 * e), _b.multiplyScalar(0.075 * e).add(_a), 0.088);
    for (const l of ['L', 'R']) for (const [de, ate, r] of PARTES) por(h.posOsso(`${de}.${l}`, _a), h.posOsso(`${ate}.${l}`, _b), r);
    return n;
  };
}

export class Vultos {
  private v = new THREE.Vector3();
  readonly corpos: Corpo[] = [];
  constructor(private c: Cenario) {}

  // quem anda pela casa passa a receber a luz dela (e a fazer sombra, se tiver cápsulas)
  entrar(raiz: THREE.Object3D, capsulas: Corpo['capsulas'] = () => 0): Corpo { const q = { raiz, ilum: new Iluminado(this.c), capsulas }; this.corpos.push(q); return q; }
  // o material de quem acabou de chegar (depois de o modelo entrar)
  pintar(q: Corpo, ...mais: THREE.Object3D[]): void { for (const r of [q.raiz, ...mais]) iluminar(r, this.c, q.ilum); }

  quadro(dt: number, olho: THREE.Vector3): void {
    for (const q of this.corpos) if (q.raiz.visible) { q.raiz.getWorldPosition(this.v); q.ilum.atualizar(dt, this.v.x, this.v.z); }
    this.atualizar(this.corpos, olho);
  }

  // "corpos" em ordem: o primeiro é o Pablo; dos outros entram os mais perto de quem olha
  private atualizar(corpos: Corpo[], olho: THREE.Vector3): void {
    const { uCaps, uVulto, uVultoFaixa } = this.c;
    const dist = (q: Corpo): number => q.raiz.getWorldPosition(this.v).distanceToSquared(olho);
    const lista = [corpos[0], ...corpos.slice(1).filter((q) => q.raiz.visible).map((q) => ({ q, d: dist(q) })).sort((a, b) => a.d - b.d).map((x) => x.q)];
    for (const q of corpos) q.ilum.u.qMeu.value = -1;
    let n = 0, o = 0;
    for (const q of lista) {
      if (n >= MAX_VULTOS || o > MAX_CAPSULAS - 10) break;
      const k = q.raiz.visible ? q.capsulas(uCaps, o * 8) : 0;
      if (!k) { if (q === corpos[0]) { uVulto.fill(0, 0, 4); uVultoFaixa[0] = uVultoFaixa[1] = 0; n = 1; } continue; }
      // esfera em volta de tudo, para descartar rápido
      let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
      for (let i = o * 8; i < (o + k) * 8; i += 4) { x0 = Math.min(x0, uCaps[i]); x1 = Math.max(x1, uCaps[i]); y0 = Math.min(y0, uCaps[i + 1]); y1 = Math.max(y1, uCaps[i + 1]); z0 = Math.min(z0, uCaps[i + 2]); z1 = Math.max(z1, uCaps[i + 2]); }
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2; let R = 0;
      for (let i = o; i < o + k; i++) for (const j of [0, 4]) R = Math.max(R, Math.hypot(uCaps[i * 8 + j] - cx, uCaps[i * 8 + j + 1] - cy, uCaps[i * 8 + j + 2] - cz) + uCaps[i * 8 + 3]);
      uVulto.set([cx, cy, cz, R], n * 4); uVultoFaixa[n * 2] = o; uVultoFaixa[n * 2 + 1] = o + k;
      q.ilum.u.qMeu.value = n;
      n++; o += k;
    }
    this.c.comuns.uVultos.value = n;
  }
}
