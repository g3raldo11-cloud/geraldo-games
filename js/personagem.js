// ============================================================
// Construtor do personagem 3D (formas simples, estilo low-poly cartoon)
// Será reutilizado no mundo, no multiplayer e nas skins (próximas etapas).
//
// construirPersonagem(aparencia) -> { grupo, partes }
//   partes: { bracoE, bracoD, pernaE, pernaD, cabeca } (pivôs p/ animar)
// O personagem olha para +Z e tem ~1,95 de altura.
// ============================================================
import * as THREE from 'three';

// Gradiente de 3 tons que dá o visual "desenho animado" (toon).
let _gradiente;
function gradiente() {
  if (!_gradiente) {
    _gradiente = new THREE.DataTexture(new Uint8Array([110, 190, 255]), 3, 1, THREE.RedFormat);
    _gradiente.minFilter = _gradiente.magFilter = THREE.NearestFilter;
    _gradiente.needsUpdate = true;
  }
  return _gradiente;
}
export function material(cor) {
  return new THREE.MeshToonMaterial({ color: cor, gradientMap: gradiente() });
}

// Medidas de cada tipo de corpo.
const CORPOS = {
  normal: { w: 1.0,  d: 1.0,  braco: 1.0,  barriga: 0 },
  magro:  { w: 0.82, d: 0.85, braco: 0.8,  barriga: 0 },
  forte:  { w: 1.25, d: 1.1,  braco: 1.35, barriga: 0 },
  gordo:  { w: 1.3,  d: 1.25, braco: 1.15, barriga: 1 },
};

const R = 0.23; // raio da cabeça

function malha(geo, cor) { return new THREE.Mesh(geo, material(cor)); }
function caixa(w, h, d, cor) { return malha(new THREE.BoxGeometry(w, h, d), cor); }
function esfera(r, cor, seg = 12) { return malha(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 3)), cor); }
// Z da superfície da cabeça num ponto (x,y) — para colar olhos e boca.
function zSup(x, y) { return Math.sqrt(Math.max(R * R - x * x - y * y, 0)); }

// ---------- ROSTO ----------
function montarRosto(cabeca, tipo) {
  const escuro = '#1b1b1b';
  const olho = (x, escala = 1) => {
    const o = esfera(0.03 * escala, escuro, 8);
    o.position.set(x, 0.03, zSup(x, 0.03) - 0.008);
    o.scale.z = 0.6;
    cabeca.add(o);
  };
  const sorriso = () => {
    const m = malha(new THREE.TorusGeometry(0.06, 0.011, 6, 14, Math.PI), escuro);
    m.rotation.z = Math.PI; // arco para baixo = sorriso
    m.position.set(0, -0.045, zSup(0, -0.09) - 0.004);
    cabeca.add(m);
  };
  const boca = (largura = 0.1) => {
    const m = caixa(largura, 0.014, 0.012, escuro);
    m.position.set(0, -0.09, zSup(0, -0.09) - 0.002);
    cabeca.add(m);
  };
  const sobrancelha = (x, rot) => {
    const s = caixa(0.075, 0.016, 0.012, escuro);
    s.position.set(x, 0.095, zSup(x, 0.095) - 0.002);
    s.rotation.z = rot;
    cabeca.add(s);
  };

  switch (tipo) {
    case 'serio': olho(-0.085); olho(0.085); boca(); break;
    case 'bravo':
      olho(-0.085); olho(0.085);
      sobrancelha(-0.085, -0.45); sobrancelha(0.085, 0.45);
      boca(0.09); break;
    case 'surpreso': {
      olho(-0.085, 1.3); olho(0.085, 1.3);
      const m = malha(new THREE.TorusGeometry(0.025, 0.009, 6, 12), escuro);
      m.position.set(0, -0.09, zSup(0, -0.09) - 0.002);
      cabeca.add(m);
      sobrancelha(-0.085, 0.2); sobrancelha(0.085, -0.2);
      break;
    }
    case 'piscada': {
      olho(0.085);
      const p = caixa(0.07, 0.014, 0.012, escuro);
      p.position.set(-0.085, 0.03, zSup(-0.085, 0.03) - 0.004);
      cabeca.add(p);
      sorriso(); break;
    }
    default: olho(-0.085); olho(0.085); sorriso(); // feliz
  }
}

// ---------- CABELO ----------
// Calota de esfera que cobre o topo da cabeça (deixa o rosto livre).
function calota(raio, theta, cor) {
  return malha(new THREE.SphereGeometry(raio, 16, 12, 0, Math.PI * 2, 0, theta), cor);
}
// Parte de trás da cabeça (z < 0) até ficar abaixo das orelhas.
function nuca(raio, cor) {
  return malha(new THREE.SphereGeometry(raio, 16, 12, Math.PI, Math.PI, 0, Math.PI * 0.62), cor);
}

function montarCabelo(cabeca, estilo, cor) {
  if (estilo === 'careca') return;
  const topo = () => cabeca.add(calota(R * 1.07, Math.PI * 0.4, cor));
  const trás = () => cabeca.add(nuca(R * 1.07, cor));

  switch (estilo) {
    case 'espetado': {
      topo();
      const pontos = [[0, 0.1], [0.9, 0.5], [0.9, 2.1], [0.9, 3.7], [0.9, 5.3], [0.55, 0.3], [0.55, 4.2], [0.55, 2.4], [0.55, 6]];
      for (const [fator, ang] of pontos) {
        const polar = fator === 0 ? 0 : 0.5 + fator * 0.25 - (fator === 0.55 ? 0.4 : 0);
        const dir = new THREE.Vector3(Math.sin(polar) * Math.cos(ang), Math.cos(polar), Math.sin(polar) * Math.sin(ang));
        if (dir.z > 0.6) continue; // não cobrir a testa
        const cone = malha(new THREE.ConeGeometry(0.055, 0.17, 6), cor);
        cone.position.copy(dir).multiplyScalar(R * 1.05);
        cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        cabeca.add(cone);
      }
      trás(); break;
    }
    case 'longo': {
      topo(); trás();
      const m = caixa(0.44, 0.52, 0.1, cor);
      m.position.set(0, -0.22, -0.17);
      cabeca.add(m);
      for (const lado of [-1, 1]) {
        const f = caixa(0.07, 0.4, 0.14, cor);
        f.position.set(lado * 0.215, -0.12, -0.04);
        cabeca.add(f);
      }
      break;
    }
    case 'coque': {
      topo(); trás();
      const c = esfera(0.1, cor);
      c.position.set(0, R + 0.06, -0.06);
      cabeca.add(c);
      break;
    }
    case 'cacheado': {
      cabeca.add(calota(R * 1.0, Math.PI * 0.45, cor));
      cabeca.add(nuca(R * 1.0, cor));
      const aneis = [[0, 1], [0.38, 6], [0.72, 10], [1.0, 12]];
      for (const [polar, qtd] of aneis) {
        for (let i = 0; i < qtd; i++) {
          const ang = (i / qtd) * Math.PI * 2 + polar;
          const dir = new THREE.Vector3(Math.sin(polar) * Math.cos(ang), Math.cos(polar), Math.sin(polar) * Math.sin(ang));
          if (dir.z > 0.35 && dir.y < 0.7) continue; // deixa a testa livre
          const b = esfera(0.085, cor, 8);
          b.position.copy(dir).multiplyScalar(R * 1.02);
          cabeca.add(b);
        }
      }
      break;
    }
    case 'moicano': {
      cabeca.add(calota(R * 1.03, Math.PI * 0.3, cor));
      for (let i = 0; i < 8; i++) {
        const ang = -1.1 + i * 0.3; // arco da testa até a nuca
        const b = caixa(0.05, 0.13, 0.07, cor);
        b.position.set(0, Math.cos(ang) * (R + 0.05), Math.sin(ang) * (R + 0.04) * -1);
        b.rotation.x = ang;
        cabeca.add(b);
      }
      break;
    }
    default: topo(); trás(); // curto
  }
}

// ---------- CHAPÉU ----------
function montarChapeu(cabeca, tipo, cor) {
  const g = new THREE.Group();
  switch (tipo) {
    case 'palha': {
      const aba = malha(new THREE.CylinderGeometry(0.42, 0.42, 0.025, 24), '#e8c35a');
      aba.position.y = 0.1;
      const copa = malha(new THREE.CylinderGeometry(0.19, 0.215, 0.17, 18), '#e8c35a');
      copa.position.y = 0.19;
      const fita = malha(new THREE.CylinderGeometry(0.22, 0.22, 0.045, 18), '#c0392b');
      fita.position.y = 0.14;
      g.add(aba, copa, fita);
      g.rotation.x = -0.1;
      break;
    }
    case 'bandana': {
      const c = calota(R * 1.1, Math.PI * 0.36, cor);
      const no = esfera(0.05, cor, 8); no.position.set(0, 0.08, -R * 1.05);
      const ponta1 = caixa(0.05, 0.14, 0.02, cor); ponta1.position.set(-0.04, -0.0, -R * 1.1); ponta1.rotation.z = 0.3;
      const ponta2 = caixa(0.05, 0.14, 0.02, cor); ponta2.position.set(0.04, -0.0, -R * 1.1); ponta2.rotation.z = -0.3;
      g.add(c, no, ponta1, ponta2);
      break;
    }
    case 'bone': {
      const c = calota(R * 1.1, Math.PI * 0.42, cor);
      const aba = caixa(0.26, 0.02, 0.17, cor);
      aba.position.set(0, 0.07, R * 1.1 + 0.05);
      aba.rotation.x = 0.12;
      g.add(c, aba);
      break;
    }
    case 'tricornio': {
      const base = malha(new THREE.CylinderGeometry(0.46, 0.46, 0.05, 3), cor);
      base.rotation.y = Math.PI / 2; // uma ponta aponta para a frente
      base.position.y = 0.13;
      const copa = malha(new THREE.CylinderGeometry(0.17, 0.2, 0.12, 14), cor);
      copa.position.y = 0.2;
      const borda = malha(new THREE.CylinderGeometry(0.47, 0.47, 0.012, 3), '#d4a72c');
      borda.rotation.y = Math.PI / 2; borda.position.y = 0.152;
      g.add(base, copa, borda);
      break;
    }
    case 'cartola': {
      const aba = malha(new THREE.CylinderGeometry(0.3, 0.3, 0.025, 20), cor);
      aba.position.y = 0.12;
      const copa = malha(new THREE.CylinderGeometry(0.17, 0.17, 0.32, 16), cor);
      copa.position.y = 0.29;
      const fita = malha(new THREE.CylinderGeometry(0.175, 0.175, 0.05, 16), '#c0392b');
      fita.position.y = 0.17;
      g.add(aba, copa, fita);
      break;
    }
    default: return;
  }
  cabeca.add(g);
}

// ---------- PERSONAGEM COMPLETO ----------
export function construirPersonagem(ap) {
  const c = CORPOS[ap.corpo] || CORPOS.normal;
  const pele = ap.tomPele;
  const grupo = new THREE.Group();

  // Pernas (pivô no quadril, para balançar ao andar)
  const pernas = [-1, 1].map((lado) => {
    const piv = new THREE.Group();
    piv.position.set(lado * 0.13 * c.w, 0.8, 0);
    const perna = caixa(0.2 * c.w + 0.02, 0.7, 0.22 * c.d, ap.corCalca);
    perna.position.y = -0.35;
    const sapato = caixa(0.22 * c.w + 0.02, 0.12, 0.34, ap.corSapato);
    sapato.position.set(0, -0.74, 0.05);
    piv.add(perna, sapato);
    grupo.add(piv);
    return piv;
  });

  // Tronco
  const tronco = caixa(0.5 * c.w, 0.66, 0.28 * c.d, ap.corCamisa);
  tronco.position.y = 1.13;
  grupo.add(tronco);
  if (c.barriga) {
    const b = esfera(0.28, ap.corCamisa, 14);
    b.scale.set(1.25, 1.0, 0.95);
    b.position.set(0, 0.98, 0.07);
    grupo.add(b);
  }
  const pescoco = malha(new THREE.CylinderGeometry(0.07, 0.08, 0.1, 8), pele);
  pescoco.position.y = 1.5;
  grupo.add(pescoco);

  // Braços (pivô no ombro)
  const bracos = [-1, 1].map((lado) => {
    const piv = new THREE.Group();
    piv.position.set(lado * (0.25 * c.w + 0.09 * c.braco), 1.42, 0);
    const manga = caixa(0.16 * c.braco, 0.3, 0.16 * c.braco, ap.corCamisa);
    manga.position.y = -0.15;
    const ante = caixa(0.13 * c.braco, 0.28, 0.13 * c.braco, pele);
    ante.position.y = -0.44;
    const mao = esfera(0.075, pele, 8);
    mao.position.y = -0.62;
    piv.add(manga, ante, mao);
    grupo.add(piv);
    return piv;
  });

  // Cabeça
  const cabeca = new THREE.Group();
  cabeca.position.y = 1.46 + 0.02 + R;
  const crânio = esfera(R, pele, 16);
  cabeca.add(crânio);
  montarRosto(cabeca, ap.rosto);
  montarCabelo(cabeca, ap.cabelo, ap.corCabelo);
  montarChapeu(cabeca, ap.chapeu, ap.corChapeu);
  grupo.add(cabeca);

  return {
    grupo,
    partes: { pernaE: pernas[0], pernaD: pernas[1], bracoE: bracos[0], bracoD: bracos[1], cabeca },
  };
}

// Libera memória da GPU de um personagem que não será mais usado.
export function descartar(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) o.material.dispose();
  });
}
