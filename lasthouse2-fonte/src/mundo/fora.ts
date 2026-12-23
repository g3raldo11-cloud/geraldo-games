import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NIVEL, materialPBR, escalarUV, sombras, texturaCanvas, type Encomenda } from './recursos';
import { Aleatorio } from '../util';
import type { Circulo } from './colisao';

// altura do chão de fora (plano perto da casa, ondulado na floresta)
export function alturaTerreno(x: number, z: number): number {
  const d = Math.hypot(x, z);
  return (Math.sin(x * 0.11) * Math.cos(z * 0.09) * 0.8 + Math.sin(x * 0.31 + z * 0.17) * 0.25) * THREE.MathUtils.smoothstep(d, 8, 25) - 0.03;
}

// Lado de fora: chão de folhas, estrada de terra, pinheiros na neblina, céu, estrelas e lua.

export interface Fora {
  grupo: THREE.Group;
  ceu: THREE.Mesh;
  ceuMat: THREE.ShaderMaterial;
  estrelas: THREE.Points;
  lua: THREE.Group;
  neblina: THREE.Mesh[];
  troncos: Circulo[];
  estrada: THREE.CatmullRomCurve3;
  detalhes: THREE.Object3D[]; // folhagem e troncos caídos: só aparecem para quem está lá fora
  samambaias: { malhas: THREE.InstancedMesh[]; locais: THREE.Matrix4[]; matrizes: THREE.Matrix4[]; onde: THREE.Vector3 } | null;
}

function texturaAgulhas(): THREE.CanvasTexture {
  return texturaCanvas(256, 256, (c) => {
    c.clearRect(0, 0, 256, 256);
    const r = new Aleatorio(7);
    // galho principal do centro-baixo até o topo, com agulhas para os lados
    for (let ramo = 0; ramo < 5; ramo++) {
      const x0 = 128 + (ramo - 2) * 22;
      c.strokeStyle = '#2b2116';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(128, 256);
      c.quadraticCurveTo(x0, 160, x0 + (ramo - 2) * 18, 20 + r.entre(0, 30));
      c.stroke();
      for (let i = 0; i < 90; i++) {
        const t = r.next();
        const bx = 128 + (x0 + (ramo - 2) * 18 - 128) * t + (ramo - 2) * 6 * Math.sin(t * 3);
        const by = 256 - t * (230 - r.entre(0, 30));
        const ang = (r.chance(0.5) ? -1 : 1) * r.entre(0.6, 1.3) - Math.PI / 2;
        const len = r.entre(10, 24) * (1 - t * 0.4);
        const g = Math.floor(r.entre(40, 70));
        c.strokeStyle = `rgb(${Math.floor(g * 0.45)},${g},${Math.floor(g * 0.5)})`;
        c.lineWidth = r.entre(1.2, 2.2);
        c.beginPath();
        c.moveTo(bx, by);
        c.lineTo(bx + Math.cos(ang) * len, by + Math.sin(ang) * len);
        c.stroke();
      }
    }
  });
}

function criarPinheiro(seed: number, altura: number): { tronco: THREE.BufferGeometry; copa: THREE.BufferGeometry } {
  const r = new Aleatorio(seed);
  const tronco = new THREE.CylinderGeometry(0.06 * altura / 10, 0.28 * altura / 10, altura, 8, 4);
  tronco.translate(0, altura / 2, 0);
  escalarUV(tronco, 2, altura / 2);
  const cartas: THREE.BufferGeometry[] = [];
  const camadas = Math.floor(altura * 1.1);
  for (let i = 0; i < camadas; i++) {
    const t = i / camadas; // 0 = embaixo
    const y = altura * (0.22 + t * 0.76);
    const raio = (1 - t) * altura * 0.24 + 0.35;
    const n = Math.max(4, Math.floor(7 * (1 - t) + 4));
    for (let j = 0; j < n; j++) {
      const ang = (j / n) * Math.PI * 2 + r.entre(-0.3, 0.3) + i * 0.7;
      const g = new THREE.PlaneGeometry(raio * 0.9, raio * 1.15);
      g.translate(0, raio * 0.55, 0); // carta sai do tronco
      g.rotateX(-Math.PI / 2 + r.entre(0.25, 0.55)); // deitada e caída
      g.rotateY(ang);
      g.translate(0, y, 0);
      cartas.push(g);
    }
  }
  const copa = mergeGeometries(cartas, false)!;
  return { tronco, copa };
}

export function montarFora(cena: THREE.Scene, nArvores: number): Fora {
  const grupo = new THREE.Group();
  grupo.name = 'fora';
  cena.add(grupo);
  cena.fog = new THREE.FogExp2(0x05070b, 0.05);
  const r = new Aleatorio(1977);

  // chão de folhas com leve relevo (plano perto da casa)
  const chaoGeo = new THREE.PlaneGeometry(140, 140, 90, 90);
  chaoGeo.rotateX(-Math.PI / 2);
  const p = chaoGeo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const d = Math.hypot(x, z);
    const h = (Math.sin(x * 0.11) * Math.cos(z * 0.09) * 0.8 + Math.sin(x * 0.31 + z * 0.17) * 0.25) * THREE.MathUtils.smoothstep(d, 8, 25);
    p.setY(i, h - 0.03);
  }
  chaoGeo.computeVertexNormals();
  escalarUV(chaoGeo, 140 / 3, 140 / 3);
  const chao = new THREE.Mesh(chaoGeo, materialPBR('ScatteredLeaves009', { cor: 0x8a8070 }));
  chao.receiveShadow = true;
  grupo.add(chao);

  // estrada de terra que some na floresta
  const pontos = [new THREE.Vector3(3.5, 0, 3), new THREE.Vector3(5, 0, 12), new THREE.Vector3(3, 0, 24), new THREE.Vector3(8, 0, 40), new THREE.Vector3(14, 0, 62)];
  const curva = new THREE.CatmullRomCurve3(pontos);
  const amostras = 80;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= amostras; i++) {
    const t = i / amostras;
    const c = curva.getPointAt(t);
    const tg = curva.getTangentAt(t);
    const lado = new THREE.Vector3(tg.z, 0, -tg.x).normalize();
    const largura = 1.8;
    for (const s of [-1, 1]) {
      const v = c.clone().addScaledVector(lado, s * largura);
      const d = Math.hypot(v.x, v.z);
      const h = (Math.sin(v.x * 0.11) * Math.cos(v.z * 0.09) * 0.8 + Math.sin(v.x * 0.31 + v.z * 0.17) * 0.25) * THREE.MathUtils.smoothstep(d, 8, 25);
      pos.push(v.x, h + 0.012, v.z);
      uv.push(s < 0 ? 0 : 1.2, t * curva.getLength() / 2.5);
    }
    if (i < amostras) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const estradaGeo = new THREE.BufferGeometry();
  estradaGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  estradaGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  estradaGeo.setIndex(idx);
  estradaGeo.computeVertexNormals();
  const mTerra = materialPBR('Ground048', { cor: 0x9a8a78 });
  const estrada = new THREE.Mesh(estradaGeo, mTerra);
  estrada.receiveShadow = true;
  grupo.add(estrada);

  // pinheiros (instanciados)
  const agulhas = texturaAgulhas();
  const mCopa = new THREE.MeshStandardMaterial({ map: agulhas, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.95, color: 0x9aa890 });
  const mTronco = materialPBR('Bark014', { cor: 0x8a7a6a });
  const variantes = [criarPinheiro(11, 11), criarPinheiro(23, 14), criarPinheiro(37, 9)];
  const porVariante: THREE.Matrix4[][] = [[], [], []];
  const naEstrada = (x: number, z: number): boolean => {
    for (let i = 0; i <= 40; i++) {
      const c = curva.getPointAt(i / 40);
      if (Math.hypot(c.x - x, c.z - z) < 3.4) return true;
    }
    return false;
  };
  let tent = 0;
  const troncos: Circulo[] = [];
  while (porVariante.flat().length < nArvores && tent++ < nArvores * 30) {
    const ang = r.entre(0, Math.PI * 2);
    const dist = 7.5 + Math.pow(r.next(), 0.8) * 50;
    const x = Math.cos(ang) * dist, z = Math.sin(ang) * dist;
    if (naEstrada(x, z)) continue;
    // a casa (com o telhado e a varanda) ocupa x -7.5..2.6, z -5.1..3
    if (x > -10 && x < 7.5 && z > -8.5 && z < 5) continue;
    if (troncos.some((t) => Math.hypot(t.x - x, t.z - z) < 1.6)) continue;
    const s = r.entre(0.75, 1.35);
    troncos.push({ x, z, r: 0.3 * s });
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, alturaTerreno(x, z) - 0.1, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(r.entre(-0.03, 0.03), r.entre(0, 6.28), r.entre(-0.03, 0.03))), new THREE.Vector3(s, s * r.entre(0.9, 1.15), s));
    porVariante[r.inteiro(0, 2)].push(m);
  }
  variantes.forEach((v, i) => {
    const lista = porVariante[i];
    if (!lista.length) return;
    const it = new THREE.InstancedMesh(v.tronco, mTronco, lista.length);
    const ic = new THREE.InstancedMesh(v.copa, mCopa, lista.length);
    lista.forEach((m, j) => { it.setMatrixAt(j, m); ic.setMatrixAt(j, m); });
    it.castShadow = ic.castShadow = true;
    it.receiveShadow = ic.receiveShadow = true;
    grupo.add(it, ic);
  });

  // cerca velha e caixa de correio na beira da estrada
  const mMadeiraVelha = materialPBR('Wood067', { cor: 0x5a4c40 }, 'velha');
  for (let i = 0; i < 9; i++) {
    const x = 6.2 + i * 1.6;
    const poste = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.0 + r.entre(-0.1, 0.1), 0.09), mMadeiraVelha);
    poste.position.set(x, 0.45, 5.2 + r.entre(-0.1, 0.1));
    poste.rotation.z = r.entre(-0.08, 0.08);
    poste.castShadow = true;
    grupo.add(poste);
    if (i < 8 && r.chance(0.8)) {
      const tabua = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.1, 0.03), mMadeiraVelha);
      tabua.position.set(x + 0.8, 0.7 + r.entre(-0.05, 0.05), 5.2);
      tabua.rotation.z = r.entre(-0.06, 0.06);
      grupo.add(tabua);
    }
  }
  const correio = new THREE.Group();
  correio.position.set(5.6, 0, 6.2);
  const pal = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.1, 0.08), mMadeiraVelha);
  pal.position.y = 0.55;
  const cx = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.42, 16, 1, false, 0, Math.PI), materialPBR('Metal046B', { metal: 1, cor: 0x6a6f70 }, 'correio'));
  cx.rotation.z = Math.PI / 2;
  cx.rotation.y = Math.PI / 2;
  cx.position.y = 1.12;
  const cxb = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.13, 0.42), cx.material);
  cxb.position.y = 1.06;
  correio.add(pal, cx, cxb);
  correio.traverse((o) => { (o as THREE.Mesh).castShadow = true; });
  grupo.add(correio);

  // céu com degradê (sem neblina) + estrelas
  const ceuMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { cHorizonte: { value: new THREE.Color(0x0a0f18) }, cTopo: { value: new THREE.Color(0x010204) }, amanhecer: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 cHorizonte; uniform vec3 cTopo; uniform float amanhecer; varying vec3 vP;
      void main(){ float h = clamp(vP.y, 0.0, 1.0);
        vec3 c = mix(cHorizonte, cTopo, pow(h, 0.55));
        vec3 dia = mix(vec3(1.0, 0.62, 0.38), vec3(0.45, 0.6, 0.85), pow(h, 0.5));
        float sol = pow(max(dot(vP, normalize(vec3(0.55, 0.18, 0.82))), 0.0), 10.0);
        c = mix(c, dia + sol * vec3(1.0, 0.6, 0.3), amanhecer);
        gl_FragColor = vec4(c, 1.0); }`,
  });
  const ceu = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), ceuMat);
  ceu.renderOrder = -10;
  grupo.add(ceu);
  const ePos: number[] = [];
  for (let i = 0; i < 1600; i++) {
    const u = r.next(), v = r.next();
    const th = u * Math.PI * 2, ph = Math.acos(1 - v * 0.95);
    ePos.push(Math.sin(ph) * Math.cos(th) * 380, Math.cos(ph) * 380, Math.sin(ph) * Math.sin(th) * 380);
  }
  const eGeo = new THREE.BufferGeometry();
  eGeo.setAttribute('position', new THREE.Float32BufferAttribute(ePos, 3));
  const estrelas = new THREE.Points(eGeo, new THREE.PointsMaterial({ color: 0x9aa6c0, size: 1.1, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.7, depthWrite: false }));
  grupo.add(estrelas);

  // lua na direção do luar
  const lua = new THREE.Group();
  const dirLua = new THREE.Vector3(0.28, 0.52, 0.81).normalize();
  lua.position.copy(dirLua.multiplyScalar(300));
  lua.lookAt(0, 0, 0);
  const texLua = texturaCanvas(256, 256, (c) => {
    const g = c.createRadialGradient(118, 118, 10, 128, 128, 126);
    g.addColorStop(0, '#f4f1e8'); g.addColorStop(0.85, '#d9d6cc'); g.addColorStop(1, '#bdb9ad');
    c.fillStyle = g; c.beginPath(); c.arc(128, 128, 126, 0, Math.PI * 2); c.fill();
    const rr = new Aleatorio(3);
    for (let i = 0; i < 26; i++) {
      c.fillStyle = `rgba(120,118,110,${rr.entre(0.15, 0.35)})`;
      c.beginPath(); c.arc(rr.entre(40, 216), rr.entre(40, 216), rr.entre(5, 28), 0, Math.PI * 2); c.fill();
    }
  });
  const disco = new THREE.Mesh(new THREE.CircleGeometry(5.5, 48), new THREE.MeshBasicMaterial({ map: texLua, fog: false, color: new THREE.Color(1.6, 1.6, 1.7) }));
  lua.add(disco);
  const brilho = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({
    fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    map: texturaCanvas(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 4, 64, 64, 64);
      g.addColorStop(0, 'rgba(160,180,220,0.55)'); g.addColorStop(0.3, 'rgba(90,110,160,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    }),
  }));
  brilho.position.z = -0.5;
  lua.add(brilho);
  grupo.add(lua);

  // neblina baixa entre as árvores (planos com ruído, rolando devagar)
  const texNeb = texturaCanvas(256, 256, (c) => {
    const rr = new Aleatorio(9);
    c.clearRect(0, 0, 256, 256);
    for (let i = 0; i < 60; i++) {
      const x = rr.entre(0, 256), y = rr.entre(60, 200), rad = rr.entre(30, 90);
      const g = c.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, 'rgba(200,210,230,0.10)'); g.addColorStop(1, 'rgba(200,210,230,0)');
      c.fillStyle = g; c.fillRect(0, 0, 256, 256);
    }
  });
  texNeb.wrapS = THREE.RepeatWrapping;
  // máscara fixa (não rola com a neblina): some nas bordas do plano, sem linha reta no ar
  const mascara = texturaCanvas(128, 64, (c) => {
    const gv = c.createLinearGradient(0, 0, 0, 64);
    gv.addColorStop(0, '#000'); gv.addColorStop(0.35, '#fff'); gv.addColorStop(0.7, '#fff'); gv.addColorStop(1, '#000');
    c.fillStyle = gv; c.fillRect(0, 0, 128, 64);
    c.globalCompositeOperation = 'multiply';
    const gh = c.createLinearGradient(0, 0, 128, 0);
    gh.addColorStop(0, '#000'); gh.addColorStop(0.2, '#fff'); gh.addColorStop(0.8, '#fff'); gh.addColorStop(1, '#000');
    c.fillStyle = gh; c.fillRect(0, 0, 128, 64);
  });
  const neblina: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(40, 4), new THREE.MeshBasicMaterial({
      map: texNeb.clone(), alphaMap: mascara, transparent: true, depthWrite: false, opacity: 0.55, color: 0x7d8aa3,
    }));
    (m.material as THREE.MeshBasicMaterial).map!.wrapS = THREE.RepeatWrapping;
    (m.material as THREE.MeshBasicMaterial).map!.repeat.set(2, 1);
    const ang = (i / 10) * Math.PI * 2 + r.entre(-0.2, 0.2);
    const dist = r.entre(11, 24);
    m.position.set(Math.cos(ang) * dist, 1.2 + r.entre(-0.3, 0.6), Math.sin(ang) * dist);
    m.lookAt(0, m.position.y, 0);
    neblina.push(m);
    grupo.add(m);
  }

  return { grupo, ceu, ceuMat, estrelas, lua, neblina, troncos, estrada: curva, detalhes: [], samambaias: null };
}

const vNeb = new THREE.Vector3();
const vCamNeb = new THREE.Vector3();
const PERTO_SAMAMBAIA = 22;
const MAX_SAMAMBAIAS = 90;

// só as samambaias perto do jogador são desenhadas (a neblina esconde as outras)
function plantarPerto(f: Fora, cam: THREE.Vector3): void {
  const s = f.samambaias;
  if (!s || s.onde.distanceToSquared(cam) < 4) return;
  s.onde.copy(cam);
  const perto = s.matrizes.map((m) => ({ m, d: Math.hypot(m.elements[12] - cam.x, m.elements[14] - cam.z) }))
    .filter((x) => x.d < PERTO_SAMAMBAIA).sort((a, b) => a.d - b.d).slice(0, MAX_SAMAMBAIAS);
  const t = new THREE.Matrix4();
  s.malhas.forEach((im, k) => {
    perto.forEach((x, i) => im.setMatrixAt(i, t.multiplyMatrices(x.m, s.locais[k])));
    im.count = perto.length;
    im.instanceMatrix.needsUpdate = true;
  });
}

export function animarFora(f: Fora, t: number, amanhecer: number, cam?: THREE.Vector3): void {
  if (cam && f.detalhes[0]?.visible) plantarPerto(f, cam);
  f.neblina.forEach((m, i) => {
    const mapa = (m.material as THREE.MeshBasicMaterial).map!;
    mapa.offset.x = (t * 0.004 * (i % 2 ? 1 : -1) + i * 0.13) % 1;
    // quem anda lá fora atravessa a neblina: o plano some quando a câmera chega perto dele
    let perto = 1;
    if (cam) {
      vNeb.set(0, 0, 1).applyQuaternion(m.quaternion);
      const d = Math.abs(vNeb.dot(vCamNeb.copy(cam).sub(m.position)));
      perto = Math.min(1, Math.max(0, (d - 1.5) / 6));
    }
    (m.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - amanhecer * 0.6) * perto;
  });
  f.ceuMat.uniforms.amanhecer.value = amanhecer;
  (f.estrelas.material as THREE.PointsMaterial).opacity = 0.7 * (1 - amanhecer);
  f.lua.visible = amanhecer < 0.95;
}

// Samambaias e troncos caídos entre as árvores (o trecho de floresta da fuga)
export function enfeitarFloresta(f: Fora, quantidade: number): Encomenda[] {
  const r = new Aleatorio(4242);
  const livre = (x: number, z: number, folga: number): boolean =>
    !(x > -9 && x < 6.5 && z > -7.5 && z < 4.2) && Math.hypot(x, z) < 40 && !f.troncos.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + folga);
  // os lugares são sorteados já, sempre na mesma ordem: a floresta sai igual, não importa o que chegar antes
  const mats: THREE.Matrix4[] = [];
  for (let tent = 0; mats.length < quantidade && tent < quantidade * 20; tent++) {
    const ang = r.entre(0, Math.PI * 2), dist = r.entre(7, 34);
    const x = Math.cos(ang) * dist - 2, z = Math.sin(ang) * dist;
    if (!livre(x, z, 0.4)) continue;
    const s = r.entre(0.7, 1.3);
    mats.push(new THREE.Matrix4().compose(new THREE.Vector3(x, alturaTerreno(x, z) - 0.02, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r.entre(0, 6.28), 0)), new THREE.Vector3(s, s, s)));
  }
  const lugares: [number, number, number][] = [];
  for (let tent = 0; lugares.length < 6 && tent < 400; tent++) {
    const ang = r.entre(0, Math.PI * 2), dist = r.entre(10, 26);
    const x = Math.cos(ang) * dist - 2, z = Math.sin(ang) * dist;
    if (!livre(x, z, 2.2)) continue;
    lugares.push([x, z, r.entre(0, Math.PI)]);
  }

  // samambaias instanciadas (uma InstancedMesh por malha do modelo)
  const sam: NonNullable<Fora['samambaias']> = { malhas: [], locais: [], matrizes: mats, onde: new THREE.Vector3(1e6, 0, 0) };
  const samambaia: Encomenda = {
    arquivo: 'modelos/fern_02.glb', grupo: 'floresta', nivel: NIVEL.neex,
    montar: (g) => {
      g.scene.updateMatrixWorld(true);
      g.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const im = new THREE.InstancedMesh(m.geometry, m.material, Math.min(MAX_SAMAMBAIAS, mats.length));
        im.count = 0;
        im.frustumCulled = false; // o conjunto muda conforme o jogador anda
        im.receiveShadow = true;
        sam.malhas.push(im);
        sam.locais.push(m.matrixWorld.clone());
        f.grupo.add(im);
      });
      return sam.malhas;
    },
    pronta: () => { f.samambaias = sam; f.detalhes.push(...sam.malhas); },
  };

  // troncos caídos (obstáculos)
  const pecas: THREE.Object3D[] = [], batidas: Circulo[] = [];
  const tronco: Encomenda = {
    arquivo: 'modelos/dead_tree_trunk.glb', grupo: 'floresta', nivel: NIVEL.neex,
    montar: (g0) => {
      const caixa = new THREE.Box3().setFromObject(g0.scene);
      const tam = caixa.getSize(new THREE.Vector3());
      const s = 3.2 / Math.max(tam.x, tam.z);
      const centro = caixa.getCenter(new THREE.Vector3()).multiplyScalar(s);
      for (const [x, z, rot] of lugares) {
        const c = g0.scene.clone(true);
        c.scale.setScalar(s);
        const g = new THREE.Group();
        c.position.set(-centro.x, -caixa.min.y * s - 0.05, -centro.z);
        g.add(c);
        g.position.set(x, alturaTerreno(x, z), z);
        g.rotation.y = rot;
        sombras(g);
        pecas.push(g);
        f.grupo.add(g);
        // colisão: círculos ao longo do tronco
        const eixoX = tam.x >= tam.z;
        const dir = new THREE.Vector3(eixoX ? 1 : 0, 0, eixoX ? 0 : 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot);
        for (let k = -2; k <= 2; k++) batidas.push({ x: x + dir.x * k * 0.7, z: z + dir.z * k * 0.7, r: 0.32 });
      }
      return pecas;
    },
    pronta: () => { f.detalhes.push(...pecas); f.troncos.push(...batidas); },
  };
  return [samambaia, tronco];
}
