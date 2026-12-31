// Vultos: a silhueta do personagem, leve e numa malha só, feita na hora a partir do modelo que estiver carregado.
// Congelada, é o clone de luz que fica para trás; viva, é a casca de energia em volta do corpo.
import * as THREE from 'three/webgpu';
import { Fn, uv, vec2, vec3, vec4, float, mix, smoothstep, abs, dot, normalize, normalView, positionViewDirection, positionWorld, positionLocal, normalLocal, sin, fract, floor, mx_noise_float, screenCoordinate, select } from 'three/tsl';
import { CAMADA, CELULAR, clima, doObjeto, lim } from './comum.js';

const N = 10, FORA = /cornea|olho|dentes|lingua|cilios|pelinhos|suave|sobrancelha/, v = new THREE.Vector3(), m4 = new THREE.Matrix4();
const cache = new WeakMap();

/** Junta o corpo inteiro numa malha só e solda os pontos numa grade de `g` metros: 300 mil triângulos viram uns 20 mil */
export function silhueta( pers, fonte = pers.modelo, chave = pers, esqueleto = null ) {

	if ( cache.has( chave ) ) return cache.get( chave );
	const peles = []; fonte.traverse( o => { if ( o.isMesh && ! FORA.test( o.name ) && ! o.userData.semVulto && o.geometry.attributes.position ) peles.push( o ); } );
	const pele = peles.filter( o => o.isSkinnedMesh ).sort( ( a, b ) => b.geometry.attributes.position.count - a.geometry.attributes.position.count )[ 0 ]; if ( ! pele ) return null;
	const esq = esqueleto ?? pele.skeleton, pos = [], nor = [], osI = [], pes = [], idx = [], mapa = new Map(), g = CELULAR ? .034 : .0175, inv = new THREE.Matrix4();
	const cab = esq.bones.findIndex( b => /head$/.test( b.name ) ), cabInv = esq.boneInverses[ cab ];
	for ( const o of peles ) {

		const G = o.geometry, P = G.attributes.position, I = G.index, J = G.attributes.skinIndex, W = G.attributes.skinWeight, preso = ! ( o.isSkinnedMesh && J && o.skeleton.bones.length === esq.bones.length ); if ( ! o.isSkinnedMesh && o.isMesh && ! /cabelo/.test( o.name ) ) continue;
		if ( preso ) { if ( cab < 0 ) continue; o.updateWorldMatrix( true, false ); m4.copy( o.matrixWorld ).premultiply( inv.copy( esq.bones[ cab ].matrixWorld ).invert() ).premultiply( inv.copy( cabInv ).invert() ); } else m4.copy( o.bindMatrix );
		const novo = new Int32Array( P.count ).fill( - 1 );
		for ( let i = 0; i < P.count; i ++ ) {

			v.fromBufferAttribute( P, i ).applyMatrix4( m4 ); const o4 = preso ? cab : J.getX( i ), k = ( Math.round( v.x / g ) + 512 ) * 1048576 + ( Math.round( v.y / g ) + 512 ) * 1024 + Math.round( v.z / g ) + 512; let j = mapa.get( k );
			if ( j === undefined ) { j = pos.length / 3; mapa.set( k, j ); pos.push( v.x, v.y, v.z ); if ( preso ) { osI.push( o4, 0, 0, 0 ); pes.push( 1, 0, 0, 0 ); } else { osI.push( J.getX( i ), J.getY( i ), J.getZ( i ), J.getW( i ) ); pes.push( W.getX( i ), W.getY( i ), W.getZ( i ), W.getW( i ) ); } } novo[ i ] = j;

		}
		const n = I ? I.count : P.count; for ( let i = 0; i < n; i += 3 ) { const a = novo[ I ? I.getX( i ) : i ], b = novo[ I ? I.getX( i + 1 ) : i + 1 ], c = novo[ I ? I.getX( i + 2 ) : i + 2 ]; if ( a !== b && b !== c && a !== c ) idx.push( a, b, c ); }

	}
	// triângulos repetidos (roupa por cima da pele) saem
	const vistos = new Set(), limpo = []; for ( let i = 0; i < idx.length; i += 3 ) { const [ a, b, c ] = [ idx[ i ], idx[ i + 1 ], idx[ i + 2 ] ].sort( ( x, y ) => x - y ), k = a * 1e10 + b * 1e5 + c; if ( ! vistos.has( k ) ) { vistos.add( k ); limpo.push( idx[ i ], idx[ i + 1 ], idx[ i + 2 ] ); } }
	const G = new THREE.BufferGeometry(); G.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) ); G.setAttribute( 'skinIndex', new THREE.Uint16BufferAttribute( osI, 4 ) ); G.setAttribute( 'skinWeight', new THREE.Float32BufferAttribute( pes, 4 ) ); G.setIndex( limpo ); G.computeVertexNormals();
	const r = { geo: G, esqueleto: esq, tri: limpo.length / 3 }; cache.set( chave, r ); return r;

}

export function esqueceSilhueta( pers ) { for ( const k of [ pers, pers?.companheiro ] ) if ( k && cache.has( k ) ) { cache.get( k )?.geo.dispose(); cache.delete( k ); } }

/** Esqueleto que não obedece mais ninguém: guarda os ossos do instante da foto */
class Parado extends THREE.Skeleton { constructor( e ) { super( e.bones, e.boneInverses ); this.computeBoneTexture(); this.parado = true; } update() { if ( ! this.parado ) super.update(); } foto( e ) { e.bones.forEach( b => b.updateWorldMatrix( true, false ) ); this.parado = false; this.boneInverses = e.boneInverses; this.bones = e.bones; super.update(); this.parado = true; this.boneTexture.needsUpdate = true; } }

/** Clipe: guarda o corpo em movimento, já em ossos prontos para a placa, e toca de novo onde quiser */
export class Clipe {

	constructor( n = 90 ) { this.n = n; this.q = []; this.zera(); }
	zera() { this.i = 0; this.golpes = []; }
	/** t em batidas desde o começo da gravação */
	foto( pers, pos, t ) { const S = silhueta( pers ); if ( ! S || this.i >= this.n ) return; const f = this.q[ this.i ++ ] ??= { m: new Float32Array( S.esqueleto.boneMatrices.length ), pos: new THREE.Vector3() }; S.esqueleto.update(); f.m.set( S.esqueleto.boneMatrices ); f.pos.copy( pos ); f.t = t; }
	em( t ) { let a = this.q[ 0 ]; for ( let i = 0; i < this.i; i ++ ) { if ( this.q[ i ].t > t ) break; a = this.q[ i ]; } return a; }

}

const JEITO = {

	/** Luz na borda, transparente no meio, comida por ruído quando some */
	luz: ( { fr, c1, c2, some, t, forca } ) => { const n = mx_noise_float( positionLocal.mul( 9 ) ).mul( .5 ).add( .5 ), m = smoothstep( some, some.add( .22 ), n.add( .2 ) ), q = smoothstep( some.add( .22 ), some.add( .02 ), n.add( .2 ) ).mul( smoothstep( 0, .1, some ) ); return { cor: mix( c2, c1, fr ).mul( clima.luz ).mul( fr.pow( 2 ).mul( .9 ).add( .06 ) ).add( c1.mul( clima.luz ).mul( q ).mul( .5 ) ).mul( m ).mul( forca ), a: m.mul( fr.mul( .55 ).add( .12 ) ).mul( forca ) }; },
	/** Tinta chapada em 2 tons, como desenho recortado */
	tinta: ( { fr, c1, c2, some, forca, luzN } ) => { const n = mx_noise_float( positionLocal.mul( 6 ) ).mul( .5 ).add( .5 ), m = smoothstep( some, some.add( .05 ), n.add( .06 ) ), tom = smoothstep( .46, .52, luzN ); return { cor: mix( mix( c2, c1, tom ).mul( clima.tinta ), c1.mul( clima.tinta ).mul( 1.7 ), smoothstep( .62, .70, fr ) ).mul( m ).mul( forca ), a: m.mul( forca ) }; },
	/** Fatias de vídeo que correm para o lado */
	filme: ( { fr, c1, c2, some, t, forca } ) => { const y = positionWorld.y.mul( 46 ).add( t.mul( 9 ) ), f = smoothstep( .25, .45, abs( fract( y ).sub( .5 ) ) ), b = smoothstep( some, some.add( .04 ), fract( floor( positionWorld.y.mul( 11 ) ).mul( .618 ) ).add( .04 ) ); return { cor: mix( c2, c1, fr ).mul( clima.luz ).mul( fr.mul( .55 ).add( f.mul( .16 ) ).add( .05 ) ).mul( b ).mul( forca ), a: b.mul( f.mul( .28 ).add( fr.mul( .5 ) ).add( .10 ) ).mul( forca ) }; },
	/** Casca fina em volta do corpo vivo */
	casca: ( { fr, c1, c2, t, forca } ) => { const n = mx_noise_float( positionLocal.mul( vec3( 7, 4, 7 ) ).sub( vec3( 0, t.mul( 1.8 ), 0 ) ) ).mul( .5 ).add( .5 ), q = fr.pow( 1.6 ).mul( n.mul( .9 ).add( .4 ) ); return { cor: mix( c2, c1, q ).mul( clima.luz ).mul( q ).mul( .62 ).mul( forca ), a: q.mul( .30 ).mul( forca ) }; }

};

export class Vultos {

	constructor( pai ) { this.pai = pai; this.mats = {}; this.l = []; }

	mat( jeito ) {

		return this.mats[ jeito ] ??= ( () => {

			const m = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: jeito === 'tinta', fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } ), incha = doObjeto( 'incha', 0 );
			m.positionNode = positionLocal.add( normalLocal.mul( incha ) );
			m.colorNode = Fn( () => { const fr = abs( dot( normalView, positionViewDirection ) ).oneMinus().clamp( 0, 1 ), r = JEITO[ jeito ]( { fr, luzN: normalView.y.mul( .35 ).add( normalView.x.mul( .35 ) ).add( .55 ), c1: doObjeto( 'c1', new THREE.Color() ), c2: doObjeto( 'c2', new THREE.Color() ), some: doObjeto( 'some', 0 ), t: doObjeto( 'tempo', 0 ), forca: doObjeto( 'forca', 1 ) } ); return vec4( r.cor, r.a ); } )();
			return m;

		} )();

	}

	pega( S ) {

		let o = this.l.find( x => ! x.v.vivo && x.geometry === S.geo ); if ( o ) return o;
		if ( this.l.length >= N ) { const x = this.l.find( y => ! y.v.vivo ); if ( x ) { x.removeFromParent(); x.v.foto?.dispose(); this.l.splice( this.l.indexOf( x ), 1 ); } }
		o = new THREE.SkinnedMesh( S.geo, undefined ); o.v = { vivo: false }; o.bindMode = THREE.DetachedBindMode; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.layers.set( CAMADA ); o.visible = false; o.matrixAutoUpdate = false; this.pai.add( o ); this.l.push( o ); return o;

	}

	_poe( S, foto, { jeito = 'luz', cor, cor2 = cor, forca = 1, dura = 1, entra = 0, sai = .6, incha = 0, ordem = 4, move = null } ) {

		if ( ! S ) return null; const o = this.pega( S ), v = o.v; let e = S.esqueleto;
		if ( foto ) { v.foto ??= new Parado( S.esqueleto ); v.foto.foto( S.esqueleto ); e = v.foto; }
		o.bind( e, m4.identity() ); o.matrix.identity(); o.matrixWorld.identity(); o.material = this.mat( jeito ); o.renderOrder = ordem; Object.assign( v, { vivo: true, b: 0, tempo: 0, dura, entra, sai, base: forca, forca: 0, some: 0, incha, c1: cor, c2: cor2, move } ); o.visible = true; return o;

	}

	/** Foto do corpo agora: fica parada no mundo. dura em batidas */
	congela( pers, op ) { return this._poe( silhueta( pers ), true, op ); }
	/** Um vulto que toca um clipe gravado: chame `quadro( o, clipe, t )` e mexa em `o.matrix` */
	toca( pers, op ) { const o = this._poe( silhueta( pers ), true, { jeito: 'filme', ...op } ); return o; }
	quadro( o, clipe, t ) { const f = clipe.em( t ), e = o.v.foto; if ( ! f || ! e ) return null; e.boneMatrices.set( f.m ); e.boneTexture.needsUpdate = true; return f; }
	/** Cópia ao vivo do corpo, em outro lugar: move( o ) arruma `o.matrix` a cada quadro */
	espelha( pers, move, op ) { return this._poe( silhueta( pers ), false, { jeito: 'filme', dura: 0, move, ...op } ); }
	/** Casca que acompanha o corpo. dura 0 = até `some` */
	veste( pers, op ) { return this._poe( silhueta( pers ), false, { jeito: 'casca', incha: .012, dura: 0, ...op } ); }
	/** O mesmo para quem luta ao lado (o guardião) */
	guardiao( pers, foto, op ) { let e = null; pers.companheiro?.traverse( o => { if ( o.isSkinnedMesh ) e ??= o.skeleton; } ); return e ? this._poe( silhueta( pers, pers.companheiro, pers.companheiro, e ), foto, op ) : null; }
	some( o, sai = .4 ) { if ( o?.v.vivo ) { o.v.sai = sai; o.v.dura = o.v.b + sai; } }

	atualiza( db, dt ) {

		for ( const o of this.l ) { const v = o.v; if ( ! v.vivo ) continue; v.b += db; v.tempo += dt; if ( v.dura && v.b >= v.dura ) { v.vivo = o.visible = false; continue; } const k = v.dura ? lim( ( v.dura - v.b ) / v.sai ) : 1; v.some = ( 1 - k ) * 1.05; v.forca = v.base * lim( v.entra ? v.b / v.entra : 1 ) * ( .35 + .65 * k ); if ( v.move ) { v.move( o, v ); o.matrixWorld.copy( o.matrix ); } }

	}

	descarta() { for ( const o of this.l ) { o.removeFromParent(); o.v.foto?.dispose(); } for ( const n in this.mats ) this.mats[ n ].dispose(); }

}
