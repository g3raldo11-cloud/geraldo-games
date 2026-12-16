// ============================================================
// Cidade portuária: praça, lojas (Codebreaker, Frutas, Armas), casas,
// porto com píer, farol e os NPCs vendedores.
// ============================================================
import * as THREE from 'three';
import { material, construirPersonagem } from '../personagem.js';
import { alturaIlha, colCaixa, colCirc } from './terreno.js';
import { placa, etiqueta, construirDoca, predio, janelas, arvore } from './construtor.js';
import { rng } from './lote.js';
import { APARENCIA_PADRAO } from '../../config/personagem.js';

const PI = Math.PI;

export const temaCidade = {
  chao: '#78b95a', areia: '#f0dca0',
  // praça de pedra, ruas em cruz e avenida até o porto
  pintar(lx, lz, y) {
    if (y < 0.7) return null;
    const d = Math.hypot(lx, lz);
    if (d < 22) return (Math.floor(lx / 3) + Math.floor(lz / 3)) % 2 ? '#c9c2b2' : '#bdb5a3';
    if ((Math.abs(lz) < 4.5 && lx > 0) || (Math.abs(lx) < 4.5 && d < 112) || (Math.abs(lz) < 4.5 && d < 112)) return '#a39b8a';
    return null;
  },
};

// Loja: prédio virado para +Z local, depois girado em `rot`. Colisão em caixa.
function loja(grupo, x, z, rot, y, { nome, cor, telhado, largura = 22, prof = 16, altura = 12, fundoPlaca = '#2a2a3a', corTexto = '#ffe9a0' }) {
  const g = new THREE.Group();
  g.position.set(x, y, z); g.rotation.y = rot;
  const corpo = new THREE.Mesh(new THREE.BoxGeometry(largura, altura + 4, prof), material(cor));
  corpo.position.y = altura / 2 - 2; g.add(corpo);
  const tel = new THREE.Mesh(new THREE.ConeGeometry(Math.max(largura, prof) * 0.62, 6, 4), material(telhado));
  tel.rotation.y = PI / 4; tel.scale.set(largura / Math.max(largura, prof), 1, prof / Math.max(largura, prof));
  tel.position.y = altura + 3; g.add(tel);
  const porta = new THREE.Mesh(new THREE.BoxGeometry(3.4, 5, 0.3), material('#3b2412'));
  porta.position.set(0, 2.5, prof / 2 + 0.05); g.add(porta);
  for (const lado of [-1, 1]) {
    const j = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 0.3), new THREE.MeshBasicMaterial({ color: '#ffe9a0' }));
    j.position.set(lado * 6.5, 4, prof / 2 + 0.05); g.add(j);
  }
  const pl = placa(nome, 14, 3.4, { fundo: fundoPlaca, cor: corTexto });
  pl.position.set(0, altura - 1.2, prof / 2 + 0.2); g.add(pl);
  // balcão na frente
  const balcao = new THREE.Mesh(new THREE.BoxGeometry(9, 1.1, 2), material('#8a5a2e'));
  balcao.position.set(0, 0.55, prof / 2 + 4); g.add(balcao);
  grupo.add(g);
  const girado = Math.abs(Math.sin(rot)) > 0.5;
  colCaixa(x, z, girado ? prof : largura, girado ? largura : prof, y + altura, 6);
  // o balcão também é sólido (dá para pular em cima)
  const db = prof / 2 + 4, bx = x + Math.sin(rot) * db, bz = z + Math.cos(rot) * db;
  colCaixa(bx, bz, girado ? 2 : 9, girado ? 9 : 2, y + 1.1);
  return g;
}

function npc(ctx, grupo, x, z, y, ap, nome, rotacao, aoInteragir) {
  const { grupo: corpo, partes } = construirPersonagem({ ...APARENCIA_PADRAO, ...ap });
  corpo.position.set(x, y, z);
  corpo.rotation.y = rotacao;
  grupo.add(corpo);
  const tag = etiqueta(nome, '#ffe9a0'); tag.position.set(x, y + 2.5, z); grupo.add(tag);
  colCirc(x, z, 0.7, y + 2);
  const n = { x, z, y, rot0: rotacao, corpo, partes };
  ctx.atualizadores.push((t, jog) => {
    const d = Math.hypot(jog.x - x, jog.z - z);
    const alvo = d < 14 ? Math.atan2(jog.x - x, jog.z - z) : rotacao; // olha para o jogador
    let dif = alvo - corpo.rotation.y; dif = Math.atan2(Math.sin(dif), Math.cos(dif));
    corpo.rotation.y += dif * 0.08;
    partes.bracoE.rotation.x = Math.sin(t * 1.5 + x) * 0.05; partes.bracoD.rotation.x = -Math.sin(t * 1.5 + x) * 0.05;
    corpo.position.y = y + Math.sin(t * 2 + x) * 0.01;
  });
  ctx.interativos.push({ x, z, raio: 6, texto: `Falar com ${nome}`, acao: aoInteragir }); // alcança por cima do balcão
  return n;
}

export function construirCidade(il, grupo, L, ctx) {
  const R = rng(7), Y = (x, z) => alturaIlha(il, x, z), H = il.altura;

  // ---- Lojas ----
  loja(grupo, -50, 0, PI / 2, H, { nome: 'CODEBREAKER', cor: '#26304f', telhado: '#e8c35a', fundoPlaca: '#10142a', corTexto: '#ffd24a' });
  loja(grupo, 0, -50, 0, H, { nome: 'LOJA DE FRUTAS', cor: '#e8943a', telhado: '#2e9a4a', fundoPlaca: '#2e9a4a', corTexto: '#ffffff' });
  loja(grupo, 0, 50, PI, H, { nome: 'LOJA DE ARMAS', cor: '#7d8590', telhado: '#a33a3a', fundoPlaca: '#3a3f47', corTexto: '#ffffff' });
  // enfeites: espadas cruzadas na loja de armas e fruta gigante na loja de frutas
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.4, 7, 0.2), material('#dfe6ee')); e.position.set(0, 20, 43); e.rotation.z = s * 0.7; grupo.add(e); }
  const fruta = new THREE.Mesh(new THREE.SphereGeometry(2.4, 14, 10), material('#ff7a1a')); fruta.position.set(0, 21.5, -50); grupo.add(fruta);
  const folha = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.8, 5), material('#2ecc71')); folha.position.set(0, 24.4, -50); grupo.add(folha);

  const aviso = (txt) => () => ctx.toast(txt);
  npc(ctx, grupo, -39.5, 0, H, { chapeu: 'tricornio', corChapeu: '#1a1a1a', corCamisa: '#2b2b44', corCalca: '#111', cabelo: 'curto', corCabelo: '#d9d9d9', rosto: 'serio', tomPele: '#c68642' }, 'Atendente do Codebreaker', -PI / 2, () => ctx.abrirLoja ? ctx.abrirLoja('codebreaker') : ctx.toast('O Codebreaker está fechado.'));
  npc(ctx, grupo, 0, -41.5, H, { chapeu: 'bandana', corChapeu: '#2ecc71', corCamisa: '#ff9f1a', corCalca: '#6d4c2f', cabelo: 'cacheado', corCabelo: '#4a2c17', rosto: 'feliz', tomPele: '#8d5524' }, 'Vendedor de Frutas', 0, () => ctx.abrirLoja ? ctx.abrirLoja('frutas') : ctx.toast('A loja de frutas está fechada.'));
  npc(ctx, grupo, 0, 41.5, H, { chapeu: 'nenhum', corCamisa: '#8a1c1c', corCalca: '#333', cabelo: 'careca', corpo: 'forte', rosto: 'bravo', tomPele: '#e0ac69' }, 'Ferreiro', PI, () => ctx.abrirLoja ? ctx.abrirLoja('armas') : ctx.toast('A loja de armas está fechada.'));

  // ---- Praça: fonte ----
  L.cil('#cfc7b4', 0, H, 0, 5.4, 1.1); L.cil('#6ec6ff', 0, H + 1.1, 0, 4.8, 0.15); L.cil('#cfc7b4', 0, H, 0, 0.9, 3.4); L.esf('#9fe0ff', 0, H + 3.6, 0, 1.2);
  colCirc(0, 0, 5.6, H + 1.1); colCirc(0, 0, 1, H + 4.8); // borda da fonte (dá para subir) e a coluna
  // estátua/bandeira pirata na praça
  L.cil('#3b2412', 0, H, 14, 0.2, 10); L.caixa('#111', 1.4, H + 7, 14, 2.6, 1.8, 0.1); L.esf('#fff', 1.4, H + 7.9, 14.06, 0.4);
  colCirc(0, 14, 0.3, H + 10);

  // bancos de praça virados para a fonte e floreiras nas diagonais
  for (const g of [30, 60, 120, 150, 210, 240, 300, 330]) {
    const a = g * PI / 180, x = Math.cos(a) * 15.5, z = Math.sin(a) * 15.5;
    const ry = Math.atan2(-Math.cos(a), -Math.sin(a)), cs = Math.cos(ry), sn = Math.sin(ry);
    const W = (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs];
    for (const lx of [-0.85, 0.85]) { const [px, pz] = W(lx, 0); L.caixa('#2e2e2e', px, H, pz, 0.12, 0.45, 0.55, ry); }
    L.caixa('#9a6232', x, H + 0.45, z, 2.1, 0.1, 0.6, ry);
    const [bx, bz] = W(0, -0.28); L.caixa('#8a5a2e', bx, H + 0.6, bz, 2.1, 0.45, 0.08, ry);
    colCirc(x, z, 0.95, H + 1.05);
  }
  for (const g of [45, 135, 225, 315]) {
    const a = g * PI / 180, x = Math.cos(a) * 21, z = Math.sin(a) * 21;
    L.cil('#a59a88', x, H, z, 1.3, 0.8); L.cil('#4a3020', x, H + 0.8, z, 1.15, 0.06);
    L.copa('#3f8f45', x, H + 1.45, z, 1.0, 0.75);
    for (let k = 0; k < 6; k++) { const b = k * 1.05; L.esf(['#ff7ab5', '#ffe14d', '#ffffff'][k % 3], x + Math.cos(b) * 0.95, H + 1.1, z + Math.sin(b) * 0.95, 0.22); }
    colCirc(x, z, 1.35, H + 0.8);
  }

  // ---- Casas coloridas espalhadas ----
  const ocupados = [[-50, 0, 18], [0, -50, 18], [0, 50, 18], [0, 0, 24], [60, 0, 22], [0, 14, 4]];
  const cores = ['#e8a87c', '#c9b8e8', '#f2d27a', '#8fc9d8', '#d98a8a', '#a8d5a2', '#f5f0e6'];
  for (let tent = 0, n = 0; n < 34 && tent < 400; tent++) {
    const a = R() * PI * 2, r = 30 + R() * 66, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(x) < 9 || Math.abs(z) < 9 || ocupados.some(([ox, oz, or]) => Math.hypot(x - ox, z - oz) < or + 7)) continue;
    const w = 9 + R() * 5, d = 9 + R() * 5, h = 5 + R() * 6;
    predio(L, x, z, w, d, h, cores[Math.floor(R() * cores.length)], H, ['#b5493b', '#4a5d8a', '#7a4a2a'][Math.floor(R() * 3)]);
    janelas(L, x, z, w, h, d, H, '#ffeeb0');
    ocupados.push([x, z, Math.max(w, d) * 0.7]); n++;
  }
  // árvores, postes e barris
  for (let i = 0; i < 40; i++) {
    const a = R() * PI * 2, r = 26 + R() * 82, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(x) < 7 || Math.abs(z) < 7 || ocupados.some(([ox, oz, or]) => Math.hypot(x - ox, z - oz) < or + 2)) continue;
    arvore(L, x, Y(x, z), z, 0.8 + R() * 0.4);
  }
  for (let k = -3; k <= 3; k++) { // postes nas ruas
    for (const [x, z] of [[k * 15, 6], [k * 15, -6], [6, k * 15], [-6, k * 15]]) {
      if (Math.hypot(x, z) < 24 || Math.hypot(x, z) > 100 || (Math.abs(x) < 3 && Math.abs(z) < 3)) continue;
      L.cil('#333', x, H, z, 0.12, 4.4); L.esf('#ffe9a0', x, H + 4.6, z, 0.42, true); colCirc(x, z, 0.22, H + 5);
    }
  }

  // ---- Porto: píer a leste, barcos, caixotes e farol ----
  const doca = construirDoca(il, grupo, L, 92);
  for (let i = 0; i < 6; i++) { // caixotes e barris
    const x = 92 + R() * 8, z = -12 + R() * 24;
    if (Math.abs(z) < 6) continue;
    L.caixa('#a8743a', x, H, z, 1.8, 1.8, 1.8, R()); colCaixa(x, z, 2, 2, H + 1.8);
    L.cil('#8a5a2e', x + 2.2, H, z + 0.4, 0.8, 1.5); colCirc(x + 2.2, z + 0.4, 0.85, H + 1.5);
  }
  L.cil('#f5f5f5', 96, H - 1, -28, 3.6, 24); L.cil('#c0392b', 96, H + 8, -28, 3.7, 4); L.cil('#c0392b', 96, H + 16, -28, 3.7, 4);
  L.cil('#fff3b0', 96, H + 23, -28, 2.6, 3, true); L.cone('#c0392b', 96, H + 26, -28, 3.4, 3.2);
  colCirc(96, -28, 3.8, H + 25, 4); // farol (com o telhado em cone)
  // canhões do forte apontando para o mar, com pilhas de balas
  for (const z of [-18, 18]) {
    const x = 87;
    L.caixa('#5b3a1e', x, H + 0.25, z, 1.8, 0.55, 1.1);
    for (const lz of [-0.62, 0.62]) for (const lx of [-0.5, 0.55]) L.add('cilindro', '#2a1d12', x + lx, H + 0.35, z + lz, 0.35, 0.16, 0.35, 0, false, PI / 2, 0);
    L.add('cilindro', '#2b2b2b', x - 0.7, H + 1.0, z, 0.3, 2.4, 0.3, 0, false, 0, -PI / 2);
    L.add('cilindro', '#1e1e1e', x + 1.55, H + 1.0, z, 0.36, 0.22, 0.36, 0, false, 0, -PI / 2);
    L.esf('#2b2b2b', x - 1.1, H + 1.0, z, 0.36);
    colCaixa(x + 0.2, z, 2.8, 1.5, H + 1.35);
    for (const [bx, by, bz] of [[0, 0.2, 0], [0.42, 0.2, 0], [0.21, 0.2, 0.36], [0.21, 0.52, 0.12]]) L.esf('#1f1f1f', x - 0.6 + bx, H + by, z + (z > 0 ? -1.9 : 1.9) + bz, 0.2);
  }
  const placaPorto = placa(['PORTO', 'Barcos: tecle E para pilotar'], 7, 2.4, { fundo: '#4a2c17' });
  placaPorto.position.set(100, H + 3.6, 6.5); placaPorto.rotation.y = PI / 2; grupo.add(placaPorto);
  L.cil('#4a2c17', 100, H, 6.5, 0.16, 3.4); colCirc(100, 6.5, 0.25, H + 4.8);

  return {
    spawn: { x: 12, z: 14, y: H },
    // vagas dos barcos ao lado do píer
    vagas: [
      { x: 140, z: -7.5, rot: PI / 2, tipo: 'pirata' },
      { x: 138, z: 8.5, rot: PI / 2, tipo: 'pinnace' },
      { x: 166, z: -9.5, rot: PI / 2, tipo: 'medio' },
      { x: 168, z: 10.5, rot: PI / 2, tipo: 'grande' },
    ],
  };
}
