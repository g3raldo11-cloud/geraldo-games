// ============================================================
// Regras de combate: quem pode ser atingido, dano, empurrão,
// efeitos (lento, congelado, queimando...) e auras visuais.
//
// Toda "entidade" (jogador, inimigo, chefe, aliado, navio) tem:
//   tipo, time ('jogador' | 'inimigo'), nome, x, y, z, raio, altura,
//   vida, vidaMax, vivo, estados {}, kx/ky/kz (empurrão),
//   e opcionalmente grupo (modelo 3D), aoDano(), aoMorrer().
// ============================================================
import * as THREE from 'three';
import { S, emitir } from '../nucleo.js';
import { zonaSegura } from '../mundo/terreno.js';
import { fx, GEO, matFx, removerObj } from './efeitos.js';
import { etiqueta } from '../mundo/construtor.js';

// efeitos que travam o alvo: duram menos nos chefes
const CONTROLE = ['lento', 'congelar', 'paralisar', 'preso', 'brinquedo', 'crianca', 'velho', 'ban', 'desarmado', 'mudo', 'mini', 'lag', 'pausa', 'glitch'];
// texto que aparece quando o estado pega (poderes da turma)
const TEXTO_ESTADO = { ban: ['BANIDO!', '#ff3b3b'], mudo: ['MUTADO!', '#ff5a5a'], mini: ['MOGADO!', '#ffd65a'], lag: ['PING 999!', '#39ff88'], pausa: ['⏸ PAUSADO', '#ffffff'] };

export function registrar(e) {
  e.estados ||= {}; e.kx ||= 0; e.ky ||= 0; e.kz ||= 0; e.vivo = e.vivo ?? true; e.ultimoDano = -99;
  if (!S.entidades.includes(e)) S.entidades.push(e);
  return e;
}
export function desregistrar(e) {
  const i = S.entidades.indexOf(e);
  if (i >= 0) S.entidades.splice(i, 1);
  limparAuras(e);
}

// ---------- Consultas ----------
const centroY = (e) => e.y + e.altura * 0.55;
export const atingivel = (e, time) => e.vivo && e.time !== time && !e.inativo;

// alvos dentro de uma esfera (com o corpo em cilindro)
export function noRaio(time, x, y, z, r) {
  const out = [];
  for (const e of S.entidades) {
    if (!atingivel(e, time)) continue;
    const d = Math.hypot(e.x - x, e.z - z);
    if (d > r + e.raio) continue;
    if (y < e.y - r - 0.5 || y > e.y + e.altura + r + 0.5) continue;
    out.push(e);
  }
  return out;
}
// alvos ao longo de uma linha (origem o, direção d normalizada), ordenados pela distância
export function naLinha(time, o, d, alcance, largura) {
  const out = [];
  for (const e of S.entidades) {
    if (!atingivel(e, time)) continue;
    const cx = e.x - o.x, cy = centroY(e) - o.y, cz = e.z - o.z;
    const t = Math.max(0, Math.min(alcance, cx * d.x + cy * d.y + cz * d.z));
    const px = o.x + d.x * t - e.x, pz = o.z + d.z * t - e.z, py = o.y + d.y * t;
    if (Math.hypot(px, pz) > largura / 2 + e.raio) continue;
    if (py < e.y - largura / 2 - 0.4 || py > e.y + e.altura + largura / 2 + 0.4) continue;
    out.push({ e, t });
  }
  return out.sort((a, b) => a.t - b.t);
}
// alvos num cone horizontal à frente
export function noCone(time, o, dirH, alcance, angulo) {
  const out = [];
  for (const e of S.entidades) {
    if (!atingivel(e, time)) continue;
    const dx = e.x - o.x, dz = e.z - o.z, d = Math.hypot(dx, dz);
    if (d > alcance + e.raio || Math.abs(centroY(e) - o.y) > 4 + e.altura) continue;
    if (d < e.raio + 0.5) { out.push(e); continue; }
    const cos = (dx * dirH.x + dz * dirH.z) / d;
    if (Math.acos(Math.min(1, cos)) <= angulo + Math.atan2(e.raio, d)) out.push(e);
  }
  return out;
}
export function maisProximo(time, x, z, alcance, filtro) {
  let m = null, md = alcance;
  for (const e of S.entidades) {
    if (!atingivel(e, time) || (filtro && !filtro(e))) continue;
    const d = Math.hypot(e.x - x, e.z - z) - e.raio;
    if (d < md) { md = d; m = e; }
  }
  return m;
}

// ---------- Estados ----------
export const travado = (e) => { const es = e.estados; return !!(es.paralisar || es.congelar || es.ban || es.pausa || es.agarrado || es.glitch); };
export const podeMover = (e) => e.vivo && !travado(e) && !e.estados.preso;
export const podeAtacar = (e) => e.vivo && !travado(e) && !e.estados.brinquedo;
export function fatorVel(e) {
  const es = e.estados;
  return (es.lento ? es.lento.k : 1) * (es.velho ? 0.45 : 1) * (es.crianca ? 0.9 : 1) * (es.mini ? 0.85 : 1) * (es.lag ? 0.55 : 1) * (es.buff?.vel || 1);
}
export function colocarEstado(e, nome, dur, extra = {}) {
  const atual = e.estados[nome];
  if (atual && atual.t >= dur && !extra.forcar) { Object.assign(atual, extra); return; }
  e.estados[nome] = { ...(atual || {}), ...extra, t: dur };
}
export function aplicarEfeitos(e, ef, info = {}) {
  const res = info.semResistencia ? 1 : (e.resistControle ?? 1);
  const m = info.mult || 1;
  for (const [nome, val] of Object.entries(ef)) {
    if (nome === 'lento') colocarEstado(e, 'lento', val[0] * res, { k: val[1] });
    else if (nome === 'queimar' || nome === 'veneno') colocarEstado(e, nome, val[0], { dps: val[1] * m, acc: e.estados[nome]?.acc || 0 });
    else colocarEstado(e, nome, val * (CONTROLE.includes(nome) ? res : 1));
    const tx = TEXTO_ESTADO[nome];
    if (tx && !info.semTexto) fx.texto({ x: e.x, y: e.y + e.altura + 0.8, z: e.z }, tx[0], tx[1], 1.4);
  }
}
// Acaba todos os estados (morte, renascer, sair): roda o "aoFim" de cada um
// (o Modo Bennet volta para o B3NNY, o Rage Total apaga o brilho...)
export function encerrarEstados(e) {
  const es = e.estados || {};
  e.estados = {}; e.contra = null; e.oculto = false;
  for (const nome in es) es[nome].aoFim?.(e, nome);
}
// Tira os efeitos ruins (lento, preso, queimando, veneno...) de quem usou o poder
export function limparEstadosRuins(e) {
  for (const nome of [...CONTROLE, 'queimar', 'veneno', 'semFruta']) {
    const s = e.estados[nome];
    if (s) { delete e.estados[nome]; s.aoFim?.(e, nome); }
  }
}
export function curar(e, n) {
  if (!e.vivo || n <= 0) return;
  const antes = e.vida;
  e.vida = Math.min(e.vidaMax, e.vida + n);
  if (e.vida - antes >= 1 && e.tipo === 'jogador') fx.texto({ x: e.x, y: e.y + e.altura + 0.3, z: e.z }, '+' + Math.round(e.vida - antes), '#5dff7a', 0.8);
}

// ---------- Dano ----------
// info: { de (quem atacou), tipo ('soco','espada','tiro','fruta','fogo'...), dir {x,z},
//         empurrao, elevar, efeito, roubo, mult, semResistencia, refletivel, ignoraDefesa }
export function causarDano(alvo, dano, info = {}) {
  if (!alvo || !alvo.vivo || alvo.inativo) return 0;
  const es = alvo.estados, de = info.de;
  const topo = { x: alvo.x, y: alvo.y + alvo.altura + 0.2, z: alvo.z };
  if (alvo.time === 'jogador' && zonaSegura(alvo.x, alvo.z)) return 0; // cidade: zona segura
  if (es.invencivel || es.intangivel) { if (!info.dot) fx.texto(topo, 'IMUNE', '#ffd24a', 0.75); return 0; }
  if (alvo.imuneEspada && info.tipo === 'espada') { fx.texto(topo, 'IMUNE A ESPADA', '#9be7ff', 0.7); return 0; }
  if (es.reflexo && de && de.vivo && de !== alvo && info.refletivel !== false && !info.dot) {
    fx.texto(topo, 'REFLETIDO!', '#e8f8ff', 0.85);
    causarDano(de, dano, { ...info, de: alvo, refletivel: false, dir: null });
    return 0;
  }
  // Rage Bait (Cavalo): quem bate nele na hora da provocação leva o coice
  if (alvo.contra && S.t < alvo.contra.ate && de && de !== alvo && de.vivo && !info.dot && !info.ult) {
    alvo.contra = null;
    fx.texto(topo, 'RAGE BAIT!', '#ff3b1f', 1.4);
    colocarEstado(alvo, 'intangivel', 0.35, { forcar: true }); alvo.corIntangivel = '#ff3b1f';
    if (!info.projetil && Math.hypot(de.x - alvo.x, de.z - alvo.z) < 7 + alvo.raio) S.contraAtaque?.(alvo, de);
    return 0;
  }
  if (es.barreira && !info.dot) {
    fx.texto(topo, 'BLOQUEADO', '#9be7ff', 0.75);
    fx.esfera({ x: alvo.x, y: alvo.y + alvo.altura * 0.5, z: alvo.z }, alvo.raio * 2.2, alvo.raio * 2.6, '#9be7ff', 0.25, 0.4);
    return 0;
  }
  let d = dano;
  if (de?.estados?.crianca) d *= 0.5;
  if (de?.estados?.desarmado && info.tipo !== 'fruta') d *= 0.5;
  if (de?.estados?.mini) d *= 0.7;                     // mogado: pequeno e fraco
  if (de?.estados?.buff?.dano) d *= de.estados.buff.dano; // Modo Bennet / Rage Total
  if (de?.adapta) d *= 1 + 0.2 * de.adapta;              // Rip Duck adaptado
  if (alvo.defesa && !info.ignoraDefesa) d *= 1 - alvo.defesa; // a Faca Gama ignora a defesa
  if (es.buff?.defesa) d *= 1 - es.buff.defesa;                  // Armadura de Biscoito, Corpo Dourado...
  d = Math.max(1, Math.round(d));
  alvo.vida -= d; alvo.ultimoDano = S.t;
  if (!info.semNumero) {
    const cor = alvo.time === 'jogador' ? '#ff5050' : info.dot ? (info.tipo === 'veneno' ? '#c77dff' : '#ffa040') : d >= 150 ? '#ffd24a' : '#ffffff';
    fx.texto(topo, String(d), cor, alvo.time === 'jogador' ? 1 : Math.min(1.6, 0.85 + d / 300));
  }
  // empurrão (os chefes quase não são empurrados)
  if ((info.empurrao || info.elevar) && !es.buff?.armadura && !es.armadura && !es.agarrado) { // com armadura não recua
    let dx = info.dir?.x, dz = info.dir?.z;
    if (dx === undefined && de) { dx = alvo.x - de.x; dz = alvo.z - de.z; }
    const n = Math.hypot(dx || 0, dz || 0) || 1;
    const k = alvo.resistEmpurrao ?? 1, emp = (info.empurrao || 0) * k;
    alvo.kx += (dx || 0) / n * emp; alvo.kz += (dz || 0) / n * emp;
    alvo.ky = Math.max(alvo.ky, ((info.elevar ?? emp * 0.3) || 0) * k);
  }
  if (info.efeito) aplicarEfeitos(alvo, info.efeito, info);
  if (info.roubo && de?.vivo) curar(de, d * info.roubo);
  alvo.aoDano?.(d, info);
  emitir('dano', { alvo, dano: d, info });
  if (alvo.vida <= 0) {
    alvo.vida = 0; alvo.vivo = false;
    encerrarEstados(alvo);
    limparAuras(alvo);
    alvo.aoMorrer?.(info);
    emitir('morte', { alvo, info });
  }
  return d;
}

// Atualiza os tempos dos estados e o dano contínuo (queimar/veneno)
export function atualizarEstados(e, dt) {
  const es = e.estados;
  for (const nome in es) {
    const s = es[nome];
    s.t -= dt;
    if ((nome === 'queimar' || nome === 'veneno') && e.vivo) {
      s.acc = (s.acc || 0) + dt;
      if (s.acc >= 0.5) { s.acc -= 0.5; causarDano(e, s.dps * 0.5, { tipo: nome, dot: true }); }
    }
    if (nome === 'regen' && e.vivo) curar(e, e.vidaMax * (s.valor || 0.05) * dt);
    if (s.t <= 0) { delete es[nome]; s.aoFim?.(e, nome); }
  }
  // empurrão perde força
  const atr = Math.pow(0.02, dt);
  e.kx *= atr; e.kz *= atr;
  if (Math.abs(e.kx) < 0.05) e.kx = 0;
  if (Math.abs(e.kz) < 0.05) e.kz = 0;
}

// ---------- Auras e marcas visuais dos estados ----------
const AURAS = {
  invencivel: { cor: '#ffd24a', r: 1.15, opac: 0.28 },
  barreira: { cor: '#9be7ff', r: 1.25, opac: 0.3, wire: true },
  reflexo: { cor: '#e8f8ff', r: 1.2, opac: 0.25, wire: true },
  congelar: { cor: '#bff0ff', r: 0.95, opac: 0.45, caixa: true },
  room: null,
};
function criarAura(e, nome) {
  const a = AURAS[nome];
  let m;
  if (a.caixa) {
    m = new THREE.Mesh(GEO.caixa, new THREE.MeshStandardMaterial({ color: a.cor, transparent: true, opacity: a.opac, roughness: 0.1, metalness: 0.1, depthWrite: false }));
    m.scale.set(e.raio * 2.4, e.altura * 1.05, e.raio * 2.4);
  } else {
    const geo = a.wire ? new THREE.IcosahedronGeometry(1, 1) : GEO.esfera;
    const mat = matFx(a.cor, a.opac, true, THREE.DoubleSide); if (a.wire) mat.wireframe = true;
    m = new THREE.Mesh(geo, mat);
    m.scale.set(Math.max(e.raio * 2, e.altura * 0.6) * a.r, e.altura * 0.62 * a.r, Math.max(e.raio * 2, e.altura * 0.6) * a.r);
  }
  m.userData.a = a;
  S.cena.add(m);
  return m;
}
export function limparAuras(e) {
  if (!e.auras) return;
  for (const k in e.auras) removerObj(e.auras[k]);
  e.auras = {};
}
const _v = new THREE.Vector3();
const ROTULOS = [['ban', 'BANIDO', '#ff3b3b'], ['mudo', 'MUTADO', '#ff5a5a'], ['pausa', '⏸ PAUSADO', '#ffffff'], ['lag', 'PING 999', '#39ff88'], ['mini', 'MOGADO', '#ffd65a'], ['agarrado', 'PEGOU!', '#ff5a5a']];
// Chamada todo quadro para quem tem modelo 3D
export function atualizarVisualEstados(e, dt, t) {
  e.auras ||= {};
  const es = e.estados;
  for (const nome in AURAS) {
    if (!AURAS[nome]) continue;
    if (es[nome] && e.vivo && !e.auras[nome]) e.auras[nome] = criarAura(e, nome);
    if ((!es[nome] || !e.vivo) && e.auras[nome]) { removerObj(e.auras[nome]); delete e.auras[nome]; }
    const m = e.auras[nome];
    if (m) {
      m.position.set(e.x, e.y + e.altura * 0.5, e.z);
      if (!m.userData.a.caixa) { m.rotation.y += dt * 0.8; m.material.opacity = m.userData.a.opac * (0.8 + Math.sin(t * 6) * 0.2) * (es[nome].t < 1.5 ? (Math.sin(t * 20) > 0 ? 1 : 0.3) : 1); }
    }
  }
  // "BANIDO", "MUTADO"... em cima da cabeça (um em cima do outro)
  let n = 0;
  for (const [nome, txt, cor] of ROTULOS) {
    const ch = 'rotulo_' + nome;
    if (es[nome] && e.vivo && !(e === S.jog && !S.terceira)) {
      if (!e.auras[ch]) { e.auras[ch] = etiqueta(txt, cor); e.auras[ch].scale.multiplyScalar(1.2); S.cena.add(e.auras[ch]); }
      e.auras[ch].position.set(e.x, e.y + e.altura + 1.25 + n * 0.62 + Math.sin(t * 4) * 0.06, e.z);
      n++;
    } else if (e.auras[ch]) { removerObj(e.auras[ch]); delete e.auras[ch]; }
  }
  if (!e.vivo) return;
  // partículas de cada estado
  const c = _v.set(e.x, e.y + e.altura * 0.5, e.z);
  const chance = (n) => Math.random() < n * dt;
  if (es.queimar && chance(25)) fx.brilho(c, '#ff7a1a', 1, { espalhar: e.raio, espalharY: e.altura * 0.4 / Math.max(0.3, e.raio), vel: [0, 2, 0], vida: 0.5, tam: [0.4, 0.05], cor2: '#ff2a00' });
  if (es.veneno && chance(14)) fx.brilho(c, '#b05cff', 1, { espalhar: e.raio, vel: [0, 1.2, 0], vida: 0.7, tam: [0.25, 0.02] });
  if ((es.paralisar || es.ban) && chance(18)) fx.brilho(c, '#ffe14d', 1, { espalhar: e.raio * 1.2, velEsp: 3, vida: 0.2, tam: [0.3, 0.02] });
  if (es.lento && chance(8)) fx.brilho(_v.set(e.x, e.y + 0.2, e.z), '#ff9de2', 1, { espalhar: e.raio * 1.3, espalharY: 0.1, vel: [0, 0.5, 0], vida: 0.8, tam: [0.3, 0.05] });
  if (es.preso && chance(8)) fx.brilho(_v.set(e.x, e.y + 0.1, e.z), '#d8d8d8', 1, { espalhar: e.raio, espalharY: 0.1, vida: 0.5, tam: [0.35, 0.05] });
  if (es.regen && chance(14)) fx.brilho(c, '#3fb6ff', 1, { espalhar: e.raio * 1.2, vel: [0, 1.8, 0], vida: 0.6, tam: [0.35, 0.05], cor2: '#9fffd6' });
  if (es.semFruta && chance(10)) fx.brilho(c, '#5a1a80', 1, { espalhar: e.raio, velEsp: 1, vida: 0.5, tam: [0.3, 0.02] });
  if (es.intangivel && chance(30)) fx.brilho(c, e.corIntangivel || '#e0c080', 1, { espalhar: e.raio * 1.1, espalharY: 1.6, velEsp: 1, vida: 0.6, tam: [0.25, 0.05] });
  if (es.brinquedo && chance(6)) fx.estrelas(_v.set(e.x, e.y + e.altura, e.z), '#ffcc4d', 1);
  if (es.mudo && chance(6)) fx.brilho(_v.set(e.x, e.y + e.altura + 0.2, e.z), '#ff5a5a', 1, { espalhar: e.raio, velEsp: 0.6, vel: [0, 0.8, 0], vida: 0.6, tam: [0.3, 0.05] });
  if ((es.lag || es.glitch) && chance(26)) fx.brilho(c, Math.random() < 0.5 ? '#39ff88' : '#a855f7', 1, { espalhar: e.raio * 1.5, espalharY: 1.6, velEsp: 0.3, vida: 0.18, tam: [0.45, 0.4] });
  if (es.mini && chance(5)) fx.brilho(_v.set(e.x, e.y + e.altura, e.z), '#ffd65a', 1, { espalhar: e.raio, velEsp: 1, vida: 0.5, tam: [0.25, 0.02] });
  if (es.buff && chance(28)) fx.brilho(_v.set(e.x, e.y + 0.2, e.z), es.buff.cor || '#ffd21f', 1, { espalhar: e.raio * 1.4, espalharY: 0.2, vel: [0, 3.2, 0], vida: 0.45, tam: [0.5, 0.05], cor2: '#ffffff' });
}
