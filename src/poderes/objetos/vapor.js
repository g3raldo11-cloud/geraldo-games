// Cone de vapor de quem passa da velocidade do som: ar úmido que vira nuvem por um instante, iluminado pelo sol
import * as THREE from 'three/webgpu';
import { Fn, vec3, vec4, float, uv, abs, dot, normalView, positionViewDirection, positionLocal, mx_noise_float, smoothstep, sin, cos } from 'three/tsl';
import { CAMADA, VOLTA, clima, doObjeto } from '../comum.js';

let g = null, m = null;
export function vapor() {

	g ??= new THREE.LatheGeometry( Array.from( { length: 22 }, ( _, i ) => { const t = i / 21; return new THREE.Vector2( .06 + Math.pow( t, .72 ) * .94, - t * .62 - t * t * .25 ); } ), 72 ).rotateX( Math.PI / 2 );
	m ??= ( () => { const x = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } ); x.colorNode = Fn( () => { const u = uv(), f = doObjeto( 'forca', 0 ), t = doObjeto( 'tempo', 0 ), a = u.x.mul( VOLTA ), n = mx_noise_float( vec3( cos( a ).mul( 3.2 ), sin( a ).mul( 3.2 ), u.y.mul( 1.6 ).sub( t.mul( 5 ) ) ) ).mul( .5 ).add( .5 ), fino = mx_noise_float( vec3( cos( a ).mul( 11 ), sin( a ).mul( 11 ), u.y.mul( 3 ).sub( t.mul( 9 ) ) ) ).mul( .5 ).add( .5 ), fr = abs( dot( normalView, positionViewDirection ) ).oneMinus(); const d = smoothstep( 0, .12, u.y ).mul( smoothstep( 1, .25, u.y ) ).mul( smoothstep( .25, .85, n.mul( .75 ).add( fino.mul( .45 ) ) ) ).mul( fr.mul( .75 ).add( .18 ) ).mul( f ).clamp( 0, .72 ); return vec4( clima.sol.mul( .62 ).add( clima.amb.mul( 1.1 ) ).mul( d ), d ); } )(); void positionLocal; void float; return x; } )();
	const o = new THREE.Mesh( g, m ); o.v = { forca: 0, tempo: 0 }; o.layers.set( CAMADA ); o.frustumCulled = false; o.renderOrder = 6; return o;

}
/** Solta um cone: nasce apertado, abre e some. dir: para onde o corpo ia */
export function soltaVapor( a, o, pos, dir, { tam = 1.3, dura = 1, forca = 1, segue = null, cresce = 1.7 } = {} ) { const t0 = a.b; o.v.forca = 0; o.position.copy( pos ); o.lookAt( pos.x + dir.x, pos.y + dir.y, pos.z + dir.z ); a.ate( t0 + dura ); a.k.objeto( o, ( x, dt ) => { const t = ( a.b - t0 ) / dura; x.v.tempo += dt; x.v.forca = forca * Math.min( 1, t * 12 ) * ( 1 - Math.min( 1, t ) ) ** 1.3; if ( segue ) x.position.copy( segue() ); const s = tam * ( .35 + ( 1 - Math.exp( - t * 5 ) ) * cresce * .65 ); x.scale.set( s, s, s * ( 1 - t * .35 ) ); return t >= 1; } ); }
