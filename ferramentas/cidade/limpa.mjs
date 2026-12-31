// Abre espaço para a luta: em volta do ponto aberto de cada lugar não fica moita nem mato alto, só grama baixa.
import * as THREE from 'three/webgpu';
import { Chao } from '../../src/cidade/chao.js';

/** o mesmo ponto que o jogo escolhe para começar uma missão ( Mundo.casa em src/jogo/mundo.js ) */
function casa( C, l ) {

	const v = new THREE.Vector3(), o = new THREE.Vector3(), d = new THREE.Vector3(), L = new THREE.Vector3( l.x, C.chao( l.x, l.z ), l.z ); for ( let i = 0; i < 4 && C.empurra( L, .6, 1.8 ); i ++ ); L.y = C.chao( L.x, L.z ); let m = L.clone(), n = - 1;
	for ( let r = 0; r <= 24; r += 4 ) for ( let k = 0; k < ( r ? 14 : 1 ); k ++ ) {

		const a = k / 14 * Math.PI * 2, x = L.x + Math.sin( a ) * r, z = L.z + Math.cos( a ) * r, y = C.chao( x, z, L.y + 2 ); if ( Math.abs( y - L.y ) > 2.2 ) continue; v.set( x, y, z ); if ( C.empurra( v, .5, 1.8 ) ) continue; let s = 0, menor = 16; o.set( x, y + 1, z );
		for ( let i = 0; i < 16; i ++ ) { d.set( Math.sin( i * Math.PI / 8 ), 0, Math.cos( i * Math.PI / 8 ) ); const q = C.raio( o, d, 16 )?.dist ?? 16; s += q; menor = Math.min( menor, q ); } const q = s / 16 + menor * .5 - r * .12; if ( q > n ) { n = q; m = new THREE.Vector3( x, y, z ); }

	}
	return [ m, L ];

}

const BAIXA = { capim: .5 }, FORA = new Set( [ 'moita', 'hibisco' ] );
/** devolve a lista de cópias sem o que tampa a luta; moitas ficam só dali para fora */
export function limpa( soltos, lugares, dados, raio = 12 ) {

	const C = new Chao( dados ), P = Object.values( lugares ).flatMap( l => { const [ m, L ] = casa( C, l ); l.aberto = [ + m.x.toFixed( 2 ), + m.z.toFixed( 2 ) ]; return [ [ m.x, m.z, raio ], [ L.x, L.z, raio * .6 ] ]; } ); let tirou = 0;
	const o = soltos.filter( s => { const dentro = P.some( ( [ x, z, r ] ) => Math.hypot( s[ 1 ] - x, s[ 3 ] - z ) < r ); if ( ! dentro ) return true; if ( FORA.has( s[ 0 ] ) ) { tirou ++; return false; } if ( BAIXA[ s[ 0 ] ] ) s[ 5 ] = + Math.min( s[ 5 ] * .5, BAIXA[ s[ 0 ] ] ).toFixed( 2 ); return true; } );
	console.log( 'moitas tiradas dos lugares de luta:', tirou, Object.entries( lugares ).map( ( [ k, l ] ) => `${k} ${l.aberto}` ).join( ' | ' ) ); return o;

}
