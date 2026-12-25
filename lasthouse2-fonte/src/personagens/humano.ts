import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { textura, texturaCanvas } from '../mundo/recursos';
import { Aleatorio } from '../util';
import { materialCabelo, materialEsculpido, prepararFios } from './pele';

// Personagem humano (MakeHuman/MPFB): materiais realistas (pele com espalhamento de luz),
// pose por "apontar ossos" (sem animações prontas), olhar, piscar e expressões (morphs).

const Y = new THREE.Vector3(0, 1, 0);
const IDENT = new THREE.Quaternion();
const _qa = new THREE.Quaternion();
const _qb = new THREE.Quaternion();
const _qc = new THREE.Quaternion();
const _qd = new THREE.Quaternion();
// para onde o pescoço dos corpos do MakeHuman aponta em repouso: as poses foram escritas a partir dele
const PESCOCO = new Map([['neck01', new THREE.Vector3(0, 0.96, 0.28)], ['neck02', new THREE.Vector3(0, 0.96, 0.28)], ['neck03', new THREE.Vector3(0, 0.95, 0.31)]]);
const _va = new THREE.Vector3();
const _vb = new THREE.Vector3();
const _vc = new THREE.Vector3();

let normalPoros: THREE.Texture | null = null;
function texturaPoros(): THREE.Texture {
  if (normalPoros) return normalPoros;
  // mapa normal de poros/rugas finas, gerado uma vez (ruído -> normal)
  const N = 256;
  const r = new Aleatorio(31);
  const alt = new Float32Array(N * N);
  for (let i = 0; i < 900; i++) {
    const x = r.entre(0, N), y = r.entre(0, N), raio = r.entre(0.6, 1.8);
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const px = (Math.floor(x) + dx + N) % N, py = (Math.floor(y) + dy + N) % N;
      const d = Math.hypot(px - x, py - y);
      if (d < raio * 2) alt[py * N + px] -= Math.exp(-(d * d) / (raio * raio));
    }
  }
  for (let i = 0; i < N * N; i++) alt[i] += (r.next() - 0.5) * 0.25;
  normalPoros = texturaCanvas(N, N, (c) => {
    const img = c.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const h = (xx: number, yy: number) => alt[((yy + N) % N) * N + ((xx + N) % N)];
      const nx = (h(x - 1, y) - h(x + 1, y)) * 1.5;
      const ny = (h(x, y - 1) - h(x, y + 1)) * 1.5;
      const l = Math.hypot(nx, ny, 1);
      const k = (y * N + x) * 4;
      img.data[k] = ((nx / l) * 0.5 + 0.5) * 255;
      img.data[k + 1] = ((ny / l) * 0.5 + 0.5) * 255;
      img.data[k + 2] = ((1 / l) * 0.5 + 0.5) * 255;
      img.data[k + 3] = 255;
    }
    c.putImageData(img, 0, 0);
  }, false);
  normalPoros.wrapS = normalPoros.wrapT = THREE.RepeatWrapping;
  normalPoros.repeat.set(14, 14);
  return normalPoros;
}

// Pele: luz "embrulhada" (a luz atravessa um pouco a pele, principalmente o vermelho).
function aplicarSSS(m: THREE.MeshStandardMaterial, wrap: THREE.Vector3): void {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPeleWrap = { value: wrap };
    const trecho = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
      'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );',
      `float nlCru = dot( geometryNormal, directLight.direction );
       vec3 wrapNL = saturate( ( vec3( nlCru ) + uPeleWrap ) / ( 1.0 + uPeleWrap ) );
       reflectedLight.directDiffuse += wrapNL * directLight.color * diffuseBRDF * ( 1.0 - F );`,
    );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <lights_physical_pars_fragment>', 'uniform vec3 uPeleWrap;\n' + trecho)
      // onde a pele é quase preta (os buracos dos olhos do Bennet) nada reflete, nem com luz em cima
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
       float fundoPreto = smoothstep( 0.006, 0.05, max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ) );
       material.specularColor *= fundoPreto; material.specularF90 *= fundoPreto;
       #ifdef USE_SHEEN
         material.sheenColor *= fundoPreto;
       #endif
       #ifdef USE_CLEARCOAT
         material.clearcoat *= fundoPreto;
       #endif`);
  };
  m.customProgramCacheKey = () => 'pele_sss_v2';
}

// boca por dentro: o alfa dos vértices guarda quanta luz entra até ali (raiz quadrada, para não perder os tons escuros):
// o fundo escurece e perde o brilho, e a luz que bate na carne volta avermelhada; a carne deixa a luz passar um pouco, como a pele
function aplicarBoca(m: THREE.MeshStandardMaterial): void {
  m.onBeforeCompile = (sh) => {
    const luzes = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
      'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );',
      `vec3 wrapBoca = saturate( ( vec3( dot( geometryNormal, directLight.direction ) ) + vec3( 0.4, 0.16, 0.12 ) ) / vec3( 1.4, 1.16, 1.12 ) );
       reflectedLight.directDiffuse += wrapBoca * directLight.color * diffuseBRDF * ( 1.0 - F );`,
    );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <lights_physical_pars_fragment>', luzes)
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= vColor.rgb * vColor.rgb;\n float luzBoca = vColor.a * vColor.a;')
      .replace('#include <aomap_fragment>', `vec3 voltaBoca = vec3( luzBoca ) / ( vec3( 1.0 ) - vec3( 0.62, 0.3, 0.27 ) * ( 1.0 - luzBoca ) );
       reflectedLight.indirectDiffuse *= voltaBoca;
       reflectedLight.directDiffuse *= pow( voltaBoca, vec3( 0.72 ) ) * 1.15;
       reflectedLight.directSpecular *= smoothstep( 0.0, 0.3, luzBoca );
       reflectedLight.indirectSpecular *= luzBoca;`);
  };
  m.customProgramCacheKey = () => 'boca_v1';
}

// nos gráficos leves a pele e os olhos perdem a camada extra de brilho (o shader fica bem menor)
let peleCompleta = true;
export function definirPele(completa: boolean): void { peleCompleta = completa; }

export interface OpcoesHumano {
  tinge?: THREE.Color; // multiplica a cor da pele
  camada?: number; // layer de renderização (Pablo = 1: só webcam e sombras)
  escala?: number;
  rugosidadePele?: number;
  corCabelo?: THREE.ColorRepresentation;
  leve?: boolean; // pele e olhos sem as camadas de brilho (quem só aparece pequeno, na webcam)
  dupla?: boolean; // desenha também o avesso (peças finas: vestido, laço)
}

type Expr = Record<string, number>;

// O personagem existe desde o começo, sem corpo e escondido; o modelo entra quando o arquivo chega.
export class Humano {
  raiz = new THREE.Group();
  modelo: THREE.Object3D | null = null;
  private aoChegar: (() => void)[] = [];
  ossos = new Map<string, THREE.Bone>();
  private repouso = new Map<THREE.Bone, THREE.Quaternion>();
  malhas: THREE.Mesh[] = [];
  private morfos: { malha: THREE.Mesh; dic: Record<string, number> }[] = [];
  private qRaiz = new THREE.Quaternion();
  private alvoExpr: Expr = {};
  private atualExpr: Expr = {};
  olhosApontam = false;
  piscar = true;
  private proxPiscada = 2;
  private piscando = 0;
  materiaisPele: THREE.MeshStandardMaterial[] = [];
  private pescoco = new Map<string, THREE.Vector3>(); // direção de repouso do pescoço dos corpos esculpidos
  // eixos da cabeça no espaço local do osso (frente do rosto e topo), medidos na pose de repouso
  private eixosCabeca: { frente: THREE.Vector3; cima: THREE.Vector3 } | null = null;

  constructor(private op: OpcoesHumano = {}) {}

  // faz agora ou assim que o corpo chegar (o que depende dos ossos e das malhas)
  quandoPronto(f: () => void): void { if (this.modelo) f(); else this.aoChegar.push(f); }

  receber(gltf: GLTF): void {
    const op = this.op, r = this.raiz;
    // Aqui tudo é medido em repouso, com ele reto e na origem. Quando o corpo chega no meio do jogo, a raiz já
    // pode estar em outro lugar e virada (o Bennet atrás da cadeira): sai de lá para medir e volta no fim.
    const onde = { p: r.position.clone(), g: r.rotation.clone(), e: r.scale.clone() }; // os ângulos, e não o quaternion: quem anima só mexe no y
    r.position.set(0, 0, 0);
    r.rotation.set(0, 0, 0);
    r.scale.set(1, 1, 1);
    this.modelo = gltf.scene;
    this.raiz.add(this.modelo);
    if (op.escala) this.modelo.scale.setScalar(op.escala);
    this.modelo.traverse((o) => {
      const b = o as THREE.Bone;
      if (b.isBone) {
        // o GLTFLoader tira o ponto do nome ("upperarm01.L" vira "upperarm01L"); guarda os dois
        this.ossos.set(b.name, b);
        const original = b.userData.name as string | undefined;
        if (original && original !== b.name) this.ossos.set(original, b);
        this.repouso.set(b, b.quaternion.clone());
      }
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        this.malhas.push(m);
        m.frustumCulled = false;
        m.castShadow = true;
        m.receiveShadow = true;
        if (m.morphTargetDictionary && Object.keys(m.morphTargetDictionary).length) {
          this.morfos.push({ malha: m, dic: m.morphTargetDictionary });
        }
        this.ajustarMaterial(m, op);
      }
    });
    if (op.camada !== undefined) this.definirCamada(op.camada);
    this.raiz.updateMatrixWorld(true);
    const cab = this.ossos.get('head');
    if (cab) {
      const qi = cab.getWorldQuaternion(new THREE.Quaternion()).invert();
      this.eixosCabeca = { frente: new THREE.Vector3(0, 0, 1).applyQuaternion(qi), cima: new THREE.Vector3(0, 1, 0).applyQuaternion(qi) };
    }
    this.pescoco.clear();
    if (this.malhas.some((m) => m.name.startsWith('esculpido'))) for (const n of PESCOCO.keys()) {
      const o = this.ossos.get(n), d = o && new THREE.Vector3(0, 1, 0).applyQuaternion(o.getWorldQuaternion(_qa));
      if (d && d.z > 0.2 * d.y) this.pescoco.set(n, d);
    }
    // os ossos dos olhos apontam para a frente? (então dá para mirar o olhar)
    const olho = this.ossos.get('eye.L');
    if (olho) {
      const d = _va.copy(Y).applyQuaternion(olho.getWorldQuaternion(_qa));
      this.olhosApontam = d.z > 0.6;
    }
    // o meio do rosto (entre os olhos e a boca), medido do osso da cabeça
    if (olho && cab) {
      const m = olho.getWorldPosition(new THREE.Vector3()).add(this.ossos.get('eye.R')?.getWorldPosition(_vb) ?? olho.getWorldPosition(_vb)).multiplyScalar(0.5);
      m.sub(cab.getWorldPosition(_vc));
      this.rosto = [m.y - 0.05, m.z + 0.02];
    }
    for (const f of this.aoChegar) f();
    this.aoChegar = [];
    r.position.copy(onde.p);
    r.rotation.copy(onde.g);
    r.scale.copy(onde.e);
    r.updateMatrixWorld(true);
  }

  private ajustarMaterial(m: THREE.Mesh, op: OpcoesHumano): void {
    const orig = m.material as THREE.MeshStandardMaterial;
    const nome = m.name.toLowerCase();
    const completa = peleCompleta && !op.leve;
    if (nome.startsWith('esculpido')) {
      m.material = materialEsculpido(orig, { tinge: op.tinge, dupla: op.dupla });
    } else if (nome.startsWith('cabelo') && m.geometry.getAttribute('uv')) {
      prepararFios(m.geometry);
      m.material = materialCabelo(op.corCabelo);
    } else if (nome.startsWith('corpo')) {
      const base = {
        map: orig.map, color: op.tinge ?? new THREE.Color(1, 1, 1), roughness: op.rugosidadePele ?? 0.52, metalness: 0,
        normalMap: texturaPoros(), normalScale: new THREE.Vector2(0.22, 0.22),
      };
      const p = completa
        ? new THREE.MeshPhysicalMaterial({ ...base, sheen: 0.35, sheenColor: new THREE.Color(0.32, 0.12, 0.08), sheenRoughness: 0.55, clearcoat: 0.06, clearcoatRoughness: 0.45 })
        : new THREE.MeshStandardMaterial(base);
      aplicarSSS(p, new THREE.Vector3(0.45, 0.2, 0.12));
      this.materiaisPele.push(p);
      m.material = p;
    } else if (nome.startsWith('olhos')) {
      const escuro = !orig.map;
      const olho = { map: orig.map, color: escuro ? orig.color : new THREE.Color(1, 1, 1), roughness: escuro ? 0.3 : 0.12, alphaTest: 0.5, transparent: false };
      m.castShadow = false; // ficam dentro da cabeça
      m.material = completa ? new THREE.MeshPhysicalMaterial({ ...olho, clearcoat: 1, clearcoatRoughness: 0.03 }) : new THREE.MeshStandardMaterial({ ...olho, roughness: escuro ? 0.3 : 0.06 });
    } else if (nome.startsWith('cabelo')) {
      m.material = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x8a8480, roughness: 0.46, side: THREE.DoubleSide });
      m.castShadow = true;
    } else if (nome.startsWith('sobrancelhas') || nome.startsWith('cilios')) {
      orig.side = THREE.DoubleSide;
      orig.roughness = 0.8;
      // pelos finos e suaves (com corte seco eles viram um borrão preto)
      orig.alphaTest = 0.02;
      if (nome.startsWith('sobrancelhas')) orig.opacity = 0.62;
      orig.transparent = true;
      orig.depthWrite = false;
      orig.forceSinglePass = true;
      m.castShadow = false;
    } else if (nome.startsWith('boca')) {
      // bolso da boca, gengiva, dentes e língua numa malha só
      const b = new THREE.MeshStandardMaterial({
        map: textura('texturas/boca_cor.webp', true), normalMap: textura('texturas/boca_nor.webp', false),
        normalScale: new THREE.Vector2(0.8, 0.8), vertexColors: true, roughness: 0.27, metalness: 0, envMapIntensity: 1.2,
      });
      aplicarBoca(b);
      m.material = b;
      m.castShadow = false;
    } else {
      orig.side = THREE.FrontSide;
      // roupa não tem furo na imagem: isto só faz ela usar o mesmo shader dos olhos
      if (!orig.transparent) orig.alphaTest = 0.5;
      if (orig.roughness < 0.3 && !orig.metalness) orig.roughness = 0.3;
    }
  }

  // acessório rígido (boné, chapéu): todos os vértices seguem só a cabeça, para a boca aberta não deformar
  prenderNaCabeca(nomeMalha: string, osso = 'head'): void {
    for (const m of this.malhas) {
      if (m.name !== nomeMalha || !(m as THREE.SkinnedMesh).isSkinnedMesh) continue;
      const sk = (m as THREE.SkinnedMesh).skeleton;
      const alvo = this.ossos.get(osso);
      const i = alvo ? sk.bones.indexOf(alvo) : -1;
      if (i < 0) continue;
      const ind = m.geometry.getAttribute('skinIndex') as THREE.BufferAttribute;
      const pes = m.geometry.getAttribute('skinWeight') as THREE.BufferAttribute;
      for (let v = 0; v < ind.count; v++) { ind.setXYZW(v, i, 0, 0, 0); pes.setXYZW(v, 1, 0, 0, 0); }
      ind.needsUpdate = true;
      pes.needsUpdate = true;
    }
  }

  definirCamada(n: number): void {
    this.raiz.traverse((o) => o.layers.set(n));
  }

  set visivel(v: boolean) { this.raiz.visible = v; }
  get visivel(): boolean { return this.raiz.visible; }

  // ---------- pose ----------
  resetarPose(): void {
    for (const [b, q] of this.repouso) b.quaternion.copy(q);
    this.raiz.updateMatrixWorld(true);
    this.raiz.getWorldQuaternion(this.qRaiz);
  }

  // gira o osso para que seu eixo (+Y, do osso para o filho) aponte na direção dada,
  // em coordenadas do personagem (+Z = frente, +X = esquerda dele, +Y = cima)
  apontar(nome: string, x: number, y: number, z: number, peso = 1): void {
    const b = this.ossos.get(nome);
    if (!b || !b.parent) return;
    b.getWorldQuaternion(_qa);
    const atual = _va.copy(Y).applyQuaternion(_qa);
    const alvo = _vb.set(x, y, z).normalize();
    // cada corpo esculpido tem o seu pescoço (o do Geraldo sai bem para a frente): vale o tanto que a pose vira, não a direção
    const nasce = this.pescoco.get(nome);
    if (nasce) alvo.copy(nasce).applyQuaternion(_qb.setFromUnitVectors(PESCOCO.get(nome)!, _vc.set(x, y, z).normalize()));
    alvo.applyQuaternion(this.qRaiz);
    _qb.setFromUnitVectors(atual, alvo);
    if (peso < 1) _qb.slerp(IDENT, 1 - peso);
    _qb.multiply(_qa);
    b.parent.getWorldQuaternion(_qc).invert();
    b.quaternion.copy(_qc.multiply(_qb));
    b.updateWorldMatrix(false, true);
  }

  // gira o osso em torno de um eixo do personagem (ângulo em radianos), por cima da pose atual
  girar(nome: string, eixo: THREE.Vector3, ang: number): void {
    const b = this.ossos.get(nome);
    if (!b || !b.parent) return;
    b.getWorldQuaternion(_qa);
    const e = _vb.copy(eixo).applyQuaternion(this.qRaiz).normalize();
    _qb.setFromAxisAngle(e, ang).multiply(_qa);
    b.parent.getWorldQuaternion(_qc).invert();
    b.quaternion.copy(_qc.multiply(_qb));
    b.updateWorldMatrix(false, true);
  }

  // cabeça e pescoço viram para um ponto do mundo
  olharPara(alvo: THREE.Vector3, peso = 1, maxYaw = 1.3, maxPitch = 0.8, inclinar = 0): void {
    const cab = this.ossos.get('head');
    if (!cab) return;
    const pc = cab.getWorldPosition(_vc);
    const d = _va.copy(alvo).sub(pc).applyQuaternion(_qd.copy(this.qRaiz).invert());
    const yaw = THREE.MathUtils.clamp(Math.atan2(d.x, d.z), -maxYaw, maxYaw) * peso;
    const pitch = THREE.MathUtils.clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)), -maxPitch, maxPitch) * peso;
    const partes: [string, number][] = [['neck01', 0.2], ['neck02', 0.15], ['neck03', 0.15], ['head', 0.5]];
    const cima = new THREE.Vector3(0, 1, 0);
    const lado = new THREE.Vector3(1, 0, 0);
    const frente = new THREE.Vector3(0, 0, 1);
    for (const [n, w] of partes) {
      this.girar(n, cima, yaw * w);
      this.girar(n, lado, -pitch * w);
      if (inclinar) this.girar(n, frente, inclinar * w);
    }
    this.olhosPara(alvo);
  }

  // só os olhos, para um ponto do mundo
  olhosPara(alvo: THREE.Vector3): void {
    if (!this.olhosApontam) return;
    for (const n of ['eye.L', 'eye.R']) {
      const o = this.ossos.get(n);
      if (!o) continue;
      const po = o.getWorldPosition(_vc);
      const dd = _vb.copy(alvo).sub(po).normalize().applyQuaternion(_qd.copy(this.qRaiz).invert());
      this.apontar(n, dd.x, dd.y, dd.z, 0.85);
    }
  }

  // vira a cabeça para o rosto olhar um ponto do mundo; "cima" (mundo) define a inclinação
  encararPonto(alvo: THREE.Vector3, cima = new THREE.Vector3(0, 1, 0), peso = 1): void {
    const b = this.ossos.get('head');
    if (!b || !b.parent || !this.eixosCabeca) return;
    const pos = b.getWorldPosition(_vc);
    const f = _va.copy(alvo).sub(pos).normalize();
    const u = _vb.copy(cima).addScaledVector(f, -cima.dot(f)).normalize();
    const r = new THREE.Vector3().crossVectors(u, f);
    const mMundo = new THREE.Matrix4().makeBasis(r, u, f);
    const a = this.eixosCabeca.frente, c0 = this.eixosCabeca.cima;
    const cl = c0.clone().addScaledVector(a, -c0.dot(a)).normalize();
    const rl = new THREE.Vector3().crossVectors(cl, a);
    const mLocal = new THREE.Matrix4().makeBasis(rl, cl, a);
    const qMundo = _qa.setFromRotationMatrix(mMundo.multiply(mLocal.transpose()));
    b.getWorldQuaternion(_qd);
    if (peso < 1) qMundo.copy(_qd.clone().slerp(qMundo, peso));
    b.parent.getWorldQuaternion(_qc).invert();
    b.quaternion.copy(_qc.multiply(qMundo));
    b.updateWorldMatrix(false, true);
  }

  // gira um osso no eixo X local (dobrar dedos, abrir o queixo)
  dobrar(nome: string, ang: number): void {
    const b = this.ossos.get(nome);
    if (!b) return;
    b.quaternion.multiply(_qb.setFromAxisAngle(new THREE.Vector3(1, 0, 0), ang));
    b.updateWorldMatrix(false, true);
  }

  // o meio do rosto no mundo: é ele que vai para o centro da câmera nos sustos
  rosto: [number, number] = [0.06, 0.1];
  posRosto(alvo = new THREE.Vector3()): THREE.Vector3 {
    const b = this.ossos.get('head');
    if (!b || !this.eixosCabeca) return this.posOsso('head', alvo);
    b.getWorldPosition(alvo);
    b.getWorldQuaternion(_qa);
    const e = this.raiz.scale.x;
    alvo.addScaledVector(_va.copy(this.eixosCabeca.cima).applyQuaternion(_qa), this.rosto[0] * e);
    return alvo.addScaledVector(_va.copy(this.eixosCabeca.frente).applyQuaternion(_qa), this.rosto[1] * e);
  }

  // vira a cabeça para "olho" e leva o corpo todo até o meio do rosto cair em "ponto"
  levarRosto(ponto: THREE.Vector3, olho: THREE.Vector3, cima: THREE.Vector3, peso = 1): void {
    for (let i = 0; i < 2; i++) {
      this.encararPonto(olho, cima);
      const d = new THREE.Vector3().copy(ponto).sub(this.posRosto(new THREE.Vector3())).multiplyScalar(peso);
      this.raiz.position.add(d);
      this.raiz.updateMatrixWorld(true);
      if (peso < 1) break;
    }
    this.encararPonto(olho, cima);
  }

  posOsso(nome: string, alvo = new THREE.Vector3()): THREE.Vector3 {
    const b = this.ossos.get(nome);
    return b ? b.getWorldPosition(alvo) : alvo.set(0, 0, 0);
  }

  // ---------- expressões ----------
  expressao(e: Expr, imediato = false): void {
    for (const k of Object.keys(this.alvoExpr)) if (!(k in e)) this.alvoExpr[k] = 0;
    for (const [k, v] of Object.entries(e)) this.alvoExpr[k] = v;
    if (imediato) Object.assign(this.atualExpr, this.alvoExpr);
  }

  private aplicarMorfo(nome: string, v: number): void {
    for (const { malha, dic } of this.morfos) {
      const i = dic[nome];
      if (i !== undefined && malha.morphTargetInfluences) malha.morphTargetInfluences[i] = v;
    }
  }

  // boca/queixo extra (fala) somado à expressão
  boca = 0;
  // quanto o osso do queixo gira para a boca fechar direito (nos corpos esculpidos ela vem entreaberta)
  queixoFechado = -0.03;
  // língua para fora (0..1), usada nos sustos
  lingua = 0;
  private tLingua = Math.random() * 10;

  // a língua mexe enquanto fala (ponta sobe e desce) e sai da boca nos sustos
  moverLingua(dt: number, fala = this.boca): void {
    this.tLingua += dt;
    const t = this.tLingua;
    const bate = 0.5 + 0.5 * Math.sin(t * 17 + Math.sin(t * 5.3) * 2.2);
    this.aplicarMorfo('linguaCima', Math.min(1, fala * 1.3) * 0.45 * bate + this.lingua * 0.35 * Math.sin(t * 13));
    this.aplicarMorfo('linguaFora', this.lingua * (0.82 + 0.18 * Math.sin(t * 9.1)));
  }

  atualizarRosto(dt: number): void {
    for (const k of Object.keys(this.alvoExpr)) {
      const a = this.atualExpr[k] ?? 0;
      this.atualExpr[k] = a + (this.alvoExpr[k] - a) * Math.min(1, dt * 8);
    }
    // piscar
    let pisc = 0;
    if (this.piscar) {
      this.proxPiscada -= dt;
      if (this.proxPiscada <= 0) { this.piscando = 0.16; this.proxPiscada = 2 + Math.random() * 4.5; }
      if (this.piscando > 0) {
        this.piscando -= dt;
        pisc = Math.sin(Math.max(0, this.piscando) / 0.16 * Math.PI);
      }
    }
    const e = this.atualExpr;
    const val = (k: string) => e[k] ?? 0;
    this.aplicarMorfo('eyeBlinkLeft', Math.min(1, val('eyeBlinkLeft') + pisc));
    this.aplicarMorfo('eyeBlinkRight', Math.min(1, val('eyeBlinkRight') + pisc));
    for (const k of Object.keys(e)) if (k !== 'eyeBlinkLeft' && k !== 'eyeBlinkRight' && k !== 'jawOpen') this.aplicarMorfo(k, val(k));
    this.aplicarMorfo('jawOpen', Math.min(1, val('jawOpen') + this.boca * 0.55));
    this.aplicarMorfo('mouthFunnel', Math.min(1, val('mouthFunnel') + this.boca * 0.15));
    this.moverLingua(dt);
    // queixo por osso (criaturas sem o morph do queixo)
    if (!this.morfos.some((m) => 'jawOpen' in m.dic)) this.dobrar('jaw', this.queixoFechado + Math.min(1, val('jawOpen') + this.boca * 0.55) * 0.5);
  }
}

// ----------------- poses prontas (direções no espaço do personagem) -----------------
export type Pose = [string, number, number, number][];

export function espelhar(p: Pose): Pose {
  const out: Pose = [];
  for (const [n, x, y, z] of p) {
    out.push([n, x, y, z]);
    if (n.endsWith('.L')) out.push([n.replace('.L', '.R'), -x, y, z]);
  }
  return out;
}

export const POSE_SENTADO: Pose = espelhar([
  ['spine05', 0, 1, -0.06], ['spine04', 0, 1, 0.0], ['spine03', 0, 1, 0.06], ['spine02', 0, 1, 0.12], ['spine01', 0, 1, 0.14],
  ['neck01', 0, 1, 0.2], ['neck02', 0, 1, 0.16], ['neck03', 0, 1, 0.1], ['head', 0, 1, 0.04],
  ['upperleg01.L', 0.12, -0.1, 1], ['upperleg02.L', 0.12, -0.1, 1],
  ['lowerleg01.L', 0.03, -1, 0.1], ['lowerleg02.L', 0.03, -1, 0.1], ['foot.L', 0.05, -0.4, 1],
  ['upperarm01.L', 0.3, -0.8, 0.42], ['upperarm02.L', 0.3, -0.8, 0.42],
  ['lowerarm01.L', 0.06, -0.12, 1], ['lowerarm02.L', 0.06, -0.12, 1], ['wrist.L', 0.0, -0.2, 1],
]);

export const POSE_EM_PE: Pose = espelhar([
  ['spine05', 0, 1, 0], ['spine04', 0, 1, 0], ['spine03', 0, 1, 0.02], ['spine02', 0, 1, 0.03], ['spine01', 0, 1, 0.03],
  ['neck01', 0, 1, 0.08], ['neck02', 0, 1, 0.06], ['head', 0, 1, 0.02],
  ['upperleg01.L', 0.04, -1, 0], ['upperleg02.L', 0.04, -1, 0], ['lowerleg01.L', 0.02, -1, -0.02], ['lowerleg02.L', 0.02, -1, -0.02],
  ['foot.L', 0.05, -0.45, 1],
  ['upperarm01.L', 0.16, -1, 0.03], ['upperarm02.L', 0.16, -1, 0.03], ['lowerarm01.L', 0.06, -1, 0.12], ['lowerarm02.L', 0.06, -1, 0.12],
  ['wrist.L', 0.02, -1, 0.08],
]);

export function aplicarPose(h: Humano, p: Pose): void {
  for (const [n, x, y, z] of p) h.apontar(n, x, y, z);
}

// altura do tornozelo com o personagem em pé na origem (para apoiar os pés no chão)
export function alturaTornozelo(h: Humano): number {
  h.raiz.position.set(0, 0, 0);
  h.resetarPose();
  aplicarPose(h, POSE_EM_PE);
  h.raiz.updateMatrixWorld(true);
  const y = Math.min(h.posOsso('foot.L').y, h.posOsso('foot.R').y);
  h.resetarPose();
  return y;
}
