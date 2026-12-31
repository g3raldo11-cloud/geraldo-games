// O conversível do NEEX: desenho próprio, sem marca de ninguém. Aberto de propósito: dá para ver quem está (ou quem não está) no volante.
// Frente em +z, 4,1 m. O volante fica do lado esquerdo do carro (+x). As rodas são cópias soltas, para girar e esterçar.
import * as THREE from 'three/webgpu';
import { poe, cil, cx, torno, tubo, chapa, metal, plastico, pintado, letra, aceso } from '../../elenco/armas.js';
import { CELULAR, VOLTA, clima } from '../comum.js';
import { papel } from './tinta.js';
import { junta, Varios } from './junta.js';

const pi = Math.PI, RAIO = .345, EIXOS = [ 1.28, - 1.24 ], LADO = .80;
/** Lugar do motorista dentro do carro */
export const BANCO = new THREE.Vector3( .36, 0, - .24 );
const deita = g => g.rotateY( - pi / 2 ); // desenho de lado (x = frente do carro) vira volume atravessado

export function roda() {

	const g = new THREE.Group(), borracha = plastico( '#141416', .82 ), liga = metal( '#3a3d44', .30 ), aba = metal( '#ffb800', .24 ), r = RAIO, l = .23;
	poe( g, torno( [ [ r * .66, - l / 2 ], [ r * .90, - l / 2 ], [ r * .985, - l * .40 ], [ r, - l * .30 ], [ r, - l * .05 ], [ r * .975, - l * .04 ], [ r * .975, l * .04 ], [ r, l * .05 ], [ r, l * .30 ], [ r * .985, l * .40 ], [ r * .90, l / 2 ], [ r * .66, l / 2 ] ], .006, CELULAR ? 32 : 56 ).rotateZ( pi / 2 ), borracha );
	poe( g, torno( [ [ r * .60, - l * .44 ], [ r * .69, - l * .50 ], [ r * .69, l * .50 ], [ r * .60, l * .44 ] ], .004, 48 ).rotateZ( pi / 2 ), aba ); poe( g, cil( r * .62, r * .62, .02, 40 ).rotateZ( pi / 2 ), plastico( '#0c0c0e', .6 ) );
	for ( const s of [ - 1, 1 ] ) { for ( let i = 0; i < 6; i ++ ) { const o = poe( g, cx( .030, r * .60, .062, .010 ), liga, s * l * .30, 0, 0 ); o.geometry.translate( 0, r * .33, 0 ); o.rotation.x = i / 6 * VOLTA; } poe( g, cil( .052, .060, .05, 24 ).rotateZ( - s * pi / 2 ), aba, s * l * .34, 0, 0 ); } return junta( g );

}
function arco( s, z, y = .33, r = .435 ) { s.lineTo( z + r, .19 ); s.absarc( z, y, r, - .33, pi + .33, false ); s.lineTo( z - r, .19 ); }
export function carro() {

	const g = new THREE.Group(), tinta = plastico( '#ffc400', .20, 1 ), preto = plastico( '#131316', .46, .5 ), banco = plastico( '#2a2428', .62 ), cromo = metal( '#dfe4ea', .12 );
	// laterais inteiras, com as caixas de roda recortadas
	const L = new THREE.Shape(); L.moveTo( 1.98, .22 ); arco( L, EIXOS[ 0 ] ); arco( L, EIXOS[ 1 ] ); L.lineTo( - 1.94, .24 ); L.bezierCurveTo( - 2.06, .34, - 2.06, .56, - 2.0, .72 ); L.bezierCurveTo( - 1.7, .87, - 1.2, .88, - .86, .80 ); L.bezierCurveTo( - .4, .73, .2, .74, .66, .80 ); L.bezierCurveTo( 1.1, .82, 1.6, .74, 1.9, .60 ); L.bezierCurveTo( 2.05, .50, 2.06, .34, 1.98, .22 );
	for ( const s of [ - 1, 1 ] ) poe( g, deita( chapa( L, .22, .07, CELULAR ? 2 : 5 ) ), tinta, s * LADO );
	// capô e traseira
	const C = new THREE.Shape(); C.moveTo( .60, .30 ); C.lineTo( 1.90, .30 ); C.bezierCurveTo( 2.06, .36, 2.04, .50, 1.88, .60 ); C.bezierCurveTo( 1.5, .76, 1.0, .82, .60, .82 ); C.closePath(); poe( g, deita( chapa( C, 1.50, .04, 4 ) ), tinta );
	const T = new THREE.Shape(); T.moveTo( - .92, .30 ); T.lineTo( - .92, .82 ); T.bezierCurveTo( - 1.3, .87, - 1.7, .84, - 1.96, .72 ); T.bezierCurveTo( - 2.04, .60, - 2.04, .42, - 1.94, .30 ); T.closePath(); poe( g, deita( chapa( T, 1.50, .04, 4 ) ), tinta );
	for ( const s of [ - 1, 1 ] ) { poe( g, deita( chapa( C, .17, .02, 2 ) ), preto, s * .17, .012, .008 ); poe( g, deita( chapa( T, .17, .02, 2 ) ), preto, s * .17, .012, - .008 ); } // faixas
	poe( g, cx( 1.42, .07, 1.62, .02 ), preto, 0, .25, - .16 ); poe( g, cx( 1.44, .24, .26, .07 ), preto, 0, .78, .56 ); poe( g, cx( .30, .12, .05, .02 ), aceso( '#ffb347', .9 ), .36, .87, .435, - .35 ); // piso, painel e mostrador
	for ( const s of [ - 1, 1 ] ) { poe( g, cx( .50, .16, .52, .06 ), banco, s * .36, .34, - .24 ); poe( g, cx( .50, .62, .16, .07 ), banco, s * .36, .66, - .56, - .20 ); poe( g, cx( .28, .18, .11, .05 ), banco, s * .36, 1.02, - .64, - .20 ); poe( g, tubo( [ [ s * .15, .78, - .84 ], [ s * .17, 1.12, - .80 ], [ s * .36, 1.20, - .79 ], [ s * .55, 1.12, - .80 ], [ s * .57, .78, - .84 ] ], .026, 36, 12 ), cromo ); }
	poe( g, new THREE.TorusGeometry( .165, .019, 12, 36 ), preto, .36, .93, .14, - .42 ); poe( g, cx( .30, .035, .02, .008 ), cromo, .36, .93, .14, - .42 ); poe( g, cil( .022, .022, .34, 12 ).rotateX( pi / 2 - .42 ), preto, .36, .86, .30 );
	// para-brisa baixo, com moldura
	poe( g, tubo( [ [ - .74, .80, .66 ], [ - .66, 1.08, .42 ], [ - .56, 1.13, .38 ], [ .56, 1.13, .38 ], [ .66, 1.08, .42 ], [ .74, .80, .66 ] ], .020, 60, 10 ), preto ); const V = new THREE.Shape(); V.moveTo( - .72, 0 ); V.lineTo( .72, 0 ); V.lineTo( .60, .42 ); V.lineTo( - .60, .42 ); V.closePath(); const vidro = new THREE.MeshPhysicalNodeMaterial( { color: '#9fc4d6', transparent: true, opacity: .22, roughness: .04, metalness: 0, side: THREE.DoubleSide, depthWrite: false } ), pv = poe( g, new THREE.ShapeGeometry( V ), vidro, 0, .80, .65, - .70 ); pv.userData.semSombra = true;
	// cara: boca larga, dois olhos em risco; traseira de fora a fora
	poe( g, cx( 1.18, .17, .10, .04 ), preto, 0, .38, 2.0 ); for ( let i = 0; i < 4; i ++ ) poe( g, cx( 1.10, .010, .02, .004 ), cromo, 0, .33 + i * .034, 2.048 ); poe( g, cx( 1.72, .035, .30, .012 ), preto, 0, .185, 1.95 );
	const farol = aceso( '#fff3d6', 5 ), ruim = aceso( '#ff2a1a', 3.2 ); for ( const s of [ - 1, 1 ] ) { poe( g, cx( .36, .115, .09, .035 ), preto, s * .67, .555, 1.955, 0, s * .16 ); poe( g, cx( .29, .030, .03, .012 ), farol, s * .67, .580, 2.0, 0, s * .16 ); poe( g, cx( .20, .024, .03, .010 ), farol, s * .63, .530, 2.005, 0, s * .16 ); poe( g, cx( .055, .10, 1.72, .02 ), preto, s * .90, .215, .02 ); poe( g, torno( [ [ .036, - .08 ], [ .054, - .08 ], [ .054, .08 ], [ .040, .08 ], [ .036, - .02 ] ], .004, 28 ).rotateX( - pi / 2 ), cromo, s * .46, .27, - 2.0 ); }
	poe( g, cx( 1.36, .13, .07, .03 ), preto, 0, .63, - 1.985 ); poe( g, cx( 1.26, .034, .03, .012 ), ruim, 0, .645, - 2.02 ); poe( g, cx( 1.56, .12, .16, .04 ), preto, 0, .28, - 1.95 );
	// asa
	const A = new THREE.Shape(); A.moveTo( - .17, 0 ); A.quadraticCurveTo( 0, .055, .17, .012 ); A.lineTo( .17, - .006 ); A.quadraticCurveTo( 0, .026, - .17, - .016 ); A.closePath(); poe( g, deita( chapa( A, 1.62, .006, 2 ) ), preto, 0, 1.12, - 1.80, .10 ); for ( const s of [ - 1, 1 ] ) { poe( g, cx( .022, .32, .15, .008 ), preto, s * .52, .96, - 1.76, .12 ); poe( g, cx( .018, .16, .38, .008 ), tinta, s * .81, 1.12, - 1.80 ); }
	// número na porta e placa inventada
	const n = pintado( papel( 256, 256, ( x, w ) => { x.fillStyle = '#f7f2e6'; x.beginPath(); x.arc( w / 2, w / 2, w * .47, 0, 7 ); x.fill(); x.strokeStyle = '#131316'; x.lineWidth = 9; x.stroke(); letra( x, '10', w / 2, w / 2 + 8, 158, '#131316' ); } ), .3, { alfa: true, verniz: .8 } ), p = pintado( papel( 256, 84, ( x, w, h ) => { x.fillStyle = '#f7f2e6'; x.fillRect( 0, 0, w, h ); x.strokeStyle = '#131316'; x.lineWidth = 6; x.strokeRect( 5, 5, w - 10, h - 10 ); letra( x, 'VRUUM', w / 2, h / 2 + 4, 56, '#131316' ); } ), .4 );
	for ( const s of [ - 1, 1 ] ) poe( g, new THREE.PlaneGeometry( .46, .46 ), n, s * .914, .52, - .02, 0, s * pi / 2 ); poe( g, new THREE.PlaneGeometry( .44, .145 ), p, 0, .455, - 2.045, 0, pi ); poe( g, new THREE.PlaneGeometry( .44, .145 ), p, 0, .27, 2.075 );
	const r = junta( g ); r.traverse( o => { if ( o.isMesh && ( o.material === vidro || o.material === farol || o.material === ruim || CELULAR && o.material !== tinta ) ) o.castShadow = false; if ( o.material === vidro ) o.renderOrder = 3; } ); return r;

}

const M = new THREE.Matrix4(), N = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), U = new THREE.Vector3( 1, 1, 1 );
/** O carro montado: lataria e quatro rodas que giram. poe( pos, rumo, { gira, esterco, rola, empina, s } ) */
export class Conversivel {

	constructor() { this.g = new THREE.Group(); this.lata = carro(); this.rodas = new Varios( roda(), 4 ); this.g.add( this.lata, this.rodas.g ); }
	poe( pos, rumo, { gira = 0, esterco = 0, rola = 0, empina = 0, s = 1, pula = 0 } = {} ) {

		const L = this.lata; L.position.copy( pos ); L.position.y += pula; L.rotation.set( empina, rumo, rola, 'YXZ' ); L.scale.setScalar( Math.max( s, 1e-3 ) ); M.compose( pos, Q.setFromEuler( E.set( 0, rumo, 0 ) ), U.setScalar( Math.max( s, 1e-3 ) ) );
		for ( let i = 0; i < 4; i ++ ) { const f = i < 2, d = i % 2 ? 1 : - 1; N.compose( P.set( d * .80, RAIO, EIXOS[ f ? 0 : 1 ] ), Q.setFromEuler( E.set( gira, f ? esterco : 0, 0, 'YXZ' ) ), U.setScalar( 1 ) ); this.rodas.poe( i, N.premultiply( M ) ); }

	}
	descarta() { this.g.removeFromParent(); this.lata.traverse( o => o.geometry?.dispose() ); this.rodas.descarta(); }

}
/** Buzina de ar: três cornetas cromadas num suporte */
export function corneta() {

	const g = new THREE.Group(), cromo = metal( '#e6ebf0', .08 ), preto = plastico( '#141416', .5 ), v = metal( '#d92b2b', .3 ); for ( const [ x, l ] of [ [ - .11, .42 ], [ 0, .56 ], [ .11, .34 ] ] ) { poe( g, torno( [ [ .012, 0 ], [ .020, .02 ], [ .022, l * .5 ], [ .034, l * .78 ], [ .082, l ], [ .078, l + .006 ], [ .028, l * .78 ], [ .012, l * .5 ] ], .002, 36 ).rotateX( pi / 2 ), cromo, x, 0, - .10 ); } poe( g, cx( .32, .055, .09, .02 ), preto, 0, 0, - .08 ); poe( g, cil( .045, .045, .20, 28 ).rotateZ( pi / 2 ), v, 0, - .09, - .06 ); poe( g, cil( .02, .02, .12, 14 ), preto, 0, - .20, - .06 ); return junta( g );

}
void clima;
