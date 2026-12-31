// Letras em 3D de verdade, com quina chanfrada: voam, batem, quicam e fazem sombra. O contorno vem da Archivo (OFL).
import * as THREE from 'three/webgpu';
import { Fn, vec3, vec4, float, mix, smoothstep, positionLocal, normalLocal, normalView, mx_noise_float, uniform, attribute } from 'three/tsl';
import { CAMADA, RAIZ, clima, doObjeto, lim, F, ritmo, CELULAR } from './comum.js';

const FUNDO = 260, LETRAS = 44; // espessura em milésimos do corpo da letra
let contornos = null, baixando = null; const geos = new Map(), nada = new THREE.Vector3();
export const baixaLetras = () => baixando ??= fetch( `${RAIZ}assets/poderes/letras.json` ).then( r => r.json() ).then( j => contornos = j );

function geo( c ) {

	if ( geos.has( c ) ) return geos.get( c ); const d = contornos?.[ c ]; if ( ! d ) { geos.set( c, null ); return null; }
	const p = new THREE.ShapePath(), a = d[ 1 ]; for ( let i = 0; i < a.length; ) { const k = a[ i ++ ]; if ( k === 0 ) p.moveTo( a[ i ++ ], a[ i ++ ] ); else if ( k === 1 ) p.lineTo( a[ i ++ ], a[ i ++ ] ); else if ( k === 2 ) p.quadraticCurveTo( a[ i ++ ], a[ i ++ ], a[ i ++ ], a[ i ++ ] ); else if ( k === 3 ) p.bezierCurveTo( a[ i ++ ], a[ i ++ ], a[ i ++ ], a[ i ++ ], a[ i ++ ], a[ i ++ ] ); }
	const g = new THREE.ExtrudeGeometry( p.toShapes( false ), { depth: FUNDO - 60, bevelEnabled: true, bevelSize: 22, bevelThickness: 30, bevelSegments: CELULAR ? 1 : 2, curveSegments: CELULAR ? 3 : 5 } ); g.translate( - d[ 0 ] / 2, - 344, - ( FUNDO - 60 ) / 2 ); g.scale( .001, .001, .001 ); g.computeBoundingBox(); geos.set( c, g ); return g;

}
export const largura = ( txt, tam ) => [ ...txt ].reduce( ( s, c ) => s + ( contornos?.[ c ]?.[ 0 ] ?? 300 ), 0 ) * .001 * tam;

export class Letras {

	constructor( pai ) {

		this.pai = pai; baixaLetras().catch( () => {} );
		const m = this.m = new THREE.MeshPhysicalNodeMaterial( { roughness: .34, clearcoat: .6, clearcoatRoughness: .2 } ), c1 = doObjeto( 'c1', new THREE.Color( 1, 1, 1 ) ), c2 = doObjeto( 'c2', new THREE.Color() ), luz = doObjeto( 'luz', 0 ), frente = smoothstep( .6, .9, normalLocal.z.abs() ), y = positionLocal.y.add( .35 );
		m.colorNode = mix( c2, mix( c1.mul( .72 ), c1, smoothstep( 0, .5, y ) ), frente ).mul( mx_noise_float( positionLocal.mul( 30 ) ).mul( .08 ).add( .96 ) ); m.emissiveNode = mix( c2, c1, frente ).mul( clima.luz ).mul( luz ).mul( frente.mul( .7 ).add( .3 ) );
		this.l = Array.from( { length: LETRAS }, () => { const o = new THREE.Mesh( undefined, m ); o.v = { vivo: false }; o.visible = false; o.castShadow = ! CELULAR; o.receiveShadow = true; o.frustumCulled = false; o.layers.set( CAMADA ); pai.add( o ); return o; } );

	}

	/** Põe um contorno qualquer numa letra parada, só para a placa conhecer o material */
	modelo( o ) { const g = [ ...geos.values() ].find( x => x ); if ( ! g ) return false; o.geometry = g; return true; }
	/** Prepara as letras de um texto, para não travar na hora */
	async apronta( txt ) { await baixaLetras(); for ( const c of new Set( txt ) ) geo( c ); }

	/**
	 * Escreve no ar. passo( letra, i, n, t, dt, v ) mexe cada letra a cada quadro (t em batidas desde o começo).
	 * pos: centro da frase; rumo: para onde a frente das letras olha; tam: altura do corpo em metros
	 */
	escreve( txt, { pos, rumo = 0, tam = .5, cor, cor2, dura = 2, luz = 0, passo = null, junto = .92, some = .25 } ) {

		const cs = [ ...txt.toUpperCase() ], tot = largura( cs.join( '' ), tam ) * junto; let x = - tot / 2, i = 0; const r = [], n = cs.length;
		for ( const c of cs ) { const l = ( contornos?.[ c ]?.[ 0 ] ?? 300 ) * .001 * tam * junto, g = geo( c ); x += l / 2; if ( g ) { const o = this.l.find( y => ! y.v.vivo ) ?? this.l.reduce( ( a, b ) => a.v.b > b.v.b ? a : b ); o.geometry = g; o.visible = true; o.v = { vivo: true, b: 0, i, n, x, dura, passo, some, tam, luz, c1: cor, c2: cor2 ?? cor, dado: {}, casa: new THREE.Vector3( pos.x + Math.cos( rumo ) * x, pos.y, pos.z - Math.sin( rumo ) * x ), rumo, vel: new THREE.Vector3(), gira: new THREE.Vector3() }; o.position.copy( o.v.casa ); o.rotation.set( 0, rumo, 0 ); o.scale.setScalar( tam ); r.push( o ); } x += l / 2; i ++; }
		return r;

	}
	some( l, em = .3 ) { for ( const o of l ) if ( o.v.vivo ) { o.v.dura = Math.min( o.v.dura, o.v.b + em ); o.v.some = em; } }

	atualiza( db, dt ) { for ( const o of this.l ) { const v = o.v; if ( ! v.vivo ) continue; v.b += db; if ( v.b >= v.dura ) { v.vivo = o.visible = false; continue; } const k = lim( ( v.dura - v.b ) / Math.max( v.some, .001 ) ); o.scale.setScalar( Math.max( v.tam * k, .001 ) ); v.passo?.( o, v.i, v.n, v.b, dt, v ); } }

	descarta() { for ( const o of this.l ) o.removeFromParent(); this.m.dispose(); void nada; }

}
