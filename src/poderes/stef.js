// STEF: moderação. Tudo é regra que aparece no ar: bolha com contagem, faixa de letreiro, placa de pare, martelo do céu. Forma: octógono.
import * as THREE from 'three/webgpu';
import { FAZ, chapa, plastico, poe, cx } from '../elenco/armas.js';
import { clima, lim, F, sorte, CIMA } from './comum.js';
import { osso } from './ato.js';
import { junta, Estoque } from './objetos/junta.js';
import { bolha, cupula, letreiro, varredura } from './objetos/bolha.js';

const v = new THREE.Vector3(), w = new THREE.Vector3(), VERMELHO = new THREE.Color( '#ff3322' ), BRANCO = new THREE.Color( '#ffffff' ), PARE = [ VERMELHO, BRANCO, new THREE.Color( '#5a0a06' ) ];
/** Placa de proibido: octógono com risco */
function placa() {

	const s = ( r, f = Math.PI / 8 ) => { const x = new THREE.Shape(); for ( let i = 0; i < 8; i ++ ) x[ i ? 'lineTo' : 'moveTo' ]( Math.cos( f + i * Math.PI / 4 ) * r, Math.sin( f + i * Math.PI / 4 ) * r ); x.closePath(); return x; }, g = new THREE.Group(), fora = s( .30 ); fora.holes.push( s( .215 ) );
	poe( g, chapa( s( .325 ), .03, .006, 2 ), plastico( '#f4f1ea', .35, .5 ), 0, 0, - .012 ); poe( g, chapa( fora, .05, .008, 2 ), plastico( '#d81e12', .32, .6 ), 0, 0, 0 ); poe( g, cx( .085, .46, .05, .01 ), plastico( '#d81e12', .32, .6 ), 0, 0, 0, 0, 0, Math.PI / 4 ); poe( g, cx( .30, .10, .03, .01 ), plastico( '#17171a', .4, .3 ), 0, 0, - .002 ); return junta( g );

}

export default {

	forma: 'octogono',
	async prepara( k ) { if ( this.martelo ) return; const g = new THREE.Group(); FAZ.stef( g ); const h = g.children[ 0 ]; h.position.set( 0, - .37, 0 ); h.rotation.set( 0, 0, 0 ); h.traverse( o => { if ( o.geometry?.type === 'PlaneGeometry' ) o.rotation.z += Math.PI; } ); // cai de cabeça para baixo, e o BAN continua em pé
		 this.martelo = junta( g ); this.bolhas = new Estoque( 2, bolha ); this.cupula = cupula( 'octogono' ); this.faixa = letreiro( 'MODO LENTO', 5 ); this.varre = varredura(); this.placas = new Estoque( 2, placa ); k.cacos.prepara( 'concreto', 'asfalto' ); for ( const d of [ 'rachadura', 'queimado' ] ) k.chao.mat( d ); k.chao.mat( 'area', 'octogono' ); k.chao.mat( 'onda', 'aro' ); await k.letras.apronta( '0123456789+PROIBIDOBANX' ); },
	descarta() { for ( const o of [ this.martelo, this.cupula, this.faixa, this.varre ] ) o?.traverse( x => x.geometry?.dispose() ); this.bolhas?.descarta(); this.placas?.descarta(); },

	poderes: [

		// Timeout: bolha com contagem de 8. Pancada pesada nela vale o dobro
		{ ocupa: 1.6, palco: { dist: 2.6, haters: [ [ 2.6, 0, 'eterno' ] ], cam: { larg: 5.6, alt: 3.2, y: 1.3 }, usa( p, eu ) { p.mundo.emBatidas( 3.5, () => { const e = p.bobos[ 0 ].pos; eu.pos.x = e.x - 1.25; eu.grupo.position.copy( eu.pos ); p.poderes.kit.poeira( eu.pos, { n: 10 } ); p.bate( 'pesado', 1, p.bobos[ 0 ] ); } ); } }, usa( a ) {

			const em = a.mira( 9 ); if ( ! em ) return false; const { k, P } = a, N = 8, B = a.rec.bolhas.pega(), alt = em.altura ?? 1.7, R = Math.max( alt * .60, 1.02 ), c = new THREE.Vector3(), y0 = em.pos.y; a.encara( em.pos ); B.v.c1 = a.T[ 0 ]; B.v.c2 = a.T[ 1 ]; B.v.forca = 1; B.v.tempo = 0; B.v.toque.set( 0, 0, 0, 9 );
			a.pose( [ [ - .2, 'chama', 'sai' ], [ .55, 'chama' ], [ 1, 'comanda', 'entra' ], [ 1.9, 'comanda' ], [ 2.5, null ] ] ); a.cara( { bravo: .5, sorriso: .3 }, 0, 2.4 );
			a.em( .4, () => { const de = a.osso( 'hand_l' ); a.som( 'bolha' ); k.objeto( B, ( o, dt, db ) => { const b = a.b, t = lim( ( b - .4 ) / .6 ); o.v.tempo += dt; o.v.toque.w += db; c.copy( em.pos ).setY( em.pos.y + alt * .52 ); if ( b < 1 ) { o.position.lerpVectors( de, c, F.dois( t ) ); o.position.y += Math.sin( t * Math.PI ) * .5; o.scale.setScalar( .12 + t * .25 ); } else { const fim = lim( ( 1 + N - b ) * 8 ), pul = Math.exp( - ( b % 1 ) * 5 ) * .035; o.position.copy( c ); o.scale.setScalar( R * F.passa( lim( ( b - 1 ) * 3.4 ) ) * ( 1 + pul ) * ( .9 + .1 * fim ) ); } return ! a.vivo || b >= 1 + N; } ); } );
			a.em( 1, () => { a.acerta( em, 14, { tipo: 'leve', congela: 2, treme: .25, luz: .7, tam: .5, faisca: 12 } ); a.efeito( em, 'travado', N ); em.fora = true; a.som( 'timeout' ); k.chao.marca( 'area', { pos: em.pos, raio: R * 1.15, dura: N, entra: .3, sai: .3, cor: a.T, forma: 'octogono', forca: .7 } ); } ); a.fim( () => { em.fora = false; } );
			a.de( 1, 1 + N, () => { const b = a.b - 1, s = F.dois( lim( b * 1.4 ) ) * lim( ( N - b ) * 4 ); a.poe( em, w.set( em.pos.x, y0 + s * ( .26 + Math.sin( a.b * Math.PI / 2 ) * .05 ), em.pos.z ), false ); } );
			a.cada( 1, N, 1, i => { a.palavra( String( N - i ), v.set( em.pos.x, y0 + alt * .52 + R + .42, em.pos.z ).clone(), { tam: .46, cor: i > 4 ? a.T[ 2 ] : a.T[ 0 ], luz: .22, dura: .98, some: .12, jeito: 'pula' } ); a.som( 'tique', { pos: em.pos, tom: 1 + i * .04 } ); } );
			const f = d => { if ( d.em !== em || d.op.tipo !== 'pesado' || a.b < 1.05 ) return; d.base *= 2; B.v.toque.set( - a.dir.x, .15, - a.dir.z, 0 ); const p = a.peito( em ); k.estouros.estoura( { pos: p, tam: .9, forma: 'octogono', cor: [ a.T[ 2 ], a.T[ 1 ], a.T[ 0 ] ], dura: .8 } ); a.palavra( '2X', p.clone().setY( p.y + .25 ), { tam: .42, cor: a.T[ 2 ], luz: .3, dura: 1.1 } ); a.mundo.treme?.( .6 ); a.som( 'dobro', { pos: p } ); }; P.filtros.add( f ); a.fim( () => P.filtros.delete( f ) );
			a.em( 1 + N, () => { c.copy( em.pos ).setY( y0 + alt * .5 ); a.som( 'estoura_bolha' ); k.faisca.solta( { tipo: 'gota', n: 60, pos: c, raio: R * .9, forma: 0, radial: .9, vel: [ .6, 2.6 ], tam: [ .015, .05 ], vida: [ .3, .8 ], cor: a.T[ 0 ], cor2: BRANCO, forca: clima.tinta.value, peso: 7 } ); a.poe( em, w.set( em.pos.x, y0, em.pos.z ), false ); } ); a.ate( 1.3 + N ); void osso;

		} },

		// Modo Lento: marreta no chão, sobe um letreiro em volta, e lá dentro tudo anda na metade
		{ ocupa: 1.8, palco: { dist: 3, haters: [ [ 2.5, .3, 'eterno' ], [ 3.2, - 1, 'eterno' ] ], x: - 1.6, cam: { larg: 7.6, alt: 3.8, y: 1.15, sobe: 1.1 }, usa( p, eu ) { for ( const t of [ 3, 6 ] ) p.mundo.emBatidas( t, () => p.bobos[ 0 ].ataca( eu, 2, 0 ) ); } }, usa( a ) {

			const { k } = a, N = a.mundo.demo ? 9 : 16, R = 4, fx = a.rec.faixa, c = a.frente( 1.9 ); c.y = a.piso( c.x, c.z ); a.pose( [ [ - .2, 'martelo_prep', 'sai' ], [ .72, 'martelo_prep' ], [ 1, 'martelo', 'entra' ], [ 1.6, 'martelo' ], [ 2.4, null ] ] ); a.cara( { bravo: .8, forca: .6 }, 0, 1.6 ); a.lamina( .72, 1.1, .45, .85 );
			fx.v.c1 = a.T[ 0 ]; fx.v.c2 = a.T[ 1 ]; fx.v.nasce = 0; fx.v.tempo = 0; a.em( 1, () => { const p = a.frente( .95 ); k.poeira( p, { n: 40, raio: .5, forma: 2, radial: .94, vel: [ 1.6, 4 ] } ); k.cacos.solta( 'asfalto', { n: 10, pos: p, raio: .3, vel: [ 1.5, 4 ], tam: [ .02, .06 ], vida: [ .8, 1.4 ] } ); a.mundo.treme?.( .6 ); a.mundo.tempo?.congela?.( 3 ); a.som( 'modo_lento' ); k.luzes.acende( { pos: p.clone().setY( p.y + .5 ), cor: a.T[ 0 ], forca: 1.3 * a.f, dura: .9, mestra: true } );
				k.chao.marca( 'onda', { pos: c, raio: R * 1.15, dura: 1.2, cor: a.T, forma: 'octogono' } ); k.chao.marca( 'area', { pos: c, raio: R, dura: N, entra: 1, sai: .8, cor: a.T, forma: 'octogono', forca: .85 } ); k.objeto( fx, ( o, dt ) => { const b = a.b - 1, s = lim( ( N - b ) * 2 ); o.v.tempo += dt; o.v.nasce = F.sai( lim( b / .9 ) ) * 1.05; o.v.forca = s; o.position.set( c.x, c.y + .42 + Math.sin( a.b * Math.PI / 4 ) * .05, c.z ); o.scale.set( R, .52, R ); return b >= N || ! a.vivo; } ); } );
			const foi = new Set(); a.de( 1, 1 + N, () => { const n = Math.floor( a.b * 2 ); if ( a.d.n === n ) return; a.d.n = n; for ( const x of a.alvos( c, R - .2 ) ) { a.efeito( x, 'lento', 1, { fator: .5 } ); if ( ! foi.has( x ) ) { foi.add( x ); k.chao.marca( 'onda', { pos: x.pos, raio: .9, dura: 1, cor: a.T, forma: 'octogono', forca: .8 } ); } } } );
			// o ar grosso: partículas que descem devagar, como poeira em mel
			a.de( 1.4, 1 + N, ( t, dt ) => { if ( dt && Math.random() < .55 ) k.faisca.solta( { tipo: 'brilho', n: 2, pos: v.copy( c ).setY( c.y + 1.4 ), raio: R * .8, forma: 1, vel: [ .02, .16 ], tam: [ .02, .06 ], vida: [ 1.6, 3 ], cor: a.T[ 0 ], cor2: a.T[ 1 ], forca: clima.luz.value * .45, peso: .05 } ); } ); a.cada( 3, Math.floor( N / 2 ) - 1, 2, () => { k.chao.marca( 'onda', { pos: c, raio: R, dura: 2, cor: a.T, forma: 'octogono', forca: .4 } ); a.som( 'tique_lento', { pos: c } ); } ); a.ate( 1.5 + N );

		} },

		// Apagar Mensagem: seleciona o que vier voando e apaga. Cada tiro apagado vira 5 de HYPE
		{ ocupa: 1.5, palco: { dist: 4.6, haters: [ [ 4.4, .2, 'eterno' ], [ 4.9, - 1, 'eterno' ] ], x: - 2.4, cam: { larg: 7.4 }, antes( p, eu ) { const f = p.atual ? Math.max( 0, 0 ) : 0; void f; void eu; }, usa( p, eu ) { [ [ 0, .1 ], [ 1, .3 ], [ 0, .55 ] ].forEach( ( [ i, t ] ) => p.mundo.emBatidas( t, () => p.atira( p.bobos[ i ], eu, 1.9 ) ) ); } }, usa( a ) {

			const { k } = a, o = a.rec.varre, L = 6.5, c0 = a.quem.pos.clone(), r = a.rumo, d = a.dir; a.pose( [ [ - .2, 'joga_prep', 'sai' ], [ .72, 'joga_prep' ], [ 1, 'joga', 'entra' ], [ 1.5, 'joga' ], [ 2.1, null ] ] ); a.cara( { bravo: .6, sorriso: .2 }, 0, 1.6 ); a.lamina( .7, 1.15, .30, .85 ); o.v.c1 = a.T[ 0 ]; o.v.c2 = a.T[ 1 ]; o.v.tempo = 0; let n = 0;
			a.em( .94, () => { a.som( 'varre' ); k.objeto( o, ( x, dt ) => { const t = ( a.b - .94 ) / 1.1; x.v.tempo += dt * 2; x.v.forca = lim( t * 8 ) * ( 1 - lim( ( t - .55 ) / .45 ) ); const R = .9 + F.sai( lim( t ) ) * L; x.position.set( c0.x, c0.y + 1.05, c0.z ); x.rotation.y = r; x.scale.set( R, 1.9, R ); return t >= 1; } ); } );
			a.de( .94, 2.04, () => { const R = .9 + F.sai( lim( ( a.b - .94 ) / 1.1 ) ) * L; for ( const t of [ ...( a.mundo.tiros ?? [] ) ] ) { if ( t.lado === a.quem.lado || t.vivo === false ) continue; v.copy( t.pos ).sub( c0 ); const f = v.x * d.x + v.z * d.z, l = Math.abs( v.x * d.z - v.z * d.x ); if ( f > 0 && Math.hypot( v.x, v.z ) < R + .2 && l < f * 1.3 + .4 ) { const p = t.pos.clone(); t.apaga?.(); n ++; a.mundo.hype?.( a.quem, 5 ); k.pixels( p, a.T[ 0 ], { n: 42, raio: .18, vel: [ .5, 2.6 ], cor2: VERMELHO, vida: [ .4, .9 ], peso: 3 } ); k.estouros.estoura( { pos: p, tam: .34, forma: 'octogono', cor: a.T, dura: .6 } ); k.luzes.acende( { pos: p, cor: a.T[ 0 ], forca: .4, dura: .4 } ); a.palavra( '+5', p.setY( p.y + .15 ), { tam: .26, cor: a.T[ 2 ], luz: .2, dura: 1.2, jeito: 'sobe' } ); a.som( 'apaga', { pos: p, tom: 1 + n * .15 } ); } } } );
			a.em( 1, () => { k.chao.marca( 'onda', { pos: a.frente( 1.5 ), raio: 3, dura: .9, cor: a.T, forma: 'octogono', forca: .6 } ); for ( const x of a.alvos( a.quem.pos, 3 ) ) a.acerta( x, 26, { tipo: 'leve', congela: 1, treme: .2, luz: .5, tam: .42, empurra: a.longe( x, undefined, 3, .8 ) } ); a.mundo.treme?.( .15 ); } ); a.ate( 3 );

		} },

		// Só Seguidores: cúpula de placas. Hater comum bate, quica e fica de fora
		{ ocupa: 1.5, palco: { dist: 2.4, haters: [ [ 3.4, .4, 'eterno' ], [ - 2.6, - 1.4, 'eterno' ], [ 3, - 2, 'eterno' ] ], x: - .6, cam: { larg: 8.6, alt: 4.6, y: 1.35, sobe: .9 }, usa( p, eu ) { for ( let t = 2; t < 8; t ++ ) p.mundo.emBatidas( t, () => { const b = p.bobos[ t % 3 ]; b.vel.add( v.set( eu.pos.x - b.pos.x, 0, eu.pos.z - b.pos.z ).normalize().multiplyScalar( 6 ) ); b.vel.y = 1.5; } ); } }, usa( a ) {

			const { k } = a, N = a.mundo.demo ? 8 : 12, R = 2.7, o = a.rec.cupula, c = a.quem.pos.clone(); a.pose( [ [ - .2, 'planta', 'sai' ], [ .6, 'agacha' ], [ 1, 'ergue', 'entra' ], [ 1.8, 'ergue' ], [ 2.6, null ] ] ); a.cara( { sorriso: .5, bravo: .2 }, 0, 2 ); Object.assign( o.v, { c1: a.T[ 0 ], c2: a.T[ 1 ], nasce: 0, tempo: 0, forca: 1 } ); o.v.toque.set( 0, 1, 0, 9 );
			a.em( .6, () => { a.som( 'cupula' ); k.objeto( o, ( x, dt, db ) => { const b = a.b - .6; x.v.tempo += dt; x.v.toque.w += db; x.v.nasce = F.dois( lim( b / .7 ) ); x.v.forca = lim( ( N + .4 - b ) * 2 ) * ( .85 + .15 * Math.exp( - ( a.b % 1 ) * 4 ) ); x.position.copy( c ); x.rotation.y += dt * .05; x.scale.setScalar( R ); return b > N + .4 || ! a.vivo; } ); } );
			a.em( 1, () => { k.chao.marca( 'onda', { pos: c, raio: R * 1.5, dura: 1, cor: a.T, forma: 'octogono' } ); k.chao.marca( 'area', { pos: c, raio: R, dura: N, entra: .2, sai: .4, cor: a.T, forma: 'octogono', forca: .55 } ); k.luzes.acende( { pos: c.clone().setY( c.y + 1.6 ), cor: a.T[ 0 ], forca: .9 * a.f, dura: 1 } ); k.poeira( c, { n: 40, raio: R * .9, forma: 2, radial: .9, vel: [ 1, 2.6 ] } ); a.mundo.treme?.( .4 ); } );
			const bateu = new Map(); a.de( 1, 1 + N, () => { for ( const x of a.alvos( c, R + .5 ) ) { if ( x.chefe ) continue; v.set( x.pos.x - c.x, 0, x.pos.z - c.z ); const l = v.length() || .01, lim0 = R + x.raio; if ( l >= lim0 ) continue; v.divideScalar( l ); const forte = Math.max( 0, - ( x.vel?.x ?? 0 ) * v.x - ( x.vel?.z ?? 0 ) * v.z ); a.poe( x, w.set( c.x + v.x * lim0, x.pos.y, c.z + v.z * lim0 ) ); if ( x.vel ) { const q = x.vel.x * v.x + x.vel.z * v.z; if ( q < 0 ) { x.vel.x -= v.x * q * 1.7; x.vel.z -= v.z * q * 1.7; } } if ( a.b - ( bateu.get( x ) ?? - 9 ) > .4 && ( forte > .4 || ! bateu.has( x ) ) ) { bateu.set( x, a.b ); o.v.toque.set( v.x, .38, v.z, 0 ); const p = v.multiplyScalar( R ).add( c ).setY( c.y + 1 ).clone(); k.estouros.estoura( { pos: p, tam: .45, forma: 'octogono', cor: a.T, dura: .6 } ); k.faiscas( p, a.T[ 0 ], { n: 18 } ); a.mundo.dano( a.quem, x, 0, { tipo: 'leve', empurra: a.longe( x, c, 2.4, 1 ) } ); a.som( 'quica', { pos: p } ); } } } );
			a.em( 1 + N, () => { a.som( 'cupula_some' ); k.pixels( c.clone().setY( c.y + 1.4 ), a.T[ 0 ], { n: 90, raio: R, forma: 0, vel: [ .1, .8 ], vida: [ .4, 1 ], peso: 2 } ); } ); a.ate( 1.6 + N );

		} },

		// Palavra Proibida: carimba o hater com a placa. Se ele atacar, o golpe falha e volta
		{ ocupa: 1.5, palco: { dist: 2.4, haters: [ [ 2.3, 0, 'eterno' ] ], cam: { larg: 5.2, alt: 3, y: 1.25 }, usa( p, eu ) { p.mundo.emBatidas( 3, () => p.bobos[ 0 ].ataca( eu, 2, 30 ) ); } }, usa( a ) {

			const em = a.mira( 9 ); if ( ! em ) return false; const { k, P } = a, N = 8, o = a.rec.placas.pega(), de = new THREE.Vector3(), h = new THREE.Vector3(); a.encara( em.pos ); let fim = 1 + N; a.pose( [ [ - .2, 'arremessa_prep', 'sai' ], [ .5, 'arremessa_prep' ], [ .78, 'aponta', 'entra' ], [ 1.6, 'aponta' ], [ 2.3, null ] ] ); a.cara( { bravo: .8 }, 0, 2 );
			a.em( .5, () => { a.arma( .6, de ); a.som( 'placa_voa' ); k.objeto( o, ( x, dt ) => { const b = a.b, t = lim( ( b - .5 ) / .5 ); osso( em, 'head', h ); h.y += .52; if ( t < 1 ) { x.position.lerpVectors( de, a.peito( em, v ), F.entra( t ) ); x.rotation.set( 0, a.rumo + Math.PI, t * 14 ); x.scale.setScalar( .5 + t * .8 ); } else { const u = F.passa( lim( ( b - 1 ) * 2.2 ) ); x.position.lerpVectors( v.copy( a.peito( em, w ) ).addScaledVector( a.dir, - em.raio ), h, F.dois( lim( ( b - 1.25 ) * 2 ) ) ); const c = a.mundo.camera; x.rotation.set( 0, Math.atan2( c.position.x - x.position.x, c.position.z - x.position.z ) + Math.sin( b * Math.PI / 2 ) * .35, Math.sin( b * Math.PI ) * .06 ); x.scale.setScalar( ( 1.3 - .3 * u ) * ( 1 + Math.exp( - ( b % 1 ) * 6 ) * .10 ) * lim( ( fim - b ) * 5 ) + .001 ); } void dt; return b >= fim || ! a.vivo; } ); } );
			a.em( 1, () => { a.acerta( em, 24, { tipo: 'leve', congela: 3, treme: .35, luz: .7, tam: .6, cor: PARE } ); a.efeito( em, 'proibido', N ); a.palavra( 'PROIBIDO', a.peito( em ).add( v.set( 0, 1.25, 0 ) ), { tam: .26, cor: VERMELHO, cor2: BRANCO, dura: 1.6, jeito: 'cai' } ); a.som( 'carimbo' ); } );
			const f = d => { if ( d.de !== em || a.b < 1 || a.b > fim || d.base <= 0 ) return; P.filtros.delete( f ); fim = a.b + .3; const p = a.peito( em ); a.mundo.tempo?.congela?.( 3 ); a.mundo.dano( a.quem, em, Math.max( d.base, 30 ), { tipo: 'poder', nota: a.notaCrua, empurra: a.longe( em, undefined, 5, 2.4 ) } ); k.estouros.estoura( { pos: p, tam: 1, forma: 'octogono', cor: PARE, dura: .9 } ); k.luzes.acende( { pos: p, cor: VERMELHO, forca: 1.2, dura: .7, mestra: true } ); k.pixels( p, VERMELHO, { n: 50, vel: [ 1, 4 ], cor2: BRANCO } ); k.chao.marca( 'onda', { pos: em.pos, raio: 2.6, dura: .9, cor: PARE, forma: 'octogono' } ); a.palavra( 'NÃO', p.setY( p.y + .95 ), { tam: .40, cor: VERMELHO, cor2: BRANCO, dura: 1.3, jeito: 'pula' } ); a.som( 'proibido' ); a.mundo.treme?.( .7 ); return false; };
			P.filtros.add( f ); a.fim( () => P.filtros.delete( f ) ); a.ate( 1 + N + .1 );

		} }

	],

	// Ban Permanente: sombra no chão, martelo do tamanho de um ônibus, tempo forte. Quem estava fraco não volta
	especial: { ocupa: 5, corta: false, palco: { dist: 3.4, haters: [ [ 3.1, .2, 'eterno' ], [ 3.9, - 1.2, 'morre', 30 ], [ 4.2, 1, 'eterno' ] ], x: - 2.1, cam: { larg: 8.4, alt: 5.2, y: 1.9, sobe: .3, max: 10 }, forte: 0 }, usa( a ) {

		const { k } = a, M = a.rec.martelo, l = a.alvos( a.quem.pos, 12 ); let T = a.forte(); while ( T < 4 ) T += 4; const c = new THREE.Vector3(); if ( l.length ) { l.forEach( x => c.add( x.pos ) ); c.divideScalar( l.length ); } else c.copy( a.frente( 4 ) ); a.encara( c ); c.y = a.piso( c.x, c.z ); const E = 6.2, r = a.rumo;
		a.pose( [ [ - .2, 'aponta_ceu', 'sai' ], [ T - 1.2, 'aponta_ceu' ], [ T - .6, 'martelo_prep' ], [ T, 'martelo', 'entra' ], [ T + 1.6, 'martelo' ], [ T + 2.4, 'firme' ], [ T + 3.2, null ] ] ); a.cara( { bravo: 1, forca: .5 }, 0, T + 1 ); a.em( .4, () => { a.som( 'ban_chama' ); k.luzes.acende( { pos: a.arma( .7 ), cor: a.T[ 0 ], forca: .9, dura: 1.2, mestra: true } ); k.faiscas( a.arma( .7 ), a.T[ 0 ], { n: 30, vel: [ 1, 5 ] } ); a.corte( 'baixo', { foco: a.peito( a.quem ), dist: 3.4, batidas: 1.4, alto: .4, sobe: .35 } ); } );
		a.em( T - 2.4, () => { k.chao.marca( 'queimado', { pos: c, raio: 3.4, dura: 2.6, entra: 2.4, sai: .1, forca: .6, cor: a.T } ); k.chao.marca( 'area', { pos: c, raio: 3.6, dura: 2.5, entra: 1.6, sai: .1, cor: a.T, forma: 'octogono' } ); a.som( 'assobio' );
			k.objeto( M, o => { const b = a.b - T, t = lim( ( b + 2.4 ) / 2 ), g = F.entra( lim( ( b + .42 ) / .42 ) ); if ( b < 0 ) { o.position.set( c.x, c.y + 9 - F.dois( t ) * 2.2 - g * ( 6.8 - .1 * E ), c.z ); o.rotation.set( 0, r - Math.PI / 2, - 1.15 * ( 1 - g ) + Math.PI, 'YXZ' ); } else { const x = Math.exp( - b * 6 ); o.position.y = c.y + .11 * E + Math.abs( Math.sin( b * 10 ) ) * x * .22; o.rotation.z = Math.PI + Math.sin( b * 16 ) * x * .05; } o.scale.setScalar( E * F.passa( lim( ( b + 2.4 ) / .7 ) ) * ( b > 2 ? Math.max( .001, 1 - F.entra( lim( ( b - 2 ) / .35 ) ) ) : 1 ) ); return b > 2.35 || ! a.vivo; } ); } );
		a.em( T, () => {

			a.som( 'ban_cai' ); a.mundo.treme?.( 1.8 ); a.mundo.tempo?.congela?.( 5 ); const p = c.clone(); k.chao.marca( 'rachadura', { pos: p, raio: 5.6 * a.f, dura: 9, entra: .10, sai: 2, brasa: .8, cor: a.T } ); for ( const [ R, f, d ] of [ [ 9, 'octogono', 1.6 ], [ 6, 'aro', 1.1 ] ] ) k.chao.marca( 'onda', { pos: p, raio: R * a.f, dura: d, cor: a.T, forma: f } ); k.poeira( p, { n: 130, raio: 1.8, vel: [ 4, 10 ], tam: [ .6, 1.7 ], vida: [ .9, 2.3 ], forma: 2, radial: .95 } ); k.cacos.solta( 'concreto', { n: 48, pos: p, raio: 1.7, vel: [ 3, 9 ], tam: [ .05, .2 ], vida: [ 1.5, 2.8 ] } ); k.faiscas( p.clone().setY( p.y + .3 ), a.T[ 0 ], { n: 110, cor2: a.T[ 2 ], vel: [ 4, 13 ], raio: 1.6 } ); k.luzes.acende( { pos: p.clone().setY( p.y + 1.6 ), cor: a.T[ 0 ], forca: 3 * a.f, dura: 1.2, mestra: true, alcance: 30 } ); k.tela.corre( a.T[ 0 ], 1.2 ); k.tela.clarao( a.T[ 0 ], .5 ); a.mundo.cidade?.quebra?.( p, 4, 1.5 ); a.palavra( 'BAN', p.clone().setY( p.y + 3.1 ).addScaledVector( a.dir, - 1.4 ), { tam: 1.25, cor: VERMELHO, cor2: BRANCO, luz: .12, dura: 2.6, jeito: 'cai' } );
			for ( const x of a.alvos( p, 7 ) ) { const fraco = ! x.chefe && x.vida / ( x.vidaMax || 100 ) < .4; if ( fraco ) { a.palavra( 'X', a.peito( x ).add( v.set( 0, 1.3, 0 ) ), { tam: .5, cor: VERMELHO, cor2: BRANCO, dura: 1.4 } ); a.mundo.dano( a.quem, x, 99999, { tipo: 'especial', ban: true, direto: true, nota: a.notaCrua } ); k.pixels( a.peito( x ), VERMELHO, { n: 60, raio: .3, vel: [ 1, 4 ] } ); } else a.acerta( x, x.chefe ? 320 : 270, { tipo: 'especial', congela: 0, treme: 0, luz: 0, tam: .6, empurra: a.longe( x, p, 5.5, 5 ), som: null } ); }

		} );
		a.em( T + 2, () => { k.pixels( c.clone().setY( c.y + 1.2 ), a.T[ 0 ], { n: 120, raio: 1.6, vel: [ .5, 3 ], cor2: a.T[ 1 ] } ); a.som( 'martelo_some' ); } ); a.ate( T + 3.4 ); void sorte; void CIMA;

	} }

};
