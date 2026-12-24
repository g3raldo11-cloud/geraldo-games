// Página de conferência da casa (só no desenvolvimento): abre os pacotes e deixa a câmera em window.__casa
import * as THREE from 'three';
import { ASSETS } from '../config';
import { Cenario } from '../mundo/cenario';
import { COMODOS, type Comodo } from '../mundo/sondas';

const q = new URLSearchParams(location.search);
const canvas = document.getElementById('c') as HTMLCanvasElement;
const r = new THREE.WebGLRenderer({ canvas, antialias: true });
r.debug.checkShaderErrors = true;
r.toneMapping = THREE.ACESFilmicToneMapping;
const W = +(q.get('w') ?? 960), H = +(q.get('h') ?? 540);
r.setSize(W, H);
const cena = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(60, W / H, 0.04, 120);
const busca = async (n: string): Promise<ArrayBuffer> => (await fetch(`${ASSETS}casa/${n}`)).arrayBuffer();
const casa = new Cenario(r, cena, { lado: +(q.get('lado') ?? 512), luz: 1536, aniso: 8, reflexo: +(q.get('reflexo') ?? 128) });
const alvo = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
const tela = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: alvo.texture }, e: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D t; uniform float e; varying vec2 u; void main(){ gl_FragColor = vec4(texture2D(t,u).rgb*e,1.); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }', depthTest: false }));
const cenaTela = new THREE.Scene(); cenaTela.add(tela); const camTela = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const t0 = performance.now();
const passo = (s: string): void => console.log(`[${Math.round(performance.now() - t0)} ms] ${s}`);
await Promise.all([busca('cam_quarto.bin').then((b) => casa.texturas(b)), busca('cam_casa.bin').then((b) => casa.texturas(b)), busca('cam_fora.bin').then((b) => casa.texturas(b))]); passo('texturas');
await casa.luz(await busca('luz_quarto.bin'), [['quarto', 'quarto_a', 0, 3], ['quarto', 'quarto_b', 1, 3]]);
await casa.luz(await busca('luz_casa.bin'), [['casa', 'casa_a', 0, 3], ['casa', 'casa_b', 1, 3]]);
await casa.luz(await busca('luz_fora.bin'), [['fora', 'fora_a', 0, 3], ['fora', 'fora_b', 1, 3], ['chao', 'chao_a', 0, 3], ['chao', 'chao_b', 1, 3]]); passo('luzes');
casa.abrirSondas(await busca('sondas.bin')); passo('sondas');
await casa.malhas(await busca('geo_quarto.bin'), 'quarto'); await casa.malhas(await busca('geo_casa.bin'), 'casa'); await casa.malhas(await busca('geo_fora.bin'), 'fora'); passo('malhas');
for (const m of casa.moveis.values()) casa.raiz.add(m);
const F = casa.fontes;
const luz = (o: Record<string, [number, number, number]>): void => {
  for (const k in F) F[k as keyof typeof F].setRGB(0, 0, 0);
  for (const k in o) F[k as keyof typeof F].setRGB(...o[k]);
  casa.somarFontes(() => 1); casa.somarSondas(COMODOS);
  const c = (z: 'quarto' | 'casa' | 'fora', i: number, f: THREE.Color, g: number): void => { const e = casa.emite[z]; e[i * 3] = f.r * g; e[i * 3 + 1] = f.g * g; e[i * 3 + 2] = f.b * g; };
  c('quarto', 2, F.ledA, 0.6); c('quarto', 3, F.ledB, 0.6); c('quarto', 4, F.abajur, 0.2); c('casa', 1, F.corredor, 1); c('casa', 2, F.banheiro, 1); c('casa', 3, F.sala, 1); c('casa', 7, new THREE.Color(0.5, 0.05, 0.02), 1); c('fora', 2, F.varanda, 1);
};
const ver = (olho: number[], alvo_: number[], fov: number, expo: number, comodo: Comodo, comodos: Comodo[] = [...COMODOS]): string => {
  cam.position.fromArray(olho); cam.lookAt(new THREE.Vector3().fromArray(alvo_)); cam.fov = fov; cam.updateProjectionMatrix();
  for (const c of COMODOS) casa.grupos[c].visible = comodos.includes(c);
  casa.refletir(cena, comodo, true); casa.refletir(cena, comodo, true);
  r.setRenderTarget(alvo); r.clear(); r.render(cena, cam); r.setRenderTarget(null);
  (tela.material as THREE.ShaderMaterial).uniforms.e.value = expo; r.render(cenaTela, camTela);
  return canvas.toDataURL('image/jpeg', 0.92);
};
Object.assign(window, { __casa: { THREE, casa, r, cena, cam, luz, ver, pronto: true } });
passo('pronto');
