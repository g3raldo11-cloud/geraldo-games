import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { TELA, JANELA, SALA, ASSETS } from '../config';
import type { PresetQualidade } from '../config';
import type { Zona } from './casa';

// Luzes: o monitor é a luz principal (muda de cor com a tela), abajur quente, luar azul pela janela.
//
// Cada luz pesa em TODOS os pixels da tela e deixa cada shader maior (e mais lento de preparar),
// então poucas são de verdade. As lâmpadas dos cômodos e as luzes dos monstros são "virtuais"
// (invisíveis para o desenho) e a cada quadro as mais importantes emprestam posição, cor e força
// para os poucos pontos de luz de verdade.

interface Virtual { luz: THREE.PointLight; zona: Zona | null; peso: number }
interface Ponto { real: THREE.PointLight; dono: Virtual | null; fator: number }
interface Sombra { luz: THREE.SpotLight | THREE.DirectionalLight; dentro: number; fora: number; t: number }

const DIR_LUA = new THREE.Vector3(0.28, 0.52, 0.81).normalize();
const DIR_SOL = new THREE.Vector3(0.55, 0.18, 0.82).normalize();
// a sombra cobre a casa inteira (senão o luar atravessa o telhado dos outros cômodos)
const CENTRO_CASA = new THREE.Vector3(-2.45, 1.2, -1.4);
// camada dos objetos escondidos por estarem em outro cômodo: só as sombras continuam vendo
export const CAMADA_SOMBRA = 5;

export class Luzes {
  lua: THREE.DirectionalLight; // o luar e, no amanhecer, o sol
  monitorArea: THREE.RectAreaLight | null = null;
  monitorSpot: THREE.SpotLight;
  abajur: THREE.PointLight;
  abajurBaixo: THREE.SpotLight;
  hemi: THREE.HemisphereLight;
  corMonitor = new THREE.Color(0.45, 0.55, 0.75);
  brilhoMonitor = 0.4;
  abajurLigado = true;
  piscarAbajur = 0;
  amanhecer = 0;
  private cupula: THREE.MeshStandardMaterial | null = null;
  private lampada: THREE.MeshBasicMaterial | null = null;
  private virtuais: Virtual[] = [];
  private pontos: Ponto[] = [];
  private sombras: Sombra[] = [];
  private deDia = false;
  private v = new THREE.Vector3();

  constructor(private cena: THREE.Scene, preset: PresetQualidade, posAbajur: THREE.Vector3) {
    this.hemi = new THREE.HemisphereLight(0x22304a, 0x0c0907, 0.22);
    cena.add(this.hemi);

    // luar entrando pela janela (vem do sul, de cima)
    this.lua = new THREE.DirectionalLight(0x9db4e6, 1.1);
    this.lua.target.position.copy(CENTRO_CASA);
    this.lua.castShadow = true;
    const tl = preset.sombraLua ? preset.sombra : 1024;
    this.lua.shadow.mapSize.set(tl, tl);
    const sc = this.lua.shadow.camera;
    sc.left = -6.8; sc.right = 6.8; sc.top = 6.2; sc.bottom = -6.2; sc.near = 6; sc.far = 28;
    this.lua.shadow.bias = -0.0006;
    this.lua.shadow.normalBias = 0.02;
    this.lua.shadow.radius = 3;
    cena.add(this.lua, this.lua.target);
    this.posicionarAstro(false);

    // monitor: spot com sombra (a sombra do Pablo na parede) e, nos gráficos altos, luz de área
    if (preset.area) {
      RectAreaLightUniformsLib.init();
      this.monitorArea = new THREE.RectAreaLight(0xffffff, 10, TELA.largura, TELA.altura);
      this.monitorArea.position.set(TELA.x, TELA.centroY, TELA.z + 0.01);
      this.monitorArea.lookAt(TELA.x, TELA.centroY, TELA.z + 5);
      cena.add(this.monitorArea);
    }
    this.monitorSpot = new THREE.SpotLight(0xffffff, 3, 7, 1.15, 1.0, 2);
    this.monitorSpot.position.set(TELA.x, TELA.centroY, TELA.z + 0.03);
    this.monitorSpot.target.position.set(TELA.x, 0.9, 2.0);
    this.monitorSpot.castShadow = true;
    this.monitorSpot.shadow.mapSize.set(preset.sombra / 2, preset.sombra / 2);
    this.monitorSpot.shadow.bias = -0.0008;
    this.monitorSpot.shadow.normalBias = 0.015;
    this.monitorSpot.shadow.radius = 4;
    this.monitorSpot.shadow.camera.near = 0.05;
    this.monitorSpot.shadow.camera.far = 6;
    cena.add(this.monitorSpot, this.monitorSpot.target);

    // abajur: o facho para baixo tem sombra; o brilho em volta é uma luz virtual que só vale
    // quando o quarto está à vista (assim não atravessa a parede para o banheiro)
    this.abajur = new THREE.PointLight(0xffa860, 1.6, 5, 2);
    this.abajur.position.copy(posAbajur);
    cena.add(this.abajur);
    this.registrar(this.abajur, 'quarto');
    this.abajurBaixo = new THREE.SpotLight(0xffb070, 2.2, 3, 1.05, 0.8, 2);
    this.abajurBaixo.position.copy(posAbajur).add(new THREE.Vector3(0, 0.05, 0));
    this.abajurBaixo.target.position.copy(posAbajur).add(new THREE.Vector3(0, -2, 0));
    this.abajurBaixo.castShadow = preset.sombra >= 1024;
    this.abajurBaixo.shadow.mapSize.set(512, 512);
    this.abajurBaixo.shadow.bias = -0.001;
    this.abajurBaixo.shadow.radius = 3;
    this.abajurBaixo.shadow.camera.near = 0.05;
    cena.add(this.abajurBaixo, this.abajurBaixo.target);

    for (let i = 0; i < preset.luzes; i++) {
      const real = new THREE.PointLight(0xffffff, 0, 5, 2);
      real.layers.enableAll();
      cena.add(real);
      this.pontos.push({ real, dono: null, fator: 0 });
    }

    // sombras em rodízio: quase tudo está parado, não precisa redesenhar todas a cada quadro
    const rapido = preset.sombra >= 2048 ? 1 / 20 : 1 / 12;
    this.agendar(this.monitorSpot, rapido, 0.8);
    this.agendar(this.lua, 0.45, 0.12);
    if (this.abajurBaixo.castShadow) this.agendar(this.abajurBaixo, 0.3, 1.5);
    for (const l of [this.hemi, this.lua, this.monitorSpot, this.abajurBaixo, this.monitorArea]) l?.layers.enableAll();
  }

  // sombra que só é redesenhada de tempos em tempos (segundos, com o jogador dentro ou fora de casa)
  agendar(luz: THREE.SpotLight | THREE.DirectionalLight, dentro: number, fora: number): void {
    luz.shadow.autoUpdate = false;
    luz.shadow.needsUpdate = true;
    luz.shadow.camera.layers.enable(1); // o corpo do Pablo
    luz.shadow.camera.layers.enable(CAMADA_SOMBRA);
    this.sombras.push({ luz, dentro, fora, t: 99 });
  }

  // luz que o jogo controla normalmente, mas que só ilumina quando ganha um dos pontos de verdade
  registrar(luz: THREE.PointLight, zona: Zona | null, peso = 1): void {
    luz.visible = false;
    this.virtuais.push({ luz, zona, peso });
  }

  private posicionarAstro(dia: boolean): void {
    this.deDia = dia;
    this.lua.position.copy(CENTRO_CASA).addScaledVector(dia ? DIR_SOL : DIR_LUA, 16);
    this.lua.color.set(dia ? 0xffa25a : 0x9db4e6);
    this.lua.updateMatrixWorld();
    this.lua.shadow.needsUpdate = true;
  }

  ligarMateriaisAbajur(cupula: THREE.Mesh, lampada: THREE.Mesh): void {
    this.cupula = cupula.material as THREE.MeshStandardMaterial;
    this.cupula.emissive = new THREE.Color(0xffa860);
    this.lampada = lampada.material as THREE.MeshBasicMaterial;
  }

  // Reflexos do quarto (a tela acesa, a janela azulada, o abajur), já prontos num arquivo: calcular
  // na hora levava boa parte do carregamento. Se o arquivo faltar, calcula como antes.
  async criarAmbiente(renderer: THREE.WebGLRenderer): Promise<THREE.Texture> {
    try {
      const r = await fetch(`${ASSETS}ambiente.bin`);
      if (!r.ok || !r.body) throw new Error(String(r.status));
      const cru = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      const LADO = 256, NIVEIS = 6;
      const t = new THREE.CubeTexture();
      const niveis: THREE.DataTexture[][] = [];
      let o = 0;
      for (let n = 0; n < NIVEIS; n++) {
        const l = LADO >> n;
        const faces: THREE.DataTexture[] = [];
        for (let f = 0; f < 6; f++) { faces.push(new THREE.DataTexture(new Uint16Array(cru, o, l * l * 4), l, l, THREE.RGBAFormat, THREE.HalfFloatType)); o += l * l * 8; }
        niveis.push(faces);
      }
      if (o !== cru.byteLength) throw new Error('tamanho');
      t.image = niveis[0] as unknown as HTMLImageElement[];
      // o three.js conta os níveis por esta lista, que aqui não inclui o primeiro: um nível a mais, que
      // nunca é lido, acerta a conta
      const l = LADO >> NIVEIS;
      niveis.push(niveis[NIVEIS - 1].map((f) => {
        const de = f.image.data as unknown as Uint16Array, para = new Uint16Array(l * l * 4);
        for (let y = 0; y < l; y++) for (let x = 0; x < l; x++) for (let c = 0; c < 4; c++) para[(y * l + x) * 4 + c] = de[(y * 2 * l * 2 + x * 2) * 4 + c];
        return new THREE.DataTexture(para, l, l, THREE.RGBAFormat, THREE.HalfFloatType);
      }));
      t.mipmaps = niveis.slice(1).map((image) => ({ image })) as unknown as typeof t.mipmaps;
      t.type = THREE.HalfFloatType;
      t.format = THREE.RGBAFormat;
      t.colorSpace = THREE.LinearSRGBColorSpace;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.generateMipmaps = false;
      t.flipY = false;
      (t as unknown as { isPMREMTexture: boolean }).isPMREMTexture = true;
      t.needsUpdate = true;
      return t;
    } catch (e) {
      console.warn('reflexos prontos não carregaram; calculando', e);
      return this.calcularAmbiente(renderer);
    }
  }

  calcularAmbiente(renderer: THREE.WebGLRenderer): THREE.Texture {
    const pm = new THREE.PMREMGenerator(renderer);
    const env = new THREE.Scene();
    const sala = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.65, 3.6), new THREE.MeshBasicMaterial({ color: 0x0b0a09, side: THREE.BackSide }));
    sala.position.y = 1.32;
    env.add(sala);
    const tela = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.8, 2.2) }));
    tela.position.set(TELA.x, TELA.centroY, TELA.z);
    env.add(tela);
    const jan = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.15), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.08, 0.12, 0.22), side: THREE.DoubleSide }));
    jan.position.set((JANELA.x0 + JANELA.x1) / 2, 1.5, SALA.z1 - 0.01);
    env.add(jan);
    const abj = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 0.8, 0.35) }));
    abj.position.set(0.9, 1.0, -1.53);
    env.add(abj);
    const rt = pm.fromScene(env, 0.02, 0.1, 20);
    pm.dispose();
    return rt.texture;
  }

  atualizar(dt: number, tempo: number, reduzirFlashes: boolean): void {
    // monitor
    const lum = Math.max(0.05, this.brilhoMonitor);
    const fade = 1 - this.amanhecer * 0.6;
    if (this.monitorArea) {
      this.monitorArea.color.copy(this.corMonitor);
      this.monitorArea.intensity = 26 * lum * fade;
    }
    this.monitorSpot.color.copy(this.corMonitor);
    this.monitorSpot.intensity = (this.monitorArea ? 5.5 : 8) * lum * fade;

    // abajur (com tremida quando algo está errado)
    let fator = this.abajurLigado ? 1 : 0;
    if (this.piscarAbajur > 0 && this.abajurLigado) {
      this.piscarAbajur = Math.max(0, this.piscarAbajur - dt);
      const n = Math.sin(tempo * 47) * Math.sin(tempo * 13.3) * Math.sin(tempo * 5.1);
      fator *= reduzirFlashes ? 0.75 + 0.15 * n : (n > 0.1 ? 1 : 0.15);
    }
    this.abajur.intensity = 1.6 * fator;
    this.abajurBaixo.intensity = 2.4 * fator;
    if (this.cupula) this.cupula.emissiveIntensity = 0.55 * fator;
    if (this.lampada) this.lampada.color.setRGB(1.0 * fator + 0.05, 0.92 * fator + 0.04, 0.75 * fator + 0.03);

    // amanhecer: a lua se apaga e a mesma luz volta como o sol
    const a = this.amanhecer;
    const dia = a > 0.4;
    if (dia !== this.deDia) this.posicionarAstro(dia);
    this.lua.intensity = dia ? 2.6 * a * Math.min(1, (a - 0.4) / 0.25) : 1.1 * (1 - a / 0.4);
    this.hemi.intensity = 0.22 + a * 0.9;
    this.hemi.color.setRGB(0.13 + a * 0.5, 0.19 + a * 0.38, 0.29 + a * 0.2);
    if (this.cena.fog instanceof THREE.FogExp2) {
      this.cena.fog.color.setRGB(0.02 + a * 0.55, 0.028 + a * 0.42, 0.045 + a * 0.32);
    }
  }

  // entrega os pontos de luz de verdade para as lâmpadas mais importantes à vista
  distribuir(dt: number, olho: THREE.Vector3, aVista: (z: Zona) => boolean): void {
    const nota = (q: Virtual): number => {
      if (q.luz.intensity < 0.01 || (q.zona && !aVista(q.zona))) return 0;
      return q.peso * q.luz.intensity / (1 + q.luz.getWorldPosition(this.v).distanceToSquared(olho) * 0.25);
    };
    const escolhidas = this.virtuais.map((q) => ({ q, n: nota(q) })).filter((x) => x.n > 0).sort((x, y) => y.n - x.n).slice(0, this.pontos.length).map((x) => x.q);
    const passo = Math.min(1, dt * 7);
    for (const p of this.pontos) {
      const fica = p.dono !== null && escolhidas.includes(p.dono);
      if (!fica) {
        p.fator -= passo;
        if (p.fator <= 0 || !p.dono) {
          p.fator = 0;
          p.dono = escolhidas.find((q) => !this.pontos.some((o) => o.dono === q)) ?? null;
        }
      } else p.fator = Math.min(1, p.fator + passo);
      if (!p.dono) { p.real.intensity = 0; continue; }
      const l = p.dono.luz;
      l.getWorldPosition(p.real.position);
      p.real.color.copy(l.color);
      p.real.distance = l.distance;
      p.real.decay = l.decay;
      p.real.intensity = l.intensity * p.fator;
    }
  }

  // escolhe no máximo uma sombra por quadro para redesenhar; devolve true se alguma precisa
  girarSombras(dt: number, fora: boolean): boolean {
    let melhor: Sombra | null = null, atraso = 1, forcada = false;
    for (const s of this.sombras) {
      s.t += dt;
      if (s.luz.shadow.needsUpdate) { forcada = true; s.t = 0; continue; }
      if (s.luz.intensity < 0.005) continue;
      const k = s.t / (fora ? s.fora : s.dentro);
      if (k >= atraso) { atraso = k; melhor = s; }
    }
    if (melhor) { melhor.luz.shadow.needsUpdate = true; melhor.t = 0; }
    return forcada || melhor !== null;
  }

  refazerSombras(): void { for (const s of this.sombras) s.luz.shadow.needsUpdate = true; }
}
