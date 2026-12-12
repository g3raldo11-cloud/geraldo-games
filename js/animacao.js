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

// Golpes e gestos por cima da pose básica
function aplicarAcao(p, a, t, st) {
  const k = Math.min(1, a.k), L = a.lado || 'E', O = outro(L);
  switch (a.tipo) {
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
