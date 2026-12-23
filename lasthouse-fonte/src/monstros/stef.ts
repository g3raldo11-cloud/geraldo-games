import * as THREE from 'three';
import { Humano, POSE_EM_PE, aplicarPose, espelhar, type Pose } from '../personagens/humano';
import { colarNaCamera, pesNoChao, raizNaFrente } from '../personagens/susto';
import type { MotorAudio, Som } from '../audio/motor';
import { TELA } from '../config';
import { Aleatorio } from '../util';

// STEF: a primeira seguidora do Bennet. Nunca perdeu uma live. Cabelo preto comprido cobrindo o rosto,
// vestido comprido. Sai de dentro da tela rastejando, fica do lado do jogador insistindo, bate na porta.

export type ModoStef = 'oculto' | 'saindo' | 'perto' | 'porta' | 'foto' | 'susto';

const EIXO_X = new THREE.Vector3(1, 0, 0);

// rastejando para fora da tela: o corpo deitado (a raiz gira 90°), costas arqueadas, braços esticados
// para fora agarrando a moldura do monitor
const POSE_SAINDO: Pose = espelhar([
  ['spine05', 0, 1, -0.04], ['spine04', 0, 1, -0.12], ['spine03', 0, 1, -0.26], ['spine02', 0, 1, -0.36], ['spine01', 0, 1, -0.42],
  ['neck01', 0, 1, -0.55], ['neck02', 0, 1, -0.65],
  ['upperleg01.L', 0.05, -1, 0], ['upperleg02.L', 0.05, -1, 0], ['lowerleg01.L', 0.03, -1, 0.05], ['lowerleg02.L', 0.03, -1, 0.05],
  ['upperarm01.L', 0.55, 0.75, 0.38], ['upperarm02.L', 0.55, 0.75, 0.38],
  ['lowerarm01.L', 0.22, 0.88, 0.5], ['lowerarm02.L', 0.22, 0.88, 0.5], ['wrist.L', 0.08, 0.7, 0.75],
]);

// agachada do lado da cadeira, curvada para a frente, braços pendurados
const POSE_PERTO: Pose = espelhar([
  ['spine05', 0, 1, 0.12], ['spine04', 0, 1, 0.28], ['spine03', 0, 1, 0.42], ['spine02', 0, 1, 0.48], ['spine01', 0, 1, 0.5],
  ['neck01', 0, 1, 0.42], ['neck02', 0, 1, 0.3], ['head', 0, 1, 0.12],
  ['upperleg01.L', 0.1, -0.78, 0.55], ['upperleg02.L', 0.1, -0.78, 0.55], ['lowerleg01.L', 0.04, -1, -0.28], ['lowerleg02.L', 0.04, -1, -0.28],
  ['foot.L', 0.05, -0.4, 1],
  ['upperarm01.L', 0.12, -0.95, 0.28], ['upperarm02.L', 0.12, -0.95, 0.28],
  ['lowerarm01.L', 0.05, -1, 0.18], ['lowerarm02.L', 0.05, -1, 0.18], ['wrist.L', 0.0, -1, 0.06],
]);

// em pé, parada, ombros caídos (porta e fotos)
const POSE_PARADA: Pose = espelhar([
  ['spine03', 0, 1, 0.08], ['spine02', 0, 1, 0.1], ['spine01', 0, 1, 0.12], ['neck01', 0, 1, 0.18],
  ['upperarm01.L', 0.1, -1, 0.02], ['upperarm02.L', 0.1, -1, 0.02], ['lowerarm01.L', 0.04, -1, 0.06], ['lowerarm02.L', 0.04, -1, 0.06],
]);

// ---------- cabelo ----------
// No modelo cada fita do cabelo tem UV (u = de um lado ao outro da fita, v = da raiz à ponta) e,
// no verde da cor do vértice, um número aleatório do fio. Aqui cada fita vira 3 fios finos com
// espaço entre eles (alphaTest) e cada fio pega a luz num ângulo diferente: sem isso o cabelo
// parecia uma casca lisa.
function texturaFios(): THREE.CanvasTexture {
  const W = 64, H = 256;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const img = g.createImageData(W, H);
  const r = new Aleatorio(91);
  const fios = [0.17, 0.5, 0.83].map((cx) => ({ cx, w: 0.12 + r.next() * 0.05, f: r.next() * 6.28, k: 17 + r.next() * 12 }));
  for (let y = 0; y < H; y++) {
    const vb = 1 - y / (H - 1); // no glTF o v vem invertido: a ponta do fio fica no alto da textura
    for (let x = 0; x < W; x++) {
      const u = (x + 0.5) / W;
      let a = 0;
      for (const f of fios) {
        const c0 = f.cx + Math.sin(vb * f.k + f.f) * 0.03;
        const w = f.w * (1 - 0.65 * Math.max(0, (vb - 0.78) / 0.22));
        a = Math.max(a, 1 - Math.abs(u - c0) / w);
      }
      const v8 = Math.round(Math.min(1, Math.max(0, a * 1.6)) * 255);
      const i = (y * W + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v8;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

// posições de descanso (em metros, no espaço do personagem). A malha vem quantizada do glTF (as posições
// guardadas não estão em metros; a conversão está nas matrizes dos ossos), então é preciso passar pelos ossos.
function posDescanso(m: THREE.SkinnedMesh, i: number, alvo: THREE.Vector3): THREE.Vector3 {
  alvo.fromBufferAttribute(m.geometry.getAttribute('position'), i);
  return m.applyBoneTransform(i, alvo).applyMatrix4(m.matrixWorld);
}

function marcarAtualizar(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): void {
  if ((a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) (a as THREE.InterleavedBufferAttribute).data.needsUpdate = true;
  else (a as THREE.BufferAttribute).needsUpdate = true;
}

// vira a normal de cada fio um pouco para um lado (cada fio brilha diferente) e varia o tom do preto
function prepararFios(geo: THREE.BufferGeometry): boolean {
  const cor = geo.getAttribute('color');
  const nor = geo.getAttribute('normal');
  if (!cor || !nor || !geo.hasAttribute('uv')) return false;
  for (let i = 0; i < cor.count; i++) {
    const tom = cor.getX(i), sorte = cor.getY(i);
    const a = (sorte - 0.5) * 1.4;
    const ca = Math.cos(a), sa = Math.sin(a);
    const nx0 = nor.getX(i), nz0 = nor.getZ(i);
    const nx = nx0 * ca - nz0 * sa, nz = nx0 * sa + nz0 * ca;
    const ny = nor.getY(i) + (((sorte * 7.31) % 1) - 0.5) * 0.7;
    const l = Math.hypot(nx, ny, nz) || 1;
    nor.setXYZ(i, nx / l, ny / l, nz / l);
    const k = 0.55 + 0.9 * ((sorte * 3.7) % 1);
    cor.setXYZ(i, tom * k, tom * 0.92 * k, tom * 0.88 * k);
  }
  marcarAtualizar(nor);
  marcarAtualizar(cor);
  return true;
}

export class Stef {
  modo: ModoStef = 'oculto';
  // abre uma fresta no cabelo na frente do olho esquerdo dela (0 = fechado, 1 = aberto; 2 = aparece também a boca, no susto)
  fresta = 0;
  private uFresta = { value: 0 };
  private uRosto = { value: new THREE.Vector3(0, 1.45, 0.1) };
  private uMatCabelo = { value: new THREE.Matrix4() };
  pos = new THREE.Vector3();
  rumo = 0;
  // saindo da tela: 0 = atrás do vidro, 1 = cabeça para fora; investida = o bote na direção da câmera
  emergir = 0;
  investida = 0;
  // perto: 0 = parada do lado, 1 = cabeça enfiada na frente da tela do jogador
  inclinar = 0;
  alvoInclinar = new THREE.Vector3();
  olhar: THREE.Vector3 | null = null;
  // corte no vidro do monitor: o que está atrás da tela não aparece
  plano = new THREE.Plane(new THREE.Vector3(0, 0, 1), 1000);
  private respiracao: Som | null = null;
  private fala: Som | null = null;
  private tornozelo = 0.08;
  private sumindo = -1;
  private sustoCam: THREE.Camera | null = null;
  private sustoDist = 1;
  private sustoT = 0;
  private tModo = 0;
  private brilho = 0;
  private vTmp = new THREE.Vector3();
  private vTmp2 = new THREE.Vector3();
  private vAlvo = new THREE.Vector3();
  private vBote = new THREE.Vector3();
  private pontoTela = new THREE.Vector3(TELA.x, TELA.centroY - 0.03, TELA.z);

  constructor(public h: Humano, private audio: MotorAudio) {
    h.raiz.visible = false;
    // tudo medido na pose de descanso, com ela na origem
    h.resetarPose();
    h.raiz.position.set(0, 0, 0);
    h.raiz.rotation.set(0, 0, 0);
    h.raiz.updateMatrixWorld(true);
    this.montarCabelo();
    this.esconderPeleSobVestido();
    h.raiz.traverse((o) => {
      o.frustumCulled = false;
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        mat.clippingPlanes = [this.plano];
        mat.clipShadows = true;
      }
    });
    h.raiz.position.set(0, 0, 0);
    h.resetarPose();
    aplicarPose(h, POSE_EM_PE);
    h.raiz.updateMatrixWorld(true);
    this.tornozelo = Math.min(h.posOsso('foot.L').y, h.posOsso('foot.R').y);
    h.resetarPose();
  }

  private montarCabelo(): void {
    let cabelo: THREE.SkinnedMesh | null = null;
    let olhos: THREE.SkinnedMesh | null = null;
    this.h.raiz.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isSkinnedMesh) return;
      if (m.name.startsWith('cabelo')) cabelo = m;
      else if (m.name.startsWith('olhos')) olhos = m;
    });
    const cab = cabelo as THREE.SkinnedMesh | null;
    if (!cab || !prepararFios(cab.geometry)) return;
    // o cabelo inteiro segue só o osso da cabeça: uma matriz leva a posição guardada para metros
    const si = cab.geometry.getAttribute('skinIndex');
    const sw = cab.geometry.getAttribute('skinWeight');
    let osso = si.getComponent(0, 0);
    for (let k = 1; k < 4; k++) if (sw.getComponent(0, k) > sw.getComponent(0, 0)) osso = si.getComponent(0, k);
    this.uMatCabelo.value.copy(cab.matrixWorld).multiply(cab.bindMatrixInverse)
      .multiply(cab.skeleton.bones[osso].matrixWorld).multiply(cab.skeleton.boneInverses[osso]).multiply(cab.bindMatrix);
    // centro dos olhos (pose de descanso, em metros): a fresta é medida dali
    const ol = olhos as THREE.SkinnedMesh | null;
    if (ol) {
      const caixa = new THREE.Box3();
      const v = new THREE.Vector3();
      const n = ol.geometry.getAttribute('position').count;
      for (let i = 0; i < n; i++) caixa.expandByPoint(posDescanso(ol, i, v));
      caixa.getCenter(this.uRosto.value);
    }
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.5, metalness: 0, side: THREE.DoubleSide,
      alphaMap: texturaFios(), alphaTest: 0.5, envMapIntensity: 0.22,
    });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uFresta = this.uFresta;
      sh.uniforms.uRosto = this.uRosto;
      sh.uniforms.uMatCabelo = this.uMatCabelo;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPosCabelo;\nuniform mat4 uMatCabelo;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPosCabelo = (uMatCabelo * vec4(position, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPosCabelo;\nuniform float uFresta;\nuniform vec3 uRosto;')
        .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
        if (uFresta > 0.001) {
          vec3 dr = vPosCabelo - uRosto;
          float olho = min(uFresta, 1.0), grito = clamp(uFresta - 1.0, 0.0, 1.0) * smoothstep(-0.015, -0.05, dr.y);
          float borda = 0.017 * olho + 0.022 * grito + 0.005 * sin(dr.y * 160.0 + dr.x * 40.0) * olho;
          if (dr.z > -0.012 && abs(dr.x - 0.034 + 0.026 * grito) < borda && dr.y > -0.11 - 0.05 * grito && dr.y < 0.045) discard;
        }`);
    };
    mat.customProgramCacheKey = () => 'stef_cabelo_fios2';
    cab.material = mat;
  }

  // A pele que fica debaixo do vestido não é desenhada: quando o corpo dobra (agachada, rastejando)
  // a pele atravessava o pano e ela parecia sem roupa. Fica só o que aparece de verdade:
  // cabeça, pescoço, mãos e pés.
  private esconderPeleSobVestido(): void {
    let corpo: THREE.SkinnedMesh | null = null;
    let vestido: THREE.Mesh | null = null;
    this.h.raiz.traverse((o) => {
      if ((o as THREE.SkinnedMesh).isSkinnedMesh && o.name.startsWith('corpo')) corpo = o as THREE.SkinnedMesh;
      else if ((o as THREE.Mesh).isMesh && o.name.startsWith('vestido')) vestido = o as THREE.Mesh;
    });
    const c = corpo as THREE.SkinnedMesh | null;
    const v = vestido as THREE.SkinnedMesh | null;
    if (!c || !v || !c.geometry.index || !(v as THREE.SkinnedMesh).isSkinnedMesh) return;
    // altura da gola (o ponto mais alto do vestido, na pose de descanso)
    const tmp = new THREE.Vector3();
    let yGola = -1;
    const nv = v.geometry.getAttribute('position').count;
    for (let i = 0; i < nv; i++) yGola = Math.max(yGola, posDescanso(v, i, tmp).y);
    yGola -= 0.018;
    const geo = c.geometry;
    const si = geo.getAttribute('skinIndex');
    const sw = geo.getAttribute('skinWeight');
    const pos = geo.getAttribute('position');
    if (!si || !sw) return;
    const nomes = c.skeleton.bones.map((b) => b.name);
    const COBERTO = /^(spine|pelvis|root|clavicle|shoulder|breast|upperarm|lowerarm01|upperleg|lowerleg)/;
    const coberto = new Uint8Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      let melhor = 0, w = -1;
      for (let k = 0; k < 4; k++) {
        const wk = sw.getComponent(i, k);
        if (wk > w) { w = wk; melhor = si.getComponent(i, k); }
      }
      coberto[i] = COBERTO.test(nomes[melhor] ?? '') && posDescanso(c, i, tmp).y < yGola ? 1 : 0;
    }
    const idx = geo.index!.array;
    const novo: number[] = [];
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t], b = idx[t + 1], d = idx[t + 2];
      if (coberto[a] && coberto[b] && coberto[d]) continue;
      novo.push(a, b, d);
    }
    geo.setIndex(novo);
  }

  get visivel(): boolean { return this.h.raiz.visible; }

  cabeca(alvo = new THREE.Vector3()): THREE.Vector3 { return this.h.posOsso('head', alvo); }

  private mudar(m: ModoStef): void {
    this.modo = m;
    this.tModo = 0;
    this.sumindo = -1;
    this.h.raiz.visible = true;
  }

  // ---------- comandos ----------
  sairDaTela(): void {
    this.mudar('saindo');
    this.emergir = 0;
    this.investida = 0;
    // corta tudo que estiver atrás do vidro (um tico na frente, para não brigar com a imagem da tela)
    this.plano.constant = -(TELA.z + 0.004);
  }

  ficarPerto(pos: THREE.Vector3, rumo: number): void {
    this.mudar('perto');
    this.pos.copy(pos);
    this.rumo = rumo;
    this.inclinar = 0;
    this.plano.constant = 1000;
    this.respirar(true);
  }

  naPorta(pos: THREE.Vector3, rumo: number): void {
    this.mudar('porta');
    this.pos.copy(pos);
    this.rumo = rumo;
    this.plano.constant = 1000;
  }

  // pose na hora, para tirar foto (o diretor chama o fotógrafo logo depois)
  posarParaFoto(pos: THREE.Vector3, rumo: number, olhar: THREE.Vector3): void {
    this.mudar('foto');
    this.pos.copy(pos);
    this.rumo = rumo;
    this.olhar = olhar;
    this.plano.constant = 1000;
    this.atualizar(0, 0);
  }

  desaparecer(): void { if (this.sumindo < 0 && this.visivel) this.sumindo = 0; }

  sumir(): void {
    this.modo = 'oculto';
    this.h.raiz.visible = false;
    this.sumindo = -1;
    this.sustoCam = null;
    this.plano.constant = 1000;
    this.respirar(false);
    this.definirBrilho(0);
  }

  pararSons(): void {
    this.respirar(false);
    this.fala?.parar(0.2);
    this.fala = null;
  }

  private respirar(sim: boolean): void {
    if (!sim) { this.respiracao?.parar(0.3); this.respiracao = null; return; }
    if (this.respiracao) return;
    this.respiracao = this.audio.tocar('respiracao', { pos: this.cabeca(this.vTmp).clone(), loop: true, volume: 0.55, taxa: 1.3, distRef: 0.7, bus: 'efeitos' });
  }

  falar(id: string, volume = 1, filtro?: number, pos?: THREE.Vector3): Som | null {
    this.fala?.parar(0.1);
    const s = this.audio.tocar(id, { pos: (pos ?? this.cabeca(this.vTmp)).clone(), volume, bus: 'vozes', distRef: 0.9, filtro, analisar: false });
    this.fala = s;
    if (s) s.fonte.addEventListener('ended', () => { if (this.fala === s) this.fala = null; });
    return s;
  }

  mostrarSusto(cam: THREE.Camera, dist: number, t: number): void {
    if (this.modo !== 'susto') this.respirar(false);
    this.sustoCam = cam;
    this.sustoDist = dist;
    this.sustoT = t;
    this.modo = 'susto';
    this.sumindo = -1;
    this.plano.constant = 1000;
    this.h.raiz.visible = true;
  }

  // pele pálida que aparece no escuro (emissiva fraca, sem luz nova na cena)
  private definirBrilho(b: number): void {
    if (Math.abs(b - this.brilho) < 0.005) return;
    this.brilho = b;
    for (const m of this.h.materiaisPele) m.emissive.setRGB(0.5 * b, 0.53 * b, 0.6 * b);
  }

  // ---------- quadro ----------
  atualizar(dt: number, tempo: number, cam?: THREE.Camera): void {
    const h = this.h;
    if (this.sumindo >= 0) {
      this.sumindo += dt;
      h.raiz.visible = Math.sin(this.sumindo * 50) > -0.25 || this.sumindo < 0.12;
      if (this.sumindo > 0.7) { this.sumir(); return; }
    } else if (!h.raiz.visible) return;
    this.tModo += dt;
    const camPos = cam ? cam.getWorldPosition(this.vTmp2) : null;
    switch (this.modo) {
      case 'saindo': this.poseSaindo(camPos, tempo); break;
      case 'perto': this.posePerto(camPos, tempo); break;
      case 'susto': this.poseSusto(tempo); break;
      default: this.poseParada(camPos, tempo); break;
    }
    // rosto: olhos arregalados e um meio sorriso por trás do cabelo
    const susto = this.modo === 'susto' ? 1 : 0;
    h.expressao({
      eyeWideLeft: 0.55 + susto * 0.4, eyeWideRight: 0.55 + susto * 0.4, browInnerUp: 0.35,
      mouthSmileLeft: susto ? 0 : 0.42, mouthSmileRight: susto ? 0 : 0.36, jawOpen: susto ? 0.8 : 0.04,
    });
    h.lingua = susto * 0.7;
    h.atualizarRosto(dt);
    const frestaAlvo = this.modo === 'susto' ? 2 : this.modo === 'perto' ? 0.55 * this.inclinar : this.modo === 'saindo' ? 0.6 * this.investida : this.modo === 'porta' ? 0.45 : 0;
    this.fresta += (frestaAlvo - this.fresta) * Math.min(1, dt * (this.modo === 'susto' ? 12 : frestaAlvo > this.fresta ? 6 : 3));
    this.uFresta.value = this.fresta;
    this.definirBrilho(this.modo === 'susto' ? 0.28 : this.modo === 'porta' ? 0.12 : this.modo === 'foto' ? 0.05 : 0.07);
    if (this.respiracao) this.respiracao.mover(this.cabeca(this.vTmp));
    if (this.fala) this.fala.mover(this.cabeca(this.vTmp));
  }

  private poseSaindo(camPos: THREE.Vector3 | null, tempo: number): void {
    const h = this.h;
    // deitada de bruços, a cabeça na direção do quarto (+Z)
    h.raiz.position.set(TELA.x, 0, TELA.z - 1.5);
    h.raiz.rotation.set(Math.PI / 2 * 0.94, 0, 0, 'YXZ');
    h.resetarPose();
    aplicarPose(h, POSE_SAINDO);
    // os dedos tremem agarrando a moldura
    const tr = Math.sin(tempo * 31) * 0.03;
    h.girar('lowerarm02.L', EIXO_X, tr);
    h.girar('lowerarm02.R', EIXO_X, -tr);
    // a cabeça vai do vidro até a frente da tela e, no bote, até a cara de quem está olhando
    const e = this.emergir;
    const alvo = this.vAlvo.copy(this.pontoTela);
    alvo.z += -0.16 + e * 0.32;
    if (camPos && this.investida > 0) {
      // o bote para a uns 30 cm do rosto de quem está olhando (mais perto a câmera entra no cabelo e fica tudo preto)
      this.vBote.copy(this.pontoTela).sub(camPos).normalize().multiplyScalar(0.3).add(camPos);
      this.vBote.y -= 0.03;
      alvo.lerp(this.vBote, this.investida * this.investida);
    }
    const cab = h.posOsso('head', this.vTmp);
    h.raiz.position.add(alvo.sub(cab));
    h.raiz.updateMatrixWorld(true);
    if (camPos) h.encararPonto(camPos, new THREE.Vector3(Math.sin(tempo * 1.7) * 0.12, 1, 0).normalize());
  }

  private posePerto(camPos: THREE.Vector3 | null, tempo: number): void {
    const h = this.h;
    h.raiz.position.copy(this.pos);
    h.raiz.rotation.set(0, this.rumo, 0, 'YXZ');
    h.resetarPose();
    aplicarPose(h, POSE_PERTO);
    // balança devagar, como quem espera uma resposta
    h.girar('spine03', EIXO_X, Math.sin(tempo * 0.9) * 0.04);
    pesNoChao(h, this.pos.y, this.tornozelo);
    if (this.inclinar > 0.001) {
      // enfia a cabeça na frente da tela do jogador
      const k = this.inclinar * this.inclinar * (3 - 2 * this.inclinar);
      const cab = h.posOsso('head', this.vTmp);
      const d = this.vAlvo.copy(this.alvoInclinar).sub(cab).multiplyScalar(k);
      h.raiz.position.add(d);
      h.raiz.updateMatrixWorld(true);
    }
    if (camPos) h.olharPara(camPos, 1, 1.5, 0.9, 0.38 + Math.sin(tempo * 0.6) * 0.06);
  }

  private poseParada(camPos: THREE.Vector3 | null, tempo: number): void {
    const h = this.h;
    h.raiz.position.copy(this.pos);
    h.raiz.rotation.set(0, this.rumo, 0, 'YXZ');
    h.resetarPose();
    aplicarPose(h, POSE_EM_PE);
    aplicarPose(h, POSE_PARADA);
    pesNoChao(h, this.pos.y, this.tornozelo);
    const alvo = this.modo === 'foto' ? this.olhar : camPos;
    if (alvo) h.olharPara(alvo, 0.9, 1.2, 0.7, 0.42 + (this.modo === 'porta' ? Math.sin(tempo * 0.7) * 0.05 : 0));
  }

  private poseSusto(tempo: number): void {
    const h = this.h;
    const cam = this.sustoCam!;
    this.rumo = raizNaFrente(h, cam, this.sustoDist, 0);
    h.resetarPose();
    aplicarPose(h, POSE_EM_PE);
    for (const [l, s] of [['L', 1], ['R', -1]] as const) {
      h.apontar(`upperarm01.${l}`, 0.5 * s, 0.25, 1);
      h.apontar(`upperarm02.${l}`, 0.5 * s, 0.25, 1);
      h.apontar(`lowerarm01.${l}`, 0.15 * s, 0.3, 1);
      h.apontar(`lowerarm02.${l}`, 0.15 * s, 0.3, 1);
    }
    for (const n of ['spine04', 'spine03']) h.girar(n, EIXO_X, 0.18);
    pesNoChao(h, 0, this.tornozelo);
    colarNaCamera(h, cam, this.sustoDist, this.sustoT, tempo, 0.7, 0.05);
  }
}
