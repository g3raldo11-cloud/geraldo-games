// ============================================================
// Personagem 3D — usa o modelo feito no Blender pelo dono do jogo
// (assets/personagem/personagem.glb, gerado por
//  ferramentas/converter_personagem.py a partir do Pers.blend).
//
// O modelo tem esqueleto (ossos) e formas moldáveis (morphs) para os
// tipos de corpo. Cada personagem é um clone que recebe as cores da
// customização e ganha rosto, cabelo e chapéu presos ao osso da cabeça.
//
// modeloPronto            -> Promise: esperar antes de construir
// modeloCarregado()       -> true quando o modelo já chegou
// construirPersonagem(ap) -> { grupo, partes }
//   partes: bracoE/D, cotoveloE/D, pernaE/D, joelhoE/D, cabeca, tronco
//   São "pivôs": gire .rotation como se fossem as articulações
//   (x = para a frente/para trás). A pose vai para os ossos sozinha,
//   antes de cada desenho. E = lado -X do modelo, D = lado +X.
// O personagem olha para +Z e tem ~1,85 m de altura.
// ============================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { urlArquivo } from './arquivos.js';
import { clone as clonarComEsqueleto } from 'three/addons/utils/SkeletonUtils.js';
import { Particulas } from './particulas.js';
import { criarPato, criarBonecaMochila } from './modelos.js';

const PI = Math.PI;
const URL_MODELO = urlArquivo('assets/personagem/personagem.glb');

// ---------- Materiais ----------
export function material(cor, rugosidade = 0.85) {
  return new THREE.MeshStandardMaterial({ color: cor, roughness: rugosidade, metalness: 0 });
}
function matPele(cor) {
  const m = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.55, metalness: 0 });
  m.emissive = new THREE.Color(cor).multiplyScalar(0.035); // simula luz atravessando a pele
  return m;
}
// Pele + camisa num só material: a cor do vértice (vinda do modelo) diz
// onde é camisa (R = manga curta, G = manga longa) e onde são luvas (B);
// a borda fica lisa e sem serrilhado. A estampa (ex.: "44") é projetada
// na frente e nas costas da camisa usando a posição do modelo em repouso.
function matCorpo(pele, camisa, o = {}) {
  const m = new THREE.MeshStandardMaterial({ color: pele, roughness: 0.55, metalness: 0, vertexColors: true });
  m.emissive = new THREE.Color(pele).multiplyScalar(0.035);
  const u = {
    uCamisa: { value: new THREE.Color(camisa) },
    uManga: { value: o.mangaLonga ? 1 : 0 },
    uLuva: { value: new THREE.Color(o.luvas || '#000000') }, uTemLuva: { value: o.luvas ? 1 : 0 },
    uEstampa: { value: o.estampa || null }, uTemEstampa: { value: o.estampa ? 1 : 0 },
  };
  m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'varying vec3 vPosBind;\n' + sh.vertexShader
      .replace('#include <morphtarget_vertex>', '#include <morphtarget_vertex>\nvPosBind = transformed;');
    sh.fragmentShader = `uniform vec3 uCamisa; uniform float uManga; uniform vec3 uLuva; uniform float uTemLuva;
      uniform sampler2D uEstampa; uniform float uTemEstampa; varying vec3 vPosBind;
      float borda(float k) { float w = max(fwidth(k) * 0.8, 0.002); return smoothstep(0.5 - w, 0.5 + w, k); }
` + sh.fragmentShader
      .replace('#include <color_fragment>', `
        float camisaK = borda(mix(vColor.r, vColor.g, uManga));
        float luvaK = borda(vColor.b) * uTemLuva;
        vec3 corRoupa = uCamisa;
        if (uTemEstampa > 0.5) {
          bool frente = vPosBind.z > 0.0;
          vec2 cen = frente ? vec2(0.0, 1.31) : vec2(0.0, 1.3);
          vec2 tam = frente ? vec2(0.2, 0.2) : vec2(0.27, 0.27);
          vec2 uv = vec2((frente ? 1.0 : -1.0) * (vPosBind.x - cen.x), vPosBind.y - cen.y) / tam + 0.5;
          if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
            vec4 e = texture2D(uEstampa, vec2(uv.x * 0.5 + (frente ? 0.0 : 0.5), uv.y));
            corRoupa = mix(corRoupa, e.rgb, e.a);
          }
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, corRoupa, camisaK);
        diffuseColor.rgb = mix(diffuseColor.rgb, uLuva, luvaK);
        float panoK = max(camisaK, luvaK);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(roughness, 0.9, camisaK), 0.45, luvaK);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= 1.0 - panoK;');
  };
  m.customProgramCacheKey = () => 'corpo-camisa-2';
  return m;
}
// Estampa da camisa: metade esquerda = frente, metade direita = costas.
const _estampas = {};
function texturaEstampa(e) {
  const chave = JSON.stringify(e);
  if (_estampas[chave]) return _estampas[chave];
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const x = c.getContext('2d');
  x.textAlign = 'center'; x.textBaseline = 'middle';
  const lado = (cx, txt) => {
    if (!txt) return;
    if (e.emblema) { // círculo com a letra (emblema de herói)
      x.lineWidth = 16; x.strokeStyle = e.cor; x.beginPath(); x.arc(cx, 128, 104, 0, PI * 2); x.stroke();
      x.font = "900 150px 'Arial Black', Impact, sans-serif"; x.fillStyle = e.cor; x.fillText(txt, cx, 136, 180);
      return;
    }
    x.font = "900 190px Impact, 'Arial Black', sans-serif";
    if (e.contorno) { x.lineWidth = 14; x.strokeStyle = e.contorno; x.strokeText(txt, cx, 140, 236); }
    x.fillStyle = e.cor; x.fillText(txt, cx, 140, 236);
  };
  lado(128, e.texto); lado(384, e.costas);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.compartilhada = true; // cache: não descartar
  return (_estampas[chave] = t);
}
function matTecido(cor) { return new THREE.MeshStandardMaterial({ color: cor, roughness: 0.9, metalness: 0 }); }
function matCouro(cor) { return new THREE.MeshStandardMaterial({ color: cor, roughness: 0.45, metalness: 0 }); }
function matCabelo(cor) {
  return new THREE.MeshPhysicalMaterial({ color: cor, roughness: 0.42, metalness: 0.05, sheen: 1, sheenColor: new THREE.Color(cor).multiplyScalar(2.2), sheenRoughness: 0.4 });
}
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; return m; };

// ---------- Pose de descanso (o modelo vem de braços abertos) ----------
const POSE = {
  baixarBraco: { forte: 0.93, normal: 0.98, magro: 1.02, gordo: 0.84, feminino: 1.05 }, // rad, a partir da pose "A"
  bracoFrente: -0.2, // braços um pouco à frente do corpo
  pernaDentro: 0.06, // fecha um pouco as pernas
};

// ---------- Molde (carregado uma vez e clonado para cada personagem) ----------
let MOLDE = null;
export const modeloPronto = new GLTFLoader().loadAsync(URL_MODELO).then((gltf) => {
  const cena = gltf.scene;
  cena.traverse((o) => { if (o.isMesh) o.geometry.userData.compartilhada = true; });
  cena.updateMatrixWorld(true);
  medirCabeca(cena);
  MOLDE = cena;
  return cena;
});
modeloPronto.catch((e) => console.error('Não deu para carregar o modelo do personagem:', e));
export const modeloCarregado = () => !!MOLDE;

// ---------- Forma da cabeça ----------
// Medida uma vez no modelo: centro, semi-eixos e o raio da superfície em
// cada direção (grade θ×φ). Cabelo, chapéus e rosto se encaixam nela.
let CAB = null;
const NT = 25, NP = 48;
const dirAng = (th, ph) => new THREE.Vector3(-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th));

function medirCabeca(cena) {
  let pele = null;
  cena.traverse((o) => { if (o.isSkinnedMesh && o.material.name === 'corpo') pele = o; });
  const geo = pele.geometry, pos = geo.attributes.position;
  const si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const iCab = pele.skeleton.bones.findIndex((b) => b.name === 'neck03');
  const v = new THREE.Vector3(), caixa = new THREE.Box3();
  const mundo = []; // posições de repouso no espaço do modelo
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(pele.matrixWorld);
    mundo.push(v.x, v.y, v.z);
    let w = 0;
    for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === iCab) w += sw.getComponent(i, k);
    if (w > 0.6) caixa.expandByPoint(v);
  }
  const c = caixa.getCenter(new THREE.Vector3());
  const meia = caixa.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  // malha só da cabeça, para os raios
  const tri = [], idx = geo.index;
  const yCorte = caixa.min.y - 0.06;
  for (let t = 0; t < idx.count; t += 3) {
    const a = idx.getX(t), b = idx.getX(t + 1), d = idx.getX(t + 2);
    if (mundo[a * 3 + 1] < yCorte || mundo[b * 3 + 1] < yCorte || mundo[d * 3 + 1] < yCorte) continue;
    for (const k of [a, b, d]) tri.push(mundo[k * 3], mundo[k * 3 + 1], mundo[k * 3 + 2]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
  const malha = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  malha.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const r = new Float32Array(NT * NP);
  for (let i = 0; i < NT; i++) {
    for (let j = 0; j < NP; j++) {
      const th = (i / (NT - 1)) * PI, ph = (j / NP) * PI * 2;
      ray.set(c, dirAng(th, ph));
      const h = ray.intersectObject(malha, false)[0];
      r[i * NP + j] = h ? h.distance : (i > 0 ? r[(i - 1) * NP + j] : meia.y);
    }
  }
  CAB = { c, hx: meia.x, hy: caixa.max.y - c.y, hz: meia.z, r, malha, ray };
}

// raio da cabeça na direção (θ, φ), interpolado na grade
function raioCab(th, ph) {
  const fi = Math.min(NT - 1.0001, Math.max(0, (th / PI) * (NT - 1)));
  let fj = ((ph / (PI * 2)) % 1 + 1) % 1 * NP;
  const i0 = Math.floor(fi), j0 = Math.floor(fj) % NP, j1 = (j0 + 1) % NP;
  const ti = fi - i0, tj = fj - Math.floor(fj), R = CAB.r;
  const a = R[i0 * NP + j0] * (1 - tj) + R[i0 * NP + j1] * tj;
  const b = R[(i0 + 1) * NP + j0] * (1 - tj) + R[(i0 + 1) * NP + j1] * tj;
  return a * (1 - ti) + b * ti;
}
// superfície do rosto: z (relativo ao centro) no ponto (x, y) visto de frente
function zRosto(x, y) {
  const { c, ray, malha } = CAB;
  ray.set(new THREE.Vector3(c.x + x, c.y + y, c.z + 0.5), new THREE.Vector3(0, 0, -1));
  const h = ray.intersectObject(malha, false)[0];
  return h ? h.point.z - c.z : CAB.hz;
}
// lateral da cabeça: x (relativo ao centro) no ponto (y, z) visto do lado +X
function xLado(y, z) {
  const { c, ray, malha } = CAB;
  ray.set(new THREE.Vector3(c.x + 0.5, c.y + y, c.z + z), new THREE.Vector3(-1, 0, 0));
  const h = ray.intersectObject(malha, false)[0];
  return h ? h.point.x - c.x : CAB.hx;
}
// raio médio da cabeça na horizontal, na altura y (relativa ao centro)
function raioHorizontal(y) {
  const { c, ray, malha } = CAB; let soma = 0, n = 0;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * PI * 2;
    ray.set(new THREE.Vector3(c.x, c.y + y, c.z), new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
    const h = ray.intersectObject(malha, false)[0];
    if (h) { soma += h.distance; n++; }
  }
  return n ? soma / n : CAB.hx;
}
const pontoCabeca = (th, ph, k = 1.03) => dirAng(th, ph).multiplyScalar(raioCab(th, ph) * k).toArray();
function normalCabeca(th, ph) {
  const e = 0.03, p = (a, b) => dirAng(a, b).multiplyScalar(raioCab(a, b));
  const dt = p(th + e, ph).sub(p(Math.max(0, th - e), ph));
  const dp = p(th, ph + e).sub(p(th, ph - e));
  const n = dp.cross(dt).normalize();
  if (n.dot(dirAng(th, ph)) < 0) n.negate();
  if (!Number.isFinite(n.x) || th < 0.05) return dirAng(th, ph).toArray();
  return n.toArray();
}
// casca que acompanha a forma da cabeça (base do cabelo, bandana, boné)
// thetaLen pode ser um número ou uma função f(φ) (borda irregular, ex.: linha do cabelo)
function casca(k, thetaLen, phiIni = 0, phiLen = PI * 2, folga = 0.002) {
  const fn = typeof thetaLen === 'function';
  const g = new THREE.SphereGeometry(1, 40, 22, phiIni, phiLen, 0, fn ? PI : thetaLen);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let th = Math.acos(Math.max(-1, Math.min(1, v.y)));
    const ph = Math.atan2(v.z, -v.x);
    if (fn) th = (th / PI) * thetaLen(ph);
    v.copy(dirAng(th, ph)).multiplyScalar(raioCab(th, ph) * k + folga);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

// ---------- Rosto (olhos, sobrancelhas, nariz, boca e orelhas) ----------
let _iris = {};
function texturaOlho(corIris) {
  if (_iris[corIris]) return _iris[corIris];
  // 256x128 = mapa equirretangular da esfera; a íris fica no centro (frente)
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#f2eee8'; x.fillRect(0, 0, 256, 128);
  const r = 23; // ~32° de raio
  const g = x.createRadialGradient(128, 64, 2, 128, 64, r);
  g.addColorStop(0, '#050505'); g.addColorStop(0.36, '#050505'); g.addColorStop(0.42, corIris);
  g.addColorStop(0.8, new THREE.Color(corIris).multiplyScalar(0.75).getStyle()); g.addColorStop(0.94, '#1a120c'); g.addColorStop(1, 'rgba(26,18,12,0)');
  x.fillStyle = g; x.beginPath(); x.arc(128, 64, r, 0, PI * 2); x.fill();
  x.fillStyle = 'rgba(255,255,255,.8)'; x.beginPath(); x.arc(135, 57, 3.2, 0, PI * 2); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.compartilhada = true; // cache: não descartar
  return (_iris[corIris] = t);
}
// Nariz: fino entre os olhos, largo nas asas e saliente perto da ponta.
let _nariz;
function geoNariz() {
  if (_nariz) return _nariz;
  const g = new THREE.SphereGeometry(1, 24, 18), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = (1 - y) / 2; // 0 no alto, 1 na base
    const larg = 0.0072 + 0.0118 * Math.pow(t, 1.8);
    const proj = 0.0035 + 0.0165 * Math.pow(t, 1.25) * (t > 0.82 ? 1 - (t - 0.82) * 2.2 : 1);
    p.setXYZ(i, x * larg, y * 0.027, z > 0 ? z * proj : z * 0.004);
  }
  g.computeVertexNormals();
  g.userData.compartilhada = true;
  return (_nariz = g);
}

// pontos do rosto, relativos ao centro da cabeça (medidos no modelo)
const ROSTO = { olhoX: 0.037, olhoY: -0.019, sobY: 0.017, narizY: -0.044, bocaY: -0.079, orelhaY: -0.024 };

function montarRosto(cab, ap) {
  const pele = ap.tomPele, tipo = ap.rosto, corCab = ap.corCabelo;
  const R = ROSTO, olhoR = 0.0152;
  const matOlho = (cor) => new THREE.MeshStandardMaterial({ map: texturaOlho(cor), roughness: 0.15, metalness: 0 });
  const matLid = matPele(pele);
  const irisCor = ap.tomPele === '#4a2c17' || ap.tomPele === '#6b4226' ? '#3b2210' : '#5a7a3a';
  const abertura = { feliz: -0.2, serio: -0.14, bravo: 0.06, surpreso: -0.62, piscada: -0.2 }[tipo] ?? -0.2;
  for (const lado of [-1, 1]) {
    // olho: bola com íris, pálpebras de pele por cima
    const g = new THREE.Group();
    const x = lado * R.olhoX, y = R.olhoY;
    g.position.set(x, y, zRosto(x, y) - olhoR * 0.38);
    const bola = mesh(new THREE.SphereGeometry(olhoR, 20, 14), matOlho(irisCor));
    bola.rotation.y = -PI / 2; // íris voltada para a frente
    bola.castShadow = false; g.add(bola);
    const lid = mesh(new THREE.SphereGeometry(olhoR * 1.1, 18, 8, 0, PI * 2, 0, PI * 0.42), matLid);
    lid.castShadow = false;
    lid.rotation.x = tipo === 'piscada' && lado === -1 ? 1.3 : abertura; // piscadinha fecha um olho
    g.add(lid);
    if (ap.cilios) { // cílios na borda da pálpebra de cima, com a ponta de fora levantada
      const r = olhoR * 1.13, h = olhoR * 1.1 * Math.cos(PI * 0.42), rx = lid.rotation.x;
      const pts = [];
      for (let i = 0; i <= 8; i++) {
        const psi = PI * (0.12 + 0.76 * (lado === 1 ? i / 8 : 1 - i / 8)); // de dentro para fora
        const v = new THREE.Vector3(Math.cos(psi) * r, h, Math.sin(psi) * r);
        v.applyAxisAngle(new THREE.Vector3(1, 0, 0), rx);
        pts.push(v);
      }
      const ult = pts[pts.length - 1];
      pts.push(new THREE.Vector3(ult.x + lado * 0.0045, ult.y + 0.0035, ult.z - 0.001));
      const cil = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.0011, 5), new THREE.MeshStandardMaterial({ color: '#141010', roughness: 0.6 }));
      cil.castShadow = false; g.add(cil);
    }
    const lid2 = mesh(new THREE.SphereGeometry(olhoR * 1.08, 14, 6, 0, PI * 2, PI * 0.73, PI * 0.27), matLid);
    lid2.castShadow = false; g.add(lid2);
    cab.add(g);
    // sobrancelha (inclinação muda com a expressão)
    const curva = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.026, 0, 0), new THREE.Vector3(0, 0.007, 0), new THREE.Vector3(0.026, -0.002, 0)]);
    const sob = mesh(new THREE.TubeGeometry(curva, 10, 0.0042, 6), matCabelo(corCab));
    const incl = { bravo: 0.42, surpreso: -0.12, serio: 0.08, feliz: -0.05, piscada: -0.05 }[tipo] ?? 0;
    const sy = R.sobY + (tipo === 'surpreso' ? 0.012 : 0) - (tipo === 'bravo' ? 0.006 : 0);
    sob.position.set(lado * (R.olhoX + 0.002), sy, zRosto(lado * R.olhoX, sy) + 0.002);
    sob.rotation.set(-0.2, lado * 0.25, lado === 1 ? -incl : incl); // bravo: pontas de dentro para baixo
    sob.castShadow = false;
    cab.add(sob);
  }
  // nariz
  const mn = matPele(pele);
  const ny = R.narizY + 0.008;
  const nariz = mesh(geoNariz(), mn, 0, ny, zRosto(0, ny) - 0.0025);
  nariz.rotation.x = 0.06; cab.add(nariz);
  const narina = new THREE.MeshStandardMaterial({ color: new THREE.Color(pele).multiplyScalar(0.35), roughness: 0.8 });
  for (const l of [-1, 1]) { const n = mesh(new THREE.SphereGeometry(0.0034, 8, 6), narina, l * 0.0062, ny - 0.0245, zRosto(0, ny) + 0.0035); n.scale.set(1.2, 0.55, 1); n.castShadow = false; cab.add(n); }
  // boca: os lábios acompanham a curva do rosto
  const corLabio = ap.batom ? new THREE.Color(ap.batom) : new THREE.Color(pele).lerp(new THREE.Color('#8a3b3f'), 0.42);
  const matLabio = new THREE.MeshStandardMaterial({ color: corLabio, roughness: ap.batom ? 0.25 : 0.38 });
  const kl = ap.batom ? 1.15 : 1; // lábios um pouco mais cheios com batom
  const my = R.bocaY;
  const z = (x, y, d = 0) => zRosto(x, y) + d;
  const tubo = (pts, r, m = matLabio) => { const t = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 16, r, 8), m); t.castShadow = false; cab.add(t); };
  if (tipo === 'surpreso') {
    const zc = z(0, my - 0.005);
    const o = mesh(new THREE.TorusGeometry(0.0125, 0.0048, 8, 18), matLabio, 0, my - 0.005, zc + 0.0005);
    o.scale.set(0.9, 1.1, 1);
    const fundo = mesh(new THREE.CircleGeometry(0.0125, 16), new THREE.MeshBasicMaterial({ color: '#2a0d10' }), 0, my - 0.005, zc + 0.001);
    fundo.scale.set(0.9, 1.1, 1);
    o.castShadow = false; cab.add(o, fundo);
  } else {
    const c = { feliz: 0.0065, serio: -0.001, bravo: -0.0065, piscada: 0.008 }[tipo] ?? 0;
    const w = tipo === 'bravo' ? 0.025 : 0.028;
    const canto = (l) => [l * w, my + c, z(l * w, my + c, -0.004)];
    // lábio de cima (arco do cupido discreto), linha da boca e lábio de baixo
    tubo([canto(-1), [-w * 0.5, my + 0.0005, z(-w * 0.5, my, 0.0015)], [0, my + 0.002, z(0, my, 0.0025)], [w * 0.5, my + 0.0005, z(w * 0.5, my, 0.0015)], canto(1)], 0.0031 * kl);
    tubo([canto(-1), [-w * 0.5, my - 0.0025 + c * 0.25, z(-w * 0.5, my, 0.0012)], [0, my - 0.0025, z(0, my, 0.0018)], [w * 0.5, my - 0.0025 + c * 0.25, z(w * 0.5, my, 0.0012)], canto(1)], 0.0013,
      new THREE.MeshBasicMaterial({ color: '#3a1416' }));
    tubo([canto(-1), [-w * 0.5, my - 0.0085 + c * 0.2, z(-w * 0.5, my - 0.009, 0.0022)], [0, my - 0.0105 + c * 0.2, z(0, my - 0.011, 0.0032)], [w * 0.5, my - 0.0085 + c * 0.2, z(w * 0.5, my - 0.009, 0.0022)], canto(1)], 0.0042 * kl);
  }
  // orelhas
  for (const l of [-1, 1]) {
    const o = mesh(new THREE.SphereGeometry(0.024, 14, 10), matPele(pele), l * (xLado(R.orelhaY, -0.005) + 0.002), R.orelhaY, -0.008);
    o.scale.set(0.38, 1.3, 0.85); o.rotation.y = l * 0.4; cab.add(o);
  }
}

// ---------- Cabelo ----------
// Tubo com seções elípticas {y, rx, rz, ox, oz}, de cima para baixo.
function loft(secoes, radial = 20) {
  const pos = [], idx = [], n = secoes.length;
  for (const s of secoes) for (let j = 0; j < radial; j++) {
    const a = (j / radial) * PI * 2;
    pos.push((s.ox || 0) + Math.cos(a) * s.rx, s.y, (s.oz || 0) + Math.sin(a) * s.rz);
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < radial; j++) {
    const a = i * radial + j, b = i * radial + ((j + 1) % radial), c = (i + 1) * radial + j, d = (i + 1) * radial + ((j + 1) % radial);
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// Mecha de cabelo: cápsula curvada que parte de `pos` na direção `dir`.
function mecha(grupo, mat, pos, dir, comp, raio, curva = 0.4) {
  comp *= 1.2; raio *= 1.2; // cabeça do modelo é um pouco maior que a antiga
  const g = new THREE.CapsuleGeometry(raio, comp, 4, 8).translate(0, comp / 2 + raio, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = p.getY(i) / (comp + raio * 2); p.setZ(i, p.getZ(i) - t * t * curva * comp); p.setX(i, p.getX(i) * (1 - 0.4 * t)); }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.castShadow = true;
  const d = new THREE.Vector3(...dir).normalize();
  m.position.set(...pos);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
  grupo.add(m);
  return m;
}

// Mecha arredondada que segue pontos [x,y,z]: afina da raiz (r0) até a ponta (r1),
// que termina numa bolinha (nada de pontas quadradas). achatar < 1 deixa a mecha
// mais larga que funda (achatada contra a cabeça/costas, como uma mecha de verdade).
const _eixoCab = new THREE.Vector3();
function mechaCurva(grupo, mat, pts, r0, r1 = r0 * 0.5, seg = 22, achatar = 1) {
  const curva = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const g = new THREE.TubeGeometry(curva, seg, 1, 8, false);
  const p = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3(), o = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    let r = r0 + (r1 - r0) * t * t;
    if (t > 0.88) r *= Math.sqrt(Math.max(0.04, 1 - ((t - 0.88) / 0.12) ** 2)); // ponta arredondada
    curva.getPointAt(t, c);
    o.set(c.x, 0, c.z + 0.02).normalize(); // "para fora", a partir do eixo vertical da cabeça
    for (let j = 0; j <= 8; j++) {
      const k = i * 9 + j;
      v.fromBufferAttribute(p, k).sub(c);
      if (achatar !== 1) v.addScaledVector(o, -v.dot(o) * (1 - achatar));
      v.multiplyScalar(r).add(c); p.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.castShadow = true; grupo.add(m);
  return m;
}
// Superfície aberta (arco de ângulos a0..a1) por seções {y, rx, rz, oz}: base do cabelo comprido.
function cortina(secoes, a0, a1, mat, n = 18) {
  const pos = [], idx = [];
  for (const s of secoes) for (let j = 0; j <= n; j++) {
    const a = a0 + (a1 - a0) * (j / n);
    pos.push(Math.cos(a) * s.rx, s.y, (s.oz || 0) + Math.sin(a) * s.rz);
  }
  for (let i = 0; i < secoes.length - 1; i++) for (let j = 0; j < n; j++) {
    const a = i * (n + 1) + j, b = a + 1, c = a + n + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.castShadow = true; return m;
}

// Cabelo longo e volumoso da skin Rainha do BAN: muitas mechas arredondadas em
// ondas suaves, base escura por baixo (sem buracos), franja de lado e
// mechas da frente caindo sobre os ombros.
function cabeloMechas(g, mat, cor, couro) {
  couro({ frente: 0.33, lados: 0.57, tras: 0.74, entradas: 0, k: 1.04 });
  const claro = matCabelo(new THREE.Color(cor).lerp(new THREE.Color('#e9b98a'), 0.09));
  const fundo = matCabelo(new THREE.Color(cor).multiplyScalar(0.72)); fundo.side = THREE.DoubleSide;
  const P = (th, psi, k) => pontoCabeca(th, psi + PI / 2, k); // psi: 0 = frente, +π/2 = lado +X, ±π = nuca
  // base: "cortina" atrás da cabeça e das costas
  const secs = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12; secs.push({ y: 0.02 - t * 0.55, rx: 0.1 + 0.045 * Math.sin(t * PI * 0.7), rz: 0.06, oz: -0.06 - 0.05 * t }); }
  g.add(cortina(secs, PI * 1.1, PI * 1.9, fundo)); // fica entre as costas e as mechas
  // mechas longas: dos lados até a nuca, em ondas que acompanham as vizinhas
  const N = 40;
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1);
    const lado = u < 0.5 ? 1 : -1, w = u < 0.5 ? u * 2 : (1 - u) * 2; // w: 0 = lado, 1 = nuca
    const psi = lado * PI * (0.33 + 0.67 * w);
    const sx = Math.sin(psi), cz = Math.cos(psi), sg = Math.sign(sx) || 1;
    const m = i % 4 === 1 ? claro : mat;
    const th0 = PI * (0.14 + (i % 4) * 0.045);
    const kk = (i % 3) * 0.008; // camadas levemente diferentes (sem "briga" entre mechas)
    const pts = [P(th0, psi, 1.02 + kk), P(th0 + PI * 0.13, psi, 1.13 + kk), P(PI * 0.5, psi, 1.19 + kk), P(PI * 0.6, psi, 1.22 + kk)];
    const costas = Math.abs(psi) > 2.05;
    const tx = cz, tz = -sx; // direção tangente (para as ondas)
    for (let k = 0; k < 6; k++) {
      const y = -0.16 - k * 0.075, t = k / 5;
      let x, z;
      if (costas) { x = sx * (0.1 + 0.05 * t); z = -0.18 - 0.012 * t; }
      else { x = sg * (0.135 + 0.025 * t) + sx * 0.012; z = -0.13 - 0.035 * t + cz * 0.04; }
      const onda = Math.sin(y * 13 + psi * 0.7) * 0.016 * (0.3 + t);
      pts.push([x + tx * onda, y + (costas ? 0 : 0.015), z + tz * onda]);
    }
    const ult = pts[pts.length - 1];
    pts.push([ult[0] * 0.9, ult[1] - 0.035, ult[2] + 0.02]); // ponta curvada para dentro
    mechaCurva(g, m, pts, 0.026 + (i % 3) * 0.003, 0.012, 26, 0.72);
  }
  // mechas da frente, caindo na frente dos ombros
  for (const sg of [-1, 1]) for (let k = 0; k < 3; k++) {
    const psi = sg * (0.8 + k * 0.17), m = k === 1 ? claro : mat;
    const pts = [P(PI * 0.2, psi, 1.02), P(PI * 0.36, psi, 1.13), P(PI * 0.52, psi, 1.16), P(PI * 0.64, psi, 1.19)];
    pts.push([sg * (0.105 + k * 0.012), -0.17, 0.03 - k * 0.02], [sg * (0.13 + k * 0.01), -0.25, 0.088 - k * 0.022], [sg * (0.143 + k * 0.01), -0.32, 0.112 - k * 0.026], [sg * (0.138 + k * 0.01), -0.375, 0.1 - k * 0.026]);
    mechaCurva(g, m, pts, 0.021, 0.01, 24, 0.75);
  }
  // franja de lado: sai da risca (lado +X) e varre a testa para o lado -X
  for (let k = 0; k < 7; k++) {
    const m = k % 3 === 2 ? claro : mat;
    const pts = [P(PI * (0.1 + 0.022 * k), 0.5 - 0.04 * k, 1.03), P(PI * (0.27 + 0.01 * k), 0.05 - 0.12 * k, 1.1), P(PI * (0.38 + 0.012 * k), -0.45 - 0.1 * k, 1.12), P(PI * (0.47 + 0.02 * k), -0.85 - 0.08 * k, 1.13)];
    if (k >= 4) { const e = pts[3]; pts.push([e[0] - 0.012, e[1] - 0.08, e[2] - 0.01], [e[0] - 0.02, e[1] - 0.15, e[2] - 0.03]); }
    mechaCurva(g, m, pts, 0.017, 0.009, 22, 0.75);
  }
}

function montarCabelo(cab, estilo, cor, pele, comChapeu = false) {
  if (estilo === 'careca') return;
  const { hy: HY, hz: HZ } = CAB;
  const mat = matCabelo(cor);
  const g = new THREE.Group(); cab.add(g);
  // couro cabeludo: borda na testa (frente), acima das orelhas (lados) e na nuca (trás),
  // com "entradas" nas têmporas. Valores em frações de π a partir do alto.
  const couro = ({ frente = 0.36, lados = 0.5, tras = 0.62, entradas = 0.035, k = 1.04 } = {}) => {
    const lim = (ph) => {
      const psi = Math.atan2(Math.sin(ph - PI / 2), Math.cos(ph - PI / 2)); // 0 = frente, ±π = nuca
      const a = Math.abs(psi);
      let t = a < PI / 2 ? frente + (lados - frente) * Math.sin(a) ** 2 : lados + (tras - lados) * Math.sin(a - PI / 2) ** 2;
      t -= entradas * Math.exp(-(((a - 0.62) / 0.22) ** 2)); // têmporas
      return PI * t;
    };
    g.add(mesh(casca(k, lim), mat));
  };
  const franja = (n = 9) => { for (let i = 0; i < n; i++) { const ph = PI / 2 + (i - (n - 1) / 2) * 0.13; const th = PI * 0.35; const nv = normalCabeca(th, ph); mecha(g, mat, pontoCabeca(th - 0.05, ph, 1.03), [nv[0] * 0.3, -0.75, nv[2] * 0.5 + 0.15], 0.022 + 0.008 * (i % 3), 0.0065, 0.35); } };
  const costeletas = () => { for (const l of [-1, 1]) { const x = xLado(-0.005, 0.035); const c = mesh(new THREE.CapsuleGeometry(0.008, 0.032, 4, 8), mat, l * (x - 0.001), -0.005, 0.035); c.scale.set(0.45, 1, 1); g.add(c); } };

  if (comChapeu) { // por baixo do chapéu: só o couro (e a cortina do cabelo longo)
    if (estilo === 'moicano') { g.add(mesh(casca(1.012, PI * 0.33), matCabelo(new THREE.Color(cor).lerp(new THREE.Color(pele), 0.7)))); return; }
    if (estilo !== 'longo' && estilo !== 'mechas') { couro({ frente: estilo === 'cacheado' ? 0.34 : 0.37 }); costeletas(); return; }
  }
  switch (estilo) {
    case 'espetado': {
      couro({ frente: 0.37 }); costeletas();
      for (let i = 0; i < 26; i++) {
        const th = 0.12 + (i % 3) * 0.26, ph = (i / 26) * PI * 2 + i;
        const n = normalCabeca(th, ph); if (n[2] > 0.55 && n[1] < 0.8) continue;
        mecha(g, mat, pontoCabeca(th, ph, 1.0), [n[0], n[1] + 0.2, n[2] - 0.15], 0.035 + 0.02 * ((i * 7) % 3), 0.011, 0.12);
      }
      break;
    }
    case 'longo': {
      couro({ frente: 0.37, lados: 0.55, tras: 0.7 });
      // cortina de cabelo caindo pelas costas (seções elípticas atrás da cabeça)
      const secs = [];
      for (let i = 0; i <= 10; i++) { const t = i / 10; secs.push({ y: 0.05 - t * 0.4, rx: CAB.hx * (1.0 - 0.28 * t * t) + 0.006, rz: 0.045 - 0.012 * t, oz: -CAB.hz * 0.66 - 0.035 * t }); }
      g.add(mesh(loft(secs, 20), mat));
      for (const l of [-1, 1]) for (let k = 0; k < 3; k++) mecha(g, mat, [l * (xLado(0.03, 0.02 - k * 0.03) + 0.004), 0.03 - k * 0.006, 0.02 - k * 0.03], [l * 0.06, -1, 0.1], 0.19 - k * 0.02, 0.016, 0.2);
      for (let k = 0; k < 7; k++) { const ph = PI * 1.5 + (k - 3) * 0.2; const p = pontoCabeca(PI * 0.6, ph, 1.0); mecha(g, mat, p, [p[0] * 0.5, -1, -0.1], 0.25 + (k % 3) * 0.03, 0.016, 0.3); }
      break;
    }
    case 'coque': {
      couro(); costeletas();
      const b = mesh(new THREE.SphereGeometry(0.056, 18, 14), mat, 0, HY * 0.9, -HZ * 0.55); b.scale.set(1, 0.85, 1); g.add(b);
      const fita = mesh(new THREE.TorusGeometry(0.04, 0.006, 6, 16), matTecido('#c0392b'), 0, HY * 0.78, -HZ * 0.5); fita.rotation.x = PI / 2 - 0.3; g.add(fita);
      break;
    }
    case 'cacheado': {
      couro({ frente: 0.34, lados: 0.47, tras: 0.58, k: 1.0 });
      const aneis = [[0.0, 1], [0.22, 6], [0.45, 11], [0.68, 16], [0.9, 18]];
      for (const [fr, n] of aneis) for (let i = 0; i < n; i++) {
        const th = fr * 1.35, ph = (i / n) * PI * 2 + fr * 3;
        const nv = normalCabeca(th, ph); if (nv[2] > 0.3 && nv[1] < 0.72) continue;
        const e = new THREE.Mesh(new THREE.IcosahedronGeometry(0.036 + (i % 3) * 0.005, 1), mat);
        const pp = pontoCabeca(th, ph, 1.02); e.position.set(pp[0] + nv[0] * 0.014, pp[1] + nv[1] * 0.014, pp[2] + nv[2] * 0.014); e.castShadow = true; g.add(e);
      }
      break;
    }
    case 'moicano': {
      g.add(mesh(casca(1.012, PI * 0.33), matCabelo(new THREE.Color(cor).lerp(new THREE.Color(pele), 0.7))));
      for (let i = 0; i < 12; i++) { // do alto da testa até a nuca, no plano central
        const th = -0.9 + i * 0.2; // ângulo a partir do topo (negativo = para a frente)
        const ph = th < 0 ? PI / 2 : PI * 1.5;
        const p = pontoCabeca(Math.abs(th), ph, 1.0), n = normalCabeca(Math.abs(th), ph);
        mecha(g, mat, p, [0, n[1], n[2] - 0.35], 0.05 + 0.015 * Math.sin(i / 11 * PI), 0.014, 0.1);
      }
      break;
    }
    case 'mechas': cabeloMechas(g, mat, cor, couro); break;
    default: { // curto
      couro({ k: 1.045 }); costeletas();
    }
  }
}

// ---------- Extras das skins: cavanhaque, óculos e fone de ouvido ----------
function montarExtras(cab, ap) {
  const R = ROSTO;
  const tuboEm = (pts, r, m, seg = 20) => { const t = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, 6), m); t.castShadow = false; cab.add(t); return t; };
  const naPele = (x, y, d = 0.0035) => new THREE.Vector3(x, y, zRosto(x, y) + d);
  if (ap.barba === 'cavanhaque') {
    const m = matCabelo(ap.corCabelo), my = R.bocaY;
    tuboEm([[-0.031, my + 0.001], [-0.02, my + 0.0115], [0, my + 0.013], [0.02, my + 0.0115], [0.031, my + 0.001]].map(([x, y]) => naPele(x, y)), 0.0043, m);
    for (const l of [-1, 1]) tuboEm([[l * 0.031, my + 0.002], [l * 0.03, my - 0.014], [l * 0.023, my - 0.031], [l * 0.012, my - 0.045]].map(([x, y]) => naPele(x, y)), 0.0046, m);
    for (const x of [-0.011, 0, 0.011]) tuboEm([[x, my - 0.017], [x, my - 0.031], [x * 0.9, my - 0.047]].map(([xx, y]) => naPele(xx, y, 0.004)), 0.0064, m);
  }
  if (ap.oculos) {
    const escuro = ap.oculos.tipo === 'escuro';
    const mArm = new THREE.MeshStandardMaterial({ color: ap.oculos.cor || '#111111', roughness: 0.25, metalness: 0.3 });
    const mLente = new THREE.MeshStandardMaterial({ color: escuro ? '#0a0a0a' : '#cfe9ff', transparent: true, opacity: escuro ? 0.9 : 0.16, roughness: 0.05, metalness: 0.3, depthWrite: false });
    const y = R.olhoY + 0.002;
    for (const l of [-1, 1]) {
      const x = l * R.olhoX, z = zRosto(x, y) + 0.016;
      const aro = mesh(new THREE.TorusGeometry(0.02, 0.0022, 6, 24), mArm, x, y, z); aro.scale.set(1.2, 0.9, 1); aro.castShadow = false; cab.add(aro);
      const lente = mesh(new THREE.CircleGeometry(0.02, 24), mLente, x, y, z - 0.0005); lente.scale.set(1.2, 0.9, 1); lente.castShadow = false; cab.add(lente);
      const xo = l * (xLado(y, -0.02) + 0.003);
      tuboEm([new THREE.Vector3(l * (R.olhoX + 0.024), y + 0.003, z - 0.002), new THREE.Vector3(xo, y + 0.004, 0.035), new THREE.Vector3(xo, y, -0.02), new THREE.Vector3(xo - l * 0.004, y - 0.012, -0.045)], 0.0018, mArm, 12);
    }
    tuboEm([new THREE.Vector3(-R.olhoX + 0.024, y + 0.004, zRosto(-0.013, y) + 0.016), new THREE.Vector3(0, y + 0.008, zRosto(0, y + 0.008) + 0.012), new THREE.Vector3(R.olhoX - 0.024, y + 0.004, zRosto(0.013, y) + 0.016)], 0.0019, mArm, 8);
  }
  if (ap.fone) {
    const mf = new THREE.MeshStandardMaterial({ color: ap.fone.cor || '#eeeeee', roughness: 0.3, metalness: 0.15 });
    const md = new THREE.MeshStandardMaterial({ color: ap.fone.detalhe || '#c0392b', roughness: 0.4, metalness: 0.2 });
    const ma = new THREE.MeshStandardMaterial({ color: '#1b1b1f', roughness: 0.8 });
    const kCab = { cacheado: 1.26, espetado: 1.22, longo: 1.1, coque: 1.1, mechas: 1.17, careca: 1.05 }[ap.cabelo] ?? 1.1;
    const xc = xLado(R.orelhaY, -0.005) + 0.022;
    for (const l of [-1, 1]) {
      const c = mesh(new THREE.CylinderGeometry(0.041, 0.041, 0.028, 24), mf, l * xc, R.orelhaY, -0.008); c.rotation.z = PI / 2; cab.add(c);
      const a = mesh(new THREE.TorusGeometry(0.034, 0.009, 8, 22), ma, l * (xc - 0.014), R.orelhaY, -0.008); a.rotation.y = PI / 2; cab.add(a);
      const t = mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.006, 22), md, l * (xc + 0.015), R.orelhaY, -0.008); t.rotation.z = PI / 2; cab.add(t);
    }
    const pts = [new THREE.Vector3(-xc, R.orelhaY + 0.04, -0.01)];
    for (let i = 1; i < 12; i++) { const a = -PI / 2 + (i / 12) * PI; const p = pontoCabeca(Math.abs(a) * 0.92, a < 0 ? 0 : PI, kCab); pts.push(new THREE.Vector3(p[0], p[1], p[2] - 0.012)); }
    pts.push(new THREE.Vector3(xc, R.orelhaY + 0.04, -0.01));
    tuboEm(pts, 0.0095, mf, 40).castShadow = true;
  }
}

// ---------- Chapéus ----------
let _palha;
function texturaPalha() {
  if (_palha) return _palha;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'); x.fillStyle = '#e3bf6a'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 64; i++) { x.fillStyle = i % 2 ? 'rgba(160,110,40,.35)' : 'rgba(255,230,150,.35)'; x.fillRect(0, i * 4, 256, 2); }
  for (let i = 0; i < 64; i++) { x.fillStyle = 'rgba(120,80,30,.25)'; x.fillRect(i * 4 + (Math.floor(i / 2) % 2) * 2, 0, 1, 256); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.repeat.set(6, 3); t.userData.compartilhada = true; // cache: não descartar
  return (_palha = t);
}
function lathe(pts, mat, seg = 40) {
  const m = mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), mat);
  m.material.side = THREE.DoubleSide;
  return m;
}
// Os chapéus rígidos têm a faixa com ~0,11 m de raio; o grupo `e` os
// ajusta para a faixa encostar na cabeça (com cabelo) na altura FAIXA_Y.
const FAIXA_Y = 0.055; // acima do centro da cabeça (testa)
function montarChapeu(cab, tipo, cor) {
  const S = (raioHorizontal(FAIXA_Y) + 0.012) / 0.11;
  const g = new THREE.Group();
  const e = new THREE.Group(); e.scale.setScalar(S); g.add(e);
  const topo = raioCab(0, 0); // altura do alto da cabeça
  switch (tipo) {
    case 'palha': {
      const mt = new THREE.MeshStandardMaterial({ map: texturaPalha(), roughness: 0.95, side: THREE.DoubleSide });
      const perfil = [[0, 0.13], [0.04, 0.134], [0.085, 0.125], [0.103, 0.095], [0.108, 0.04], [0.11, 0.0], [0.15, -0.004], [0.185, -0.006], [0.215, 0.004], [0.228, 0.02], [0.225, 0.024], [0.208, 0.012], [0.16, 0.0], [0.115, 0.0]];
      e.add(lathe(perfil, mt, 48));
      const fita = mesh(new THREE.TorusGeometry(0.106, 0.011, 8, 40), matTecido('#b8281f'), 0, 0.035, 0); fita.rotation.x = PI / 2; fita.scale.set(1, 1, 1.7);
      e.add(fita);
      e.position.set(0, FAIXA_Y, -0.01); e.rotation.x = -0.1;
      break;
    }
    case 'bandana': {
      const m = matTecido(cor);
      g.add(mesh(casca(1.075, PI * 0.37), m));
      g.add(mesh(casca(1.065, PI * 0.5, PI, PI), m));
      const zt = -raioCab(PI * 0.4, PI * 1.5) * 1.07;
      g.add(mesh(new THREE.SphereGeometry(0.024, 10, 8), m, 0, 0.05, zt));
      for (const l of [-1, 1]) { const p = mesh(new THREE.CapsuleGeometry(0.014, 0.095, 4, 8), m, l * 0.022, -0.022, zt - 0.01); p.rotation.z = l * 0.25; p.scale.z = 0.4; g.add(p); }
      break;
    }
    case 'bone': {
      const m = matTecido(cor);
      g.add(mesh(casca(1.085, PI * 0.44), m));
      const tb = PI * 0.44, rb = raioCab(tb, PI / 2) * 1.085; // borda da frente da casca
      const aba = mesh(new THREE.CylinderGeometry(0.075 * S, 0.09 * S, 0.012, 24, 1, false, -PI * 0.5, PI), m, 0, rb * Math.cos(tb) - 0.004, rb * Math.sin(tb) - 0.012);
      aba.rotation.x = -0.14; aba.scale.set(1.1, 1, 1.0); g.add(aba);
      g.add(mesh(new THREE.SphereGeometry(0.009, 8, 6), matTecido('#ffffff'), 0, topo * 1.085 + 0.002, 0));
      break;
    }
    case 'tricornio': {
      const mt = matTecido(cor);
      const s = new THREE.Shape(); // contorno côncavo de tricórnio
      const R = 0.27;
      for (let i = 0; i < 3; i++) {
        const a0 = PI / 2 + i * PI * 2 / 3, a1 = a0 + PI * 2 / 3;
        const p0 = [Math.cos(a0) * R, Math.sin(a0) * R], p1 = [Math.cos(a1) * R, Math.sin(a1) * R], mid = [Math.cos((a0 + a1) / 2) * R * 0.32, Math.sin((a0 + a1) / 2) * R * 0.32];
        if (i === 0) s.moveTo(...p0);
        s.quadraticCurveTo(mid[0], mid[1], p1[0], p1[1]);
      }
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.005, bevelSegments: 2, curveSegments: 14 });
      const aba = mesh(geo, mt); aba.rotation.x = PI / 2; aba.rotation.z = PI; // ponta para a frente (+z)
      aba.position.y = 0.04; e.add(aba);
      const pts = s.getPoints(60).map((p) => new THREE.Vector3(p.x, p.y, 0.017));
      const borda = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 120, 0.0035, 6, true), material('#d4a72c', 0.35));
      borda.rotation.x = PI / 2; borda.rotation.z = PI; borda.position.y = 0.04 + 0.01; e.add(borda);
      e.add(lathe([[0, 0.12], [0.07, 0.118], [0.1, 0.085], [0.108, 0.04], [0.112, 0.0]], mt, 32));
      e.position.y = FAIXA_Y - 0.03;
      break;
    }
    case 'cartola': {
      const mt = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.35, metalness: 0.05, side: THREE.DoubleSide });
      e.add(lathe([[0, 0.23], [0.085, 0.23], [0.098, 0.222], [0.1, 0.0], [0.17, -0.002], [0.185, 0.008], [0.18, 0.014], [0.16, 0.006], [0.108, 0.004]], mt, 40));
      const fita = mesh(new THREE.CylinderGeometry(0.103, 0.103, 0.035, 36, 1, true), new THREE.MeshStandardMaterial({ color: '#8a1c1c', roughness: 0.6, side: THREE.DoubleSide }), 0, 0.05, 0);
      e.add(fita);
      e.position.y = FAIXA_Y - 0.01;
      break;
    }
    default: return;
  }
  cab.add(g);
}

// ---------- Personagem completo ----------
export function construirPersonagem(ap) {
  if (!MOLDE) throw new Error('O modelo do personagem ainda não carregou (espere modeloPronto).');
  const modelo = clonarComEsqueleto(MOLDE);
  const estampa = ap.estampa ? texturaEstampa(ap.estampa) : null;
  const mats = { corpo: matCorpo(ap.tomPele, ap.corCamisa, { mangaLonga: ap.mangaLonga, luvas: ap.luvas, estampa }), calca: matTecido(ap.corCalca), botas: matCouro(ap.corSapato) };
  if (ap.chamas) mats.corpo.emissive.set('#ff5a1a').multiplyScalar(0.22); // brilho do fogo na pele
  modelo.traverse((o) => {
    if (!o.isMesh) return;
    o.material = mats[o.material.name] || mats.corpo;
    o.castShadow = true; o.receiveShadow = true;
    o.frustumCulled = false; // a caixa do modelo em repouso não acompanha a animação
    if (o.morphTargetDictionary) { // tipo de corpo (o "forte" é o modelo original)
      o.morphTargetInfluences.fill(0);
      const k = o.morphTargetDictionary[ap.corpo];
      if (k !== undefined) o.morphTargetInfluences[k] = 1;
    }
  });
  const grupo = new THREE.Group();
  grupo.add(modelo);
  grupo.updateMatrixWorld(true);

  // ----- Ossos e articulações -----
  const ossos = {};
  modelo.traverse((o) => { if (o.isBone) ossos[o.name] = o; });
  const posOsso = (n) => ossos[n].getWorldPosition(new THREE.Vector3());
  // Junta: guarda a rotação de repouso do osso e a do pai (no espaço do modelo)
  const junta = (n) => {
    const b = ossos[n], qPai = b.parent.getWorldQuaternion(new THREE.Quaternion());
    return { b, q0: b.quaternion.clone(), qPai, qPaiInv: qPai.clone().invert() };
  };
  // eixo de dobra (cotovelo/joelho): perpendicular ao osso de cima e à frente
  const eixoDobra = (a, b) => posOsso(b).sub(posOsso(a)).normalize().cross(new THREE.Vector3(0, 0, 1)).normalize();
  const J = {
    dltE: junta('DLT-upper_armR'), bracoE: junta('upper_armR'), cotoveloE: junta('forearmR'),
    dltD: junta('DLT-upper_armL'), bracoD: junta('upper_armL'), cotoveloD: junta('forearmL'),
    pernaE: junta('thighR'), joelhoE: junta('shinR'), pernaD: junta('thighL'), joelhoD: junta('shinL'),
    cabeca: junta('neck03'), tronco: junta('spine02'),
  };
  const dobra = {
    cotoveloE: eixoDobra('upper_armR', 'forearmR'), cotoveloD: eixoDobra('upper_armL', 'forearmL'),
    joelhoE: eixoDobra('thighR', 'shinR'), joelhoD: eixoDobra('thighL', 'shinL'),
  };

  // ----- Rosto, cabelo e chapéu presos ao osso da cabeça -----
  // O grupo fica com os eixos do modelo e a origem no centro da cabeça.
  const ossoCab = ossos.neck03;
  const fixo = new THREE.Group();
  fixo.applyMatrix4(ossoCab.matrixWorld.clone().invert().multiply(new THREE.Matrix4().makeTranslation(CAB.c.x, CAB.c.y, CAB.c.z)));
  ossoCab.add(fixo);
  montarRosto(fixo, ap);
  montarCabelo(fixo, ap.cabelo, ap.corCabelo, ap.tomPele, ap.chapeu && ap.chapeu !== 'nenhum');
  montarChapeu(fixo, ap.chapeu, ap.corChapeu);
  montarExtras(fixo, ap);
  fixo.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });

  // ----- Pontos de fixação (eixos do modelo, num ponto do repouso) -----
  const prender = (osso, x, y, z) => {
    const g = new THREE.Group();
    g.applyMatrix4(osso.matrixWorld.clone().invert().multiply(new THREE.Matrix4().makeTranslation(x, y, z)));
    osso.add(g); return g;
  };
  // mãos: a arma fica no meio da mão, com a lâmina para +Z (frente) e o cabo no eixo Y
  const pontoMao = (l) => posOsso('hand' + l).lerp(posOsso('finger_middle01' + l), 0.45);
  const pD = pontoMao('R'), pE = pontoMao('L');
  const maoD = prender(ossos.handR, pD.x, pD.y - 0.018, pD.z); // mão direita (lado -X)
  const maoE = prender(ossos.handL, pE.x, pE.y - 0.018, pE.z);
  const corpoT = ap.corpo || 'normal';
  if (ap.ombro === 'pato') {
    const xo = { forte: 0.152, normal: 0.148, magro: 0.138, gordo: 0.16, feminino: 0.128 }[corpoT] ?? 0.148;
    const yo = { forte: 1.552, normal: 1.543, magro: 1.53, gordo: 1.556, feminino: 1.515 }[corpoT] ?? 1.54;
    const pato = criarPato(); pato.scale.setScalar(0.16); pato.rotation.y = 0.3;
    prender(ossos.spine04, xo, yo, -0.02).add(pato);
  }
  if (ap.costas === 'mochila') {
    const zc = { gordo: -0.215, forte: -0.205, feminino: -0.185, magro: -0.18 }[corpoT] ?? -0.195;
    const m = prender(ossos.spine04, 0, 1.25, zc);
    m.add(criarBonecaMochila());
    const alca = matCouro('#3b2a4a');
    for (const l of [-1, 1]) { // alças passando por cima dos ombros
      const pts = [[l * 0.07, 0.17, 0.02], [l * 0.1, 0.29, 0.12], [l * 0.11, 0.27, 0.27], [l * 0.12, 0.13, 0.31], [l * 0.13, 0.0, 0.27]].map((q) => new THREE.Vector3(...q));
      const a = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.011, 6), alca); a.scale.set(1, 1, 1); m.add(a);
    }
  }
  let capa = null;
  if (ap.capa) {
    capa = new THREE.Group(); prender(ossos.spine04, 0, 1.475, -0.07).add(capa); // grupo interno: é ele que balança
    const geo = new THREE.PlaneGeometry(1, 1, 8, 12), pa = geo.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      const u = pa.getX(i) + 0.5, t = 0.5 - pa.getY(i); // u: 0..1 de lado a lado; t: 0 no alto, 1 embaixo
      const larg = 0.44 + 0.26 * t, x = (u - 0.5) * larg;
      const k = Math.min(1, t / 0.22), kk = k * k * (3 - 2 * k);
      const zTopo = -0.05 + 0.15 * (x / 0.22) ** 2 * 0.8; // contorna os ombros
      const z = zTopo * (1 - kk) + (-0.16) * kk + Math.sin(u * PI * 5) * 0.012 * t;
      pa.setXYZ(i, x, -t * 1.02, Math.min(0.06, z));
    }
    geo.computeVertexNormals();
    const pano = new THREE.MeshStandardMaterial({ color: ap.capa, roughness: 0.75, side: THREE.DoubleSide });
    const c = mesh(geo, pano); capa.add(c);
  }
  let fogo = null, pontosFogo = null;
  if (ap.chamas) {
    fogo = new Particulas(320); grupo.add(fogo);
    pontosFogo = ['neck03', 'spine04', 'spine02', 'pelvis', 'upper_armR', 'upper_armL', 'forearmR', 'forearmL', 'handR', 'handL', 'thighR', 'thighL', 'shinR', 'shinL'].map((n) => ossos[n]).filter(Boolean);
  }

  // ----- Pivôs (mesma interface do personagem antigo) -----
  const partes = {};
  for (const n of ['bracoE', 'bracoD', 'cotoveloE', 'cotoveloD', 'pernaE', 'pernaD', 'joelhoE', 'joelhoD', 'cabeca', 'tronco']) partes[n] = new THREE.Object3D();

  // R (rotação no espaço do modelo) aplicada sobre o repouso, no referencial do pai
  const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), eu = new THREE.Euler();
  const girar = (j, R) => j.b.quaternion.copy(j.qPaiInv).multiply(R).multiply(j.qPai).multiply(j.q0);
  const baixar = POSE.baixarBraco[ap.corpo] ?? POSE.baixarBraco.normal;
  function aplicarPose() {
    for (const lado of ['E', 'D']) {
      const s = lado === 'E' ? 1 : -1; // lado -X baixa girando +Z
      const pb = partes['braco' + lado];
      const z = s * baixar + pb.rotation.z;
      qA.setFromEuler(eu.set(pb.rotation.x + POSE.bracoFrente, pb.rotation.y, z)); // braço inteiro
      qB.setFromEuler(eu.set(0, 0, z * 0.5)); // o deltoide acompanha metade
      girar(J['dlt' + lado], qB);
      girar(J['braco' + lado], qB.invert().multiply(qA));
      girar(J['cotovelo' + lado], qA.setFromAxisAngle(dobra['cotovelo' + lado], -partes['cotovelo' + lado].rotation.x));
      const pp = partes['perna' + lado];
      girar(J['perna' + lado], qA.setFromEuler(eu.set(pp.rotation.x, pp.rotation.y, pp.rotation.z + s * POSE.pernaDentro)));
      girar(J['joelho' + lado], qA.setFromAxisAngle(dobra['joelho' + lado], -partes['joelho' + lado].rotation.x));
    }
    girar(J.cabeca, qA.setFromEuler(partes.cabeca.rotation));
    girar(J.tronco, qA.setFromEuler(partes.tronco.rotation));
  }
  // a pose é aplicada sempre que o three.js atualiza as matrizes (todo quadro)
  grupo.updateMatrixWorld = function (forcar) { aplicarPose(); THREE.Object3D.prototype.updateMatrixWorld.call(this, forcar); };
  partes.cotoveloE.rotation.x = partes.cotoveloD.rotation.x = -0.12;
  grupo.updateMatrixWorld(true);

  // animações dos extras (capa balançando, fogo). vel = velocidade (m/s)
  const _v = new THREE.Vector3();
  let acumFogo = 0;
  function atualizar(dt, t, vel = 0) {
    if (capa) capa.rotation.x = 0.06 + Math.min(0.95, vel * 0.075) + Math.sin(t * 3.1) * 0.025 * (0.4 + Math.min(1, vel * 0.1));
    if (fogo) {
      acumFogo += dt * 150;
      const n = Math.floor(acumFogo); acumFogo -= n;
      for (let i = 0; i < n; i++) {
        const b = pontosFogo[(Math.random() * pontosFogo.length) | 0];
        b.getWorldPosition(_v); grupo.worldToLocal(_v);
        fogo.emitir(1, { pos: _v, espalhar: 0.07, vel: [0, 1.3, 0], velEsp: 0.3, vida: 0.55, tam: [0.26, 0.05], cor: '#ffd65a', cor2: '#ff2a00', alfa: 0.9 });
      }
      fogo.atualizar(dt);
    }
  }

  return { grupo, partes, atualizar, maoD, maoE, ossos, ap };
}

// Libera memória da GPU de um personagem que não será mais usado
// (a malha do modelo é compartilhada entre todos e fica).
export function descartar(obj) {
  obj.traverse((o) => {
    if (o.geometry && !o.geometry.userData.compartilhada) o.geometry.dispose();
    if (o.material) [].concat(o.material).forEach((m) => m.dispose()); // pode ser uma lista (modelos da turma)
  });
}
