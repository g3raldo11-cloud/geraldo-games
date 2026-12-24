import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { AlvoSusto } from '../jogo/jogo';
import { Humano } from '../personagens/humano';

// DOLLZITA: uma boneca de porcelana que mora no ROBLOXO e não é feita de blocos como o resto do jogo.
// Aqui ficam o avatar de blocos do B3NNY, a boneca dentro do jogo e ela em tamanho real, quando o tempo
// do labirinto acaba e ela sai do monitor.

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')!];
}

// rosto do avatar (256 x 256)
function rostoB3nny(): HTMLCanvasElement {
  const [cv, c] = canvas(256, 256);
  c.fillStyle = '#e2b07a'; c.fillRect(0, 0, 256, 256);
  c.fillStyle = '#1b1410';
  c.fillRect(72, 92, 26, 34); c.fillRect(158, 92, 26, 34);
  c.fillStyle = '#fff'; c.fillRect(78, 96, 8, 8); c.fillRect(164, 96, 8, 8);
  c.strokeStyle = '#1b1410'; c.lineWidth = 9; c.lineCap = 'round';
  c.beginPath(); c.arc(128, 150, 44, 0.2 * Math.PI, 0.8 * Math.PI); c.stroke();
  return cv;
}

function texturaDe(cv: HTMLCanvasElement, pixelado = false): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  if (pixelado) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
  return t;
}

// texto curto num canvas (placas de nome e balões)
export function texturaTexto(texto: string, cor: string, fundo: string | null, larg = 512, alt = 96, fonte = 54): THREE.CanvasTexture {
  const [cv, c] = canvas(larg, alt);
  if (fundo) {
    c.fillStyle = fundo;
    c.beginPath(); c.roundRect(4, 4, larg - 8, alt - 8, 18); c.fill();
  }
  c.font = `bold ${fonte}px "Segoe UI", Roboto, Arial, sans-serif`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineWidth = 8; c.strokeStyle = 'rgba(0,0,0,0.75)';
  if (!fundo) c.strokeText(texto, larg / 2, alt / 2 + 2);
  c.fillStyle = cor;
  c.fillText(texto, larg / 2, alt / 2 + 2);
  return texturaDe(cv);
}

export interface Boneco {
  raiz: THREE.Group;
  cabeca: THREE.Mesh;
  bracoE: THREE.Group; bracoD: THREE.Group; pernaE: THREE.Group; pernaD: THREE.Group;
  rosto: THREE.MeshStandardMaterial;
  nome: THREE.Sprite;
}

// boneco de blocos: pernas 2, tronco 2, cabeça 1 (unidades do ROBLOXO; altura ~5,2)
function montarBoneco(cores: { pele: string; tronco: string; perna: string; sapato: string }, rosto: THREE.Texture, frente: THREE.Texture | null, nome: string, corNome: string): Boneco {
  const raiz = new THREE.Group();
  const mat = (c: string): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 });
  const mPele = mat(cores.pele), mTronco = mat(cores.tronco), mPerna = mat(cores.perna), mSapato = mat(cores.sapato);
  const membro = (larg: number, alt: number, m: THREE.Material, mPe: THREE.Material | null, x: number, y: number): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(x, y, 0);
    const b = new THREE.Mesh(new THREE.BoxGeometry(larg, alt, 1), m);
    b.position.y = -alt / 2;
    g.add(b);
    if (mPe) {
      const pe = new THREE.Mesh(new THREE.BoxGeometry(larg * 1.02, 0.35, 1.1), mPe);
      pe.position.set(0, -alt + 0.17, 0.05);
      g.add(pe);
    }
    raiz.add(g);
    return g;
  };
  const pernaE = membro(0.98, 2, mPerna, mSapato, -0.5, 2);
  const pernaD = membro(0.98, 2, mPerna, mSapato, 0.5, 2);
  const materiaisTronco: THREE.Material[] = [mTronco, mTronco, mTronco, mTronco, frente ? new THREE.MeshStandardMaterial({ map: frente, roughness: 0.75 }) : mTronco, mTronco];
  const tronco = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 1), materiaisTronco);
  tronco.position.y = 3;
  raiz.add(tronco);
  const bracoE = membro(0.98, 2, mPele, null, -1.5, 4);
  const bracoD = membro(0.98, 2, mPele, null, 1.5, 4);
  // manga
  for (const b of [bracoE, bracoD]) {
    const manga = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.9, 1.04), mTronco);
    manga.position.y = -0.45;
    b.add(manga);
  }
  const mRosto = new THREE.MeshStandardMaterial({ map: rosto, roughness: 0.6 });
  const cabeca = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), [mPele, mPele, mPele, mPele, mRosto, mPele]);
  cabeca.position.y = 4.62;
  raiz.add(cabeca);
  const nomeSpr = placaNome(nome, corNome);
  raiz.add(nomeSpr);
  return { raiz, cabeca, bracoE, bracoD, pernaE, pernaD, rosto: mRosto, nome: nomeSpr };
}

// o nome em cima da cabeça
function placaNome(nome: string, cor: string): THREE.Sprite {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaTexto(nome, cor, null), depthTest: false, transparent: true }));
  s.scale.set(5.2, 0.98, 1);
  s.position.y = 6.2;
  s.renderOrder = 5;
  return s;
}

export function criarAvatarB3nny(): Boneco {
  const [cv, c] = canvas(128, 128);
  c.fillStyle = '#17181c'; c.fillRect(0, 0, 128, 128);
  c.fillStyle = '#f2f2f2'; c.font = 'bold 54px "Courier New", monospace'; c.textAlign = 'center';
  c.fillText('B3', 64, 84);
  const b = montarBoneco({ pele: '#e2b07a', tronco: '#17181c', perna: '#2b3a57', sapato: '#111111' }, texturaDe(rostoB3nny()), texturaDe(cv, true), 'B3NNY', '#ffffff');
  // boné vermelho
  const bone = new THREE.Group();
  const mBone = new THREE.MeshStandardMaterial({ color: '#c0392b', roughness: 0.7 });
  const copa = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.4, 1.28), mBone);
  const aba = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.12, 0.7), mBone);
  aba.position.set(0, -0.14, 0.92);
  bone.add(copa, aba);
  bone.position.y = 0.72;
  b.cabeca.add(bone);
  return b;
}

// ---------- a boneca dentro do jogo ----------
const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
export class BonecaDollzita {
  raiz = new THREE.Group();
  h = new Humano({ dupla: true });
  grita = false;
  constructor() {
    this.h.raiz.scale.setScalar(4.06); // 1,28 m viram as 5,2 unidades de um boneco do jogo
    this.raiz.add(this.h.raiz, placaNome('Dollzita', '#ff7ab8'));
  }
  receber(g: GLTF): void { this.h.receber(g); }

  // braços esticados, como quem quer pegar alguém, e a cabeça tombando de um lado para o outro
  pose(tempo: number): void {
    const h = this.h;
    if (!h.modelo) return;
    h.resetarPose();
    const abre = this.grita ? 0.45 : 0.12, sobe = Math.sin(tempo * 2.3) * 0.12;
    for (const [l, s] of [['L', 1], ['R', -1]] as const) {
      h.apontar(`upperarm01.${l}`, abre * s, 0.05 + sobe * s, 1);
      h.apontar(`lowerarm01.${l}`, abre * 0.4 * s, 0.12 + sobe * s, 1);
      h.apontar(`upperleg01.${l}`, 0.05 * s, -1, Math.sin(tempo * 6) * 0.3 * s);
      h.girar(`rabo01.${l}`, X, Math.sin(tempo * 3.1 + s) * 0.12);
    }
    h.girar('head', Z, Math.sin(tempo * 1.7) * 0.25);
    h.dobrar('jaw', this.grita ? 0.62 + Math.sin(tempo * 38) * 0.1 : 0);
  }
}

// ---------- ela em tamanho real (susto da derrota) ----------
export class DollzitaCabeca implements AlvoSusto {
  h = new Humano({ camada: 0, dupla: true });
  raiz = this.h.raiz;
  private v = new THREE.Vector3();
  private tGlitch = 0;
  private torto = 0;
  private lado = 0;
  private pulo = new THREE.Vector3();

  constructor() { this.raiz.visible = false; }
  receber(g: GLTF): void { this.h.receber(g); }

  mostrarSusto(cam: THREE.Camera, dist: number, t: number): void {
    const h = this.h, r = this.raiz;
    r.visible = true;
    const f = cam.getWorldDirection(this.v);
    // trava e "pula quadros", como um jogo travando
    this.tGlitch -= 1 / 60;
    if (this.tGlitch <= 0) {
      const q = (k: number): number => (Math.random() - 0.5) * k;
      this.tGlitch = 0.05 + Math.random() * 0.07;
      this.torto = q(0.7); this.lado = q(0.3);
      this.pulo.set(q(0.05), q(0.04), q(0.05));
      r.scale.setScalar(1 + (Math.random() - 0.3) * 0.16);
    }
    r.position.set(0, 0, 0);
    r.rotation.set(0, Math.atan2(-f.x, -f.z) + this.lado, 0, 'YXZ');
    h.resetarPose();
    for (const [l, s] of [['L', 1], ['R', -1]] as const) {
      h.apontar(`upperarm01.${l}`, 0.75 * s, 0.1, 1);
      h.apontar(`lowerarm01.${l}`, 0.1 * s, 0.35, 1);
    }
    h.girar('head', X, 0.1 - Math.asin(THREE.MathUtils.clamp(f.y, -0.7, 0.7)) * 0.6);
    h.girar('head', Z, this.torto);
    h.dobrar('jaw', t > 0.1 ? 0.68 + Math.sin(t * 44) * 0.1 : 0);
    r.updateMatrixWorld(true);
    const olhos = h.posOsso('eye.L').add(h.posOsso('eye.R', new THREE.Vector3())).multiplyScalar(0.5);
    r.position.copy(cam.position).addScaledVector(f, dist * 1.1 + 0.16).sub(olhos).add(this.pulo);
    r.position.y += 0.05; // a boca aberta também entra no quadro
    r.updateMatrixWorld(true);
  }

  sumir(): void { this.raiz.visible = false; }
}
