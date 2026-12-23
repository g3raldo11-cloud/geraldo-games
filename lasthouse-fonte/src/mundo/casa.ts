import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { SALA, PORTA, JANELA } from '../config';
import { pano } from './quarto';
import { carregarGLB, materialPBR, caixaUV, escalarUV, sombras, embrulhar, texturaCanvas } from './recursos';
import type { Quarto } from './quarto';
import type { Mundo } from './colisao';
import { suave } from '../util';

// O resto da casa: corredor, banheiro e sala com a porta da frente; fachada, telhado,
// portas que abrem, interruptores e a luz da janela que se vê da floresta.
//
// Planta (metros; norte = -Z, sul = +Z):
//   sala      x -7.00..-3.44  z -4.60..1.80   (porta da frente na parede sul)
//   corredor  x -3.30..-2.24  z -4.60..1.80   (porta dos fundos na parede norte)
//   banheiro  x -2.10.. 0.30  z -4.60..-1.94
//   quarto    x -2.10.. 2.10  z -1.80..1.80   (já montado em quarto.ts)

export type Zona = 'quarto' | 'corredor' | 'banheiro' | 'sala' | 'fora';

const ESP = 0.14;
const H = SALA.altura;
const LADR = 1.8;

export const CASA = {
  corredor: { x0: -3.3, x1: -2.24, z0: -4.6, z1: 1.8 },
  banheiro: { x0: -2.1, x1: 0.3, z0: -4.6, z1: -1.94 },
  sala: { x0: -7.0, x1: -3.44, z0: -4.6, z1: 1.8 },
  portaBanheiro: { z0: -3.55, z1: -2.85, altura: 2.0 },
  arco: { z0: -1.3, z1: 0.1, altura: 2.15 },
  portaFrente: { x0: -5.6, x1: -4.7, altura: 2.05 },
  portaFundos: { x0: -3.15, x1: -2.45, altura: 2.0 },
  janelaSala: { x0: -6.75, x1: -5.95, y0: 0.95, y1: 2.0 },
  ext: { x0: -7.14, x1: 2.24, z0: -4.74, z1: 1.94 },
};

// pontos dos dois lados de cada passagem (para os monstros andarem pela casa)
export interface Passagem { a: Zona; b: Zona; pa: THREE.Vector3; pb: THREE.Vector3; porta: string | null }
export const PASSAGENS: Passagem[] = [
  { a: 'quarto', b: 'corredor', pa: new THREE.Vector3(-1.7, 0, 0.0), pb: new THREE.Vector3(-2.75, 0, 0.0), porta: 'quarto' },
  { a: 'banheiro', b: 'corredor', pa: new THREE.Vector3(-1.7, 0, -3.2), pb: new THREE.Vector3(-2.75, 0, -3.2), porta: 'banheiro' },
  { a: 'corredor', b: 'sala', pa: new THREE.Vector3(-2.75, 0, -0.6), pb: new THREE.Vector3(-3.95, 0, -0.6), porta: null },
  { a: 'sala', b: 'fora', pa: new THREE.Vector3(-5.15, 0, 1.3), pb: new THREE.Vector3(-5.15, 0, 2.6), porta: 'frente' },
  { a: 'corredor', b: 'fora', pa: new THREE.Vector3(-2.8, 0, -4.15), pb: new THREE.Vector3(-2.8, 0, -5.4), porta: 'fundos' },
];

export function zonaDe(x: number, z: number): Zona {
  const em = (r: { x0: number; x1: number; z0: number; z1: number }, m = 0): boolean => x >= r.x0 - m && x <= r.x1 + m && z >= r.z0 - m && z <= r.z1 + m;
  if (x >= SALA.x0 && x <= SALA.x1 && z >= SALA.z0 && z <= SALA.z1) return 'quarto';
  if (em(CASA.corredor)) return 'corredor';
  if (em(CASA.banheiro)) return 'banheiro';
  if (em(CASA.sala)) return 'sala';
  // dentro da espessura das paredes, nas passagens
  if (x > -2.25 && x < -2.09 && z > PORTA.z0 && z < PORTA.z1) return 'quarto';
  if (x > -2.25 && x < -2.09 && z > CASA.portaBanheiro.z0 && z < CASA.portaBanheiro.z1) return 'banheiro';
  if (x > -3.45 && x < -3.29 && z > CASA.arco.z0 && z < CASA.arco.z1) return 'corredor';
  if (z > 1.79 && z < 1.95 && x > CASA.portaFrente.x0 && x < CASA.portaFrente.x1) return 'sala';
  if (z > -4.75 && z < -4.59 && x > CASA.portaFundos.x0 && x < CASA.portaFundos.x1) return 'corredor';
  return 'fora';
}

// ---------- portas ----------
export class Porta {
  aberta = 0; // 0 fechada .. 1 aberta
  alvo = 0;
  velocidade = 1.6;
  colisor = new THREE.Box3();
  trancada = false;
  // o diretor pode tratar o uso da porta (batidas, monstros); devolve true se tratou
  aoUsar: (() => boolean) | null = null;
  aoMexer: ((abrindo: boolean) => void) | null = null;
  constructor(public nome: string, public pivo: THREE.Object3D, public folha: THREE.Object3D, private angBase: number,
    private angAberta: number, private fechada: THREE.Box3, public centro: THREE.Vector3) {
    this.colisor.copy(fechada);
    this.pivo.rotation.y = angBase;
  }

  usar(): void {
    if (this.aoUsar && this.aoUsar()) return;
    this.alternar();
  }

  alternar(): void { this.definir(this.alvo > 0.5 ? 0 : 1); }

  definir(alvo: number, velocidade = 1.6): void {
    if (this.trancada && alvo > 0) return;
    if (alvo !== this.alvo) this.aoMexer?.(alvo > 0.5);
    this.alvo = alvo;
    this.velocidade = velocidade;
  }

  // abre de uma vez (arrombada)
  arrombar(): void { this.trancada = false; this.alvo = 1; this.velocidade = 7; }

  atualizar(dt: number): void {
    const d = this.alvo - this.aberta;
    if (Math.abs(d) > 1e-4) this.aberta += Math.sign(d) * Math.min(Math.abs(d), dt * this.velocidade);
    this.pivo.rotation.y = this.angBase + this.angAberta * suave(0, 1, this.aberta);
    if (this.aberta < 0.12) this.colisor.copy(this.fechada); else this.colisor.makeEmpty();
  }
}

// ---------- luzes dos cômodos ----------
export interface LuzComodo { nome: string; luz: THREE.PointLight; lampada: THREE.MeshBasicMaterial; ligada: boolean; forca: number; tremer: number }

// lugar onde alguém se esconde: pose do corpo, para onde está virado e em que cômodo fica
export type PoseEscondido = 'em_pe' | 'agachado' | 'encolhido';
export type Comodo = 'quarto' | 'banheiro' | 'sala' | 'corredor' | 'fora';
// cortina que corre no varão (E abre e fecha): o pano junta do lado do pivô
export class Cortina {
  aberta = 0;
  alvo = 0;
  constructor(readonly nome: string, readonly pivo: THREE.Object3D) {}
  atualizar(dt: number): void {
    const d = this.alvo - this.aberta;
    this.aberta += Math.sign(d) * Math.min(Math.abs(d), dt * 2.5);
    this.pivo.scale.x = 1 - this.aberta * 0.8;
  }
  fechar(): void { this.alvo = 0; this.aberta = 0; this.atualizar(0); }
}
// cortina / guardaRoupa: é preciso abrir para ver quem está escondido. porta: fica atrás dessa porta aberta.
export interface Esconderijo {
  nome: string; comodo: Comodo; pos: THREE.Vector3; rumo: number; pose: PoseEscondido;
  cortina?: Cortina; guardaRoupa?: boolean; porta?: 'banheiro' | 'quarto';
}

export interface Casa {
  grupo: THREE.Group;
  portas: Record<'quarto' | 'banheiro' | 'frente' | 'fundos', Porta>;
  luzes: LuzComodo[];
  varanda: THREE.PointLight;
  farol: THREE.Sprite;
  farolForca: number;
  vaso: { tampa: THREE.Object3D; abertura: number; boca: THREE.Vector3 };
  caixaPizzaMesa: THREE.Object3D;
  esconderijos: Esconderijo[];
  cortinas: Cortina[];
}

// retângulos que cobrem [a0,a1]x[b0,b1] sem os furos (portas e janelas)
interface Ret { a0: number; a1: number; b0: number; b1: number }
function recortar(a0: number, a1: number, b0: number, b1: number, furos: Ret[]): Ret[] {
  const cortes = new Set<number>([a0, a1]);
  for (const f of furos) { if (f.a0 > a0 && f.a0 < a1) cortes.add(f.a0); if (f.a1 > a0 && f.a1 < a1) cortes.add(f.a1); }
  const cs = [...cortes].sort((x, y) => x - y);
  const out: Ret[] = [];
  for (let i = 0; i < cs.length - 1; i++) {
    const s0 = cs[i], s1 = cs[i + 1], meio = (s0 + s1) / 2;
    const vaos = furos.filter((f) => f.a0 < meio && f.a1 > meio).map((f) => [Math.max(b0, f.b0), Math.min(b1, f.b1)]).sort((x, y) => x[0] - y[0]);
    let y = b0;
    for (const [v0, v1] of vaos) { if (v0 > y + 1e-4) out.push({ a0: s0, a1: s1, b0: y, b1: v0 }); y = Math.max(y, v1); }
    if (b1 > y + 1e-4) out.push({ a0: s0, a1: s1, b0: y, b1 });
  }
  return out;
}

export const MODELOS_CASA = ['sofa_03', 'television_02', 'CoffeeTable_01', 'ArmChair_01', 'Shelf_01', 'rubber_boots', 'wooden_broom', 'plunger',
    'pull_chain_light_socket', 'rubber_duck_toy', 'tree_stump_01', 'hanging_picture_frame_02'];

export async function montarCasa(cena: THREE.Scene, quarto: Quarto, mundo: Mundo): Promise<Casa> {
  const cortinas: Cortina[] = [];
  const grupo = new THREE.Group();
  grupo.name = 'casa';
  cena.add(grupo);
  const { interacoes, bloqueadores } = quarto;
  // cortina de correr: o pano fica de um lado do pivô (sentido) e junta nele quando abre
  const cortinaDeCorrer = (nome: string, malha: THREE.Mesh, largura: number, pivoPos: THREE.Vector3, rotY: number, sentido: 1 | -1, dica: string): Cortina => {
    const pivo = new THREE.Group();
    pivo.position.copy(pivoPos);
    pivo.rotation.y = rotY;
    malha.position.set(sentido * largura / 2, 0, 0);
    malha.rotation.set(0, 0, 0);
    pivo.add(malha);
    grupo.add(pivo);
    const c = new Cortina(nome, pivo);
    cortinas.push(c);
    interacoes.adicionar({
      alvo: malha, nome: 'cortina_' + nome, alcance: 1.8,
      dica: () => (c.alvo > 0.5 ? `Fechar ${dica}` : `Abrir ${dica}`),
      acao: () => { c.alvo = c.alvo > 0.5 ? 0 : 1; },
    });
    return c;
  };

  // ---------- materiais ----------
  const mParede = materialPBR('PaintedPlaster011', { cor: 0xbdb6a4, normal: 0.6 });
  const mParedeSala = materialPBR('PaintedPlaster011', { cor: 0xa9a08a, normal: 0.6 }, 'sala');
  const mTeto = materialPBR('Plaster001', { cor: 0xd8d4cb, normal: 0.4 });
  const mChao = materialPBR('WoodFloor041', { cor: 0xb39a80, normal: 0.8 });
  const mPiso = materialPBR('Tiles139', { cor: 0xd6d0c4, normal: 0.7 });
  const mAzulejo = materialPBR('Tiles036', { cor: 0xe8e6e0, normal: 0.6, rugosidade: 0.6 });
  const mFachada = materialPBR('WoodSiding008', { cor: 0x9a9184, normal: 1 });
  const mTelha = materialPBR('RoofingTiles014B', { cor: 0x8c7a6c, normal: 1 });
  const mMadeiraPintada = materialPBR('PaintedWood008A', { cor: 0xd9d3c6, normal: 0.6 });
  const mPortaFora = materialPBR('PaintedWood008A', { cor: 0x5a3b2b, normal: 0.8 }, 'fora');
  const mMadeira = materialPBR('Wood067', { cor: 0x7a614c, normal: 0.8 });
  const mMetal = materialPBR('Metal046B', { metal: 1, rugosidade: 0.7 });
  const mTapete = materialPBR('Carpet015', { cor: 0x8a5a48 }, 'sala');
  const mToalha = materialPBR('Fabric061', { cor: 0x7d93a8 }, 'toalha');
  const mCortina = materialPBR('Fabric063', { cor: 0xc9d2d6 }, 'box');
  mCortina.side = THREE.DoubleSide;
  const mConcreto = materialPBR('Ground048', { cor: 0x8a8580, normal: 0.6 }, 'varanda');
  const mLouca = new THREE.MeshPhysicalMaterial({ color: 0xf1eee7, roughness: 0.14, clearcoat: 0.7, clearcoatRoughness: 0.08 });
  const mAgua = new THREE.MeshStandardMaterial({ color: 0x1d2a2e, roughness: 0.04, metalness: 0.1, envMapIntensity: 1.6 });
  const mEspelho = new THREE.MeshStandardMaterial({ color: 0xc8ccd0, roughness: 0.03, metalness: 1, envMapIntensity: 1.4 });

  const caixa = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, ladr = 1, pai: THREE.Object3D = grupo): THREE.Mesh => {
    const m = new THREE.Mesh(caixaUV(w, h, d, ladr), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    pai.add(m);
    return m;
  };
  const colidir = (x0: number, z0: number, x1: number, z1: number, y1 = H): THREE.Box3 => {
    const b = new THREE.Box3(new THREE.Vector3(Math.min(x0, x1), 0, Math.min(z0, z1)), new THREE.Vector3(Math.max(x0, x1), y1, Math.max(z0, z1)));
    mundo.caixas.push(b);
    return b;
  };

  // ---------- paredes internas (caixas de reboco, com vãos) ----------
  type Eixo = 'x' | 'z';
  const parede = (eixo: Eixo, fixo: number, a0: number, a1: number, furos: Ret[], mat: THREE.Material): void => {
    for (const r of recortar(a0, a1, 0, H, furos)) {
      const comp = r.a1 - r.a0, alt = r.b1 - r.b0, meio = (r.a0 + r.a1) / 2, y = (r.b0 + r.b1) / 2;
      const m = eixo === 'x' ? caixa(comp, alt, ESP, mat, meio, y, fixo, LADR) : caixa(ESP, alt, comp, mat, fixo, y, meio, LADR);
      bloqueadores.push(m);
      if (eixo === 'x') colidir(r.a0, fixo - ESP / 2, r.a1, fixo + ESP / 2, r.b1).min.y = r.b0;
      else colidir(fixo - ESP / 2, r.a0, fixo + ESP / 2, r.a1, r.b1).min.y = r.b0;
    }
  };
  const { corredor: C, banheiro: B, sala: S, portaBanheiro: PB, arco: AR, portaFrente: PF, portaFundos: PU, janelaSala: JS } = CASA;
  // norte (sala + corredor + banheiro), com a porta dos fundos
  parede('x', -4.67, -7.14, 0.44, [{ a0: PU.x0, a1: PU.x1, b0: 0, b1: PU.altura }], mParede);
  // sul (sala + corredor), com a porta da frente e a janela da sala
  parede('x', 1.87, -7.14, -2.24, [{ a0: PF.x0, a1: PF.x1, b0: 0, b1: PF.altura }, { a0: JS.x0, a1: JS.x1, b0: JS.y0, b1: JS.y1 }], mParedeSala);
  // oeste da sala
  parede('z', -7.07, -4.6, 1.8, [], mParedeSala);
  // sala | corredor (arco)
  parede('z', -3.37, -4.6, 1.8, [{ a0: AR.z0, a1: AR.z1, b0: 0, b1: AR.altura }], mParede);
  // corredor | banheiro (porta)
  parede('z', -2.17, -4.6, -1.94, [{ a0: PB.z0, a1: PB.z1, b0: 0, b1: PB.altura }], mParede);
  // leste do banheiro
  parede('z', 0.37, -4.6, -1.94, [], mParede);
  // colisão das paredes do quarto (montadas em quarto.ts)
  colidir(-2.24, -1.94, 2.24, -1.8);
  colidir(2.1, -1.8, 2.24, 1.8);
  colidir(-2.24, 1.8, 2.24, 1.94);
  colidir(-2.24, -1.8, -2.1, PORTA.z0);
  colidir(-2.24, PORTA.z1, -2.1, 1.8);

  // ---------- pisos, tetos, lajes ----------
  const plano = (x0: number, x1: number, z0: number, z1: number, y: number, mat: THREE.Material, ladr: number, teto = false): THREE.Mesh => {
    const g = escalarUV(new THREE.PlaneGeometry(x1 - x0, z1 - z0), (x1 - x0) / ladr, (z1 - z0) / ladr);
    const m = new THREE.Mesh(g, mat);
    m.rotation.x = teto ? Math.PI / 2 : -Math.PI / 2;
    m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    m.receiveShadow = true;
    grupo.add(m);
    if (!teto) bloqueadores.push(m);
    return m;
  };
  plano(-7.14, -2.1, -4.74, 1.94, 0, mChao, 1.6);
  plano(-2.1, 0.44, -4.74, -1.94, 0.001, mPiso, 0.9);
  plano(-7.0, -2.24, -4.6, 1.8, H, mTeto, 2.2, true);
  plano(-2.1, 0.3, -4.6, -1.94, H, mTeto, 2.2, true);
  caixa(4.9, 0.12, 6.68, mTeto, (-7.14 - 2.24) / 2, H + 0.061, (-4.74 + 1.94) / 2);
  caixa(2.68, 0.12, 2.8, mTeto, (-2.24 + 0.44) / 2, H + 0.061, (-4.74 - 1.94) / 2);

  // rodapés
  const rh = 0.09, re = 0.014;
  for (const [x0, x1, z, lado] of [[S.x0, S.x1, S.z0, 1], [S.x0, PF.x0, S.z1, -1], [PF.x1, S.x1, S.z1, -1], [C.x0, C.x1, C.z0, 1], [C.x0, C.x1, C.z1, -1]] as const) {
    if (x1 - x0 < 0.05) continue;
    caixa(x1 - x0, rh, re, mMadeiraPintada, (x0 + x1) / 2, rh / 2, z + (lado * re) / 2);
  }
  for (const [z0, z1, x, lado] of [[S.z0, S.z1, S.x0, 1], [S.z0, AR.z0, S.x1, -1], [AR.z1, S.z1, S.x1, -1], [C.z0, AR.z0, C.x0, 1], [AR.z1, C.z1, C.x0, 1],
    [C.z0, PB.z0, C.x1, -1], [PB.z1, -1.94, C.x1, -1], [-1.94, PORTA.z0, C.x1, -1], [PORTA.z1, C.z1, C.x1, -1]] as const) {
    caixa(re, rh, z1 - z0, mMadeiraPintada, x + (lado * re) / 2, rh / 2, (z0 + z1) / 2);
  }

  // ---------- azulejos do banheiro (meia parede) ----------
  const hAz = 1.45;
  const azulejo = (eixo: Eixo, fixo: number, a0: number, a1: number, furos: Ret[]): void => {
    for (const r of recortar(a0, a1, 0, hAz, furos)) {
      const comp = r.a1 - r.a0, alt = r.b1 - r.b0;
      const g = escalarUV(new THREE.PlaneGeometry(comp, alt), comp / 0.6, alt / 0.6, r.a0 / 0.6, r.b0 / 0.6);
      const m = new THREE.Mesh(g, mAzulejo);
      m.receiveShadow = true;
      if (eixo === 'x') { m.position.set((r.a0 + r.a1) / 2, (r.b0 + r.b1) / 2, fixo); m.rotation.y = fixo < -3 ? 0 : Math.PI; }
      else { m.position.set(fixo, (r.b0 + r.b1) / 2, (r.a0 + r.a1) / 2); m.rotation.y = fixo < 0 ? Math.PI / 2 : -Math.PI / 2; }
      grupo.add(m);
    }
    // friso por cima
    if (eixo === 'x') caixa(a1 - a0, 0.03, 0.02, mLouca, (a0 + a1) / 2, hAz + 0.015, fixo + (fixo < -3 ? 0.01 : -0.01));
  };
  azulejo('x', B.z0 + 0.003, B.x0, B.x1, []);
  azulejo('x', B.z1 - 0.003, B.x0, B.x1, []);
  azulejo('z', B.x0 + 0.003, B.z0, B.z1, [{ a0: PB.z0, a1: PB.z1, b0: 0, b1: 3 }]);
  azulejo('z', B.x1 - 0.003, B.z0, B.z1, []);

  // ---------- fachada (tábuas por fora) ----------
  const pele = (normal: 'px' | 'nx' | 'pz' | 'nz', fixo: number, a0: number, a1: number, b0: number, b1: number, furos: Ret[]): void => {
    // u cresce para a direita de quem olha a parede de fora
    const conv = (v: number): number => (normal === 'pz' ? v : normal === 'nz' ? -v : normal === 'px' ? -v : v);
    const ua0 = Math.min(conv(a0), conv(a1)), ua1 = Math.max(conv(a0), conv(a1));
    const fu = furos.map((f) => ({ a0: Math.min(conv(f.a0), conv(f.a1)), a1: Math.max(conv(f.a0), conv(f.a1)), b0: f.b0, b1: f.b1 }));
    const rot = normal === 'pz' ? 0 : normal === 'nz' ? Math.PI : normal === 'px' ? Math.PI / 2 : -Math.PI / 2;
    for (const r of recortar(ua0, ua1, b0, b1, fu)) {
      const w = r.a1 - r.a0, h = r.b1 - r.b0, t = 1.6;
      const g = escalarUV(new THREE.PlaneGeometry(w, h), w / t, h / t, r.a0 / t, r.b0 / t);
      const m = new THREE.Mesh(g, mFachada);
      const u = (r.a0 + r.a1) / 2, v = (r.b0 + r.b1) / 2;
      const mundoA = normal === 'pz' ? u : normal === 'nz' ? -u : normal === 'px' ? -u : u;
      if (normal === 'pz' || normal === 'nz') m.position.set(mundoA, v, fixo); else m.position.set(fixo, v, mundoA);
      m.rotation.y = rot;
      m.castShadow = true;
      m.receiveShadow = true;
      grupo.add(m);
    }
  };
  const TOPO = H + 0.12;
  const TOPOP = TOPO + 0.1; // a tábua entra um pouco no telhado (sem fresta)
  pele('pz', 1.945, -7.16, 2.26, -0.05, TOPOP, [
    { a0: PF.x0, a1: PF.x1, b0: -1, b1: PF.altura }, { a0: JS.x0, a1: JS.x1, b0: JS.y0, b1: JS.y1 }, { a0: JANELA.x0, a1: JANELA.x1, b0: JANELA.y0, b1: JANELA.y1 },
  ]);
  pele('px', 2.245, -1.96, 1.96, -0.05, TOPO, []);
  pele('nz', -1.945, 0.44, 2.26, -0.05, TOPOP, []);
  pele('px', 0.445, -4.76, -1.94, -0.05, TOPO, []);
  pele('nz', -4.745, -7.16, 0.46, -0.05, TOPOP, [{ a0: PU.x0, a1: PU.x1, b0: -1, b1: PU.altura }]);
  pele('nx', -7.145, -4.76, 1.96, -0.05, TOPO, []);
  // cantoneiras
  for (const [x, z] of [[-7.16, 1.96], [2.26, 1.96], [-7.16, -4.76], [0.46, -4.76], [2.26, -1.96]] as const) caixa(0.09, TOPO + 0.05, 0.09, mMadeira, x, TOPO / 2 - 0.02, z);

  // ---------- telhado de duas águas ----------
  const cumeeira = -1.4, beiralS = 2.25, beiralN = -5.05, yBeiral = TOPO - 0.06, subida = 1.5;
  const corrida = beiralS - cumeeira;
  const ang = Math.atan2(subida, corrida), compT = Math.hypot(corrida, subida) + 0.06;
  const xT0 = -7.45, xT1 = 2.55;
  const aguaS = caixa(xT1 - xT0, 0.07, compT, mTelha, (xT0 + xT1) / 2, yBeiral + subida / 2, (beiralS + cumeeira) / 2, 1);
  aguaS.rotation.x = ang;
  const aguaN = caixa(xT1 - xT0, 0.07, compT, mTelha, (xT0 + xT1) / 2, yBeiral + subida / 2, (beiralN + cumeeira) / 2, 1);
  aguaN.rotation.x = -ang;
  caixa(xT1 - xT0, 0.12, 0.16, mMadeira, (xT0 + xT1) / 2, yBeiral + subida + 0.03, cumeeira);
  // oitões (triângulos de tábua)
  for (const [x, rot] of [[-7.15, -Math.PI / 2], [2.25, Math.PI / 2]] as const) {
    const sh = new THREE.Shape();
    const yb = TOPO - 0.01, zS = 1.96, zN = -4.76;
    const yS = yBeiral + (beiralS - zS) * Math.tan(ang), yN = yBeiral + (zN - beiralN) * Math.tan(ang);
    // u = posição ao longo da parede vista de fora
    const u = (z: number): number => (rot > 0 ? -z : z);
    sh.moveTo(u(zN), yb); sh.lineTo(u(zS), yb); sh.lineTo(u(zS), yS); sh.lineTo(u(cumeeira), yBeiral + subida); sh.lineTo(u(zN), yN); sh.closePath();
    const g = new THREE.ShapeGeometry(sh);
    escalarUV(g, 1 / 1.6, 1 / 1.6);
    const m = new THREE.Mesh(g, mFachada);
    m.position.set(x, 0, 0);
    m.rotation.y = rot;
    m.castShadow = true;
    grupo.add(m);
  }
  // esteios do canto coberto (atrás do banheiro)
  caixa(0.12, yBeiral + 0.5, 0.12, mMadeira, 2.4, (yBeiral + 0.5) / 2, -4.9);
  colidir(2.34, -4.96, 2.46, -4.84);

  // ---------- portas ----------
  const folhaPorta = (larg: number, alt: number, mat: THREE.Material, matFora: THREE.Material | null, olhoMagico = false, foraEmMaisX = false): THREE.Group => {
    // folha estendida para -Z a partir da dobradiça (x = espessura); matFora vai no lado de fora
    const g = new THREE.Group();
    const f = new THREE.Mesh(caixaUV(0.045, alt, larg, 1.2), matFora ? (foraEmMaisX ? [matFora, mat, mat, mat, mat, mat] : [mat, matFora, mat, mat, mat, mat]) : mat);
    f.position.set(0, alt / 2, -larg / 2);
    g.add(f);
    for (const lado of [1, -1]) {
      const ladoFora = foraEmMaisX ? 1 : -1;
      const matL = !matFora || lado !== ladoFora ? mat : matFora;
      for (const [y, hh] of [[alt * 0.27, alt * 0.34], [alt * 0.71, alt * 0.38]] as const) {
        const p = new THREE.Mesh(caixaUV(0.012, hh, larg - 0.22, 1.2), matL);
        p.position.set(lado * 0.026, y, -larg / 2);
        g.add(p);
      }
      const mac = new THREE.Mesh(new THREE.SphereGeometry(0.027, 16, 12), mMetal);
      mac.position.set(lado * 0.075, 1.0, -larg + 0.075);
      const esp = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 16), mMetal);
      esp.rotation.z = Math.PI / 2;
      esp.position.set(lado * 0.028, 1.0, -larg + 0.075);
      const has = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 8), mMetal);
      has.rotation.z = Math.PI / 2;
      has.position.set(lado * 0.05, 1.0, -larg + 0.075);
      g.add(mac, esp, has);
    }
    if (olhoMagico) {
      const o = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 12), mMetal);
      o.rotation.z = Math.PI / 2;
      o.position.set(0, 1.55, -larg / 2);
      g.add(o);
    }
    sombras(g);
    return g;
  };
  const guarnicao = (eixo: Eixo, fixo: number, a0: number, a1: number, alt: number, mat: THREE.Material): void => {
    for (const lado of [1, -1]) {
      const off = fixo + lado * (ESP / 2 + 0.008);
      if (eixo === 'x') {
        caixa(0.07, alt + 0.07, 0.016, mat, a0 - 0.035, (alt + 0.07) / 2, off);
        caixa(0.07, alt + 0.07, 0.016, mat, a1 + 0.035, (alt + 0.07) / 2, off);
        caixa(a1 - a0 + 0.14, 0.07, 0.016, mat, (a0 + a1) / 2, alt + 0.035, off);
      } else {
        caixa(0.016, alt + 0.07, 0.07, mat, off, (alt + 0.07) / 2, a0 - 0.035);
        caixa(0.016, alt + 0.07, 0.07, mat, off, (alt + 0.07) / 2, a1 + 0.035);
        caixa(0.016, 0.07, a1 - a0 + 0.14, mat, off, alt + 0.035, (a0 + a1) / 2);
      }
    }
    // requadro dentro do vão
    if (eixo === 'x') {
      caixa(0.02, alt, ESP, mat, a0 + 0.01, alt / 2, fixo);
      caixa(0.02, alt, ESP, mat, a1 - 0.01, alt / 2, fixo);
      caixa(a1 - a0, 0.02, ESP, mat, (a0 + a1) / 2, alt - 0.01, fixo);
    } else {
      caixa(ESP, alt, 0.02, mat, fixo, alt / 2, a0 + 0.01);
      caixa(ESP, alt, 0.02, mat, fixo, alt / 2, a1 - 0.01);
      caixa(ESP, 0.02, a1 - a0, mat, fixo, alt - 0.01, (a0 + a1) / 2);
    }
  };

  const nova = (nome: string, pivoPos: THREE.Vector3, folha: THREE.Group, angBase: number, angAberta: number, fechada: THREE.Box3, centro: THREE.Vector3): Porta => {
    const pivo = new THREE.Group();
    pivo.position.copy(pivoPos);
    pivo.add(folha);
    grupo.add(pivo);
    const p = new Porta(nome, pivo, folha, angBase, angAberta, fechada, centro);
    mundo.caixas.push(p.colisor);
    return p;
  };
  // quarto (a folha já existe em quarto.ts)
  const pQuarto = new Porta('quarto', quarto.porta, quarto.porta, 0, -1.5,
    new THREE.Box3(new THREE.Vector3(-2.19, 0, PORTA.z0), new THREE.Vector3(-2.07, PORTA.altura, PORTA.z1)), new THREE.Vector3(-2.17, 1, (PORTA.z0 + PORTA.z1) / 2));
  mundo.caixas.push(pQuarto.colisor);
  // banheiro
  guarnicao('z', -2.17, PB.z0, PB.z1, PB.altura, mMadeiraPintada);
  const pBanheiro = nova('banheiro', new THREE.Vector3(-2.17, 0, PB.z1 - 0.01), folhaPorta(PB.z1 - PB.z0 - 0.02, PB.altura - 0.02, mMadeiraPintada, null), 0, -1.45,
    new THREE.Box3(new THREE.Vector3(-2.2, 0, PB.z0), new THREE.Vector3(-2.14, PB.altura, PB.z1)), new THREE.Vector3(-2.17, 1, (PB.z0 + PB.z1) / 2));
  // frente (dobradiça no lado leste, abre para dentro da sala)
  guarnicao('x', 1.87, PF.x0, PF.x1, PF.altura, mMadeiraPintada);
  const pFrente = nova('frente', new THREE.Vector3(PF.x1 - 0.01, 0, 1.87), folhaPorta(PF.x1 - PF.x0 - 0.02, PF.altura - 0.02, mMadeiraPintada, mPortaFora, true), Math.PI / 2, -1.45,
    new THREE.Box3(new THREE.Vector3(PF.x0, 0, 1.83), new THREE.Vector3(PF.x1, PF.altura, 1.91)), new THREE.Vector3((PF.x0 + PF.x1) / 2, 1, 1.87));
  // fundos (dobradiça no lado leste, abre para dentro do corredor)
  guarnicao('x', -4.67, PU.x0, PU.x1, PU.altura, mMadeiraPintada);
  const pFundos = nova('fundos', new THREE.Vector3(PU.x1 - 0.01, 0, -4.67), folhaPorta(PU.x1 - PU.x0 - 0.02, PU.altura - 0.02, mMadeiraPintada, mPortaFora, false, true), Math.PI / 2, 1.45,
    new THREE.Box3(new THREE.Vector3(PU.x0, 0, -4.71), new THREE.Vector3(PU.x1, PU.altura, -4.63)), new THREE.Vector3((PU.x0 + PU.x1) / 2, 1, -4.67));
  // arco da sala: só o requadro
  guarnicao('z', -3.37, AR.z0, AR.z1, AR.altura, mMadeiraPintada);

  const portas = { quarto: pQuarto, banheiro: pBanheiro, frente: pFrente, fundos: pFundos };
  for (const p of Object.values(portas)) {
    interacoes.adicionar({
      alvo: p.folha, nome: 'porta_' + p.nome, alcance: 1.9,
      dica: () => (p.trancada ? 'Trancada' : p.alvo > 0.5 ? 'Fechar a porta' : p.nome === 'frente' ? 'Abrir a porta da frente' : 'Abrir a porta'),
      acao: () => p.usar(),
    });
  }

  // ---------- janela da sala ----------
  {
    const zj = 1.94 + 0.005, jw = JS.x1 - JS.x0, jh = JS.y1 - JS.y0, jcx = (JS.x0 + JS.x1) / 2, jcy = (JS.y0 + JS.y1) / 2, f = 0.06;
    caixa(jw, f, 0.08, mMadeiraPintada, jcx, JS.y1 - f / 2, zj);
    caixa(jw, f, 0.08, mMadeiraPintada, jcx, JS.y0 + f / 2, zj);
    caixa(f, jh, 0.08, mMadeiraPintada, JS.x0 + f / 2, jcy, zj);
    caixa(f, jh, 0.08, mMadeiraPintada, JS.x1 - f / 2, jcy, zj);
    caixa(0.04, jh, 0.05, mMadeiraPintada, jcx, jcy, zj);
    caixa(jw + 0.14, 0.035, 0.12, mMadeiraPintada, jcx, JS.y0 - 0.012, 1.77);
    const vidro = new THREE.Mesh(new THREE.PlaneGeometry(jw - 0.05, jh - 0.05), new THREE.MeshStandardMaterial({
      color: 0x11161b, roughness: 0.05, transparent: true, opacity: 0.18, envMapIntensity: 2, depthWrite: false,
    }));
    vidro.position.set(jcx, jcy, zj + 0.01);
    grupo.add(vidro);
    // cortina meio fechada
    const ch = JS.y1 + 0.1;
    const cort = new THREE.Mesh(new THREE.PlaneGeometry(0.55, ch, 24, 1), mCortina);
    const pos = cort.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 34) * 0.025);
    cort.geometry.computeVertexNormals();
    cort.position.set(JS.x0 + 0.12, ch / 2 + 0.02, 1.7);
    sombras(cort);
    grupo.add(cort);
  }

  // ---------- modelos ----------
  const nomes = MODELOS_CASA;
  const glbs = await Promise.all(nomes.map((n) => carregarGLB(`modelos/${n}.glb`).catch(() => null)));
  const modelo = (nome: string, larguraAlvo: number | null, x: number, z: number, rotY: number, y = 0, eixo: 'h' | 'y' = 'h'): THREE.Group | null => {
    const g = glbs[nomes.indexOf(nome)];
    if (!g) return null;
    const cena = g.scene.clone(true);
    const { grupo: emb, tam } = embrulhar(cena);
    if (larguraAlvo) {
      const base = eixo === 'h' ? Math.max(tam.x, tam.z) : tam.y;
      const s = larguraAlvo / base;
      cena.scale.multiplyScalar(s);
      cena.position.multiplyScalar(s);
    }
    emb.position.set(x, y, z);
    emb.rotation.y = rotY;
    sombras(emb);
    grupo.add(emb);
    return emb;
  };
  const caixaDe = (o: THREE.Object3D | null, folga = 0): void => {
    if (!o) return;
    o.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(o);
    colidir(b.min.x - folga, b.min.z - folga, b.max.x + folga, b.max.z + folga, b.max.y);
  };

  // sala: TV velha no rack, sofá de frente, mesinha, poltrona no canto, estante
  caixa(1.1, 0.5, 0.45, mMadeira, S.x0 + 0.26, 0.25, -2.2);
  colidir(S.x0, -2.75, S.x0 + 0.5, -1.65, 0.5);
  const tv = modelo('television_02', 0.55, S.x0 + 0.3, -2.2, Math.PI / 2, 0.5);
  const sofa = modelo('sofa_03', 2.2, -4.36, -2.2, -Math.PI / 2);
  caixaDe(sofa, -0.04);
  const mesa = modelo('CoffeeTable_01', 1.1, -5.55, -2.2, Math.PI / 2);
  caixaDe(mesa, -0.02);
  modelo('ArmChair_01', 0.85, -5.95, -3.4, Math.PI / 4);
  colidir(-6.35, -3.8, -5.55, -3.0, 1.0);
  const estante = modelo('Shelf_01', null, -5.2, S.z0 + 0.15, 0);
  caixaDe(estante, 0);
  void tv;
  const tapete = new THREE.Mesh(escalarUV(new THREE.PlaneGeometry(2.4, 1.7), 2.4 / 1.2, 1.7 / 1.2), mTapete);
  tapete.rotation.x = -Math.PI / 2;
  tapete.position.set(-5.4, 0.004, -2.2);
  tapete.receiveShadow = true;
  grupo.add(tapete);
  // capacho na porta da frente
  caixa(0.8, 0.012, 0.5, materialPBR('Carpet015', { cor: 0x5a4a3a }, 'capacho'), (PF.x0 + PF.x1) / 2, 0.006, 1.4);

  // corredor: botas e vassoura perto dos fundos, quadro torto na parede
  modelo('rubber_boots', 0.6, -2.47, 1.52, -0.3);
  const vassoura = modelo('wooden_broom', null, -2.34, 0.85, -Math.PI / 2);
  if (vassoura) vassoura.rotation.z = -0.1;
  // cantinho no fim do corredor fechado com uma cortina grossa (despensa improvisada)
  {
    const mPano = materialPBR('Fabric063', { cor: 0x3d4a3a }, 'despensa');
    mPano.side = THREE.DoubleSide;
    const varao = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.74, 10), new THREE.MeshStandardMaterial({ color: 0x5b5650, metalness: 0.7, roughness: 0.4 }));
    varao.rotation.z = Math.PI / 2;
    varao.position.set(-2.94, 2.08, 1.08);
    grupo.add(varao);
    const despensa = pano(0.72, 2.02, 5.5, 0.045, mPano, 40);
    cortinaDeCorrer('canto', despensa, 0.72, new THREE.Vector3(-3.3, 1.04, 1.08), 0, 1, 'a cortina');
    // coisas guardadas atrás da cortina
    caixa(0.34, 0.3, 0.3, new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: 0.95 }), -3.1, 0.15, 1.62);
    colidir(-3.3, 1.06, -2.58, 1.8, 2.0);
  }
  const quadro = modelo('hanging_picture_frame_02', 0.45, C.x0 + 0.02, -2.4, Math.PI / 2, 1.35);
  if (quadro) quadro.rotation.z = 0.05;

  // ---------- banheiro ----------
  // vaso sanitário (feito aqui para a tampa abrir)
  const vasoG = new THREE.Group();
  const vx = -0.6, vz = B.z0 + 0.02;
  vasoG.position.set(vx, 0, vz);
  grupo.add(vasoG);
  const perfil = [[0.11, 0], [0.1, 0.06], [0.11, 0.16], [0.16, 0.3], [0.185, 0.38], [0.18, 0.405], [0.15, 0.4], [0.11, 0.31], [0.055, 0.2], [0.0, 0.19]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const mLoucaDupla = mLouca.clone();
  mLoucaDupla.side = THREE.DoubleSide;
  const bacia = new THREE.Mesh(new THREE.LatheGeometry(perfil, 36), mLoucaDupla);
  bacia.scale.set(1, 1, 1.28);
  bacia.position.z = 0.42;
  const agua = new THREE.Mesh(new THREE.CircleGeometry(0.085, 24), mAgua);
  agua.rotation.x = -Math.PI / 2;
  agua.scale.set(1, 1.25, 1);
  agua.position.set(0, 0.26, 0.42);
  const caixaAcopl = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.38, 0.17, 3, 0.03), mLouca);
  caixaAcopl.position.set(0, 0.6, 0.1);
  const tampaCx = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.035, 0.19, 3, 0.012), mLouca);
  tampaCx.position.set(0, 0.805, 0.1);
  const botao = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 16), mMetal);
  botao.position.set(0, 0.826, 0.1);
  const mAssento = new THREE.MeshPhysicalMaterial({ color: 0xebe7de, roughness: 0.3, clearcoat: 0.3 });
  const assento = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.021, 10, 32), mAssento);
  assento.rotation.x = Math.PI / 2;
  assento.scale.set(1, 1.28, 0.6);
  assento.position.set(0, 0.418, 0.43);
  const tampa = new THREE.Group();
  tampa.position.set(0, 0.43, 0.22);
  const tampaM = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.018, 32), mAssento);
  tampaM.scale.set(1, 1, 1.25);
  tampaM.position.set(0, 0.01, 0.215);
  tampa.add(tampaM);
  vasoG.add(bacia, agua, caixaAcopl, tampaCx, botao, assento, tampa);
  sombras(vasoG);
  colidir(vx - 0.24, vz, vx + 0.24, vz + 0.68, 0.8);
  const boca = new THREE.Vector3(vx, 0.45, vz + 0.42);
  modelo('plunger', null, vx + 0.38, vz + 0.18, 0.4);
  // pia com gabinete e espelho (parede leste)
  const px = B.x1 - 0.24, pz = -2.75;
  caixa(0.46, 0.8, 0.62, mMadeiraPintada, px, 0.4, pz);
  // tampo com o furo da cuba (moldura de quatro peças)
  {
    const cx0 = px - 0.26, cx1 = px + 0.24, cz0 = pz - 0.33, cz1 = pz + 0.33, hx0 = px - 0.04 - 0.17, hx1 = px - 0.04 + 0.17, hz0 = pz - 0.22, hz1 = pz + 0.22;
    caixa(hx0 - cx0, 0.04, cz1 - cz0, mLouca, (cx0 + hx0) / 2, 0.82, pz);
    caixa(cx1 - hx1, 0.04, cz1 - cz0, mLouca, (hx1 + cx1) / 2, 0.82, pz);
    caixa(hx1 - hx0, 0.04, hz0 - cz0, mLouca, (hx0 + hx1) / 2, 0.82, (cz0 + hz0) / 2);
    caixa(hx1 - hx0, 0.04, cz1 - hz1, mLouca, (hx0 + hx1) / 2, 0.82, (hz1 + cz1) / 2);
  }
  colidir(px - 0.26, pz - 0.33, B.x1, pz + 0.33, 0.85);
  const cuba = new THREE.Mesh(new THREE.LatheGeometry([[0.0, 0.7], [0.12, 0.72], [0.17, 0.78], [0.19, 0.835], [0.2, 0.842]].map(([r, y]) => new THREE.Vector2(r, y)), 32), mLoucaDupla);
  cuba.scale.set(0.85, 1, 1.1);
  cuba.castShadow = true;
  cuba.receiveShadow = true;
  cuba.position.set(px - 0.04, 0, pz);
  grupo.add(cuba);
  const torneira = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.16, 0), new THREE.Vector3(-0.13, 0.13, 0)), 12, 0.011, 8), mMetal);
  torneira.position.set(px + 0.16, 0.84, pz);
  grupo.add(torneira);
  for (const dz of [-0.08, 0.08]) caixa(0.03, 0.03, 0.03, mMetal, px + 0.16, 0.86, pz + dz);
  const espelho = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.72), mEspelho);
  espelho.position.set(B.x1 - 0.012, 1.55, pz);
  espelho.rotation.y = -Math.PI / 2;
  grupo.add(espelho);
  caixa(0.02, 0.78, 0.68, mMadeira, B.x1 - 0.008, 1.55, pz);
  const pato = modelo('rubber_duck_toy', 0.09, px - 0.12, pz + 0.27, -1.2, 0.84);
  // box do chuveiro (canto noroeste)
  const bx0 = B.x0, bz0 = B.z0;
  caixa(0.9, 0.06, 0.9, mLouca, bx0 + 0.45, 0.03, bz0 + 0.45);
  const cano = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.9, 8), mMetal);
  cano.position.set(bx0 + 0.45, 1.25, bz0 + 0.03);
  grupo.add(cano);
  const duchaG = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.05, 0.04, 20), mMetal);
  duchaG.position.set(bx0 + 0.45, 2.15, bz0 + 0.16);
  duchaG.rotation.x = 0.4;
  grupo.add(duchaG);
  const varao = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.9, 8), mMetal);
  varao.rotation.x = Math.PI / 2;
  varao.position.set(bx0 + 0.9, 2.0, bz0 + 0.45);
  grupo.add(varao);
  const cortinaBox = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.86, 40, 1), mCortina);
  {
    const pos = cortinaBox.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 30) * 0.03 + Math.sin(pos.getX(i) * 7) * 0.02);
    cortinaBox.geometry.computeVertexNormals();
  }
  sombras(cortinaBox);
  cortinaDeCorrer('box', cortinaBox, 0.86, new THREE.Vector3(bx0 + 0.9, 1.06, bz0 + 0.02), Math.PI / 2, -1, 'a cortina do box');
  colidir(bx0, bz0, bx0 + 0.92, bz0 + 0.92, 2.0);
  // toalha
  caixa(0.03, 0.62, 0.42, mToalha, B.x0 + 0.03, 1.1, -2.35);
  caixa(0.06, 0.02, 0.5, mMetal, B.x0 + 0.03, 1.42, -2.35);

  // ---------- luzes dos cômodos (lâmpada no bocal, interruptor na parede) ----------
  const luzes: LuzComodo[] = [];
  const bocalG = glbs[nomes.indexOf('pull_chain_light_socket')];
  const luzComodo = (nome: string, x: number, z: number, forca: number, ligada: boolean, interruptor: { x: number; y: number; z: number; ry: number }): LuzComodo => {
    let yLamp = H - 0.16;
    if (bocalG) {
      const c = bocalG.scene.clone(true);
      const { grupo: emb, tam } = embrulhar(c);
      const s = 0.16 / Math.max(0.01, tam.y);
      c.scale.multiplyScalar(s);
      c.position.multiplyScalar(s);
      emb.position.set(x, H - 0.16, z);
      grupo.add(emb);
      yLamp = H - 0.13;
    }
    const lampMat = new THREE.MeshBasicMaterial({ color: 0x222018 });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), lampMat);
    lamp.position.set(x, yLamp, z);
    grupo.add(lamp);
    const luz = new THREE.PointLight(0xffc48a, 0, 8.5, 2);
    luz.position.set(x, yLamp - 0.05, z);
    grupo.add(luz);
    const l: LuzComodo = { nome, luz, lampada: lampMat, ligada, forca, tremer: 0 };
    luzes.push(l);
    const placa = new THREE.Mesh(new RoundedBoxGeometry(0.075, 0.115, 0.012, 2, 0.004), new THREE.MeshStandardMaterial({ color: 0xd8d6d0, roughness: 0.6 }));
    placa.position.set(interruptor.x, interruptor.y, interruptor.z);
    placa.rotation.y = interruptor.ry;
    grupo.add(placa);
    interacoes.adicionar({
      alvo: placa, nome: 'interruptor_' + nome, alcance: 1.6,
      dica: () => (l.ligada ? `Apagar a luz (${nome})` : `Acender a luz (${nome})`),
      acao: () => { l.ligada = !l.ligada; window.dispatchEvent(new CustomEvent('interruptor', { detail: nome })); },
    });
    return l;
  };
  luzComodo('corredor', -2.77, -1.3, 2.4, false, { x: C.x1 - 0.006, y: 1.15, z: PORTA.z1 + 0.2, ry: -Math.PI / 2 });
  luzComodo('banheiro', -0.9, -3.27, 2.8, false, { x: B.x0 + 0.006, y: 1.15, z: PB.z1 + 0.2, ry: Math.PI / 2 });
  luzComodo('sala', -5.3, -1.2, 3.6, true, { x: S.x1 - 0.006, y: 1.15, z: AR.z1 + 0.25, ry: -Math.PI / 2 });

  // ---------- lado de fora: varanda, luz da porta, degrau dos fundos ----------
  caixa(1.7, 0.06, 1.1, mConcreto, (PF.x0 + PF.x1) / 2, 0.0, 1.94 + 0.55, 1.2);
  caixa(1.1, 0.06, 0.7, mConcreto, (PU.x0 + PU.x1) / 2, 0.0, -4.74 - 0.35, 1.2);
  const arandela = new THREE.Group();
  arandela.position.set(PF.x1 + 0.28, 2.15, 1.98);
  const baseA = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 16), mMetal);
  baseA.rotation.x = Math.PI / 2;
  const globo = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.1, 0.6) }));
  globo.position.z = 0.09;
  arandela.add(baseA, globo);
  grupo.add(arandela);
  // um pouco à frente do globo, para não estourar na parede
  const varanda = new THREE.PointLight(0xffb36b, 4.2, 8, 1.7);
  varanda.position.set(PF.x1 + 0.1, 2.0, 2.75);
  grupo.add(varanda);
  // lenha empilhada até a altura do peito no canto coberto, e o toco de rachar lenha
  modelo('tree_stump_01', 0.8, 1.95, -3.0, 0.7);
  colidir(1.65, -3.3, 2.25, -2.7, 0.5);
  {
    const mCasca = materialPBR('Bark014', { cor: 0x8a7a6a });
    const mCerne = materialPBR('Wood067', { cor: 0xc9a77a }, 'cerne');
    const geoTora = new THREE.CylinderGeometry(1, 1, 0.46, 9);
    const x0 = 0.5, x1 = 1.75, zc = -4.46;
    const toras: THREE.Matrix4[] = [];
    const rnd = (k: number): number => { const v = Math.sin(k * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    let y = 0, k = 0;
    for (let fila = 0; y < 1.22; fila++) {
      const r = 0.062 + rnd(fila) * 0.012;
      let x = x0 + r + (fila % 2) * r;
      while (x < x1 - r) {
        const rr = r * (0.82 + rnd(k) * 0.3);
        e.set(Math.PI / 2 + (rnd(k + 0.5) - 0.5) * 0.08, 0, (rnd(k + 0.7) - 0.5) * 0.08);
        q.setFromEuler(e);
        v.set(x, y + rr, zc + (rnd(k + 0.3) - 0.5) * 0.06);
        sc.set(rr, 1, rr);
        toras.push(m.compose(v, q, sc).clone());
        x += r * 2.02;
        k++;
      }
      y += r * 1.75;
    }
    const pilha = new THREE.InstancedMesh(geoTora, [mCasca, mCerne, mCerne], toras.length);
    toras.forEach((t, i) => pilha.setMatrixAt(i, t));
    pilha.castShadow = true;
    pilha.receiveShadow = true;
    grupo.add(pilha);
    // duas estacas seguram a pilha
    for (const xe of [x0 - 0.03, x1 + 0.03]) caixa(0.05, 1.35, 0.05, mMadeira, xe, 0.675, zc);
    colidir(x0 - 0.06, zc - 0.26, x1 + 0.06, zc + 0.26, 1.3);
  }

  // ---------- a luz da janela vista de longe (atravessa a neblina) ----------
  const texFarol = texturaCanvas(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,230,190,1)'); g.addColorStop(0.18, 'rgba(255,200,140,0.55)'); g.addColorStop(0.5, 'rgba(255,170,110,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  });
  const farol = new THREE.Sprite(new THREE.SpriteMaterial({ map: texFarol, color: 0xffd2a0, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  farol.position.set((JANELA.x0 + JANELA.x1) / 2, (JANELA.y0 + JANELA.y1) / 2, 2.15);
  farol.scale.setScalar(3.2);
  grupo.add(farol);

  // ---------- caixa de pizza (aparece na mesa do PC) ----------
  const caixaPizzaMesa = caixaPizza();
  caixaPizzaMesa.position.set(-1.08, 0.787, -1.2);
  caixaPizzaMesa.rotation.y = 0.25;
  caixaPizzaMesa.visible = false;
  grupo.add(caixaPizzaMesa);

  // ---------- esconderijos: dentro e atrás dos móveis (para quem se esconde na casa) ----------
  const cortinaPor = (n: string): Cortina => cortinas.find((c) => c.nome === n)!;
  const esconderijos: Esconderijo[] = [
    { nome: 'debaixo da mesa do PC', comodo: 'quarto', pos: new THREE.Vector3(-0.42, 0, -1.4), rumo: 0, pose: 'encolhido' },
    { nome: 'dentro do guarda-roupa', comodo: 'quarto', pos: new THREE.Vector3(-1.84, 0, -1.27), rumo: Math.PI / 2, pose: 'em_pe', guardaRoupa: true },
    { nome: 'atrás da porta do quarto', comodo: 'quarto', pos: new THREE.Vector3(-1.62, 0, 1.0), rumo: Math.PI, pose: 'em_pe', porta: 'quarto' },
    { nome: 'atrás da cortina do box', comodo: 'banheiro', pos: new THREE.Vector3(B.x0 + 0.46, 0, B.z0 + 0.44), rumo: Math.PI / 2, pose: 'em_pe', cortina: cortinaPor('box') },
    { nome: 'atrás da porta do banheiro', comodo: 'banheiro', pos: new THREE.Vector3(-1.79, 0, -2.36), rumo: Math.PI, pose: 'em_pe', porta: 'banheiro' },
    { nome: 'atrás do sofá', comodo: 'sala', pos: new THREE.Vector3(-3.73, 0, -2.25), rumo: Math.PI, pose: 'agachado' },
    { nome: 'atrás da poltrona', comodo: 'sala', pos: new THREE.Vector3(-6.55, 0, -4.12), rumo: Math.PI / 4, pose: 'agachado' },
    { nome: 'atrás da cortina no fim do corredor', comodo: 'corredor', pos: new THREE.Vector3(-2.94, 0, 1.56), rumo: Math.PI, pose: 'em_pe', cortina: cortinaPor('canto') },
    { nome: 'lá fora, atrás da lenha', comodo: 'fora', pos: new THREE.Vector3(1.12, 0, -3.92), rumo: Math.PI, pose: 'agachado' },
  ];

  void pato;
  grupo.updateMatrixWorld(true);
  return {
    grupo, portas, luzes, varanda, farol, farolForca: 0, vaso: { tampa, abertura: 0, boca }, caixaPizzaMesa, esconderijos, cortinas,
  };
}

// caixa de pizza de papelão com a tampa impressa
export function caixaPizza(): THREE.Group {
  const g = new THREE.Group();
  const lado = texturaCanvas(256, 256, (c) => {
    c.fillStyle = '#c9a77c'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 300; i++) { c.fillStyle = `rgba(90,60,30,${Math.random() * 0.06})`; c.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  });
  const tampa = texturaCanvas(512, 512, (c) => {
    c.fillStyle = '#d2b089'; c.fillRect(0, 0, 512, 512);
    c.strokeStyle = '#8b1d17'; c.lineWidth = 10; c.beginPath(); c.arc(256, 230, 120, 0, Math.PI * 2); c.stroke();
    c.fillStyle = '#8b1d17'; c.font = 'bold 72px Arial'; c.textAlign = 'center'; c.fillText('PIZZA', 256, 255);
    c.font = 'bold 34px Arial'; c.fillText('QUENTINHA', 256, 300);
    c.font = '26px Arial'; c.fillStyle = '#5b2a1a'; c.fillText('entrega até de madrugada', 256, 420);
    c.fillStyle = 'rgba(80,40,10,0.18)'; c.beginPath(); c.arc(380, 140, 40, 0, Math.PI * 2); c.fill();
  });
  const mLado = new THREE.MeshStandardMaterial({ map: lado, roughness: 0.95 });
  const mTampa = new THREE.MeshStandardMaterial({ map: tampa, roughness: 0.9 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.045, 0.36), [mLado, mLado, mTampa, mLado, mLado, mLado]);
  m.position.y = 0.0225;
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return g;
}

// atualiza portas, luzes dos cômodos e o farol
export function animarCasa(c: Casa, dt: number, tempo: number, reduzirFlashes: boolean, jogadorFora: boolean): void {
  for (const p of Object.values(c.portas)) p.atualizar(dt);
  for (const ct of c.cortinas) ct.atualizar(dt);
  for (const l of c.luzes) {
    let f = l.ligada ? 1 : 0;
    if (l.tremer > 0 && l.ligada) {
      l.tremer = Math.max(0, l.tremer - dt);
      const n = Math.sin(tempo * 41) * Math.sin(tempo * 11.7);
      f *= reduzirFlashes ? 0.8 + 0.1 * n : n > 0.05 ? 1 : 0.1;
    }
    l.luz.intensity = l.forca * f;
    l.lampada.color.setRGB(0.13 + 1.6 * f, 0.12 + 1.3 * f, 0.1 + 0.9 * f);
  }
  const alvo = jogadorFora ? 0.35 + c.farolForca * 0.65 : 0;
  const m = c.farol.material as THREE.SpriteMaterial;
  m.opacity += (alvo - m.opacity) * Math.min(1, dt * 2);
  c.farol.visible = m.opacity > 0.01;
  c.farol.scale.setScalar(3.2 + c.farolForca * 2.5 + Math.sin(tempo * 1.7) * 0.15);
  // tampa do vaso
  c.vaso.tampa.rotation.x = -1.75 * suave(0, 1, c.vaso.abertura);
}
