// Tudo o que fica desenhado no chão: ondas de choque, áreas, rachaduras, queimados, o relógio gigante, cortes e carimbos.
// Cada marca é uma grade que se deita sobre o piso de verdade (rua inclinada, calçada, degrau).
import * as THREE from 'three/webgpu';
import { Fn, If, uv, vec2, vec3, vec4, float, length, atan, fract, floor, hash, mix, smoothstep, abs, max, min, sin, cos, select, texture, mx_noise_float, mx_fractal_noise_float, uniform } from 'three/tsl';
import { CAMADA, VOLTA, clima, doObjeto, lim, F } from './comum.js';
import { FORMA, cobre, contorno, gira } from './formas.js';

const N = 18, LADO = 15, PRETO = [ .012, .010, .012 ];
const mistura = { transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: - 2, polygonOffsetUnits: - 4 };
const VAZIO = new THREE.DataTexture( new Uint8Array( 4 ), 1, 1 ); VAZIO.needsUpdate = true;
const cor = n => doObjeto( n, new THREE.Color() ), num = ( n, v = 0 ) => doObjeto( n, v );
/** Junta tinta (cobre) com luz (soma) numa cor só */
const junta = ( tinta, a, luz ) => vec4( tinta.mul( a ).add( luz ), a );

const DESENHO = {

	/** Onda de choque com a forma do personagem: frente nítida, corpo de tinta e cauda que vira pontinhos */
	onda( forma ) {

		const t = num( 't' ), s = num( 's' ), giro = num( 'giro' ), raio = num( 'raio', 1 ), forca = num( 'forca', 1 ), largo = num( 'largo', 1 ), c1 = cor( 'c1' ), c2 = cor( 'c2' ), c3 = cor( 'c3' ), T = clima.tinta;
		const p = uv().mul( 2 ).sub( 1 ).toVar(), R = float( 1 ).sub( t.oneMinus().pow( 2.6 ) ).mul( .92 ).add( .03 ), q = gira( p, giro ).div( R ), ruido = mx_noise_float( vec3( p.mul( raio ).mul( 1.4 ), s.mul( 50 ) ) );
		const d = FORMA[ forma ]( q, s ).mul( R ).mul( raio ).add( ruido.mul( .07 ) ), l = mix( .62, .10, t ).mul( largo ).mul( raio.mul( .22 ).add( .30 ) ); // em metros
		const dentro = cobre( d ), corpo = dentro.mul( smoothstep( l.negate(), l.mul( - .55 ), d ) ), fio = dentro.mul( smoothstep( l.mul( - .20 ), l.mul( - .10 ), d ) ), ponto = length( fract( p.mul( raio ).mul( 5.5 ) ).sub( .5 ) );
		const cauda = dentro.mul( smoothstep( l.mul( - 2.6 ), l.mul( - .6 ), d ) ), bola = smoothstep( .02, - .02, ponto.sub( cauda.mul( .5 ) ) ).mul( dentro ).mul( corpo.oneMinus() ), some = smoothstep( 1, .45, t ).mul( forca );
		const a = max( corpo.mul( smoothstep( 1, .3, t.add( ruido.mul( .5 ) ) ) ), max( fio, bola.mul( .75 ) ) ).mul( some ), tinta = mix( mix( c3, c2, corpo ).mul( T ), c1.mul( T ).mul( 1.25 ), fio );
		return junta( tinta, a, mix( c2, c1, .5 ).mul( clima.luz ).mul( fio ).mul( smoothstep( .5, 0, t ) ).mul( some ).mul( .8 ) );

	},

	/** Área que fica no chão: borda dupla que gira, miolo riscado com a forma e pulso na batida */
	area( forma ) {

		const e = num( 'entra1' ), s = num( 's' ), b = num( 'b' ), raio = num( 'raio', 1 ), forca = num( 'forca', 1 ), pulso = num( 'pulso' ), c1 = cor( 'c1' ), c2 = cor( 'c2' ), c3 = cor( 'c3' ), T = clima.tinta;
		const p = uv().mul( 2 ).sub( 1 ).toVar(), r = length( p ).div( e.max( .01 ) ), m = r.mul( raio ).mul( e ), R = raio.mul( e ), g = atan( p.x, p.y ).div( VOLTA ).add( 1 );
		const aro = contorno( m.sub( R.sub( .06 ) ), .035 ), traco = contorno( m.sub( R.sub( .24 ) ), .055 ).mul( smoothstep( .46, .44, abs( fract( g.mul( 24 ).add( b.mul( .25 ) ) ).sub( .5 ) ).mul( 1.35 ) ) );
		const q = gira( p, b.mul( .12 ) ).mul( raio ).mul( .72 ), cel = floor( q.add( .5 ) ), f = FORMA[ forma ]( fract( q.add( .5 ) ).sub( .5 ).mul( 2.9 ), hash( cel.x.add( cel.y.mul( 57 ) ).add( 900 ).toUint() ) ), liga = smoothstep( .25, - .35, abs( length( cel.div( .72 ) ).sub( fract( b.mul( .5 ) ).mul( R.add( 1 ) ) ) ).sub( .5 ) );
		const fig = cobre( f ).mul( smoothstep( R.sub( .30 ), R.sub( .75 ), m ) ), a = max( max( aro, traco ), max( fig.mul( liga.mul( .55 ).add( .22 ) ), smoothstep( .0, 1, r ).pow( 3 ).mul( .20 ) ) ).mul( cobre( m.sub( R ) ) ).mul( forca );
		return junta( mix( mix( c3, c2, fig ), c1, aro.max( traco ) ).mul( T ), a, mix( c2, c1, .5 ).mul( clima.luz ).mul( aro.mul( .5 ).add( liga.mul( fig ).mul( .25 ) ) ).mul( pulso.mul( .8 ).add( .35 ) ).mul( forca ) );

	},

	/** Chão rachado: sulcos fundos com a borda levantada pegando sol, e luz lá dentro */
	rachadura() {

		const e = num( 'entra1' ), s = num( 's' ), raio = num( 'raio', 1 ), forca = num( 'forca', 1 ), brasa = num( 'brasa' ), c1 = cor( 'c1' );
		const racha = p => {

			const m = p.mul( raio ), r = length( m ), n = mx_noise_float( vec3( m.mul( 1.7 ), s.mul( 90 ) ) ), n2 = mx_noise_float( vec3( m.mul( 5 ), s.mul( 50 ) ) ), q = 11, g = atan( m.x, m.y ).div( VOLTA ).add( 1 ).mul( q ).add( n.mul( .8 ) ).add( n2.mul( .16 ) ), i = floor( g ).mod( q ), h = hash( i.add( s.mul( 700 ) ).add( 40 ).toUint() ), alc = h.mul( .55 ).add( .45 ).mul( raio ).mul( e );
			const raioD = abs( fract( g ).sub( .5 ) ).mul( VOLTA / q ).mul( r ).sub( float( .055 ).mul( smoothstep( alc, 0, r ) ) ), c = r.add( n.mul( .5 ) ).div( raio.mul( .30 ).add( .12 ) ), arco = abs( fract( c ).sub( .5 ) ).mul( raio.mul( .30 ).add( .12 ) ).sub( h.greaterThan( .42 ).select( .020, - .2 ) ).max( r.sub( alc.mul( .8 ) ) );
			return min( raioD, arco ).max( r.sub( alc ) );

		};
		const p = uv().mul( 2 ).sub( 1 ).toVar(), d = racha( p ), luz = racha( p.add( vec2( clima.dir.x, clima.dir.z.negate() ).mul( .022 ).div( raio ) ) ), a = cobre( d ).mul( .92 ), borda = cobre( luz ).mul( cobre( d ).oneMinus() ).mul( .30 ), some = forca;
		const po = smoothstep( .9, .1, length( p ) ).mul( mx_noise_float( vec3( p.mul( raio ).mul( 3 ), 7 ) ).mul( .5 ).add( .5 ) ).mul( .24 ).mul( e );
		return junta( mix( mix( vec3( .34, .28, .22 ).mul( clima.sol.mul( .5 ).add( clima.amb ) ), clima.sol.mul( .5 ), borda.greaterThan( .01 ).select( 1, 0 ) ), vec3( ...PRETO ), a.greaterThan( .3 ).select( 1, 0 ) ), max( a, max( borda, po ) ).mul( some ), c1.mul( clima.luz ).mul( brasa ).mul( smoothstep( .004, - .04, d ).mul( 1.6 ).add( smoothstep( .16, 0, d ).mul( .16 ) ) ).mul( some ) );

	},

	/** Queimado: preto no meio, brasa na borda */
	queimado() {

		const s = num( 's' ), raio = num( 'raio', 1 ), forca = num( 'forca', 1 ), brasa = num( 'brasa' ), c1 = cor( 'c1' ), p = uv().mul( 2 ).sub( 1 ).toVar(), n = mx_fractal_noise_float( vec3( p.mul( raio ).mul( 1.9 ), s.mul( 80 ) ), 3 ), r = length( p ).add( n.mul( .32 ) ), a = smoothstep( .92, .30, r ).mul( .86 );
		return junta( vec3( .016, .013, .012 ).mul( clima.sol.add( clima.amb ) ), a.mul( forca ), c1.mul( clima.luz ).mul( brasa ).mul( smoothstep( .16, 0, abs( r.sub( .72 ).add( n.mul( .2 ) ) ) ) ).mul( smoothstep( .1, .5, n.add( .35 ) ) ).mul( forca ) );

	},

	/** O relógio gigante do JOSEPH. ponteiros em voltas: v.hora e v.minuto; varre: quanto do mostrador já nasceu */
	relogio() {

		const e = num( 'entra1' ), hora = num( 'hora' ), minuto = num( 'minuto' ), raio = num( 'raio', 1 ), forca = num( 'forca', 1 ), pulso = num( 'pulso' ), b = num( 'b' ), c1 = cor( 'c1' ), c2 = cor( 'c2' ), c3 = cor( 'c3' ), T = clima.tinta;
		const p = uv().mul( 2 ).sub( 1 ).toVar(), r = length( p ), g = atan( p.x, p.y ).div( VOLTA ).fract(), m = r.mul( raio ), varre = smoothstep( 0, .01, e.mul( 1.02 ).sub( g ) ), L = float( .018 );
		const aro = min( contorno( r.sub( .965 ), .012 ).add( contorno( r.sub( .925 ), .004 ) ).add( contorno( r.sub( .66 ), .005 ) ), 1 );
		const risco = ( n, de, ate, l ) => { const a = abs( fract( g.mul( n ).add( .5 ) ).sub( .5 ) ).div( n ).mul( VOLTA ).mul( r ); return cobre( max( a.sub( l ), max( float( de ).sub( r ), r.sub( ate ) ) ) ); };
		const mao = ( v, comp, l ) => { const q = gira( p, v.mul( VOLTA ) ), w = float( l ).mul( smoothstep( comp, comp * .45, q.y ).mul( .75 ).add( .25 ) ).mul( smoothstep( - .22, - .05, q.y ).mul( .5 ).add( .5 ) ); return cobre( max( abs( q.x ).sub( w ), max( q.y.sub( comp ), q.y.negate().sub( .18 ) ) ) ); };
		const dente = cobre( FORMA.engrenagem( gira( p, b.mul( VOLTA / 60 ) ).div( .34 ), 0 ).mul( .34 ) ).mul( .55 ), dente2 = contorno( FORMA.engrenagem( gira( p, b.mul( - VOLTA / 48 ) ).div( .60 ), 0 ).mul( .60 ), .006 );
		const h = mao( hora, .46, .038 ), mi = mao( minuto, .84, .026 ), marcas = max( risco( 60, .86, .915, .0040 ), risco( 12, .74, .915, .014 ) ), tinta = max( max( aro, marcas ), max( dente, dente2 ) ).mul( varre ), maos = max( h, mi ), sombra = cobre( r.sub( .99 ) ).mul( .30 ).mul( varre );
		const a = max( max( tinta.mul( .92 ), maos ), sombra ).mul( forca ), corT = mix( mix( vec3( .03, .02, .05 ), mix( c3, c2, smoothstep( .3, .7, r ) ).mul( T ), tinta ), c1.mul( T ).mul( 1.3 ), maos );
		return junta( corT, a, mix( c2, c1, maos ).mul( clima.luz ).mul( tinta.mul( .18 ).add( maos.mul( .55 ) ) ).mul( pulso.mul( .9 ).add( .4 ) ).mul( forca ) );

	},

	/** Corte de fora a fora: sulco preto com metal derretido no fundo. Anda no eixo z da marca */
	corte() {

		const e = num( 'entra1' ), s = num( 's' ), raio = num( 'raio', 1 ), largo = num( 'largo', .05 ), forca = num( 'forca', 1 ), brasa = num( 'brasa' ), c1 = cor( 'c1' ), c2 = cor( 'c2' ), p = uv().mul( 2 ).sub( 1 ).mul( raio ).toVar();
		const n = mx_noise_float( vec3( p.y.mul( 3 ), s.mul( 60 ), 0 ) ).mul( .035 ), ate = e.mul( 2 ).sub( 1 ).mul( raio ), w = largo.mul( smoothstep( ate, ate.sub( .5 ), p.y ) ).mul( smoothstep( raio.negate(), raio.negate().add( .4 ), p.y ) ), d = abs( p.x.add( n ) ).sub( w ), vivo = p.y.lessThan( ate ).select( 1, 0 );
		return junta( vec3( .014, .011, .012 ), smoothstep( .07, .0, d ).mul( .82 ).mul( forca ).mul( vivo ), mix( c2, c1, smoothstep( 0, w.mul( - 1 ), d ) ).mul( clima.luz ).mul( brasa ).mul( smoothstep( .0, w.mul( - .8 ).min( - .004 ), d ).mul( 2 ).add( smoothstep( .30, 0, d ).mul( .10 ) ) ).mul( vivo ).mul( forca ) );

	},

	/** Pintura feita num canvas (carimbo, post, placa): entra batendo e some gasta */
	carimbo() {

		const e = num( 'entra1' ), s = num( 's' ), forca = num( 'forca', 1 ), luz = num( 'luzT' ), img = texture( VAZIO, uv() ); img.onObjectUpdate( ( { object } ) => { if ( object.v?.img ) img.value = object.v.img; } );
		const n = mx_noise_float( vec3( uv().mul( 26 ), s.mul( 90 ) ) ), a = img.a.mul( smoothstep( - .55, - .35, n ).mul( .25 ).add( .75 ) ).mul( e ).mul( forca );
		return junta( img.rgb.mul( clima.tinta ), a, img.rgb.mul( clima.luz ).mul( luz ).mul( a ) );

	}

};

export class Chao {

	constructor( pai, altura ) {

		this.pai = pai; this.altura = altura; this.mats = {};
		this.l = Array.from( { length: N }, ( _, i ) => {

			const g = new THREE.PlaneGeometry( 2, 2, LADO - 1, LADO - 1 ).rotateX( - Math.PI / 2 ); g.attributes.position.setUsage( THREE.DynamicDrawUsage );
			const o = new THREE.Mesh( g, undefined ); o.visible = false; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.layers.set( CAMADA ); o.renderOrder = - 5 + i * .01; o.v = { vivo: false }; pai.add( o ); return o;

		} );

	}

	mat( desenho, forma ) { return this.mats[ desenho + ( forma ?? '' ) ] ??= ( () => { const m = new THREE.MeshBasicNodeMaterial( mistura ); m.colorNode = Fn( () => DESENHO[ desenho ]( forma ) )(); return m; } )(); }

	/**
	 * Põe uma marca. dura, entra e sai em batidas; giro em radianos; segue: () => Vector3 (a marca acompanha);
	 * extra: valores do desenho (hora, minuto, largo, img…). Devolve a marca; `marca.v` pode ser mudado a cada quadro.
	 */
	marca( desenho, { pos, raio = 2, dura = 1, entra = .15, sai = .5, giro = 0, forma, cor, forca = 1, brasa = 0, segue = null, alto = .012, curva = F.sai, extra = null } ) {

		if ( ! Number.isFinite( pos.x + pos.y + pos.z + raio ) ) { console.warn( `marca sem lugar: ${desenho} ${pos.x} ${pos.y} ${pos.z} ${raio}` ); return { v: {}, position: pos }; } let o = null; for ( const x of this.l ) if ( ! x.v.vivo ) { o = x; break; } o ??= this.l.reduce( ( a, b ) => b.v.falta < a.v.falta ? b : a );
		const v = o.v = { vivo: true, t: 0, b: 0, s: Math.random(), giro, raio, forca: 0, base: forca, brasa, brasa0: brasa, entra1: 0, entra, sai, dura, falta: dura, pulso: 0, segue, alto, curva, c1: cor[ 0 ], c2: cor[ 1 ], c3: cor[ 2 ], largo: 1, ...extra };
		o.material = this.mat( desenho, forma ); o.visible = true; this.deita( o, pos ); return o;

	}

	/** Encosta a grade no piso de verdade */
	deita( o, pos ) {

		const P = o.geometry.attributes.position, a = P.array, r = o.v.raio, h0 = this.altura( pos.x, pos.z, pos.y + .6 ); o.position.set( pos.x, h0, pos.z ); o.v.y = h0; const g = o.v.eixo ?? 0, c = Math.cos( g ), s = Math.sin( g );
		for ( let i = 0, n = LADO * LADO; i < n; i ++ ) { const u = ( i % LADO / ( LADO - 1 ) * 2 - 1 ) * r, w = ( Math.floor( i / LADO ) / ( LADO - 1 ) * 2 - 1 ) * r, x = u * c + w * s, z = w * c - u * s; a[ i * 3 ] = x; a[ i * 3 + 1 ] = this.altura( pos.x + x, pos.z + z, h0 + .9 ) - h0 + o.v.alto; a[ i * 3 + 2 ] = z; }
		P.needsUpdate = true;

	}

	some( o, sai = .4 ) { if ( o?.v.vivo ) { o.v.sai = sai; o.v.falta = Math.min( o.v.falta, sai ); o.v.dura = o.v.b + o.v.falta; } }

	atualiza( db, golpe ) {

		for ( const o of this.l ) if ( o.v.vivo ) {

			const v = o.v; v.b += db; v.falta = v.dura - v.b; if ( v.falta <= 0 ) { v.vivo = o.visible = false; continue; }
			v.t = v.b / v.dura; v.entra1 = v.curva( lim( v.b / Math.max( v.entra, .001 ) ) ); v.forca = v.base * lim( v.falta / Math.max( v.sai, .001 ) ); v.pulso = golpe; if ( v.brasa0 ) v.brasa = v.brasa0 * ( 1 - v.t ) ** 1.6 * ( .82 + .18 * golpe );
			v.passo?.( v, db ); if ( v.segue ) { const p = v.segue(); if ( p && ( Math.abs( p.x - o.position.x ) + Math.abs( p.z - o.position.z ) > .004 ) ) this.deita( o, p ); }

		}

	}

	descarta() { for ( const o of this.l ) { o.removeFromParent(); o.geometry.dispose(); } for ( const n in this.mats ) this.mats[ n ].dispose(); }

}
