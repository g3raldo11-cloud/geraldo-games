// OMNI MARK: peso e velocidade. O ar vira nuvem na frente dele, o som chega atrasado, o chão paga a conta. Forma: cone de vapor.
import * as THREE from 'three/webgpu';
import { clima, lim, F, CIMA, sorte } from './comum.js';
import { osso } from './ato.js';
import { Estoque } from './objetos/junta.js';
import { vapor, soltaVapor } from './objetos/vapor.js';

const v = new THREE.Vector3(), w = new THREE.Vector3(), VAPOR = new THREE.Color( '#eef4ff' ), CEU = new THREE.Color( '#a9d4ff' ), FOGO = new THREE.Color( '#ff9a3a' ), BRASA = new THREE.Color( '#ff4a1a' ), BRANCO = new THREE.Color( '#ffffff' ), QUENTE = [ FOGO, BRASA, new THREE.Color( '#fff0c0' ) ], BAIXO = new THREE.Vector3( 0, - 1, 0 );
/** O chão cede: rachadura, placas, parede de poeira */
const cede = ( a, pos, raio, f = 1, cor = a.T, brasa = 0 ) => { const { k } = a; k.chao.marca( 'rachadura', { pos, raio, dura: 8, entra: .10, sai: 2, brasa, cor } ); k.poeira( pos, { n: 54 * f, raio: raio * .28, vel: [ 2, 6 ], tam: [ .4, 1.2 ], vida: [ .8, 1.9 ], forma: 2, radial: .94 } ); k.cacos.solta( 'concreto', { n: 24 * f, pos, raio: raio * .3, vel: [ 2, 6.5 ], tam: [ .04, .16 ], vida: [ 1.4, 2.6 ] } ); a.mundo.cidade?.quebra?.( pos, raio * .6, f ); };
/** Acompanha o corpo no ar: altura em cima do piso */
const sobe = ( a, y ) => { const q = a.quem; a.poe( q, v.set( q.pos.x, a.piso( q.pos.x, q.pos.z ) + y, q.pos.z ), false ); };

export default {

	forma: 'cone',
	prepara( k ) { this.vapores ??= new Estoque( 5, vapor ); k.cacos.prepara( 'concreto', 'asfalto' ); for ( const d of [ 'rachadura', 'corte' ] ) k.chao.mat( d ); for ( const f of [ 'aro', 'cone' ] ) k.chao.mat( 'onda', f ); k.chao.mat( 'area', 'cone' ); },
	descarta() { this.vapores?.descarta(); },

	poderes: [

		// Voo: 16 batidas no ar. O golpe leve vira mergulho
		{ ocupa: 1.6, palco: { dist: 2.8, haters: [ [ 2.6, .1, 'eterno' ] ], x: - 1.4, cam: { larg: 6.8, alt: 4.6, y: 1.25, sobe: .1 }, usa( p, eu ) { p.mundo.emBatidas( 4, () => p.poderes.golpe( eu, 'leve', { nota: 2 } ) ); } }, usa( a ) {

			const { k } = a, q = a.quem, N = a.mundo.demo ? 9 : 16, ALTO = 2.3, V = a.rec.vapores; q.voo = 0; let livre = true; a.pose( [ [ - .25, 'agacha', 'sai' ], [ .8, 'agacha' ], [ 1.05, 'pula', 'entra' ], [ 1.8, 'pula' ], [ 2.5, 'paira', 'mola' ], [ N, 'paira' ] ] ); a.cara( { bravo: .5, sorriso: .4 }, 0, 2 );
			a.em( 1, () => { cede( a, q.pos, 1.7, .7 ); k.chao.marca( 'onda', { pos: q.pos, raio: 3.4 * a.f, dura: 1, cor: a.T, forma: 'cone' } ); soltaVapor( a, V.pega(), a.peito( q ), CIMA, { tam: 1.2, dura: 1.2, forca: 1 } ); a.mundo.treme?.( .6 ); a.som( 'decola' ); a.efeito( q, 'voando', N ); k.luzes.acende( { pos: q.pos.clone().setY( q.pos.y + .4 ), cor: a.T[ 1 ], forca: .9, dura: .6 } ); } );
			const f = [ 'l', 'r' ].map( () => k.fitas.nova( { cor: VAPOR, vida: .42, forca: .5 } ) ), A = new THREE.Vector3(); a.de( 1, 1 + N, ( t, dt ) => { [ 'l', 'r' ].forEach( ( s, i ) => { a.osso( 'foot_' + s, A ); k.fitas.risco( f[ i ], A, .035, a.mundo.camera ); } ); if ( livre ) { q.voo = ALTO * F.sai( lim( ( a.b - 1 ) / 1.3 ) ) + Math.sin( a.b * Math.PI / 2 ) * .07; sobe( a, q.voo ); } if ( dt && Math.random() < .3 ) k.po.solta( { tipo: 'fumaca', n: 1, pos: a.osso( 'foot_l', A ), vel: [ .1, .5 ], tam: [ .1, .3 ], vida: [ .4, .8 ], cor: VAPOR, cor2: VAPOR, peso: .4 } ); } );
			// mergulho
			a.aoGolpear = ( tipo, nota ) => { const em = a.mira( 9, 3 ); if ( tipo !== 'leve' || ! livre || ! em || a.b > N - 1.6 ) return null; livre = false; const t = Math.round( a.b ), de = q.pos.clone(); a.encara( em.pos ); const ate = em.pos.clone().addScaledVector( a.dir, - ( .72 + em.raio ) ).setY( em.pos.y ), n0 = a.notaCrua; a.notaCrua = nota ?? n0;
				a.pose( [ [ t - .1, 'paira' ], [ t + .45, 'mergulha', 'sai' ], [ t + .9, 'mergulha' ], [ t + 1, 'joelho', 'entra' ], [ t + 1.7, 'joelho' ], [ t + 2.1, 'pula', 'entra' ], [ t + 2.8, 'paira', 'mola' ], [ N, 'paira' ] ] );
				a.de( t, t + 1, x => a.poe( q, w.lerpVectors( de, ate, x < .4 ? x * .1 : .04 + .96 * F.entra( ( x - .4 ) / .6 ) ).setY( x < .4 ? de.y + F.sai( x / .4 ) * .35 : de.y + .35 + ( ate.y - de.y - .35 ) * F.entra( ( x - .4 ) / .6 ) ), false ) ); a.em( t + .6, () => { soltaVapor( a, V.pega(), q.pos, w.copy( ate ).sub( de ).normalize().clone(), { tam: .9, dura: .7, segue: () => a.osso( 'spine_03', v ) } ); a.som( 'mergulho' ); } );
				a.em( t + 1, () => { a.acerta( em, 62, { tipo: 'pesado', congela: 4, treme: .9, luz: 1.3, tam: .95, faisca: 40, empurra: a.longe( em, undefined, 5.5, 3.6 ) } ); cede( a, ate, 2.6, .9 ); k.chao.marca( 'onda', { pos: ate, raio: 3.6 * a.f, dura: 1, cor: a.T, forma: 'cone' } ); k.tela.corre( a.T[ 1 ], .8 ); } ); a.de( t + 1.8, t + 2.9, x => { q.voo = ALTO * F.sai( x ); sobe( a, q.voo ); }, 'reta' ); a.em( t + 2.9, () => { livre = true; } ); return { batidas: 2.9 }; };
			a.em( 1 + N, () => { q.voo = 0; const y0 = q.pos.y; a.pose( [ [ 1 + N, 'pula' ], [ 2 + N, 'joelho', 'entra' ], [ 2.6 + N, 'joelho' ], [ 3.2 + N, null ] ] ); a.de( 1 + N, 2 + N, x => a.poe( q, v.set( q.pos.x, a.piso( q.pos.x, q.pos.z ) + y0 * ( 1 - x ), q.pos.z ), false ), 'entra' ); } ); a.em( 2 + N, () => { k.poeira( q.pos, { n: 30, raio: .4, vel: [ 1.5, 3.5 ], forma: 2, radial: .95 } ); k.chao.marca( 'onda', { pos: q.pos, raio: 1.8, dura: .7, cor: a.T, forma: 'cone', forca: .7 } ); a.mundo.treme?.( .3 ); a.som( 'pousa' ); } ); a.fim( () => { q.voo = 0; if ( q.pos.y > a.piso( q.pos.x, q.pos.z ) + .01 ) sobe( a, 0 ); } ); a.ate( 3.2 + N );

		} },

		// Soco Sônico: o golpe chega antes do som. O estrondo vem meia batida depois e leva o cenário junto
		{ ocupa: 1.9, palco: { dist: 2.6, haters: [ [ 2.4, 0, 'eterno' ] ], x: - 2, cam: { larg: 7, max: 12 } }, usa( a ) {

			const em = a.mira( 8 ), { k } = a, q = a.quem, V = a.rec.vapores, d = a.dir; if ( em ) { a.encara( em.pos ); d.copy( a.dir ); a.leva( .78, .98, em.pos.clone().addScaledVector( d, - ( .70 + em.raio ) ), 'entra' ); }
			a.pose( [ [ - .25, 'soco_prep', 'sai' ], [ .76, 'soco_prep' ], [ 1, 'soco', 'entra' ], [ 1.8, 'soco' ], [ 2.6, null ] ] ); a.cara( { bravo: 1, forca: .8 }, 0, 2 ); const f = k.fitas.nova( { cor: a.T[ 0 ], vida: .34, forca: 1 } ), A = new THREE.Vector3(); a.de( .7, 1.1, () => { a.osso( 'middle_01_r', A ); k.fitas.ponto( f, A.clone().setY( A.y + .07 ), A.clone().setY( A.y - .07 ) ); } );
			a.de( .1, .9, ( t, dt ) => { if ( dt ) { k.po.solta( { tipo: 'po', n: 2, pos: q.pos, raio: 1.1, forma: 2, radial: 1, vel: [ - 2.4, - 1.2 ], tam: [ .14, .4 ], vida: [ .3, .6 ], cor: VAPOR, cor2: VAPOR, peso: - .6, chao: a.piso( q.pos.x, q.pos.z ) } ); k.faisca.solta( { tipo: 'faisca', n: 2, pos: a.osso( 'hand_r', A ), raio: .5, radial: 1, vel: [ - 3, - 1.6 ], vida: [ .14, .24 ], tam: [ .006, .012 ], cor: a.T[ 1 ], forca: clima.luz.value } ); } } );
			a.em( 1, () => { const p = em ? a.peito( em ).addScaledVector( d, - em.raio * .8 ) : a.frente( 1, 0, 1.3 ); soltaVapor( a, V.pega(), p, d, { tam: 1.25 * a.f, dura: 1.2 } ); if ( em ) { a.acerta( em, 78, { tipo: 'pesado', ponto: p, congela: 5, treme: .5, luz: 1.1, tam: .9, faisca: 50, dir: d.clone(), empurra: d.clone().multiplyScalar( 15 ).setY( 1.6 ), som: 'soco_mudo' } ); a.rastro( em, 1.6, VAPOR, .30 ); } k.tela.corre( a.T[ 1 ], 1.2 ); } );
			// anéis que ficam no caminho e uma vala de poeira
			a.cada( 1.10, 3, .13, i => { const p = em ? a.peito( em ) : a.frente( 2 + i * 2, 0, 1.2 ); soltaVapor( a, V.pega(), p, d, { tam: 1 - i * .16, dura: 1.1, forca: .85 } ); } ); a.cada( 1.06, 8, .09, i => { const p = em ? em.pos : a.frente( 1 + i ); k.poeira( v.set( p.x, a.piso( p.x, p.z ), p.z ), { n: 12, raio: .3, vel: [ 1, 3 ], tam: [ .3, .8 ] } ); a.mundo.cidade?.quebra?.( p, 1, 1.5 ); } );
			a.em( 1.5, () => { const p = a.frente( .5 ); a.som( 'estrondo' ); a.mundo.treme?.( 1.2 * a.f ); k.chao.marca( 'onda', { pos: p, raio: 7 * a.f, dura: 1.2, cor: a.T, forma: 'cone' } ); k.chao.marca( 'onda', { pos: p, raio: 4.2, dura: .9, cor: [ VAPOR, a.T[ 1 ], a.T[ 0 ] ], forma: 'aro' } ); k.poeira( p, { n: 70, raio: .6, vel: [ 4, 8 ], tam: [ .4, 1 ], forma: 2, radial: .97 } ); cede( a, p, 2.4, .7 ); } ); a.ate( 3 );

		} },

		// Arrastão: agarra, deita no asfalto, risca a rua e arremessa
		{ ocupa: 4.4, palco: { dist: 2, haters: [ [ 1.8, 0, 'eterno' ] ], x: - 3, cam: { larg: 8, max: 11 } }, usa( a ) {

			const em = a.mira( 6 ); if ( ! em ) return false; const { k } = a, q = a.quem; a.encara( em.pos ); const d = a.dir, livre = a.mundo.cidade?.raio?.( a.peito( em ), d, 6.6 )?.dist ?? 6.6, L = Math.max( 1, Math.min( a.mundo.demo ? 4.2 : 6.2, livre - .5 ) ), p0 = em.pos.clone().addScaledVector( d, - ( .74 + em.raio ) ), p1 = p0.clone().addScaledVector( d, L );
			a.leva( .5, 1, p0, 'entra' ); a.leva( 1.25, 3, p1, 'dois' ); a.pose( [ [ - .2, 'agacha', 'sai' ], [ .55, 'corre' ], [ 1, 'agarra', 'entra' ], [ 1.35, 'arrasta', 'dois' ], [ 2.75, 'arrasta' ], [ 3.2, 'levanta', 'sai' ], [ 3.7, 'arremessa_prep' ], [ 4, 'arremessa', 'entra' ], [ 4.6, 'arremessa' ], [ 5.3, null ] ] ); a.cara( { bravo: 1, forca: .9 }, 0, 4.4 );
			a.em( 1, () => { a.acerta( em, 18, { tipo: 'leve', congela: 2, treme: .3, luz: .4, tam: .4, som: 'agarra' } ); em.fora = true; a.efeito( em, 'arrastado', 2.2 ); } ); a.fim( () => { em.fora = false; } );
			a.de( 1, 4, () => { const b = a.b; a.osso( 'hand_r', v ); const baixo = lim( ( b - 1.1 ) / .3 ) * lim( ( 3.4 - b ) / .3 ), y = a.piso( v.x, v.z ), x = w.set( v.x + d.x * .30, 0, v.z + d.z * .30 ); x.y = b < 3.1 ? y + ( 1 - baixo ) * Math.max( 0, v.y - y - 1.0 ) + .02 : Math.max( y, v.y - .7 ); a.poe( em, x, false ); } );
			a.em( 1.4, () => { k.chao.marca( 'corte', { pos: p0.clone().addScaledVector( d, L * .5 + .7 ), raio: L * .5 + .2, dura: 8, entra: 1.5, sai: 2, brasa: 1.1, forca: 1, curva: F.dois, cor: [ FOGO, BRASA, a.T[ 0 ] ], extra: { largo: .20, eixo: a.rumo + Math.PI } } ); a.som( 'arrasta' ); a.efeito( em, 'travado', 2.5 ); } ); const luz = k.luzes.acende( { cor: FOGO, forca: 0, fixa: true, mestra: true, treme: .5, segue: () => em.pos.clone().setY( em.pos.y + .35 ) } ); a.fim( () => k.luzes.apaga( luz ) );
			a.de( 1.4, 3, ( t, dt ) => { k.luzes.muda( luz, t < 1 ? .9 : 0 ); if ( ! dt ) return; const p = v.copy( em.pos ); p.y += .06; k.faiscas( p, FOGO, { n: 7, dir: w.copy( d ).multiplyScalar( - .8 ).setY( .55 ).normalize(), abre: .35, vel: [ 3, 9 ], cor2: BRASA } ); k.poeira( p, { n: 3, raio: .2, dir: w, vel: [ .8, 2.4 ], abre: .5, tam: [ .3, .8 ] } ); if ( Math.random() < .5 ) k.cacos.solta( 'asfalto', { n: 2, pos: p, dir: w, abre: .5, vel: [ 2, 5 ], tam: [ .03, .10 ], vida: [ .8, 1.6 ] } ); } );
			a.cada( 1.5, 3, .5, () => { a.mundo.dano( q, em, 12, { tipo: 'poder', nota: a.notaCrua } ); a.mundo.treme?.( .35 ); } );
			a.em( 4, () => { em.fora = false; a.acerta( em, 46, { tipo: 'pesado', congela: 4, treme: .8, luz: 1.3, tam: .9, faisca: 40, empurra: d.clone().multiplyScalar( 8 ).setY( 5.4 ) } ); a.rastro( em, 1.4, a.T[ 0 ], .2 ); soltaVapor( a, a.rec.vapores.pega(), a.peito( em ), w.copy( d ).setY( .6 ).normalize().clone(), { tam: .9, dura: .9 } ); k.poeira( q.pos, { n: 24 } ); k.tela.corre( a.T[ 0 ], .8 ); } ); a.ate( 5.4 ); void sorte;

		} },

		// Corpo Blindado: tranca o corpo. Quem bate nele é que sente
		{ ocupa: 1.4, palco: { dist: 1.9, haters: [ [ 1.7, 0, 'eterno' ] ], x: - .9, cam: { larg: 4.8 }, usa( p, eu ) { for ( const t of [ 2, 5 ] ) p.mundo.emBatidas( t, () => p.bobos[ 0 ].ataca( eu, 1, 30 ) ); } }, usa( a ) {

			const { k, P } = a, q = a.quem, N = 8, casca = { o: null }; a.pose( [ [ - .2, 'puxa', 'sai' ], [ .7, 'puxa' ], [ 1, 'cruza', 'entra' ], [ 1.6, 'cruza' ], ...( a.mundo.demo ? [ [ N, 'cruza' ], [ N + .8, null ] ] : [ [ 2.4, null ] ] ) ] ); a.cara( { bravo: .8, sorriso: .3 }, 0, a.mundo.demo ? N : 2.4 );
			a.em( .55, () => { casca.o = k.vultos.veste( q.pers, { cor: a.T[ 1 ], cor2: a.T[ 0 ], forca: .95, entra: .45, incha: .014 } ); } ); a.em( 1, () => { a.som( 'tranca' ); a.mundo.treme?.( .5 ); a.mundo.tempo?.congela?.( 2 ); k.chao.marca( 'onda', { pos: q.pos, raio: 2.4 * a.f, dura: .9, cor: a.T, forma: 'aro' } ); k.poeira( q.pos, { n: 26, raio: .4, vel: [ 1, 3 ], forma: 2, radial: .95 } ); k.estouros.estoura( { pos: a.peito( q ).addScaledVector( a.dir, .3 ), tam: .75, forma: 'cone', cor: [ BRANCO, a.T[ 1 ], a.T[ 0 ] ], dura: .7 } ); k.luzes.acende( { pos: a.frente( .6, 0, 1.3 ), cor: a.T[ 1 ], forca: 1, dura: .7, mestra: true } ); a.efeito( q, 'blindado', N, { fator: .2 } ); } );
			const f = d => { if ( d.em !== q || a.b < 1 || a.b > 1 + N ) return; d.base *= .2; const de = d.de, p = de ? a.peito( q ).lerp( a.peito( de ), .42 ) : a.peito( q ); k.estouros.estoura( { pos: p, tam: .62, forma: 'cone', cor: [ BRANCO, a.T[ 1 ], a.T[ 0 ] ], dura: .7 } ); k.faiscas( p, a.T[ 1 ], { n: 46, cor2: BRANCO, vel: [ 3, 9 ] } ); k.luzes.acende( { pos: p, cor: a.T[ 1 ], forca: .9, dura: .5 } ); k.chao.marca( 'onda', { pos: q.pos, raio: 1.7, dura: .7, cor: a.T, forma: 'aro' } ); a.som( 'toim', { pos: p } ); k.letras.escreve( 'TOIM', { pos: p.clone().setY( p.y + .62 ), rumo: 0, tam: .24, cor: a.T[ 1 ], cor2: a.T[ 0 ], dura: 1.1, some: .3, passo: ( o, i, n, t ) => { o.scale.multiplyScalar( F.passa( lim( t * 5 - i * .15 ) ) ); o.position.y = o.v.casa.y + t * .12 + Math.sin( t * 30 + i ) * .02 * ( 1 - lim( t ) ); } } ); if ( casca.o ) casca.o.v.b = 0; if ( de ) a.mundo.dano( q, de, 0, { tipo: 'leve', empurra: a.longe( de, undefined, 3.4, 1.4 ), direto: true } ); };
			P.filtros.add( f ); a.fim( () => { P.filtros.delete( f ); k.vultos.some( casca.o, .5 ); } ); a.ate( 1 + N );

		} },

		// Regeneração: duas fitas de luz sobem trançadas em volta dele, uma volta por batida. Levar dano corta
		{ ocupa: 1, palco: { dist: 2.4, haters: [ [ 2.6, - .6, 'eterno' ] ], x: - .5, cam: { larg: 4.6, x: - .5 } }, usa( a ) {

			const { k, P } = a, q = a.quem, N = 6, fit = [ 0, 1 ].map( i => k.fitas.nova( { cor: i ? a.T[ 1 ] : a.T[ 2 ], vida: .95, forca: 1.2 } ) ), A = new THREE.Vector3(); a.pose( [ [ - .2, 'encolhe', 'sai' ], [ .6, 'encolhe' ], [ 1.2, 'abre', 'mola' ], [ 6.4, 'abre' ], [ 7.2, null ] ] ); a.cara( { sorriso: .4, piscar: .9 }, .8, 6.6 );
			let cortou = false; const f = d => { if ( d.em === q && d.base > 0 && a.b > 1 && ! cortou ) { cortou = true; a.som( 'corta_cura' ); k.pixels( a.peito( q ), a.T[ 1 ], { n: 50, raio: .5, vel: [ 1, 3 ] } ); k.tela.corre( a.T[ 2 ], .5 ); a.acaba(); k.corpo.solta( q.pers, .3 ); } }; P.filtros.add( f ); a.fim( () => P.filtros.delete( f ) );
			const alt = ( q.altura ?? 1.85 ) + .25, luz = k.luzes.acende( { cor: a.T[ 1 ], forca: .55, fixa: true, segue: () => { const t = a.b % 1; return A.set( q.pos.x + Math.cos( a.b * 6.3 ) * .5, q.pos.y + .2 + t * alt, q.pos.z + Math.sin( a.b * 6.3 ) * .5 ).clone(); } } ); a.fim( () => k.luzes.apaga( luz ) );
			a.de( 1, 1 + N, () => { const t = a.b % 1, g = t * Math.PI * 2.6 + Math.floor( a.b ) * 1.2; fit.forEach( ( x, i ) => { const h = g + i * Math.PI, r = .52 - .10 * Math.sin( t * Math.PI ); if ( t < .05 && x.v0 !== Math.floor( a.b ) ) { x.v0 = Math.floor( a.b ); x.n = 0; } A.set( q.pos.x + Math.cos( h ) * r, q.pos.y + .04 + F.sai( t ) * alt, q.pos.z + Math.sin( h ) * r ); k.fitas.ponto( x, v.copy( A ).setY( A.y + .075 ), w.copy( A ).setY( A.y - .075 ) ); k.brilhos( A, i ? a.T[ 1 ] : a.T[ 2 ], { n: 2, vel: [ .05, .3 ], vida: [ .4, .9 ], tam: [ .015, .04 ] } ); } ); } );
			a.cada( 1, N, 1, i => { a.mundo.cura?.( q, ( q.vidaMax ?? 100 ) * .04 ); k.chao.marca( 'onda', { pos: q.pos, raio: 1.5, dura: .8, cor: [ a.T[ 1 ], a.T[ 2 ], a.T[ 0 ] ], forma: 'aro', forca: .7 } ); k.vultos.veste( q.pers, { cor: a.T[ 1 ], cor2: a.T[ 2 ], dura: .8, sai: .7, forca: .75, incha: .01 } ); a.som( 'cura', { pos: q.pos, tom: 1 + i * .1 } ); } ); a.ate( 1 + N + .4 );

		} }

	],

	// Queda Orbital: sobe até sumir, vê o bairro inteiro e volta como meteoro no tempo forte
	especial: { ocupa: 6, corta: false, palco: { dist: 3, haters: [ [ 2.6, .4, 'eterno' ], [ 3.4, - 1.1, 'eterno' ], [ 1.2, - 1.6, 'eterno' ] ], x: - 1.4, cam: { larg: 8, alt: 4.6, y: 1.7, sobe: .5, segue: false, max: 10 }, forte: 0 }, usa( a ) {

		const { k } = a, q = a.quem, V = a.rec.vapores, l = a.alvos( q.pos, 10 ); let T = a.forte(); while ( T < 4 ) T += 4; const onde = new THREE.Vector3(); if ( l.length ) { l.forEach( x => onde.add( x.pos ) ); onde.divideScalar( l.length ); } else onde.copy( a.frente( 4 ) ); a.encara( onde ); onde.addScaledVector( a.dir, l.length ? - 1.1 : 0 ); onde.y = a.piso( onde.x, onde.z ); const de = q.pos.clone(), ALT = 75, lado = a.dir.negate().multiplyScalar( 9 );
		a.pose( [ [ - .2, 'agacha', 'sai' ], [ .8, 'agacha' ], [ 1.05, 'pula', 'entra' ], [ 1.6, 'paira' ], [ T - 1.5, 'paira' ], [ T - 1, 'mergulha', 'sai' ], [ T - .05, 'mergulha' ], [ T, 'joelho', 'entra' ], [ T + 2, 'joelho' ], [ T + 3, 'firme' ], [ T + 3.8, null ] ] ); a.cara( { bravo: 1, forca: 1 }, 0, T + 2 );
		a.em( 1, () => { cede( a, de, 2.6, 1 ); soltaVapor( a, V.pega(), a.peito( q ), CIMA, { tam: 1.7, dura: 1.3 } ); k.chao.marca( 'onda', { pos: de, raio: 5, dura: 1.1, cor: a.T, forma: 'cone' } ); a.mundo.treme?.( .8 ); a.som( 'decola' ); if ( ! a.mundo.demo ) a.corte( 'baixo', { foco: de.clone().setY( de.y + 2 ), dist: 4.5, batidas: 1, alto: .3, sobe: 5 } ); } );
		const f = k.fitas.nova( { cor: VAPOR, vida: .5, forca: .8 } ); a.de( 1, 2, t => { a.poe( q, v.copy( de ).setY( de.y + ALT * t * t ), false ); k.fitas.risco( f, a.osso( 'pelvis', w ), .30, a.mundo.camera ); }, 'reta' );
		// lá de cima dá para ver Perdizes inteira
		a.em( 2, () => { const c = a.peito( q ); k.faisca.solta( { tipo: 'brilho', n: 1, pos: v.set( de.x, de.y + 14, de.z - 6 ), vel: [ 0, .01 ], tam: [ .5, .5 ], vida: [ .3, .3 ], cor: BRANCO, forca: clima.luz.value * 2 } ); a.som( 'ceu' ); if ( ! a.mundo.demo ) a.mundo.corte?.( { pos: c.clone().add( v.set( 1.5, 2.6, 2.2 ) ), olha: c.clone().setY( c.y - 3 ), batidas: Math.min( 4, T - 3 ) } ); } );
		a.em( T - 1.6, () => { k.chao.marca( 'area', { pos: onde, raio: 5.5, dura: 1.7, entra: 1.4, sai: .1, cor: QUENTE, forma: 'cone', forca: .8 } ); a.som( 'assobio' ); a.em( T - 1, () => a.corte( 'baixo', { foco: onde.clone().setY( onde.y + 1.2 ), dist: a.mundo.demo ? 11 : 9, batidas: a.mundo.demo ? .92 : 3, alto: .7, vira: a.mundo.demo ? .9 : 0, sobe: a.mundo.demo ? 3 : 1.6 } ) ); } );
		const luz = k.luzes.acende( { cor: FOGO, forca: 0, fixa: true, mestra: true, alcance: 40, segue: () => a.osso( 'spine_03', w ).clone() } ), g = k.fitas.nova( { cor: FOGO, vida: .55, forca: 1.4 } ); a.fim( () => k.luzes.apaga( luz ) );
		a.de( T - 1, T, ( t, dt ) => { v.copy( onde ).add( w.copy( lado ).multiplyScalar( ( 1 - t ) * 1.3 ) ).setY( onde.y + ( 1 - t ) * 26 ); a.poe( q, v, false ); a.osso( 'spine_03', w ); k.fitas.risco( g, w, .62, a.mundo.camera ); k.luzes.muda( luz, t < 1 ? 1.5 + t * 2 : 0 ); if ( dt && t < 1 ) { k.fogo( w, FOGO, BRASA, { n: 9, raio: .35, vel: [ .2, 1.4 ], tam: [ .35, .95 ], vida: [ .3, .7 ] } ); k.fumaca( w, { n: 2, raio: .4, tam: [ .5, 1.3 ] } ); k.faiscas( w, FOGO, { n: 6, raio: .3, vel: [ .5, 3 ] } ); } }, 'reta' );
		a.em( T - .55, () => soltaVapor( a, V.pega(), q.pos, w.copy( onde ).sub( q.pos ).normalize().clone(), { tam: 2, dura: .55, segue: () => a.osso( 'spine_03', v ) } ) );
		a.em( T, () => {

			const p = onde.clone(); a.poe( q, p ); a.som( 'meteoro' ); a.mundo.tempo?.congela?.( 5 ); cede( a, p, 6.4 * a.f, 2, QUENTE, 1.7 ); k.chao.marca( 'queimado', { pos: p, raio: 3.4, dura: 9, entra: .1, sai: 2, forca: .85, cor: QUENTE } ); for ( const [ r, f, d ] of [ [ 10, 'cone', 1.6 ], [ 7, 'aro', 1.1 ] ] ) k.chao.marca( 'onda', { pos: p, raio: r * a.f, dura: d, cor: QUENTE, forma: f } );
			k.poeira( p, { n: 150, raio: 1.2, vel: [ 5, 12 ], tam: [ .7, 2.1 ], vida: [ 1, 2.6 ], forma: 2, radial: .95 } ); k.poeira( p, { n: 40, raio: .8, vel: [ 3, 9 ], tam: [ .5, 1.4 ], vida: [ .9, 2 ], dir: CIMA, abre: .4, forma: 1 } ); k.cacos.solta( 'concreto', { n: 60, pos: p, raio: 1.6, vel: [ 4, 11 ], tam: [ .06, .28 ], vida: [ 1.8, 3.2 ] } ); k.faiscas( p.clone().setY( p.y + .3 ), FOGO, { n: 140, cor2: BRASA, vel: [ 5, 15 ], raio: .8 } ); k.fogo( p, FOGO, BRASA, { n: 70, raio: 2.2, forma: 1, vel: [ 1, 5 ], tam: [ .3, .8 ], vida: [ .4, 1.1 ] } );
			k.estouros.estoura( { pos: p.clone().setY( p.y + .9 ), tam: 2.4 * a.f, forma: 'cone', cor: QUENTE, dura: 1 } ); k.luzes.acende( { pos: p.clone().setY( p.y + 1.6 ), cor: FOGO, forca: 4 * a.f, dura: 1.6, mestra: true, alcance: 40 } ); k.tela.clarao( QUENTE[ 2 ], .7 ); k.tela.corre( FOGO, 1.4 ); a.mundo.treme?.( 2 ); soltaVapor( a, V.pega(), p.clone().setY( p.y + .8 ), BAIXO, { tam: 3.4, dura: 1.3 } );
			for ( const x of a.alvos( p, 7.5 ) ) a.acerta( x, 280, { tipo: 'especial', congela: 0, treme: 0, luz: 0, tam: .7, cor: QUENTE, empurra: a.longe( x, p, 6.5, 6.5 ), som: null } );

		} );
		a.em( T + 1, () => k.fogo( onde, FOGO, BRASA, { n: 30, raio: 2.4, forma: 1, vel: [ .5, 2 ], tam: [ .15, .4 ] } ) ); a.fim( () => { if ( q.pos.y > a.piso( q.pos.x, q.pos.z ) + .5 ) a.poe( q, onde ); } ); a.ate( T + 4 );

	} }

};
