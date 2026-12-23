import * as THREE from 'three';
import { Aleatorio, clamp } from '../util';
import { criarAvatarB3nny, criarBonecaDollzita, texturaTexto, type Boneco, type BonecaDollzita } from '../monstros/dollzita';

// ROBLOXO: o jogo de blocos do PC do Pablo. Um servidor vazio e bugado (faltam pedaços do chão,
// as texturas estão trocadas e a música toca ao contrário). É uma cena 3D separada, desenhada
// numa textura que o shader da tela do PC mostra dentro da janela do jogo.

export const JOGO_RECT = { x: 0, y: 30, w: 1280, h: 650 };
const TILE = 8;
const GRADE = 9; // chão do lobby: 9 x 9 placas
const CEL = 8; // labirinto: células de 8 unidades
const N_LAB = 6;
const VEL = 22;
const RAIO = 1.1;
const ORIGEM_LAB = new THREE.Vector3(300, 0, 0); // o labirinto fica longe do lobby

interface Caixa { x0: number; x1: number; z0: number; z1: number }
export type ModoRobloxo = 'lobby' | 'labirinto' | 'susto' | 'travado';
interface MsgServidor { texto: string; cor: string; t: number }

function texturaPixel(desenho: (c: CanvasRenderingContext2D) => void, tam = 64, rep = 1): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = tam;
  desenho(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestMipmapLinearFilter;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rep, rep);
  return t;
}

function ruido(c: CanvasRenderingContext2D, base: [number, number, number], var_: number, semente: number, tam = 64): void {
  const r = new Aleatorio(semente);
  for (let y = 0; y < tam; y += 4) for (let x = 0; x < tam; x += 4) {
    const k = (r.next() - 0.5) * var_;
    c.fillStyle = `rgb(${clamp(base[0] + k, 0, 255)},${clamp(base[1] + k, 0, 255)},${clamp(base[2] + k, 0, 255)})`;
    c.fillRect(x, y, 4, 4);
  }
}

const TEX = {
  placa: () => texturaPixel((c) => { ruido(c, [138, 142, 150], 14, 3); c.strokeStyle = '#6c7078'; c.lineWidth = 2; c.strokeRect(1, 1, 62, 62); c.strokeRect(17, 17, 30, 30); }),
  grama: () => texturaPixel((c) => { ruido(c, [74, 150, 64], 40, 5); }),
  tijolo: () => texturaPixel((c) => {
    c.fillStyle = '#9b4a36'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#c9c0b4';
    for (let y = 0; y < 64; y += 16) { c.fillRect(0, y, 64, 2); for (let x = (y / 16) % 2 ? 0 : 16; x < 64; x += 32) c.fillRect(x, y, 2, 16); }
  }),
  agua: () => texturaPixel((c) => { ruido(c, [40, 96, 190], 26, 9); c.strokeStyle = 'rgba(200,230,255,0.6)'; for (let y = 8; y < 64; y += 16) { c.beginPath(); for (let x = 0; x <= 64; x += 8) c.lineTo(x, y + ((x / 8) % 2 ? 3 : -3)); c.stroke(); } }),
  erro: () => texturaPixel((c) => { for (let y = 0; y < 64; y += 16) for (let x = 0; x < 64; x += 16) { c.fillStyle = ((x + y) / 16) % 2 ? '#000' : '#ff00dc'; c.fillRect(x, y, 16, 16); } }),
  madeira: () => texturaPixel((c) => { ruido(c, [120, 82, 46], 22, 11); c.fillStyle = 'rgba(40,24,10,0.6)'; for (let y = 0; y < 64; y += 16) c.fillRect(0, y, 64, 2); }),
  folhas: () => texturaPixel((c) => { ruido(c, [48, 118, 52], 60, 13); }),
  papel: () => texturaPixel((c) => {
    c.fillStyle = '#e7a6c4'; c.fillRect(0, 0, 128, 128);
    c.fillStyle = '#c9789f'; for (let x = 0; x < 128; x += 16) c.fillRect(x, 0, 3, 128);
    // carinhas dela no papel de parede
    for (const [x, y] of [[32, 32], [96, 96]]) {
      c.fillStyle = '#f7eee9'; c.fillRect(x - 14, y - 14, 28, 28);
      c.fillStyle = '#0a0406'; c.fillRect(x - 9, y - 7, 6, 8); c.fillRect(x + 3, y - 7, 6, 8);
      c.fillRect(x - 9, y + 6, 18, 2); c.fillRect(x - 11, y + 4, 2, 2); c.fillRect(x + 9, y + 4, 2, 2);
    }
  }, 128),
  chaoLab: () => texturaPixel((c) => { for (let y = 0; y < 64; y += 32) for (let x = 0; x < 64; x += 32) { c.fillStyle = ((x + y) / 32) % 2 ? '#2a0f1c' : '#58223c'; c.fillRect(x, y, 32, 32); } }),
};

export class Robloxo {
  cena = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(58, JOGO_RECT.w / JOGO_RECT.h, 0.3, 600);
  rt: THREE.WebGLRenderTarget;
  modo: ModoRobloxo = 'lobby';
  avatar: Boneco;
  boneca: BonecaDollzita;
  private lobby = new THREE.Group();
  private lab = new THREE.Group();
  private caixasLobby: Caixa[] = [];
  private caixasLab: Caixa[] = [];
  private buracos = new Set<string>();
  pos = new THREE.Vector3();
  private vy = 0;
  private noChao = true;
  private yaw = 0;
  private passo = 0;
  private andando = false;
  mensagens: MsgServidor[] = [];
  private tempo = 0;
  private acum = 0;
  // labirinto
  private paredes: THREE.InstancedMesh;
  private abertas = new Set<string>(); // ligações entre células "a-b"
  saidaCel = { i: N_LAB - 1, j: N_LAB - 1 };
  private saidaPad: THREE.Mesh;
  private saidaFeixe: THREE.Mesh;
  private saidaNome: THREE.Sprite;
  bonecaCel = { i: 0, j: 0 };
  presoAte = 0;
  chegou = false;
  // balão de fala em cima da boneca
  private balao: THREE.Sprite;
  private textoBalao = '';
  private luzSol: THREE.DirectionalLight;
  private luzCeu: THREE.HemisphereLight;
  private ceu: THREE.Mesh;
  aoSom: ((id: string, volume?: number, taxa?: number) => void) | null = null;

  constructor() {
    this.rt = new THREE.WebGLRenderTarget(640, 325, { type: THREE.HalfFloatType, samples: 0, depthBuffer: true });
    this.rt.texture.generateMipmaps = false;
    this.rt.texture.minFilter = THREE.LinearFilter;
    this.cena.add(this.lobby, this.lab);
    this.luzCeu = new THREE.HemisphereLight('#d8f0c0', '#3a3044', 1.6);
    this.luzSol = new THREE.DirectionalLight('#fff2d6', 2.2);
    this.luzSol.position.set(30, 60, 20);
    this.cena.add(this.luzCeu, this.luzSol);
    this.cena.fog = new THREE.Fog('#a9b48f', 60, 210);
    this.cena.background = new THREE.Color('#a9b48f');
    // céu com a textura do chão (textura trocada)
    const tCeu = TEX.placa();
    tCeu.repeat.set(24, 12);
    this.ceu = new THREE.Mesh(new THREE.SphereGeometry(260, 24, 16), new THREE.MeshBasicMaterial({ map: tCeu, side: THREE.BackSide, color: '#b8c49a', fog: false }));
    this.cena.add(this.ceu);
    this.montarLobby();
    // labirinto: paredes instanciadas (cabem todas as paredes de um 6x6)
    const mParede = new THREE.MeshStandardMaterial({ map: TEX.papel(), roughness: 0.9 });
    this.paredes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mParede, 2 * N_LAB * (N_LAB + 1));
    this.paredes.count = 0;
    this.paredes.frustumCulled = false;
    const tChao = TEX.chaoLab();
    tChao.repeat.set(N_LAB * 2, N_LAB * 2);
    const chao = new THREE.Mesh(new THREE.PlaneGeometry(N_LAB * CEL + 4, N_LAB * CEL + 4), new THREE.MeshStandardMaterial({ map: tChao, roughness: 0.95 }));
    chao.rotation.x = -Math.PI / 2;
    chao.position.set(ORIGEM_LAB.x + N_LAB * CEL / 2, 0, ORIGEM_LAB.z + N_LAB * CEL / 2);
    this.saidaPad = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.3, 5.5), new THREE.MeshBasicMaterial({ color: '#39ff6a' }));
    this.saidaFeixe = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 12, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#39ff6a', transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
    this.saidaNome = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaTexto('SAÍDA', '#39ff6a', null), depthTest: false, transparent: true }));
    this.saidaNome.scale.set(9, 1.7, 1);
    this.lab.add(this.paredes, chao, this.saidaPad, this.saidaFeixe, this.saidaNome);
    this.lab.visible = false;
    this.avatar = criarAvatarB3nny();
    this.boneca = criarBonecaDollzita();
    this.boneca.raiz.visible = false;
    this.balao = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true }));
    this.balao.scale.set(14, 2.6, 1);
    this.balao.position.y = 8.2;
    this.balao.renderOrder = 6;
    this.balao.visible = false;
    this.boneca.raiz.add(this.balao);
    this.cena.add(this.avatar.raiz, this.boneca.raiz);
    this.reiniciar();
  }

  // ---------- mundo ----------
  private montarLobby(): void {
    const r = new Aleatorio(2024);
    const mats = {
      placa: new THREE.MeshStandardMaterial({ map: TEX.placa(), roughness: 0.85 }),
      grama: new THREE.MeshStandardMaterial({ map: TEX.grama(), roughness: 0.95 }),
      tijolo: new THREE.MeshStandardMaterial({ map: TEX.tijolo(), roughness: 0.9 }),
      agua: new THREE.MeshStandardMaterial({ map: TEX.agua(), roughness: 0.4 }),
      erro: new THREE.MeshStandardMaterial({ map: TEX.erro(), roughness: 0.6, emissive: '#330022' }),
      madeira: new THREE.MeshStandardMaterial({ map: TEX.madeira(), roughness: 0.85 }),
      folhas: new THREE.MeshStandardMaterial({ map: TEX.folhas(), roughness: 0.9 }),
    };
    const geoTile = new THREE.BoxGeometry(TILE, 1, TILE);
    const meio = (GRADE - 1) / 2;
    for (let i = 0; i < GRADE; i++) for (let j = 0; j < GRADE; j++) {
      const longe = Math.abs(i - meio) > 1 || Math.abs(j - meio) > 1;
      // pedaços do chão que não carregaram
      if (longe && r.next() < 0.11) { this.buracos.add(`${i},${j}`); continue; }
      const sorte = r.next();
      const m = sorte < 0.66 ? mats.placa : sorte < 0.8 ? mats.grama : sorte < 0.88 ? mats.erro : sorte < 0.94 ? mats.agua : mats.tijolo;
      const t = new THREE.Mesh(geoTile, m);
      t.position.set((i - meio) * TILE, -0.5 - (longe && r.next() < 0.12 ? 0.4 : 0), (j - meio) * TILE);
      this.lobby.add(t);
    }
    const bloco = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, solido = true, ry = 0): THREE.Mesh => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      b.position.set(x, y + h / 2, z);
      b.rotation.y = ry;
      this.lobby.add(b);
      if (solido) this.caixasLobby.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
      return b;
    };
    // árvore com as texturas trocadas (tronco de folha, copa de madeira)
    bloco(2, 9, 2, 16, 0, -12, mats.folhas);
    bloco(8, 6, 8, 16, 8, -12, mats.madeira, false);
    // casinha: paredes de grama, telhado de água
    bloco(12, 6, 1, -20, 0, -22, mats.grama);
    bloco(1, 6, 10, -26, 0, -17.5, mats.grama);
    bloco(1, 6, 10, -14, 0, -17.5, mats.grama);
    bloco(4, 6, 1, -24, 0, -13, mats.grama);
    bloco(4, 6, 1, -16, 0, -13, mats.grama);
    bloco(13, 1, 11, -20, 6, -17.5, mats.agua, false);
    // escada que não leva a lugar nenhum
    for (let k = 0; k < 4; k++) bloco(4, 1.5 + k * 1.5, 4, 22 + k * 4, 0, 14, mats.tijolo);
    // blocos flutuando
    bloco(4, 4, 4, 6, 9, 8, mats.erro, false).rotation.set(0.3, 0.4, 0.1);
    bloco(5, 5, 5, -12, 15, 12, mats.tijolo, false).rotation.set(0.2, -0.6, 0.5);
    bloco(3, 3, 3, 26, 5, -26, mats.placa, false);
    // placa de boas-vindas com o texto espelhado
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 128;
    const c = cv.getContext('2d')!;
    c.fillStyle = '#2b2f38'; c.fillRect(0, 0, 512, 128);
    c.translate(512, 0); c.scale(-1, 1);
    c.fillStyle = '#ffd23f'; c.font = 'bold 50px "Courier New", monospace'; c.textAlign = 'center';
    c.fillText('BEM-VIND0 A0', 256, 56); c.fillText('R0BL0X0 !!1', 256, 108);
    const tPlaca = new THREE.CanvasTexture(cv);
    tPlaca.colorSpace = THREE.SRGBColorSpace;
    bloco(0.6, 5, 0.6, -6.5, 0, -20, mats.madeira);
    bloco(0.6, 5, 0.6, 6.5, 0, -20, mats.madeira);
    const placa = new THREE.Mesh(new THREE.BoxGeometry(14, 4, 0.5), [mats.madeira, mats.madeira, mats.madeira, mats.madeira, new THREE.MeshStandardMaterial({ map: tPlaca, roughness: 0.8 }), mats.madeira]);
    placa.position.set(0, 7, -20);
    this.lobby.add(placa);
    // ponto de nascimento
    bloco(6, 0.2, 6, 0, 0, 0, new THREE.MeshStandardMaterial({ color: '#30343c', roughness: 0.6 }), false);
  }

  private chaveCel(i: number, j: number): string { return `${i},${j}`; }
  private ligacao(a: { i: number; j: number }, b: { i: number; j: number }): string {
    const ka = this.chaveCel(a.i, a.j), kb = this.chaveCel(b.i, b.j);
    return ka < kb ? ka + '|' + kb : kb + '|' + ka;
  }

  // labirinto novo a cada partida (busca em profundidade com sorteio)
  gerarLabirinto(semente: number): void {
    const r = new Aleatorio(semente);
    this.abertas.clear();
    const visit = new Set<string>();
    const pilha = [{ i: 0, j: 0 }];
    visit.add('0,0');
    while (pilha.length) {
      const atual = pilha[pilha.length - 1];
      const viz = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([di, dj]) => ({ i: atual.i + di, j: atual.j + dj }))
        .filter((v) => v.i >= 0 && v.j >= 0 && v.i < N_LAB && v.j < N_LAB && !visit.has(this.chaveCel(v.i, v.j)));
      if (!viz.length) { pilha.pop(); continue; }
      const prox = viz[Math.floor(r.next() * viz.length)];
      this.abertas.add(this.ligacao(atual, prox));
      visit.add(this.chaveCel(prox.i, prox.j));
      pilha.push(prox);
    }
    // algumas passagens a mais (mais de um caminho)
    for (let k = 0; k < 4; k++) {
      const i = r.inteiro(0, N_LAB - 2), j = r.inteiro(0, N_LAB - 1);
      this.abertas.add(this.ligacao({ i, j }, { i: i + 1, j }));
    }
    // saída: uma célula a 12-18 passos do começo
    const dist = this.distancias({ i: 0, j: 0 });
    const candidatas: { i: number; j: number }[] = [];
    let longe = { i: N_LAB - 1, j: N_LAB - 1 }, dMax = -1;
    for (let i = 0; i < N_LAB; i++) for (let j = 0; j < N_LAB; j++) {
      const d = dist.get(this.chaveCel(i, j)) ?? 0;
      if (d >= 12 && d <= 18) candidatas.push({ i, j });
      if (d > dMax) { dMax = d; longe = { i, j }; }
    }
    this.saidaCel = candidatas.length ? candidatas[Math.floor(r.next() * candidatas.length)] : longe;
    // paredes
    this.caixasLab = [];
    const m = new THREE.Matrix4();
    let n = 0;
    const parede = (x0: number, z0: number, x1: number, z1: number): void => {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = Math.max(1, x1 - x0 + 1), d = Math.max(1, z1 - z0 + 1);
      m.compose(new THREE.Vector3(ORIGEM_LAB.x + cx, 3, ORIGEM_LAB.z + cz), new THREE.Quaternion(), new THREE.Vector3(w, 6, d));
      this.paredes.setMatrixAt(n++, m);
      this.caixasLab.push({ x0: ORIGEM_LAB.x + cx - w / 2, x1: ORIGEM_LAB.x + cx + w / 2, z0: ORIGEM_LAB.z + cz - d / 2, z1: ORIGEM_LAB.z + cz + d / 2 });
    };
    for (let i = 0; i < N_LAB; i++) for (let j = 0; j < N_LAB; j++) {
      // parede leste e sul de cada célula (as de fora sempre)
      if (i === N_LAB - 1 || !this.abertas.has(this.ligacao({ i, j }, { i: i + 1, j }))) parede((i + 1) * CEL, j * CEL, (i + 1) * CEL, (j + 1) * CEL);
      if (j === N_LAB - 1 || !this.abertas.has(this.ligacao({ i, j }, { i, j: j + 1 }))) parede(i * CEL, (j + 1) * CEL, (i + 1) * CEL, (j + 1) * CEL);
    }
    parede(0, 0, N_LAB * CEL, 0);
    parede(0, 0, 0, N_LAB * CEL);
    this.paredes.count = n;
    this.paredes.instanceMatrix.needsUpdate = true;
    const s = this.centroCel(this.saidaCel.i, this.saidaCel.j);
    this.saidaPad.position.set(s.x, 0.15, s.z);
    this.saidaFeixe.position.set(s.x, 6, s.z);
    this.saidaNome.position.set(s.x, 9, s.z);
  }

  private distancias(de: { i: number; j: number }): Map<string, number> {
    const d = new Map<string, number>([[this.chaveCel(de.i, de.j), 0]]);
    const fila = [de];
    while (fila.length) {
      const a = fila.shift()!;
      const da = d.get(this.chaveCel(a.i, a.j))!;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const b = { i: a.i + di, j: a.j + dj };
        if (b.i < 0 || b.j < 0 || b.i >= N_LAB || b.j >= N_LAB) continue;
        if (!this.abertas.has(this.ligacao(a, b)) || d.has(this.chaveCel(b.i, b.j))) continue;
        d.set(this.chaveCel(b.i, b.j), da + 1);
        fila.push(b);
      }
    }
    return d;
  }

  centroCel(i: number, j: number): THREE.Vector3 { return new THREE.Vector3(ORIGEM_LAB.x + (i + 0.5) * CEL, 0, ORIGEM_LAB.z + (j + 0.5) * CEL); }
  celDe(p: THREE.Vector3): { i: number; j: number } {
    return { i: clamp(Math.floor((p.x - ORIGEM_LAB.x) / CEL), 0, N_LAB - 1), j: clamp(Math.floor((p.z - ORIGEM_LAB.z) / CEL), 0, N_LAB - 1) };
  }

  // a boneca anda uma célula na direção do jogador (pelo caminho do labirinto)
  bonecaAproxima(): void {
    const alvo = this.celDe(this.pos);
    const d = this.distancias(alvo);
    let melhor = this.bonecaCel, dm = d.get(this.chaveCel(this.bonecaCel.i, this.bonecaCel.j)) ?? 99;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const b = { i: this.bonecaCel.i + di, j: this.bonecaCel.j + dj };
      if (!this.abertas.has(this.ligacao(this.bonecaCel, b))) continue;
      const db = d.get(this.chaveCel(b.i, b.j)) ?? 99;
      if (db < dm) { dm = db; melhor = b; }
    }
    this.bonecaCel = melhor;
    const c = this.centroCel(melhor.i, melhor.j);
    this.boneca.raiz.position.set(c.x, 0, c.z);
  }

  // empurra a boneca para longe depois de pegar o jogador
  bonecaRecua(passos: number): void {
    const d = this.distancias(this.celDe(this.pos));
    let alvo = this.bonecaCel, dMax = -1;
    for (const [k, v] of d) {
      if (v === passos || (v > dMax && v <= passos)) {
        const [i, j] = k.split(',').map(Number);
        if (i === this.saidaCel.i && j === this.saidaCel.j) continue;
        if (v > dMax) { dMax = v; alvo = { i, j }; }
      }
    }
    this.bonecaCel = alvo;
    const c = this.centroCel(alvo.i, alvo.j);
    this.boneca.raiz.position.set(c.x, 0, c.z);
  }

  // ---------- estados ----------
  // deixa tudo visível (para compilar os shaders no carregamento)
  // monta os shaders por trás, com o mesmo destino que o jogo usa (senão sai outra versão e abrir engasga)
  async preparar(renderer: THREE.WebGLRenderer): Promise<void> {
    this.mostrarTudo();
    const anterior = renderer.getRenderTarget();
    renderer.setRenderTarget(this.rt);
    const pronto = renderer.compileAsync(this.cena, this.camera);
    renderer.setRenderTarget(anterior);
    this.reiniciar();
    await pronto;
  }

  mostrarTudo(): void {
    this.lobby.visible = true;
    this.lab.visible = true;
    this.boneca.raiz.visible = true;
    this.balao.visible = true;
  }

  reiniciar(): void {
    this.modo = 'lobby';
    this.lobby.visible = true;
    this.lab.visible = false;
    this.ceu.visible = true;
    this.cena.fog = new THREE.Fog('#a9b48f', 60, 210);
    this.cena.background = new THREE.Color('#a9b48f');
    this.luzCeu.color.set('#d8f0c0');
    this.luzSol.color.set('#fff2d6');
    this.boneca.raiz.visible = false;
    this.boneca.rosto.map = this.boneca.rostoNormal;
    this.boneca.rosto.needsUpdate = true;
    this.balao.visible = false;
    this.textoBalao = '';
    this.mensagens = [];
    this.chegou = false;
    this.presoAte = 0;
    this.nascer();
    this.servidor('Bem-vindo ao servidor "Baseplate"! Jogadores: 1/50', '#9ad1ff');
    this.servidor('Aviso: 37 texturas não carregaram.', '#ffb347');
  }

  private nascer(): void {
    this.pos.set(0, 0, 0);
    this.vy = 0;
    this.yaw = Math.PI;
    this.noChao = true;
  }

  servidor(texto: string, cor = '#e8ecf2'): void {
    this.mensagens.push({ texto, cor, t: this.tempo });
    if (this.mensagens.length > 7) this.mensagens.shift();
  }

  get falaBoneca(): string { return this.textoBalao; }

  falarBoneca(texto: string): void {
    this.textoBalao = texto;
    if (!texto) { this.balao.visible = false; return; }
    const mat = this.balao.material as THREE.SpriteMaterial;
    mat.map?.dispose();
    mat.map = texturaTexto(texto, '#1a0d10', '#fff3f8', 1024, 160, 64);
    mat.needsUpdate = true;
    this.balao.visible = true;
  }

  // a Dollzita entra no lobby, na frente do avatar
  bonecaEntra(): void {
    const f = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    this.boneca.raiz.position.copy(this.pos).addScaledVector(f, 12);
    this.boneca.raiz.position.y = 0;
    this.boneca.raiz.visible = true;
    // o servidor escurece
    this.cena.background = new THREE.Color('#3a1424');
    this.cena.fog = new THREE.Fog('#3a1424', 30, 140);
    this.luzCeu.color.set('#ff9cc4');
    this.luzSol.color.set('#ff6b8b');
  }

  iniciarLabirinto(semente: number): void {
    this.gerarLabirinto(semente);
    this.modo = 'labirinto';
    this.lobby.visible = false;
    this.lab.visible = true;
    this.ceu.visible = false;
    this.cena.background = new THREE.Color('#12060c');
    this.cena.fog = new THREE.Fog('#12060c', 70, 160);
    this.luzCeu.color.set('#ffc2dc');
    this.luzSol.color.set('#ffd6e6');
    const c0 = this.centroCel(0, 0);
    this.pos.set(c0.x, 0, c0.z);
    this.vy = 0;
    this.yaw = 0;
    this.chegou = false;
    this.presoAte = 0;
    // ela começa no meio do caminho entre a entrada e a saída
    const dS = this.distancias(this.saidaCel);
    const total = dS.get('0,0') ?? 10;
    let melhor = { i: N_LAB - 1, j: 0 }, erro = 99;
    for (const [k, v] of dS) {
      const [i, j] = k.split(',').map(Number);
      if (i === 0 && j === 0) continue;
      const e = Math.abs(v - Math.round(total / 2));
      if (e < erro) { erro = e; melhor = { i, j }; }
    }
    this.bonecaCel = melhor;
    const cb = this.centroCel(melhor.i, melhor.j);
    this.boneca.raiz.position.set(cb.x, 0, cb.z);
    this.boneca.raiz.visible = true;
    this.falarBoneca('');
  }

  // vitória: a câmera cola na cara dela
  sustoNaTela(): void {
    this.modo = 'susto';
    this.boneca.rosto.map = this.boneca.rostoGrito;
    this.boneca.rosto.needsUpdate = true;
    this.falarBoneca('...DESSA VEZ.');
  }

  travar(): void { this.modo = 'travado'; }

  // a boneca encostou: o avatar fica travado por alguns segundos
  prender(seg: number): void { this.presoAte = this.tempo + seg; }
  presoAteFim(): boolean { return this.tempo >= this.presoAte; }

  // ---------- jogo ----------
  pular(): void {
    if (this.modo !== 'lobby' && this.modo !== 'labirinto') return;
    if (!this.noChao) return;
    this.vy = 17;
    this.noChao = false;
    this.aoSom?.('robloxo_pulo', 0.5);
  }

  private colide(x: number, z: number, caixas: Caixa[]): boolean {
    for (const c of caixas) if (x + RAIO > c.x0 && x - RAIO < c.x1 && z + RAIO > c.z0 && z - RAIO < c.z1) return true;
    return false;
  }

  private sobreBuraco(): boolean {
    const meio = (GRADE - 1) / 2;
    const i = Math.round(this.pos.x / TILE + meio), j = Math.round(this.pos.z / TILE + meio);
    if (i < 0 || j < 0 || i >= GRADE || j >= GRADE) return true;
    return this.buracos.has(`${i},${j}`);
  }

  atualizar(dt: number, ix: number, iz: number): void {
    this.tempo += dt;
    const ativo = this.modo === 'lobby' || this.modo === 'labirinto';
    const preso = this.tempo < this.presoAte;
    let vx = 0, vz = 0;
    if (ativo && !preso && (ix || iz)) {
      const l = Math.hypot(ix, iz);
      vx = (ix / l) * VEL;
      vz = (iz / l) * VEL;
      this.yaw = Math.atan2(vx, vz);
    }
    this.andando = !!(vx || vz);
    const caixas = this.modo === 'labirinto' ? this.caixasLab : this.caixasLobby;
    const nx = this.pos.x + vx * dt, nz = this.pos.z + vz * dt;
    if (this.pos.y > 2.5 || !this.colide(nx, this.pos.z, caixas)) this.pos.x = nx;
    if (this.pos.y > 2.5 || !this.colide(this.pos.x, nz, caixas)) this.pos.z = nz;
    // gravidade; no lobby dá para cair pelos buracos do chão
    this.vy -= 48 * dt;
    this.pos.y += this.vy * dt;
    const temChao = this.modo !== 'lobby' || !this.sobreBuraco();
    if (temChao && this.pos.y <= 0 && this.pos.y > -1.5) { this.pos.y = 0; this.vy = 0; this.noChao = true; }
    else if (this.pos.y < -0.01) this.noChao = false;
    if (this.pos.y < -40) {
      this.servidor('B3NNY caiu do mapa.', '#ff8a80');
      this.aoSom?.('robloxo_queda', 0.45);
      this.nascer();
    }
    // animação dos bonecos
    const a = this.avatar;
    a.raiz.position.copy(this.pos);
    a.raiz.rotation.y = this.yaw;
    this.passo += dt * (this.andando ? 11 : 0);
    const bal = this.andando ? Math.sin(this.passo) * 0.75 : a.pernaE.rotation.x * 0.8;
    a.pernaE.rotation.x = bal; a.pernaD.rotation.x = -bal;
    a.bracoE.rotation.x = -bal; a.bracoD.rotation.x = bal;
    if (preso) a.raiz.rotation.z = Math.sin(this.tempo * 40) * 0.08; else a.raiz.rotation.z = 0;
    const b = this.boneca;
    if (b.raiz.visible) {
      const dx = this.pos.x - b.raiz.position.x, dz = this.pos.z - b.raiz.position.z;
      b.raiz.rotation.y = Math.atan2(dx, dz);
      b.cabeca.rotation.z = Math.sin(this.tempo * 1.7) * 0.25;
      b.raiz.position.y = Math.abs(Math.sin(this.tempo * 3)) * 0.2;
    }
    if (this.modo === 'labirinto') {
      const s = this.centroCel(this.saidaCel.i, this.saidaCel.j);
      if (Math.hypot(this.pos.x - s.x, this.pos.z - s.z) < 3.2) this.chegou = true;
      (this.saidaFeixe.material as THREE.MeshBasicMaterial).opacity = 0.16 + 0.1 * Math.sin(this.tempo * 6);
    }
    this.posicionarCamera();
  }

  // distância até a boneca (no chão)
  distBoneca(): number { return Math.hypot(this.pos.x - this.boneca.raiz.position.x, this.pos.z - this.boneca.raiz.position.z); }

  private posicionarCamera(): void {
    const cam = this.camera;
    if (this.modo === 'susto' || this.modo === 'travado') {
      const b = this.boneca.raiz;
      const cab = new THREE.Vector3(0, 4.62, 0).applyMatrix4(b.matrixWorld);
      const f = new THREE.Vector3(Math.sin(b.rotation.y), 0, Math.cos(b.rotation.y));
      const treme = this.modo === 'susto' ? 0.12 : 0;
      cam.position.copy(cab).addScaledVector(f, 1.75).add(new THREE.Vector3((Math.random() - 0.5) * treme, (Math.random() - 0.5) * treme, 0));
      cam.lookAt(cab);
      return;
    }
    if (this.modo === 'labirinto') {
      // visão de cima do labirinto inteiro, seguindo um pouco o avatar
      const cx = ORIGEM_LAB.x + N_LAB * CEL / 2, cz = ORIGEM_LAB.z + N_LAB * CEL / 2;
      const ox = (this.pos.x - cx) * 0.2, oz = (this.pos.z - cz) * 0.2;
      cam.position.set(cx + ox, 55, cz + oz + 22);
      cam.lookAt(cx + ox, 0, cz + oz + 0.5);
      return;
    }
    cam.position.set(this.pos.x, Math.max(-20, this.pos.y) + 17, this.pos.z + 19);
    cam.lookAt(this.pos.x, Math.max(-20, this.pos.y) + 2.5, this.pos.z);
  }

  // desenha na textura (no máximo 30 vezes por segundo)
  render(renderer: THREE.WebGLRenderer, dt: number, forcar = false): void {
    this.acum += dt;
    if (!forcar && this.acum < 1 / 30) return;
    this.acum = 0;
    this.cena.updateMatrixWorld();
    const anterior = renderer.getRenderTarget();
    renderer.setRenderTarget(this.rt);
    renderer.render(this.cena, this.camera);
    renderer.setRenderTarget(anterior);
  }

  // ---------- interface por cima do jogo (no canvas da tela do PC) ----------
  desenharHud(c: CanvasRenderingContext2D, tempoRestante: number | null, aviso: string): void {
    const r = JOGO_RECT;
    // chat do servidor
    c.font = 'bold 17px "Segoe UI", Roboto, Arial, sans-serif';
    let y = r.y + 30;
    for (const m of this.mensagens) {
      const idade = this.tempo - m.t;
      const a = clamp(1 - (idade - 14) / 3, 0, 1);
      if (a <= 0) continue;
      c.globalAlpha = a;
      const w = c.measureText(m.texto).width;
      c.fillStyle = 'rgba(0,0,0,0.45)';
      c.fillRect(r.x + 14, y - 19, w + 16, 26);
      c.fillStyle = m.cor;
      c.fillText(m.texto, r.x + 22, y);
      y += 30;
    }
    c.globalAlpha = 1;
    // jogadores no canto
    c.textAlign = 'right';
    c.fillStyle = 'rgba(0,0,0,0.45)';
    c.fillRect(r.x + r.w - 214, r.y + 12, 200, this.boneca.raiz.visible ? 64 : 38);
    c.fillStyle = '#ffffff';
    c.font = '16px "Segoe UI", Roboto, Arial, sans-serif';
    c.fillText('B3NNY', r.x + r.w - 26, r.y + 36);
    if (this.boneca.raiz.visible) { c.fillStyle = '#ff7ab8'; c.fillText('Dollzita', r.x + r.w - 26, r.y + 62); }
    c.textAlign = 'left';
    if (tempoRestante !== null) {
      const t = Math.max(0, tempoRestante);
      const txt = t < 5 ? t.toFixed(1) : String(Math.ceil(t));
      c.textAlign = 'center';
      c.font = 'bold 76px "Courier New", monospace';
      c.lineWidth = 8; c.strokeStyle = 'rgba(0,0,0,0.8)';
      c.strokeText(txt, r.x + r.w / 2, r.y + 86);
      c.fillStyle = t < 5 ? '#ff3b3b' : '#ffffff';
      c.fillText(txt, r.x + r.w / 2, r.y + 86);
      c.font = 'bold 22px "Segoe UI", Roboto, Arial, sans-serif';
      c.lineWidth = 5;
      c.strokeText('SAIA DO LABIRINTO! (a saída é verde)', r.x + r.w / 2, r.y + 120);
      c.fillStyle = '#ffd6e6';
      c.fillText('SAIA DO LABIRINTO! (a saída é verde)', r.x + r.w / 2, r.y + 120);
      c.textAlign = 'left';
    }
    if (aviso) {
      c.textAlign = 'center';
      c.font = 'bold 34px "Segoe UI", Roboto, Arial, sans-serif';
      c.lineWidth = 7; c.strokeStyle = 'rgba(0,0,0,0.85)';
      c.strokeText(aviso, r.x + r.w / 2, r.y + r.h / 2 + 140);
      c.fillStyle = '#ff6b9e';
      c.fillText(aviso, r.x + r.w / 2, r.y + r.h / 2 + 140);
      c.textAlign = 'left';
    }
    if (this.modo === 'lobby' && tempoRestante === null) {
      c.font = '15px "Segoe UI", Roboto, Arial, sans-serif';
      c.fillStyle = 'rgba(0,0,0,0.5)';
      c.fillRect(r.x + 14, r.y + r.h - 40, 330, 28);
      c.fillStyle = '#e8ecf2';
      c.fillText('WASD ou setas: andar · Espaço: pular', r.x + 24, r.y + r.h - 20);
    }
  }
}
