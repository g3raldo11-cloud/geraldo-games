import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// Leitura dos pacotes da casa: um índice em JSON na frente e os pedaços atrás.

export interface Pacote<T> { indice: T & { arquivos: Record<string, [number, number]> }; pega(nome: string): Uint8Array<ArrayBuffer> | null }

export function abrirPacote<T>(b: ArrayBuffer): Pacote<T> {
  const n = new DataView(b).getUint32(0, true);
  const indice = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as Pacote<T>['indice'];
  return { indice, pega: (nome) => { const a = indice.arquivos[nome]; return a ? new Uint8Array(b, 4 + n + a[0], a[1]) : null; } };
}

export interface FichaMalha {
  nome: string; tipo: 'fixo' | 'movel' | 'mata' | 'chao'; alfa: number; nv: number; nt: number;
  min: [number, number, number]; esc: number; pivo?: [number, number, number]; ry?: number;
  partes: Record<string, [number, number, number]>;
}
export interface Malhas { malhas: FichaMalha[]; caixas?: [number, number, number, number, number, number, string][]; arvores?: number[][] }

const gunzip = async (b: ArrayBuffer): Promise<ArrayBuffer> => new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();

// As posições vêm em números inteiros de 0 a 65535 dentro da caixa da malha: quem usa a geometria põe
// "min" e "esc" na posição e na escala do objeto.
export async function abrirMalhas(b: ArrayBuffer): Promise<{ indice: Malhas; geo: (f: FichaMalha) => THREE.BufferGeometry }> {
  await MeshoptDecoder.ready;
  const cru = await gunzip(b);
  const n = new DataView(cru).getUint32(0, true);
  const indice = JSON.parse(new TextDecoder().decode(new Uint8Array(cru, 4, n))) as Malhas;
  const base = 4 + n;
  const geo = (f: FichaMalha): THREE.BufferGeometry => {
    const g = new THREE.BufferGeometry();
    const le = (k: string): ArrayBuffer => {
      const [o, t, s] = f.partes[k];
      const para = new Uint8Array(f.nv * s);
      MeshoptDecoder.decodeVertexBuffer(para, f.nv, s, new Uint8Array(cru, base + o, t));
      return para.buffer;
    };
    const pos = new Uint16Array(le('pos'));
    g.setAttribute('position', new THREE.BufferAttribute(pos, 4, true));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(le('nor')), 4, true));
    g.setAttribute('uv0', new THREE.BufferAttribute(new Int16Array(le('uv0')), 2, false));
    g.setAttribute('cor', new THREE.BufferAttribute(new Uint8Array(le('cor')), 4, true));
    g.setAttribute('dad', new THREE.BufferAttribute(new Uint8Array(le('dad')), 4, false));
    if (f.partes.uv1) g.setAttribute('uv1', new THREE.BufferAttribute(new Uint16Array(le('uv1')), 2, true));
    const [o, t] = f.partes.idx;
    const largo = f.nv > 65535;
    const ix = new Uint8Array(f.nt * 3 * (largo ? 4 : 2));
    MeshoptDecoder.decodeIndexBuffer(ix, f.nt * 3, largo ? 4 : 2, new Uint8Array(cru, base + o, t));
    g.setIndex(new THREE.BufferAttribute(largo ? new Uint32Array(ix.buffer) : new Uint16Array(ix.buffer), 1));
    const mi = [65535, 65535, 65535], ma = [0, 0, 0];
    for (let i = 0; i < pos.length; i += 4) for (let k = 0; k < 3; k++) { const v = pos[i + k]; if (v < mi[k]) mi[k] = v; if (v > ma[k]) ma[k] = v; }
    g.boundingBox = new THREE.Box3(new THREE.Vector3().fromArray(mi).divideScalar(65535), new THREE.Vector3().fromArray(ma).divideScalar(65535));
    g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    return g;
  };
  return { indice, geo };
}
