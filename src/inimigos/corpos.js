// Desenho dos inimigos: um desenho por tipo de roupa (corpo e peças juntos), com os ossos de todo mundo numa textura só.
// Parte da multidão do SISTEMA e soma: roupa que acende na batida, peças, selo, partes do corpo fora do lugar e contas grudadas.
import * as THREE from 'three/webgpu';
import { Fn, attribute, uniform, instanceIndex, int, ivec2, vec3, vec4, float, textureLoad, texture, uv, varyingProperty, mix, step, smoothstep, floor, fract, hash, time, transformNormalToView, positionViewDirection, normalView, dot, select, Discard, positionGeometry, normalGeometry, cameraPosition, atan, sin } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CAMADA, RAIZ } from '../elenco/comum.js';
import { CELULAR, LADO, encolheImagem } from '../elenco/aparelho.js';
import { emagrece, META } from './leve.js';
import { folhaDePecas, veste } from './pecas.js';

const leitor = new GLTFLoader(), imagens = new THREE.TextureLoader(), TETO = 56, NO = 23, LARG = NO * 3 + 6;
const lim = ( x, a, b ) => Math.min( b, Math.max( a, x ) ), PAIS = new Array( NO ).fill( - 1 );

/** Cada roupa: corpo de partida, textura pintada, peças e jeito do corpo. engorda: centímetros para fora no pano */
export const ROUPAS = {
	anonimo: { corpo: 'm09', pecas: 'anonimo', semCabeca: true }, anonima: { corpo: 'f08', pecas: 'anonimo', semCabeca: true }, teclado: { corpo: 'm01', pecas: 'teclado' }, fake: { corpo: 'm07', pecas: 'fake' }, invejoso: { corpo: 'f12', pecas: 'invejoso' }, caloteiro: { corpo: 'm30', pecas: 'caloteiro', engorda: 1.6 },
	troll: { corpo: 'm13', pecas: 'troll', engorda: 1 }, toxico: { corpo: 'f01', pecas: 'toxico', engorda: 1.8 }, hacker: { corpo: 'm09', pecas: 'hacker', engorda: 1.2 }, cancelador: { corpo: 'm07', pecas: 'cancelador' }, supremo: { corpo: 'm13', pecas: 'supremo', engorda: 1.4 },
	print: { corpo: 'm07', pecas: 'print', semCabeca: true, engorda: 1, chefe: true }, flood: { corpo: 'm09', pecas: 'flood', engorda: 1.5, chefe: true }, multiconta: { corpo: 'm09', pecas: 'multiconta', engorda: 3, chefe: true }, geral: { corpo: 'm30', pecas: 'geral', engorda: 2.6, chefe: true }
};

/** Movimentos guardados em giros no mundo: servem para qualquer altura de corpo */
class Movimentos {

	constructor( buf ) { const n = new DataView( buf ).getUint32( 0, true ), c = this.cab = JSON.parse( new TextDecoder().decode( new Uint8Array( buf, 4, n ) ) ), a = buf.slice( 4 + n ); this.clipes = {}; for ( const [ k, x ] of Object.entries( c.clipes ) ) this.clipes[ k ] = { nome: k, q: x.q, dur: ( x.q - 1 ) / 30, giro: new Int16Array( a, x.g, x.q * ( NO - 1 ) * 4 ), bacia: new Float32Array( a, x.b, x.q * 3 ), arma: x.arma, bate: x.bate, fim: x.fim ?? ( x.q - 1 ) / 30, vel: x.vel ?? 0 }; }

}

export class Corpos {

	/** cena, luz (força das luzes na hora do dia), roupas que já nascem prontas */
	static async cria( cena, { luz = 4, aviso, roupas = Object.keys( ROUPAS ).filter( k => ! ROUPAS[ k ].chefe ) } = {} ) {

		const eu = new Corpos( cena, luz ); let n = 0; const T = roupas.length + 1, conta = p => p.then( x => ( aviso?.( ++ n / T ), x ) );
		const m = conta( fetch( `${RAIZ}assets/jogo/haters/movimentos.bin` ).then( r => { if ( ! r.ok ) throw new Error( 'movimentos: ' + r.status ); return r.arrayBuffer(); } ) ); eu.usa( new Movimentos( await m ) ); eu.folha = await folhaDePecas(); await Promise.all( roupas.map( r => conta( eu.prepara( r ) ) ) ); return eu;

	}

	constructor( cena, luz ) { this.cena = cena; this.vivos = []; this.malhas = {}; this.espera = {}; this.arquivos = {}; this.dados = new Float32Array( LARG * TETO * 4 ); this.tex = new THREE.DataTexture( this.dados, LARG, TETO, THREE.RGBAFormat, THREE.FloatType ); this.tex.needsUpdate = true; this.luz = uniform( luz ); this.batida = uniform( 0 ); }

	usa( mov ) {

		this.mov = mov; const O = mov.cab.ossos, pai = n => ( { pelvis: 'Root', spine_01: 'pelvis', spine_02: 'spine_01', spine_03: 'spine_02', neck_01: 'spine_03', head: 'neck_01' }[ n ] ?? ( l => ( { clavicle: 'spine_03', upperarm: 'clavicle_' + l, lowerarm: 'upperarm_' + l, hand: 'lowerarm_' + l, thigh: 'pelvis', calf: 'thigh_' + l, foot: 'calf_' + l, ball: 'foot_' + l } )[ n.slice( 0, - 2 ) ] )( n.slice( - 1 ) ) );
		this.I = Object.fromEntries( O.map( ( n, i ) => [ n, i ] ) ); for ( let i = 1; i < NO; i ++ ) PAIS[ i ] = this.I[ pai( O[ i ] ) ];

	}

	/** Baixa e monta uma roupa. Pode chamar mais de uma vez */
	prepara( nome ) {

		return this.espera[ nome ] ??= ( async () => {

			const R = ROUPAS[ nome ], [ g, map ] = await Promise.all( [ this.arquivos[ R.corpo ] ??= leitor.loadAsync( `${RAIZ}assets/jogo/haters/${R.corpo}.glb` ), imagens.loadAsync( `${RAIZ}assets/inimigos/${nome}.webp` ) ] ), m = g.scene.children[ 0 ], H = m.userData.pos;
			if ( CELULAR ) map.image = await encolheImagem( map.image, R.chefe ? Math.min( 768, LADO ) : Math.max( 384, LADO / 2 ) ); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = CELULAR ? 2 : 4; const geo = await emagrece( veste( m.geometry, H, R.pecas, { semCabeca: R.semCabeca, semSelo: R.chefe } ), CELULAR ? META[ R.chefe ? 'chefe' : 'hater' ] : Infinity ), base = uniform( 0, 'int' ), mat = this.material( map, base, H[ this.I.head ], ( R.engorda ?? 0 ) / 100 ), o = new THREE.Mesh( geo, mat ); mat.name = 'inimigo_' + nome;
			o.name = 'inimigos_' + nome; o.layers.set( CAMADA ); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.count = 0; o.visible = false; if ( geo.sombra ) { const { nitido, sombra } = geo; o.onBeforeShadow = () => geo.setDrawRange( nitido, sombra ); o.onAfterShadow = () => geo.setDrawRange( 0, nitido ); } this.cena.add( o ); const P = new Float32Array( NO * 3 ); H.forEach( ( v, i ) => P.set( v, i * 3 ) ); const d = ( a, b ) => Math.hypot( ...[ 0, 1, 2 ].map( c => H[ this.I[ a ] ][ c ] - H[ this.I[ b ] ][ c ] ) );
			return this.malhas[ nome ] = { malha: o, base, P, perna: d( 'thigh_l', 'calf_l' ) + d( 'calf_l', 'foot_l' ), altura: m.userData.altura };

		} )().catch( e => { delete this.espera[ nome ]; delete this.arquivos[ ROUPAS[ nome ].corpo ]; throw e; } );

	}

	/** Pele, roupa acesa, peças, falha de pixel, olhos e a queda em blocos */
	material( map, base, cabeca, engorda ) {

		const T = this.tex, F = this.folha, m = new THREE.MeshStandardNodeMaterial( { side: THREE.DoubleSide } ), linha = int( instanceIndex ).add( base ), le = c => textureLoad( T, ivec2( int( c ), linha ), int( 0 ) ), ini = NO * 3;
		const lugar = le( ini ), modo = le( ini + 1 ), corOlho = le( ini + 2 ), mais = le( ini + 3 ), corAviso = le( ini + 4 ), pecas = le( ini + 5 ); // xyz, rumo | escala, falha, fim, piscada | cor, olho | semente, sem sombra, tom, velocidade | cor do aviso, força | carga, selo, solto, contas
		const J = attribute( '_ossos', 'uvec4' ), W = attribute( '_pesos', 'vec4' ), M = attribute( '_marca', 'vec4' ), Q = attribute( '_mat', 'vec4' ), q0 = uniform( new THREE.Vector3( ...cabeca ) );
		const vN = varyingProperty( 'vec3', 'vNormalHater' ), vP = varyingProperty( 'vec4', 'vCorpoHater' ), vA = varyingProperty( 'vec4', 'vModoHater' ), vO = varyingProperty( 'vec4', 'vOlhoHater' ), vS = varyingProperty( 'vec4', 'vMaisHater' ), vV = varyingProperty( 'vec4', 'vAvisoHater' ), vM = varyingProperty( 'vec4', 'vMatHater' );
		const pele = sombra => Fn( () => {

			const p = vec4( positionGeometry.add( normalGeometry.mul( M.y.mul( engorda ).mul( M.z.oneMinus() ) ) ), 1 ), n = normalGeometry, sp = vec3( 0 ).toVar(), sn = vec3( 0 ).toVar(), grupo = M.w.mul( 255 ).round().toVar(), osso = int( J.x ).toVar();
			for ( const c of [ 'x', 'y', 'z', 'w' ] ) { const o = int( J[ c ] ).mul( 3 ), a = le( o ).toVar(), b = le( o.add( 1 ) ).toVar(), d = le( o.add( 2 ) ).toVar(), w = W[ c ]; sp.addAssign( vec3( dot( a, p ), dot( b, p ), dot( d, p ) ).mul( w ) ); sn.addAssign( vec3( dot( a.xyz, n ), dot( b.xyz, n ), dot( d.xyz, n ) ).mul( w ) ); }
			// capa e pontas de pano: vento e corrida
			const solta = step( .9, Q.w ).mul( W.y ); sp.z.subAssign( solta.mul( sin( time.mul( 5.2 ).add( positionGeometry.x.mul( 9 ) ).add( positionGeometry.y.mul( 6 ) ).add( mais.x.mul( 30 ) ) ).mul( .035 ).add( .03 ).add( mais.w.mul( .075 ) ) ) ); sp.y.addAssign( solta.mul( mais.w ).mul( .035 ) );
			// pedaços fora do lugar: cabeça, um antebraço, o outro antebraço e uma canela pulam para o lado
			const g1 = osso.equal( 5 ).or( osso.equal( 6 ) ), g2 = osso.equal( 9 ).or( osso.equal( 10 ) ), g3 = osso.equal( 17 ).or( osso.equal( 18 ) ), g4 = osso.equal( 20 ).or( osso.equal( 21 ) ).or( osso.equal( 22 ) ), parte = select( g1, float( 1 ), select( g2, float( 2 ), select( g3, float( 3 ), select( g4, float( 4 ), float( 0 ) ) ) ) ).toVar(), tq = floor( time.mul( 1.6 ).add( mais.x.mul( 9 ) ).add( parte.mul( .37 ) ) ), hq = parte.mul( 13.7 ).add( tq.mul( 3.1 ) ).add( mais.x.mul( 50 ) ), longe = step( .5, parte ).mul( step( .38, hash( hq ) ) ).mul( step( .01, pecas.z ) ).toVar();
			sp.addAssign( vec3( hash( hq.add( 1.3 ) ).sub( .5 ).mul( .42 ), hash( hq.add( 2.9 ) ).sub( .35 ).mul( .26 ), hash( hq.add( 5.1 ) ).sub( .5 ).mul( .30 ) ).mul( longe ).mul( pecas.z ) );
			// falha: fatias do corpo pulam para o lado por um instante
			const q = floor( time.mul( 14 ).add( mais.x.mul( 31 ) ) ), fatia = floor( positionGeometry.y.mul( 11 ).add( q.mul( .37 ) ) ), h = hash( fatia.add( q.mul( 17.3 ) ).add( mais.x.mul( 97 ) ) ), pula = step( float( 1 ).sub( modo.y.mul( .16 ) ), h ).mul( hash( fatia.add( 3.7 ) ).sub( .5 ) ).mul( .22 );
			sp.x.addAssign( pula ); sp.y.addAssign( modo.z.mul( modo.z ).mul( hash( floor( positionGeometry.mul( 9 ).dot( vec3( 1, 57, 113 ) ) ) ).mul( .9 ) ) );
			const tem = select( grupo.lessThan( .5 ), float( 1 ), select( grupo.lessThan( 1.5 ), pecas.x, select( grupo.lessThan( 2.5 ), pecas.y, select( grupo.lessThan( 9 ), float( 1 ), step( grupo.sub( 9.5 ), pecas.w ) ) ) ) );
			sp.mulAssign( modo.x ); const c = lugar.w.cos(), s = lugar.w.sin(), g = v => vec3( v.x.mul( c ).add( v.z.mul( s ) ), v.y, v.z.mul( c ).sub( v.x.mul( s ) ) ), fim = g( sp ).add( lugar.xyz ).toVar(), nor = g( sn ).toVar();
			// a bolacha do Anônimo olha sempre para quem joga
			const hb = int( 6 * 3 ), qa = vec4( q0, 1 ), cen = g( vec3( dot( le( hb ), qa ), dot( le( hb.add( 1 ) ), qa ), dot( le( hb.add( 2 ) ), qa ) ).mul( modo.x ) ).add( lugar.xyz ), an = atan( cameraPosition.x.sub( cen.x ), cameraPosition.z.sub( cen.z ) ), ca = an.cos(), sa = an.sin(), gira = v => vec3( v.x.mul( ca ).add( v.z.mul( sa ) ), v.y, v.z.mul( ca ).sub( v.x.mul( sa ) ) ), vira = step( 2.5, grupo ).mul( step( grupo, 3.5 ) );
			fim.assign( mix( fim, cen.add( gira( positionGeometry.sub( q0 ).mul( modo.x ) ) ).add( vec3( pula, 0, 0 ) ), vira ) ); nor.assign( mix( nor, gira( n ), vira ) ); fim.assign( mix( lugar.xyz.add( vec3( 0, - 60, 0 ) ), fim, step( .5, tem ) ) );
			vN.assign( nor ); vP.assign( vec4( positionGeometry, longe ) ); vA.assign( modo ); vO.assign( corOlho ); vS.assign( vec4( mais.xyz, pecas.x ) ); vV.assign( corAviso ); vM.assign( Q );
			return sombra ? mix( fim, vec3( 0, - 60, 0 ), step( .5, mais.y ) ) : fim;

		} )();
		m.positionNode = pele( false ); m.castShadowPositionNode = pele( true ); m.normalNode = transformNormalToView( vN ).normalize();
		const cel = floor( vP.xyz.mul( 13 ) ), t = floor( time.mul( 7 ).add( vS.x.mul( 13 ) ) ), h = hash( cel.dot( vec3( 1, 57, 113 ) ).add( t.mul( 7.1 ) ).add( vS.x.mul( 41 ) ) ), falha = step( float( 1 ).sub( vA.y.mul( mix( float( .060 ), float( .022 ), M.z ) ) ), h ), nasce = hash( cel.dot( vec3( 1, 57, 113 ) ).add( 5.3 ) );
		const u = uv(), uf = CELULAR ? u : mix( u, floor( u.mul( 96 ) ).add( .5 ).div( 96 ), falha ), peca = M.z, cc = texture( map, uf ), cp = texture( F, u ), olho = smoothstep( .35, .8, M.x ).mul( peca.oneMinus() ), borda = dot( normalView, positionViewDirection ).abs().oneMinus().pow( 2.2 ), nivel = step( .4, vM.w ).mul( step( vM.w, .6 ) );
		const cor = mix( cc.rgb, cp.rgb, peca ), solto = vP.w;
		m.colorNode = Fn( () => { Discard( cc.a.lessThan( .45 ).and( peca.lessThan( .5 ) ).or( nasce.lessThan( vA.z ) ).or( solto.greaterThan( .02 ).and( solto.lessThan( .98 ) ) ) ); const lum = dot( cor, vec3( .3, .6, .1 ) ), tom = hash( vS.x.mul( 7 ) ).mul( .22 ).add( .89 ), c = mix( cor, vec3( lum ), mix( float( .34 ), float( .04 ), M.y.max( peca ) ) ).mul( mix( float( 1 ), tom, M.y ) ); return vec4( mix( mix( c, vO.rgb.mul( .5 ), nivel ), vec3( .02 ), olho ).mul( vS.z ), 1 ); } )();
		m.roughnessNode = vM.x.mul( mix( float( 1 ), dot( cor, vec3( .35, .5, .15 ) ).mul( .5 ).add( .72 ), peca ) ).clamp( .06, 1 ); m.metalnessNode = vM.y;
		const pontinhos = CELULAR ? float( .56 ) : step( .25, fract( u.x.mul( 260 ) ) ).mul( step( .25, fract( u.y.mul( 260 ) ) ) ), queima = smoothstep( .10, 0, nasce.sub( vA.z ) ).mul( step( .001, vA.z ) ), pulsa = this.batida.mul( .75 ).add( .55 ), aceso = cc.a.oneMinus().div( .42 ).clamp().mul( M.y ).mul( peca.oneMinus() );
		m.emissiveNode = vO.rgb.mul( olho.mul( vO.w ).add( falha.mul( pontinhos ).mul( .22 ) ).add( queima.mul( 1.2 ) ).add( borda.mul( .10 ) ) ).add( cc.rgb.mul( aceso ).mul( pulsa ).mul( .85 ) ).add( mix( cp.rgb, vO.rgb, nivel ).mul( peca ).mul( vM.z ).mul( pulsa.mul( .6 ).add( .45 ) ) ).add( vec3( vA.w ).mul( borda.mul( .35 ).add( .09 ) ) ).add( vV.rgb.mul( vV.w ).mul( borda.mul( .75 ).add( .05 ) ) ).mul( this.luz );
		return m;

	}

	nasce( opc ) { const h = new Boneco( this, opc ); this.vivos.push( h ); return h; }
	some( h ) { const i = this.vivos.indexOf( h ); if ( i >= 0 ) this.vivos.splice( i, 1 ); }

	/** Junta os ossos de todos na textura. Uma vez por quadro, depois de cada um ter andado */
	atualiza( golpe = 0 ) {

		this.batida.value = golpe; let l = 0; for ( const nome in this.malhas ) { const C = this.malhas[ nome ]; C.base.value = l; let n = 0; for ( const h of this.vivos ) if ( h.roupa === nome && h.visivel && l < TETO ) { h.escreve( this.dados, l * LARG * 4 ); l ++; n ++; } C.malha.count = n; C.malha.visible = n > 0; } if ( l ) this.tex.needsUpdate = true;

	}

	descarta() { for ( const C of Object.values( this.malhas ) ) { C.malha.removeFromParent(); C.malha.geometry.dispose(); C.malha.material.dispose(); } this.tex.dispose(); }

}

// ───────────── um boneco: movimento, mistura e posição dos ossos

const q1 = new Float32Array( 4 ), VOLTA = /^(parado|fala|andar|zumbi|danca|guarda|correr|disparar|noar|defesa)$/;
function amostra( c, t, i, o, sai ) { const f = lim( t * 30, 0, c.q - 1 ), a = Math.min( c.q - 1, f | 0 ), b = Math.min( c.q - 1, a + 1 ), k = f - a, A = ( a * ( NO - 1 ) + i - 1 ) * 4, B = ( b * ( NO - 1 ) + i - 1 ) * 4, g = c.giro; for ( let j = 0; j < 4; j ++ ) sai[ o + j ] = ( g[ A + j ] * ( 1 - k ) + g[ B + j ] * k ) / 32767; }

export class Boneco {

	constructor( M, { roupa = 'anonimo', escala = 1, cor = [ .6, .6, .6 ], semente = Math.random(), carga = 1, selo = 0, solto = 0, contas = 0 } = {} ) {

		this.M = M; this.roupa = roupa; const C = this.C = M.malhas[ roupa ]; if ( ! C ) throw new Error( 'roupa que não foi preparada: ' + roupa ); this.altura = C.altura * escala; this.escala = escala; this.pos = new THREE.Vector3(); this.rumo = 0; this.visivel = true;
		this.cor = cor; this.olho = .9; this.falha = .8; this.fim = 0; this.clarao = 0; this.aviso = 0; this.corAviso = [ 1.2, .16, .06 ]; this.semSombra = 0; this.tom = 1; this.semente = semente; this.vento = 0; this.carga = carga; this.selo = selo; this.solto = solto; this.contas = contas;
		this.D = new Float32Array( NO * 4 ); this.P = new Float32Array( NO * 3 ); this.R = new Float32Array( NO * 12 ); this.antes = null; this.torce = null; this.toca( 'parado', { mistura: 0, t: semente * 2 } ); this.passo( 0, 0 );

	}

	/** Começa um movimento. Em golpe: ini e bate em batidas da música, para acertar em cima dela */
	toca( nome, { mistura = .14, vel = 1, volta = null, ini = null, bate = null, t = 0 } = {} ) {

		const c = this.M.mov.clipes[ nome ]; if ( ! c ) return; const L = VOLTA.test( nome ), a = this.atual; if ( a && a.c === c && L && bate === null ) { a.vel = vel; return a; }
		if ( a ) this.antes = a; this.mis = mistura > 0 && a ? { t: 0, d: mistura } : null; if ( ! this.mis ) this.antes = null; return this.atual = { c, t, vel, volta: volta ?? L, ini, bate, feito: false };

	}
	get acabou() { const a = this.atual; return ! a.volta && a.t >= a.c.fim; }
	/** o golpe marcado muda de batida (tempo parado, esquiva perfeita) */
	adia( n ) { const a = this.atual; if ( a.bate !== null && ! a.feito ) { a.bate += n; a.ini += n; } }

	avanca( a, dt, bat, spb ) {

		const c = a.c; if ( a.bate !== null && ! a.feito && c.bate !== undefined ) { // antes de acertar, quem manda é a batida

			const B = c.bate, A = c.arma ?? B * .4, s = B - A, T = ( a.bate - a.ini ) * spb, r = ( a.bate - bat ) * spb; if ( r <= 0 ) { a.feito = true; a.t = B; } else if ( T <= s ) a.t = B * ( 1 - r / T ); else if ( r <= s ) a.t = B - r; else { const u = 1 - ( r - s ) / ( T - s ); a.t = A * ( 1 - ( 1 - u ) * ( 1 - u ) ); } return;

		}
		a.t += dt * a.vel; if ( a.volta && a.t > c.dur ) a.t %= c.dur || 1;

	}

	passo( dt, bat, spb = .47 ) {

		const a = this.atual; this.avanca( a, dt, bat, spb ); let k = 1; if ( this.mis ) { this.mis.t += dt; k = lim( this.mis.t / this.mis.d, 0, 1 ); k = k * k * ( 3 - 2 * k ); if ( k >= 1 ) { this.mis = null; this.antes = null; } else this.avanca( this.antes, dt * .5, bat, spb ); }
		const D = this.D, P = this.P, R = this.R, H = this.C.P, b = this.antes; for ( let i = 1; i < NO; i ++ ) {

			const o = i * 4; amostra( a.c, a.t, i, o, D ); if ( b ) { amostra( b.c, b.t, i, 0, q1 ); const s = D[ o ] * q1[ 0 ] + D[ o + 1 ] * q1[ 1 ] + D[ o + 2 ] * q1[ 2 ] + D[ o + 3 ] * q1[ 3 ] < 0 ? - 1 : 1; for ( let j = 0; j < 4; j ++ ) D[ o + j ] = D[ o + j ] * k + q1[ j ] * s * ( 1 - k ); }
			const n = 1 / ( Math.hypot( D[ o ], D[ o + 1 ], D[ o + 2 ], D[ o + 3 ] ) || 1 ); for ( let j = 0; j < 4; j ++ ) D[ o + j ] *= n;

		}
		D[ 3 ] = 1; this.torce?.( D, this ); const e = this.C.perna, bac = ( c, t, j ) => { const f = lim( t * 30, 0, c.q - 1 ), x = Math.min( c.q - 1, f | 0 ), y = Math.min( c.q - 1, x + 1 ), z = f - x; return ( c.bacia[ x * 3 + j ] * ( 1 - z ) + c.bacia[ y * 3 + j ] * z ) * e; };
		for ( let i = 0; i < NO; i ++ ) {

			const o = i * 4, x = D[ o ], y = D[ o + 1 ], z = D[ o + 2 ], w = D[ o + 3 ], r = i * 12; const m0 = 1 - 2 * ( y * y + z * z ), m1 = 2 * ( x * y - z * w ), m2 = 2 * ( x * z + y * w ), m3 = 2 * ( x * y + z * w ), m4 = 1 - 2 * ( x * x + z * z ), m5 = 2 * ( y * z - x * w ), m6 = 2 * ( x * z - y * w ), m7 = 2 * ( y * z + x * w ), m8 = 1 - 2 * ( x * x + y * y );
			const p = PAIS[ i ], hx = H[ i * 3 ], hy = H[ i * 3 + 1 ], hz = H[ i * 3 + 2 ]; if ( i === 1 ) { for ( let j = 0; j < 3; j ++ ) { const v = bac( a.c, a.t, j ); P[ 3 + j ] = b ? v * k + bac( b.c, b.t, j ) * ( 1 - k ) : v; } } else if ( p >= 0 ) { const q = p * 12, dx = hx - H[ p * 3 ], dy = hy - H[ p * 3 + 1 ], dz = hz - H[ p * 3 + 2 ]; P[ i * 3 ] = P[ p * 3 ] + R[ q ] * dx + R[ q + 1 ] * dy + R[ q + 2 ] * dz; P[ i * 3 + 1 ] = P[ p * 3 + 1 ] + R[ q + 4 ] * dx + R[ q + 5 ] * dy + R[ q + 6 ] * dz; P[ i * 3 + 2 ] = P[ p * 3 + 2 ] + R[ q + 8 ] * dx + R[ q + 9 ] * dy + R[ q + 10 ] * dz; }
			const px = P[ i * 3 ], py = P[ i * 3 + 1 ], pz = P[ i * 3 + 2 ]; R[ r ] = m0; R[ r + 1 ] = m1; R[ r + 2 ] = m2; R[ r + 3 ] = px - ( m0 * hx + m1 * hy + m2 * hz ); R[ r + 4 ] = m3; R[ r + 5 ] = m4; R[ r + 6 ] = m5; R[ r + 7 ] = py - ( m3 * hx + m4 * hy + m5 * hz ); R[ r + 8 ] = m6; R[ r + 9 ] = m7; R[ r + 10 ] = m8; R[ r + 11 ] = pz - ( m6 * hx + m7 * hy + m8 * hz );

		}

	}

	escreve( d, o ) {

		d.set( this.R, o ); const i = o + NO * 12, p = this.pos; d[ i ] = p.x; d[ i + 1 ] = p.y; d[ i + 2 ] = p.z; d[ i + 3 ] = this.rumo; d[ i + 4 ] = this.escala; d[ i + 5 ] = this.falha; d[ i + 6 ] = this.fim; d[ i + 7 ] = this.clarao;
		d.set( this.cor, i + 8 ); d[ i + 11 ] = this.olho; d[ i + 12 ] = this.semente; d[ i + 13 ] = this.semSombra; d[ i + 14 ] = this.tom; d[ i + 15 ] = this.vento; d.set( this.corAviso, i + 16 ); d[ i + 19 ] = this.aviso; d[ i + 20 ] = this.carga; d[ i + 21 ] = this.selo; d[ i + 22 ] = this.solto; d[ i + 23 ] = this.contas;

	}

	/** posição de um osso no mundo */
	osso( nome, v ) { const i = ( this.M.I[ nome ] ?? 4 ) * 3, P = this.P, e = this.escala, c = Math.cos( this.rumo ), s = Math.sin( this.rumo ), x = P[ i ] * e, z = P[ i + 2 ] * e; return v.set( this.pos.x + x * c + z * s, this.pos.y + P[ i + 1 ] * e, this.pos.z + z * c - x * s ); }
	/** um ponto preso no osso (em metros, no corpo em repouso, a partir do osso) */
	ponto( nome, x, y, z, v ) { const i = this.M.I[ nome ], r = i * 12, R = this.R, P = this.P, a = P[ i * 3 ] + R[ r ] * x + R[ r + 1 ] * y + R[ r + 2 ] * z, b = P[ i * 3 + 1 ] + R[ r + 4 ] * x + R[ r + 5 ] * y + R[ r + 6 ] * z, d = P[ i * 3 + 2 ] + R[ r + 8 ] * x + R[ r + 9 ] * y + R[ r + 10 ] * z, e = this.escala, c = Math.cos( this.rumo ), s = Math.sin( this.rumo ); return v.set( this.pos.x + ( a * c + d * s ) * e, this.pos.y + b * e, this.pos.z + ( d * c - a * s ) * e ); }

}
