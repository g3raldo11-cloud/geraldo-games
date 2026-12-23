import * as THREE from 'three';
import type { Renderizador } from './renderizador';

// Preparo da cena. A placa monta os shaders em paralelo e a página só pergunta se já acabou, sem
// ficar parada esperando: era isso que congelava o carregamento.
// Primeiro vai o que aparece no começo da noite (quarto, Pablo, janela); monstros, resto da casa e
// floresta ficam para depois, aos pedaços, enquanto a pessoa está no menu ou já jogando.

const MASCARA_JOGO = 0b111; // camadas que o jogador e a webcam enxergam
const CAMADA_PREPARO = 6;
const espera = (ms = 0): Promise<void> => new Promise((r) => { window.setTimeout(r, ms); });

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
    if (gl.clientWaitSync(s, 0, 0) !== gl.TIMEOUT_EXPIRED) break;
    await espera(6);
  }
  gl.deleteSync(s);
}

export class Preparo {
  private depois: THREE.Object3D[] = [];
  private feitas = new Set<THREE.Texture>();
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

  // o que o começo da noite precisa; devolve quando dá para jogar sem engasgo
  async essencial(aoAndar: (f: number) => void): Promise<void> {
    const agora: THREE.Object3D[] = [];
    this.cena.traverse((o) => {
      // toda luz ligada precisa valer também para a câmera de preparo (senão o shader sai outro)
      if ((o as THREE.Light).isLight && o.visible) o.layers.enable(CAMADA_PREPARO);
      if ((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints || (o as THREE.Sprite).isSprite || (o as THREE.Line).isLine) (aparece(o) ? agora : this.depois).push(o);
    });
    this.prontas = agora.length;
    await this.montar(agora, aoAndar, () => 0);
  }

  // o resto, sem pressa: "folga" diz quantos milissegundos descansar entre os pedaços
  async resto(folga: () => number): Promise<void> {
    await this.montar(this.depois, () => { /* sem barra */ }, folga);
    this.depois = [];
  }

  private async montar(objs: THREE.Object3D[], aoAndar: (f: number) => void, folga: () => number): Promise<void> {
    const r = this.rend.renderer;
    // 1) pede todos os shaders de uma vez: quanto antes entram na fila, antes ficam prontos
    let t0 = performance.now();
    for (let i = 0; i < objs.length; i++) {
      this.rend.comAlvo(() => r.compile(objs[i], this.camCompila, this.cena));
      if (performance.now() - t0 > 10) { aoAndar(0.3 * (i / objs.length)); await espera(folga()); t0 = performance.now(); }
    }
    const progs = [...(r.info.programs ?? [])] as unknown as { isReady(): boolean }[];
    // 2) imagens para a placa, poucas por vez
    const imgs = texturasDe(objs, this.feitas);
    t0 = performance.now();
    for (let i = 0; i < imgs.length; i++) {
      r.initTexture(imgs[i]);
      if (performance.now() - t0 > 8) { aoAndar(0.3 + 0.2 * (i / imgs.length)); await espera(folga()); t0 = performance.now(); }
    }
    // 3) espera os shaders
    for (const lim = performance.now() + 120000; performance.now() < lim;) {
      const prontos = progs.reduce((s, p) => s + (p.isReady() ? 1 : 0), 0);
      aoAndar(0.5 + 0.3 * (prontos / Math.max(1, progs.length)));
      if (prontos === progs.length) break;
      await espera(50);
    }
    // 4) desenha cada coisa uma vez fora da tela: a primeira aparição não engasga
    const N = 6;
    for (let i = 0; i < objs.length; i += N) {
      this.rend.comAlvo(() => this.desenhar(objs.slice(i, i + N)));
      await placaLivre(r);
      aoAndar(0.8 + 0.2 * Math.min(1, (i + N) / objs.length));
      await espera(folga());
    }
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
    const r = this.rend.renderer, auto = r.autoClear, sombra = r.shadowMap.needsUpdate;
    r.autoClear = false;
    r.shadowMap.needsUpdate = false;
    try { r.render(this.cena, this.camDesenha); } finally {
      r.autoClear = auto;
      r.shadowMap.needsUpdate = sombra;
      for (const f of volta.reverse()) f();
    }
  }
}
