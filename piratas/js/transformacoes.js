// ============================================================
// Transformações das frutas míticas (tecla C):
// Fênix (voa e regenera), Dragão (voa e solta fogo) e
// Buda gigante dourado (ondas de choque).
// ============================================================
import * as THREE from 'three';
import { S, aparenciaEfetiva } from './nucleo.js';
import { criarFenix, criarDragao } from './modelos.js';
import { construirPersonagem } from './personagem.js';
import { animar } from './animacao.js';
import { colocarEstado } from './combate/combate.js';
import { fx, removerObj } from './combate/efeitos.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const NOMES = { fenix: 'Forma Fênix', dragao: 'Forma Dragão', buda: 'Forma Buda' };

export function transformar(p, c) {
  const j = S.jog;
  if (j.forma) acabarForma(true);
  S.desmontar?.();
  const f = { tipo: p.forma, t: p.dur || 20, dur: p.dur || 20, p, voo: !!p.voo };
  if (p.forma === 'fenix') { f.modelo = criarFenix(); f.modelo.scale.setScalar(1.3); }
  else if (p.forma === 'dragao') { f.modelo = criarDragao(); f.hist = []; }
  else {
    const ap = { ...aparenciaEfetiva(), tomPele: '#e9b949', corCamisa: '#d4a017', corCalca: '#c8941a', corSapato: '#b8860b', cabelo: 'cacheado', corCabelo: '#a86f0e', chapeu: 'nenhum', rosto: 'serio' };
    for (const k of ['estampa', 'chamas', 'capa', 'ombro', 'costas', 'oculos', 'fone', 'luvas', 'mangaLonga', 'barba']) delete ap[k];
    f.char = construirPersonagem(ap);
    f.modelo = f.char.grupo;
    f.escala = p.escala || 2.8;
    f.modelo.scale.setScalar(f.escala);
    f.st = { modo: 'chao', vel: 0, fase: 0 };
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.03, 8, 40), new THREE.MeshStandardMaterial({ color: '#ffe680', emissive: '#ffcc33', emissiveIntensity: 1.6 }));
    halo.position.set(0, 1.78, -0.2); f.modelo.add(halo); f.halo = halo;
  }
  f.modelo.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  S.cena.add(f.modelo);
  j.forma = f;
  j.defesa = p.defesa || 0;
  if (f.voo) { j.raio = 1.0; j.altura = 2.2; j.vy = 8; j.noChao = false; }
  if (p.forma === 'buda') { j.raio = 0.45 * f.escala; j.altura = 1.8 * f.escala; }
  if (p.regen) colocarEstado(j, 'regen', f.dur, { valor: p.regen, forcar: true });
  const cor = p.forma === 'fenix' ? '#3fb6ff' : p.forma === 'dragao' ? '#2fc6b4' : '#ffd24a';
  fx.esfera(V(j.x, j.y + 1.5, j.z), 0.5, 6, cor, 0.6, 0.7);
  fx.anel(V(j.x, j.y, j.z), 1, 10, cor, 0.7);
  fx.tremer(0.4, 0.4);
  S.toast?.(`${NOMES[p.forma]}! (${Math.round(f.dur)} s) — clique para atacar`);
}

export function acabarForma(silencioso = false) {
  const j = S.jog, f = j.forma;
  if (!f) return;
  removerObj(f.modelo);
  j.forma = null; j.defesa = 0; j.raio = 0.45; j.altura = 1.8;
  if (j.estados.regen && f.p.regen) delete j.estados.regen;
  fx.fumaca(V(j.x, j.y + 1, j.z), '#ffffff', 14, 2, 1);
  if (!silencioso) S.toast?.('A transformação acabou.');
}

export function atualizarForma(dt) {
  const j = S.jog, f = j.forma;
  if (!f) return;
  f.t -= dt;
  if (f.t <= 0 || !j.vivo) { acabarForma(); return; }
  const t = S.t, m = f.modelo;
  if (f.tipo === 'fenix') {
    m.position.set(j.x, j.y, j.z); m.rotation.set(0, j.rot, 0);
    const corpo = m.userData.corpo;
    corpo.rotation.x = Math.min(0.5, j.vel * 0.02) - Math.max(-0.4, Math.min(0.4, (j.vy || 0) * 0.04));
    const bat = Math.sin(t * (j.vel > 2 ? 9 : 5));
    m.userData.asas.forEach((a, i) => { a.rotation.z = (i ? -1 : 1) * (0.15 + bat * 0.55); });
    if (Math.random() < dt * 60) {
      const lado = Math.random() < 0.5 ? -1 : 1, s = Math.sin(j.rot), c = Math.cos(j.rot);
      const p = V(j.x + c * lado * 2.5 * Math.random() * 1.3, j.y + 1.6 + bat * 0.5, j.z - s * lado * 2.5 * Math.random() * 1.3);
      fx.brilho(p, '#3fb6ff', 1, { vel: [0, 1.5, 0], velEsp: 1, vida: 0.6, tam: [0.6, 0.05], cor2: '#9fffd6' });
    }
  } else if (f.tipo === 'dragao') {
    const cab = m.userData.cab, segs = m.userData.segs;
    const ondula = Math.sin(t * 3) * 0.4;
    cab.position.set(j.x, j.y + 1.6 + ondula * 0.3, j.z);
    cab.rotation.set(-Math.max(-0.5, Math.min(0.5, (j.vy || 0) * 0.05)), j.rot, 0, 'YXZ');
    // histórico de posições da cabeça; os segmentos seguem o caminho
    const h = f.hist;
    if (!h.length) { // começa esticado para trás
      const atras = V(-Math.sin(j.rot), 0, -Math.cos(j.rot));
      for (let i = 0; i < 120; i++) h.push(cab.position.clone().addScaledVector(atras, i * 0.2));
    }
    if (h[0].distanceTo(cab.position) > 0.12) { h.unshift(cab.position.clone()); if (h.length > 200) h.pop(); }
    let idx = 0, acc = 0, prev = cab.position;
    segs.forEach((s, i) => {
      const alvoD = 0.62 + i * 0.012;
      while (idx < h.length - 1 && acc < alvoD) { acc += h[idx].distanceTo(h[idx + 1]); idx++; }
      acc = 0;
      const p = h[Math.min(idx, h.length - 1)];
      s.position.copy(p);
      s.position.y += Math.sin(t * 4 - i * 0.5) * 0.08;
      s.lookAt(prev); prev = s.position;
    });
  } else { // Buda
    m.position.set(j.x, j.y, j.z); m.rotation.set(0, j.rot, 0);
    f.st.vel = j.vel; f.st.modo = j.noChao ? 'chao' : 'ar'; f.st.acao = j.acao;
    animar(f.char, f.st, t, dt);
    f.halo.rotation.z += dt;
    if (Math.random() < dt * 8) fx.brilho(V(j.x, j.y + j.altura * 0.6, j.z), '#ffd24a', 1, { espalhar: 2, espalharY: 1.5, vel: [0, 1, 0], vida: 0.8, tam: [0.5, 0.05] });
  }
}
