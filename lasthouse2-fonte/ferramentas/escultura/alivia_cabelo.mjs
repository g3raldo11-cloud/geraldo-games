// Cabelo do Pablo com menos triângulos por cacho: mesmos pontos, cor e ossos, e o resto do arquivo fica como está.
// Só a webcam desenha o Pablo; com 0.5 a imagem sai igual até na qualidade mais alta (com 0.33 os cachos viram pontas).
// Precisa de @gltf-transform/core, extensions e functions, e do meshoptimizer.
// uso: node alivia_cabelo.mjs <entrada.glb> <saida.glb> <fração dos triângulos>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { compactPrimitive, prune } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const [, , entrada, saida, fracao] = process.argv;
await Promise.all([MeshoptSimplifier.ready, MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(entrada);
const p = doc.getRoot().listMeshes().find((m) => m.getName() === 'cabelo').listPrimitives()[0];
const pos = p.getAttribute('POSITION'), pontos = new Float32Array(pos.getCount() * 3), v = [];
for (let i = 0; i < pos.getCount(); i++) pontos.set(pos.getElement(i, v), i * 3);
const antes = Uint32Array.from(p.getIndices().getArray());
const [depois] = MeshoptSimplifier.simplify(antes, pontos, 3, Math.floor(antes.length * +fracao / 3) * 3, 1);
p.getIndices().setArray(pos.getCount() > 65535 ? depois : Uint16Array.from(depois));
compactPrimitive(p);
await doc.transform(prune({ keepAttributes: true, keepLeaves: true, keepSolidTextures: true, keepExtras: true }));
await io.write(saida, doc);
console.log(`cabelo: ${antes.length / 3} -> ${depois.length / 3} triângulos`);
