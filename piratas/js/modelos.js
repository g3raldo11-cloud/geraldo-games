// ============================================================
// Modelos 3D montados com formas simples (sem arquivos baixados):
// pato de óculos, boneca de pelúcia (mochila), cavalo, e os bichos
// e criaturas dos inimigos e chefes.
// Todos olham para +Z, com a base em y = 0 (salvo indicação).
// ============================================================
import * as THREE from 'three';

const PI = Math.PI;
export const mat = (cor, rug = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color: cor, roughness: rug, metalness: 0, ...extra });
export const brilho = (cor, intensidade = 1.5) => new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: intensidade, roughness: 0.4 });
export function peca(grupo, geo, m, x = 0, y = 0, z = 0, sombra = true) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = sombra; o.receiveShadow = true; grupo.add(o); return o;
}
// cápsula de a até b (pontos [x,y,z])
export function capsulaEntre(grupo, m, a, b, r) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), d = vb.clone().sub(va);
  const o = peca(grupo, new THREE.CapsuleGeometry(r, Math.max(0.001, d.length()), 4, 10), m);
  o.position.copy(va).addScaledVector(d, 0.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return o;
}

// ---------- Pato de óculos escuros (~1 m de altura) ----------
export function criarPato({ cor = '#ffd23f', bico = '#ff8c1a', oculos = '#111111' } = {}) {
  const g = new THREE.Group();
  const mc = mat(cor, 0.45), mb = mat(bico, 0.4);
  const corpo = peca(g, new THREE.SphereGeometry(0.42, 24, 18), mc, 0, 0.4, -0.02); corpo.scale.set(1, 0.8, 1.22);
  const peito = peca(g, new THREE.SphereGeometry(0.3, 20, 14), mc, 0, 0.45, 0.25); peito.scale.set(1, 0.95, 0.9);
  const cauda = peca(g, new THREE.ConeGeometry(0.16, 0.34, 14), mc, 0, 0.62, -0.5); cauda.rotation.x = -2.2;
  for (const l of [-1, 1]) { // asas
    const a = peca(g, new THREE.SphereGeometry(0.24, 18, 12), mat(new THREE.Color(cor).multiplyScalar(0.92), 0.5), l * 0.38, 0.46, -0.06);
    a.scale.set(0.35, 0.62, 1.05); a.rotation.set(-0.25, 0, l * 0.15);
  }
  const cab = new THREE.Group(); cab.position.set(0, 0.92, 0.24); g.add(cab);
  peca(cab, new THREE.SphereGeometry(0.29, 24, 18), mc);
  const b = peca(cab, new THREE.CapsuleGeometry(0.095, 0.2, 6, 12), mb, 0, -0.07, 0.3); b.rotation.x = PI / 2; b.scale.set(1.45, 1, 0.42);
  const bocaB = peca(cab, new THREE.CapsuleGeometry(0.08, 0.14, 6, 10), mb, 0, -0.115, 0.26); bocaB.rotation.x = PI / 2 + 0.15; bocaB.scale.set(1.3, 1, 0.3);
  // óculos escuros: duas lentes arredondadas, ponte e hastes
  const mo = new THREE.MeshStandardMaterial({ color: oculos, roughness: 0.08, metalness: 0.6 });
  for (const l of [-1, 1]) {
    const lente = peca(cab, new THREE.CylinderGeometry(0.1, 0.1, 0.03, 20), mo, l * 0.115, 0.06, 0.255);
    lente.rotation.x = PI / 2; lente.scale.set(1.15, 1, 0.82); lente.rotation.z = l * 0.12;
    const haste = peca(cab, new THREE.BoxGeometry(0.018, 0.022, 0.24), mo, l * 0.245, 0.07, 0.12); haste.rotation.y = l * 0.28;
  }
  peca(cab, new THREE.BoxGeometry(0.07, 0.022, 0.02), mo, 0, 0.085, 0.275);
  for (const l of [-1, 1]) { // pés
    const p = peca(g, new THREE.CylinderGeometry(0.11, 0.13, 0.04, 14), mb, l * 0.14, 0.02, 0.12); p.scale.set(1, 1, 1.5);
  }
  g.userData.cabeca = cab;
  return g;
}

// ---------- Boneca de pelúcia segurando um videogame (mochila) ----------
// Fica nas costas: a frente da boneca aponta para -Z (para trás do jogador).
export function criarBonecaMochila() {
  const g = new THREE.Group();
  const pano = mat('#e8508f', 0.95), pele = mat('#ffd9c0', 0.95), cabelo = mat('#ff8a2a', 0.98), escuro = mat('#2b2b33', 0.5);
  const b = new THREE.Group(); b.rotation.y = PI; g.add(b); // tudo virado para trás
  const vestido = peca(b, new THREE.CylinderGeometry(0.075, 0.105, 0.16, 16), pano, 0, 0.0, 0);
  vestido.scale.set(1, 1, 0.85);
  peca(b, new THREE.SphereGeometry(0.078, 16, 12), pano, 0, 0.08, 0).scale.set(1, 0.6, 0.85);
  const cab = peca(b, new THREE.SphereGeometry(0.085, 20, 16), pele, 0, 0.175, 0.005);
  const cap = peca(b, new THREE.SphereGeometry(0.091, 20, 12, 0, PI * 2, 0, PI * 0.52), cabelo, 0, 0.18, -0.006); cap.rotation.x = -0.35;
  for (const l of [-1, 1]) { // marias-chiquinhas de lã
    peca(b, new THREE.SphereGeometry(0.04, 12, 10), cabelo, l * 0.085, 0.21, -0.02);
    peca(b, new THREE.SphereGeometry(0.03, 10, 8), cabelo, l * 0.1, 0.16, -0.03);
    peca(b, new THREE.CylinderGeometry(0.013, 0.013, 0.01, 10), mat('#111', 0.3), l * 0.03, 0.185, 0.082).rotation.x = PI / 2; // olho de botão
    peca(b, new THREE.SphereGeometry(0.014, 8, 6), mat('#ff9fb4', 0.9), l * 0.05, 0.155, 0.072).scale.set(1, 0.6, 0.4); // bochecha
  }
  const sorriso = peca(b, new THREE.TorusGeometry(0.022, 0.003, 6, 12, PI), mat('#7a1f2b', 0.6), 0, 0.152, 0.08); sorriso.rotation.z = PI;
  // braços segurando o controle na frente
  for (const l of [-1, 1]) capsulaEntre(b, pele, [l * 0.07, 0.07, 0.0], [l * 0.045, 0.0, 0.09], 0.022);
  for (const l of [-1, 1]) capsulaEntre(b, pele, [l * 0.045, -0.07, 0.02], [l * 0.05, -0.12, 0.11], 0.026); // pernas
  const ctrl = new THREE.Group(); ctrl.position.set(0, -0.005, 0.11); ctrl.rotation.x = -0.5; b.add(ctrl);
  peca(ctrl, new THREE.BoxGeometry(0.12, 0.025, 0.055), escuro);
  for (const l of [-1, 1]) peca(ctrl, new THREE.CylinderGeometry(0.022, 0.018, 0.05, 10), escuro, l * 0.055, -0.004, -0.018).rotation.x = 0.4;
  const cores = ['#e74c3c', '#2ecc71', '#3498db', '#f1c40f'];
  [[0.03, 0.012], [0.045, 0.0], [0.03, -0.012], [0.015, 0.0]].forEach(([x, z], i) => peca(ctrl, new THREE.SphereGeometry(0.0065, 8, 6), brilho(cores[i], 0.4), x, 0.014, z));
  peca(ctrl, new THREE.BoxGeometry(0.03, 0.008, 0.009), mat('#111'), -0.03, 0.014, 0);
  peca(ctrl, new THREE.BoxGeometry(0.009, 0.008, 0.03), mat('#111'), -0.03, 0.014, 0);
  return g;
}

// ---------- Cavalo ----------
// Retorna { grupo, animar(fase, intensidade, t), alturaSela }.
export function criarCavalo({ cor = '#7b4a2a', crina = '#2b1a10', sela = true, coroa = false } = {}) {
  const g = new THREE.Group();
  const corpoG = new THREE.Group(); g.add(corpoG);
  const mc = mat(cor, 0.6), mcr = mat(crina, 0.9), casco = mat('#2a2420', 0.5);
  const tronco = peca(corpoG, new THREE.CapsuleGeometry(0.4, 0.95, 8, 16), mc, 0, 1.3, 0); tronco.rotation.x = PI / 2; tronco.scale.set(0.88, 1, 1);
  peca(corpoG, new THREE.SphereGeometry(0.43, 18, 14), mc, 0, 1.33, 0.55).scale.set(0.86, 1, 0.9);
  peca(corpoG, new THREE.SphereGeometry(0.44, 18, 14), mc, 0, 1.36, -0.55).scale.set(0.92, 1, 0.92);
  // pescoço e cabeça
  const pesc = new THREE.Group(); pesc.position.set(0, 1.55, 0.72); corpoG.add(pesc);
  capsulaEntre(pesc, mc, [0, 0, 0], [0, 0.55, 0.32], 0.2);
  for (let i = 0; i < 7; i++) { const t = i / 6; const c = peca(pesc, new THREE.BoxGeometry(0.07, 0.14, 0.13), mcr, 0, 0.1 + t * 0.52, -0.1 + t * 0.26); c.rotation.x = -0.5; }
  const cab = new THREE.Group(); cab.position.set(0, 0.62, 0.36); pesc.add(cab);
  const cr = capsulaEntre(cab, mc, [0, 0, 0], [0, -0.3, 0.42], 0.14); cr.scale.x = 0.82;
  peca(cab, new THREE.SphereGeometry(0.15, 14, 12), mat(new THREE.Color(cor).multiplyScalar(0.55), 0.6), 0, -0.3, 0.45).scale.set(0.82, 0.85, 0.9);
  for (const l of [-1, 1]) {
    const o = peca(cab, new THREE.ConeGeometry(0.045, 0.16, 8), mc, l * 0.08, 0.16, -0.04); o.rotation.z = -l * 0.2;
    peca(cab, new THREE.SphereGeometry(0.03, 10, 8), mat('#111', 0.2), l * 0.105, 0.0, 0.12);
    peca(cab, new THREE.SphereGeometry(0.018, 8, 6), mat('#111'), l * 0.06, -0.38, 0.56); // narina
  }
  if (coroa) {
    const ouro = new THREE.MeshStandardMaterial({ color: '#ffd24a', metalness: 0.9, roughness: 0.25 });
    peca(cab, new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12, 1, true), ouro, 0, 0.2, 0.02).material.side = THREE.DoubleSide;
    for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; peca(cab, new THREE.ConeGeometry(0.03, 0.09, 6), ouro, Math.cos(a) * 0.12, 0.28, 0.02 + Math.sin(a) * 0.12); }
  }
  // rédea (cabresto) e sela
  if (sela) {
    const couro = mat('#5a3214', 0.55);
    peca(corpoG, new THREE.BoxGeometry(0.62, 0.1, 0.62), couro, 0, 1.69, 0.02).scale.set(1, 1, 1);
    peca(corpoG, new THREE.BoxGeometry(0.66, 0.05, 0.7), mat('#a33a2a', 0.8), 0, 1.65, 0.02);
    peca(corpoG, new THREE.BoxGeometry(0.2, 0.16, 0.12), couro, 0, 1.78, 0.27); // cabeça da sela
    for (const l of [-1, 1]) {
      capsulaEntre(corpoG, couro, [l * 0.34, 1.66, 0.02], [l * 0.36, 1.12, 0.05], 0.012);
      peca(corpoG, new THREE.TorusGeometry(0.06, 0.012, 6, 12), mat('#9a9a9a', 0.3, { metalness: 0.8 }), l * 0.36, 1.08, 0.05).rotation.y = PI / 2;
    }
    const tira = mat('#3a2010', 0.6);
    peca(cab, new THREE.TorusGeometry(0.15, 0.014, 6, 16), tira, 0, -0.26, 0.38).rotation.set(-0.95, 0, 0);
    capsulaEntre(corpoG, tira, [0.13, 2.06, 1.26], [0.18, 1.78, 0.35], 0.01);
    capsulaEntre(corpoG, tira, [-0.13, 2.06, 1.26], [-0.18, 1.78, 0.35], 0.01);
  }
  // rabo
  const rabo = new THREE.Group(); rabo.position.set(0, 1.55, -0.92); corpoG.add(rabo);
  for (let i = 0; i < 5; i++) { const c = capsulaEntre(rabo, mcr, [0, 0, 0], [(i - 2) * 0.03, -0.75, -0.12 - (i % 2) * 0.05], 0.055); c.scale.x = 0.8; }
  // pernas: pivô no ombro/quadril, joelho no meio
  const pernas = [];
  for (const [x, z, tras] of [[-0.22, 0.55, 0], [0.22, 0.55, 0], [-0.22, -0.58, 1], [0.22, -0.58, 1]]) {
    const piv = new THREE.Group(); piv.position.set(x, 1.2, z); corpoG.add(piv);
    capsulaEntre(piv, mc, [0, 0.05, 0], [0, -0.56, 0], tras ? 0.14 : 0.12);
    const joelho = new THREE.Group(); joelho.position.set(0, -0.58, 0); piv.add(joelho);
    capsulaEntre(joelho, mc, [0, 0, 0], [0, -0.5, 0], 0.065);
    peca(joelho, new THREE.CylinderGeometry(0.085, 0.095, 0.1, 12), casco, 0, -0.56, 0.01);
    pernas.push({ piv, joelho, tras });
  }
  // fase de galope de cada perna (dianteiras juntas, traseiras do outro lado)
  const off = [0, 0.15, PI, PI + 0.15];
  function animar(fase, k, t) {
    pernas.forEach((p, i) => {
      const a = fase + off[i];
      p.piv.rotation.x = Math.sin(a) * 0.62 * k;
      p.joelho.rotation.x = (p.tras ? -1 : 1) * Math.max(0, -Math.cos(a)) * 1.0 * k + (p.tras ? 0 : 0.05);
    });
    corpoG.position.y = Math.abs(Math.sin(fase)) * 0.08 * k;
    corpoG.rotation.x = Math.sin(fase) * 0.05 * k;
    pesc.rotation.x = Math.sin(fase + 1) * 0.12 * k - 0.05 * k;
    rabo.rotation.x = -0.35 * k + Math.sin(t * 3) * 0.08;
    rabo.rotation.z = Math.sin(t * 2.2) * 0.12;
  }
  animar(0, 0, 0);
  g.userData = { animar, corpoG, cabeca: cab, pernas, pesc };
  return { grupo: g, animar, alturaSela: 1.73 };
}

// Libera a memória de um modelo
export function descartarModelo(o) {
  o.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material) [].concat(m.material).forEach((x) => x.dispose()); });
}

// ---------- Armas (presas na mão: cabo na origem, lâmina para +Z) ----------
export function criarArma(modelo) {
  const g = new THREE.Group();
  const aco = new THREE.MeshStandardMaterial({ color: '#d8dde3', metalness: 0.9, roughness: 0.22 });
  const ouro = new THREE.MeshStandardMaterial({ color: '#c9a227', metalness: 0.85, roughness: 0.3 });
  const madeira = mat('#5a3418', 0.65), couro = mat('#2a1a10', 0.8), preto = mat('#1c1c1c', 0.5, { metalness: 0.4 });
  const lamina = (comp, larg, curva = 0, esp = 0.012) => { // lâmina afinando na ponta (curva para cima)
    const sh = new THREE.Shape();
    sh.moveTo(0, -larg / 2);
    sh.quadraticCurveTo(comp * 0.6, -larg / 2 + curva, comp, curva * 1.6);
    sh.quadraticCurveTo(comp * 0.6, larg / 2 + curva * 0.8, 0, larg / 2);
    sh.lineTo(0, -larg / 2);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: esp, bevelEnabled: true, bevelThickness: esp * 0.4, bevelSize: esp * 0.6, bevelSegments: 1, curveSegments: 10 });
    geo.translate(0, 0, -esp / 2); geo.rotateY(-PI / 2); // comprimento no +Z, largura no Y
    return geo;
  };
  switch (modelo) {
    case 'sabre': {
      peca(g, lamina(0.78, 0.05, 0.05), aco, 0, 0, 0.1);
      peca(g, new THREE.TorusGeometry(0.06, 0.008, 6, 14, PI), ouro, 0, -0.04, 0.04).rotation.set(0, PI / 2, 0);
      peca(g, new THREE.BoxGeometry(0.02, 0.1, 0.03), ouro, 0, 0, 0.09);
      peca(g, new THREE.CylinderGeometry(0.017, 0.019, 0.15, 8).rotateX(PI / 2), couro, 0, 0, 0.01);
      break;
    }
    case 'katana': case 'duplas': {
      const k = modelo === 'duplas' ? 0.78 : 1;
      peca(g, lamina(0.85 * k, 0.036, 0.035), aco, 0, 0, 0.13 * k);
      peca(g, new THREE.CylinderGeometry(0.045, 0.045, 0.012, 14).rotateX(PI / 2), ouro, 0, 0, 0.125 * k); // tsuba
      peca(g, new THREE.CylinderGeometry(0.016, 0.016, 0.24 * k, 8).rotateX(PI / 2), mat('#1e1e3a', 0.7), 0, 0, 0.01);
      break;
    }
    case 'espadao': {
      peca(g, lamina(1.25, 0.13, 0, 0.02), aco, 0, 0, 0.2);
      peca(g, new THREE.BoxGeometry(0.035, 0.32, 0.05), ouro, 0, 0, 0.18);
      peca(g, new THREE.CylinderGeometry(0.022, 0.022, 0.34, 8).rotateX(PI / 2), couro, 0, 0, 0.0);
      peca(g, new THREE.SphereGeometry(0.035, 10, 8), ouro, 0, 0, -0.18);
      break;
    }
    case 'pistola': {
      peca(g, new THREE.CylinderGeometry(0.018, 0.022, 0.32, 10).rotateX(PI / 2), preto, 0, 0.06, 0.16);
      peca(g, new THREE.BoxGeometry(0.035, 0.05, 0.16), madeira, 0, 0.055, 0.03);
      peca(g, new THREE.BoxGeometry(0.03, 0.13, 0.05), madeira, 0, -0.015, -0.02).rotation.x = 0.35;
      peca(g, new THREE.BoxGeometry(0.012, 0.04, 0.02), ouro, 0, 0.1, -0.01);
      g.userData.cano = new THREE.Vector3(0, 0.06, 0.33);
      break;
    }
    case 'mosquete': {
      peca(g, new THREE.CylinderGeometry(0.016, 0.02, 0.95, 10).rotateX(PI / 2), preto, 0, 0.05, 0.42);
      peca(g, new THREE.BoxGeometry(0.04, 0.06, 0.62), madeira, 0, 0.03, 0.12);
      peca(g, new THREE.BoxGeometry(0.045, 0.11, 0.26), madeira, 0, -0.01, -0.28).rotation.x = -0.12;
      peca(g, new THREE.BoxGeometry(0.014, 0.04, 0.03), ouro, 0, 0.09, 0.0);
      g.userData.cano = new THREE.Vector3(0, 0.05, 0.9);
      break;
    }
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  return g;
}

// ---------- Soldado de biscoito (Bisu Bisu) ~1.6 m ----------
export function criarSoldadoBiscoito() {
  const g = new THREE.Group();
  const massa = mat('#c98b4a', 0.85), glace = mat('#fff7ea', 0.5), doce = mat('#e8433a', 0.4);
  const corpo = peca(g, new THREE.CapsuleGeometry(0.3, 0.45, 6, 14), massa, 0, 0.85, 0); corpo.scale.set(1, 1, 0.55);
  const cab = peca(g, new THREE.SphereGeometry(0.27, 18, 14), massa, 0, 1.42, 0); cab.scale.set(1, 1, 0.6);
  for (const l of [-1, 1]) {
    peca(g, new THREE.SphereGeometry(0.035, 8, 6), mat('#2a1508'), l * 0.09, 1.47, 0.15);
    capsulaEntre(g, massa, [l * 0.28, 1.05, 0], [l * 0.48, 0.72, 0], 0.1);
    capsulaEntre(g, massa, [l * 0.13, 0.45, 0], [l * 0.16, 0.08, 0], 0.12);
  }
  peca(g, new THREE.TorusGeometry(0.1, 0.012, 6, 12, PI), glace, 0, 1.36, 0.15).rotation.z = PI;
  for (let i = 0; i < 3; i++) peca(g, new THREE.SphereGeometry(0.045, 10, 8), doce, 0, 1.0 - i * 0.16, 0.17);
  // lança de biscoito
  const lanca = new THREE.Group(); lanca.position.set(0.5, 0.75, 0.05); g.add(lanca);
  peca(lanca, new THREE.CylinderGeometry(0.025, 0.025, 1.6, 6), mat('#a86a30'), 0, 0.3, 0);
  peca(lanca, new THREE.ConeGeometry(0.07, 0.22, 6), glace, 0, 1.2, 0);
  g.userData.lanca = lanca;
  return g;
}

// ---------- Nuvem viva (Soru Soru) ----------
export function criarNuvemViva() {
  const g = new THREE.Group();
  const branco = mat('#f4f7ff', 0.95);
  for (const [x, y, z, r] of [[0, 0, 0, 0.55], [0.5, -0.05, 0, 0.42], [-0.5, -0.05, 0, 0.42], [0.2, 0.3, 0, 0.4], [-0.25, 0.28, -0.05, 0.38]]) peca(g, new THREE.SphereGeometry(r, 16, 12), branco, x, y, z);
  for (const l of [-1, 1]) {
    peca(g, new THREE.SphereGeometry(0.08, 10, 8), mat('#151515'), l * 0.17, 0.08, 0.5);
    peca(g, new THREE.SphereGeometry(0.03, 8, 6), mat('#ffffff'), l * 0.15, 0.11, 0.57);
  }
  peca(g, new THREE.TorusGeometry(0.1, 0.02, 6, 12, PI), mat('#151515'), 0, -0.1, 0.52).rotation.z = PI;
  g.position.y = 2.2;
  const raiz = new THREE.Group(); raiz.add(g);
  raiz.userData.corpo = g;
  return raiz;
}

// ---------- Sol vivo (Prometeu, da Soru Soru) ----------
export function criarSolVivo() {
  const g = new THREE.Group();
  const fogo = new THREE.MeshStandardMaterial({ color: '#ffb020', emissive: '#ff7a00', emissiveIntensity: 1.5, roughness: 0.5 });
  const chama = new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#ff5a00', emissiveIntensity: 1.8, roughness: 0.5, transparent: true, opacity: 0.9 });
  peca(g, new THREE.SphereGeometry(0.6, 22, 16), fogo, 0, 0, 0, false);
  const raios = new THREE.Group(); g.add(raios);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2;
    const c = peca(raios, new THREE.ConeGeometry(0.15, 0.55, 6), chama, Math.cos(a) * 0.68, Math.sin(a) * 0.68, -0.05, false);
    c.rotation.z = a - PI / 2;
  }
  for (const l of [-1, 1]) {
    peca(g, new THREE.SphereGeometry(0.09, 10, 8), mat('#2a1208'), l * 0.2, 0.1, 0.53, false);
    peca(g, new THREE.SphereGeometry(0.035, 8, 6), mat('#ffffff'), l * 0.18, 0.13, 0.61, false);
  }
  peca(g, new THREE.TorusGeometry(0.16, 0.03, 6, 14, PI), mat('#2a1208'), 0, -0.12, 0.54, false).rotation.z = PI;
  g.position.y = 2.4;
  const raiz = new THREE.Group(); raiz.add(g);
  raiz.userData.corpo = g; raiz.userData.raios = raios;
  return raiz;
}

// ---------- Fênix azul (transformação) ----------
export function criarFenix() {
  const g = new THREE.Group();
  const azul = new THREE.MeshStandardMaterial({ color: '#2f8dff', emissive: '#1a7bff', emissiveIntensity: 1.1, roughness: 0.4 });
  const claro = new THREE.MeshStandardMaterial({ color: '#9ff0ff', emissive: '#5fd8ff', emissiveIntensity: 1.3, roughness: 0.4, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
  const dour = mat('#ffcf4a', 0.4, { emissive: '#ffb020', emissiveIntensity: 0.5 });
  const corpo = peca(g, new THREE.SphereGeometry(0.45, 18, 14), azul, 0, 0, 0); corpo.scale.set(0.8, 0.75, 1.5);
  const cab = peca(g, new THREE.SphereGeometry(0.28, 16, 12), azul, 0, 0.35, 0.72);
  peca(g, new THREE.ConeGeometry(0.09, 0.32, 8), dour, 0, 0.3, 1.05).rotation.x = PI / 2 + 0.3;
  for (const l of [-1, 1]) peca(g, new THREE.SphereGeometry(0.05, 8, 6), mat('#fff6a0', 0.3, { emissive: '#ffe060', emissiveIntensity: 1 }), l * 0.13, 0.42, 0.92);
  for (let i = 0; i < 3; i++) { const c = peca(g, new THREE.ConeGeometry(0.05, 0.4, 6), claro, (i - 1) * 0.08, 0.62, 0.62 - i * 0.05); c.rotation.x = -0.6 - i * 0.15; }
  // asas: penas em leque
  const asas = [];
  for (const l of [-1, 1]) {
    const asa = new THREE.Group(); asa.position.set(l * 0.3, 0.15, 0.1); g.add(asa);
    for (let i = 0; i < 7; i++) {
      const sh = new THREE.Shape(); const L = 1.4 + i * 0.22;
      sh.moveTo(0, -0.08); sh.quadraticCurveTo(L * 0.5, -0.2, L, 0); sh.quadraticCurveTo(L * 0.5, 0.2, 0, 0.08);
      const pena = new THREE.Mesh(new THREE.ShapeGeometry(sh, 8), i % 2 ? claro : azul);
      pena.rotation.set(-PI / 2, 0, l * (0.1 + i * 0.13) + (l < 0 ? PI : 0));
      pena.position.z = -i * 0.07;
      asa.add(pena);
    }
    asas.push(asa);
  }
  for (let i = 0; i < 5; i++) { // cauda
    const sh = new THREE.Shape(); sh.moveTo(-0.08, 0); sh.quadraticCurveTo(-0.25, -1.2, 0, -2.2); sh.quadraticCurveTo(0.25, -1.2, 0.08, 0);
    const p = new THREE.Mesh(new THREE.ShapeGeometry(sh, 8), i % 2 ? azul : claro);
    p.rotation.set(-PI / 2 + 0.25, 0, (i - 2) * 0.22); p.position.set(0, 0.05, -0.6); g.add(p);
  }
  const raiz = new THREE.Group(); raiz.add(g); g.position.y = 1.2;
  raiz.userData = { corpo: g, asas };
  return raiz;
}

// ---------- Dragão oriental (transformação) ----------
// Corpo em segmentos que seguem a cabeça.
export function criarDragao(cor = '#2fc6b4') {
  const raiz = new THREE.Group();
  const pele = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.45, metalness: 0.15 });
  const barriga = mat('#f2e3a0', 0.6), chifre = mat('#f5ead0', 0.5), olho = mat('#ffe04a', 0.2, { emissive: '#ffb000', emissiveIntensity: 1 });
  const cab = new THREE.Group(); raiz.add(cab);
  const cr = peca(cab, new THREE.BoxGeometry(0.7, 0.5, 0.9), pele, 0, 0, 0.1); cr.geometry.translate(0, 0, 0);
  peca(cab, new THREE.BoxGeometry(0.5, 0.3, 0.7), pele, 0, -0.08, 0.7);
  peca(cab, new THREE.BoxGeometry(0.45, 0.12, 0.65), barriga, 0, -0.25, 0.65);
  for (const l of [-1, 1]) {
    const c = peca(cab, new THREE.ConeGeometry(0.07, 0.8, 6), chifre, l * 0.22, 0.4, -0.25); c.rotation.x = -0.9;
    peca(cab, new THREE.SphereGeometry(0.08, 10, 8), olho, l * 0.3, 0.12, 0.38);
    const bigode = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(l * 0.2, -0.1, 0.95), new THREE.Vector3(l * 0.7, -0.2, 0.9), new THREE.Vector3(l * 1.1, -0.5, 0.6), new THREE.Vector3(l * 1.3, -0.4, 0.2)]), 12, 0.025, 5), chifre);
    cab.add(bigode);
  }
  for (let i = 0; i < 6; i++) { const c = peca(cab, new THREE.ConeGeometry(0.06, 0.3, 5), mat('#f2f2f2'), 0, 0.3, -0.1 - i * 0.12); c.rotation.x = -0.5; }
  const segs = [];
  const N = 16;
  for (let i = 0; i < N; i++) {
    const r = 0.38 * (1 - i / N * 0.75);
    const s = new THREE.Group(); raiz.add(s);
    const m = peca(s, new THREE.SphereGeometry(r, 14, 10), pele); m.scale.set(1, 0.9, 1.6);
    const b = peca(s, new THREE.SphereGeometry(r * 0.8, 12, 8), barriga, 0, -r * 0.35, 0); b.scale.set(0.9, 0.6, 1.5);
    const esp = peca(s, new THREE.ConeGeometry(r * 0.25, r * 0.9, 5), mat('#f2f2f2'), 0, r * 0.9, 0); esp.rotation.x = -0.4;
    if (i === 3 || i === 9) for (const l of [-1, 1]) { const p = capsulaEntre(s, pele, [l * r * 0.8, -r * 0.3, 0], [l * r * 1.6, -r * 1.4, 0.2], 0.07); }
    segs.push(s);
  }
  raiz.userData = { cab, segs };
  return raiz;
}

// ---------- Bandeira (navios inimigos) ----------
export function criarBandeira(tipo) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 160;
  const x = cv.getContext('2d');
  if (tipo === 'marinha') {
    x.fillStyle = '#f4f4f4'; x.fillRect(0, 0, 256, 160);
    x.fillStyle = '#1e4fa8'; x.fillRect(0, 0, 256, 22); x.fillRect(0, 138, 256, 22);
    x.strokeStyle = '#1e4fa8'; x.lineWidth = 10; x.lineCap = 'round';
    x.beginPath(); x.moveTo(128, 40); x.lineTo(128, 120); x.moveTo(100, 58); x.lineTo(156, 58); x.stroke();
    x.beginPath(); x.arc(128, 96, 30, 0.15 * PI, 0.85 * PI); x.stroke();
  } else {
    x.fillStyle = '#111'; x.fillRect(0, 0, 256, 160);
    x.fillStyle = '#f2f2f2';
    x.beginPath(); x.arc(128, 70, 30, 0, PI * 2); x.fill(); x.fillRect(110, 88, 36, 18);
    x.fillStyle = '#111'; x.beginPath(); x.arc(116, 70, 8, 0, PI * 2); x.arc(140, 70, 8, 0, PI * 2); x.fill();
    x.strokeStyle = '#f2f2f2'; x.lineWidth = 12; x.lineCap = 'round';
    x.beginPath(); x.moveTo(80, 110); x.lineTo(176, 140); x.moveTo(176, 110); x.lineTo(80, 140); x.stroke();
  }
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(3.2, 2, 8, 1);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tx, side: THREE.DoubleSide, roughness: 0.8 }));
  m.geometry.translate(1.6, 0, 0);
  const g = new THREE.Group(); g.add(m);
  const mastro = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3, 6), mat('#4a2c17')); mastro.position.y = -0.5; g.add(mastro);
  g.userData.pano = m;
  return g;
}
