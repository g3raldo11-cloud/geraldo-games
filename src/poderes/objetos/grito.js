// O que sai da boca do SOUZA: medidor de volume, balão de fala que rebate e a tarja do "piii".
import * as THREE from 'three/webgpu';
import { Fn, vec2, vec3, vec4, float, uv, step, mix, floor, fract, abs, smoothstep, texture } from 'three/tsl';
import { chapa, cx, letra, plastico, pintado, poe } from '../../elenco/armas.js';
import { CAMADA, clima, doObjeto } from '../comum.js';
import { tinta, papel } from './tinta.js';
import { junta } from './junta.js';
import { GRITOS } from '../voz.js';

/** Barra de volume com o nome do grito em cima. v.n de 0 a 1 */
export function medidor() {

	const t = papel( 512, 384, ( x, w, h ) => { x.fillStyle = '#000'; x.fillRect( 0, 0, w, h ); GRITOS.forEach( ( g, i ) => letra( x, g.nome.toUpperCase(), w / 2, 50 + i * 96, 78, '#fff' ) ); } );
	const m = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } ); m.colorNode = Fn( () => {

		const u = uv(), n = doObjeto( 'n', 0 ), f = doObjeto( 'forca', 1 ), c1 = doObjeto( 'c1', new THREE.Color() ), c2 = doObjeto( 'c2', new THREE.Color() ), c3 = doObjeto( 'c3', new THREE.Color() ), i = floor( n.mul( 4 ) ).clamp( 0, 3 ), nome = texture( t, vec2( u.x, u.y.sub( .5 ).mul( 2 ).add( float( 3 ).sub( i ) ).div( 4 ) ) ).r.mul( step( .5, u.y ) );
		const y = u.y.div( .36 ), q = u.x.mul( 4 ), quarto = floor( q ), alto = quarto.mul( .2 ).add( .4 ), dentro = step( y, alto ).mul( step( abs( fract( q ).sub( .5 ) ), .45 ) ), cheio = step( u.x, n ), cor = mix( c3, mix( c2, c1, smoothstep( 1.5, 3, quarto ) ), smoothstep( 0, 1.5, quarto ) ), a = nome.max( dentro.mul( .95 ) ).max( step( abs( u.x.sub( .5 ) ), .5 ).mul( smoothstep( .5, .3, abs( u.y.sub( .5 ) ) ) ).mul( .34 ) ).mul( f );
		return vec4( mix( mix( vec3( .02 ), cor.mul( cheio.mul( .92 ).add( .08 ) ), dentro ), vec3( 1, .97, .9 ), nome ).mul( clima.tinta ).mul( a ).add( cor.mul( clima.luz ).mul( dentro ).mul( cheio ).mul( .10 ).mul( f ) ), a );

	} )(); const o = new THREE.Mesh( new THREE.PlaneGeometry( .78, .40 ), m ); o.v = { n: 0, forca: 1, c1: new THREE.Color(), c2: new THREE.Color(), c3: new THREE.Color() }; o.layers.set( CAMADA ); o.frustumCulled = false; o.renderOrder = 10; return o;

}
const CONTORNO = r => { const s = new THREE.Shape(), w = .62 * r, h = .42 * r, k = .16; s.moveTo( - w + k, - h ); s.lineTo( - .30, - h ); s.lineTo( - .42, - h - .26 * r ); s.lineTo( - .04, - h ); s.lineTo( w - k, - h ); s.quadraticCurveTo( w, - h, w, - h + k ); s.lineTo( w, h - k ); s.quadraticCurveTo( w, h, w - k, h ); s.lineTo( - w + k, h ); s.quadraticCurveTo( - w, h, - w, h - k ); s.lineTo( - w, - h + k ); s.quadraticCurveTo( - w, - h, - w + k, - h ); return s; };
/** Balão de fala maciço, de borracha: o golpe bate nele e volta */
export function balaoFala() {

	const g = new THREE.Group(); poe( g, chapa( CONTORNO( 1.06 ), .10, .05, 4 ), tinta( '#ff5a4a', .5 ), 0, 0, - .02 ); poe( g, chapa( CONTORNO( .94 ), .06, .03, 3 ), plastico( '#fff6e6', .35, .6 ), 0, .005, .055 );
	const t = pintado( papel( 512, 324, ( x, w, h ) => { letra( x, 'É VOCÊ!', w / 2, h / 2 + 4, 132, '#e0301f' ); } ), .4, { alfa: true } ); for ( const s of [ 1, - 1 ] ) poe( g, new THREE.PlaneGeometry( .98, .62 ), t, 0, .01, s > 0 ? .118 : - .10, 0, s > 0 ? 0 : Math.PI ); return junta( g );

}
/** Tarja preta de censura com o bipe escrito */
export function tarja() {

	const g = new THREE.Group(), t = papel( 512, 128, ( x, w, h ) => { x.fillStyle = '#0b0a0c'; x.fillRect( 0, 0, w, h ); letra( x, 'PIIII', w / 2, h / 2 + 4, 104, '#fff' ); } ); poe( g, cx( .74, .20, .05, .012 ), plastico( '#0b0a0c', .4, .5 ) ); const p = pintado( t, .45 ); for ( const s of [ 1, - 1 ] ) poe( g, new THREE.PlaneGeometry( .72, .18 ), p, 0, 0, s * .0265, 0, s > 0 ? 0 : Math.PI ); return junta( g );

}
