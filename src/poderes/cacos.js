// Pedaços sólidos que voam, quicam no piso de verdade e somem: pedra, engrenagem, moeda, pena, porca, bloco…
import * as THREE from 'three/webgpu';
import { vec2, vec3, float, uv, mix, smoothstep, positionLocal, normalLocal, mx_noise_float, mx_fractal_noise_float, abs, sin, attribute } from 'three/tsl';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { cx, torno, chapa, metal, plastico, cor3, aceso } from '../elenco/armas.js';
import { CAMADA, VOLTA, sorte, lim, CELULAR, CAPRICHO } from './comum.js';

/** Pedra lascada: poucas faces, quinas vivas */
export function pedra( semente = 1, achata = .62 ) {

	let g = mergeVertices( new THREE.IcosahedronGeometry( 1, 2 ).deleteAttribute( 'normal' ).deleteAttribute( 'uv' ) ); const P = g.attributes.position, v = new THREE.Vector3(), r = i => { const x = Math.sin( i * 127.1 + semente * 311.7 ) * 43758.5; return x - Math.floor( x ); };
	const cortes = Array.from( { length: 9 }, ( _, i ) => new THREE.Vector4( r( i ) * 2 - 1, r( i + 20 ) * 2 - 1, r( i + 40 ) * 2 - 1, .55 + r( i + 60 ) * .3 ) ); for ( const c of cortes ) { const l = Math.hypot( c.x, c.y, c.z ) || 1; c.x /= l; c.y /= l; c.z /= l; }
	for ( let i = 0; i < P.count; i ++ ) { v.fromBufferAttribute( P, i ); for ( const c of cortes ) { const d = v.x * c.x + v.y * c.y + v.z * c.z; if ( d > c.w ) v.addScaledVector( c, c.w - d ); } v.y *= achata; P.setXYZ( i, v.x, v.y, v.z ); }
	g = g.toNonIndexed(); g.computeVertexNormals(); return g;

}
const pedraMat = ( a, b ) => { const m = new THREE.MeshStandardNodeMaterial(), n = mx_fractal_noise_float( positionLocal.mul( 5 ), 3 ), g = mx_noise_float( positionLocal.mul( 26 ) ); m.colorNode = mix( cor3( a ), cor3( b ), n.mul( .6 ).add( .5 ).clamp( 0, 1 ) ).mul( g.mul( .35 ).add( .95 ) ); m.roughnessNode = g.mul( .1 ).add( .9 ); return m; };
export function engrenagem( dentes = 10, r = 1, esp = .24 ) {

	const s = new THREE.Shape(), n = dentes * 4; for ( let i = 0; i < n; i ++ ) { const a = ( i + .5 ) / n * VOLTA, k = i % 4 < 2 ? r : r * .80, b = a + ( i % 4 === 0 ? .03 : i % 4 === 1 ? - .03 : 0 ); s[ i ? 'lineTo' : 'moveTo' ]( Math.cos( b ) * k, Math.sin( b ) * k ); } s.closePath();
	const f = new THREE.Path(); f.absarc( 0, 0, r * .24, 0, VOLTA, true ); s.holes.push( f ); for ( let i = 0; i < 5; i ++ ) { const h = new THREE.Path(), a = i / 5 * VOLTA; h.absarc( Math.cos( a ) * r * .52, Math.sin( a ) * r * .52, r * .15, 0, VOLTA, true ); s.holes.push( h ); }
	return chapa( s, esp * r, .03 * r, 2 );

}
function penaGeo() {

	const g = new THREE.PlaneGeometry( .34, 1.6, 4, 14 ), P = g.attributes.position; for ( let i = 0; i < P.count; i ++ ) { const x = P.getX( i ), y = P.getY( i ) / 1.6; const w = Math.max( 0, Math.sin( ( y + .5 ) * Math.PI ) ) ** .55 * ( .55 + .45 * ( .5 - y ) ) + .03; P.setXYZ( i, x * w * 1.25 + y * y * .22, P.getY( i ), Math.abs( x ) * .55 * w - y * y * .38 ); } g.computeVertexNormals(); return g;

}

const TIPOS = {

	asfalto: { n: 90, geo: () => pedra( 1 ), mat: () => pedraMat( '#2b2a2c', '#5b5856' ), quica: .32, castiga: .8 },
	concreto: { n: 70, geo: () => pedra( 7 ), mat: () => pedraMat( '#8f8a80', '#c9c2b4' ), quica: .30, castiga: .8 },
	terra: { n: 60, geo: () => pedra( 13, .8 ), mat: () => pedraMat( '#5a2a18', '#8c4a2b' ), quica: .15, castiga: .6 },
	engrenagem: { n: 48, geo: () => engrenagem( 10 ), mat: () => metal( '#e0a63a', .24 ), quica: .5, castiga: .75 },
	porca: { n: 40, geo: () => { const s = new THREE.Shape(); for ( let i = 0; i < 6; i ++ ) s[ i ? 'lineTo' : 'moveTo' ]( Math.cos( i * Math.PI / 3 ), Math.sin( i * Math.PI / 3 ) ); s.closePath(); const f = new THREE.Path(); f.absarc( 0, 0, .55, 0, VOLTA, true ); s.holes.push( f ); return chapa( s, .7, .06, 2 ); }, mat: () => metal( '#b9c0c8', .28 ), quica: .5, castiga: .75 },
	moeda: { n: 48, geo: () => torno( [ [ 0, - .07 ], [ .86, - .07 ], [ .90, - .11 ], [ 1, - .11 ], [ 1, .11 ], [ .90, .11 ], [ .86, .07 ], [ 0, .07 ] ], .02, 36 ), mat: () => metal( '#ffc93a', .20 ), quica: .55, castiga: .8 },
	pena: { n: 60, geo: penaGeo, mat: () => { const m = new THREE.MeshPhysicalNodeMaterial( { side: THREE.DoubleSide, roughness: .85, sheen: .4 } ), u = uv(), x = abs( u.x.sub( .5 ) ).mul( 2 ), barba = sin( u.y.mul( 150 ).add( x.mul( 26 ) ) ).mul( .5 ).add( .5 ); m.colorNode = mix( vec3( .20, .19, .21 ), vec3( .62, .58, .60 ), smoothstep( .15, .8, u.y ) ).mul( barba.mul( .22 ).add( .82 ) ).mul( mix( 1, .72, smoothstep( .09, .03, x ) ) ); return m; }, quica: 0, castiga: .5, plana: true },
	bloco: { n: 64, geo: () => cx( 1.7, 1.7, 1.7, .16 ), mat: () => plastico( '#ffffff', .30, .6 ), quica: .42, castiga: .8, cor: true },
	pixel: { n: 160, geo: () => new THREE.BoxGeometry( 1.6, 1.6, 1.6 ), mat: () => { const m = new THREE.MeshStandardNodeMaterial( { roughness: .55 } ); return m; }, quica: .45, castiga: .82, cor: true },
	botao: { n: 50, geo: () => { const s = new THREE.Shape(); s.absarc( 0, 0, 1, 0, VOLTA, false ); for ( const [ x, y ] of [ [ - .3, - .3 ], [ .3, - .3 ], [ - .3, .3 ], [ .3, .3 ] ] ) { const h = new THREE.Path(); h.absarc( x, y, .15, 0, VOLTA, true ); s.holes.push( h ); } return chapa( s, .34, .08, 2 ); }, mat: () => plastico( '#ffffff', .28, .7 ), quica: .5, castiga: .8, cor: true },
	papel: { n: 60, geo: () => { const g = new THREE.PlaneGeometry( 1.5, 1, 5, 3 ), P = g.attributes.position; for ( let i = 0; i < P.count; i ++ ) P.setZ( i, Math.sin( P.getX( i ) * 2.6 + P.getY( i ) ) * .13 ); g.computeVertexNormals(); return g; }, mat: () => new THREE.MeshStandardNodeMaterial( { side: THREE.DoubleSide, roughness: .8 } ), quica: 0, castiga: .5, plana: true, cor: true }

};
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eixo = new THREE.Vector3(), p = new THREE.Vector3(), e3 = new THREE.Vector3(), nada = new THREE.Matrix4().makeScale( 0, 0, 0 );

class Lote {

	constructor( pai, T, altura ) {

		this.T = T; this.altura = altura; const n = this.n = Math.ceil( T.n * CAPRICHO ), o = this.malha = new THREE.InstancedMesh( T.geo(), T.mat(), n ); o.instanceMatrix.setUsage( THREE.DynamicDrawUsage ); if ( T.cor ) { o.setColorAt( 0, new THREE.Color( 1, 1, 1 ) ); }
		o.layers.set( CAMADA ); o.castShadow = ! CELULAR; o.receiveShadow = true; o.frustumCulled = false; o.visible = false; o.count = n; for ( let i = 0; i < n; i ++ ) o.setMatrixAt( i, nada ); pai.add( o );
		this.a = new Float32Array( n * 14 ); this.Q = Array.from( { length: n }, () => new THREE.Quaternion() ); this.prox = 0; this.vivos = 0;

	}

	solta( { n = 10, pos, dir = null, abre = 1, vel = [ 2, 5 ], tam = [ .03, .08 ], vida = [ .8, 1.6 ], cor = null, raio = .1, sobe = 1 } ) {

		for ( let k = 0; k < n; k ++ ) {

			const i = this.prox; this.prox = ( i + 1 ) % this.n; const a = this.a, j = i * 14, z = Math.random() * 2 - 1, g = Math.random() * VOLTA, s = Math.sqrt( 1 - z * z ); e3.set( Math.cos( g ) * s, Math.abs( z ) * sobe + .2, Math.sin( g ) * s );
			if ( dir ) e3.multiplyScalar( abre ).add( p.copy( dir ).multiplyScalar( 1 - abre ) ); e3.normalize(); const v = sorte( ...vel );
			a[ j ] = pos.x + sorte( - raio, raio ); a[ j + 1 ] = pos.y + sorte( - raio, raio ) * .5; a[ j + 2 ] = pos.z + sorte( - raio, raio ); a[ j + 3 ] = e3.x * v; a[ j + 4 ] = e3.y * v; a[ j + 5 ] = e3.z * v; a[ j + 6 ] = sorte( - 1, 1 ); a[ j + 7 ] = sorte( - 1, 1 ); a[ j + 8 ] = sorte( - 1, 1 ); a[ j + 9 ] = sorte( 4, 16 ); a[ j + 10 ] = sorte( ...tam ); a[ j + 11 ] = 0; a[ j + 12 ] = sorte( ...vida ); a[ j + 13 ] = this.altura( a[ j ], a[ j + 2 ], a[ j + 1 ] + .5 );
			this.Q[ i ].random(); if ( cor ) this.malha.setColorAt( i, Array.isArray( cor ) ? cor[ Math.random() * cor.length | 0 ] : cor );

		}
		if ( cor && this.malha.instanceColor ) this.malha.instanceColor.needsUpdate = true; this.malha.visible = true; this.vivos = 1;

	}

	atualiza( dt ) {

		if ( ! this.vivos || ! dt ) return; const a = this.a, T = this.T; let vivos = 0;
		for ( let i = 0; i < this.n; i ++ ) {

			const j = i * 14; if ( ! a[ j + 12 ] ) continue; a[ j + 11 ] += dt; const t = a[ j + 11 ] / a[ j + 12 ]; if ( t >= 1 ) { a[ j + 12 ] = 0; this.malha.setMatrixAt( i, nada ); continue; } vivos ++;
			const r = a[ j + 10 ]; if ( T.plana ) { const f = Math.exp( - 2.6 * dt ); a[ j + 3 ] = a[ j + 3 ] * f + Math.sin( t * 11 + i ) * dt * 2.2; a[ j + 4 ] = a[ j + 4 ] * f - 2.6 * dt; a[ j + 5 ] = a[ j + 5 ] * f + Math.cos( t * 9 + i * 2 ) * dt * 2.2; } else a[ j + 4 ] -= 9.8 * dt;
			a[ j ] += a[ j + 3 ] * dt; a[ j + 1 ] += a[ j + 4 ] * dt; a[ j + 2 ] += a[ j + 5 ] * dt; const piso = a[ j + 13 ] + r * .55;
			if ( a[ j + 1 ] < piso ) { a[ j + 1 ] = piso; if ( a[ j + 4 ] < - .4 ) a[ j + 4 ] *= - T.quica; else a[ j + 4 ] = 0; a[ j + 3 ] *= T.castiga; a[ j + 5 ] *= T.castiga; a[ j + 9 ] *= .6; a[ j + 13 ] = this.altura( a[ j ], a[ j + 2 ], a[ j + 1 ] + .5 ); }
			eixo.set( a[ j + 6 ], a[ j + 7 ], a[ j + 8 ] ).normalize(); this.Q[ i ].premultiply( q.setFromAxisAngle( eixo, a[ j + 9 ] * dt ) ); const s = r * lim( ( 1 - t ) * 5 ) * lim( t * 30 + .3 ); m4.compose( p.set( a[ j ], a[ j + 1 ], a[ j + 2 ] ), this.Q[ i ], e3.set( s, s, s ) ); this.malha.setMatrixAt( i, m4 );

		}
		this.malha.instanceMatrix.needsUpdate = true; if ( ! vivos ) { this.vivos = 0; this.malha.visible = false; }

	}
	descarta() { this.malha.removeFromParent(); this.malha.geometry.dispose(); this.malha.material.dispose(); this.malha.dispose(); }

}

export class Cacos {

	constructor( pai, altura ) { this.pai = pai; this.altura = altura; this.l = {}; }
	/** Cria o lote com antecedência, para não travar no meio da luta */
	prepara( ...nomes ) { for ( const n of nomes ) this.l[ n ] ??= new Lote( this.pai, TIPOS[ n ], this.altura ); }
	solta( nome, o ) { this.prepara( nome ); if ( CELULAR ) o.n = Math.ceil( ( o.n ?? 10 ) * CAPRICHO ); this.l[ nome ].solta( o ); }
	atualiza( dt ) { for ( const n in this.l ) this.l[ n ].atualiza( dt ); }
	limpa() { for ( const n in this.l ) { const x = this.l[ n ]; for ( let i = 12; i < x.a.length; i += 14 ) if ( x.a[ i ] ) x.a[ i ] = Math.min( x.a[ i ], x.a[ i - 1 ] + .15 ); } }
	descarta() { for ( const n in this.l ) this.l[ n ].descarta(); this.l = {}; }

}
