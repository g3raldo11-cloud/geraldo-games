// ============================================================
// Executa os poderes (frutas, skins, ataques de chefes) a partir
// da configuração: projéteis, socos, áreas, zonas, feixes, chuvas,
// investidas, teleportes, estados, invocações e transformações.
// Os tipos e parâmetros estão explicados em config/frutas.js.
// ============================================================
import * as THREE from 'three';
import { S } from '../nucleo.js';
import { alturaChao, resolverColisao } from '../mundo/terreno.js';
import { fx, GEO, matFx, removerObj, temporario } from './efeitos.js';
import { causarDano, noRaio, naLinha, noCone, atingivel, colocarEstado } from './combate.js';

const PI = Math.PI;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const chao = (x, z) => Math.max(alturaChao(x, z), -0.25);
const projeteis = [], zonas = [], agenda = [];

export function agendar(seg, f) { agenda.push({ t: seg, f }); }

// Começa uma animação (golpe, gesto) na entidade
export function acao(e, tipo, dur, extra = {}) {
  if (!e.char && e.tipo !== 'jogador' && !e.animarAcao) return;
  e.acao = { tipo, t: 0, dur, k: 0, ...extra };
}

// ---------- Contexto de quem usa o poder ----------
// mira: { pos (ponto mirado), dir (direção), alvo (entidade) }
function contexto(quem, mira, fonte) {
  const o = V(quem.x, quem.y + quem.altura * 0.62, quem.z);
  const fr = V(Math.sin(quem.rot || 0), 0, Math.cos(quem.rot || 0));
  const pos = mira?.pos ? mira.pos.clone() : o.clone().addScaledVector(fr, 12);
  const dir = mira?.dir ? mira.dir.clone().normalize() : pos.clone().sub(o).normalize();
  const dirH = V(dir.x, 0, dir.z);
  if (dirH.lengthSq() < 1e-4) dirH.copy(fr); else dirH.normalize();
  return { quem, time: quem.time, mult: quem.mult ? quem.mult() : (quem.danoBase || 10), o, dir, dirH, mira: pos, alvo: mira?.alvo || null, fonte };
}

function centro(p, c) {
  const q = c.quem, pes = V(q.x, q.y, q.z);
  let pt;
  switch (p.centro) {
    case 'mira': {
      const d = c.mira.clone().sub(pes); d.y = 0;
      const L = d.length(), max = p.alcance ?? 30;
      pt = L > max ? pes.clone().addScaledVector(d, max / L) : c.mira.clone();
      break;
    }
    case 'alvo': pt = c.alvo ? V(c.alvo.x, c.alvo.y, c.alvo.z) : c.mira.clone(); break;
    case 'frente': pt = pes.clone().addScaledVector(c.dirH, p.raio * 0.8); break;
    case 'tras': pt = pes.clone().addScaledVector(V(Math.sin(q.rot || 0), 0, Math.cos(q.rot || 0)), -p.raio * 0.8); break;
    default: return pes;
  }
  pt.y = chao(pt.x, pt.z);
  return pt;
}

// aplica o dano de um poder numa entidade
function acertar(e, p, c, extra = {}) {
  const tipo = p.tipoDano || (c.fonte === 'arma' ? (p.espada ? 'espada' : 'tiro') : c.fonte === 'fruta' ? 'fruta' : 'poder');
  return causarDano(e, (extra.dano ?? p.dano ?? 0) * c.mult, {
    de: c.quem, tipo, efeito: p.efeito, roubo: p.roubo, mult: c.mult, semResistencia: p.semResistencia,
    empurrao: extra.semEmpurrao ? 0 : p.empurrao, elevar: extra.semEmpurrao ? 0 : p.elevar, dir: extra.dir,
  });
}

// ---------- Usar um poder ----------
// fonte: 'fruta' | 'skin' | 'arma' | 'chefe' | 'inimigo'
export function usarPoder(p, quem, mira, fonte = 'fruta') {
  const c = contexto(quem, mira, fonte);
  if (quem.tipo === 'jogador' && !['estado', 'pulo', 'transformar'].includes(p.tipo)) quem.rot = Math.atan2(c.dirH.x, c.dirH.z);
  const f = TIPOS[p.tipo];
  if (!f) { console.warn('Tipo de poder desconhecido:', p.tipo); return false; }
  f(p, c);
  if (p.extra) TIPOS[p.extra.tipo]?.({ ...p.extra }, c);
  return true;
}

const TIPOS = {
  projetil(p, c) {
    const n = p.qtd || 1, esp = p.espalhar || 0;
    acao(c.quem, p.anim || (p.forma === 'punho' || p.forma === 'pata' ? 'soco' : 'lancar'), 0.45, { lado: 'E' });
    for (let i = 0; i < n; i++) {
      const ang = n > 1 ? (i / (n - 1) - 0.5) * esp : 0;
      const dir = c.dir.clone().applyAxisAngle(V(0, 1, 0), ang + (n > 1 ? (Math.random() - 0.5) * 0.05 : 0));
      const pos = c.o.clone().addScaledVector(c.dirH, 0.7);
      lancarProjetil({ p, c, pos, vel: dir.multiplyScalar(p.vel || 35), vida: (p.alcance || 45) / (p.vel || 35), alvo: c.alvo });
    }
  },

  soco(p, c) {
    const multi = p.multi || 1;
    const anim = p.anim || (multi > 1 ? 'rajada' : 'soco');
    c.quem.ladoSoco = c.quem.ladoSoco === 'E' ? 'D' : 'E';
    acao(c.quem, anim, multi > 1 ? multi * (p.intervalo || 0.08) + 0.15 : (anim === 'chute' ? 0.45 : 0.35), { lado: c.quem.ladoSoco });
    const golpe = (i) => {
      if (!c.quem.vivo) return;
      const o = V(c.quem.x, c.quem.y + c.quem.altura * 0.6, c.quem.z);
      const dir = p.esticar ? c.dir : c.dirH;
      const hits = naLinha(c.time, o, dir, p.alcance || 3, p.largura || 1.5);
      const lista = p.esticar ? hits.slice(0, 1) : hits;
      let ponta = o.clone().addScaledVector(dir, p.alcance || 3);
      if (lista.length) ponta = o.clone().addScaledVector(dir, lista[0].t);
      if (p.esticar) bracoEsticado(c, o, ponta, p);
      for (const { e } of lista) {
        acertar(e, p, c, { dir: c.dirH });
        fx.faiscas(V(e.x, e.y + e.altura * 0.6, e.z), p.cor || '#ffffff', 8, 5, 0.3);
      }
      if (p.explode && (lista.length || !p.esticar)) explodir(ponta, p.explode, p, c, lista.map((h) => h.e));
      else if (!lista.length && i === 0 && !p.esticar) fx.brilho(ponta, '#ffffff', 4, { velEsp: 2, vida: 0.2, tam: [0.3, 0.02] });
    };
    for (let i = 0; i < multi; i++) agendar(0.12 + i * (p.intervalo || 0.08), () => golpe(i));
  },

  cone(p, c) {
    acao(c.quem, p.anim || 'lancar', 0.45);
    const o = c.o.clone().addScaledVector(c.dirH, 0.6);
    for (const e of noCone(c.time, o, c.dirH, p.alcance, p.angulo || 0.5)) acertar(e, p, c, { dir: c.dirH });
    const vel = (p.alcance || 10) / 0.45;
    for (let i = 0; i < 60; i++) {
      const d = c.dirH.clone().applyAxisAngle(V(0, 1, 0), (Math.random() - 0.5) * 2 * (p.angulo || 0.5));
      d.y = c.dir.y + (Math.random() - 0.5) * 0.3;
      fx.brilho(o, p.cor, 1, { vel: d.multiplyScalar(vel * (0.6 + Math.random() * 0.5)), vida: 0.5, tam: [0.4, 1.6], cor2: p.cor2 || p.cor, arrasto: 0.5, alfa: 0.8 });
    }
  },

  area(p, c) {
    const pt = centro(p, c);
    const anim = p.anim || (p.centro === 'eu' || !p.centro ? 'area' : 'lancar');
    if (c.quem.animarAcao) c.quem.animarAcao(anim, (p.atraso || 0) + 0.5);
    else acao(c.quem, anim, Math.max(0.5, (p.atraso || 0) + 0.3));
    const executar = () => {
      if (!c.quem.vivo && c.fonte !== 'fruta') return;
      const ctr = p.centro === 'eu' || !p.centro ? V(c.quem.x, c.quem.y, c.quem.z) : pt;
      const alvos = noRaio(c.time, ctr.x, ctr.y + 1, ctr.z, p.raio);
      for (const e of alvos) acertar(e, p, c, { dir: { x: e.x - ctr.x, z: e.z - ctr.z } });
      fxArea(p.fx || 'onda', ctr, p.raio, p.cor || '#ffffff', c, alvos);
    };
    if (p.atraso) {
      if (p.fx === 'maoGigante') fx.maoGigante(pt, p.raio, p.cor, p.atraso);
      else if (p.fx === 'holofote') holofote(pt, p.raio, p.atraso, p.cor);
      if (p.centro !== 'eu') fx.aviso(pt, p.raio, p.atraso, c.time === 'jogador' ? (p.cor || '#ffffff') : '#ff2a2a');
      else fx.aviso(V(c.quem.x, c.quem.y, c.quem.z), p.raio, p.atraso, '#ff2a2a');
      agendar(p.atraso, executar);
    } else executar();
  },

  zona(p, c) {
    acao(c.quem, p.centro === 'eu' && !p.mover ? 'conjurar' : 'lancar', 0.6);
    const pos = p.centro === 'eu' ? V(c.quem.x, c.quem.y, c.quem.z) : centro(p, c);
    if (p.mover) pos.addScaledVector(c.dirH, 2);
    const z = { p, c, pos, t: 0, tick: 0.25, dir: c.dirH.clone() };
    z.visual = visualZona(p, pos);
    zonas.push(z);
  },

  feixe(p, c) {
    acao(c.quem, p.anim || 'lancar', 0.4);
    const o = c.o.clone().addScaledVector(c.dirH, 0.5);
    const hits = naLinha(c.time, o, c.dir, p.alcance, p.largura || 1.2);
    for (const { e } of hits) acertar(e, p, c, { dir: c.dirH });
    let fim = o.clone().addScaledVector(c.dir, p.alcance);
    // o feixe para no chão
    for (let t = 2; t < p.alcance; t += 1.5) { const q = o.clone().addScaledVector(c.dir, t); if (q.y < chao(q.x, q.z)) { fim = q; break; } }
    if (p.fx === 'fios') for (let i = -1; i <= 1; i++) fx.feixe(o, fim.clone().add(V(i * 0.5, i * 0.3, 0)), p.cor, 0.05, 0.35);
    else if (p.fx === 'corte') {
      fx.feixe(o, fim, p.cor, 0.12, 0.25);
      for (let t = 2; t < o.distanceTo(fim); t += 3) fx.corte(o.clone().addScaledVector(c.dir, t), Math.atan2(c.dirH.x, c.dirH.z), p.largura, p.cor, 0.8);
    } else fx.feixe(o, fim, p.cor, (p.largura || 1.2) * 0.35, 0.3);
    if (p.roubo) for (const { e } of hits) for (let i = 0; i < 6; i++) fx.brilho(V(e.x, e.y + 1, e.z), p.cor, 1, { vel: o.clone().sub(V(e.x, e.y + 1, e.z)).multiplyScalar(2), vida: 0.5, tam: [0.4, 0.1] });
  },

  chuva(p, c) {
    acao(c.quem, 'conjurar', 0.7);
    const ctr = centro({ ...p, centro: p.centro || 'mira' }, c);
    const n = p.qtd || 8;
    for (let i = 0; i < n; i++) {
      agendar(0.15 + i * (p.intervalo || 0.12), () => {
        const a = Math.random() * PI * 2, d = Math.sqrt(Math.random()) * (p.raio || 6);
        const pt = V(ctr.x + Math.cos(a) * d, 0, ctr.z + Math.sin(a) * d); pt.y = chao(pt.x, pt.z);
        const r = p.explode || 2;
        if (p.forma === 'raio') { fx.raio(pt, p.cor); explodir(pt, r, p, c, [], true); return; }
        fx.aviso(pt, r, 0.7, c.time === 'jogador' ? p.cor : '#ff2a2a');
        const ini = pt.clone().add(V(-c.dirH.x * 6 + (Math.random() - 0.5) * 4, 24, -c.dirH.z * 6));
        const vel = pt.clone().sub(ini).normalize().multiplyScalar(36);
        lancarProjetil({ p: { ...p, explode: r, tam: p.tam || 1 }, c, pos: ini, vel, vida: 1.6, chuva: true });
      });
    }
  },

  investida(p, c) {
    const dur = (p.dist || 10) / (p.vel || 30);
    c.quem.investida = { dir: c.dirH.clone(), vel: p.vel || 30, resta: p.dist || 10, p, c, atingidos: new Set() };
    if (c.quem.animarAcao) c.quem.animarAcao(p.anim || 'investida', dur + 0.1);
    else acao(c.quem, p.anim || 'investida', dur + 0.15);
    c.quem.rot = Math.atan2(c.dirH.x, c.dirH.z);
  },

  teleporte(p, c) {
    const q = c.quem;
    let dest;
    if (p.paraAlvo && c.alvo) {
      const a = Math.random() * PI * 2;
      dest = V(c.alvo.x + Math.cos(a) * 3.5, 0, c.alvo.z + Math.sin(a) * 3.5);
    } else dest = centro({ centro: 'mira', alcance: p.alcance || 30 }, c);
    dest.y = chao(dest.x, dest.z);
    const ini = V(q.x, q.y + q.altura * 0.5, q.z);
    fx.esfera(ini, 0.5, 2.2, p.cor || '#ffffff', 0.35);
    fx.brilho(ini, p.cor || '#ffffff', 25, { espalhar: 0.6, espalharY: 1.5, velEsp: 3, vida: 0.5, tam: [0.4, 0.05] });
    if (p.cor && c.fonte !== 'chefe') fx.feixe(ini, dest.clone().setY(dest.y + q.altura * 0.5), p.cor, 0.25, 0.25);
    q.x = dest.x; q.z = dest.z; q.y = dest.y + 0.05; q.vy = 0;
    const fim = V(q.x, q.y + q.altura * 0.5, q.z);
    fx.esfera(fim, 0.5, (p.raio || 2) * 1.1, p.cor || '#ffffff', 0.4);
    if (p.dano) for (const e of noRaio(c.time, q.x, q.y + 1, q.z, p.raio || 3)) acertar(e, p, c);
  },

  pulo(p, c) {
    const q = c.quem;
    q.vy = p.forca || 20; q.noChao = false; q.nadando = false;
    q.puloPoder = { p, c };
    fx.anel(V(q.x, q.y, q.z), 0.4, 3, p.cor || '#ffffff', 0.4);
  },

  estado(p, c) {
    colocarEstado(c.quem, p.estado, p.dur || 5, { valor: p.valor, forcar: true });
    if (p.estado === 'intangivel') c.quem.corIntangivel = p.cor;
    acao(c.quem, 'conjurar', 0.6);
    fx.esfera(V(c.quem.x, c.quem.y + c.quem.altura * 0.5, c.quem.z), 0.4, 2.2, p.cor || '#ffffff', 0.4, 0.6);
    if (p.estado === 'voo') { c.quem.vy = 6; c.quem.noChao = false; }
  },

  invocar(p, c) { acao(c.quem, 'conjurar', 0.7); S.invocar?.(p, c); },

  puxar(p, c) {
    acao(c.quem, 'lancar', 0.5);
    const ctr = p.centro === 'mira' ? centro(p, c) : V(c.quem.x, c.quem.y, c.quem.z);
    for (const e of noRaio(c.time, ctr.x, ctr.y + 1, ctr.z, p.raio)) {
      const dx = ctr.x - e.x, dz = ctr.z - e.z, n = Math.hypot(dx, dz) || 1, k = e.resistEmpurrao ?? 1;
      e.kx += (dx / n) * (p.forca || 12) * k; e.kz += (dz / n) * (p.forca || 12) * k; e.ky = Math.max(e.ky, 3 * k);
      acertar(e, p, c, { semEmpurrao: true });
    }
    fx.anel(ctr, p.raio, 0.5, p.cor || '#ffffff', 0.5);
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * PI * 2, pt = V(ctr.x + Math.cos(a) * p.raio, ctr.y + 1, ctr.z + Math.sin(a) * p.raio);
      fx.brilho(pt, p.cor || '#ffffff', 1, { vel: [-Math.cos(a) * p.raio * 2, 0, -Math.sin(a) * p.raio * 2], vida: 0.5, tam: [0.4, 0.05] });
    }
  },

  trocar(p, c) {
    const q = c.quem, a = c.alvo;
    acao(q, 'lancar', 0.4);
    if (a && a.vivo && Math.hypot(a.x - q.x, a.z - q.z) <= (p.alcance || 40)) {
      const [x, y, z] = [q.x, q.y, q.z];
      q.x = a.x; q.y = a.y; q.z = a.z; a.x = x; a.y = y; a.z = z;
      for (const e of [q, a]) caixaRoom(V(e.x, e.y + e.altura * 0.5, e.z), p.cor || '#7fc4ff');
      acertar(a, p, c);
    } else TIPOS.teleporte({ alcance: p.alcance, cor: p.cor }, c);
  },

  transformar(p, c) { acao(c.quem, 'conjurar', 0.8); S.transformar?.(p, c); },

  provocar(p, c) {
    const q = c.quem;
    q.provocando = p.dur || 2;
    if (q.animarAcao) q.animarAcao('provocar', p.dur || 2); else acao(q, 'provocar', p.dur || 2);
    if (q.falas) S.falar?.(q, q.falas[(Math.random() * q.falas.length) | 0]);
  },
};

// ---------- Explosão em área ----------
function explodir(pos, raio, p, c, jaAtingidos = [], semFx = false) {
  for (const e of noRaio(c.time, pos.x, pos.y, pos.z, raio)) {
    if (jaAtingidos.includes(e)) continue;
    acertar(e, p, c, { dir: { x: e.x - pos.x, z: e.z - pos.z }, dano: (p.dano || 0) * 0.75 });
  }
  if (!semFx) fx.explosao(pos, raio, p.cor || '#ff8a1a');
}

// ---------- Projéteis ----------
function lancarProjetil({ p, c, pos, vel, vida, alvo, chuva }) {
  const malha = malhaProjetil(p.forma || 'bola', p.cor || '#ffffff', p.tam || 0.6, c);
  malha.position.copy(pos);
  S.cena.add(malha);
  projeteis.push({ p, c, pos: pos.clone(), vel, vida, t: 0, alvo, time: c.time, de: c.quem, malha, atingidos: new Set(), chuva, raio: p.raio || Math.max(0.45, (p.tam || 0.6) * 0.55) });
}

function fimProjetil(pr, i) {
  removerObj(pr.malha);
  projeteis.splice(i, 1);
}

const _d = V(), _ant = V(), _hit = V();
function atualizarProjeteis(dt) {
  for (let i = projeteis.length - 1; i >= 0; i--) {
    const pr = projeteis[i], p = pr.p;
    pr.t += dt;
    if (p.teleguiado && pr.alvo?.vivo) {
      const sp = pr.vel.length();
      _d.set(pr.alvo.x, pr.alvo.y + pr.alvo.altura * 0.55, pr.alvo.z).sub(pr.pos).normalize();
      pr.vel.normalize().lerp(_d, Math.min(1, p.teleguiado * dt)).normalize().multiplyScalar(sp);
    }
    if (p.gravidade) pr.vel.y -= p.gravidade * dt;
    _ant.copy(pr.pos);
    pr.pos.addScaledVector(pr.vel, dt);
    const m = pr.malha;
    m.position.copy(pr.pos);
    _d.copy(pr.pos).add(pr.vel); m.lookAt(_d);
    if (m.userData.gira) m.children[0].rotation.z += dt * m.userData.gira;
    rastro(pr, dt);
    // acertou alguém? (testa o trecho percorrido no quadro inteiro, para
    // um projétil rápido não "atravessar" o alvo quando o FPS está baixo)
    let acabou = false;
    const sx = pr.pos.x - _ant.x, sz = pr.pos.z - _ant.z, L2 = sx * sx + sz * sz;
    for (const e of S.entidades) {
      if (!atingivel(e, pr.time) || pr.atingidos.has(e)) continue;
      const u = L2 > 1e-8 ? Math.max(0, Math.min(1, ((e.x - _ant.x) * sx + (e.z - _ant.z) * sz) / L2)) : 1;
      _hit.lerpVectors(_ant, pr.pos, u);
      if (Math.hypot(e.x - _hit.x, e.z - _hit.z) > pr.raio + e.raio) continue;
      if (_hit.y < e.y - pr.raio || _hit.y > e.y + e.altura + pr.raio) continue;
      if (e.estados.reflexo && !pr.refletido) { // espelho: volta para quem atirou
        pr.refletido = true; pr.vel.negate(); pr.time = e.time; pr.c = { ...pr.c, quem: e, time: e.time };
        pr.alvo = pr.de; pr.de = e; pr.t = 0; pr.pos.copy(_hit);
        fx.texto(V(e.x, e.y + e.altura + 0.3, e.z), 'REFLETIDO!', '#e8f8ff', 0.85);
        break;
      }
      acertar(e, p, pr.c, { dir: pr.vel });
      pr.atingidos.add(e);
      fx.faiscas(_hit, p.cor || '#ffffff', 8, 4, 0.3);
      if (!p.atravessa) {
        if (p.explode) explodir(_hit.clone(), p.explode, p, pr.c, [e]);
        acabou = true; break;
      }
    }
    if (acabou) { fimProjetil(pr, i); continue; }
    const gy = alturaChao(pr.pos.x, pr.pos.z);
    if (pr.pos.y < Math.max(gy, -0.2) || pr.t > pr.vida) {
      if (p.explode && (pr.chuva || pr.pos.y < gy + 1.5 || pr.t > pr.vida)) explodir(pr.pos.clone().setY(Math.max(gy, -0.2) + 0.3), p.explode, p, pr.c, [...pr.atingidos]);
      else fx.faiscas(pr.pos, p.cor || '#ffffff', 6, 3, 0.25);
      if (pr.p.poca && pr.chuva) zonas.push({ p: { ...pr.p.poca, fx: 'lava', cor: pr.p.cor }, c: pr.c, pos: pr.pos.clone().setY(Math.max(gy, -0.2)), t: 0, tick: 0.25, dir: V(), visual: visualZona({ ...pr.p.poca, fx: 'lava', cor: pr.p.cor }, pr.pos) });
      fimProjetil(pr, i);
    }
  }
}

function rastro(pr, dt) {
  const f = pr.p.forma || 'bola', cor = pr.p.cor || '#ffffff', tam = pr.p.tam || 0.6;
  pr.acc = (pr.acc || 0) + dt * (f === 'bala' ? 0 : 60);
  while (pr.acc >= 1) {
    pr.acc -= 1;
    if (['bola', 'punho', 'lava', 'meteoro', 'garra', 'pata'].includes(f)) fx.brilho(pr.pos, cor, 1, { espalhar: tam * 0.3, vel: pr.vel.clone().multiplyScalar(-0.08), velEsp: 0.6, vida: 0.35, tam: [tam * 1.1, 0.05], cor2: f === 'meteoro' || f === 'lava' ? '#ff2a00' : cor, alfa: 0.8 });
    else if (['lanca', 'cristal', 'estrela', 'ban', 'onda'].includes(f)) { if (Math.random() < 0.5) fx.brilho(pr.pos, cor, 1, { espalhar: tam * 0.3, vida: 0.3, tam: [tam * 0.5, 0.02] }); }
  }
  if (f === 'meteoro' && Math.random() < 0.4) fx.fumaca(pr.pos, '#3a3030', 1, tam * 1.2, 0.8);
}

// ---------- Zonas (áreas que duram) ----------
function atualizarZonas(dt) {
  if (S.jog) S.jog.naRoom = false;
  for (let i = zonas.length - 1; i >= 0; i--) {
    const z = zonas[i], p = z.p, c = z.c;
    z.t += dt;
    if (z.t >= (p.dur || 5)) { z.visual?.fim(); zonas.splice(i, 1); continue; }
    if (p.mover) { z.pos.addScaledVector(z.dir, p.mover * dt); z.pos.y = chao(z.pos.x, z.pos.z); }
    const r = p.raio || 4;
    z.tick -= dt;
    const alvos = noRaio(c.time, z.pos.x, z.pos.y + 1, z.pos.z, r);
    if (z.tick <= 0) {
      z.tick = 0.5;
      for (const e of alvos) causarDano(e, (p.dps || 0) * 0.5 * c.mult, { de: c.quem, tipo: c.fonte === 'fruta' ? 'fruta' : 'poder', efeito: p.efeito, mult: c.mult, refletivel: false, semResistencia: p.semResistencia });
    }
    for (const e of S.entidades) {
      if (!atingivel(e, c.time)) continue;
      const dx = z.pos.x - e.x, dz = z.pos.z - e.z, d = Math.hypot(dx, dz);
      if (p.puxar && d < r * 1.4 && d > 0.8) { const k = (e.resistEmpurrao ?? 1) * p.puxar * dt; e.x += (dx / d) * k; e.z += (dz / d) * k; }
      if (p.prende && d < r + 0.8 && d > r - 0.7) { e.x = z.pos.x - (dx / d) * (r - 0.7); e.z = z.pos.z - (dz / d) * (r - 0.7); }
    }
    if (p.room && c.quem === S.jog && Math.hypot(S.jog.x - z.pos.x, S.jog.z - z.pos.z) < r) S.jog.naRoom = true;
    z.visual?.atualizar(dt, z.pos, z.t);
  }
}

// ---------- Atualização geral ----------
export function atualizarPoderes(dt) {
  for (let i = agenda.length - 1; i >= 0; i--) {
    const a = agenda[i];
    a.t -= dt;
    if (a.t <= 0) { agenda.splice(i, 1); try { a.f(); } catch (e) { console.error(e); } }
  }
  atualizarProjeteis(dt);
  atualizarZonas(dt);
}

export function limparPoderes() {
  for (const pr of projeteis) removerObj(pr.malha);
  for (const z of zonas) z.visual?.fim();
  projeteis.length = zonas.length = agenda.length = 0;
}

// ---------- Investida (avanço rápido) de qualquer entidade ----------
export function atualizarInvestida(e, dt) {
  const iv = e.investida;
  if (!iv) return false;
  const passo = Math.min(iv.resta, iv.vel * dt);
  let nx = e.x + iv.dir.x * passo, nz = e.z + iv.dir.z * passo;
  [nx, nz] = resolverColisao(nx, nz, e.raio * 0.8);
  const gy = alturaChao(nx, nz);
  if (gy - e.y > 1.3 && !e.voando) { e.investida = null; return false; } // bateu numa parede
  e.x = nx; e.z = nz; iv.resta -= passo;
  for (const t of noRaio(e.time, e.x, e.y + e.altura * 0.5, e.z, e.raio + 1.1)) {
    if (iv.atingidos.has(t)) continue;
    iv.atingidos.add(t);
    acertar(t, iv.p, iv.c, { dir: iv.dir });
    fx.faiscas(V(t.x, t.y + t.altura * 0.5, t.z), iv.p.cor || '#ffffff', 10, 6, 0.35);
  }
  const c = V(e.x, e.y + e.altura * 0.5, e.z), cor = iv.p.cor || '#ffffff';
  const tipo = iv.p.fx;
  if (tipo === 'luz' || tipo === 'eletrico' || tipo === 'neon') fx.brilho(c, cor, 3, { espalhar: e.raio, espalharY: 1.5, vida: 0.35, tam: [0.6, 0.05] });
  else if (Math.random() < 0.5) fx.fumaca(V(e.x, e.y + 0.2, e.z), '#b0a090', 1, 0.8, 0.6);
  if (tipo === 'eletrico' && Math.random() < 0.3) fx.feixe(c, c.clone().add(V((Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5) * 3)), cor, 0.06, 0.12);
  if (iv.resta <= 0.001) e.investida = null;
  return true;
}

// Ao cair de um pulo de poder (Gomu): dano em volta
export function aoAterrissar(e) {
  if (!e.puloPoder) return;
  const { p, c } = e.puloPoder;
  e.puloPoder = null;
  if (!p.dano) return;
  for (const t of noRaio(c.time, e.x, e.y + 1, e.z, p.raio || 5)) acertar(t, { ...p, empurrao: 12, elevar: 6 }, c, { dir: { x: t.x - e.x, z: t.z - e.z } });
  fx.anel(V(e.x, e.y, e.z), 0.5, p.raio || 5, p.cor || '#ffffff', 0.5);
  fx.fumaca(V(e.x, e.y + 0.3, e.z), '#b0a090', 10, 1.4, 0.9);
  fx.tremer(0.3, 0.25);
}

// ---------- Visuais ----------
function bracoEsticado(c, o, ponta, p) {
  const cor = c.quem.tomPele || p.cor || '#f1c27d';
  const g = new THREE.Group(); g.position.copy(o); g.lookAt(ponta);
  const mat = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.6 });
  const braco = new THREE.Mesh(GEO.tubo, mat); braco.scale.set(0.09, 0.09, 1);
  const punho = new THREE.Mesh(GEO.esfera, mat); punho.scale.set(0.16, 0.15, 0.18);
  g.add(braco, punho);
  const L = o.distanceTo(ponta);
  temporario(g, 0.32, (k) => {
    const e = k < 0.3 ? k / 0.3 : k < 0.45 ? 1 : 1 - (k - 0.45) / 0.55;
    braco.scale.z = Math.max(0.01, L * e); punho.position.z = L * e;
  });
}

function caixaRoom(pos, cor) {
  const m = new THREE.Mesh(GEO.caixa, matFx(cor, 0.5, true, THREE.DoubleSide)); m.material.wireframe = true;
  m.position.copy(pos); m.scale.setScalar(2.2);
  temporario(m, 0.5, (k) => { m.rotation.y = k * 3; m.scale.setScalar(2.2 * (1 - k * 0.6)); m.material.opacity = 0.6 * (1 - k); });
}

function holofote(pos, r, dur, cor = '#fff6a0') {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, 22, 24, 1, true).translate(0, -11, 0), matFx(cor, 0.18, true, THREE.DoubleSide));
  m.position.set(pos.x, pos.y + 22, pos.z);
  temporario(m, dur, (k) => { m.material.opacity = 0.12 + 0.25 * k; });
}

function fxArea(nome, pos, raio, cor, c, alvos) {
  const p1 = pos.clone().setY(pos.y + 1);
  switch (nome) {
    case 'explosao': fx.explosao(p1, raio, cor); break;
    case 'raio': fx.raio(pos, cor); fx.anel(pos, 0.5, raio, cor, 0.4); break;
    case 'eletrico':
      fx.anel(pos, 0.5, raio, cor, 0.45); fx.esfera(p1, 0.5, raio * 0.6, cor, 0.3, 0.5);
      for (let i = 0; i < 8; i++) { const a = Math.random() * PI * 2; fx.feixe(p1, p1.clone().add(V(Math.cos(a) * raio, (Math.random() - 0.3) * 2, Math.sin(a) * raio)), cor, 0.08, 0.2); }
      fx.faiscas(p1, cor, 30, 10); break;
    case 'gelo': fx.anel(pos, 0.5, raio, cor, 0.6); fx.espinhos(pos, raio, '#bff0ff', 14, 1.8); fx.brilho(p1, '#ffffff', 30, { espalhar: raio * 0.6, velEsp: 2, vida: 0.8, tam: [0.4, 0.05] }); break;
    case 'sombra': fx.anel(pos, 0.5, raio, '#5a3a8a', 0.6); fx.espinhos(pos, raio * 0.85, '#1a0f2a', 16, 2.6); break;
    case 'espinhos': fx.espinhos(pos, raio, cor, 9, 2.4); break;
    case 'bracos': fx.bracos(pos, raio, cor); break;
    case 'maoGigante': fx.anel(pos, 0.5, raio * 1.4, '#ffffff', 0.5); fx.fumaca(p1, '#b0a090', 14, 2, 1); fx.tremer(0.35, 0.3); break;
    case 'gravidade': fx.pilar(pos, raio, 16, cor, 0.6, 0.45); fx.anel(pos, raio * 0.3, raio * 1.2, cor, 0.5); fx.fumaca(p1, '#6a5a8a', 10, 1.5, 0.8); fx.tremer(0.25, 0.25); break;
    case 'areia': fx.anel(pos, 0.5, raio, cor, 0.6); for (let i = 0; i < 30; i++) { const a = Math.random() * PI * 2, d = Math.random() * raio; fx.fumaca(V(pos.x + Math.cos(a) * d, pos.y + 0.5, pos.z + Math.sin(a) * d), cor, 1, 1.4, 1, { vel: [-Math.sin(a) * 6, 1.5, Math.cos(a) * 6] }); } break;
    case 'alma':
      fx.anel(pos, raio, 0.5, cor, 0.6);
      for (const e of alvos) for (let i = 0; i < 8; i++) fx.brilho(V(e.x, e.y + 1, e.z), cor, 1, { vel: [(c.quem.x - e.x) * 1.6, 1, (c.quem.z - e.z) * 1.6], vida: 0.6, tam: [0.4, 0.1] });
      break;
    case 'terremoto':
      for (let i = 0; i < 3; i++) agendar(i * 0.15, () => fx.anel(pos, 0.5, raio * (0.6 + i * 0.25), '#ffffff', 0.6));
      fx.esfera(p1, 1, raio * 0.4, '#ffffff', 0.3, 0.5); fx.fumaca(p1, '#a09080', 25, 2.5, 1.4); fx.tremer(0.9, 0.9); break;
    case 'escuridao': fx.esfera(p1, 1, raio, '#14041f', 0.6, 0.75, false); fx.faiscas(p1, '#8a2be2', 40, 8); break;
    case 'holofote': fx.explosao(p1, raio, cor); fx.estrelas(p1, '#fff6a0', 12); break;
    case 'grasnado':
      for (let i = 0; i < 3; i++) agendar(i * 0.12, () => fx.anel(pos, 1, raio * (0.7 + i * 0.2), cor, 0.5));
      fx.texto(V(pos.x, pos.y + 6, pos.z), 'QUÁÁÁ!', '#ffe14d', 2.2); fx.tremer(0.3, 0.3); break;
    default: // onda
      fx.anel(pos, 0.5, raio, cor, 0.5); fx.anel(pos, 0.3, raio * 0.7, '#ffffff', 0.4);
      fx.fumaca(p1, '#b0a090', 6, 1.2, 0.8);
  }
}

function visualZona(p, pos) {
  const r = p.raio || 4, cor = p.cor || '#ffffff', g = new THREE.Group();
  g.position.copy(pos);
  let particulas = null;
  switch (p.fx) {
    case 'room': {
      const s = new THREE.Mesh(GEO.esfera, matFx(cor, 0.12, true, THREE.DoubleSide)); s.scale.setScalar(r);
      const w = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), matFx(cor, 0.25, true)); w.material.wireframe = true;
      g.add(s, w); break;
    }
    case 'gaiola': {
      const pts = [];
      for (let i = 0; i < 40; i++) { const a = (i / 40) * PI * 2; pts.push(Math.cos(a) * r, 0, Math.sin(a) * r, Math.cos(a) * r * 0.25, 10, Math.sin(a) * r * 0.25); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      g.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: cor, transparent: true, opacity: 0.8 }))); break;
    }
    case 'muros': {
      const mat = matFx(cor, 0.3, true, THREE.DoubleSide);
      for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(GEO.caixa, mat); const a = (i * PI) / 2; m.position.set(Math.cos(a) * r, 1.5, Math.sin(a) * r); m.scale.set(0.15, 3, r * 2); m.rotation.y = -a; g.add(m); }
      break;
    }
    case 'lava': case 'poca': {
      const d = new THREE.Mesh(GEO.disco, new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.85 })); d.scale.setScalar(r); d.position.y = 0.08; g.add(d);
      const d2 = new THREE.Mesh(GEO.disco, matFx('#ffd060', 0.5)); d2.scale.setScalar(r * 0.6); d2.position.y = 0.1; g.add(d2);
      break;
    }
    case 'buraco': {
      const d = new THREE.Mesh(GEO.disco, new THREE.MeshBasicMaterial({ color: '#000000' })); d.scale.setScalar(r * 0.35); d.position.y = 1.2; d.rotation.x = 0; g.add(d);
      const s = new THREE.Mesh(GEO.esfera, new THREE.MeshBasicMaterial({ color: '#000000' })); s.scale.setScalar(r * 0.22); s.position.y = 1.5; g.add(s);
      const a = new THREE.Mesh(GEO.anel, matFx(cor, 0.8, true, THREE.DoubleSide)); a.scale.setScalar(r * 0.5); a.position.y = 1.5; g.add(a);
      break;
    }
    case 'gravidade': {
      const m = new THREE.Mesh(GEO.cilindro, matFx(cor, 0.2, true, THREE.DoubleSide)); m.scale.set(r, 12, r); g.add(m);
      break;
    }
    case 'tornado': {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.3, 9, 20, 4, true).translate(0, 4.5, 0), matFx(cor, 0.22, false, THREE.DoubleSide)); g.add(m);
      break;
    }
    case 'pedacos': {
      const mat = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.7 });
      for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(GEO.esfera, mat); m.scale.set(0.18, 0.18, 0.35); m.userData.a = (i / 10) * PI * 2; m.userData.h = 0.5 + (i % 3) * 0.6; g.add(m); }
      break;
    }
    default: {
      const d = new THREE.Mesh(GEO.disco, matFx(cor, 0.25, true, THREE.DoubleSide)); d.scale.setScalar(r); d.position.y = 0.1; g.add(d);
    }
  }
  const borda = new THREE.Mesh(GEO.anel, matFx(cor, 0.5, true, THREE.DoubleSide)); borda.scale.setScalar(r); borda.position.y = 0.12; g.add(borda);
  S.cena.add(g);
  const _p = V();
  return {
    atualizar(dt, pos, t) {
      g.position.copy(pos);
      g.rotation.y += dt * (p.fx === 'tornado' ? 6 : p.fx === 'buraco' ? 3 : 0.4);
      const chance = (n) => Math.random() < n * dt;
      if (p.fx === 'pedacos') g.children.forEach((m, i) => { if (m.userData.a === undefined) return; const a = m.userData.a + t * 5; m.position.set(Math.cos(a) * r * 0.7, m.userData.h, Math.sin(a) * r * 0.7); m.lookAt(0, m.userData.h, 0); });
      if (p.fx === 'nuvem' && chance(30)) { const a = Math.random() * PI * 2, d = Math.random() * r; fx.fumaca(_p.set(pos.x + Math.cos(a) * d, pos.y + 0.6, pos.z + Math.sin(a) * d), cor, 1, 2.2, 1.6, { vel: [0, 0.3, 0] }); }
      if ((p.fx === 'lava' || p.fx === 'poca') && chance(10)) { fx.brilho(_p.set(pos.x + (Math.random() - 0.5) * r * 1.4, pos.y + 0.2, pos.z + (Math.random() - 0.5) * r * 1.4), '#ffb040', 1, { vel: [0, 2, 0], vida: 0.6, tam: [0.5, 0.1], cor2: '#ff2a00' }); if (Math.random() < 0.3) fx.fumaca(_p, '#3a3030', 1, 1.2, 1.2); }
      if (p.fx === 'tornado' && chance(40)) { const a = Math.random() * PI * 2, h = Math.random() * 8; fx.fumaca(_p.set(pos.x + Math.cos(a) * (r * 0.3 + h * 0.08), pos.y + h, pos.z + Math.sin(a) * (r * 0.3 + h * 0.08)), cor, 1, 1, 0.6, { vel: [-Math.sin(a) * 8, 2, Math.cos(a) * 8] }); }
      if (p.fx === 'buraco' && chance(50)) { const a = Math.random() * PI * 2; fx.brilho(_p.set(pos.x + Math.cos(a) * r, pos.y + 1.5, pos.z + Math.sin(a) * r), cor, 1, { vel: [-Math.cos(a) * r * 1.5, 0, -Math.sin(a) * r * 1.5], vida: 0.6, tam: [0.4, 0.02] }); }
      if (p.fx === 'gravidade' && chance(20)) fx.brilho(_p.set(pos.x + (Math.random() - 0.5) * r * 1.6, pos.y + 8, pos.z + (Math.random() - 0.5) * r * 1.6), cor, 1, { vel: [0, -14, 0], vida: 0.5, tam: [0.3, 0.1] });
      if (p.fx === 'bracos' && chance(1.6)) fx.bracos(pos, r, cor, 4);
      if (p.fx === 'room') g.children[1].rotation.y -= dt * 0.6;
    },
    fim() {
      if (p.fx === 'room' || p.fx === 'gaiola' || p.fx === 'muros') fx.esfera(V(pos.x, pos.y + 1, pos.z), r * 0.9, r * 1.05, cor, 0.3, 0.3);
      removerObj(g);
    },
  };
}

// ---------- Modelos dos projéteis ----------
const _texSprite = {};
function spriteTexto(txt, cor, escala) {
  const k = txt + cor;
  if (!_texSprite[k]) {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
    const x = cv.getContext('2d');
    x.font = `900 ${txt.length > 2 ? 78 : 104}px 'Trebuchet MS', sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 12; x.strokeStyle = '#1a0505'; x.strokeText(txt, 128, 68);
    x.fillStyle = cor; x.fillText(txt, 128, 68);
    _texSprite[k] = new THREE.CanvasTexture(cv); _texSprite[k].colorSpace = THREE.SRGBColorSpace; _texSprite[k].userData.compartilhada = true;
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: _texSprite[k], transparent: true, depthWrite: false }));
  s.scale.set(escala * 2, escala, 1);
  return s;
}
function malhaProjetil(forma, cor, tam, c) {
  const g = new THREE.Group();
  const std = (cc, emi = 0.5, o = {}) => new THREE.MeshStandardMaterial({ color: cc, emissive: cc, emissiveIntensity: emi, roughness: 0.4, ...o });
  const add = (geo, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => { const mm = new THREE.Mesh(geo, m); mm.position.set(x, y, z); mm.scale.set(sx, sy, sz); g.add(mm); return mm; };
  switch (forma) {
    case 'lanca': add(new THREE.ConeGeometry(0.16, 1.6, 6).rotateX(PI / 2), std(cor, 0.6, { transparent: true, opacity: 0.9 }), 0, 0, 0, tam, tam, tam); break;
    case 'cristal': add(new THREE.OctahedronGeometry(0.3), std(cor, 0.8), 0, 0, 0, tam, tam, tam * 1.6); g.userData.gira = 8; break;
    case 'mao': { const m = std(c.quem.tomPele || cor, 0.05); add(GEO.caixa, m, 0, 0, 0, 0.22 * tam * 2, 0.08 * tam * 2, 0.22 * tam * 2); for (let i = 0; i < 4; i++) add(GEO.caixa, m, (i - 1.5) * 0.055 * tam * 2, 0, 0.18 * tam * 2, 0.04 * tam * 2, 0.05 * tam * 2, 0.14 * tam * 2); break; }
    case 'pedaco': { const m = std(c.quem.tomPele || cor, 0.05); add(GEO.esfera, m, 0, 0, 0, 0.14 * tam * 2, 0.14 * tam * 2, 0.32 * tam * 2); g.userData.gira = 10; break; }
    case 'biscoito': { add(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 16).rotateX(PI / 2), std(cor, 0.1), 0, 0, 0, tam * 1.6, tam * 1.6, tam * 1.6); g.userData.gira = 14; break; }
    case 'fio': add(GEO.tubo, std('#ffffff', 0.9), 0, 0, -0.8, 0.03, 0.03, 1.6); break;
    case 'pata': {
      const m = new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: 0.4, transparent: true, opacity: 0.75, roughness: 0.3 });
      add(GEO.esfera, m, 0, -0.1 * tam, 0, 0.45 * tam, 0.4 * tam, 0.12 * tam);
      for (let i = 0; i < 4; i++) add(GEO.esfera, m, (i - 1.5) * 0.22 * tam, 0.32 * tam - Math.abs(i - 1.5) * 0.06 * tam, 0, 0.12 * tam, 0.13 * tam, 0.08 * tam);
      break;
    }
    case 'sucata': { const m = new THREE.MeshStandardMaterial({ color: cor, metalness: 0.8, roughness: 0.35 }); add(Math.random() < 0.5 ? GEO.caixa : new THREE.CylinderGeometry(0.3, 0.3, 1, 8), m, 0, 0, 0, 0.5 * tam * 2, 0.3 * tam * 2, 0.7 * tam * 2); g.userData.gira = 9; break; }
    case 'garra': { const m = std(cor, 1.2, { transparent: true, opacity: 0.85 }); for (let i = -1; i <= 1; i++) { const cc = add(new THREE.ConeGeometry(0.08, 0.9, 5).rotateX(PI / 2), m, i * 0.28 * tam, 0, 0, tam, tam, tam); cc.rotation.y = -i * 0.15; } break; }
    case 'onda': { const m = matFx(cor, 0.55, true, THREE.DoubleSide); const a = add(new THREE.RingGeometry(0.75, 1, 32, 1, 0, PI), m); a.scale.setScalar(tam); a.rotation.z = 0; break; }
    case 'meteoro': { add(new THREE.DodecahedronGeometry(0.5, 0), new THREE.MeshStandardMaterial({ color: '#4a3020', emissive: '#ff4a00', emissiveIntensity: 0.6, roughness: 0.9 }), 0, 0, 0, tam, tam, tam); g.userData.gira = 3; break; }
    case 'lava': add(GEO.esfera, std(cor, 1.4), 0, 0, 0, 0.35 * tam, 0.35 * tam, 0.45 * tam); break;
    case 'punho': add(GEO.esfera, matFx(cor, 0.85), 0, 0, 0, 0.42 * tam, 0.38 * tam, 0.5 * tam); add(GEO.esfera, matFx('#fff6d0', 0.9), 0, 0, 0.1 * tam, 0.22 * tam, 0.2 * tam, 0.26 * tam); break;
    case 'ban': g.add(spriteTexto('BAN', cor, 0.9)); break;
    case 'nota': g.add(spriteTexto('♪', cor, 1.2 * tam)); break;
    case 'coracao': g.add(spriteTexto('❤', cor, 1.2 * tam)); break;
    case 'estrela': g.add(spriteTexto('★', cor, 1.3 * tam)); break;
    case 'bala': add(GEO.esfera, new THREE.MeshBasicMaterial({ color: '#2a2a2a' }), 0, 0, 0, 0.07, 0.07, 0.07); add(GEO.tubo, matFx(cor, 0.7), 0, 0, -1.2, 0.03, 0.03, 1.2); break;
    default: // bola de energia
      add(GEO.esfera, matFx(cor, 0.85), 0, 0, 0, 0.5 * tam, 0.5 * tam, 0.5 * tam);
      add(GEO.esfera, matFx('#ffffff', 0.9), 0, 0, 0, 0.25 * tam, 0.25 * tam, 0.25 * tam);
  }
  return g;
}
