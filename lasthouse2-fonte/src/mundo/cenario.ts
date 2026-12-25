import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { abrirMalhas, abrirPacote, type FichaMalha, type Malhas } from './pacote';
import { COMODOS, Sondas, type Comodo } from './sondas';
import { CAIXA, CANAIS, FOCOS, diretos, type Fonte } from './fontes';
import { FRAG_CASA, MAX_CAPSULAS, MAX_VULTOS, VERT_CASA } from './tinta';

// O cenário: a casa, o quintal e a mata. Tudo parado sai em poucos desenhos por cômodo, com as mesmas
// texturas e a luz já calculada; aqui não há nenhuma lâmpada nem mapa de sombra do three.js.

export const CAMADA_CASA = 7; // o que aparece nos reflexos
export const CAMADA_FUNDO = 8; // o que não sai do lugar: a webcam guarda a imagem disso e só refaz de vez em quando
export type ZonaLuz = 'quarto' | 'casa' | 'fora' | 'chao';
// em que cômodo está um ponto (a mesma conta do shader); devolve a posição em COMODOS
export function comodoEm(x: number, z: number): number {
  if (z > 1.87) return 4; if (z < -4.67) return 5;
  if (x < -7.07 || x > 2.17) return z > -1.4 ? 4 : 5;
  if (x > -2.17) return z > -1.87 ? 0 : x < 0.37 ? 2 : 5;
  return x < -3.37 ? 3 : 1;
}
const ZONA_DE: Record<Comodo, ZonaLuz> = { quarto: 'quarto', corredor: 'casa', banheiro: 'casa', sala: 'casa', frente: 'fora', fundos: 'fora' };

const pinta = async (b: Uint8Array<ArrayBuffer>, lado = 0): Promise<ImageBitmap | HTMLImageElement> => {
  const blob = new Blob([b], { type: 'image/webp' });
  const op: ImageBitmapOptions = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
  if (lado) { op.resizeWidth = op.resizeHeight = lado; op.resizeQuality = 'high'; }
  try { return await createImageBitmap(blob, op); } catch { const i = new Image(); i.src = URL.createObjectURL(blob); await i.decode(); return i; }
};

// Pilha de texturas: cada material da casa é uma camada, então trocar de material não troca de desenho.
class Pilha {
  readonly tex: THREE.ExternalTexture;
  private crua: WebGLTexture;
  constructor(private r: THREE.WebGLRenderer, readonly lado: number, total: number, srgb: boolean, aniso: number) {
    const gl = r.getContext() as WebGL2RenderingContext, st = r.state;
    this.crua = gl.createTexture()!;
    st.bindTexture(gl.TEXTURE_2D_ARRAY, this.crua);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(lado) + 1, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, lado, lado, total);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const ext = gl.getExtension('EXT_texture_filter_anisotropic');
    if (ext) gl.texParameterf(gl.TEXTURE_2D_ARRAY, ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(aniso, r.capabilities.getMaxAnisotropy()));
    this.tex = new THREE.ExternalTexture(this.crua);
  }
  // "nivel": 0 é o tamanho cheio; cada nível acima é a metade
  por(camada: number, img: ImageBitmap | HTMLImageElement, nivel = 0): void {
    const gl = this.r.getContext() as WebGL2RenderingContext, st = this.r.state as unknown as { pixelStorei(n: number, v: unknown): void; bindTexture(t: number, x: WebGLTexture): void };
    st.bindTexture(gl.TEXTURE_2D_ARRAY, this.crua);
    st.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); st.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); st.pixelStorei(gl.UNPACK_ALIGNMENT, 4); st.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, nivel, 0, 0, camada, this.lado >> nivel, this.lado >> nivel, 1, gl.RGBA, gl.UNSIGNED_BYTE, img);
  }
  // faz os tamanhos menores a partir do mais nítido que chegou, e a placa só usa daí para baixo
  fechar(nivel = 0): void { const gl = this.r.getContext() as WebGL2RenderingContext; this.r.state.bindTexture(gl.TEXTURE_2D_ARRAY, this.crua); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_BASE_LEVEL, nivel); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }
}

const preta = (): THREE.DataTexture => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; };

// Abre as luzes calculadas: três cinzas em escala de logaritmo viram uma textura de luz de verdade.
class Revelador {
  private mat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { t0: { value: null }, t1: { value: null }, t2: { value: null }, uMax: { value: new THREE.Vector3() }, uK: { value: 600 }, uPasso: { value: new THREE.Vector2() } },
    vertexShader: 'out vec2 vU; void main() { vU = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
    // alisa os degraus de 8 bits: junta com os vizinhos que diferem de um ponto só
    fragmentShader: `in vec2 vU; out vec4 s; uniform sampler2D t0, t1, t2; uniform vec3 uMax; uniform float uK; uniform vec2 uPasso;
      float le( sampler2D t, vec2 u ) { float c = texture( t, u ).r, m = c, n = 1.0; for ( int y = - 1; y <= 1; y ++ ) for ( int x = - 1; x <= 1; x ++ ) { if ( x == 0 && y == 0 ) continue; float v = textureLod( t, u + vec2( x, y ) * uPasso * 1.5, 0.0 ).r, w = 1.0 - smoothstep( 0.006, 0.016, abs( v - c ) ); m += v * w; n += w; } return m / n; }
      void main() { vec3 v = vec3( le( t0, vU ), le( t1, vU ), le( t2, vU ) ); s = vec4( ( exp( v * log( 1.0 + uK * uMax ) ) - 1.0 ) / uK, 1.0 ); }`,
  });
  private quad = new FullScreenQuad(this.mat);
  constructor(private r: THREE.WebGLRenderer) {}
  async abrir(p: ReturnType<typeof abrirPacote<{ k: number; max: Record<string, number> }>>, nome: string, canais: number, lado: number, descansar?: () => Promise<void>): Promise<THREE.WebGLRenderTarget> {
    const imgs = await Promise.all([0, 1, 2].map(async (c) => { const b = c < canais ? p.pega(`${nome}_${c}`) : null; return b ? pinta(b) : null; }));
    const L = p.indice.max[nome] ?? 1024, alvoL = Math.min(L, lado);
    const texs = imgs.map((i) => {
      if (!i) return preta();
      const t = new THREE.Texture(i); t.flipY = false; t.generateMipmaps = alvoL < L; t.minFilter = alvoL < L ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.needsUpdate = true; return t;
    });
    if (descansar) for (const t of texs) { this.r.initTexture(t); await descansar(); } // jogando: uma imagem por vez
    // a imagem começa em cima e o v da casa cresce para baixo: nada precisa virar
    const u = this.mat.uniforms;
    texs.forEach((t, i) => { u[`t${i}`].value = t; });
    u.uMax.value.set(...([0, 1, 2].map((c) => p.indice.max[`${nome}_${c}`] ?? 0) as [number, number, number])); u.uK.value = p.indice.k; u.uPasso.value.set(1 / L, 1 / L);
    const alvo = new THREE.WebGLRenderTarget(alvoL, alvoL, { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    const antes = this.r.getRenderTarget();
    this.r.setRenderTarget(alvo); this.quad.render(this.r); this.r.setRenderTarget(antes);
    texs.forEach((t) => t.dispose()); imgs.forEach((i) => i && 'close' in i && i.close());
    return alvo;
  }
}

export interface QualidadeCasa { lado: number; luz: number; aniso: number; reflexo: number }

interface Quarteto { fixo: THREE.ShaderMaterial; alfa: THREE.ShaderMaterial }

export class Cenario {
  readonly grupos: Record<Comodo, THREE.Group>;
  readonly moveis = new Map<string, THREE.Group>();
  readonly sondas = new Sondas();
  readonly raiz = new THREE.Group();
  readonly indice: Pick<Malhas, 'caixas' | 'arvores'> = {}; // onde se bate no quarto e onde ficam as árvores
  // cor × força de cada fonte de luz, agora (o módulo das luzes escreve aqui)
  readonly fontes: Record<Fonte, THREE.Color>;
  // quem faz sombra: cápsulas em posição do mundo
  readonly uCaps = new Float32Array(MAX_CAPSULAS * 8);
  readonly uVulto = new Float32Array(MAX_VULTOS * 4);
  readonly uVultoFaixa = new Float32Array(MAX_VULTOS * 2);
  readonly comuns: Record<string, THREE.IUniform>;
  private cor: Pilha; private rel: Pilha; private revelador: Revelador;
  private luzes: Record<ZonaLuz, THREE.IUniform[]>;
  private reveladas = new Map<THREE.IUniform, THREE.WebGLRenderTarget>();
  private porComodo: Record<Comodo, Record<string, THREE.IUniform>>;
  // o que brilha sozinho (lâmpada acesa, fita de led, cúpula), por zona: 10 grupos em rgb
  readonly emite: Record<ZonaLuz, Float32Array> = { quarto: new Float32Array(30), casa: new Float32Array(30), fora: new Float32Array(30), chao: new Float32Array(30) };
  readonly canais: Record<Comodo, Float32Array>;
  readonly canaisTodos = new Float32Array(COMODOS.length * 27);
  readonly focosTodos: Record<string, THREE.IUniform>;
  private mats: Partial<Record<string, Quarteto>> = {};
  private matMovel: Quarteto | null = null;
  // os reflexos das peças que mexem são os do cômodo do jogador
  readonly uMovel: Record<string, THREE.IUniform> = { tCubo: { value: null }, uCuboPos: { value: null }, uCuboMin: { value: null }, uCuboMax: { value: null }, uCuboForca: { value: 0 }, uCuboMedia: { value: 1 }, uComodo: { value: 0 } };
  // reflexos
  private cubos: Partial<Record<Comodo, THREE.WebGLCubeRenderTarget>> = {};
  private olhoCubo: THREE.CubeCamera | null = null;
  private faces: Partial<Record<Comodo, { face: number; falta: number; assinatura: string }>> = {};
  private cuboVazio: THREE.CubeTexture;

  constructor(private r: THREE.WebGLRenderer, readonly cena: THREE.Scene, readonly q: QualidadeCasa) {
    this.cor = new Pilha(r, q.lado, 30, true, q.aniso); this.rel = new Pilha(r, q.lado, 30, false, q.aniso);
    this.revelador = new Revelador(r);
    this.fontes = Object.fromEntries((['monitor', 'ledA', 'ledB', 'abajur', 'corredor', 'banheiro', 'sala', 'tv', 'lua', 'sol', 'ceuDia', 'ceuNoite', 'varanda', 'janQuarto', 'janSala', 'portaQuarto', 'portaCorredor', 'nada'] as Fonte[]).map((f) => [f, new THREE.Color(0, 0, 0)])) as Record<Fonte, THREE.Color>;
    const u = (value: unknown): THREE.IUniform => ({ value });
    this.cuboVazio = new THREE.CubeTexture(Array.from({ length: 6 }, () => { const c = document.createElement('canvas'); c.width = c.height = 1; return c; })); this.cuboVazio.needsUpdate = true;
    this.comuns = {
      tCor: u(this.cor.tex), tRel: u(this.rel.tex), uTempo: u(0), uNeblina: u(new THREE.Vector4(0, 0, 0, 0)), uCeuTopo: u(new THREE.Vector3()),
      tSondas: u(this.sondas.tex), tVista: u(this.sondas.vis), uGMin: u(this.sondas.uMin), uGPasso: u(this.sondas.uPasso), uGFim: u(this.sondas.uFim),
      uCaps: u(this.uCaps), uVulto: u(this.uVulto), uVultoFaixa: u(this.uVultoFaixa), uVultos: u(0),
      uLanterna: u(new THREE.Vector4(0, 0, 0, 0.86)), uLanternaDir: u(new THREE.Vector4(0, 0, -1, 0.97)), uLanternaCor: u(new THREE.Color(0, 0, 0)),
      uSolta: u([new THREE.Vector4(0, 0, 0, 4), new THREE.Vector4(0, 0, 0, 4)]), uSoltaCor: u([new THREE.Color(0, 0, 0), new THREE.Color(0, 0, 0)]), uLuzes: u(7),
    };
    const vazia = preta();
    const tres = (): THREE.IUniform[] => [u(vazia), u(vazia), u(vazia)];
    this.luzes = { quarto: tres(), casa: tres(), fora: tres(), chao: tres() };
    this.grupos = {} as Record<Comodo, THREE.Group>; this.porComodo = {} as Record<Comodo, Record<string, THREE.IUniform>>; this.canais = {} as Record<Comodo, Float32Array>;
    const P = new Float32Array(COMODOS.length * 16), D = new Float32Array(COMODOS.length * 16), L = new Float32Array(COMODOS.length * 16);
    COMODOS.forEach((c, i) => {
      const g = new THREE.Group(); g.name = c; this.raiz.add(g); this.grupos[c] = g;
      FOCOS[c].forEach((f, k) => {
        const o = (i * 4 + k) * 4;
        if (!f) { L[o + 3] = -1; return; }
        P.set([...f.pos, f.tipo], o); D.set([f.k, f.meia[0], f.meia[1], f.macia], o); L.set([...f.lado, CANAIS[c].indexOf(f.fonte)], o);
      });
      const can = this.canaisTodos.subarray(i * 27, i * 27 + 27); this.canais[c] = can;
      const cx = CAIXA[c], z = this.luzes[ZONA_DE[c]];
      this.porComodo[c] = {
        tLuzA: z[0], tLuzB: z[1], tLuzC: z[2], uCanal: u(can), uComodo: u(i), uEmite: u(this.emite[ZONA_DE[c]]),
        uFocoPos: u(P.subarray(i * 16, i * 16 + 16)), uFocoDim: u(D.subarray(i * 16, i * 16 + 16)), uFocoLado: u(L.subarray(i * 16, i * 16 + 16)),
        tCubo: u(this.cuboVazio), uCuboPos: u(new THREE.Vector3(...cx.centro)), uCuboMin: u(new THREE.Vector3(...cx.min)), uCuboMax: u(new THREE.Vector3(...cx.max)), uCuboForca: u(0), uCuboMedia: u(0.1),
      };
    });
    this.refletirMoveis('quarto');
    this.focosTodos = { uCanal: u(this.canaisTodos), uFocoPos: u(P), uFocoDim: u(D), uFocoLado: u(L) };
    cena.add(this.raiz);
  }

  private material(uni: Record<string, THREE.IUniform>, defs: Record<string, string>, alfa: boolean): THREE.ShaderMaterial {
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...this.comuns, ...uni }, vertexShader: VERT_CASA, fragmentShader: FRAG_CASA, defines: { ...defs, ...(alfa ? { ALFA: '' } : {}), ...(this.q.reflexo ? {} : { SEM_REFLEXO: '' }) }, side: alfa ? THREE.DoubleSide : THREE.FrontSide, toneMapped: false });
    m.forceSinglePass = true;
    return m;
  }
  private doComodo(c: Comodo): Quarteto { return this.mats[c] ??= { fixo: this.material(this.porComodo[c], { LUZ_PRONTA: '' }, false), alfa: this.material(this.porComodo[c], { LUZ_PRONTA: '' }, true) }; }
  // peças de mentira, só para a placa montar os shaders da casa antes de as de verdade chegarem (o three.js só
  // reaproveita o shader se a malha tiver os mesmos dados: posição e normal)
  amostras(): THREE.Mesh[] { const q = this.doComodo('quarto'), g = new THREE.PlaneGeometry(); return [q.fixo, q.alfa, this.movel.fixo].map((m) => new THREE.Mesh(g, m)); }
  // portas, cadeira, cortinas: sem luz pronta, usam as sondas
  get movel(): Quarteto {
    const base = { ...this.uMovel, ...this.focosTodos, uEmite: { value: new Float32Array(30) } };
    return this.matMovel ??= { fixo: this.material(base, { MOVEL: '' }, false), alfa: this.material(base, { MOVEL: '' }, true) };
  }

  private malha(f: FichaMalha, g: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh {
    const o = new THREE.Mesh(g, m); o.position.fromArray(f.min); o.scale.setScalar(f.esc); o.layers.enable(CAMADA_CASA); o.name = f.nome;
    return o;
  }

  // ---------- chegada dos pacotes ----------
  // Primeiro vem um pacote pequeno só do quarto ("lado" no índice), para o jogo abrir depressa: ele entra num dos
  // tamanhos menores da pilha. O grande vem depois, por cima. Com a pessoa jogando, "descansar" dá uma folga
  // entre uma imagem e outra; nada muda na tela até a última entrar.
  async texturas(pacotes: ArrayBuffer[], descansar?: () => Promise<void>): Promise<void> {
    const L = this.cor.lado, lista = pacotes.map((b) => abrirPacote<{ total: number; lado?: number }>(b)), tem = lista[0].indice.lado ?? L;
    const nivel = Math.max(0, Math.log2(L / tem)), lado = L >> nivel, corta = lado === (lista[0].indice.lado ?? 1024) ? 0 : lado;
    const nomes = lista.flatMap((p) => Object.keys(p.indice.arquivos).map((n) => ({ n, p })));
    const abre = ({ n, p }: (typeof nomes)[number]): Promise<ImageBitmap | HTMLImageElement> => { const i = pinta(p.pega(n)!, corta); i.catch(() => { /* aparece na vez dela */ }); return i; };
    const vem: Promise<ImageBitmap | HTMLImageElement>[] = [], JUNTAS = descansar ? 4 : nomes.length;
    for (let k = 0; k < nomes.length; k++) {
      while (vem.length < Math.min(nomes.length, k + JUNTAS)) vem.push(abre(nomes[vem.length]));
      const { n } = nomes[k], i = await vem[k];
      (n[0] === 'a' ? this.cor : this.rel).por(+n.slice(1), i, nivel);
      if ('close' in i) i.close();
      if (descansar) await descansar();
    }
    this.cor.fechar(nivel); if (descansar) await descansar();
    this.rel.fechar(nivel);
  }
  async luz(b: ArrayBuffer, lista: [ZonaLuz, string, number, number][], descansar?: () => Promise<void>): Promise<void> { // zona, nome, textura, canais
    const p = abrirPacote<{ k: number; max: Record<string, number> }>(b);
    for (const [z, nome, onde, canais] of lista) {
      if (p.indice.arquivos[`${nome}_0`]) {
        const u = this.luzes[z][onde], nova = await this.revelador.abrir(p, nome, canais, this.q.luz, descansar);
        this.reveladas.get(u)?.dispose(); // a versão pequena, que abriu o jogo
        this.reveladas.set(u, nova); u.value = nova.texture;
      }
      if (descansar) await descansar();
    }
  }
  abrirSondas(b: ArrayBuffer): void { this.sondas.abrir(b, Object.fromEntries(COMODOS.map((c) => [c, diretos(c)])) as Record<Comodo, ReturnType<typeof diretos>>); }

  async malhas(b: ArrayBuffer): Promise<{ fixas: THREE.Mesh[]; mata: Map<string, { ficha: FichaMalha; geo: THREE.BufferGeometry }[]>; chao: THREE.Mesh | null }> {
    const { indice, geo } = await abrirMalhas(b);
    this.indice.caixas ??= indice.caixas; this.indice.arvores ??= indice.arvores;
    const mata = new Map<string, { ficha: FichaMalha; geo: THREE.BufferGeometry }[]>(), fixas: THREE.Mesh[] = []; let chao: THREE.Mesh | null = null;
    for (const f of indice.malhas) {
      const g = geo(f);
      if (f.tipo === 'fixo') { const m = this.malha(f, g, this.doComodo(f.nome as Comodo)[f.alfa ? 'alfa' : 'fixo']); m.matrixAutoUpdate = false; m.updateMatrix(); m.layers.enable(CAMADA_FUNDO); this.grupos[f.nome as Comodo].add(m); fixas.push(m); }
      else if (f.tipo === 'movel') {
        let p = this.moveis.get(f.nome);
        if (!p) { p = new THREE.Group(); p.name = f.nome; p.position.fromArray(f.pivo!); p.rotation.y = f.ry ?? 0; this.moveis.set(f.nome, p); }
        p.add(this.malha(f, g, this.movel[f.alfa ? 'alfa' : 'fixo']));
      } else if (f.tipo === 'mata') (mata.get(f.nome) ?? mata.set(f.nome, []).get(f.nome)!).push({ ficha: f, geo: g });
      else { const z = this.luzes.chao; chao = this.malha(f, g, this.material({ ...this.porComodo.frente, tLuzA: z[0], tLuzB: z[1], tLuzC: z[2], uEstrada: { value: new Float32Array(18) } }, { LUZ_PRONTA: '', CHAO: '' }, false)); }
    }
    return { fixas, mata, chao };
  }

  // árvores e capim: a mesma malha repetida em muitos lugares
  repetir(ficha: FichaMalha, geo: THREE.BufferGeometry, comodo: Comodo, lugares: Float32Array, giros: Float32Array): THREE.Mesh {
    const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
    g.setAttribute('lugar', new THREE.InstancedBufferAttribute(lugares, 4)); g.setAttribute('lugar2', new THREE.InstancedBufferAttribute(giros, 4)); g.instanceCount = lugares.length / 4;
    const chave = `mata_${comodo}`, m = (this.mats[chave] ??= { fixo: this.material(this.porComodo[comodo], { INSTANCIA: '' }, false), alfa: this.material(this.porComodo[comodo], { INSTANCIA: '' }, true) })[ficha.alfa ? 'alfa' : 'fixo'];
    const o = this.malha(ficha, g, m); o.frustumCulled = false; o.layers.disable(CAMADA_CASA); o.layers.enable(CAMADA_FUNDO);
    return o;
  }

  // ---------- a cada quadro ----------
  // passa as fontes para os canais de cada cômodo; "vazao" diz quanto de cada fonte entra naquele cômodo
  somarFontes(vazao: (c: Comodo, f: Fonte) => number): void {
    for (const c of COMODOS) {
      const a = this.canais[c], l = CANAIS[c];
      for (let i = 0; i < 9; i++) { const f = this.fontes[l[i]], v = l[i] === 'nada' ? 0 : vazao(c, l[i]); a[i * 3] = f.r * v; a[i * 3 + 1] = f.g * v; a[i * 3 + 2] = f.b * v; }
    }
  }
  somarSondas(quais: Iterable<Comodo>): void { for (const c of quais) this.sondas.somar(COMODOS.indexOf(c), this.canais[c]); }

  // Reflexos: uma face do cubo por vez, e só quando a luz do cômodo mudou.
  private espera = 0;
  refletir(cena: THREE.Scene, onde: Comodo, tudo = false): void {
    if (!this.q.reflexo || onde === 'frente' || onde === 'fundos') { this.refletirMoveis(onde); return; }
    if (!this.olhoCubo) { this.olhoCubo = new THREE.CubeCamera(0.05, 14, new THREE.WebGLCubeRenderTarget(1)); this.olhoCubo.coordinateSystem = this.r.coordinateSystem; this.olhoCubo.updateCoordinateSystem(); this.olhoCubo.children.forEach((c) => { (c as THREE.PerspectiveCamera).layers.set(CAMADA_CASA); }); }
    const alvo = this.cubos[onde] ??= new THREE.WebGLCubeRenderTarget(this.q.reflexo, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const e = this.faces[onde] ??= { face: 0, falta: 12, assinatura: '' };
    const ass = Array.from(this.canais[onde], (v) => (v < 1e-4 ? 0 : Math.round(Math.log2(v) * 2))).join();
    if (ass !== e.assinatura) { e.assinatura = ass; e.falta = Math.max(e.falta, 6); }
    // com a tela do PC mudando o tempo todo, uma face a cada três quadros chega
    if (!tudo && (!e.falta || (e.falta <= 6 && ++this.espera % 3))) { this.refletirMoveis(onde); return; }
    this.uMovel.uCuboForca.value = 0; this.uMovel.tCubo.value = this.cuboVazio;
    const u = this.porComodo[onde], forca = u.uCuboForca.value, brilha = this.emite[ZONA_DE[onde]], emite = brilha.slice(), vultos = this.comuns.uVultos.value, lant = (this.comuns.uLanternaCor.value as THREE.Color).clone();
    u.uCuboForca.value = 0; u.tCubo.value = this.cuboVazio; this.comuns.uVultos.value = 0; this.comuns.uLanternaCor.value.setRGB(0, 0, 0);
    // as lâmpadas já têm o brilho calculado à parte; no reflexo só entram as fitas de led e a cúpula
    if (onde !== 'quarto') brilha.fill(0, 0, 21);
    this.olhoCubo.position.fromArray(CAIXA[onde].centro); this.olhoCubo.updateMatrixWorld(true);
    const antes = this.r.getRenderTarget(), auto = this.r.shadowMap.autoUpdate, fundo = cena.background; cena.background = null;
    for (let n = tudo ? 6 : 1; n > 0; n--) { this.r.setRenderTarget(alvo, e.face); this.r.clear(); this.r.render(cena, this.olhoCubo.children[e.face] as THREE.PerspectiveCamera); e.face = (e.face + 1) % 6; if (e.falta) e.falta--; }
    this.r.setRenderTarget(antes); this.r.shadowMap.autoUpdate = auto; cena.background = fundo;
    this.comuns.uVultos.value = vultos; this.comuns.uLanternaCor.value.copy(lant); brilha.set(emite);
    u.tCubo.value = alvo.texture; u.uCuboForca.value = tudo || forca > 0 || e.falta <= 6 ? 1 : 0;
    // claridade média do cômodo, para o reflexo escurecer onde a parede é escura
    const c = this.sondas.em(COMODOS.indexOf(onde), this.olhoCubo.position, new THREE.Color()); u.uCuboMedia.value = Math.max(1e-5, c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722);
    this.refletirMoveis(onde);
  }
  // chamado a cada quadro com o cômodo do jogador
  refletirMoveis(onde: Comodo): void { const u = this.porComodo[onde]; for (const k in this.uMovel) this.uMovel[k].value = u[k].value; }
  cuboDe(c: Comodo): THREE.Texture | null { return this.cubos[c]?.texture ?? null; }
  uniformesDe(c: Comodo): Record<string, THREE.IUniform> { return this.porComodo[c]; }
}
