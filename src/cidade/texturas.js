// Pilhas de texturas da cidade: cor, relevo e páginas de arte, todas em vetores de camadas (um material só para tudo).
import * as THREE from 'three/webgpu';
import { RAIZ } from '../elenco/comum.js';
import { CAMADAS } from './camadas.js';
import { abre } from './decodifica.js';

const PASTA = `${RAIZ}assets/cidade/`;

function equipe( n ) { // ajudantes que abrem imagens em paralelo

	const l = []; try { for ( let i = 0; i < n; i ++ ) l.push( new Worker( new URL( './decodifica.js', import.meta.url ), { type: 'module' } ) ); } catch { return { abre, fim() {} }; }
	let id = 0; const espera = new Map(); for ( const w of l ) { w.onmessage = ( { data } ) => { const p = espera.get( data.id ); espera.delete( data.id ); data.erro ? p.nao( Error( data.erro ) ) : p.sim( data.o ); }; w.onerror = () => { for ( const [ k, p ] of espera ) if ( p.w === w ) { espera.delete( k ); abre( p.o ).then( p.sim, p.nao ); } }; }
	return { abre: o => new Promise( ( sim, nao ) => { const w = l[ ++ id % n ]; espera.set( id, { sim, nao, w, o } ); w.postMessage( { ...o, id } ); } ), fim() { for ( const w of l ) w.terminate(); } };

}

function pilha( lado, n, srgb, af ) {

	const t = new THREE.DataArrayTexture( new Uint8Array( lado * lado * 4 * n ), lado, lado, n ); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
	t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = af; return t;

}

/** ruído que se repete, em quatro tamanhos: mancha, escorrido, buraquinho e nuvem */
function ruido( L = 256 ) {

	const d = new Uint8Array( L * L * 4 ), g = ( nx, ny, s ) => { const r = new Float32Array( nx * ny ); let k = s; for ( let i = 0; i < r.length; i ++ ) { k = ( k * 1664525 + 1013904223 ) >>> 0; r[ i ] = k / 4294967296; } return ( u, v ) => { const x = u * nx, y = v * ny, i = Math.floor( x ), j = Math.floor( y ), a = x - i, b = y - j, f = a * a * ( 3 - 2 * a ), h = b * b * ( 3 - 2 * b ), q = ( p, o ) => r[ ( o % ny ) * nx + p % nx ]; return ( q( i, j ) * ( 1 - f ) + q( i + 1, j ) * f ) * ( 1 - h ) + ( q( i, j + 1 ) * ( 1 - f ) + q( i + 1, j + 1 ) * f ) * h; }; };
	const f = ( l, p ) => { let t = 0; const o = l.map( ( [ a, b ], i ) => { t += p ** i; return g( a, b, 7919 * ( i + 1 ) + a * 31 + b ); } ); return ( u, v ) => o.reduce( ( s, n, i ) => s + n( u, v ) * p ** i, 0 ) / t; };
	const A = f( [ [ 4, 4 ], [ 8, 8 ], [ 16, 16 ], [ 32, 32 ] ], .6 ), B = f( [ [ 32, 2 ], [ 64, 4 ], [ 128, 8 ] ], .7 ), C = f( [ [ 32, 32 ], [ 64, 64 ], [ 128, 128 ] ], .8 ), D = f( [ [ 3, 3 ], [ 6, 6 ], [ 12, 12 ] ], .5 );
	const m = [ A, B, C, D ].map( n => { let a = 1, b = 0; const v = new Float32Array( L * L ); for ( let i = 0; i < v.length; i ++ ) { const x = n( ( i % L ) / L, Math.floor( i / L ) / L ); v[ i ] = x; if ( x < a ) a = x; if ( x > b ) b = x; } return v.map( x => ( x - a ) / ( b - a ) ); } );
	for ( let i = 0; i < L * L; i ++ ) for ( let k = 0; k < 4; k ++ ) d[ i * 4 + k ] = m[ k ][ i ] * 255;
	const t = new THREE.DataTexture( d, L, L ); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;

}

export async function carregaTexturas( qualidade, passo ) {

	const lado = qualidade >= .7 ? 1024 : 512, ladoA = qualidade >= .7 ? 2048 : 1024, n = CAMADAS.length, af = qualidade >= .7 ? 8 : 4, cor = pilha( lado, n, true, af ), rel = pilha( lado, n, false, af ), art = pilha( ladoA, 4, true, af );
	art.wrapS = art.wrapT = THREE.ClampToEdgeWrapping; const E = equipe( Math.min( 6, Math.max( 2, ( navigator.hardwareConcurrency || 4 ) - 2 ) ) ), poe = ( t, i, o ) => E.abre( { ...o, url: new URL( PASTA + o.url, location.href ).href } ).then( d => { t.image.data.set( d, i * d.length ); passo(); } );
	const fl = new THREE.TextureLoader().loadAsync( PASTA + 'folhas.webp' ).then( t => { t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; passo(); return t; } );
	await Promise.all( [ ...[ 0, 1, 2, 3 ].map( i => poe( art, i, { url: `arte${i}.webp`, lado: ladoA } ) ), ...CAMADAS.flatMap( ( c, i ) => [ poe( cor, i, { url: `tex/${c.id}_c.webp`, lado } ), poe( rel, i, { url: `tex/${c.id}_r.webp`, lado, relevo: true } ) ] ) ] );
	E.fim(); for ( const t of [ cor, rel, art ] ) t.needsUpdate = true; return { cor, rel, art, ruido: ruido(), folha: await fl };

}
export const PASSOS = 5 + CAMADAS.length * 2;
