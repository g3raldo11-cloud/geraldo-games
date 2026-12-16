// ============================================================
// Controles de toque (celular e tablet):
//   - joystick que aparece onde o dedo encosta, na metade esquerda;
//   - arrastar na metade direita gira a câmera;
//   - botão de pular e atalhos (pausa, inventário, conquistas, câmera);
//   - os poderes e o ataque são os próprios botões da barra de poderes;
//   - o aviso "E Interagir" vira um botão.
// Para testar no computador: abra o jogo com ?toque=1 no endereço.
// ============================================================
import { S } from './nucleo.js';

export function ehToque() {
  if (/[?&]toque=1/.test(location.search)) return true;
  return matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && matchMedia('(hover: none)').matches);
}

export function iniciarToque(acoes) {
  if (!ehToque()) return false;
  S.toque = true;
  document.body.classList.add('toque');
  const raiz = document.getElementById('toque');
  const q = (sel) => raiz.querySelector(sel);
  const ativo = () => S.rodando && !S.pausado && !S.painel;

  // ---------- Joystick (andar) ----------
  const zonaE = q('.zona-esq'), base = q('.joy-base'), pino = q('.joy-pino');
  const R = 55;
  let idJ = null, cx = 0, cy = 0;
  zonaE.addEventListener('pointerdown', (e) => {
    if (idJ !== null || !ativo()) return;
    idJ = e.pointerId; zonaE.setPointerCapture?.(e.pointerId);
    cx = e.clientX; cy = e.clientY;
    base.style.left = cx + 'px'; base.style.top = cy + 'px'; base.hidden = false;
    pino.style.transform = 'translate(-50%, -50%)';
    S.joy = { f: 0, r: 0, corre: false };
  });
  zonaE.addEventListener('pointermove', (e) => {
    if (e.pointerId !== idJ) return;
    let dx = e.clientX - cx, dy = e.clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > R) { dx *= R / d; dy *= R / d; }
    pino.style.transform = `translate(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px))`;
    S.joy = ativo() ? { f: -dy / R, r: dx / R, corre: d > R * 0.95 } : null;
  });
  const fimJ = (e) => { if (e.pointerId !== idJ) return; idJ = null; base.hidden = true; S.joy = null; };
  zonaE.addEventListener('pointerup', fimJ);
  zonaE.addEventListener('pointercancel', fimJ);

  // ---------- Arrastar para olhar ----------
  const zonaD = q('.zona-dir');
  let idO = null, ox = 0, oy = 0;
  zonaD.addEventListener('pointerdown', (e) => {
    if (idO !== null) return;
    idO = e.pointerId; zonaD.setPointerCapture?.(e.pointerId); ox = e.clientX; oy = e.clientY;
  });
  zonaD.addEventListener('pointermove', (e) => {
    if (e.pointerId !== idO) return;
    if (ativo()) acoes.olhar((e.clientX - ox) * 1.7, (e.clientY - oy) * 1.7);
    ox = e.clientX; oy = e.clientY;
  });
  const fimO = (e) => { if (e.pointerId === idO) idO = null; };
  zonaD.addEventListener('pointerup', fimO);
  zonaD.addEventListener('pointercancel', fimO);

  // ---------- Botões ----------
  const botao = (sel, aoApertar, aoSoltar) => {
    const b = q(sel);
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      b.setPointerCapture?.(e.pointerId); b.classList.add('ap'); aoApertar();
    });
    const solta = () => { b.classList.remove('ap'); aoSoltar?.(); };
    b.addEventListener('pointerup', solta);
    b.addEventListener('pointercancel', solta);
  };
  botao('.bt-pular', () => { if (ativo()) S.teclas.add('Space'); }, () => S.teclas.delete('Space'));
  botao('.bt-pausa', () => { if (ativo()) acoes.pausar(); });
  botao('.bt-inv', () => { if (ativo()) acoes.abrir('inventario'); });
  botao('.bt-conq', () => { if (ativo()) acoes.abrir('conquistas'); });
  botao('.bt-mapa', () => { if (ativo()) acoes.abrir('mapa'); });
  botao('.bt-cam', () => { if (ativo()) acoes.camera(); });
  document.getElementById('hud-prompt').addEventListener('pointerdown', (e) => { e.preventDefault(); if (ativo()) acoes.interagir(); });
  return true;
}
