// ============================================================
// O jogo em si: jogador, câmera, controles, barcos, HUD e minimapa.
// ============================================================
import * as THREE from 'three';
import { construirPersonagem, descartar, modeloPronto, modeloCarregado } from './personagem.js';
import { criarMundo } from './mundo/mundo.js';
import { alturaChao, resolverColisao, zonaSegura, ilhaEm, ilhas, MUNDO } from './mundo/terreno.js';
import { waveY } from './mundo/mar.js';

const $ = (id) => document.getElementById(id);
let S = null; // estado do jogo (criado uma vez)

function mostrarToast(txt) {
  const el = $('hud-toast');
  el.textContent = txt; el.hidden = false;
  clearTimeout(mostrarToast.t);
  mostrarToast.t = setTimeout(() => { el.hidden = true; }, 3200);
}

// ---------- Criação (só na primeira vez) ----------
function criar() {
  const canvas = $('jogo');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.5;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 6000);
  const mundo = criarMundo(cena, camera, mostrarToast, renderer);

  S = {
    canvas, renderer, cena, camera, mundo,
    teclas: new Set(), yaw: 0, pitch: 0.25, terceira: true,
    jog: { x: 0, y: 0, z: 0, vy: 0, noChao: true, nadando: false, rot: 0, fase: 0, barco: null, vel: 0 },
    char: null, pausado: true, rodando: false, travado: false,
    ultimo: 0, t: 0, tHud: 0, tMapa: 0, alvo: null, mapaBase: null,
  };

  const ajustar = () => {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', ajustar); ajustar();

  // Teclado
  window.addEventListener('keydown', (e) => {
    if (!S.rodando || e.repeat && e.code !== 'KeyW') { if (S.rodando && ['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); return; }
    if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    S.teclas.add(e.code);
    if (S.pausado) return;
    if (e.code === 'KeyE') interagir();
    if (e.code === 'KeyV') { S.terceira = !S.terceira; mostrarToast(S.terceira ? 'Câmera: terceira pessoa' : 'Câmera: primeira pessoa'); }
  });
  window.addEventListener('keyup', (e) => S.teclas.delete(e.code));
  window.addEventListener('blur', () => S.teclas.clear());

  // Mouse: trava o cursor ao clicar; Esc solta e pausa
  canvas.addEventListener('click', () => { if (S.rodando && !S.pausado && !S.travado) canvas.requestPointerLock?.(); });
  document.addEventListener('pointerlockchange', () => {
    S.travado = document.pointerLockElement === canvas;
    if (!S.travado && S.rodando && !S.pausado) pausar(true);
  });
  const olhar = (dx, dy) => {
    S.yaw -= dx * 0.0025;
    S.pitch = Math.max(-0.95, Math.min(1.3, S.pitch - dy * 0.0025));
  };
  document.addEventListener('mousemove', (e) => { if (S.rodando && !S.pausado && S.travado) olhar(e.movementX, e.movementY); });
  // sem pointer lock (ex.: toque/iframe): arrastar para olhar
  let arr = null;
  canvas.addEventListener('pointerdown', (e) => { arr = e.pointerId; });
  window.addEventListener('pointerup', () => { arr = null; });
  canvas.addEventListener('pointermove', (e) => { if (arr === e.pointerId && !S.travado && !S.pausado) olhar(e.movementX, e.movementY); });

  $('pausa-continuar').onclick = () => pausar(false);
  $('pausa-menu').onclick = () => sair();
  desenharMapaBase();
}

// ---------- Pausa / saída ----------
function pausar(sim) {
  S.pausado = sim;
  $('pausa').hidden = !sim;
  if (sim) { if (document.pointerLockElement) document.exitPointerLock(); S.teclas.clear(); }
  else { S.ultimo = performance.now(); S.canvas.requestPointerLock?.(); }
}
function sair() {
  S.rodando = false; S.pausado = true;
  $('pausa').hidden = true; $('hud').hidden = true; S.canvas.hidden = true;
  if (document.pointerLockElement) document.exitPointerLock();
  if (S.aoSair) S.aoSair();
}

// ---------- Interação (tecla E) ----------
function interagir() {
  const j = S.jog;
  if (j.barco) { descerDoBarco(); return; }
  const a = S.alvo;
  if (!a) return;
  if (a.barco) subirNoBarco(a.barco);
  else if (a.acao) a.acao();
}
function subirNoBarco(b) {
  S.jog.barco = b; b.piloto = true; S.jog.nadando = false; S.jog.vy = 0;
  mostrarToast('W/S acelera e freia · A/D vira · Shift turbo · E desce');
}
function descerDoBarco() {
  const j = S.jog, b = j.barco, sx = Math.sin(b.rot), cz = Math.cos(b.rot);
  const rx = -cz, rz = sx; // direita do barco
  let pos = null;
  for (const d of [3, 4.5, 6, 7.5]) for (const lado of [1, -1]) {
    const x = b.x + rx * d * lado, z = b.z + rz * d * lado;
    if (alturaChao(x, z) > 0.5) { pos = [x, z]; break; }
    if (!pos && d === 3 && lado === 1) pos = null;
  }
  if (!pos) pos = [b.x + rx * 3.2, b.z + rz * 3.2];
  b.piloto = false; j.barco = null;
  j.x = pos[0]; j.z = pos[1]; j.y = Math.max(alturaChao(j.x, j.z), -0.8) + 0.3; j.vy = 0;
}

// ---------- Início / reinício ----------
export function iniciarJogo(save, aoSair) {
  // o modelo do personagem (GLB) precisa ter chegado
  if (!modeloCarregado()) {
    modeloPronto.then(() => iniciarJogo(save, aoSair), () => alert('Não deu para carregar o personagem. Recarregue a página.'));
    return;
  }
  if (!S) criar();
  S.aoSair = aoSair;
  // reconstrói o personagem com a aparência atual
  if (S.char) { S.cena.remove(S.char.grupo); descartar(S.char.grupo); }
  S.char = construirPersonagem(save.aparencia);
  S.cena.add(S.char.grupo);
  const sp = S.mundo.spawn, j = S.jog;
  Object.assign(j, { x: sp.x, y: sp.y, z: sp.z, vy: 0, noChao: true, nadando: false, barco: null, vel: 0 });
  S.yaw = Math.atan2(-sp.x, -sp.z); S.pitch = 0.25;
  S.canvas.hidden = false; $('hud').hidden = false;
  S.rodando = true; S.pausado = true; $('pausa').hidden = false;
  $('pausa-titulo').textContent = 'Pronto para zarpar?';
  $('pausa-continuar').textContent = '▶ Jogar';
  S.ultimo = performance.now();
  requestAnimationFrame(quadro);
  window.__jogo = S; // facilita testes
}

// ---------- Loop principal ----------
function quadro(agora) {
  if (!S.rodando) return;
  requestAnimationFrame(quadro);
  const dt = Math.min(0.05, (agora - S.ultimo) / 1000); S.ultimo = agora;
  if (!S.pausado) { S.t += dt; atualizarJogador(dt); }
  for (const b of S.mundo.barcos) b.atualizar(S.pausado ? 0 : dt, S.t, b.piloto ? entradaBarco() : null);
  S.mundo.atualizar(S.t, dt, S.jog);
  posicionarModelo();
  posicionarCamera();
  S.tHud -= dt; if (S.tHud <= 0) { S.tHud = 0.15; atualizarHud(); }
  S.tMapa -= dt; if (S.tMapa <= 0) { S.tMapa = 0.1; desenharMapa(); }
  S.renderer.render(S.cena, S.camera);
}

const tecla = (...c) => c.some((k) => S.teclas.has(k));
function entradaBarco() {
  return { frente: tecla('KeyW', 'ArrowUp'), tras: tecla('KeyS', 'ArrowDown'), esq: tecla('KeyA', 'ArrowLeft'), dir: tecla('KeyD', 'ArrowRight'), turbo: tecla('ShiftLeft', 'ShiftRight') };
}

function atualizarJogador(dt) {
  const j = S.jog, t = S.t;
  if (j.barco) {
    const b = j.barco;
    const a = b.assento; j.x = a.x; j.z = a.z; j.y = a.y; j.rot = b.rot;
    j.vel = Math.abs(b.v) * 0.1;
    return;
  }
  const f = (tecla('KeyW', 'ArrowUp') ? 1 : 0) - (tecla('KeyS', 'ArrowDown') ? 1 : 0);
  const r = (tecla('KeyD', 'ArrowRight') ? 1 : 0) - (tecla('KeyA', 'ArrowLeft') ? 1 : 0);
  const sy = Math.sin(S.yaw), cy = Math.cos(S.yaw);
  let dx = sy * f - cy * r, dz = cy * f + sy * r;
  const m = Math.hypot(dx, dz);
  if (m > 0) { dx /= m; dz /= m; }
  const corre = tecla('ShiftLeft', 'ShiftRight');
  const vel = j.nadando ? (corre ? 6 : 4.5) : corre ? 12 : 7;
  let nx = j.x + dx * vel * dt, nz = j.z + dz * vel * dt;
  [nx, nz] = resolverColisao(nx, nz, 0.45);
  const lim = Math.hypot(nx, nz);
  if (lim > MUNDO.raio) { nx *= MUNDO.raio / lim; nz *= MUNDO.raio / lim; }
  // paredes/degraus altos demais bloqueiam o movimento
  const gyN = alturaChao(nx, nz);
  const degrau = j.nadando ? 2.2 : 0.8;
  if (gyN - j.y > degrau && gyN > -0.3) { nx = j.x; nz = j.z; }
  const moveu = Math.hypot(nx - j.x, nz - j.z);
  j.x = nx; j.z = nz;
  j.vel += (moveu / dt - j.vel) * 0.3;
  if (m > 0) { // vira o corpo para a direção do movimento
    const alvo = Math.atan2(dx, dz);
    let dif = alvo - j.rot; dif = Math.atan2(Math.sin(dif), Math.cos(dif));
    j.rot += dif * Math.min(1, dt * 14);
  }

  const gy = alturaChao(j.x, j.z), agua = waveY(j.x, j.z, t);
  if (gy >= -0.3) { // em terra firme (ou doca)
    if (tecla('Space') && (j.noChao || j.nadando) && !(j.nadando && gy < j.y - 0.1)) { j.vy = 9; j.noChao = false; j.nadando = false; }
    j.vy -= 28 * dt; j.y += j.vy * dt;
    if (j.y <= gy) { j.y = gy; j.vy = 0; j.noChao = true; j.nadando = false; } else j.noChao = false;
  } else { // sobre o mar
    if (!j.nadando) {
      j.vy -= 28 * dt; j.y += j.vy * dt; j.noChao = false;
      if (j.y < agua) { j.nadando = true; j.vy = 0; }
    } else {
      j.y += (agua - 0.9 - j.y) * Math.min(1, dt * 6); j.vy = 0; j.noChao = false;
    }
  }
}

function posicionarModelo() {
  const j = S.jog, g = S.char.grupo, p = S.char.partes, t = S.t;
  g.position.set(j.x, j.y, j.z);
  g.rotation.y = j.rot;
  g.visible = S.terceira;
  const zero = () => { p.joelhoE.rotation.x = p.joelhoD.rotation.x = 0; p.cotoveloE.rotation.x = p.cotoveloD.rotation.x = -0.12; };
  p.tronco.rotation.set(0, 0, 0);
  if (j.barco) { // segurando o leme
    p.bracoE.rotation.x = p.bracoD.rotation.x = -0.9; p.cotoveloE.rotation.x = p.cotoveloD.rotation.x = -0.5;
    p.pernaE.rotation.x = p.pernaD.rotation.x = 0; p.joelhoE.rotation.x = p.joelhoD.rotation.x = 0;
    return;
  }
  const v = Math.min(1, j.vel / 12);
  if (j.nadando) { // braçada de nado
    const c = t * 5;
    p.bracoE.rotation.x = -2.5 + Math.sin(c) * 0.7; p.bracoD.rotation.x = -2.5 + Math.sin(c + PI) * 0.7;
    p.cotoveloE.rotation.x = p.cotoveloD.rotation.x = -0.3;
    p.pernaE.rotation.x = Math.sin(c * 1.5) * 0.4; p.pernaD.rotation.x = -Math.sin(c * 1.5) * 0.4;
    p.joelhoE.rotation.x = Math.max(0, Math.sin(c * 1.5)) * 0.6; p.joelhoD.rotation.x = Math.max(0, -Math.sin(c * 1.5)) * 0.6;
  } else if (!j.noChao) { // no ar
    p.bracoE.rotation.x = -1.6; p.bracoD.rotation.x = -1.6; p.cotoveloE.rotation.x = p.cotoveloD.rotation.x = -0.5;
    p.pernaE.rotation.x = -0.5; p.pernaD.rotation.x = 0.2; p.joelhoE.rotation.x = 0.9; p.joelhoD.rotation.x = 0.3;
  } else {
    j.fase += j.vel * 0.075;
    const amp = Math.min(0.85, j.vel / 10), s1 = Math.sin(j.fase);
    p.pernaE.rotation.x = s1 * amp; p.pernaD.rotation.x = -s1 * amp;
    // joelhos dobram quando a perna balança para trás
    p.joelhoE.rotation.x = Math.max(0, -Math.cos(j.fase)) * amp * 1.1; p.joelhoD.rotation.x = Math.max(0, Math.cos(j.fase)) * amp * 1.1;
    p.bracoE.rotation.x = -s1 * amp * 0.9; p.bracoD.rotation.x = s1 * amp * 0.9;
    const dobra = -0.12 - amp * 0.8; // cotovelos dobram ao correr
    p.cotoveloE.rotation.x = p.cotoveloD.rotation.x = dobra;
    p.tronco.rotation.x = amp * 0.14; // inclina para a frente
    p.tronco.rotation.y = s1 * amp * 0.12; // ombros giram contra as pernas
    if (v < 0.02) { zero(); p.bracoE.rotation.x = Math.sin(t * 1.6) * 0.02; p.bracoD.rotation.x = -Math.sin(t * 1.6) * 0.02; p.cabeca.rotation.y = Math.sin(t * 0.4) * 0.15; }
    else p.cabeca.rotation.y *= 0.9;
  }
}
const PI = Math.PI;

function posicionarCamera() {
  const j = S.jog, cam = S.camera;
  const cp = Math.cos(S.pitch), d = new THREE.Vector3(Math.sin(S.yaw) * cp, Math.sin(S.pitch), Math.cos(S.yaw) * cp);
  const noBarco = !!j.barco;
  if (S.terceira) {
    const alvo = new THREE.Vector3(j.x, j.y + (noBarco ? 3 : 1.55), j.z);
    const dist = noBarco ? 9 + j.barco.cfg.comp * 0.55 : 4.2;
    cam.position.copy(alvo).addScaledVector(d, -dist);
    const gy = alturaChao(cam.position.x, cam.position.z);
    cam.position.y = Math.max(cam.position.y, gy + 0.7, waveY(cam.position.x, cam.position.z, S.t) + 0.6);
    cam.lookAt(alvo);
  } else {
    cam.position.set(j.x, j.y + (j.nadando ? 0.9 : 1.7), j.z);
    cam.lookAt(cam.position.clone().add(d));
  }
}

// ---------- HUD ----------
function atualizarHud() {
  const j = S.jog;
  // local atual
  const il = ilhaEm(j.x, j.z);
  let txt;
  if (zonaSegura(j.x, j.z)) txt = '🏙️ Cidade Portuária · <b>Zona segura</b>';
  else if (il) txt = `🏝️ ${il.nome} · Nível recomendado ${il.nivel} · <b class="pvp">PvP liberado</b>`;
  else txt = '🌊 Mar aberto · <b class="pvp">PvP liberado</b>';
  if ($('hud-local').dataset.t !== txt) { $('hud-local').innerHTML = txt; $('hud-local').dataset.t = txt; }
  // prompt de interação
  let alvo = null, melhor = 1e9;
  if (!j.barco) {
    for (const i of S.mundo.ctx.interativos) {
      const d = Math.hypot(i.x - j.x, i.z - j.z);
      if (d < i.raio && d < melhor) { melhor = d; alvo = i; }
    }
  }
  S.alvo = alvo;
  const p = $('hud-prompt');
  if (j.barco) { p.hidden = false; p.innerHTML = '<kbd>E</kbd> Descer do barco'; }
  else if (alvo) { p.hidden = false; p.innerHTML = `<kbd>E</kbd> ${alvo.barco ? 'Subir no barco' : alvo.texto}`; }
  else p.hidden = true;
  $('mira').hidden = S.terceira;
  // título da pausa depois da primeira vez
  $('pausa-titulo').textContent = $('pausa-titulo').textContent === 'Pronto para zarpar?' && S.t > 0 ? 'Jogo pausado' : $('pausa-titulo').textContent;
}

// ---------- Minimapa ----------
const MAPA = 180, ESC = MAPA / (MUNDO.raio * 2.1);
const mx = (x) => MAPA / 2 + x * ESC, mz = (z) => MAPA / 2 + z * ESC;
function desenharMapaBase() {
  const c = document.createElement('canvas'); c.width = c.height = MAPA;
  const x = c.getContext('2d');
  x.fillStyle = '#1f6fa8'; x.fillRect(0, 0, MAPA, MAPA);
  x.strokeStyle = 'rgba(255,255,255,.25)'; x.beginPath(); x.arc(MAPA / 2, MAPA / 2, MUNDO.raio * ESC, 0, PI * 2); x.stroke();
  const cores = { cidade: '#f0dca0', perdizes: '#6fae58', corinthians: '#9a9a9a', cabare: '#8a3fb0', magma: '#d0501a', virtual: '#1aa8d8', viltrumita: '#9a8fa8', dokidoki: '#ff8fbd', princesas: '#8fd68a' };
  ilhas.forEach((il, i) => {
    x.fillStyle = cores[il.tema]; x.beginPath(); x.arc(mx(il.x), mz(il.z), il.raio * 0.9 * ESC, 0, PI * 2); x.fill();
    x.fillStyle = '#000'; x.font = 'bold 10px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(i === 0 ? '⚓' : String(i), mx(il.x), mz(il.z));
  });
  S.mapaBase = c;
}
function desenharMapa() {
  const cv = $('minimapa'), x = cv.getContext('2d'), j = S.jog;
  x.clearRect(0, 0, MAPA, MAPA); x.drawImage(S.mapaBase, 0, 0);
  x.save(); x.translate(mx(j.x), mz(j.z)); x.rotate(Math.atan2(-Math.sin(S.yaw), Math.cos(S.yaw)) + 0 * 0);
  // seta aponta para onde a câmera olha: direção (sin yaw, cos yaw) no mapa (x, z)
  x.restore();
  const ang = Math.atan2(Math.cos(S.yaw), Math.sin(S.yaw)); // ângulo no plano do mapa
  x.save(); x.translate(mx(j.x), mz(j.z)); x.rotate(ang);
  x.fillStyle = '#ffe14d'; x.strokeStyle = '#000'; x.lineWidth = 1.5;
  x.beginPath(); x.moveTo(7, 0); x.lineTo(-5, -4.5); x.lineTo(-3, 0); x.lineTo(-5, 4.5); x.closePath(); x.fill(); x.stroke();
  x.restore();
}
