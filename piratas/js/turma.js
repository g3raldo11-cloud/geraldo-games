// ============================================================
// A TURMA: os personagens de verdade do Super Treta BR (B3NNY 44,
// BENNET, Stef, Neex, Geraldo, Cavalo, Souza, Rip Duck e Omni Mark),
// com os modelos 3D do jogo de luta, presos no mesmo esqueleto de
// 11 ossos de lá. Os dados ficam em assets/turma/turma.json.
//
// construirTurma(id) devolve a mesma interface de construirPersonagem
// ({ grupo, partes, atualizar, maoD, maoE, ossos, ap }), então a
// animação, as armas e os poderes funcionam igual. A mais:
//   altura          altura do boneco (m)
//   trocarModelo(s) B3NNY <-> BENNET (Modo Bennet)
//   brilho(cor, k)  brilho do corpo (Rage, Modo Bennet)
//   girarRoda()     a roda do Mahoraga do Rip Duck gira 1/8
// ============================================================
import * as THREE from 'three';
import { urlArquivo } from './arquivos.js';
import { S } from './nucleo.js';

const PI = Math.PI;

// Ajustes de cada boneco: abre = braços afastados do corpo (rad),
// pernas = pernas afastadas, alt = modelo da ULT, roda = roda do Mahoraga
const CFG = {
  benny: { abre: 0.12, pernas: 0.03, alt: 'bennet' },
  bennet: { abre: 0.24, pernas: 0.05 },
  stef: { abre: 0.1, pernas: 0.02 },
  neex: { abre: 0.12, pernas: 0.03 },
  geraldo: { abre: 0.3, pernas: 0.06 },
  cavalo: { abre: 0.14, pernas: 0.03 },
  souza: { abre: 0.26, pernas: 0.05 },
  duck: { abre: 0.16, pernas: 0.05, roda: true },
  omni: { abre: 0.16, pernas: 0.04 },
};

let DADOS = null, promessa = null;
const GEO = {}, TEX = {};

// Carrega os modelos (uma vez só). Pode chamar quantas vezes quiser.
export function carregarTurma() {
  promessa ||= fetch(urlArquivo('assets/turma/turma.json'))
    .then((r) => { if (!r.ok) throw new Error('turma.json: ' + r.status); return r.json(); })
    .then((d) => { DADOS = d; return d; })
    .catch((e) => { promessa = null; throw e; }); // deixa tentar de novo depois
  return promessa;
}
export const turmaPronta = () => !!DADOS;
export const temTurma = (id) => !!(DADOS && (DADOS.mdl[id] || DADOS.tx[id]));

// ---------- Leitura dos dados (base64 compactado) ----------
const b64 = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
const linear = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };

function pesos(g, d) { // cada vértice segue até 2 ossos
  if (!d.j) return;
  const j = new Uint8Array(b64(d.j)), w = new Uint8Array(b64(d.w)), n = w.length;
  const SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { SI[i * 4] = j[i * 2]; SI[i * 4 + 1] = j[i * 2 + 1]; SW[i * 4] = w[i] / 255; SW[i * 4 + 1] = 1 - w[i] / 255; }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4));
}
function posicoes(g, s) {
  const q = new Int16Array(b64(s)), P = new Float32Array(q.length);
  for (let i = 0; i < q.length; i++) P[i] = q[i] / 1e4;
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
}

// boneco do models.js: cor por vértice (paleta + sombra pintada nos cantos)
function geoMdl(chave, d) {
  if (GEO[chave]) return GEO[chave];
  const g = new THREE.BufferGeometry();
  posicoes(g, d.p);
  const ci = new Uint8Array(b64(d.c)), ao = d.ao ? new Uint8Array(b64(d.ao)) : null, C = new Float32Array(ci.length * 3);
  ci.forEach((k, i) => {
    const h = d.pal[k];
    let r = h >> 16, gg = (h >> 8) & 255, b = h & 255;
    if (ao) { const f = ao[i] / 255; r *= Math.pow(f, 0.82); gg *= f; b *= Math.pow(f, 1.22); }
    C[i * 3] = linear(r); C[i * 3 + 1] = linear(gg); C[i * 3 + 2] = linear(b);
  });
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b64(d.n)), 3, true));
  g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(b64(d.i)), 1));
  pesos(g, d);
  if (d.st) g.setAttribute('st', new THREE.BufferAttribute(new Int16Array(b64(d.st)), 2));
  if (d.ie) { g.addGroup(0, d.ie, 0); g.addGroup(d.ie, Infinity, 1); }
  g.computeBoundingBox(); g.computeBoundingSphere();
  g.userData.compartilhada = true;
  return GEO[chave] = g;
}
// modelo feito pelo jogador (USDZ convertido): malha com textura
function geoTx(id) {
  if (GEO['tx' + id]) return GEO['tx' + id];
  const c = DADOS.tx[id], q = c.g, g = new THREE.BufferGeometry();
  posicoes(g, q.p);
  const u = q.us === 65535 ? new Uint16Array(b64(q.u)) : new Int16Array(b64(q.u)), U = new Float32Array(u.length);
  for (let i = 0; i < u.length; i++) U[i] = u[i] / q.us;
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b64(q.n)), 3, true));
  g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(b64(q.i)), 1));
  pesos(g, q);
  c.grp.forEach(([s, n, m]) => g.addGroup(s, n, m));
  g.computeBoundingBox(); g.computeBoundingSphere();
  g.userData.compartilhada = true;
  return GEO['tx' + id] = g;
}
function textura(i) {
  if (TEX[i]) return TEX[i];
  const im = new Image(), t = new THREE.Texture(im);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.userData.compartilhada = true; // a mesma textura serve para todos e nunca é jogada fora
  im.onload = () => { t.needsUpdate = true; };
  im.src = DADOS.tex[i];
  return TEX[i] = t;
}

// listras retas na roupa (a fase e a máscara vêm por vértice)
function comListras(m) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = 'attribute vec2 st;\nvarying vec2 vSt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSt = st;');
    s.fragmentShader = 'varying vec2 vSt;\n' + s.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\nif (vSt.y > 50.) { float sf = fract(vSt.x * .005); if (vSt.y > 150.) { if (sf >= .8) diffuseColor.rgb *= .45; } else if (sf >= .5) diffuseColor.rgb = vec3(.9); }');
  };
  m.customProgramCacheKey = () => 'listras';
  return m;
}

// ---------- Esqueleto de 11 ossos (o mesmo do Super Treta BR) ----------
function esqueleto() {
  const grupo = new THREE.Group(), corpo = new THREE.Group();
  grupo.add(corpo);
  const B = (p) => { const b = new THREE.Bone(); p.add(b); return b; };
  const hips = B(corpo), chest = B(hips), head = B(chest);
  const J = { grupo, corpo, hips, chest, head, sh: [], el: [], hp: [], kn: [] };
  for (let i = 0; i < 2; i++) { J.sh.push(B(chest)); J.el.push(B(J.sh[i])); J.hp.push(B(hips)); J.kn.push(B(J.hp[i])); }
  J.ossos = [hips, chest, head, J.sh[0], J.el[0], J.sh[1], J.el[1], J.hp[0], J.kn[0], J.hp[1], J.kn[1]];
  return J;
}
// posição dos ossos conforme as medidas do boneco (i = 0 é o lado +X)
function medidas(J, k) {
  J.hips.position.set(0, k.hipY, 0);
  J.head.position.set(0, k.ny, k.nz || 0);
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1;
    J.sh[i].position.set(s * k.sx, k.sy, k.sz || 0); J.el[i].position.set(0, -k.ual, 0);
    J.hp[i].position.set(s * k.hx, -0.02, k.hz || 0); J.kn[i].position.set(0, -k.tl, 0);
  }
}
// prende a malha no esqueleto na pose em que ela foi modelada
function vincular(J, k, malha) {
  medidas(J, k);
  J.ossos.forEach((b) => b.rotation.set(0, 0, 0));
  J.sh[0].rotation.z = k.aA; J.sh[1].rotation.z = -k.aA; J.hp[0].rotation.z = k.aL; J.hp[1].rotation.z = -k.aL;
  J.corpo.add(malha);
  J.grupo.updateMatrixWorld(true);
  malha.bind(new THREE.Skeleton(J.ossos));
  J.ossos.forEach((b) => b.rotation.set(0, 0, 0));
  malha.castShadow = true; malha.receiveShadow = true; malha.frustumCulled = false;
}
// comprimento antebraço + mão (para pôr a arma no meio da mão)
function compMao(malha, idx) {
  const g = malha.geometry, P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight;
  if (!SI) return 0.3;
  const inv = malha.skeleton.boneInverses[idx], v = new THREE.Vector3();
  let min = 0;
  for (let i = 0; i < P.count; i++) {
    const a = SI.getX(i), b = SI.getY(i), w = SW.getX(i);
    if (!((a === idx && w >= 0.5) || (b === idx && w < 0.5))) continue;
    v.fromBufferAttribute(P, i).applyMatrix4(inv);
    if (v.y < min) min = v.y;
  }
  return -min || 0.3;
}

// ---------- Montagem ----------
export function construirTurma(id, ap = {}) {
  if (!DADOS) throw new Error('A turma ainda não carregou (espere carregarTurma).');
  const cfg = CFG[id] || {}, J = esqueleto(), mats = [];
  let k, mA, mB = null, kB = null, topo;
  if (DADOS.mdl[id]) { // boneco do models.js (cor por vértice)
    const D = DADOS.mdl[id];
    const pele = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.04 });
    const olho = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0 });
    mats.push(pele, olho);
    const matCorpo = (d) => { if (!d.body.st) return pele; const m = comListras(pele.clone()); mats.push(m); return m; };
    const fazer = (nome) => { const d = DADOS.mdl[nome]; const m = new THREE.SkinnedMesh(geoMdl('m' + nome, d.body), matCorpo(d)); vincular(J, d.sk, m); return m; };
    if (cfg.alt && DADOS.mdl[cfg.alt]) { kB = DADOS.mdl[cfg.alt].sk; mB = fazer(cfg.alt); mB.visible = false; }
    k = D.sk; mA = fazer(id); medidas(J, k);
    const cab = new THREE.Mesh(geoMdl('h' + id, D.head), [pele, olho]);
    cab.castShadow = true; cab.receiveShadow = true;
    J.head.add(cab);
    topo = k.hipY + k.ny + (cab.geometry.boundingBox?.max.y || 0.25);
  } else { // modelo com textura
    const T = DADOS.tx[id];
    T.mt.forEach(([ti, a, cor]) => {
      const m = new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0.02, side: THREE.DoubleSide, alphaTest: a ? 0.5 : 0 });
      if (ti >= 0) m.map = textura(ti); else m.color.setHex(cor);
      mats.push(m);
    });
    k = T.sk; mA = new THREE.SkinnedMesh(geoTx(id), mats); vincular(J, k, mA); medidas(J, k);
    topo = T.h || 1.8;
  }
  const { grupo } = J;

  // mãos: "D" é a mão direita do personagem (lado -X, a que segura a arma)
  const maoD = new THREE.Group(), maoE = new THREE.Group();
  J.el[1].add(maoD); J.el[0].add(maoE);
  const posMaos = (m) => { const L = compMao(m, 6) * 0.78, L2 = compMao(m, 4) * 0.78; maoD.position.set(0, -L, 0.02); maoE.position.set(0, -L2, 0.02); return [L, L2]; };
  const maosA = posMaos(mA), maosB = mB ? (() => { medidas(J, kB); const r = posMaos(mB); medidas(J, k); return r; })() : null;
  if (mB) { maoD.position.y = -maosA[0]; maoE.position.y = -maosA[1]; }

  // a roda do Mahoraga (Rip Duck): flutua em cima da cabeça e gira a cada adaptação
  let roda = null, giroRoda = 0, rodaBrilho = 0;
  if (cfg.roda && DADOS.tx.roda) {
    const R = DADOS.tx.roda;
    const rm = R.mt.map(([, , cor]) => { const m = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.32, metalness: 0.55, side: THREE.DoubleSide }); mats.push(m); return m; });
    const giro = new THREE.Mesh(geoTx('roda'), rm); giro.castShadow = true;
    const incl = new THREE.Group(); incl.rotation.x = 1; incl.add(giro);
    roda = new THREE.Group(); roda.add(incl);
    roda.position.set(0, topo - k.hipY - k.ny + 0.3, 0);
    J.head.add(roda);
    roda.userData.giro = giro;
  }

  // ----- Pivôs (mesma interface do personagem do jogo) -----
  const partes = {};
  for (const n of ['bracoE', 'bracoD', 'cotoveloE', 'cotoveloD', 'pernaE', 'pernaD', 'joelhoE', 'joelhoD', 'cabeca', 'tronco']) partes[n] = new THREE.Object3D();
  partes.cotoveloE.rotation.x = partes.cotoveloD.rotation.x = -0.12;
  const abre = cfg.abre ?? 0.14, pernas = cfg.pernas ?? 0.03, FRENTE = -0.08;
  const LADOS = [['E', 1, -1], ['D', 0, 1]]; // lado, índice do osso, sinal de "para fora"
  function aplicarPose() {
    for (const [l, i, s] of LADOS) {
      const b = partes['braco' + l].rotation;
      J.sh[i].rotation.set(b.x + FRENTE, b.y, b.z + s * abre);
      J.el[i].rotation.set(partes['cotovelo' + l].rotation.x, 0, 0);
      const p = partes['perna' + l].rotation;
      J.hp[i].rotation.set(p.x, p.y, p.z + s * pernas);
      J.kn[i].rotation.set(partes['joelho' + l].rotation.x, 0, 0);
    }
    J.head.rotation.copy(partes.cabeca.rotation);
    J.chest.rotation.copy(partes.tronco.rotation);
  }
  grupo.updateMatrixWorld = function (forcar) { aplicarPose(); THREE.Object3D.prototype.updateMatrixWorld.call(this, forcar); };
  grupo.updateMatrixWorld(true);

  // ----- Controles extras -----
  let alt = false;
  const topoA = topo, topoB = mB ? kB.hipY + kB.ny + (topo - k.hipY - k.ny) : topo;
  function trocarModelo(sim) { // B3NNY ⇄ BENNET (devolve true se trocou)
    if (!mB || sim === alt) return false;
    alt = sim; mA.visible = !sim; mB.visible = sim;
    medidas(J, sim ? kB : k);
    const m = sim ? maosB : maosA; maoD.position.y = -m[0]; maoE.position.y = -m[1];
    obj.altura = sim ? topoB : topoA;
    return true;
  }
  const corBrilho = new THREE.Color(), _c = new THREE.Color();
  let kBrilho = 0;
  function brilho(cor, intensidade = 0.5) { if (cor) corBrilho.set(cor); kBrilho = cor ? intensidade : 0; }
  function girarRoda() { giroRoda += PI / 4; rodaBrilho = 1; }

  const _q = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _p = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0);
  function atualizar(dt, t) {
    if (kBrilho > 0) { // brilho pulsando (some quando o poder acaba)
      _c.copy(corBrilho).multiplyScalar(kBrilho * (0.75 + Math.sin(t * 9) * 0.25));
      for (const m of mats) m.emissive?.copy(_c);
    } else if (kBrilho === 0 && mats[0].userData.brilhou) for (const m of mats) m.emissive?.setRGB(0, 0, 0);
    mats[0].userData.brilhou = kBrilho > 0;
    if (roda) {
      const g = roda.userData.giro, f = 1 - Math.pow(0.86, dt * 60);
      g.rotation.y += (giroRoda - g.rotation.y) * f;
      rodaBrilho = Math.max(0, rodaBrilho - dt * 0.7);
      for (const m of g.material) m.emissive.setRGB(0.5 * rodaBrilho, 0.36 * rodaBrilho, 0.04 * rodaBrilho);
      // a roda fica de frente para a câmera (só gira em volta do eixo vertical)
      const cam = S.camera;
      if (cam) {
        roda.getWorldPosition(_p);
        const ang = Math.atan2(cam.position.x - _p.x, cam.position.z - _p.z);
        roda.parent.getWorldQuaternion(_qp).invert();
        roda.quaternion.copy(_qp.multiply(_q.setFromAxisAngle(_y, ang)));
      }
    }
  }

  const ossos = { pelvis: J.hips, thighR: J.hp[1], thighL: J.hp[0], spine02: J.chest, spine04: J.chest, neck03: J.head, handR: maoD, handL: maoE };
  const obj = { grupo, partes, atualizar, maoD, maoE, ossos, ap, turma: id, altura: topo, J, trocarModelo, brilho, girarRoda, temAlt: !!mB };
  return obj;
}
