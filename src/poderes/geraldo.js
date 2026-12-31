// GERALDO: mogar. Ele quase não se mexe, e é esse o golpe: encara, posa, anda devagar. Quem sai do lugar é o resto do mundo. Forma: losango.
import * as THREE from 'three/webgpu';
import { lim, F, sorte } from './comum.js';
import { Estoque } from './objetos/junta.js';
import { vapor, soltaVapor } from './objetos/vapor.js';

const v = new THREE.Vector3(), w = new THREE.Vector3(), ACO = [ new THREE.Color( '#ffffff' ), new THREE.Color( '#9fdcff' ), new THREE.Color( '#3fb8ff' ) ], PRETO = new THREE.Color( '#0b0d12' ), PB = [ new THREE.Color( '#ffffff' ), new THREE.Color( '#15181f' ), new THREE.Color( '#ffffff' ) ];
/** O brilho do queixo: um losango que pisca na mandíbula */
const queixo = ( a, t = 1 ) => { const p = a.osso( 'head' ).addScaledVector( a.dir, .16 * ( a.quem.pers?.fator ?? 1 ) ); p.y += .01; a.k.estouros.estoura( { pos: p, tam: .26 * t, forma: 'losango', cor: ACO, dura: .9, vem: .25 } ); a.k.faiscas( p, ACO[ 0 ], { n: 14, vel: [ 1, 4 ] } ); a.k.luzes.acende( { pos: p, cor: ACO[ 1 ], forca: .5 * t, dura: .6 } ); a.som( 'brilho', { pos: p } ); return p; };

export default {

	forma: 'losango',
	async prepara( k ) { this.vapores ??= new Estoque( 2, vapor ); k.cacos.prepara( 'asfalto' ); k.chao.mat( 'rachadura' ); k.feixes.mat( 'raio' ); for ( const j of [ 'luz', 'casca' ] ) k.vultos.mat( j ); await k.letras.apronta( '0123456789%+-MOGADGIGACHAD' ); },
	descarta() { this.vapores?.descarta(); },

	poderes: [

		// Mogada: a câmera vai no rosto, o queixo brilha, e na batida todo mundo em volta encolhe
		{ ocupa: 1.8, palco: { dist: 2.9, haters: [ [ 2.7, .2, 'eterno' ], [ 3.4, - 1.2, 'eterno' ], [ 3.6, 1.2, 'eterno' ] ], x: - 1.8, cam: { larg: 7, alt: 3.3, y: 1.2 } }, usa( a ) {

			const { k } = a, q = a.quem, l = a.alvos( q.pos, 7 ); if ( ! l.length ) return false; a.encara( l[ 0 ].pos ); a.pose( [ [ - .2, 'muque', 'sai' ], [ .4, 'muque' ], [ .8, 'encara', 'entra' ], [ 2.6, 'encara' ], [ 3.4, null ] ] ); a.cara( { bravo: .35, sorriso: .3 }, 0, 3.2 );
			a.em( .06, () => { const h = a.osso( 'head' ); a.corte( 'frente', { foco: h.setY( h.y + .03 ), dist: 1.05, batidas: .92, alto: h.y - q.pos.y - .03 } ); } ); a.em( .6, () => queixo( a, 1 ) );
			a.em( 1, () => {

				a.som( 'mogada' ); a.mundo.treme?.( .6 ); a.mundo.tempo?.congela?.( 4 ); for ( const [ R, d ] of [ [ 7, 1.7 ], [ 4.4, 1.2 ] ] ) k.chao.marca( 'onda', { pos: q.pos, raio: R * a.f, dura: d, cor: a.T, forma: 'losango' } ); k.luzes.acende( { pos: a.osso( 'head' ).addScaledVector( a.dir, .7 ), cor: a.T[ 1 ], forca: 1.3 * a.f, dura: .9, mestra: true } ); k.vultos.veste( q.pers, { cor: a.T[ 0 ], cor2: a.T[ 2 ], forca: .7, dura: 2.2, sai: 1 } ); const o = a.osso( 'head' ); o.y += .06;
				l.forEach( ( x, i ) => { const h = a.osso( 'head', new THREE.Vector3(), x ); if ( i < 6 ) k.feixes.liga( 'raio', { a: o, z: h, larg: .16, cor: a.T[ 0 ], cor2: a.T[ 2 ], dura: .9, forca: .7, sai: .6 } ); a.acerta( x, 12, { tipo: 'leve', congela: 0, treme: 0, luz: 0, tam: .42, faisca: 10, som: null } ); a.efeito( x, 'mogado', 16, { escala: .78 } ); if ( i < 4 ) a.palavra( '-30%', h.setY( h.y + .62 ), { tam: .25, cor: a.T[ 0 ], cor2: a.T[ 2 ], luz: .12, dura: 1.9, jeito: 'cai' } ); } );

			} ); a.ate( 3.4 );

		} },

		// Queixo de Aço: oferece o queixo. O golpe quebra nele e, na batida seguinte, volta em dobro numa cabeçada
		{ ocupa: 2, palco: { dist: 1.7, haters: [ [ 1.5, 0, 'eterno' ] ], cam: { larg: 4.8, alt: 2.9, y: 1.22 }, usa( p, eu ) { p.bobos[ 0 ].ataca( eu, 1, 30 ); } }, usa( a ) {

			const { k, P } = a, q = a.quem, N = 2, m = a.mira( 5 ); if ( m ) a.encara( m.pos ); a.pose( [ [ - .15, 'queixo', 'sai' ], [ N - .1, 'queixo' ], [ N + .6, null ] ] ); a.cara( { sorriso: .5 }, 0, 2.4 ); a.em( .1, () => queixo( a, .8 ) ); let foi = false;
			const f = d => {

				if ( d.em !== q || foi || d.base <= 0 || a.b > N + .4 ) return; foi = true; const certo = a.perf || Math.abs( a.b - Math.round( a.b ) ) < .2, de = d.de, base = Math.max( d.base, 26 ) * ( certo ? 2 : 1 ), T = Math.round( a.b ) + 1, p = queixo( a, 1.7 );
				a.mundo.tempo?.congela?.( 5 ); a.mundo.treme?.( .6 ); a.som( 'queixo', { pos: p } ); k.faiscas( p, ACO[ 0 ], { n: 56, dir: a.dir, abre: .55, vel: [ 3, 11 ] } ); k.chao.marca( 'onda', { pos: q.pos, raio: 1.8, dura: .8, cor: ACO, forma: 'losango' } ); k.vultos.veste( q.pers, { cor: ACO[ 0 ], cor2: ACO[ 1 ], forca: .8, dura: 1.2 } );
				if ( de ) { a.encara( de.pos ); a.pose( [ [ a.b, 'queixo' ], [ T - .3, 'cabecada_prep', 'sai' ], [ T, 'cabecada', 'entra' ], [ T + .5, 'cabecada' ], [ T + 1.2, null ] ] ); a.em( T, () => { if ( de.vivo === false ) return; a.acerta( de, lim( base, 45, 110 ), { tipo: 'pesado', congela: 5, treme: 1, luz: 1.4, tam: .95, faisca: 46, empurra: a.longe( de, undefined, 8.5, 3.6 ) } ); a.rastro( de, 1 ); k.chao.marca( 'onda', { pos: de.pos, raio: 3, dura: 1, cor: ACO, forma: 'losango' } ); if ( certo ) a.palavra( '2X', a.peito( de ).add( v.set( 0, .9, 0 ) ), { tam: .42, cor: ACO[ 1 ], dura: 1.2 } ); } ); a.ate( T + 1 ); } return false;

			}; P.filtros.add( f ); a.fim( () => P.filtros.delete( f ) ); a.ate( N + .45 );

		} },

		// Aura Farming: segura o botão e posa. Cada batida sem apanhar põe mais uma casca de luz e mais 10%
		{ ocupa: 4, segura: 4, corta: false, palco: { dist: 2.6, haters: [ [ 3, .5, 'eterno' ], [ 3.6, - 1, 'eterno' ] ], x: - 1.5, cam: { larg: 6.4, alt: 3.5, y: 1.35 }, solta: 4.4, usa( p ) { p.mundo.emBatidas( 5, () => { const e = p.bobos[ 0 ].pos, J = p.mundo.jogador; J.pos.x = e.x - 1.2; J.pos.z = e.z; J.grupo.position.copy( J.pos ); p.bate( 'pesado', 1, p.bobos[ 0 ] ); } ); } }, usa( a ) {

			const { k, P } = a, q = a.quem, POSES = [ 'muque', 'chad_2', 'muque_costas', 'queixo' ], N = a.mundo.demo ? 5 : 16, cascas = []; let n = 0, fechou = false; const s = [ [ - .2, 'firme', 'sai' ] ]; POSES.forEach( ( p, i ) => s.push( [ i + .62, i ? POSES[ i - 1 ] : 'firme' ], [ i + 1, p, 'passa' ] ) ); s.push( [ 4.3, 'queixo' ], [ 5, null ] ); a.pose( s ); a.cara( { sorriso: .7 }, 0, 4.4 );
			const fecha = apanhou => {

				if ( fechou ) return; fechou = true; const t = a.b; a.ocupa = t + .1; P.filtros.delete( f ); if ( t < 4 ) a.pose( [ [ t, POSES[ Math.max( n - 1, 0 ) ] ], [ t + .5, null ] ] ); if ( apanhou ) a.palavra( '-AURA', a.osso( 'head' ).add( v.set( 0, .5, 0 ) ), { tam: .32, cor: a.T[ 2 ], dura: 1.2 } ); while ( cascas.length > 1 ) k.vultos.some( cascas.pop(), .5 );
				if ( ! n ) { k.vultos.some( cascas[ 0 ] ); return; } const x = 1 + n * .1; q.multi = ( q.multi ?? 1 ) * x; a.fim( () => { q.multi /= x; k.vultos.some( cascas[ 0 ], .8 ); } ); a.ate( t + N ); a.cada( Math.ceil( t ) + .001, N, 1, () => k.faisca.solta( { tipo: 'brilho', n: 4 + n * 3, pos: v.copy( q.pos ).setY( q.pos.y + .2 ), raio: .42, forma: 2, vel: [ .5, 1.5 ], tam: [ .02, .06 ], vida: [ .8, 1.6 ], cor: a.T[ 0 ], cor2: a.T[ 2 ], forca: 1.2, peso: - 1.4 } ) );

			}, f = d => { if ( d.em === q && d.base > 0 && a.b > .2 ) fecha( true ); }; P.filtros.add( f ); a.fim( () => P.filtros.delete( f ) ); a.aoSoltar = () => a.em( a.b, () => fecha() );
			a.cada( 1, 4, 1, i => {

				if ( fechou ) return; n = i + 1; const h = a.osso( 'head' ), c = a.mundo.camera.position; a.som( 'foto' ); k.tela.clarao( a.T[ 0 ], .22 ); k.luzes.acende( { pos: v.copy( c ).sub( h ).setLength( 1.7 ).add( h ).setY( h.y + .5 ), cor: a.T[ 0 ], forca: .9, dura: .5, mestra: true } ); cascas.push( k.vultos.veste( q.pers, { cor: a.T[ i % 2 ], cor2: a.T[ 2 ], forca: .42, incha: .012 + i * .035 } ) ); k.chao.marca( 'onda', { pos: q.pos, raio: 1.2 + i * .7, dura: 1, cor: a.T, forma: 'losango', forca: .7 + i * .1 } );
				k.vultos.congela( q.pers, { cor: a.T[ 1 ], cor2: a.T[ 2 ], forca: .35, dura: 1.4, sai: 1.2, incha: .05 } ); a.palavra( `+${ n * 10 }%`, h.setY( h.y + .52 ), { tam: .26 + n * .05, cor: a.T[ n > 2 ? 1 : 0 ], cor2: a.T[ 2 ], luz: .14, dura: .98, some: .15 } );

			} ); a.em( 4.02, () => fecha() ); a.ate( 4.1 );

		} },

		// Ombro Mogador: corre em linha, abre a multidão no meio como proa de navio
		{ ocupa: 2.5, palco: { dist: 3, haters: [ [ 2.4, .3, 'eterno' ], [ 3.6, - .35, 'eterno' ], [ 4.8, .25, 'eterno' ] ], x: - 3, cam: { larg: 8.8, alt: 3.7, y: 1.15 } }, usa( a ) {

			const { k } = a, q = a.quem, em = a.mira( 9 ); if ( em ) a.encara( em.pos ); const d = a.dir, lado = new THREE.Vector3( d.z, 0, - d.x ), p0 = q.pos.clone(), L = 7.4, D1 = em ? lim( Math.hypot( em.pos.x - p0.x, em.pos.z - p0.z ) - .85, .5, 5.2 ) : 2, foi = new Set(), f1 = k.fitas.nova( { cor: a.T[ 1 ], vida: .55, forca: .9 } ), f2 = k.fitas.nova( { cor: a.T[ 2 ], vida: .55, forca: .9 } ), A = new THREE.Vector3(), B = new THREE.Vector3(); let x = 0;
			a.pose( [ [ - .2, 'ombro_prep', 'sai' ], [ .62, 'ombro_prep' ], [ .92, 'ombro', 'entra' ], [ 2, 'ombro' ], [ 2.8, null ] ] ); a.cara( { bravo: .7, forca: .5 }, 0, 2.2 );
			const vai = ( s, db ) => { x = s; v.copy( p0 ).addScaledVector( d, x ); v.y = a.piso( v.x, v.z ); a.poe( q, v ); for ( const [ f, l ] of [ [ f1, 1 ], [ f2, - 1 ] ] ) { A.copy( q.pos ).addScaledVector( lado, l * .34 ).addScaledVector( d, .30 ); B.copy( A ).addScaledVector( lado, l * .5 ).addScaledVector( d, - .9 ); A.y += 1.35; B.y += .35; k.fitas.ponto( f, A, B ); } if ( db && Math.random() < .8 ) k.poeira( v.copy( q.pos ).addScaledVector( d, - .3 ), { n: 5, raio: .3, dir: w.copy( d ).multiplyScalar( - .6 ).setY( .5 ), abre: .5, vel: [ .8, 2.4 ] } ); };
			a.em( .6, () => { a.som( 'corre' ); k.poeira( q.pos, { n: 26, dir: d.clone().multiplyScalar( - 1 ).setY( .4 ), abre: .5, vel: [ 1.5, 4 ] } ); k.tela.corre( a.T[ 0 ], 1.1 ); const V = a.rec.vapores.pega(); soltaVapor( a, V, a.peito( q ), d, { tam: 1.05, dura: 1.5, segue: () => a.peito( q, v ).addScaledVector( d, .55 ) } ); } );
			a.de( .6, 1, ( t, dt, db ) => vai( t * t * D1, db ) ); a.de( 1, 2, ( t, dt, db ) => vai( D1 + ( L - D1 ) * ( t * 1.35 - t * t * .35 ), db ) );
			a.cada( 1, 5, .25, () => { for ( const e of a.alvos( p0, L + 2 ) ) { if ( foi.has( e ) ) continue; v.copy( e.pos ).sub( p0 ); const f = v.dot( d ), l = v.dot( lado ); if ( f > x + 1.3 || f < - .5 || Math.abs( l ) > 1.2 ) continue; foi.add( e ); const s = Math.abs( l ) > .12 ? Math.sign( l ) : foi.size % 2 ? 1 : - 1; a.acerta( e, 62, { tipo: 'pesado', congela: 3, treme: .7, luz: 1, tam: .8, faisca: 34, empurra: lado.clone().multiplyScalar( s * 8 ).addScaledVector( d, 2.4 ).setY( 3.6 ) } ); a.rastro( e, 1 ); k.chao.marca( 'onda', { pos: e.pos, raio: 2.2, dura: .8, cor: a.T, forma: 'losango' } ); } a.mundo.cidade?.quebra?.( q.pos, 1, .8 ); } );
			a.em( 2, () => { k.poeira( q.pos, { n: 34, dir: d.clone().setY( .4 ), abre: .5, vel: [ 1.5, 4 ] } ); a.som( 'freia' ); } ); a.ate( 2.9 );

		} },

		// Passo de Chad: o mundo na metade da velocidade, e cada passo dele é um terremoto educado
		{ ocupa: 8, corta: false, palco: { dist: 2.8, haters: [ [ 2.7, 1, 'eterno' ], [ 3.6, - .9, 'eterno' ], [ 5.4, .4, 'eterno' ] ], x: - 3.1, cam: { larg: 8.4, alt: 3.8, y: 1.25 } }, usa( a ) {

			const { k } = a, q = a.quem, N = 8, em = a.mira( 10 ); if ( em ) a.encara( em.pos ); const s = [ [ - .2, 'firme', 'sai' ] ]; for ( let i = 1; i <= N; i ++ ) s.push( [ i, i % 2 ? 'chad_1' : 'chad_2', 'dois' ] ); s.push( [ N + 1, null ] ); a.pose( s ); a.cara( { sorriso: .6 }, 0, N ); a.mundo.tempo?.lento?.( .5, N ); a.efeito( q, 'blindado', N, { fator: 1 } );
			a.firme( 0, N, .6, () => queixo( a, .8 ) ); const casca = k.vultos.veste( q.pers, { cor: a.T[ 0 ], cor2: a.T[ 2 ], forca: .4 } ); a.fim( () => k.vultos.some( casca ) ); a.de( .2, N, ( t, dt, db ) => { a.guia( dt, 2 ); v.copy( q.pos ).addScaledVector( a.dir, db * .62 ); v.y = a.piso( v.x, v.z ); a.poe( q, v ); } );
			a.cada( 1, N, 1, i => {

				const p = a.osso( i % 2 ? 'foot_r' : 'foot_l' ); p.y = q.pos.y; a.som( 'passo_chad', { pos: p, tom: .8 + i * .03 } ); a.mundo.treme?.( .4 ); for ( const [ R, d ] of [ [ 3.4, 1.3 ], [ 1.5, .8 ] ] ) k.chao.marca( 'onda', { pos: p, raio: R * a.f, dura: d, cor: a.T, forma: 'losango' } ); k.chao.marca( 'rachadura', { pos: p, raio: .8, dura: 5, entra: .06, sai: 2, forca: .7, cor: a.T } ); k.poeira( p, { n: 26, raio: .3, forma: 2, radial: .94, vel: [ 1.6, 3.4 ] } ); k.cacos.solta( 'asfalto', { n: 7, pos: p, raio: .2, vel: [ 1, 3.2 ], tam: [ .02, .06 ], vida: [ 1, 1.8 ] } ); k.luzes.acende( { pos: v.copy( p ).setY( p.y + .4 ), cor: a.T[ 1 ], forca: .6, dura: .6 } );
				k.vultos.congela( q.pers, { cor: a.T[ 1 ], cor2: a.T[ 2 ], forca: .55, dura: 2.4, sai: 2 } ); a.area( p, 3.2, 20, { tipo: 'leve', forca: 4.2, sobe: 2.4 } );

			} ); a.ate( N + 1.2 );

		} }

	],

	// Gigachad: a cor vai embora, ele dobra de tamanho, e qualquer golpe vira Pancada no Ritmo
	especial: { ocupa: 5.5, corta: false, palco: { dist: 3.2, haters: [ [ 3.2, .5, 'eterno' ], [ 4, - 1.2, 'eterno' ], [ 4.8, .9, 'eterno' ] ], x: - 2.5, cam: { larg: 9, alt: 5.4, y: 2.1, max: 10 }, forte: 0, usa( p ) { [ [ 6, 0 ], [ 8, 1 ], [ 10, 2 ] ].forEach( ( [ t, i ] ) => p.mundo.emBatidas( t, () => p.bate( 'pesado', 1, p.bobos[ i ] ) ) ); } }, usa( a ) {

		const { k, P } = a, q = a.quem, pers = q.pers, h0 = q.altura, r0 = q.raio, N = a.mundo.demo ? 9 : 32; let T = a.forte(); while ( T < 4 ) T += 4; const l = a.alvos( q.pos, 12 ); if ( l.length ) a.encara( l[ 0 ].pos );
		a.pose( [ [ - .2, 'firme', 'sai' ], [ T - 1.6, 'encara' ], [ T - .9, 'agacha', 'dois' ], [ T - .25, 'agacha' ], [ T, 'muque', 'passa' ], [ T + 1.5, 'muque' ], [ T + 2, 'queixo', 'passa' ], [ T + 2.8, null ] ] ); a.cara( { bravo: .5, sorriso: .4 }, 0, T + 2.6 ); a.firme( 0, T + N, .5 );
		a.em( .2, () => { const h = a.osso( 'head' ); a.corte( 'frente', { foco: h, dist: 1.25, batidas: 1.6, alto: h.y - q.pos.y - .12 } ); } ); a.cada( 1, T - 1, 1, i => { queixo( a, .8 + i * .4 ); k.chao.marca( 'onda', { pos: q.pos, raio: 1.2 + i, dura: 1, cor: a.T, forma: 'losango' } ); k.vultos.veste( q.pers, { cor: a.T[ 0 ], cor2: a.T[ 2 ], forca: .5, dura: 1, incha: .02 + i * .02 } ); a.som( 'carrega', { pos: q.pos, tom: 1 + i * .2 } ); } );
		const poe = f => { pers.cresce?.( f ); q.altura = h0 * f; q.raio = r0 * ( .4 + .6 * f ); }; let casca = null;
		a.em( T, () => {

			a.som( 'gigachad' ); k.tela.semCor( .97 ); k.tela.clarao( a.T[ 0 ], .6 ); a.mundo.treme?.( 1.7 ); a.mundo.tempo?.congela?.( 5 ); a.corte( 'baixo', { foco: v.copy( q.pos ).setY( q.pos.y + 2 ).clone(), dist: 5.4, batidas: 1.7, alto: .4, sobe: .1 } ); casca = k.vultos.veste( q.pers, { cor: a.T[ 0 ], cor2: a.T[ 1 ], forca: .7, incha: .008 } );
			for ( const [ R, d ] of [ [ 9, 1.8 ], [ 5.6, 1.2 ], [ 2.8, .8 ] ] ) k.chao.marca( 'onda', { pos: q.pos, raio: R, dura: d, cor: PB, forma: 'losango' } ); k.chao.marca( 'rachadura', { pos: q.pos, raio: 3.6, dura: N, entra: .1, sai: 2, cor: PB } ); k.poeira( q.pos, { n: 100, raio: 1, forma: 2, radial: .95, vel: [ 3, 8 ], tam: [ .5, 1.4 ] } ); k.cacos.solta( 'asfalto', { n: 40, pos: q.pos, raio: 1, vel: [ 3, 8 ], tam: [ .04, .16 ], vida: [ 1.4, 2.4 ] } ); k.luzes.acende( { pos: q.pos.clone().setY( q.pos.y + 2.6 ), cor: a.T[ 0 ], forca: 2.2, dura: 1.2, mestra: true, alcance: 24 } );
			a.area( q.pos, 5.5, 90, { tipo: 'especial', forca: 8, sobe: 4.6, tam: .7, forma: 'losango' } ); a.palavra( 'GIGACHAD', q.pos.clone().setY( q.pos.y + 4.1 ), { tam: .72, cor: PRETO, cor2: a.T[ 0 ], luz: 0, dura: 2.6, jeito: 'cai' } );

		} ); a.de( T, T + .45, t => poe( 1 + F.passa( t ) ) );
		const f = d => {

			if ( d.de !== q || d.op.tipo === 'especial' || a.b < T + .2 || ! d.em ) return; d.base = Math.max( d.base, 68 ); d.op = { ...d.op, tipo: 'pancada', empurra: a.longe( d.em, undefined, 10, 5 ) }; const p = a.peito( d.em ); a.som( 'golpe_giga', { pos: p } ); a.mundo.treme?.( 1.1 ); a.mundo.tempo?.congela?.( 4 ); k.estouros.estoura( { pos: p, tam: 1.35, forma: 'losango', cor: PB, dura: .9 } ); k.chao.marca( 'onda', { pos: d.em.pos, raio: 4, dura: 1, cor: PB, forma: 'losango' } ); k.faiscas( p, a.T[ 0 ], { n: 60, vel: [ 4, 13 ] } ); k.poeira( d.em.pos, { n: 40, forma: 2, radial: .95, vel: [ 2, 6 ] } ); k.luzes.acende( { pos: p, cor: a.T[ 0 ], forca: 1.5, dura: .7, mestra: true } ); a.rastro( d.em, 1.2, a.T[ 0 ], .2 );

		}; P.filtros.add( f ); a.cada( T + 2, N - 3, 1, i => { k.chao.marca( 'onda', { pos: q.pos, raio: 2.4, dura: 1, cor: PB, forma: 'losango', forca: .5 } ); if ( i % 2 === 0 ) a.mundo.treme?.( .15 ); } );
		a.em( T + N, () => { k.tela.semCor( 0 ); k.tela.clarao( a.T[ 1 ], .4 ); k.vultos.some( casca ); a.som( 'gigachad_volta' ); k.poeira( q.pos, { n: 50, raio: .8, forma: 2, radial: .9, vel: [ 1.5, 4 ] } ); } ); a.de( T + N, T + N + .6, t => poe( 2 - F.dois( t ) ) );
		a.fim( () => { P.filtros.delete( f ); poe( 1 ); q.altura = h0; q.raio = r0; k.tela.semCor( 0 ); k.vultos.some( casca ); } ); a.ate( T + N + 1 ); void sorte;

	} }

};
