// praca-leve.mjs : versão de celular da praça da tela de escolha. Lê public/assets/mod e escreve public/assets/mod/p com menos triângulos.
// As texturas pequenas saem de praca-leve.py. Uso: node ferramentas/praca-leve.mjs && python3 ferramentas/praca-leve.py
import fs from 'fs'; import path from 'path'; import { MeshoptSimplifier as MS } from 'meshoptimizer';
await MS.ready; const D = new URL( '../public/assets/mod/', import.meta.url ).pathname, META = { jacaranda: .32, street_lamp_01: .28, painted_wooden_bench: 1, planter_box_01: .4, shrub_02: .4, pachira_aquatica_01: .24, plastic_monobloc_chair_01: .7, boombox: .45 };
const TIPO = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array, 5120: Int8Array, 5122: Int16Array }, N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

/** folhas soltas: fica uma parte delas, cada uma um pouco maior, para a copa continuar cheia */
function desbasta( I, P, fica ) {

	const pai = new Int32Array( P.length / 3 ).map( ( _, i ) => i ), acha = i => { while ( pai[ i ] !== i ) i = pai[ i ] = pai[ pai[ i ] ]; return i; }; for ( let i = 0; i < I.length; i += 3 ) { const a = acha( I[ i ] ); pai[ acha( I[ i + 1 ] ) ] = a; pai[ acha( I[ i + 2 ] ) ] = a; }
	const L = new Map(); for ( let i = 0; i < I.length; i += 3 ) { const r = acha( I[ i ] ); let l = L.get( r ); if ( ! l ) L.set( r, l = [] ); l.push( I[ i ], I[ i + 1 ], I[ i + 2 ] ); }
	const S = 1 / Math.sqrt( fica ), R = []; let k = 7; for ( const l of L.values() ) { k = ( k * 1664525 + 1013904223 ) >>> 0; if ( k / 4294967296 > fica ) continue; const v = [ ...new Set( l ) ], c = [ 0, 1, 2 ].map( e => v.reduce( ( s, i ) => s + P[ i * 3 + e ], 0 ) / v.length ); for ( const i of v ) for ( let e = 0; e < 3; e ++ ) P[ i * 3 + e ] = c[ e ] + ( P[ i * 3 + e ] - c[ e ] ) * ( 1 + ( S - 1 ) * .8 ); R.push( ...l ); }
	return new Uint32Array( R );

}

for ( const [ nome, parte ] of Object.entries( META ) ) {

	const glb = nome === 'jacaranda', b = fs.readFileSync( `${D}${nome}/${nome}.${glb ? 'glb' : 'gltf'}` ); let j, bin; if ( glb ) { const n = b.readUInt32LE( 12 ); j = JSON.parse( b.subarray( 20, 20 + n ).toString() ); bin = b.subarray( 28 + n ); } else { j = JSON.parse( b.toString() ); bin = fs.readFileSync( path.join( D, nome, decodeURIComponent( j.buffers[ 0 ].uri ) ) ); }
	const le = i => { const a = j.accessors[ i ], v = j.bufferViews[ a.bufferView ], T = TIPO[ a.componentType ], n = N[ a.type ], passo = v.byteStride || n * T.BYTES_PER_ELEMENT, o = new T( a.count * n ), base = ( v.byteOffset || 0 ) + ( a.byteOffset || 0 ); for ( let k = 0; k < a.count; k ++ ) o.set( new T( bin.buffer.slice( bin.byteOffset + base + k * passo, bin.byteOffset + base + k * passo + n * T.BYTES_PER_ELEMENT ) ), k * n ); return o; };
	const partes = [], V = [], A = []; let tam = 0, t0 = 0, t1 = 0; const poe = ( arr, passo, alvo ) => { const x = Buffer.from( arr.buffer, arr.byteOffset, arr.byteLength ), f = ( 4 - x.length % 4 ) % 4; V.push( { buffer: 0, byteOffset: tam, byteLength: x.length, ...( passo ? { byteStride: passo } : {} ), target: alvo } ); partes.push( x, Buffer.alloc( f ) ); tam += x.length + f; return V.length - 1; };
	for ( const m of j.meshes ) for ( const p of m.primitives ) {

		const P = le( p.attributes.POSITION ), NO = le( p.attributes.NORMAL ), U = le( p.attributes.TEXCOORD_0 ), I = new Uint32Array( le( p.indices ) ), n = P.length / 3, folha = /lea[fv]/i.test( j.materials[ p.material ]?.name ?? '' ) && nome !== 'pachira_aquatica_01'; t0 += I.length / 3;
		const at = new Float32Array( n * 5 ); for ( let i = 0; i < n; i ++ ) { at.set( NO.subarray( i * 3, i * 3 + 3 ), i * 5 ); at.set( U.subarray( i * 2, i * 2 + 2 ), i * 5 + 3 ); }
		let R = parte >= 1 ? I : glb && folha ? desbasta( I, P, .45 ) : MS.simplifyWithAttributes( I, P, 3, at, 5, [ .3, .3, .3, .5, .5 ], null, Math.max( 120, Math.floor( I.length * parte / 3 ) ) * 3, .06, [] )[ 0 ]; R = new Uint32Array( R ); t1 += R.length / 3;
		const [ troca, q ] = MS.compactMesh( R ), p2 = new Float32Array( q * 3 ), n2 = new Int8Array( q * 4 ), dentro = U.every( x => x >= 0 && x <= 1 ), u2 = dentro ? new Uint16Array( q * 2 ) : new Float32Array( q * 2 ); for ( let i = 0; i < n; i ++ ) { const k = troca[ i ]; if ( k === 0xffffffff ) continue; p2.set( P.subarray( i * 3, i * 3 + 3 ), k * 3 ); for ( let c = 0; c < 3; c ++ ) n2[ k * 4 + c ] = Math.round( NO[ i * 3 + c ] * 127 ); for ( let c = 0; c < 2; c ++ ) u2[ k * 2 + c ] = dentro ? Math.round( U[ i * 2 + c ] * 65535 ) : U[ i * 2 + c ]; }
		const mn = [ 9e9, 9e9, 9e9 ], mx = [ - 9e9, - 9e9, - 9e9 ]; for ( let i = 0; i < p2.length; i ++ ) { mn[ i % 3 ] = Math.min( mn[ i % 3 ], p2[ i ] ); mx[ i % 3 ] = Math.max( mx[ i % 3 ], p2[ i ] ); }
		const novo = a => A.push( a ) - 1, idx = q > 65535 ? R : new Uint16Array( R ); p.attributes = { POSITION: novo( { bufferView: poe( p2, 12, 34962 ), componentType: 5126, count: q, type: 'VEC3', min: mn, max: mx } ), NORMAL: novo( { bufferView: poe( n2, 4, 34962 ), componentType: 5120, normalized: true, count: q, type: 'VEC3' } ), TEXCOORD_0: novo( { bufferView: poe( u2, dentro ? 4 : 8, 34962 ), componentType: dentro ? 5123 : 5126, ...( dentro ? { normalized: true } : {} ), count: q, type: 'VEC2' } ) };
		p.indices = novo( { bufferView: poe( idx, 0, 34963 ), componentType: q > 65535 ? 5125 : 5123, count: R.length, type: 'SCALAR' } );

	}
	j.accessors = A; j.bufferViews = V; j.buffers = [ { byteLength: tam } ]; for ( const k of [ 'extensionsUsed', 'extensionsRequired' ] ) j[ k ] = [ ...new Set( [ ...( j[ k ] ?? [] ), 'KHR_mesh_quantization' ] ) ];
	let s = JSON.stringify( j ); s += ' '.repeat( ( 4 - Buffer.byteLength( s ) % 4 ) % 4 ); const J = Buffer.from( s ), c = Buffer.alloc( 20 ), d = Buffer.alloc( 8 ); c.write( 'glTF' ); c.writeUInt32LE( 2, 4 ); c.writeUInt32LE( 28 + J.length + tam, 8 ); c.writeUInt32LE( J.length, 12 ); c.write( 'JSON', 16 ); d.writeUInt32LE( tam ); d.write( 'BIN\0', 4 );
	fs.mkdirSync( `${D}p/${nome}`, { recursive: true } ); fs.writeFileSync( `${D}p/${nome}/${nome}.glb`, Buffer.concat( [ c, J, d, ...partes ] ) ); console.log( nome, t0, '->', t1, 'triângulos', ( ( 28 + J.length + tam ) / 1e3 ).toFixed( 0 ), 'KB' );

}
