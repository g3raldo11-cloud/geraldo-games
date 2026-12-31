// Fios dos postes: cada um vibra como corda de viola quando a batida bate, e nunca some de tão fino.
import * as THREE from 'three/webgpu';
import { Fn, attribute, varying, vec3, vec4, float, sin, cos, fract, exp, cross, normalize, max, cameraPosition, cameraProjectionMatrix, screenSize } from 'three/tsl';
import { C } from './luz.js';
import { pulsaMundo } from './material.js';

export function fios( dados, chao ) {

	const P = dados.postes.map( ( [ x, z, , dx, dz ] ) => ( { x, z, dx, dz, y: chao.terreno( x, z ) + .1 } ) ), pos = [], tan = [], fio = [], idx = []; let s = 77; const r = ( a, b ) => { s = ( s * 16807 ) % 2147483647; return a + ( b - a ) * s / 2147483647; }, no = ( p, u, y, d ) => [ p.x + p.dz * u + p.dx * d, p.y + y, p.z - p.dx * u + p.dz * d ];
	const corda = ( a, b, raio, barriga, amp ) => { const L = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ), n = Math.max( 3, Math.min( 11, Math.round( L / 3.4 ) ) ), f = r( 0, 1 ), i0 = pos.length / 3, T = [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ]; for ( let i = 0; i <= n; i ++ ) { const t = i / n, y = a[ 1 ] + T[ 1 ] * t - barriga * 4 * t * ( 1 - t ), ty = T[ 1 ] - barriga * 4 * ( 1 - 2 * t ), k = Math.hypot( T[ 0 ], ty, T[ 2 ] ); for ( const l of [ - 1, 1 ] ) { pos.push( a[ 0 ] + T[ 0 ] * t, y, a[ 2 ] + T[ 2 ] * t ); tan.push( T[ 0 ] / k, ty / k, T[ 2 ] / k, l ); fio.push( t, raio, f, amp ); } } for ( let i = 0; i < n; i ++ ) { const q = i0 + i * 2; idx.push( q, q + 1, q + 2, q + 1, q + 3, q + 2 ); } };
	for ( const [ i, j ] of dados.fios ) { const a = P[ i ], b = P[ j ], v = a.dx * b.dx + a.dz * b.dz < 0 ? - 1 : 1, L = Math.hypot( a.x - b.x, a.z - b.z ); for ( const u of [ - .92, .3, .92 ] ) corda( no( a, u, 9.14, .135 ), no( b, u * v, 9.14, .135 ), .007, L * .014, .05 ); corda( no( a, 0, 7.8, .16 ), no( b, 0, 7.8, .16 ), .021, L * .020, .09 ); for ( let k = 0; k < 3; k ++ ) corda( no( a, 0, 6.45 - k * .2, .14 ), no( b, 0, 6.45 - k * .2 + r( - .08, .08 ), .14 ), r( .008, .014 ), L * r( .018, .036 ), .12 ); if ( r( 0, 1 ) < .3 ) corda( no( a, 0, 6.0, .14 ), no( b, 0, 6.1, .14 ), .02, L * r( .04, .055 ), .16 ); }
	for ( const [ i, x, y, z ] of dados.ramais ) { const p = P[ i ]; corda( no( p, 0, 7.6, .16 ), [ x, y, z ], .009, r( .25, .6 ), .10 ); }
	const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) ); g.setAttribute( 'tan', new THREE.Float32BufferAttribute( tan, 4 ) ); g.setAttribute( 'fio', new THREE.Float32BufferAttribute( fio, 4 ) ); g.setIndex( idx );
	const m = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, side: THREE.DoubleSide } ), A = attribute( 'position', 'vec3' ), T = attribute( 'tan', 'vec4' ), F = attribute( 'fio', 'vec4' ), f = fract( C.batida.add( F.z.mul( .12 ) ) ), meio = sin( F.x.mul( Math.PI ) );
	const vibra = exp( f.mul( - 3.6 ) ).mul( cos( f.mul( 34 ) ) ).mul( sin( F.x.mul( Math.PI * 3 ) ).mul( .55 ).add( meio.mul( .6 ) ) ), vento = sin( C.tempo.mul( 1.1 ).add( F.z.mul( 20 ) ) ).mul( meio ).mul( .35 ), c = A.add( pulsaMundo( A ) ).add( vec3( 0, vibra.mul( F.w ).mul( C.danca ), 0 ) ).add( vec3( T.z, .2, T.x.negate() ).mul( vento.mul( F.w ) ) );
	const olha = cameraPosition.sub( c ), px = olha.length().div( cameraProjectionMatrix.element( 1 ).y.mul( screenSize.y ) ).mul( .62 ), w = max( F.y, px ); m.positionNode = c.add( normalize( cross( T.xyz, olha ) ).mul( T.w ).mul( w ) ); m.colorNode = vec4( vec3( .016, .015, .016 ), varying( F.y.div( w ).clamp( .12, 1 ) ) ); void Fn; void float;
	const o = new THREE.Mesh( g, m ); o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.renderOrder = 2; o.name = 'fios'; return o;

}
