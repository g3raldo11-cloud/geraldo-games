// A multidão de haters: gente comum com falha de pixel. Um desenho por corpo, todos com os mesmos movimentos,
// e os ossos de todo mundo numa textura só. Vinte na tela custam menos que um personagem.
import * as THREE from 'three/webgpu';
import { Fn, attribute, uniform, instanceIndex, int, ivec2, vec2, vec3, vec4, float, textureLoad, texture, uv, varying, varyingProperty, mix, step, smoothstep, floor, fract, hash, time, transformNormalToView, positionViewDirection, normalView, dot, If, Discard, positionGeometry, normalGeometry } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CAMADA, RAIZ } from '../elenco/comum.js';

const leitor = new GLTFLoader(), CORPOS = [ 'm01', 'm07', 'm09', 'm13', 'f01', 'f08', 'f12', 'm30' ], TETO = 40, NO = 22, LARG = NO * 3 + 6; // 22 ossos de 3 pontos + 6 pontos de dados
const lim = ( x, a, b ) => Math.min( b, Math.max( a, x ) );

/** Movimentos guardados em giros no mundo: servem para qualquer altura de corpo */
class Movimentos {

	constructor( buf ) {

		const n = new DataView( buf ).getUint32( 0, true ), c = this.cab = JSON.parse( new TextDecoder().decode( new Uint8Array( buf, 4, n ) ) ), o = 4 + n; this.clipes = {};
		const a = buf.slice( o ); for ( const [ k, x ] of Object.entries( c.clipes ) ) this.clipes[ k ] = { nome: k, q: x.q, dur: ( x.q - 1 ) / 30, giro: new Int16Array( a, x.g, x.q * ( NO - 1 ) * 4 ), bacia: new Float32Array( a, x.b, x.q * 3 ), arma: x.arma, bate: x.bate, fim: x.fim ?? ( x.q - 1 ) / 30, vel: ( x.vel ?? 0 ) };

	}

}

const PAIS = [ - 1, 0, 1, 2, 3, 4, 5, 4, 7, 8, 9, 1, 11, 12, 13, 4, 15, 16, 17, 1, 19, 20 ]; // Root pelvis spine1-3 neck head | clav uparm loarm hand thigh calf foot ball (l) | (r)... conferido na carga

export class Multidao {

	static async cria( cena, aviso ) {

		let n = 0; const conta = p => p.then( x => ( aviso?.( ++ n / ( CORPOS.length + 1 ) ), x ) );
		const [ m, ...g ] = await Promise.all( [ conta( fetch( `${RAIZ}assets/jogo/haters/movimentos.bin` ).then( r => { if ( ! r.ok ) throw new Error( 'movimentos: ' + r.status ); return r.arrayBuffer(); } ) ), ...CORPOS.map( c => conta( leitor.loadAsync( `${RAIZ}assets/jogo/haters/${c}.glb` ) ) ) ] );
		return new Multidao( cena, new Movimentos( m ), g );

	}

	constructor( cena, mov, arquivos ) {

		this.mov = mov; this.vivos = []; this.dados = new Float32Array( LARG * TETO * 4 ); this.tex = new THREE.DataTexture( this.dados, LARG, TETO, THREE.RGBAFormat, THREE.FloatType ); this.tex.needsUpdate = true;
		const O = mov.cab.ossos, pai = n => ( { pelvis: 'Root', spine_01: 'pelvis', spine_02: 'spine_01', spine_03: 'spine_02', neck_01: 'spine_03', head: 'neck_01' }[ n ] ?? ( l => ( { clavicle: 'spine_03', upperarm: 'clavicle_' + l, lowerarm: 'upperarm_' + l, hand: 'lowerarm_' + l, thigh: 'pelvis', calf: 'thigh_' + l, foot: 'calf_' + l, ball: 'foot_' + l } )[ n.slice( 0, - 2 ) ] )( n.slice( - 1 ) ) ); this.I = Object.fromEntries( O.map( ( n, i ) => [ n, i ] ) );
		for ( let i = 1; i < NO; i ++ ) PAIS[ i ] = this.I[ pai( O[ i ] ) ];
		this.corpos = arquivos.map( ( g, k ) => {

			const m = g.scene.children[ 0 ], H = m.userData.pos, geo = m.geometry, map = m.material.map; map.anisotropy = 4; const base = uniform( 0, 'int' ), mat = this.material( map, base ), o = new THREE.Mesh( geo, mat ); m.material.dispose();
			o.name = 'haters_' + k; o.layers.set( CAMADA ); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.count = 0; o.visible = false; cena.add( o );
			const P = new Float32Array( NO * 3 ); H.forEach( ( v, i ) => P.set( v, i * 3 ) ); const d = ( a, b ) => Math.hypot( ...[ 0, 1, 2 ].map( c => H[ this.I[ a ] ][ c ] - H[ this.I[ b ] ][ c ] ) );
			return { malha: o, base, P, perna: d( 'thigh_l', 'calf_l' ) + d( 'calf_l', 'foot_l' ), altura: m.userData.altura };

		} );

	}

	/** Pele, roupa, falha de pixel, olhos acesos e a queda em blocos */
	material( map, base ) {

		const T = this.tex, m = new THREE.MeshStandardNodeMaterial( { roughness: .82, metalness: 0, side: THREE.DoubleSide } ), linha = int( instanceIndex ).add( base ), le = c => textureLoad( T, ivec2( int( c ), linha ), int( 0 ) );
		const ini = NO * 3, lugar = le( ini ), modo = le( ini + 1 ), corOlho = le( ini + 2 ), mais = le( ini + 3 ), corAviso = le( ini + 4 ); // lugar: xyz, rumo | modo: escala, falha, fim, piscada | cor dos olhos, força | semente, sem sombra, tom, vulto | cor do aviso, força
		const J = attribute( '_ossos', 'uvec4' ), W = attribute( '_pesos', 'vec4' ), M = attribute( '_marca', 'vec4' );
		const vN = varyingProperty( 'vec3', 'vNormalHater' ), vP = varyingProperty( 'vec3', 'vCorpoHater' ), vA = varyingProperty( 'vec4', 'vModoHater' ), vO = varyingProperty( 'vec4', 'vOlhoHater' ), vS = varyingProperty( 'vec4', 'vMaisHater' ), vV = varyingProperty( 'vec4', 'vAvisoHater' );
		const pele = Fn( ( [ sombra ] ) => {

			const p = vec4( positionGeometry, 1 ), n = normalGeometry, sp = vec3( 0 ).toVar(), sn = vec3( 0 ).toVar();
			for ( const c of [ 'x', 'y', 'z', 'w' ] ) { const o = int( J[ c ] ).mul( 3 ), a = le( o ).toVar(), b = le( o.add( 1 ) ).toVar(), d = le( o.add( 2 ) ).toVar(), w = W[ c ]; sp.addAssign( vec3( dot( a, p ), dot( b, p ), dot( d, p ) ).mul( w ) ); sn.addAssign( vec3( dot( a.xyz, n ), dot( b.xyz, n ), dot( d.xyz, n ) ).mul( w ) ); }
			// falha: fatias do corpo pulam para o lado por um instante
			const q = floor( time.mul( 14 ).add( mais.x.mul( 31 ) ) ), fatia = floor( positionGeometry.y.mul( 11 ).add( q.mul( .37 ) ) ), h = hash( fatia.add( q.mul( 17.3 ) ).add( mais.x.mul( 97 ) ) ), pula = step( float( 1 ).sub( modo.y.mul( .16 ) ), h ).mul( hash( fatia.add( 3.7 ) ).sub( .5 ) ).mul( .22 );
			sp.x.addAssign( pula ); sp.y.addAssign( modo.z.mul( modo.z ).mul( hash( floor( positionGeometry.mul( 9 ).dot( vec3( 1, 57, 113 ) ) ) ).mul( .9 ) ) );
			sp.mulAssign( modo.x ); const c = lugar.w.cos(), s = lugar.w.sin(), g = v => vec3( v.x.mul( c ).add( v.z.mul( s ) ), v.y, v.z.mul( c ).sub( v.x.mul( s ) ) );
			vN.assign( g( sn ) ); vP.assign( positionGeometry ); vA.assign( modo ); vO.assign( corOlho ); vS.assign( mais ); vV.assign( corAviso );
			const fim = g( sp ).add( lugar.xyz ); return sombra ? mix( fim, vec3( 0, - 50, 0 ), step( .5, mais.y ) ) : fim;

		} );
		m.positionNode = pele( false ); m.castShadowPositionNode = pele( true ); m.normalNode = transformNormalToView( vN ).normalize();
		// blocos do corpo: alguns ficam acesos e quadriculados
		const cel = floor( vP.mul( 13 ) ), t = floor( time.mul( 7 ).add( vS.x.mul( 13 ) ) ), h = hash( cel.dot( vec3( 1, 57, 113 ) ).add( t.mul( 7.1 ) ).add( vS.x.mul( 41 ) ) ), falha = step( float( 1 ).sub( vA.y.mul( .11 ) ), h ), nasce = hash( cel.dot( vec3( 1, 57, 113 ) ).add( 5.3 ) );
		const u = uv(), uf = mix( u, floor( u.mul( 96 ) ).add( .5 ).div( 96 ), falha ), c = texture( map, uf ), olho = smoothstep( .35, .8, M.x ), borda = dot( normalView, positionViewDirection ).abs().oneMinus().pow( 2.2 );
		m.colorNode = Fn( () => { Discard( c.a.lessThan( .45 ).or( nasce.lessThan( vA.z ) ) ); const tinta = mix( vec3( 1 ), vec3( hash( vS.x.mul( 7 ) ).mul( .5 ).add( .72 ), hash( vS.x.mul( 11 ) ).mul( .4 ).add( .76 ), hash( vS.x.mul( 17 ) ).mul( .5 ).add( .72 ) ), M.y ); const lum = dot( c.rgb, vec3( .3, .6, .1 ) ), triste = mix( c.rgb.mul( tinta ), vec3( lum ), .30 ); return vec4( mix( triste, vec3( .02 ), olho ).mul( vS.z ), 1 ); } )();
		const pontinhos = step( .25, fract( u.x.mul( 260 ) ) ).mul( step( .25, fract( u.y.mul( 260 ) ) ) ), queima = smoothstep( .10, 0, nasce.sub( vA.z ) ).mul( step( .001, vA.z ) );
		m.emissiveNode = vO.rgb.mul( olho.mul( vO.w ).add( falha.mul( pontinhos ).mul( .9 ) ).add( queima.mul( 5 ) ) ).add( vec3( 1, 1, 1 ).mul( vA.w ).mul( borda.mul( 1.4 ).add( .35 ) ) ).add( vV.rgb.mul( vV.w ).mul( borda.mul( 2.6 ).add( .16 ) ) );
		return m;

	}

	nasce( opc ) { const h = new Boneco( this, opc ); this.vivos.push( h ); return h; }
	some( h ) { const i = this.vivos.indexOf( h ); if ( i >= 0 ) this.vivos.splice( i, 1 ); }

	/** Junta os ossos de todos na textura. Uma vez por quadro, depois de cada um ter andado */
	atualiza() {

		let l = 0; for ( let k = 0; k < this.corpos.length; k ++ ) { const C = this.corpos[ k ]; C.base.value = l; let n = 0; for ( const h of this.vivos ) if ( h.corpo === k && h.visivel && l < TETO ) { h.escreve( this.dados, l * LARG * 4 ); l ++; n ++; } C.malha.count = n; C.malha.visible = n > 0; }
		if ( l ) this.tex.needsUpdate = true;

	}

	descarta() { for ( const C of this.corpos ) { C.malha.removeFromParent(); C.malha.geometry.dispose(); C.malha.material.dispose(); } this.tex.dispose(); }

}

// ───────────── um boneco: movimento, mistura e posição dos ossos

const Q = new Float32Array( NO * 4 ), q1 = new Float32Array( 4 );
function amostra( c, t, i, o, sai ) { // giro do osso i no tempo t

	const f = lim( t * 30, 0, c.q - 1 ), a = Math.min( c.q - 1, f | 0 ), b = Math.min( c.q - 1, a + 1 ), k = f - a, A = ( a * ( NO - 1 ) + i - 1 ) * 4, B = ( b * ( NO - 1 ) + i - 1 ) * 4, g = c.giro; for ( let j = 0; j < 4; j ++ ) sai[ o + j ] = ( g[ A + j ] * ( 1 - k ) + g[ B + j ] * k ) / 32767;

}

export class Boneco {

	constructor( M, { corpo = 0, escala = 1, cor = [ .6, .6, .6 ], semente = Math.random() } = {} ) {

		this.M = M; this.corpo = corpo % M.corpos.length; const C = M.corpos[ this.corpo ]; this.C = C; this.altura = C.altura * escala; this.escala = escala; this.pos = new THREE.Vector3(); this.rumo = 0; this.visivel = true;
		this.cor = cor; this.olho = 3; this.falha = .8; this.fim = 0; this.clarao = 0; this.aviso = 0; this.corAviso = [ 1, .16, .08 ]; this.semSombra = 0; this.tom = 1; this.semente = semente;
		this.D = new Float32Array( NO * 4 ); this.P = new Float32Array( NO * 3 ); this.R = new Float32Array( NO * 12 ); this.camadas = []; this.antes = null; this.toca( 'parado', { mistura: 0 } ); this.passo( 0, 0 );

	}

	/** Começa um movimento. Em golpe: ini e bate em batidas da música, para acertar em cima dela */
	toca( nome, { mistura = .14, vel = 1, volta = null, ini = null, bate = null, t = 0 } = {} ) {

		const c = this.M.mov.clipes[ nome ]; if ( ! c ) return; const L = /^(parado|fala|andar|zumbi|danca|guarda|correr|disparar|noar|defesa)$/.test( nome ), a = this.atual; if ( a && a.c === c && L && bate === null ) { a.vel = vel; return a; }
		if ( a ) { this.antes = a; } this.mis = mistura > 0 && a ? { t: 0, d: mistura } : null; if ( ! this.mis ) this.antes = null;
		return this.atual = { c, t, vel, volta: volta ?? L, ini, bate, feito: false };

	}

	get acabou() { const a = this.atual; return ! a.volta && a.t >= a.c.fim; }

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
		D[ 3 ] = 1; const e = this.C.perna, bac = ( c, t, j ) => { const f = lim( t * 30, 0, c.q - 1 ), x = Math.min( c.q - 1, f | 0 ), y = Math.min( c.q - 1, x + 1 ), z = f - x; return ( c.bacia[ x * 3 + j ] * ( 1 - z ) + c.bacia[ y * 3 + j ] * z ) * e; };
		for ( let i = 0; i < NO; i ++ ) {

			const o = i * 4, x = D[ o ], y = D[ o + 1 ], z = D[ o + 2 ], w = D[ o + 3 ], r = i * 12; const m0 = 1 - 2 * ( y * y + z * z ), m1 = 2 * ( x * y - z * w ), m2 = 2 * ( x * z + y * w ), m3 = 2 * ( x * y + z * w ), m4 = 1 - 2 * ( x * x + z * z ), m5 = 2 * ( y * z - x * w ), m6 = 2 * ( x * z - y * w ), m7 = 2 * ( y * z + x * w ), m8 = 1 - 2 * ( x * x + y * y );
			const p = PAIS[ i ], hx = H[ i * 3 ], hy = H[ i * 3 + 1 ], hz = H[ i * 3 + 2 ]; if ( i === 1 ) { for ( let j = 0; j < 3; j ++ ) { const v = bac( a.c, a.t, j ); P[ 3 + j ] = b ? v * k + bac( b.c, b.t, j ) * ( 1 - k ) : v; } } else if ( p >= 0 ) { const q = p * 12, dx = hx - H[ p * 3 ], dy = hy - H[ p * 3 + 1 ], dz = hz - H[ p * 3 + 2 ]; P[ i * 3 ] = P[ p * 3 ] + R[ q ] * dx + R[ q + 1 ] * dy + R[ q + 2 ] * dz; P[ i * 3 + 1 ] = P[ p * 3 + 1 ] + R[ q + 4 ] * dx + R[ q + 5 ] * dy + R[ q + 6 ] * dz; P[ i * 3 + 2 ] = P[ p * 3 + 2 ] + R[ q + 8 ] * dx + R[ q + 9 ] * dy + R[ q + 10 ] * dz; }
			const px = P[ i * 3 ], py = P[ i * 3 + 1 ], pz = P[ i * 3 + 2 ]; R[ r ] = m0; R[ r + 1 ] = m1; R[ r + 2 ] = m2; R[ r + 3 ] = px - ( m0 * hx + m1 * hy + m2 * hz ); R[ r + 4 ] = m3; R[ r + 5 ] = m4; R[ r + 6 ] = m5; R[ r + 7 ] = py - ( m3 * hx + m4 * hy + m5 * hz ); R[ r + 8 ] = m6; R[ r + 9 ] = m7; R[ r + 10 ] = m8; R[ r + 11 ] = pz - ( m6 * hx + m7 * hy + m8 * hz );

		}

	}

	escreve( d, o ) {

		d.set( this.R, o ); const i = o + NO * 12, p = this.pos; d[ i ] = p.x; d[ i + 1 ] = p.y; d[ i + 2 ] = p.z; d[ i + 3 ] = this.rumo; d[ i + 4 ] = this.escala; d[ i + 5 ] = this.falha; d[ i + 6 ] = this.fim; d[ i + 7 ] = this.clarao;
		d.set( this.cor, i + 8 ); d[ i + 11 ] = this.olho; d[ i + 12 ] = this.semente; d[ i + 13 ] = this.semSombra; d[ i + 14 ] = this.tom; d[ i + 15 ] = 0; d.set( this.corAviso, i + 16 ); d[ i + 19 ] = this.aviso;

	}

	/** posição de um osso no mundo */
	osso( nome, v ) { const i = ( this.M.I[ nome ] ?? 4 ) * 3, P = this.P, e = this.escala, c = Math.cos( this.rumo ), s = Math.sin( this.rumo ), x = P[ i ] * e, z = P[ i + 2 ] * e; return v.set( this.pos.x + x * c + z * s, this.pos.y + P[ i + 1 ] * e, this.pos.z + z * c - x * s ); }

}

export { CORPOS };
