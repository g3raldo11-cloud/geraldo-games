// Cascas em volta de alguém ou de um lugar: bolha de timeout, cúpula de seguidores, parede com letreiro.
import * as THREE from 'three/webgpu';
import { papel } from './tinta.js';
import { Fn, vec2, vec3, vec4, float, uv, abs, dot, sin, normalView, positionViewDirection, positionLocal, positionWorld, mx_noise_float, smoothstep, mix, texture, atan, acos, fract, floor, length, max, normalize } from 'three/tsl';
import { CAMADA, VOLTA, clima, doObjeto } from '../comum.js';
import { letra } from '../../elenco/armas.js';
import { FORMA } from '../formas.js';

const mistura = { transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, mats = {};
const olha = ( g, m, v ) => { const o = new THREE.Mesh( g, m ); o.v = { forca: 1, tempo: 0, toque: new THREE.Vector4( 0, 0, 0, 9 ), ...v }; o.layers.set( CAMADA ); o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.renderOrder = 5; return o; };
const nos = () => ( { f: doObjeto( 'forca', 1 ), t: doObjeto( 'tempo', 0 ), c1: doObjeto( 'c1', new THREE.Color() ), c2: doObjeto( 'c2', new THREE.Color() ), toque: doObjeto( 'toque', new THREE.Vector4() ), nasce: doObjeto( 'nasce', 1 ), fr: abs( dot( normalView, positionViewDirection ) ).oneMinus() } );
/** Onda que corre na casca a partir de onde encostaram: toque = direção + batidas desde o toque */
const ondinha = ( p, k ) => { const d = acos( dot( normalize( p ), normalize( k.xyz.add( 1e-4 ) ) ).clamp( - 1, 1 ) ), r = k.w.mul( 1.5 ); return smoothstep( .16, 0, abs( d.sub( r ) ) ).mul( smoothstep( 1.3, 0, k.w ) ); };

/** Bolha de sabão grossa: cor que muda de lado, brilho na borda, ponteiro de contagem correndo em volta */
export const bolha = () => olha( new THREE.SphereGeometry( 1, 64, 40 ), mats.bolha ??= ( () => { const m = new THREE.MeshBasicNodeMaterial( mistura ); m.positionNode = positionLocal.mul( mx_noise_float( positionLocal.mul( 2.2 ).add( doObjeto( 'tempo', 0 ).mul( .9 ) ) ).mul( .045 ).add( 1 ) ); m.colorNode = Fn( () => { const { f, t, c1, c2, toque, fr } = nos(), p = positionLocal, n = mx_noise_float( p.mul( 2.4 ).add( t.mul( .35 ) ) ), filme = sin( fr.mul( 7 ).add( n.mul( 4 ) ).add( vec3( 0, 2.1, 4.2 ) ) ).mul( .5 ).add( .5 ), borda = smoothstep( .45, 1, fr ), luz = smoothstep( .985, .998, dot( normalize( p ), normalize( vec3( - .5, .75, .55 ) ) ) ), on = ondinha( p, toque ); const a = borda.mul( .55 ).add( .07 ).add( on.mul( .5 ) ).mul( f ); return vec4( mix( filme, c1, .62 ).mul( clima.tinta ).mul( borda.mul( .75 ).add( .06 ) ).add( c1.mul( clima.luz ).mul( smoothstep( .86, 1, fr ).mul( .30 ).add( on.mul( .55 ) ) ) ).add( clima.tinta.mul( luz ).mul( 2 ) ).add( c2.mul( 0 ) ).mul( f ), a ); } )(); return m; } )() );

/** Cúpula de placas (a forma do dono se repete nela). nasce de 0 a 1 sobe do chão */
export const cupula = ( forma = 'octogono' ) => olha( new THREE.SphereGeometry( 1, 80, 40, 0, VOLTA, 0, Math.PI / 2 ), mats[ 'cupula' + forma ] ??= ( () => {

	const m = new THREE.MeshBasicNodeMaterial( mistura ); m.colorNode = Fn( () => { const { f, t, c1, c2, toque, nasce, fr } = nos(), p = positionLocal, ang = atan( p.x, p.z ).div( VOLTA ).add( .5 ), h = acos( p.y.clamp( 0, 1 ) ).div( Math.PI / 2 ), faixa = floor( h.mul( 6 ) ), nn = floor( sin( h.mul( Math.PI / 2 ) ).mul( 24 ).max( 3 ) ), nl = floor( sin( faixa.add( .5 ).div( 6 ).mul( Math.PI / 2 ) ).mul( 24 ).max( 3 ) ), q = vec2( fract( ang.mul( nl ).add( faixa.mul( .5 ) ) ), fract( h.mul( 6 ) ) ).sub( .5 ).mul( 2 ), d = FORMA[ forma ]( q.div( .92 ) ), linha = smoothstep( .09, .0, abs( d.sub( - .06 ) ) ), dentro = smoothstep( 0, - .1, d ), id = floor( ang.mul( nl ).add( faixa.mul( .5 ) ) ).add( faixa.mul( 31 ) ), pisca = mx_noise_float( vec3( id.mul( 3.7 ), t.mul( .8 ), faixa ) ).mul( .5 ).add( .5 ); void nn;
		const sobe = smoothstep( h.oneMinus(), h.oneMinus().add( .06 ), nasce.mul( 1.08 ) ), fio = smoothstep( .07, 0, abs( nasce.mul( 1.08 ).sub( h.oneMinus() ).sub( .03 ) ) ).mul( smoothstep( 1, .92, nasce ) ), on = ondinha( p, toque ), a = linha.mul( .55 ).add( dentro.mul( pisca.mul( .13 ).add( .05 ) ) ).add( fr.pow( 3 ).mul( .35 ) ).add( on.mul( .55 ) ).mul( sobe ).mul( f );
		return vec4( c1.mul( clima.tinta ).mul( a ).add( c1.mul( clima.luz ).mul( linha.mul( pisca ).mul( .16 ).add( on.mul( .7 ) ).add( fio ) ).mul( sobe.max( fio ) ).mul( f ) ).add( c2.mul( clima.tinta ).mul( on ).mul( .3 ).mul( f ) ), a ); } )(); return m; } )(), { nasce: 0 } );

/** Letreiro que corre em volta de um círculo */
export function letreiro( txt, voltas = 3 ) {

	const t = papel( 1024, 96, ( x, w, h ) => { x.fillStyle = '#000'; x.fillRect( 0, 0, w, h ); letra( x, txt, w / 2, h / 2 + 4, 74, '#fff' ); } ); t.wrapS = THREE.RepeatWrapping;
	const m = new THREE.MeshBasicNodeMaterial( mistura ); m.colorNode = Fn( () => { const { f, t: tt, c1, c2, nasce } = nos(), u = uv(), k = texture( t, vec2( u.x.mul( voltas ).sub( tt.mul( .06 ) ), u.y ) ).r, borda = smoothstep( .10, .04, abs( abs( u.y.sub( .5 ) ).sub( .46 ) ) ), chuva = sin( u.y.mul( 95 ) ).mul( .12 ).add( .88 ), s = smoothstep( 0, .02, nasce.sub( abs( u.x.sub( .5 ) ).mul( 2 ) ) ), a = k.mul( .9 ).add( borda.mul( .6 ) ).add( .26 ).mul( f ).mul( s ).clamp( 0, 1 ); return vec4( mix( vec3( .012, .02, .016 ), c1, k.mul( chuva ).max( borda ) ).mul( clima.tinta ).mul( a ).add( c1.mul( clima.luz ).mul( k.mul( .10 ).add( borda.mul( .16 ) ) ).mul( a ) ).add( c2.mul( 0 ) ), a ); } )();
	return olha( new THREE.CylinderGeometry( 1, 1, 1, 120, 1, true ), m, { nasce: 0 } );

}
/** Folha de seleção que varre para a frente, como quem marca um texto para apagar */
export const varredura = () => olha( new THREE.CylinderGeometry( 1, 1, 1, 48, 1, true, - .85, 1.7 ), mats.varre ??= ( () => { const m = new THREE.MeshBasicNodeMaterial( mistura ); m.colorNode = Fn( () => { const { f, t, c1, c2 } = nos(), u = uv(), ex = smoothstep( .012, .004, abs( abs( u.x.sub( .5 ) ).sub( .49 ) ) ), ey = smoothstep( .03, .012, abs( abs( u.y.sub( .5 ) ).sub( .48 ) ) ), b = max( ex, ey ), li = smoothstep( .35, .5, abs( fract( u.y.mul( 9 ) ).sub( .5 ) ) ), tx = smoothstep( .35, .5, mx_noise_float( vec3( floor( u.x.mul( 46 ) ), floor( u.y.mul( 9 ) ), 3 ) ).add( .55 ) ).mul( li.oneMinus() ), cur = smoothstep( .03, .0, abs( fract( t.mul( .5 ) ).sub( u.y.oneMinus() ) ) ), a = b.mul( .8 ).add( tx.mul( .22 ) ).add( .15 ).add( cur.mul( .3 ) ).mul( f ).clamp( 0, 1 ); return vec4( c1.mul( clima.tinta ).mul( a ).mul( .9 ).add( c1.mul( clima.luz ).mul( b.mul( .5 ).add( cur.mul( .4 ) ) ).mul( f ) ).add( c2.mul( 0 ) ), a ); } )(); void float; void length; void positionWorld; return m; } )() );
