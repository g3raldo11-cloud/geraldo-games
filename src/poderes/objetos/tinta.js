// Tinta de poder: cor chapada com volume leve, que lê bem de dia e de noite e só brilha na borda. Serve para corações, blocos, setas e fitas.
import * as THREE from 'three/webgpu';
import { vec3, vec4, abs, dot, mix, normalView, normalLocal, positionViewDirection, positionLocal, smoothstep, mx_noise_float } from 'three/tsl';
import { clima, doObjeto, CELULAR, LADO } from '../comum.js';
import { desenho } from '../../elenco/armas.js';

const K = CELULAR ? Math.max( .4, LADO / 2048 ) : 1, cache = {};
/** Desenho em papel: o mesmo traço, menor no celular */
export const papel = ( w, h, f ) => desenho( Math.round( w * K ), Math.round( h * K ), x => { x.scale( K, K ); f( x, w, h ); } );
/** cor fixa. luz: quanto a borda acende (0 a 1) */
export function tinta( cor, luz = .35 ) {

	const id = cor + luz; if ( cache[ id ] ) return cache[ id ]; const c = new THREE.Color( cor ), k = vec3( c.r, c.g, c.b ), m = new THREE.MeshPhysicalNodeMaterial( { roughness: .34, clearcoat: .7, clearcoatRoughness: .18 } ), fr = abs( dot( normalView, positionViewDirection ) ).oneMinus();
	m.colorNode = k.mul( .82 ); m.emissiveNode = k.mul( clima.tinta ).mul( fr.pow( 2 ).mul( .9 ).mul( luz * 2 ).add( .10 ) ).add( k.mul( clima.luz ).mul( fr.pow( 3 ) ).mul( luz * .5 ) ); return cache[ id ] = m;

}
/** Luz sólida: some quando o objeto manda (v.forca), com cor por objeto (v.c1, v.c2) */
export const luzSolida = () => cache.luz ??= ( () => { const m = new THREE.MeshBasicNodeMaterial( { transparent: true, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } ), f = doObjeto( 'forca', 1 ), c1 = doObjeto( 'c1', new THREE.Color() ), c2 = doObjeto( 'c2', new THREE.Color() ), fr = abs( dot( normalView, positionViewDirection ) ), n = mx_noise_float( positionLocal.mul( 5 ) ).mul( .12 ).add( .9 ); m.colorNode = vec4( mix( c2.mul( clima.tinta ).mul( 1.1 ), c1.mul( clima.luz ).mul( .55 ), smoothstep( .25, .95, fr ) ).mul( n ).mul( f ), f.mul( .85 ) ); return m; } )();
void normalLocal;
