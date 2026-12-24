// aperta as malhas (meshopt) e fecha com gzip: node empacota.mjs <pasta crua> <saída>
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { MeshoptEncoder as E } from 'meshoptimizer';
const [cru, saida] = process.argv.slice(2);
await E.ready;
for (const z of ['quarto', 'casa', 'fora']) {
  const j = JSON.parse(readFileSync(`${cru}/${z}.json`, 'utf8')), d = readFileSync(`${cru}/${z}.dat`);
  const pedacos = []; let o = 0;
  const guarda = (b) => { const de = o; pedacos.push(Buffer.from(b)); o += b.length; return [de, b.length]; };
  for (const m of j.malhas) {
    const le = (k) => { const [a, n] = m.partes[k]; return new Uint8Array(d.buffer.slice(d.byteOffset + a, d.byteOffset + a + n)); };
    const ix = new Uint32Array(le('idx').buffer);
    const [remap, unicos] = E.reorderMesh(ix, true, true); // ix já sai na ordem nova
    const p = {};
    for (const k of Object.keys(m.partes)) {
      if (k === 'idx') continue;
      const s = m.partes[k][2], de = le(k), para = new Uint8Array(unicos * s);
      for (let i = 0; i < m.nv; i++) { const r = remap[i]; if (r !== 0xffffffff) para.set(de.subarray(i * s, i * s + s), r * s); }
      p[k] = [...guarda(E.encodeVertexBuffer(para, unicos, s)), s];
    }
    p.idx = guarda(E.encodeIndexBuffer(new Uint8Array(ix.buffer), ix.length, 4));
    m.nv = unicos; m.partes = p;
  }
  const t = Buffer.from(JSON.stringify(j)), n = Buffer.alloc(4); n.writeUInt32LE(t.length);
  const b = gzipSync(Buffer.concat([n, t, ...pedacos]), { level: 9 });
  writeFileSync(`${saida}/geo_${z}.bin`, b);
  console.log(`geo_${z}.bin`, (b.length / 1e6).toFixed(2), 'MB', j.malhas.map((m) => `${m.nome}${m.alfa ? '*' : ''}:${m.nt}`).join(' '));
}
