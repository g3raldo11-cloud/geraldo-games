import * as THREE from 'three';
import { Humano, POSE_EM_PE, aplicarPose } from '../personagens/humano';
import { poseAndando } from '../personagens/andar';
import { caixaPizza } from '../mundo/casa';
import type { MotorAudio, Som } from '../audio/motor';
import { amortecerAngulo, clamp } from '../util';

// NEEX: o entregador de pizza que o Bennet humilhou numa pegadinha.
// Anda, para na porta com a caixa de pizza, fala, corre atrás do jogador e dá o susto.

export type ModoNeex = 'oculto' | 'parado' | 'andando' | 'correndo' | 'susto';

const EIXO_X = new THREE.Vector3(1, 0, 0);

export class Neex {
  modo: ModoNeex = 'oculto';
  pos = new THREE.Vector3();
  rumo = 0;
  rumoAlvo = 0;
  velocidade = 0;
  private faseAndar = 0;
  private passoAnt = 0;
  segurandoCaixa = true;
  caixa: THREE.Group;
  alvoOlhar: THREE.Vector3 | null = null;
  boca = 0;
  raiva = 0;
  luz = new THREE.PointLight(0xffd2a8, 0, 3.4, 2);
  luzForca = 0;
  // o jogo liga isto ao mapa de colisão (a luz do rosto não pode passar da parede)
  enxerga: (a: THREE.Vector3, b: THREE.Vector3) => boolean = () => true;
  chao: (x: number, z: number) => number = () => 0;
  aoPasso: ((pos: THREE.Vector3, correndo: boolean) => void) | null = null;
  private tornozelo = 0.08;
  private sumindo = -1;
  private fala: Som | null = null;
  // susto
  private sustoCam: THREE.Camera | null = null;
  private sustoDist = 1;
  private sustoT = 0;
  private vTmp = new THREE.Vector3();
  private vTmp2 = new THREE.Vector3();

  constructor(public h: Humano, private audio: MotorAudio) {
    h.prenderNaCabeca('bone');
    h.raiz.visible = false;
    h.raiz.traverse((o) => { o.frustumCulled = false; });
    this.caixa = caixaPizza();
    this.caixa.scale.setScalar(1);
    h.raiz.add(this.caixa);
    // tornozelo na pose em pé
    h.raiz.position.set(0, 0, 0);
    h.resetarPose();
    aplicarPose(h, POSE_EM_PE);
    h.raiz.updateMatrixWorld(true);
    this.tornozelo = Math.min(h.posOsso('foot.L').y, h.posOsso('foot.R').y);
    h.resetarPose();
  }

  adicionarLuz(cena: THREE.Scene): void { cena.add(this.luz); }

  get visivel(): boolean { return this.h.raiz.visible; }

  mostrar(x: number, z: number, rumo: number): void {
    this.pos.set(x, this.chao(x, z), z);
    this.rumo = this.rumoAlvo = rumo;
    this.modo = 'parado';
    this.velocidade = 0;
    this.sumindo = -1;
    this.h.raiz.visible = true;
    this.raiva = 0;
    this.boca = 0;
  }

  sumir(): void {
    this.modo = 'oculto';
    this.h.raiz.visible = false;
    this.luz.intensity = 0;
    this.luzForca = 0;
    this.sumindo = -1;
    this.fala?.parar(0.1);
    this.fala = null;
    this.sustoCam = null;
  }

  // some piscando (a luz falha e ele não está mais lá)
  desaparecer(): void { if (this.sumindo < 0 && this.visivel) this.sumindo = 0; }

  cabeca(alvo = new THREE.Vector3()): THREE.Vector3 { return this.h.posOsso('head', alvo); }

  falar(id: string, volume = 1, filtro?: number): Som | null {
    this.fala?.parar(0.1);
    const s = this.audio.tocar(id, { pos: this.cabeca(this.vTmp).clone(), volume, bus: 'vozes', distRef: 1.4, analisar: false, filtro });
    this.fala = s;
    if (s) s.fonte.addEventListener('ended', () => { if (this.fala === s) this.fala = null; });
    return s;
  }

  // anda em direção a um ponto (o chamador decide a velocidade); devolve a distância que falta
  irPara(alvo: THREE.Vector3, vel: number, dt: number, desvio: [number, number] = [0, 0]): number {
    let dx = alvo.x - this.pos.x, dz = alvo.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.02) { this.velocidade = 0; return d; }
    dx /= d; dz /= d;
    let mx = dx + desvio[0], mz = dz + desvio[1];
    const n = Math.hypot(mx, mz) || 1;
    mx /= n; mz /= n;
    this.velocidade += (vel - this.velocidade) * Math.min(1, dt * 4);
    const passo = Math.min(d, this.velocidade * dt);
    this.pos.x += mx * passo;
    this.pos.z += mz * passo;
    this.rumoAlvo = Math.atan2(mx, mz);
    this.modo = vel > 1.9 ? 'correndo' : 'andando';
    return d - passo;
  }

  parar(): void { if (this.modo === 'andando' || this.modo === 'correndo') this.modo = 'parado'; this.velocidade = 0; }

  virarPara(p: THREE.Vector3): void { this.rumoAlvo = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); }

  // jumpscare: a cara dele colada na câmera
  mostrarSusto(cam: THREE.Camera, dist: number, t: number): void {
    this.sustoCam = cam;
    this.sustoDist = dist;
    this.sustoT = t;
    this.modo = 'susto';
    this.h.raiz.visible = true;
    this.sumindo = -1;
  }

  atualizar(dt: number, tempo: number): void {
    const h = this.h;
    // sumindo: pisca até apagar (o tempo corre mesmo nos quadros em que ele está apagado)
    if (this.sumindo >= 0) {
      this.sumindo += dt;
      h.raiz.visible = Math.sin(this.sumindo * 55) > -0.2 || this.sumindo < 0.15;
      if (this.sumindo > 0.75) { this.sumir(); return; }
    } else if (!h.raiz.visible) { this.luz.intensity = 0; return; }
    this.rumo = amortecerAngulo(this.rumo, this.rumoAlvo, this.modo === 'correndo' ? 9 : 6, dt);
    // posição da raiz
    if (this.modo === 'susto' && this.sustoCam) {
      const cam = this.sustoCam;
      const f = cam.getWorldDirection(this.vTmp);
      const fh = this.vTmp2.set(f.x, 0, f.z).normalize();
      this.pos.set(cam.position.x + fh.x * (this.sustoDist + 0.35), 0, cam.position.z + fh.z * (this.sustoDist + 0.35));
      this.rumo = this.rumoAlvo = Math.atan2(-fh.x, -fh.z);
    }
    this.pos.y = this.chao(this.pos.x, this.pos.z);
    h.raiz.position.copy(this.pos);
    h.raiz.rotation.set(0, this.rumo, 0);
    h.resetarPose();
    aplicarPose(h, POSE_EM_PE);
    // passada
    const movendo = this.modo === 'andando' || this.modo === 'correndo';
    const ritmo = movendo ? clamp(this.velocidade / 1.3, 0, 2) : 0;
    if (movendo) this.faseAndar += dt * this.velocidade * (this.modo === 'correndo' ? 2.15 : 2.7);
    if (ritmo > 0.05) poseAndando(h, this.faseAndar, ritmo, { bracos: !this.segurandoCaixa });
    else h.girar('spine02', EIXO_X, Math.sin(tempo * 1.4) * 0.015);
    // segurando a caixa com as duas mãos, na frente da barriga
    this.caixa.visible = this.segurandoCaixa && this.modo !== 'susto';
    if (this.segurandoCaixa && this.modo !== 'susto') {
      for (const [l, s] of [['L', 1], ['R', -1]] as const) {
        h.apontar(`clavicle.${l}`, s, 0.02, 0.12);
        h.apontar(`upperarm01.${l}`, 0.2 * s, -0.75, 0.55);
        h.apontar(`upperarm02.${l}`, 0.2 * s, -0.75, 0.55);
        h.apontar(`lowerarm01.${l}`, -0.12 * s, -0.08, 1);
        h.apontar(`lowerarm02.${l}`, -0.12 * s, -0.08, 1);
        h.apontar(`wrist.${l}`, -0.2 * s, -0.25, 1);
      }
      this.caixa.position.set(0, 1.0 + Math.sin(this.faseAndar * 2) * 0.01 * ritmo, 0.36);
      this.caixa.rotation.set(0, 0, 0);
    }
    if (this.modo === 'susto') {
      // braços para a frente, mãos abertas na sua direção
      for (const [l, s] of [['L', 1], ['R', -1]] as const) {
        h.apontar(`clavicle.${l}`, s, 0.2, 0.25);
        h.apontar(`upperarm01.${l}`, 0.4 * s, 0.25, 1);
        h.apontar(`upperarm02.${l}`, 0.4 * s, 0.25, 1);
        h.apontar(`lowerarm01.${l}`, 0.15 * s, 0.35, 1);
        h.apontar(`lowerarm02.${l}`, 0.15 * s, 0.35, 1);
      }
      for (const n of ['spine04', 'spine03', 'spine02']) h.girar(n, EIXO_X, 0.12);
    }
    // pés no chão
    h.raiz.updateMatrixWorld(true);
    const pe = Math.min(h.posOsso('foot.L', this.vTmp).y, h.posOsso('foot.R', this.vTmp2).y);
    h.raiz.position.y += this.pos.y + this.tornozelo - pe;
    h.raiz.updateMatrixWorld(true);
    // susto: cabeça exatamente na frente da câmera, tremendo
    if (this.modo === 'susto' && this.sustoCam) {
      const cam = this.sustoCam;
      const f = cam.getWorldDirection(this.vTmp);
      const alvo = this.vTmp2.copy(cam.position).addScaledVector(f, this.sustoDist).add(new THREE.Vector3(0, -0.08, 0));
      const cab = h.posOsso('head', new THREE.Vector3());
      const d = alvo.sub(cab);
      d.add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.03 * (1 - Math.min(1, this.sustoT / 1.3))));
      h.raiz.position.add(d);
      h.raiz.updateMatrixWorld(true);
      h.encararPonto(cam.position, new THREE.Vector3(Math.sin(tempo * 60) * 0.25, 1, 0).normalize());
      h.dobrar('jaw', 0.55 + Math.sin(tempo * 45) * 0.08);
    } else if (this.alvoOlhar) {
      h.olharPara(this.alvoOlhar, 0.9, 1.2, 0.7);
    }
    // rosto
    const r = this.raiva;
    const susto = this.modo === 'susto' ? 1 : 0;
    h.expressao({
      browDownLeft: 0.25 + r * 0.6 + susto * 0.5, browDownRight: 0.25 + r * 0.6 + susto * 0.5,
      browInnerUp: 0.15 * (1 - r),
      eyeWideLeft: 0.35 + susto * 0.6, eyeWideRight: 0.35 + susto * 0.6,
      mouthPressLeft: 0.3 * (1 - susto), mouthPressRight: 0.3 * (1 - susto),
      noseSneerLeft: r * 0.5 + susto * 0.7, noseSneerRight: r * 0.5 + susto * 0.7,
      mouthUpperUpLeft: susto * 0.7, mouthUpperUpRight: susto * 0.7,
      jawOpen: susto * 0.8,
    });
    h.lingua = susto * 0.55;
    h.boca = this.fala ? 0.25 + 0.35 * Math.abs(Math.sin(tempo * 14)) : 0;
    h.atualizarRosto(dt);
    if (this.fala) this.fala.mover(this.cabeca(this.vTmp));
    // passos
    if (movendo) {
      const k = Math.floor(this.faseAndar / Math.PI);
      if (k !== this.passoAnt) { this.passoAnt = k; this.aoPasso?.(this.pos, this.modo === 'correndo'); }
    }
    // luz fraca na frente do rosto (para ele aparecer no escuro, sem estragar o susto)
    const cab = h.posOsso('head', this.vTmp);
    this.luz.position.set(cab.x + Math.sin(this.rumo) * 0.45, cab.y - 0.15, cab.z + Math.cos(this.rumo) * 0.45);
    // sem atravessar parede ou porta: se tiver algo entre o rosto e a luz, ela fica colada no rosto
    if (!this.enxerga(cab, this.luz.position)) this.luz.position.set(cab.x + Math.sin(this.rumo) * 0.12, cab.y - 0.1, cab.z + Math.cos(this.rumo) * 0.12);
    this.luz.intensity += (this.luzForca - this.luz.intensity) * Math.min(1, dt * 4);
  }
}
