import * as THREE from 'three';
import { SALA } from '../config';
import { CASA, type Casa, type Zona } from './casa';
import type { Quarto } from './quarto';
import type { Fora } from './fora';
import { CAMADA_SOMBRA } from './luzes';

// Só desenha os cômodos que dá para ver de onde o jogador está (portas fechadas escondem o resto).
// O que está escondido vai para uma camada que só as sombras enxergam: o telhado e as paredes
// continuam barrando o luar.

const FOLGA = 0.17; // a grossura da parede: a porta e o batente valem para os dois lados
const RETS: [Zona, { x0: number; x1: number; z0: number; z1: number }][] = [
  ['quarto', { x0: SALA.x0, x1: SALA.x1, z0: SALA.z0, z1: SALA.z1 }],
  ['corredor', CASA.corredor],
  ['banheiro', CASA.banheiro],
  ['sala', CASA.sala],
];

interface Peca { o: THREE.Object3D; mascara: number; zonas: Set<Zona>; escondida: boolean }

export class Visao {
  private pecas: Peca[] = [];
  private atuais = new Set<Zona>();
  private chave = '';
  private livre = false;

  constructor(quarto: Quarto, private casa: Casa, private fora: Fora) {
    this.adicionar(quarto.grupo);
    this.adicionar(casa.grupo);
  }

  // Também recebe os móveis que chegam com o jogo aberto: já entram mostrados ou escondidos, conforme o
  // cômodo em que o jogador está.
  adicionar(raiz: THREE.Object3D): void {
    const caixa = new THREE.Box3();
    raiz.updateWorldMatrix(true, true);
    raiz.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || (o as THREE.InstancedMesh).isInstancedMesh) return;
      caixa.setFromObject(m, false);
      const zonas = new Set<Zona>();
      // acima do teto (laje, telhado) só se vê de fora; o forro em si é do cômodo
      if (caixa.min.y < SALA.altura - 0.005 || caixa.max.y < SALA.altura + 0.02) {
        for (const [z, r] of RETS) {
          if (caixa.max.x > r.x0 - FOLGA && caixa.min.x < r.x1 + FOLGA && caixa.max.z > r.z0 - FOLGA && caixa.min.z < r.z1 + FOLGA) zonas.add(z);
        }
      }
      const e = CASA.ext;
      if (!zonas.size || caixa.min.x < e.x0 + 0.02 || caixa.max.x > e.x1 - 0.02 || caixa.min.z < e.z0 + 0.02 || caixa.max.z > e.z1 - 0.02) zonas.add('fora');
      const q: Peca = { o, mascara: o.layers.mask, zonas, escondida: false };
      this.pecas.push(q);
      if (this.chave) this.marcar(q, !this.aVista(q));
    });
  }

  private aVista(q: Peca): boolean { return [...q.zonas].some((z) => this.atuais.has(z)); }

  vista(z: Zona): boolean { return this.atuais.has(z); }

  // de cada cômodo: o que aparece direto e o que aparece pelas portas abertas
  atualizar(zona: Zona, longeDaCasa: boolean): void {
    if (this.livre) return;
    const p = this.casa.portas;
    const ab = (n: 'quarto' | 'banheiro' | 'frente' | 'fundos'): boolean => p[n].aberta > 0.005 || p[n].alvo > 0;
    const v = new Set<Zona>([zona]);
    if (zona === 'fora') {
      if (!longeDaCasa) for (const z of ['quarto', 'corredor', 'banheiro', 'sala'] as Zona[]) v.add(z);
    } else {
      if (zona === 'quarto' && ab('quarto')) { v.add('corredor'); v.add('sala'); }
      if (zona === 'banheiro' && ab('banheiro')) { v.add('corredor'); v.add('sala'); }
      if (zona === 'corredor' || zona === 'sala') {
        v.add('corredor'); v.add('sala');
        if (ab('quarto')) v.add('quarto');
        if (ab('banheiro')) v.add('banheiro');
      }
      if (ab('frente') || ab('fundos')) v.add('fora');
    }
    // folhagem do chão: só quando dá para chegar perto dela
    const verde = v.has('fora');
    for (const o of this.fora.detalhes) o.visible = verde;
    const chave = [...v].sort().join();
    if (chave === this.chave) return;
    this.chave = chave;
    this.atuais = v;
    for (const q of this.pecas) this.marcar(q, !this.aVista(q));
  }

  private marcar(q: Peca, esconder: boolean): void {
    if (q.escondida === esconder) return;
    q.escondida = esconder;
    if (esconder) { q.mascara = q.o.layers.mask; q.o.layers.set(CAMADA_SOMBRA); } else q.o.layers.mask = q.mascara;
  }

  // mostra a casa inteira (fotos dos outros cômodos) e depois volta ao normal
  mostrarTudo(sim: boolean): void {
    this.livre = sim;
    this.chave = '';
    if (sim) {
      for (const q of this.pecas) this.marcar(q, false);
      for (const o of this.fora.detalhes) o.visible = true;
    }
  }
}
