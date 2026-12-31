// Tira triângulos dos corpos vestidos: no celular o corpo inteiro cabe na meta, e em qualquer aparelho a sombra usa uma versão bem mais simples.
// A silhueta e o desenho da roupa ficam: some primeiro o que menos se vê.
import * as THREE from 'three/webgpu';
import { MeshoptSimplifier as S } from 'three/addons/libs/meshopt_simplifier.module.js';

/** triângulos no celular: hater comum e chefe. sombra: quantos bastam para a sombra no chão */
export const META = { hater: 3500, chefe: 13500, sombra: 650 };

/** Devolve o corpo com até `alvo` triângulos. No fim da lista vão os da sombra: geo.nitido e geo.sombra dizem quantos pontos cada parte usa */
export async function emagrece( geo, alvo ) {

	await S.ready; const A = geo.attributes, P = A.position.array, n = A.position.count, I0 = new Uint32Array( geo.index.array ), at = new Float32Array( n * 5 ), N = A.normal.array, U = A.uv.array; for ( let i = 0; i < n; i ++ ) { for ( let k = 0; k < 3; k ++ ) at[ i * 5 + k ] = N[ i * 3 + k ]; at[ i * 5 + 3 ] = U[ i * 2 ]; at[ i * 5 + 4 ] = U[ i * 2 + 1 ]; }
	// tira primeiro as pecinhas menores que `m` do corpo, depois junta triângulos; se não couber, tira peças um pouco maiores
	const reduz = ( I, q, peso ) => { let r = I; for ( const m of [ .004, .009, .016, .026, .04 ] ) { const J = S.simplifyPrune( I, P, 3, m ); r = S.simplifyWithAttributes( J, P, 3, at, 5, [ peso, peso, peso, peso * 1.6, peso * 1.6 ], null, q * 3, .2, [] )[ 0 ]; if ( r.length / 3 <= q * 1.04 ) break; } return r; };
	const I = I0.length / 3 > alvo ? reduz( I0, alvo, .35 ) : I0, Z = reduz( I, META.sombra, .01 ), T = new Uint32Array( I.length + Z.length ); T.set( I ); T.set( Z, I.length ); const [ troca, m ] = S.compactMesh( T ), g = new THREE.BufferGeometry();
	for ( const [ nome, a ] of Object.entries( A ) ) { const k = a.itemSize, arr = new a.array.constructor( m * k ); for ( let i = 0; i < n; i ++ ) { const j = troca[ i ]; if ( j !== 0xffffffff ) for ( let c = 0; c < k; c ++ ) arr[ j * k + c ] = a.array[ i * k + c ]; } const b = new THREE.BufferAttribute( arr, k, a.normalized ); b.gpuType = a.gpuType; g.setAttribute( nome, b ); }
	g.setIndex( new THREE.BufferAttribute( m > 65535 ? T : new Uint16Array( T ), 1 ) ); g.nitido = I.length; g.sombra = Z.length; g.setDrawRange( 0, I.length ); return g;

}
/** folha pintada na hora: menor no celular */
export function miudo( tela, lado ) { if ( tela.width <= lado ) return tela; const c = document.createElement( 'canvas' ); c.width = c.height = lado; const x = c.getContext( '2d' ); x.imageSmoothingQuality = 'high'; x.drawImage( tela, 0, 0, lado, lado ); return c; }
