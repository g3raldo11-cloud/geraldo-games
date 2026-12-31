// RIP DUCK: edição ao vivo. Grava, corta, repete, acelera. Toda ideia dele tem moldura, agulha ou emenda, e pena para todo lado. Forma: quadro.
import * as THREE from 'three/webgpu';
import { lim, F, sorte, volta, clima, batida } from './comum.js';
import { Clipe } from './vultos.js';
import { Estoque } from './objetos/junta.js';
import { visor, linhaDoTempo, setaLaco } from './objetos/filme.js';
import { letreiro } from './objetos/bolha.js';

const v = new THREE.Vector3(), w = new THREE.Vector3(), M = new THREE.Matrix4(), N4 = new THREE.Matrix4(), BRANCO = new THREE.Color( '#ffffff' ), PRETO = new THREE.Color( '#0d0d10' ), PENA = [ new THREE.Color( '#ffffff' ), new THREE.Color( '#fff3c4' ), new THREE.Color( '#ffd000' ) ];
const penas = ( a, p, n = 14, vel = [ 1, 4 ] ) => { a.k.cacos.solta( 'pena', { n, pos: p, raio: .25, vel, tam: [ .07, .16 ], vida: [ 1.6, 3 ], cor: PENA } ); };
/** Matriz que leva o que aconteceu em volta de `a` (olhando ra) para em volta de `b` (olhando rb) */
const leva = ( m, a, ra, b, rb ) => m.makeTranslation( b.x, b.y, b.z ).multiply( N4.makeRotationY( rb - ra ) ).multiply( N4.makeTranslation( - a.x, - a.y, - a.z ) );
const claquete = a => { a.som( 'claquete', { pos: a.osso( 'hand_r' ) } ); const p = a.arma( .1 ); a.k.faiscas( p, a.T[ 0 ], { n: 16, vel: [ 1, 4 ] } ); a.k.luzes.acende( { pos: p, cor: a.T[ 0 ], forca: .45, dura: .4 } ); };

export default {

	forma: 'quadro',
	async prepara( k ) { if ( this.visor ) return; this.visor = visor(); this.linha = linhaDoTempo(); this.lacos = new Estoque( 1, setaLaco ); this.lento = new Estoque( 5, () => letreiro( '0,5X', 4 ) ); this.rapido = letreiro( '1,5X', 4 ); k.cacos.prepara( 'pena' ); for ( const j of [ 'filme', 'luz' ] ) k.vultos.mat( j ); k.chao.mat( 'relogio' ); k.chao.mat( 'area', 'quadro' ); k.feixes.mat( 'raio' ); await k.letras.apronta( '0123456789,XCORTAVIRAL MILHÃO+-' ); },
	descarta() { for ( const o of [ this.visor, this.linha, this.rapido ] ) { o?.geometry.dispose(); o?.removeFromParent(); } this.lacos?.descarta(); this.lento?.descarta(); },

	poderes: [

		// Clipar: visor de câmera em volta dele. Cada golpe dado nas próximas 8 batidas entra no clipe
		{ ocupa: .8, corta: false, junto: true, palco: { dist: 1.7, haters: [ [ 1.5, 0, 'eterno' ] ], cam: { larg: 5, alt: 3, y: 1 }, usa( p ) { for ( const [ t, g ] of [ [ 1, 'leve' ], [ 2, 'leve' ], [ 3, 'leve' ], [ 5, 'pesado' ] ] ) p.mundo.emBatidas( t + .5, () => p.bate( g, 1, p.bobos[ 0 ] ) ); } }, usa( a ) {

			const { k, P } = a, q = a.quem, N = 8, o = a.rec.visor, C = q.clipe ??= new Clipe( 100 ); C.zera(); C.t0 = a.t0; C.grava = true; let pul = 0, conta = - 1; a.pose( [ [ - .2, 'ergue', 'sai' ], [ .5, 'ergue' ], [ .9, null ] ] ); a.cara( { sorriso: .8 }, 0, 1.5 ); a.em( .02, () => { claquete( a ); k.tela.clarao( a.T[ 0 ], .18 ); } ); Object.assign( o.v, { c1: a.T[ 0 ], forca: 0, tempo: 0 } );
			k.objeto( o, dt0 => { void dt0; const c = a.mundo.camera; a.osso( 'spine_02', v ); w.copy( c.position ).sub( v ).normalize(); const h = ( q.altura ?? 1.4 ) * 1.55, s = F.passa( lim( a.b * 3 ) ) * lim( ( N + .3 - a.b ) * 5 ); pul *= .86; o.position.copy( v ).addScaledVector( w, .95 ); o.quaternion.copy( c.quaternion ); o.scale.setScalar( Math.max( .001, h * ( 1.6 - .6 * s ) * ( 1 - pul * .12 ) ) ); o.v.forca = s; o.v.tempo = a.b; return a.b > N + .3 || ! a.vivo; } );
			a.de( 0, N, () => { const n = Math.floor( a.b * 12 ); if ( n > conta && q.pers ) { conta = n; C.foto( q.pers, q.pos, a.b ); } } );
			const f = d => { if ( d.de !== q || d.base <= 0 || d.op.eco || a.b > N || C.golpes.length > 15 ) return; C.golpes.push( { t: a.b, base: d.base, tipo: d.op.tipo, em: d.em.pos.clone(), rumo: q.rumo } ); pul = 1; const p = a.peito( d.em ); a.som( 'foto', { pos: p } ); k.estouros.estoura( { pos: p, tam: .7, forma: 'quadro', cor: [ a.T[ 0 ], PRETO, BRANCO ], dura: .7, giro: 0, vem: .25 } ); k.vultos.congela( q.pers, { jeito: 'filme', cor: a.T[ 0 ], cor2: a.T[ 2 ], forca: .8, dura: 1.2, sai: .8 } ); a.palavra( String( C.golpes.length ), a.osso( 'head' ).add( v.set( 0, .42, 0 ) ), { tam: .28, cor: a.T[ 0 ], dura: .9 } ); penas( a, p, 5, [ .6, 2 ] ); };
			P.filtros.add( f ); a.fim( () => { P.filtros.delete( f ); C.grava = false; } ); a.em( N, () => { claquete( a ); if ( C.golpes.length ) a.palavra( `${ C.golpes.length }X`, a.osso( 'head' ).add( v.set( 0, .5, 0 ) ), { tam: .34, cor: a.T[ 2 ], dura: 1.1 } ); } ); a.ate( N + .35 );

		} },

		// Repetir o Clipe: um clone de luz faz tudo de novo em cima do alvo. Sem clipe gravado, ele dirige a cena na hora
		{ ocupa: 1.4, palco: { dist: 3.4, haters: [ [ 3.4, .1, 'eterno' ] ], x: - 2, cam: { larg: 6.4, alt: 3.2, y: 1.05 } }, usa( a ) {

			const { k } = a, q = a.quem, em = a.mira( 11 ); if ( ! em ) return false; a.encara( em.pos ); const C = q.clipe, tem = C && ! C.grava && C.golpes.length && C.i > 6, lado = a.rumo + .9, cor = { cor: a.T[ 0 ], cor2: a.T[ 2 ], forca: 1.25 };
			const bate = ( base, tipo, i ) => { if ( em.vivo === false ) return; const p = a.peito( em ).addScaledVector( v.set( Math.sin( lado ), 0, Math.cos( lado ) ), - em.raio * .7 ); a.acerta( em, base, { tipo: 'poder', ponto: p, cor: [ a.T[ 0 ], PRETO, a.T[ 2 ] ], congela: 3, treme: .4, luz: .8, tam: tipo === 'leve' ? .55 : .85, empurra: v.set( Math.sin( lado ) * 1.2, .8, Math.cos( lado ) * 1.2 ).clone(), tom: 1 + i * .08 } ); penas( a, p, 6 ); };
			const surge = p => { k.estouros.estoura( { pos: p, tam: 1, forma: 'quadro', cor: [ a.T[ 0 ], a.T[ 2 ], BRANCO ], dura: .8, giro: 0 } ); k.pixels( p, a.T[ 0 ], { n: 40, vel: [ .5, 2.5 ], peso: 2 } ); k.luzes.acende( { pos: p, cor: a.T[ 0 ], forca: .7, dura: .6 } ); a.som( 'clone', { pos: p } ); };
			if ( tem ) {

				const G = C.golpes, t1 = Math.floor( G[ 0 ].t ) - 1, dur = G[ G.length - 1 ].t - t1, g0 = G[ 0 ], o = k.vultos.toca( q.pers, { ...cor, dura: dur + 1.4, sai: .6 } ), alvo = em.pos.clone(); a.pose( [ [ - .2, 'ergue', 'sai' ], [ .6, 'ergue' ], [ 1, 'aponta', 'entra' ], [ 2, 'aponta' ], [ 2.8, null ] ] ); a.em( .02, () => { claquete( a ); surge( a.peito( em ).add( v.set( - Math.sin( lado ), 0, - Math.cos( lado ) ) ) ); } );
				a.de( 0, dur + 1.3, ( t, dt ) => { if ( ! o ) return; k.vultos.quadro( o, C, t1 + a.b ); alvo.lerp( em.pos, 1 - Math.exp( - 9 * dt ) ); leva( M, g0.em, g0.rumo, alvo, lado ); o.matrix.copy( M ); o.matrixWorld.copy( M ); } ); G.forEach( ( g, i ) => a.em( g.t - t1, () => bate( Math.min( g.base, 68 ) * .6, g.tipo, i ) ) ); a.ate( dur + 1.6 );

			} else {

				const alvo = em.pos.clone(), dist = em.raio + .78, eu = k.vultos.espelha( q.pers, o => { alvo.lerp( em.pos, .2 ); v.set( alvo.x - Math.sin( lado ) * dist, alvo.y, alvo.z - Math.cos( lado ) * dist ); leva( o.matrix, q.pos, q.rumo, v, lado ); }, cor ); a.fim( () => k.vultos.some( eu ) ); a.em( .02, () => { claquete( a ); surge( v.set( alvo.x - Math.sin( lado ) * dist, alvo.y + .8, alvo.z - Math.cos( lado ) * dist ).clone() ); } );
				a.pose( [ [ - .2, 'ergue', 'sai' ], [ .4, 'soco_prep' ], [ 1, 'soco', 'entra' ], [ 1.35, 'soco' ], [ 1.7, 'chute_prep' ], [ 2, 'chute', 'entra' ], [ 2.4, 'chute' ], [ 2.7, 'martelo_prep' ], [ 3, 'martelo', 'entra' ], [ 3.7, 'martelo' ], [ 4.4, null ] ] ); [ [ 1, 16, 'leve' ], [ 2, 16, 'leve' ], [ 3, 32, 'pesado' ] ].forEach( ( [ t, b, g ], i ) => a.em( t, () => bate( b, g, i ) ) ); a.ocupa = 3.4; a.em( 3.9, () => k.vultos.some( eu, .6 ) ); a.ate( 4.6 );

			}

		} },

		// Corte Seco: a cena corta com um risco, sobra a moldura vazia e ele já está atrás do hater
		{ ocupa: 1.5, palco: { dist: 2.8, haters: [ [ 2.6, 0, 'eterno' ] ], x: - 1.9, cam: { larg: 6.2, alt: 3, y: 1.05 } }, usa( a ) {

			const { k } = a, q = a.quem, em = a.mira( 9 ); if ( ! em ) return false; a.encara( em.pos ); const d = a.dir, p0 = q.pos.clone(), lado = new THREE.Vector3( d.z, 0, - d.x ); a.pose( [ [ - .2, 'martelo_prep', 'sai' ], [ .5, 'martelo_prep' ], [ .7, 'martelo_prep' ], [ 1, 'martelo', 'entra' ], [ 1.5, 'martelo' ], [ 2.2, null ] ] ); a.cara( { sorriso: .6 }, 0, 2 );
			a.em( .5, () => {

				const c = p0.clone().setY( p0.y + .7 ); claquete( a ); k.vultos.congela( q.pers, { jeito: 'filme', cor: a.T[ 0 ], cor2: a.T[ 2 ], forca: 1.1, dura: 1.8, sai: 1.5 } ); k.estouros.estoura( { pos: c, tam: 1.15, forma: 'quadro', cor: [ a.T[ 0 ], BRANCO, a.T[ 2 ] ], dura: 1.1, giro: 0 } ); penas( a, c, 22, [ .8, 3.4 ] ); k.tela.clarao( BRANCO, .3 ); a.palavra( 'CORTA', c.clone().setY( p0.y + 1.75 ), { tam: .27, cor: a.T[ 0 ], dura: 1.3 } );
				const y = p0.y + 1.1, m = c.clone().lerp( em.pos, .5 ).setY( y ); k.feixes.liga( 'raio', { a: m.clone().addScaledVector( lado, - 3 ).setY( y + 1.6 ), z: m.clone().addScaledVector( lado, 3 ).setY( y - 1.4 ), larg: .05, cor: BRANCO, cor2: a.T[ 0 ], dura: .5, forca: 1.4, entra: .02 } );
				v.copy( em.pos ).addScaledVector( d, em.raio + .82 ); v.y = a.piso( v.x, v.z ); a.poe( q, v ); a.encara( em.pos ); k.poeira( q.pos, { n: 14 } ); a.som( 'corte' );

			} ); a.lamina( .72, 1.15, .02, .34 );
			a.em( 1, () => { const p = a.peito( em ).addScaledVector( d, em.raio * .8 ); a.acerta( em, 50, { tipo: 'pesado', ponto: p, congela: 4, treme: .6, luz: 1.1, tam: .85, faisca: 34, cor: [ a.T[ 0 ], PRETO, BRANCO ], empurra: a.longe( em, undefined, 5, 2 ) } ); claquete( a ); penas( a, p, 10 ); a.rastro( em, .8 ); } ); a.ate( 2.4 );

		} },

		// Editar: toque = haters em 0,5x; segurou até a batida = ele em 1,5x
		{ ocupa: 1.2, segura: 1, palco: { dist: 2.8, haters: [ [ 2.5, .5, 'eterno' ], [ 3.4, - .9, 'eterno' ] ], x: - 1.7, solta: .5, cam: { larg: 6.6, alt: 3.3, y: 1.1 }, usa( p, eu ) { for ( const t of [ 3, 7 ] ) p.mundo.emBatidas( t, () => p.bobos[ 0 ].ataca( eu, 3, 0 ) ); } }, usa( a ) {

			const { k } = a, q = a.quem, N = a.mundo.demo ? 9 : 12; a.pose( [ [ - .2, 'joga_prep', 'sai' ], [ .7, 'joga_prep' ], [ 1, 'comanda', 'entra' ], [ 1.7, 'comanda' ], [ 2.4, null ] ] ); a.cara( { sorriso: .5 }, 0, 2 );
			const anel = ( o, em, txt, c ) => { const h = em.altura ?? 1.7; Object.assign( o.v, { c1: c, c2: PRETO, nasce: 0, tempo: 0, forca: 1 } ); k.objeto( o, ( x, dt ) => { const b = a.b - 1, s = lim( ( N - b ) * 3 ) * ( em.vivo === false ? 0 : 1 ); x.v.tempo += dt * ( txt === '0,5X' ? .8 : 3 ); x.v.nasce = F.sai( lim( b * 2 ) ) * 1.05; x.v.forca = s; x.position.set( em.pos.x, em.pos.y + h * .5, em.pos.z ); const R = em.raio + .42; x.scale.set( R, .24, R ); return b >= N || ! a.vivo; } ); };
			a.em( 1, () => {

				claquete( a ); a.mundo.tempo?.congela?.( 2 ); const eu = ! a.solto, l = a.alvos( q.pos, 9 ).slice( 0, 5 ); a.som( eu ? 'acelera' : 'modo_lento' ); k.tela.clarao( eu ? a.T[ 2 ] : a.T[ 0 ], .22 ); k.chao.marca( 'onda', { pos: q.pos, raio: eu ? 2.6 : 8, dura: 1.2, cor: a.T, forma: 'quadro' } );
				if ( eu || ! l.length ) { anel( a.rec.rapido, q, '1,5X', a.T[ 2 ] ); a.efeito( q, 'rapido', N, { fator: 1.5 } ); a.palavra( '1,5X', a.osso( 'head' ).add( v.set( 0, .45, 0 ) ), { tam: .36, cor: a.T[ 2 ], dura: 1.4 } ); a.cada( 1.5, N * 2, .5, () => k.vultos.congela( q.pers, { jeito: 'filme', cor: a.T[ 2 ], cor2: a.T[ 0 ], forca: .5, dura: .9, sai: .8 } ) ); }
				else { l.forEach( ( x, i ) => { a.efeito( x, 'lento', N, { fator: .5 } ); anel( a.rec.lento.pega(), x, '0,5X', a.T[ 0 ] ); k.chao.marca( 'relogio', { pos: x.pos, raio: .95, dura: N, entra: .3, sai: .4, cor: a.T, segue: () => x.pos } ); if ( i < 3 ) a.palavra( '0,5X', a.osso( 'head', new THREE.Vector3(), x ).add( v.set( 0, .55, 0 ) ), { tam: .32, cor: a.T[ 0 ], dura: 1.5, jeito: 'cai' } ); } ); }

			} ); a.cada( 3, Math.floor( N / 2 ) - 1, 2, () => a.som( 'tique_lento' ) ); a.ate( N + 1.1 );

		} },

		// Loop: rebobina o hater quatro vezes para o mesmo golpe
		{ ocupa: 1.4, palco: { dist: 2.4, haters: [ [ 2.3, 0, 'eterno' ] ], x: - 1.5, cam: { larg: 6, alt: 3.1, y: 1.1 } }, usa( a ) {

			const { k } = a, em = a.mira( 9 ); if ( ! em ) return false; a.encara( em.pos ); const u = em.ultimo, base = lim( u?.base ?? 24, 18, 34 ), c = em.pos.clone(), d = a.dir, o = a.rec.lacos.pega(), h = ( em.altura ?? 1.7 ); let giro = 0; a.pose( [ [ - .2, 'joga_prep', 'sai' ], [ .6, 'joga_prep' ], [ .95, 'comanda', 'entra' ], [ 4, 'comanda' ], [ 4.6, null ] ] ); a.cara( { sorriso: .7 }, 0, 4.4 ); a.em( .02, () => claquete( a ) );
			a.em( .5, () => { a.efeito( em, 'travado', 4 ); em.fora = true; k.chao.marca( 'area', { pos: c, raio: 1.25, dura: 4, entra: .2, sai: .3, cor: a.T, forma: 'quadro' } ); k.objeto( o, ( x, dt, db ) => { const b = a.b, s = F.passa( lim( ( b - .5 ) * 2.5 ) ) * lim( ( 4.7 - b ) * 4 ); giro += db * ( b % 1 > .45 ? 7 : 1.2 ); x.position.set( c.x, c.y + h * .52, c.z ); x.rotation.set( .16, giro, 0 ); x.scale.setScalar( Math.max( .001, s * ( em.raio + .5 ) ) ); return b > 4.7 || ! a.vivo; } ); } ); a.fim( () => { em.fora = false; } );
			a.cada( 1, 4, 1, i => { if ( em.vivo === false ) { a.acaba(); return; } const p = a.peito( em ).addScaledVector( d, - em.raio * .8 ); a.acerta( em, base, { ponto: p, congela: 3, treme: .4 + i * .1, luz: .8, tam: .55 + i * .10, cor: [ a.T[ 0 ], PRETO, a.T[ 2 ] ], tom: 1, empurra: null } ); k.vultos.congela( a.quem.pers, { jeito: 'filme', cor: a.T[ 0 ], cor2: a.T[ 2 ], forca: .4, dura: .8 } ); a.palavra( `${ i + 1 }X`, a.osso( 'head', new THREE.Vector3(), em ).add( v.set( 0, .5, 0 ) ), { tam: .30 + i * .05, cor: i === 3 ? a.T[ 2 ] : a.T[ 0 ], dura: .95, some: .15 } ); if ( i < 3 ) a.em( i + 1.5, () => { a.som( 'rebobina', { pos: c } ); k.faisca.solta( { tipo: 'brilho', n: 16, pos: v.copy( c ).setY( c.y + h * .5 ), raio: .7, forma: 1, vel: [ .2, .8 ], tam: [ .02, .05 ], vida: [ .2, .4 ], cor: a.T[ 0 ] } ); } ); } );
			// vai com o golpe e volta puxado
			a.de( 1, 5, () => { const b = a.b - 1, i = Math.floor( b ), t = b - i; if ( i > 3 || em.vivo === false ) return; const x = t < .45 ? F.sai( t / .45 ) : 1 - F.dois( ( t - .45 ) / .55 ); a.poe( em, v.copy( c ).addScaledVector( d, x * ( i === 3 ? 1.6 : .85 ) ).setY( c.y + Math.sin( Math.min( 1, x ) * Math.PI * .5 ) * .22 ), false ); if ( i === 3 && t > .45 ) { em.fora = false; } } ); a.em( 4.46, () => { em.fora = false; a.mundo.dano( a.quem, em, 0, { tipo: 'leve', eco: true, empurra: d.clone().multiplyScalar( 4 ).setY( 1.5 ) } ); } ); a.ate( 4.8 );

		} }

	],

	// Clipe Viral: uma fita de cinema fecha a arena, a agulha corre, e a cada quadro todo mundo leva o mesmo golpe
	especial: { ocupa: 5, corta: false, palco: { dist: 3, haters: [ [ 2.8, .5, 'eterno' ], [ 3.6, - 1.1, 'eterno' ], [ 4.9, .7, 'eterno' ] ], x: - 2.4, cam: { larg: 9, alt: 4.8, y: 1.8, max: 10 }, forte: 0 }, usa( a ) {

		const { k } = a, q = a.quem, o = a.rec.linha; let T = a.forte(); while ( T < 4 ) T += 4; const l0 = a.alvos( q.pos, 12 ), c = new THREE.Vector3(); if ( l0.length ) { l0.forEach( x => c.add( x.pos ) ); c.divideScalar( l0.length ).lerp( q.pos, .35 ); a.encara( l0[ 0 ].pos ); } else c.copy( a.frente( 2 ) ); c.y = a.piso( c.x, c.z ); const G = [ ...( q.melhores ?? [] ) ].sort( ( x, y ) => x - y ), tot = G.reduce( ( s, x ) => s + x, 0 ) || 1, dano = i => G.length === 8 ? 272 * lim( G[ i ] / tot, .07, .2 ) : 26 + i * 2.3;
		const GOLPES = [ [ 'soco_prep', 'soco' ], [ 'soco_prep*', 'soco*' ], [ 'chute_prep', 'chute' ], [ 'gancho_prep', 'gancho' ], [ 'joga_prep', 'joga' ], [ 'rasteira_prep', 'rasteira' ], [ 'coice_prep', 'coice' ], [ 'martelo_prep', 'martelo' ] ], s = [ [ - .2, 'ergue', 'sai' ], [ T - 1.6, 'dirige' ], [ T - .7, 'dirige' ] ]; GOLPES.forEach( ( [ x, y ], i ) => s.push( [ T + i - .32, x ], [ T + i, y, 'entra' ], [ T + i + .35, y ] ) ); s.push( [ T + 8.4, 'ergue', 'passa' ], [ T + 9.6, 'ergue' ], [ T + 10.4, null ] ); a.pose( s ); a.cara( { sorriso: .9 }, 0, T + 9 ); a.ocupa = T + 7.6; a.firme( 0, T + 8, .4 );
		const ang = a.mundo.camera ? Math.atan2( c.x - a.mundo.camera.position.x, c.z - a.mundo.camera.position.z ) : a.rumo; Object.assign( o.v, { c1: a.T[ 0 ], c2: BRANCO, nasce: 0, tempo: - 1, forca: 1 } );
		a.em( .3, () => { claquete( a ); a.corte( 'frente', { foco: a.osso( 'spine_03' ), dist: 1.9, batidas: 1.3, alto: 1.1 } ); a.som( 'viral' ); } ); a.em( 1.4, () => { k.tela.apaga( .35 ); k.objeto( o, () => { const b = a.b; o.v.nasce = F.dois( lim( ( b - 1.4 ) / ( T - 1.9 ) ) ) * 1.02; o.v.tempo = b - T; o.v.forca = lim( ( T + 9.4 - b ) * 1.4 ); o.position.set( c.x, c.y + 2.55 + Math.sin( b * Math.PI / 4 ) * .06, c.z ); o.rotation.set( 0, ang, 0 ); o.scale.set( 6.4, 1.75, 6.4 ); return b > T + 9.4 || ! a.vivo; } ); } ); a.fim( () => k.tela.apaga( 0 ) );
		const clones = []; a.em( T - .5, () => { l0.slice( 0, 5 ).forEach( ( x, i ) => { const lado = a.rumo + ( i % 2 ? - 1 : 1 ) * ( .7 + i * .25 ), alvo = x.pos.clone(); clones.push( k.vultos.espelha( q.pers, g => { alvo.lerp( x.pos, .25 ); const D = x.raio + .8; v.set( alvo.x - Math.sin( lado ) * D, alvo.y, alvo.z - Math.cos( lado ) * D ); leva( g.matrix, q.pos, q.rumo, v, lado ); g.v.forca = x.vivo === false ? 0 : 1; }, { cor: a.T[ i % 2 ? 2 : 0 ], cor2: a.T[ 1 ], forca: 1.1 } ) ); k.pixels( a.peito( x ), a.T[ 0 ], { n: 26, peso: 2 } ); } ); a.som( 'clone' ); } ); a.fim( () => clones.forEach( x => k.vultos.some( x ) ) );
		const CONTA = [ '1 MIL', '5 MIL', '20 MIL', '80 MIL', '200 MIL', '500 MIL', '900 MIL', 'VIRAL' ], alto = () => c.clone().setY( c.y + 4.1 );
		a.cada( T, 8, 1, i => {

			a.som( 'foto' ); a.som( 'acerto_poder', { pos: c, tom: .9 + i * .06 } ); k.tela.clarao( a.T[ 0 ], i === 7 ? .5 : .16 ); a.mundo.treme?.( .4 + i * .08 ); a.mundo.tempo?.congela?.( i === 7 ? 5 : 2 ); if ( i === 7 ) k.tela.corre( a.T[ 0 ], 1.2 );
			for ( const x of a.alvos( c, 9 ) ) { a.acerta( x, dano( i ), { tipo: 'especial', cor: [ a.T[ 0 ], PRETO, a.T[ 2 ] ], congela: 0, treme: 0, luz: 0, som: null, tam: i === 7 ? 1 : .55, faisca: i === 7 ? 36 : 14, empurra: i === 7 ? a.longe( x, q.pos, 7, 4.6 ) : v.set( sorte( - .6, .6 ), .9, sorte( - .6, .6 ) ).clone() } ); } k.luzes.acende( { pos: c.clone().setY( c.y + 1.8 ), cor: a.T[ i % 2 ? 2 : 0 ], forca: .9 + i * .1, dura: .6, mestra: true, alcance: 18 } ); k.chao.marca( 'onda', { pos: c, raio: i === 7 ? 9 : 5, dura: 1, cor: a.T, forma: 'quadro', forca: i === 7 ? 1 : .6 } );
			a.palavra( CONTA[ i ], alto(), { tam: i === 7 ? 1.05 : .42 + i * .03, cor: i === 7 ? a.T[ 0 ] : BRANCO, cor2: i === 7 ? PRETO : a.T[ 0 ], luz: i === 7 ? .2 : .1, dura: i === 7 ? 2.6 : .98, some: .12 } ); if ( i === 7 ) { penas( a, c.clone().setY( c.y + 1.6 ), 60, [ 2, 7 ] ); clones.forEach( x => k.vultos.some( x, .8 ) ); k.tela.apaga( 0 ); } else penas( a, a.peito( q ), 4 );

		} ); a.ate( T + 9.6 ); void clima; void volta; void batida; void w;

	} }

};
