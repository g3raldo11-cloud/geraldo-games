// ============================================================
// Personagem 3D realista (procedural, sem modelos baixados).
//
// Corpo montado com formas "loft" (seções elípticas suavizadas),
// cabeça modelada com mandíbula, nariz, orelhas, olhos com íris,
// pálpebras, sobrancelhas e lábios; mãos com dedos; cabelo em mechas;
// roupas e chapéus com materiais PBR.
//
// construirPersonagem(aparencia) -> { grupo, partes }
//   partes: bracoE/D, cotoveloE/D, pernaE/D, joelhoE/D, cabeca (pivôs p/ animar)
// O personagem olha para +Z e tem ~1,80 m de altura.
// ============================================================
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const PI = Math.PI;

// ---------- Materiais ----------
export function material(cor, rugosidade = 0.85) {
  return new THREE.MeshStandardMaterial({ color: cor, roughness: rugosidade, metalness: 0 });
}
function matPele(cor) {
  const m = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.52, metalness: 0 });
  m.emissive = new THREE.Color(cor).multiplyScalar(0.035); // simula luz atravessando a pele
  return m;
}
function matTecido(cor) { return new THREE.MeshStandardMaterial({ color: cor, roughness: 0.92, metalness: 0 }); }
function matCabelo(cor) {
  return new THREE.MeshPhysicalMaterial({ color: cor, roughness: 0.42, metalness: 0.05, sheen: 1, sheenColor: new THREE.Color(cor).multiplyScalar(2.2), sheenRoughness: 0.4 });
}

// ---------- Geometria base: "loft" (tubo com seções elípticas) ----------
// secoes: [{y, rx, rz, ox, oz}] do alto para baixo
function loft(secoes, radial = 20, tampas = true) {
  const pos = [], idx = [], n = secoes.length;
  for (const s of secoes) for (let j = 0; j < radial; j++) {
    const a = (j / radial) * PI * 2;
    pos.push((s.ox || 0) + Math.cos(a) * s.rx, s.y, (s.oz || 0) + Math.sin(a) * s.rz);
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < radial; j++) {
    const a = i * radial + j, b = i * radial + ((j + 1) % radial), c = (i + 1) * radial + j, d = (i + 1) * radial + ((j + 1) % radial);
    idx.push(a, b, c, b, d, c);
  }
  if (tampas) {
    const topo = pos.length / 3; const s0 = secoes[0], s1 = secoes[n - 1];
    pos.push(s0.ox || 0, s0.y, s0.oz || 0); pos.push(s1.ox || 0, s1.y, s1.oz || 0);
    for (let j = 0; j < radial; j++) {
      const j2 = (j + 1) % radial;
      idx.push(topo, j2, j);
      idx.push(topo + 1, (n - 1) * radial + j, (n - 1) * radial + j2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const sec = (y, rx, rz, ox = 0, oz = 0) => ({ y, rx, rz, ox, oz });
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; return m; };

// ---------- Tipos de corpo ----------
const CORPOS = {
  normal: { sw: 1.0,  lt: 1.0,  tz: [1, 1, 1, 1], tx: [1, 1, 1, 1] },
  magro:  { sw: 0.88, lt: 0.8,  tz: [0.88, 0.85, 0.85, 0.9], tx: [0.88, 0.86, 0.88, 0.9] },
  forte:  { sw: 1.2,  lt: 1.3,  tz: [1.1, 1.05, 1.1, 1.2], tx: [1.1, 1.05, 1.15, 1.25] },
  gordo:  { sw: 1.22, lt: 1.2,  tz: [1.5, 1.9, 1.7, 1.25], tx: [1.2, 1.35, 1.25, 1.2] },
};

// ---------- Cabeça ----------
const HX = 0.083, HY = 0.108, HZ = 0.098; // semi-eixos da cabeça

// Esfera unitária deformada: mandíbula afinando, queixo, crânio maior atrás.
function geoCabeca() {
  const g = new THREE.SphereGeometry(1, 36, 28);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const baixo = Math.max(0, -y);
    x *= 1 - 0.24 * baixo * baixo;                 // mandíbula mais estreita
    if (y < -0.25 && z > 0) z += 0.1 * Math.pow((-y - 0.25) / 0.75, 1.5) * z; // queixo à frente
    if (z < 0) z *= 1.06;                           // nuca
    if (z > 0 && y > 0.2) z *= 0.96;                // testa levemente reta
    const bochecha = Math.exp(-Math.pow((y + 0.1) / 0.35, 2)) * (z > 0 ? 0.04 : 0);
    x *= 1 + bochecha;
    p.setXYZ(i, x * HX, y * HY, z * HZ);
  }
  g.computeVertexNormals();
  return g;
}

let _iris = {};
function texturaOlho(corIris) {
  if (_iris[corIris]) return _iris[corIris];
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#f4f1ec'; x.fillRect(0, 0, 128, 128);
  const g = x.createRadialGradient(64, 64, 6, 64, 64, 40);
  g.addColorStop(0, '#0a0a0a'); g.addColorStop(0.28, '#0a0a0a'); g.addColorStop(0.32, corIris); g.addColorStop(0.8, corIris); g.addColorStop(1, '#1a0f08');
  x.fillStyle = g; x.beginPath(); x.arc(64, 64, 40, 0, PI * 2); x.fill();
  x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.arc(78, 50, 7, 0, PI * 2); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return (_iris[corIris] = t);
}

function montarRosto(cab, ap, pele) {
  const escuro = '#2a1a18';
  const tipo = ap.rosto;
  const corCab = ap.corCabelo;
  const olhoR = 0.0155;
  const matOlho = (cor) => new THREE.MeshStandardMaterial({ map: texturaOlho(cor), roughness: 0.15, metalness: 0 });
  const matLid = matPele(pele);
  const irisCor = ap.tomPele === '#4a2c17' || ap.tomPele === '#6b4226' ? '#3b2210' : '#5a7a3a';
  const abertura = { feliz: -0.42, serio: -0.3, bravo: -0.05, surpreso: -0.85, piscada: -0.4 }[tipo] ?? -0.4;
  const olhos = [];
  for (const lado of [-1, 1]) {
    const g = new THREE.Group();
    const x = lado * 0.036, y = 0.012, z = 0.087;
    g.position.set(x, y, z);
    const bola = mesh(new THREE.SphereGeometry(olhoR, 20, 14), matOlho(irisCor));
    bola.rotation.y = -PI / 2; // textura da íris voltada para a frente
    bola.castShadow = false;
    g.add(bola);
    const lid = mesh(new THREE.SphereGeometry(olhoR * 1.1, 18, 8, 0, PI * 2, 0, PI * 0.42), matLid);
    lid.castShadow = false;
    let ab = abertura;
    if (tipo === 'piscada' && lado === -1) ab = 1.3; // olho fechado
    lid.rotation.x = ab;
    g.add(lid);
    // pálpebra inferior discreta
    const lid2 = mesh(new THREE.SphereGeometry(olhoR * 1.08, 14, 6, 0, PI * 2, PI * 0.78, PI * 0.22), matLid);
    lid2.castShadow = false; g.add(lid2);
    cab.add(g); olhos.push(g);
    // sobrancelha
    const curva = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.022, 0, 0), new THREE.Vector3(0, 0.006, 0), new THREE.Vector3(0.022, -0.002, 0)]);
    const sob = mesh(new THREE.TubeGeometry(curva, 10, 0.0042, 6), matCabelo(corCab));
    const incl = { bravo: 0.42, surpreso: -0.12, serio: 0.08, feliz: -0.05, piscada: -0.05 }[tipo] ?? 0;
    sob.position.set(lado * 0.037, 0.046 + (tipo === 'surpreso' ? 0.012 : 0) - (tipo === 'bravo' ? 0.008 : 0), 0.086);
    sob.rotation.set(-0.25, lado * 0.25, -lado * incl * (lado === 1 ? 1 : 1) * 1);
    sob.rotation.z = lado === 1 ? incl : -incl; // bravo: pontas internas para baixo
    sob.rotation.z *= -1;
    sob.castShadow = false;
    cab.add(sob);
  }
  // nariz
  const nariz = new THREE.Group();
  nariz.add(mesh(new THREE.CapsuleGeometry(0.0095, 0.03, 4, 10), matPele(pele), 0, 0.008, 0));
  const ponta = mesh(new THREE.SphereGeometry(0.0145, 14, 10), matPele(pele), 0, -0.012, 0.01); ponta.scale.set(1.05, 0.9, 1);
  nariz.add(ponta);
  for (const l of [-1, 1]) nariz.add(mesh(new THREE.SphereGeometry(0.008, 8, 6), matPele(pele), l * 0.011, -0.014, 0.0));
  nariz.position.set(0, -0.015, 0.093); nariz.rotation.x = 0.18;
  cab.add(nariz);
  // boca
  const corLabio = new THREE.Color(pele).lerp(new THREE.Color('#8a3b3f'), 0.55);
  const matLabio = new THREE.MeshStandardMaterial({ color: corLabio, roughness: 0.35 });
  const my = -0.058, mz = 0.085;
  const labio = (pts, r) => { const m = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 14, r, 8), matLabio); m.castShadow = false; cab.add(m); };
  if (tipo === 'surpreso') {
    const o = mesh(new THREE.TorusGeometry(0.014, 0.0055, 8, 16), matLabio, 0, my - 0.004, mz + 0.002);
    const fundo = mesh(new THREE.CircleGeometry(0.0135, 14), new THREE.MeshBasicMaterial({ color: '#2a0d10' }), 0, my - 0.004, mz + 0.0025);
    o.castShadow = false; cab.add(o, fundo);
  } else {
    const c = { feliz: 0.011, serio: 0, bravo: -0.006, piscada: 0.013 }[tipo] ?? 0;
    const w = tipo === 'bravo' ? 0.026 : 0.031;
    labio([[-w, my + c, mz - 0.012], [-w * 0.5, my - 0.002, mz - 0.001], [0, my + 0.003, mz + 0.002], [w * 0.5, my - 0.002, mz - 0.001], [w, my + c, mz - 0.012]], 0.0036);
    labio([[-w, my + c, mz - 0.012], [-w * 0.5, my - 0.011 + c * 0.2, mz - 0.003], [0, my - 0.015 + c * 0.2, mz], [w * 0.5, my - 0.011 + c * 0.2, mz - 0.003], [w, my + c, mz - 0.012]], 0.0046);
  }
  // orelhas
  for (const l of [-1, 1]) {
    const o = mesh(new THREE.SphereGeometry(0.02, 12, 10), matPele(pele), l * (HX - 0.002), -0.006, -0.004);
    o.scale.set(0.45, 1.25, 0.8); o.rotation.y = l * 0.25; cab.add(o);
  }
}

// ---------- Cabelo ----------
function ellipsoide(raioMul, theta, phiIni = 0, phiLen = PI * 2) {
  const g = new THREE.SphereGeometry(1, 28, 16, phiIni, phiLen, 0, theta);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let z = p.getZ(i); if (z < 0) z *= 1.06;
    p.setXYZ(i, p.getX(i) * HX * raioMul, p.getY(i) * HY * raioMul, z * HZ * raioMul);
  }
  g.computeVertexNormals();
  return g;
}
// Mecha de cabelo: cápsula curvada que parte de `pos` na direção `dir`.
function mecha(grupo, mat, pos, dir, comp, raio, curva = 0.4) {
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
const pontoCabeca = (theta, phi, k = 1.03) => [-Math.sin(theta) * Math.cos(phi) * HX * k, Math.cos(theta) * HY * k, Math.sin(theta) * Math.sin(phi) * HZ * k];
const normalCabeca = (theta, phi) => { const v = new THREE.Vector3(-Math.sin(theta) * Math.cos(phi) / HX, Math.cos(theta) / HY, Math.sin(theta) * Math.sin(phi) / HZ); return v.normalize().toArray(); };

function montarCabelo(cab, estilo, cor, pele) {
  if (estilo === 'careca') return;
  const mat = matCabelo(cor);
  const g = new THREE.Group(); cab.add(g);
  const topo = (t = 0.36, k = 1.045) => g.add(mesh(ellipsoide(k, PI * t), mat));
  const nuca = (t = 0.62) => g.add(mesh(ellipsoide(1.05, PI * t, PI, PI), mat));
  const franja = (n = 7) => { for (let i = 0; i < n; i++) { const ph = PI / 2 + (i - (n - 1) / 2) * 0.28; const nv = normalCabeca(PI * 0.36, ph); mecha(g, mat, pontoCabeca(PI * 0.35, ph, 1.04), [nv[0] * 0.6, -0.45, nv[2] * 0.8 + 0.2], 0.035, 0.0105, 0.5); } };
  const costeletas = () => { for (const l of [-1, 1]) { const c = mesh(new THREE.CapsuleGeometry(0.009, 0.03, 4, 8), mat, l * (HX * 1.0), 0.02, 0.045); c.scale.set(0.7, 1, 1.2); g.add(c); } };

  switch (estilo) {
    case 'espetado': {
      topo(0.4); nuca(); costeletas();
      for (let i = 0; i < 18; i++) {
        const th = 0.15 + (i % 3) * 0.28, ph = (i / 18) * PI * 2 + i;
        const n = normalCabeca(th, ph); if (n[2] > 0.55 && n[1] < 0.8) continue;
        mecha(g, mat, pontoCabeca(th, ph, 1.0), n, 0.05 + 0.03 * ((i * 7) % 3), 0.017, 0.1);
      }
      break;
    }
    case 'longo': {
      topo(0.4); nuca(0.7); costeletas(); franja(5);
      // cortina de cabelo caindo pelas costas e laterais
      const secs = [];
      for (let i = 0; i <= 8; i++) { const t = i / 8; secs.push(sec(-0.01 - t * 0.34, HX * 1.05 * (1 - 0.1 * t) + 0.012 * t, 0.034 + 0.01 * t, 0, -HZ * 0.82 - 0.012 * t)); }
      const cort = mesh(loft(secs, 18, false), mat); cort.scale.set(1, 1, 1); g.add(cort);
      for (const l of [-1, 1]) for (let k = 0; k < 3; k++) mecha(g, mat, [l * (HX * 0.98), 0.035 - k * 0.005, 0.015 - k * 0.025], [l * 0.06, -1, 0.1], 0.2 - k * 0.02, 0.016, 0.2);
      for (let k = 0; k < 9; k++) mecha(g, mat, [(k - 4) * 0.017, -0.02, -HZ * 0.9], [0, -1, -0.15], 0.28 + (k % 3) * 0.03, 0.017, 0.35);
      break;
    }
    case 'coque': {
      topo(0.4); nuca(); costeletas(); franja(5);
      const b = mesh(new THREE.SphereGeometry(0.048, 18, 14), mat, 0, HY * 0.95, -HZ * 0.5); b.scale.set(1, 0.85, 1); g.add(b);
      const fita = mesh(new THREE.TorusGeometry(0.034, 0.005, 6, 16), matTecido('#c0392b'), 0, HY * 0.82, -HZ * 0.45); fita.rotation.x = PI / 2 - 0.3; g.add(fita);
      break;
    }
    case 'cacheado': {
      topo(0.34, 1.0); nuca(0.55);
      const aneis = [[0.0, 1], [0.22, 6], [0.45, 11], [0.68, 16], [0.9, 18]];
      for (const [fr, n] of aneis) for (let i = 0; i < n; i++) {
        const th = fr * 1.35, ph = (i / n) * PI * 2 + fr * 3;
        const nv = normalCabeca(th, ph); if (nv[2] > 0.3 && nv[1] < 0.72) continue;
        const e = new THREE.Mesh(new THREE.IcosahedronGeometry(0.03 + (i % 3) * 0.004, 1), mat);
        const pp = pontoCabeca(th, ph, 1.02); e.position.set(pp[0] + nv[0] * 0.012, pp[1] + nv[1] * 0.012, pp[2] + nv[2] * 0.012); e.castShadow = true; g.add(e);
      }
      break;
    }
    case 'moicano': {
      g.add(mesh(ellipsoide(1.01, PI * 0.33), matCabelo(new THREE.Color(cor).lerp(new THREE.Color(pele), 0.7))));
      for (let i = 0; i < 12; i++) {
        const th = 0.25 + i * 0.16, ph = i < 6 ? PI / 2 : PI * 1.5; // do alto da testa até a nuca, no plano central
        const a = -0.9 + i * 0.2;
        mecha(g, mat, [0, Math.cos(a) * HY * 1.0, Math.sin(-a) * HZ * 1.0 * 0.95], [0, Math.cos(a), -Math.sin(a) * -1], 0.05 + 0.015 * Math.sin(i / 11 * PI), 0.014, 0.1);
      }
      break;
    }
    default: { // curto
      topo(0.38); nuca(0.6); costeletas(); franja(7);
      for (let i = 0; i < 12; i++) {
        const th = 0.2 + (i % 3) * 0.3, ph = (i / 12) * PI * 2 + 0.4; const n = normalCabeca(th, ph); if (n[2] > 0.5 && n[1] < 0.85) continue;
        mecha(g, mat, pontoCabeca(th, ph, 1.0), n, 0.012, 0.022, 0.1);
      }
    }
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
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.repeat.set(6, 3);
  return (_palha = t);
}
function lathe(pts, mat, seg = 40) {
  const m = mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), mat);
  m.material.side = THREE.DoubleSide;
  return m;
}
function montarChapeu(cab, tipo, cor) {
  const g = new THREE.Group(); const topoY = HY * 0.78;
  switch (tipo) {
    case 'palha': {
      const mt = new THREE.MeshStandardMaterial({ map: texturaPalha(), roughness: 0.95, side: THREE.DoubleSide });
      const perfil = [[0, 0.13], [0.04, 0.134], [0.085, 0.125], [0.103, 0.095], [0.108, 0.04], [0.11, 0.0], [0.15, -0.004], [0.185, -0.006], [0.215, 0.004], [0.228, 0.02], [0.225, 0.024], [0.208, 0.012], [0.16, 0.0], [0.115, 0.0]];
      g.add(lathe(perfil, mt, 48));
      const fita = mesh(new THREE.TorusGeometry(0.106, 0.011, 8, 40), matTecido('#b8281f'), 0, 0.035, 0); fita.rotation.x = PI / 2; fita.scale.set(1, 1, 1.7);
      g.add(fita);
      g.position.set(0, topoY - 0.01, -0.012); g.rotation.x = -0.1;
      break;
    }
    case 'bandana': {
      const m = matTecido(cor);
      g.add(mesh(ellipsoide(1.08, PI * 0.37), m));
      g.add(mesh(ellipsoide(1.07, PI * 0.5, PI, PI), m));
      const no = mesh(new THREE.SphereGeometry(0.02, 10, 8), m, 0, 0.04, -HZ * 1.05);
      g.add(no);
      for (const l of [-1, 1]) { const p = mesh(new THREE.CapsuleGeometry(0.012, 0.08, 4, 8), m, l * 0.018, -0.02, -HZ * 1.12); p.rotation.z = l * 0.25; p.scale.z = 0.4; g.add(p); }
      break;
    }
    case 'bone': {
      const m = matTecido(cor);
      g.add(mesh(ellipsoide(1.09, PI * 0.44), m));
      const aba = mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.012, 24, 1, false, -PI * 0.5, PI), m, 0, 0.02, HZ * 1.0 + 0.04);
      aba.rotation.x = -0.14; aba.scale.set(1.1, 1, 1.0); g.add(aba);
      g.add(mesh(new THREE.SphereGeometry(0.008, 8, 6), matTecido('#ffffff'), 0, HY * 1.07, 0));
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
      aba.position.y = 0.04; g.add(aba);
      const pts = s.getPoints(60).map((p) => new THREE.Vector3(p.x, p.y, 0.017));
      const borda = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 120, 0.0035, 6, true), material('#d4a72c', 0.35));
      borda.rotation.x = PI / 2; borda.rotation.z = PI; borda.position.y = 0.04 + 0.01; g.add(borda);
      g.add(lathe([[0, 0.12], [0.07, 0.118], [0.1, 0.085], [0.108, 0.04], [0.112, 0.0]], mt, 32));
      g.position.y = topoY - 0.035;
      break;
    }
    case 'cartola': {
      const mt = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.35, metalness: 0.05, side: THREE.DoubleSide });
      g.add(lathe([[0, 0.23], [0.085, 0.23], [0.098, 0.222], [0.1, 0.0], [0.17, -0.002], [0.185, 0.008], [0.18, 0.014], [0.16, 0.006], [0.108, 0.004]], mt, 40));
      const fita = mesh(new THREE.CylinderGeometry(0.103, 0.103, 0.035, 36, 1, true), new THREE.MeshStandardMaterial({ color: '#8a1c1c', roughness: 0.6, side: THREE.DoubleSide }), 0, 0.05, 0);
      g.add(fita);
      g.position.y = topoY - 0.03;
      break;
    }
    default: return;
  }
  cab.add(g);
}

// ---------- Mão com dedos ----------
function montarMao(pele, lado, escala) {
  const m = new THREE.Group(); const mp = matPele(pele);
  const palma = mesh(new THREE.SphereGeometry(0.032, 14, 10), mp, 0, -0.03, 0); palma.scale.set(1.0, 1.25, 0.55);
  m.add(palma);
  for (let i = 0; i < 4; i++) { // dedos levemente curvados
    const f = new THREE.Group(); f.position.set(-0.018 + i * 0.012, -0.056, 0);
    const l1 = mesh(new THREE.CapsuleGeometry(0.0072, 0.028, 3, 8), mp, 0, -0.016, 0);
    const j2 = new THREE.Group(); j2.position.y = -0.034;
    const l2 = mesh(new THREE.CapsuleGeometry(0.0064, 0.024, 3, 8), mp, 0, -0.014, 0); j2.add(l2);
    f.add(l1, j2); f.rotation.x = -0.25 - (i === 1 ? 0.05 : 0); j2.rotation.x = -0.45;
    m.add(f);
  }
  const pol = new THREE.Group(); pol.position.set(lado * 0.028, -0.036, 0.01);
  const t1 = mesh(new THREE.CapsuleGeometry(0.0085, 0.026, 3, 8), mp, 0, -0.016, 0); pol.add(t1);
  pol.rotation.set(-0.3, 0, lado * 0.75); m.add(pol);
  m.scale.setScalar(escala);
  return m;
}

// ---------- Personagem completo ----------
export function construirPersonagem(ap) {
  const C = CORPOS[ap.corpo] || CORPOS.normal;
  const pele = ap.tomPele, mpele = matPele(pele);
  const camisa = matTecido(ap.corCamisa), calca = matTecido(ap.corCalca);
  const grupo = new THREE.Group();
  const { sw, lt, tz, tx } = C;

  // ----- Tronco (pele por baixo; camisa por cima) -----
  const torso = (k, margem) => loft([
    sec(1.53, 0.078 * sw * tx[3] + margem, 0.072 + margem),
    sec(1.48, 0.205 * sw * tx[3] + margem, 0.1 * tz[3] + margem),
    sec(1.38, 0.178 * sw * tx[3] + margem, 0.108 * tz[3] + margem),
    sec(1.22, 0.150 * sw * tx[2] + margem, 0.100 * tz[2] + margem, 0, (tz[2] - 1) * 0.02),
    sec(1.06, 0.132 * sw * tx[1] + margem, 0.088 * tz[1] + margem, 0, (tz[1] - 1) * 0.035),
    sec(0.9, 0.152 * sw * tx[0] + margem, 0.098 * tz[0] + margem, 0, (tz[0] - 1) * 0.02),
  ].slice(k), 26);
  grupo.add(mesh(torso(0, 0), mpele));
  const camisaMesh = mesh(loft([
    sec(1.525, 0.082 * sw + 0.006, 0.076 + 0.006),
    sec(1.49, 0.208 * sw * tx[3] + 0.01, 0.103 * tz[3] + 0.01),
    sec(1.38, 0.18 * sw * tx[3] + 0.011, 0.11 * tz[3] + 0.011),
    sec(1.22, 0.152 * sw * tx[2] + 0.012, 0.102 * tz[2] + 0.012, 0, (tz[2] - 1) * 0.02),
    sec(1.06, 0.135 * sw * tx[1] + 0.012, 0.09 * tz[1] + 0.012, 0, (tz[1] - 1) * 0.035),
    sec(0.9, 0.158 * sw * tx[0] + 0.014, 0.102 * tz[0] + 0.014, 0, (tz[0] - 1) * 0.02),
    sec(0.84, 0.162 * sw * tx[0] + 0.016, 0.105 * tz[0] + 0.016, 0, (tz[0] - 1) * 0.02),
  ], 26), camisa);
  grupo.add(camisaMesh);
  // gola da camisa e cinto
  const gola = mesh(new THREE.TorusGeometry(0.075 * sw ** 0.3, 0.011, 8, 24), camisa, 0, 1.525, 0.004); gola.rotation.x = PI / 2; gola.scale.set(1, 1.05, 1); grupo.add(gola);
  const cintoY = 0.99;
  const cinto = mesh(loft([sec(cintoY + 0.025, 0.138 * sw * tx[1] + 0.004, 0.092 * tz[1] + 0.004, 0, (tz[1] - 1) * 0.035), sec(cintoY - 0.02, 0.146 * sw * tx[1] + 0.006, 0.096 * tz[1] + 0.006, 0, (tz[1] - 1) * 0.03)], 26, false), material('#2a1a10', 0.5));
  // (cinto só aparece se a camisa for curta; fica coberto pela camisa — mantido por compatibilidade visual no quadril)
  grupo.add(mesh(loft([sec(0.97, 0.148 * sw * tx[0], 0.094 * tz[0], 0, (tz[0] - 1) * 0.02), sec(0.9, 0.148 * sw * tx[0], 0.094 * tz[0], 0, (tz[0] - 1) * 0.02)], 26, false), calca));
  // pescoço
  grupo.add(mesh(loft([sec(1.62, 0.048, 0.05, 0, 0.004), sec(1.56, 0.052, 0.054, 0, 0.002), sec(1.5, 0.062, 0.062)], 16), mpele));

  // ----- Pernas -----
  const pernas = [], joelhos = [];
  for (const lado of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(lado * 0.085 * sw, 0.92, 0);
    piv.add(mesh(loft([
      sec(0.02, 0.076 * lt, 0.086 * lt, 0, (tz[0] - 1) * 0.02),
      sec(-0.12, 0.078 * lt, 0.082 * lt),
      sec(-0.28, 0.066 * lt, 0.07 * lt),
      sec(-0.44, 0.054 * lt, 0.058 * lt),
    ], 18), calca));
    const joelho = new THREE.Group(); joelho.position.y = -0.44;
    joelho.add(mesh(new THREE.SphereGeometry(0.054 * lt, 14, 10), calca));
    joelho.add(mesh(loft([
      sec(0, 0.054 * lt, 0.058 * lt),
      sec(-0.1, 0.055 * lt, 0.064 * lt, 0, -0.012),
      sec(-0.26, 0.042 * lt, 0.046 * lt, 0, -0.006),
      sec(-0.37, 0.034 * lt, 0.036 * lt),
      sec(-0.405, 0.037 * lt, 0.04 * lt),
    ], 18), calca));
    // sapato: ponta arredondada, sola e cano
    const corSap = new THREE.Color(ap.corSapato);
    const msap = new THREE.MeshStandardMaterial({ color: corSap, roughness: 0.55 });
    const sapato = new THREE.Group(); sapato.position.set(0, -0.4, 0);
    const bico = mesh(new THREE.SphereGeometry(0.05, 16, 12), msap, 0, -0.025, 0.055); bico.scale.set(0.95 * lt ** 0.4, 0.62, 1.7);
    const calc = mesh(new THREE.SphereGeometry(0.042, 12, 10), msap, 0, -0.012, -0.02); calc.scale.set(0.95 * lt ** 0.4, 0.9, 1.0);
    const sola = mesh(new THREE.BoxGeometry(0.082 * lt ** 0.4, 0.014, 0.215), material('#1a1410', 0.8), 0, -0.066, 0.05);
    sapato.add(bico, calc, sola); joelho.add(sapato);
    piv.add(joelho); grupo.add(piv); pernas.push(piv); joelhos.push(joelho);
  }

  // ----- Braços -----
  const bracos = [], cotovelos = [];
  for (const lado of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(lado * (0.2 * sw * tx[3] + 0.02), 1.455, 0);
    piv.rotation.z = lado * 0.07;
    piv.add(mesh(new THREE.SphereGeometry(0.052 * lt ** 0.8, 16, 12), camisa));
    piv.add(mesh(loft([sec(0, 0.045 * lt, 0.046 * lt), sec(-0.14, 0.041 * lt, 0.042 * lt), sec(-0.28, 0.034 * lt, 0.035 * lt)], 16), mpele));
    piv.add(mesh(loft([sec(0.005, 0.055 * lt, 0.055 * lt), sec(-0.09, 0.049 * lt, 0.05 * lt), sec(-0.17, 0.048 * lt, 0.049 * lt)], 16), camisa)); // manga curta
    const cot = new THREE.Group(); cot.position.y = -0.28;
    cot.add(mesh(new THREE.SphereGeometry(0.034 * lt, 12, 10), mpele));
    cot.add(mesh(loft([sec(0, 0.034 * lt, 0.034 * lt), sec(-0.1, 0.034 * lt, 0.033 * lt), sec(-0.21, 0.024 * lt, 0.022 * lt)], 14), mpele));
    const mao = montarMao(pele, lado, lt ** 0.5); mao.position.y = -0.215; mao.rotation.x = -0.12; cot.add(mao);
    cot.rotation.x = -0.12;
    piv.add(cot); grupo.add(piv); bracos.push(piv); cotovelos.push(cot);
  }

  // ----- Cabeça -----
  const cabeca = new THREE.Group(); cabeca.position.y = 1.69;
  cabeca.add(mesh(geoCabeca(), mpele));
  montarRosto(cabeca, ap, pele);
  montarCabelo(cabeca, ap.cabelo, ap.corCabelo, pele);
  montarChapeu(cabeca, ap.chapeu, ap.corChapeu);
  grupo.add(cabeca);

  grupo.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  return {
    grupo,
    partes: { pernaE: pernas[0], pernaD: pernas[1], joelhoE: joelhos[0], joelhoD: joelhos[1], bracoE: bracos[0], bracoD: bracos[1], cotoveloE: cotovelos[0], cotoveloD: cotovelos[1], cabeca },
  };
}

// Libera memória da GPU de um personagem que não será mais usado.
export function descartar(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) o.material.dispose();
  });
}
