import * as THREE from 'three';
import { CADEIRA_POS, TELA } from '../config';
import { Mundo } from '../mundo/colisao';
import { amortecer, amortecerAngulo, anguloDif, clamp, suave } from '../util';

// Controle em primeira pessoa: sentado na cadeira giratória, usando o PC ou andando pelo quarto.

export type Modo = 'sentado' | 'pc' | 'em_pe' | 'cinematica';

const LIMITE_CABECA = 1.25; // quanto a cabeça gira antes de a cadeira girar junto
const ALTURA_OLHO_EM_PE = 1.6;

// com o Shift apertado o teclado manda "&" no lugar do 7: para os números vale a tecla, não o sinal
const nomeDaTecla = (e: KeyboardEvent): string => /^Digit\d$/.test(e.code) ? e.code[5] : e.key.toLowerCase();

export class Jogador {
  camera: THREE.PerspectiveCamera;
  modo: Modo = 'sentado';
  cadeiraYaw = 0;
  cabecaYaw = 0;
  pitch = -0.08;
  pos = new THREE.Vector3(CADEIRA_POS.x, 0, CADEIRA_POS.z);
  yawEmPe = 0;
  velocidade = 0;
  passoFase = 0;
  cadeiraTravada = false;
  private girarParaPC = false;
  private transicao = 0; // 0..1 (anima sentar/levantar/entrar no PC)
  private camDe = new THREE.Vector3();
  private quatDe = new THREE.Quaternion();
  private teclas = new Set<string>();
  private zoom = false;
  sensibilidade = 1;
  mundo = new Mundo();
  correndo = false;
  lanterna = false;
  travarPasso = false; // conversa na porta: dá para olhar, não para andar
  bloqueado = false; // pausa/telas
  respiracao = 0;
  tremor = 0;
  abalo = 0; // o corpo inteiro treme do susto, em qualquer modo
  inclinarPC = 0;
  aoClicar: (() => void) | null = null;
  aoBotaoDireito: (() => void) | null = null;
  aoTecla: ((k: string) => void) | null = null;
  aoMoverMousePC: ((dx: number, dy: number) => void) | null = null;
  aoPasso: (() => void) | null = null;
  private ultimoPasso = 0;
  private _v = new THREE.Vector3();

  constructor(private canvas: HTMLCanvasElement) {
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.03, 220);
    this.camera.layers.set(0);
    this.camera.layers.enable(2);
    document.addEventListener('mousemove', (e) => this.mouse(e));
    document.addEventListener('mousedown', (e) => {
      if (!this.travado()) return;
      if (e.button === 0) this.aoClicar?.();
      if (e.button === 2) { this.zoom = true; this.aoBotaoDireito?.(); }
    });
    document.addEventListener('mouseup', (e) => { if (e.button === 2) this.zoom = false; });
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      const k = nomeDaTecla(e);
      this.teclas.add(k);
      if (!e.repeat) this.aoTecla?.(k);
      if (['w', 'a', 's', 'd', ' ', 'shift', 'e', 'q', 'f'].includes(k)) e.preventDefault();
    });
    document.addEventListener('keyup', (e) => this.teclas.delete(nomeDaTecla(e)));
    window.addEventListener('blur', () => this.teclas.clear());
  }

  travado(): boolean { return document.pointerLockElement === this.canvas && !this.bloqueado; }

  private mouse(e: MouseEvent): void {
    if (!this.travado()) return;
    const s = 0.0022 * this.sensibilidade * (this.zoom && this.modo !== 'pc' ? 0.55 : 1);
    const dx = clamp(e.movementX, -200, 200), dy = clamp(e.movementY, -200, 200);
    if (this.modo === 'pc') { this.aoMoverMousePC?.(dx * this.sensibilidade, dy * this.sensibilidade); return; }
    if (this.modo === 'cinematica') return;
    this.pitch = clamp(this.pitch - dy * s, -1.35, 1.3);
    if (this.modo === 'sentado') {
      this.girarParaPC = false;
      this.cabecaYaw -= dx * s;
      if (Math.abs(this.cabecaYaw) > LIMITE_CABECA) {
        const excesso = this.cabecaYaw - Math.sign(this.cabecaYaw) * LIMITE_CABECA;
        if (this.cadeiraTravada) this.cabecaYaw -= excesso;
        else { this.cadeiraYaw += excesso; this.cabecaYaw -= excesso; }
      }
    } else {
      this.yawEmPe -= dx * s;
    }
  }

  tecla(k: string): boolean { return this.teclas.has(k); }
  limparTeclas(): void { this.teclas.clear(); }

  get yawVisao(): number { return this.modo === 'em_pe' ? this.yawEmPe : this.cadeiraYaw + this.cabecaYaw; }

  // o Bennet agarrou a cadeira: corta animações e trava o giro
  agarrar(): void {
    this.cadeiraTravada = true;
    this.girarParaPC = false;
    this.transicao = 0;
    this.zoom = false;
  }

  virarParaPC(): void { if (this.modo === 'sentado' && !this.cadeiraTravada) this.girarParaPC = true; }

  // posição do olho sentado (espaço do mundo)
  olhoSentado(alvo = new THREE.Vector3(), yawCabeca = this.cabecaYaw, inclinar = 0): THREE.Vector3 {
    const cy = this.cadeiraYaw;
    // pescoço acima do assento, cabeça gira em volta dele
    const px = 0, py = 1.19 - inclinar * 0.05, pz = 0.02 - inclinar * 0.16;
    const hy = yawCabeca;
    const ox = Math.sin(hy) * -0.075, oz = Math.cos(hy) * -0.075;
    const lx = px + ox, lz = pz + oz;
    const c = Math.cos(cy), s = Math.sin(cy);
    alvo.set(CADEIRA_POS.x + lx * c + lz * s, py + 0.085, CADEIRA_POS.z - lx * s + lz * c);
    return alvo;
  }

  // no PC a tela ocupa a visão inteira (dá para ler o chat em qualquer monitor)
  posPC(alvo = new THREE.Vector3()): THREE.Vector3 {
    const t = Math.tan(THREE.MathUtils.degToRad(52) / 2);
    const d = Math.max(TELA.altura / 2 / t, TELA.largura / 2 / (t * Math.max(0.5, this.camera.aspect))) * 1.05;
    return alvo.set(TELA.x, TELA.centroY + 0.003, TELA.z + d);
  }

  entrarNoPC(): void {
    if (this.modo !== 'sentado') return;
    this.iniciarTransicao();
    this.modo = 'pc';
    this.cadeiraYaw = Math.atan2(Math.sin(this.cadeiraYaw), Math.cos(this.cadeiraYaw));
  }

  sairDoPC(): void {
    if (this.modo !== 'pc') return;
    this.iniciarTransicao();
    this.modo = 'sentado';
    this.cabecaYaw = 0;
    this.pitch = -0.12;
  }

  levantar(): boolean {
    if (this.modo !== 'sentado' || this.cadeiraTravada) return false;
    const yaw = this.cadeiraYaw + this.cabecaYaw;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const candidatos = [[fx * 0.55, fz * 0.55], [fz * 0.55, -fx * 0.55], [-fz * 0.55, fx * 0.55], [-fx * 0.55, -fz * 0.55]];
    for (const [dx, dz] of candidatos) {
      const p = new THREE.Vector3(CADEIRA_POS.x + dx, 0, CADEIRA_POS.z + dz);
      if (this.livre(p, 0.2)) {
        this.iniciarTransicao();
        this.pos.copy(p);
        this.yawEmPe = yaw;
        this.modo = 'em_pe';
        return true;
      }
    }
    return false;
  }

  sentar(): void {
    if (this.modo !== 'em_pe') return;
    this.iniciarTransicao();
    // a cadeira gira para onde a pessoa está olhando
    this.cadeiraYaw = this.yawEmPe;
    this.cabecaYaw = 0;
    this.modo = 'sentado';
  }

  // põe o jogador em pé num lugar (usado pelos eventos e pelo modo teste)
  colocarEmPe(x: number, z: number, yaw: number, suaveTransicao = true): void {
    if (suaveTransicao) this.iniciarTransicao();
    this.modo = 'em_pe';
    this.pos.set(x, this.mundo.chao(x, z), z);
    this.yawEmPe = yaw;
    this.cadeiraTravada = false;
  }

  pertoDaCadeira(): boolean {
    return this.modo === 'em_pe' && Math.hypot(this.pos.x - CADEIRA_POS.x, this.pos.z - CADEIRA_POS.z) < 1.05;
  }

  private iniciarTransicao(): void {
    this.transicao = 1;
    this.camDe.copy(this.camera.position);
    this.quatDe.copy(this.camera.quaternion);
  }

  private livre(p: THREE.Vector3, raio: number): boolean {
    return this.mundo.livre(p, raio);
  }

  private colidir(p: THREE.Vector3, raio: number): void {
    this.mundo.colidir(p, raio);
    // cadeira
    const dcx = p.x - CADEIRA_POS.x, dcz = p.z - CADEIRA_POS.z;
    const dc = Math.hypot(dcx, dcz);
    if (dc < raio + 0.3 && dc > 1e-5) { p.x = CADEIRA_POS.x + (dcx / dc) * (raio + 0.3); p.z = CADEIRA_POS.z + (dcz / dc) * (raio + 0.3); }
  }

  atualizar(dt: number, tempo: number): void {
    const cam = this.camera;
    // zoom (botão direito)
    const fovAlvo = this.modo === 'pc' ? 52 : this.zoom ? 42 : 70;
    cam.fov = amortecer(cam.fov, fovAlvo, 8, dt);
    cam.updateProjectionMatrix();
    if (this.modo === 'cinematica') return;

    const alvoPos = this._v;
    const alvoQuat = new THREE.Quaternion();
    if (this.modo === 'sentado') {
      if (this.girarParaPC) {
        this.cadeiraYaw = amortecerAngulo(this.cadeiraYaw, 0, 7, dt);
        this.cabecaYaw = amortecer(this.cabecaYaw, 0, 7, dt);
        this.pitch = amortecer(this.pitch, -0.08, 5, dt);
        if (Math.abs(anguloDif(this.cadeiraYaw, 0)) < 0.01 && Math.abs(this.cabecaYaw) < 0.01) this.girarParaPC = false;
      }
      this.respiracao += dt;
      const resp = Math.sin(this.respiracao * 1.6) * 0.004;
      this.olhoSentado(alvoPos);
      alvoPos.y += resp;
      alvoQuat.setFromEuler(new THREE.Euler(this.pitch + resp * 0.3 + this.tremor * (Math.random() - 0.5) * 0.02, this.cadeiraYaw + this.cabecaYaw + this.tremor * (Math.random() - 0.5) * 0.02, 0, 'YXZ'));
      // levantar com WASD
      if (!this.cadeiraTravada && (this.tecla('w') || this.tecla('a') || this.tecla('s') || this.tecla('d'))) this.levantar();
      this.velocidade = 0;
    } else if (this.modo === 'pc') {
      this.cadeiraYaw = amortecerAngulo(this.cadeiraYaw, 0, 6, dt);
      this.posPC(alvoPos);
      const olhar = new THREE.Vector3(TELA.x, TELA.centroY, TELA.z);
      const m = new THREE.Matrix4().lookAt(alvoPos, olhar, new THREE.Vector3(0, 1, 0));
      alvoQuat.setFromRotationMatrix(m);
    } else {
      // andar
      const frente = this.travarPasso ? 0 : (this.tecla('w') ? 1 : 0) - (this.tecla('s') ? 1 : 0);
      const lado = this.travarPasso ? 0 : (this.tecla('d') ? 1 : 0) - (this.tecla('a') ? 1 : 0);
      const correr = this.tecla('shift');
      this.correndo = correr && (frente !== 0 || lado !== 0);
      const vel = correr ? 2.5 : 1.25;
      const y = this.yawEmPe;
      let mx = -Math.sin(y) * frente + Math.cos(y) * lado;
      let mz = -Math.cos(y) * frente - Math.sin(y) * lado;
      const n = Math.hypot(mx, mz);
      if (n > 0) { mx /= n; mz /= n; }
      const alvoV = n > 0 ? vel : 0;
      this.velocidade = amortecer(this.velocidade, alvoV, 10, dt);
      if (n > 0) {
        this.pos.x += mx * this.velocidade * dt;
        this.pos.z += mz * this.velocidade * dt;
      }
      this.colidir(this.pos, 0.22);
      this.passoFase += this.velocidade * dt * (correr ? 1.75 : 1.85);
      const bob = Math.sin(this.passoFase * Math.PI * 2) * 0.025 * suave(0, 1, this.velocidade);
      if (this.velocidade > 0.3 && Math.floor(this.passoFase * 2) !== this.ultimoPasso) {
        this.ultimoPasso = Math.floor(this.passoFase * 2);
        this.aoPasso?.();
      }
      this.pos.y = this.mundo.chao(this.pos.x, this.pos.z);
      alvoPos.set(this.pos.x, ALTURA_OLHO_EM_PE + bob + this.pos.y, this.pos.z);
      alvoQuat.setFromEuler(new THREE.Euler(this.pitch, y, Math.sin(this.passoFase * Math.PI) * 0.006 * this.velocidade, 'YXZ'));
    }
    if (this.transicao > 0) {
      this.transicao = Math.max(0, this.transicao - dt / 0.55);
      const t = suave(0, 1, 1 - this.transicao);
      cam.position.lerpVectors(this.camDe, alvoPos, t);
      cam.quaternion.slerpQuaternions(this.quatDe, alvoQuat, t);
    } else {
      cam.position.copy(alvoPos);
      cam.quaternion.copy(alvoQuat);
    }
    if (this.abalo > 0.001) {
      const a = 0.012 * this.abalo;
      cam.position.x += (Math.random() - 0.5) * a;
      cam.position.y += (Math.random() - 0.5) * a;
      cam.rotateZ((Math.random() - 0.5) * 0.02 * this.abalo);
    }
    void tempo;
  }

  // ângulo entre para onde a câmera olha e a tela do PC (radianos)
  anguloParaTela(): number {
    const f = this.camera.getWorldDirection(new THREE.Vector3());
    const d = new THREE.Vector3(TELA.x, TELA.centroY, TELA.z).sub(this.camera.position).normalize();
    return f.angleTo(d);
  }

  olhandoPara(p: THREE.Vector3): number {
    const f = this.camera.getWorldDirection(new THREE.Vector3());
    const d = p.clone().sub(this.camera.position).normalize();
    return f.angleTo(d);
  }
}
