// Encolhe os arquivos .glb dos personagens sem mudar o formato das malhas (compressão meshopt).
// uso: node ferramentas/comprime.mjs entrada.glb saida.glb [erro em milímetros: tira triângulos que não mudam o desenho além disso]
import fs from 'fs'; import { MeshoptEncoder as ME, MeshoptSimplifier as MS } from 'meshoptimizer'; await ME.ready; await MS.ready;
const [ ent, sai, erro ] = process.argv.slice( 2 ), b = fs.readFileSync( ent ), nj = b.readUInt32LE( 12 ), j = JSON.parse( b.subarray( 20, 20 + nj ) ), bin = b.subarray( 28 + nj );
const NOME = 'KHR_meshopt_compression', TIPO = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }, TAM = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const vista = i => { const v = j.bufferViews[ i ]; return bin.subarray( v.byteOffset ?? 0, ( v.byteOffset ?? 0 ) + v.byteLength ); };
const pronto = new Map(); // bufferView -> { dados, count, stride, mode, filter }

function atributo( i, n ) { // lê um atributo inteiro, do jeito que está no arquivo

	const a = j.accessors[ i ], v = j.bufferViews[ a.bufferView ], larg = TAM[ a.componentType ] * TIPO[ a.type ], passo = v.byteStride ?? larg; return { a, passo, dados: Buffer.from( vista( a.bufferView ) ), n };

}

/** Menos triângulos onde a superfície é quase plana. Rosto (tem expressões) e fios soltos ficam como estão */
function enxuga( I, p, nome ) {

	if ( ! erro || p.targets || /^(g_)?(cabelo|pelinhos|cilios)$/.test( nome ) ) return I;
	const le = k => { const { a, passo, dados } = atributo( p.attributes[ k ] ), n = TIPO[ a.type ], r = new Float32Array( a.count * n ), c = a.componentType; for ( let i = 0; i < a.count; i ++ ) for ( let q = 0; q < n; q ++ ) r[ i * n + q ] = c === 5126 ? dados.readFloatLE( i * passo + q * 4 ) : c === 5122 ? dados.readInt16LE( i * passo + q * 2 ) / 32767 : dados.readInt8( i * passo + q ) / 127; return r; };
	const P = le( 'POSITION' ), N = le( 'NORMAL' );
	const [ novo ] = MS.simplifyWithAttributes( I, P, 3, N, 3, [ .0007, .0007, .0007 ], null, Math.floor( I.length / 12 ) * 3, erro / 1000, [ 'ErrorAbsolute', 'RegularizeLight' ] );
	console.log( `  ${nome}: ${I.length / 3} -> ${novo.length / 3} triângulos` ); return novo;

}

for ( const m of j.meshes ) for ( const p of m.primitives ) {

	const ai = j.accessors[ p.indices ], bi = vista( ai.bufferView ); let I = new Uint32Array( ai.count ); for ( let k = 0; k < ai.count; k ++ ) I[ k ] = ai.componentType === 5125 ? bi.readUInt32LE( k * 4 ) : bi.readUInt16LE( k * 2 );
	I = enxuga( I, p, m.name ?? '' ); ai.count = I.length;
	const nv = j.accessors[ p.attributes.POSITION ].count, [ remap, uso ] = ME.reorderMesh( I, true, true ), larga = uso > 65535 ? 4 : 2;
	const bIdx = Buffer.alloc( I.length * larga ); I.forEach( ( x, k ) => larga === 4 ? bIdx.writeUInt32LE( x, k * 4 ) : bIdx.writeUInt16LE( x, k * 2 ) );
	ai.componentType = larga === 4 ? 5125 : 5123; pronto.set( ai.bufferView, { dados: ME.encodeGltfBuffer( bIdx, I.length, larga, 'TRIANGLES', 1 ), count: I.length, stride: larga, mode: 'TRIANGLES' } );

	const lista = [ ...Object.entries( p.attributes ), ...( p.targets ?? [] ).flatMap( t => Object.entries( t ).map( ( [ k, v ] ) => [ 'ALVO_' + k, v ] ) ) ];
	for ( const [ nome, i ] of lista ) {

		const { a, passo, dados } = atributo( i ), novo = Buffer.alloc( uso * passo ); if ( pronto.has( a.bufferView ) ) throw new Error( 'vista repetida ' + nome );
		for ( let k = 0; k < nv; k ++ ) if ( ( remap[ k ] ?? 0xffffffff ) !== 0xffffffff ) dados.copy( novo, remap[ k ] * passo, k * passo, ( k + 1 ) * passo );
		a.count = uso; let cod = novo, filtro;
		if ( a.componentType === 5126 ) { const f = new Float32Array( novo.buffer, novo.byteOffset, uso * passo / 4 ); cod = ME.encodeFilterExp( f, uso, passo, nome === 'POSITION' ? 16 : 14, 'SharedComponent' ); filtro = 'EXPONENTIAL'; }
		pronto.set( a.bufferView, { dados: ME.encodeGltfBuffer( cod, uso, passo, 'ATTRIBUTES', 1 ), count: uso, stride: passo, mode: 'ATTRIBUTES', filter: filtro } );
		if ( a.componentType === 5126 && a.min ) { const f = new Float32Array( novo.buffer, novo.byteOffset, uso * passo / 4 ), c = TIPO[ a.type ]; for ( let q = 0; q < c; q ++ ) { let lo = 1e9, hi = - 1e9; for ( let k = q; k < f.length; k += passo / 4 ) { lo = Math.min( lo, f[ k ] ); hi = Math.max( hi, f[ k ] ); } a.min[ q ] = lo; a.max[ q ] = hi; } }

	}

}

// monta o arquivo novo: tudo no bloco 0; o bloco 1 só existe no papel (tamanho depois de aberto)
const partes = []; let o = 0, livre = 0; const poe = d => { while ( o % 4 ) { partes.push( Buffer.alloc( 1 ) ); o ++; } const k = o; partes.push( Buffer.from( d ) ); o += d.length; return k; };
j.bufferViews.forEach( ( v, i ) => {

	const c = pronto.get( i ); if ( ! c ) { const d = vista( i ); v.byteOffset = poe( d ); v.byteLength = d.length; return; }
	const k = poe( c.dados ), t = c.count * c.stride; livre = Math.ceil( livre / 4 ) * 4; v.buffer = 1; v.byteOffset = livre; v.byteLength = t; livre += t;
	v.extensions = { [ NOME ]: { buffer: 0, byteOffset: k, byteLength: c.dados.length, byteStride: c.stride, count: c.count, mode: c.mode, ...( c.filter ? { filter: c.filter } : {} ) } };

} );
while ( o % 4 ) { partes.push( Buffer.alloc( 1 ) ); o ++; }
j.buffers = [ { byteLength: o }, { byteLength: livre, extensions: { [ NOME ]: { fallback: true } } } ];
for ( const k of [ 'extensionsUsed', 'extensionsRequired' ] ) j[ k ] = [ ...new Set( [ ...( j[ k ] ?? [] ), NOME ] ) ];
let t = Buffer.from( JSON.stringify( j ) ); t = Buffer.concat( [ t, Buffer.alloc( ( 4 - t.length % 4 ) % 4, 32 ) ] );
const cab = Buffer.alloc( 20 ), cb = Buffer.alloc( 8 ); cab.write( 'glTF' ); cab.writeUInt32LE( 2, 4 ); cab.writeUInt32LE( 28 + t.length + o, 8 ); cab.writeUInt32LE( t.length, 12 ); cab.write( 'JSON', 16 ); cb.writeUInt32LE( o, 0 ); cb.write( 'BIN\0', 4 );
fs.writeFileSync( sai, Buffer.concat( [ cab, t, cb, ...partes ] ) );
console.log( `${ent.split( '/' ).pop()} ${( b.length / 1e6 ).toFixed( 1 )} MB -> ${( ( 28 + t.length + o ) / 1e6 ).toFixed( 1 )} MB` );
