// Fitas de luz: o rastro que o punho, o pé, a arma ou o objeto deixa no ar, e os feixes retos (jatos, raios, garras).
import * as THREE from 'three/webgpu';
import { Fn, uv, attribute, uniform, vec2, vec3, vec4, float, mix, smoothstep, abs, sin, fract, normalize, cross, length, cameraPosition, positionLocal, positionGeometry, mx_noise_float, hash } from 'three/tsl';
import { CAMADA, clima, doObjeto, lim, CAPRICHO } from './comum.js';

const FITAS = 14, PONTOS = Math.max( 11, Math.round( 36 * CAPRICHO ) ), NP = PONTOS * 2, v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), ant = new THREE.Vector3();
const mistura = { transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

/** Todas as fitas moram numa malha só: uma chamada de desenho */
export class Fitas {

	constructor( pai ) {

		const n = FITAS * NP, g = this.g = new THREE.BufferGeometry(), A = ( k, t ) => { const a = new THREE.BufferAttribute( new Float32Array( n * t ), t ).setUsage( THREE.DynamicDrawUsage ); g.setAttribute( k, a ); return a; }, idx = [];
		this.P = A( 'position', 3 ); this.D = A( 'dados', 4 ); this.C = A( 'tinta', 3 ); // dados: lado, nascimento, força, vida
		for ( let f = 0; f < FITAS; f ++ ) for ( let i = 0; i < PONTOS - 1; i ++ ) { const a = f * NP + i * 2; idx.push( a, a + 1, a + 2, a + 1, a + 3, a + 2 ); } g.setIndex( idx );
		this.agora = 0; const agora = this.uAgora = uniform( 0 ), m = this.m = new THREE.MeshBasicNodeMaterial( mistura ), d = attribute( 'dados', 'vec4' ), c = attribute( 'tinta', 'vec3' );
		m.colorNode = Fn( () => {

			const t = agora.sub( d.y ).div( d.w.max( .001 ) ).clamp( 0, 1 ), l = d.x, come = smoothstep( t.mul( 1.1 ), t.mul( 1.1 ).add( .10 ), abs( l ).mul( .35 ).add( .02 ).oneMinus().mul( mx_noise_float( vec3( l.mul( 3 ), d.y.mul( 14 ), 3 ) ).mul( .30 ).add( .85 ) ) );
			const fio = smoothstep( .60, .96, l ).mul( t.oneMinus() ), fiapo = mx_noise_float( vec3( l.mul( 5 ), d.y.mul( 3 ), 9 ) ).mul( .5 ).add( .5 ), a = come.mul( smoothstep( - 1, - .2, l ) ).mul( d.z.min( 1 ) ).mul( fiapo.mul( .7 ).add( .45 ).min( 1 ) ).mul( t.oneMinus().pow( .6 ) ), T = clima.tinta;
			return vec4( mix( c.mul( T ), c.mul( .5 ).add( .5 ).mul( T ).mul( 1.6 ), fio ).mul( a ).add( mix( c, vec3( 1 ), .35 ).mul( clima.luz ).mul( fio ).mul( d.z ).mul( .8 ) ), a.mul( .85 ) );

		} )();
		const o = this.malha = new THREE.Mesh( g, m ); o.frustumCulled = false; o.castShadow = false; o.layers.set( CAMADA ); o.renderOrder = 6; o.visible = false; pai.add( o );
		this.l = Array.from( { length: FITAS }, ( _, i ) => ( { i, livre: true, n: 0, fim: 0, vida: .3, cor: new THREE.Color(), forca: 1 } ) );

	}

	/** Pega uma fita. vida em segundos: quanto tempo cada pedaço dela dura */
	nova( { cor, vida = .22, forca = 1 } ) { const f = this.l.find( x => x.livre ) ?? this.l.reduce( ( a, b ) => a.fim < b.fim ? a : b ); Object.assign( f, { livre: false, n: 0, vida, forca, solta: false } ); f.cor.copy( cor ); f.fim = this.agora + vida; f.id = ( f.id ?? 0 ) + 1; return f; }

	/** Mais um pedaço: a = borda de fora (a que brilha), b = borda de dentro */
	ponto( f, a, b, forca = 1 ) {

		if ( f.livre ) return; const P = this.P.array, D = this.D.array, C = this.C.array, o = f.i * NP;
		const poe = ( ax, ay, az, bx, by, bz, t ) => {

			const n = Math.min( f.n, PONTOS - 1 ); P.copyWithin( ( o + 2 ) * 3, o * 3, ( o + n * 2 ) * 3 ); D.copyWithin( ( o + 2 ) * 4, o * 4, ( o + n * 2 ) * 4 ); C.copyWithin( ( o + 2 ) * 3, o * 3, ( o + n * 2 ) * 3 );
			P[ o * 3 ] = ax; P[ o * 3 + 1 ] = ay; P[ o * 3 + 2 ] = az; P[ o * 3 + 3 ] = bx; P[ o * 3 + 4 ] = by; P[ o * 3 + 5 ] = bz;
			for ( let k = 0; k < 2; k ++ ) { const j = ( o + k ) * 4; D[ j ] = k ? - 1 : 1; D[ j + 1 ] = t; D[ j + 2 ] = f.forca * forca; D[ j + 3 ] = f.vida; const q = ( o + k ) * 3; C[ q ] = f.cor.r; C[ q + 1 ] = f.cor.g; C[ q + 2 ] = f.cor.b; }
			f.n = Math.min( f.n + 1, PONTOS );

		};
		if ( f.n > 0 ) { // golpe rápido: arredonda a curva entre um quadro e outro

			const x = o * 3, k = 3; v1.set( P[ x ], P[ x + 1 ], P[ x + 2 ] ); v2.set( P[ x + 3 ], P[ x + 4 ], P[ x + 5 ] ); const l1 = v1.distanceTo( v2 ), l2 = a.distanceTo( b );
			if ( v1.distanceTo( a ) > .10 ) for ( let i = 1; i < k; i ++ ) { const t = i / k; v3.copy( v1 ).lerp( a, t ); ant.copy( v2 ).lerp( b, t ); const m = v3.x - ant.x, n = v3.y - ant.y, q = v3.z - ant.z, r = Math.hypot( m, n, q ) || 1, e = ( l1 + ( l2 - l1 ) * t ) / r; poe( ant.x + m * e, ant.y + n * e, ant.z + q * e, ant.x, ant.y, ant.z, this.agora - this.dt * ( 1 - t ) ); }

		}
		poe( a.x, a.y, a.z, b.x, b.y, b.z, this.agora ); f.fim = this.agora + f.vida;
		const t = o + Math.min( f.n, PONTOS ) * 2; for ( let i = t; i < o + NP; i ++ ) { P[ i * 3 ] = P[ ( t - 2 + ( i & 1 ) ) * 3 ]; P[ i * 3 + 1 ] = P[ ( t - 2 + ( i & 1 ) ) * 3 + 1 ]; P[ i * 3 + 2 ] = P[ ( t - 2 + ( i & 1 ) ) * 3 + 2 ]; D[ i * 4 + 2 ] = 0; } this.sujo = true;

	}

	/** Fita virada para a câmera, com largura l: para objeto voando */
	risco( f, p, l, camera, forca = 1 ) { if ( f.ult ) { v1.copy( p ).sub( f.ult ); if ( v1.lengthSq() > 1e-6 ) { v2.setFromMatrixPosition( camera.matrixWorld ).sub( p ); v3.crossVectors( v1, v2 ).normalize().multiplyScalar( l ); f.lado ??= new THREE.Vector3(); f.lado.copy( v3 ); this.ponto( f, f._a ??= new THREE.Vector3().copy( p ).add( v3 ), f._b ??= new THREE.Vector3(), 0 ); f._a.copy( p ).add( v3 ); f._b.copy( p ).sub( v3 ); this.ponto( f, f._a, f._b, forca ); } } else f.ult = new THREE.Vector3(); f.ult.copy( p ); }

	atualiza( dt ) {

		this.dt = dt; this.agora += dt; this.uAgora.value = this.agora; let viva = false; for ( const f of this.l ) if ( ! f.livre ) { if ( this.agora > f.fim ) { f.livre = true; f.ult = null; this.D.array.fill( 0, f.i * NP * 4, ( f.i + 1 ) * NP * 4 ); this.sujo = true; } else viva = true; }
		this.malha.visible = viva; if ( this.sujo ) { this.P.needsUpdate = this.D.needsUpdate = this.C.needsUpdate = true; this.sujo = false; }

	}

	descarta() { this.malha.removeFromParent(); this.g.dispose(); this.m.dispose(); }

}

const FEIXES = 10;
/** Feixes retos: `jato` (fio de pressão), `raio` (faixa de luz larga) e `cabo` (energia que corre de um ponto a outro) */
export class Feixes {

	constructor( pai ) {

		this.pai = pai; this.mats = {}; this.g = new THREE.PlaneGeometry( 1, 1, 24, 1 ).translate( .5, 0, 0 );
		this.l = Array.from( { length: FEIXES }, () => { const o = new THREE.Mesh( this.g, undefined ); o.visible = false; o.frustumCulled = false; o.castShadow = false; o.layers.set( CAMADA ); o.renderOrder = 7; o.v = { vivo: false, a: new THREE.Vector3(), z: new THREE.Vector3() }; pai.add( o ); return o; } );

	}

	mat( jeito ) {

		return this.mats[ jeito ] ??= ( () => {

			const m = new THREE.MeshBasicNodeMaterial( mistura ), a = doObjeto( 'a', new THREE.Vector3() ), z = doObjeto( 'z', new THREE.Vector3() ), larg = doObjeto( 'larg', .05 ), t = doObjeto( 'tempo', 0 ), forca = doObjeto( 'forca', 1 ), barriga = doObjeto( 'barriga', 0 ), s = doObjeto( 's', 0 ), c1 = doObjeto( 'c1', new THREE.Color() ), c2 = doObjeto( 'c2', new THREE.Color() );
			const u = positionGeometry.x, l = positionGeometry.y.mul( 2 ), reto = mix( a, z, u ), eixo = normalize( z.sub( a ) ), lado = normalize( cross( eixo, cameraPosition.sub( reto ) ) ), comp = length( z.sub( a ) ), bal = jeito === 'cabo' ? vec3( sin( u.mul( 9 ).add( t.mul( 7 ) ).add( s.mul( 40 ) ) ), sin( u.mul( 7 ).sub( t.mul( 6 ) ).add( s.mul( 70 ) ) ), sin( u.mul( 8 ).add( t.mul( 5 ) ) ) ).mul( u.mul( u.oneMinus() ).mul( 4 ) ).mul( barriga ) : vec3( 0 );
			m.positionNode = reto.add( bal ).add( lado.mul( l ).mul( larg ).mul( jeito === 'raio' ? mix( .8, 1.25, u ) : 1 ) );
			m.colorNode = Fn( () => {

				const v = l.toVarying(), w = u.toVarying(), k = w.mul( comp ), corre = mx_noise_float( vec3( k.mul( jeito === 'cabo' ? 5 : 2.2 ).sub( t.mul( jeito === 'jato' ? 34 : 12 ) ), v.mul( 1.6 ), s.mul( 50 ) ) ), L = clima.luz;
				if ( jeito === 'jato' ) { const nu = smoothstep( .34, .16, abs( v ).add( corre.mul( .10 ) ) ), casca = smoothstep( 1, .3, abs( v ).add( corre.mul( .30 ) ) ); return vec4( mix( c2, vec3( 1 ).mul( .9 ).add( c1.mul( .3 ) ), nu ).mul( L ).mul( nu.mul( 1.3 ).add( casca.pow( 2 ).mul( .45 ) ) ).mul( forca ), casca.mul( .35 ).mul( forca ) ); }
				if ( jeito === 'raio' ) { const f = smoothstep( 1, 0, abs( v ) ), riscas = sin( v.mul( 13 ).add( s.mul( 9 ) ) ).mul( .5 ).add( .5 ).mul( .5 ).add( .5 ); return vec4( mix( c2, c1, f ).mul( L ).mul( f.pow( 1.7 ) ).mul( riscas ).mul( smoothstep( 0, .06, w ) ).mul( corre.mul( .2 ).add( .55 ) ).mul( forca ), 0 ); }
				const nu = smoothstep( .5, .1, abs( v ) ), pulso = smoothstep( .55, .95, fract( k.mul( 1.1 ).sub( t.mul( 2.6 ) ) ) ); return vec4( mix( c2, c1, pulso ).mul( L ).mul( nu.mul( pulso.mul( 1.4 ).add( .55 ) ).add( smoothstep( 1, 0, abs( v ) ).pow( 3 ).mul( .25 ) ) ).mul( corre.mul( .4 ).add( .9 ) ).mul( forca ), nu.mul( .4 ).mul( forca ) );

			} )();
			return m;

		} )();

	}

	/** Liga um feixe de a até z. dura em batidas (0 = até `apaga`). Devolve o feixe: mude `v.a`, `v.z`, `v.forca0` quando quiser */
	liga( jeito, { a, z, larg = .05, cor, cor2 = cor, dura = 0, forca = 1, barriga = 0, entra = .06, sai = .25 } ) {

		let o = this.l.find( x => ! x.v.vivo ) ?? this.l[ 0 ]; const v = o.v; v.a.copy( a ); v.z.copy( z ); Object.assign( v, { vivo: true, larg0: larg, larg, tempo: 0, b: 0, s: Math.random(), forca0: forca, forca: 0, barriga, dura, entra, sai, c1: cor, c2: cor2 } ); o.material = this.mat( jeito ); o.visible = true; return o;

	}
	apaga( o, sai = .2 ) { if ( o?.v.vivo && ! ( o.v.dura && o.v.dura - o.v.b < sai ) ) { o.v.sai = sai; o.v.dura = o.v.b + sai; } }

	atualiza( db, dt ) { for ( const o of this.l ) { const v = o.v; if ( ! v.vivo ) continue; v.b += db; v.tempo += dt; if ( v.dura && v.b >= v.dura ) { v.vivo = o.visible = false; continue; } const k = lim( v.b / v.entra ) * ( v.dura ? lim( ( v.dura - v.b ) / v.sai ) : 1 ); v.forca = v.forca0 * k; v.larg = v.larg0 * ( .35 + .65 * k ); } }

	descarta() { for ( const o of this.l ) o.removeFromParent(); for ( const n in this.mats ) this.mats[ n ].dispose(); this.g.dispose(); }

}
