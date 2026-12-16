// ============================================================
// Temas das 8 ilhas. Cada tema define as cores do chão e uma função
// construir() que enche a ilha de cenário. Posições (lx,lz) são
// relativas ao centro da ilha; o centro é a arena do chefe.
// ============================================================
import * as THREE from 'three';
import { colCaixa, colCirc, VULCAO } from './terreno.js';
import { predio, janelas, arvore, placa, texturaTexto } from './construtor.js';
import { material } from '../personagem.js';
import { aditivoSuave } from '../pos.js';

const PI = Math.PI;
const pick = (R, l) => l[Math.floor(R() * l.length)];

// Distribui pontos aleatórios dentro do raio útil, evitando o centro (arena).
function pontos(R, il, n, rMin, rMax, sep = 0, existentes = []) {
  const out = [];
  for (let tent = 0; out.length < n && tent < n * 30; tent++) {
    const a = R() * PI * 2, r = rMin + R() * (rMax - rMin);
    const p = [Math.cos(a) * r, Math.sin(a) * r];
    if (sep && [...out, ...existentes].some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < sep)) continue;
    out.push(p);
  }
  return out;
}

// Anel marcando a arena do chefe no centro.
function arena(il, L, Y, cor, raio = 16) {
  const n = 28;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2;
    L.caixa(cor, il.x + Math.cos(a) * raio, Y(Math.cos(a) * raio, Math.sin(a) * raio) + 0.02, il.z + Math.sin(a) * raio, 2.6, 0.18, 0.6, -a, true);
  }
}

// Bolo de fumaça macio (vários círculos com borda esfumada) para sprites.
let _texFum = null;
function texturaFumaca() {
  if (_texFum) return _texFum;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const bola = (x, y, r, a) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(0.6, `rgba(255,255,255,${a * 0.5})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  };
  bola(64, 64, 58, 1);
  for (let i = 0; i < 7; i++) { const a = i * 0.9; bola(64 + Math.cos(a) * 24, 64 + Math.sin(a) * 24, 28 + (i % 3) * 4, 0.6); }
  _texFum = new THREE.CanvasTexture(c); _texFum.colorSpace = THREE.SRGBColorSpace;
  return _texFum;
}

export const TEMAS = {

  // ---------------------------------------------------------- CIDADE → ver cidade.js
  cidade: { chao: '#7fbf5a', areia: '#f0dca0' },

  // ---------------------------------------------------------- 1. PERDIZES
  perdizes: {
    chao: '#6fae58', areia: '#e9d6a0',
    // ruas em grade pintadas no chão
    pintar(lx, lz, y) {
      if (y < 0.7) return null;
      const mx = ((lx % 34) + 34) % 34, mz = ((lz % 34) + 34) % 34;
      if (mx < 7 || mz < 7) return '#585c63';
      if (mx < 9 || mz < 9) return '#b9b9b0'; // calçada
      return null;
    },
    construir(il, L, ctx, R, Y) {
      const cores = ['#e8a87c', '#c9b8e8', '#f2d27a', '#8fc9d8', '#d98a8a', '#a8d5a2', '#f5f0e6'];
      const cx0 = Math.floor(-il.raio / 34) * 34;
      for (let gx = cx0; gx < il.raio; gx += 34) for (let gz = cx0; gz < il.raio; gz += 34) {
        const x = gx + 21 + (R() - 0.5) * 4, z = gz + 21 + (R() - 0.5) * 4;
        const d = Math.hypot(x, z);
        if (d < 30 || d > il.raio * 0.68) continue;
        const w = 12 + R() * 8, dd = 12 + R() * 8, h = 9 + R() * 26;
        const y = Y(x, z), cor = pick(R, cores);
        predio(L, il.x + x, il.z + z, w, dd, h, cor, y).topo += 0.8;
        L.caixa('#555a62', il.x + x, y + h, il.z + z, w + 0.6, 0.8, dd + 0.6); // laje
        L.caixa('#9aa0a8', il.x + x + w * 0.2, y + h + 0.8, il.z + z, 2.5, 2, 2.5); // caixa d'água
        colCaixa(il.x + x + w * 0.2, il.z + z, 2.5, 2.5, y + h + 2.8);
        janelas(L, il.x + x, il.z + z, w, h, dd, y, '#cfeaff');
      }
      // postes, árvores e uma praça com banco
      for (const [x, z] of pontos(R, il, 40, 24, il.raio * 0.72)) {
        const mx = ((x % 34) + 34) % 34, mz = ((z % 34) + 34) % 34;
        if (mx < 10 || mz < 10) { L.cil('#333', il.x + x, Y(x, z), il.z + z, 0.12, 4.5); L.esf('#ffe9a0', il.x + x, Y(x, z) + 4.7, il.z + z, 0.4, true); colCirc(il.x + x, il.z + z, 0.22, Y(x, z) + 5.1); }
        else arvore(L, il.x + x, Y(x, z), il.z + z, 0.9);
      }
      arena(il, L, Y, '#ffd24a');
      L.cil('#8c8c8c', il.x, Y(0, 0), il.z, 4, 0.5); colCirc(il.x, il.z, 4, Y(0, 0) + 0.5); // coreto (dá para subir)
    },
  },

  // ---------------------------------------------------------- 2. ARENA DO CORINTHIANS
  corinthians: {
    chao: '#9a9a9a', areia: '#d8d2c4',
    pintar(lx, lz, y) { return y > 0.7 && Math.abs(lx) < 38 && Math.abs(lz) < 24 ? '#3f9a45' : null; },
    construir(il, L, ctx, R, Y) {
      const y = Y(0, 0), X = (a) => il.x + a, Z = (a) => il.z + a;
      // arquibancadas: 3 anéis elípticos com aberturas nas pontas do campo
      const ex = 56, ez = 40;
      for (let anel = 0; anel < 3; anel++) {
        const n = 44;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * PI * 2;
          if (Math.abs(Math.cos(a)) > 0.93) continue; // entradas
          const k = 1 + anel * 0.11, x = Math.cos(a) * ex * k, z = Math.sin(a) * ez * k;
          const cor = (i + anel) % 2 ? '#f5f5f5' : '#161616';
          L.caixa(cor, X(x), y - 1, Z(z), 7.2, 4 + anel * 3.2 + 1, 4, -a + PI / 2);
          colCirc(X(x), Z(z), 3.9, y + 4 + anel * 3.2);
        }
      }
      // linhas do campo
      const branco = '#ffffff';
      L.caixa(branco, X(0), y + 0.03, Z(0), 0.5, 0.1, 46, 0, true);
      L.caixa(branco, X(0), y + 0.03, Z(-23), 76, 0.1, 0.5, 0, true);
      L.caixa(branco, X(0), y + 0.03, Z(23), 76, 0.1, 0.5, 0, true);
      L.caixa(branco, X(-38), y + 0.03, Z(0), 0.5, 0.1, 46, 0, true);
      L.caixa(branco, X(38), y + 0.03, Z(0), 0.5, 0.1, 46, 0, true);
      for (let i = 0; i < 20; i++) { const a = (i / 20) * PI * 2; L.caixa(branco, X(Math.cos(a) * 7), y + 0.03, Z(Math.sin(a) * 7), 2.4, 0.1, 0.5, -a + PI / 2, true); }
      // gols
      for (const lado of [-1, 1]) {
        const gx = X(lado * 38);
        L.caixa('#ffffff', gx, y, Z(-4), 0.4, 3.2, 0.4); L.caixa('#ffffff', gx, y, Z(4), 0.4, 3.2, 0.4);
        colCirc(gx, Z(-4), 0.3, y + 3.6); colCirc(gx, Z(4), 0.3, y + 3.6);
        L.caixa('#ffffff', gx, y + 3.2, Z(0), 0.4, 0.4, 8.4);
      }
      // refletores nos cantos
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const x = sx * 78, z = sz * 56;
        L.cil('#444', X(x), Y(x, z), Z(z), 0.6, 24);
        L.caixa('#fffbd0', X(x) - 2.4, Y(x, z) + 24, Z(z) - 1, 5, 3.2, 1, 0, true);
        colCirc(X(x), Z(z), 1, Y(x, z) + 24);
      }
      // faixas e bandeiras de torcida
      for (const [x, z] of pontos(R, il, 14, 62, il.raio * 0.78)) {
        L.cil('#555', il.x + x, Y(x, z), il.z + z, 0.12, 5); colCirc(il.x + x, il.z + z, 0.22, Y(x, z) + 5);
        L.caixa(R() > 0.5 ? '#161616' : '#f5f5f5', il.x + x + 0.9, Y(x, z) + 3, il.z + z, 1.7, 1.6, 0.1);
      }
    },
  },

  // ---------------------------------------------------------- 3. ILHA DO CABARÉ
  cabare: {
    chao: '#3a2350', areia: '#8a6a9a',
    construir(il, L, ctx, R, Y) {
      const X = (a) => il.x + a, Z = (a) => il.z + a, y = Y(0, 0);
      // casa de shows ao fundo (-z), palco virado para o centro
      const bz = -34;
      predio(L, X(0), Z(bz), 56, 22, 16, '#2a1640', y).topo += 0.7;
      L.caixa('#ff3fa4', X(0), y + 16, Z(bz), 57, 0.7, 23, 0, true);
      janelas(L, X(0), Z(bz), 56, 16, 22, y, '#ff7ad9', true);
      // palco
      L.caixa('#6a3a8a', X(0), y, Z(bz + 18), 30, 1.4, 10);
      colCaixa(X(0), Z(bz + 18), 30, 10, y + 1.4);
      for (const lado of [-1, 1]) { L.caixa('#00e5ff', X(lado * 15), y + 1.4, Z(bz + 14), 0.6, 9, 0.6, 0, true); colCirc(X(lado * 15), Z(bz + 14), 0.4, y + 10.4); }
      L.caixa('#00e5ff', X(0), y + 10, Z(bz + 14), 30.6, 0.6, 0.6, 0, true);
      L.caixa('#ff3fa4', X(0), y + 8, Z(bz + 14), 30.6, 0.4, 0.4, 0, true);
      // pista de dança: ladrilhos que mudam de cor
      const tiles = [];
      const matT = [];
      for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.2, 3.6), new THREE.MeshBasicMaterial({ color: '#ff3fa4' }));
        m.position.set(X(i * 3.8), y + 0.1, Z(j * 3.8 + 4));
        ctx.grupo.add(m); tiles.push([m, i, j]); matT.push(m.material);
      }
      ctx.atualizadores.push((t) => {
        for (const [m, i, j] of tiles) m.material.color.setHSL(((t * 0.15 + (i + j) * 0.07) % 1 + 1) % 1, 1, 0.5);
      });
      // globo de luz
      const globo = new THREE.Mesh(new THREE.IcosahedronGeometry(2.6, 1), new THREE.MeshBasicMaterial({ color: '#e6e6ff' }));
      globo.position.set(X(0), y + 14, Z(4));
      ctx.grupo.add(globo);
      L.cil('#999', X(0), y + 15.6, Z(4), 0.1, 6);
      ctx.atualizadores.push((t) => { globo.rotation.y = t * 0.8; });
      // letreiro neon
      const tx = texturaTexto('CABARÉ', 512, 128, '#0a0014', '#ff5cc8', '#00e5ff');
      const letreiro = new THREE.Mesh(new THREE.PlaneGeometry(22, 5.5), new THREE.MeshBasicMaterial({ map: tx }));
      letreiro.position.set(X(0), y + 20, Z(bz + 11.2));
      ctx.grupo.add(letreiro);
      // refletores (feixes de luz)
      const matF = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending });
      const feixes = [];
      for (let i = 0; i < 6; i++) {
        const f = new THREE.Mesh(new THREE.ConeGeometry(2.4, 40, 10, 1, true).translate(0, 20, 0), matF.clone());
        f.material.color.setHSL(i / 6, 1, 0.6);
        aditivoSuave(f.material, 0.06);
        f.position.set(X(-25 + i * 10), y + 1.4, Z(bz + 16));
        ctx.grupo.add(f); feixes.push(f);
      }
      ctx.atualizadores.push((t) => feixes.forEach((f, i) => { f.rotation.z = Math.sin(t * 0.9 + i) * 0.5; f.rotation.x = Math.cos(t * 0.7 + i * 2) * 0.4; }));
      // prédios neon e palmeiras
      for (const [x, z] of pontos(R, il, 9, 48, il.raio * 0.7, 18)) {
        const w = 8 + R() * 6, h = 10 + R() * 18, hue = pick(R, ['#ff3fa4', '#00e5ff', '#b04dff', '#ffe14d']);
        predio(L, X(x), Z(z), w, w, h, '#1c1030', Y(x, z)).topo += 0.5;
        L.caixa(hue, X(x), Y(x, z) + h * 0.6, Z(z) + w / 2 + 0.05, w * 0.8, 0.6, 0.2, 0, true);
        L.caixa(hue, X(x), Y(x, z) + h, Z(z), w + 0.4, 0.5, w + 0.4, 0, true);
      }
      for (const [x, z] of pontos(R, il, 16, 22, il.raio * 0.8, 6)) {
        const yy = Y(x, z); L.cil('#8a6a3a', X(x), yy, Z(z), 0.3, 6); colCirc(X(x), Z(z), 0.42, yy + 6);
        for (let k = 0; k < 5; k++) L.caixa('#2ecc71', X(x), yy + 6, Z(z), 4.4, 0.18, 0.9, (k / 5) * PI, false);
      }
      arena(il, L, Y, '#00e5ff');
    },
  },

  // ---------------------------------------------------------- 4. ILHA DO MAGMA
  magma: {
    chao: '#3b2a26', areia: '#5a4038', rocha: '#3a2925',
    // rios de lava: curvas senoidais que saem do vulcão até a costa
    lava(lx, lz) {
      return [0, 1, 2].some((k) => {
        const a = k * 2.1 + 0.6, c = Math.cos(a), s = Math.sin(a);
        const u = lx * c + lz * s, v = -lx * s + lz * c; // u ao longo do rio
        return u > 28 && Math.abs(v - Math.sin(u * 0.07 + k) * 9) < 3.4;
      });
    },
    pintar(lx, lz, y) {
      const dv = Math.hypot(lx - VULCAO.x, lz - VULCAO.z);
      if (dv < VULCAO.cratera - 0.5) return '#ff5a14';  // lava dentro da cratera
      if (dv < VULCAO.cratera + 2.5) return '#5a2418';  // borda quente
      return y > 0.7 && TEMAS.magma.lava(lx, lz) ? '#ff6a1a' : null;
    },
    construir(il, L, ctx, R, Y) {
      const X = (a) => il.x + a, Z = (a) => il.z + a;
      // vulcão atrás da arena: é o próprio chão (terreno.js), dá para subir
      // a encosta até a cratera, onde ferve um lago de lava
      const vx = VULCAO.x, vz = VULCAO.z, y = Y(vx, vz);
      L.cil('#ff7a1a', X(vx), y + 1.6, Z(vz), 3, 0.3, true);
      L.cil('#ffb347', X(vx), y + 1.75, Z(vz), 1.6, 0.3, true);
      const brilho = new THREE.PointLight('#ff6a1a', 2200, 120, 1.6);
      brilho.position.set(X(vx), y + 10, Z(vz)); ctx.grupo.add(brilho);
      // fumaça escura saindo da cratera: nuvens macias que nascem, sobem,
      // crescem com o vento e somem devagar
      const texFum = texturaFumaca(), fumaca = [], fumNova = new THREE.Color('#3d3533'), fumVelha = new THREE.Color('#a39b95');
      for (let i = 0; i < 10; i++) {
        const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: texFum, color: '#4d4542', transparent: true, depthWrite: false, opacity: 0 }));
        ctx.grupo.add(m); fumaca.push([m, i / 10, (R() - 0.5) * 2, i * 2.4]);
      }
      ctx.atualizadores.push((t) => fumaca.forEach(([m, f, lado, giro]) => {
        const k = (t * 0.04 + f) % 1;
        m.position.set(X(vx) + lado * 3 + k * 16, y + 7 + k * 50, Z(vz) + k * 7);
        m.scale.setScalar(7 + k * 26);
        m.material.opacity = Math.min(1, k * 8) * (1 - k * k); // densa (fina fica azulada no céu claro)
        m.material.color.copy(fumNova).lerp(fumVelha, k); // escura na cratera, clareia ao subir
        m.material.rotation = giro + t * 0.06;
      }));
      ctx.atualizadores.push((t) => { brilho.intensity = 1900 + Math.sin(t * 5) * 300; });
      // poças de lava e pedras
      const noVulcao = (x, z, folga) => Math.hypot(x - vx, z - vz) < VULCAO.r + folga;
      for (const [x, z] of pontos(R, il, 6, 22, il.raio * 0.6, 20)) {
        if (noVulcao(x, z, 6)) continue; // poça reta não cabe na encosta
        L.cil('#ff5a10', X(x), Y(x, z) + 0.05, Z(z), 3 + R() * 3, 0.15, true);
      }
      for (const [x, z] of pontos(R, il, 50, 18, il.raio * 0.8)) {
        if (TEMAS.magma.lava(x, z)) continue;
        const s = 0.8 + R() * 2.2, yy = Y(x, z); L.octa(pick(R, ['#2c1f1c', '#4a3330', '#6a4a40']), X(x), yy + s * 0.3, Z(z), s, 0.8, R() * PI);
        colCirc(X(x), Z(z), s * 0.85, yy + s * 0.3, s * 0.8); // pedra pequena dá para subir; grande bloqueia
      }
      // espetos de obsidiana
      for (const [x, z] of pontos(R, il, 14, 26, il.raio * 0.75)) {
        if (TEMAS.magma.lava(x, z)) continue;
        const hs = 4 + R() * 4, yy = Y(x, z);
        L.cone('#15101a', X(x), yy, Z(z), 0.9, hs); colCirc(X(x), Z(z), 0.65, yy + hs * 0.28, hs * 0.72);
      }
      arena(il, L, Y, '#ff7a1a');
      // fumaça/brasas subindo (esferas pequenas animadas)
      const brasas = [];
      for (let i = 0; i < 26; i++) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.35, 5, 4), new THREE.MeshBasicMaterial({ color: '#ffb347' }));
        ctx.grupo.add(m); brasas.push([m, R() * 10, (R() - 0.5) * 30, (R() - 0.5) * 14]);
      }
      ctx.atualizadores.push((t) => brasas.forEach(([m, f, dx, dz]) => { const k = ((t * 0.12 + f) % 1); m.position.set(X(vx + dx * (0.2 + k)), y + 2 + k * 40, Z(vz + dz * (0.2 + k))); m.scale.setScalar(1 - k); }));
    },
  },

  // ---------------------------------------------------------- 5. ILHA VIRTUAL
  virtual: {
    chao: '#0b1230', areia: '#1a2a5a',
    construir(il, L, ctx, R, Y) {
      const X = (a) => il.x + a, Z = (a) => il.z + a, y = Y(0, 0);
      // grade neon no chão
      const lim = il.raio * 0.76;
      for (let g = -lim; g <= lim; g += 10) {
        const c = Math.sqrt(lim * lim - g * g);
        L.caixa('#00f0ff', X(g), y + 0.04, Z(0), 0.3, 0.1, c * 2, 0, true);
        L.caixa('#00f0ff', X(0), y + 0.04, Z(g), c * 2, 0.1, 0.3, 0, true);
      }
      // pilares de dados e cubos
      for (const [x, z] of pontos(R, il, 26, 24, il.raio * 0.74, 9)) {
        const h = 4 + R() * 16, w = 2 + R() * 3, cor = pick(R, ['#00f0ff', '#ff2ec4', '#7cff3a', '#8a5cff']);
        L.caixa('#10183c', X(x), Y(x, z), Z(z), w, h, w);
        L.caixa(cor, X(x), Y(x, z) + h, Z(z), w + 0.3, 0.3, w + 0.3, 0, true);
        L.caixa(cor, X(x), Y(x, z) + 1, Z(z) + w / 2 + 0.04, w * 0.5, h * 0.7, 0.1, 0, true);
        colCaixa(X(x), Z(z), w, w, Y(x, z) + h + 0.3);
      }
      // blocos de "glitch": piscam e mudam de lugar
      const glitch = [];
      for (let i = 0; i < 14; i++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(2 + R() * 4, 0.6 + R() * 2, 2 + R() * 4), new THREE.MeshBasicMaterial({ color: pick(R, ['#ff2ec4', '#00f0ff', '#ffffff']) }));
        const p = pontos(R, il, 1, 18, il.raio * 0.7)[0]; m.position.set(X(p[0]), y + 4.2 + R() * 3, Z(p[1])); // acima da cabeça
        ctx.grupo.add(m); glitch.push([m, R() * 100, p]);
      }
      ctx.atualizadores.push((t) => glitch.forEach(([m, f, p]) => {
        const k = Math.floor(t * 6 + f);
        m.visible = ((k * 7919) % 5) > 1;
        if (k % 9 === 0) m.position.x = X(p[0] + ((k * 13) % 7) - 3);
      }));
      // cubos flutuantes giratórios
      const cubos = [];
      for (const [x, z] of pontos(R, il, 8, 14, il.raio * 0.6, 14)) {
        const m = new THREE.Mesh(new THREE.OctahedronGeometry(1.6), new THREE.MeshBasicMaterial({ color: '#8a5cff', wireframe: true }));
        m.position.set(X(x), y + 6, Z(z)); ctx.grupo.add(m); cubos.push(m);
      }
      ctx.atualizadores.push((t) => cubos.forEach((m, i) => { m.rotation.y = t + i; m.rotation.x = t * 0.5; m.position.y = y + 6 + Math.sin(t * 1.5 + i) * 0.8; }));
      arena(il, L, Y, '#ff2ec4');
    },
  },

  // ---------------------------------------------------------- 6. ILHA VILTRUMITA
  viltrumita: {
    chao: '#6b5f7a', areia: '#9a8fa8',
    construir(il, L, ctx, R, Y) {
      const X = (a) => il.x + a, Z = (a) => il.z + a;
      // colunas (algumas quebradas) e arcos em ruínas
      for (const [x, z] of pontos(R, il, 34, 24, il.raio * 0.76, 7)) {
        const y = Y(x, z), alt = 4 + R() * 10, quebrada = R() > 0.5;
        L.cil('#b8aec8', X(x), y, Z(z), 1.3, quebrada ? alt * 0.55 : alt);
        L.caixa('#9c92ac', X(x), y, Z(z), 3.2, 0.7, 3.2);
        if (!quebrada) L.caixa('#9c92ac', X(x), y + alt, Z(z), 3.2, 0.7, 3.2);
        colCirc(X(x), Z(z), 1.6, y + (quebrada ? alt * 0.55 : alt + 0.7));
      }
      for (let k = 0; k < 4; k++) {
        const a = k * PI / 2 + 0.7, x = Math.cos(a) * 44, z = Math.sin(a) * 44, y = Y(x, z);
        L.caixa('#a99fba', X(x) - 4, y, Z(z), 2.2, 13, 2.2, a); L.caixa('#a99fba', X(x) + 4, y, Z(z), 2.2, 9, 2.2, a);
        L.caixa('#a99fba', X(x), y + 11, Z(z), 11, 2.2, 2.2, a);
        colCirc(X(x) - 4, Z(z), 1.6, y + 13); colCirc(X(x) + 4, Z(z), 1.6, y + 9);
      }
      // cristais vermelhos
      for (const [x, z] of pontos(R, il, 22, 20, il.raio * 0.8)) {
        const cor = pick(R, ['#d1344a', '#8b1d3a']), r = 0.8 + R(), h = 3 + R() * 5, yy = Y(x, z);
        L.cone(cor, X(x), yy, Z(z), r, h, true); colCirc(X(x), Z(z), r * 0.7, yy + h * 0.3, h * 0.7);
      }
      // rochas flutuantes
      const flut = [];
      for (const [x, z] of pontos(R, il, 9, 15, il.raio * 0.7, 14)) {
        const m = new THREE.Mesh(new THREE.DodecahedronGeometry(2 + R() * 3, 0), material('#7d7390'));
        m.position.set(X(x), 12 + R() * 14, Z(z)); ctx.grupo.add(m); flut.push([m, m.position.y, R() * 6]);
      }
      ctx.atualizadores.push((t) => flut.forEach(([m, y0, f]) => { m.position.y = y0 + Math.sin(t * 0.8 + f) * 1.2; m.rotation.y = t * 0.1 + f; }));
      // duas luas gigantes no céu desta ilha
      for (const [dx, dy, dz, r, c] of [[-80, 120, -160, 34, '#d9c9ff'], [90, 150, -200, 20, '#ffb3b3']]) {
        const l = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), new THREE.MeshBasicMaterial({ color: c, fog: false }));
        l.position.set(X(dx), dy, Z(dz)); ctx.grupo.add(l);
      }
      arena(il, L, Y, '#d1344a');
    },
  },

  // ---------------------------------------------------------- 7. ILHA DOKI DOKI
  dokidoki: {
    chao: '#ffb7d5', areia: '#fff0d8',
    construir(il, L, ctx, R, Y) {
      const X = (a) => il.x + a, Z = (a) => il.z + a;
      // cerejeiras
      for (const [x, z] of pontos(R, il, 34, 22, il.raio * 0.78, 9)) {
        const y = Y(x, z), e = 0.9 + R() * 0.7;
        L.cil('#8a5a4a', X(x), y, Z(z), 0.4 * e, 3.4 * e);
        for (let k = 0; k < 4; k++) L.esf(pick(R, ['#ffc2dd', '#ff9ec7', '#ffd9ea']), X(x) + (R() - 0.5) * 2.4 * e, y + (3.8 + R() * 1.6) * e, Z(z) + (R() - 0.5) * 2.4 * e, (1.5 + R() * 0.7) * e);
        colCirc(X(x), Z(z), 0.6, y + 3.4 * e);
      }
      // corações gigantes flutuando
      const forma = new THREE.Shape();
      forma.moveTo(0, -1); forma.bezierCurveTo(-1.6, 0.2, -1.2, 1.4, 0, 0.7); forma.bezierCurveTo(1.2, 1.4, 1.6, 0.2, 0, -1);
      const geoC = new THREE.ExtrudeGeometry(forma, { depth: 0.5, bevelEnabled: true, bevelSize: 0.15, bevelThickness: 0.15, bevelSegments: 2 });
      const cora = [];
      for (const [x, z] of pontos(R, il, 10, 12, il.raio * 0.75, 12)) {
        const m = new THREE.Mesh(geoC, new THREE.MeshToonMaterial({ color: pick(R, ['#ff4f93', '#ff7ab5', '#ff2e75']) }));
        m.scale.setScalar(2.4 + R() * 2.4); m.position.set(X(x), 12 + R() * 8, Z(z)); // acima da cabeça ctx.grupo.add(m); cora.push([m, m.position.y, R() * 6]);
      }
      ctx.atualizadores.push((t) => cora.forEach(([m, y0, f]) => { m.rotation.y = t * 0.6 + f; m.position.y = y0 + Math.sin(t + f) * 0.8; }));
      // pirulitos, cogumelos de doce e nuvens baixinhas
      for (const [x, z] of pontos(R, il, 18, 20, il.raio * 0.78, 6)) {
        const y = Y(x, z), cor = pick(R, ['#ff4f93', '#7ad7ff', '#ffe14d', '#b58cff']);
        L.cil('#ffffff', X(x), y, Z(z), 0.2, 3.4); L.cil(cor, X(x), y + 3.4, Z(z), 1.5, 0.5); colCirc(X(x), Z(z), 0.3, y + 3.9);
      }
      for (const [x, z] of pontos(R, il, 8, 20, il.raio * 0.7, 14)) {
        const y = Y(x, z);
        L.cil('#fff', X(x), y, Z(z), 1, 2.2); L.esf('#ff6fa8', X(x), y + 2.2, Z(z), 2.4, false, 0.6); colCirc(X(x), Z(z), 1.2, y + 3.6);
      }
      // plataforma de coração na arena
      const base = new THREE.Mesh(geoC, new THREE.MeshToonMaterial({ color: '#ff9ec7' }));
      base.rotation.x = -PI / 2; base.scale.set(10, 10, 0.2); base.position.set(il.x, Y(0, 0) + 0.15, il.z + 1);
      ctx.grupo.add(base);
      arena(il, L, Y, '#ff2e75', 17);
    },
  },

  // ---------------------------------------------------------- 8. ILHA DAS PRINCESAS
  princesas: {
    chao: '#8fd68a', areia: '#fff1d0',
    pintar(lx, lz, y) { return y > 0.7 && Math.hypot(lx, lz) < 19 ? '#e9e0f0' : null; },
    construir(il, L, ctx, R, Y) {
      const X = (a) => il.x + a, Z = (a) => il.z + a;
      // castelo ao fundo (-z): muralha com portão e torres de telhado colorido
      const cz = -52, y = Y(0, cz);
      const torre = (x, z, r, h, cor) => {
        L.cil(cor, X(x), y - 3, Z(z), r, h + 3); L.cone(pick(R, ['#ff7ab5', '#7ab8ff', '#b58cff']), X(x), y + h, Z(z), r * 1.35, r * 2.2);
        L.cil('#ffe14d', X(x), y + h + r * 2.1, Z(z), 0.1, 2, true); colCirc(X(x), Z(z), r + 0.3, y + h, r * 2.2);
      };
      for (const lado of [-1, 1]) {
        torre(lado * 30, cz, 5, 26, '#f7f0ff'); torre(lado * 30, cz - 34, 5, 26, '#f7f0ff');
        L.caixa('#efe6fa', X(lado * 17), y - 3, Z(cz), 26, 17, 3); colCaixa(X(lado * 17), Z(cz), 26, 3, y + 14);
        L.caixa('#efe6fa', X(lado * 30), y - 3, Z(cz - 17), 3, 17, 34); colCaixa(X(lado * 30), Z(cz - 17), 3, 34, y + 14);
      }
      L.caixa('#efe6fa', X(0), y - 3, Z(cz - 34), 60, 17, 3); colCaixa(X(0), Z(cz - 34), 60, 3, y + 14);
      L.caixa('#efe6fa', X(0), y + 9, Z(cz), 8.4, 6, 3); // topo do portão
      torre(0, cz - 20, 7, 34, '#fffafc');            // torre principal
      L.caixa('#efe6fa', X(0), y - 3, Z(cz - 20), 18, 24, 14); colCaixa(X(0), Z(cz - 20), 18, 14, y + 21);
      // jardins: sebes em fileiras e flores
      for (let i = -3; i <= 3; i++) {
        if (i === 0) continue;
        const x = i * 11;
        for (let j = 0; j < 3; j++) {
          const z = 14 + j * 12;
          if (Math.hypot(x, z) > il.raio * 0.72) continue;
          L.caixa('#2f9a4a', X(x), Y(x, z), Z(z), 7, 2.2, 1.6); colCaixa(X(x), Z(z), 7, 1.6, Y(x, z) + 2.2);
          for (let k = 0; k < 6; k++) L.esf(pick(R, ['#ff7ab5', '#fff27a', '#ffffff', '#b58cff']), X(x - 3 + k * 1.2), Y(x, z) + 2.4, Z(z) + 0.9, 0.35);
        }
      }
      for (const [x, z] of pontos(R, il, 28, 26, il.raio * 0.78, 8)) {
        if (z < -20) continue;
        const yy = Y(x, z); L.cil('#7a5a3a', X(x), yy, Z(z), 0.35, 2.4); L.esf('#6ccf74', X(x), yy + 3.6, Z(z), 2.2); colCirc(X(x), Z(z), 0.5, yy + 2.4);
      }
      // fonte na arena
      L.cil('#cfd8ff', X(0), Y(0, 0), Z(0), 3.2, 0.9); L.cil('#7ad7ff', X(0), Y(0, 0) + 0.9, Z(0), 2.7, 0.15); L.cil('#cfd8ff', X(0), Y(0, 0), Z(0), 0.6, 3);
      colCirc(X(0), Z(0), 3.4, Y(0, 0) + 0.9); colCirc(X(0), Z(0), 0.7, Y(0, 0) + 3);
      arena(il, L, Y, '#ffe14d', 14);
    },
  },
};
