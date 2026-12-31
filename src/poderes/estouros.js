// O carimbo do golpe: a forma do personagem em 3 tintas, com pontas em volta, que abre em 2 quadros e é comida de dentro para fora.
import * as THREE from 'three/webgpu';
import { Fn, uv, vec2, vec3, vec4, float, length, atan, fract, floor, hash, mix, smoothstep, abs, max, min, sin, screenCoordinate, uniform } from 'three/tsl';
import { CAMADA, VOLTA, clima, doObjeto, lim, F, sorte } from './comum.js';
import { FORMA, cobre, estrela, gira } from './formas.js';

const N = 14, olho = new THREE.Vector3();

function material( nome, preto ) {

	const m = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } );
	const t = doObjeto( 't', 0 ), s = doObjeto( 's', 0 ), forca = doObjeto( 'forca', 1 ), giro = doObjeto( 'giro', 0 ), raio = doObjeto( 'raio', 1 ), c1 = doObjeto( 'c1', new THREE.Color() ), c2 = doObjeto( 'c2', new THREE.Color() ), c3 = doObjeto( 'c3', new THREE.Color() ), forma = FORMA[ nome ];
	m.colorNode = Fn( () => {

		const p = uv().mul( 2 ).sub( 1 ).toVar(), r = length( p ), abre = float( 1 ).sub( t.div( .16 ).clamp( 0, 1 ).oneMinus().pow( 3 ) ).mul( t.mul( .10 ).add( .92 ) ), q = gira( p, giro ).div( raio ).toVar();
		const oco = smoothstep( .16, .86, t ).mul( 1.10 ), fura = smoothstep( oco.sub( .015 ), oco.add( .015 ), r.div( raio ).add( sin( atan( p.x, p.y ).mul( 9 ).add( s.mul( 40 ) ) ).mul( .03 ) ) ); // o buraco cresce do meio
		// tinta 3: pontas de tamanhos sorteados, que viram bolinhas de revista antes de sumir
		const d3 = estrela( gira( p, giro.mul( - .6 ) ).div( raio.mul( abre ).mul( 1.02 ) ), 17, 1, .56, s, .52 ), ponto = length( fract( gira( p, float( .78 ) ).mul( 15 ) ).sub( .5 ) ), gasta = smoothstep( .30, .95, t.add( r.mul( .25 ) ) ), a3 = cobre( d3 ).mul( smoothstep( gasta.mul( .78 ).sub( .06 ), gasta.mul( .78 ).add( .06 ), ponto.oneMinus().sub( .25 ).max( 0 ) ).max( gasta.lessThan( .02 ).select( 1, 0 ) ) );
		const d2 = forma( q.div( abre.mul( .70 ) ), s ), a2 = cobre( d2 ), d1 = forma( q.div( abre.mul( .50 ) ), s ), a1 = cobre( d1 ), borda = cobre( forma( q.div( abre.mul( .76 ) ), s ) );
		// riscos de velocidade saindo do centro
		const g = atan( p.x, p.y ).div( VOLTA ).add( 1 ).mul( 40 ), i = floor( g ).add( s.mul( 811 ) ), h = hash( i.toUint() ), l = abs( fract( g ).sub( .5 ) ), de = mix( .30, 1.02, F_sai( t ) ), a4 = smoothstep( .30, .16, l.add( r.mul( .12 ) ) ).mul( h.greaterThan( .66 ).select( 1, 0 ) ).mul( smoothstep( de.sub( .05 ), de, r ) ).mul( smoothstep( de.add( h.mul( .34 ) ), de.add( h.mul( .34 ) ).sub( .12 ), r ) ).mul( smoothstep( 1, .92, r ) );
		const T = clima.tinta, quente = smoothstep( .42, 0, t ), cor = c3.mul( T ).mul( .85 ).toVar(), a = a3.toVar();
		cor.assign( mix( cor, preto, borda.mul( .92 ) ) ); a.assign( max( a, borda ) );
		cor.assign( mix( cor, c2.mul( T ), a2 ) ); cor.assign( mix( cor, mix( c1.mul( T ).mul( 1.15 ), c1.mul( .35 ).add( .65 ).mul( clima.luz ), quente ), a1 ) );
		a.mulAssign( fura ); cor.assign( mix( cor, c1.mul( T ).mul( 1.7 ), a4.mul( a.oneMinus() ) ) ); a.assign( max( a, a4.mul( smoothstep( .9, .5, t ) ) ) );
		a.mulAssign( forca ); return vec4( cor.mul( a ), a );

	} )();
	return m;

}
const F_sai = t => float( 1 ).sub( t.clamp( 0, 1 ).oneMinus().pow( 3 ) );

export class Estouros {

	constructor( pai ) {

		this.pai = pai; this.mats = {}; this.g = new THREE.PlaneGeometry( 2, 2 ); this.preto = uniform( new THREE.Color( .012, .010, .014 ) );
		this.l = Array.from( { length: N }, () => { const o = new THREE.Mesh( this.g, undefined ); o.visible = false; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.layers.set( CAMADA ); o.renderOrder = 7; o.v = { t: 2, s: 0, forca: 1, giro: 0, raio: 1, c1: null, c2: null, c3: null }; pai.add( o ); return o; } );

	}

	mat( forma ) { return this.mats[ forma ] ??= material( forma, this.preto ); }

	/** Estoura. tam = raio em metros; dura em batidas; gira = quanto roda até sumir; vem = metros na direção da câmera (sem valor: o grande fica atrás dos corpos, o pequeno na frente) */
	estoura( { pos, tam = .8, forma = 'estrela', cor, dura = .8, giro = sorte( - .4, .4 ), gira = 0, forca = 1, vem, cresce = 0, sobe = 0, preso = false } ) {

		vem ??= tam > .5 ? - ( .30 + tam * .40 ) : .14; let o = this.l[ 0 ]; for ( const x of this.l ) if ( x.v.t > o.v.t ) o = x;
		Object.assign( o.v, { t: 0, s: Math.random(), forca, giro, gira, dura, vem, cresce, sobe, preso, raio: .86, tam, c1: cor[ 0 ], c2: cor[ 1 ], c3: cor[ 2 ] } ); ( o.v.pos ??= new THREE.Vector3() ).copy( pos ); o.material = this.mat( forma ); o.visible = true; return o;

	}

	atualiza( db, camera ) {

		for ( const o of this.l ) if ( o.visible ) {

			const v = o.v; v.t += db / v.dura; if ( v.preso ) v.t = Math.min( v.t, .20 ); if ( v.t >= 1 ) { o.visible = false; v.t = 2; continue; }
			if ( v.gira ) v.giro += v.gira * db; olho.setFromMatrixPosition( camera.matrixWorld ).sub( v.pos ); const l = olho.length(); o.position.copy( v.pos ).addScaledVector( olho.divideScalar( l || 1 ), Math.min( v.vem, l * .3 ) ); o.position.y += v.sobe * v.t; camera.getWorldQuaternion( o.quaternion ); o.scale.setScalar( v.tam * ( 1 + v.cresce * F.sai( lim( v.t ) ) ) );

		}

	}

	descarta() { for ( const o of this.l ) o.removeFromParent(); for ( const n in this.mats ) this.mats[ n ].dispose(); this.g.dispose(); }

}
