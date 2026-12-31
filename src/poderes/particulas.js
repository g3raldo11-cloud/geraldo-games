// Estoque de partículas calculadas na placa de vídeo. Nada nasce durante a luta: cada "solta" só anota um pedido,
// e a conta da placa acorda as próximas da fila. O mesmo código roda em WebGPU e no modo reserva (WebGL2).
import * as THREE from 'three/webgpu';
import { Fn, If, Loop, instancedArray, instanceIndex, uniform, uniformArray, hash, float, int, vec2, vec3, vec4, uv, texture, mix, select, smoothstep, length, normalize, cross, dot, sin, cos, exp, abs, max, min, pow, positionGeometry, cameraPosition, cameraWorldMatrix, mx_noise_float } from 'three/tsl';
import { CAMADA, VOLTA, clima, lim, LADO } from './comum.js';

const MAX = 14, CAMPOS = 8, CIMA = new THREE.Vector3( 0, 1, 0 ), ZERO = new THREE.Vector3(), PRETO = new THREE.Color( 0, 0, 0 );
export const TIPO = { faisca: 0, brilho: 1, pixel: 2, fogo: 3, icone: 4, gota: 5, po: 6, fumaca: 7 };
// jeito de cada tipo: freio do ar, redemoinho, quanto quica no chão, quanto estica com a velocidade
const JEITO = [ [ 1.3, .6, .42, .030 ], [ 1.8, 1.6, .2, 0 ], [ .7, .2, .48, 0 ], [ 2.6, 3.2, 0, 0 ], [ 2.4, 1.5, .25, 0 ], [ .35, 0, .12, .020 ], [ 3.4, .9, 0, 0 ], [ 2.1, 1.3, 0, 0 ] ];
export const ICONE = { coracao: 0, joinha: 1, estrela: 2, engrenagem: 3, ferradura: 4, pena: 5, folha: 6, moeda: 7, nota: 8, balao: 9, grito: 10, efe: 11, raio: 12, engolida: 13, interroga: 14, ponteiro: 15 };

/** 16 figuras recortadas: vermelho = cheio, verde = traço de dentro (sai mais escuro) */
let figuras = null;
export function pegaFiguras() {

	if ( figuras ) return figuras;
	const L = 128, cv = document.createElement( 'canvas' ); cv.width = cv.height = L * 4; const x = cv.getContext( '2d' ); x.fillStyle = '#000'; x.fillRect( 0, 0, L * 4, L * 4 );
	const casa = ( i, f ) => { x.save(); x.translate( ( i % 4 + .5 ) * L, ( Math.floor( i / 4 ) + .5 ) * L ); x.scale( L / 2.3, L / 2.3 ); x.lineJoin = x.lineCap = 'round'; x.fillStyle = '#f00'; x.strokeStyle = '#ff0'; x.lineWidth = .1; f( x ); x.restore(); };
	const forma = d => new Path2D( d ), cheio = d => { x.fill( forma( d ) ); }, traco = ( d, l = .1 ) => { x.lineWidth = l; x.stroke( forma( d ) ); };
	const pontas = ( n, a, b, g = - Math.PI / 2 ) => { x.beginPath(); for ( let i = 0; i < n * 2; i ++ ) { const r = i % 2 ? b : a, t = g + i * Math.PI / n; x.lineTo( Math.cos( t ) * r, Math.sin( t ) * r ); } x.closePath(); };
	casa( 0, () => { cheio( 'M0 .9C-1.5-.1-.9-.95-.42-.85-.15-.8 0-.55 0-.42 0-.55.15-.8.42-.85.9-.95 1.5-.1 0 .9Z' ); traco( 'M-.62-.35C-.6-.55-.45-.62-.35-.6' ); } );
	casa( 1, () => { cheio( 'M-.9-.05h.35v.9h-.35zM-.42 0C-.1-.2.02-.5.02-.85.35-1 .5-.6.32-.2H.75C1-.2 1 .12.85.18 1 .3.92.5.8.53.9.7.75.85.6.85H-.2L-.42.75Z' ); traco( 'M.4.18h.4M.4.53h.35', .07 ); } );
	casa( 2, () => { pontas( 5, 1, .46 ); x.fill(); traco( 'M-.25-.1L0-.5', .08 ); } );
	casa( 3, () => { pontas( 10, 1, .78 ); x.fill(); x.fillStyle = '#000'; x.beginPath(); x.arc( 0, 0, .3, 0, 7 ); x.fill(); x.beginPath(); x.arc( 0, 0, .56, 0, 7 ); x.lineWidth = .07; x.stroke(); } );
	casa( 4, () => { x.strokeStyle = '#f00'; traco( 'M-.45.85C-.95.2-.75-.75 0-.75.75-.75.95.2.45.85', .42 ); x.fillStyle = '#ff0'; for ( const [ a, b ] of [ [ - .68, .15 ], [ - .6, - .32 ], [ .68, .15 ], [ .6, - .32 ], [ 0, - .74 ] ] ) { x.beginPath(); x.arc( a, b, .075, 0, 7 ); x.fill(); } } );
	casa( 5, () => { cheio( 'M-.85.9C-.7.2-.3-.75.75-.95.95-.2.2.55-.55.6Z' ); traco( 'M-.85.95C-.5.35 0-.2.6-.8M-.2.05L.35.1M.1-.25L.62-.3M-.42.32L-.05.42', .06 ); } );
	casa( 6, () => { cheio( 'M0 .95C-.95.4-.75-.5 0-.95.75-.5.95.4 0 .95Z' ); traco( 'M0 .95V-.6M0 .4L.4.05M0 .4L-.4.05M0-.05L.32-.35M0-.05L-.32-.35', .06 ); } );
	casa( 7, () => { x.beginPath(); x.arc( 0, 0, .92, 0, 7 ); x.fill(); x.beginPath(); x.arc( 0, 0, .7, 0, 7 ); x.lineWidth = .06; x.stroke(); traco( 'M.25-.3C0-.5-.3-.3-.2-.08-.1.1.25 0 .27.22.25.45-.1.45-.28.28M0-.55V.55', .11 ); } );
	casa( 8, () => { cheio( 'M-.3.62C-.3.98-.95.98-.95.62-.95.28-.5.3-.5.36V-.85L.75-.98V.45C.75.8.12.8.12.45.12.12.55.14.55.2V-.5L-.3-.4Z' ); } );
	casa( 9, () => { cheio( 'M-.9-.7Q-.9-.85-.75-.85H.75Q.9-.85.9-.7V.25Q.9.4.75.4H0L-.45.9V.4H-.75Q-.9.4-.9.25Z' ); traco( 'M-.5-.4H.5M-.5-.05H.2', .13 ); } );
	casa( 10, () => { cheio( 'M-.28-.98H.28L.16.3H-.16ZM-.2.55H.2V.95H-.2Z' ); } );
	casa( 11, () => { cheio( 'M-.6-.95H.7V-.5H-.1V-.15H.5V.28H-.1V.95H-.6Z' ); } );
	casa( 12, () => { cheio( 'M.2-1L-.65.15H-.05L-.25 1 .65-.25H.08Z' ); } );
	casa( 13, () => { cheio( 'M-.95 0C-.5-.6.5-.6.95 0 .5.6-.5.6-.95 0Z' ); x.fillStyle = '#ff0'; x.beginPath(); x.arc( 0, 0, .28, 0, 7 ); x.fill(); } );
	casa( 14, () => { x.strokeStyle = '#f00'; traco( 'M-.45-.45C-.4-1 .5-1 .48-.45.45-.1 0-.1 0 .3', .34 ); x.beginPath(); x.arc( 0, .78, .2, 0, 7 ); x.fill(); } );
	casa( 15, () => { cheio( 'M0-1L.17-.55.08-.5V.45L.2.62 0 .95-.2.62-.08.45V-.5L-.17-.55Z' ); } );
	figuras = new THREE.CanvasTexture( cv ); figuras.colorSpace = THREE.NoColorSpace; figuras.anisotropy = 4; return figuras;

}

/** 4 tufos de poeira com volume: vermelho = densidade, verde e azul = para onde a superfície olha */
let tufos = null;
export function pintaTufos() {

	const L = LADO > 2048 ? 128 : 64, d = new Uint8Array( L * L * 16 ), h = new Float32Array( L * L ), g = Float32Array.from( { length: 1024 }, () => Math.random() * 2 - 1 );
	const ruido = ( x, y ) => { const X = Math.floor( x ), Y = Math.floor( y ), a = x - X, b = y - Y, u = a * a * ( 3 - 2 * a ), v = b * b * ( 3 - 2 * b ), G = ( i, j ) => g[ ( ( X + i & 31 ) + ( Y + j & 31 ) * 32 ) ]; return ( G( 0, 0 ) * ( 1 - u ) + G( 1, 0 ) * u ) * ( 1 - v ) + ( G( 0, 1 ) * ( 1 - u ) + G( 1, 1 ) * u ) * v; }, fbm = ( x, y ) => ruido( x, y ) * .55 + ruido( x * 2.1 + 7, y * 2.1 + 3 ) * .3 + ruido( x * 4.3 + 1, y * 4.3 + 9 ) * .15;
	const bola = ( cx, cy, cz, R ) => { for ( let y = Math.max( 0, cy - R | 0 ); y < Math.min( L, cy + R ); y ++ ) for ( let x = Math.max( 0, cx - R | 0 ); x < Math.min( L, cx + R ); x ++ ) { const q = R * R - ( x - cx ) ** 2 - ( y - cy ) ** 2; if ( q > 0 ) { const z = Math.sqrt( q ) + cz; if ( z > h[ y * L + x ] ) h[ y * L + x ] = z; } } };
	for ( let v = 0; v < 4; v ++ ) {

		h.fill( 0 ); const G = []; // bolas grandes fora de centro, bolinhas em cima delas, e um empenado para nada ficar redondo
		for ( let b = 0; b < 9; b ++ ) { const a = b * 2.4 + Math.random(), l = .10 + .23 * Math.sqrt( b / 9 ), r = ( .22 - .10 * b / 9 ) * ( .8 + Math.random() * .4 ), B = [ ( .5 + Math.cos( a ) * l ) * L, ( .5 + Math.sin( a ) * l * .85 ) * L, 0, r * L ]; G.push( B ); bola( ...B ); }
		for ( let b = 0; b < 120; b ++ ) { const B = G[ b % G.length ], a = Math.random() * VOLTA, l = Math.sqrt( Math.random() ) * 1.02; bola( B[ 0 ] + Math.cos( a ) * l * B[ 3 ], B[ 1 ] + Math.sin( a ) * l * B[ 3 ], Math.sqrt( Math.max( 0, 1 - l * l ) ) * B[ 3 ] * .92, L * ( .025 + Math.random() * .055 ) ); }
		const s = v * 11, z = .055 * 128 / L, H = ( x, y ) => { const X = x + fbm( x * z + s, y * z ) * 15 * L / 128, Y = y + fbm( x * z, y * z + s + 5 ) * 15 * L / 128; return h[ lim( Math.round( Y ), 0, L - 1 ) * L + lim( Math.round( X ), 0, L - 1 ) ]; }, w = Float32Array.from( { length: L * L }, ( _, i ) => H( i % L, i / L | 0 ) ), W = ( x, y ) => w[ lim( y, 0, L - 1 ) * L + lim( x, 0, L - 1 ) ], ox = v % 2 * L, oy = ( v >> 1 ) * L;
		for ( let y = 0; y < L; y ++ ) for ( let x = 0; x < L; x ++ ) {

			let m = 0, nx = 0, ny = 0; for ( let j = - 2; j <= 2; j ++ ) for ( let k = - 2; k <= 2; k ++ ) { const q = W( x + k, y + j ); m += q; nx -= q * k; ny -= q * j; } const n = Math.hypot( nx, ny, 62 ), i = ( ( oy + y ) * L * 2 + ox + x ) * 4, e = lim( ( .5 - Math.hypot( x / L - .5, y / L - .5 ) ) * 7 ), f = .80 + .45 * fbm( x * .11 + s, y * .11 + 2 );
			d[ i ] = lim( ( m / 25 / ( L * .24 ) ) ** .85 * f ) * e * 255; d[ i + 1 ] = ( nx / n * .5 + .5 ) * 255; d[ i + 2 ] = ( ny / n * .5 + .5 ) * 255; d[ i + 3 ] = 255;

		}

	}
	return { d, L };

}
function pegaTufos() { if ( tufos ) return tufos; const { d, L } = pintaTufos(); tufos = new THREE.DataTexture( d, L * 2, L * 2 ); tufos.magFilter = THREE.LinearFilter; tufos.minFilter = THREE.LinearMipmapLinearFilter; tufos.generateMipmaps = true; tufos.needsUpdate = true; return tufos; }

/** O desenho das que brilham: faísca, bolinha, pixel, fogo, figura e gota */
function desenhaLuz( { tipo, figura, idade, sem, cor, q } ) {

	const rgb = vec3( 0 ).toVar(), a = float( 0 ).toVar(), r = length( q ), some = smoothstep( 1, .62, idade );
	If( tipo.lessThan( .5 ), () => { // faísca: miolo branco de tão quente, ponta colorida

		const l = abs( q.y ), t = q.x.mul( .5 ).add( .5 ), fio = smoothstep( 1, 0, l.div( max( t.mul( 1.1 ), .05 ) ) ).mul( smoothstep( 1, .82, t ) );
		rgb.assign( mix( cor, vec3( cor.r.max( cor.g ).max( cor.b ) ), fio.pow( 3 ).mul( .55 ).mul( idade.oneMinus() ) ).mul( fio.mul( fio ) ).mul( idade.oneMinus().mul( .8 ).add( .2 ) ) );

	} ).ElseIf( tipo.lessThan( 1.5 ), () => {

		const m = smoothstep( 1, 0, r ); rgb.assign( cor.mul( m.pow( 2.6 ) ).mul( some ).mul( sin( idade.mul( 26 ).add( sem.mul( 40 ) ) ).mul( .22 ).add( .78 ) ) );

	} ).ElseIf( tipo.lessThan( 2.5 ), () => { // pixel: quadradinho cheio com a borda mais clara

		const l = max( abs( q.x ), abs( q.y ) ), m = smoothstep( .92, .84, l ); rgb.assign( cor.mul( smoothstep( .62, .72, l ).mul( .7 ).add( .75 ) ).mul( m ) ); a.assign( m );

	} ).ElseIf( tipo.lessThan( 3.5 ), () => { // fogo: a língua é comida por ruído enquanto sobe

		const n = mx_noise_float( vec3( q.mul( 1.5 ).add( vec2( sem.mul( 31 ), idade.mul( - 1.6 ) ) ), sem.mul( 17 ).add( idade.mul( 1.4 ) ) ) ), f = smoothstep( 1, .1, r.add( n.mul( .55 ) ) ), m = smoothstep( idade.mul( .85 ), idade.mul( .85 ).add( .30 ), f );
		rgb.assign( mix( cor.mul( vec3( .60, .22, .10 ) ), cor, f.mul( 1.2 ).sub( idade.mul( .7 ) ).clamp( 0, 1 ) ).mul( m ).mul( smoothstep( 1, .3, idade ) ) ); a.assign( m.mul( .28 ).mul( some ) );

	} ).ElseIf( tipo.lessThan( 4.5 ), () => { // figura recortada, tinta chapada

		const p = q.mul( .5 ).add( .5 ), c = vec2( figura.mod( 4 ), figura.div( 4 ).floor() ), t = texture( pegaFiguras(), vec2( p.x.add( c.x ).div( 4 ), p.y.oneMinus().add( c.y ).div( 4 ).oneMinus() ) );
		const m = smoothstep( .35, .55, t.r ).mul( some ); rgb.assign( cor.mul( mix( 1, .28, smoothstep( .3, .6, t.g ) ) ).mul( m ) ); a.assign( m );

	} ).Else( () => { // gota

		const m = smoothstep( 1, .55, length( q.mul( vec2( 1, 1 ) ) ) ); rgb.assign( cor.mul( m ).mul( smoothstep( .7, .1, length( q.sub( vec2( .2, .3 ) ) ) ).mul( 2.5 ).add( .35 ) ) ); a.assign( m.mul( .45 ).mul( some ) );

	} );
	return vec4( rgb, a );

}

/** Poeira e fumaça: pegam a luz do sol, do céu e dos próprios poderes */
function desenhaPo( { tipo, idade, sem, cor, q, giro, luz, perto } ) {

	const c = vec2( sem.mul( 97 ).mod( 2 ).floor(), sem.mul( 53 ).mod( 2 ).floor() ), t = texture( pegaTufos(), q.mul( .25 ).add( .25 ).add( c.mul( .5 ) ) );
	const n = t.yz.mul( 2 ).sub( 1 ), g = vec2( n.x.mul( giro.x ).sub( n.y.mul( giro.y ) ), n.x.mul( giro.y ).add( n.y.mul( giro.x ) ) ), N = vec3( g.x, g.y.negate(), max( float( 1 ).sub( dot( g, g ) ), .02 ).sqrt() );
	const sol = dot( N, clima.dirTela ).mul( .55 ).add( .45 ).clamp( 0, 1 ), come = smoothstep( idade.mul( .62 ).add( .06 ), idade.mul( .62 ).add( .58 ), t.x );
	const a = come.mul( smoothstep( 1, .45, idade ) ).mul( smoothstep( 0, .06, idade ) ).mul( select( tipo.lessThan( 6.5 ), .46, .62 ) ).mul( perto );
	return vec4( cor.mul( clima.sol.mul( sol ).mul( .85 ).add( clima.amb.mul( N.y.mul( .25 ).add( .85 ) ) ).add( luz.mul( .6 ) ) ).mul( a ), a );

}

export class Particulas {

	/** @param luzes uniformArray com [ posição, 0 ] e [ cor × força, 0 ] das luzes dos poderes */
	constructor( pai, n, { lit = false, luzes, ordem = 8 } = {} ) {

		this.n = n; this.prox = 0; this.fila = 0; this.vida = 0; this.ganho = 1;
		const [ P, V, D, C ] = this.memoria = Array.from( { length: 4 }, () => instancedArray( n, 'vec4' ) ); // [ lugar, idade ] [ velocidade, 1/vida ] [ tamanho, tipo, sorte, chão ] [ cor, peso ]
		const ped = this.ped = uniformArray( Array.from( { length: MAX * CAMPOS }, () => new THREE.Vector4() ), 'vec4' ), jeito = uniformArray( JEITO.map( v => new THREE.Vector4( ...v ) ), 'vec4' );
		const nb = this.nb = uniform( 0, 'int' ), dt = this.dt = uniform( 0 ), vez = this.vez = uniform( 0, 'uint' ), ima = this.ima = uniform( new THREE.Vector4() ), roda = this.roda = uniform( 0 );
		this.passo = Fn( () => {

			const i = instanceIndex, p = P.element( i ).toVar(), v = V.element( i ).toVar(), d = D.element( i ).toVar(), c = C.element( i ).toVar(), h = k => hash( i.mul( 37 ).add( vez ).add( k ) );
			p.w.addAssign( v.w.mul( dt ) );
			Loop( { start: int( 0 ), end: nb, type: 'int', condition: '<' }, ( { i: b } ) => {

				const e = b.mul( CAMPOS ), A = ped.element( e ), N = ped.element( e.add( 1 ) ), j = int( i ).sub( int( A.w ) ).add( n ).mod( n );
				If( j.lessThan( int( N.w ) ), () => {

					const G = ped.element( e.add( 2 ) ), K1 = ped.element( e.add( 3 ) ), K2 = ped.element( e.add( 4 ) ), T = ped.element( e.add( 5 ) ), O = ped.element( e.add( 6 ) ), Z = ped.element( e.add( 7 ) );
					const bola = ( a, b ) => { const z = h( a ).mul( 2 ).sub( 1 ), g = h( b ).mul( VOLTA ), s = z.mul( z ).oneMinus().max( 0 ).sqrt(); return vec3( cos( g ).mul( s ), z, sin( g ).mul( s ) ); };
					const g = h( 1 ).mul( VOLTA ), roda = vec3( cos( g ), 0, sin( g ) ), F_ = O.y; // forma: 0 bola, 1 disco, 2 aro, 3 linha
					const sai = select( F_.greaterThan( .5 ).and( F_.lessThan( 2.5 ) ), roda.mul( select( F_.lessThan( 1.5 ), h( 3 ).sqrt(), h( 3 ).mul( .12 ).add( .94 ) ) ), bola( 1, 2 ).mul( h( 3 ).pow( .34 ) ) ).mul( G.w );
					const reto = normalize( mix( N.xyz, bola( 5, 6 ), G.x ).add( vec3( 0, 1e-4, 0 ) ) ), fora = normalize( sai.add( vec3( 0, 1e-4, 0 ) ) ), rumo = normalize( mix( reto, fora, O.z ).add( vec3( 0, 1e-4, 0 ) ) ), vel = rumo.mul( mix( G.y, G.z, h( 7 ) ) );
					const vida = mix( T.x, T.y, h( 8 ) ).max( .02 ), ja = h( 12 ).mul( dt ); // cada uma nasce num pedacinho diferente do quadro
					p.assign( vec4( A.xyz.add( sai ).add( select( F_.greaterThan( 2.5 ), Z.xyz.sub( A.xyz ).mul( h( 4 ) ), vec3( 0 ) ) ).add( vel.mul( ja ) ), ja.div( vida ) ) );
					v.assign( vec4( vel, vida.reciprocal() ) ); d.assign( vec4( mix( K1.w, K2.w, h( 9 ).mul( h( 9 ) ) ), T.w, h( 10 ), O.x ) ); c.assign( vec4( mix( K1.xyz, K2.xyz, h( 11 ) ), T.z ) );

				} );

			} );
			If( v.w.greaterThan( 0 ).and( p.w.lessThan( 1 ) ), () => {

				const J = jeito.element( int( d.y.floor() ) ), x = p.xyz, s = d.z.mul( 50 );
				const vento = vec3( sin( x.y.mul( 2.3 ).add( s ).add( p.w.mul( 3 ) ) ), sin( x.z.mul( 2.1 ).add( s.mul( 1.7 ) ) ).mul( .6 ), sin( x.x.mul( 2.5 ).add( s.mul( 2.3 ) ) ) );
				v.xyz.addAssign( vento.mul( J.y ).mul( dt ).add( vec3( 0, c.w.mul( dt ).negate(), 0 ) ) );
				If( abs( ima.w ).greaterThan( .001 ), () => { const m = ima.xyz.sub( x ), l = length( m ).max( .12 ), u = m.div( l ); v.xyz.addAssign( u.add( vec3( u.z, 0, u.x.negate() ).mul( roda ) ).mul( ima.w ).mul( dt ).mul( min( l.reciprocal().mul( 2 ), 3 ) ) ); p.w.addAssign( select( l.lessThan( .22 ).and( ima.w.greaterThan( 0 ) ), 1, 0 ) ); } );
				v.xyz.mulAssign( exp( J.x.mul( dt ).negate() ) ); p.xyz.addAssign( v.xyz.mul( dt ) );
				If( p.y.lessThan( d.w.add( .012 ) ).and( v.y.lessThan( 0 ) ), () => { p.y.assign( d.w.add( .012 ) ); v.y.assign( v.y.mul( J.z ).negate() ); v.x.mulAssign( .72 ); v.z.mulAssign( .72 ); } );

			} );
			P.element( i ).assign( p ); V.element( i ).assign( v ); D.element( i ).assign( d ); C.element( i ).assign( c );

		} )().compute( n );

		// desenho: um cartão virado para a câmera por partícula, tudo numa chamada só
		const p = P.toAttribute(), v = V.toAttribute(), d = D.toAttribute(), c = C.toAttribute(), tipo = d.y.floor(), t = p.w.clamp( 0, 1 ), g = positionGeometry.xy.mul( 2 );
		const olho = normalize( cameraPosition.sub( p.xyz ) ), dx = cameraWorldMatrix.element( 0 ).xyz, dy = cameraWorldMatrix.element( 1 ).xyz, vivo = v.w.greaterThan( 0 ).and( p.w.lessThan( 1 ) );
		const m = this.material = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } );
		const ang = d.z.mul( 40 ).add( t.mul( d.z.sub( .5 ).mul( lit ? 2.2 : 11 ) ) ), ca = cos( ang ), sa = sin( ang );
		if ( lit ) {

			const tam = d.x.mul( mix( .34, 1, t.oneMinus().pow( 3 ).oneMinus() ) ), k = vec2( g.x.mul( ca ).sub( g.y.mul( sa ) ), g.x.mul( sa ).add( g.y.mul( ca ) ) ).mul( tam ), w = p.xyz.add( dx.mul( k.x ) ).add( dy.mul( k.y ) );
			m.positionNode = select( vivo, w, vec3( 0, - 99, 0 ) ); let soma = vec3( 0 );
			for ( let i = 0; i < luzes.quantas; i ++ ) { const L = luzes.no.element( i * 2 ).xyz.sub( p.xyz ), l2 = dot( L, L ).add( .25 ); soma = soma.add( luzes.no.element( i * 2 + 1 ).xyz.div( l2 ) ); }
			m.colorNode = desenhaPo( { tipo: tipo.toVarying(), idade: t.toVarying(), sem: d.z.toVarying(), cor: c.xyz.toVarying(), q: g.toVarying(), giro: vec2( ca, sa ).toVarying(), luz: soma.mul( .26 ).toVarying(), perto: smoothstep( - .15, .55, w.y.sub( d.w ).div( tam.max( .01 ) ) ).toVarying() } );

		} else {

			const J = jeito.element( int( tipo ) ), rapido = v.xyz.sub( olho.mul( dot( v.xyz, olho ) ) ), l = length( rapido ), risca = J.w.greaterThan( .001 ).and( l.greaterThan( .05 ) );
			const ex = select( risca, rapido.div( l.max( .001 ) ), dx.mul( ca ).add( dy.mul( sa ) ) ), ey = select( risca, cross( olho, ex ), dy.mul( ca ).sub( dx.mul( sa ) ) );
			const tomba = select( tipo.greaterThan( 3.5 ).and( tipo.lessThan( 4.5 ) ), cos( t.mul( 9 ).add( d.z.mul( 30 ) ) ).mul( .5 ).add( .5 ).mul( .85 ).add( .15 ), 1 );
			const cresce = select( tipo.greaterThan( 2.5 ).and( tipo.lessThan( 3.5 ) ), mix( .45, 1.25, t ), select( tipo.greaterThan( 3.5 ), smoothstep( 0, .10, t ), smoothstep( 1, .5, t ).mul( .75 ).add( .25 ) ) );
			const larg = d.x.mul( cresce ), comp = larg.add( l.mul( J.w ) );
			m.positionNode = select( vivo, p.xyz.add( ex.mul( g.x.mul( select( risca, comp, larg.mul( tomba ) ) ) ) ).add( ey.mul( g.y.mul( select( risca, larg.mul( .55 ), larg ) ) ) ), vec3( 0, - 99, 0 ) );
			m.colorNode = Fn( () => desenhaLuz( { tipo: tipo.toVarying(), figura: d.y.fract().mul( 32 ).round().toVarying(), idade: t.toVarying(), sem: d.z.toVarying(), cor: c.xyz.toVarying(), q: g.toVarying() } ) )();

		}
		const o = this.malha = new THREE.Mesh( new THREE.PlaneGeometry( 1, 1 ), m ); o.count = n; o.frustumCulled = false; o.castShadow = false; o.layers.set( CAMADA ); o.renderOrder = ordem; o.visible = false; o.name = lit ? 'po' : 'faiscas'; pai.add( o );

	}

	/**
	 * Pede partículas. pos: de onde; dir + abre (0 reto, 1 para todo lado); vel, vida e tam: [ min, max ]; cor e cor2: THREE.Color × forca;
	 * forma: 0 bola, 1 disco, 2 aro, 3 linha até `ate`; radial: 1 = sai do centro; peso: gravidade (negativo sobe)
	 */
	solta( { tipo = 'faisca', figura = 0, n = 20, pos, dir = CIMA, abre = 1, vel = [ 1, 3 ], vida = [ .3, .7 ], tam = [ .02, .05 ], cor = PRETO, cor2 = cor, forca = 1, forca2 = forca, peso = 0, chao = - 99, raio = 0, forma = 0, radial = 0, ate = ZERO }, renderer ) {

		dir ??= CIMA; cor ??= PRETO; cor2 ??= cor; n = Math.min( this.n, Math.max( 1, Math.round( n * this.ganho ) ) ); if ( this.fila >= MAX ) { if ( ! this.r ) return; this.roda1( 0 ); }
		const L = this.ped.array, e = this.fila ++ * CAMPOS, T = TIPO[ tipo ] + figura / 32;
		L[ e ].set( pos.x, pos.y, pos.z, this.prox ); L[ e + 1 ].set( dir.x, dir.y, dir.z, n ); L[ e + 2 ].set( abre, vel[ 0 ], vel[ 1 ], raio ); L[ e + 3 ].set( cor.r * forca, cor.g * forca, cor.b * forca, tam[ 0 ] ); L[ e + 4 ].set( cor2.r * forca2, cor2.g * forca2, cor2.b * forca2, tam[ 1 ] );
		L[ e + 5 ].set( vida[ 0 ], vida[ 1 ], peso, T ); L[ e + 6 ].set( chao, forma, radial, 0 ); L[ e + 7 ].set( ate.x, ate.y, ate.z, 0 );
		this.prox = ( this.prox + n ) % this.n; this.vida = Math.max( this.vida, vida[ 1 ] );

	}

	roda1( dt ) { this.nb.value = this.fila; this.dt.value = dt; this.vez.value = Math.random() * 1e9 | 0; this.r.compute( this.passo ); this.fila = 0; }

	atualiza( dt, renderer ) {

		this.r = renderer; const viva = this.vida > 0; this.malha.visible = viva; if ( ! renderer || ! viva && ! this.fila ) return;
		this.vida -= dt; dt = Math.min( dt, .1 ); if ( dt > .034 ) { this.roda1( dt / 2 ); this.roda1( dt / 2 ); } else this.roda1( dt );

	}

	descarta() { this.malha.removeFromParent(); this.malha.geometry.dispose(); this.material.dispose(); this.passo.dispose?.(); for ( const b of this.memoria ) b.dispose?.(); }

}
