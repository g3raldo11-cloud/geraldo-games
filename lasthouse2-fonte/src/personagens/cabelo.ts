import * as THREE from 'three';

// Cabelo comprido solto. Cada mecha tem um ponto de apoio (onde larga da cabeça); dali para baixo ela gira para onde
// a gravidade puxa, vista de dentro da cabeça. Assim o cabelo cai reto mesmo com a cabeça deitada, e atrasa um pouco
// quando a cabeça mexe. A cortina da frente também abre uma fresta: a mecha inteira vai para o lado, nada é cortado.

export const VERTICE_SOLTO_PARS = /* glsl */`
attribute vec4 raizFio; // apoio (metros, pose de descanso) e quanto a mecha está solta naquele ponto
attribute float xFio;   // de que lado do rosto a mecha passa
uniform vec3 uQueda;
uniform vec4 uAbertura; // centro x, meia largura, centro y, meia altura
vec3 girarFio( vec3 v, float w ) {
  vec3 q = uQueda; if ( raizFio.z > 0.0 ) q = normalize( vec3( q.x, q.y, max( q.z, - 0.04 ) ) );
  vec3 e = cross( vec3( 0.0, - 1.0, 0.0 ), q ); float s = length( e ); if ( s < 1e-4 ) return v;
  float a = atan( s, - q.y ) * w; e /= s; float c = cos( a );
  return v * c + cross( e, v ) * sin( a ) + e * dot( e, v ) * ( 1.0 - c );
}`;
export const VERTICE_SOLTO_NORMAL = '#include <beginnormal_vertex>\n objectNormal = girarFio( objectNormal, raizFio.w );';
export const VERTICE_SOLTO_POS = /* glsl */`#include <begin_vertex>
 {
   float janela = smoothstep( uAbertura.w, uAbertura.w * 0.45, abs( transformed.y - uAbertura.z ) ) * step( 0.0, raizFio.z );
   float dx = xFio - uAbertura.x; transformed.x += ( dx < 0.0 ? - 1.0 : 1.0 ) * max( 0.0, uAbertura.y - abs( dx ) ) * janela;
   transformed = raizFio.xyz + girarFio( transformed - raizFio.xyz, raizFio.w );
 }`;

export class CabeloSolto {
  readonly uQueda = { value: new THREE.Vector3(0, -1, 0) };
  readonly uAbertura = { value: new THREE.Vector4(0, 0, 0, 0.1) };
  private pos = new THREE.Vector3();
  private antes = new THREE.Vector3();
  private vel = new THREE.Vector3();
  private balanco = new THREE.Vector3();
  private vBal = new THREE.Vector3();
  private primeira = true;
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private t = new THREE.Vector3();
  private s = new THREE.Vector3();
  private inversa: THREE.Matrix4;

  // yApoio: altura (na pose de descanso) onde a mecha larga da cabeça; comeca: quantos metros até ficar toda solta
  constructor(malha: THREE.SkinnedMesh, private osso: THREE.Object3D, yApoio: number, yRosto: number, comeca = 0.16) {
    const g = malha.geometry;
    const p = g.getAttribute('position'), uv = g.getAttribute('uv'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight');
    const nCabeca = malha.skeleton.bones.indexOf(osso as THREE.Bone);
    this.inversa = malha.skeleton.boneInverses[Math.max(0, nCabeca)];
    const raiz = new Float32Array(p.count * 4), xf = new Float32Array(p.count);
    const fecha = (a: number, b: number): void => {
      if (b <= a) return;
      // a mecha só balança se estiver toda presa na cabeça (as de trás acompanham as costas)
      let livre = true;
      for (let i = a; i < b && livre; i++) for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > 0.02 && si.getComponent(i, k) !== nCabeca) livre = false;
      let ax = 0, ay = 0, az = 0, n = 0, sx = 0, ns = 0;
      for (let i = a; i < b; i++) {
        const y = p.getY(i);
        if (Math.abs(y - yRosto) < 0.05) { sx += p.getX(i); ns++; }
        if (y < yApoio && n < 4) { ax += p.getX(i); ay += y; az += p.getZ(i); n++; }
      }
      if (!n) livre = false; else { ax /= n; ay /= n; az /= n; }
      const x = ns ? sx / ns : ax;
      for (let i = a; i < b; i++) {
        const w = livre ? THREE.MathUtils.smoothstep(ay - p.getY(i), -0.01, comeca) : 0;
        raiz.set([ax, ay, az, w], i * 4); xf[i] = az > 0 ? x : 9;
      }
    };
    let ini = 0;
    for (let i = 1; i <= p.count; i++) if (i === p.count || uv.getY(i) < uv.getY(i - 1) - 0.5) { fecha(ini, i); ini = i; }
    g.setAttribute('raizFio', new THREE.BufferAttribute(raiz, 4));
    g.setAttribute('xFio', new THREE.BufferAttribute(xf, 1));
    malha.frustumCulled = false;
  }

  abrir(centroX: number, meiaLargura: number, centroY: number, meiaAltura: number): void { this.uAbertura.value.set(centroX, meiaLargura, centroY, meiaAltura); }

  atualizar(dt: number): void {
    this.osso.updateWorldMatrix(true, false);
    this.m4.copy(this.osso.matrixWorld).multiply(this.inversa).decompose(this.t, this.q, this.s);
    this.osso.getWorldPosition(this.pos);
    if (this.primeira || dt <= 0 || this.pos.distanceToSquared(this.antes) > 0.6) { this.primeira = false; this.balanco.set(0, 0, 0); this.vBal.set(0, 0, 0); this.vel.set(0, 0, 0); } else {
      const h = Math.min(dt, 0.05);
      this.vel.copy(this.pos).sub(this.antes).divideScalar(Math.max(dt, 1e-3));
      // mola amortecida: o cabelo fica para trás e volta balançando
      this.t.copy(this.vel).multiplyScalar(-0.28).clampLength(0, 0.9).sub(this.balanco).multiplyScalar(60);
      this.vBal.addScaledVector(this.t, h).multiplyScalar(Math.exp(-6 * h));
      this.balanco.addScaledVector(this.vBal, h);
    }
    this.antes.copy(this.pos);
    this.uQueda.value.set(0, -1, 0).add(this.balanco).normalize().applyQuaternion(this.q.invert());
  }
}
