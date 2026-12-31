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
