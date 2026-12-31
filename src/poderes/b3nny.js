// B3NNY: zero foco. Tudo dá um pouco errado, e o corpo dele conta a piada. Forma: estouro fofo de desenho.
import * as THREE from 'three/webgpu';
import { clima, lim, F, sorte, CIMA } from './comum.js';
import { tecla } from './objetos/tecla.js';
import { osso } from './ato.js';

const v = new THREE.Vector3(), w = new THREE.Vector3(), PELE = new THREE.Color( '#ff3a14' ), LAVA = new THREE.Color( '#ff7a1e' ), BREU = new THREE.Color( '#2a0502' ), PENA = new THREE.Color( '#b98f7c' ), OURO = new THREE.Color( '#ffc21f' ), LAVAS = [ LAVA, PELE, BREU ];

export default {

	forma: 'fofo',
	async prepara( k, P ) { this.tecla ??= tecla(); k.cacos.prepara( 'pena', 'moeda', 'asfalto' ); k.chao.mat( 'rachadura' ); k.chao.mat( 'onda', 'aro' ); k.chao.mat( 'onda', 'lava' ); k.estouros.mat( 'lava' ); k.estouros.mat( 'pixel' ); await k.letras.apronta( 'F0FOCO1!POF' ); await P.traz( 'bennet' ); await P.prepara( 'bennet' ); },
	descarta() { this.tecla?.traverse( o => o.geometry?.dispose() ); },

	poderes: [

		// Soco 00 Foco: torto. Um em cada dez entra de verdade, e ninguém fica mais espantado do que ele
		{ ocupa: 1.6, palco: { dist: 1.35, haters: [ [ 1.35, 0, 'eterno' ] ], cam: { larg: 4.4 }, usa( p, eu ) { eu.vezFoco = ( ( eu.vezFoco ?? 1 ) + 1 ) % 3; eu.focoCerto = eu.vezFoco === 1; } }, usa( a ) {

			const em = a.mira( 3 ), { k } = a, q = a.quem, cheio = q.focoCerto ?? Math.random() < .1; if ( em ) { a.encara( em.pos ); if ( em.pos.distanceTo( q.pos ) > 1.2 ) a.leva( .5, 1, em.pos.clone().addScaledVector( a.dir, - ( .68 + em.raio ) ), 'dois' ); }
			if ( cheio ) {

				a.pose( [ [ - .2, 'soco_prep', 'sai' ], [ .75, 'soco_prep' ], [ 1, 'soco', 'entra' ], [ 1.7, 'soco' ], [ 2.5, null ] ] ); a.cara( { bravo: 1, forca: .8 }, 0, 1.1 ); a.cara( { surpresa: 1, boca: .7 }, 1.12, 2.6 ); a.cada( .25, 3, .25, i => k.brilhos( a.osso( 'hand_r' ), OURO, { n: 8 + i * 5, vel: [ .2, 1.2 ], vida: [ .15, .35 ] } ) );
				a.em( 1, () => { const p = em ? a.peito( em ).addScaledVector( a.dir, - em.raio * .8 ) : a.frente( 1.1, 0, 1.25 ); if ( em ) a.acerta( em, 68, { tipo: 'pesado', ponto: p, congela: 4, treme: .8, luz: 1.4, tam: 1.0, faisca: 50, forma: 'estrela', cor: [ a.T[ 2 ], a.T[ 1 ], a.T[ 0 ] ], empurra: a.longe( em, undefined, 5, 2 ), som: 'foco_cheio' } ); k.tela.corre( OURO, .9 ); k.letras.escreve( '100 FOCO!', { pos: a.frente( .7, 0, 2.15 ), rumo: a.rumo - Math.PI / 2 + ( Math.cos( a.rumo - Math.PI / 2 ) < 0 ? Math.PI : 0 ), tam: .34, cor: OURO, cor2: BREU, luz: .25, dura: 1.9, some: .2, passo: ( o, i, n, t ) => { const e = F.passa( lim( t * 4 - i * .12 ) ); o.scale.multiplyScalar( Math.max( .01, e ) ); o.position.y = o.v.casa.y + Math.sin( t * 6 + i * .7 ) * .02 + t * .06; } } ); } );

			} else {

				a.pose( [ [ - .25, 'chama', 'sai' ], [ .4, 'puxa' ], [ .78, 'puxa' ], [ 1, 'torto', 'entra' ], [ 1.45, 'torto*', 'mola' ], [ 1.9, 'tonto' ], [ 2.4, null ] ] ); a.cara( { forca: 1, bravo: .4 }, 0, 1.05 ); a.cara( { surpresa: .8, sorriso: .3 }, 1.05, 2.3 ); const r0 = a.rumo; a.de( 1, 1.6, t => a.vira( r0 + Math.sin( t * Math.PI ) * .5 ) );
				a.em( 1, () => { const p = em ? a.peito( em ).addScaledVector( a.dir, - em.raio * .9 ) : a.frente( .9, 0, 1.2 ); if ( em ) a.acerta( em, 20, { tipo: 'leve', ponto: p, congela: 1, treme: .1, luz: .25, tam: .30, faisca: 0, som: 'soco_buzina', empurra: a.longe( em, undefined, .5, .2 ) } ); k.po.solta( { tipo: 'fumaca', n: 7, pos: p, vel: [ .3, 1 ], tam: [ .12, .28 ], vida: [ .4, .9 ], cor: a.T[ 0 ], cor2: a.T[ 1 ], peso: - .3 } ); k.letras.escreve( 'POF', { pos: p.clone().add( v.set( 0, .38, .12 ) ), rumo: 0, tam: .20, cor: a.T[ 0 ], cor2: BREU, dura: 1, some: .3, passo: ( o, i, n, t, dt ) => { o.scale.multiplyScalar( F.passa( lim( t * 5 ) ) ); o.position.y = o.v.casa.y + Math.sin( Math.min( t, 1 ) * 2 ) * .12 - t * t * .3; o.rotation.z = ( i - 1 ) * - .25 + t * ( i - 1 ) * - .5; void dt; } } ); a.som( 'buzininha' ); } );

			}
			a.ate( 2.6 );

		} },

		// Chute Merda: o hater vai longe, e ele escorrega no próprio embalo
		{ ocupa: 3, palco: { dist: 1.5, haters: [ [ 1.5, 0, 'eterno' ] ], x: - 1.1, cam: { larg: 5.4 } }, usa( a ) {

			const em = a.mira( 3.4 ), { k } = a; if ( em ) { a.encara( em.pos ); a.leva( .35, .95, em.pos.clone().addScaledVector( a.dir, - ( .74 + em.raio ) ), 'dois' ); }
			a.pose( [ [ - .2, 'puxa', 'sai' ], [ .7, 'chute_prep' ], [ 1, 'chute_torto', 'entra' ], [ 1.18, 'chute_torto' ], [ 1.62, 'escorrega', 'sai' ], [ 2, 'sentado', 'entra' ], [ 2.9, 'sentado' ], [ 3.5, 'agacha' ], [ 3.9, null ] ] ); a.cara( { bravo: .8, forca: 1 }, 0, 1.1 ); a.cara( { surpresa: 1, boca: .8 }, 1.15, 2 ); a.cara( { surpresa: .3, forca: .7 }, 2, 3.6 );
			a.em( 1, () => { if ( em ) { a.acerta( em, 38, { tipo: 'pesado', ponto: osso( em, 'pelvis' ).addScaledVector( a.dir, - em.raio ), congela: 3, treme: .4, luz: .8, tam: .66, faisca: 22, som: 'chute', empurra: a.longe( em, undefined, 7, 2.6 ) } ); a.rastro( em, .9, a.T[ 1 ], .16 ); } k.poeira( a.frente( .5 ), { n: 14 } ); } );
			// o pé de apoio desliza: risco no chão, gotas e o tombo no tempo
			a.em( 1.2, () => { k.chao.marca( 'corte', { pos: a.frente( .35 ), raio: .7, dura: 4, entra: .3, sai: 1, forca: .5, cor: [ BREU, BREU, BREU ], extra: { largo: .05, eixo: a.rumo } } ); k.poeira( a.quem.pos, { n: 10, raio: .2 } ); a.som( 'escorrega' ); } );
			a.em( 2, () => { a.mundo.treme?.( .3 ); k.corpo.baque( a.quem.pers, 1 ); k.poeira( a.quem.pos, { n: 34, raio: .35, vel: [ 1, 2.6 ], radial: .95 } ); k.estouros.estoura( { pos: a.quem.pos.clone().setY( a.quem.pos.y + .22 ), tam: .5, forma: 'fofo', cor: [ a.T[ 0 ], a.T[ 1 ], a.T[ 2 ] ], dura: .6 } ); k.chao.marca( 'onda', { pos: a.quem.pos, raio: 1.4, dura: .7, cor: a.T, forma: 'fofo', forca: .7 } ); a.som( 'tombo' ); a.tonteia( a.quem, 1.3 ); } ); a.ate( 4 );

		} },

		// Cabeça de Rola: cabeçada seca, pena para todo lado, os dois tontos
		{ ocupa: 2.4, palco: { dist: 1.3, haters: [ [ 1.3, 0, 'eterno' ] ], cam: { larg: 4.2 } }, usa( a ) {

			const em = a.mira( 3.2 ), { k } = a; if ( ! em ) return false; a.encara( em.pos ); const perto = em.pos.clone().addScaledVector( a.dir, - ( .56 + em.raio ) ); a.leva( .55, 1, perto, 'entra' );
			a.pose( [ [ - .2, 'cabecada_prep', 'sai' ], [ .72, 'cabecada_prep' ], [ 1, 'cabecada', 'entra' ], [ 1.14, 'cabecada' ], [ 1.45, 'tonto', 'passa' ], [ 1.9, 'tonto*' ], [ 2.35, 'tonto' ], [ 2.8, null ] ] ); a.cara( { bravo: 1, forca: 1 }, 0, 1.1 ); a.cara( { surpresa: .7, boca: .5, piscar: .5 }, 1.1, 2.4 );
			a.em( 1, () => { const p = a.osso( 'head' ).lerp( osso( em, 'head' ), .55 ); p.y += .06; a.acerta( em, 48, { tipo: 'pesado', ponto: p, congela: 4, treme: .5, luz: 1, tam: .74, faisca: 16, som: 'cabecada', empurra: a.longe( em, undefined, 1.6, .6 ) } ); a.efeito( em, 'travado', 1, { tonto: true } ); a.efeito( a.quem, 'travado', 1, { tonto: true } ); a.leva( a.b, a.b + .35, perto.clone().addScaledVector( a.dir, - .32 ) );
				k.cacos.solta( 'pena', { n: 34 * a.f, pos: p, vel: [ 1.2, 4 ], tam: [ .07, .14 ], vida: [ 1.4, 2.8 ], raio: .12, sobe: 1 } ); k.po.solta( { tipo: 'fumaca', n: 12, pos: p, vel: [ .4, 1.8 ], tam: [ .16, .4 ], vida: [ .4, 1 ], cor: PENA, cor2: a.T[ 0 ], peso: - .2 } ); a.som( 'revoada' ); a.tonteia( em, 1.2 ); a.tonteia( a.quem, 1.2 ); } ); a.ate( 3.4 );

		} },

		// Rasteira de Caloteiro: derruba, a carteira do hater abre, e ele some correndo sem pagar
		{ ocupa: 1.6, palco: { dist: 1.7, haters: [ [ 1.7, 0, 'eterno' ] ], x: - 1.3, cam: { larg: 5.8 } }, usa( a ) {

			const em = a.mira( 3.6 ), { k } = a, q = a.quem; if ( em ) { a.encara( em.pos ); a.leva( .4, 1, em.pos.clone().addScaledVector( a.dir, - ( .66 + em.raio ) ), 'dois' ); }
			const corrida = []; for ( let i = 0; i < 8; i ++ ) corrida.push( [ 2 + i * .5, i % 2 ? 'corre*' : 'corre' ] ); a.pose( [ [ - .2, 'rasteira_prep', 'sai' ], [ .7, 'rasteira_prep' ], [ 1, 'rasteira', 'entra' ], [ 1.35, 'rasteira' ], [ 1.7, 'puxa' ], ...( a.mundo.demo ? corrida : [] ), [ a.mundo.demo ? 6.4 : 2.2, null ] ] ); a.cara( { sorriso: 1, bravo: .5 }, 0, 6 );
			const A = new THREE.Vector3(), B = new THREE.Vector3(), f = k.fitas.nova( { cor: a.T[ 1 ], vida: .3 } ); a.de( .8, 1.4, () => { a.osso( 'foot_r', A ); a.osso( 'calf_r', B ); k.fitas.ponto( f, A, B.lerp( A, .5 ) ); } );
			a.em( 1, () => { k.poeira( a.frente( .6 ), { n: 36, raio: .5, vel: [ 1.4, 3.6 ], forma: 2, radial: .9 } ); k.chao.marca( 'onda', { pos: q.pos, raio: 1.9, dura: .8, cor: a.T, forma: 'fofo', forca: .8 } ); if ( ! em ) return; const p = osso( em, 'pelvis' ).setY( em.pos.y + .25 ); a.acerta( em, 44, { tipo: 'pesado', ponto: p, congela: 3, treme: .45, luz: .8, tam: .6, som: 'rasteira', empurra: a.longe( em, undefined, 1.4, 4.4 ) } ); a.efeito( em, 'caido', 2 ); } );
			// as moedas saltam do hater, param no ar e voam para o bolso dele
			a.em( 1.12, () => { if ( ! em ) return; const n = 3 + Math.floor( Math.random() * 5 ); a.mundo.moedas?.( q, n, em ); const p = a.peito( em ); k.cacos.solta( 'moeda', { n: 22 * a.f, pos: p, vel: [ 2, 5 ], tam: [ .045, .07 ], vida: [ 1.2, 2.2 ], sobe: 1.5 } ); k.brilhos( p, OURO, { n: 24, vel: [ .6, 2.4 ] } ); a.som( 'moedas' ); } );
			a.cada( 1.5, 5, .22, i => { if ( ! em ) return; k.faisca.solta( { tipo: 'icone', figura: 7, n: 2, pos: a.peito( em, v ), raio: .25, dir: w.copy( q.pos ).sub( v ).setY( 1 ).normalize(), abre: .2, vel: [ 3, 5 ], vida: [ .3, .45 ], tam: [ .06, .09 ], cor: OURO, forca: clima.tinta.value * 1.2 } ); a.som( 'moeda', { pos: q.pos, tom: 1 + i * .12 } ); } );
			a.em( 2, () => { a.efeito( q, 'rapido', 4, { fator: 1.6 } ); k.tela.corre( a.T[ 1 ], .5 ); a.som( 'corre' ); if ( a.mundo.demo ) { const r = a.rumo; a.vira( r + Math.PI ); const c = q.pos.clone(), e = c.clone().addScaledVector( a.dir, 1.3 ); a.leva( 2, 3.4, e, 'dois' ); a.em( 3.45, () => a.vira( r ) ); a.leva( 3.5, 6, c, 'dois' ); } } );
			a.cada( 2, 8, .5, i => { k.poeira( q.pos, { n: 7, raio: .1, tam: [ .14, .34 ], vida: [ .4, .8 ] } ); k.vultos.congela( q.pers, { jeito: 'filme', cor: a.T[ i % 3 ], cor2: a.T[ 1 ], dura: .6, forca: .4 } ); if ( i % 2 ) k.cacos.solta( 'moeda', { n: 1, pos: a.osso( 'pelvis' ), vel: [ .6, 1.4 ], tam: [ .045, .06 ], vida: [ 1, 1.6 ] } ); } ); a.ate( 6.6 );

		} },

		// F Live: uma tecla F do tamanho de uma mesa cai do céu. Ele aperta, a live cai e os haters travam
		{ ocupa: 2, palco: { dist: 3, haters: [ [ 2.7, .3, 'eterno' ], [ 3.5, - .9, 'eterno' ], [ 3.7, 1.3, 'eterno' ] ], x: - 1.6, cam: { larg: 6.6, x: .2 } }, usa( a ) {

			const { k } = a, g = a.rec.tecla, onde = a.frente( 1.22 ), T = a.T; onde.y = a.piso( onde.x, onde.z ); a.pose( [ [ - .2, 'aponta_ceu', 'sai' ], [ .55, 'aponta_ceu' ], [ .82, 'martelo_prep' ], [ 1, 'bate_chao', 'entra' ], [ 1.7, 'bate_chao' ], [ 2.2, 'chama' ], [ 3.2, 'chama' ], [ 3.7, null ] ] ); a.cara( { surpresa: .4, sorriso: 1 }, 0, 1 ); a.cara( { sorriso: 1, bravo: .3 }, 1, 4 );
			k.objeto( g, ( o, dt ) => { const b = a.b, c = F.entra( lim( ( b - .1 ) / .52 ) ), s = lim( ( 5.2 - b ) * 3 ); o.position.set( onde.x, onde.y + ( 1 - c ) * 4.6, onde.z ); o.rotation.set( ( 1 - c ) * .5, a.rumo + Math.PI, ( 1 - c ) * - .4 ); o.scale.setScalar( Math.max( .001, s * .80 ) ); const ap = b < 1 ? F.entra( lim( ( b - .92 ) / .08 ) ) : 1 - F.mola( lim( ( b - 1.6 ) / .5 ) ); o.capa.position.y = .20 - ap * .17; const q = b > .62 ? Math.exp( - ( b - .62 ) * 9 ) * .18 : 0; o.scale.y *= 1 - q; void dt; return ! a.vivo; } );
			a.em( .62, () => { k.poeira( onde, { n: 50, raio: .7, vel: [ 1.4, 3.4 ], forma: 2, radial: .95 } ); a.mundo.treme?.( .5 ); a.som( 'tecla_cai' ); k.cacos.solta( 'asfalto', { n: 12, pos: onde, raio: .7, vel: [ 1.5, 3.5 ], tam: [ .02, .06 ], vida: [ .8, 1.4 ] } ); } );
			a.em( 1, () => {

				const p = onde.clone().setY( onde.y + .5 ), l = a.alvos( a.quem.pos, 14 ); a.mundo.tempo?.congela?.( 3 ); a.mundo.treme?.( .7 ); a.som( 'live_caiu' ); ( typeof a.mundo.hud === 'function' ) && a.mundo.hud( false, 4 ); k.luzes.acende( { pos: p.clone().setY( p.y + .5 ), cor: T[ 1 ], forca: 1.6 * a.f, dura: .9, mestra: true } ); for ( const [ r, f, d ] of [ [ 8, 'pixel', 1.5 ], [ 5, 'aro', 1 ] ] ) k.chao.marca( 'onda', { pos: onde, raio: r * a.f, dura: d, cor: T, forma: f } );
				k.tela.semCor( .85, { varre: 0 } ); a.em( a.b + .5, () => k.tela.semCor( 0 ) ); k.tela.clarao( T[ 0 ], .4 ); k.pixels( p, T[ 1 ], { n: 60, raio: .5, vel: [ 2, 6 ], cor2: T[ 0 ] } ); k.faisca.solta( { tipo: 'icone', figura: 11, n: 26 * a.f, pos: p, raio: .5, dir: CIMA, abre: .6, vel: [ 2, 6 ], tam: [ .09, .20 ], vida: [ .8, 1.8 ], cor: T[ 0 ], cor2: T[ 1 ], forca: clima.tinta.value, peso: 1.6 } );
				for ( const x of l ) { a.efeito( x, 'travado', 4, { sinal: 'F' } ); const h = osso( x, 'head' ); k.letras.escreve( 'F', { pos: h.setY( h.y + .62 ), rumo: 0, tam: .46, cor: T[ 1 ], cor2: BREU, luz: .18, dura: 4, some: .2, passo: ( o, i, n, t ) => { o.scale.multiplyScalar( F.passa( lim( t * 3 ) ) ); o.rotation.y = F.dois( lim( ( t % 1 - .45 ) * 2.4 ) ) * Math.PI * 2; o.position.y = o.v.casa.y + Math.abs( Math.sin( t * Math.PI ) ) * .06; } } ); k.pixels( a.peito( x ), T[ 0 ], { n: 26, raio: .4, vel: [ .2, 1 ], vida: [ .6, 1.4 ], peso: 0 } ); }

			} );
			a.cada( 2, 3, 1, () => k.chao.marca( 'onda', { pos: onde, raio: 3.4, dura: .8, cor: T, forma: 'pixel', forca: .45 } ) ); a.ate( 5.4 );

		} }

	],

	// Virar BENNET: cada batida abre mais uma rachadura; no tempo forte a casca estoura e o monstro nasce
	especial: { ocupa: 6, corta: false, palco: { dist: 3.4, haters: [ [ 3.2, .2, 'eterno' ], [ 4.2, - 1, 'eterno' ] ], x: - 1.7, cam: { larg: 7.4, alt: 4, y: 1.5, sobe: .5 }, forte: 0 }, usa( a ) {

		const { k, P } = a, q = a.quem, b3 = q.pers, monstro = P.trazidos?.bennet, T = 4, curto = a.mundo.demo ? 9 : 48; if ( monstro ) b3.rachaCom?.( monstro );
		a.pose( [ [ - .2, 'encolhe', 'sai' ], [ 1, 'encolhe' ], [ 1.5, 'tomado', 'mola' ], [ 3.6, 'tomado' ], [ 3.95, 'encolhe', 'entra' ] ] ); const luz = k.luzes.acende( { cor: PELE, forca: .2, fixa: true, mestra: true, treme: .35, segue: () => a.osso( 'spine_03', w ).clone() } ); a.fim( () => k.luzes.apaga( luz ) );
		a.de( 0, T, t => { const n = Math.floor( t * 4 ), f = lim( n / 4 + F.passa( lim( ( t * 4 - n ) * 3 ) ) * .25 ); if ( b3.racha ) b3.racha.value = Math.pow( f, 1.3 ); b3.tremor = f * f; b3.cara = { bravo: f, forca: f, boca: lim( f * 1.6 - .4, 0, .9 ), surpresa: Math.max( 0, .7 - f * 2 ) }; k.luzes.muda( luz, .2 + f * 1.3 ); } );
		a.em( .05, () => { k.tela.apaga( .5, LAVA ); a.som( 'pele_racha' ); } ); a.cada( 0, 4, 1, i => { const p = a.peito( q ); k.faiscas( p, LAVA, { n: 18 + i * 12, cor2: PELE, vel: [ 1, 4 + i * 2 ] } ); k.chao.marca( 'onda', { pos: q.pos, raio: 1.6 + i * .8, dura: .9, cor: LAVAS, forma: 'lava' } ); a.mundo.treme?.( .2 + i * .2 ); k.corpo.baque( b3, 1 ); a.som( 'racha', { pos: q.pos, tom: .8 + i * .12 } ); if ( i ) k.cacos.solta( 'asfalto', { n: 8, pos: q.pos, raio: .9, vel: [ .6, 1.6 ], tam: [ .03, .09 ], vida: [ 1, 1.8 ], sobe: 1 } ); } ); a.em( 1, () => k.chao.marca( 'rachadura', { pos: q.pos, raio: 2.6, dura: 9, entra: 3, sai: 2, brasa: 1.6, cor: LAVAS } ) );
		a.de( .5, T, ( t, dt ) => { if ( dt ) { k.faisca.solta( { tipo: 'faisca', n: 3, pos: a.peito( q, v ), raio: 1.5, radial: 1, vel: [ - 5, - 2.6 ], vida: [ .25, .4 ], tam: [ .008, .016 ], cor: LAVA, forca: clima.luz.value } ); if ( Math.random() < .5 ) k.po.solta( { tipo: 'fumaca', n: 1, pos: q.pos, raio: 1.1, forma: 2, vel: [ .2, .8 ], tam: [ .2, .5 ], vida: [ .7, 1.3 ], cor: BREU, cor2: BREU, peso: - 1.6 } ); } } );
		a.em( T - 1, () => a.corte( 'baixo', { foco: a.peito( q ), dist: 3, batidas: 1, alto: .45, sobe: .1 } ) );
		a.em( T, () => {

			if ( b3.racha ) b3.racha.value = 0; b3.tremor = 0; b3.cara = null; k.corpo.ator( b3 ).seq = null; k.vultos.congela( b3, { jeito: 'filme', cor: LAVA, cor2: PELE, dura: .8, incha: .05 } ); if ( monstro ) { P.troca( q, monstro ); a.trocado = true; monstro.cara = { bravo: 1, forca: 1, boca: .9 }; k.corpo.toca( monstro, [ [ 0, 'encolhe' ], [ .3, 'explode', 'sai' ], [ 2, 'explode' ], [ 2.8, null ] ], a.t0 + T ); }
			const p = q.pos.clone().setY( q.pos.y + 1.2 ); a.mundo.tempo?.congela?.( 4 ); a.mundo.treme?.( 1.5 ); a.som( 'nasce_bennet' ); k.tela.apaga( 0 ); k.tela.clarao( LAVA, .8 ); k.tela.corre( PELE, 1.3 ); k.luzes.muda( luz, 3 ); k.estouros.estoura( { pos: p, tam: 2.2 * a.f, forma: 'lava', cor: LAVAS, dura: 1.1 } ); for ( const [ r, f ] of [ [ 8, 'lava' ], [ 5, 'aro' ] ] ) k.chao.marca( 'onda', { pos: q.pos, raio: r, dura: 1.5, cor: LAVAS, forma: f } );
			k.po.solta( { tipo: 'fumaca', n: 60, pos: q.pos, raio: .8, vel: [ 2, 6 ], tam: [ .5, 1.5 ], vida: [ .8, 2 ], cor: BREU, cor2: new THREE.Color( '#4a2018' ), forma: 2, radial: .9, peso: - 1 } ); k.faiscas( p, LAVA, { n: 130, cor2: PELE, vel: [ 4, 13 ] } ); k.fogo( p, LAVA, PELE, { n: 60, raio: .7, vel: [ 1, 5 ] } ); k.cacos.solta( 'asfalto', { n: 30, pos: q.pos, raio: 1, vel: [ 3, 8 ], tam: [ .04, .13 ], vida: [ 1.2, 2.2 ] } );
			for ( const x of a.alvos( q.pos, 6 ) ) { a.acerta( x, 110, { tipo: 'especial', luz: 0, congela: 0, treme: 0, tam: .6, forma: 'lava', cor: LAVAS, empurra: a.longe( x, undefined, 5.5, 3.4 ), som: null } ); a.efeito( x, 'medo', 4 ); }

		} );
		a.de( T, T + .9, t => { monstro?.cresce( .58 + .42 * F.passa( lim( t * 1.3 ) ) ); k.luzes.muda( luz, 3 - 2.2 * t ); } ); a.em( T + 2.2, () => { if ( monstro ) monstro.cara = null; k.luzes.apaga( luz, 1 ); } );
		if ( a.mundo.demo ) { a.em( T + 3, () => monstro && P.usa( q, 0, { livre: true, nota: 2 } ) ); a.em( T + 5.5, () => monstro && P.usa( q, 2, { livre: true, nota: 2 } ) ); }
		// acabou a força: encolhe, fumaça preta, e sobra o B3NNY sem entender nada
		const volta = () => { if ( ! a.trocado ) return; a.trocado = false; const p = q.pos.clone(); P.troca( q, b3 ); monstro.cresce( 1 ); monstro.cara = null; k.po.solta( { tipo: 'fumaca', n: 44, pos: p, raio: .7, vel: [ .6, 2.6 ], tam: [ .5, 1.3 ], vida: [ .8, 1.9 ], cor: BREU, cor2: new THREE.Color( '#6b625e' ), peso: - .8 } ); a.som( 'volta_b3nny' ); };
		a.de( T + curto - .6, T + curto, t => { if ( a.trocado ) monstro.cresce( 1 - .55 * t ); } ); a.em( T + curto, () => { volta(); k.corpo.toca( b3, [ [ 0, 'sentado' ], [ 1.4, 'sentado' ], [ 2, 'tonto' ], [ 2.6, null ] ], a.t0 + T + curto ); b3.cara = { surpresa: .8 }; a.tonteia( q, 1.8 ); } ); a.fim( () => { volta(); if ( b3.racha ) b3.racha.value = 0; b3.tremor = 0; b3.cara = null; k.tela.apaga( 0 ); } ); a.ate( T + curto + 2.6 ); void sorte;

	} }

};
