import * as THREE from 'three';
import { texturaCanvas } from './recursos';
import { Aleatorio } from '../util';
import { CAMADA_FUNDO, type Cenario } from './cenario';
import type { Circulo } from './colisao';
import { DIR_LUA } from './fontes';

// altura do chão de fora (plano perto da casa, ondulado na mata)
export function alturaTerreno(x: number, z: number): number {
  const d = Math.hypot(x, z);
  return (Math.sin(x * 0.11) * Math.cos(z * 0.09) * 0.8 + Math.sin(x * 0.31 + z * 0.17) * 0.25) * THREE.MathUtils.smoothstep(d, 8, 25) - 0.03;
}

// Lado de fora: terra vermelha, a estrada, os eucaliptos na neblina, céu, estrelas e lua.
export interface Fora {
  grupo: THREE.Group; // céu, lua, neblina e chão: aparecem com qualquer dos lados de fora
  ceuMat: THREE.ShaderMaterial;
  estrelas: THREE.Points;
  lua: THREE.Group;
  neblina: THREE.Mesh[];
  troncos: Circulo[];
}

type Mata = Awaited<ReturnType<Cenario['malhas']>>;

export function montarFora(cen: Cenario, chegou: Mata, nArvores: number): Fora {
  const grupo = new THREE.Group(), r = new Aleatorio(1977), troncos: Circulo[] = [];
  grupo.name = 'fora';
  cen.raiz.add(grupo);
  // ---------- chão e estrada ----------
  const curva = new THREE.CatmullRomCurve3([[3.5, 3], [5, 12], [3, 24], [8, 40], [14, 62]].map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const pontos = curva.getSpacedPoints(300);
  const meio = (z: number): number => { let m = pontos[0]; for (const p of pontos) if (Math.abs(p.z - z) < Math.abs(m.z - z)) m = p; return m.x; };
  if (chegou.chao) {
    const e = (chegou.chao.material as THREE.ShaderMaterial).uniforms.uEstrada.value as Float32Array;
    for (let i = 0; i < 18; i++) e[i] = meio(2 + i * 4);
    grupo.add(chegou.chao);
  }
  // ---------- mata: cada planta é uma malha só, repetida ----------
  const plantar = (nome: string, lista: { x: number; z: number; s: number; g: number }[], dobra: number, funda = 0.04): void => {
    for (const lado of ['frente', 'fundos'] as const) {
      const l = lista.filter((p) => (p.z > -1.4) === (lado === 'frente'));
      if (!l.length) continue;
      const lugar = new Float32Array(l.length * 4), giro = new Float32Array(l.length * 4);
      l.forEach((p, i) => { lugar.set([p.x, p.z, alturaTerreno(p.x, p.z) - funda, p.s], i * 4); giro.set([Math.sin(p.g), Math.cos(p.g), (p.x * 1.7 + p.z * 2.3) % 6.28, dobra], i * 4); });
      for (const { ficha, geo } of chegou.mata.get(nome) ?? []) cen.grupos[lado].add(cen.repetir(ficha, geo, lado, lugar, giro));
    }
  };
  const arvores = (cen.indice.arvores ?? []).slice(0, nArvores);
  for (const v of [0, 1, 2]) plantar(`euc${v}`, arvores.filter((a) => a[4] === v).map(([x, z, s, g]) => ({ x, z, s, g })), 0.0011, 0.1);
  for (const [x, z, , , , raio] of arvores) troncos.push({ x, z, r: raio });
  // o resto fica longe da casa, da estrada e dos troncos
  const livre = (x: number, z: number, folga: number): boolean =>
    !(x > -8.2 - folga && x < 3.2 + folga && z > -5.6 - folga && z < 5.2 + folga) && Math.hypot(x + 9, z + 2.4) > 1.4 + folga && Math.hypot(x - 5, z + 4.4) > 1 + folga
    && !(z > 1 && Math.abs(x - meio(z)) < 1.9 + folga) && !troncos.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + folga);
  const semear = (n: number, d0: number, d1: number, s0: number, s1: number, folga: number): { x: number; z: number; s: number; g: number }[] => {
    const l: { x: number; z: number; s: number; g: number }[] = [];
    for (let k = 0; l.length < n && k < n * 25; k++) {
      const a = r.entre(0, 6.283), d = d0 + Math.sqrt(r.next()) * (d1 - d0), x = Math.cos(a) * d - 2.4, z = Math.sin(a) * d - 1.4;
      if (livre(x, z, folga)) l.push({ x, z, s: r.entre(s0, s1), g: r.entre(0, 6.283) });
    }
    return l;
  };
  plantar('capim', semear(nArvores * 5, 6, 27, 0.6, 1.5, 0), 0.05, 0.02);
  plantar('samambaia', semear(12, 9, 24, 0.7, 1.2, 0.5), 0.02, 0.02);
  const cupins = semear(9, 11, 30, 0.7, 1.4, 0.8), pedras = semear(12, 9, 28, 0.5, 1.3, 0.6), caidos = semear(5, 12, 26, 0.9, 1.1, 2.2);
  plantar('cupim', cupins, 0); plantar('pedra', pedras, 0, 0.08); plantar('tronco', caidos, 0, 0.03);
  for (const p of cupins) troncos.push({ x: p.x, z: p.z, r: 0.42 * p.s });
  for (const p of pedras) troncos.push({ x: p.x, z: p.z, r: 0.34 * p.s });
  for (const p of caidos) for (let k = -2; k <= 2; k++) troncos.push({ x: p.x + Math.cos(p.g) * k * 0.62 * p.s, z: p.z - Math.sin(p.g) * k * 0.62 * p.s, r: 0.32 * p.s });

  // céu com degradê (sem neblina) + estrelas
  const ceuMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    // as mesmas cores da neblina: quem some na neblina some no céu
    uniforms: { cHorizonte: { value: (cen.cena.fog as THREE.FogExp2).color }, cTopo: cen.comuns.uCeuTopo, amanhecer: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 cHorizonte; uniform vec3 cTopo; uniform float amanhecer; varying vec3 vP;
      void main(){ vec3 p = normalize(vP);
        vec3 c = mix(cHorizonte, cTopo, pow(clamp(p.y, 0.0, 1.0), 0.6)) * mix(1.25, 1.0, amanhecer);
        c += amanhecer * pow(max(dot(p, normalize(vec3(0.55, 0.18, 0.82))), 0.0), 10.0) * vec3(1.0, 0.6, 0.3);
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
  const dirLua = new THREE.Vector3(...DIR_LUA);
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
  const disco = new THREE.Mesh(new THREE.CircleGeometry(5.5, 48), new THREE.MeshBasicMaterial({ map: texLua, fog: false, color: new THREE.Color(1.1, 1.12, 1.2) }));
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
      map: texNeb.clone(), alphaMap: mascara, transparent: true, depthWrite: false, opacity: 0.55,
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

  grupo.traverse((o) => o.layers.enable(CAMADA_FUNDO));
  return { grupo, ceuMat, estrelas, lua, neblina, troncos };
}

const vNeb = new THREE.Vector3(), vCamNeb = new THREE.Vector3();

export function animarFora(f: Fora, t: number, amanhecer: number, cam: THREE.Vector3): void {
  f.neblina.forEach((m, i) => {
    const mat = m.material as THREE.MeshBasicMaterial;
    mat.color.setRGB(0.045 + amanhecer * 0.6, 0.060 + amanhecer * 0.5, 0.092 + amanhecer * 0.42);
    mat.map!.offset.x = (t * 0.004 * (i % 2 ? 1 : -1) + i * 0.13) % 1;
    // quem anda lá fora atravessa a neblina: o plano some quando a câmera chega perto dele
    vNeb.set(0, 0, 1).applyQuaternion(m.quaternion);
    const d = Math.abs(vNeb.dot(vCamNeb.copy(cam).sub(m.position)));
    mat.opacity = 0.5 * (1 - amanhecer * 0.6) * Math.min(1, Math.max(0, (d - 1.5) / 6));
  });
  f.ceuMat.uniforms.amanhecer.value = amanhecer;
  (f.estrelas.material as THREE.PointsMaterial).opacity = 0.7 * (1 - amanhecer);
  f.lua.visible = amanhecer < 0.95;
}
