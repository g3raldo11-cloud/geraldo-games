// No celular cada corpo vestido perde triângulos até caber na meta. A silhueta e o desenho da roupa ficam: some primeiro o que menos se vê.
import * as THREE from 'three/webgpu';
import { MeshoptSimplifier as S } from 'three/addons/libs/meshopt_simplifier.module.js';

/** triângulos no celular: hater comum e chefe */
export const META = { hater: 3900, chefe: 14000 };

export async function emagrece( geo, alvo ) {

	const ix = geo.index.array, A = geo.attributes, n = A.position.count; if ( ix.length / 3 <= alvo ) return geo; await S.ready;
	const at = new Float32Array( n * 5 ); for ( let i = 0; i < n; i ++ ) { at[ i * 5 ] = A.normal.array[ i * 3 ]; at[ i * 5 + 1 ] = A.normal.array[ i * 3 + 1 ]; at[ i * 5 + 2 ] = A.normal.array[ i * 3 + 2 ]; at[ i * 5 + 3 ] = A.uv.array[ i * 2 ]; at[ i * 5 + 4 ] = A.uv.array[ i * 2 + 1 ]; }
	const [ I ] = S.simplifyWithAttributes( new Uint32Array( ix ), A.position.array, 3, at, 5, [ .35, .35, .35, .6, .6 ], null, alvo * 3, 1, [ 'Prune' ] ), [ troca, m ] = S.compactMesh( I ), g = new THREE.BufferGeometry();
	for ( const [ nome, a ] of Object.entries( A ) ) { const k = a.itemSize, arr = new a.array.constructor( m * k ); for ( let i = 0; i < n; i ++ ) { const j = troca[ i ]; if ( j !== 0xffffffff ) for ( let c = 0; c < k; c ++ ) arr[ j * k + c ] = a.array[ i * k + c ]; } const b = new THREE.BufferAttribute( arr, k, a.normalized ); b.gpuType = a.gpuType; g.setAttribute( nome, b ); }
	g.setIndex( new THREE.BufferAttribute( m > 65535 ? I : new Uint16Array( I ), 1 ) ); return g;

}
