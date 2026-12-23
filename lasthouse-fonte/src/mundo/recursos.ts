import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { ASSETS } from '../config';

// Downloads, modelos (GLB com meshopt + webp) e texturas PBR (ambientCG).
//
// O jogo abre com o mínimo: uma versão pequena de todas as texturas (mini.bin), o que fica na mesa do
// PC e o Pablo. O resto entra numa fila e chega com o jogo já aberto.

// ---------- fila de downloads ----------
// O nível diz a ordem, para baixar e para entrar em cena. "abrir" é o que o jogo precisa para abrir: os outros
// só começam depois dele e vão poucos por vez, para não roubar a internet de quem está esperando.
// Primeiro o que se vê logo (móveis e paredes do quarto), depois quem aparece primeiro na noite.
export const NIVEL = { abrir: 0, quarto: 1, paredes: 2, vozes: 3, bennet: 4, resto: 5, casa: 6, fora: 7, stef: 8, geraldo: 9, neex: 10 } as const;
const JUNTOS = 4;
const SEM_RESPOSTA = 20000; // ms sem chegar nada: larga esta tentativa e pede de novo

interface Pedido { nome: string; nivel: number; falhas: number; ok: (b: ArrayBuffer) => void; erro: (e: unknown) => void }
const fila: Pedido[] = [];
let abrindo = 0; // arquivos de "abrir" que ainda não chegaram
let andando = 0;
// quanto já chegou do que o jogo precisa para abrir (a barra do menu)
export const abertura = { bytes: 0, aoAndar: (): void => { /* o menu liga */ } };

export function baixar(nome: string, nivel: number): Promise<ArrayBuffer> {
  return new Promise((ok, erro) => {
    if (nivel === NIVEL.abrir) abrindo++;
    fila.push({ nome, nivel, falhas: 0, ok, erro });
    fila.sort((a, b) => a.nivel - b.nivel);
    queueMicrotask(andarFila);
  });
}

function andarFila(): void {
  while (fila.length && (fila[0].nivel === NIVEL.abrir || (!abrindo && andando < JUNTOS))) {
    const p = fila.shift()!;
    andando++;
    void buscar(p).finally(() => { andando--; andarFila(); });
  }
}

// Internet ruim: um arquivo que falha volta para a fila e é pedido de novo. O que chega depois insiste
// até conseguir; o que o jogo precisa para abrir desiste na quinta vez (e o menu avisa).
async function buscar(p: Pedido): Promise<void> {
  const primeiro = p.nivel === NIVEL.abrir;
  const corte = new AbortController();
  let vigia = 0, chegou = 0;
  const vivo = (): void => { window.clearTimeout(vigia); vigia = window.setTimeout(() => corte.abort(), SEM_RESPOSTA); };
  try {
    vivo();
    const r = await fetch(`${ASSETS}${p.nome}`, { signal: corte.signal, cache: p.falhas > 1 ? 'reload' : 'default' });
    if (!r.ok || !r.body) throw Object.assign(new Error(`${p.nome}: ${r.status}`), { naoExiste: r.status === 404 || r.status === 410 });
    const partes: Uint8Array[] = [];
    for (const leitor = r.body.getReader(); ;) {
      const { done, value } = await leitor.read();
      if (done) break;
      vivo();
      partes.push(value);
      chegou += value.length;
      if (primeiro) { abertura.bytes += value.length; abertura.aoAndar(); }
    }
    const tudo = new Uint8Array(chegou);
    let o = 0;
    for (const x of partes) { tudo.set(x, o); o += x.length; }
    if (primeiro) abrindo--;
    p.ok(tudo.buffer);
  } catch (e) {
    if (primeiro) abertura.bytes -= chegou;
    p.falhas++;
    if ((e as { naoExiste?: boolean }).naoExiste || (primeiro && p.falhas >= 5)) { if (primeiro) abrindo--; p.erro(e); return; }
    window.setTimeout(() => { fila.push(p); fila.sort((x, y) => x.nivel - y.nivel); andarFila(); }, Math.min(15000, 300 * 2 ** p.falhas));
  } finally { window.clearTimeout(vigia); }
}

// ---------- modelos ----------
const gltf = new GLTFLoader();
gltf.setMeshoptDecoder(MeshoptDecoder);

export async function abrirGLB(dados: ArrayBuffer): Promise<GLTF> {
  const g = await gltf.parseAsync(dados, '');
  g.scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    // cor por vértice igual no modelo inteiro: vira a cor do material (menos um shader)
    const cor = m.geometry.getAttribute('color'), mat = m.material as THREE.MeshStandardMaterial;
    if (cor && mat.vertexColors && corLisa(cor)) {
      m.geometry.deleteAttribute('color');
      mat.vertexColors = false;
      mat.color.multiplyScalar(cor.getX(0));
    }
    m.material = Array.isArray(m.material) ? m.material.map(simplificar) : simplificar(m.material);
  });
  return g;
}

function corLisa(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): boolean {
  const v = a.getX(0);
  if (v > 0.01 && v < 0.99) return false;
  for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i) - v) + Math.abs(a.getY(i) - v) + Math.abs(a.getZ(i) - v) > 0.01) return false;
  return true;
}

// Cada jeito diferente de material é um shader a mais para a placa montar. Estes viram iguais aos outros
// sem mudar a imagem (medido de 14 ângulos em cada modelo).
const DOIS_LADOS = /leaves|fern|speakers|bristles|fringe|lamp_arm_01_light|Camera_01_body|old_bed_frame|plastic_crate/i;
const simples = new Map<THREE.Material, THREE.Material>();
function simplificar(m0: THREE.Material): THREE.Material {
  const feito = simples.get(m0);
  if (feito) return feito;
  let m = m0 as THREE.MeshStandardMaterial;
  const f = m0 as THREE.MeshPhysicalMaterial;
  if (f.isMeshPhysicalMaterial) {
    // vidro com transmissão desenha a cena inteira outra vez a cada quadro: aqui ele é só transparente
    if (f.transmission > 0) { f.transparent = true; f.opacity = Math.min(f.opacity, 0.14); f.depthWrite = false; }
    m = new THREE.MeshStandardMaterial();
    THREE.MeshStandardMaterial.prototype.copy.call(m, f);
  }
  if (m.emissiveMap && m.emissive.getHex() === 0) m.emissiveMap = null;
  if (!DOIS_LADOS.test(m.name) && m.side === THREE.DoubleSide) { m.side = THREE.FrontSide; m.shadowSide = THREE.DoubleSide; }
  m.forceSinglePass = true;
  simples.set(m0, m);
  simples.set(m, m);
  return m;
}

// ---------- texturas ----------
export interface Imagem { img: TexImageSource; vira: boolean }

// decodifica fora da thread principal (senão a tela trava em cada imagem)
export async function decodificar(dados: ArrayBuffer | Uint8Array<ArrayBuffer>): Promise<Imagem> {
  const b = new Blob([dados], { type: 'image/webp' });
  try {
    return { img: await createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), vira: false };
  } catch {
    const i = new Image();
    i.src = URL.createObjectURL(b);
    await i.decode();
    return { img: i, vira: true };
  }
}

const pequenas = new Map<string, Imagem>();
export async function abrirMiniaturas(pacote: Promise<ArrayBuffer>): Promise<void> {
  const b = await pacote;
  const n = new DataView(b).getUint32(0, true);
  const indice = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as Record<string, [number, number]>;
  await Promise.all(Object.entries(indice).map(async ([nome, [o, t]]) => { pequenas.set(nome, await decodificar(new Uint8Array(b, 4 + n + o, t))); }));
}

// o pacote das pequenas não veio (há redes que bloqueiam): uma cor só, até a imagem grande chegar
const LISAS: Record<string, string> = { cor: '#6b6359', nor: '#8080ff', orm: '#ffc800' };
function imagemLisa(caminho: string): Imagem {
  const img = document.createElement('canvas');
  img.width = img.height = 4;
  const c = img.getContext('2d')!;
  c.fillStyle = LISAS[/_([a-z]+)\.webp$/.exec(caminho)?.[1] ?? 'cor'] ?? LISAS.cor;
  c.fillRect(0, 0, 4, 4);
  return { img, vira: false };
}

function por(t: THREE.Texture, i: Imagem): void {
  t.image = i.img;
  t.flipY = i.vira;
  t.needsUpdate = true;
}

const cacheTex = new Map<string, THREE.Texture>();
const cacheMat = new Map<string, THREE.MeshStandardMaterial>();
let anisotropia = 4;
export function definirAnisotropia(n: number): void { anisotropia = n; }

// a versão grande de cada textura pedida até aqui (quem abre o jogo põe na fila)
export interface TexturaGrande { caminho: string; textura: THREE.Texture }
let grandes: TexturaGrande[] = [];
export function pegarGrandes(): TexturaGrande[] { const g = grandes; grandes = []; return g; }

// troca a versão pequena pela grande, de uma vez (nenhum quadro é desenhado sem ela)
export function engrandecer(g: TexturaGrande, i: Imagem, r: THREE.WebGLRenderer): void {
  g.textura.dispose(); // o tamanho muda: precisa de outro espaço na placa
  por(g.textura, i);
  r.initTexture(g.textura);
  if ('close' in i.img) i.img.close(); // já está na placa: 4 MB a menos na memória
}

export function textura(caminho: string, srgb: boolean): THREE.Texture {
  const chave = caminho + (srgb ? '|s' : '|l');
  let t = cacheTex.get(chave);
  if (!t) {
    t = new THREE.Texture();
    por(t, pequenas.get(caminho) ?? imagemLisa(caminho));
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = anisotropia;
    cacheTex.set(chave, t);
    grandes.push({ caminho, textura: t });
  }
  return t;
}

// Quase tudo usa o mesmo shader: o material que não tem uma das imagens ganha uma lisa, de um ponto só,
// no lugar (o resultado é igual). Sem isto cada combinação de imagens seria um shader a mais.
const lisa = (r: number, g: number, b: number, srgb = false): THREE.DataTexture => {
  const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
};
const BRANCA = lisa(255, 255, 255, true), NEUTRA = lisa(255, 255, 255), PLANA = lisa(128, 128, 255);
export function igualar(raiz: THREE.Object3D): void {
  raiz.traverse((o) => {
    const mats = (o as THREE.Mesh).material;
    if (!mats) return;
    for (const mat of Array.isArray(mats) ? mats : [mats]) {
      const m = mat as THREE.MeshStandardMaterial;
      // pele, boca e cabelo têm shader próprio
      if (!m.isMeshStandardMaterial || Object.hasOwn(m, 'customProgramCacheKey')) continue;
      m.map ??= BRANCA;
      m.normalMap ??= PLANA;
      m.roughnessMap ??= NEUTRA;
      m.metalnessMap ??= NEUTRA;
      m.aoMap ??= NEUTRA;
    }
  });
}

// ---------- o que chega depois ----------
// Um lugar já reservado na cena, esperando o arquivo: "montar" põe o modelo lá e devolve as peças novas.
// "pronta" é para quem não entra na cena do jeito comum (a folhagem, que só aparece lá fora).
export interface Encomenda { arquivo: string; grupo: string; nivel: number; montar(g: GLTF): THREE.Object3D[]; pronta?(): void }

// Devolve o lugar vazio, que já pode ser posicionado. "alvo" é o tamanho que o modelo deve ter, em metros.
export function encomendar(lista: Encomenda[], pai: THREE.Object3D, nome: string, grupo: string, nivel: number,
  alvo: number | null = null, eixo: 'h' | 'y' = 'h', aoMontar?: (o: THREE.Object3D) => void): THREE.Group {
  const lugar = new THREE.Group();
  pai.add(lugar);
  lista.push({
    arquivo: `modelos/${nome}.glb`, grupo, nivel,
    montar: (g) => {
      const c = g.scene.clone(true);
      const { grupo: o, tam } = embrulhar(c);
      if (alvo) {
        const s = alvo / (eixo === 'h' ? Math.max(tam.x, tam.z) : tam.y);
        c.scale.multiplyScalar(s);
        c.position.multiplyScalar(s);
      }
      sombras(o);
      lugar.add(o);
      aoMontar?.(o);
      return [o];
    },
  });
  return lugar;
}

export interface OpcoesPBR {
  cor?: number; // tinge a textura de cor
  rugosidade?: number; // multiplicador
  metal?: number;
  normal?: number;
  sem?: ('nor' | 'orm')[];
  envInt?: number;
}

// Material PBR de um conjunto ambientCG convertido: <nome>_cor/_nor/_orm.webp
// (ORM: R = oclusão, G = rugosidade, B = metal). As UVs dos objetos são em metros.
export function materialPBR(nome: string, op: OpcoesPBR = {}, chave = ''): THREE.MeshStandardMaterial {
  const k = nome + JSON.stringify(op) + chave;
  const existente = cacheMat.get(k);
  if (existente) return existente;
  const sem = op.sem ?? [];
  const m = new THREE.MeshStandardMaterial({
    map: textura(`texturas/${nome}_cor.webp`, true),
    color: op.cor ?? 0xffffff,
    roughness: op.rugosidade ?? 1,
    metalness: op.metal ?? 0,
  });
  if (!sem.includes('nor')) {
    m.normalMap = textura(`texturas/${nome}_nor.webp`, false);
    const n = op.normal ?? 1;
    m.normalScale.set(n, n);
  }
  if (!sem.includes('orm')) {
    const orm = textura(`texturas/${nome}_orm.webp`, false);
    m.roughnessMap = orm;
    m.metalnessMap = orm; // sem metal o valor é zero e a imagem não muda nada
    m.aoMap = orm;
    m.aoMapIntensity = 0.9;
  }
  if (op.envInt !== undefined) m.envMapIntensity = op.envInt;
  m.name = nome;
  cacheMat.set(k, m);
  return m;
}

// Ajusta as UVs de uma geometria para "metros" (tamanho do ladrilho da textura).
export function escalarUV(geo: THREE.BufferGeometry, su: number, sv: number, ou = 0, ov = 0): THREE.BufferGeometry {
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su + ou, uv.getY(i) * sv + ov);
  uv.needsUpdate = true;
  return geo;
}

// Caixa com UV em metros em todas as faces (para paredes, móveis).
export function caixaUV(w: number, h: number, d: number, ladrilho = 1): THREE.BoxGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  // ordem das faces: +x, -x, +y, -y, +z, -z (4 vértices cada)
  const dims: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * dims[f][0] / ladrilho, uv.getY(i) * dims[f][1] / ladrilho);
    }
  }
  uv.needsUpdate = true;
  return g;
}

export function sombras(o: THREE.Object3D, projeta = true, recebe = true): void {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.isMesh) { m.castShadow = projeta; m.receiveShadow = recebe; }
  });
}

// Coloca um modelo carregado apoiado no chão (y=0), centralizado em x/z, e devolve as medidas.
export function apoiar(o: THREE.Object3D): THREE.Vector3 {
  o.updateMatrixWorld(true);
  const caixa = new THREE.Box3().setFromObject(o);
  const tam = caixa.getSize(new THREE.Vector3());
  const centro = caixa.getCenter(new THREE.Vector3());
  o.position.x -= centro.x;
  o.position.z -= centro.z;
  o.position.y -= caixa.min.y;
  return tam;
}

// Envolve o objeto num grupo já apoiado no chão (o grupo pode então ser posicionado/girado).
export function embrulhar(o: THREE.Object3D): { grupo: THREE.Group; tam: THREE.Vector3 } {
  const grupo = new THREE.Group();
  grupo.add(o);
  const tam = apoiar(o);
  return { grupo, tam };
}

// Textura feita em canvas (rótulos, pôsteres, cartas de pinheiro...).
export function texturaCanvas(w: number, h: number, desenhar: (c: CanvasRenderingContext2D) => void, srgb = true): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  desenhar(c);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = anisotropia;
  return t;
}
