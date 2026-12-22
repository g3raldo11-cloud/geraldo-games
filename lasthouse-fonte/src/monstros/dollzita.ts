import * as THREE from 'three';
import type { AlvoSusto } from '../jogo/jogo';

// DOLLZITA: uma boneca de porcelana feita de blocos, que mora no ROBLOXO.
// Aqui ficam o rosto (desenhado em canvas), os bonecos de blocos (ela e o avatar do B3NNY)
// e a cabeça em tamanho real que sai do monitor quando o tempo do labirinto acaba.

export type TipoRosto = 'normal' | 'grito' | 'b3nny';

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')!];
}

// rosto da frente da cabeça (256 x 256)
export function desenharRosto(tipo: TipoRosto): HTMLCanvasElement {
  const [cv, c] = canvas(256, 256);
  if (tipo === 'b3nny') {
    c.fillStyle = '#e2b07a'; c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#1b1410';
    c.fillRect(72, 92, 26, 34); c.fillRect(158, 92, 26, 34);
    c.fillStyle = '#fff'; c.fillRect(78, 96, 8, 8); c.fillRect(164, 96, 8, 8);
    c.strokeStyle = '#1b1410'; c.lineWidth = 9; c.lineCap = 'round';
    c.beginPath(); c.arc(128, 150, 44, 0.2 * Math.PI, 0.8 * Math.PI); c.stroke();
    return cv;
  }
  // porcelana com rachaduras
  const g = c.createRadialGradient(128, 120, 20, 128, 128, 180);
  g.addColorStop(0, '#f7eee9'); g.addColorStop(1, '#d9c9c2');
  c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  c.strokeStyle = 'rgba(60,40,40,0.55)'; c.lineWidth = 1.6;
  const rachar = (x: number, y: number, ang: number, comp: number): void => {
    c.beginPath(); c.moveTo(x, y);
    for (let i = 0; i < 6; i++) { ang += (Math.sin(x * 0.3 + i * 7) * 0.6); x += Math.cos(ang) * comp / 6; y += Math.sin(ang) * comp / 6; c.lineTo(x, y); }
    c.stroke();
  };
  rachar(30, 10, 1.2, 90); rachar(220, 30, 2.2, 70); rachar(200, 230, -2.0, 60);
  // bochechas
  c.fillStyle = 'rgba(232,90,140,0.45)';
  c.beginPath(); c.arc(62, 168, 22, 0, Math.PI * 2); c.arc(194, 168, 22, 0, Math.PI * 2); c.fill();
  const grito = tipo === 'grito';
  // olhos: buracos pretos ovais, com um pontinho de luz
  c.fillStyle = '#050304';
  const ry = grito ? 46 : 34;
  c.beginPath(); c.ellipse(84, 108, 26, ry, 0, 0, Math.PI * 2); c.ellipse(172, 108, 26, ry, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = grito ? '#ff2a2a' : '#ffffff';
  c.beginPath(); c.arc(88, grito ? 104 : 98, grito ? 5 : 4, 0, Math.PI * 2); c.arc(176, grito ? 104 : 98, grito ? 5 : 4, 0, Math.PI * 2); c.fill();
  // lágrimas pretas escorrendo
  c.strokeStyle = 'rgba(10,6,8,0.85)'; c.lineWidth = grito ? 7 : 4; c.lineCap = 'round';
  c.beginPath(); c.moveTo(80, 108 + ry - 4); c.lineTo(78, grito ? 236 : 186); c.moveTo(170, 108 + ry - 4); c.lineTo(174, grito ? 240 : 178); c.stroke();
  if (grito) {
    // boca enorme aberta com dentes tortos
    c.fillStyle = '#0a0406';
    c.beginPath(); c.ellipse(128, 200, 70, 46, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#efe6d8';
    for (let i = 0; i < 9; i++) {
      const x = 66 + i * 15;
      c.beginPath(); c.moveTo(x, 162 + Math.abs(4 - i) * 3); c.lineTo(x + 13, 162 + Math.abs(4 - i) * 3); c.lineTo(x + 6, 182 + (i % 2) * 8); c.fill();
      c.beginPath(); c.moveTo(x, 238 - Math.abs(4 - i) * 3); c.lineTo(x + 13, 238 - Math.abs(4 - i) * 3); c.lineTo(x + 6, 222 - (i % 2) * 7); c.fill();
    }
  } else {
    // sorriso costurado de orelha a orelha
    c.strokeStyle = '#1a0d10'; c.lineWidth = 5;
    c.beginPath(); c.moveTo(48, 188); c.quadraticCurveTo(128, 236, 208, 188); c.stroke();
    c.lineWidth = 3;
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const x = (1 - t) * (1 - t) * 48 + 2 * (1 - t) * t * 128 + t * t * 208;
      const y = (1 - t) * (1 - t) * 188 + 2 * (1 - t) * t * 236 + t * t * 188;
      c.beginPath(); c.moveTo(x - 4, y - 8); c.lineTo(x + 4, y + 8); c.stroke();
    }
  }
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
  const nomeSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaTexto(nome, corNome, null), depthTest: false, transparent: true }));
  nomeSpr.scale.set(5.2, 0.98, 1);
  nomeSpr.position.y = 6.2;
  nomeSpr.renderOrder = 5;
  raiz.add(nomeSpr);
  return { raiz, cabeca, bracoE, bracoD, pernaE, pernaD, rosto: mRosto, nome: nomeSpr };
}

export function criarAvatarB3nny(): Boneco {
  const [cv, c] = canvas(128, 128);
  c.fillStyle = '#17181c'; c.fillRect(0, 0, 128, 128);
  c.fillStyle = '#f2f2f2'; c.font = 'bold 54px "Courier New", monospace'; c.textAlign = 'center';
  c.fillText('B3', 64, 84);
  const b = montarBoneco({ pele: '#e2b07a', tronco: '#17181c', perna: '#2b3a57', sapato: '#111111' }, texturaDe(desenharRosto('b3nny')), texturaDe(cv, true), 'B3NNY', '#ffffff');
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

export interface BonecaDollzita extends Boneco { rostoNormal: THREE.Texture; rostoGrito: THREE.Texture }

export function criarBonecaDollzita(): BonecaDollzita {
  const rostoNormal = texturaDe(desenharRosto('normal'));
  const rostoGrito = texturaDe(desenharRosto('grito'));
  const b = montarBoneco({ pele: '#efe3dd', tronco: '#e7679f', perna: '#f4f4f4', sapato: '#121012' }, rostoNormal, null, 'Dollzita', '#ff7ab8');
  const mCabelo = new THREE.MeshStandardMaterial({ color: '#0c0a0c', roughness: 0.55 });
  const tampa = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.42, 1.34), mCabelo);
  tampa.position.y = 0.48;
  const franja = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.3, 0.16), mCabelo);
  franja.position.set(0, 0.32, 0.64);
  const nuca = new THREE.Mesh(new THREE.BoxGeometry(1.34, 1.1, 0.2), mCabelo);
  nuca.position.set(0, -0.05, -0.66);
  const rE = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.5, 0.42), mCabelo);
  rE.position.set(-0.92, -0.25, -0.1); rE.rotation.z = 0.25;
  const rD = rE.clone(); rD.position.x = 0.92; rD.rotation.z = -0.25;
  const mLaco = new THREE.MeshStandardMaterial({ color: '#ff4f9a', roughness: 0.5 });
  const laco1 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.34, 0.2), mLaco);
  laco1.position.set(-0.32, 0.82, 0.2); laco1.rotation.z = 0.35;
  const laco2 = laco1.clone(); laco2.position.x = 0.32; laco2.rotation.z = -0.35;
  b.cabeca.add(tampa, franja, nuca, rE, rD, laco1, laco2);
  // saia do vestido
  const saia = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.0, 1.5), new THREE.MeshStandardMaterial({ color: '#d9558f', roughness: 0.7 }));
  saia.position.y = 1.75;
  b.raiz.add(saia);
  // braços esticados para a frente, como quem quer pegar alguém
  b.bracoE.rotation.x = -Math.PI / 2 + 0.1;
  b.bracoD.rotation.x = -Math.PI / 2 - 0.05;
  return { ...b, rostoNormal, rostoGrito };
}

// ---------- a cabeça em tamanho real (susto da derrota) ----------
export class DollzitaCabeca implements AlvoSusto {
  raiz = new THREE.Group();
  private corpo = new THREE.Group();
  private rosto: THREE.MeshStandardMaterial;
  private normal: THREE.Texture;
  private grito: THREE.Texture;
  private v = new THREE.Vector3();
  private tGlitch = 0;

  constructor() {
    this.normal = texturaDe(desenharRosto('normal'));
    this.grito = texturaDe(desenharRosto('grito'));
    const L = 0.44;
    const mPele = new THREE.MeshStandardMaterial({ color: '#efe3dd', roughness: 0.35, emissive: '#3a2a2a', emissiveIntensity: 0.6 });
    this.rosto = new THREE.MeshStandardMaterial({ map: this.normal, roughness: 0.35, emissive: '#ffffff', emissiveMap: this.normal, emissiveIntensity: 0.55 });
    const cabeca = new THREE.Mesh(new THREE.BoxGeometry(L, L, L), [mPele, mPele, mPele, mPele, this.rosto, mPele]);
    const mCabelo = new THREE.MeshStandardMaterial({ color: '#0c0a0c', roughness: 0.5 });
    const k = L / 1.2;
    const bloco = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, rz = 0): void => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w * k, h * k, d * k), m);
      b.position.set(x * k, y * k, z * k);
      b.rotation.z = rz;
      this.corpo.add(b);
    };
    this.corpo.add(cabeca);
    bloco(1.34, 0.42, 1.34, 0, 0.48, 0, mCabelo);
    bloco(1.34, 0.3, 0.16, 0, 0.32, 0.64, mCabelo);
    bloco(1.34, 1.1, 0.2, 0, -0.05, -0.66, mCabelo);
    bloco(0.42, 1.5, 0.42, -0.92, -0.25, -0.1, mCabelo, 0.25);
    bloco(0.42, 1.5, 0.42, 0.92, -0.25, -0.1, mCabelo, -0.25);
    const mLaco = new THREE.MeshStandardMaterial({ color: '#ff4f9a', roughness: 0.5, emissive: '#5a0f2a', emissiveIntensity: 0.6 });
    bloco(0.5, 0.34, 0.2, -0.32, 0.82, 0.2, mLaco, 0.35);
    bloco(0.5, 0.34, 0.2, 0.32, 0.82, 0.2, mLaco, -0.35);
    // gola do vestido
    bloco(1.5, 0.4, 1.0, 0, -0.85, 0, new THREE.MeshStandardMaterial({ color: '#e7679f', roughness: 0.6, emissive: '#3a0a1c', emissiveIntensity: 0.5 }));
    this.raiz.add(this.corpo);
    this.raiz.visible = false;
  }

  mostrarSusto(cam: THREE.Camera, dist: number, t: number): void {
    this.raiz.visible = true;
    cam.getWorldDirection(this.v);
    this.raiz.position.copy(cam.position).addScaledVector(this.v, dist * 1.2 + 0.14);
    this.raiz.lookAt(cam.position);
    // trava e "pula quadros" como um jogo travando
    this.tGlitch -= 1 / 60;
    if (this.tGlitch <= 0) {
      this.tGlitch = 0.05 + Math.random() * 0.07;
      this.corpo.rotation.set((Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.35);
      const s = 1 + (Math.random() - 0.3) * 0.22;
      this.corpo.scale.set(s * (1 + (Math.random() - 0.5) * 0.12), s, s);
    }
    const tex = t > 0.12 ? this.grito : this.normal;
    if (this.rosto.map !== tex) { this.rosto.map = tex; this.rosto.emissiveMap = tex; this.rosto.needsUpdate = true; }
  }

  sumir(): void {
    this.raiz.visible = false;
    this.rosto.map = this.normal;
    this.rosto.emissiveMap = this.normal;
    this.rosto.needsUpdate = true;
  }
}
