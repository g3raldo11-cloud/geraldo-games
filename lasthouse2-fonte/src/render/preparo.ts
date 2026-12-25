import * as THREE from 'three';
import type { Renderizador } from './renderizador';
import { CAMADA_ALVO } from '../mundo/alvos';

// Preparo da cena. A placa monta os shaders em paralelo e a página só pergunta se já acabou, sem
// ficar parada esperando: era isso que congelava o carregamento.
// Primeiro vai o que aparece no começo da noite (quarto, Pablo, janela). O resto da casa, os monstros e a
// floresta ficam para depois, aos pedaços, enquanto a pessoa está no menu ou já jogando.

const MASCARA_JOGO = 0b111; // camadas que o jogador e a webcam enxergam
const CAMADA_PREPARO = 6;

// Pausa curta. O navegador atrasa os timers de uma aba escondida para um por segundo (carregar levaria
// minutos se a pessoa trocasse de aba): as pausas sem tempo certo usam mensagens, que não atrasam.
const canal = new MessageChannel();
const naEspera: (() => void)[] = [];
canal.port1.onmessage = () => naEspera.shift()?.();
const espera = (ms = 0): Promise<void> => new Promise((r) => {
  if (ms && !(document.hidden && ms < 50)) { window.setTimeout(r, ms); return; }
  naEspera.push(r);
  canal.port2.postMessage(0);
});

function aparece(o: THREE.Object3D): boolean {
  if (!(o.layers.mask & MASCARA_JOGO)) return false;
  for (let q: THREE.Object3D | null = o; q; q = q.parent) if (!q.visible) return false;
  return true;
}

function texturasDe(objs: THREE.Object3D[], jaForam: Set<THREE.Texture>): THREE.Texture[] {
  const lista: THREE.Texture[] = [];
  for (const o of objs) {
    const m = (o as THREE.Mesh).material;
    for (const mat of Array.isArray(m) ? m : [m]) {
      for (const v of Object.values(mat)) {
        const t = v as THREE.Texture | null;
        if (!t?.isTexture || t.isRenderTargetTexture || !t.image || jaForam.has(t)) continue;
        jaForam.add(t);
        lista.push(t);
      }
    }
  }
  return lista;
}

// espera a placa terminar o que já foi pedido, sem travar a página
export async function placaLivre(r: THREE.WebGLRenderer, limite = 20000): Promise<void> {
  const gl = r.getContext() as WebGL2RenderingContext;
  const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!s) return;
  gl.flush();
  for (const t0 = performance.now(); performance.now() - t0 < limite;) {
    await espera(performance.now() - t0 < 4 ? 0 : 5);
    if (gl.clientWaitSync(s, 0, 0) !== gl.TIMEOUT_EXPIRED) break;
  }
  gl.deleteSync(s);
}

const desenhavel = (o: THREE.Object3D): boolean =>
  !o.layers.isEnabled(CAMADA_ALVO) && ((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints || (o as THREE.Sprite).isSprite || (o as THREE.Line).isLine);
const NADA = (): void => { /* sem barra */ };
// as árvores e o chão lá fora só aparecem quando as imagens deles chegarem
const doQuintal = (o: THREE.Object3D): boolean => { const d = ((o as THREE.Mesh).material as THREE.ShaderMaterial).defines; return !!d && ('INSTANCIA' in d || 'CHAO' in d); };
// o que ninguém nota que falta no primeiro instante: o quintal, o interior da boca do Pablo e as roupas dentro do
// guarda-roupa fechado (marcadas com userData.esperar)
const podeEsperar = (o: THREE.Object3D): boolean => {
  if (o.name === 'boca' || doQuintal(o)) return true;
  for (let q: THREE.Object3D | null = o; q; q = q.parent) if (q.userData.esperar) return true;
  return false;
};

export class Preparo {
  private depois: THREE.Object3D[] = [];
  private guardadas = new Map<THREE.Object3D, number>(); // peças escondidas até ficarem prontas → camadas de verdade
  private pedidos = new WeakSet<THREE.Object3D>(); // peças com o shader já pedido
  private feitas = new Set<THREE.Texture>();
  private usados = new Set<unknown>(); // shaders que já desenharam alguma coisa
  private camCompila = new THREE.PerspectiveCamera();
  private camDesenha = new THREE.PerspectiveCamera(100, 1, 0.01, 500);

  constructor(private rend: Renderizador, private cena: THREE.Scene, camera: THREE.PerspectiveCamera) {
    this.camCompila.copy(camera, false);
    this.camCompila.layers.enableAll();
    this.camDesenha.position.set(0, 60, 0);
    this.camDesenha.lookAt(0, 0, 0);
    this.camDesenha.layers.set(CAMADA_PREPARO);
    this.camDesenha.updateMatrixWorld();
  }

  prontas = 0; // quantas peças entraram na primeira leva

  // separa o que o começo da noite mostra do que pode ficar para depois
  private separar(): THREE.Object3D[] {
    const agora: THREE.Object3D[] = [];
    this.depois = [];
    this.cena.traverse((o) => {
      // toda luz ligada precisa valer também para a câmera de preparo (senão o shader sai outro)
      if ((o as THREE.Light).isLight && o.visible) o.layers.enable(CAMADA_PREPARO);
      if (!desenhavel(o)) return;
      // cada shader a menos aqui é o jogo abrindo mais cedo; estas peças são as primeiras da fila de depois
      if (!this.guardadas.has(o) && aparece(o) && podeEsperar(o)) this.guardar([o]);
      (aparece(o) ? agora : this.depois).push(o);
    });
    return agora;
  }

  // some com as peças até o lote delas ficar pronto
  guardar(objs: THREE.Object3D[]): void { for (const o of objs) if (!this.guardadas.has(o)) { this.guardadas.set(o, o.layers.mask); o.layers.mask = 0; } }
  quintal(): THREE.Object3D[] { return [...this.guardadas.keys()].filter(doQuintal); }

  // os shaders entram na fila da placa e ela trabalha enquanto o resto baixa
  async pedir(raizes: THREE.Object3D[]): Promise<void> { await this.pedirShaders(this.pecasDe(raizes), NADA, () => 0); }

  // o que o começo da noite precisa; devolve quando dá para jogar sem engasgo
  async essencial(aoAndar: (f: number) => void): Promise<void> {
    const agora = this.separar();
    this.prontas = agora.length;
    await this.montar(agora, aoAndar, () => 0);
  }

  // o resto do que já está na casa, em lotes: entre um e outro pode entrar uma coisa mais urgente
  lotes(): THREE.Object3D[][] {
    const l: THREE.Object3D[][] = [], resto = this.depois.filter((o) => !this.guardadas.has(o)), perto = [...this.guardadas.keys()].filter((o) => !doQuintal(o));
    if (perto.length) l.push(perto);
    for (let i = 0; i < resto.length; i += 40) l.push(resto.slice(i, i + 40));
    this.depois = [];
    return l;
  }

  // sem pressa: "folga" diz quantos milissegundos descansar entre os pedaços (zero no menu)
  async lote(objs: THREE.Object3D[], folga: () => number): Promise<void> {
    try { await this.montar(objs, NADA, folga); } finally {
      for (const o of objs) {
        const m = this.guardadas.get(o);
        if (m !== undefined) { o.layers.mask = m; this.guardadas.delete(o); }
      }
    }
  }

  // peças que acabaram de chegar (ainda escondidas)
  async pecas(raizes: THREE.Object3D[], folga: () => number): Promise<void> {
    await this.montar(this.pecasDe(raizes), NADA, folga);
  }
  private pecasDe(raizes: THREE.Object3D[]): THREE.Object3D[] {
    const objs: THREE.Object3D[] = [];
    for (const r of raizes) r.traverse((o) => { if (desenhavel(o)) objs.push(o); });
    return objs;
  }

  // o brilho em volta das luzes são oito shaders: eles são montados com o jogo já aberto
  async brilho(): Promise<void> {
    const b = this.rend.bloom, r = this.rend.renderer;
    if (!b || this.rend.comBrilho) return;
    const g = new THREE.Group(), plano = new THREE.PlaneGeometry(2, 2);
    for (const m of [b.materialHighPassFilter, ...b.separableBlurMaterials, b.compositeMaterial, b.blendMaterial]) g.add(new THREE.Mesh(plano, m));
    this.rend.comAlvo(() => r.compile(g, this.camCompila));
    await this.esperarShaders(NADA);
    plano.dispose();
    this.rend.comBrilho = true;
  }

  private async esperarShaders(aoAndar: (f: number) => void): Promise<void> {
    const progs = [...(this.rend.renderer.info.programs ?? [])] as unknown as { isReady(): boolean }[];
    for (const lim = performance.now() + 120000; performance.now() < lim;) {
      const prontos = progs.reduce((s, p) => s + (p.isReady() ? 1 : 0), 0);
      aoAndar(prontos / Math.max(1, progs.length));
      if (prontos === progs.length) return;
      await espera(20);
    }
  }

  private async pedirShaders(objs: THREE.Object3D[], aoAndar: (f: number) => void, folga: () => number): Promise<void> {
    const r = this.rend.renderer;
    let t0 = performance.now();
    for (let i = 0; i < objs.length; i++) {
      const o = objs[i];
      if (this.pedidos.has(o)) continue;
      this.pedidos.add(o);
      this.rend.comAlvo(() => {
        // quem é cortado por um plano (a Stef saindo da tela) tem shader próprio; aqui o three.js só conta
        // os planos que valem para a cena toda
        const m = (o as THREE.Mesh).material as THREE.Material;
        r.clippingPlanes = m.clippingPlanes ?? [];
        r.compile(o, this.camCompila, this.cena);
        r.clippingPlanes = [];
      });
      if (performance.now() - t0 > 10) { aoAndar(i / objs.length); await espera(folga()); t0 = performance.now(); }
    }
  }

  private async montar(objs: THREE.Object3D[], aoAndar: (f: number) => void, folga: () => number): Promise<void> {
    const r = this.rend.renderer;
    // 1) pede todos os shaders de uma vez: quanto antes entram na fila, antes ficam prontos
    await this.pedirShaders(objs, (f) => aoAndar(0.2 * f), folga);
    // 2) imagens para a placa, poucas por vez
    const imgs = texturasDe(objs, this.feitas);
    let t0 = performance.now();
    for (let i = 0; i < imgs.length; i++) {
      r.initTexture(imgs[i]);
      if (performance.now() - t0 > 8) { aoAndar(0.2 + 0.1 * (i / imgs.length)); await espera(folga()); t0 = performance.now(); }
    }
    // 3) espera os shaders
    await this.esperarShaders((f) => aoAndar(0.3 + 0.5 * f));
    // 4) desenha cada coisa uma vez fora da tela: a primeira aparição não engasga. No menu os grupos
    // crescem enquanto a placa dá conta depressa
    for (let i = 0, n = 6; i < objs.length;) {
      const t = performance.now();
      const grupo = folga() ? this.juntar(objs, i) : objs.slice(i, i + n);
      for (const o of grupo) this.usados.add(this.programa(o));
      this.rend.comAlvo(() => this.desenhar(grupo));
      await placaLivre(r);
      const levou = performance.now() - t;
      i += grupo.length;
      if (levou > 40) n = 6; else if (levou < 12 && !folga()) n = Math.min(48, n * 2);
      aoAndar(0.8 + 0.2 * Math.min(1, i / objs.length));
      await espera(folga());
    }
  }

  // Jogando: muita peça pequena de uma vez, mas um shader novo por vez (é o que pode engasgar)
  private juntar(objs: THREE.Object3D[], de: number): THREE.Object3D[] {
    const g: THREE.Object3D[] = [];
    const novos = new Set<unknown>();
    let pontos = 0;
    for (let i = de; i < objs.length && g.length < 32; i++) {
      const p = this.programa(objs[i]);
      if (!this.usados.has(p)) novos.add(p);
      pontos += ((objs[i] as THREE.Mesh).geometry.getAttribute('position') as THREE.BufferAttribute | undefined)?.count ?? 0;
      if (g.length && (novos.size > 1 || pontos > 50000)) break;
      g.push(objs[i]);
    }
    return g;
  }

  private programa(o: THREE.Object3D): unknown {
    const m = (o as THREE.Mesh).material;
    return (this.rend.renderer.properties.get(Array.isArray(m) ? m[0] : m) as { currentProgram?: unknown }).currentProgram;
  }

  private desenhar(objs: THREE.Object3D[]): void {
    const volta: (() => void)[] = [];
    for (const o of objs) {
      const m = o.layers.mask, f = o.frustumCulled;
      o.layers.set(CAMADA_PREPARO);
      o.frustumCulled = false;
      volta.push(() => { o.layers.mask = m; o.frustumCulled = f; });
      for (let q: THREE.Object3D | null = o; q; q = q.parent) {
        if (q.visible) continue;
        const dono = q;
        dono.visible = true;
        volta.push(() => { dono.visible = false; });
      }
    }
    const r = this.rend.renderer, auto = r.autoClear;
    r.autoClear = false;
    try { r.render(this.cena, this.camDesenha); } finally {
      r.autoClear = auto;
      for (const f of volta.reverse()) f();
    }
  }
}
