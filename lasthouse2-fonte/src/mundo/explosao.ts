import * as THREE from 'three';

// Bola de fogo, chamas, faíscas e fumaça do PC explodindo (sem luz nova na cena: o clarão usa a luz do monitor)

function texturaRedonda(interno: string, externo: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, interno);
  gr.addColorStop(1, externo);
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const N_FAISCAS = 180;
const N_FUMACA = 14;
const N_FOGO = 9;

export class ExplosaoPC {
  raiz = new THREE.Group();
  private faiscas: THREE.Points;
  private pos: Float32Array;
  private vel: Float32Array;
  private vida: Float32Array;
  private fumaca: THREE.Sprite[] = [];
  private velFumaca: THREE.Vector3[] = [];
  private fogo: THREE.Sprite[] = [];
  private forcaFogo = 1;
  private t = 0;
  ativa = false;
  private origem = new THREE.Vector3();
  private tFaisca = 0;

  constructor() {
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(N_FAISCAS * 3);
    this.vel = new Float32Array(N_FAISCAS * 3);
    this.vida = new Float32Array(N_FAISCAS);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.faiscas = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.035, map: texturaRedonda('rgba(255,240,200,1)', 'rgba(255,120,20,0)'), color: 0xffc070,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
    }));
    this.faiscas.frustumCulled = false;
    this.raiz.add(this.faiscas);
    const texFumaca = texturaRedonda('rgba(40,38,36,0.9)', 'rgba(40,38,36,0)');
    for (let i = 0; i < N_FUMACA; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texFumaca, transparent: true, depthWrite: false, opacity: 0 }));
      this.fumaca.push(s);
      this.velFumaca.push(new THREE.Vector3());
      this.raiz.add(s);
    }
    const texFogo = texturaRedonda('rgba(255,206,120,1)', 'rgba(255,60,0,0)');
    for (let i = 0; i < N_FOGO; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texFogo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
      this.fogo.push(s);
      this.raiz.add(s);
    }
    this.raiz.visible = false;
  }

  // calmo: a pessoa pediu menos flashes (a bola de fogo fica fraca)
  disparar(origem: THREE.Vector3, calmo = false): void {
    this.forcaFogo = calmo ? 0.3 : 1;
    this.origem.copy(origem);
    this.t = 0;
    this.ativa = true;
    this.raiz.visible = true;
    for (let i = 0; i < N_FAISCAS; i++) this.soltarFaisca(i, 1);
    this.fumaca.forEach((s, i) => {
      s.position.copy(origem).add(new THREE.Vector3((Math.random() - 0.5) * 0.4, Math.random() * 0.15, (Math.random() - 0.2) * 0.2));
      s.scale.setScalar(0.15);
      (s.material as THREE.SpriteMaterial).opacity = 0;
      s.userData.atraso = i * 0.12;
      this.velFumaca[i].set((Math.random() - 0.5) * 0.12, 0.18 + Math.random() * 0.2, 0.05 + Math.random() * 0.1);
    });
  }

  // força: 1 na explosão, menor nas faíscas que continuam saindo
  private soltarFaisca(i: number, forca: number): void {
    const o = this.origem;
    this.pos[i * 3] = o.x + (Math.random() - 0.5) * 0.5;
    this.pos[i * 3 + 1] = o.y + (Math.random() - 0.5) * 0.3;
    this.pos[i * 3 + 2] = o.z + 0.02;
    const ang = Math.random() * Math.PI * 2;
    const v = (0.6 + Math.random() * 2.6) * forca;
    this.vel[i * 3] = Math.cos(ang) * v;
    this.vel[i * 3 + 1] = Math.abs(Math.sin(ang)) * v * 0.9 + 0.6 * forca;
    this.vel[i * 3 + 2] = (0.4 + Math.random() * 1.6) * forca; // para a frente (para o quarto)
    this.vida[i] = 0.5 + Math.random() * 1.1;
  }

  parar(): void {
    this.ativa = false;
    this.raiz.visible = false;
  }

  atualizar(dt: number): void {
    if (!this.ativa) return;
    this.t += dt;
    // faíscas: gravidade, quicam no chão, apagam
    this.tFaisca += dt;
    for (let i = 0; i < N_FAISCAS; i++) {
      if (this.vida[i] <= 0) {
        // depois da explosão continuam saindo umas poucas faíscas do monitor
        if (this.t < 7 && this.tFaisca > 0.03) { this.tFaisca = 0; this.soltarFaisca(i, 0.35); }
        else { this.pos[i * 3 + 1] = -50; continue; }
      }
      this.vida[i] -= dt;
      this.vel[i * 3 + 1] -= 9.8 * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      if (this.pos[i * 3 + 1] < 0.01) { this.pos[i * 3 + 1] = 0.01; this.vel[i * 3 + 1] *= -0.3; this.vel[i * 3] *= 0.6; this.vel[i * 3 + 2] *= 0.6; }
    }
    this.faiscas.geometry.attributes.position.needsUpdate = true;
    (this.faiscas.material as THREE.PointsMaterial).opacity = this.t < 7 ? 1 : Math.max(0, 1 - (this.t - 7));
    // uma bola de fogo de meio segundo, e depois chamas pequenas comendo o monitor
    this.fogo.forEach((s, i) => {
      const o = this.origem, bola = Math.max(0, 1 - this.t / 0.5), lado = (i / (N_FOGO - 1) - 0.5) * 0.62;
      const chama = 0.5 + 0.5 * Math.sin(this.t * (9 + i * 1.7) + i * 2.1) * Math.sin(this.t * (5.3 + i) + i);
      const resto = Math.max(0, 1 - Math.max(0, this.t - 6) / 4);
      const m = s.material as THREE.SpriteMaterial;
      if (bola > 0) {
        s.position.set(o.x + lado * (1 + (1 - bola) * 1.6), o.y + ((i * 37) % 10 - 5) * 0.03 + (1 - bola) * 0.2, o.z + 0.05 + (1 - bola) * 0.35);
        s.scale.setScalar(0.35 + (1 - bola) * 1.1);
        m.opacity = bola * 0.85 * this.forcaFogo;
      } else {
        s.position.set(o.x + lado, o.y - 0.12 + ((i * 53) % 7) * 0.035 + chama * 0.07, o.z + 0.04);
        s.scale.set(0.09 + chama * 0.07, 0.15 + chama * 0.2, 1);
        m.opacity = (0.35 + 0.45 * chama) * resto;
      }
    });
    // fumaça: sobe, cresce e some devagar
    this.fumaca.forEach((s, i) => {
      const tl = this.t - (s.userData.atraso as number);
      if (tl < 0) return;
      s.position.addScaledVector(this.velFumaca[i], dt);
      s.scale.setScalar(0.15 + tl * 0.32);
      (s.material as THREE.SpriteMaterial).opacity = Math.min(0.75, tl * 2) * Math.max(0, 1 - tl / 9);
    });
  }
}
