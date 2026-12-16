// ============================================================
// Animação dos personagens (jogador, inimigos, chefes, aliados).
// Mexe nos pivôs de char.partes: bracoE/D, cotoveloE/D, pernaE/D,
// joelhoE/D, cabeca e tronco.
// Lado "E" = braço direito do personagem (é a mão que segura a arma).
//
// st (estado): { modo, vel, fase, acao: { tipo, k (0..1), lado } }
//   modo: 'chao' | 'ar' | 'nado' | 'afundando' | 'barco' | 'cavalo'
//         | 'voo' | 'parado' (paralisado) | 'congelado' | 'morto'
// ============================================================
const PI = Math.PI;
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// curva de golpe: 0 → 1 (golpe) → 0, com preparação antes
const golpe = (k, ini = 0.22, pico = 0.42, fim = 0.62) => suave(ini, pico, k) * (1 - suave(fim, 1, k));
const prep = (k, pico = 0.42) => suave(0, pico * 0.6, k) * (1 - suave(pico * 0.6, pico, k));
// abrir o braço para o lado (E e D giram em sentidos opostos)
const abrir = (p, lado, ang) => { p['braco' + lado].rotation.z = lado === 'E' ? -ang : ang; };
const outro = (l) => (l === 'E' ? 'D' : 'E');

// giro do corpo inteiro durante um golpe (meia-lua): ângulo extra em volta do eixo vertical
export function giroAcao(a) {
  if (!a?.giro) return 0;
  return -suave(0.05, 0.8, Math.min(1, a.k)) * PI * 2 * a.giro;
}

export function zerarPose(p) {
  for (const n of ['bracoE', 'bracoD', 'pernaE', 'pernaD', 'cabeca', 'tronco']) p[n].rotation.set(0, 0, 0);
  p.cotoveloE.rotation.x = p.cotoveloD.rotation.x = -0.12;
  p.joelhoE.rotation.x = p.joelhoD.rotation.x = 0;
}

export function animar(char, st, t, dt) {
  const p = char.partes;
  if (st.modo === 'congelado') return; // fica parado na última pose
  zerarPose(p);
  const v = Math.min(1, (st.vel || 0) / 12);
  switch (st.modo) {
    case 'barco': // segurando o leme
      p.bracoE.rotation.x = p.bracoD.rotation.x = -0.9; p.cotoveloE.rotation.x = p.cotoveloD.rotation.x = -0.5;
      break;
    case 'cavalo': { // montado: pernas abertas e dobradas, mãos nas rédeas
      const b = Math.sin(t * 9) * 0.05 * v;
      p.pernaE.rotation.set(-1.15, 0, -0.42); p.pernaD.rotation.set(-1.15, 0, 0.42);
      p.joelhoE.rotation.x = p.joelhoD.rotation.x = 1.45;
      p.bracoE.rotation.x = p.bracoD.rotation.x = -0.75 + b; p.cotoveloE.rotation.x = p.cotoveloD.rotation.x = -0.9;
      p.tronco.rotation.x = 0.12 + v * 0.15;
      break;
    }
    case 'nado': {
      const c = t * 5;
      p.bracoE.rotation.x = -2.5 + Math.sin(c) * 0.7; p.bracoD.rotation.x = -2.5 + Math.sin(c + PI) * 0.7;
      p.cotoveloE.rotation.x = p.cotoveloD.rotation.x = -0.3;
      p.pernaE.rotation.x = Math.sin(c * 1.5) * 0.4; p.pernaD.rotation.x = -Math.sin(c * 1.5) * 0.4;
      p.joelhoE.rotation.x = Math.max(0, Math.sin(c * 1.5)) * 0.6; p.joelhoD.rotation.x = Math.max(0, -Math.sin(c * 1.5)) * 0.6;
      break;
    }
    case 'afundando': { // debatendo os braços (quem comeu fruta não nada)
      const c = t * 9;
      p.bracoE.rotation.x = -2.6 + Math.sin(c) * 0.5; p.bracoD.rotation.x = -2.6 + Math.sin(c + 2) * 0.5;
      abrir(p, 'E', 0.5 + Math.sin(c * 0.7) * 0.3); abrir(p, 'D', 0.5 + Math.cos(c * 0.7) * 0.3);
      p.pernaE.rotation.x = Math.sin(c) * 0.5; p.pernaD.rotation.x = -Math.sin(c) * 0.5;
      p.cabeca.rotation.x = -0.4;
      break;
    }
    case 'voo': { // voando: corpo inclinado, um punho para a frente
      p.tronco.rotation.x = 0.25 + v * 0.35;
      p.bracoE.rotation.x = -2.9 * v - 0.3; p.cotoveloE.rotation.x = -0.1;
      p.bracoD.rotation.x = 0.35; abrir(p, 'D', 0.25); p.cotoveloD.rotation.x = -0.3;
      p.pernaE.rotation.x = 0.15 + Math.sin(t * 2) * 0.05; p.pernaD.rotation.x = 0.35; p.joelhoD.rotation.x = 0.5;
      p.cabeca.rotation.x = -0.25 * v;
      break;
    }
    case 'ar':
      p.bracoE.rotation.x = -1.6; p.bracoD.rotation.x = -1.6; p.cotoveloE.rotation.x = p.cotoveloD.rotation.x = -0.5;
      p.pernaE.rotation.x = -0.5; p.pernaD.rotation.x = 0.2; p.joelhoE.rotation.x = 0.9; p.joelhoD.rotation.x = 0.3;
      break;
    case 'parado': // paralisado: duro, tremendo um pouco
      p.bracoE.rotation.x = p.bracoD.rotation.x = 0.05; abrir(p, 'E', 0.12); abrir(p, 'D', 0.12);
      p.cabeca.rotation.z = Math.sin(t * 30) * 0.03;
      break;
    case 'morto':
      p.bracoE.rotation.x = p.bracoD.rotation.x = -0.4; abrir(p, 'E', 0.9); abrir(p, 'D', 0.9);
      break;
    default: { // andando / correndo / parado
      st.fase = (st.fase || 0) + (st.vel || 0) * 0.075 * (dt * 60);
      const amp = Math.min(0.85, (st.vel || 0) / 10), s1 = Math.sin(st.fase);
      p.pernaE.rotation.x = s1 * amp; p.pernaD.rotation.x = -s1 * amp;
      p.joelhoE.rotation.x = Math.max(0, -Math.cos(st.fase)) * amp * 1.1; p.joelhoD.rotation.x = Math.max(0, Math.cos(st.fase)) * amp * 1.1;
      p.bracoE.rotation.x = -s1 * amp * 0.9; p.bracoD.rotation.x = s1 * amp * 0.9;
      p.cotoveloE.rotation.x = p.cotoveloD.rotation.x = -0.12 - amp * 0.8;
      p.tronco.rotation.x = amp * 0.14; p.tronco.rotation.y = s1 * amp * 0.12;
      if (v < 0.02) {
        p.bracoE.rotation.x = Math.sin(t * 1.6) * 0.02; p.bracoD.rotation.x = -Math.sin(t * 1.6) * 0.02;
        p.cabeca.rotation.y = Math.sin(t * 0.4) * 0.15;
        p.joelhoE.rotation.x = p.joelhoD.rotation.x = 0; p.cotoveloE.rotation.x = p.cotoveloD.rotation.x = -0.12;
      }
    }
  }
  if (st.arma && !st.acao && (st.modo === 'chao' || st.modo === 'cavalo')) poseArma(p, st.arma);
  if (st.acao) aplicarAcao(p, st.acao, t, st);
}

// Segurando a arma (sem atacar)
function poseArma(p, arma) {
  if (arma.tipo === 'arma') { p.cotoveloE.rotation.x = Math.min(p.cotoveloE.rotation.x, -0.9); return; }
  p.cotoveloE.rotation.x = Math.min(p.cotoveloE.rotation.x, -0.7);
  if (arma.modelo === 'duplas') p.cotoveloD.rotation.x = Math.min(p.cotoveloD.rotation.x, -0.7);
  if (arma.modelo === 'espadao') { p.bracoE.rotation.x -= 0.25; p.cotoveloE.rotation.x = -1.1; }
}

// ---------- Poses da turma (as mesmas do Super Treta BR) ----------
// R = braço/perna direitos (lado E aqui), L = esquerdos (lado D).
// aRx/aLx: braço para a frente (negativo levanta), aRz/aLz: abre para o lado,
// eR/eL: cotovelo, lRx/lLx e lRz/lLz: pernas, kR/kL: joelhos,
// cx/cy/cz: tronco, hx/hy: cabeça.
const AG = { cx: 0.38, cy: 0.3, hx: -0.32, hy: -0.25, aRx: -0.95, aRz: 0.15, eR: -1.9, aLx: -0.6, aLz: 0.25, eL: -2.3, lRx: -1.0, lRz: 0.12, kR: 1.5, lLx: -0.4, lLz: 0.18, kL: 1.5 };
const POSES = {
  agach: AG,
  gancho: { cx: -0.3, cy: 0.6, hx: -0.35, hy: -0.3, aRx: -2.7, aRz: 0.05, eR: -0.75, aLx: -0.6, aLz: 0.3, eL: -2.2, lRx: -0.35, kR: 0.55, lLx: 0.3, kL: 0.35 },
  meialua: { cx: -0.2, lRx: -0.4, lRz: 1.25, kR: 0.05, aRx: -0.2, aRz: 1.2, aLx: -0.2, aLz: 1.2, eR: -0.2, eL: -0.2, lLx: 0.1, kL: 0.2 },
  flex: { cx: -0.06, hx: -0.18, aLx: -1.57, aLz: 1.35, eL: -1.95, aRx: -1.57, aRz: 1.35, eR: -1.95, lLx: 0.06, lRx: -0.06, lLz: 0.2, lRz: 0.2, kL: 0.1, kR: 0.1 },
  poder: { cx: -0.3, hx: -0.45, aRx: -0.5, aRz: 1.3, eR: -0.5, aLx: -0.5, aLz: 1.3, eL: -0.5, lRx: -0.3, lRz: 0.3, kR: 0.4, lLx: 0.3, lLz: 0.3, kL: 0.4 },
  mog: { cx: -0.14, cy: 0.25, hx: -0.28, hy: -0.25, aRx: -1.2, aRz: -0.42, eR: -2.2, aLx: -1.1, aLz: -0.48, eL: -2.2, lRx: -0.2, lRz: 0.12, kR: 0.15, lLx: 0.2, lLz: 0.12, kL: 0.15 },
  apontar: { hx: -0.4, cx: -0.15, aRx: -3, aRz: 0.2, eR: -0.05, aLx: -0.3, aLz: 0.45, eL: -0.5, lRx: -0.48, lRz: 0.07, kR: 0.6, lLx: 0.38, lLz: 0.07, kL: 0.42 },
  snap: { cx: 0.13, cy: 0.5, hx: 0.05, hy: -0.5, aRx: -1.7, aRz: 0.35, eR: -0.9, aLx: -0.72, aLz: 0.24, eL: -2.35, lRx: -0.48, lRz: 0.07, kR: 0.6, lLx: 0.38, lLz: 0.07, kL: 0.42 },
  parrem: { cx: -0.1, cy: -0.6, hx: 0.05, hy: -0.36, aRx: -2.8, aRz: 0.3, eR: -1.3, aLx: -1, eL: -0.6, lRx: -0.48, lRz: 0.07, kR: 0.6, lLx: 0.38, lLz: 0.07, kL: 0.42 },
  arrem: { cx: 0.3, cy: 0.65, hy: -0.6, aRx: -1.4, aRz: 0.1, eR: -0.1, aLx: 0.3, eL: -0.4, lRx: -0.48, lRz: 0.07, kR: 0.6, lLx: 0.38, lLz: 0.07, kL: 0.42 },
  coice: { cx: 1.05, hx: -0.6, lRx: 1.35, lRz: 0.05, kR: 0.05, lLx: -0.15, kL: 0.4, aRx: -1.3, aLx: -1.3, eR: -0.2, eL: -0.2, aRz: 0.1, aLz: 0.1 },
  voosoco: { cx: 0.95, hx: -0.9, aRx: -3.0, aRz: 0.08, eR: -0.05, aLx: 0.35, aLz: 0.2, eL: -0.35, lRx: 0.3, lRz: 0.05, kR: 0.35, lLx: 0.1, lLz: 0.05, kL: 0.15 },
  bicada: { cx: 0.75, hx: 0.55, aRx: 0.9, aRz: 0.35, eR: -0.2, aLx: 0.9, aLz: 0.35, eL: -0.2, lRx: -0.6, kR: 0.8, lLx: 0.4, kL: 0.3 },
  telefone: { cx: 0.05, cy: 0.25, hy: -0.3, hx: 0.1, aRx: -0.7, aRz: 0.75, eR: -2.75, aLx: -1.5, aLz: 0.1, eL: -0.3, lRx: -0.2, kR: 0.2, lLx: 0.2, kL: 0.2 },
};
// aplica a pose P misturada com peso k por cima da pose atual
function poseST(p, P, k) {
  if (k <= 0) return;
  const m = (r, eixo, v) => { r[eixo] += (v - r[eixo]) * k; };
  m(p.tronco.rotation, 'x', P.cx || 0); m(p.tronco.rotation, 'y', P.cy || 0); m(p.tronco.rotation, 'z', P.cz || 0);
  m(p.cabeca.rotation, 'x', P.hx || 0); m(p.cabeca.rotation, 'y', P.hy || 0);
  m(p.bracoE.rotation, 'x', P.aRx || 0); m(p.bracoE.rotation, 'z', -(P.aRz || 0)); m(p.cotoveloE.rotation, 'x', P.eR ?? -0.12);
  m(p.bracoD.rotation, 'x', P.aLx || 0); m(p.bracoD.rotation, 'z', P.aLz || 0); m(p.cotoveloD.rotation, 'x', P.eL ?? -0.12);
  m(p.pernaE.rotation, 'x', P.lRx || 0); m(p.pernaE.rotation, 'z', -(P.lRz || 0)); m(p.joelhoE.rotation, 'x', P.kR || 0);
  m(p.pernaD.rotation, 'x', P.lLx || 0); m(p.pernaD.rotation, 'z', P.lLz || 0); m(p.joelhoD.rotation, 'x', P.kL || 0);
}
// curva para poses mantidas (entra rápido, segura, sai no fim)
const segura = (k, ini = 0.15, fim = 0.85) => suave(0, ini, k) * (1 - suave(fim, 1, k));

// Golpes e gestos por cima da pose básica
function aplicarAcao(p, a, t, st) {
  const k = Math.min(1, a.k), L = a.lado || 'E', O = outro(L);
  switch (a.tipo) {
    case 'gancho': // agacha e sobe com o punho (gancho do Bennet, Decolagem do Omni)
      poseST(p, POSES.agach, prep(k, 0.4) * 0.9);
      poseST(p, POSES.gancho, golpe(k, 0.25, 0.42, 0.8));
      break;
    case 'meialua': poseST(p, POSES.meialua, segura(k, 0.12, 0.8)); break; // o corpo gira (acao.giro)
    case 'flex': poseST(p, POSES.flex, segura(k, 0.12, 0.88)); break;
    case 'poder': poseST(p, POSES.agach, prep(k, 0.45)); poseST(p, POSES.poder, golpe(k, 0.3, 0.45, 0.85)); break;
    case 'mog': poseST(p, POSES.mog, segura(k)); p.cabeca.rotation.x -= 0.15 * segura(k); break;
    case 'apontar': poseST(p, POSES.apontar, segura(k, 0.12, 0.8)); break;
    case 'snap': poseST(p, POSES.snap, golpe(k, 0.1, 0.3, 0.85)); break;
    case 'arremesso': poseST(p, POSES.parrem, prep(k, 0.4)); poseST(p, POSES.arrem, golpe(k, 0.25, 0.4, 0.85)); break;
    case 'coice': poseST(p, POSES.coice, golpe(k, 0.15, 0.35, 0.8)); break;
    case 'voosoco': poseST(p, POSES.voosoco, segura(k, 0.1, 0.9)); break;
    case 'bicada': poseST(p, POSES.bicada, segura(k, 0.1, 0.85)); break;
    case 'telefone': poseST(p, POSES.telefone, segura(k, 0.12, 0.85)); break;
    case 'soco': {
      const e = golpe(k), r = prep(k);
      p['braco' + L].rotation.x = 0.35 * r - 1.5 * e - 0.25 * (1 - e) * (1 - r);
      p['cotovelo' + L].rotation.x = -1.8 * (1 - e) - 0.05;
      p['braco' + O].rotation.x = -0.55; p['cotovelo' + O].rotation.x = -1.9; // guarda
      p.tronco.rotation.y = (L === 'E' ? 1 : -1) * (0.45 * e - 0.2 * r);
      p.tronco.rotation.x = 0.1 * e;
      break;
    }
    case 'rajada': { // socos muito rápidos alternados
      const c = t * 26;
      for (const l of ['E', 'D']) {
        const e = Math.max(0, Math.sin(c + (l === 'E' ? 0 : PI)));
        p['braco' + l].rotation.x = -0.4 - e * 1.15; p['cotovelo' + l].rotation.x = -1.7 * (1 - e) - 0.05;
        abrir(p, l, 0.05 + e * 0.1);
      }
      p.tronco.rotation.y = Math.sin(c) * 0.25; p.tronco.rotation.x = 0.12;
      break;
    }
    case 'espada': { // golpe de espada: levanta e corta na diagonal
      const e = golpe(k, 0.25, 0.5, 0.7), r = suave(0, 0.3, k) * (1 - suave(0.3, 0.5, k));
      const horiz = a.variante === 1;
      if (horiz) { // corte de lado
        p['braco' + L].rotation.x = -1.35;
        abrir(p, L, 1.1 * r + 0.2 - 1.3 * e);
        p['cotovelo' + L].rotation.x = -0.9 * r - 0.15;
        p.tronco.rotation.y = (L === 'E' ? -1 : 1) * (0.5 * r - 0.6 * e);
      } else { // corte de cima para baixo
        p['braco' + L].rotation.x = -2.7 * r - 1.25 * e - 0.3 * (1 - e) * (1 - r);
        abrir(p, L, 0.25 * r);
        p['cotovelo' + L].rotation.x = -1.1 * r - 0.1;
        p.tronco.rotation.x = 0.3 * e - 0.12 * r;
        p.tronco.rotation.y = (L === 'E' ? 1 : -1) * 0.25 * e;
      }
      if (st.arma?.modelo === 'duplas') { // a outra mão acompanha, atrasada
        const e2 = golpe(k, 0.4, 0.65, 0.85);
        p['braco' + O].rotation.x = -1.3 * e2 - 0.3; abrir(p, O, 0.9 - 1.1 * e2); p['cotovelo' + O].rotation.x = -0.4;
      } else if (st.arma?.modelo === 'espadao') { // as duas mãos no cabo
        p['braco' + O].rotation.x = p['braco' + L].rotation.x + 0.1; p['cotovelo' + O].rotation.x = -1.0;
        abrir(p, O, -0.35);
      } else { p['braco' + O].rotation.x = 0.2; abrir(p, O, 0.25); }
      p.pernaE.rotation.x = -0.25 * e; p.joelhoE.rotation.x = 0.3 * e;
      break;
    }
    case 'tiro': { // braço esticado mirando
      const recuo = Math.max(0, 1 - k * 5) * 0.25;
      p.bracoE.rotation.x = -1.5 - (st.pitch || 0) * 0.8 + recuo; p.cotoveloE.rotation.x = -0.05 - recuo;
      if (st.arma?.modelo === 'mosquete') { p.bracoD.rotation.x = -1.25 - (st.pitch || 0) * 0.8; p.cotoveloD.rotation.x = -0.7; abrir(p, 'D', -0.45); }
      p.tronco.rotation.y = 0.15;
      break;
    }
    case 'lancar': { // empurra as mãos para a frente (soltando um poder)
      const e = golpe(k, 0.15, 0.35, 0.7), r = prep(k, 0.35);
      for (const l of ['E', 'D']) {
        p['braco' + l].rotation.x = 0.3 * r - 1.45 * e; p['cotovelo' + l].rotation.x = -1.5 * (1 - e) - 0.1;
        abrir(p, l, -0.15 * e);
      }
      p.tronco.rotation.x = 0.15 * e - 0.1 * r;
      break;
    }
    case 'area': { // levanta os braços e bate no chão
      const sobe = suave(0, 0.35, k) * (1 - suave(0.35, 0.55, k)), bate = suave(0.35, 0.55, k) * (1 - suave(0.75, 1, k));
      for (const l of ['E', 'D']) { p['braco' + l].rotation.x = -2.9 * sobe - 0.9 * bate; abrir(p, l, 0.3 * sobe); p['cotovelo' + l].rotation.x = -0.3; }
      p.tronco.rotation.x = 0.4 * bate - 0.15 * sobe;
      p.joelhoE.rotation.x = p.joelhoD.rotation.x = 0.7 * bate; p.pernaE.rotation.x = p.pernaD.rotation.x = -0.5 * bate;
      break;
    }
    case 'chute': {
      const e = golpe(k), r = prep(k);
      p.pernaE.rotation.x = 0.3 * r - 1.6 * e; p.joelhoE.rotation.x = 1.4 * r + 0.1 * e + 1.2 * (1 - e) * (1 - r) * 0;
      p.bracoE.rotation.x = 0.5 * e; p.bracoD.rotation.x = -0.6 * e; abrir(p, 'E', 0.5 * e); abrir(p, 'D', 0.5 * e);
      p.tronco.rotation.x = -0.25 * e;
      break;
    }
    case 'barrigada': { // inclina para trás e joga a barriga para a frente
      const e = golpe(k, 0.15, 0.4, 0.8), r = prep(k, 0.4);
      p.tronco.rotation.x = 0.25 * r - 0.45 * e;
      for (const l of ['E', 'D']) { p['braco' + l].rotation.x = 0.7 * e; abrir(p, l, 0.6 * e); }
      p.pernaE.rotation.x = -0.4 * e; p.joelhoE.rotation.x = 0.4 * e;
      break;
    }
    case 'investida': // correndo com os braços para trás
      p.tronco.rotation.x = 0.45;
      p.bracoE.rotation.x = p.bracoD.rotation.x = 0.9; abrir(p, 'E', 0.2); abrir(p, 'D', 0.2);
      p.pernaE.rotation.x = Math.sin(t * 22) * 0.9; p.pernaD.rotation.x = -Math.sin(t * 22) * 0.9;
      p.joelhoE.rotation.x = p.joelhoD.rotation.x = 0.6;
      break;
    case 'provocar': { // "vem, vem!" com a mão, cabeça de lado
      p.bracoD.rotation.x = -1.3; abrir(p, 'D', -0.1); p.cotoveloD.rotation.x = -0.4 - Math.max(0, Math.sin(t * 10)) * 1.2;
      p.bracoE.rotation.x = 0.1; abrir(p, 'E', 0.15); p.cotoveloE.rotation.x = -1.6; // mão na cintura
      p.cabeca.rotation.z = 0.25; p.cabeca.rotation.x = -0.15; p.tronco.rotation.y = 0.2 + Math.sin(t * 5) * 0.06;
      p.pernaE.rotation.x = -0.15; p.joelhoD.rotation.x = 0.25;
      break;
    }
    case 'conjurar': { // braços abertos para os lados (transformação, aura)
      const e = suave(0, 0.3, k) * (1 - suave(0.8, 1, k));
      abrir(p, 'E', 1.3 * e); abrir(p, 'D', 1.3 * e);
      p.bracoE.rotation.x = p.bracoD.rotation.x = -0.4 * e;
      p.cabeca.rotation.x = -0.3 * e; p.tronco.rotation.x = -0.1 * e;
      break;
    }
  }
}
