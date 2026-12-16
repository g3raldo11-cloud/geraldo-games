// ============================================================
// Armas: modelo na mão, orientação durante os golpes e o ataque
// com clique (espadas em arco, armas de fogo com tiro certeiro).
// ============================================================
import * as THREE from 'three';
import { criarArma } from '../modelos.js';
import { fx } from './efeitos.js';
import { causarDano, noCone, naLinha } from './combate.js';
import { acao, agendar } from './poderes.js';
import { alturaChao } from '../mundo/terreno.js';
import { removerObj } from './efeitos.js';

const PI = Math.PI;
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Coloca (ou troca) o modelo da arma nas mãos do personagem
export function equiparModelo(char, cfg) {
  if (char.armas) { for (const k in char.armas) removerObj(char.armas[k]); }
  char.armas = {};
  char.armaCfg = cfg || null;
  if (!cfg) return;
  char.armas.D = criarArma(cfg.modelo); char.maoD.add(char.armas.D);
  if (cfg.modelo === 'duplas') { char.armas.E = criarArma(cfg.modelo); char.maoE.add(char.armas.E); }
}

// ---------- Orientação no mundo (calculada todo quadro) ----------
const _q = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _m = new THREE.Matrix4();
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
const _f = new THREE.Vector3(), _d = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
function orientar(g, dir, lado) {
  _z.copy(dir).normalize();
  _x.copy(lado).addScaledVector(_z, -lado.dot(_z));
  if (_x.lengthSq() < 1e-6) _x.set(1, 0, 0).addScaledVector(_z, -_z.x);
  _x.normalize(); _y.crossVectors(_z, _x);
  _m.makeBasis(_x, _y, _z); _q.setFromRotationMatrix(_m);
  g.parent.getWorldQuaternion(_qp).invert();
  g.quaternion.copy(_qp.multiply(_q));
}
// st: { acao, pitch } ; rot = para onde o corpo olha ; mira = direção do tiro
export function orientarArmas(char, rot, acaoAtual, mira) {
  const cfg = char.armaCfg;
  if (!cfg || !char.armas.D) return;
  char.grupo.updateMatrixWorld(); // aplica a pose antes de calcular
  _f.set(Math.sin(rot), 0, Math.cos(rot));
  const dir = _d, lado = new THREE.Vector3(-_f.z, 0, _f.x); // lado = direita do corpo
  const a = acaoAtual;
  if (cfg.tipo === 'arma') {
    if (a && a.tipo === 'tiro' && mira) dir.copy(mira); else dir.copy(_f).multiplyScalar(0.55).addScaledVector(_up, -0.83);
    orientar(char.armas.D, dir, lado);
    return;
  }
  for (const L of ['D', 'E']) {
    const g = char.armas[L];
    if (!g) continue;
    const s = L === 'D' ? 1 : -1;
    let ang = 0.9; // repouso: lâmina para a frente e para baixo
    let plano = 'vertical';
    if (a && a.tipo === 'espada') {
      const k = Math.min(1, a.k);
      const atraso = L === 'E' ? 0.15 : 0;
      const e = suave(0.25 + atraso, 0.5 + atraso, k) * (1 - suave(0.7 + atraso, 1, k)), r = suave(0, 0.3, k) * (1 - suave(0.3, 0.5, k));
      if (a.variante === 1 && L === 'D') { // corte de lado: varre da direita para a esquerda
        const psi = 1.3 * r - 1.1 * e + 0.2 * (1 - e) * (1 - r);
        dir.copy(_f).multiplyScalar(Math.cos(psi)).addScaledVector(lado, Math.sin(psi) * s).addScaledVector(_up, -0.1);
        orientar(g, dir, _up);
        continue;
      }
      ang = 0.9 - 3.1 * r - 0.65 * e; // levanta (lâmina para trás) e desce até a frente
      plano = 'vertical';
    }
    if (a && (a.tipo === 'soco' || a.tipo === 'rajada')) ang = 0.2;
    // ang: 0 = para a frente, + para baixo, - para cima/atrás
    dir.copy(_f).multiplyScalar(Math.cos(ang)).addScaledVector(_up, -Math.sin(ang)).addScaledVector(lado, s * 0.12);
    orientar(g, dir, lado);
  }
}

// Ponta do cano (para o tiro sair do lugar certo)
export function pontaDoCano(char) {
  const g = char.armas?.D;
  if (!g || !g.userData.cano) return null;
  return g.localToWorld(g.userData.cano.clone());
}

// ---------- Ataque com clique ----------
// quem: entidade (jogador); mira: { pos, dir, alvo }; mult: multiplicador de dano
// Devolve o tempo até o próximo ataque.
export function atacar(quem, cfg, mira, mult, danoSoco) {
  const dirH = new THREE.Vector3(mira.dir.x, 0, mira.dir.z);
  if (dirH.lengthSq() < 1e-4) dirH.set(Math.sin(quem.rot), 0, Math.cos(quem.rot));
  dirH.normalize();
  quem.rot = Math.atan2(dirH.x, dirH.z);
  const o = new THREE.Vector3(quem.x, quem.y + quem.altura * 0.6, quem.z);
  if (!cfg) { // socos
    quem.ladoSoco = quem.ladoSoco === 'E' ? 'D' : 'E';
    acao(quem, 'soco', 0.34, { lado: quem.ladoSoco });
    agendar(0.12, () => {
      const hits = naLinha(quem.time, o.set(quem.x, quem.y + quem.altura * 0.6, quem.z), dirH, 2.3, 1.5);
      for (const { e } of hits.slice(0, 2)) {
        causarDano(e, danoSoco * mult, { de: quem, tipo: 'soco', empurrao: 3, dir: dirH });
        fx.faiscas(new THREE.Vector3(e.x, e.y + e.altura * 0.6, e.z), '#ffffff', 6, 4, 0.25);
      }
    });
    return 0.38;
  }
  if (cfg.tipo === 'espada') {
    quem.variante = ((quem.variante || 0) + 1) % 2;
    const v = quem.variante;
    acao(quem, 'espada', Math.max(0.3, cfg.cadencia * 0.95), { variante: v, lado: 'E' });
    agendar(Math.min(0.16, cfg.cadencia * 0.4), () => {
      const c = new THREE.Vector3(quem.x, quem.y + quem.altura * 0.6, quem.z);
      const alvos = noCone(quem.time, c, dirH, cfg.alcance, cfg.largo ? 1.3 : 0.85);
      for (const e of alvos) {
        causarDano(e, cfg.dano * mult, { de: quem, tipo: 'espada', empurrao: cfg.largo ? 7 : 2.5, dir: dirH });
        fx.faiscas(new THREE.Vector3(e.x, e.y + e.altura * 0.6, e.z), '#ffffff', 10, 5, 0.3);
      }
      const p = c.clone().addScaledVector(dirH, cfg.alcance * 0.45);
      fx.corte(p, quem.rot, cfg.alcance * 0.75, cfg.largo ? '#ffd27a' : '#ffffff', v === 1 ? 0 : 1.25);
      if (cfg.modelo === 'duplas') agendar(0.08, () => fx.corte(p, quem.rot, cfg.alcance * 0.7, '#bfefff', v === 1 ? 1.25 : 0.1));
    });
    return cfg.cadencia;
  }
  // arma de fogo: tiro certeiro (raio) com rastro
  acao(quem, 'tiro', 0.5, { lado: 'E' });
  agendar(0.05, () => {
    const boca = (quem.char && pontaDoCano(quem.char)) || o.clone().addScaledVector(dirH, 0.8);
    let alvoPos = mira.pos.clone();
    const dir = alvoPos.clone().sub(boca).normalize();
    const hits = naLinha(quem.time, boca, dir, cfg.alcance, 0.7);
    let fim = boca.clone().addScaledVector(dir, cfg.alcance);
    for (let t = 1; t < cfg.alcance; t += 1) { const q = boca.clone().addScaledVector(dir, t); if (q.y < Math.max(alturaChao(q.x, q.z), -0.3)) { fim = q; break; } }
    if (hits.length && hits[0].t < boca.distanceTo(fim)) {
      const e = hits[0].e;
      fim = boca.clone().addScaledVector(dir, hits[0].t);
      causarDano(e, cfg.dano * mult, { de: quem, tipo: 'tiro', empurrao: cfg.modelo === 'mosquete' ? 6 : 2, dir });
      fx.faiscas(fim, '#ffd27a', 10, 5, 0.3);
    } else fx.fumaca(fim, '#a09080', 3, 0.6, 0.6);
    fx.feixe(boca, fim, '#ffe2a0', 0.05, 0.12);
    fx.esfera(boca, 0.05, 0.35, '#ffcc66', 0.12, 0.9);
    fx.fumaca(boca, '#cfcfcf', 4, 0.5, 0.9);
  });
  return cfg.cadencia;
}
