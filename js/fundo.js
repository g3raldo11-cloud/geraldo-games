// ============================================================
// Cena de fundo animada do menu: mar low-poly, um navio e o sol.
// Leve de propósito (roda bem em PC simples).
// ============================================================
import * as THREE from 'three';
import { material } from './personagem.js';

export function iniciarFundo(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));

  const cena = new THREE.Scene();
  cena.background = new THREE.Color('#79c7f2');
  cena.fog = new THREE.Fog('#a9defa', 40, 130);

  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 300);

  cena.add(new THREE.HemisphereLight('#ffffff', '#3a7ca8', 1.5));
  const sol = new THREE.DirectionalLight('#fff3d6', 2.2);
  sol.position.set(-30, 40, -20);
  cena.add(sol);

  // Disco do sol no horizonte
  const disco = new THREE.Mesh(new THREE.CircleGeometry(9, 24), new THREE.MeshBasicMaterial({ color: '#fff0b0', fog: false }));
  disco.position.set(-38, 22, -110);
  cena.add(disco);

  // Mar: plano com vértices que ondulam
  const geo = new THREE.PlaneGeometry(260, 260, 56, 56);
  geo.rotateX(-Math.PI / 2);
  const base = geo.attributes.position.array.slice();
  const mar = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: '#1f7fc4', flatShading: true }));
  cena.add(mar);

  // Navio simples
  const navio = new THREE.Group();
  const casco = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1, 9), material('#7a4a21'));
  casco.position.y = 0.2;
  const proa = new THREE.Mesh(new THREE.ConeGeometry(1.6, 3, 4), material('#7a4a21'));
  proa.rotation.set(Math.PI / 2, Math.PI / 4, 0);
  proa.scale.set(1, 1, 0.65);
  proa.position.set(0, 0.2, 5.6);
  const convés = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.1, 8.6), material('#c9a46a'));
  convés.position.y = 0.72;
  const mastro = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 8, 8), material('#4a2c17'));
  mastro.position.set(0, 4.5, 0.5);
  const vela = new THREE.Mesh(new THREE.BoxGeometry(4.6, 4.2, 0.06), material('#f5efe0'));
  vela.position.set(0, 5.1, 0.7);
  const bandeira = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 0.05), material('#1a1a1a'));
  bandeira.position.set(0.75, 8.2, 0.5);
  navio.add(casco, proa, convés, mastro, vela, bandeira);
  navio.position.set(15, 0, -4);
  navio.rotation.y = 0.5;
  cena.add(navio);

  function ajustar() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', ajustar);
  ajustar();

  const inicio = performance.now();
  let ativo = true;
  function quadro() {
    if (!ativo) return;
    requestAnimationFrame(quadro);
    const t = (performance.now() - inicio) / 1000;
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3], z = base[i * 3 + 2];
      pos.setY(i, Math.sin(x * 0.18 + t * 1.1) * 0.55 + Math.cos(z * 0.23 + t * 0.9) * 0.45);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    navio.position.y = Math.sin(t * 1.1) * 0.25 - 0.1; navio.position.x = 15 + Math.sin(t * 0.15) * 2;
    navio.rotation.z = Math.sin(t * 0.8) * 0.05;
    navio.rotation.x = Math.cos(t * 0.9) * 0.03;
    camera.position.set(Math.sin(t * 0.08) * 18, 5.5 + Math.sin(t * 0.2), 22);
    camera.lookAt(4, 3, -6);
    renderer.render(cena, camera);
  }
  quadro();
  let forcadoParado = false;
  // Permite pausar quando a aba não está visível
  document.addEventListener('visibilitychange', () => {
    const vis = !document.hidden;
    if (vis && !ativo && !forcadoParado) { ativo = true; quadro(); } else if (!vis) ativo = false;
  });
  return {
    parar() { forcadoParado = true; ativo = false; },
    retomar() { if (forcadoParado) { forcadoParado = false; ativo = true; quadro(); } },
  };
}
