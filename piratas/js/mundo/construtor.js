// ============================================================
// Funções auxiliares para montar o mundo: terreno colorido,
// placas de texto, etiquetas de nome, docas...
// ============================================================
import * as THREE from 'three';
import { material } from '../personagem.js';
import { alturaIlha, FUNDO, adicionarPlataforma, dadosDoca, colCaixa, colCirc } from './terreno.js';

const hash = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };

// Textura de detalhe (ruído tileável em tons de cinza) multiplicada pela cor do chão.
let _detalhe;
function texturaDetalhe() {
  if (_detalhe) return _detalhe;
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d'); x.fillStyle = '#c8c8c8'; x.fillRect(0, 0, N, N);
  let sem = 12345; const r = () => ((sem = (sem * 16807) % 2147483647) / 2147483647);
  for (const [qtd, raio, a] of [[260, 40, 0.07], [900, 14, 0.08], [2600, 4, 0.1]]) {
    for (let i = 0; i < qtd; i++) {
      const px = r() * N, py = r() * N, cor = r() > 0.5 ? 255 : 90;
      for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) {
        const g = x.createRadialGradient(px + dx, py + dy, 0, px + dx, py + dy, raio);
        g.addColorStop(0, `rgba(${cor},${cor},${cor},${a})`); g.addColorStop(1, `rgba(${cor},${cor},${cor},0)`);
        x.fillStyle = g; x.fillRect(px + dx - raio, py + dy - raio, raio * 2, raio * 2);
      }
    }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return (_detalhe = t);
}

// Malha do chão de uma ilha: suave, pintada por vértice (areia, grama, ruas...)
// e com rocha nas encostas íngremes. pintar(lx, lz, y) pode devolver uma cor.
export function criarTerrenoIlha(il, tema) {
  const lado = il.raio * 2.3, seg = Math.ceil(lado / 2.5);
  const g = new THREE.PlaneGeometry(lado, lado, seg, seg).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, Math.max(FUNDO, alturaIlha(il, il.x + p.getX(i), il.z + p.getZ(i))));
  g.computeVertexNormals();
  const n = g.attributes.normal, cores = new Float32Array(p.count * 3), c = new THREE.Color(), rocha = new THREE.Color(tema.rocha || '#7d776a');
  for (let i = 0; i < p.count; i++) {
    const lx = p.getX(i), lz = p.getZ(i), y = p.getY(i);
    let hex = tema.pintar && tema.pintar(lx, lz, y);
    if (!hex) hex = y < 0.55 ? tema.areia : tema.chao;
    c.set(hex);
    const pintado = tema.pintar && tema.pintar(lx, lz, y);
    if (!pintado && y > 0.6) { // manchas grandes: grama mais clara/escura, mais seca/verde
      const m1 = Math.sin(lx * 0.031 + Math.cos(lz * 0.027) * 2.1) * Math.cos(lz * 0.036 - lx * 0.012);
      const m2 = Math.sin(lx * 0.09 + lz * 0.07 + Math.sin(lz * 0.05) * 1.3);
      c.offsetHSL(m1 * 0.012, m2 * 0.05, m1 * 0.05 + m2 * 0.02);
    }
    if (!pintado) { // encostas íngremes viram rocha
      const inc = 1 - n.getY(i);
      if (y > 0.4 && inc > 0.07) c.lerp(rocha, Math.min(1, (inc - 0.07) * 6));
      if (y > 0.4 && y < 1.1) c.lerp(new THREE.Color(tema.areia), (1.1 - y) * 0.5); // faixa de praia
    }
    c.offsetHSL(0, 0, (hash(lx, lz) - 0.5) * 0.035);
    cores[i * 3] = c.r; cores[i * 3 + 1] = c.g; cores[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cores, 3));
  // descarta triângulos totalmente no fundo do mar
  const idx = g.index.array, novo = [];
  for (let t = 0; t < idx.length; t += 3) if (Math.max(p.getY(idx[t]), p.getY(idx[t + 1]), p.getY(idx[t + 2])) > FUNDO + 0.05) novo.push(idx[t], idx[t + 1], idx[t + 2]);
  g.setIndex(novo);
  const tx = texturaDetalhe().clone(); tx.needsUpdate = true; tx.repeat.set(lado / 7, lado / 7);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: tx, roughness: 0.96, metalness: 0 });
  const m = new THREE.Mesh(g, mat);
  m.position.set(il.x, 0, il.z); m.receiveShadow = true;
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
  const x = cv.getContext('2d');
  const fonte = "bold 40px 'Trebuchet MS', sans-serif";
  x.font = fonte;
  // a largura acompanha o texto, para nomes longos não serem cortados
  const larg = Math.max(384, Math.ceil(x.measureText(texto).width) + 28);
  cv.width = larg; cv.height = 72;
  x.font = fonte; // mudar o tamanho do canvas apaga o estado do contexto
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 8; x.strokeStyle = 'rgba(0,0,0,.85)'; x.strokeText(texto, larg / 2, 38);
  x.fillStyle = cor; x.fillText(texto, larg / 2, 38);
  const tx = new THREE.CanvasTexture(cv);
  tx.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false }));
  s.scale.set(3.2 * larg / 384, 0.6, 1);
  return s;
}

// Textura de tábuas de madeira
let _mad;
function materialMadeira(c, l) {
  if (!_mad) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d');
    for (let i = 0; i < 8; i++) {
      const tom = 120 + Math.floor(Math.random() * 40);
      x.fillStyle = `rgb(${tom + 40},${tom},${tom - 50})`; x.fillRect(0, i * 32, 256, 30);
      x.fillStyle = 'rgba(40,20,5,.5)'; x.fillRect(0, i * 32 + 30, 256, 2);
      for (let k = 0; k < 40; k++) { x.fillStyle = `rgba(60,30,10,${Math.random() * 0.2})`; x.fillRect(Math.random() * 256, i * 32 + Math.random() * 28, 30 + Math.random() * 60, 1); }
    }
    _mad = new THREE.CanvasTexture(cv); _mad.wrapS = _mad.wrapT = THREE.RepeatWrapping; _mad.colorSpace = THREE.SRGBColorSpace; _mad.anisotropy = 8;
  }
  const t = _mad.clone(); t.needsUpdate = true; t.repeat.set(c / 8, l / 8);
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 });
}

// Doca de madeira com placa de ilha (ou só o píer, na cidade).
export function construirDoca(il, grupo, L, comprimento = 36) {
  const d = dadosDoca(il);
  const cx = il.x + d.ux * (d.r0 + comprimento / 2 - 8), cz = il.z + d.uz * (d.r0 + comprimento / 2 - 8);
  const larg = 8, y = 1.2;
  adicionarPlataforma(cx, cz, comprimento, larg, d.ang, y);
  // Tábuas e estacas (em coordenadas do mundo, com rotação)
  const rot = -d.ang;
  const tab = new THREE.Mesh(new THREE.BoxGeometry(comprimento, 0.35, larg), materialMadeira(comprimento, larg));
  tab.receiveShadow = true; tab.castShadow = true;
  tab.position.set(cx, y - 0.17, cz); tab.rotation.y = rot;
  grupo.add(tab);
  for (let s = -comprimento / 2 + 1; s <= comprimento / 2; s += 5) {
    for (const lado of [-1, 1]) {
      const px = cx + d.ux * s - d.uz * lado * (larg / 2 - 0.3), pz = cz + d.uz * s + d.ux * lado * (larg / 2 - 0.3);
      L.cil('#4a2c17', px, -3, pz, 0.28, y + 3.9);
      colCirc(px, pz, 0.3, y + 0.9); // estaca (passa da altura do píer)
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
  L.cil('#4a2c17', px, y, pz, 0.15, 3.2);
  colCirc(px, pz, 0.25, y + 4.2);
  const p = placa([il.nome, `Nível recomendado: ${il.nivel}`], 4.6, 1.8, { fundo: '#4a2c17' });
  p.position.set(px, y + 3.3, pz);
  p.rotation.y = Math.atan2(doca.ux, doca.uz); // vira para quem chega do mar
  grupo.add(p);
  const p2 = p.clone(); p2.rotation.y += Math.PI; p2.position.set(px, y + 3.3, pz); grupo.add(p2);
}

// Janelas simples na fachada de um prédio (instâncias baratas).
export function janelas(L, x, z, w, h, d, y0, cor = '#bfe6ff', neon = false) {
  if (!neon) return; // prédios comuns já têm janelas no shader da fachada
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

// Prédio simples com colisão (dá para pousar no telhado). y0 = altura da base.
// Devolve o obstáculo (para ajustar o topo se algo for posto em cima).
export function predio(L, x, z, w, d, h, cor, y0, telhado = null) {
  L.predio(cor, x, y0 - 4, z, w, h + 4, d);
  const alt = Math.min(w, d) * 0.45;
  if (telhado) L.piramide(telhado, x, y0 + h, z, w + 1, alt, d + 1);
  return colCaixa(x, z, w, d, y0 + h, telhado ? alt : 0);
}

export function arvore(L, x, y, z, esc = 1, copa = '#3f8f45', tronco = '#5b4130') {
  const v = Math.sin(x * 12.9 + z * 7.7);
  L.cone(tronco, x, y - 0.2, z, 0.3 * esc, 4.2 * esc);
  const c2 = v > 0 ? copa : '#357d3d';
  L.copa(c2, x, y + 4.6 * esc, z, 2.3 * esc, 0.9);
  L.copa(copa, x + 1.1 * esc, y + 3.6 * esc, z - 0.6 * esc, 1.5 * esc, 0.9);
  L.copa('#4aa254', x - 0.9 * esc, y + 5.3 * esc, z + 0.5 * esc, 1.4 * esc, 0.9);
  colCirc(x, z, 0.45 * esc, y + 3.4 * esc); // tronco
}
