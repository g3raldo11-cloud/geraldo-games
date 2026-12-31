// Rolo compressor da firma do Tião: desenho próprio, sem marca de ninguém.
import * as THREE from 'three/webgpu';
import { papel } from './tinta.js';
import { poe, cil, cx, torno, tubo, metal, plastico, couro, pintado, letra, aceso } from '../../elenco/armas.js';
import { junta } from './junta.js';

export function rolo() {

	const g = new THREE.Group(), am = plastico( '#f2b200', .42, .5 ), preto = plastico( '#17171a', .55 ), aco = metal( '#9aa0a8', .34 ), escuro = metal( '#4a4c50', .5 ), banco = couro( '#1b1a1c' ), farol = aceso( '#fff1c8', 5 ), pi = Math.PI;
	const faixa = pintado( papel( 512, 128, ( x, w, h ) => { x.fillStyle = '#17171a'; x.fillRect( 0, 0, w, h ); x.fillStyle = '#f2b200'; for ( let i = - 1; i < 9; i ++ ) { x.beginPath(); x.moveTo( i * 72, h ); x.lineTo( i * 72 + 36, h ); x.lineTo( i * 72 + 100, 0 ); x.lineTo( i * 72 + 64, 0 ); x.fill(); } } ), .5 ), nome = pintado( papel( 1024, 256, ( x, w, h ) => { x.fillStyle = '#f2b200'; x.fillRect( 0, 0, w, h ); letra( x, 'TERRAPLENAGEM', w / 2, 88, 104, '#17171a' ); letra( x, 'DO TIÃO', w / 2, 186, 92, '#17171a' ); } ), .45, { verniz: .5 } );
	// tambor da frente, com as bordas chanfradas e o garfo
	poe( g, torno( [ [ .20, - .95 ], [ .66, - .95 ], [ .70, - .92 ], [ .70, .92 ], [ .66, .95 ], [ .20, .95 ] ], .02, 60 ).rotateZ( pi / 2 ), aco, 0, .70, 1.45 ); for ( const s of [ - 1, 1 ] ) { poe( g, cil( .34, .34, .05, 40 ).rotateZ( pi / 2 ), escuro, s * .955, .70, 1.45 ); poe( g, cx( .10, .20, 1.25, .04 ), am, s * 1.03, .78, 1.00, - .10 ); poe( g, cil( .10, .10, .14, 24 ).rotateZ( pi / 2 ), preto, s * 1.05, .70, 1.45 ); }
	poe( g, cx( 2.10, .34, .26, .05 ), faixa, 0, 1.02, .46 ); poe( g, cx( .50, .30, .70, .05 ), preto, 0, .82, .34 );
	// corpo, capô, cabine aberta e capota
	poe( g, cx( 1.36, .74, 1.65, .12 ), am, 0, 1.12, - .95 ); poe( g, cx( 1.40, .20, 1.70, .06 ), preto, 0, .74, - .95 ); poe( g, cx( 1.10, .10, .90, .04 ), preto, 0, 1.52, - 1.20 ); for ( let i = 0; i < 6; i ++ ) poe( g, cx( 1.12, .024, .05, .01 ), escuro, 0, 1.585, - .86 - i * .13 );
	for ( const s of [ - 1, 1 ] ) { poe( g, new THREE.PlaneGeometry( 1.25, .32 ).rotateY( s * pi / 2 ), nome, s * .684, 1.20, - .95 ); poe( g, torno( [ [ .16, - .23 ], [ .58, - .23 ], [ .66, - .18 ], [ .68, - .06 ], [ .68, .06 ], [ .66, .18 ], [ .58, .23 ], [ .16, .23 ] ], .02, 56 ).rotateZ( pi / 2 ), preto, s * .86, .68, - 1.15 ); poe( g, cil( .28, .30, .10, 30 ).rotateZ( pi / 2 ), am, s * 1.06, .68, - 1.15 ); poe( g, cil( .09, .09, .14, 6 ).rotateZ( pi / 2 ), aco, s * 1.08, .68, - 1.15 ); poe( g, tubo( [ [ s * .62, 1.45, - .10 ], [ s * .66, 2.20, - .16 ], [ s * .66, 2.62, - .30 ] ], .035, 20, 10 ), preto ); poe( g, tubo( [ [ s * .62, 1.45, - 1.50 ], [ s * .66, 2.62, - 1.42 ] ], .035, 12, 10 ), preto ); poe( g, cil( .085, .10, .08, 28 ).rotateX( pi / 2 ), preto, s * .52, 1.30, - .08 ); poe( g, cil( .072, .072, .02, 28 ).rotateX( pi / 2 ), farol, s * .52, 1.30, - .035 ); }
	poe( g, cx( 1.62, .09, 1.75, .04 ), am, 0, 2.68, - .86, .02 ); poe( g, cx( .52, .12, .50, .05 ), banco, 0, 1.62, - .62 ); poe( g, cx( .52, .52, .12, .05 ), banco, 0, 1.90, - .86, - .15 ); poe( g, new THREE.TorusGeometry( .20, .020, 12, 40 ).rotateX( - 1.05 ), preto, 0, 1.86, - .18 ); poe( g, cil( .022, .022, .44, 12 ).rotateX( .5 ), escuro, 0, 1.68, - .08 ); poe( g, cil( .045, .045, .62, 18 ), aco, .48, 1.88, - 1.55 ); poe( g, cil( .06, .06, .05, 18 ), escuro, .48, 2.20, - 1.55 );
	const r = junta( g ); r.name = 'rolo'; return r;

}
