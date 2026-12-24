import * as THREE from 'three';
import { abrirPacote } from './pacote';

// Sondas: em cada cômodo há uma grade de pontos onde a luz foi calculada de verdade, nas seis direções.
// Quem anda pela casa (Pablo, monstros, portas) é iluminado por elas. Aqui os canais de cada lâmpada são
// somados com a força de agora, e o resultado vai para uma textura 3D que os materiais consultam.

export const COMODOS = ['quarto', 'corredor', 'banheiro', 'sala', 'frente', 'fundos'] as const;
export type Comodo = (typeof COMODOS)[number];
type Grade = [number, number, number, number, number, number, number, number, number]; // x0 x1 nx z0 z1 nz y0 y1 ny
interface Indice { grades: Partial<Record<Comodo, Grade>> }

const NX = 13, NZ = 13, NY = 4, FACES = 6;
const N = COMODOS.length;

function meio(h: number): number {
  const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, m = h & 1023;
  return e === 0 ? s * m * 2 ** -24 : e === 31 ? 65000 : s * (1 + m / 1024) * 2 ** (e - 15);
}

export interface Direto { canal: number; cheia?: boolean; analitico: (x: number, y: number, z: number) => number }

export class Sondas {
  readonly tex: THREE.Data3DTexture;
  readonly vis: THREE.Data3DTexture;
  readonly uMin: THREE.Vector4[] = [];
  readonly uPasso: THREE.Vector4[] = [];
  readonly uFim: THREE.Vector4[] = [];
  private dados = new Uint16Array(NX * NZ * NY * FACES * N * 4);
  private visto = new Uint8Array(NX * NZ * NY * N * 4).fill(255);
  // por cômodo: [canal][sonda*6+face], já com a parte direta de quem não é foco
  private canais: (Float32Array[] | null)[] = COMODOS.map(() => null);
  private soma: Float32Array[] = COMODOS.map(() => new Float32Array(0));
  private grades: (Grade | null)[] = COMODOS.map(() => null);

  constructor() {
    this.tex = new THREE.Data3DTexture(this.dados, NX, NZ, NY * FACES * N);
    this.tex.format = THREE.RGBAFormat; this.tex.type = THREE.HalfFloatType;
    this.vis = new THREE.Data3DTexture(this.visto, NX, NZ, NY * N);
    this.vis.format = THREE.RGBAFormat; this.vis.type = THREE.UnsignedByteType;
    for (const t of [this.tex, this.vis]) { t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.needsUpdate = true; }
    for (let i = 0; i < N; i++) { this.uMin.push(new THREE.Vector4(0, 0, 0, 1)); this.uPasso.push(new THREE.Vector4(1, 1, 1, 1)); this.uFim.push(new THREE.Vector4(1, 1, 1, 1)); }
  }

  // "focos": as lâmpadas cuja luz direta o material calcula ponto a ponto (até 4 por cômodo). Delas a sonda
  // só guarda o quanto o caminho está livre (a sombra das paredes); o resto entra pronto na soma.
  abrir(b: ArrayBuffer, focos: Record<Comodo, (Direto | null)[]>): void {
    const p = abrirPacote<Indice>(b);
    const le = (nome: string, n: number): Float32Array | null => {
      const u = p.pega(nome); if (!u) return null;
      const m = new Uint16Array(u.slice().buffer), f = new Float32Array(n);
      for (let i = 0; i < n; i++) f[i] = meio(m[i]);
      return f;
    };
    COMODOS.forEach((q, iq) => {
      const g = p.indice.grades[q]; if (!g) return;
      const [x0, x1, nx, z0, z1, nz, y0, y1, ny] = g, ns = nx * nz * ny;
      this.grades[iq] = g;
      this.uMin[iq].set(x0, y0, z0, 1); this.uFim[iq].set(x1, y1, z1, 1);
      this.uPasso[iq].set((nx - 1) / (x1 - x0), (ny - 1) / (y1 - y0), (nz - 1) / (z1 - z0), 1);
      const lista: Float32Array[] = [];
      for (const j of 'abc') {
        const d = le(`${q}_${j}_direta`, ns * 18), v = le(`${q}_${j}_volta`, ns * 18);
        for (let c = 0; c < 3; c++) {
          const a = new Float32Array(ns * 6), n = lista.length, qual = focos[q].findIndex((f) => f?.canal === n);
          if (d && v) for (let i = 0; i < ns * 6; i++) a[i] = v[i * 3 + c] + (qual < 0 ? d[i * 3 + c] : 0);
          if (d && v && qual >= 0) this.medirVista(iq, g, qual, focos[q][qual]!, d, v, c, a);
          lista.push(a);
        }
      }
      this.canais[iq] = lista;
      this.soma[iq] = new Float32Array(ns * 18);
    });
    this.vis.needsUpdate = true;
  }

  // quanto da lâmpada se vê de cada ponto: a luz direta medida dividida pela que chegaria sem nada na frente
  private medirVista(iq: number, g: Grade, qual: number, f: Direto, d: Float32Array, v: Float32Array, c: number, resto: Float32Array): void {
    const [x0, x1, nx, z0, z1, nz, y0, y1, ny] = g;
    for (let iy = 0; iy < ny; iy++) for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
      const s = (iy * nz + iz) * nx + ix;
      let t = 0; for (let k = 0; k < 6; k++) t += d[(s * 6 + k) * 3 + c];
      const cheio = f.analitico(x0 + (x1 - x0) * ix / Math.max(1, nx - 1), y0 + (y1 - y0) * iy / Math.max(1, ny - 1), z0 + (z1 - z0) * iz / Math.max(1, nz - 1));
      let visto = cheio > 1e-9 ? Math.min(1, t / cheio) : 0;
      if (f.cheia) {
        // abajur: a luz atravessa o pano da cúpula, então quase nada é "direto". Parte do clarão vira foco
        let tudo = 0; for (let k = 0; k < 6; k++) tudo += d[(s * 6 + k) * 3 + c] + v[(s * 6 + k) * 3 + c];
        const parte = Math.min(0.6, cheio / Math.max(tudo, 1e-9));
        visto = Math.min(1, parte * tudo / cheio);
        for (let k = 0; k < 6; k++) resto[s * 6 + k] = (d[(s * 6 + k) * 3 + c] + v[(s * 6 + k) * 3 + c]) * (1 - parte);
      }
      this.visto[((iq * NY + iy) * NZ * NX + iz * NX + ix) * 4 + qual] = Math.round(255 * visto);
    }
  }

  // cores: 9 canais por cômodo, em rgb
  somar(q: number, cores: Float32Array): void {
    const lista = this.canais[q], g = this.grades[q]; if (!lista || !g) return;
    const nx = g[2], nz = g[5], ny = g[8], s = this.soma[q];
    s.fill(0);
    lista.forEach((a, c) => {
      const r = cores[c * 3], v = cores[c * 3 + 1], b = cores[c * 3 + 2];
      if (r + v + b < 1e-6) return;
      for (let i = 0, o = 0; i < a.length; i++, o += 3) { const x = a[i]; s[o] += x * r; s[o + 1] += x * v; s[o + 2] += x * b; }
    });
    const para = THREE.DataUtils.toHalfFloat;
    for (let f = 0; f < 6; f++) for (let iy = 0; iy < ny; iy++) for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
      const de = (((iy * nz + iz) * nx + ix) * 6 + f) * 3, o = (((q * FACES + f) * NY + iy) * NZ * NX + iz * NX + ix) * 4;
      this.dados[o] = para(Math.min(60000, s[de])); this.dados[o + 1] = para(Math.min(60000, s[de + 1])); this.dados[o + 2] = para(Math.min(60000, s[de + 2]));
    }
    this.tex.needsUpdate = true;
  }

  // a luz que passa por um ponto (para a câmera ajustar a exposição)
  em(q: number, p: THREE.Vector3, para: THREE.Color): THREE.Color {
    const g = this.grades[q], s = this.soma[q]; if (!g || !s.length) return para.setRGB(0, 0, 0);
    const [x0, x1, nx, z0, z1, nz, y0, y1, ny] = g;
    const i = (v: number, a: number, b: number, n: number): number => Math.max(0, Math.min(n - 1, Math.round((v - a) / (b - a) * (n - 1))));
    const o = ((i(p.y, y0, y1, ny) * nz + i(p.z, z0, z1, nz)) * nx + i(p.x, x0, x1, nx)) * 18;
    let r = 0, v = 0, b = 0; for (let f = 0; f < 18; f += 3) { r += s[o + f]; v += s[o + f + 1]; b += s[o + f + 2]; }
    return para.setRGB(r / 6, v / 6, b / 6);
  }
}

// consulta às sondas dentro dos shaders
export const GLSL_SONDAS = /* glsl */`
uniform highp sampler3D tSondas, tVista;
uniform vec4 uGMin[${N}], uGPasso[${N}];
vec3 gradeEm( int q, vec3 p, float ny ) { vec3 g = ( p - uGMin[q].xyz ) * uGPasso[q].xyz; return vec3( ( g.xz + 0.5 ) / vec2( ${NX}.0, ${NZ}.0 ), clamp( g.y, 0.0, ny ) + 0.5 ); }
uniform vec4 uGFim[${N}];
vec3 dentroDaGrade( int q, vec3 p ) { return clamp( p, uGMin[q].xyz, uGFim[q].xyz ); }
vec3 luzSonda( int q, vec3 p, vec3 n ) {
  vec3 g = gradeEm( q, dentroDaGrade( q, p ), ${NY - 1}.0 ), n2 = n * n; float z0 = float( q * ${FACES * NY} ); const float T = ${NY * FACES * N}.0;
  return n2.x * textureLod( tSondas, vec3( g.xy, ( z0 + ( n.x > 0.0 ? 0.0 : ${NY}.0 ) + g.z ) / T ), 0.0 ).rgb
       + n2.y * textureLod( tSondas, vec3( g.xy, ( z0 + ( n.y > 0.0 ? ${2 * NY}.0 : ${3 * NY}.0 ) + g.z ) / T ), 0.0 ).rgb
       + n2.z * textureLod( tSondas, vec3( g.xy, ( z0 + ( n.z > 0.0 ? ${4 * NY}.0 : ${5 * NY}.0 ) + g.z ) / T ), 0.0 ).rgb;
}
vec4 vistaDosFocos( int q, vec3 p ) { vec3 g = gradeEm( q, dentroDaGrade( q, p ), ${NY - 1}.0 ); return textureLod( tVista, vec3( g.xy, ( float( q * ${NY} ) + g.z ) / ${NY * N}.0 ), 0.0 ); }
`;
