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
import { causarDano, noRaio, naLinha, noCone, atingivel, colocarEstado, aplicarEfeitos, travado, limparEstadosRuins } from './combate.js';

const PI = Math.PI;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const chao = (x, z) => Math.max(alturaChao(x, z), -0.25);
const projeteis = [], zonas = [], agenda = [];
const seguidores = [];   // avisos que seguem o alvo (martelo do ban)
const quedas = [];       // Queda Viltrumita acontecendo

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
  const d = causarDano(e, (extra.dano ?? p.dano ?? 0) * c.mult, {
    de: c.quem, tipo, efeito: extra.efeito ?? p.efeito, roubo: p.roubo, mult: c.mult, semResistencia: p.semResistencia,
    empurrao: extra.semEmpurrao ? 0 : (extra.empurrao ?? p.empurrao), elevar: extra.semEmpurrao ? 0 : (extra.elevar ?? p.elevar), dir: extra.dir,
    projetil: extra.projetil, ult: p.ult, ignoraDefesa: p.ignoraDefesa,
  });
  if (d > 0 && !extra.semExtras) {
    if (p.textoAcerto) fx.texto(V(e.x, e.y + e.altura + 1.0, e.z), p.textoAcerto, p.corTexto || p.cor || '#ffffff', 1.3);
    if (p.aoAcertar) AO_ACERTAR[p.aoAcertar]?.(e, p, c);
  }
  return d;
}

// o que acontece quando certos poderes da turma acertam
const AO_ACERTAR = {
  clipe: (e, p, c) => clipou(c.quem),             // Rip Duck se adapta
  glitch: (e, p, c) => comboGlitch(c.quem, e, p, c), // Ping 999 do Neex
};

// Rip Duck: a cada 3 clipes que acertam, a roda gira e ele fica maior e mais forte (até 3 vezes)
function clipou(q) {
  q.clipes = (q.clipes || 0) + 1;
  q.char?.girarRoda?.();
  const topo = V(q.x, q.y + q.altura + 0.7, q.z);
  if ((q.adapta || 0) >= 3) return;
  if (q.clipes % 3) { fx.texto(topo, `CLIPE ${q.clipes % 3}/3`, '#9fe8ff', 1.1); return; }
  q.adapta = (q.adapta || 0) + 1;
  fx.texto(topo, q.adapta > 1 ? `ADAPTOU x${q.adapta}!` : 'ADAPTOU!', '#9fe8ff', 1.7);
  const c = V(q.x, q.y + q.altura * 0.6, q.z);
  fx.anel(V(q.x, q.y + 0.1, q.z), 0.5, 5, '#9fe8ff', 0.55);
  fx.esfera(c, 0.4, q.altura * 1.1, '#9fe8ff', 0.4, 0.5);
  fx.brilho(c, '#9fe8ff', 30, { espalhar: 0.6, espalharY: 1.5, velEsp: 6, vida: 0.6, tam: [0.4, 0.05] });
  fx.tremer(0.25, 0.25);
}

// Ping 999: o Neex some e aparece dos dois lados do alvo batendo 6 vezes
function comboGlitch(q, alvo, p, c) {
  if (!alvo.vivo || !q.vivo) return;
  const n = 6, passo = 0.135;
  colocarEstado(alvo, 'glitch', n * passo + 0.25, { forcar: true });
  aplicarEfeitos(alvo, { lag: p.lag || 4 }, { semResistencia: true });
  if (q.tAtaque !== undefined) q.tAtaque = Math.max(q.tAtaque, n * passo + 0.4);
  const a0 = Math.atan2(q.x - alvo.x, q.z - alvo.z);
  for (let k = 0; k < n; k++) {
    agendar(0.05 + k * passo, () => {
      if (!q.vivo || !alvo.vivo) return;
      sumir(q, '#39ff88', '#a855f7');
      const a = a0 + (k % 2 ? PI : 0) + (Math.random() - 0.5) * 0.5, d = alvo.raio + q.raio + 0.55;
      let [x, z] = resolverColisao(alvo.x + Math.sin(a) * d, alvo.z + Math.cos(a) * d, q.raio * 0.8);
      q.x = x; q.z = z; q.y = Math.max(chao(x, z), alvo.y); q.vy = 0; q.investida = null;
      q.rot = Math.atan2(alvo.x - q.x, alvo.z - q.z);
      if (q === S.jog) S.yaw = q.rot;
      sumir(q, '#39ff88', '#a855f7');
      acao(q, k % 2 ? 'chute' : 'soco', 0.14, { lado: k % 2 ? 'D' : 'E' });
      agendar(0.05, () => {
        if (!q.vivo || !alvo.vivo) return;
        acertar(alvo, p, c, { dano: p.danoCombo ?? 0.5, semEmpurrao: true, semExtras: true });
        fx.faiscas(V(alvo.x, alvo.y + alvo.altura * 0.6, alvo.z), '#ffe14d', 10, 5, 0.3);
        fx.texto(V(alvo.x, alvo.y + alvo.altura + 0.6, alvo.z), k % 2 ? 'LAG!' : 'GLITCH!', k % 2 ? '#39ff88' : '#a855f7', 0.9);
      });
    });
  }
}

// partículas de "glitch" (some/aparece)
function sumir(q, cor1, cor2) {
  const c = V(q.x, q.y + q.altura * 0.5, q.z);
  fx.brilho(c, cor1, 14, { espalhar: q.raio, espalharY: 1.6, velEsp: 4, vida: 0.25, tam: [0.45, 0.35] });
  fx.brilho(c, cor2, 9, { espalhar: q.raio, espalharY: 1.6, velEsp: 3, vida: 0.25, tam: [0.4, 0.3] });
}

// avança um pouco durante um golpe (sem causar dano extra)
function deslizar(q, dir, dist, dur) {
  if (!q.vivo || dist <= 0) return;
  q.investida = { dir: dir.clone(), vel: dist / Math.max(0.05, dur), resta: dist, p: { semDano: true }, c: null, atingidos: new Set() };
}

// ---------- Usar um poder ----------
// fonte: 'fruta' | 'skin' | 'arma' | 'chefe' | 'inimigo'
const SEM_GIRAR = ['estado', 'pulo', 'transformar', 'buff', 'pausa', 'contra'];
export function usarPoder(p, quem, mira, fonte = 'fruta') {
  const c = contexto(quem, mira, fonte);
  if (quem.tipo === 'jogador' && !SEM_GIRAR.includes(p.tipo)) quem.rot = Math.atan2(c.dirH.x, c.dirH.z);
  const f = TIPOS[p.tipo];
  if (!f) { console.warn('Tipo de poder desconhecido:', p.tipo); return false; }
  if (p.ult) S.faixa?.(p.nome, p.cor || '#ffd21f', quem); // nome da ULT bem grande na tela
  if (p.grito) fx.texto(V(quem.x, quem.y + quem.altura + 0.9, quem.z), p.grito, p.cor || '#ffffff', 1.4);
  if (p.fala) S.falar?.(quem, p.fala);
  // solta o poder (e o "extra" junto); "depois" é outro golpe um pouco mais tarde
  const soltar = (cc) => {
    f(p, cc);
    if (p.extra) TIPOS[p.extra.tipo]?.({ ...p.extra }, cc);
    const dp = p.depois;
    if (dp) agendar(dp.espera ?? 0.8, () => { if (quem.vivo && !travado(quem)) TIPOS[dp.tipo]?.({ ...dp }, cc); });
  };
  if (p.preparo) { // carrega antes de soltar (a mira continua andando enquanto carrega)
    carregar(quem, p);
    agendar(p.preparo, () => {
      if (!quem.vivo || travado(quem)) return;
      const c2 = contexto(quem, mira, fonte);
      if (quem.tipo === 'jogador' && !SEM_GIRAR.includes(p.tipo)) quem.rot = Math.atan2(c2.dirH.x, c2.dirH.z);
      soltar(c2);
    });
  } else soltar(c);
  return true;
}

// bola de energia que cresce na frente das mãos (ou em cima da cabeça) enquanto o golpe carrega
function carregar(q, p) {
  const cor = p.cor || '#ffffff', tam = p.tamCarga || 1.2, dur = p.preparo;
  acao(q, p.animCarga || 'conjurar', dur + 0.15);
  // bola grande (Imperador das Chamas): casca sem brilho somado, senão a tela fica toda branca
  const grande = tam >= 2;
  const m = new THREE.Mesh(GEO.esfera, matFx(cor, grande ? 0.8 : 0.85, !grande));
  const miolo = new THREE.Mesh(GEO.esfera, matFx(grande ? '#ffc04a' : '#ffffff', grande ? 0.5 : 0.9)); miolo.scale.setScalar(grande ? 0.7 : 0.55); m.add(miolo);
  const raio = (k) => Math.max(0.05, tam * (0.15 + 0.85 * k));
  const ponto = (k) => (p.cargaAlto // em cima da cabeça, sem encostar nela
    ? _c.set(q.x, q.y + q.altura + 0.4 + raio(k), q.z)
    : _c.set(q.x + Math.sin(q.rot || 0) * 0.9, q.y + q.altura * 0.62, q.z + Math.cos(q.rot || 0) * 0.9));
  temporario(m, dur, (k) => { m.position.copy(ponto(k)); m.scale.setScalar(raio(k)); });
  const ctr = ponto(0.5).clone();
  for (let i = 0; i < 26; i++) { // energia sendo sugada para a bola
    const d = V(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).normalize().multiplyScalar(2.5 + Math.random() * 1.5);
    fx.brilho(ctr.clone().add(d), cor, 1, { vel: d.clone().multiplyScalar(-1.6), vida: 0.6, tam: [0.35, 0.05] });
  }
}
const _c = V();

const TIPOS = {
  projetil(p, c) {
    const n = p.qtd || 1, esp = p.espalhar || 0, q = c.quem;
    acao(q, p.anim || (p.forma === 'punho' || p.forma === 'pata' ? 'soco' : 'lancar'), p.durAnim || 0.45, { lado: 'E' });
    // um tiro; "mirar" = mira de novo no alvo (tiros em sequência acompanham quem foge)
    const tiro = (pp, ang, mirar) => {
      const o = V(q.x, q.y + q.altura * 0.62, q.z);
      let dir = c.dir.clone();
      if (mirar && c.alvo?.vivo) dir = V(c.alvo.x, c.alvo.y + c.alvo.altura * 0.55, c.alvo.z).sub(o).normalize();
      dir.applyAxisAngle(V(0, 1, 0), ang);
      const dh = V(dir.x, 0, dir.z); if (dh.lengthSq() < 1e-4) dh.copy(c.dirH); else dh.normalize();
      lancarProjetil({ p: pp, c, pos: o.addScaledVector(dh, 0.7), vel: dir.multiplyScalar(pp.vel || 35), vida: (pp.alcance || 45) / (pp.vel || 35), alvo: c.alvo });
    };
    const pode = () => q.vivo && !travado(q);
    if (p.seq) { // Xingamento Supremo: um atrás do outro e, no fim, um gigante
      const iv = p.intervalo || 0.1;
      for (let i = 0; i < n; i++) agendar((p.atraso || 0) + i * iv, () => { if (pode()) { tiro(p, (Math.random() - 0.5) * esp, true); if (i % 2 === 0) acao(q, 'soco', iv * 2.2, { lado: i % 4 ? 'D' : 'E' }); } });
      if (p.final) agendar((p.atraso || 0) + n * iv + (p.final.atraso || 0.2), () => { if (pode()) { acao(q, p.final.anim || 'arremesso', 0.5); tiro({ ...p, ...p.final }, 0, true); } });
      return;
    }
    const lancar = () => {
      if (!q.vivo || (p.atraso && travado(q))) return;
      for (let i = 0; i < n; i++) tiro(p, n > 1 ? (i / (n - 1) - 0.5) * esp + (Math.random() - 0.5) * 0.05 : 0, !!p.atraso);
    };
    if (p.atraso) agendar(p.atraso, lancar); else lancar();
  },

  // multi: vários golpes; ultimo: o último golpe é diferente (mais forte, derruba);
  // emVolta: acerta em volta (meia-lua); avanco: anda para a frente batendo; subir: decola
  soco(p, c) {
    const multi = p.multi || 1, q = c.quem, iv = p.intervalo || 0.08, ini = p.atrasoGolpe ?? 0.12;
    const anim = p.anim || (multi > 1 ? 'rajada' : 'soco');
    q.ladoSoco = q.ladoSoco === 'E' ? 'D' : 'E';
    acao(q, anim, p.durAnim || (multi > 1 ? multi * iv + 0.15 : (anim === 'chute' ? 0.45 : 0.35)), { lado: q.ladoSoco, giro: p.giro });
    if (p.avanco) deslizar(q, c.dirH, p.avanco, ini + multi * iv);
    if (p.subir) agendar(ini, () => { if (q.vivo && !travado(q)) { q.vy = p.subir; q.ky = 0; q.noChao = false; fx.anel(V(q.x, q.y, q.z), 0.4, 2.5, p.cor || '#ffffff', 0.4); } });
    const golpe = (i) => {
      if (!q.vivo || travado(q)) return;
      const pp = p.ultimo && i === multi - 1 ? { ...p, ...p.ultimo } : p;
      const o = V(q.x, q.y + q.altura * 0.6, q.z);
      const dir = p.esticar ? c.dir : c.dirH;
      let lista;
      if (p.emVolta) lista = noRaio(c.time, q.x, q.y + 1, q.z, pp.alcance || 3).map((e) => ({ e, t: 0 }));
      else { const hits = naLinha(c.time, o, dir, pp.alcance || 3, pp.largura || 1.5); lista = p.esticar && !p.atravessa ? hits.slice(0, 1) : hits; }
      let ponta = o.clone().addScaledVector(dir, pp.alcance || 3);
      if (lista.length && !p.emVolta && !p.atravessa) ponta = o.clone().addScaledVector(dir, lista[0].t); // atravessa: o punho vai até o fim
      if (p.esticar) bracoEsticado(c, o, ponta, p);
      for (const { e } of lista) {
        acertar(e, pp, c, { dir: p.emVolta ? { x: e.x - q.x, z: e.z - q.z } : c.dirH });
        fx.faiscas(V(e.x, e.y + e.altura * 0.6, e.z), pp.cor || '#ffffff', 8, 5, 0.3);
      }
      if (pp.fxGolpe) fxArea(pp.fxGolpe, V(q.x, q.y, q.z), pp.alcance || 3, pp.cor || '#ffffff', c, lista.map((h) => h.e));
      if (p.explode && (lista.length || !p.esticar)) explodir(ponta, p.explode, p, c, lista.map((h) => h.e));
      else if (!lista.length && i === 0 && !p.esticar && !pp.fxGolpe) fx.brilho(ponta, '#ffffff', 4, { velEsp: 2, vida: 0.2, tam: [0.3, 0.02] });
    };
    for (let i = 0; i < multi; i++) agendar(ini + i * iv, () => golpe(i));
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

  // seguir: o aviso persegue o alvo até pouco antes de cair (martelo do ban);
  // armadura: não recua durante o golpe (Pose Monstra)
  area(p, c) {
    const pt = centro(p, c), q = c.quem;
    const anim = p.anim || (p.centro === 'eu' || !p.centro ? 'area' : 'lancar');
    if (q.animarAcao) q.animarAcao(anim, (p.atraso || 0) + 0.5);
    else acao(q, anim, p.durAnim || Math.max(0.5, (p.atraso || 0) + 0.3), { giro: p.giro });
    if (p.armadura) colocarEstado(q, 'armadura', p.armadura, { forcar: true });
    const executar = () => {
      if (!q.vivo && c.fonte !== 'fruta') return;
      if (p.cancelavel && travado(q)) return;
      const ctr = p.centro === 'eu' || !p.centro ? V(q.x, q.y, q.z) : pt;
      const alvos = noRaio(c.time, ctr.x, ctr.y + 1, ctr.z, p.raio);
      for (const e of alvos) acertar(e, p, c, { dir: { x: e.x - ctr.x, z: e.z - ctr.z } });
      fxArea(p.fx || 'onda', ctr, p.raio, p.cor || '#ffffff', c, alvos);
    };
    if (p.atraso) {
      if (p.fx === 'maoGigante') fx.maoGigante(pt, p.raio, p.cor, p.atraso);
      else if (p.fx === 'holofote') holofote(pt, p.raio, p.atraso, p.cor);
      else if (p.fx === 'martelo') marteloBan(pt, p.atraso);
      let av;
      if (p.centro !== 'eu') av = fx.aviso(pt, p.raio, p.atraso, c.time === 'jogador' ? (p.cor || '#ffffff') : '#ff2a2a');
      else av = fx.aviso(V(q.x, q.y, q.z), p.raio, p.atraso, '#ff2a2a');
      if (p.seguir && c.alvo?.vivo) seguidores.push({ av, pt, alvo: c.alvo, t: 0, ate: Math.max(0, p.atraso - (p.travar ?? 0.45)), fim: p.atraso });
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
    } else if (p.fx === 'rachar') { // o próprio ar racha (Gura Gura)
      const L = o.distanceTo(fim), lg = p.largura || 3;
      fx.feixe(o, fim, p.cor, lg * 0.22, 0.4);
      for (let k = 0; k < 2; k++) {
        let a = o.clone();
        for (let t = 3; t <= L; t += 3) {
          const b = o.clone().addScaledVector(c.dir, t).add(V((Math.random() - 0.5) * lg, (Math.random() - 0.5) * lg * 0.6, (Math.random() - 0.5) * lg));
          fx.feixe(a, b, '#ffffff', 0.07, 0.55); a = b;
        }
      }
      fx.esfera(o.clone().addScaledVector(c.dir, 1.2), 0.3, 2.6, '#ffffff', 0.35, 0.6);
      fx.tremer(0.6, 0.5);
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
    if (p.escudo && !(c.quem.estados.barreira?.t > dur + 0.25)) colocarEstado(c.quem, 'barreira', dur + 0.25, { forcar: true }); // Trator de Barreira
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
    if (p.limpar) { // Juventude: tira os efeitos ruins
      limparEstadosRuins(c.quem);
      fx.texto(V(c.quem.x, c.quem.y + c.quem.altura + 0.6, c.quem.z), 'RENOVADO!', p.cor || '#9af0a8', 1.2);
    }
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

  // ---------- Poderes da turma (Super Treta BR) ----------
  // Modo Bennet / Rage Total: onda de choque e depois mais dano, armadura e outra velocidade
  buff(p, c) {
    const q = c.quem;
    const outro = q.estados.buff; // outro buff ativo (ex.: Modo Bennet) acaba direito antes
    if (outro && outro.nome !== p.nome) { delete q.estados.buff; outro.aoFim?.(q, 'buff'); }
    acao(q, p.anim || 'flex', p.durAnim || 0.9);
    q.provocando = Math.max(q.provocando || 0, (p.durAnim || 0.9) * 0.8);
    const o = p.onda;
    if (o) agendar(o.atraso ?? 0.25, () => {
      if (!q.vivo) return;
      const ctr = V(q.x, q.y, q.z), alvos = noRaio(c.time, ctr.x, ctr.y + 1, ctr.z, o.raio || 6);
      for (const e of alvos) acertar(e, { ...p, ...o, efeito: o.efeito }, c, { dir: { x: e.x - ctr.x, z: e.z - ctr.z } });
      fxArea(o.fx || 'onda', ctr, o.raio || 6, p.cor || '#ffd21f', c, alvos);
    });
    const ch = q.char;
    agendar(p.atrasoTroca ?? 0.25, () => {
      if (!q.vivo) return;
      if (p.modelo && ch?.trocarModelo?.(true)) { // vira o BENNET
        if (q.alturaBase) q.altura = ch.altura * (q.escala || 1);
        fx.fumaca(V(q.x, q.y + 1, q.z), '#fff3b0', 14, 1.8, 0.7);
      }
      if (p.brilho) ch?.brilho?.(p.brilho, 0.9);
      fx.esfera(V(q.x, q.y + q.altura * 0.5, q.z), 0.5, q.altura * 1.3, p.cor || '#ffd21f', 0.45, 0.6);
    });
    colocarEstado(q, 'buff', p.dur || 10, {
      forcar: true, dano: p.mDano || 1.5, vel: p.mVel || 1, defesa: p.mDefesa || 0, armadura: !!p.armadura, cor: p.cor || '#ffd21f', nome: p.nome, fonte: c.fonte,
      aoFim: (e) => {
        const ch2 = e.char;
        if (p.modelo && ch2?.trocarModelo?.(false) && e.alturaBase) e.altura = e.alturaBase;
        ch2?.brilho?.(null);
        if (e.vivo) fx.fumaca(V(e.x, e.y + 1, e.z), '#d8d8d8', 10, 1.4, 0.7);
      },
    });
  },

  // Lag do Neex: some, aparece nas costas do alvo e chuta
  lag(p, c) {
    const q = c.quem;
    const a = c.alvo?.vivo && Math.hypot(c.alvo.x - q.x, c.alvo.z - q.z) < (p.alcance || 30) ? c.alvo : null;
    colocarEstado(q, 'intangivel', 0.32, { forcar: true }); q.corIntangivel = '#39ff88';
    q.oculto = true; q.investida = null;
    sumir(q, '#39ff88', '#a855f7');
    agendar(0.2, () => {
      q.oculto = false;
      if (!q.vivo) return;
      let x, z;
      if (a?.vivo) { // atrás de quem ele mira: do lado contrário para onde o alvo olha
        const r = a.rot ?? Math.atan2(q.x - a.x, q.z - a.z), d = a.raio + q.raio + 0.55;
        x = a.x - Math.sin(r) * d; z = a.z - Math.cos(r) * d;
      } else { const pt = centro({ centro: 'mira', alcance: p.alcanceSem || 14 }, c); x = pt.x; z = pt.z; }
      [x, z] = resolverColisao(x, z, q.raio * 0.8);
      q.x = x; q.z = z; q.y = Math.max(chao(x, z), a ? a.y : -0.25); q.vy = 0;
      if (a) q.rot = Math.atan2(a.x - q.x, a.z - q.z);
      if (q === S.jog) S.yaw = q.rot;
      sumir(q, '#39ff88', '#a855f7');
      acao(q, 'chute', 0.45);
      agendar(0.08, () => {
        if (!q.vivo) return;
        const fr = V(Math.sin(q.rot), 0, Math.cos(q.rot)), o = V(q.x, q.y + q.altura * 0.5, q.z);
        for (const { e } of naLinha(c.time, o, fr, p.alcanceChute || 2.8, 2.2)) { acertar(e, p, c, { dir: fr }); fx.faiscas(V(e.x, e.y + e.altura * 0.6, e.z), '#39ff88', 12, 6, 0.35); }
      });
    });
  },

  // Pausar o Vídeo (Rip Duck): todo mundo em volta para; só ele se mexe
  pausa(p, c) {
    const q = c.quem;
    acao(q, p.anim || 'apontar', 0.7);
    const r = p.raio || 40;
    let durJog = q === S.jog ? (p.dur || 4) : 0; // a tela só fica "pausada" se o jogador usou ou foi pausado
    for (const e of S.entidades) {
      if (e === q || !e.vivo || e.inativo || e.tipo === 'navio') continue;
      if (Math.hypot(e.x - q.x, e.z - q.z) > r + e.raio) continue;
      if (e.time === q.time && e.tipo !== 'jogador' && q.tipo !== 'jogador') continue; // os chefes não pausam os amigos
      if (e.time === q.time && q.tipo === 'jogador') continue;                         // nem os aliados do jogador
      const res = p.semResistencia ? 1 : (e.resistControle ?? 1);
      colocarEstado(e, 'pausa', (p.dur || 4) * res, { forcar: true });
      if (e === S.jog) durJog = (p.dur || 4) * res;
    }
    if (durJog > 0) S.pausaVideo?.(durJog, q);
    fx.esfera(V(q.x, q.y + 1, q.z), 0.5, r * 0.4, '#ffffff', 0.5, 0.35);
    fx.anel(V(q.x, q.y + 0.1, q.z), 1, r * 0.5, '#ffffff', 0.6);
  },

  // Queda Viltrumita (Omni Mark): voa, agarra, sobe até o céu e crava no chão
  queda(p, c) {
    const q = c.quem;
    acao(q, 'voosoco', 2);
    q.investida = null;
    colocarEstado(q, 'intangivel', 2.2, { forcar: true }); q.corIntangivel = '#ffd21f';
    const qd = { q, p, c, fase: 'voo', t: 0, dir: c.dirH.clone(), resta: p.dist || 16, alvo: null };
    q.queda = qd;
    quedas.push(qd);
    fx.anel(V(q.x, q.y + 0.1, q.z), 0.4, 3, '#ffd21f', 0.4);
  },

  // Rage Bait (Cavalo): provoca; quem bater nele nessa hora leva um coice
  contra(p, c) {
    const q = c.quem;
    const dur = p.janela || 0.55;
    q.contra = { ate: S.t + dur, p, c };
    q.provocando = Math.max(q.provocando || 0, dur);
    acao(q, 'provocar', dur + 0.1);
    fx.texto(V(q.x, q.y + q.altura + 0.8, q.z), 'VEM!', '#ff9a3c', 1.4);
  },
};

// Coice do Rage Bait (chamado pelo combate quando alguém cai na provocação)
S.contraAtaque = (q, de) => {
  const p = q.contra?.p || {}, mult = q.mult ? q.mult() : (q.danoBase || 10);
  q.rot = Math.atan2(de.x - q.x, de.z - q.z);
  acao(q, 'coice', 0.5);
  q.animarAcao?.('coice', 0.5);
  agendar(0.12, () => {
    if (!q.vivo || !de.vivo) return;
    causarDano(de, (p.danoContra || 1.6) * mult, { de: q, tipo: 'poder', empurrao: 20, elevar: 10, dir: { x: de.x - q.x, z: de.z - q.z }, ult: true });
    fx.faiscas(V(de.x, de.y + de.altura * 0.6, de.z), '#ff3b1f', 16, 7, 0.4);
    fx.tremer(0.3, 0.25);
  });
};

// ---------- Explosão em área ----------
function explodir(pos, raio, p, c, jaAtingidos = [], semFx = false) {
  for (const e of noRaio(c.time, pos.x, pos.y, pos.z, raio)) {
    if (jaAtingidos.includes(e)) continue;
    acertar(e, p, c, { dir: { x: e.x - pos.x, z: e.z - pos.z }, dano: (p.dano || 0) * 0.75 });
  }
  if (semFx) return;
  if (p.fxExplode) fxArea(p.fxExplode, pos, raio, p.cor || '#ff8a1a', c, []); // ex.: o baiacu vira nuvem de veneno
  else fx.explosao(pos, raio, p.cor || '#ff8a1a');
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
    if (pr.de?.estados?.pausa) continue; // vídeo pausado: o que ele jogou fica parado no ar
    pr.t += dt;
    if (pr.espera > 0) pr.espera -= dt;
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
    if (m.userData.asas) { const b = Math.sin(pr.t * (m.userData.bate || 16)) * 0.55; m.userData.asas[0].rotation.z = -b; m.userData.asas[1].rotation.z = b; } // faisão, morcegos
    if (m.userData.giraY) m.rotation.y += pr.t * m.userData.giraY; // chinelo girando
    if (m.userData.giraTudo) m.rotation.set(pr.t * m.userData.giraTudo, pr.t * m.userData.giraTudo * 1.5, 0);
    if (m.userData.cresce) { m.scale.setScalar(1 + pr.t * m.userData.cresce); m.children.forEach((o) => { o.material.opacity = Math.max(0.15, 0.9 - pr.t * 0.9); }); }
    rastro(pr, dt);
    // acertou alguém? (testa o trecho percorrido no quadro inteiro, para
    // um projétil rápido não "atravessar" o alvo quando o FPS está baixo)
    let acabou = false;
    const sx = pr.pos.x - _ant.x, sz = pr.pos.z - _ant.z, L2 = sx * sx + sz * sz;
    for (const e of S.entidades) {
      if (!atingivel(e, pr.time) || pr.atingidos.has(e) || pr.espera > 0) continue;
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
      acertar(e, p, pr.c, { dir: pr.vel, projetil: true });
      fx.faiscas(_hit, p.cor || '#ffffff', 8, 4, 0.3);
      if (p.multiHit && (pr.hits = (pr.hits || 1) + 1) <= p.multiHit) { // a ligação continua tocando
        pr.espera = p.intervaloHit || 0.2; pr.vel.multiplyScalar(0.6); continue;
      }
      pr.atingidos.add(e);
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
    if (['bola', 'punho', 'lava', 'meteoro', 'garra', 'pata', 'cao'].includes(f)) fx.brilho(pr.pos, cor, 1, { espalhar: tam * 0.3, vel: pr.vel.clone().multiplyScalar(-0.08), velEsp: 0.6, vida: 0.35, tam: [tam * 1.1, 0.05], cor2: f === 'meteoro' || f === 'lava' || f === 'cao' ? '#ff2a00' : cor, alfa: 0.8 });
    else if (['lanca', 'cristal', 'estrela', 'ban', 'onda', 'passaro'].includes(f)) { if (Math.random() < 0.5) fx.brilho(pr.pos, cor, 1, { espalhar: tam * 0.3, vida: 0.3, tam: [tam * 0.5, 0.02] }); }
    else if (['mudo', 'celular', 'claquete', 'balao', 'balaoG', 'chinelo', 'mog', 'pacote', 'morcego', 'baiacu'].includes(f)) { if (Math.random() < 0.35) fx.brilho(pr.pos, cor, 1, { espalhar: tam * 0.4, velEsp: 0.6, vida: 0.35, tam: [tam * 0.55, 0.05] }); }
  }
  if ((f === 'meteoro' || f === 'cao') && Math.random() < 0.4) fx.fumaca(pr.pos, '#3a3030', 1, tam * 1.2, 0.8);
  if (f === 'passaro' && Math.random() < 0.5) fx.fumaca(pr.pos, '#e8f8ff', 1, tam * 0.7, 0.6); // névoa de gelo
  if (f === 'morcego' && Math.random() < 0.15) fx.fumaca(pr.pos, '#1a1024', 1, tam * 0.5, 0.5);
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
  atualizarSeguidores(dt);
  atualizarQuedas(dt);
}

// o aviso do martelo persegue o alvo até travar
function atualizarSeguidores(dt) {
  for (let i = seguidores.length - 1; i >= 0; i--) {
    const s = seguidores[i];
    s.t += dt;
    if (s.t < s.ate && s.alvo.vivo) {
      const k = 1 - Math.exp(-9.75 * dt);
      s.pt.x += (s.alvo.x - s.pt.x) * k; s.pt.z += (s.alvo.z - s.pt.z) * k; s.pt.y = chao(s.pt.x, s.pt.z);
    }
    s.av?.obj.position.set(s.pt.x, s.pt.y + 0.12, s.pt.z);
    if (s.t >= s.fim) seguidores.splice(i, 1);
  }
}

// Queda Viltrumita, quadro a quadro
function atualizarQuedas(dt) {
  for (let i = quedas.length - 1; i >= 0; i--) {
    const qd = quedas[i], q = qd.q, a = qd.alvo, p = qd.p, c = qd.c;
    qd.t += dt;
    const acabar = () => { q.queda = null; if (a) delete a.estados.agarrado; quedas.splice(i, 1); };
    if (!q.vivo || (a && !a.vivo)) { acabar(); continue; }
    if (qd.fase === 'voo') { // voa baixo, com o punho na frente, procurando alguém para agarrar
      const passo = Math.min(qd.resta, (p.vel || 30) * dt);
      let [nx, nz] = resolverColisao(q.x + qd.dir.x * passo, q.z + qd.dir.z * passo, q.raio * 0.8);
      q.x = nx; q.z = nz; qd.resta -= passo;
      q.y += (chao(q.x, q.z) + 0.5 - q.y) * Math.min(1, dt * 10); q.vy = 0;
      q.rot = Math.atan2(qd.dir.x, qd.dir.z);
      fx.brilho(V(q.x, q.y + q.altura * 0.5, q.z), '#ffd21f', 2, { espalhar: q.raio, espalharY: 1, vida: 0.3, tam: [0.5, 0.05] });
      const pego = noRaio(c.time, q.x, q.y + 1, q.z, q.raio + 1.1).find((e) => e.tipo !== 'navio');
      if (pego) {
        qd.alvo = pego; qd.fase = 'sobe'; qd.t = 0; qd.chao = chao(q.x, q.z);
        colocarEstado(pego, 'agarrado', 3, { forcar: true });
        pego.investida = null; pego.kx = pego.kz = pego.ky = 0;
        fx.texto(V(pego.x, pego.y + pego.altura + 0.8, pego.z), 'PEGOU!', '#ff5a5a', 1.6);
        fx.tremer(0.2, 0.2);
        acao(q, 'gancho', 0.7);
      } else if (qd.resta <= 0.01) { acabar(); acao(q, 'soco', 0.3); }
    } else if (qd.fase === 'sobe') { // sobe até o céu segurando o alvo
      const k = Math.min(1, qd.t / 0.6), e = 1 - (1 - k) * (1 - k);
      q.y = qd.chao + 0.3 + (p.altura || 13) * e; q.vy = 0;
      if (Math.random() < 0.6) fx.brilho(V(q.x, q.y, q.z), '#ffffff', 2, { espalhar: 0.6, vel: [0, -8, 0], vida: 0.35, tam: [0.4, 0.05] });
      if (k >= 1) { qd.fase = 'topo'; qd.t = 0; acao(q, 'voosoco', 0.5); }
    } else if (qd.fase === 'topo') { // pausa lá em cima
      if (qd.t >= 0.18) { qd.fase = 'desce'; qd.t = 0; qd.y0 = q.y; }
    } else if (qd.fase === 'desce') { // crava no chão
      const k = Math.min(1, qd.t / 0.22);
      const gy = chao(q.x, q.z);
      q.y = qd.y0 - (qd.y0 - gy) * k * k;
      fx.brilho(V(q.x, q.y + 1, q.z), '#ffd21f', 3, { espalhar: 0.5, vel: [0, 10, 0], vida: 0.25, tam: [0.5, 0.05] });
      if (k >= 1) {
        q.y = gy;
        delete a.estados.agarrado;
        a.y = gy; a.vy = 0;
        acertar(a, p, c, { dir: qd.dir, empurrao: 6, elevar: 4 });
        for (const e of noRaio(c.time, q.x, gy + 1, q.z, 5)) if (e !== a) acertar(e, p, c, { dano: (p.dano || 0) * 0.3, dir: { x: e.x - q.x, z: e.z - q.z }, semExtras: true });
        fxArea('terremoto', V(q.x, gy, q.z), 6, '#ffd21f', c, [a]);
        fx.texto(V(a.x, a.y + a.altura + 0.6, a.z), 'QUEDA VILTRUMITA!', '#ffd21f', 1.5);
        acabar();
        continue;
      }
    }
    // o agarrado vai junto, na frente do punho
    if (qd.alvo && qd.fase !== 'voo') {
      const t = qd.alvo, d = q.raio + t.raio + 0.25;
      t.x = q.x + Math.sin(q.rot) * d; t.z = q.z + Math.cos(q.rot) * d; t.y = q.y + (qd.fase === 'desce' ? -0.4 : 0.2); t.vy = 0;
      if (t !== S.jog && t.grupo) t.grupo.position.set(t.x, t.y, t.z);
    }
    if (q !== S.jog && q.grupo) { q.grupo.position.set(q.x, q.y, q.z); q.grupo.rotation.y = q.rot; }
  }
}

export function limparPoderes() {
  for (const pr of projeteis) removerObj(pr.malha);
  for (const z of zonas) z.visual?.fim();
  projeteis.length = zonas.length = agenda.length = seguidores.length = 0;
  for (const qd of quedas) { qd.q.queda = null; if (qd.alvo) delete qd.alvo.estados.agarrado; }
  quedas.length = 0;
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
  if (iv.p.semDano) { if (iv.resta <= 0.001) e.investida = null; return true; }
  for (const t of noRaio(e.time, e.x, e.y + e.altura * 0.5, e.z, e.raio + 1.1)) {
    if (iv.atingidos.has(t)) continue;
    iv.atingidos.add(t);
    acertar(t, iv.p, iv.c, { dir: iv.dir });
    fx.faiscas(V(t.x, t.y + t.altura * 0.5, t.z), iv.p.cor || '#ffffff', 10, 6, 0.35);
  }
  const c = V(e.x, e.y + e.altura * 0.5, e.z), cor = iv.p.cor || '#ffffff';
  const tipo = iv.p.fx;
  if (tipo === 'luz' || tipo === 'eletrico' || tipo === 'neon') fx.brilho(c, cor, 3, { espalhar: e.raio, espalharY: 1.5, vida: 0.35, tam: [0.6, 0.05] });
  else if (tipo === 'fumaca') fx.fumaca(c, cor, 2, 1.4, 0.7); // Lançador de Fumaça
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
// grossura: braço gigante (Punho Gigante); corBraco e metal: braço de sucata (Jiki)
function bracoEsticado(c, o, ponta, p) {
  const cor = p.corBraco || c.quem.tomPele || p.cor || '#f1c27d', gr = p.grossura || 1;
  const g = new THREE.Group(); g.position.copy(o); g.lookAt(ponta);
  const mat = new THREE.MeshStandardMaterial({ color: cor, roughness: p.metal ? 0.35 : 0.6, metalness: p.metal ? 0.85 : 0 });
  const braco = new THREE.Mesh(GEO.tubo, mat); braco.scale.set(0.09 * gr, 0.09 * gr, 1);
  const punho = new THREE.Mesh(GEO.esfera, mat); punho.scale.set(0.16 * gr, 0.15 * gr, 0.18 * gr);
  braco.castShadow = punho.castShadow = gr > 1.5;
  g.add(braco, punho);
  const L = o.distanceTo(ponta);
  if (gr > 1.5) fx.anel(V(c.quem.x, c.quem.y, c.quem.z), 0.4, 2.5 + gr * 0.4, p.cor || '#ffffff', 0.4);
  temporario(g, p.durBraco || 0.32, (k) => {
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

// Martelo do ban (Stef): fica no céu em cima do aviso e cai no fim
function marteloBan(pt, atraso) {
  const g = new THREE.Group(), s = 2.4, queda = 0.22;
  const mh = new THREE.MeshStandardMaterial({ color: '#2b2b33', roughness: 0.45, metalness: 0.5 });
  const mr = new THREE.MeshStandardMaterial({ color: '#e11d48', emissive: '#550010', emissiveIntensity: 1, roughness: 0.5 });
  const mw = new THREE.MeshStandardMaterial({ color: '#5a3a22', roughness: 0.8 });
  const add = (geo, m, y, sx, sy, sz) => { const mm = new THREE.Mesh(geo, m); mm.position.y = y; mm.scale.set(sx, sy, sz); mm.castShadow = true; g.add(mm); return mm; };
  add(GEO.caixa, mh, 0.31 * s, 1.3 * s, 0.62 * s, 0.62 * s);
  add(GEO.caixa, mr, 0.31 * s, 1.34 * s, 0.22 * s, 0.66 * s);
  add(new THREE.CylinderGeometry(0.07 * s, 0.08 * s, 2.2 * s, 10), mw, 1.72 * s, 1, 1, 1);
  const txt = spriteTexto('BAN', '#ffffff', 0.9); txt.position.set(0, 0.31 * s, 0.4 * s); g.add(txt);
  temporario(g, atraso + 0.9, (k, dt, a) => {
    const t = a.t, alto = 16;
    g.position.x = pt.x; g.position.z = pt.z;
    if (t < atraso - queda) { g.position.y = pt.y + alto + Math.sin(t * 3) * 0.3; g.rotation.z = 0.6; }
    else if (t < atraso) { const kk = (t - (atraso - queda)) / queda; g.position.y = pt.y + alto * (1 - kk * kk); g.rotation.z = 0.6 * (1 - kk); }
    else { g.position.y = pt.y + Math.max(0, t - atraso - 0.55) * 14; g.rotation.z = 0; }
  });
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
    case 'bennet': // Modo Bennet: onda amarela que sacode tudo
      fx.anel(pos, 0.5, raio, '#ffd21f', 0.55); fx.anel(pos, 0.3, raio * 0.65, '#ffffff', 0.45);
      fx.esfera(p1, 0.6, raio * 0.55, '#ffd21f', 0.4, 0.5); fx.fumaca(p1, '#d8c8a0', 16, 1.8, 0.9);
      fx.brilho(p1, '#ffd21f', 40, { espalhar: 0.6, velEsp: 9, vida: 0.5, tam: [0.45, 0.05] }); fx.tremer(0.55, 0.45); break;
    case 'rage': // Rage Total: explosão vermelha
      fx.anel(pos, 0.5, raio, '#ff3b1f', 0.55); fx.anel(pos, 0.3, raio * 0.7, '#ffb020', 0.45);
      fx.esfera(p1, 0.6, raio * 0.6, '#ff3b1f', 0.4, 0.55); fx.faiscas(p1, '#ff6a1f', 40, 11);
      fx.fumaca(p1, '#4a2a20', 12, 1.8, 1); fx.tremer(0.55, 0.45); break;
    case 'monstro': // Pose Monstra: tremor e poeira
      fx.anel(pos, 0.5, raio, '#ff8a3a', 0.5); fx.anel(pos, 0.3, raio * 0.6, '#ffffff', 0.35);
      fx.fumaca(p1, '#b0a090', 18, 1.8, 0.9); fx.tremer(0.4, 0.3); break;
    case 'meialua': // meia-lua: cortes em volta
      for (let i = 0; i < 3; i++) fx.corte(p1, (c.quem.rot || 0) + i * 2.1, raio, '#e5e7eb', 0.1);
      fx.anel(pos, 0.5, raio, '#e5e7eb', 0.3); break;
    case 'mog': // Mog Supremo: anéis dourados
      for (let i = 0; i < 3; i++) agendar(i * 0.12, () => fx.anel(pos, 0.5, raio * (0.6 + i * 0.25), '#ffd65a', 0.6));
      fx.esfera(p1, 0.5, raio * 0.5, '#ffd65a', 0.45, 0.45); fx.estrelas(p1, '#ffd65a', 16); fx.tremer(0.3, 0.3); break;
    case 'martelo': // impacto do martelo do ban
      fx.anel(pos, 0.5, raio * 1.3, '#ff3b3b', 0.5); fx.anel(pos, 0.3, raio * 0.8, '#ffffff', 0.4);
      fx.fumaca(p1, '#b0a090', 20, 2, 1); fx.faiscas(p1, '#ffd27a', 30, 9); fx.tremer(0.65, 0.45); break;
    case 'veneno': // nuvem de veneno roxa e verde (Demônio de Veneno)
      fx.anel(pos, 0.5, raio, '#7ac943', 0.6); fx.esfera(p1, 0.5, raio * 0.75, cor, 0.55, 0.45);
      for (let i = 0; i < 26; i++) { const a = Math.random() * PI * 2, d = Math.random() * raio; fx.fumaca(V(pos.x + Math.cos(a) * d, pos.y + 0.4, pos.z + Math.sin(a) * d), i % 2 ? '#7a2fa0' : '#5a9a30', 1, 1.6, 1.4, { vel: [0, 1.6, 0] }); }
      fx.brilho(p1, '#c77dff', 30, { espalhar: raio * 0.5, velEsp: 3, vel: [0, 2, 0], vida: 0.8, tam: [0.35, 0.05] }); break;
    case 'espelho': // cacos de espelho saindo do chão (Prisão de Espelhos)
      fx.espinhos(pos, raio, '#cfefff', 12, 2.6); fx.anel(pos, 0.5, raio, cor, 0.5);
      fx.brilho(p1, '#ffffff', 40, { espalhar: raio * 0.5, espalharY: 1.5, velEsp: 6, vida: 0.6, tam: [0.4, 0.05] }); break;
    case 'erupcao': // o chão vira vulcão (Grande Erupção)
      fx.explosao(p1, raio * 0.6, cor); fx.pilar(pos, raio * 0.35, 16, '#ff7a1a', 0.8, 0.7); fx.anel(pos, 0.5, raio, '#ff3d00', 0.6);
      fx.brilho(p1, '#ffb040', 50, { espalhar: raio * 0.3, velEsp: 6, vel: [0, 14, 0], gravidade: 22, vida: 1.1, tam: [0.6, 0.15], cor2: '#ff2a00' });
      fx.fumaca(p1, '#2a2220', 18, 2.6, 1.8, { vel: [0, 4, 0] }); fx.tremer(0.6, 0.5); break;
    case 'pilar': // coluna de energia (Pilar de Fogo, Takt)
      fx.pilar(pos, raio * 0.6, 14, cor, 0.7, 0.65); fx.anel(pos, 0.5, raio, cor, 0.5);
      fx.brilho(p1, cor, 30, { espalhar: raio * 0.4, vel: [0, 9, 0], velEsp: 2, vida: 0.7, tam: [0.5, 0.05] }); break;
    case 'corte': // cortes na frente (Espada de Luz)
      for (let i = 0; i < 2; i++) fx.corte(p1.clone().addScaledVector(c.dirH, raio * 0.45), Math.atan2(c.dirH.x, c.dirH.z), raio, cor, (i - 0.5) * 0.9);
      fx.brilho(p1.clone().addScaledVector(c.dirH, raio * 0.5), cor, 12, { espalhar: raio * 0.3, velEsp: 4, vida: 0.35, tam: [0.4, 0.05] }); break;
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
    case 'areia': { // areia movediça girando (Redemoinho de Areia)
      const d = new THREE.Mesh(GEO.disco, new THREE.MeshBasicMaterial({ color: '#c8a060', transparent: true, opacity: 0.8, depthWrite: false })); d.scale.setScalar(r); d.position.y = 0.08; g.add(d);
      for (let i = 0; i < 3; i++) { const a = new THREE.Mesh(GEO.arco, new THREE.MeshBasicMaterial({ color: '#8a6a3a', transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })); a.scale.setScalar(r * (0.35 + i * 0.25)); a.rotation.y = i * 2.1; a.position.y = 0.1; g.add(a); }
      const buraco = new THREE.Mesh(GEO.disco, new THREE.MeshBasicMaterial({ color: '#3a2a18' })); buraco.scale.setScalar(r * 0.16); buraco.position.y = 0.11; g.add(buraco);
      break;
    }
    case 'escuridao': { // o chão vira escuridão (Mundo das Trevas)
      const d = new THREE.Mesh(GEO.disco, new THREE.MeshBasicMaterial({ color: '#07000c', transparent: true, opacity: 0.88, depthWrite: false })); d.scale.setScalar(r); d.position.y = 0.08; g.add(d);
      const d2 = new THREE.Mesh(GEO.disco, matFx(cor, 0.35)); d2.scale.setScalar(r * 0.7); d2.position.y = 0.1; g.add(d2);
      break;
    }
    case 'rosquinha': { // anéis de mochi que prendem (Rosquinhas de Mochi)
      const mat = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.55 });
      for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.32, 10, 40), mat); t.rotation.x = PI / 2; t.position.y = 0.45 + i * 0.75; t.castShadow = true; t.userData.h = t.position.y; g.add(t); }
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
      g.rotation.y += dt * (p.fx === 'tornado' ? 6 : p.fx === 'buraco' ? 3 : p.fx === 'areia' ? 2.2 : 0.4);
      const chance = (n) => Math.random() < n * dt;
      if (p.fx === 'pedacos') g.children.forEach((m, i) => { if (m.userData.a === undefined) return; const a = m.userData.a + t * 5; m.position.set(Math.cos(a) * r * 0.7, m.userData.h, Math.sin(a) * r * 0.7); m.lookAt(0, m.userData.h, 0); });
      if (p.fx === 'nuvem' && chance(30)) { const a = Math.random() * PI * 2, d = Math.random() * r; fx.fumaca(_p.set(pos.x + Math.cos(a) * d, pos.y + 0.6, pos.z + Math.sin(a) * d), cor, 1, 2.2, 1.6, { vel: [0, 0.3, 0] }); }
      if ((p.fx === 'lava' || p.fx === 'poca') && chance(10)) { fx.brilho(_p.set(pos.x + (Math.random() - 0.5) * r * 1.4, pos.y + 0.2, pos.z + (Math.random() - 0.5) * r * 1.4), '#ffb040', 1, { vel: [0, 2, 0], vida: 0.6, tam: [0.5, 0.1], cor2: '#ff2a00' }); if (Math.random() < 0.3) fx.fumaca(_p, '#3a3030', 1, 1.2, 1.2); }
      if (p.fx === 'tornado' && chance(40)) { const a = Math.random() * PI * 2, h = Math.random() * 8; fx.fumaca(_p.set(pos.x + Math.cos(a) * (r * 0.3 + h * 0.08), pos.y + h, pos.z + Math.sin(a) * (r * 0.3 + h * 0.08)), cor, 1, 1, 0.6, { vel: [-Math.sin(a) * 8, 2, Math.cos(a) * 8] }); }
      if (p.fx === 'buraco' && chance(50)) { const a = Math.random() * PI * 2; fx.brilho(_p.set(pos.x + Math.cos(a) * r, pos.y + 1.5, pos.z + Math.sin(a) * r), cor, 1, { vel: [-Math.cos(a) * r * 1.5, 0, -Math.sin(a) * r * 1.5], vida: 0.6, tam: [0.4, 0.02] }); }
      if (p.fx === 'gravidade' && chance(20)) fx.brilho(_p.set(pos.x + (Math.random() - 0.5) * r * 1.6, pos.y + 8, pos.z + (Math.random() - 0.5) * r * 1.6), cor, 1, { vel: [0, -14, 0], vida: 0.5, tam: [0.3, 0.1] });
      if (p.fx === 'bracos' && chance(1.6)) fx.bracos(pos, r, cor, 4);
      if (p.fx === 'room') g.children[1].rotation.y -= dt * 0.6;
      if (p.fx === 'areia' && chance(24)) { const a = Math.random() * PI * 2, d = r * (0.4 + Math.random() * 0.6); fx.fumaca(_p.set(pos.x + Math.cos(a) * d, pos.y + 0.3, pos.z + Math.sin(a) * d), cor, 1, 1.2, 0.9, { vel: [-Math.cos(a) * d * 0.9 - Math.sin(a) * 4, 0.6, -Math.sin(a) * d * 0.9 + Math.cos(a) * 4] }); }
      if (p.fx === 'escuridao' && chance(36)) { const a = Math.random() * PI * 2, d = Math.random() * r; fx.fumaca(_p.set(pos.x + Math.cos(a) * d, pos.y + 0.2, pos.z + Math.sin(a) * d), '#14041f', 1, 1.6, 1.2, { vel: [0, 2.2, 0] }); if (Math.random() < 0.3) fx.brilho(_p, cor, 1, { vel: [0, 3, 0], vida: 0.6, tam: [0.3, 0.02] }); }
      if (p.fx === 'rosquinha') g.children.forEach((m, i) => { if (m.userData.h !== undefined) { m.position.y = m.userData.h + Math.sin(t * 3 + i) * 0.08; m.scale.setScalar(Math.min(1, t / 0.25)); } });
    },
    fim() {
      if (p.fx === 'room' || p.fx === 'gaiola' || p.fx === 'muros' || p.fx === 'rosquinha') fx.esfera(V(pos.x, pos.y + 1, pos.z), r * 0.9, r * 1.05, cor, 0.3, 0.3);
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
// ícones desenhados (iguais aos do Super Treta BR)
const _icones = {};
function spriteIcone(nome, escala, desenhar, larg = 128) {
  if (!_icones[nome]) {
    const cv = document.createElement('canvas'); cv.width = larg; cv.height = 128;
    desenhar(cv.getContext('2d'));
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.userData.compartilhada = true;
    _icones[nome] = tx;
  }
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: _icones[nome], transparent: true, depthWrite: false }));
  sp.scale.set(escala * larg / 128, escala, 1);
  return sp;
}
const TAU = PI * 2;
const ICONES = {
  mudo: (x) => { // alto-falante cortado
    x.fillStyle = 'rgba(12,10,14,.9)'; x.beginPath(); x.arc(64, 64, 58, 0, TAU); x.fill(); x.lineWidth = 7; x.strokeStyle = '#ff3b3b'; x.stroke();
    x.fillStyle = '#fff'; x.beginPath(); x.moveTo(26, 52); x.lineTo(44, 52); x.lineTo(66, 32); x.lineTo(66, 96); x.lineTo(44, 76); x.lineTo(26, 76); x.closePath(); x.fill();
    x.strokeStyle = '#ff3b3b'; x.lineWidth = 8; x.lineCap = 'round'; x.beginPath(); x.moveTo(78, 50); x.lineTo(100, 78); x.moveTo(100, 50); x.lineTo(78, 78); x.stroke();
  },
  celular: (x) => { // telefone tocando
    x.fillStyle = '#22c55e'; x.beginPath(); x.arc(64, 64, 58, 0, TAU); x.fill(); x.lineWidth = 5; x.strokeStyle = '#eafff0'; x.stroke();
    x.translate(60, 68); x.rotate(-0.8); x.strokeStyle = '#fff'; x.lineCap = 'round'; x.lineWidth = 15; x.beginPath(); x.arc(0, 0, 26, 0.55 * PI, 1.45 * PI); x.stroke();
    x.fillStyle = '#fff'; for (const a of [0.55 * PI, 1.45 * PI]) { x.beginPath(); x.ellipse(Math.cos(a) * 26, Math.sin(a) * 26, 13, 9, a + PI / 2, 0, TAU); x.fill(); }
    x.setTransform(1, 0, 0, 1, 0, 0); x.lineWidth = 5; x.lineCap = 'round'; for (const r of [16, 28]) { x.beginPath(); x.arc(78, 46, r, -1.3, 0.1); x.stroke(); }
  },
  claquete: (x) => { // claquete de clipe
    x.fillStyle = '#1b1b1f'; x.fillRect(14, 50, 100, 64); x.strokeStyle = '#fff'; x.lineWidth = 4; x.strokeRect(14, 50, 100, 64);
    x.save(); x.translate(14, 48); x.rotate(-0.3); x.fillStyle = '#1b1b1f'; x.fillRect(0, -22, 104, 22); x.fillStyle = '#fff';
    for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(8 + i * 21, -22); x.lineTo(19 + i * 21, -22); x.lineTo(11 + i * 21, 0); x.lineTo(i * 21, 0); x.fill(); } x.restore();
    x.fillStyle = '#ff2a2a'; x.beginPath(); x.moveTo(52, 62); x.lineTo(52, 94); x.lineTo(80, 78); x.fill();
    x.font = "700 15px 'Trebuchet MS', sans-serif"; x.fillStyle = '#fff'; x.textAlign = 'center'; x.fillText('CLIP', 64, 109);
  },
};
// palavrões do Souza (os mesmos do Super Treta BR)
const XW = ['CARALHO!', 'FILHA DA PUTA!', 'PORRA!', 'IDIOTA!', 'SEU MERDA!', 'FILHO DO MOLOCH!'];
const balao = (txt) => (x) => { // balão de fala com o palavrão escrito
  x.beginPath(); x.ellipse(128, 54, 120, 40, 0, 0, TAU); x.moveTo(84, 84); x.lineTo(62, 124); x.lineTo(118, 90); x.closePath();
  x.lineWidth = 9; x.strokeStyle = '#111'; x.stroke(); x.fillStyle = '#fff'; x.fill();
  let z = 46; x.textAlign = 'center'; x.textBaseline = 'middle';
  do x.font = `900 ${z}px Impact, 'Arial Black', sans-serif`; while (x.measureText(txt).width > 212 && --z > 14);
  x.fillStyle = '#d61f1f'; x.fillText(txt, 128, 56);
};

// formas dos projéteis novos: guardadas e reaproveitadas (não são descartadas)
const _geoP = {};
function geoP(nome, criar) {
  if (!_geoP[nome]) { _geoP[nome] = criar(); _geoP[nome].userData.compartilhada = true; }
  return _geoP[nome];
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
    // ----- turma -----
    case 'mudo': case 'celular': case 'claquete': g.add(spriteIcone(forma, 1.1 * tam, ICONES[forma])); break;
    case 'balao': case 'balaoG': { const w = XW[(Math.random() * XW.length) | 0]; g.add(spriteIcone('xw' + w, (forma === 'balaoG' ? 2.6 : 1.2) * tam, balao(w), 256)); break; }
    case 'chinelo': { // chinelo azul de tira amarela, girando
      const sola = add(GEO.caixa, new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.6 }), 0, 0, 0, 0.36 * tam * 2, 0.05 * tam * 2, 0.15 * tam * 2);
      add(GEO.caixa, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 }), 0, 0.03 * tam * 2, 0, 0.36 * tam * 2, 0.02 * tam * 2, 0.15 * tam * 2);
      const tira = add(new THREE.TorusGeometry(0.06 * tam * 2, 0.014 * tam * 2, 6, 14, PI), new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.5 }), 0.06 * tam * 2, 0.03 * tam * 2, 0);
      tira.rotation.y = PI / 2; sola.castShadow = true; g.userData.giraY = 30; break;
    }
    case 'mog': { // olhar de mog: anéis dourados que crescem
      const m = new THREE.MeshBasicMaterial({ color: '#ffd65a', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
      const a1 = add(new THREE.TorusGeometry(0.3 * tam * 2, 0.045 * tam * 2, 8, 28), m); const a2 = add(new THREE.TorusGeometry(0.165 * tam * 2, 0.03 * tam * 2, 8, 24), m);
      a1.rotation.y = a2.rotation.y = 0; g.userData.cresce = 1.8; break;
    }
    case 'pacote': { // pacote de internet (Ping 999)
      add(GEO.caixa, new THREE.MeshBasicMaterial({ color: '#39ff88', wireframe: true }), 0, 0, 0, 0.4 * tam * 2, 0.4 * tam * 2, 0.4 * tam * 2);
      add(GEO.caixa, new THREE.MeshStandardMaterial({ color: '#a855f7', emissive: '#5b21b6', emissiveIntensity: 1.1 }), 0, 0, 0, 0.22 * tam * 2, 0.22 * tam * 2, 0.22 * tam * 2);
      g.userData.giraTudo = 12; break;
    }
    // ----- frutas (habilidades V e F) -----
    case 'passaro': { // faisão de gelo (bico para +Z, asas batendo)
      const m = std(cor, 0.7, { transparent: true, opacity: 0.88 });
      add(GEO.esfera, m, 0, 0, 0, 0.32 * tam, 0.3 * tam, 0.6 * tam);
      add(GEO.esfera, m, 0, 0.18 * tam, 0.45 * tam, 0.2 * tam, 0.2 * tam, 0.24 * tam);
      add(geoP('bico', () => new THREE.ConeGeometry(0.12, 0.45, 6).rotateX(PI / 2)), m, 0, 0.16 * tam, 0.75 * tam, tam, tam, tam);
      for (let i = -1; i <= 1; i++) add(geoP('pena', () => new THREE.ConeGeometry(0.08, 0.9, 4).rotateX(-PI / 2)), m, i * 0.12 * tam, 0, -0.78 * tam, tam, tam, tam).rotation.y = i * 0.25;
      g.userData.asas = [-1, 1].map((l) => {
        const piv = new THREE.Group(); piv.position.set(l * 0.25 * tam, 0.05 * tam, 0); g.add(piv);
        const asa = new THREE.Mesh(geoP('asa' + l, () => new THREE.ConeGeometry(0.35, 1.4, 4).rotateZ(-l * PI / 2)), m);
        asa.scale.set(tam, tam * 0.25, tam); asa.position.x = l * 0.7 * tam; piv.add(asa); return piv;
      });
      break;
    }
    case 'morcego': { // morcego de sombra
      const m = new THREE.MeshStandardMaterial({ color: '#1a1024', emissive: cor, emissiveIntensity: 0.6, roughness: 0.6, side: THREE.DoubleSide });
      add(GEO.esfera, m, 0, 0, 0, 0.16 * tam, 0.14 * tam, 0.22 * tam);
      for (const l of [-1, 1]) add(GEO.cone, m, l * 0.08 * tam, 0.1 * tam, 0.08 * tam, 0.05 * tam, 0.16 * tam, 0.05 * tam);
      for (const l of [-1, 1]) add(GEO.esfera, new THREE.MeshBasicMaterial({ color: '#ff3b5c' }), l * 0.06 * tam, 0.04 * tam, 0.2 * tam, 0.03 * tam, 0.03 * tam, 0.02 * tam);
      g.userData.asas = [-1, 1].map((l) => {
        const piv = new THREE.Group(); piv.position.x = l * 0.12 * tam; g.add(piv);
        const asa = new THREE.Mesh(geoP('morc' + l, () => {
          const f = new THREE.Shape(); f.moveTo(0, 0.12); f.lineTo(0.55, 0.2); f.lineTo(0.45, 0.02); f.lineTo(0.32, -0.08); f.lineTo(0.2, 0); f.lineTo(0.08, -0.1); f.lineTo(0, -0.08);
          const geo = new THREE.ShapeGeometry(f).rotateX(PI / 2); if (l < 0) geo.scale(-1, 1, 1); return geo;
        }), m);
        asa.scale.setScalar(tam); piv.add(asa); return piv;
      });
      g.userData.bate = 26; break;
    }
    case 'cao': { // cabeça de cão de magma (Cão de Magma)
      const m = new THREE.MeshStandardMaterial({ color: '#3a1208', emissive: cor, emissiveIntensity: 1.1, roughness: 0.7 });
      const brasa = std('#ffb040', 1.6);
      add(GEO.esfera, m, 0, 0, 0, 0.55 * tam, 0.5 * tam, 0.6 * tam);
      add(GEO.caixa, m, 0, -0.08 * tam, 0.55 * tam, 0.45 * tam, 0.3 * tam, 0.6 * tam);
      add(GEO.caixa, brasa, 0, -0.26 * tam, 0.6 * tam, 0.4 * tam, 0.08 * tam, 0.5 * tam);
      add(GEO.esfera, new THREE.MeshBasicMaterial({ color: '#1a0805' }), 0, 0.02 * tam, 0.86 * tam, 0.09 * tam, 0.07 * tam, 0.05 * tam);
      for (const l of [-1, 1]) {
        add(GEO.cone, m, l * 0.3 * tam, 0.38 * tam, -0.1 * tam, 0.16 * tam, 0.42 * tam, 0.16 * tam).rotation.z = -l * 0.3;
        add(GEO.esfera, brasa, l * 0.22 * tam, 0.16 * tam, 0.46 * tam, 0.08 * tam, 0.06 * tam, 0.05 * tam);
      }
      break;
    }
    case 'baiacu': { // baiacu de veneno, cheio de espinhos (Baiacu Tóxico)
      const m = new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: 0.6, roughness: 0.4, transparent: true, opacity: 0.92 });
      add(GEO.esfera, m, 0, 0, 0, 0.5 * tam, 0.45 * tam, 0.5 * tam);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * PI * 2, el = ((i % 3) - 1) * 0.6, d = V(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el));
        add(GEO.cone, m, d.x * 0.42 * tam, d.y * 0.38 * tam, d.z * 0.42 * tam, 0.07 * tam, 0.3 * tam, 0.07 * tam).quaternion.setFromUnitVectors(V(0, 1, 0), d);
      }
      for (const l of [-1, 1]) add(GEO.esfera, new THREE.MeshBasicMaterial({ color: '#ffffff' }), l * 0.2 * tam, 0.15 * tam, 0.42 * tam, 0.09 * tam, 0.09 * tam, 0.06 * tam);
      break;
    }
    default: // bola de energia
      add(GEO.esfera, matFx(cor, 0.85), 0, 0, 0, 0.5 * tam, 0.5 * tam, 0.5 * tam);
      add(GEO.esfera, matFx('#ffffff', 0.9), 0, 0, 0, 0.25 * tam, 0.25 * tam, 0.25 * tam);
  }
  return g;
}
