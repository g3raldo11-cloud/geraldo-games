// ============================================================
// Pós-processamento: brilho de verdade (bloom) nas luzes, no neon, na
// lava, nos poderes e no sol. A cena é desenhada em
// HDR (sem limite de brilho) e o tom de cor final é aplicado no fim.
// Fica desligado no celular e nos níveis de qualidade mais baixos.
// ============================================================
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { intensidadeNeon } from './mundo/lote.js';

let composer = null, ligado = false, cena = null, renderer = null;
let nevoaTela = null, nevoaHDR = null;
const _tam = new THREE.Vector2();

// Mesma curva ACES do three.js (para achar a cor de névoa equivalente em HDR).
function aces(c, exp) {
  const k = exp / 0.6, r = c[0] * k, g = c[1] * k, b = c[2] * k;
  const i = [0.59719 * r + 0.35458 * g + 0.04823 * b, 0.076 * r + 0.90834 * g + 0.01566 * b, 0.0284 * r + 0.13383 * g + 0.83777 * b];
  const f = i.map((v) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081));
  return [1.60475 * f[0] - 0.53108 * f[1] - 0.07367 * f[2], -0.10208 * f[0] + 1.10813 * f[1] - 0.00605 * f[2], -0.00327 * f[0] - 0.07276 * f[1] + 1.07602 * f[2]];
}
// Cor linear que, depois do tom ACES, fica igual à cor `alvo` (linear).
function inversoACES(alvo, exp) {
  let x = [alvo.r, alvo.g, alvo.b];
  for (let it = 0; it < 60; it++) {
    const y = aces(x, exp);
    x = x.map((v, i) => Math.max(1e-4, v * (([alvo.r, alvo.g, alvo.b][i] + 1e-4) / (Math.max(y[i], 0) + 1e-4)) ** 0.7));
  }
  return new THREE.Color(x[0], x[1], x[2]);
}

// Só brilha o que é luz de verdade: neon, lava, lâmpadas, o disco do sol e os
// efeitos somados (aditivos) dos poderes. Esses materiais escrevem alfa acima
// de 1 no buffer HDR e o filtro de brilho usa esse excesso como máscara (o
// que é fraco, como os feixes de luz do Cabaré, fica de fora). Assim paredes
// claras no sol, nuvens e o céu não brilham.
function soLuzes(bloom) {
  const m = bloom.materialHighPassFilter;
  m.fragmentShader = m.fragmentShader.replace(
    'gl_FragColor = mix( outputColor, texel, alpha );',
    'float marca = clamp( ( texel.a - 1.15 ) / 0.85, 0.0, 1.0 );\n\t\t\tgl_FragColor = vec4( min( texel.rgb, vec3( 6.0 ) ) * marca, 1.0 );');
  m.needsUpdate = true;
  return bloom;
}

// Efeitos somados fracos (feixes de luz do Cabaré) ficam fortes demais em HDR
// sobre fundo escuro: com o brilho ligado eles usam outra opacidade.
const suaves = [];
export function aditivoSuave(mat, opacHDR) {
  mat.userData.opacLDR = mat.opacity; mat.userData.opacHDR = opacHDR;
  suaves.push(mat);
  if (ligado) mat.opacity = opacHDR;
}

export function iniciarPos(r, scene, camera) {
  renderer = r; cena = scene;
  try {
    const alvo = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, alvo);
    composer.addPass(new RenderPass(scene, camera));
    // força e raio do brilho (o limiar não é usado: quem brilha é marcado no alfa)
    composer.addPass(soLuzes(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.1, 0)));
    composer.addPass(new OutputPass());
  } catch (e) {
    console.warn('Pós-processamento indisponível:', e);
    composer = null;
  }
  // a névoa é misturada antes do tom de cor no HDR: ajusta para ficar igual
  nevoaTela = scene.fog?.color.clone() || null;
  if (nevoaTela) nevoaHDR = inversoACES(nevoaTela, renderer.toneMappingExposure); // (a cor já está em linear)
  ajustarPos();
}

export function ajustarPos() {
  if (!composer) return;
  renderer.getSize(_tam);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(_tam.x, _tam.y);
}

export function ligarPos(sim) {
  ligado = !!sim && !!composer;
  if (cena?.fog && nevoaTela) cena.fog.color.copy(ligado ? nevoaHDR : nevoaTela);
  intensidadeNeon(ligado ? 2.2 : 1); // neon e lava mais fortes quando há brilho
  for (const m of suaves) m.opacity = ligado ? m.userData.opacHDR : m.userData.opacLDR;
}
export const posLigado = () => ligado;

export function desenharCena(camera, dt) {
  if (ligado) composer.render(dt);
  else renderer.render(cena, camera);
}
