import * as THREE from 'three';

// Objetos do quarto com que o jogador pode interagir (clique ou tecla E).
export interface Interativo {
  alvo: THREE.Object3D;
  nome: string;
  dica: () => string;
  acao: () => void;
  alcance: number;
  ativo?: () => boolean;
}

export class Interacoes {
  lista: Interativo[] = [];
  private ray = new THREE.Raycaster();
  private alvos: THREE.Object3D[] = [];

  adicionar(i: Interativo): Interativo {
    this.lista.push(i);
    i.alvo.userData.interativo = i;
    this.alvos.push(i.alvo);
    return i;
  }

  // Procura o interativo sob a mira (centro da tela).
  mirar(camera: THREE.Camera, bloqueadores: THREE.Object3D[]): { item: Interativo; ponto: THREE.Vector3; dist: number } | null {
    this.ray.setFromCamera(new THREE.Vector2(0, 0), camera);
    this.ray.far = 3.2;
    this.ray.layers.enableAll(); // a tela do PC fica na camada 2
    const hits = this.ray.intersectObjects([...this.alvos, ...bloqueadores], true);
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object;
      while (o && !o.userData.interativo) o = o.parent;
      if (!o) return null; // bateu em algo que bloqueia
      const it = o.userData.interativo as Interativo;
      if (it.ativo && !it.ativo()) continue;
      if (h.distance > it.alcance) return null;
      return { item: it, ponto: h.point, dist: h.distance };
    }
    return null;
  }
}
