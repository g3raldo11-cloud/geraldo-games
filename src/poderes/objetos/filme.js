// Peças de edição de vídeo: visor de gravação, fita de filme em volta da arena, seta de repetir. Desenho próprio.
import * as THREE from 'three/webgpu';
import { Fn, vec2, vec3, vec4, float, uv, abs, floor, fract, max, min, mix, smoothstep, step, texture, sin, time, mx_noise_float } from 'three/tsl';
import { CAMADA, VOLTA, clima, doObjeto } from '../comum.js';
import { desenho, letra, chapa } from '../../elenco/armas.js';
import { tinta } from './tinta.js';
import { junta } from './junta.js';

const mistura = { transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const olha = ( g, m, v ) => { const o = new THREE.Mesh( g, m ); o.v = { forca: 1, tempo: 0, c1: new THREE.Color(), c2: new THREE.Color(), ...v }; o.layers.set( CAMADA ); o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.renderOrder = 9; return o; };

/** Visor da câmera: quatro cantos, mira, REC e bateria. Fica de frente para quem olha */
export function visor() {

	const t = desenho( 1024, 640, ( x, w, h ) => { x.clearRect( 0, 0, w, h ); x.strokeStyle = x.fillStyle = '#ffffff'; x.lineWidth = 14; x.lineCap = 'round'; for ( const [ X, Y, a, b ] of [ [ 24, 24, 1, 1 ], [ w - 24, 24, - 1, 1 ], [ 24, h - 24, 1, - 1 ], [ w - 24, h - 24, - 1, - 1 ] ] ) { x.beginPath(); x.moveTo( X + a * 120, Y ); x.lineTo( X, Y ); x.lineTo( X, Y + b * 120 ); x.stroke(); } x.lineWidth = 6; x.beginPath(); x.moveTo( w / 2 - 26, h / 2 ); x.lineTo( w / 2 + 26, h / 2 ); x.moveTo( w / 2, h / 2 - 26 ); x.lineTo( w / 2, h / 2 + 26 ); x.stroke(); letra( x, 'REC', 148, 84, 64, '#ffffff', { a: 'left' } ); x.strokeRect( w - 170, 60, 86, 44 ); x.fillRect( w - 162, 68, 50, 28 ); x.fillRect( w - 82, 72, 8, 20 ); x.fillStyle = '#ff0000'; x.beginPath(); x.arc( 104, 84, 26, 0, 7 ); x.fill(); } );
	const m = new THREE.MeshBasicNodeMaterial( { ...mistura, depthTest: false } ); m.colorNode = Fn( () => { const k = texture( t, uv() ), verm = smoothstep( .3, .6, k.r.sub( k.g ) ), f = doObjeto( 'forca', 1 ), c1 = doObjeto( 'c1', new THREE.Color() ), a = k.a.mul( f ).mul( mix( 1, step( .45, fract( doObjeto( 'tempo', 0 ) ) ), verm ) ); return vec4( mix( c1, vec3( 1, .03, .02 ), verm ).mul( clima.tinta ).mul( a ).mul( 1.15 ), a ); } )(); return olha( new THREE.PlaneGeometry( 1.6, 1 ), m );

}

/**
 * Linha do tempo: uma fita de cinema curva, em volta da arena, com 8 quadros e a agulha correndo.
 * v.nasce 0..1 desenrola, v.tempo 0..8 é a agulha
 */
export function linhaDoTempo( arco = 3.6 ) {

	const m = new THREE.MeshBasicNodeMaterial( mistura ); m.colorNode = Fn( () => {

		const u = uv(), f = doObjeto( 'forca', 1 ), t = doObjeto( 'tempo', 0 ), nasce = doObjeto( 'nasce', 1 ), c1 = doObjeto( 'c1', new THREE.Color() ), c2 = doObjeto( 'c2', new THREE.Color() ), x = u.x.oneMinus().mul( 8 ), y = u.y, i = floor( x ), q = fract( x );
		const furo = smoothstep( .30, .24, abs( fract( x.mul( 5 ) ).sub( .5 ) ) ).mul( smoothstep( .030, .022, min( abs( y.sub( .055 ) ), abs( y.sub( .945 ) ) ) ) ), quadro = smoothstep( .49, .475, abs( q.sub( .5 ) ).mul( 1.06 ) ).mul( smoothstep( .385, .375, abs( y.sub( .5 ) ) ) ), foi = step( i.add( .02 ), t ), agora = foi.mul( smoothstep( 1.05, 0, t.sub( i ) ) );
		const onda = abs( mx_noise_float( vec2( x.mul( 9 ), 3.7 ) ) ).mul( .30 ).add( .02 ), som = step( abs( y.sub( .30 ) ), onda.mul( .45 ) ).mul( step( .3, fract( x.mul( 26 ) ) ) ).mul( quadro ), ag = smoothstep( .035, .012, abs( x.sub( t ) ) );
		const corQ = mix( vec3( .10, .10, .12 ), c1, foi.mul( .55 ).add( agora.mul( .45 ) ) ), a = max( float( .80 ).sub( furo.mul( .8 ) ), ag ).mul( smoothstep( nasce.add( .004 ), nasce, u.x.oneMinus() ) ).mul( f );
		const c = mix( vec3( .012 ), corQ.mul( clima.tinta ).mul( quadro.mul( .75 ) ), quadro ).add( mix( vec3( .5 ), vec3( .02 ), foi ).mul( clima.tinta ).mul( som ) ).add( c1.mul( clima.luz ).mul( agora.pow( 3 ) ).mul( quadro ).mul( .38 ) ).add( c2.mul( clima.luz ).mul( ag ).mul( .9 ) ); return vec4( c.mul( a ), a );

	} )(); return olha( new THREE.CylinderGeometry( 1, 1, 1, 96, 1, true, - arco / 2, arco ), m, { nasce: 0 } );

}

/** Duas setas em círculo: repetir */
export function setaLaco( cor = '#ffd000' ) {

	const g = new THREE.Group(), m = tinta( cor, .6 ), R = 1, l = .17;
	for ( const s of [ 0, 1 ] ) { const a0 = s * Math.PI + .25, a1 = a0 + 2.05, S = new THREE.Shape(), n = 26; for ( let i = 0; i <= n; i ++ ) { const a = a0 + ( a1 - a0 ) * i / n; S[ i ? 'lineTo' : 'moveTo' ]( Math.cos( a ) * ( R + l / 2 ), Math.sin( a ) * ( R + l / 2 ) ); } const p = ( r, a ) => S.lineTo( Math.cos( a ) * r, Math.sin( a ) * r ); p( R + l * 1.35, a1 ); p( R, a1 + .46 ); p( R - l * 1.35, a1 ); p( R - l / 2, a1 ); for ( let i = n; i >= 0; i -- ) { const a = a0 + ( a1 - a0 ) * i / n; p( R - l / 2, a ); } S.closePath(); const o = new THREE.Mesh( chapa( S, .12, .02, 2 ), m ); o.geometry.rotateX( - Math.PI / 2 ); g.add( o ); }
	return junta( g );

}
void VOLTA; void time; void sin;
