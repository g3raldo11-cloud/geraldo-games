// ============================================================
// Lote: junta milhares de formas (caixas, cones, copas de árvore,
// rochas, prédios...) em poucas "InstancedMesh" — assim o mundo fica
// leve para o PC. Posições são de MUNDO. y = base (exceto esferas).
// Materiais PBR com sombras; "predio" tem fachada com janelas (shader).
// ============================================================
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// Esfera irregular suave (copa de árvore / rocha)
function blob(detalhe, amp, semente) {
  let g = new THREE.IcosahedronGeometry(1, detalhe);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const r = 1 + amp * (Math.sin(x * 3.1 + semente) * Math.cos(y * 2.7 - semente) + Math.sin(z * 3.7 + y * 1.3 + semente * 2) * 0.7);
    p.setXYZ(i, x * r, y * r, z * r);
  }
  g.computeVertexNormals();
  return g;
}

const GEOS = {
  caixa: () => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
  predio: () => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
  cone: () => new THREE.ConeGeometry(1, 1, 12).translate(0, 0.5, 0),
  piramide: () => new THREE.ConeGeometry(0.7071, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0),
  cilindro: () => new THREE.CylinderGeometry(1, 1, 1, 14).translate(0, 0.5, 0),
  esfera: () => new THREE.SphereGeometry(1, 14, 10),
  octaedro: () => blob(1, 0.28, 2.0),
  copa: () => blob(2, 0.16, 1.0),
  rocha: () => blob(2, 0.3, 4.0),
};
const cacheGeo = {};
let matBase, matNeon, matPredio, kNeon = 1;

// Brilho do neon/lava/lâmpadas (o pós-processamento passa de 1 para brilhar).
export function intensidadeNeon(k) { kNeon = k; if (matNeon) matNeon.color.setScalar(k); }

// Neon, lava e lâmpadas: alfa acima de 1 marca "isto é luz" para o brilho do
// pós-processamento (some com a névoa ao longe).
function criarMatNeon() {
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(kNeon, kNeon, kNeon) });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', `#include <fog_fragment>
      #ifdef USE_FOG
        gl_FragColor.a = 2.0 - fogFactor;
      #else
        gl_FragColor.a = 2.0;
      #endif`);
  };
  return m;
}

// Material com fachada de prédio (janelas, reboco, telhado) feita no shader
function criarMatPredio() {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 wpp = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
        vWP = wpp.xyz;
        vWN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWP; varying vec3 vWN; float vJanela;
        float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vJanela = 0.0;
        vec3 wn = normalize(vWN);
        float grao = h21(floor(vWP.xz*3.0 + vWP.y*3.0));
        diffuseColor.rgb *= 0.93 + 0.07*grao;
        if (abs(wn.y) < 0.5) {
          float u = abs(wn.x) > abs(wn.z) ? vWP.z : vWP.x;
          vec2 cel = vec2(u/3.6, vWP.y/3.4);
          vec2 f = fract(cel); vec2 id = floor(cel);
          float jan = step(0.2, f.x) * step(f.x, 0.8) * step(0.3, f.y) * step(f.y, 0.82);
          float moldura = jan - step(0.26, f.x)*step(f.x, 0.74)*step(0.36, f.y)*step(f.y, 0.78);
          vec3 vidro = mix(vec3(0.05,0.09,0.13), vec3(0.42,0.58,0.7), h21(id)*h21(id+3.7));
          diffuseColor.rgb = mix(diffuseColor.rgb, vidro, jan);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*0.55, moldura);
          vJanela = jan * (1.0 - moldura);
          diffuseColor.rgb *= mix(0.78, 1.0, smoothstep(0.0, 6.0, vWP.y - 2.5));
        } else if (wn.y > 0.5) {
          diffuseColor.rgb = mix(diffuseColor.rgb*0.45, vec3(0.3), 0.5) * (0.85 + 0.3*grao);
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.06, vJanela);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.4, vJanela);`);
  };
  return m;
}

export class Lote {
  constructor() { this.l = {}; }
  add(tipo, cor, x, y, z, sx, sy, sz, ry = 0, neon = false, rx = 0, rz = 0) {
    const k = (neon ? 'n_' : 't_') + tipo;
    (this.l[k] ||= []).push([cor, x, y, z, sx, sy, sz, ry, rx, rz]);
  }
  caixa(cor, x, y, z, w, h, d, ry = 0, neon = false) { this.add('caixa', cor, x, y, z, w, h, d, ry, neon); }
  predio(cor, x, y, z, w, h, d) { this.add('predio', cor, x, y, z, w, h, d); }
  cil(cor, x, y, z, r, h, neon = false) { this.add('cilindro', cor, x, y, z, r, h, r, 0, neon); }
  cone(cor, x, y, z, r, h, neon = false) { this.add('cone', cor, x, y, z, r, h, r, 0, neon); }
  piramide(cor, x, y, z, w, h, d, ry = 0) { this.add('piramide', cor, x, y, z, w, h, d, ry); }
  esf(cor, x, y, z, r, neon = false, sy = 1) { this.add('esfera', cor, x, y, z, r, r * sy, r, 0, neon); }
  octa(cor, x, y, z, r, sy = 1, ry = 0) { this.add('octaedro', cor, x, y, z, r, r * sy, r, ry); }
  copa(cor, x, y, z, r, sy = 0.85, ry = 0) { this.add('copa', cor, x, y, z, r, r * sy, r, ry); }
  rocha(cor, x, y, z, r, sy = 0.7, ry = 0) { this.add('rocha', cor, x, y, z, r, r * sy, r * 0.9, ry); }

  construir(pai) {
    matBase ||= new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.88, metalness: 0 });
    matNeon ||= criarMatNeon();
    matPredio ||= criarMatPredio();
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ');
    const p = new THREE.Vector3(), s = new THREE.Vector3(), cor = new THREE.Color();
    for (const [k, itens] of Object.entries(this.l)) {
      const tipo = k.slice(2), neon = k[0] === 'n';
      const geo = (cacheGeo[tipo] ||= GEOS[tipo]());
      const mesh = new THREE.InstancedMesh(geo, neon ? matNeon : tipo === 'predio' ? matPredio : matBase, itens.length);
      itens.forEach(([c, x, y, z, sx, sy, sz, ry, rx, rz], i) => {
        e.set(rx, ry, rz); q.setFromEuler(e);
        m4.compose(p.set(x, y, z), q, s.set(sx, sy, sz));
        mesh.setMatrixAt(i, m4);
        mesh.setColorAt(i, cor.set(c));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      if (!neon) { mesh.castShadow = true; mesh.receiveShadow = true; }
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
