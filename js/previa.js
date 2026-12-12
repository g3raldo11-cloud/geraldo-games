// ============================================================
// Pré-visualização 3D do personagem na tela de customização.
// Arraste com o mouse/dedo para girar. A câmera aproxima do rosto
// quando a aba é Cabelo, Rosto ou Chapéu.
// ============================================================
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { construirPersonagem, descartar, modeloPronto, modeloCarregado } from './personagem.js';

export function criarPrevia(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const cena = new THREE.Scene();
  // iluminação por imagem (reflexos e luz suave realistas)
  const pm = new THREE.PMREMGenerator(renderer);
  cena.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  cena.environmentIntensity = 0.55;
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);

  cena.add(new THREE.HemisphereLight('#dfeaff', '#6a5a4a', 0.5));
  const luz = new THREE.DirectionalLight('#fff1dc', 2.0);
  luz.position.set(2.5, 4, 3.5);
  luz.castShadow = true;
  luz.shadow.mapSize.set(1024, 1024);
  luz.shadow.camera.left = -1.5; luz.shadow.camera.right = 1.5; luz.shadow.camera.top = 2.4; luz.shadow.camera.bottom = -0.5;
  luz.shadow.bias = -0.0004; luz.shadow.normalBias = 0.01;
  cena.add(luz);
  const contra = new THREE.DirectionalLight('#9fc4ff', 1.1); contra.position.set(-3, 2.5, -3); cena.add(contra);

  // Plataforma de madeira
  const chao = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 0.85, 0.1, 48),
    new THREE.MeshStandardMaterial({ color: '#6b4a2e', roughness: 0.8 })
  );
  chao.position.y = -0.05; chao.receiveShadow = true;
  cena.add(chao);

  const pivo = new THREE.Group(); // gira com o arraste
  cena.add(pivo);

  let atual = null;
  let alvoCam = { y: 1.0, z: 5.1, olhaY: 0.95 };
  let camAtual = { ...alvoCam };
  let arrastando = false, ultimoX = 0, giro = 0.5;

  let pedido = null, esperando = false;
  function mostrar(aparencia) {
    pedido = aparencia;
    if (!modeloCarregado()) { // espera o modelo chegar (uma vez só)
      if (!esperando) { esperando = true; modeloPronto.then(() => mostrar(pedido)); }
      return;
    }
    if (atual) { pivo.remove(atual.grupo); descartar(atual.grupo); }
    atual = construirPersonagem(aparencia);
    pivo.add(atual.grupo);
  }

  // Foco da câmera: 'corpo' (inteiro) ou 'rosto' (aproximado)
  function focar(tipo) {
    alvoCam = tipo === 'rosto' ? { y: 1.76, z: 1.4, olhaY: 1.73 } : { y: 1.0, z: 5.1, olhaY: 0.95 };
  }

  canvas.addEventListener('pointerdown', (e) => { arrastando = true; ultimoX = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (arrastando) { giro += (e.clientX - ultimoX) * 0.011; ultimoX = e.clientX; } });
  const soltar = () => { arrastando = false; };
  canvas.addEventListener('pointerup', soltar);
  canvas.addEventListener('pointercancel', soltar);

  function ajustar() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(ajustar).observe(canvas);

  const inicio = performance.now();
  let rodando = false;
  function quadro() {
    if (!rodando) return;
    requestAnimationFrame(quadro);
    const t = (performance.now() - inicio) / 1000;
    const dt = Math.min(0.05, t - (quadro.tAnt ?? t)); quadro.tAnt = t;
    if (!arrastando) giro += 0.004;
    if (atual && atual.atualizar) atual.atualizar(dt, t, 0); // capa, fogo
    pivo.rotation.y = giro;
    if (atual) {
      // Respiração e balanço leve dos braços
      atual.grupo.position.y = Math.sin(t * 2) * 0.004;
      atual.partes.bracoE.rotation.z = -0.07 + Math.sin(t * 2) * 0.01;
      atual.partes.bracoD.rotation.z = 0.07 - Math.sin(t * 2) * 0.01;
      atual.partes.cabeca.rotation.y = Math.sin(t * 0.9) * 0.1;
    }
    camAtual.y += (alvoCam.y - camAtual.y) * 0.1;
    camAtual.z += (alvoCam.z - camAtual.z) * 0.1;
    camAtual.olhaY += (alvoCam.olhaY - camAtual.olhaY) * 0.1;
    camera.position.set(0, camAtual.y, camAtual.z);
    camera.lookAt(0, camAtual.olhaY, 0);
    renderer.render(cena, camera);
  }
  return {
    mostrar, focar, girar(v) { giro = v; },
    iniciar() { if (!rodando) { rodando = true; ajustar(); quadro(); } },
    parar() { rodando = false; },
  };
}
