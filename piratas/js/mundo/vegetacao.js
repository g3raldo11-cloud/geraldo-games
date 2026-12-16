// ============================================================
// Grama e flores: milhares de tufos instanciados (leves), balançando
// com o vento. Só nascem onde o chão é de grama: fora de ruas, praças,
// praia, encostas de pedra e de dentro de prédios. Longe da câmera os
// tufos encolhem e somem (não pesam).
// ============================================================
import * as THREE from 'three';
import { alturaIlha, dentroDeObstaculo } from './terreno.js';
import { rng } from './lote.js';

// grama: cor base, quantidade de tufos e de flores (com as cores das flores)
const PLANTAS = {
  cidade:     { grama: '#5c9a43', tufos: 6500, flores: 700, cores: ['#ffffff', '#ffe14d', '#ff7ab5', '#b58cff'] },
  perdizes:   { grama: '#5a9642', tufos: 6000, flores: 500, cores: ['#ffffff', '#ffe14d', '#ff9a3c'] },
  princesas:  { grama: '#64b04c', tufos: 8000, flores: 2600, cores: ['#ff7ab5', '#fff27a', '#ffffff', '#b58cff', '#ff4f6d'] },
  dokidoki:   { grama: '#f08fbb', tufos: 5000, flores: 1600, cores: ['#ffffff', '#ff4f93', '#ffd9ea', '#fff27a'] },
  viltrumita: { grama: '#857a96', tufos: 2200, flores: 260, cores: ['#d1344a', '#8b1d3a'] },
  cabare:     { grama: '#4b2d66', tufos: 1400, flores: 0, cores: [] },
};

const VENTO = { uTempo: { value: 0 }, uLonge: { value: 85 } };
const movel = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

// Desenha lâminas de grama (ou flores) num canvas com transparência.
function textura(flor) {
  const N = 128, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const x = cv.getContext('2d'), R = rng(flor ? 99 : 42);
  if (!flor) {
    for (let i = 0; i < 16; i++) {
      const bx = 10 + R() * 108, w = 5 + R() * 7, h = N * (0.5 + R() * 0.5), inc = (R() - 0.5) * 34;
      const g = x.createLinearGradient(0, N, 0, N - h);
      g.addColorStop(0, '#6e6e6e'); g.addColorStop(0.55, '#d8d8d8'); g.addColorStop(1, '#ffffff');
      x.fillStyle = g; x.beginPath();
      x.moveTo(bx - w / 2, N);
      x.quadraticCurveTo(bx + inc * 0.3 - w * 0.2, N - h * 0.55, bx + inc, N - h);
      x.quadraticCurveTo(bx + inc * 0.3 + w * 0.3, N - h * 0.5, bx + w / 2, N);
      x.fill();
    }
  } else {
    // caules verdes (sem tinta da instância: ficam escuros) e flores brancas (pintadas pela cor da instância)
    for (let i = 0; i < 5; i++) {
      const bx = 18 + i * 23 + (R() - 0.5) * 8, topo = 30 + R() * 40;
      x.strokeStyle = '#3d6b2c'; x.lineWidth = 3; x.beginPath(); x.moveTo(bx, N); x.quadraticCurveTo(bx + (R() - 0.5) * 12, (N + topo) / 2, bx, topo); x.stroke();
      x.fillStyle = '#ffffff';
      for (let p = 0; p < 5; p++) { const a = (p / 5) * Math.PI * 2; x.beginPath(); x.ellipse(bx + Math.cos(a) * 6, topo + Math.sin(a) * 6, 5.5, 3.6, a, 0, Math.PI * 2); x.fill(); }
      x.fillStyle = '#e8b400'; x.beginPath(); x.arc(bx, topo, 3.6, 0, Math.PI * 2); x.fill();
    }
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// Tufo: 3 planos cruzados (60°). Normais para cima = iluminado igual ao chão.
function geometriaTufo(larg, alt) {
  const pos = [], uv = [], nor = [], idx = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI, cx = Math.cos(a) * larg / 2, cz = Math.sin(a) * larg / 2, b = pos.length / 3;
    pos.push(-cx, 0, -cz, cx, 0, cz, cx, alt, cz, -cx, alt, -cz);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    for (let v = 0; v < 4; v++) nor.push(0, 1, 0);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// Material com vento e sumiço suave pela distância.
function materialPlanta(mapa) {
  const m = new THREE.MeshLambertMaterial({ map: mapa, alphaTest: 0.42, side: THREE.DoubleSide, alphaToCoverage: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTempo = VENTO.uTempo; sh.uniforms.uLonge = VENTO.uLonge;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTempo; uniform float uLonge;')
      .replace('#include <project_vertex>', `
        vec4 mvPosition = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
          vec4 baseP = modelMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );
        #else
          vec4 baseP = modelMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );
        #endif
        vec4 wP = modelMatrix * mvPosition;
        float some = 1.0 - smoothstep( uLonge * 0.6, uLonge, distance( baseP.xz, cameraPosition.xz ) );
        float h = uv.y;
        float vento = sin( uTempo * 1.6 + wP.x * 0.3 + wP.z * 0.2 ) * 0.6 + sin( uTempo * 2.7 + wP.x * 0.8 - wP.z * 0.5 ) * 0.25;
        wP.x += vento * h * h * 0.2;
        wP.z += vento * h * h * 0.09;
        wP.xyz = baseP.xyz + ( wP.xyz - baseP.xyz ) * some; // longe: encolhe até sumir
        mvPosition = viewMatrix * wP;
        gl_Position = projectionMatrix * mvPosition;`);
  };
  return m;
}

let geoGrama, geoFlor, matGrama, matFlor;

// Planta grama e flores numa ilha. `tema.pintar` marca ruas/praças (sem grama).
export function plantarVegetacao(il, tema, grupo) {
  const cfg = PLANTAS[il.tema];
  if (!cfg) return;
  geoGrama ||= geometriaTufo(0.9, 0.62);
  geoFlor ||= geometriaTufo(0.55, 0.5);
  matGrama ||= materialPlanta(textura(false));
  matFlor ||= materialPlanta(textura(true));
  const R = rng(Math.round(il.x * 7 + il.z * 13) | 0), fator = movel ? 0.4 : 1;
  const grama = [], flores = [];
  const nG = Math.round(cfg.tufos * fator), nF = Math.round(cfg.flores * fator);
  const raio = il.raio * (il.id === 'cidade' ? 0.86 : 0.8);
  for (let tent = 0; (grama.length < nG || flores.length < nF) && tent < (nG + nF) * 4; tent++) {
    const a = R() * Math.PI * 2, r = Math.sqrt(R()) * raio;
    const lx = Math.cos(a) * r, lz = Math.sin(a) * r, x = il.x + lx, z = il.z + lz;
    const y = alturaIlha(il, x, z);
    if (y < 1.0) continue;                                        // praia
    if (tema.pintar && tema.pintar(lx, lz, y)) continue;          // rua, praça, campo...
    const ix = alturaIlha(il, x + 1.2, z) - y, iz = alturaIlha(il, x, z + 1.2) - y;
    if (Math.abs(ix) + Math.abs(iz) > 0.75) continue;            // encosta de pedra
    if (dentroDeObstaculo(x, y + 0.3, z)) continue;               // dentro de prédio/objeto
    const flor = flores.length < nF && (grama.length >= nG || R() < nF / (nG + nF) * 1.6);
    (flor ? flores : grama).push([x, y - 0.04, z, R() * Math.PI * 2, 0.7 + R() * 0.6, R()]);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), cor = new THREE.Color(), eixo = new THREE.Vector3(0, 1, 0);
  const montar = (lista, geo, mat, corDe) => {
    if (!lista.length) return;
    const mesh = new THREE.InstancedMesh(geo, mat, lista.length);
    lista.forEach(([x, y, z, rot, esc, v], i) => {
      q.setFromAxisAngle(eixo, rot);
      m4.compose(p.set(x, y, z), q, s.set(esc, esc * (0.8 + v * 0.5), esc));
      mesh.setMatrixAt(i, m4);
      mesh.setColorAt(i, corDe(v, cor));
    });
    mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.receiveShadow = true;
    grupo.add(mesh);
  };
  const base = new THREE.Color(cfg.grama);
  montar(grama, geoGrama, matGrama, (v, c) => c.copy(base).offsetHSL((v - 0.5) * 0.04, (v - 0.5) * 0.12, (v - 0.5) * 0.12));
  montar(flores, geoFlor, matFlor, (v, c) => c.set(cfg.cores[Math.floor(v * cfg.cores.length) % cfg.cores.length]));
}

export function atualizarVegetacao(t) { VENTO.uTempo.value = t; }
