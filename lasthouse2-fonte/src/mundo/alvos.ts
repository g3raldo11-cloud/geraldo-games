import * as THREE from 'three';

// Caixas invisíveis: o que a mira do jogador acerta (portas, interruptores) e o que tampa a mira (paredes).
// Ficam numa camada que nenhuma câmera vê.
export const CAMADA_ALVO = 31;
const nada = new THREE.MeshBasicMaterial();

export function alvo(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, pai?: THREE.Object3D): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), nada);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.layers.set(CAMADA_ALVO);
  pai?.add(m);
  m.updateWorldMatrix(true, false);
  return m;
}
