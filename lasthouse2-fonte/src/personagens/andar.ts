import * as THREE from 'three';
import type { Humano } from './humano';

// Ciclo de passada feito à mão (sem animação gravada): coxa, joelho, pé, braços em oposição,
// tronco que gira e inclina. "ritmo" 0 = parado, 1 = andando, 2 = correndo.
// Direções no espaço do personagem: +Z frente, +X esquerda dele, +Y cima.

const EIXO_Y = new THREE.Vector3(0, 1, 0);
const EIXO_X = new THREE.Vector3(1, 0, 0);

export interface OpcoesAndar {
  bracos?: boolean; // false = os braços ficam por conta de quem chama (segurando algo)
  inclinar?: number; // tronco para a frente (radianos) além do da corrida
  peso?: number; // 0..1 mistura com a pose parada
}

const dir = (x: number, ang: number): [number, number, number] => [x, -Math.cos(ang), Math.sin(ang)];

export function poseAndando(h: Humano, fase: number, ritmo: number, op: OpcoesAndar = {}): void {
  const corrida = THREE.MathUtils.clamp(ritmo - 1, 0, 1);
  const anda = THREE.MathUtils.clamp(ritmo, 0, 1);
  const peso = op.peso ?? 1;
  const amp = (0.42 + 0.3 * corrida) * anda * peso;
  const joelho = (0.55 + 0.75 * corrida) * anda * peso;
  for (const [lado, sx, desloc] of [['L', 1, 0], ['R', -1, Math.PI]] as const) {
    const f = fase + desloc;
    const coxa = amp * Math.sin(f) + 0.04 * corrida;
    // o joelho dobra quando a perna vem para a frente (balanço) e um pouco no apoio
    const dobra = joelho * Math.max(0, Math.cos(f)) ** 1.4 + 0.08 * anda * peso;
    const [cx, cy, cz] = dir(0.05 * sx, coxa);
    h.apontar(`upperleg01.${lado}`, cx, cy, cz);
    h.apontar(`upperleg02.${lado}`, cx, cy, cz);
    const [jx, jy, jz] = dir(0.03 * sx, coxa - dobra);
    h.apontar(`lowerleg01.${lado}`, jx, jy, jz);
    h.apontar(`lowerleg02.${lado}`, jx, jy, jz);
    // pé: ponta para a frente, mais esticado quando a perna fica para trás
    const ponta = -0.45 - 0.35 * Math.max(0, -Math.sin(f)) * anda;
    h.apontar(`foot.${lado}`, 0.05 * sx, ponta, 1);
    if (op.bracos !== false) {
      const braco = -(0.28 + 0.45 * corrida) * Math.sin(f) * anda * peso;
      const cotovelo = (0.18 + 1.1 * corrida) * peso + 0.12 * Math.max(0, -Math.sin(f)) * anda;
      const [ax, ay, az] = dir(0.16 * sx, braco);
      h.apontar(`upperarm01.${lado}`, ax, ay, az);
      h.apontar(`upperarm02.${lado}`, ax, ay, az);
      const [bx, by, bz] = dir(0.06 * sx, braco + cotovelo);
      h.apontar(`lowerarm01.${lado}`, bx, by, bz);
      h.apontar(`lowerarm02.${lado}`, bx, by, bz);
      h.apontar(`wrist.${lado}`, 0.02 * sx, by, bz + 0.1);
    }
  }
  // tronco: gira contra o quadril e inclina na corrida
  const giro = 0.07 * Math.sin(fase) * anda * peso;
  const incl = ((0.05 + 0.22 * corrida) * anda + (op.inclinar ?? 0)) * peso;
  for (const [n, w] of [['spine05', 0.15], ['spine04', 0.2], ['spine03', 0.25], ['spine02', 0.2], ['spine01', 0.2]] as const) {
    h.girar(n, EIXO_Y, -giro * w * 3);
    h.girar(n, EIXO_X, incl * w);
  }
}

// mantém os pés no chão: devolve quanto subir a raiz
export function alturaDosPes(h: Humano, tornozelo: number, chao: number): number {
  const a = h.posOsso('foot.L', _p1).y, b = h.posOsso('foot.R', _p2).y;
  return chao + tornozelo - Math.min(a, b);
}
const _p1 = new THREE.Vector3();
const _p2 = new THREE.Vector3();
