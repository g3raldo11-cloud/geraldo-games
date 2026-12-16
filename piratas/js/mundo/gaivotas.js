// ============================================================
// Gaivotas voando em círculos sobre o porto e as praias das ilhas.
// Um único InstancedMesh; o bater de asas é feito no shader.
// ============================================================
import * as THREE from 'three';
import { rng } from './lote.js';

const TEMPO = { value: 0 };

function geometriaGaivota() {
  // corpo fino + duas asas (em "M" leve), no plano XZ, bico para +Z
  const p = [
    // corpo
    0, 0, 0.55, -0.09, 0, 0, 0.09, 0, 0,
    0, 0, -0.5, 0.09, 0, 0, -0.09, 0, 0,
    // asa esquerda (duas partes)
    -0.08, 0, 0.12, -0.55, 0.06, 0.08, -0.08, 0, -0.14,
    -0.55, 0.06, 0.08, -1.05, 0, -0.12, -0.08, 0, -0.14,
    // asa direita
    0.08, 0, 0.12, 0.08, 0, -0.14, 0.55, 0.06, 0.08,
    0.55, 0.06, 0.08, 0.08, 0, -0.14, 1.05, 0, -0.12,
  ];
  const cores = [];
  for (let i = 0; i < p.length; i += 3) {
    const ponta = Math.abs(p[i]) > 0.9; // ponta da asa cinza-escura
    const c = ponta ? [0.25, 0.27, 0.3] : [0.96, 0.96, 0.95];
    cores.push(...c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
  g.computeVertexNormals();
  return g;
}

export function criarGaivotas(cena, ilhas) {
  const R = rng(4242);
  const bandos = [];
  // porto da cidade: bando grande; cada ilha: um bandinho na praia
  for (const il of ilhas) {
    const n = il.id === 'cidade' ? 12 : 3;
    const cx = il.id === 'cidade' ? 120 : il.x, cz = il.id === 'cidade' ? 0 : il.z;
    for (let i = 0; i < n; i++) {
      bandos.push({
        cx: cx + (R() - 0.5) * 30, cz: cz + (R() - 0.5) * 30,
        r: (il.id === 'cidade' ? 25 : il.raio * 0.8) + R() * 30, h: 16 + R() * 18,
        w: (0.18 + R() * 0.16) * (R() < 0.5 ? 1 : -1), fase: R() * Math.PI * 2, esc: 0.8 + R() * 0.35,
      });
    }
  }
  const geo = geometriaGaivota();
  const fases = new Float32Array(bandos.map((b) => b.fase * 3));
  geo.setAttribute('aFase', new THREE.InstancedBufferAttribute(fases, 1));
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTempo = TEMPO;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTempo; attribute float aFase;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float bate = sin( uTempo * 7.0 + aFase );
        // às vezes plana (asas paradas um pouco para cima)
        float plana = smoothstep( 0.3, 0.8, sin( uTempo * 0.45 + aFase * 0.7 ) );
        transformed.y += mix( bate * 0.5, 0.12, plana ) * abs( transformed.x );`);
  };
  const mesh = new THREE.InstancedMesh(geo, mat, bandos.length);
  mesh.frustumCulled = false;
  cena.add(mesh);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), s = new THREE.Vector3();
  return {
    atualizar(t) {
      TEMPO.value = t;
      bandos.forEach((b, i) => {
        const a = b.fase + t * b.w;
        p.set(b.cx + Math.cos(a) * b.r, b.h + Math.sin(t * 0.4 + b.fase) * 2.5, b.cz + Math.sin(a) * b.r);
        // voa na direção da tangente do círculo, inclinando para dentro da curva
        const dir = Math.sign(b.w);
        e.set(Math.sin(t * 0.4 + b.fase) * 0.08, Math.atan2(-Math.sin(a) * dir, Math.cos(a) * dir), -0.35 * dir);
        q.setFromEuler(e);
        mesh.setMatrixAt(i, m4.compose(p, q, s.setScalar(b.esc)));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
