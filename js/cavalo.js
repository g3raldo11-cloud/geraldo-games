// ============================================================
// Cavalo (prêmio do Codebreaker): equipe no Inventário e
// aperte H para chamar e montar. H de novo guarda o cavalo.
// ============================================================
import * as THREE from 'three';
import { S } from './nucleo.js';
import { criarCavalo } from './modelos.js';
import { alturaChao } from './mundo/terreno.js';
import { fx, removerObj } from './combate/efeitos.js';

export function alternarCavalo() {
  const j = S.jog, sv = S.save;
  if (j.montado) { desmontar(); return; }
  if (!sv.itens.veiculos.includes('cavalo')) { S.toast('Você ainda não tem um cavalo. Resgate um código no Codebreaker!'); return; }
  if (sv.equipado.veiculo !== 'cavalo') { S.toast('Equipe o cavalo no Inventário (tecla I) para chamá-lo com H.'); return; }
  if (j.barco || j.nadando || j.forma || j.estados.voo) { S.toast('Não dá para chamar o cavalo agora.'); return; }
  if (alturaChao(j.x, j.z) < 0.3) { S.toast('O cavalo só anda em terra firme.'); return; }
  const c = criarCavalo();
  c.grupo.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  S.cena.add(c.grupo);
  j.cavalo = c; j.montado = true; j.faseCavalo = 0;
  fx.fumaca(new THREE.Vector3(j.x, j.y + 1, j.z), '#e8dcc8', 14, 1.6, 0.9);
  S.toast('Upa! Shift galopa · H guarda o cavalo');
}

export function desmontar() {
  const j = S.jog;
  if (!j.montado) return;
  removerObj(j.cavalo.grupo);
  j.cavalo = null; j.montado = false;
  fx.fumaca(new THREE.Vector3(j.x, j.y + 1, j.z), '#e8dcc8', 12, 1.5, 0.8);
}

export function posicionarCavalo(dt) {
  const j = S.jog;
  if (!j.montado) return;
  const c = j.cavalo;
  c.grupo.position.set(j.x, j.y, j.z);
  c.grupo.rotation.y = j.rot;
  j.faseCavalo += j.vel * dt * 0.75;
  c.animar(j.faseCavalo, j.noChao ? Math.min(1, j.vel / 9) : 0.6, S.t);
}
