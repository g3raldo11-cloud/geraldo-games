// Junta as peças de um objeto por material: um carro de 40 peças vira 5 ou 6 chamadas de desenho.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAMADA } from '../comum.js';

export function junta( grupo, { sombra = true } = {} ) {

	grupo.updateMatrixWorld( true ); const inv = grupo.matrixWorld.clone().invert(), por = new Map(), fica = [];
	grupo.traverse( o => { if ( ! o.isMesh ) return; if ( o.userData.solto ) { fica.push( o ); return; } const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4( o.matrixWorld.clone().premultiply( inv ) ); if ( o.matrixWorld.determinant() < 0 ) { for ( const a of Object.values( g.attributes ) ) for ( let i = 0; i < a.count; i += 3 ) for ( let k = 0; k < a.itemSize; k ++ ) { const t = a.array[ i * a.itemSize + k ]; a.array[ i * a.itemSize + k ] = a.array[ ( i + 2 ) * a.itemSize + k ]; a.array[ ( i + 2 ) * a.itemSize + k ] = t; } } for ( const n of Object.keys( g.attributes ) ) if ( ! [ 'position', 'normal', 'uv' ].includes( n ) ) g.deleteAttribute( n ); if ( ! g.attributes.uv ) g.setAttribute( 'uv', new THREE.BufferAttribute( new Float32Array( g.attributes.position.count * 2 ), 2 ) ); const l = por.get( o.material ) ?? []; l.push( g ); por.set( o.material, l ); } );
	const r = new THREE.Group(); for ( const [ m, l ] of por ) { const o = new THREE.Mesh( l.length > 1 ? mergeGeometries( l ) : l[ 0 ], m ); r.add( o ); }
	for ( const o of fica ) { const p = o.getWorldPosition( new THREE.Vector3() ).applyMatrix4( inv ), q = o.getWorldQuaternion( new THREE.Quaternion() ), e = o.getWorldScale( new THREE.Vector3() ); r.add( o ); o.position.copy( p ); o.quaternion.copy( q ); o.scale.copy( e ); }
	r.traverse( o => { o.layers.set( CAMADA ); if ( o.isMesh ) { o.castShadow = sombra && ! o.userData.semSombra; o.receiveShadow = true; o.frustumCulled = false; } } ); return r;

}
/** Um estoque de objetos iguais, para não criar nada na hora */
export class Estoque { constructor( n, faz ) { this.l = Array.from( { length: n }, faz ); this.i = 0; } pega() { return this.l[ this.i ++ % this.l.length ]; } descarta() { for ( const o of this.l ) { o.removeFromParent(); o.traverse( x => x.geometry?.dispose() ); } } }

/** Muitas cópias do mesmo objeto com uma chamada de desenho por material */
export class Varios {

	constructor( molde, n ) { this.g = new THREE.Group(); this.n = n; this.l = []; molde.updateMatrixWorld( true ); molde.traverse( o => { if ( ! o.isMesh ) return; const m = new THREE.InstancedMesh( o.geometry, o.material, n ); m.castShadow = o.castShadow; m.receiveShadow = true; m.frustumCulled = false; m.layers.set( CAMADA ); m.renderOrder = o.renderOrder; m.instanceMatrix.setUsage( THREE.DynamicDrawUsage ); m.userData.base = o.matrixWorld.clone(); this.l.push( m ); this.g.add( m ); } ); for ( let i = 0; i < n; i ++ ) this.some( i ); }
	poe( i, m ) { for ( const x of this.l ) { x.setMatrixAt( i, M.multiplyMatrices( m, x.userData.base ) ); x.instanceMatrix.needsUpdate = true; } }
	/** Lugar, giro e tamanho sem montar matriz fora */
	em( i, pos, q, s = 1 ) { this.poe( i, N.compose( pos, q, E.setScalar( Math.max( s, 1e-4 ) ) ) ); }
	some( i ) { this.poe( i, ZERO ); }
	/** Cor de uma cópia (o molde precisa ser branco) */
	cor( i, c ) { for ( const x of this.l ) { x.setColorAt( i, c ); x.instanceColor.needsUpdate = true; } }
	descarta() { this.g.removeFromParent(); for ( const x of this.l ) x.dispose(); }

}
const M = new THREE.Matrix4(), N = new THREE.Matrix4(), E = new THREE.Vector3(), ZERO = new THREE.Matrix4().makeScale( 0, 0, 0 );
