// Os brinquedos da DOLLZITA: cartucho, kart, bloco, pé de batata, roleta, placar de luta, bola e pinos. Tudo desenho próprio, sem marca de ninguém.
import * as THREE from 'three/webgpu';
import { Fn, vec2, vec3, vec4, float, uv, abs, step, mix, max, smoothstep, fract, floor, sin, mx_noise_float } from 'three/tsl';
import { poe, cil, cx, torno, tubo, chapa, metal, plastico, pintado, letra, aceso } from '../../elenco/armas.js';
import { CAMADA, VOLTA, clima, doObjeto } from '../comum.js';
import { tinta, papel } from './tinta.js';
import { junta } from './junta.js';

const pi = Math.PI;
/** Cartucho de jogo com etiqueta costurada */
export function cartucho() {

	const g = new THREE.Group(), casca = plastico( '#d7c9e6', .40, .3 ), rosa = plastico( '#ff5fa2', .34, .5 ); poe( g, cx( .34, .30, .07, .018 ), casca ); poe( g, cx( .22, .06, .06, .008 ), plastico( '#2a2833', .5 ), 0, - .165, 0 ); for ( let i = 0; i < 5; i ++ ) poe( g, cx( .012, .05, .075, .003 ), rosa, - .14 + i * .02, .10, 0 );
	poe( g, new THREE.PlaneGeometry( .25, .17 ), pintado( papel( 256, 176, ( x, w, h ) => { x.fillStyle = '#ff7ab3'; x.fillRect( 0, 0, w, h ); x.strokeStyle = '#fff'; x.lineWidth = 5; x.setLineDash( [ 14, 9 ] ); x.strokeRect( 10, 10, w - 20, h - 20 ); letra( x, 'JOGA', w / 2, 62, 58, '#fff' ); letra( x, 'ISSO', w / 2, 120, 58, '#ffe500' ); } ), .4, { verniz: .5 } ), 0, .005, .0365 ); return junta( g );

}
/** Kart de brinquedo: bico redondo, pneu gordo, banco e um capacete que olha para a frente. Frente em +z, 1,5 m */
export function kart( cor = '#ff5fa2' ) {

	const g = new THREE.Group(), c = plastico( cor, .26, .9 ), preto = plastico( '#17171b', .6 ), claro = plastico( '#f6f1ea', .3, .6 ), aro = metal( '#d6dbe2', .22 ), amar = plastico( '#ffd000', .3, .6 );
	const bico = new THREE.Shape(); bico.moveTo( - .26, - .75 ); bico.lineTo( .26, - .75 ); bico.bezierCurveTo( .34, - .2, .34, .35, .20, .70 ); bico.quadraticCurveTo( 0, .86, - .20, .70 ); bico.bezierCurveTo( - .34, .35, - .34, - .2, - .26, - .75 ); const b = chapa( bico, .22, .07, 5 ); b.rotateX( pi / 2 ); poe( g, b, c, 0, .30, 0 );
	poe( g, cx( .92, .10, .22, .04 ), claro, 0, .26, .74 ); poe( g, cx( .86, .20, .16, .06 ), c, 0, .30, - .74 ); poe( g, cx( .50, .42, .12, .05 ), preto, 0, .56, - .42, - .18 ); poe( g, new THREE.TorusGeometry( .12, .020, 10, 28 ).rotateX( - 1.0 ), preto, 0, .60, .16 ); poe( g, cil( .014, .014, .26, 10 ).rotateX( .57 ), aro, 0, .52, .24 );
	for ( const [ x, z, r, l ] of [ [ .46, .46, .19, .16 ], [ - .46, .46, .19, .16 ], [ .50, - .48, .24, .22 ], [ - .50, - .48, .24, .22 ] ] ) { poe( g, torno( [ [ r * .4, - l / 2 ], [ r * .92, - l / 2 ], [ r, - l * .32 ], [ r, l * .32 ], [ r * .92, l / 2 ], [ r * .4, l / 2 ] ], .02, 36 ).rotateZ( pi / 2 ), preto, x, r, z ); poe( g, cil( r * .46, r * .46, l + .02, 18 ).rotateZ( pi / 2 ), amar, x, r, z ); }
	for ( const s of [ - 1, 1 ] ) poe( g, tubo( [ [ s * .20, .36, - .60 ], [ s * .24, .42, - .86 ], [ s * .24, .52, - .98 ] ], .035, 14, 10 ), aro ); // escapamentos
	poe( g, new THREE.SphereGeometry( .19, 32, 24 ), c, 0, .96, - .20 ); poe( g, new THREE.SphereGeometry( .175, 28, 18, pi * .16, pi * .68, pi * .34, pi * .26 ), plastico( '#101218', .08, 1 ), 0, .965, - .170 ).scale.setScalar( 1.10 ); poe( g, cx( .34, .34, .24, .10 ), claro, 0, .66, - .22 ); for ( const s of [ - 1, 1 ] ) poe( g, tubo( [ [ s * .17, .76, - .20 ], [ s * .24, .66, - .02 ], [ s * .11, .62, .15 ] ], .045, 12, 10 ), claro );
	return junta( g );

}
/** Pé de batata: monte de terra, folhas e a batata de fora */
export function pe() {

	const g = new THREE.Group(), folha = plastico( '#4fae3c', .5 ), t = plastico( '#5b3320', .9 ); folha.side = THREE.DoubleSide; const m = new THREE.SphereGeometry( .26, 24, 10, 0, VOLTA, 0, pi / 2 ), P = m.attributes.position; for ( let i = 0; i < P.count; i ++ ) { const x = P.getX( i ), z = P.getZ( i ); P.setY( i, P.getY( i ) * .42 + Math.sin( x * 31 ) * Math.cos( z * 27 ) * .012 ); } m.computeVertexNormals(); poe( g, m, t );
	const f = new THREE.Shape(); f.moveTo( 0, 0 ); f.bezierCurveTo( .09, .06, .10, .20, 0, .30 ); f.bezierCurveTo( - .10, .20, - .09, .06, 0, 0 ); for ( let i = 0; i < 7; i ++ ) { const a = i / 7 * VOLTA, o = poe( g, chapa( f, .012, .004, 2 ), folha, Math.cos( a ) * .03, .10, Math.sin( a ) * .03 ); o.rotation.set( 0, - a + pi / 2, 0 ); o.rotateX( .5 + ( i % 3 ) * .18 ); o.scale.setScalar( .8 + ( i % 2 ) * .35 ); } return junta( g );

}
export function batata() { const g = new THREE.SphereGeometry( .15, 28, 20 ), P = g.attributes.position; for ( let i = 0; i < P.count; i ++ ) { const x = P.getX( i ), y = P.getY( i ), z = P.getZ( i ), k = 1 + Math.sin( x * 23 + 1 ) * .05 + Math.sin( z * 19 + y * 13 ) * .06; P.setXYZ( i, x * k * .86, y * k * 1.22, z * k * .8 ); } g.computeVertexNormals(); const G = new THREE.Group(); poe( G, g, plastico( '#c9964e', .62 ) ); for ( const [ x, y, z ] of [ [ .06, .07, .11 ], [ - .05, .07, .11 ] ] ) poe( G, new THREE.SphereGeometry( .017, 12, 10 ), plastico( '#17131c', .2, 1 ), x, y, z ); poe( G, tubo( [ [ - .035, .025, .118 ], [ 0, .010, .124 ], [ .035, .025, .118 ] ], .006, 10, 6 ), plastico( '#17131c', .3 ) ); return junta( G ); }
/** Bola de metal e pino de borracha do fliperama */
export const bolona = () => { const g = new THREE.Group(); poe( g, new THREE.SphereGeometry( .5, 48, 32 ), metal( '#d9dee6', .10 ) ); return junta( g ); };
export function pino() { const g = new THREE.Group(); poe( g, torno( [ [ 0, 0 ], [ .46, 0 ], [ .46, .10 ], [ .34, .16 ], [ .30, .40 ], [ .42, .48 ], [ .46, .58 ], [ .40, .66 ], [ 0, .72 ] ], .02, 48 ), plastico( '#f6f1ea', .28, .8 ) ); poe( g, new THREE.TorusGeometry( .38, .07, 14, 48 ).rotateX( pi / 2 ), tinta( '#ff5fa2', .6 ), 0, .30, 0 ); poe( g, cil( .30, .30, .03, 40 ), aceso( '#ffd94a', 2 ), 0, .73, 0 ); return junta( g ); }
/** Pedra em brasa que cai do céu */
export function meteoro() { const g = new THREE.IcosahedronGeometry( .55, 5 ), P = g.attributes.position; for ( let i = 0; i < P.count; i ++ ) { const x = P.getX( i ), y = P.getY( i ), z = P.getZ( i ), k = 1 + Math.sin( x * 7 + 2 ) * .10 + Math.sin( y * 9 + z * 5 ) * .10; P.setXYZ( i, x * k, y * k, z * k ); } g.computeVertexNormals(); const m = new THREE.MeshStandardNodeMaterial( { roughness: .9 } ); m.colorNode = vec3( .06, .05, .06 ); m.emissiveNode = vec3( 1, .28, .05 ).mul( clima.luz ).mul( smoothstep( .12, .5, mx_noise_float( uv().mul( 14 ) ).abs().oneMinus().sub( .55 ) ) ); const G = new THREE.Group(); poe( G, g, m ); return junta( G ); }

/** Roleta de pé: três fatias com desenho, pinos na borda e ponteiro. `.roda` gira */
export function roleta() {

	const g = new THREE.Group(), base = new THREE.Group(), roda = new THREE.Group(), ouro = metal( '#e9b64a', .22 ), t = papel( 1024, 1024, ( x, w ) => {

		const c = w / 2, FAT = [ [ '#ff7ab3', 'FLIPERAMA' ], [ '#7a5cff', 'METEOROS' ], [ '#ffd000', 'MODO CHEFE' ] ]; for ( let i = 0; i < 6; i ++ ) { const [ cor, nome ] = FAT[ i % 3 ], a = i / 6 * VOLTA - pi / 2 - pi / 6; x.fillStyle = cor; x.beginPath(); x.moveTo( c, c ); x.arc( c, c, c, a, a + VOLTA / 6 ); x.closePath(); x.fill(); x.save(); x.translate( c, c ); x.rotate( a + pi / 6 ); letra( x, nome, c * .60, 0, 66, i % 3 === 2 ? '#2a1a3a' : '#fff', { a: 'center' } ); x.restore(); } x.strokeStyle = '#fff'; x.lineWidth = 8; x.setLineDash( [ 22, 14 ] ); x.beginPath(); x.arc( c, c, c - 26, 0, 7 ); x.stroke();

	} );
	poe( roda, new THREE.CylinderGeometry( 1.2, 1.2, .10, 72 ).rotateX( pi / 2 ), plastico( '#f6f1ea', .3, .6 ) ); poe( roda, new THREE.CircleGeometry( 1.16, 72 ), pintado( t, .35, { verniz: .7 } ), 0, 0, .052 ); poe( roda, new THREE.TorusGeometry( 1.21, .05, 14, 72 ), ouro ); for ( let i = 0; i < 12; i ++ ) { const a = i / 12 * VOLTA; poe( roda, new THREE.SphereGeometry( .04, 14, 10 ), aceso( '#fff0b0', 2.2 ), Math.cos( a ) * 1.21, Math.sin( a ) * 1.21, .05 ); } poe( roda, cil( .16, .16, .10, 32 ).rotateX( pi / 2 ), ouro, 0, 0, .07 );
	for ( const s of [ - 1, 1 ] ) poe( base, tubo( [ [ 0, 0, - .10 ], [ s * .5, - .9, - .16 ], [ s * .85, - 1.62, - .10 ] ], .055, 20, 12 ), plastico( '#b48cff', .3, .6 ) ); const p = new THREE.Shape(); p.moveTo( - .13, .20 ); p.lineTo( .13, .20 ); p.lineTo( 0, - .16 ); p.closePath(); poe( base, chapa( p, .08, .02, 3 ), tinta( '#ff3d5a', .5 ), 0, 1.30, .12 );
	const R = junta( roda ), B = junta( base ); g.add( B, R ); g.roda = R; return g;

}

/** Placar de luta: duas barras de vida de fliperama. v.a e v.b de 0 a 1 */
export function placar() {

	const m = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } ); m.colorNode = Fn( () => {

		const u = uv(), f = doObjeto( 'forca', 1 ), a = doObjeto( 'a', 1 ), b = doObjeto( 'b', 1 ), c1 = doObjeto( 'c1', new THREE.Color() ), c2 = doObjeto( 'c2', new THREE.Color() ), px = floor( u.mul( vec2( 128, 10 ) ) ).add( .5 ).div( vec2( 128, 10 ) ), lado = step( .5, px.x ), x = mix( float( .47 ).sub( px.x ), px.x.sub( .53 ), lado ).div( .45 ), dentro = step( 0, x ).mul( step( x, 1 ) ).mul( step( .18, px.y ) ).mul( step( px.y, .82 ) ), moldura = step( - .035, x ).mul( step( x, 1.035 ) ), cheio = step( x, mix( a, b, lado ) ), brilho = step( .62, px.y ).mul( .35 ).add( .75 );
		const c = mix( vec3( .02 ), mix( vec3( .28, .02, .04 ), mix( c1, c2, lado ).mul( brilho ), cheio ), dentro ).mul( clima.tinta ), al = moldura.mul( .92 ).mul( f ); return vec4( c.mul( al ).add( mix( c1, c2, lado ).mul( clima.luz ).mul( cheio ).mul( dentro ).mul( .10 ).mul( f ) ), al );

	} )(); const o = new THREE.Mesh( new THREE.PlaneGeometry( 4.2, .30 ), m ); o.v = { forca: 1, a: 1, b: 1, c1: new THREE.Color(), c2: new THREE.Color() }; o.layers.set( CAMADA ); o.frustumCulled = false; o.renderOrder = 9; return o;

}
/** Cubo com quina, para pintar por cópia */
export const cubo = () => { const g = new THREE.Group(); poe( g, cx( 1, 1, 1, .09 ), plastico( '#ffffff', .26, .8 ) ); poe( g, cx( .62, .62, 1.02, .05 ), plastico( '#ffffff', .4, .4 ) ); return junta( g ); };
void max; void abs; void fract; void sin;
