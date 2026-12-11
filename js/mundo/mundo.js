// ============================================================
// Monta o mundo inteiro: céu, mar, cidade, 8 ilhas, docas e barcos.
// ============================================================
import * as THREE from 'three';
import { ilhas, raioDaCosta, alturaIlha } from './terreno.js';
import { Lote, rng } from './lote.js';
import { criarMar, criarCeu } from './mar.js';
import { criarTerrenoIlha, construirDoca, placaDoIlha, etiqueta } from './construtor.js';
import { TEMAS } from './temas.js';
import { construirCidade, temaCidade } from './cidade.js';
import { Barco, carregarModelos } from './barco.js';

export function criarMundo(cena, camera, toast, renderer) {
  const ctx = { atualizadores: [], interativos: [], barcos: [], toast, grupo: null };
  const ceu = criarCeu(cena, renderer);
  const mar = criarMar(cena);
  let spawn = { x: 0, z: 0, y: 2.5 };

  const espuma = [];
  for (const il of ilhas) {
    const g = new THREE.Group();
    ctx.grupo = g;
    const L = new Lote();
    const tema = il.id === 'cidade' ? temaCidade : TEMAS[il.tema];
    g.add(criarTerrenoIlha(il, tema));

    // anel de espuma na praia
    const rc = raioDaCosta(il);
    const anel = new THREE.Mesh(new THREE.RingGeometry(rc - 1.5, rc + 3.5, 56).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.4, depthWrite: false }));
    anel.position.set(il.x, 0.25, il.z);
    g.add(anel); espuma.push(anel);

    if (il.id === 'cidade') {
      const r = construirCidade(il, g, L, ctx);
      spawn = r.spawn;
      r.vagas.forEach((v) => {
        const b = new Barco(v.x, v.z, v.rot, v.tipo);
        g.add(b.malha); ctx.barcos.push(b);
        ctx.interativos.push({ barco: b, get x() { return b.x; }, get z() { return b.z; }, raio: b.cfg.comp * 0.5 + 3 });
      });
    } else {
      const R = rng(il.nivel * 977 + 13);
      const Y = (lx, lz) => alturaIlha(il, il.x + lx, il.z + lz);
      tema.construir(il, L, ctx, R, Y);
      const doca = construirDoca(il, g, L, 34);
      placaDoIlha(il, doca, g, L);
      // um barco de cortesia no porto de cada ilha, para a volta
      const bx = doca.cx + doca.ux * 6 - doca.uz * 8.5, bz = doca.cz + doca.uz * 6 + doca.ux * 8.5;
      const b = new Barco(bx, bz, Math.atan2(doca.ux, doca.uz) + 0.1, il.nivel > 15 ? 'pinnace' : 'pirata');
      g.add(b.malha); ctx.barcos.push(b);
      ctx.interativos.push({ barco: b, get x() { return b.x; }, get z() { return b.z; }, raio: b.cfg.comp * 0.5 + 3 });
      // placa flutuante do chefe na arena
      const tag = etiqueta(`Chefe: ${il.chefe}`, '#ff8a8a'); tag.scale.multiplyScalar(1.55);
      tag.position.set(il.x, Y(0, 0) + 5, il.z); g.add(tag);
    }
    L.construir(g);
    cena.add(g);
  }

  // carrega os modelos 3D dos navios e troca os barcos simples pelos reais
  carregarModelos().then(() => ctx.barcos.forEach((b) => b.aplicarModelo()));

  return {
    ctx, spawn, barcos: ctx.barcos,
    atualizar(t, dt, jog) {
      mar.atualizar(t, jog.x, jog.z);
      ceu.atualizar(t, jog, camera);
      for (const f of ctx.atualizadores) f(t, jog);
      const k = 0.3 + Math.sin(t * 1.5) * 0.12;
      for (const a of espuma) a.material.opacity = k;
    },
  };
}
