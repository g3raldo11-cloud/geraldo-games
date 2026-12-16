// ============================================================
// Efeitos visuais dos combates: explosões, ondas, feixes, raios,
// avisos no chão, partículas, números de dano e tremor da câmera.
// Tudo é temporário e some sozinho.
// ============================================================
import * as THREE from 'three';
import { Particulas } from '../particulas.js';

const PI = Math.PI;
const comp = (g) => { g.userData.compartilhada = true; return g; };
export const GEO = {
  esfera: comp(new THREE.SphereGeometry(1, 20, 14)),
  anel: comp(new THREE.RingGeometry(0.82, 1, 56).rotateX(-PI / 2)),
  disco: comp(new THREE.CircleGeometry(1, 40).rotateX(-PI / 2)),
  cilindro: comp(new THREE.CylinderGeometry(1, 1, 1, 18, 1, true).translate(0, 0.5, 0)),
  cone: comp(new THREE.ConeGeometry(1, 1, 8).translate(0, 0.5, 0)),
  caixa: comp(new THREE.BoxGeometry(1, 1, 1)),
  tubo: comp(new THREE.CylinderGeometry(1, 1, 1, 10, 1).rotateX(PI / 2).translate(0, 0, 0.5)), // de z=0 a z=1
  arco: comp(new THREE.RingGeometry(0.75, 1, 24, 1, -0.9, 1.8).rotateX(-PI / 2)),
};

let cena = null, camera = null, brilho = null, fumaca = null, estrelas = null;
const ativos = [];
const tremor = { forca: 0, t: 0, dur: 1 };

export function matFx(cor, opac = 0.8, aditivo = true, lados = THREE.FrontSide) {
  return new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: opac, depthWrite: false, blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending, side: lados, fog: true });
}

export function iniciarEfeitos(c, cam) {
  cena = c; camera = cam;
  brilho = new Particulas(1400); cena.add(brilho);
  fumaca = new Particulas(700, { aditivo: false }); cena.add(fumaca);
  estrelas = new Particulas(300, { tipo: 'estrela' }); cena.add(estrelas);
}

// Adiciona um objeto que dura "dur" segundos; atualizar(k 0..1, dt, obj)
export function temporario(obj, dur, atualizar) {
  cena.add(obj);
  const a = { obj, t: 0, dur, atualizar };
  ativos.push(a);
  return a;
}
export function removerObj(obj) {
  if (!obj) return;
  obj.parent?.remove(obj);
  obj.traverse((o) => {
    if (o.geometry && !o.geometry.userData.compartilhada) o.geometry.dispose();
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m.map && !m.map.userData.compartilhada) m.map.dispose(); m.dispose(); });
  });
}

const v3 = (p) => (p.isVector3 ? p.clone() : new THREE.Vector3(p.x, p.y, p.z));

export const fx = {
  // partículas genéricas
  faiscas(pos, cor = '#ffd27a', n = 18, vel = 7, tam = 0.35, vida = 0.5) {
    brilho.emitir(n, { pos, espalhar: 0.3, velEsp: vel, vida, tam: [tam, 0.02], cor, cor2: cor, gravidade: 6, arrasto: 1.5 });
  },
  brilho(pos, cor, n = 10, o = {}) { brilho.emitir(n, { pos, cor, ...o }); },
  fumaca(pos, cor = '#777777', n = 10, tam = 1.6, vida = 1.2, o = {}) {
    fumaca.emitir(n, { pos, espalhar: tam * 0.4, velEsp: 1.2, vel: [0, 1.2, 0], vida, tam: [tam * 0.5, tam * 1.5], cor, cor2: cor, alfa: 0.55, arrasto: 1, ...o });
  },
  estrelas(pos, cor = '#ffe14d', n = 8) { estrelas.emitir(n, { pos, espalhar: 0.4, velEsp: 3, vel: [0, 2.5, 0], vida: 0.8, tam: [0.5, 0.1], cor, gravidade: 4 }); },

  // esfera que cresce e some
  esfera(pos, r0, r1, cor, dur = 0.45, opac = 0.75, aditivo = true) {
    const m = new THREE.Mesh(GEO.esfera, matFx(cor, opac, aditivo));
    m.position.copy(v3(pos)); m.scale.setScalar(r0);
    return temporario(m, dur, (k) => { m.scale.setScalar(r0 + (r1 - r0) * (1 - (1 - k) ** 3)); m.material.opacity = opac * (1 - k); });
  },
  // anel no chão que se espalha
  anel(pos, r0, r1, cor, dur = 0.5, opac = 0.8) {
    const m = new THREE.Mesh(GEO.anel, matFx(cor, opac, true, THREE.DoubleSide));
    m.position.copy(v3(pos)); m.position.y += 0.15;
    return temporario(m, dur, (k) => { m.scale.setScalar(r0 + (r1 - r0) * (1 - (1 - k) ** 2)); m.material.opacity = opac * (1 - k); });
  },
  // explosão completa
  explosao(pos, raio = 3, cor = '#ff8a1a') {
    const p = v3(pos);
    fx.esfera(p, raio * 0.2, raio, cor, 0.4, 0.85);
    fx.esfera(p, raio * 0.1, raio * 0.6, '#fff4c0', 0.25, 0.9);
    fx.anel(p.clone().setY(p.y - raio * 0.3), raio * 0.3, raio * 1.4, cor, 0.5);
    fx.faiscas(p, cor, Math.min(60, 12 + raio * 6), 4 + raio * 2.2, 0.45);
    fx.fumaca(p, '#5a4a40', Math.min(20, 4 + raio * 2), raio * 0.8, 1.3);
    if (raio >= 4) fx.tremer(Math.min(0.6, raio * 0.05), 0.35);
  },
  // feixe (laser) entre a e b, que afina até sumir
  feixe(a, b, cor, larg = 0.4, dur = 0.3) {
    const A = v3(a), B = v3(b), d = B.clone().sub(A), L = d.length();
    const g = new THREE.Group(); g.position.copy(A); g.lookAt(B);
    const m1 = new THREE.Mesh(GEO.tubo, matFx(cor, 0.9)); m1.scale.set(larg, larg, L);
    const m2 = new THREE.Mesh(GEO.tubo, matFx('#ffffff', 0.9)); m2.scale.set(larg * 0.4, larg * 0.4, L);
    g.add(m1, m2);
    for (let i = 0; i < Math.min(20, L); i++) fx.brilho(A.clone().addScaledVector(d, Math.random()), cor, 1, { velEsp: 2, vida: 0.4, tam: [larg * 1.2, 0.05] });
    return temporario(g, dur, (k) => { const s = 1 - k; m1.scale.x = m1.scale.y = larg * s; m2.scale.x = m2.scale.y = larg * 0.4 * s; m1.material.opacity = 0.9 * s; });
  },
  // raio caindo do céu
  raio(pos, cor = '#bfefff') {
    const p = v3(pos), g = new THREE.Group();
    let a = p.clone().setY(p.y + 45);
    for (let i = 0; i < 9; i++) {
      const b = i === 8 ? p.clone() : new THREE.Vector3(p.x + (Math.random() - 0.5) * 3, a.y - 5, p.z + (Math.random() - 0.5) * 3);
      const s = new THREE.Mesh(GEO.tubo, matFx(i % 2 ? cor : '#ffffff', 1)); s.position.copy(a); s.lookAt(b);
      s.scale.set(0.22, 0.22, a.distanceTo(b)); g.add(s); a = b;
    }
    fx.esfera(p, 0.5, 4, cor, 0.35, 0.8);
    fx.faiscas(p, cor, 30, 9);
    fx.tremer(0.25, 0.25);
    return temporario(g, 0.28, (k) => { g.traverse((o) => { if (o.material) o.material.opacity = 1 - k; }); });
  },
  // coluna vertical (gravidade, luz)
  pilar(pos, r, h, cor, dur = 0.6, opac = 0.6) {
    const m = new THREE.Mesh(GEO.cilindro, matFx(cor, opac, true, THREE.DoubleSide));
    m.position.copy(v3(pos)); m.scale.set(r, h, r);
    return temporario(m, dur, (k) => { m.material.opacity = opac * (1 - k); m.scale.x = m.scale.z = r * (1 - 0.4 * k); });
  },
  // aviso no chão antes de um ataque (círculo vermelho que enche)
  aviso(pos, r, dur, cor = '#ff2a2a') {
    const g = new THREE.Group(); g.position.copy(v3(pos)); g.position.y += 0.12;
    const borda = new THREE.Mesh(GEO.anel, matFx(cor, 0.9, false, THREE.DoubleSide)); borda.scale.setScalar(r);
    const miolo = new THREE.Mesh(GEO.disco, matFx(cor, 0.3, false, THREE.DoubleSide));
    g.add(borda, miolo);
    return temporario(g, dur, (k) => { miolo.scale.setScalar(Math.max(0.01, r * k)); miolo.material.opacity = 0.25 + 0.2 * k; });
  },
  // corte de espada (arco que some)
  corte(pos, rot, raio, cor = '#ffffff', inclina = 0) {
    const m = new THREE.Mesh(GEO.arco, matFx(cor, 0.85, true, THREE.DoubleSide));
    m.position.copy(v3(pos)); m.rotation.set(inclina, rot + PI / 2, 0, 'YXZ'); m.scale.setScalar(raio);
    return temporario(m, 0.22, (k) => { m.material.opacity = 0.85 * (1 - k); m.scale.setScalar(raio * (1 + 0.25 * k)); });
  },
  // espinhos/cones saindo do chão
  espinhos(pos, r, cor = '#2a1a40', n = 9, alt = 2.4) {
    const g = new THREE.Group(); g.position.copy(v3(pos));
    const mat = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.6, emissive: cor, emissiveIntensity: 0.3 });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2 + Math.random(), d = Math.sqrt(Math.random()) * r;
      const c = new THREE.Mesh(GEO.cone, mat); c.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
      c.userData.s = 0.25 + Math.random() * 0.25; c.userData.h = alt * (0.6 + Math.random() * 0.6);
      c.rotation.set((Math.random() - 0.5) * 0.5, 0, (Math.random() - 0.5) * 0.5); g.add(c);
    }
    return temporario(g, 0.9, (k) => {
      const s = k < 0.2 ? k / 0.2 : k > 0.7 ? (1 - k) / 0.3 : 1;
      g.children.forEach((c) => c.scale.set(c.userData.s, c.userData.h * s + 0.01, c.userData.s));
    });
  },
  // braços brotando do chão (Hana Hana)
  bracos(pos, r, cor = '#f1c27d', n = 7) {
    const g = new THREE.Group(); g.position.copy(v3(pos));
    const mat = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.7 });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2 + Math.random() * 0.5, d = r * (0.3 + Math.random() * 0.7);
      const b = new THREE.Group(); b.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
      const braco = new THREE.Mesh(GEO.cilindro, mat); braco.scale.set(0.09, 1.1, 0.09);
      const mao = new THREE.Mesh(GEO.esfera, mat); mao.scale.set(0.14, 0.18, 0.1); mao.position.y = 1.15;
      b.add(braco, mao); b.rotation.set((Math.random() - 0.5) * 0.6, a, (Math.random() - 0.5) * 0.6); g.add(b);
    }
    return temporario(g, 1.1, (k) => {
      const s = k < 0.15 ? k / 0.15 : k > 0.75 ? (1 - k) / 0.25 : 1;
      g.children.forEach((b, i) => { b.scale.set(1, Math.max(0.01, s), 1); b.rotation.x = Math.sin(k * 20 + i) * 0.3; });
    });
  },
  // mão gigante que desce e esmaga
  maoGigante(pos, r, cor = '#f1c27d', atraso = 0.6) {
    const g = new THREE.Group(); const p = v3(pos);
    const mat = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.7 });
    const palma = new THREE.Mesh(GEO.caixa, mat); palma.scale.set(r * 1.1, r * 0.3, r * 1.2); g.add(palma);
    for (let i = 0; i < 4; i++) { const d = new THREE.Mesh(GEO.caixa, mat); d.scale.set(r * 0.22, r * 0.25, r * 0.7); d.position.set((i - 1.5) * r * 0.27, 0, r * 0.9); g.add(d); }
    const dp = new THREE.Mesh(GEO.caixa, mat); dp.scale.set(r * 0.25, r * 0.25, r * 0.6); dp.position.set(r * 0.65, 0, r * 0.2); dp.rotation.y = -0.6; g.add(dp);
    g.position.copy(p);
    const total = atraso + 0.7;
    return temporario(g, total, (k, dt, a) => {
      const t = k * total;
      g.position.y = p.y + r * 0.15 + (t < atraso ? (1 - t / atraso) ** 2 * 18 : 0);
      g.scale.setScalar(t > atraso + 0.4 ? Math.max(0.01, 1 - (t - atraso - 0.4) / 0.3) : 1);
    });
  },
  // números de dano e textos flutuantes
  texto(pos, txt, cor = '#ffffff', tam = 1) {
    const camada = document.getElementById('hud-numeros');
    if (!camada || camada.childElementCount > 40) return;
    const el = document.createElement('div');
    el.className = 'num-dano'; el.textContent = txt; el.style.color = cor; el.style.fontSize = (1.1 * tam).toFixed(2) + 'rem';
    camada.appendChild(el);
    const p = v3(pos); p.x += (Math.random() - 0.5) * 0.6;
    textos.push({ el, p, t: 0, dur: 0.9 + tam * 0.2 });
  },
  tremer(forca = 0.3, dur = 0.3) { if (forca >= tremor.forca * (1 - tremor.t / tremor.dur)) { tremor.forca = forca; tremor.t = 0; tremor.dur = dur; } },
};

const textos = [];
const _p = new THREE.Vector3();
export function offsetTremor(alvo) {
  if (tremor.t >= tremor.dur) return alvo.set(0, 0, 0);
  const f = tremor.forca * (1 - tremor.t / tremor.dur);
  return alvo.set((Math.random() - 0.5) * f, (Math.random() - 0.5) * f, (Math.random() - 0.5) * f);
}

export function atualizarEfeitos(dt) {
  for (let i = ativos.length - 1; i >= 0; i--) {
    const a = ativos[i];
    a.t += dt;
    const k = a.t / a.dur;
    if (k >= 1) { removerObj(a.obj); ativos.splice(i, 1); continue; }
    a.atualizar?.(k, dt, a);
  }
  brilho.atualizar(dt); fumaca.atualizar(dt); estrelas.atualizar(dt);
  tremor.t += dt;
  // números de dano sobem e somem
  const w = window.innerWidth, h = window.innerHeight;
  for (let i = textos.length - 1; i >= 0; i--) {
    const tx = textos[i];
    tx.t += dt;
    if (tx.t >= tx.dur) { tx.el.remove(); textos.splice(i, 1); continue; }
    _p.copy(tx.p); _p.y += tx.t * 1.6;
    _p.project(camera);
    if (_p.z > 1) { tx.el.style.opacity = 0; continue; }
    const k = tx.t / tx.dur;
    tx.el.style.opacity = k < 0.7 ? 1 : (1 - k) / 0.3;
    tx.el.style.transform = `translate(${((_p.x + 1) / 2 * w).toFixed(1)}px, ${((1 - _p.y) / 2 * h).toFixed(1)}px) translate(-50%, -50%) scale(${k < 0.12 ? 0.6 + k / 0.12 * 0.6 : 1.2 - Math.min(0.2, k)})`;
  }
}

// Limpa tudo (ao sair do jogo)
export function limparEfeitos() {
  for (const a of ativos) removerObj(a.obj);
  ativos.length = 0;
  for (const tx of textos) tx.el.remove();
  textos.length = 0;
}
