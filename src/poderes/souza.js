// SOUZA: a arma é a voz. O grito sai da boca em letras maciças, voa, bate e se espalha pelo chão. Forma: balão de grito.
// Xingamento aqui é só bobo: comida, bicho-papão e meia furada. Nada contra raça, religião, gênero, orientação ou deficiência.
import * as THREE from 'three/webgpu';
import { lim, F, sorte, VOLTA } from './comum.js';
import { Estoque, Varios } from './objetos/junta.js';
import { letreiro } from './objetos/bolha.js';
import { medidor, balaoFala, tarja } from './objetos/grito.js';
import { Voz, GRITOS, grau } from './voz.js';

const v = new THREE.Vector3(), w = new THREE.Vector3(), Q = new THREE.Quaternion(), BREU = new THREE.Color( '#3a0d0a' ), BRANCO = new THREE.Color( '#fff6e6' ), CINZA = [ new THREE.Color( '#ffffff' ), new THREE.Color( '#8a8f98' ), new THREE.Color( '#2b2d33' ) ];
const XINGA = [ [ 'AFF!', 'TSC!', 'HUNF!' ], [ 'BOCÓ!', 'BANANA!', 'FRANGO!', 'REPOLHO!' ], [ 'PAMONHA!', 'SEU PASTEL!', 'MEIA FURADA!', 'SEU CHUCHU!' ], [ 'PICOLÉ DE CHUCHU!', 'PASTEL DE VENTO!', 'BAFO DE ONÇA!', 'CARA DE PAMONHA!' ] ];
const MURO = [ [ 'VAI', 'PLANTAR', 'BATATA!' ], [ 'VAI', 'CATAR', 'COQUINHO!' ], [ 'VAI VER', 'SE EU TÔ', 'NA ESQUINA!' ] ], SERMAO = [ 'BLÁ BLÁ BLÁ', 'TÁ ERRADO!', 'QUE FEIO, HEIN!' ];
let vez = 0;
/** No modo live o xingamento vira símbolo, com o bipe por cima */
const limpo = ( a, t ) => { if ( ! a.mundo.opcoes?.live ) return t; a.som( 'piii' ); return [ ...t ].map( c => / |!/.test( c ) ? c : '#@$%&'[ Math.random() * 5 | 0 ] ).join( '' ); };
const xinga = ( a, g ) => { const l = XINGA[ g ]; return limpo( a, l[ vez ++ % l.length ] ); };
const boca = a => a.osso( 'head' ).addScaledVector( a.dir, .24 ).add( w.set( 0, .06, 0 ) );
/** Giro para as letras olharem para a câmera */
const praCamera = ( a, p ) => { const c = a.mundo.camera; return c ? Math.atan2( c.position.x - p.x, c.position.z - p.z ) : 0; };
/** O ar que sai junto com o grito */
const bafo = ( a, p, n ) => { const { k } = a, d = a.dir; k.estouros.estoura( { pos: p.clone().addScaledVector( d, .25 + n * .2 ), tam: .3 + n * .45, forma: 'balao', cor: a.T, dura: .6, vem: - .25 } ); k.chao.marca( 'onda', { pos: a.quem.pos, raio: 1.4 + n * 2.4, dura: .8, cor: a.T, forma: 'balao', forca: .85 } ); k.luzes.acende( { pos: p, cor: a.T[ 1 ], forca: .3 + n * .9, dura: .6 } ); k.faiscas( p, a.T[ 2 ], { n: 10 + n * 34, dir: d, abre: .35, vel: [ 3, 5 + n * 7 ] } ); if ( n > .45 ) k.poeira( a.frente( .7 ), { n: 24 * n, raio: .3, dir: d, abre: .45, vel: [ 1.5, 5 * n ], forma: 2 } ); a.mundo.treme?.( n * .7 ); };

/** Letra que já bateu: cai, quica e para */
const cai = ( a, o, v, dt, d, f = 1 ) => { const c = v.dado; if ( ! c.solta ) { c.solta = true; v.vel.set( d.x * sorte( - 2.4, 1.6 ) * f + sorte( - 1.6, 1.6 ), sorte( 2, 4.8 ) * f, d.z * sorte( - 2.4, 1.6 ) * f + sorte( - 1.6, 1.6 ) ); v.gira.set( sorte( - 8, 8 ), sorte( - 5, 5 ), sorte( - 8, 8 ) ); c.y = a.piso( o.position.x, o.position.z ) + v.tam * .24; } v.vel.y -= 15 * dt; o.position.addScaledVector( v.vel, dt ); if ( o.position.y < c.y ) { o.position.y = c.y; if ( v.vel.y < 0 ) v.vel.y *= - .40; v.vel.x *= .72; v.vel.z *= .72; v.gira.multiplyScalar( .45 ); } o.rotation.x += v.gira.x * dt; o.rotation.y += v.gira.y * dt; o.rotation.z += v.gira.z * dt; };
/** As letras saem apertadas da boca, abrem no ar e chegam juntas na batida */
const lanca = ( a, txt, { de, ate, dur, tam, cor = a.T[ 0 ], luz = .2 } ) => {

	const r = praCamera( a, w.addVectors( de, ate ).multiplyScalar( .5 ) ), lx = Math.cos( r ), lz = - Math.sin( r ), d = ate.clone().sub( de ).setY( 0 ).normalize();
	return a.k.letras.escreve( txt, { pos: ate, rumo: r, tam, cor, cor2: BREU, luz, dura: dur + 1.5, some: .35, passo: ( o, i, n, t, dt, v ) => { const u = t / dur; if ( u >= 1 ) return cai( a, o, v, dt, d ); const ab = F.passa( lim( u * 2.6 ) ); o.position.lerpVectors( de, ate, u ** 1.4 ); o.position.x += lx * v.x * ab; o.position.z += lz * v.x * ab; o.position.y += Math.sin( u * Math.PI ) * .28 + Math.sin( t * 22 + i ) * .05 * tam; o.scale.multiplyScalar( .2 + .8 * ab ); o.rotation.set( 0, r, Math.sin( t * 26 + i * 1.7 ) * .13 ); } } );

};
/** Fileira de letras em arco que abre para a frente */
const arco = ( a, txt, { c, r0, r1, meio, dur, tam, alto, cor, some = .3 } ) => {

	const cam = a.mundo.camera, d = a.dir, R = a.rumo, dentro = cam ? ( cam.position.x - c.x ) * d.x + ( cam.position.z - c.z ) * d.z < 0 : false;
	return a.k.letras.escreve( txt, { pos: c, tam, cor, cor2: BREU, luz: .2, dura: dur + some, some, passo: ( o, i, n, t ) => { const u = lim( t / dur ), r = r0 + ( r1 - r0 ) * F.sai( u ), s = n > 1 ? i / ( n - 1 ) * 2 - 1 : 0, f = dentro ? R - s * meio : R + s * meio; o.position.set( c.x + Math.sin( f ) * r, c.y + alto + Math.sin( t * 9 + i * 1.3 ) * .05, c.z + Math.cos( f ) * r ); o.rotation.set( 0, dentro ? f + Math.PI : f, Math.sin( t * 18 + i * 2 ) * .10 ); o.scale.multiplyScalar( .35 + .65 * F.passa( lim( t * 4 ) ) + u * .25 ); } } );

};

/**
 * Enche o peito, espera o grito e solta na meia batida seguinte: fim( T, n, g, fator ).
 * n = volume de 0 a 1, g = qual dos 4 gritos, fator = o multiplicador do documento (0,6 a 2,5, mais 25% na batida)
 */
const berra = ( a, max, fim ) => {

	const { k, P } = a, V = P.voz ??= new Voz(), g = V.grito( a ), M = a.rec.medidores.pega(), h = new THREE.Vector3(); let T = null, foi = null; M.v.c1.copy( a.T[ 0 ] ); M.v.c2.copy( a.T[ 1 ] ); M.v.c3.copy( a.T[ 2 ] ); M.v.n = 0;
	a.pose( [ [ - .15, 'grita_prep', 'sai' ], [ max + .6, 'grita_prep' ], [ max + 1.2, null ] ] ); a.cara( { bravo: 1 }, 0, max + 1.4 ); a.som( 'respira', { pos: a.quem.pos } );
	k.objeto( M, () => { const c = a.mundo.camera; a.osso( 'head', h ); M.position.set( h.x, h.y + .52, h.z ); if ( c ) M.quaternion.copy( c.quaternion ); M.v.n = foi ?? g.n; M.v.forca = lim( .3 + a.b * 6 ) * ( foi === null ? 1 : lim( ( T + .9 - a.b ) * 3 ) ); return foi !== null && a.b > T + .9 || ! a.vivo; } );
	const solta = () => { if ( T !== null ) return; T = Math.max( .5, Math.ceil( ( a.b + .08 ) * 2 ) / 2 ); a.em( T, () => { g.passo(); foi = lim( g.pico ); const n = grau( foi ); a.ate( T + .95 ); a.pose( [ [ T - .08, 'grita', 'entra' ], [ T + .5, 'grita' ], [ T + 1.1, null ] ] ); fim( T, foi, n, GRITOS[ n ].fator * ( g.naBatida ? 1.25 : 1 ) ); } ); };
	a.aoSoltar = solta; a.em( max, solta ); a.de( 0, max + .5, () => { if ( T === null || a.b < T ) g.passo(); } );

};

export default {

	forma: 'balao',
	async prepara( k, P ) { if ( this.medidores ) return; P.voz ??= new Voz(); this.medidores = new Estoque( 2, medidor ); this.balao = balaoFala(); this.tarjas = new Varios( tarja(), 10 ); this.anel = letreiro( 'PIIIIIIIIIIIII', 5 ); k.cacos.prepara( 'asfalto' ); for ( const f of [ 'balao', 'barras' ] ) { k.chao.mat( 'onda', f ); k.estouros.mat( f ); } k.chao.mat( 'rachadura' ); await k.letras.apronta( XINGA.flat().concat( MURO.flat(), SERMAO, 'ECO!DEVOLVIDO!HUM#@$%&' ).join( '' ) ); this.ultimo = { txt: 'BANANA!', n: 1, g: 3 }; },
	descarta() { this.medidores?.descarta(); this.tarjas?.descarta(); for ( const o of [ this.balao, this.anel ] ) { o?.removeFromParent(); o?.traverse( x => x.geometry?.dispose() ); } },

	poderes: [

		// Palavrão na Cara: a palavra inteira voa em linha reta e se quebra em quem estiver no caminho
		{ ocupa: 2, segura: 1, palco: { dist: 4.2, haters: [ [ 4.2, 0, 'eterno' ] ], x: - 2.2, solta: .95, cam: { larg: 7.4, alt: 3.5, y: 1.35 } }, usa( a ) {

			const em = a.mira( 13 ), { k } = a; if ( em ) a.encara( em.pos );
			berra( a, 1, ( T, n, g, fator ) => {

				if ( em?.vivo ) a.encara( em.pos ); const p = boca( a ), ate = em?.vivo ? a.peito( em ).setY( a.peito( em ).y + .12 ) : a.frente( 9, 0, 1.3 ), d = a.dir, l = Math.hypot( ate.x - p.x, ate.z - p.z ), dur = l > 6 ? 1 : .5, txt = xinga( a, g ); a.rec.ultimo = { txt, n, g };
				bafo( a, p, n ); a.som( 'grito', { pos: p, tom: 1.3 - g * .12, volume: .5 + g * .16 } ); lanca( a, txt, { de: p, ate, dur, tam: [ .24, .34, .46, .60 ][ g ], luz: .12 + g * .10 } ); if ( g > 1 ) k.tela.corre( a.T[ 1 ], .3 * g );
				a.em( T + dur, () => { let foi = false; for ( const x of a.alvos( a.quem.pos, l + 1.2 ) ) { v.set( x.pos.x - p.x, 0, x.pos.z - p.z ); const s = v.dot( d ), t = Math.abs( v.x * d.z - v.z * d.x ); if ( x !== em && ( s < .4 || t > .9 + x.raio ) ) continue; a.acerta( x, 24 * fator * ( x === em ? 1 : .7 ), { congela: foi ? 0 : 1 + g, treme: .2 + g * .22, luz: .5 + g * .3, tam: .42 + g * .16, faisca: 16 + g * 12, empurra: d.clone().multiplyScalar( 1.6 + g * 1.5 ).setY( .8 + g * .9 ) } ); foi = true; } if ( ! foi ) k.poeira( ate, { n: 10 } ); } ); a.ate( T + dur + 1.6 );

			} );

		} },

		// Sermão: três fileiras de letras em arco, uma por meia batida, empurrando tudo e furando escudo
		{ ocupa: 2.8, segura: 1, palco: { dist: 2.6, haters: [ [ 2.2, .9, 'eterno' ], [ 2.8, 0, 'eterno' ], [ 2.2, - 1, 'eterno' ] ], x: - 2, solta: .95, cam: { larg: 7.6, alt: 3.9, y: 1.35 } }, usa( a ) {

			const em = a.mira( 6 ), { k } = a; if ( em ) a.encara( em.pos );
			berra( a, 1, ( T, n, g, fator ) => {

				const meio = .42 + n * .62, longe = 3.2 + n * 1.8, c = a.quem.pos.clone(), y = boca( a ).y - c.y, d = a.dir; a.pose( [ [ T - .08, 'grita', 'entra' ], [ T + .3, 'grita_prep' ], [ T + .5, 'grita', 'entra' ], [ T + .8, 'grita_prep' ], [ T + 1, 'grita', 'entra' ], [ T + 1.4, 'grita' ], [ T + 2, null ] ] );
				for ( let j = 0; j < 3; j ++ ) a.em( T + j * .5, () => { const p = boca( a ); bafo( a, p, .25 + n * ( .35 + j * .2 ) ); a.som( 'sermao', { pos: p, tom: 1 + j * .1 } ); arco( a, limpo( a, SERMAO[ j ] ), { c, r0: .5, r1: longe, meio, dur: .75, tam: .24 + n * .16, alto: y - .25 + j * .12, cor: a.T[ j % 3 ] } ); k.poeira( a.frente( .8 ), { n: 20 + 30 * n, raio: .4, dir: d, abre: .3 + meio * .4, vel: [ 2, 5 + n * 3 ], forma: 2 } );
					for ( const x of a.alvos( c, longe ) ) { const f = Math.abs( Math.atan2( Math.sin( Math.atan2( x.pos.x - c.x, x.pos.z - c.z ) - a.rumo ), Math.cos( Math.atan2( x.pos.x - c.x, x.pos.z - c.z ) - a.rumo ) ) ); if ( f > meio + .2 ) continue; a.efeito( x, 'sem_defesa', 4 ); a.acerta( x, 12 * fator, { congela: j === 2 ? 3 : 1, treme: .2 + n * .2, luz: .5, tam: .4 + n * .14 + j * .08, faisca: 12, empurra: a.longe( x, c, ( 2.2 + n * 2.4 ) * ( j === 2 ? 1.6 : 1 ), j === 2 ? 3 : 1.2 ), dir: d } ); } } ); a.ate( T + 2.2 );

			} );

		} },

		// Eco: o último grito vira uma cobra de letras que bate na parede em cada batida e em alguém no meio do caminho
		{ ocupa: 1.4, corta: false, palco: { dist: 2.6, haters: [ [ 2.6, 1.1, 'eterno' ], [ 3.4, - 1.2, 'eterno' ] ], x: - 1.8, cam: { larg: 8.4, alt: 4.5, y: 1.6 } }, usa( a ) {

			const { k, mundo } = a, U = a.rec.ultimo, txt = [ ...U.txt ].filter( c => c !== ' ' ).slice( 0, 9 ).join( '' ), N = 8, em0 = a.mira( 9 ); if ( em0 ) a.encara( em0.pos ); const cam = mundo.camera, pts = [], alto = 1.15, f = k.fitas.nova( { cor: a.T[ 1 ], vida: .35, forca: .8 } ), força = GRITOS[ U.g ].fator; let ult = null;
			a.pose( [ [ - .2, 'grita_prep', 'sai' ], [ .7, 'grita_prep' ], [ 1, 'grita', 'entra' ], [ 1.5, 'grita' ], [ 2.1, null ] ] ); a.cara( { bravo: .8 }, 0, 2 );
			const lugar = ( t, s ) => { let i = 0; while ( i < pts.length - 2 && pts[ i + 1 ].t <= t ) i ++; const x = pts[ i ], z = pts[ i + 1 ] ?? x; return s.lerpVectors( x.p, z.p, z === x ? 0 : lim( ( t - x.t ) / ( z.t - x.t ) ) ); };
			// cada perna: até um hater em meia batida, e dele até a parede (ou até o ar, se não tiver parede) em mais meia
			const perna = t => { const de = pts.at( - 1 ).p, l = a.alvos( de, 9 ), x = l.filter( y => y !== ult )[ 0 ] ?? l[ 0 ]; ult = x ?? null; const d = new THREE.Vector3(); if ( x ) d.set( x.pos.x - de.x, 0, x.pos.z - de.z ); if ( d.lengthSq() < .3 ) d.set( Math.sin( t * 2.4 ), 0, Math.cos( t * 2.4 ) ); d.normalize(); const m = x ? new THREE.Vector3( x.pos.x, x.pos.y + ( x.altura ?? 1.7 ) * .62, x.pos.z ) : de.clone().addScaledVector( d, 2.6 ); pts.push( { t: t + .5, p: m } ); const g = new THREE.Vector3( d.x * Math.cos( .35 ) - d.z * Math.sin( .35 ), 0, d.z * Math.cos( .35 ) + d.x * Math.sin( .35 ) ), r = mundo.cidade?.raio?.( m, g, 6 ), z = m.clone().addScaledVector( g, r ? Math.max( .3, r.dist - .3 ) : 2.6 ); z.y = a.piso( z.x, z.z, m.y ) + alto + .5 * Math.sin( t * 1.7 ); pts.push( { t: t + 1, p: z, parede: !! r } ); return x; };
			a.em( 1, () => { const p = boca( a ); pts.push( { t: 1, p } ); bafo( a, p, .8 ); a.som( 'eco', { pos: p } ); const r = [];
				k.letras.escreve( txt, { pos: p, tam: .42, cor: a.T[ 0 ], cor2: BREU, luz: .3, dura: N + .6, some: .5, passo: ( o, i, n, t, dt, v ) => { const T = 1 + t; if ( T > 1 + N ) return cai( a, o, v, dt, a.dir, .6 ); r[ i ] ??= i; const dx = pts.at( - 1 ).p.x - ( pts.at( - 2 )?.p.x ?? 0 ), dz = pts.at( - 1 ).p.z - ( pts.at( - 2 )?.p.z ?? 0 ), direita = cam ? v.dado.c ? dx * v.dado.c.x + dz * v.dado.c.z > 0 : true : true; v.dado.c ??= new THREE.Vector3( 1, 0, 0 ).applyQuaternion( cam?.quaternion ?? Q.identity() ); r[ i ] += ( ( direita ? n - 1 - i : i ) - r[ i ] ) * Math.min( 1, dt * 14 ); lugar( Math.max( 1, T - r[ i ] * .062 ), o.position ); o.position.y += Math.sin( T * 9 - r[ i ] ) * .05; o.rotation.set( 0, praCamera( a, o.position ), Math.sin( T * 14 + i ) * .14 ); o.scale.multiplyScalar( ( .3 + .7 * lim( t * 3 - i * .1 ) ) * ( 1.15 - t / N * .35 ) ); } } ); } );
			a.de( 1, 1 + N, () => { if ( pts.length > 1 ) k.fitas.risco( f, lugar( a.b, v ), .13, mundo.camera ); } );
			for ( let j = 0; j < N; j ++ ) { let x = null; a.em( 1 + j + .001, () => { x = perna( 1 + j ); } ); a.em( 1.5 + j, () => { if ( x?.vivo ) a.acerta( x, 6 * força, { congela: 1, treme: .25, luz: .5, tam: .5, som: 'toim', tom: 1 + j * .06, empurra: a.longe( x, pts.at( - 3 )?.p, 2.2, 1.4 ) } ); } ); a.em( 2 + j, () => { const p = pts.find( y => Math.abs( y.t - 2 - j ) < .01 )?.p; if ( ! p ) return; a.som( 'quica', { pos: p, tom: 1.2 - j * .05, volume: 1 - j * .08 } ); k.estouros.estoura( { pos: p, tam: .62 - j * .03, forma: 'balao', cor: a.T, dura: .6 } ); k.faiscas( p, a.T[ 2 ], { n: 16 } ); k.poeira( p, { n: 8, raio: .2 } ); mundo.cidade?.quebra?.( p, .8, .6 ); } ); } a.ate( N + 2.6 );

		} },

		// Resposta na Lata: grita na hora do golpe, o balão de borracha recebe a pancada e devolve em dobro
		{ ocupa: 1.6, corta: false, palco: { dist: 1.7, haters: [ [ 1.8, 0, 'eterno' ] ], x: - .9, cam: { larg: 5, alt: 2.7, y: 1.15 }, usa( p, eu ) { p.bobos[ 0 ].ataca( eu, 1, 24 ); } }, usa( a ) {

			const { k, P } = a, q = a.quem, V = P.voz ??= new Voz(), B = a.rec.balao, em0 = a.mira( 5 ), J = 1.3; if ( em0 ) a.encara( em0.pos ); V.grito( a ); let pego = null, T = null, mola = 0, vm = 0; const p = new THREE.Vector3(), de = new THREE.Vector3(); a.pose( [ [ - .15, 'defende', 'sai' ], [ J, 'defende' ], [ J + .6, null ] ] ); a.cara( { bravo: .7 }, 0, 2.6 );
			k.objeto( B, ( o, dt ) => { const b = a.b, c = a.mundo.camera; if ( T === null || b < T ) { p.copy( a.frente( .75, 0, ( q.altura ?? 1.8 ) * .66 ) ); de.copy( p ); } else { const u = lim( ( b - T ) / .5 ), z = pego ? a.peito( pego.de, v ) : p; p.lerpVectors( de, z, u * u ); } vm += ( - mola * 300 - vm * 13 ) * dt; mola += vm * dt; B.position.copy( p ); B.rotation.set( 0, c ? Math.atan2( c.position.x - p.x, c.position.z - p.z ) : a.rumo, Math.sin( b * 20 ) * .04 ); const s = F.passa( lim( ( b + .15 ) * 6 ) ) * ( T !== null ? 1 + lim( ( b - T ) * 2 ) * .5 : 1 ) * ( pego ? lim( ( T + .5 - b ) * 30 ) : lim( ( J - b ) * 7 ) ); B.scale.set( s * ( 1 + mola * .35 ), s * ( 1 - mola * .3 ), Math.max( .001, s * ( 1 - mola ) ) ); return b > ( pego ? T + .5 : J ) || ! a.vivo; } );
			const f = d => { if ( d.em !== q || d.base <= 0 || pego || a.b > J || ! d.de || d.de.lado === q.lado ) return; pego = { de: d.de, base: d.base, n: V.pronta && q.eu ? V.nivel : 1 }; T = Math.ceil( ( a.b + .3 ) * 2 ) / 2; vm = 22; a.som( 'toim' ); a.mundo.tempo?.congela?.( 5 ); a.mundo.treme?.( .4 ); k.estouros.estoura( { pos: p, tam: .75, forma: 'balao', cor: a.T, dura: .6 } ); k.luzes.acende( { pos: p, cor: a.T[ 1 ], forca: 1, dura: .6 } ); a.encara( d.de.pos );
				a.pose( [ [ a.b, 'defende' ], [ T - .12, 'grita_prep', 'sai' ], [ T, 'grita', 'entra' ], [ T + .6, 'grita' ], [ T + 1.2, null ] ] ); a.em( T, () => { bafo( a, boca( a ), .5 + pego.n * .5 ); a.som( 'grito', { tom: 1 } ); } );
				a.em( T + .5, () => { const x = pego.de; if ( ! x.vivo ) return; const pt = a.peito( x ); a.acerta( x, Math.max( 34, Math.min( 80, pego.base * 2 ) ) * ( .7 + .3 * pego.n ), { tipo: 'pesado', congela: 4, treme: .8, luz: 1.2, tam: .95, faisca: 40, empurra: a.longe( x, undefined, 5.5, 3.4 ) } ); a.rastro( x, 1 ); lanca( a, 'DEVOLVIDO!', { de: pt, ate: pt.clone().setY( pt.y + .9 ), dur: .5, tam: .30, cor: a.T[ 2 ] } ); } ); a.ate( T + 2.4 ); return false; };
			P.filtros.add( f ); a.fim( () => P.filtros.delete( f ) ); a.em( J, () => { if ( ! pego ) a.palavra( 'HUM...', boca( a ).setY( boca( a ).y + .5 ), { tam: .16, cor: BRANCO, dura: .9 } ); } ); a.ate( J + .9 );

		} },

		// Piii!: o bipe abre em anel, a cor some e uma tarja preta tampa a boca de cada hater
		{ ocupa: 1.6, corta: false, palco: { dist: 2.2, haters: [ [ 2.1, .8, 'eterno' ], [ 2.7, - .8, 'eterno' ], [ - 1.9, .5, 'eterno' ] ], x: - .4, cam: { larg: 7, alt: 3.5, y: 1.25 } }, usa( a ) {

			const { k } = a, q = a.quem, N = 4, R = 7, A = a.rec.anel, V = a.rec.tarjas, l = []; a.pose( [ [ - .2, 'fone', 'sai' ], [ .75, 'fone' ], [ 1, 'comanda', 'entra' ], [ 1.6, 'comanda' ], [ 2.3, null ] ] ); a.cara( { sorriso: .6 }, 0, 3 ); a.som( 'respira' );
			a.em( 1, () => { a.som( 'piii', { pos: q.pos } ); a.mundo.musica?.abafa?.( 2 ); a.mundo.treme?.( .4 ); a.mundo.tempo?.congela?.( 4 ); k.tela.semCor( .85, { varre: .3 } ); k.chao.marca( 'onda', { pos: q.pos, raio: R, dura: 1.3, cor: CINZA, forma: 'barras' } ); k.luzes.acende( { pos: q.pos.clone().setY( q.pos.y + 1.4 ), cor: BRANCO, forca: 1.3, dura: .8, mestra: true } ); l.push( ...a.alvos( q.pos, R ).slice( 0, 10 ) ); for ( const x of l ) { a.acerta( x, 40, { congela: 0, treme: 0, luz: 0, tam: .45, forma: 'barras', cor: CINZA, som: null } ); a.efeito( x, 'travado', N ); }
				Object.assign( A.v, { c1: BRANCO, c2: a.T[ 0 ], nasce: 1 } ); k.objeto( A, ( o, dt ) => { const b = a.b - 1, u = F.sai( lim( b / 1.6 ) ); A.v.tempo += dt; A.v.forca = lim( ( 2.4 - b ) * 1.4 ); A.position.set( q.pos.x, q.pos.y + 1.25, q.pos.z ); A.scale.set( .6 + u * ( R - .6 ), .34 + u * .3, .6 + u * ( R - .6 ) ); A.rotation.y = b * .5; return b > 2.4 || ! a.vivo; } );
				k.objeto( V.g, () => { const b = a.b - 1, c = a.mundo.camera; for ( let i = 0; i < V.n; i ++ ) { const x = l[ i ]; if ( ! x || x.vivo === false || b > N ) { V.some( i ); continue; } a.osso( 'head', v, x ); v.y += x.pers ? .07 : .02; w.setFromMatrixPosition( c.matrixWorld ).sub( v ); const d = w.length(); v.addScaledVector( w.divideScalar( d ), Math.min( .42, d * .4 ) ); v.x += Math.sin( b * 90 + i ) * .006; V.em( i, v, c.quaternion, F.passa( lim( b * 5 - i * .12 ) ) * .85 ); } return b > N || ! a.vivo; } ); } );
			a.cada( 2, N - 1, 1, j => { a.som( 'piii', { pos: q.pos, tom: 1, volume: .5 } ); for ( const x of l ) if ( x.vivo !== false ) k.chao.marca( 'onda', { pos: x.pos, raio: 1, dura: .7, cor: CINZA, forma: 'barras', forca: .7 } ); void j; } ); a.em( 2.6, () => k.tela.semCor( 0 ) ); a.fim( () => k.tela.semCor( 0 ) );
			a.em( 1 + N, () => { a.som( 'estoura_bolha' ); a.mundo.treme?.( .5 ); for ( const x of l ) if ( x.vivo !== false ) { a.osso( 'head', v, x ); k.pixels( v, CINZA[ 2 ], { n: 30, vel: [ 1.5, 5 ] } ); a.acerta( x, 55, { congela: 2, treme: 0, luz: .6, tam: .55, empurra: a.longe( x, q.pos, 3.4, 2.6 ) } ); } } ); a.ate( N + 2 );

		} }

	],

	// Xingamento Supremo: oito batidas gritando. As letras saem da boca, crescem e viram um muro que desce a rua levando todo mundo
	especial: { ocupa: 11, segura: 8, corta: false, palco: { dist: 3.4, haters: [ [ 4.4, .9, 'eterno' ], [ 5, - .9, 'eterno' ], [ 5.8, .2, 'eterno' ] ], x: - 4, solta: 9, cam: { larg: 11, alt: 5.8, y: 2.3, max: 13 }, forte: 0 }, usa( a ) {

		const { k, P } = a, q = a.quem, V = P.voz ??= new Voz(), em = a.mira( 14 ); if ( em ) a.encara( em.pos ); V.grito( a ); const d = a.dir, c = a.frente( 2.9 ), lado = new THREE.Vector3( d.z, 0, - d.x ), cam = a.mundo.camera, atras = cam ? ( cam.position.x - c.x ) * d.x + ( cam.position.z - c.z ) * d.z < 0 : false, r = a.rumo + ( atras ? Math.PI : 0 ), T = 8, frase = MURO[ vez ++ % MURO.length ].map( t => limpo( a, t ) ); c.y = a.piso( c.x, c.z ); let soma = 0, n = 1, anda = 0;
		a.firme( 0, T + 1, .4 ); a.pose( [ [ - .2, 'grita_prep', 'sai' ], [ .7, 'grita_prep' ], [ 1, 'grita', 'entra' ], [ T - .5, 'grita' ], [ T - .3, 'grita_prep', 'sai' ], [ T, 'grita', 'entra' ], [ T + 1.6, 'grita' ], [ T + 2.6, null ] ] ); a.cara( { bravo: 1 }, 0, T + 2 ); a.corte( 'outro', { foco: a.frente( 1.4, 0, 1.6 ), dist: 7, batidas: 4, alto: 1.1 } );
		const vol = () => q.eu && ! a.mundo.demo ? V.pronta ? V.nivel : a.solto ? .35 : 1 : 1, linhas = frase.map( ( t, i ) => ( { t, y: [ 4.0, 2.45, .86 ][ i ], tam: 1.95, em: [ 1, 3, 5.5 ][ i ] } ) ), larg = 6.6;
		for ( const L of linhas ) a.em( L.em, () => { const de = boca( a ), tam = Math.min( L.tam, L.tam * larg / Math.max( larg, [ ...L.t ].length * .62 * L.tam ) ); k.letras.escreve( L.t, { pos: c.clone().setY( c.y + L.y ), rumo: r, tam, cor: a.T[ 0 ], cor2: BREU, luz: .16, dura: T + 3.4 - L.em, some: .5, passo: ( o, i, N, t, dt, v ) => {

			const b = L.em + t, u = lim( ( t - i * .16 ) / .8 ), cs = v.casa; if ( b > T + 2 ) return cai( a, o, v, dt, d, 1.5 ); if ( u <= 0 ) { o.scale.setScalar( .001 ); return; } const e = F.sai( u ), treme = ( .02 + n * .03 ) * lim( ( b - 1 ) );
			o.position.set( de.x + ( cs.x - de.x ) * e, de.y + ( cs.y - de.y ) * e + Math.sin( u * Math.PI ) * .5, de.z + ( cs.z - de.z ) * e ); if ( b > T - .35 && b < T ) o.position.y += .35 * F.dois( ( b - T + .35 ) / .35 ); o.position.addScaledVector( d, anda ); o.position.x += sorte( - treme, treme ); o.position.y += sorte( - treme, treme ); o.scale.multiplyScalar( .08 + .92 * F.passa( u ) ); o.rotation.set( b > T ? Math.min( .22, ( b - T ) * .4 ) * ( atras ? - 1 : 1 ) : 0, r, ( 1 - e ) * 3 );

		} } ); } );
		for ( let j = 1; j < T; j ++ ) a.em( j, () => { n = lim( vol() ); soma += n; const p = boca( a ); bafo( a, p, .35 + n * .5 ); a.som( 'grito', { pos: p, tom: .8 + j * .04, volume: .5 + n * .5 } ); for ( const x of a.alvos( q.pos, 9 ) ) { v.set( x.pos.x - q.pos.x, 0, x.pos.z - q.pos.z ); if ( v.dot( d ) < 0 ) continue; a.acerta( x, 13 * GRITOS[ grau( n ) ].fator / 2.5, { tipo: 'especial', congela: 0, treme: 0, luz: 0, tam: .4, som: null, faisca: 8, empurra: a.longe( x, q.pos, x.pos.distanceTo( c ) < 2.6 ? 3.2 : .8, .8 ) } ); } } );
		a.em( T - 1, () => a.corte( 'lado', { foco: c.clone().addScaledVector( d, 3 ).setY( c.y + 2 ), dist: 12, batidas: 4, alto: 2.6 } ) );
		a.em( T, () => { n = lim( soma / ( T - 1 ) ); a.som( 'muro_cai', { pos: c } ); a.som( 'grito', { tom: .7 } ); a.mundo.treme?.( 1.6 ); a.mundo.tempo?.congela?.( 4 ); k.tela.corre( a.T[ 1 ], 1 ); for ( const s of [ - 2.4, 0, 2.4 ] ) { v.copy( c ).addScaledVector( lado, s ); k.poeira( v, { n: 44, raio: .7, vel: [ 2, 5 ], forma: 2, radial: .9, tam: [ .4, 1.1 ] } ); k.cacos.solta( 'asfalto', { n: 8, pos: v, raio: .5, vel: [ 2, 5 ], tam: [ .04, .12 ], vida: [ 1, 2 ] } ); } k.chao.marca( 'rachadura', { pos: c, raio: 3, dura: 7, entra: .06, sai: 2, brasa: .5, cor: a.T } ); k.chao.marca( 'onda', { pos: c, raio: 8, dura: 1.3, cor: a.T, forma: 'balao' } ); k.luzes.acende( { pos: c.clone().addScaledVector( d, 1.2 ).setY( c.y + 2 ), cor: a.T[ 1 ], forca: 2, dura: 1.6, mestra: true } ); } );
		const foi = new Set(), ALC = 13; a.de( T, T + 2, ( u, dt ) => { anda = ALC * u * u; if ( dt && Math.random() < .7 ) { v.copy( c ).addScaledVector( d, anda ).addScaledVector( lado, sorte( - 3, 3 ) ); v.y = a.piso( v.x, v.z ); k.poeira( v, { n: 8, raio: .4, vel: [ 1, 3 ], forma: 2 } ); } } );
		for ( let t = 0; t <= 2; t += .5 ) a.em( T + t, () => { const x1 = ALC * ( ( t + .25 ) / 2 ) ** 2 + 1; for ( const x of a.alvos( c, ALC + 4 ) ) { if ( foi.has( x ) ) continue; v.set( x.pos.x - c.x, 0, x.pos.z - c.z ); const s = v.dot( d ); if ( Math.abs( v.dot( lado ) ) > 4.2 || s < - 2.4 || s > x1 && t < 2 ) continue; foi.add( x ); a.acerta( x, 190 * GRITOS[ grau( n ) ].fator / 2.5, { tipo: 'especial', congela: 3, treme: .8, luz: .9, tam: 1.1, faisca: 40, empurra: d.clone().multiplyScalar( 9 ).setY( 6 ) } ); a.rastro( x, 1.4 ); } a.mundo.cidade?.quebra?.( v.copy( c ).addScaledVector( d, anda ), 3.4, 2 ); } );
		a.em( T + 2, () => { a.mundo.treme?.( 1 ); a.som( 'letras_caem' ); } ); a.ate( T + 3.6 );

	} }

};
void VOLTA;
