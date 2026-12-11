// ============================================================
// Mar, céu e nuvens.
// waveY(x,z,t) é a altura da onda — usada por barcos e nadadores.
// ============================================================
import * as THREE from 'three';

export function waveY(x, z, t) {
  return Math.sin(x * 0.045 + t * 1.1) * 0.3 + Math.cos(z * 0.052 + t * 0.9) * 0.25 + Math.sin((x + z) * 0.021 + t * 0.6) * 0.3;
}

export function criarMar(cena) {
  // Mar perto do jogador (com ondas, segue a câmera)
  const TAM = 720, SEG = 120, CEL = TAM / SEG;
  const geo = new THREE.PlaneGeometry(TAM, TAM, SEG, SEG).rotateX(-Math.PI / 2);
  const mar = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: '#1f86cf', flatShading: true }));
  cena.add(mar);
  // Mar distante (plano, só para preencher até o horizonte)
  const longe = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#1f86cf' }));
  longe.position.y = -1.4;
  cena.add(longe);
  const pos = geo.attributes.position;
  const base = pos.array.slice();
  return {
    atualizar(t, cx, cz) {
      const sx = Math.round(cx / CEL) * CEL, sz = Math.round(cz / CEL) * CEL;
      mar.position.set(sx, 0, sz);
      longe.position.x = cx; longe.position.z = cz;
      for (let i = 0; i < pos.count; i++) pos.setY(i, waveY(base[i * 3] + sx, base[i * 3 + 2] + sz, t));
      pos.needsUpdate = true;
      mar.geometry.computeBoundingSphere();
    },
  };
}

export function criarCeu(cena, camera) {
  cena.background = new THREE.Color('#7cc8f4');
  cena.fog = new THREE.Fog('#a8dcf8', 120, 1100);
  cena.add(new THREE.HemisphereLight('#ffffff', '#5a8fb0', 1.6));
  const sol = new THREE.DirectionalLight('#fff3d6', 2.3);
  sol.position.set(-60, 100, -40);
  cena.add(sol);

  // Nuvens low-poly espalhadas pelo mundo
  const nuvens = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false });
  const geo = new THREE.SphereGeometry(1, 8, 6);
  for (let i = 0; i < 26; i++) {
    const g = new THREE.Group();
    const n = 3 + (i % 3);
    for (let j = 0; j < n; j++) {
      const m = new THREE.Mesh(geo, mat);
      m.scale.set(14 + (j * 7) % 9, 6 + (j * 3) % 4, 10 + (j * 5) % 6);
      m.position.set(j * 14 - n * 7, (j % 2) * 2, (j * 5) % 7);
      g.add(m);
    }
    const a = i * 2.399, d = 150 + (i * 97) % 1100;
    g.position.set(Math.cos(a) * d, 130 + (i * 13) % 50, Math.sin(a) * d);
    nuvens.add(g);
  }
  cena.add(nuvens);
  return { atualizar(t) { nuvens.position.x = Math.sin(t * 0.01) * 60; } };
}
