import * as THREE from 'three';
import { JANELA } from '../config';
import { CASA, type Casa, type Zona } from './casa';
import type { Cenario } from './cenario';
import type { Fora } from './fora';
import { COMODOS, type Comodo } from './sondas';

// Só desenha o que dá para ver de onde o jogador está: porta fechada esconde o cômodo, e o quintal só aparece
// quando alguma janela ou porta aberta está no enquadramento.

const DONOS: Record<string, Comodo[]> = {
  porta_quarto: ['quarto', 'corredor'], porta_banheiro: ['banheiro', 'corredor'], porta_frente: ['sala', 'frente'], porta_fundos: ['corredor', 'fundos'],
  cortina_canto: ['corredor'], cortina_banheiro: ['banheiro'], tampa_vaso: ['banheiro'],
};
const caixa = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): THREE.Box3 => new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
type PortaDe = 'frente' | 'fundos';
// por onde se vê lá fora: cômodo, lado, abertura e a porta que precisa estar aberta
const VAOS: { de: Comodo; lado: PortaDe; box: THREE.Box3; porta?: PortaDe }[] = [
  { de: 'quarto', lado: 'frente', box: caixa(JANELA.x0, JANELA.y0, 1.75, JANELA.x1, JANELA.y1, 1.95) },
  { de: 'sala', lado: 'frente', box: caixa(CASA.janelaSala.x0, CASA.janelaSala.y0, 1.75, CASA.janelaSala.x1, CASA.janelaSala.y1, 1.95) },
  { de: 'sala', lado: 'frente', box: caixa(CASA.portaFrente.x0, 0, 1.75, CASA.portaFrente.x1, CASA.portaFrente.altura, 1.95), porta: 'frente' },
  { de: 'sala', lado: 'fundos', box: caixa(-6.6, 1.22, -4.75, -5.72, 2.02, -4.55) },
  { de: 'banheiro', lado: 'fundos', box: caixa(-0.92, 1.66, -4.75, -0.28, 2.1, -4.55) },
  { de: 'corredor', lado: 'fundos', box: caixa(CASA.portaFundos.x0, 0, -4.75, CASA.portaFundos.x1, CASA.portaFundos.altura, -4.55), porta: 'fundos' },
];

export class Visao {
  readonly comodos = new Set<Comodo>(['quarto']);
  private zonas = new Set<Zona>(['quarto']);
  private zona: Zona = 'quarto';
  private livre = false;
  private guardados: { g: THREE.Object3D; de: Comodo[] }[] = [];
  private cone = new THREE.Frustum();
  private m4 = new THREE.Matrix4();
  aoMostrarTudo: () => void = () => { /* o jogo liga */ };

  constructor(private cen: Cenario, private casa: Casa, private fora: Fora) {
    // peças que mexem: cada uma num grupo que aparece com os cômodos dela
    for (const [nome, m] of cen.moveis) {
      const g = new THREE.Group();
      g.add(m);
      cen.raiz.add(g);
      this.guardados.push({ g, de: DONOS[nome] ?? ['quarto'] });
    }
  }

  vista(z: Zona): boolean { return this.zonas.has(z); }

  // em que cômodos o jogador pode estar vendo alguma coisa
  atualizar(zona: Zona, longeDaCasa: boolean): void {
    if (this.livre) return;
    this.zona = zona;
    const p = this.casa.portas, ab = (n: keyof Casa['portas']): boolean => p[n].aberta > 0.005 || p[n].alvo > 0, v = this.zonas;
    v.clear();
    v.add(zona);
    if (zona === 'fora') { if (!longeDaCasa) for (const z of ['quarto', 'corredor', 'banheiro', 'sala'] as Zona[]) v.add(z); } else {
      if ((zona === 'quarto' || zona === 'banheiro') && ab(zona)) { v.add('corredor'); v.add('sala'); }
      if (v.has('corredor') || v.has('sala')) { v.add('corredor'); v.add('sala'); if (ab('quarto')) v.add('quarto'); if (ab('banheiro')) v.add('banheiro'); }
    }
    this.comodos.clear();
    for (const c of COMODOS) if (c === 'frente' || c === 'fundos' ? zona === 'fora' || [...v].some((z) => VAOS.some((a) => a.de === z && a.lado === c)) : v.has(c)) this.comodos.add(c);
    this.mostrar((c) => this.comodos.has(c));
  }

  // antes de cada imagem (olho do jogador, webcam): o lado de fora só entra se um vão dele estiver no quadro.
  // Com "soMexe" fica de fora o que não sai do lugar (a webcam já tem a imagem disso guardada)
  enquadrar(cam: THREE.PerspectiveCamera, soMexe = false): void {
    if (this.livre) return;
    cam.updateWorldMatrix(true, false);
    this.cone.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, this.m4.copy(cam.matrixWorld).invert()));
    const p = this.casa.portas;
    const ve = (c: PortaDe): boolean => this.zona === 'fora' || VAOS.some((v) => v.lado === c && this.zonas.has(v.de as Zona) && (!v.porta || p[v.porta].aberta > 0.005) && this.cone.intersectsBox(v.box));
    const f = ve('frente'), t = ve('fundos');
    this.mostrar((c) => (c === 'frente' ? f : c === 'fundos' ? t : this.comodos.has(c)), !soMexe);
  }

  private mostrar(tem: (c: Comodo) => boolean, parado = true): void {
    for (const c of COMODOS) this.cen.grupos[c].visible = parado && tem(c);
    for (const { g, de } of this.guardados) g.visible = de.some(tem);
    this.fora.grupo.visible = parado && (tem('frente') || tem('fundos'));
  }

  // a casa inteira de uma vez (fotos dos outros cômodos), e depois volta ao normal
  mostrarTudo(sim: boolean): void {
    this.livre = sim;
    if (!sim) { this.mostrar((c) => this.comodos.has(c)); return; }
    this.mostrar(() => true);
    this.aoMostrarTudo();
  }
}
