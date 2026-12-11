// ============================================================
// Pré-visualização 3D do personagem na tela de customização.
// Arraste com o mouse/dedo para girar. A câmera aproxima do rosto
// quando a aba é Cabelo, Rosto ou Chapéu.
// ============================================================
import * as THREE from 'three';
import { construirPersonagem, descartar } from './personagem.js';

export function criarPrevia(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);

  cena.add(new THREE.HemisphereLight('#ffffff', '#6a5a4a', 1.6));
  const luz = new THREE.DirectionalLight('#ffffff', 2.4);
  luz.position.set(3, 5, 4);
  cena.add(luz);

  // Plataforma de madeira
  const chao = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 1.0, 0.12, 24),
    new THREE.MeshToonMaterial({ color: '#7a4a21' })
  );
  chao.position.y = -0.06;
  cena.add(chao);

  const pivo = new THREE.Group(); // gira com o arraste
  cena.add(pivo);

  let atual = null;
  let alvoCam = { y: 1.0, z: 5.4, olhaY: 0.95 };
  let camAtual = { ...alvoCam };
  let arrastando = false, ultimoX = 0, giro = 0.5;

  function mostrar(aparencia) {
    if (atual) { pivo.remove(atual.grupo); descartar(atual.grupo); }
    atual = construirPersonagem(aparencia);
    pivo.add(atual.grupo);
  }

  // Foco da câmera: 'corpo' (inteiro) ou 'rosto' (aproximado)
  function focar(tipo) {
    alvoCam = tipo === 'rosto' ? { y: 1.72, z: 2.5, olhaY: 1.68 } : { y: 1.0, z: 5.4, olhaY: 0.95 };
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
    if (!arrastando) giro += 0.004;
    pivo.rotation.y = giro;
    if (atual) {
      // Respiração e balanço leve dos braços
      atual.grupo.position.y = Math.sin(t * 2) * 0.012;
      atual.partes.bracoE.rotation.z = -0.05 + Math.sin(t * 2) * 0.03;
      atual.partes.bracoD.rotation.z = 0.05 - Math.sin(t * 2) * 0.03;
      atual.partes.cabeca.rotation.y = Math.sin(t * 0.9) * 0.12;
    }
    camAtual.y += (alvoCam.y - camAtual.y) * 0.1;
    camAtual.z += (alvoCam.z - camAtual.z) * 0.1;
    camAtual.olhaY += (alvoCam.olhaY - camAtual.olhaY) * 0.1;
    camera.position.set(0, camAtual.y, camAtual.z);
    camera.lookAt(0, camAtual.olhaY, 0);
    renderer.render(cena, camera);
  }
  return {
    mostrar, focar,
    iniciar() { if (!rodando) { rodando = true; ajustar(); quadro(); } },
    parar() { rodando = false; },
  };
}
