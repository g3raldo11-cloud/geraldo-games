import * as THREE from 'three';
import { CAMADA_CASA, type Cenario } from './cenario';
import type { Fonte } from './fontes';
import { COMODOS, type Comodo } from './sondas';
import type { Casa, Zona } from './casa';
import { suave } from '../util';

// As luzes da noite. Cada lâmpada foi calculada antes, em branco; aqui fica a cor e a força de agora: o monitor
// acompanha a tela, o abajur falha quando algo está errado, a fita de led avermelha, a lua some no amanhecer.
// Os monstros trazem uma luz fraca própria: as duas mais importantes entram na conta.

interface Solta { luz: THREE.PointLight; peso: number }
const COR = {
  ledA: new THREE.Color(0.875, 0.0875, 0.394), ledB: new THREE.Color(0.04, 0.48, 0.8), abajur: new THREE.Color(0.818, 0.507, 0.245),
  corredor: new THREE.Color(1, 0.72, 0.42), banheiro: new THREE.Color(1, 0.86, 0.66), sala: new THREE.Color(1, 0.72, 0.42),
  lua: new THREE.Color(0.1925, 0.245, 0.35), varanda: new THREE.Color(0.62, 0.36, 0.15), ceuNoite: new THREE.Color(0.010, 0.015, 0.026),
  sol: new THREE.Color(7.6, 3.9, 1.9), ceuDia: new THREE.Color(0.42, 0.42, 0.5), perigo: new THREE.Color(0.95, 0.02, 0.02),
};

export class Luzes {
  corMonitor = new THREE.Color(0.45, 0.55, 0.75);
  brilhoMonitor = 0.4;
  abajurLigado = true;
  piscarAbajur = 0;
  amanhecer = 0;
  led = 0.34; // força da fita de led
  perigo = 0; // 0..1: a fita puxa para o vermelho e treme
  exposicao = 1.6;
  // queda de luz (sustos): 1 = normal, 0 = tudo apagado. As lâmpadas, a TV e a câmera dele de um lado, a tela do PC do outro
  apagao = 1;
  apagaoTela = 1;
  private soltas: Solta[] = [];
  private donos: (Solta | null)[] = [null, null];
  private fator = [0, 0];
  private assinatura: Partial<Record<Comodo, string>> = {};
  private v = new THREE.Vector3();
  private c = new THREE.Color();
  private vez = 0;

  constructor(private cena: THREE.Scene, private cen: Cenario, private casa: Casa, private lanterna: THREE.SpotLight) {
    lanterna.visible = false;
    // vale para o jogador, a webcam e as fotos; nos reflexos ela não entra
    cena.onBeforeRender = (_r, _c, cam) => { if (cam.layers.mask !== 1 << CAMADA_CASA) this.levarLanterna(); };
  }

  // luz que o jogo controla como sempre (cor, força, lugar), mas que só entra na conta quando é das mais importantes
  registrar(luz: THREE.PointLight, peso = 1): void { luz.visible = false; this.soltas.push({ luz, peso }); }

  private levarLanterna(): void {
    const l = this.lanterna, u = this.cen.comuns, cor = u.uLanternaCor.value as THREE.Color;
    if (l.intensity < 0.02) { cor.setRGB(0, 0, 0); } else {
      l.updateWorldMatrix(true, false); l.target.updateWorldMatrix(true, false);
      const p = this.v.setFromMatrixPosition(l.matrixWorld), pos = u.uLanterna.value as THREE.Vector4, dir = u.uLanternaDir.value as THREE.Vector4;
      pos.set(p.x, p.y, p.z, Math.cos(l.angle));
      const d = new THREE.Vector3().setFromMatrixPosition(l.target.matrixWorld).sub(p).normalize();
      dir.set(d.x, d.y, d.z, Math.cos(l.angle * (1 - l.penumbra)));
      cor.copy(l.color).multiplyScalar(l.intensity / Math.PI);
    }
    const f = this.cena.fog as THREE.FogExp2 | null;
    if (f) (u.uNeblina.value as THREE.Vector4).set(f.color.r, f.color.g, f.color.b, f.density);
  }

  atualizar(dt: number, tempo: number, reduzirFlashes: boolean): void {
    const F = this.cen.fontes, a = this.amanhecer, casa = this.casa;
    this.cen.comuns.uTempo.value = tempo;
    const lum = Math.max(0.05, this.brilhoMonitor) * (1 - a * 0.6) * this.apagaoTela;
    F.monitor.copy(this.corMonitor).multiplyScalar(3 * lum);
    // abajur (com tremida quando algo está errado)
    let ab = this.abajurLigado ? 1 : 0;
    if (this.piscarAbajur > 0 && this.abajurLigado) {
      this.piscarAbajur = Math.max(0, this.piscarAbajur - dt);
      const n = Math.sin(tempo * 47) * Math.sin(tempo * 13.3) * Math.sin(tempo * 5.1);
      ab *= reduzirFlashes ? 0.75 + 0.15 * n : n > 0.1 ? 1 : 0.15;
    }
    F.abajur.copy(COR.abajur).multiplyScalar(0.8 * ab * this.apagao);
    const treme = this.perigo > 0.02 ? 1 - this.perigo * (reduzirFlashes ? 0.15 : 0.55) * Math.max(0, Math.sin(tempo * 31) * Math.sin(tempo * 7.7)) : 1;
    const led = this.led * treme * (1 - a * 0.75) * this.apagao;
    F.ledA.copy(COR.ledA).lerp(COR.perigo, this.perigo).multiplyScalar(led);
    F.ledB.copy(COR.ledB).lerp(COR.perigo, this.perigo * 0.8).multiplyScalar(led);
    for (const l of casa.luzes) F[l.nome].copy(COR[l.nome]).multiplyScalar(0.8 * l.f * this.apagao);
    F.tv.copy(casa.tv.cor).multiplyScalar(casa.tv.f * this.apagao);
    F.varanda.copy(COR.varanda).multiplyScalar(casa.varandaForca);
    // a lua se apaga e o sol nasce
    F.lua.copy(COR.lua).multiplyScalar(Math.max(0, 1 - a / 0.4));
    F.ceuNoite.copy(COR.ceuNoite).multiplyScalar(1 - a * 0.5).add(this.c.copy(COR.ceuDia).multiplyScalar(a * a * 0.8));
    F.sol.copy(COR.sol).multiplyScalar(a > 0.4 ? a * Math.min(1, (a - 0.4) / 0.25) : 0);
    F.ceuDia.copy(COR.ceuDia).multiplyScalar(a * a * 34); // de manhã o quarto inteiro clareia
    // o que cada cômodo manda para fora: pela porta e pela janela
    F.portaQuarto.copy(F.monitor).multiplyScalar(0.42).add(this.c.copy(F.abajur).multiplyScalar(0.38)).add(this.c.copy(F.ledA).multiplyScalar(0.2));
    F.janQuarto.copy(F.monitor).multiplyScalar(0.35).add(this.c.copy(F.abajur).multiplyScalar(0.9)).add(this.c.copy(F.ledA).multiplyScalar(0.5));
    F.janSala.copy(F.sala).add(this.c.copy(F.tv).multiplyScalar(0.3));
    F.portaCorredor.copy(F.corredor);
    // o que brilha sozinho
    const p = (z: 'quarto' | 'casa' | 'fora', i: number, c: THREE.Color, g: number): void => { const e = this.cen.emite[z]; e[i * 3] = c.r * g; e[i * 3 + 1] = c.g * g; e[i * 3 + 2] = c.b * g; };
    p('quarto', 2, F.ledA, 1.5); p('quarto', 3, F.ledB, 1.5); p('quarto', 4, F.abajur, 0.24);
    p('casa', 1, F.corredor, 2.2); p('casa', 2, F.banheiro, 2.2); p('casa', 3, F.sala, 2.2); p('casa', 7, this.c.setRGB(0.5, 0.05, 0.02), 0.85 + 0.15 * Math.sin(tempo * 11) * Math.sin(tempo * 3.1));
    p('fora', 2, F.varanda, 3.2);
    const neblina = this.cena.fog as THREE.FogExp2 | null;
    neblina?.color.setRGB(0.0085 + a * 0.44, 0.0118 + a * 0.235, 0.0195 + a * 0.115); // manhã alaranjada
    (this.cen.comuns.uCeuTopo.value as THREE.Vector3).set(0.0011 + a * 0.17, 0.0017 + a * 0.24, 0.0040 + a * 0.42);
  }

  // soma as lâmpadas de cada cômodo à vista, escolhe as duas luzes soltas e ajusta a exposição do olho
  distribuir(dt: number, olho: THREE.Vector3, zona: Zona, vista: ReadonlySet<Comodo>): void {
    const { cen, casa } = this, P = casa.portas, abre = (n: 'quarto' | 'banheiro'): number => suave(0, 0.8, P[n].aberta), q = abre('quarto'), b = abre('banheiro');
    cen.somarFontes((c: Comodo, f: Fonte) => {
      if (c === 'quarto') return f === 'portaCorredor' ? q : 1;
      if (c === 'banheiro') return f === 'banheiro' || f === 'lua' || f === 'sol' || f === 'ceuDia' ? 1 : f === 'portaQuarto' ? b * q : b;
      if (c === 'corredor' || c === 'sala') return f === 'portaQuarto' ? q : f === 'banheiro' ? b : 1;
      return 1;
    });
    // as sondas de um cômodo só são refeitas quando a luz dele muda; no máximo dois por quadro
    const mudou: Comodo[] = [];
    for (let i = 0; i < COMODOS.length; i++) {
      const c = COMODOS[(i + this.vez) % COMODOS.length];
      if (!vista.has(c) || mudou.length >= 2) continue;
      const s = Array.from(cen.canais[c], (v) => (v < 2e-5 ? 0 : Math.round(Math.log2(v) * 14))).join();
      if (s !== this.assinatura[c]) { this.assinatura[c] = s; mudou.push(c); }
    }
    this.vez = (this.vez + 1) % COMODOS.length;
    cen.somarSondas(mudou);
    // luzes soltas
    const nota = (s: Solta): number => (s.luz.intensity < 0.004 ? 0 : s.peso * s.luz.intensity / (1 + s.luz.getWorldPosition(this.v).distanceToSquared(olho) * 0.25));
    const boas = this.soltas.map((s) => ({ s, n: nota(s) })).filter((x) => x.n > 0).sort((x, y) => y.n - x.n).slice(0, 2).map((x) => x.s);
    const uS = cen.comuns.uSolta.value as THREE.Vector4[], uC = cen.comuns.uSoltaCor.value as THREE.Color[];
    for (let i = 0; i < 2; i++) {
      const d = this.donos[i];
      if (d && boas.includes(d)) this.fator[i] = Math.min(1, this.fator[i] + dt * 9);
      else { this.fator[i] -= dt * 9; if (this.fator[i] <= 0 || !d) { this.fator[i] = 0; this.donos[i] = boas.find((s) => !this.donos.includes(s)) ?? null; } }
      const s = this.donos[i];
      if (!s) { uC[i].setRGB(0, 0, 0); continue; }
      s.luz.getWorldPosition(this.v); uS[i].set(this.v.x, this.v.y, this.v.z, s.luz.distance || 4);
      uC[i].copy(s.luz.color).multiplyScalar(s.luz.intensity * Math.max(this.fator[i], s.peso > 20 ? 1 : 0) / Math.PI);
    }
    // quantas luzes o shader percorre: as 4 do cômodo, a lanterna e as soltas (só as que estão valendo)
    cen.comuns.uLuzes.value = uC[1].r + uC[1].g + uC[1].b > 0 ? 7 : uC[0].r + uC[0].g + uC[0].b > 0 ? 6 : 5;
    // o olho se acostuma: no claro fecha, no escuro abre um pouco (o escuro continua escuro)
    const onde = zona === 'fora' ? (olho.z > -1.4 ? 'frente' : 'fundos') : zona;
    const l = cen.sondas.em(COMODOS.indexOf(onde), olho, this.c), e = l.r * 0.2126 + l.g * 0.7152 + l.b * 0.0722;
    const alvo = Math.min(THREE.MathUtils.lerp(2.7, 1.25, THREE.MathUtils.smoothstep(Math.log2(e + 1e-4), -7.5, -0.6)), this.lanterna.intensity > 1 ? 1.5 : 9);
    this.exposicao += (alvo - this.exposicao) * Math.min(1, dt * (alvo < this.exposicao ? 2.6 : 0.9));
  }

  // tudo de novo no próximo quadro (depois de abrir ou de trocar de cena)
  refazer(): void { this.assinatura = {}; }
}
