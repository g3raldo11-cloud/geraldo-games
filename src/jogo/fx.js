// Efeitos da luta: faíscas, pixels, ondas, cortes no ar e anéis de batida. Dois desenhos só, com lugares reaproveitados.
import * as THREE from 'three/webgpu';
import { Fn, attribute, uniform, positionGeometry, cameraProjectionMatrix, cameraViewMatrix, vec2, vec3, vec4, float, mix, step, smoothstep, exp, max, min, abs, length, normalize, cross, select, varyingProperty, atan, fract, floor, hash, sin, cos, clamp } from 'three/tsl';

const MISTURA = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, fog: false };
const C = new THREE.Color(), cor3 = ( c, s ) => { if ( Array.isArray( c ) ) return c; C.set( c ); s[ 0 ] = C.r; s[ 1 ] = C.g; s[ 2 ] = C.b; return s; }, tmp = [ 0, 0, 0 ];

class Lote { // um monte de quadradinhos com 4 fichas de 4 números cada

	constructor( n, nomes ) { this.n = n; this.i = 0; const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute( 'position', new THREE.BufferAttribute( new Float32Array( [ - 1, - 1, 0, 1, - 1, 0, 1, 1, 0, - 1, 1, 0 ] ), 3 ) ); g.setAttribute( 'normal', new THREE.BufferAttribute( new Float32Array( [ 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1 ] ), 3 ) ); g.setIndex( [ 0, 1, 2, 0, 2, 3 ] ); g.instanceCount = n; this.a = nomes.map( k => { const b = new THREE.InstancedBufferAttribute( new Float32Array( n * 4 ).fill( k === nomes[ 0 ] ? - 999 : 0 ), 4 ); b.setUsage( THREE.DynamicDrawUsage ); g.setAttribute( k, b ); return b; } ); this.suja = false; }
	poe( i, ...v ) { for ( let k = 0; k < 4; k ++ ) { const d = this.a[ k ].array, o = i * 4; d[ o ] = v[ k * 4 ]; d[ o + 1 ] = v[ k * 4 + 1 ]; d[ o + 2 ] = v[ k * 4 + 2 ]; d[ o + 3 ] = v[ k * 4 + 3 ]; } this.suja = true; }
	envia() { if ( this.suja ) { for ( const b of this.a ) b.needsUpdate = true; this.suja = false; } }

}

export class Fx {

	constructor( cena, luz = 4 ) {

		this.t = 0; const T = this.agora = uniform( 0 ); this.luz = uniform( luz );
		// ───── partículas: 0 brilho, 1 pixel, 2 risco
		const P = this.P = new Lote( 700, [ 'fA', 'fB', 'fC', 'fD' ] ), A = attribute( 'fA', 'vec4' ), B = attribute( 'fB', 'vec4' ), K = attribute( 'fC', 'vec4' ), D = attribute( 'fD', 'vec4' ), vQ = varyingProperty( 'vec4', 'vFaisca' ), vC = varyingProperty( 'vec4', 'vCorFaisca' );
		const m = new THREE.NodeMaterial(); Object.assign( m, MISTURA );
		m.vertexNode = Fn( () => {

			const id = T.sub( A.w ).toVar(), k = id.div( max( B.w, .001 ) ).toVar(), vivo = step( 0, id ).mul( step( k, 1 ) ), dr = max( D.z, .01 ), an = exp( dr.negate().mul( id ) ).oneMinus().div( dr ); const p = A.xyz.add( B.xyz.mul( an ) ).toVar(); p.y.subAssign( D.y.mul( id ).mul( id ).mul( .5 ) ); p.y.assign( max( p.y, D.w.mul( .02 ).add( .02 ).add( A.y.min( - .1 ) ) ) );
			const v = cameraViewMatrix.mul( vec4( p, 1 ) ).toVar(), q = positionGeometry.xy, tam = K.w.mul( mix( float( 1 ), k.oneMinus(), step( .5, D.x ).mul( .75 ).add( .25 ) ) ).mul( vivo ), dv = cameraViewMatrix.mul( vec4( B.xyz.mul( exp( dr.negate().mul( id ) ) ).sub( vec3( 0, D.y.mul( id ), 0 ) ), 0 ) ).xy.toVar(), rap = length( dv ), dir = dv.div( max( rap, .001 ) );
			const risco = dir.mul( q.x.mul( tam.add( min( rap.mul( .030 ), .5 ).mul( vivo ) ) ) ).add( vec2( dir.y.negate(), dir.x ).mul( q.y.mul( tam ).mul( .32 ) ) ); v.xy.addAssign( select( D.x.greaterThan( 1.5 ), risco, q.mul( tam ) ) );
			vQ.assign( vec4( q, D.x, k ) ); vC.assign( K ); return cameraProjectionMatrix.mul( v );

		} )();
		m.fragmentNode = Fn( () => { const r = length( vQ.xy ), some = smoothstep( 1, .55, vQ.w ), glow = smoothstep( 1, 0, r ).pow( 2 ), pix = float( 1 ), ris = smoothstep( 1, .1, abs( vQ.y ) ).mul( smoothstep( 1, .2, abs( vQ.x ) ) ), t = vQ.z, a = select( t.lessThan( .5 ), glow, select( t.lessThan( 1.5 ), pix, ris ) ).mul( some ), aberto = select( t.lessThan( .5 ), float( .15 ), select( t.lessThan( 1.5 ), float( 1 ), float( .55 ) ) ); return vec4( vC.rgb.mul( this.luz ).mul( a ), a.mul( aberto ) ); } )();
		const o = this.faiscas = new THREE.Mesh( P.geo, m ); o.frustumCulled = false; o.layers.set( 1 ); o.renderOrder = 20; o.castShadow = o.receiveShadow = false; cena.add( o );

		// ───── marcas: 0 onda, 1 corte, 2 estouro, 3 anel fino, 4 raio de aviso, 5 borrão de sombra
		const Q = this.M = new Lote( 72, [ 'mA', 'mB', 'mC', 'mD' ] ), a = attribute( 'mA', 'vec4' ), b = attribute( 'mB', 'vec4' ), c = attribute( 'mC', 'vec4' ), d = attribute( 'mD', 'vec4' ), vq = varyingProperty( 'vec4', 'vMarca' ), vc = varyingProperty( 'vec4', 'vCorMarca' ), vd = varyingProperty( 'vec4', 'vDadoMarca' );
		const w = new THREE.NodeMaterial(); Object.assign( w, MISTURA ); const raioDe = k => mix( d.x, d.y, k.oneMinus().pow( 2.4 ).oneMinus() );
		w.vertexNode = Fn( () => {

			const id = T.sub( a.w ), k = id.div( max( b.w, .001 ) ).toVar(), vivo = step( 0, id ).mul( step( k, 1 ) ), R = max( raioDe( clamp( k, 0, 1 ) ), 0 ).mul( vivo ).toVar(), q = positionGeometry.xy, cg = cos( d.z ), sg = sin( d.z ), g = vec2( q.x.mul( cg ).sub( q.y.mul( sg ) ), q.x.mul( sg ).add( q.y.mul( cg ) ) );
			const tela = length( b.xyz ).lessThan( .1 ), n = normalize( select( tela, vec3( 0, 1, 0 ), b.xyz ) ), t = normalize( cross( n, select( abs( n.y ).greaterThan( .9 ), vec3( 0, 0, 1 ), vec3( 0, 1, 0 ) ) ) ), u = cross( n, t ), mundo = a.xyz.add( t.mul( g.x ).add( u.mul( g.y ) ).mul( R ) );
			const v1 = cameraViewMatrix.mul( vec4( a.xyz, 1 ) ), v2 = v1.add( vec4( g.mul( R ), R.mul( .4 ), 0 ) ), v3 = cameraViewMatrix.mul( vec4( mundo, 1 ) ); vq.assign( vec4( q, k, c.w ) ); vc.assign( vec4( c.rgb, 1 ) ); vd.assign( vec4( d.w, d.y, hash( a.w.mul( 91.7 ) ), 0 ) ); return cameraProjectionMatrix.mul( select( tela, v2, v3 ) );

		} )();
		w.fragmentNode = Fn( () => {

			const p = vq.xy, r = length( p ), k = vq.z, tipo = vq.w, e = vd.x, an = atan( p.y, p.x ), some = smoothstep( 1, .45, k );
			const aro = l => smoothstep( l, 0, abs( r.sub( float( 1 ).sub( l ) ) ) ), onda = aro( e ).mul( some ).add( smoothstep( .2, 1, r ).mul( step( r, 1 ) ).mul( .18 ).mul( some ) );
			const varre = clamp( k.mul( 2.6 ), 0, 1 ), am = an.div( Math.PI ).add( 1 ).mul( .5 ), rabo = smoothstep( varre.sub( .62 ), varre, am.mul( .62 ).add( .19 ) ).mul( step( am.mul( .62 ).add( .19 ), varre ) ), fio = smoothstep( e, 0, abs( r.sub( .80 ) ).add( am.sub( .5 ).abs().mul( e ).mul( 1.1 ) ) ), corte = fio.mul( rabo ).mul( smoothstep( 1, .5, k ) );
			const pontas = abs( fract( an.div( 6.2832 ).mul( 9 ).add( vd.z ) ).sub( .5 ) ).mul( 2 ), lar = hash( floor( an.div( 6.2832 ).mul( 9 ).add( vd.z ) ).add( vd.z.mul( 100 ) ) ).mul( .5 ).add( .5 ), estrela = smoothstep( .05, 0, r.sub( lar.mul( pontas.oneMinus().pow( 2 ) ).mul( .82 ).add( .14 ) ) ).mul( smoothstep( 1, .30, k ) );
			const fino = aro( e ).mul( smoothstep( 0, .06, k ) ), raio = smoothstep( .10, 0, abs( p.x ) ).mul( smoothstep( 1, .1, abs( p.y ) ) ).add( smoothstep( .10, 0, abs( p.y ) ).mul( smoothstep( 1, .1, abs( p.x ) ) ) ).add( smoothstep( .35, 0, r ) ).mul( some ), sombra = smoothstep( 1, .1, r );
			const f = select( tipo.lessThan( .5 ), onda, select( tipo.lessThan( 1.5 ), corte, select( tipo.lessThan( 2.5 ), estrela, select( tipo.lessThan( 3.5 ), fino, select( tipo.lessThan( 4.5 ), raio, sombra ) ) ) ) ).clamp( 0, 1 ), op = select( tipo.greaterThan( 4.5 ), float( .55 ), select( tipo.lessThan( .5 ), float( .25 ), select( tipo.lessThan( 1.5 ), float( .5 ), select( tipo.lessThan( 2.5 ), float( .8 ), select( tipo.lessThan( 3.5 ), float( .85 ), float( .2 ) ) ) ) ) );
			return vec4( vc.rgb.mul( select( tipo.greaterThan( 4.5 ), float( 0 ), this.luz ) ).mul( f ), f.mul( op ) );

		} )();
		const s = this.marcas = new THREE.Mesh( Q.geo, w ); s.frustumCulled = false; s.layers.set( 1 ); s.renderOrder = 18; s.castShadow = s.receiveShadow = false; cena.add( s ); this.FIXAS = 24; Q.i = 0;

	}

	atualiza( dt ) { this.t += dt; this.agora.value = this.t; this.P.envia(); this.M.envia(); }

	/** uma partícula. tipo: 0 brilho, 1 pixel, 2 risco */
	faisca( x, y, z, vx, vy, vz, vida, cor, tam, tipo = 0, peso = 9, freio = 1.5, atraso = 0 ) { const P = this.P, i = P.i; P.i = ( i + 1 ) % P.n; const c = cor3( cor, tmp ); P.poe( i, x, y, z, this.t + atraso, vx, vy, vz, vida, c[ 0 ], c[ 1 ], c[ 2 ], tam, tipo, peso, freio, Math.random() ); }
	/** uma marca. n: normal [x,y,z] ou null para ficar de frente para a câmera */
	marca( tipo, p, n, r0, r1, dur, cor, larg = .12, giro = 0, atraso = 0 ) { const M = this.M, i = this.FIXAS + M.i; M.i = ( M.i + 1 ) % ( M.n - this.FIXAS ); const c = cor3( cor, tmp ); M.poe( i, p.x, p.y, p.z, this.t + atraso, n?.[ 0 ] ?? 0, n?.[ 1 ] ?? 0, n?.[ 2 ] ?? 0, dur, c[ 0 ], c[ 1 ], c[ 2 ], tipo, r0, r1, giro, larg ); }
	/** marca que alguém segura e redesenha a cada quadro (anel da batida, aviso, sombra). k de 0 a 1 */
	fixa( i, tipo, x, y, z, n, raio, cor, larg, k = .3 ) { const c = cor3( cor, tmp ); this.M.poe( i, x, y, z, this.t - k * 1000, n?.[ 0 ] ?? 0, n?.[ 1 ] ?? 0, n?.[ 2 ] ?? 0, 1000, c[ 0 ], c[ 1 ], c[ 2 ], tipo, raio, raio, 0, larg ); }
	tira( i ) { this.M.a[ 0 ].array[ i * 4 + 3 ] = - 9999; this.M.suja = true; }

	/** soco que acertou: estrela, riscos e pedacinhos */
	impacto( p, cor, forca = 1, dir = null ) {

		this.marca( 2, p, null, .08, .26 + forca * .26, .12 + forca * .05, [ 1.2, 1.1, .85 ], .1, Math.random() * 6 ); this.marca( 3, p, null, .1, .3 + forca * .42, .18 + forca * .06, cor, .08 );
		const n = 7 + forca * 7 | 0; for ( let i = 0; i < n; i ++ ) { const a = Math.random() * 6.28, b = Math.random() * 1.6 - .4, v = ( 3 + Math.random() * 6 ) * ( .7 + forca * .4 ), c = Math.cos( b ); let x = Math.cos( a ) * c * v, y = Math.sin( b ) * v + 1, z = Math.sin( a ) * c * v; if ( dir ) { x += dir.x * v * .7; z += dir.z * v * .7; } this.faisca( p.x, p.y, p.z, x, y, z, .22 + Math.random() * .22, i % 3 ? cor : [ 1.3, 1.2, 1 ], .035 + Math.random() * .03, 2, 8, 3 ); }

	}
	/** hater virando pixel */
	pixels( p, altura, cor, n = 44 ) { for ( let i = 0; i < n; i ++ ) { const a = Math.random() * 6.28, r = Math.random() * .28, y = Math.random() * altura, v = 1 + Math.random() * 2.6; const g = i % 3 === 0 ? [ .9, .9, .95 ] : i % 3 === 1 ? cor : [ .10, .10, .14 ]; this.faisca( p.x + Math.cos( a ) * r, p.y + y, p.z + Math.sin( a ) * r, Math.cos( a ) * v, 1.2 + Math.random() * 4.2, Math.sin( a ) * v, .5 + Math.random() * .6, g, .035 + Math.random() * .045, 1, 5.5, 1.8, y * .10 ); } }
	estouro( p, cor, n = 30 ) { for ( let i = 0; i < n; i ++ ) { const a = i / n * 6.28 + Math.random() * .3, v = 5 + Math.random() * 6; this.faisca( p.x, p.y + .2 + Math.random() * .8, p.z, Math.cos( a ) * v, 1 + Math.random() * 3, Math.sin( a ) * v, .35 + Math.random() * .35, i % 4 ? cor : [ 1.3, 1.25, 1.1 ], .05 + Math.random() * .05, i % 2 ? 2 : 1, 7, 2.6 ); } }
	onda( p, raio, cor, forca = 1 ) { const q = { x: p.x, y: p.y + .05, z: p.z }; this.marca( 0, q, [ 0, 1, 0 ], raio * .12, raio, .42 + forca * .12, cor, .16 ); this.marca( 3, q, [ 0, 1, 0 ], raio * .05, raio * .82, .34 + forca * .1, [ 1.3, 1.25, 1.1 ], .05, 0, .05 ); }
	corte( p, n, raio, cor, giro, dur = .20 ) { this.marca( 1, p, n, raio * .86, raio, dur, cor, .30, giro ); }
	poeira( p, dx, dz, n = 5 ) { for ( let i = 0; i < n; i ++ ) this.faisca( p.x + ( Math.random() - .5 ) * .3, p.y + .06, p.z + ( Math.random() - .5 ) * .3, dx * ( .4 + Math.random() ) + ( Math.random() - .5 ), .3 + Math.random() * .7, dz * ( .4 + Math.random() ) + ( Math.random() - .5 ), .35 + Math.random() * .3, [ .22, .20, .18 ], .10 + Math.random() * .12, 0, .5, 3.5 ); }

	descarta() { for ( const o of [ this.faiscas, this.marcas ] ) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); } }

}
