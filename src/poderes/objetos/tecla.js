// A tecla F gigante: base preta, capinha chanfrada que afunda de verdade
import * as THREE from 'three/webgpu';
import { papel } from './tinta.js';
import { poe, cx, cil, plastico, aceso, metal, letra, pintado } from '../../elenco/armas.js';
import { junta } from './junta.js';

export function tecla( t = 'F', cor = '#d8f23a' ) {

	const g = new THREE.Group(), base = new THREE.Group(), capa = new THREE.Group(), preto = plastico( '#141416', .5, .3 );
	poe( base, cx( 1.52, .16, 1.52, .06 ), preto, 0, .08, 0 ); poe( base, cx( 1.40, .05, 1.40, .02 ), aceso( cor, 2.2 ), 0, .165, 0 ); poe( base, cil( .13, .13, .34, 24 ), metal( '#b9bec6', .3 ), 0, .30, 0 ); for ( const x of [ - 1, 1 ] ) for ( const z of [ - 1, 1 ] ) poe( base, cil( .035, .035, .03, 12 ), metal( '#8b8f96', .35 ), x * .68, .17, z * .68 );
	const c = cx( 1.30, .52, 1.30, .13 ), P = c.attributes.position; for ( let i = 0; i < P.count; i ++ ) { const y = P.getY( i ), k = 1 - ( y + .26 ) / .52 * .22; let x = P.getX( i ) * k, z = P.getZ( i ) * k; P.setXYZ( i, x, y > .18 ? y - .055 * Math.max( 0, 1 - ( x * x + z * z ) / .20 ) : y, z ); } c.computeVertexNormals(); poe( capa, c, plastico( cor, .38, .5 ), 0, .26, 0 );
	const l = new THREE.PlaneGeometry( .74, .74, 10, 10 ).rotateX( - Math.PI / 2 ), Q = l.attributes.position; for ( let i = 0; i < Q.count; i ++ ) { const x = Q.getX( i ), z = Q.getZ( i ); Q.setY( i, - .055 * Math.max( 0, 1 - ( x * x + z * z ) / .20 ) ); } poe( capa, l, pintado( papel( 256, 256, ( x, w, h ) => { x.clearRect( 0, 0, w, h ); letra( x, t, w / 2, h / 2 + 8, 230, '#141416' ); } ), .45, { alfa: true } ), 0, .524, 0 );
	const b = junta( base ), k = junta( capa ); g.add( b, k ); k.position.y = .20; g.capa = k; g.name = 'tecla'; return g;

}
