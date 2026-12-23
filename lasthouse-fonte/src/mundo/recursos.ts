import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { ASSETS } from '../config';

// Carregamento de modelos (GLB com meshopt + webp) e texturas PBR (ambientCG).

export const gerenciador = new THREE.LoadingManager();
const gltf = new GLTFLoader(gerenciador);
gltf.setMeshoptDecoder(MeshoptDecoder);
const texLoader = new THREE.TextureLoader(gerenciador);
// decodifica as imagens fora da thread principal (senão a tela trava em cada uma)
const bitmapLoader = typeof createImageBitmap === 'function' ? new THREE.ImageBitmapLoader(gerenciador) : null;
bitmapLoader?.setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
const cacheTex = new Map<string, THREE.Texture>();
const cacheMat = new Map<string, THREE.MeshStandardMaterial>();
let anisotropia = 4;

export function definirAnisotropia(n: number): void { anisotropia = n; }

// Começa a baixar os arquivos já; quem pedir o mesmo arquivo depois recebe o que já chegou.
THREE.Cache.enabled = true;
export function baixarAntes(nomes: string[]): void {
  const f = new THREE.FileLoader(gerenciador);
  f.setResponseType('arraybuffer');
  for (const n of nomes) f.load(`${ASSETS}${n}`, () => { /* fica guardado em THREE.Cache */ }, undefined, () => { /* quem usa trata o erro */ });
}

// espera a fila de arquivos esvaziar (as texturas chegam depois dos modelos)
let naFila = 0;
gerenciador.onStart = () => { naFila = 1; };
gerenciador.onLoad = () => { naFila = 0; };
export async function arquivosProntos(limite = 120): Promise<void> {
  for (let i = 0; i < limite * 20 && naFila; i++) await new Promise((r) => { window.setTimeout(r, 50); });
}

export async function carregarGLB(nome: string): Promise<GLTF> {
  const g = await gltf.loadAsync(`${ASSETS}${nome}`);
  g.scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    for (const mat of (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshPhysicalMaterial[]) {
      // vidro com transmissão desenha a cena inteira outra vez a cada quadro: aqui ele é só transparente
      if (mat.transmission > 0) {
        mat.transmission = 0;
        mat.transparent = true;
        mat.opacity = Math.min(mat.opacity, 0.14);
        mat.depthWrite = false;
        mat.needsUpdate = true;
      }
    }
  });
  return g;
}

function carregarImagem(url: string): THREE.Texture {
  if (!bitmapLoader) return texLoader.load(url);
  const t = new THREE.Texture();
  t.flipY = false; // já vem virada
  bitmapLoader.load(url, (img) => { t.image = img; t.needsUpdate = true; }, undefined, () => {
    texLoader.load(url, (r) => { t.flipY = true; t.image = r.image; t.needsUpdate = true; });
  });
  return t;
}

export function textura(caminho: string, srgb: boolean): THREE.Texture {
  const chave = caminho + (srgb ? '|s' : '|l');
  let t = cacheTex.get(chave);
  if (!t) {
    t = carregarImagem(`${ASSETS}${caminho}`);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = anisotropia;
    cacheTex.set(chave, t);
  }
  return t;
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
    m.metalnessMap = op.metal ? orm : null;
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
