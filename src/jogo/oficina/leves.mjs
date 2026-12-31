// Corpo leve de cada personagem, para celular e para parceiros: menos triângulos, texturas menores, mesmos ossos, rostos e movimentos.
// uso: node src/jogo/oficina/leves.mjs b3nny joseph   (sem nome: todos)
import fs from 'fs'; import os from 'os'; import path from 'path'; import { execFileSync } from 'child_process'; import { fileURLToPath } from 'url'; import { MeshoptDecoder as MD, MeshoptEncoder as ME, MeshoptSimplifier as MS } from 'meshoptimizer';
await Promise.all( [ MD.ready, ME.ready, MS.ready ] );
const RAIZ = path.resolve( path.dirname( fileURLToPath( import.meta.url ) ), '../../..' ), ENT = RAIZ + '/public/assets/elenco/', SAI = RAIZ + '/public/assets/jogo/leves/', EXT = 'KHR_meshopt_compression';
const N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }, LE = { 5120: [ 1, 'readInt8', 127 ], 5121: [ 1, 'readUInt8', 255 ], 5122: [ 2, 'readInt16LE', 32767 ], 5123: [ 2, 'readUInt16LE', 65535 ], 5125: [ 4, 'readUInt32LE', 1 ], 5126: [ 4, 'readFloatLE', 0 ] };
/** quanto sobra de cada malha e o erro que ela aguenta (fração do tamanho) */
const QUANTO = [ [ /^cabeca$/, .34, .004 ], [ /^(corpo|pescoco)$/, .24, .006 ], [ /^cabelo/, .20, .03 ], [ /^(olho|cornea)/, .30, .02 ], [ /^(cilios|pelinhos)/, .45, .03 ], [ /^dentes/, .22, .02 ], [ /^lingua/, .5, .02 ], [ /^g_/, .20, .01 ], [ /./, .28, .010 ] ];
const LADO = { cor: 1024, normal: 1024, orm: 512, luz: 512 };

const REDUZ = `
import sys, json, io
sys.path.append( '/root/.local/lib/python3.13/site-packages' )
from PIL import Image
for ent, sai, lado, normal in json.load( open( sys.argv[ 1 ] ) ):
    im = Image.open( ent ); w, h = im.size; f = min( 1, lado / max( w, h ) )
    if f < 1: im = im.resize( ( max( 1, round( w * f ) ), max( 1, round( h * f ) ) ), Image.LANCZOS )
    im.save( sai, 'WEBP', quality = 90 if normal else 82, method = 5, exact = True )
`;

function abre( arq ) {

	const b = fs.readFileSync( arq ), nj = b.readUInt32LE( 12 ), j = JSON.parse( b.subarray( 20, 20 + nj ) ), bin = b.subarray( 28 + nj );
	const vistas = j.bufferViews.map( v => { const e = v.extensions?.[ EXT ]; if ( ! e ) return Buffer.from( bin.subarray( v.byteOffset ?? 0, ( v.byteOffset ?? 0 ) + v.byteLength ) ); const alvo = new Uint8Array( e.count * e.byteStride ); MD.decodeGltfBuffer( alvo, e.count, e.byteStride, bin.subarray( e.byteOffset ?? 0, ( e.byteOffset ?? 0 ) + e.byteLength ), e.mode, e.filter ); return Buffer.from( alvo.buffer ); } );
	for ( const v of j.bufferViews ) { const e = v.extensions?.[ EXT ]; if ( e ) { if ( e.mode === 'ATTRIBUTES' ) v.byteStride = e.byteStride; else delete v.byteStride; delete v.extensions; } } return { j, vistas, tam: b.length };

}
const le = ( { j, vistas }, i ) => { const a = j.accessors[ i ], v = j.bufferViews[ a.bufferView ], [ t, f, div ] = LE[ a.componentType ], n = N[ a.type ], passo = v.byteStride || t * n, d = vistas[ a.bufferView ], o0 = a.byteOffset ?? 0, r = new Float32Array( a.count * n ); for ( let k = 0; k < a.count; k ++ ) for ( let c = 0; c < n; c ++ ) { const x = d[ f ]( o0 + k * passo + c * t ); r[ k * n + c ] = a.normalized && div ? x / div : x; } return r; };

function encolhe( G ) {

	const { j, vistas } = G; let antes = 0, depois = 0; for ( const m of j.meshes ) for ( const p of m.primitives ) {

		const ai = j.accessors[ p.indices ], I = Uint32Array.from( le( G, p.indices ) ), [ , quanto, erro ] = QUANTO.find( q => q[ 0 ].test( m.name ?? '' ) ), P = le( G, p.attributes.POSITION ), nv = P.length / 3; antes += I.length / 3;
		// normal e o que mexe no rosto (boca e pálpebra) contam como detalhe: a boca e os olhos ficam inteiros
		const nomes = m.extras?.targetNames ?? [], usa = [ 'fala_a', 'boca', 'piscar', 'sorriso' ].map( n => nomes.indexOf( n ) ).filter( k => k >= 0 && p.targets?.[ k ]?.POSITION !== undefined ), extra = usa.map( k => le( G, p.targets[ k ].POSITION ) ), nor = p.attributes.NORMAL !== undefined ? le( G, p.attributes.NORMAL ) : null, uv = p.attributes.TEXCOORD_0 !== undefined ? le( G, p.attributes.TEXCOORD_0 ) : null, larg = 3 + 2 + extra.length * 3, A = new Float32Array( nv * larg ), peso = [ .35, .35, .35, .4, .4, ...extra.flatMap( () => [ 6, 6, 6 ] ) ], esc = MS.getScale( P, 3 );
		let mu = 0; if ( uv ) for ( const x of uv ) mu = Math.max( mu, Math.abs( x ) ); for ( let k = 0; k < nv; k ++ ) { for ( let c = 0; c < 3; c ++ ) A[ k * larg + c ] = nor ? nor[ k * 3 + c ] : 0; if ( uv && mu ) { A[ k * larg + 3 ] = uv[ k * 2 ] / mu; A[ k * larg + 4 ] = uv[ k * 2 + 1 ] / mu; } extra.forEach( ( E, q ) => { for ( let c = 0; c < 3; c ++ ) A[ k * larg + 5 + q * 3 + c ] = E[ k * 3 + c ] / esc; } ); }
		const alvo = Math.max( 300, Math.floor( I.length * quanto / 3 ) * 3 ); let [ R ] = I.length > 600 ? MS.simplifyWithAttributes( I, P, 3, A, larg, peso, null, alvo, erro, [] ) : [ I ]; if ( R.length > alvo * 1.7 ) [ R ] = MS.simplifyWithAttributes( I, P, 3, A, larg, peso, null, alvo, erro * 3, [ 'Permissive' ] ); depois += R.length / 3;
		const usado = new Uint32Array( nv ).fill( 0xffffffff ); let n = 0; for ( let k = 0; k < R.length; k ++ ) { if ( usado[ R[ k ] ] === 0xffffffff ) usado[ R[ k ] ] = n ++; R[ k ] = usado[ R[ k ] ]; }
		vistas[ ai.bufferView ] = Buffer.from( R.buffer, R.byteOffset, R.byteLength ); ai.componentType = 5125; ai.count = R.length; delete ai.byteOffset; delete ai.min; delete ai.max;
		for ( const i of [ ...Object.values( p.attributes ), ...( p.targets ?? [] ).flatMap( t => Object.values( t ) ) ] ) { const a = j.accessors[ i ], v = j.bufferViews[ a.bufferView ], passo = v.byteStride || LE[ a.componentType ][ 0 ] * N[ a.type ], d = vistas[ a.bufferView ], q = Buffer.alloc( n * passo ); for ( let k = 0; k < nv; k ++ ) if ( usado[ k ] !== 0xffffffff ) d.copy( q, usado[ k ] * passo, k * passo, ( k + 1 ) * passo ); vistas[ a.bufferView ] = q; a.count = n; if ( a.min && a.componentType !== 5126 ) { const f = LE[ a.componentType ], c = N[ a.type ]; for ( let e = 0; e < c; e ++ ) { let lo = Infinity, hi = - Infinity; for ( let k = 0; k < n; k ++ ) { const x = q[ f[ 1 ] ]( k * passo + e * f[ 0 ] ); lo = Math.min( lo, x ); hi = Math.max( hi, x ); } a.min[ e ] = lo; a.max[ e ] = hi; } } }

	}
	return [ antes, depois ];

}

function imagens( G, tmp ) {

	const { j, vistas } = G, papel = new Map(), poe = ( t, p ) => { if ( ! t ) return; const x = j.textures[ t.index ], i = x.extensions?.EXT_texture_webp?.source ?? x.source; if ( ! papel.has( i ) || p === 'cor' ) papel.set( i, p ); };
	for ( const m of j.materials ?? [] ) { poe( m.emissiveTexture, 'luz' ); poe( m.occlusionTexture, 'orm' ); poe( m.pbrMetallicRoughness?.metallicRoughnessTexture, 'orm' ); poe( m.normalTexture, 'normal' ); poe( m.pbrMetallicRoughness?.baseColorTexture, 'cor' ); }
	const L = []; ( j.images ?? [] ).forEach( ( im, i ) => { const e = `${tmp}/e${i}.webp`, s = `${tmp}/s${i}.webp`; fs.writeFileSync( e, vistas[ im.bufferView ] ); L.push( [ e, s, LADO[ papel.get( i ) ?? 'cor' ], papel.get( i ) === 'normal' ] ); } ); fs.writeFileSync( tmp + '/lista.json', JSON.stringify( L ) ); fs.writeFileSync( tmp + '/reduz.py', REDUZ ); execFileSync( 'python3', [ '-I', tmp + '/reduz.py', tmp + '/lista.json' ], { stdio: 'inherit' } );
	( j.images ?? [] ).forEach( ( im, i ) => { vistas[ im.bufferView ] = fs.readFileSync( `${tmp}/s${i}.webp` ); } );

}

function grava( { j, vistas }, arq ) {

	const partes = []; let o = 0; j.bufferViews.forEach( ( v, i ) => { while ( o % 4 ) { partes.push( Buffer.alloc( 1 ) ); o ++; } v.buffer = 0; v.byteOffset = o; v.byteLength = vistas[ i ].length; partes.push( vistas[ i ] ); o += vistas[ i ].length; } ); while ( o % 4 ) { partes.push( Buffer.alloc( 1 ) ); o ++; }
	j.buffers = [ { byteLength: o } ]; for ( const k of [ 'extensionsUsed', 'extensionsRequired' ] ) if ( j[ k ] ) j[ k ] = j[ k ].filter( x => x !== EXT ); let t = Buffer.from( JSON.stringify( j ) ); t = Buffer.concat( [ t, Buffer.alloc( ( 4 - t.length % 4 ) % 4, 32 ) ] ); const cab = Buffer.alloc( 20 ), cb = Buffer.alloc( 8 ); cab.write( 'glTF' ); cab.writeUInt32LE( 2, 4 ); cab.writeUInt32LE( 28 + t.length + o, 8 ); cab.writeUInt32LE( t.length, 12 ); cab.write( 'JSON', 16 ); cb.writeUInt32LE( o, 0 ); cb.write( 'BIN\0', 4 ); fs.writeFileSync( arq, Buffer.concat( [ cab, t, cb, ...partes ] ) );

}

fs.mkdirSync( SAI, { recursive: true } ); const pede = process.argv.slice( 2 ), ids = pede.length ? pede : fs.readdirSync( ENT ).filter( f => f.endsWith( '.glb' ) ).map( f => f.slice( 0, - 4 ) );
for ( const id of ids ) { const tmp = fs.mkdtempSync( path.join( os.tmpdir(), 'leve-' ) ), G = abre( `${ENT}${id}.glb` ), [ a, d ] = encolhe( G ); imagens( G, tmp ); grava( G, tmp + '/cru.glb' ); execFileSync( 'node', [ RAIZ + '/ferramentas/comprime.mjs', tmp + '/cru.glb', `${SAI}${id}.glb` ] ); console.log( id, `${( a / 1000 ).toFixed( 0 )}k -> ${( d / 1000 ).toFixed( 0 )}k triângulos,`, `${( G.tam / 1e6 ).toFixed( 1 )} -> ${( fs.statSync( `${SAI}${id}.glb` ).size / 1e6 ).toFixed( 1 )} MB` ); fs.rmSync( tmp, { recursive: true, force: true } ); }
