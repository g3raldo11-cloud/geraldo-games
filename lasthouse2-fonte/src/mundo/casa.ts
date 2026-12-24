import * as THREE from 'three';
import { SALA, PORTA, JANELA, MESA_X } from '../config';
import { alvo } from './alvos';
import { CAMADA_CASA, type Cenario } from './cenario';
import { texturaCanvas } from './recursos';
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
export interface LuzComodo { nome: 'corredor' | 'banheiro' | 'sala'; ligada: boolean; tremer: number; f: number }
// a TV da sala: às vezes liga sozinha, só no chiado
export interface Tv { ligada: boolean; f: number; cor: THREE.Color; malha: THREE.Mesh; pos: THREE.Vector3 }

// lugar onde alguém se esconde: pose do corpo, para onde está virado e em que cômodo fica
export type PoseEscondido = 'em_pe' | 'agachado' | 'encolhido';
export type Comodo = 'quarto' | 'banheiro' | 'sala' | 'corredor' | 'fora';
// cortina que corre no varão (E abre e fecha): o pano junta do lado do pivô
export class Cortina {
  aberta = 0;
  alvo = 0;
  constructor(readonly nome: string, readonly pivo: THREE.Object3D, private eixo: 'x' | 'z') {}
  atualizar(dt: number): void {
    const d = this.alvo - this.aberta;
    this.aberta += Math.sign(d) * Math.min(Math.abs(d), dt * 2.5);
    this.pivo.scale[this.eixo] = 1 - this.aberta * 0.8;
  }
  fechar(): void { this.alvo = 0; this.aberta = 0; this.atualizar(0); }
}
// cortina / guardaRoupa: é preciso abrir para ver quem está escondido. porta: fica atrás dessa porta aberta.
export interface Esconderijo {
  nome: string; comodo: Comodo; pos: THREE.Vector3; rumo: number; pose: PoseEscondido;
  cortina?: Cortina; guardaRoupa?: boolean; porta?: 'banheiro' | 'quarto';
  sai?: [number, number]; // debaixo da mesa: quanto ele se arrasta para fora quando é achado
  lado?: number; // debaixo da mesa: para que lado o rosto fica virado (1 = esquerda dele, -1 = direita)
}

export interface Casa {
  portas: Record<'quarto' | 'banheiro' | 'frente' | 'fundos', Porta>;
  luzes: LuzComodo[];
  tv: Tv;
  varandaForca: number;
  varandaTremer: number;
  farol: THREE.Sprite;
  farolForca: number;
  vaso: { tampa: THREE.Object3D; abertura: number; boca: THREE.Vector3; alvo: THREE.Object3D };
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

export function montarCasa(cen: Cenario, quarto: Quarto, mundo: Mundo): Casa {
  const { interacoes, bloqueadores } = quarto;
  const peca = (n: string): THREE.Group => cen.moveis.get(n) ?? new THREE.Group();
  // ---------- paredes: onde se bate e o que tampa a mira ----------
  const colidir = (x0: number, z0: number, x1: number, z1: number, y0 = 0, y1 = H): void => {
    mundo.caixas.push(new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)));
    bloqueadores.push(alvo(x0, y0, z0, x1, y1, z1));
  };
  const M = ESP / 2, C = CASA;
  const paredeX = (z: number, a0: number, a1: number, furos: Ret[]): void => { for (const r of recortar(a0, a1, 0, H, furos)) colidir(r.a0, z - M, r.a1, z + M, r.b0, r.b1); };
  const paredeZ = (x: number, a0: number, a1: number, furos: Ret[]): void => { for (const r of recortar(a0, a1, 0, H, furos)) colidir(x - M, r.a0, x + M, r.a1, r.b0, r.b1); };
  const vao = (a0: number, a1: number, b1: number, b0 = 0): Ret => ({ a0, a1, b0, b1 });
  paredeX(-4.67, -7.14, 0.44, [vao(C.portaFundos.x0, C.portaFundos.x1, C.portaFundos.altura), vao(-6.6, -5.72, 2.02, 1.22), vao(-0.92, -0.28, 2.1, 1.66)]);
  paredeX(1.87, -7.14, 2.24, [vao(C.portaFrente.x0, C.portaFrente.x1, C.portaFrente.altura), vao(C.janelaSala.x0, C.janelaSala.x1, C.janelaSala.y1, C.janelaSala.y0), vao(JANELA.x0, JANELA.x1, JANELA.y1, JANELA.y0)]);
  paredeZ(-7.07, -4.6, 1.8, []);
  paredeZ(-3.37, -4.6, 1.8, [vao(C.arco.z0, C.arco.z1, C.arco.altura)]);
  paredeZ(-2.17, -4.6, 1.8, [vao(C.portaBanheiro.z0, C.portaBanheiro.z1, C.portaBanheiro.altura), vao(PORTA.z0, PORTA.z1, PORTA.altura)]);
  paredeZ(0.37, -4.6, -1.94, []);
  paredeX(-1.87, -2.1, 2.24, []);
  paredeZ(2.17, -1.8, 1.8, []);

  // ---------- portas ----------
  const porta = (nome: 'quarto' | 'banheiro' | 'frente' | 'fundos', largura: number, altura: number, base: number, abre: number, f: [number, number, number, number], centro: [number, number]): Porta => {
    const pivo = peca(`porta_${nome}`), folha = alvo(-0.045, 0.02, -largura, 0.045, altura, 0, pivo);
    const p = new Porta(nome, pivo, folha, base, abre, new THREE.Box3(new THREE.Vector3(f[0], 0, f[1]), new THREE.Vector3(f[2], altura, f[3])), new THREE.Vector3(centro[0], 1.0, centro[1]));
    mundo.caixas.push(p.colisor);
    interacoes.adicionar({
      alvo: folha, nome: 'porta_' + nome, alcance: 1.9,
      dica: () => (p.trancada ? 'Trancada' : p.alvo > 0.5 ? 'Fechar a porta' : nome === 'frente' ? 'Abrir a porta da frente' : 'Abrir a porta'), acao: () => p.usar(),
    });
    return p;
  };
  const portas = {
    quarto: porta('quarto', 0.85, PORTA.altura, 0, -1.5, [-2.19, PORTA.z0, -2.07, PORTA.z1], [-2.13, 0.1]),
    banheiro: porta('banheiro', 0.652, C.portaBanheiro.altura, 0, -1.45, [-2.2, C.portaBanheiro.z0, -2.14, C.portaBanheiro.z1], [-2.17, -3.2]),
    frente: porta('frente', 0.848, C.portaFrente.altura, Math.PI / 2, -1.45, [C.portaFrente.x0, 1.83, C.portaFrente.x1, 1.91], [-5.15, 1.87]),
    fundos: porta('fundos', 0.652, C.portaFundos.altura, Math.PI / 2, 1.45, [C.portaFundos.x0, -4.71, C.portaFundos.x1, -4.63], [-2.8, -4.67]),
  };

  // ---------- cortinas, interruptores, TV, vaso ----------
  const cortina = (nome: string, movel: string, eixo: 'x' | 'z', caixa: THREE.Mesh, oque: string): Cortina => {
    const c = new Cortina(nome, peca(movel), eixo);
    interacoes.adicionar({ alvo: caixa, nome: 'cortina_' + nome, alcance: 1.8, dica: () => (c.alvo > 0.5 ? `Fechar ${oque}` : `Abrir ${oque}`), acao: () => { c.alvo = c.alvo > 0.5 ? 0 : 1; } });
    return c;
  };
  const box = cortina('box', 'cortina_banheiro', 'z', alvo(-0.05, -1.92, 0, 0.05, 0, 0.9, peca('cortina_banheiro')), 'a cortina do box');
  const canto = cortina('canto', 'cortina_canto', 'x', alvo(0, -1.95, -0.05, 0.72, 0, 0.05, peca('cortina_canto')), 'a cortina');

  const luz = (nome: LuzComodo['nome'], ligada: boolean, x: number, z: number): LuzComodo => {
    const l: LuzComodo = { nome, ligada, tremer: 0, f: ligada ? 1 : 0 };
    interacoes.adicionar({
      alvo: alvo(x - 0.05, 1.06, z - 0.08, x + 0.05, 1.25, z + 0.08), nome: 'interruptor_' + nome, alcance: 1.6, dica: () => `${l.ligada ? 'Apagar' : 'Acender'} a luz (${nome})`,
      acao: () => { l.ligada = !l.ligada; window.dispatchEvent(new CustomEvent('interruptor', { detail: nome })); },
    });
    return l;
  };
  const luzes = [luz('corredor', false, -2.24, 0.75), luz('banheiro', false, -2.1, -2.65), luz('sala', true, -3.44, 0.24)];

  const chiado = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, f: { value: 0 } }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `uniform float t, f; varying vec2 u; float h( vec2 p ) { p = fract( p * vec2( 443.897, 441.423 ) ); p += dot( p, p.yx + 19.19 ); return fract( ( p.x + p.y ) * p.x ); }
      void main() { vec2 q = floor( u * vec2( 150.0, 118.0 ) ), c = u - 0.5; float n = h( q + floor( t * 24.0 ) * 7.31 ), faixa = 0.7 + 0.3 * smoothstep( 0.0, 0.12, abs( fract( u.y - t * 0.31 ) - 0.5 ) );
        float v = smoothstep( 0.56, 0.40, length( max( abs( c ) - 0.16, 0.0 ) * 1.5 ) + max( abs( c.x ), abs( c.y ) ) * 0.4 ); gl_FragColor = vec4( vec3( 0.62, 0.74, 0.95 ) * ( n * n * 1.15 * faixa + 0.03 ) * f * v, 1.0 ); }`, toneMapped: false,
  });
  const vidro = new THREE.Mesh(new THREE.PlaneGeometry(0.275, 0.268), chiado);
  vidro.position.set(-3.8765, 0.7615, 0.875);
  vidro.rotation.y = -Math.PI / 2;
  vidro.layers.enable(CAMADA_CASA);
  vidro.visible = false;
  cen.grupos.sala.add(vidro);
  const tv: Tv = { ligada: false, f: 0, cor: new THREE.Color(0.55, 0.64, 0.82), malha: vidro, pos: vidro.position };
  interacoes.adicionar({
    alvo: alvo(-3.92, 0.5, 0.62, -3.46, 0.99, 1.26), nome: 'tv', alcance: 1.9, dica: () => (tv.ligada ? 'Desligar a TV' : 'Ligar a TV'),
    acao: () => { tv.ligada = !tv.ligada; window.dispatchEvent(new CustomEvent('tv', { detail: tv.ligada })); },
  });

  const tampa = peca('tampa_vaso'), caixaPizzaMesa = peca('pizza');
  caixaPizzaMesa.position.set(MESA_X - 0.73, 0.787, -1.2);
  caixaPizzaMesa.rotation.y = 0.25;
  caixaPizzaMesa.visible = false;

  // a luz da janela do quarto, vista de longe na neblina
  const farol = new THREE.Sprite(new THREE.SpriteMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0, color: 0xffd2a0,
    map: texturaCanvas(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 2, 64, 64, 64); g.addColorStop(0, 'rgba(255,236,205,0.75)'); g.addColorStop(0.18, 'rgba(255,200,140,0.26)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }),
  }));
  farol.position.set((JANELA.x0 + JANELA.x1) / 2, (JANELA.y0 + JANELA.y1) / 2, 2.15);
  cen.raiz.add(farol);

  const em = (x: number, z: number): THREE.Vector3 => new THREE.Vector3(x, 0, z);
  const esconderijos: Esconderijo[] = [
    { nome: 'debaixo da mesa do PC', comodo: 'quarto', pos: em(-0.5, -1.27), rumo: -0.35, pose: 'encolhido', lado: -1, sai: [-0.12, 0.27] },
    { nome: 'dentro do guarda-roupa', comodo: 'quarto', pos: em(-1.8, -1.12), rumo: 0.8, pose: 'em_pe', guardaRoupa: true },
    { nome: 'atrás da porta do quarto', comodo: 'quarto', pos: em(-1.62, 1.0), rumo: Math.PI, pose: 'em_pe', porta: 'quarto' },
    { nome: 'atrás da cortina do box', comodo: 'banheiro', pos: em(-1.64, -4.16), rumo: Math.PI / 2, pose: 'em_pe', cortina: box },
    { nome: 'atrás da porta do banheiro', comodo: 'banheiro', pos: em(-1.76, -2.36), rumo: Math.PI, pose: 'em_pe', porta: 'banheiro' },
    { nome: 'atrás da cortina do corredor', comodo: 'corredor', pos: em(-2.94, 1.52), rumo: Math.PI, pose: 'em_pe', cortina: canto },
    { nome: 'debaixo da mesa da cozinha', comodo: 'sala', pos: em(-3.9, -2.83), rumo: 0, pose: 'encolhido', lado: -1, sai: [0, 0.42] },
    { nome: 'atrás da mureta da cozinha', comodo: 'sala', pos: em(-5.86, -2.46), rumo: Math.PI, pose: 'agachado' },
    { nome: 'atrás da lenha', comodo: 'fora', pos: em(1.12, -3.86), rumo: 0, pose: 'agachado' },
  ];
  return {
    portas, luzes, tv, varandaForca: 1, varandaTremer: 0, farol, farolForca: 0, caixaPizzaMesa, esconderijos, cortinas: [box, canto],
    vaso: { tampa, abertura: 0, boca: new THREE.Vector3(-0.6, 0.45, -4.16), alvo: alvo(-0.84, 0, -4.6, -0.36, 0.86, -3.88) },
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
  const tremida = (a: number, b: number): number => { const n = Math.sin(tempo * a) * Math.sin(tempo * b); return reduzirFlashes ? 0.8 + 0.1 * n : n > 0.05 ? 1 : 0.1; };
  for (const l of c.luzes) {
    let f = l.ligada ? 1 : 0;
    if (l.tremer > 0 && l.ligada) { l.tremer = Math.max(0, l.tremer - dt); f *= tremida(41, 11.7); }
    l.f = f;
  }
  c.varandaTremer = Math.max(0, c.varandaTremer - dt);
  c.varandaForca = c.varandaTremer > 0 ? tremida(37, 9.1) : 1;
  const u = (c.tv.malha.material as THREE.ShaderMaterial).uniforms;
  c.tv.f = c.tv.ligada ? (reduzirFlashes ? 0.8 : 0.74 + 0.2 * Math.sin(tempo * 23) * Math.sin(tempo * 7.3) + 0.06 * Math.sin(tempo * 61)) : 0;
  c.tv.malha.visible = c.tv.ligada;
  u.t.value = reduzirFlashes ? tempo * 0.3 : tempo;
  u.f.value = c.tv.f;
  const alvoF = jogadorFora ? 0.3 + c.farolForca * 0.7 : 0, m = c.farol.material as THREE.SpriteMaterial;
  m.opacity += (alvoF - m.opacity) * Math.min(1, dt * 2);
  c.farol.visible = m.opacity > 0.01;
  c.farol.scale.setScalar(2.6 + c.farolForca * 3 + Math.sin(tempo * 1.7) * 0.15);
  c.vaso.tampa.rotation.x = -1.75 * suave(0, 1, c.vaso.abertura);
}
