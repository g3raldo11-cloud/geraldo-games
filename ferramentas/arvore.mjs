// Gera uma versão leve (para jogo) de uma árvore pesada do Poly Haven.
// Folhas: mantém uma fração das folhas soltas e aumenta cada uma. Galhos e tronco: simplifica a malha.
// Uso: node ferramentas/arvore.mjs pasta/arvore.gltf saida.glb
import fs from 'fs'; import path from 'path'; import { MeshoptSimplifier as MS } from 'meshoptimizer';
const [, , ent, sai] = process.argv; await MS.ready;
const g = JSON.parse(fs.readFileSync(ent)); const dir = path.dirname(ent);
const bin = fs.readFileSync(path.join(dir, g.buffers[0].uri)); const ab = bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length);
const acc = i => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type]; const T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType]; return new T(ab, (v.byteOffset || 0) + (a.byteOffset || 0), a.count * n); };
let sem = 7; const rnd = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
const partes = [];
for (const p of g.meshes[0].primitives) {
  const nome = g.materials[p.material].name, P = acc(p.attributes.POSITION), N = acc(p.attributes.NORMAL), U = acc(p.attributes.TEXCOORD_0), I = Uint32Array.from(acc(p.indices)), nv = P.length / 3;
  // solda por posição para achar as ilhas
  const remap = MS.generatePositionRemap ? MS.generatePositionRemap(P, 3) : null;
  const pai = new Int32Array(nv).map((_, i) => i); const ach = a => { while (pai[a] !== a) { pai[a] = pai[pai[a]]; a = pai[a]; } return a; };
  if (remap) for (let i = 0; i < nv; i++) pai[ach(i)] = ach(remap[i]);
  for (let i = 0; i < I.length; i += 3) { const a = ach(I[i]); pai[ach(I[i + 1])] = a; pai[ach(I[i + 2])] = a; }
  const ilhas = new Map(); for (let i = 0; i < I.length; i += 3) { const r = ach(I[i]); let l = ilhas.get(r); if (!l) ilhas.set(r, l = []); l.push(i); }
  console.log(nome, 'tri', I.length / 3, 'ilhas', ilhas.size, 'tri/ilha', (I.length / 3 / ilhas.size).toFixed(1));
  const folha = /leaves/.test(nome), galho = /branches/.test(nome);
  let idx = [], P2 = Float32Array.from(P);
  if (folha || galho) {
    const caixa = l => { const c = [0, 0, 0], mi = [1e9, 1e9, 1e9], ma = [-1e9, -1e9, -1e9]; for (const t of l) for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) { const x = P[I[t + k] * 3 + j]; c[j] += x; mi[j] = Math.min(mi[j], x); ma[j] = Math.max(ma[j], x); } return { c: c.map(x => x / l.length / 3), d: Math.hypot(ma[0] - mi[0], ma[1] - mi[1], ma[2] - mi[2]) }; };
    let L = [...ilhas.values()].map(l => ({ l, ...caixa(l) }));
    const alvo = folha ? 26000 : 14000;
    if (folha) { const f = alvo * 1 / (I.length / 3); const esc = Math.min(3.2, 0.62 / Math.sqrt(f)); console.log('  folha', L.slice(0, 5).map(x => x.d.toFixed(2)), 'fração', f.toFixed(4), 'escala', esc.toFixed(2));
      for (const x of L) if (rnd() < f) { const vis = new Set(); for (const t of x.l) for (let k = 0; k < 3; k++) { const v = I[t + k]; idx.push(v); if (!vis.has(v)) { vis.add(v); for (let j = 0; j < 3; j++) P2[v * 3 + j] = x.c[j] + (P[v * 3 + j] - x.c[j]) * esc; } } } }
    else { L.sort((a, b) => b.d - a.d); const fica = L.slice(0, Math.min(L.length, 2600)); for (const x of fica) for (const t of x.l) idx.push(I[t], I[t + 1], I[t + 2]); let i2 = Uint32Array.from(idx); const r = MS.simplifySloppy ? MS.simplify(i2, P2, 3, alvo * 3, 0.02, ['Prune']) : [i2]; idx = r[0]; console.log('  galhos', idx.length / 3, 'erro', r[1]); }
  } else { const W = I.map(i => remap[i]); let r = MS.simplify(W, P2, 3, 6000 * 3, 0.05); if (r[0].length > 40000) r = MS.simplifySloppy(W, P2, 3, null, 9000 * 3, 0.05); idx = r[0]; console.log('  tronco', idx.length / 3, r[1]); }
  // compacta
  const mapa = new Map(), oi = new Uint32Array(idx.length); for (let i = 0; i < idx.length; i++) { let m = mapa.get(idx[i]); if (m === undefined) mapa.set(idx[i], m = mapa.size); oi[i] = m; }
  const op = new Float32Array(mapa.size * 3), on = new Float32Array(mapa.size * 3), ou = new Float32Array(mapa.size * 2); for (const [a, b] of mapa) { op.set(P2.subarray(a * 3, a * 3 + 3), b * 3); on.set(N.subarray(a * 3, a * 3 + 3), b * 3); ou.set(U.subarray(a * 2, a * 2 + 2), b * 2); }
  if (folha) for (let i = 0; i < op.length; i += 3) { // normal arredondada: a copa pega luz como um volume só
    let x = op[i], y = op[i + 1] - 9, z = op[i + 2]; const d = Math.hypot(x, y, z) || 1; x = x / d * .75 + on[i] * .25; y = y / d * .75 + on[i + 1] * .25; z = z / d * .75 + on[i + 2] * .25; const e = Math.hypot(x, y, z) || 1; on[i] = x / e; on[i + 1] = y / e; on[i + 2] = z / e; }
  partes.push({ nome, op, on, ou, oi }); console.log('  final verts', mapa.size, 'tri', oi.length / 3);
}
const bufs = [], views = [], accs = []; let off = 0; const poe = (t, tipo, alvo, mm) => { const b = Buffer.from(t.buffer, t.byteOffset, t.byteLength); bufs.push(b); views.push({ buffer: 0, byteOffset: off, byteLength: b.length, target: alvo }); off += b.length; const n = { SCALAR: 1, VEC2: 2, VEC3: 3 }[tipo]; const a = { bufferView: views.length - 1, componentType: t instanceof Float32Array ? 5126 : 5125, count: t.length / n, type: tipo }; if (mm) { a.min = [1e9, 1e9, 1e9]; a.max = [-1e9, -1e9, -1e9]; for (let i = 0; i < t.length; i++) { a.min[i % 3] = Math.min(a.min[i % 3], t[i]); a.max[i % 3] = Math.max(a.max[i % 3], t[i]); } } accs.push(a); return accs.length - 1; };
const prims = partes.map((p, i) => ({ attributes: { POSITION: poe(p.op, 'VEC3', 34962, 1), NORMAL: poe(p.on, 'VEC3', 34962), TEXCOORD_0: poe(p.ou, 'VEC2', 34962) }, indices: poe(p.oi, 'SCALAR', 34963), material: i }));
const js = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: prims }], materials: partes.map(p => ({ name: p.nome })), buffers: [{ byteLength: off }], bufferViews: views, accessors: accs };
let j = Buffer.from(JSON.stringify(js)); j = Buffer.concat([j, Buffer.alloc((4 - j.length % 4) % 4, 32)]); const h = Buffer.alloc(20); h.writeUInt32LE(0x46546C67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + j.length + off, 8); h.writeUInt32LE(j.length, 12); h.writeUInt32LE(0x4E4F534A, 16); const h2 = Buffer.alloc(8); h2.writeUInt32LE(off, 0); h2.writeUInt32LE(0x004E4942, 4);
fs.mkdirSync(path.dirname(sai), { recursive: true }); fs.writeFileSync(sai, Buffer.concat([h, j, h2, ...bufs])); console.log(sai, (28 + j.length + off) / 1e6, 'MB');
