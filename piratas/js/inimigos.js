// ============================================================
// Inimigos (bots): inimigos comuns de cada ilha, piratas e
// marinheiros, chefes, navios inimigos no mar e os aliados
// invocados pelos poderes (soldados de biscoito, zumbis, nuvens).
// As ilhas só "acordam" quando o jogador chega perto (desempenho).
// ============================================================
import * as THREE from 'three';
import { S, emitir, ganharBerries, ganharXP, conquistar, salvar, aparenciaEfetiva } from './nucleo.js';
import { construirPersonagem, descartar } from './personagem.js';
import { criarPato, criarCavalo, criarSoldadoBiscoito, criarNuvemViva, criarSolVivo, criarBandeira } from './modelos.js';
import { animar, giroAcao } from './animacao.js';
import { carregarTurma, turmaPronta, temTurma, construirTurma } from './turma.js';
import { SKINS } from '../config/skins.js';
import { equiparModelo, orientarArmas } from './combate/armas.js';
import { ARMAS } from '../config/armas.js';
import { registrar, desregistrar, causarDano, podeMover, podeAtacar, travado, fatorVel, atualizarEstados, atualizarVisualEstados, maisProximo, limparAuras, encerrarEstados } from './combate/combate.js';
import { usarPoder, atualizarInvestida, acao, agendar } from './combate/poderes.js';
import { fx, removerObj } from './combate/efeitos.js';
import { INIMIGOS_TEMA, PIRATA, MARINHEIRO, POR_ILHA, CHEFES } from '../config/inimigos.js';
import { INIMIGO, CHEFE, NAVIO } from '../config/progressao.js';
import { APARENCIA_PADRAO } from '../config/personagem.js';
import { ilhas, alturaChao, alturaTerreno, resolverColisao, zonaSegura, MUNDO } from './mundo/terreno.js';
import { waveY } from './mundo/mar.js';
import { etiqueta } from './mundo/construtor.js';
import { Barco, modelosProntos } from './mundo/barco.js';
import { rng } from './mundo/lote.js';

const PI = Math.PI;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const fmt = (n) => Math.round(n).toLocaleString('pt-BR');

const ilhasEstado = new Map();
const fila = [];          // inimigos esperando para serem montados (1 por quadro)
const aliados = [];
const navios = [];
export const listaNavios = navios;

// ---------- Barra de vida e nome (sprites sobre a cabeça) ----------
function criarPlaca(nome, cor = '#ffffff', larg = 1.3) {
  const g = new THREE.Group();
  const rot = etiqueta(nome, cor); rot.scale.multiplyScalar(0.62); rot.position.y = 0.3; g.add(rot);
  const fundo = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#000000', transparent: true, opacity: 0.55, depthWrite: false }));
  fundo.scale.set(larg + 0.08, 0.17, 1);
  const cheio = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#e53935', depthWrite: false }));
  cheio.scale.set(larg, 0.1, 1);
  g.add(fundo, cheio);
  S.cena.add(g);
  return {
    g, rot,
    vida(f) { f = Math.max(0.001, Math.min(1, f)); cheio.scale.x = larg * f; cheio.center.x = 0.5 / f; },
  };
}

// cor de alerta ao levar dano
function coletarMats(grupo) {
  const out = [];
  grupo.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    for (const m of [].concat(o.material)) if (m.emissive && !out.some((x) => x.m === m)) out.push({ m, e: m.emissive.clone() });
  });
  return out;
}
function piscar(e, on) {
  if (!e.mats) return;
  for (const { m, e: c } of e.mats) { if (on) m.emissive.set('#ff3030').multiplyScalar(0.55); else m.emissive.copy(c); }
}

// ---------- Pontos de nascimento numa ilha ----------
function pontosNaIlha(il, n, semente) {
  const R = rng(semente), out = [];
  for (let tent = 0; out.length < n && tent < 400; tent++) {
    const a = R() * PI * 2, d = il.raio * (0.22 + R() * 0.5);
    const x = il.x + Math.cos(a) * d, z = il.z + Math.sin(a) * d;
    if (alturaChao(x, z) < 1) continue;
    const [cx, cz] = resolverColisao(x, z, 1.2);
    if (Math.hypot(cx - x, cz - z) > 0.05) continue;
    if (out.some((p) => Math.hypot(p.x - x, p.z - z) < 7)) continue;
    out.push({ x, z });
  }
  return out;
}

// ---------- Ilhas: montagem preguiçosa ----------
function prepararIlha(il) {
  const est = { il, inimigos: [], chefe: null, ativa: false };
  ilhasEstado.set(il.id, est);
  const tipos = INIMIGOS_TEMA[il.tema] || [];
  const pts = pontosNaIlha(il, POR_ILHA.tema + POR_ILHA.piratas, il.nivel * 131 + 7);
  pts.forEach((p, i) => {
    let def;
    if (i < POR_ILHA.tema && tipos.length) def = tipos[i % tipos.length];
    else def = il.nivel % 2 ? PIRATA : MARINHEIRO; // ilhas alternam piratas e marinheiros
    fila.push(() => est.inimigos.push(acordar(est, criarInimigo(def, il, p))));
  });
  const defChefe = CHEFES[il.chefe];
  if (defChefe) {
    // o chefe é um personagem da turma: espera os modelos carregarem (se falhar, usa o visual de reserva)
    const montar = () => { if (ilhasEstado.get(il.id) === est) fila.push(() => { est.chefe = acordar(est, criarChefe(defChefe, il)); est.inimigos.push(est.chefe); }); };
    if (defChefe.turma && !turmaPronta()) carregarTurma().then(montar, montar); else montar();
  }
  return est;
}
// quem nasce depois que a ilha já dormiu (ou acordou) segue o estado dela
function acordar(est, e) {
  e.inativo = !est.ativa;
  e.grupo.visible = est.ativa; e.placa.g.visible = est.ativa;
  return e;
}

function aparencia(ap) { return { ...APARENCIA_PADRAO, ...ap }; }

// ---------- Inimigo comum ----------
function criarInimigo(def, il, casa) {
  const L = il.nivel;
  const char = construirPersonagem(aparencia(def.ap));
  S.cena.add(char.grupo);
  const armaCfg = def.arma ? ARMAS.find((a) => a.id === def.arma) : null;
  if (armaCfg) equiparModelo(char, armaCfg);
  const e = registrar({
    tipo: 'inimigo', time: 'inimigo', nome: def.nome, def, il, nivel: L,
    x: casa.x, y: alturaChao(casa.x, casa.z), z: casa.z, vy: 0, rot: Math.random() * PI * 2,
    raio: 0.45, altura: 1.8, vidaMax: INIMIGO.vida(L), danoBase: INIMIGO.dano(L),
    casa, estadoIA: 'patrulha', tPensar: 0, recarga: 1 + Math.random(), alvo: null,
    char, grupo: char.grupo, st: { modo: 'chao', vel: 0, fase: Math.random() * 6, arma: armaCfg },
    tomPele: def.ap.tomPele, armaCfg,
  });
  e.vida = e.vidaMax;
  e.placa = criarPlaca(`${def.nome} · Nv.${L}`);
  e.mats = coletarMats(char.grupo);
  e.aoDano = (d, info) => aoDanoInimigo(e, d, info);
  e.aoMorrer = (info) => aoMorrerInimigo(e, info);
  e.ativo = true;
  return e;
}

function aoDanoInimigo(e, d, info) {
  e.tPisca = 0.12; piscar(e, true);
  if (info.de && info.de.time !== e.time && info.de.vivo && info.de.tipo !== 'navio') e.alvo = info.de;
  if (e.chefe && !e.metade && e.vida < e.vidaMax / 2) { e.metade = true; S.falar?.(e, 'Agora é sério!'); }
}

function recompensa(e, berries, xp) {
  ganharBerries(berries); ganharXP(xp);
  fx.texto(V(e.x, e.y + e.altura + 0.9, e.z), `+฿${fmt(berries)}  +${fmt(xp)} XP`, '#ffd24a', 1.05);
}

function aoMorrerInimigo(e, info) {
  e.tMorto = 0; e.estadoIA = 'morto'; e.investida = null; e.acao = null;
  piscar(e, false);
  e.placa.g.visible = false;
  const doJogador = !info.de || info.de.time === 'jogador';
  if (!doJogador) return;
  const sv = S.save;
  if (e.chefe) {
    recompensa(e, CHEFE.berries(e.nivel), CHEFE.xp(e.nivel));
    fx.explosao(V(e.x, e.y + e.altura * 0.5, e.z), 6, '#ffd24a');
    emitir('chefeDerrotado', e);
    conquistar('chefe_' + e.def.id);
    if (!sv.estat.chefes.includes(e.def.id)) { sv.estat.chefes.push(e.def.id); salvar(); }
    // ganha a skin do chefe (com o especial no Q e a ULT no R)
    const idSkin = Object.keys(SKINS).find((k) => SKINS[k].chefe === e.def.id);
    if (idSkin && !sv.itens.skins.includes(idSkin)) {
      sv.itens.skins.push(idSkin); salvar();
      emitir('skinNova', SKINS[idSkin]);
    }
    if (sv.estat.chefes.length >= Object.keys(CHEFES).length) conquistar('rei');
  } else {
    recompensa(e, INIMIGO.berries(e.nivel), INIMIGO.xp(e.nivel));
    sv.estat.inimigos++;
    conquistar('vitoria');
    if (sv.estat.inimigos >= 100) conquistar('cacador');
    if (sv.estat.inimigos >= 500) conquistar('lenda');
    salvar();
  }
}

function renascer(e) {
  encerrarEstados(e);
  Object.assign(e, { x: e.casa.x, z: e.casa.z, y: alturaChao(e.casa.x, e.casa.z), vy: 0, kx: 0, ky: 0, kz: 0, vida: e.vidaMax, vivo: true, estadoIA: 'patrulha', alvo: null, metade: false, adapta: 0, clipes: 0, queda: null, investida: null, provocando: 0 });
  if (e.alturaBase) e.altura = e.alturaBase;
  if (e.recargas) e.recargas = {};
  e.grupo.visible = true; e.grupo.rotation.set(0, e.rot, 0); e.grupo.position.y = e.y;
  e.placa.g.visible = true;
  fx.fumaca(V(e.x, e.y + 1, e.z), '#d8d8d8', 10, 1.4, 0.8);
}

// ---------- Chefe ----------
function criarChefe(def, il) {
  const L = il.nivel;
  const casa = { x: il.x, z: il.z };
  let char = null, grupo, extra = {};
  const turma = def.turma && temTurma(def.turma);
  const esc = (turma ? def.escala : def.escalaReserva || def.escala) || 1.3;
  if (turma) { // modelo 3D de verdade do personagem (Super Treta BR)
    char = construirTurma(def.turma); grupo = char.grupo;
    extra = { alturaBase: char.altura * esc, raioBase: 0.45 * esc };
  } else if (def.modelo === 'pato') {
    grupo = new THREE.Group(); const pato = criarPato(); grupo.add(pato);
    extra = { pato, alturaBase: 1.05 * esc, raioBase: 0.5 * esc };
  } else if (def.modelo === 'cavalo') {
    grupo = new THREE.Group(); const cav = criarCavalo({ cor: '#f2efe8', crina: '#e8c35a', sela: false, coroa: true }); grupo.add(cav.grupo);
    extra = { cavalo: cav, alturaBase: 2.2 * esc, raioBase: 0.7 * esc };
  } else {
    char = construirPersonagem(aparencia(def.ap || {})); grupo = char.grupo;
    extra = { alturaBase: 1.8 * esc, raioBase: 0.45 * esc };
  }
  grupo.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  grupo.scale.setScalar(esc);
  S.cena.add(grupo);
  const e = registrar({
    tipo: 'chefe', chefe: true, time: 'inimigo', nome: il.chefe, def, il, nivel: L,
    x: casa.x, y: alturaChao(casa.x, casa.z), z: casa.z, vy: 0, rot: 0,
    raio: extra.raioBase, altura: extra.alturaBase, vidaMax: CHEFE.vida(L), danoBase: CHEFE.dano(L),
    casa, estadoIA: 'patrulha', tPensar: 0, recarga: 2, tAtaque: 2, recargas: {}, alvo: null,
    char, grupo, escala: esc, st: { modo: 'chao', vel: 0, fase: 0 },
    resistControle: 0.4, resistEmpurrao: 0.2, falas: def.falas, voa: def.voa, tomPele: def.ap?.tomPele,
    ...extra,
  });
  e.vida = e.vidaMax;
  e.placa = criarPlaca(`👑 ${il.chefe} · Nv.${L}`, '#ffb3b3', 2.2);
  e.mats = coletarMats(grupo);
  e.aoDano = (d, info) => aoDanoInimigo(e, d, info);
  e.aoMorrer = (info) => aoMorrerInimigo(e, info);
  if (!char) e.animarAcao = (tipo, dur) => { e.acaoEsp = { tipo, t: 0, dur }; };
  return e;
}

// ---------- Atualização ----------
export function atualizarInimigos(dt) {
  const j = S.jog;
  // monta 1 inimigo da fila por quadro (evita travadas)
  if (fila.length) fila.shift()();
  for (const il of ilhas) {
    if (il.id === 'cidade') continue;
    const d = Math.hypot(j.x - il.x, j.z - il.z);
    let est = ilhasEstado.get(il.id);
    const perto = d < il.raio + 150;
    if (perto && !est) est = prepararIlha(il);
    if (!est) continue;
    if (perto !== est.ativa) {
      est.ativa = perto;
      for (const e of est.inimigos) { e.inativo = !perto; e.grupo.visible = perto && (e.vivo || e.tMorto < 3); e.placa.g.visible = perto && e.vivo; }
      if (perto && !S.save.estat.ilhas.includes(il.id)) { S.save.estat.ilhas.push(il.id); salvar(); if (S.save.estat.ilhas.length >= 8) conquistar('navegador'); }
    }
    if (est.ativa) for (const e of est.inimigos) atualizarInimigo(e, dt);
  }
  S.chefeHud = null;
  for (const est of ilhasEstado.values()) {
    const c = est.chefe;
    if (est.ativa && c && c.vivo && (c.alvo === j || Math.hypot(j.x - c.casa.x, j.z - c.casa.z) < 45)) S.chefeHud = c;
  }
  for (let i = aliados.length - 1; i >= 0; i--) atualizarAliado(aliados[i], dt, i);
  atualizarNavios(dt);
}

function escolherAlvo(e, alcance) {
  let m = null, md = alcance;
  for (const t of S.entidades) {
    if (t.time === e.time || !t.vivo || t.inativo || t.tipo === 'navio') continue;
    if (t.tipo === 'jogador' && zonaSegura(t.x, t.z)) continue;
    const d = dist(e, t);
    if (d < md && Math.hypot(t.x - e.casa.x, t.z - e.casa.z) < (e.chefe ? 55 : 38)) { md = d; m = t; }
  }
  return m;
}

const ESTILOS = {
  soco: { alcance: 2.0, recarga: 1.3 },
  espada: { alcance: 2.5, recarga: 1.45 },
  tiro: { alcance: 24, recarga: 2.4 },
  arremesso: { alcance: 17, recarga: 2.2 },
};

function mirarEm(e, alvo) {
  const pos = V(alvo.x, alvo.y + alvo.altura * 0.55, alvo.z);
  return { pos, dir: pos.clone().sub(V(e.x, e.y + e.altura * 0.62, e.z)).normalize(), alvo };
}

function atacarComum(e, alvo) {
  const def = e.def, est = ESTILOS[def.estilo] || ESTILOS.soco;
  e.recarga = est.recarga * (0.85 + Math.random() * 0.3);
  e.rot = Math.atan2(alvo.x - e.x, alvo.z - e.z);
  if (def.estilo === 'tiro' || def.estilo === 'arremesso') {
    const pj = def.projetil || {};
    const p = { tipo: 'projetil', forma: pj.forma || 'bola', cor: pj.cor || '#ffffff', tam: pj.tam || 0.4, vel: def.estilo === 'tiro' ? 42 : 24, dano: def.estilo === 'tiro' ? 0.95 : 0.8, alcance: est.alcance + 6, anim: def.estilo === 'tiro' ? 'tiro' : 'lancar' };
    agendar(def.estilo === 'tiro' ? 0.35 : 0.1, () => { if (e.vivo && podeAtacar(e)) usarPoder(p, e, mirarEm(e, alvo), 'inimigo'); });
    if (def.estilo === 'tiro') acao(e, 'tiro', 0.8);
    return;
  }
  const espada = def.estilo === 'espada';
  e.ladoSoco = e.ladoSoco === 'E' ? 'D' : 'E';
  acao(e, espada ? 'espada' : 'soco', espada ? 0.55 : 0.4, { lado: espada ? 'E' : e.ladoSoco, variante: (Math.random() * 2) | 0 });
  agendar(espada ? 0.22 : 0.16, () => {
    if (!e.vivo || !podeAtacar(e) || !alvo.vivo) return;
    if (dist(e, alvo) < est.alcance + 0.8 && Math.abs(alvo.y - e.y) < 2.5) {
      causarDano(alvo, e.danoBase, { de: e, tipo: espada ? 'espada' : 'soco', empurrao: 4 });
      if (espada) fx.corte(V(e.x, e.y + 1.1, e.z).addScaledVector(V(Math.sin(e.rot), 0, Math.cos(e.rot)), 1.1), e.rot, 1.8, '#ffffff', 1.1);
    }
  });
}

function atacarChefe(e, alvo, d) {
  const es = e.estados, ultOk = e.vida <= e.vidaMax * 0.75; // a ULT só sai depois de perder 1/4 da vida
  const prontos = es.mudo ? [] : e.def.ataques.filter((a) => (e.recargas[a.nome] || 0) <= 0 && (!a.perto || d <= a.perto)
    && !(es.semFruta && a.tipo !== 'soco') && (!a.ult || ultOk) && !(a.soEmBuff && !es.buff) && !(a.semBuff && es.buff));
  if (!prontos.length) {
    if (d < 3.5 * e.escala * 0.8) { // soco básico
      e.tAtaque = 1.4; acao(e, 'soco', 0.4, { lado: 'E' }); e.animarAcao?.('bicada', 0.4);
      agendar(0.18, () => { if (e.vivo && podeAtacar(e) && alvo.vivo && dist(e, alvo) < 3.5 * e.escala) causarDano(alvo, e.danoBase * 0.8, { de: e, tipo: 'soco', empurrao: 8 }); });
    }
    return;
  }
  const a = prontos[(Math.random() * prontos.length) | 0];
  e.recargas[a.nome] = a.recarga * (e.metade ? 0.7 : 1);
  e.tAtaque = a.tipo === 'provocar' ? a.dur + 0.3 : a.tipo === 'contra' ? (a.janela || 0.55) + 0.35 : a.tipo === 'queda' ? 2.2
    : Math.max(1.1, (a.durAnim || 0) + 0.25, (a.atraso || 0) + 0.45);
  if ((a.durAnim || 0) >= 0.7 && a.tipo !== 'buff') e.provocando = Math.max(e.provocando || 0, a.durAnim); // fica parado fazendo o gesto
  e.rot = Math.atan2(alvo.x - e.x, alvo.z - e.z);
  if (Math.random() < 0.35 && e.falas && a.tipo !== 'provocar' && !a.ult) S.falar?.(e, e.falas[(Math.random() * e.falas.length) | 0]);
  usarPoder(a, e, mirarEm(e, alvo), 'chefe');
}

function moverPara(e, tx, tz, vel, dt) {
  const dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz);
  if (d < 0.3) return 0;
  const passo = Math.min(d, vel * dt);
  let nx = e.x + (dx / d) * passo, nz = e.z + (dz / d) * passo;
  [nx, nz] = resolverColisao(nx, nz, e.raio * 0.9);
  const gy = alturaChao(nx, nz);
  if (!e.voa && (gy < 0.4 && alturaChao(e.x, e.z) >= 0.4)) return 0; // não entra no mar
  if (!e.voa && gy - e.y > 1.0) return 0;                            // degrau alto
  e.x = nx; e.z = nz;
  const alvoRot = Math.atan2(dx, dz);
  let dif = alvoRot - e.rot; dif = Math.atan2(Math.sin(dif), Math.cos(dif));
  e.rot += dif * Math.min(1, dt * 8);
  return passo / dt;
}

function fisica(e, dt) {
  // empurrão e gravidade
  if (e.kx || e.kz) {
    let nx = e.x + e.kx * dt, nz = e.z + e.kz * dt;
    [nx, nz] = resolverColisao(nx, nz, e.raio * 0.9);
    if (alturaChao(nx, nz) - e.y < 1.5) { e.x = nx; e.z = nz; }
  }
  if (e.ky > 0) { e.vy = e.ky; e.ky = 0; }
  const gy = alturaChao(e.x, e.z);
  const base = gy < -0.3 ? waveY(e.x, e.z, S.t) - 0.9 : gy;
  const alvoY = e.voa && e.estadoIA !== 'patrulha' && e.vivo ? gy + 2.5 + Math.sin(S.t * 2) * 0.4 : base;
  if (e.voa && e.vivo && e.estadoIA !== 'patrulha') { e.y += (alvoY - e.y) * Math.min(1, dt * 3); e.vy = 0; return; }
  e.vy -= 28 * dt; e.y += e.vy * dt;
  if (e.y <= base) { e.y = base; e.vy = 0; }
  e.nadando = gy < -0.3;
}

function atualizarInimigo(e, dt) {
  const t = S.t;
  if (e.tPisca > 0) { e.tPisca -= dt; if (e.tPisca <= 0) piscar(e, false); }
  if (!e.vivo) {
    e.tMorto += dt;
    // cai e some
    const k = Math.min(1, e.tMorto / 0.5);
    if (e.char) e.grupo.rotation.set(-PI / 2 * k, e.rot, 0, 'YXZ');
    else e.grupo.rotation.set(0, e.rot, PI / 2 * k);
    e.grupo.position.set(e.x, e.y + (e.tMorto > 2 ? -(e.tMorto - 2) * 1.2 : 0) + (e.char ? 0.25 * k : 0), e.z);
    if (e.tMorto > 3.2) e.grupo.visible = false;
    if (e.tMorto > (e.chefe ? CHEFE.reaparece : INIMIGO.reaparece)) renascer(e);
    return;
  }
  atualizarEstados(e, dt);
  if (!e.vivo) return;
  const pausado = !!e.estados.pausa; // vídeo pausado: tudo parado, até a animação
  if (e.acao && !pausado) { e.acao.t += dt; e.acao.k = e.acao.t / e.acao.dur; if (e.acao.k >= 1) e.acao = null; }
  if (e.acaoEsp && !pausado) { e.acaoEsp.t += dt; if (e.acaoEsp.t >= e.acaoEsp.dur) e.acaoEsp = null; }
  // pausado, agarrado ou fazendo a Queda Viltrumita: quem manda na posição é o poder
  if (pausado || e.estados.agarrado || e.queda) { e.st.vel = 0; posicionarInimigo(e, dt, t); return; }
  e.recarga -= dt; e.tAtaque = (e.tAtaque || 0) - dt;
  if (e.recargas) for (const k in e.recargas) e.recargas[k] -= dt;
  if (e.provocando > 0) e.provocando -= dt;
  let vel = 0;
  const preso = !podeMover(e);
  if (e.investida && !preso) { atualizarInvestida(e, dt); vel = 12; }
  else if (!travado(e) && !(e.provocando > 0)) {
    e.tPensar -= dt;
    if (e.tPensar <= 0) {
      e.tPensar = 0.3;
      const novo = escolherAlvo(e, e.chefe ? 30 : 16);
      if (novo || !e.alvo || !e.alvo.vivo || dist(e, e.alvo) > 30) e.alvo = novo;
      if (e.alvo && Math.hypot(e.alvo.x - e.casa.x, e.alvo.z - e.casa.z) > (e.chefe ? 55 : 38)) e.alvo = null;
      if (e.alvo && e.alvo.tipo === 'jogador' && zonaSegura(e.alvo.x, e.alvo.z)) e.alvo = null;
    }
    const fv = fatorVel(e);
    const longeDeCasa = Math.hypot(e.x - e.casa.x, e.z - e.casa.z);
    if (e.alvo) {
      e.estadoIA = 'perseguir';
      const d = dist(e, e.alvo);
      if (e.chefe) {
        if (e.tAtaque <= 0 && podeAtacar(e)) atacarChefe(e, e.alvo, d);
        if (!e.investida && d > 2.6 * (e.escala || 1) && !preso) vel = moverPara(e, e.alvo.x, e.alvo.z, 6.2 * fv, dt);
        else e.rot += Math.atan2(Math.sin(Math.atan2(e.alvo.x - e.x, e.alvo.z - e.z) - e.rot), Math.cos(Math.atan2(e.alvo.x - e.x, e.alvo.z - e.z) - e.rot)) * Math.min(1, dt * 6);
      } else {
        const est = ESTILOS[e.def.estilo] || ESTILOS.soco;
        const longe = est.alcance > 5;
        if (d > est.alcance * (longe ? 0.85 : 1)) { if (!preso) vel = moverPara(e, e.alvo.x, e.alvo.z, 5 * fv, dt); }
        else if (longe && d < 7 && !preso) { // atiradores mantêm distância
          vel = moverPara(e, e.x + (e.x - e.alvo.x), e.z + (e.z - e.alvo.z), 3.5 * fv, dt);
        } else e.rot = Math.atan2(e.alvo.x - e.x, e.alvo.z - e.z);
        if (d <= est.alcance + 0.3 && e.recarga <= 0 && podeAtacar(e)) atacarComum(e, e.alvo);
      }
    } else if (longeDeCasa > 3 && e.estadoIA !== 'patrulha') { // volta para casa e se recupera
      e.estadoIA = 'voltar';
      if (!preso) vel = moverPara(e, e.casa.x, e.casa.z, 5.5 * fv, dt);
      e.vida = Math.min(e.vidaMax, e.vida + e.vidaMax * 0.1 * dt);
      if (longeDeCasa < 4) e.estadoIA = 'patrulha';
    } else { // patrulha: anda devagar perto de casa
      e.estadoIA = 'patrulha';
      if (!e.ponto || Math.hypot(e.ponto.x - e.x, e.ponto.z - e.z) < 0.6) {
        e.espera = (e.espera || 0) - dt;
        if (e.espera <= 0) { const a = Math.random() * PI * 2, r = 2 + Math.random() * (e.chefe ? 6 : 9); e.ponto = { x: e.casa.x + Math.cos(a) * r, z: e.casa.z + Math.sin(a) * r }; e.espera = 1.5 + Math.random() * 3; }
      } else if (!preso) { vel = moverPara(e, e.ponto.x, e.ponto.z, 2 * fv, dt); if (vel === 0) e.ponto = null; }
      if (e.vida < e.vidaMax) e.vida = Math.min(e.vidaMax, e.vida + e.vidaMax * 0.05 * dt);
    }
  }
  fisica(e, dt);
  e.st.vel += (vel - e.st.vel) * Math.min(1, dt * 10);
  posicionarInimigo(e, dt, t);
}

function posicionarInimigo(e, dt, t) {
  const g = e.grupo, es = e.estados;
  // com lag o modelo "pula" de um lado para o outro
  const lag = (es.lag || es.glitch) && Math.random() < 0.15 ? (Math.random() - 0.5) * 0.8 : 0;
  g.position.set(e.x + lag, e.y, e.z - lag * 0.5);
  g.rotation.set(0, e.rot + giroAcao(e.acao), 0);
  g.visible = !e.oculto;
  // brinquedo: fica pequeno e o nome some; criança: menor; mogado: pequenininho; Rip Duck adaptado: maior
  const esc = (e.escala || 1) * (es.brinquedo ? 0.45 : es.crianca ? 0.65 : es.mini ? 0.7 : 1) * (1 + 0.12 * (e.adapta || 0));
  const atual = g.scale.x;
  g.scale.setScalar(atual + (esc - atual) * Math.min(1, dt * 8));
  if (e.char) {
    e.st.modo = es.congelar || es.pausa ? 'congelado' : es.agarrado ? 'ar' : travado(e) ? 'parado' : e.nadando ? 'nado' : e.voa && e.estadoIA !== 'patrulha' && !e.acao ? 'voo' : 'chao';
    e.st.acao = e.acao && !es.congelar ? e.acao : null;
    e.st.pitch = 0;
    animar(e.char, e.st, t, dt);
    if (es.velho) e.char.partes.tronco.rotation.x += 0.45;
    if (e.armaCfg) orientarArmas(e.char, e.rot, e.st.acao, e.alvo ? V(e.alvo.x - e.x, e.alvo.y + 1 - (e.y + 1.4), e.alvo.z - e.z).normalize() : null);
    if (!es.pausa) e.char.atualizar?.(dt, t, e.st.vel);
  } else if (e.pato) animarPato(e, dt, t);
  else if (e.cavalo) animarCavaloChefe(e, dt, t);
  // placa
  const pl = e.placa;
  pl.g.position.set(e.x, e.y + e.altura * (g.scale.x / (e.escala || 1)) + 0.55, e.z);
  pl.vida(e.vida / e.vidaMax);
  pl.rot.visible = !es.brinquedo; // como se todo mundo esquecesse quem é
  atualizarVisualEstados(e, dt, t);
}

function animarPato(e, dt, t) {
  const p = e.pato, a = e.acaoEsp, cab = p.userData?.cabeca;
  e.st.fase = (e.st.fase || 0) + e.st.vel * dt * 1.2;
  p.rotation.z = Math.sin(e.st.fase * 2) * 0.12 * Math.min(1, e.st.vel / 3);
  p.position.y = Math.abs(Math.sin(e.st.fase * 2)) * 0.15;
  p.rotation.x = 0;
  if (a) {
    const k = a.t / a.dur;
    if (a.tipo === 'bicada' || a.tipo === 'investida') p.rotation.x = Math.sin(Math.min(1, k) * PI) * 0.5;
    if (a.tipo === 'area') { p.position.y = Math.sin(Math.min(1, k) * PI) * 1.5; }
  }
  if (cab) cab.rotation.x = a && a.tipo === 'bicada' ? 0.6 : 0;
}

function animarCavaloChefe(e, dt, t) {
  const c = e.cavalo, a = e.acaoEsp, g = c.grupo;
  e.st.fase = (e.st.fase || 0) + e.st.vel * dt * 0.9;
  c.animar(e.st.fase, Math.min(1, e.st.vel / 8), t);
  g.rotation.x = 0; g.position.set(0, 0, 0);
  if (a) {
    const k = Math.min(1, a.t / a.dur), s = Math.sin(k * PI);
    const corpo = g.userData.corpoG;
    if (a.tipo === 'empinar' || a.tipo === 'area') { g.rotation.x = -0.65 * s; g.position.y = 0.9 * s; g.position.z = -0.4 * s; }
    if (a.tipo === 'coice') { g.rotation.x = 0.45 * s; g.userData.pernas?.filter((p) => p.tras).forEach((p) => { p.piv.rotation.x = -1.2 * s; }); }
  }
}

// ---------- Aliados invocados ----------
// pinta o clone: mistura a cor e deixa meio transparente (flores, sombra, espelho)
function tingir(obj, cor, escuro) {
  const c = new THREE.Color(cor);
  obj.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) {
      if (m.color) m.color.lerp(c, escuro ? 0.85 : 0.45);
      if (m.emissive) { m.emissive.copy(c); m.emissiveIntensity = escuro ? 0.12 : 0.3; }
      m.transparent = true; m.opacity = escuro ? 0.92 : 0.8; m.needsUpdate = true;
    }
  });
}
const BRINQUEDO = { tomPele: '#ffd9b0', corCamisa: '#c0392b', corCalca: '#1e3a8a', cabelo: 'curto', corCabelo: '#1a1a1a', rosto: 'serio', chapeu: 'cartola', corChapeu: '#1a1a1a', corSapato: '#1a1a1a' };

export function invocarAliados(p, c) {
  const n = p.qtd || 1, q = c.quem, mult = c.mult;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2 + q.rot, x = q.x + Math.sin(a) * 2.5, z = q.z + Math.cos(a) * 2.5;
    let modelo, char = null, altura = 1.6, voa = false;
    if (p.modelo === 'zumbi') {
      char = construirPersonagem(aparencia({ tomPele: '#86a37a', corCamisa: '#4a4a3a', corCalca: '#3a342a', cabelo: 'careca', rosto: 'bravo', chapeu: 'nenhum', corSapato: '#2a2420' }));
      modelo = char.grupo; altura = 1.8;
    } else if (p.modelo === 'clone') { // cópia de quem invocou (Hana, Kage, Mira)
      char = construirPersonagem(q === S.jog ? aparenciaEfetiva() : aparencia({}));
      if (p.tinta) tingir(char.grupo, p.tinta, p.escuro);
      modelo = char.grupo; altura = 1.8;
    } else if (p.modelo === 'brinquedo') { // soldadinho de brinquedo (Hobi)
      char = construirPersonagem(aparencia(BRINQUEDO));
      modelo = char.grupo; altura = 1.8;
    } else if (p.modelo === 'nuvem') { modelo = criarNuvemViva(); voa = true; altura = 2.8; }
    else if (p.modelo === 'sol') { modelo = criarSolVivo(); voa = true; altura = 3; }
    else modelo = criarSoldadoBiscoito();
    if (char) modelo.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    const esc = p.escala || 1;
    modelo.scale.setScalar(esc);
    S.cena.add(modelo);
    const al = registrar({
      tipo: 'aliado', time: 'jogador', nome: p.modelo, x, z, y: alturaChao(x, z), vy: 0, rot: q.rot,
      raio: 0.45 * esc, altura: altura * esc, vidaMax: Math.round((p.vida || 120) * mult), danoBase: (p.dano || 12) * mult,
      dur: p.dur || 20, modeloTipo: p.modelo, grupo: modelo, char, st: { modo: 'chao', vel: 0, fase: 0 }, recarga: 0.5, voa, escala: esc,
    });
    al.vida = al.vidaMax;
    al.aoMorrer = () => { fx.fumaca(V(al.x, al.y + 1, al.z), '#d8d8d8', 12, 1.5, 0.8); };
    fx.fumaca(V(x, al.y + 1, z), '#ffffff', 12, 1.5, 0.8);
    aliados.push(al);
  }
}

function atualizarAliado(al, dt, i) {
  al.dur -= dt;
  if (!al.vivo || al.dur <= 0) {
    if (al.vivo) fx.fumaca(V(al.x, al.y + 1, al.z), '#ffffff', 12, 1.5, 0.8);
    removerObj(al.grupo); if (al.char) descartar(al.grupo);
    desregistrar(al); aliados.splice(i, 1);
    return;
  }
  atualizarEstados(al, dt);
  if (al.acao) { al.acao.t += dt; al.acao.k = al.acao.t / al.acao.dur; if (al.acao.k >= 1) al.acao = null; }
  al.recarga -= dt;
  const j = S.jog;
  const alvo = maisProximo('jogador', j.x, j.z, 26);
  let vel = 0;
  const alcance = al.voa ? 16 : 2.2 * (al.escala || 1);
  if (alvo && podeMover(al)) {
    const d = dist(al, alvo);
    if (d > alcance) vel = moverAliado(al, alvo.x, alvo.z, 6.5, dt);
    else al.rot = Math.atan2(alvo.x - al.x, alvo.z - al.z);
    if (d <= alcance + 0.5 && al.recarga <= 0) {
      al.recarga = al.voa ? 1.4 : 1.0;
      if (al.modeloTipo === 'nuvem') {
        const o = V(al.x, al.y + al.altura * 0.8, al.z), p = V(alvo.x, alvo.y + alvo.altura * 0.5, alvo.z);
        fx.feixe(o, p, '#ffe14d', 0.1, 0.18); causarDano(alvo, al.danoBase, { de: j, tipo: 'poder', efeito: { paralisar: 0.3 } });
      } else if (al.modeloTipo === 'sol') { // Prometeu: rajada de fogo que queima
        const o = V(al.x, al.y + al.altura * 0.8, al.z), p = V(alvo.x, alvo.y + alvo.altura * 0.5, alvo.z);
        fx.feixe(o, p, '#ff7a1a', 0.22, 0.25); fx.explosao(p, 1.6, '#ff7a1a');
        causarDano(alvo, al.danoBase, { de: j, tipo: 'poder', efeito: { queimar: [3, al.danoBase * 0.2] } });
      } else {
        acao(al, 'soco', 0.4, { lado: 'E' });
        agendar(0.15, () => { if (al.vivo && alvo.vivo && dist(al, alvo) < alcance + 1) causarDano(alvo, al.danoBase, { de: j, tipo: 'soco', empurrao: 3 }); });
      }
    }
  } else if (podeMover(al)) { // segue o jogador
    const a = i * 1.3 + j.rot + PI, tx = j.x + Math.sin(a) * 3, tz = j.z + Math.cos(a) * 3;
    if (Math.hypot(tx - al.x, tz - al.z) > 1.5) vel = moverAliado(al, tx, tz, Math.hypot(tx - al.x, tz - al.z) > 10 ? 11 : 6, dt);
    if (Math.hypot(j.x - al.x, j.z - al.z) > 45) { al.x = tx; al.z = tz; al.y = alturaChao(tx, tz); }
  }
  // física simples
  if (al.kx || al.kz) { al.x += al.kx * dt; al.z += al.kz * dt; }
  const gy = Math.max(alturaChao(al.x, al.z), waveY(al.x, al.z, S.t) - 0.5);
  al.y += (gy - al.y) * Math.min(1, dt * 10);
  al.st.vel += (vel - al.st.vel) * Math.min(1, dt * 10);
  const g = al.grupo;
  g.position.set(al.x, al.y, al.z); g.rotation.y = al.rot;
  if (al.char) {
    al.st.acao = al.acao;
    animar(al.char, al.st, S.t, dt);
    if (!al.acao && al.modeloTipo === 'zumbi') { al.char.partes.bracoE.rotation.x = al.char.partes.bracoD.rotation.x = -1.4; } // braços de zumbi
  } else if (al.voa) { // nuvem e sol flutuam
    g.userData.corpo.position.y = (al.modeloTipo === 'sol' ? 2.4 : 2.2) + Math.sin(S.t * 2 + i) * 0.2;
    if (g.userData.raios) g.userData.raios.rotation.z += dt * 1.5;
    if (al.modeloTipo === 'sol' && Math.random() < dt * 12) fx.brilho(V(al.x, al.y + 2.4, al.z), '#ffb040', 1, { espalhar: 0.6, vel: [0, 2.5, 0], vida: 0.5, tam: [0.5, 0.05], cor2: '#ff2a00' });
  } else { // biscoito: balança ao andar
    al.st.fase += al.st.vel * dt * 2;
    g.rotation.z = Math.sin(al.st.fase) * 0.12 * Math.min(1, al.st.vel / 3);
    if (al.acao && g.children[0]) g.rotation.x = Math.sin(Math.min(1, al.acao.k) * PI) * 0.3; else g.rotation.x = 0;
  }
  atualizarVisualEstados(al, dt, S.t);
}

function moverAliado(al, tx, tz, vel, dt) {
  const dx = tx - al.x, dz = tz - al.z, d = Math.hypot(dx, dz);
  if (d < 0.2) return 0;
  const passo = Math.min(d, vel * fatorVel(al) * dt);
  let nx = al.x + (dx / d) * passo, nz = al.z + (dz / d) * passo;
  [nx, nz] = resolverColisao(nx, nz, al.raio);
  al.x = nx; al.z = nz; al.rot = Math.atan2(dx, dz);
  return passo / dt;
}

// ---------- Navios inimigos (piratas e marinha) ----------
const TIPOS_NAVIO = [
  { bandeira: 'pirata', nome: 'Navio Pirata', barco: 'pinnace' },
  { bandeira: 'marinha', nome: 'Navio da Marinha', barco: 'medio' },
  { bandeira: 'pirata', nome: 'Navio Pirata', barco: 'pinnace' },
  { bandeira: 'marinha', nome: 'Navio da Marinha', barco: 'medio' },
];
function pontoNoMar(longeDe) {
  for (let i = 0; i < 200; i++) {
    const a = Math.random() * PI * 2, r = 230 + Math.random() * 800;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.hypot(x, z) > MUNDO.raio - 60) continue;
    let ok = true;
    for (const [dx, dz] of [[0, 0], [30, 0], [-30, 0], [0, 30], [0, -30]]) if (alturaTerreno(x + dx, z + dz) > -2.6) { ok = false; break; }
    if (!ok) continue;
    if (longeDe && Math.hypot(x - longeDe.x, z - longeDe.z) < 250) continue;
    return { x, z };
  }
  return { x: 200, z: 200 };
}
function nivelNoMar(x, z) { return Math.max(1, Math.min(35, Math.round((Math.hypot(x, z) - 180) / 24))); }

function criarNavio(tipo) {
  const p = pontoNoMar(S.jog);
  const b = new Barco(p.x, p.z, Math.random() * PI * 2, tipo.barco);
  b.piloto = true;
  modelosProntos?.then(() => b.aplicarModelo());
  const band = criarBandeira(tipo.bandeira); band.position.set(0, b.cfg.comp * 0.62 + 2, -b.cfg.comp * 0.05); band.scale.setScalar(1.6);
  b.malha.add(band);
  S.cena.add(b.malha);
  const L = nivelNoMar(p.x, p.z);
  const e = registrar({
    tipo: 'navio', time: 'inimigo', nome: tipo.nome, x: b.x, y: 0, z: b.z, rot: b.rot,
    raio: b.cfg.comp * 0.3, altura: 7, vidaMax: NAVIO.vida(L), danoBase: NAVIO.dano(L), nivel: L,
    resistEmpurrao: 0, resistControle: 0.3, barco: b, bandeira: band, tipoNavio: tipo, recarga: 3, ponto: pontoNoMar(), parado: 0,
  });
  e.vida = e.vidaMax;
  e.placa = criarPlaca(`${tipo.nome} · Nv.${L}`, tipo.bandeira === 'pirata' ? '#ffb3b3' : '#b3d4ff', 3);
  e.placa.g.scale.setScalar(1.6);
  e.aoDano = () => { e.tPisca = 0.1; };
  e.aoMorrer = () => {
    e.tMorto = 0;
    e.placa.g.visible = false;
    fx.explosao(V(e.x, 3, e.z), 7, '#ff8a1a');
    recompensa({ x: e.x, y: 4, z: e.z, altura: 3 }, NAVIO.berries(e.nivel), NAVIO.xp(e.nivel));
    S.save.estat.navios++; conquistar('navio'); salvar();
  };
  navios.push(e);
  return e;
}

function atualizarNavios(dt) {
  if (!S.mundoPronto) return;
  if (navios.length < TIPOS_NAVIO.length) criarNavio(TIPOS_NAVIO[navios.length]);
  const j = S.jog;
  for (const e of navios) {
    const b = e.barco;
    if (!e.vivo) {
      e.tMorto += dt;
      b.malha.position.y = -e.tMorto * 1.4; b.malha.rotation.z = Math.min(0.6, e.tMorto * 0.15);
      if (e.tMorto > 5) b.malha.visible = false;
      if (e.tMorto > NAVIO.reaparece) {
        const p = pontoNoMar(j);
        Object.assign(b, { x: p.x, z: p.z, v: 0 });
        const L = nivelNoMar(p.x, p.z);
        Object.assign(e, { nivel: L, vidaMax: NAVIO.vida(L), danoBase: NAVIO.dano(L), vivo: true, estados: {} });
        e.vida = e.vidaMax; b.malha.visible = true; e.placa.g.visible = true;
        removerObj(e.placa.g); e.placa = criarPlaca(`${e.tipoNavio.nome} · Nv.${L}`, e.tipoNavio.bandeira === 'pirata' ? '#ffb3b3' : '#b3d4ff', 3); e.placa.g.scale.setScalar(1.6);
      }
      continue;
    }
    atualizarEstados(e, dt);
    const dj = Math.hypot(j.x - b.x, j.z - b.z);
    const longe = dj > 700;
    e.inativo = longe;
    b.malha.visible = !longe;
    e.placa.g.visible = !longe;
    // IA: patrulha entre pontos do mar; se o jogador está por perto (e fora da cidade), ataca
    const caçar = dj < 120 && !zonaSegura(j.x, j.z) && j.vivo && (j.barco || j.nadando || alturaChao(j.x, j.z) < 2.5);
    let alvo = e.ponto;
    if (caçar) {
      const ang = Math.atan2(b.x - j.x, b.z - j.z) + 0.6; // circula o jogador a ~35 m
      alvo = { x: j.x + Math.sin(ang) * 35, z: j.z + Math.cos(ang) * 35 };
    } else if (Math.hypot(alvo.x - b.x, alvo.z - b.z) < 30) e.ponto = pontoNoMar();
    const ent = { frente: false, tras: false, esq: false, dir: false, turbo: false };
    if (!travado(e)) {
      const desejado = Math.atan2(alvo.x - b.x, alvo.z - b.z);
      const dif = Math.atan2(Math.sin(desejado - b.rot), Math.cos(desejado - b.rot));
      ent.esq = dif > 0.08; ent.dir = dif < -0.08;
      ent.frente = Math.abs(dif) < 1.6 || b.v < 4;
    }
    b.atualizar(longe ? 0 : dt * fatorVel(e), S.t, ent);
    if (Math.abs(b.v) < 1.5) { e.parado += dt; if (e.parado > 4) { e.ponto = pontoNoMar(); b.rot += PI * 0.7; e.parado = 0; } } else e.parado = 0;
    e.x = b.x; e.z = b.z; e.y = b.y - 1; e.rot = b.rot;
    e.placa.g.position.set(b.x, b.y + b.cfg.comp * 0.62 + 6, b.z);
    e.placa.vida(e.vida / e.vidaMax);
    e.bandeira.userData.pano.rotation.y = Math.sin(S.t * 3) * 0.2;
    // canhões
    e.recarga -= dt;
    if (caçar && dj < 75 && e.recarga <= 0 && podeAtacar(e)) {
      e.recarga = 2.6;
      const o = V(b.x, b.y + 3, b.z), alvoP = V(j.x, j.y + 1, j.z);
      const dir = alvoP.clone().sub(o).normalize();
      o.addScaledVector(dir, b.cfg.larg * 0.6);
      usarPoder({ tipo: 'projetil', forma: 'bola', cor: '#3a3a3a', tam: 0.7, vel: 48, dano: 1, alcance: 90, explode: 2.5 }, e, { pos: alvoP, dir, alvo: j }, 'inimigo');
      fx.fumaca(o, '#d8d8d8', 8, 1.6, 1.2); fx.esfera(o, 0.3, 1.2, '#ffcc66', 0.15, 0.9);
    }
  }
}

// ---------- Ao sair do jogo: some com tudo ----------
export function limparInimigos() {
  for (const est of ilhasEstado.values()) for (const e of est.inimigos) {
    removerObj(e.placa.g); limparAuras(e);
    if (e.char) { S.cena.remove(e.grupo); descartar(e.grupo); } else removerObj(e.grupo);
    desregistrar(e);
  }
  ilhasEstado.clear(); fila.length = 0;
  for (const al of aliados) { removerObj(al.grupo); desregistrar(al); }
  aliados.length = 0;
  for (const e of navios) { removerObj(e.placa.g); S.cena.remove(e.barco.malha); desregistrar(e); }
  navios.length = 0;
}

// Estado dos chefes (para o minimapa)
export function chefesVivos() {
  const out = [];
  for (const il of ilhas) {
    if (il.id === 'cidade') continue;
    const est = ilhasEstado.get(il.id);
    out.push({ il, vivo: !est?.chefe || est.chefe.vivo });
  }
  return out;
}
