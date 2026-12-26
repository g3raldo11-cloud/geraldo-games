import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { WEBCAM_POS, TELA, type PresetQualidade } from '../config';
import { CAMADA_FUNDO, type Cenario } from '../mundo/cenario';

// Webcam em cima do monitor: filma o Pablo e o quarto atrás dele, numa textura que aparece na tela da live.
// São 30 imagens por segundo sem pesar: o que não sai do lugar (o quarto, o quintal) fica guardado com a
// distância de cada ponto e só é refeito de vez em quando; a cada imagem, quem se mexe entra por cima.
// Toda live chega com atraso: enquanto ele existe, os últimos segundos ficam num rolo de imagens e a tela
// mostra a de antes.

// "ja" = uma imagem agora, com tudo refeito; "vista" = a tela está sendo olhada; "oculta" = ninguém está olhando, mas
// o rolo não para; "meia" = a mesma coisa, com metade das imagens
export type Ritmo = 'ja' | 'vista' | 'oculta' | 'meia' | 'parada';

const CAMADAS = 0b11; // 0 = mundo, 1 = o que só a webcam vê (o Pablo)
const N_LUZ = 36, N_FACHO = 6, N_SOLTAS = 6; // no resumo da cena: cores das luzes, a lanterna (lugar e direção), as luzes soltas e os corpos

const folha = (name: string, uniforms: Record<string, THREE.IUniform>, fragmentShader: string, mais: Partial<THREE.ShaderMaterialParameters>): FullScreenQuad =>
  new FullScreenQuad(new THREE.ShaderMaterial({ name, uniforms, fragmentShader, toneMapped: false, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', ...mais }));

export class Webcam {
  camera: THREE.PerspectiveCamera;
  rt: THREE.WebGLRenderTarget;
  quadros = 0;
  antes: (soMexe: boolean) => void = () => { /* o jogo decide o que aparece para ela */ };
  private caixa = new THREE.Box3(
    new THREE.Vector3(TELA.x - TELA.largura / 2, TELA.centroY - TELA.altura / 2, TELA.z - 0.01),
    new THREE.Vector3(TELA.x + TELA.largura / 2, TELA.centroY + TELA.altura / 2, TELA.z + 0.01));
  private cone = new THREE.Frustum();
  private mat = new THREE.Matrix4();
  private olho = new THREE.Vector3();
  // ---------- quando filmar ----------
  private lento = false;
  private agora = 0;
  private media = 1 / 60; // quanto dura um quadro do jogo
  private cada = 2; // uma imagem a cada tantos quadros do jogo: sempre o mesmo tanto, para o movimento sair liso
  private conta = 0;
  // ---------- o cenário guardado ----------
  private fundo: THREE.WebGLRenderTarget;
  private colar: FullScreenQuad;
  private idade = 9;
  private resumo: Float32Array; // a cena de agora...
  private resumoFundo: Float32Array; // ...e a de quando o cenário foi guardado
  // ---------- atraso ----------
  atraso = 0; // em segundos; de zero para baixo a tela mostra a imagem de agora
  tela: Record<string, THREE.IUniform> | null = null; // recebe tCam e camLadrilho
  private rolo: THREE.WebGLRenderTarget | null = null;
  private copia: FullScreenQuad;
  private horas = new Float64Array(0); // quando cada imagem do rolo foi filmada
  private colunas = 1;
  private gravadas = 0; // as imagens são numeradas; a de número k mora no lugar k % horas.length
  private desde = 0; // a primeira que ainda vale
  private vista = -1; // a que está na tela
  private quer = 0; // o atraso que a imagem já tem (no começo da live ele vai crescendo)

  constructor(preset: PresetQualidade, private cen: Cenario) {
    const w = preset.webcamW, h = preset.webcamH;
    this.camera = new THREE.PerspectiveCamera(50, w / h, 0.05, 80);
    this.camera.position.set(WEBCAM_POS.x, WEBCAM_POS.y, WEBCAM_POS.z + 0.02);
    this.camera.lookAt(WEBCAM_POS.x + 0.03, WEBCAM_POS.y - 0.03, WEBCAM_POS.z + 3);
    this.camera.layers.mask = CAMADAS;
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter });
    this.fundo = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(w, h) });
    this.colar = folha('Fundo', { t: { value: this.fundo.texture }, d: { value: this.fundo.depthTexture } },
      'uniform sampler2D t, d; varying vec2 vUv; void main() { gl_FragColor = texture2D(t, vUv); gl_FragDepth = texture2D(d, vUv).r; }', { depthFunc: THREE.AlwaysDepth });
    this.copia = folha('Rolo', { t: { value: this.rt.texture } },
      'uniform sampler2D t; varying vec2 vUv; void main() { gl_FragColor = vec4(max(texture2D(t, vUv).rgb, 0.0), 1.0); }', { depthTest: false, depthWrite: false });
    this.resumo = new Float32Array(N_LUZ + N_FACHO + N_SOLTAS + cen.uCaps.length);
    this.resumoFundo = this.resumo.slice();
  }

  // nem na menor resolução o jogo anda bem: a webcam filma bem menos
  desacelerar(): void { this.lento = true; }

  // noite nova: nada do que está guardado vale mais
  recomecar(): void { this.desde = this.gravadas; this.vista = this.gravadas - 1; this.quer = 0; this.idade = 9; }

  // dá para ver o monitor daqui? (senão a imagem da live não precisa ser refeita)
  naVista(cam: THREE.PerspectiveCamera): boolean {
    cam.getWorldPosition(this.olho);
    if (this.olho.z < TELA.z || this.olho.distanceToSquared(this.caixa.min) > 90) return false;
    this.mat.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    return this.cone.setFromProjectionMatrix(this.mat).intersectsBox(this.caixa);
  }

  render(renderer: THREE.WebGLRenderer, cena: THREE.Scene, dt: number, ritmo: Ritmo): void {
    this.agora += dt;
    this.idade += dt;
    this.conta++;
    if (dt > 0) this.media += (Math.min(dt, 0.1) - this.media) * 0.03;
    // no máximo um quadro sim, outro não: num computador fraco a live não pode pesar mais que o jogo. As duas faixas
    // se cobrem um pouco: com o jogo no meio do caminho ela não fica trocando de ritmo
    const ideal = 1 / (this.lento ? 8 : 30) / this.media;
    if (ideal > this.cada + 0.25) this.cada++; else if (this.cada > 2 && ideal < this.cada - 0.95) this.cada--;
    if (ritmo === 'parada') return;
    const cada = ritmo === 'meia' ? this.cada * 2 : this.cada, filma = ritmo === 'ja' || this.conta >= cada;
    if (!filma && this.conta !== cada - 1) return;
    // o cenário se refaz um quadro antes da imagem, para o peso não cair todo no mesmo quadro do jogo (menos quando a
    // luz acabou de mudar, ou depois de um tempo sem filmar)
    const prazo = this.prazo();
    if (ritmo === 'ja' || (this.idade >= prazo && (!filma ? prazo > 0 : !prazo || this.idade > 0.5))) this.guardarFundo(renderer, cena);
    if (filma) this.filmar(renderer, cena, ritmo === 'ja' || ritmo === 'vista');
  }

  // De quanto em quanto tempo o cenário precisa ser refeito: a luz mudou de verdade ou o facho da lanterna andou, já
  // (0); a luz mudou pouco, ou um corpo (com a sombra dele) saiu do lugar, logo; com tudo quieto sobra só o vento lá fora.
  private prazo(): number {
    const a = this.resumo, b = this.resumoFundo, { canais, uCaps, comuns } = this.cen, vagar = this.lento ? 2 : 1;
    const ponto = ({ x, y, z }: THREE.Vector4, i: number): void => { a[i] = x; a[i + 1] = y; a[i + 2] = z; };
    a.set(canais.quarto);
    for (const i of [0, 1]) { comuns.uSoltaCor.value[i].toArray(a, 27 + i * 3); ponto(comuns.uSolta.value[i], N_LUZ + N_FACHO + i * 3); }
    comuns.uLanternaCor.value.toArray(a, 33);
    ponto(comuns.uLanterna.value, N_LUZ);
    ponto(comuns.uLanternaDir.value, N_LUZ + 3);
    a.set(uCaps, N_LUZ + N_FACHO + N_SOLTAS);
    let soma = 1e-3, dif = 0;
    for (let i = 0; i < N_LUZ; i++) { soma += b[i]; dif += Math.abs(a[i] - b[i]); }
    if (dif > soma * 0.08 || Math.abs(a[33] - b[33]) > b[33] * 0.05) return 0;
    const andou = (de: number, ate: number): boolean => { for (let i = de; i < ate; i++) if (Math.abs(a[i] - b[i]) > 0.012) return true; return false; };
    const facho = a[33] > 0 && andou(N_LUZ, N_LUZ + N_FACHO);
    if (facho && a[N_LUZ + 5] > -0.3) return 0; // aponta para as paredes que a webcam vê, e não para a mesa
    return vagar / (facho || dif > soma * 0.015 || andou(N_LUZ + N_FACHO, a.length) ? 15 : 3);
  }

  private guardarFundo(renderer: THREE.WebGLRenderer, cena: THREE.Scene): void {
    const alvo = renderer.getRenderTarget();
    this.antes(false);
    this.camera.layers.set(CAMADA_FUNDO);
    renderer.setRenderTarget(this.fundo);
    renderer.render(cena, this.camera);
    renderer.setRenderTarget(alvo);
    this.camera.layers.mask = CAMADAS;
    this.resumoFundo.set(this.resumo);
    this.idade = 0;
  }

  private filmar(renderer: THREE.WebGLRenderer, cena: THREE.Scene, olhada: boolean): void {
    const alvo = renderer.getRenderTarget(), limpa = renderer.autoClear, ceu = cena.background;
    this.conta = 0;
    this.antes(true);
    renderer.setRenderTarget(this.rt);
    this.colar.render(renderer);
    renderer.autoClear = false;
    cena.background = null;
    renderer.render(cena, this.camera);
    cena.background = ceu;
    renderer.autoClear = limpa;
    renderer.setRenderTarget(alvo);
    this.quadros++;
    if (this.atraso > 0.05) this.enrolar(renderer, olhada); else if (this.rolo) { this.rolo.dispose(); this.rolo = null; }
    this.mostrar();
  }

  // Guarda a imagem no rolo e escolhe qual vai para a tela. A cada imagem filmada a tela anda uma, para nenhuma se
  // repetir nem ser pulada; só quando a diferença para o atraso de agora chega perto de uma imagem inteira é que
  // ela segura ou pula uma. No começo da live não há nada guardado: com a tela sendo olhada o atraso cresce tão
  // devagar que não se nota; quando ele olha para outro lado, vai de uma vez.
  private enrolar(renderer: THREE.WebGLRenderer, olhada: boolean): void {
    const { width: w, height: h } = this.rt;
    this.rolo ??= this.novoRolo(renderer, w, h);
    const n = this.horas.length, i = this.gravadas % n, alvo = renderer.getRenderTarget(), passou = this.gravadas ? this.agora - this.horas[(this.gravadas - 1) % n] : 9;
    this.rolo.viewport.set((i % this.colunas) * w, Math.floor(i / this.colunas) * h, w, h);
    this.rolo.scissor.copy(this.rolo.viewport);
    renderer.setRenderTarget(this.rolo);
    this.copia.render(renderer);
    renderer.setRenderTarget(alvo);
    this.horas[i] = this.agora;
    // passou um tempo sem filmar (ele saiu do quarto): o que ficou guardado é de outra hora, e a tela espera
    // na primeira imagem nova, com o quarto ainda vazio
    if (passou > 0.7) this.desde = this.gravadas;
    const ultima = this.gravadas++, primeira = Math.max(this.desde, this.gravadas - n);
    this.quer = Math.min(this.atraso, olhada ? this.quer + Math.min(passou, 0.1) * 0.08 : Math.max(this.quer, this.agora - this.horas[primeira % n]));
    const falta = (k: number): number => this.agora - this.horas[k % n] - this.quer, folga = 0.75 * this.cada * this.media;
    let v = olhada ? Math.max(this.vista + 1, primeira) : primeira;
    while (v < ultima && falta(v) > folga) v++;
    if (falta(v) < -folga && v > primeira) v--;
    this.vista = Math.min(v, ultima);
  }

  private novoRolo(renderer: THREE.WebGLRenderer, w: number, h: number): THREE.WebGLRenderTarget {
    const n = Math.ceil((this.atraso + 0.3) * 34) + 1, max = renderer.capabilities.maxTextureSize;
    this.colunas = Math.min(Math.floor(max / w), Math.ceil(Math.sqrt(n * h / w)));
    const linhas = Math.min(Math.floor(max / h), Math.ceil(n / this.colunas));
    this.horas = new Float64Array(this.colunas * linhas);
    this.gravadas = this.desde = this.quer = 0;
    this.vista = -1;
    const leve = renderer.extensions.has('EXT_color_buffer_float'); // metade da memória
    const rolo = new THREE.WebGLRenderTarget(this.colunas * w, linhas * h, {
      depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
      ...(leve ? { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type } : { type: THREE.HalfFloatType }),
    });
    rolo.scissorTest = true;
    return rolo;
  }

  // há quantos segundos foi filmada a imagem que está na tela
  get atrasoNaTela(): number { return this.rolo && this.vista >= 0 ? this.agora - this.horas[this.vista % this.horas.length] : 0; }

  private mostrar(): void {
    const u = this.tela;
    if (!u) return;
    const l = u.camLadrilho.value as THREE.Vector4;
    if (!this.rolo) { u.tCam.value = this.rt.texture; l.set(0, 0, 1, 1); return; }
    const { width: w, height: h } = this.rt, { width: W, height: H } = this.rolo, i = this.vista % this.horas.length;
    u.tCam.value = this.rolo.texture;
    l.set(((i % this.colunas) * w + 1) / W, (Math.floor(i / this.colunas) * h + 1) / H, (w - 2) / W, (h - 2) / H);
  }
}
