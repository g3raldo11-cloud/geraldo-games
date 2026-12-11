// ============================================================
// Funções auxiliares para montar o mundo: terreno colorido,
// placas de texto, etiquetas de nome, docas...
// ============================================================
import * as THREE from 'three';
import { material } from '../personagem.js';
import { alturaIlha, FUNDO, adicionarPlataforma, dadosDoca, colCaixa } from './terreno.js';

const hash = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };

// Malha do chão de uma ilha, pintada triângulo por triângulo (visual low-poly).
// pintar(lx, lz, y) pode devolver uma cor especial; senão usa chão/areia.
export function criarTerrenoIlha(il, tema) {
  const lado = il.raio * 2.3, seg = Math.ceil(lado / 4);
  const g = new THREE.PlaneGeometry(lado, lado, seg, seg).rotateX(-Math.PI / 2);
  const p = g.attributes.position, idx = g.index.array;
  for (let i = 0; i < p.count; i++) p.setY(i, Math.max(FUNDO, alturaIlha(il, il.x + p.getX(i), il.z + p.getZ(i))));
  const pos = [], cores = [], c = new THREE.Color();
  const v = (i) => [p.getX(i), p.getY(i), p.getZ(i)];
  for (let t = 0; t < idx.length; t += 3) {
    const a = v(idx[t]), b = v(idx[t + 1]), d = v(idx[t + 2]);
    if (Math.max(a[1], b[1], d[1]) < -1.6) continue; // escondido debaixo d'água
    const cx = (a[0] + b[0] + d[0]) / 3, cz = (a[2] + b[2] + d[2]) / 3, cy = (a[1] + b[1] + d[1]) / 3;
    let hex = tema.pintar && tema.pintar(cx, cz, cy);
    if (!hex) hex = cy < 0.7 ? tema.areia : tema.chao;
    c.set(hex).offsetHSL(0, 0, (hash(cx, cz) - 0.5) * 0.05);
    for (const q of [a, b, d]) { pos.push(...q); cores.push(c.r, c.g, c.b); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshToonMaterial({ vertexColors: true });
  const m = new THREE.Mesh(geo, mat);
  m.position.set(il.x, 0, il.z);
  return m;
}

// Textura de texto desenhada num canvas.
export function texturaTexto(linhas, w = 512, h = 128, fundo = '#4a2c17', cor = '#fff3cf', borda = '#e8c35a') {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const x = cv.getContext('2d');
  if (fundo) { x.fillStyle = fundo; x.fillRect(0, 0, w, h); }
  if (borda) { x.strokeStyle = borda; x.lineWidth = 8; x.strokeRect(6, 6, w - 12, h - 12); }
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = cor;
  const arr = Array.isArray(linhas) ? linhas : [linhas];
  const tam = Math.min(h / (arr.length + 0.6), 64);
  arr.forEach((t, i) => {
    x.font = `bold ${i === 0 ? tam : tam * 0.7}px 'Trebuchet MS', sans-serif`;
    let s = i === 0 ? tam : tam * 0.7;
    while (x.measureText(t).width > w - 40 && s > 10) { s -= 2; x.font = `bold ${s}px 'Trebuchet MS', sans-serif`; }
    x.fillText(t, w / 2, (h / (arr.length + 1)) * (i + 1));
  });
  const tx = new THREE.CanvasTexture(cv);
  tx.colorSpace = THREE.SRGBColorSpace;
  tx.anisotropy = 4;
  return tx;
}

// Placa (plano com texto). Olha para +Z local.
export function placa(linhas, largura, altura, opts = {}) {
  const tx = texturaTexto(linhas, 512, Math.round(512 * altura / largura), opts.fundo, opts.cor, opts.borda);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(largura, altura), new THREE.MeshBasicMaterial({ map: tx, transparent: !opts.fundo && opts.fundo !== undefined ? true : false }));
  return m;
}

// Etiqueta de nome sempre virada para a câmera.
export function etiqueta(texto, cor = '#ffffff') {
  const cv = document.createElement('canvas');
  cv.width = 384; cv.height = 72;
  const x = cv.getContext('2d');
  x.font = "bold 40px 'Trebuchet MS', sans-serif";
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 8; x.strokeStyle = 'rgba(0,0,0,.85)'; x.strokeText(texto, 192, 38);
  x.fillStyle = cor; x.fillText(texto, 192, 38);
  const tx = new THREE.CanvasTexture(cv);
  tx.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false }));
  s.scale.set(3.2, 0.6, 1);
  return s;
}

// Doca de madeira com placa de ilha (ou só o píer, na cidade).
export function construirDoca(il, grupo, L, comprimento = 36) {
  const d = dadosDoca(il);
  const cx = il.x + d.ux * (d.r0 + comprimento / 2 - 8), cz = il.z + d.uz * (d.r0 + comprimento / 2 - 8);
  const larg = 8, y = 1.2;
  adicionarPlataforma(cx, cz, comprimento, larg, d.ang, y);
  // Tábuas e estacas (em coordenadas do mundo, com rotação)
  const rot = -d.ang;
  const tab = new THREE.Mesh(new THREE.BoxGeometry(comprimento, 0.35, larg), material('#b98a4e'));
  tab.position.set(cx, y - 0.17, cz); tab.rotation.y = rot;
  grupo.add(tab);
  for (let s = -comprimento / 2 + 1; s <= comprimento / 2; s += 5) {
    for (const lado of [-1, 1]) {
      const px = cx + d.ux * s - d.uz * lado * (larg / 2 - 0.3), pz = cz + d.uz * s + d.ux * lado * (larg / 2 - 0.3);
      L.cil('#4a2c17', px, -3, pz, 0.28, y + 3.9);
      if (s % 10 !== 0) continue;
      L.cil('#fff3b0', px, y + 0.7, pz, 0.12, 0.25, true); // lanterna
      L.cil('#3b2412', px, y, pz, 0.1, 0.7);
    }
  }
  return { ...d, cx, cz, y, larg, comprimento };
}

// Placa na entrada da doca: nome da ilha + nível recomendado.
export function placaDoIlha(il, doca, grupo, L) {
  const px = il.x + doca.ux * (doca.r0 - 4) - doca.uz * 7, pz = il.z + doca.uz * (doca.r0 - 4) + doca.ux * 7;
  const y = Math.max(alturaIlha(il, px, pz), 1);
  L.cil('#4a2c17', px - 1.6 * -doca.uz * 0 - 0, y, pz, 0.15, 3.2);
  const p = placa([il.nome, `Nível recomendado: ${il.nivel}`], 4.6, 1.8, { fundo: '#4a2c17' });
  p.position.set(px, y + 3.3, pz);
  p.rotation.y = Math.atan2(doca.ux, doca.uz); // vira para quem chega do mar
  grupo.add(p);
  const p2 = p.clone(); p2.rotation.y += Math.PI; p2.position.set(px, y + 3.3, pz); grupo.add(p2);
}

// Janelas simples na fachada de um prédio (instâncias baratas).
export function janelas(L, x, z, w, h, d, y0, cor = '#bfe6ff', neon = false) {
  const andares = Math.max(1, Math.floor((h - 2) / 3.2));
  for (let a = 0; a < andares; a++) {
    const y = y0 + 1.8 + a * 3.2;
    for (let i = 0; i < Math.floor(w / 3.4); i++) {
      const lx = x - w / 2 + 2 + i * 3.4;
      L.caixa(cor, lx, y, z + d / 2 + 0.03, 1.4, 1.5, 0.1, 0, neon);
      L.caixa(cor, lx, y, z - d / 2 - 0.03, 1.4, 1.5, 0.1, 0, neon);
    }
    for (let i = 0; i < Math.floor(d / 3.4); i++) {
      const lz = z - d / 2 + 2 + i * 3.4;
      L.caixa(cor, x + w / 2 + 0.03, y, lz, 0.1, 1.5, 1.4, 0, neon);
      L.caixa(cor, x - w / 2 - 0.03, y, lz, 0.1, 1.5, 1.4, 0, neon);
    }
  }
}

// Prédio simples com colisão. y0 = altura da base.
export function predio(L, x, z, w, d, h, cor, y0, telhado = null) {
  L.caixa(cor, x, y0 - 4, z, w, h + 4, d);
  if (telhado) L.piramide(telhado, x, y0 + h, z, w + 1, Math.min(w, d) * 0.45, d + 1);
  colCaixa(x, z, w, d);
}

export function arvore(L, x, y, z, esc = 1, copa = '#3f9d4a', tronco = '#6d4c2f') {
  L.cil(tronco, x, y, z, 0.35 * esc, 3 * esc);
  L.esf(copa, x, y + 3.6 * esc, z, 1.9 * esc, false, 0.9);
  L.esf(copa, x + 0.5 * esc, y + 4.8 * esc, z - 0.3 * esc, 1.3 * esc, false, 0.9);
}
