// BENNET: 3 metros de cem por cento foco. Nada nele é bonito: racha o chão, puxa com garras de lava, apaga a luz. Forma: lava.
import * as THREE from 'three/webgpu';
import { clima, lim, F, sorte, CIMA } from './comum.js';
import { osso } from './ato.js';

const v = new THREE.Vector3(), w = new THREE.Vector3(), LAVA = new THREE.Color( '#ff7a1e' ), RUBRO = new THREE.Color( '#ff2a10' ), BREU = new THREE.Color( '#1c0402' ), L = [ LAVA, RUBRO, BREU ], CINZAS = new THREE.Color( '#4a2a22' );
const olho = ( p, l, s ) => { const o = p.osso.head, e = p.escala; o.updateWorldMatrix( true, false ); return s.set( l * .033 * e, p.alturaOlho - p.alturaCabeca, .112 * e ).divideScalar( e ).applyMatrix4( o.matrixWorld ); };
/** Impacto que quebra o chão: rachadura acesa, poeira, pedaços e lava espirrando */
const quebra = ( a, pos, raio, f = 1 ) => { const { k } = a; k.chao.marca( 'rachadura', { pos, raio, dura: 7, entra: .14, sai: 2, brasa: 1.5 * f, cor: L } ); k.poeira( pos, { n: 60 * f, raio: raio * .3, vel: [ 2, 5.5 ], tam: [ .4, 1.2 ], vida: [ .8, 1.8 ], forma: 2, radial: .92 } ); k.cacos.solta( 'asfalto', { n: 26 * f, pos, raio: raio * .35, vel: [ 2.5, 7 ], tam: [ .04, .15 ], vida: [ 1.2, 2.2 ] } ); k.faiscas( pos.clone().setY( pos.y + .1 ), LAVA, { n: 46 * f, cor2: RUBRO, dir: CIMA, abre: .5, vel: [ 2, 9 ], raio: raio * .3 } ); a.mundo.cidade?.quebra?.( pos, raio * .7, f ); };

export default {

	forma: 'lava',
	prepara( k ) { k.cacos.prepara( 'asfalto' ); k.chao.mat( 'rachadura' ); k.chao.mat( 'corte' ); k.chao.mat( 'onda', 'aro' ); k.feixes.mat( 'cabo' ); },

	poderes: [

		// Soco 100 Foco: atravessa a distância e acerta sempre. Quebra qualquer defesa
		{ ocupa: 1.7, palco: { dist: 3, haters: [ [ 3, 0, 'eterno' ] ], x: - 2, cam: { larg: 6.6, alt: 3.7, y: 1.55 } }, usa( a ) {

			const em = a.mira( 9 ), { k } = a, q = a.quem; if ( em ) { a.encara( em.pos ); a.leva( .55, .96, em.pos.clone().addScaledVector( a.dir, - ( 1.35 + em.raio ) ), 'entra' ); }
			a.pose( [ [ - .2, 'arremessa_prep', 'sai' ], [ .62, 'soco_prep' ], [ 1, 'soco', 'entra' ], [ 1.6, 'soco' ], [ 2.4, null ] ] ); a.cara( { bravo: 1, forca: 1, boca: .8 }, .3, 2 ); const f = k.fitas.nova( { cor: LAVA, vida: .30, forca: 1.2 } ), A = new THREE.Vector3(), B = new THREE.Vector3();
			a.de( .3, 1.2, ( t, dt ) => { a.osso( 'middle_01_r', A ); a.osso( 'lowerarm_r', B ); k.fitas.ponto( f, A.clone().setY( A.y + .16 ), A.clone().setY( A.y - .16 ) ); if ( dt ) k.fogo( A, LAVA, RUBRO, { n: 3, raio: .12, vel: [ .2, 1 ], tam: [ .12, .3 ], vida: [ .2, .4 ] } ); } );
			a.em( 1, () => { const p = em ? a.peito( em ).addScaledVector( a.dir, - em.raio * .7 ) : a.frente( 2, 0, 1.3 ); if ( em ) { a.acerta( em, 68, { tipo: 'pesado', ponto: p, congela: 4, treme: 1, luz: 1.8, tam: 1.15, cor: L, faisca: 70, dir: a.dir, empurra: a.longe( em, undefined, 8.5, 2.6 ), som: 'soco_monstro' } ); a.efeito( em, 'sem_defesa', 4 ); a.rastro( em, .9, LAVA, .3 ); } k.poeira( a.frente( .6 ), { n: 30, raio: .4 } ); quebra( a, a.frente( .5 ), 1.5, .5 ); k.tela.corre( RUBRO, 1 ); } ); a.ate( 2.6 ); void q;

		} },

		// Chute Demolidor: o hater vira bola e cruza a praça pegando fogo
		{ ocupa: 1.9, palco: { dist: 2.2, haters: [ [ 2.2, 0, 'eterno' ] ], x: - 2, cam: { larg: 7, alt: 3.7, y: 1.55, max: 11 } }, usa( a ) {

			const em = a.mira( 5 ), { k } = a; if ( em ) { a.encara( em.pos ); a.leva( .45, .95, em.pos.clone().addScaledVector( a.dir, - ( 1.15 + em.raio ) ), 'dois' ); } a.pose( [ [ - .2, 'chute_prep', 'sai' ], [ .74, 'chute_prep' ], [ 1, 'chute', 'entra' ], [ 1.45, 'chute' ], [ 2.2, null ] ] ); a.cara( { bravo: 1, forca: 1, boca: .6 }, 0, 2 );
			const f = k.fitas.nova( { cor: RUBRO, vida: .3, forca: 1.2 } ), A = new THREE.Vector3(), B = new THREE.Vector3(); a.de( .7, 1.3, () => { a.osso( 'ball_r', A ); a.osso( 'calf_r', B ); k.fitas.ponto( f, A, B.lerp( A, .35 ) ); } );
			a.em( 1, () => { if ( em ) { const p = osso( em, 'pelvis' ).addScaledVector( a.dir, - em.raio * .8 ); a.acerta( em, 84, { tipo: 'pesado', ponto: p, congela: 5, treme: 1.1, luz: 1.8, tam: 1.2, cor: L, faisca: 70, dir: v.copy( a.dir ).setY( .5 ).normalize().clone(), empurra: a.longe( em, undefined, 13, 5 ), som: 'chute_monstro' } ); a.rastro( em, 2, LAVA, .34 ); a.efeito( em, 'queimando', 4 ); a.de( 1.05, 3, ( t, dt ) => { if ( dt && t < 1 ) k.fogo( a.peito( em, v ), LAVA, RUBRO, { n: 5, raio: .25, vel: [ .2, 1 ], tam: [ .16, .42 ], vida: [ .3, .6 ] } ); } ); } k.tela.corre( LAVA, 1.1 ); quebra( a, a.frente( .2 ), 1.4, .45 ); } ); a.ate( 3.2 );

		} },

		// Cabeçada do Monstro: a testa no chão. Racha tudo em volta e ninguém fica em pé
		{ ocupa: 2.3, palco: { dist: 2.6, haters: [ [ 2.5, .2, 'eterno' ], [ 3.0, - 1.3, 'eterno' ], [ - 1.6, - 1.4, 'eterno' ] ], x: - .8, cam: { larg: 7, alt: 3.9, y: 1.5, sobe: .7 } }, usa( a ) {

			const { k } = a; a.pose( [ [ - .2, 'cabecada_prep', 'sai' ], [ .7, 'cabecada_prep' ], [ 1, 'cabecada_chao', 'entra' ], [ 1.7, 'cabecada_chao' ], [ 2.6, null ] ] ); a.cara( { bravo: 1, forca: 1, boca: 1 }, 0, 2.2 );
			a.em( 1, () => { const p = a.frente( 1.0 ); p.y = a.piso( p.x, p.z ); quebra( a, p, 4.4 * a.f, 1.3 ); a.mundo.treme?.( 1.4 ); a.som( 'cabecada_monstro' ); k.luzes.acende( { pos: p.clone().setY( p.y + .7 ), cor: LAVA, forca: 2.4 * a.f, dura: 1, mestra: true } ); k.estouros.estoura( { pos: p.clone().setY( p.y + .5 ), tam: 1.5, forma: 'lava', cor: L, dura: .8 } ); k.chao.marca( 'onda', { pos: p, raio: 6 * a.f, dura: 1.2, cor: L, forma: 'lava' } ); for ( const x of a.alvos( p, 4.6 ) ) a.acerta( x, 64, { tipo: 'pesado', congela: 4, treme: 0, luz: 0, tam: .55, cor: L, faisca: 16, empurra: a.longe( x, p, 2.4, 5.6 ), som: null } ); k.tela.corre( RUBRO, .9 ); } );
			a.em( 2, () => { const p = a.frente( 1 ); k.fogo( p, LAVA, RUBRO, { n: 40, raio: 2.2, forma: 1, dir: CIMA, abre: .2, vel: [ 1.5, 4 ], tam: [ .14, .4 ], vida: [ .3, .8 ] } ); } ); a.ate( 3 );

		} },

		// Cobrança: garras de lava saem das mãos, trazem todo mundo e cobram com juros
		{ ocupa: 3.4, palco: { dist: 3.6, haters: [ [ 3.4, .3, 'eterno' ], [ 4.2, - 1.2, 'eterno' ], [ 4, 1.5, 'eterno' ] ], x: - 2.2, cam: { larg: 8, alt: 3.9, y: 1.55 } }, usa( a ) {

			const { k } = a, l = a.alvos( a.quem.pos, 9 ).slice( 0, 5 ); if ( l.length ) a.encara( l[ 0 ].pos ); a.pose( [ [ - .2, 'puxa', 'sai' ], [ .6, 'puxa' ], [ 1, 'garra', 'entra' ], [ 1.5, 'garra' ], [ 2, 'puxa', 'entra' ], [ 2.5, 'martelo_prep' ], [ 3, 'martelo', 'entra' ], [ 3.5, 'martelo' ], [ 4.2, null ] ] ); a.cara( { bravo: 1, forca: .8, sorriso: .6 }, 0, 3.6 );
			const cabos = [], de = l.map( () => null ); a.em( .6, () => l.forEach( ( x, i ) => { const m = i % 2 ? 'hand_l' : 'hand_r', c = k.feixes.liga( 'cabo', { a: a.osso( m ), z: a.osso( m ), larg: .07, cor: LAVA, cor2: RUBRO, forca: 1, barriga: .12 } ); cabos.push( [ c, x, m, i ] ); } ) );
			a.de( .6, 3, () => { const b = a.b, t = F.sai( lim( ( b - .6 ) / .4 ) ); for ( const [ c, x, m ] of cabos ) { a.osso( m, c.v.a ); c.v.z.copy( c.v.a ).lerp( a.peito( x, v ), t ); } } );
			a.em( 1, () => { a.som( 'garras' ); for ( const x of l ) { a.acerta( x, 18, { tipo: 'leve', congela: 2, treme: .3, luz: .5, tam: .42, cor: L, faisca: 14, mestra: false } ); a.efeito( x, 'travado', 2 ); } } );
			a.de( 1.5, 2, t => l.forEach( ( x, i ) => { de[ i ] ??= x.pos.clone(); const g = ( i - ( l.length - 1 ) / 2 ) * .55, p = a.frente( 1.5 + Math.abs( g ) * .2, g * 1.6 ); a.poe( x, w.lerpVectors( de[ i ], p, t ).setY( a.piso( w.x, w.z ) + Math.sin( t * Math.PI ) * .5 ) ); } ), 'entra' ); a.em( 1.5, () => { k.tela.corre( RUBRO, .8 ); a.som( 'puxa' ); } );
			a.cada( 2, 2, .5, () => { a.mundo.cura?.( a.quem, 4 * l.length ); for ( const x of l ) k.faisca.solta( { tipo: 'pixel', n: 14, pos: a.peito( x, v ), raio: .25, dir: w.copy( a.osso( 'spine_03' ) ).sub( v ).normalize(), abre: .25, vel: [ 2, 4 ], vida: [ .3, .6 ], tam: [ .02, .05 ], cor: RUBRO, cor2: LAVA, forca: clima.luz.value } ); } );
			a.em( 3, () => { cabos.forEach( c => k.feixes.apaga( c[ 0 ], .15 ) ); const p = a.frente( 1.5 ); p.y = a.piso( p.x, p.z ); quebra( a, p, 2.8, .8 ); a.som( 'cobranca' ); k.luzes.acende( { pos: p.clone().setY( 1 ), cor: LAVA, forca: 2, dura: .8, mestra: true } ); for ( const x of l ) a.acerta( x, 60, { tipo: 'pesado', congela: 4, treme: .9, luz: 0, tam: .7, cor: L, faisca: 24, empurra: a.longe( x, undefined, 4.4, 3.4 ) } ); } ); a.fim( () => cabos.forEach( c => k.feixes.apaga( c[ 0 ], .1 ) ) ); a.ate( 4.2 );

		} },

		// Live Caiu: breu. Só os olhos dele e o medo dos outros
		{ ocupa: 1.8, palco: { dist: 3.2, haters: [ [ 3.2, .2, 'eterno' ], [ 4, - 1.1, 'eterno' ] ], x: - 2, cam: { larg: 7, alt: 3.7, y: 1.55 }, usa( p, eu ) { p.mundo.emBatidas( 4, () => p.poderes.usa( eu, 0, { livre: true, nota: 2 } ) ); } }, usa( a ) {

			const { k } = a, q = a.quem, n = 8, fitas = [ - 1, 1 ].map( () => k.fitas.nova( { cor: RUBRO, vida: .34, forca: 1.4 } ) ), e = new THREE.Vector3(), cascas = []; a.pose( [ [ - .2, 'encolhe', 'sai' ], [ .7, 'encolhe' ], [ 1, 'explode', 'entra' ], [ 1.7, 'explode' ], [ 2.4, null ] ] ); a.cara( { bravo: 1, forca: 1, boca: .9 }, .6, 2 );
			a.em( 1, () => { k.tela.clarao( LAVA, .5 ); k.tela.apaga( .965, RUBRO ); a.som( 'live_caiu' ); typeof a.mundo.hud === 'function' && a.mundo.hud( false, n ); a.mundo.treme?.( .8 ); q.multi = ( q.multi ?? 1 ) * 2; a.dobro = true; k.chao.marca( 'onda', { pos: q.pos, raio: 7, dura: 1.4, cor: L, forma: 'lava' } ); for ( const x of a.alvos( q.pos, 14 ) ) { a.efeito( x, 'medo', n ); if ( x.pers ) cascas.push( k.vultos.veste( x.pers, { cor: RUBRO, cor2: RUBRO, forca: .6 } ) ); } } );
			a.de( 1, 1 + n, ( t, dt ) => { for ( const s of [ - 1, 1 ] ) { olho( q.pers, s, e ); k.fitas.risco( fitas[ s < 0 ? 0 : 1 ], e, .035, a.mundo.camera ); if ( dt ) k.faisca.solta( { tipo: 'brilho', n: 2, pos: e, vel: [ 0, .03 ], tam: [ .07, .10 ], vida: [ .05, .09 ], cor: RUBRO, cor2: LAVA, forca: clima.luz.value * 1.6 } ); } } );
			a.cada( 2, n - 1, 1, i => { k.chao.marca( 'onda', { pos: q.pos, raio: 2.6, dura: .8, cor: L, forma: 'lava', forca: .4 } ); for ( const x of a.alvos( q.pos, 14 ) ) k.faisca.solta( { tipo: 'brilho', n: 12, pos: a.peito( x, v ), raio: .5, vel: [ .05, .3 ], tam: [ .015, .04 ], vida: [ .4, .8 ], cor: RUBRO, forca: clima.luz.value * .7 } ); a.som( 'coracao', { pos: q.pos, tom: i % 2 ? .9 : 1 } ); } );
			const volta = () => { if ( ! a.dobro ) return; a.dobro = false; q.multi /= 2; k.tela.apaga( 0 ); cascas.forEach( c => k.vultos.some( c ) ); }; a.em( 1 + n, () => { volta(); a.som( 'live_volta' ); } ); a.fim( volta );

		} }

	],

	// O fim da força: ele junta tudo num urro só e volta a ser o mais fraco do jogo
	especial: { ocupa: 3, corta: false, palco: { dist: 3, haters: [ [ 3, .1, 'eterno' ], [ 3.8, - 1.2, 'eterno' ] ], x: - 1.8, cam: { larg: 7.4, alt: 3.9, y: 1.55 }, forte: 2 }, usa( a ) {

		const { k } = a, q = a.quem, T = 2; a.pose( [ [ - .2, 'encolhe', 'sai' ], [ 1.6, 'encolhe' ], [ 2, 'explode', 'entra' ], [ 3.4, 'explode' ], [ 4.4, null ] ] ); a.cara( { bravo: 1, forca: 1, boca: 1 }, .4, 4 ); const luz = k.luzes.acende( { cor: RUBRO, forca: 1, fixa: true, mestra: true, sobe: 2, treme: .4, segue: () => a.osso( 'spine_03', w ).clone() } ); a.fim( () => k.luzes.apaga( luz ) );
		a.de( .2, T, ( t, dt ) => { if ( dt ) { k.faisca.solta( { tipo: 'faisca', n: 5, pos: a.peito( q, v ), raio: 2.4, radial: 1, vel: [ - 8, - 4 ], vida: [ .28, .45 ], tam: [ .01, .022 ], cor: LAVA, forca: clima.luz.value } ); k.fogo( a.peito( q, v ), LAVA, RUBRO, { n: 3, raio: .5, tam: [ .2, .5 ] } ); } } ); a.em( 1, () => { k.tela.apaga( .5, LAVA ); a.som( 'pele_racha' ); } );
		a.em( T, () => { quebra( a, q.pos, 4.6, 1.3 ); k.tela.apaga( 0 ); k.tela.clarao( LAVA, .7 ); a.mundo.treme?.( 1.5 ); a.som( 'urro' ); k.estouros.estoura( { pos: a.peito( q ), tam: 2.4 * a.f, forma: 'lava', cor: L, dura: 1.1 } ); for ( const [ r, f ] of [ [ 9, 'lava' ], [ 6, 'aro' ] ] ) k.chao.marca( 'onda', { pos: q.pos, raio: r, dura: 1.6, cor: L, forma: f } ); k.fogo( a.peito( q ), LAVA, RUBRO, { n: 80, raio: 1, vel: [ 2, 8 ], tam: [ .2, .6 ], vida: [ .4, 1 ] } ); for ( const x of a.alvos( q.pos, 8 ) ) a.acerta( x, 180, { tipo: 'especial', luz: 0, congela: 4, treme: 0, tam: .7, cor: L, empurra: a.longe( x, undefined, 8, 4 ) } ); } );
		a.em( T + 1, () => { k.po.solta( { tipo: 'fumaca', n: 50, pos: q.pos, raio: .9, vel: [ .5, 2 ], tam: [ .6, 1.6 ], vida: [ 1, 2.2 ], cor: BREU, cor2: CINZAS, peso: - 1 } ); a.mundo.fimBennet?.( q ); for ( const x of a.P.atos ) if ( x.trocado && x.quem === q ) x.acaba(); } ); a.ate( T + 3 ); void sorte;

	} }

};
