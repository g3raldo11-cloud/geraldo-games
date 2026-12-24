import * as THREE from 'three';
import { JANELA, SALA, TELA } from '../config';
import type { Cenario } from './cenario';
import { alvo } from './alvos';
import { montarFantasia } from './fantasia';
import { POS_LAMPADA } from './fontes';
import { Interacoes } from './interacao';

// O quarto do B3NNY: o que mexe (cadeira, guarda-roupa, relógios, frasco), o que a mira acerta e onde se bate.
// As paredes e os móveis já vêm prontos no cenário.

interface Ponteiro { g: THREE.Group; eixo: THREE.Vector3; repouso: number }

export interface Quarto {
  colisores: THREE.Box3[];
  interacoes: Interacoes;
  bloqueadores: THREE.Object3D[];
  tela: THREE.Mesh;
  cadeira: THREE.Group;
  relogios: (Ponteiro | null)[][];
  abajur: { posLuz: THREE.Vector3; ligado: boolean };
  guardaRoupa: { portas: THREE.Object3D[]; aberto: number; alvoAberto: number; interior: THREE.Group };
  frascoRemedio: THREE.Group;
  ventilador: THREE.Group;
}

// o ângulo em que o ponteiro foi modelado: a ponta é o ponto mais longe do eixo
function ponteiro(cen: Cenario, nome: string, eixo: THREE.Vector3): Ponteiro | null {
  const g = cen.moveis.get(nome);
  if (!g) return null;
  const direita = new THREE.Vector3(0, 1, 0).cross(eixo), v = new THREE.Vector3();
  let longe = 0, repouso = 0;
  for (const m of g.children as THREE.Mesh[]) {
    const p = m.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).multiplyScalar(m.scale.x).add(m.position);
      const x = v.dot(direita), d = x * x + v.y * v.y;
      if (d > longe) { longe = d; repouso = Math.atan2(x, v.y); }
    }
  }
  return { g, eixo, repouso };
}

export function montarQuarto(cen: Cenario): Quarto {
  const interacoes = new Interacoes(), bloqueadores: THREE.Object3D[] = [], colisores: THREE.Box3[] = [];
  const peca = (n: string): THREE.Group => cen.moveis.get(n) ?? new THREE.Group();
  // móveis: só os altos tampam a vista de quem procura
  for (const [x0, z0, x1, z1, h, alto] of cen.indice.quarto?.caixas ?? []) colisores.push(new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, alto ? h : Math.min(h, 1.4), z1)));

  const tela = new THREE.Mesh(new THREE.PlaneGeometry(TELA.largura, TELA.altura), new THREE.MeshBasicMaterial({ color: 0 }));
  tela.position.set(TELA.x, TELA.centroY, TELA.z);
  cen.grupos.quarto.add(tela);
  tela.updateWorldMatrix(true, false);

  const cadeira = peca('cadeira');
  cadeira.userData.alvo = alvo(-0.3, 0, -0.3, 0.3, 1.15, 0.32, cadeira);

  const ab = { posLuz: new THREE.Vector3(...POS_LAMPADA.abajur), ligado: true };
  interacoes.adicionar({
    alvo: alvo(0.68, 0.66, -1.7, 0.96, 1.16, -1.4), nome: 'abajur', alcance: 2.0, dica: () => (ab.ligado ? 'Apagar o abajur' : 'Acender o abajur'),
    acao: () => { ab.ligado = !ab.ligado; window.dispatchEvent(new CustomEvent('abajur', { detail: ab.ligado })); },
  });

  const portas = [peca('roupeiro_a'), peca('roupeiro_b')], interior = new THREE.Group();
  interior.position.set(-1.8, 1.78, -1.12);
  cen.grupos.quarto.add(interior);
  montarFantasia(interior);
  const guardaRoupa = { portas, aberto: 0, alvoAberto: 0, interior };
  portas.forEach((p, i) => interacoes.adicionar({
    alvo: alvo(-0.03, 0.08, i ? -0.52 : 0, 0.05, 2.0, i ? 0 : 0.52, p), nome: 'guarda-roupa', alcance: 1.7,
    dica: () => (guardaRoupa.alvoAberto > 0.5 ? 'Fechar o guarda-roupa' : 'Abrir o guarda-roupa'),
    acao: () => { guardaRoupa.alvoAberto = guardaRoupa.alvoAberto > 0.5 ? 0 : 1; window.dispatchEvent(new CustomEvent('guardaRoupa', { detail: guardaRoupa.alvoAberto })); },
  }));

  const frasco = peca('remedio');
  interacoes.adicionar({ alvo: alvo(-0.05, 0, -0.05, 0.05, 0.13, 0.05, frasco), nome: 'remédio', alcance: 1.6, dica: () => 'Tomar o remédio (Q)', acao: () => window.dispatchEvent(new CustomEvent('tomarRemedio')) });
  interacoes.adicionar({
    alvo: alvo(JANELA.x0, JANELA.y0, SALA.z1 - 0.08, JANELA.x1, JANELA.y1, SALA.z1 + 0.05), nome: 'janela', alcance: 2.2,
    dica: () => 'A janela. A única luz acesa em quilômetros.', acao: () => window.dispatchEvent(new CustomEvent('falaPablo', { detail: 'janela' })),
  });

  const parede = new THREE.Vector3(0, 0, 1), criado = new THREE.Vector3(Math.sin(-0.5), 0, Math.cos(-0.5));
  const relogios = ([['relogio', parede], ['despertador', criado]] as const).map(([n, e]) => ['h', 'm', 's'].map((k) => ponteiro(cen, `${n}_${k}`, e)));
  return { colisores, interacoes, bloqueadores, tela, cadeira, relogios, abajur: ab, guardaRoupa, frascoRemedio: frasco, ventilador: peca('ventilador_pas') };
}

// ponteiros dos relógios (na hora do jogo; o de segundos corre junto) e portas do guarda-roupa
export function animarQuarto(q: Quarto, minutoJogo: number, segundosReais: number, dt: number): void {
  const voltas = [((minutoJogo / 60) % 12) / 12, (minutoJogo % 60) / 60, ((segundosReais * 30) % 60) / 60];
  for (const r of q.relogios) r.forEach((p, i) => p?.g.quaternion.setFromAxisAngle(p.eixo, p.repouso - voltas[i] * Math.PI * 2));
  const g = q.guardaRoupa;
  g.aberto += (g.alvoAberto - g.aberto) * Math.min(1, dt * 3);
  // a porta de dentro bate na mesa do PC (só abre uma fresta); a de fora dobra até encostar na lateral
  g.portas[0].rotation.y = g.aberto * 0.17;
  g.portas[1].rotation.y = -g.aberto * 2.75;
}
