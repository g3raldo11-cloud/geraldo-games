import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { SALA, MESA_X, CADEIRA_POS, TELA, WEBCAM_POS, JANELA, PORTA } from '../config';
import { carregarGLB, materialPBR, caixaUV, escalarUV, sombras, embrulhar, texturaCanvas } from './recursos';
import { Interacoes } from './interacao';
import { montarFantasia } from './fantasia';

// O quarto do Pablo: paredes, janela, porta, móveis e objetos (modelos Poly Haven + peças feitas aqui).

export interface Ponteiros { hora: THREE.Object3D | null; minuto: THREE.Object3D | null; segundo: THREE.Object3D | null; q0: THREE.Quaternion[]; eixo: THREE.Vector3; }

export interface Quarto {
  grupo: THREE.Group;
  colisores: THREE.Box3[];
  interacoes: Interacoes;
  bloqueadores: THREE.Object3D[];
  tela: THREE.Mesh;
  cadeira: THREE.Group;
  assentoAltura: number;
  relogios: Ponteiros[];
  abajur: { grupo: THREE.Group; cupula: THREE.Mesh; lampada: THREE.Mesh; posLuz: THREE.Vector3; ligado: boolean };
  guardaRoupa: { portas: THREE.Object3D[]; aberto: number; alvoAberto: number; interior: THREE.Group };
  porta: THREE.Group;
  janelaVidro: THREE.Mesh;
  frascoRemedio: THREE.Object3D;
  ledWebcam: THREE.Mesh;
  ventilador: THREE.Object3D | null;
  pcLed: THREE.Mesh;
}

const BRANCO_TINTA = 0xd9d3c6;

function caixa(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, ladrilho = 1): THREE.Mesh {
  const m = new THREE.Mesh(caixaUV(w, h, d, ladrilho), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function caixaArred(w: number, h: number, d: number, r: number, mat: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// Pano com dobras (cortina, coberta)
function pano(w: number, h: number, dobras: number, amp: number, mat: THREE.Material, seg = 48): THREE.Mesh {
  const g = new THREE.PlaneGeometry(w, h, seg, 8);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const t = (x / w + 0.5) * dobras * Math.PI * 2;
    p.setZ(i, Math.sin(t) * amp * (0.85 + 0.15 * Math.sin(y * 3.1)) + Math.sin(t * 2.3 + 1.0) * amp * 0.25);
  }
  g.computeVertexNormals();
  escalarUV(g, w / 0.9, h / 0.9);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export async function montarQuarto(cena: THREE.Scene): Promise<Quarto> {
  const grupo = new THREE.Group();
  grupo.name = 'quarto';
  cena.add(grupo);
  const colisores: THREE.Box3[] = [];
  const interacoes = new Interacoes();
  const bloqueadores: THREE.Object3D[] = [];
  const W = SALA.x1 - SALA.x0;
  const D = SALA.z1 - SALA.z0;
  const H = SALA.altura;
  const esp = 0.14; // espessura das paredes

  // ---------- materiais ----------
  const mParede = materialPBR('PaintedPlaster011', { cor: 0xbdb6a4, normal: 0.6 });
  const mTeto = materialPBR('Plaster001', { cor: 0xd8d4cb, normal: 0.4 });
  const mChao = materialPBR('WoodFloor041', { cor: 0xb39a80, normal: 0.8 });
  const mMadeiraPintada = materialPBR('PaintedWood008A', { cor: BRANCO_TINTA, normal: 0.6 });
  const mMadeira = materialPBR('Wood067', { cor: 0x8a6f58, normal: 0.8 });
  const mCouro = materialPBR('Leather027', { cor: 0x2a2a2c, normal: 0.8 });
  const mCouroVermelho = materialPBR('Leather027', { cor: 0x6e1612, normal: 0.8 }, 'v');
  const mMetal = materialPBR('Metal046B', { metal: 1, rugosidade: 0.7 });
  const mPlastico = materialPBR('Plastic006', { cor: 0x1b1c1e, rugosidade: 0.9 });
  const mPlasticoClaro = materialPBR('Plastic006', { cor: 0xd8d6d0, rugosidade: 0.8 }, 'c');
  const mLencol = materialPBR('Fabric061', { cor: 0xcfcac0 });
  const mCoberta = materialPBR('Fabric080', { cor: 0xffffff });
  const mTravesseiro = materialPBR('Fabric032', { cor: 0xbdb8ae });
  const mCortina = materialPBR('Fabric063', { cor: 0x8c8574 });
  mCortina.side = THREE.DoubleSide;
  const mTapete = materialPBR('Carpet015', { cor: 0xffffff });
  const mCupula = materialPBR('Fabric062', { cor: 0xe8dcc4, sem: ['orm'] });
  mCupula.side = THREE.DoubleSide;
  const mPreto = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.55, metalness: 0.1 });
  const mBorracha = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.95 });

  // ---------- chão, teto ----------
  const gChao = escalarUV(new THREE.PlaneGeometry(W, D), W / 1.6, D / 1.6);
  const chao = new THREE.Mesh(gChao, mChao);
  chao.rotation.x = -Math.PI / 2;
  chao.position.set((SALA.x0 + SALA.x1) / 2, 0, 0);
  chao.receiveShadow = true;
  grupo.add(chao);
  bloqueadores.push(chao);
  const gTeto = escalarUV(new THREE.PlaneGeometry(W, D), W / 2.2, D / 2.2);
  const teto = new THREE.Mesh(gTeto, mTeto);
  teto.rotation.x = Math.PI / 2;
  teto.position.set(0, H, 0);
  teto.receiveShadow = true;
  grupo.add(teto);
  // laje (bloqueia o luar por cima)
  grupo.add(caixa(W + 2 * esp, 0.12, D + 2 * esp, mTeto, 0, H + 0.061, 0));

  // ---------- paredes ----------
  const ladr = 1.8;
  const paredes = new THREE.Group();
  grupo.add(paredes);
  // norte (atrás do PC) e leste (cama): inteiras
  paredes.add(caixa(W + 2 * esp, H, esp, mParede, 0, H / 2, SALA.z0 - esp / 2, ladr));
  paredes.add(caixa(esp, H, D, mParede, SALA.x1 + esp / 2, H / 2, 0, ladr));
  // sul com a janela
  const jx0 = JANELA.x0, jx1 = JANELA.x1, jy0 = JANELA.y0, jy1 = JANELA.y1;
  const zs = SALA.z1 + esp / 2;
  const esqW = jx0 - (SALA.x0 - esp);
  paredes.add(caixa(esqW, H, esp, mParede, SALA.x0 - esp + esqW / 2, H / 2, zs, ladr));
  const dirW = SALA.x1 + esp - jx1;
  paredes.add(caixa(dirW, H, esp, mParede, jx1 + dirW / 2, H / 2, zs, ladr));
  paredes.add(caixa(jx1 - jx0, jy0, esp, mParede, (jx0 + jx1) / 2, jy0 / 2, zs, ladr));
  paredes.add(caixa(jx1 - jx0, H - jy1, esp, mParede, (jx0 + jx1) / 2, (H + jy1) / 2, zs, ladr));
  // oeste com a porta
  const xo = SALA.x0 - esp / 2;
  const nW = PORTA.z0 - SALA.z0;
  paredes.add(caixa(esp, H, nW, mParede, xo, H / 2, SALA.z0 + nW / 2, ladr));
  const sW = SALA.z1 - PORTA.z1;
  paredes.add(caixa(esp, H, sW, mParede, xo, H / 2, PORTA.z1 + sW / 2, ladr));
  paredes.add(caixa(esp, H - PORTA.altura, PORTA.z1 - PORTA.z0, mParede, xo, (H + PORTA.altura) / 2, (PORTA.z0 + PORTA.z1) / 2, ladr));
  paredes.traverse((o) => bloqueadores.push(o));

  // rodapés
  const rh = 0.09, re = 0.014;
  grupo.add(caixa(W, rh, re, mMadeiraPintada, 0, rh / 2, SALA.z0 + re / 2));
  grupo.add(caixa(re, rh, D, mMadeiraPintada, SALA.x1 - re / 2, rh / 2, 0));
  grupo.add(caixa(jx0 - SALA.x0, rh, re, mMadeiraPintada, (SALA.x0 + jx0) / 2, rh / 2, SALA.z1 - re / 2));
  grupo.add(caixa(SALA.x1 - jx0, rh, re, mMadeiraPintada, (jx0 + SALA.x1) / 2, rh / 2, SALA.z1 - re / 2));
  grupo.add(caixa(re, rh, PORTA.z0 - SALA.z0, mMadeiraPintada, SALA.x0 + re / 2, rh / 2, (SALA.z0 + PORTA.z0) / 2));
  grupo.add(caixa(re, rh, SALA.z1 - PORTA.z1, mMadeiraPintada, SALA.x0 + re / 2, rh / 2, (PORTA.z1 + SALA.z1) / 2));

  // ---------- janela ----------
  const zj = SALA.z1 + 0.07;
  const jw = jx1 - jx0, jh = jy1 - jy0, jcx = (jx0 + jx1) / 2, jcy = (jy0 + jy1) / 2;
  const mMoldura = mMadeiraPintada;
  const janela = new THREE.Group();
  grupo.add(janela);
  const f = 0.065;
  janela.add(caixa(jw, f, 0.1, mMoldura, jcx, jy1 - f / 2, zj));
  janela.add(caixa(jw, f, 0.1, mMoldura, jcx, jy0 + f / 2, zj));
  janela.add(caixa(f, jh, 0.1, mMoldura, jx0 + f / 2, jcy, zj));
  janela.add(caixa(f, jh, 0.1, mMoldura, jx1 - f / 2, jcy, zj));
  janela.add(caixa(0.05, jh, 0.06, mMoldura, jcx, jcy, zj));
  janela.add(caixa(jw, 0.04, 0.05, mMoldura, jcx, jy0 + jh * 0.62, zj));
  // peitoril interno
  janela.add(caixa(jw + 0.16, 0.035, 0.12, mMoldura, jcx, jy0 - 0.012, SALA.z1 - 0.03));
  // contorno (requadro) da abertura na espessura da parede
  janela.add(caixa(jw, 0.02, esp, mParede, jcx, jy1 + 0.01 - 0.02, zs));
  const vidro = new THREE.Mesh(new THREE.PlaneGeometry(jw - 0.06, jh - 0.06), new THREE.MeshStandardMaterial({
    color: 0x11161b, roughness: 0.04, metalness: 0.0, transparent: true, opacity: 0.16, envMapIntensity: 2.2, depthWrite: false,
  }));
  vidro.position.set(jcx, jcy, zj + 0.01);
  vidro.rotation.y = Math.PI;
  vidro.name = 'vidro';
  janela.add(vidro);
  // cortinas
  const varao = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, jw + 0.6, 12), mMetal);
  varao.rotation.z = Math.PI / 2;
  varao.position.set(jcx, jy1 + 0.13, SALA.z1 - 0.09);
  grupo.add(varao);
  const ch = jy1 + 0.12 - 0.07;
  const c1 = pano(0.5, ch, 4.5, 0.035, mCortina);
  c1.position.set(jx0 - 0.08, 0.07 + ch / 2, SALA.z1 - 0.09);
  const c2 = pano(0.62, ch, 5.2, 0.04, mCortina);
  c2.position.set(jx1 + 0.02, 0.07 + ch / 2, SALA.z1 - 0.09);
  grupo.add(c1, c2);

  // ---------- porta ----------
  const porta = new THREE.Group();
  porta.position.set(SALA.x0 - 0.03, 0, PORTA.z1 - 0.01); // dobradiça
  grupo.add(porta);
  const pw = PORTA.z1 - PORTA.z0 - 0.02;
  const folha = caixa(0.04, PORTA.altura - 0.02, pw, mMadeiraPintada, 0, (PORTA.altura - 0.02) / 2, -pw / 2, 1.2);
  porta.add(folha);
  for (const [y, hh] of [[0.55, 0.7], [1.45, 0.78]] as const) {
    porta.add(caixa(0.012, hh, pw - 0.22, mMadeiraPintada, 0.024, y, -pw / 2, 1.2));
  }
  const macaneta = new THREE.Mesh(new THREE.SphereGeometry(0.027, 16, 12), mMetal);
  macaneta.position.set(0.075, 1.0, -pw + 0.075);
  const espelho = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 16), mMetal);
  espelho.rotation.z = Math.PI / 2;
  espelho.position.set(0.026, 1.0, -pw + 0.075);
  const haste = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 8), mMetal);
  haste.rotation.z = Math.PI / 2;
  haste.position.set(0.05, 1.0, -pw + 0.075);
  porta.add(macaneta, espelho, haste);
  sombras(porta);
  // guarnição
  const gx = SALA.x0 + 0.008;
  grupo.add(caixa(0.016, PORTA.altura + 0.07, 0.07, mMadeiraPintada, gx, (PORTA.altura + 0.07) / 2, PORTA.z0 - 0.035));
  grupo.add(caixa(0.016, PORTA.altura + 0.07, 0.07, mMadeiraPintada, gx, (PORTA.altura + 0.07) / 2, PORTA.z1 + 0.035));
  grupo.add(caixa(0.016, 0.07, PORTA.z1 - PORTA.z0 + 0.14, mMadeiraPintada, gx, PORTA.altura + 0.035, (PORTA.z0 + PORTA.z1) / 2));
  interacoes.adicionar({
    alvo: folha, nome: 'porta', alcance: 1.6,
    dica: () => 'A porta fica fechada hoje.', acao: () => window.dispatchEvent(new CustomEvent('falaPablo', { detail: 'porta' })),
  });
  // interruptor e tomadas
  const placa = caixaArred(0.075, 0.115, 0.012, 0.004, mPlasticoClaro);
  placa.position.set(SALA.x0 + 0.006, 1.15, PORTA.z0 - 0.14);
  placa.rotation.y = Math.PI / 2;
  grupo.add(placa);
  for (const [x, z, ry] of [[MESA_X + 0.75, SALA.z0 + 0.006, 0], [SALA.x1 - 0.006, 0.45, -Math.PI / 2]] as const) {
    const t = caixaArred(0.075, 0.075, 0.012, 0.004, mPlasticoClaro);
    t.position.set(x, 0.32, z);
    t.rotation.y = ry;
    grupo.add(t);
  }

  // ---------- carregar modelos ----------
  const nomes = ['metal_office_desk', 'old_bed_frame', 'painted_wooden_nightstand', 'wooden_bookshelf_worn', 'ceiling_fan', 'wall_clock',
    'alarm_clock_01', 'trashbag', 'potted_plant_02', 'plastic_crate_01', 'cardboard_box_01', 'desk_lamp_arm_01', 'standing_picture_frame_01',
    'hanging_picture_frame_02', 'throw_pillows_01', 'book_encyclopedia_set_01', 'boombox', 'Camera_01', 'office_notepads', 'stationery_supplies'];
  const glbs = await Promise.all(nomes.map((n) => carregarGLB(`modelos/${n}.glb`).catch(() => null)));
  const M: Record<string, THREE.Group> = {};
  nomes.forEach((n, i) => {
    const g = glbs[i];
    if (!g) return;
    const { grupo: emb } = embrulhar(g.scene);
    sombras(emb);
    M[n] = emb;
  });
  const por = (n: string, x: number, y: number, z: number, ry = 0, s = 1): THREE.Group | null => {
    const o = M[n];
    if (!o) return null;
    o.position.set(x, y, z);
    o.rotation.y = ry;
    o.scale.setScalar(s);
    grupo.add(o);
    return o;
  };

  // ---------- mesa do PC ----------
  const mesaZ = SALA.z0 + 0.48;
  const mesa = por('metal_office_desk', MESA_X, 0, mesaZ, 0);
  const tampo = 0.787;
  colisores.push(new THREE.Box3(new THREE.Vector3(MESA_X - 1.0, 0, SALA.z0), new THREE.Vector3(MESA_X + 1.0, tampo, mesaZ + 0.48)));
  if (mesa) bloqueadores.push(mesa);

  // monitor
  const monitor = new THREE.Group();
  monitor.position.set(TELA.x, 0, 0);
  grupo.add(monitor);
  const moldura = caixaArred(TELA.largura + 0.022, TELA.altura + 0.024, 0.026, 0.006, mPreto);
  moldura.position.set(0, TELA.centroY - 0.004, TELA.z - 0.0135);
  monitor.add(moldura);
  const traseira = caixaArred(TELA.largura * 0.8, TELA.altura * 0.7, 0.05, 0.02, mPlastico);
  traseira.position.set(0, TELA.centroY, TELA.z - 0.05);
  monitor.add(traseira);
  const pescoco = caixaArred(0.06, 0.24, 0.03, 0.008, mPlastico);
  pescoco.position.set(0, tampo + 0.13, TELA.z - 0.07);
  monitor.add(pescoco);
  const base = caixaArred(0.26, 0.016, 0.19, 0.006, mPlastico);
  base.position.set(0, tampo + 0.008, TELA.z - 0.05);
  monitor.add(base);
  const tela = new THREE.Mesh(new THREE.PlaneGeometry(TELA.largura, TELA.altura), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  tela.position.set(0, TELA.centroY, TELA.z);
  tela.name = 'tela';
  monitor.add(tela);
  bloqueadores.push(moldura);
  // webcam em cima do monitor
  const cam = new THREE.Group();
  cam.position.set(WEBCAM_POS.x - TELA.x, WEBCAM_POS.y, WEBCAM_POS.z);
  monitor.add(cam);
  const camCorpo = caixaArred(0.095, 0.03, 0.03, 0.012, mPreto);
  cam.add(camCorpo);
  const lente = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.004, 20),
    new THREE.MeshStandardMaterial({ color: 0x050608, roughness: 0.05, metalness: 0.6 }));
  lente.rotation.x = Math.PI / 2;
  lente.position.z = 0.016;
  cam.add(lente);
  const ledWebcam = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a1a }));
  ledWebcam.position.set(0.028, 0, 0.0155);
  cam.add(ledWebcam);
  const presilha = caixa(0.03, 0.012, 0.045, mPreto, 0, -0.019, -0.008);
  cam.add(presilha);

  // teclado com teclas de verdade
  const teclado = new THREE.Group();
  teclado.position.set(MESA_X, tampo, mesaZ + 0.31);
  grupo.add(teclado);
  const corpoTec = caixaArred(0.44, 0.022, 0.145, 0.006, mPreto);
  corpoTec.position.y = 0.011;
  teclado.add(corpoTec);
  const tecla = new THREE.BoxGeometry(0.0165, 0.009, 0.0165);
  const mTecla = new THREE.MeshStandardMaterial({ color: 0x1d1e21, roughness: 0.6 });
  const nTeclas = 15 * 5 + 6;
  const teclas = new THREE.InstancedMesh(tecla, mTecla, nTeclas);
  const mat4 = new THREE.Matrix4();
  let k = 0;
  for (let lin = 0; lin < 5; lin++) {
    for (let col = 0; col < 15; col++) {
      mat4.makeTranslation(-0.2 + col * 0.0285 + (lin % 2) * 0.006, 0.026, -0.055 + lin * 0.0255);
      teclas.setMatrixAt(k++, mat4);
    }
  }
  for (let i = 0; i < 6; i++) {
    const sx = i === 2 ? 7 : 1;
    mat4.makeScale(sx, 1, 1).premultiply(new THREE.Matrix4().makeTranslation(-0.16 + i * 0.055 + (i > 2 ? 0.09 : 0), 0.026, 0.072));
    teclas.setMatrixAt(k++, mat4);
  }
  teclas.castShadow = true;
  teclado.add(teclas);
  // mouse e mousepad
  const pad = caixa(0.36, 0.003, 0.28, materialPBR('Fabric032', { cor: 0x1a1b1d }, 'pad'), MESA_X + 0.38, tampo + 0.0015, mesaZ + 0.3, 0.4);
  grupo.add(pad);
  const mouseGeo = new THREE.SphereGeometry(0.032, 20, 14);
  mouseGeo.scale(0.95, 0.55, 1.75);
  const mouse = new THREE.Mesh(mouseGeo, mPreto);
  mouse.position.set(MESA_X + 0.36, tampo + 0.017, mesaZ + 0.31);
  mouse.castShadow = true;
  grupo.add(mouse);
  // microfone de mesa
  const mic = new THREE.Group();
  mic.position.set(MESA_X - 0.36, tampo, mesaZ + 0.2);
  grupo.add(mic);
  const micBase = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.012, 24), mMetal);
  micBase.position.y = 0.006;
  const micHaste = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 8), mMetal);
  micHaste.position.y = 0.09;
  const micCorpo = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.09, 6, 16), mPreto);
  micCorpo.position.set(0, 0.215, 0.01);
  micCorpo.rotation.x = -0.25;
  const micGrade = new THREE.Mesh(new THREE.SphereGeometry(0.026, 16, 12), new THREE.MeshStandardMaterial({ color: 0x2b2c2f, metalness: 0.8, roughness: 0.4 }));
  micGrade.position.set(0, 0.265, 0.0);
  mic.add(micBase, micHaste, micCorpo, micGrade);
  sombras(mic);
  // gabinete do PC no chão, à direita das pernas
  const pc = new THREE.Group();
  pc.position.set(MESA_X + 0.62, 0, mesaZ - 0.05);
  grupo.add(pc);
  const gab = caixaArred(0.21, 0.46, 0.44, 0.01, mPreto);
  gab.position.y = 0.24;
  pc.add(gab);
  const pcLed = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.08, 0.004), new THREE.MeshBasicMaterial({ color: 0x9fd7ff }));
  pcLed.position.set(-0.07, 0.37, 0.222);
  pc.add(pcLed);
  for (let i = 0; i < 2; i++) {
    const p = caixa(0.002, 0.04, 0.003, mPreto, 0.0, 0.0, 0.0);
    p.position.set(-0.02 + i * 0.035, 0.43, 0.222);
    pc.add(p);
  }
  colisores.push(new THREE.Box3(new THREE.Vector3(MESA_X + 0.5, 0, mesaZ - 0.3), new THREE.Vector3(MESA_X + 0.74, 0.5, mesaZ + 0.2)));

  // remédio e copo d'água
  const frasco = new THREE.Group();
  frasco.position.set(MESA_X + 0.62, tampo, mesaZ + 0.12);
  grupo.add(frasco);
  const rotulo = texturaCanvas(256, 128, (c) => {
    c.fillStyle = '#f3efe6'; c.fillRect(0, 0, 256, 128);
    c.fillStyle = '#1d4f8a'; c.fillRect(0, 0, 256, 22);
    c.fillStyle = '#fff'; c.font = 'bold 15px sans-serif'; c.fillText('FARMÁCIA', 8, 16);
    c.fillStyle = '#222'; c.font = 'bold 17px sans-serif'; c.fillText('PABLO H.', 10, 48);
    c.font = '14px sans-serif'; c.fillText('1 comprimido à noite', 10, 72); c.fillText('no horário certo', 10, 92);
    c.fillStyle = '#a02020'; c.font = 'bold 12px sans-serif'; c.fillText('uso contínuo', 10, 116);
  });
  const corpoFrasco = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.075, 24, 1, true),
    new THREE.MeshPhysicalMaterial({ color: 0xb05a12, roughness: 0.25, transmission: 0, transparent: true, opacity: 0.85 }));
  corpoFrasco.position.y = 0.0375;
  const rot = new THREE.Mesh(new THREE.CylinderGeometry(0.0225, 0.0225, 0.045, 24, 1, true, -1.2, 2.4),
    new THREE.MeshStandardMaterial({ map: rotulo, roughness: 0.8 }));
  rot.position.y = 0.035;
  const tampa = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.018, 24), mPlasticoClaro);
  tampa.position.y = 0.084;
  frasco.add(corpoFrasco, rot, tampa);
  frasco.rotation.y = -0.4;
  sombras(frasco);
  const copo = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.028, 0.105, 24, 1, true), new THREE.MeshStandardMaterial({
    color: 0xcfe6ef, roughness: 0.05, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false,
  }));
  copo.position.set(MESA_X + 0.72, tampo + 0.0525, mesaZ + 0.18);
  grupo.add(copo);
  const agua = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.0285, 0.06, 24), new THREE.MeshStandardMaterial({
    color: 0xa9c7d2, roughness: 0.02, transparent: true, opacity: 0.25, depthWrite: false,
  }));
  agua.position.set(MESA_X + 0.72, tampo + 0.032, mesaZ + 0.18);
  grupo.add(agua);

  // luminária de braço (apagada), porta-retrato, blocos, material de escritório
  por('desk_lamp_arm_01', MESA_X - 0.78, tampo, mesaZ - 0.2, 0.6);
  por('standing_picture_frame_01', MESA_X - 0.6, tampo, mesaZ - 0.05, -0.5 + Math.PI / 2);
  const blocos = por('office_notepads', MESA_X + 0.55, tampo, mesaZ - 0.12, 0.2, 0.45);
  if (blocos) blocos.position.y = tampo;
  por('stationery_supplies', MESA_X - 0.6, tampo + 0.074, mesaZ + 0.18, 0.3);
  // papel colado na parede: horário da live
  const papel = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.297), new THREE.MeshStandardMaterial({
    roughness: 0.9, map: texturaCanvas(256, 362, (c) => {
      c.fillStyle = '#efeae0'; c.fillRect(0, 0, 256, 362);
      c.fillStyle = '#222'; c.font = 'bold 30px "Courier New", monospace'; c.fillText('B3NNY', 60, 50);
      c.font = '18px "Courier New", monospace';
      ['LIVE TODO DIA', '21:30 → 6:00', '', 'regras:', '- respeitar o chat', '- sem humilhar', '  NINGUÉM', '- remédio no', '  horário', '', 'não sou ele.'].forEach((t, i) => c.fillText(t, 22, 100 + i * 23));
      c.fillStyle = 'rgba(200,190,170,0.5)'; c.fillRect(100, -6, 60, 22);
    }),
  }));
  papel.position.set(MESA_X - 0.62, 1.55, SALA.z0 + 0.004);
  papel.rotation.z = 0.03;
  papel.receiveShadow = true;
  grupo.add(papel);

  // ---------- cadeira gamer ----------
  const cadeira = new THREE.Group();
  cadeira.position.set(CADEIRA_POS.x, 0, CADEIRA_POS.z);
  grupo.add(cadeira);
  const assentoAltura = 0.5;
  // base estrela com rodinhas
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const perna = caixaArred(0.3, 0.035, 0.05, 0.012, mPlastico);
    perna.position.set(Math.cos(a) * 0.15, 0.085, Math.sin(a) * 0.15);
    perna.rotation.y = -a;
    cadeira.add(perna);
    const roda = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.03, 14), mBorracha);
    roda.rotation.z = Math.PI / 2;
    roda.rotation.y = -a;
    roda.position.set(Math.cos(a) * 0.3, 0.026, Math.sin(a) * 0.3);
    roda.castShadow = true;
    cadeira.add(roda);
  }
  const pistao = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.035, 0.32, 16), mMetal);
  pistao.position.y = 0.24;
  pistao.castShadow = true;
  cadeira.add(pistao);
  const assento = caixaArred(0.52, 0.1, 0.5, 0.04, mCouro);
  assento.position.set(0, assentoAltura - 0.05, -0.02);
  cadeira.add(assento);
  const assentoFaixa = caixaArred(0.2, 0.012, 0.44, 0.005, mCouroVermelho);
  assentoFaixa.position.set(0, assentoAltura + 0.001, -0.02);
  cadeira.add(assentoFaixa);
  const encosto = new THREE.Group();
  encosto.position.set(0, assentoAltura, 0.22);
  encosto.rotation.x = 0.16;
  cadeira.add(encosto);
  const enc = caixaArred(0.5, 0.78, 0.1, 0.045, mCouro);
  enc.position.y = 0.42;
  encosto.add(enc);
  for (const sx of [-1, 1]) {
    const faixa = caixaArred(0.05, 0.7, 0.012, 0.005, mCouroVermelho);
    faixa.position.set(sx * 0.12, 0.42, -0.05);
    encosto.add(faixa);
    const aba = caixaArred(0.07, 0.62, 0.14, 0.03, mCouro);
    aba.position.set(sx * 0.235, 0.36, -0.03);
    aba.rotation.y = sx * 0.25;
    encosto.add(aba);
  }
  const cabeceira = caixaArred(0.26, 0.12, 0.08, 0.04, mCouroVermelho);
  cabeceira.position.set(0, 0.74, -0.06);
  encosto.add(cabeceira);
  for (const sx of [-1, 1]) {
    const suporte = caixaArred(0.035, 0.2, 0.05, 0.01, mPlastico);
    suporte.position.set(sx * 0.29, assentoAltura + 0.06, 0.0);
    cadeira.add(suporte);
    const braco = caixaArred(0.075, 0.03, 0.26, 0.012, mPlastico);
    braco.position.set(sx * 0.29, assentoAltura + 0.17, -0.02);
    cadeira.add(braco);
  }
  sombras(cadeira);

  // ---------- cama, criado-mudo, abajur ----------
  const camaX = SALA.x1 - 0.48, camaZ = SALA.z0 + 1.02;
  const cama = por('old_bed_frame', camaX, 0, camaZ, Math.PI);
  colisores.push(new THREE.Box3(new THREE.Vector3(camaX - 0.47, 0, camaZ - 1.02), new THREE.Vector3(SALA.x1, 0.6, camaZ + 1.02)));
  if (cama) bloqueadores.push(cama);
  const colchao = caixaArred(0.84, 0.2, 1.86, 0.06, mLencol);
  colchao.position.set(camaX, 0.47, camaZ + 0.02);
  grupo.add(colchao);
  const coberta = pano(1.0, 1.25, 3.0, 0.02, mCoberta, 40);
  coberta.rotation.x = -Math.PI / 2;
  coberta.position.set(camaX, 0.585, camaZ + 0.3);
  grupo.add(coberta);
  // abas da coberta caindo nas laterais
  for (const sx of [-1, 1]) {
    const aba = pano(1.25, 0.3, 2.0, 0.015, mCoberta, 24);
    aba.rotation.set(0, sx * Math.PI / 2, 0);
    aba.position.set(camaX + sx * 0.5, 0.44, camaZ + 0.3);
    grupo.add(aba);
  }
  const trav = caixaArred(0.6, 0.13, 0.38, 0.06, mTravesseiro);
  trav.position.set(camaX, 0.635, camaZ - 0.72);
  trav.rotation.x = -0.18;
  grupo.add(trav);
  por('throw_pillows_01', camaX, 0.57, camaZ - 0.48, Math.PI, 0.8);

  const crX = SALA.x1 - 1.2, crZ = SALA.z0 + 0.27;
  por('painted_wooden_nightstand', crX, 0, crZ, 0);
  colisores.push(new THREE.Box3(new THREE.Vector3(crX - 0.26, 0, SALA.z0), new THREE.Vector3(crX + 0.26, 0.62, crZ + 0.26)));
  const topoCriado = 0.616;
  por('alarm_clock_01', crX + 0.14, topoCriado, crZ + 0.05, -0.5);
  // abajur
  const abajur = new THREE.Group();
  abajur.position.set(crX - 0.08, topoCriado, crZ - 0.02);
  grupo.add(abajur);
  const perfil: THREE.Vector2[] = [];
  const pts = [[0, 0], [0.07, 0], [0.075, 0.012], [0.06, 0.03], [0.07, 0.08], [0.082, 0.14], [0.07, 0.2], [0.04, 0.24], [0.016, 0.26], [0.014, 0.33], [0.0, 0.33]];
  for (const [x, y] of pts) perfil.push(new THREE.Vector2(x, y));
  const pe = new THREE.Mesh(new THREE.LatheGeometry(perfil, 32), new THREE.MeshPhysicalMaterial({ color: 0x5d6b5a, roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.15 }));
  pe.castShadow = true;
  abajur.add(pe);
  const cupula = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.2, 40, 1, true), mCupula);
  cupula.position.y = 0.4;
  cupula.castShadow = true;
  abajur.add(cupula);
  const lampada = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff1d0 }));
  lampada.position.y = 0.37;
  abajur.add(lampada);
  const abj = { grupo: abajur, cupula, lampada, posLuz: new THREE.Vector3(crX - 0.08, topoCriado + 0.37, crZ - 0.02), ligado: true };
  interacoes.adicionar({
    alvo: abajur, nome: 'abajur', alcance: 2.0,
    dica: () => (abj.ligado ? 'Apagar o abajur' : 'Acender o abajur'),
    acao: () => { abj.ligado = !abj.ligado; window.dispatchEvent(new CustomEvent('abajur', { detail: abj.ligado })); },
  });

  // ---------- estante, objetos, canto ----------
  // estante encostada na parede sul, deixando o canto sudoeste vazio (é ali que ele fica parado)
  const estX = -0.6, estZ = SALA.z1 - 0.3;
  const estante = por('wooden_bookshelf_worn', estX, 0, estZ, Math.PI);
  colisores.push(new THREE.Box3(new THREE.Vector3(estX - 0.7, 0, estZ - 0.3), new THREE.Vector3(estX + 0.7, 2.06, SALA.z1)));
  if (estante) bloqueadores.push(estante);
  por('book_encyclopedia_set_01', estX - 0.5, 0.96, estZ - 0.03, Math.PI);
  por('boombox', estX + 0.3, 1.42, estZ - 0.02, Math.PI, 0.7);
  por('Camera_01', estX - 0.25, 1.42, estZ - 0.05, Math.PI + 0.4);
  por('cardboard_box_01', -1.8, 2.0, SALA.z0 + 0.28, 0.2, 0.9);
  por('plastic_crate_01', 1.05, 0, SALA.z1 - 0.24, Math.PI / 2);
  colisores.push(new THREE.Box3(new THREE.Vector3(0.83, 0, SALA.z1 - 0.4), new THREE.Vector3(1.27, 0.3, SALA.z1)));
  por('potted_plant_02', SALA.x1 - 0.22, 0, SALA.z1 - 0.25, 2.2);
  colisores.push(new THREE.Box3(new THREE.Vector3(SALA.x1 - 0.5, 0, SALA.z1 - 0.5), new THREE.Vector3(SALA.x1, 0.85, SALA.z1)));
  por('trashbag', -1.62, 0, -0.55, 0.7, 0.8);
  colisores.push(new THREE.Box3(new THREE.Vector3(-1.85, 0, -0.75), new THREE.Vector3(-1.4, 0.5, -0.35)));
  const ventilador = por('ceiling_fan', 0, SALA.altura, 0.15, 0);
  if (ventilador) ventilador.position.y = SALA.altura - 0.52;
  // quadro na parede da cama
  const quadro = por('hanging_picture_frame_02', SALA.x1 - 0.02, 1.62, camaZ, -Math.PI / 2);
  if (quadro) quadro.position.y = 1.4;

  // tapete
  const tapete = new THREE.Mesh(escalarUV(new THREE.PlaneGeometry(2.1, 1.5), 2.1 / 1.4, 1.5 / 1.4), mTapete);
  tapete.rotation.x = -Math.PI / 2;
  tapete.position.set(MESA_X + 0.15, 0.004, 0.45);
  tapete.receiveShadow = true;
  grupo.add(tapete);

  // relógio de parede (acima da mesa) e despertador
  const relogios: Ponteiros[] = [];
  const pegarPonteiros = (raiz: THREE.Object3D | null, nh: string, nm: string, ns: string, eixo: THREE.Vector3): void => {
    if (!raiz) return;
    const h = raiz.getObjectByName(nh) ?? null, m = raiz.getObjectByName(nm) ?? null, s = raiz.getObjectByName(ns) ?? null;
    relogios.push({ hora: h, minuto: m, segundo: s, q0: [h, m, s].map((o) => (o ? o.quaternion.clone() : new THREE.Quaternion())), eixo });
  };
  const rp = por('wall_clock', MESA_X + 0.72, 0, SALA.z0 + 0.026, 0);
  if (rp) { rp.position.y = 1.82; pegarPonteiros(rp, 'wall_clock_hours_hand', 'wall_clock_minute_hand', 'wall_clock_second_hand', new THREE.Vector3(0, 0, 1)); }
  pegarPonteiros(M['alarm_clock_01'] ?? null, 'houd_hand', 'minute_hand', 'second_hand', new THREE.Vector3(0, 0, 1));

  // ---------- guarda-roupa (canto noroeste) ----------
  const grX0 = SALA.x0, grX1 = SALA.x0 + 0.6, grZ0 = SALA.z0, grZ1 = SALA.z0 + 1.05, grH = 2.0;
  const gr = new THREE.Group();
  grupo.add(gr);
  const tab = 0.022;
  const cx = (grX0 + grX1) / 2, cz = (grZ0 + grZ1) / 2;
  gr.add(caixa(grX1 - grX0, grH - 0.08, tab, mMadeira, cx, (grH + 0.08) / 2, grZ0 + tab / 2, 1.2));
  gr.add(caixa(grX1 - grX0, grH - 0.08, tab, mMadeira, cx, (grH + 0.08) / 2, grZ1 - tab / 2, 1.2));
  gr.add(caixa(grX1 - grX0 + 0.02, tab, grZ1 - grZ0 + 0.02, mMadeira, cx, grH - tab / 2, cz, 1.2));
  gr.add(caixa(grX1 - grX0, tab, grZ1 - grZ0, mMadeira, cx, 0.08 + tab / 2, cz, 1.2));
  gr.add(caixa(tab, grH - 0.08, grZ1 - grZ0, mMadeira, grX0 + tab / 2, (grH + 0.08) / 2, cz, 1.2));
  gr.add(caixa(grX1 - grX0, 0.08, grZ1 - grZ0 - 0.04, mPreto, cx - 0.01, 0.04, cz));
  const varaoGR = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, grZ1 - grZ0 - 0.05, 10), mMetal);
  varaoGR.rotation.x = Math.PI / 2;
  varaoGR.position.set(cx - 0.02, 1.78, cz);
  gr.add(varaoGR);
  gr.add(caixa(grX1 - grX0 - 0.05, tab, grZ1 - grZ0 - 0.05, mMadeira, cx - 0.02, 1.86, cz));
  const interior = new THREE.Group();
  interior.position.set(cx - 0.02, 1.78, cz);
  gr.add(interior);
  montarFantasia(interior);
  const portas: THREE.Object3D[] = [];
  const pwGR = (grZ1 - grZ0) / 2 - 0.004;
  for (const lado of [0, 1]) {
    const piv = new THREE.Group();
    const zDob = lado === 0 ? grZ0 + 0.002 : grZ1 - 0.002;
    piv.position.set(grX1 + 0.011, 0, zDob);
    gr.add(piv);
    const sinal = lado === 0 ? 1 : -1;
    const folhaGR = caixa(0.022, grH - 0.1, pwGR, mMadeira, 0, (grH + 0.1) / 2 - 0.05, sinal * pwGR / 2, 1.2);
    piv.add(folhaGR);
    const puxador = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.18, 8), mMetal);
    puxador.position.set(0.03, 1.05, sinal * (pwGR - 0.05));
    piv.add(puxador);
    sombras(piv);
    portas.push(piv);
  }
  sombras(gr);
  const guardaRoupa = { portas, aberto: 0, alvoAberto: 0, interior };
  colisores.push(new THREE.Box3(new THREE.Vector3(grX0, 0, grZ0), new THREE.Vector3(grX1 + 0.03, grH, grZ1)));
  for (const p of portas) {
    interacoes.adicionar({
      alvo: p, nome: 'guarda-roupa', alcance: 1.7,
      dica: () => (guardaRoupa.alvoAberto > 0.5 ? 'Fechar o guarda-roupa' : 'Abrir o guarda-roupa'),
      acao: () => {
        guardaRoupa.alvoAberto = guardaRoupa.alvoAberto > 0.5 ? 0 : 1;
        window.dispatchEvent(new CustomEvent('guardaRoupa', { detail: guardaRoupa.alvoAberto }));
      },
    });
  }

  interacoes.adicionar({
    alvo: frasco, nome: 'remédio', alcance: 1.6,
    dica: () => 'Tomar o remédio (Q)', acao: () => window.dispatchEvent(new CustomEvent('tomarRemedio')),
  });
  interacoes.adicionar({
    alvo: janela, nome: 'janela', alcance: 2.2,
    dica: () => 'A janela. A única luz acesa em quilômetros.', acao: () => window.dispatchEvent(new CustomEvent('falaPablo', { detail: 'janela' })),
  });

  grupo.updateMatrixWorld(true);
  return {
    grupo, colisores, interacoes, bloqueadores, tela, cadeira, assentoAltura, relogios, abajur: abj, guardaRoupa, porta,
    janelaVidro: vidro, frascoRemedio: frasco, ledWebcam, ventilador, pcLed,
  };
}

// Atualiza ponteiros dos relógios (minutos do jogo) e animações do quarto.
export function animarQuarto(q: Quarto, minutoJogo: number, segundosReais: number, dt: number): void {
  const horas = (minutoJogo / 60) % 12;
  const minutos = minutoJogo % 60;
  const segs = (segundosReais * 30) % 60; // ponteiro de segundos acompanha o tempo do jogo (acelerado)
  const tmp = new THREE.Quaternion();
  for (const r of q.relogios) {
    const angs = [horas / 12, minutos / 60, segs / 60];
    [r.hora, r.minuto, r.segundo].forEach((o, i) => {
      if (!o) return;
      tmp.setFromAxisAngle(r.eixo, -angs[i] * Math.PI * 2);
      o.quaternion.copy(tmp).multiply(r.q0[i]);
    });
  }
  const g = q.guardaRoupa;
  g.aberto += (g.alvoAberto - g.aberto) * Math.min(1, dt * 3);
  g.portas[0].rotation.y = g.aberto * 1.75;
  g.portas[1].rotation.y = -g.aberto * 1.75;
}
