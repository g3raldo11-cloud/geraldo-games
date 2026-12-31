// DAVI ANGEL: viewer do bem. Cura, chama reforço, abre escudo e convence hater. Forma: coração.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAMADA, lim, F, sorte, VOLTA } from './comum.js';
import { Varios, junta } from './objetos/junta.js';
import { tinta, luzSolida } from './objetos/tinta.js';
import { Clipe } from './vultos.js';

const v = new THREE.Vector3(), w = new THREE.Vector3(), Q = new THREE.Quaternion(), EIXO = new THREE.Vector3( 0, 1, 0 ), M = new THREE.Matrix4(), N4 = new THREE.Matrix4(), OURO = new THREE.Color( '#ffc93c' ), ROSA = [ new THREE.Color( '#ff6f9f' ), new THREE.Color( '#ffffff' ), new THREE.Color( '#ffd6e4' ) ];
const leva = ( m, a, ra, b, rb ) => m.makeTranslation( b.x, b.y, b.z ).multiply( N4.makeRotationY( rb - ra ) ).multiply( N4.makeTranslation( - a.x, - a.y, - a.z ) );
/** Quem está do lado dele e de pé */
const amigos = a => ( a.mundo.lutadores ?? [ a.quem ] ).filter( x => x.lado === a.quem.lado && x.vivo !== false && ! x.convencido );
/** Uma coluna de luz com corações subindo em volta de alguém */
const bencao = ( a, x, t = 1 ) => { const { k } = a, p = x.pos.clone(); k.feixes.liga( 'jato', { a: v.copy( p ).setY( p.y + 5.5 ).clone(), z: p.clone(), larg: .62 * t, cor: a.T[ 0 ], cor2: a.T[ 1 ], dura: 1.3, forca: .55 * t, entra: .12, sai: .9 } ); k.figuras( w.copy( p ).setY( p.y + .5 ), 0, ROSA[ 0 ], { n: 9 * t, raio: .5, dir: EIXO, abre: .25, vel: [ .7, 1.9 ], tam: [ .08, .17 ], vida: [ .8, 1.6 ], peso: - .7 } ); k.brilhos( w, a.T[ 1 ], { n: 16 * t, raio: .5 } ); k.chao.marca( 'onda', { pos: p, raio: 1.5 * t, dura: 1.1, cor: a.T, forma: 'coracao' } ); };

function coracao() {

	const s = new THREE.Shape(); s.moveTo( 0, - .9 ); s.bezierCurveTo( - 1.5, .1, - .9, .95, - .42, .85 ); s.bezierCurveTo( - .15, .8, 0, .55, 0, .42 ); s.bezierCurveTo( 0, .55, .15, .8, .42, .85 ); s.bezierCurveTo( .9, .95, 1.5, .1, 0, - .9 );
	const g = new THREE.ExtrudeGeometry( s, { depth: .22, bevelEnabled: true, bevelThickness: .16, bevelSize: .12, bevelSegments: 5, curveSegments: 20 } ); g.translate( 0, 0, - .11 ); const o = new THREE.Group(); o.add( new THREE.Mesh( g, tinta( '#ff4f86', .7 ) ) ); return junta( o, { sombra: false } );

}
/** Uma asa: três fileiras de penas que abrem do ombro para fora */
function asa( lado ) {

	const L = []; for ( const [ n, l0, l1, larg, z ] of [ [ 9, .62, 1.18, .115, 0 ], [ 8, .40, .74, .100, .03 ], [ 6, .22, .40, .085, .055 ] ] ) for ( let i = 0; i < n; i ++ ) {

		const t = i / ( n - 1 ), l = l0 + ( l1 - l0 ) * t, s = new THREE.Shape(); s.moveTo( 0, 0 ); s.bezierCurveTo( l * .3, larg * .9, l * .8, larg * .95, l, larg * .1 ); s.bezierCurveTo( l * .8, - larg * .35, l * .3, - larg * .4, 0, 0 );
		const g = new THREE.ExtrudeGeometry( s, { depth: .012, bevelEnabled: false, curveSegments: 8 } ); g.rotateZ( - 1.38 + 1.75 * t ** 1.15 ); g.translate( .06 + t * .62, .02 + .40 * Math.sqrt( t ), z - i * .004 ); L.push( g );

	}
	const o = new THREE.Mesh( mergeGeometries( L ), luzSolida() ); o.v = { forca: 0, c1: new THREE.Color(), c2: new THREE.Color() }; o.scale.x = lado; o.layers.set( CAMADA ); o.renderOrder = 6; o.frustumCulled = false; return o;

}

export default {

	forma: 'coracao',
	async prepara( k ) { if ( this.coracoes ) return; this.coracoes = new Varios( coracao(), 3 ); this.par = new THREE.Group(); this.e = asa( - 1 ); this.d = asa( 1 ); this.par.add( this.e, this.d ); this.fiel = new Clipe( 60 ); this.bando = new Clipe( 60 ); k.chao.mat( 'area', 'coracao' ); k.feixes.mat( 'jato' ); for ( const j of [ 'tinta', 'casca' ] ) k.vultos.mat( j ); await k.letras.apronta( 'TAMO JUNTOLIKERAIDPAZ+%0123456789' ); },
	descarta() { this.coracoes?.descarta(); for ( const o of [ this.e, this.d ] ) o?.geometry.dispose(); this.par?.removeFromParent(); },

	poderes: [

		// Mensagem Positiva: o bastão sobe, a frase aparece, e todo mundo do lado dele recebe luz
		{ ocupa: 2, palco: { dist: 2.8, haters: [], cam: { larg: 5.6, alt: 3.6, y: 1.5 } }, usa( a ) {

			const { k } = a, q = a.quem; a.pose( [ [ - .2, 'cura', 'sai' ], [ .6, 'cura' ], [ 1, 'ergue', 'entra' ], [ 2, 'ergue' ], [ 2.8, null ] ] ); a.cara( { sorriso: .9 }, 0, 3 ); a.em( .1, () => { a.som( 'carrega', { pos: q.pos } ); k.chao.marca( 'area', { pos: q.pos, raio: 2.2, dura: 2.6, entra: .8, sai: .8, cor: a.T, forma: 'coracao', segue: () => q.pos } ); } );
			a.em( 1, () => { a.som( 'cura' ); a.som( 'ceu' ); k.tela.clarao( a.T[ 1 ], .22 ); for ( const [ R, d ] of [ [ 7, 1.8 ], [ 4, 1.2 ] ] ) k.chao.marca( 'onda', { pos: q.pos, raio: R, dura: d, cor: a.T, forma: 'coracao' } ); k.luzes.acende( { pos: a.osso( 'head' ).setY( q.pos.y + 2.6 ), cor: a.T[ 1 ], forca: 1.1 * a.f, dura: 1.4, mestra: true } ); a.palavra( 'TAMO JUNTO', q.pos.clone().setY( q.pos.y + 2.75 ), { tam: .30, cor: a.T[ 1 ], cor2: OURO, luz: .16, dura: 1.9, jeito: 'sobe' } ); for ( const x of amigos( a ) ) { a.mundo.cura?.( x, x.vidaMax * .15 * ( a.perf ? 1.2 : 1 ) ); bencao( a, x ); } } ); a.ate( 3 );

		} },

		// Seguidor Fiel: um viewer feito de luz copia o golpe dele e bate junto, uma batida sim, uma não
		{ ocupa: 1.6, corta: false, palco: { dist: 2.8, haters: [ [ 2.6, .4, 'eterno' ], [ 3.4, - .9, 'eterno' ] ], x: - 2, cam: { larg: 7, alt: 3.7, y: 1.3 } }, usa( a ) {

			const { k } = a, q = a.quem, N = a.mundo.demo ? 8 : 16, C = a.rec.fiel; let o = null, alvo = null, bate = - 9; const p = new THREE.Vector3(), z = new THREE.Vector3(); let r = a.rumo, conta = - 1; C.zera(); if ( a.mira( 9 ) ) a.encara( a.mira( 9 ).pos );
			a.pose( [ [ - .2, 'soco_prep', 'sai' ], [ .35, 'soco_prep' ], [ .6, 'soco', 'entra' ], [ .95, 'soco' ], [ 1.4, 'soco_volta', 'sai' ], [ 1.9, null ] ] ); a.cara( { sorriso: .7 }, 0, 2 ); a.de( .02, 1.45, () => { const n = Math.floor( a.b * 22 ); if ( n > conta && q.pers ) { conta = n; C.foto( q.pers, q.pos, a.b ); } } );
			a.em( .05, () => a.som( 'assobio' ) ); a.em( 1.5, () => { p.copy( a.frente( - .3, 1.3 ) ); p.y = a.piso( p.x, p.z ); r = a.rumo; o = k.vultos.toca( q.pers, { jeito: 'tinta', cor: a.T[ 0 ], cor2: a.T[ 2 ], forca: 1, dura: 0, entra: .4, sai: .8 } ); a.som( 'guardiao', { pos: p } ); k.feixes.liga( 'jato', { a: v.copy( p ).setY( p.y + 6 ).clone(), z: p.clone(), larg: .5, cor: a.T[ 0 ], cor2: a.T[ 2 ], dura: 1, forca: .7, sai: .7 } ); k.pixels( v.copy( p ).setY( p.y + 1 ), a.T[ 2 ], { n: 50, raio: .5 } ); k.chao.marca( 'onda', { pos: p, raio: 2, dura: 1, cor: a.T, forma: 'coracao' } ); } );
			a.de( 1.5, 1.5 + N, ( u, dt ) => {

				if ( ! o?.v.vivo ) return; const b = a.b - bate, ataca = alvo && b > - .62 && b < .8; if ( ataca && alvo.vivo !== false ) { const g = Math.atan2( alvo.pos.x - p.x, alvo.pos.z - p.z ), D = ( alvo.raio ?? .35 ) + .85; z.set( alvo.pos.x - Math.sin( g ) * D, 0, alvo.pos.z - Math.cos( g ) * D ); r = g; } else if ( ! ataca ) { z.copy( a.frente( - .45, 1.35 ) ); r = q.rumo; }
				p.lerp( z.setY( a.piso( z.x, z.z ) ), 1 - Math.exp( - ( ataca ? 13 : 5 ) * dt ) ); if ( ataca ) { const f = k.vultos.quadro( o, C, .6 + b ); if ( f ) leva( M, f.pos, a.rumoClipe ?? r, p, r ); } else { o.v.foto.foto( o.v.foto ); leva( M, q.pos, q.rumo, p, r ); } o.matrix.copy( M ); o.matrixWorld.copy( M );

			} ); a.rumoClipe = a.rumo; // o clipe foi gravado olhando para cá
			for ( let j = 3; j < 1.5 + N; j += 2 ) { a.em( j - .65, () => { const l = a.alvos( q.pos, 8 ); alvo = l[ ( j >> 1 ) % Math.min( 2, l.length || 1 ) ] ?? null; bate = j; } ); a.em( j, () => { if ( ! alvo || alvo.vivo === false ) return; a.acerta( alvo, 26, { tipo: 'leve', congela: 1, treme: .2, luz: .5, tam: .5, faisca: 16, cor: [ a.T[ 0 ], a.T[ 2 ], a.T[ 1 ] ], som: 'tapa', empurra: a.longe( alvo, p, 2.4, 1 ) } ); } ); }
			a.em( 1.5 + N, () => { k.vultos.some( o, .8 ); k.figuras( v.copy( p ).setY( p.y + 1.2 ), 0, ROSA[ 0 ], { n: 10, raio: .3 } ); a.som( 'corta_cura', { pos: p } ); } ); a.fim( () => k.vultos.some( o, .3 ) ); a.ate( 2.6 + N );

		} },

		// Escudo de Likes: três corações de verdade giram em volta, e cada um segura um golpe inteiro
		{ ocupa: 1.4, corta: false, palco: { dist: 2.2, haters: [ [ 1.7, 0, 'eterno' ] ], cam: { larg: 5.2, alt: 3.2, y: 1.25 }, usa( p, eu ) { for ( const t of [ 2, 4 ] ) p.mundo.emBatidas( t, () => p.bobos[ 0 ].ataca( eu, 1, 20 ) ); } }, usa( a ) {

			const { k, P } = a, q = a.quem, C = a.rec.coracoes, N = 20; let n = 3; const some = [ 9e9, 9e9, 9e9 ], onde = i => { const g = a.b * VOLTA / 4 + i * VOLTA / 3; return v.set( q.pos.x + Math.sin( g ) * .98, q.pos.y + 1.12 + Math.sin( a.b * Math.PI / 2 + i * 2 ) * .12, q.pos.z + Math.cos( g ) * .98 ); };
			a.pose( [ [ - .2, 'cruza', 'sai' ], [ .5, 'cruza' ], [ 1, 'abre', 'entra' ], [ 1.5, 'abre' ], [ 2.2, null ] ] ); a.cara( { sorriso: .8 }, 0, 2 );
			a.em( .5, () => { a.som( 'coracao' ); k.objeto( C.g, () => { const b = a.b - .5, pul = Math.exp( - ( a.b - Math.floor( a.b ) ) * 5 ) * .14; for ( let i = 0; i < 3; i ++ ) { const x = lim( ( a.b - some[ i ] ) * 5 ), s = F.passa( lim( b * 2.4 - i * .3 ) ) * ( 1 - x ) * lim( ( N - b ) * 3 ); Q.setFromAxisAngle( EIXO, a.b * VOLTA / 4 + i * VOLTA / 3 ); C.em( i, onde( i ), Q, .21 * s * ( 1 + pul ) ); } return ! a.vivo || b > N; } ); } );
			a.em( 1, () => { a.som( 'guardiao' ); k.chao.marca( 'onda', { pos: q.pos, raio: 2.4, dura: 1, cor: ROSA, forma: 'coracao' } ); k.luzes.acende( { pos: a.peito( q ), cor: ROSA[ 0 ], forca: .8, dura: 1 } ); } );
			const f = d => {

				if ( d.em !== q || n < 1 || d.base <= 0 || a.b < .5 || a.b > N ) return; const i = 3 - n; n --; const p = onde( i ).clone(); some[ i ] = a.b; a.som( 'defesa', { pos: p } ); a.som( 'corta_cura', { pos: p } ); k.figuras( p, 0, ROSA[ 0 ], { n: 20, raio: .1, vel: [ 1.5, 4.5 ], tam: [ .06, .15 ] } ); k.faiscas( p, ROSA[ 2 ], { n: 26, vel: [ 2, 6 ] } ); k.estouros.estoura( { pos: p, tam: .8, forma: 'coracao', cor: ROSA, dura: .8 } ); k.luzes.acende( { pos: p, cor: ROSA[ 0 ], forca: .9, dura: .6 } );
				a.palavra( 'LIKE', a.osso( 'head' ).add( v.set( 0, .46, 0 ) ), { tam: .27, cor: ROSA[ 0 ], cor2: ROSA[ 1 ], dura: 1 } ); a.mundo.treme?.( .25 ); if ( ! n ) a.em( a.b + .4, () => a.acaba() ); return false;

			}; P.filtros.add( f ); a.fim( () => { P.filtros.delete( f ); for ( let i = 0; i < 3; i ++ ) C.some( i ); } ); a.ate( N + .6 );

		} },

		// Raid do Bem: ele aponta, e a multidão de viewers atravessa a arena correndo por cima do ódio
		{ ocupa: 2.4, palco: { dist: 3, haters: [ [ 2.6, .4, 'eterno' ], [ 3.8, - .6, 'eterno' ], [ 5, .6, 'eterno' ] ], x: - 3, cam: { larg: 9, alt: 4.2, y: 1.3 } }, usa( a ) {

			const { k } = a, q = a.quem, em = a.mira( 10 ); if ( em ) a.encara( em.pos ); const d = a.dir, lado = new THREE.Vector3( d.z, 0, - d.x ), p0 = q.pos.clone(), r = a.rumo, C = a.rec.bando, n = k.movel ? 5 : 8, L = [], foi = new Set(), DE = - 5, VEL = 5.2, VAI = 4.2; let conta = - 1; C.zera();
			a.pose( [ [ - .15, 'corre', 'sai' ], [ .5, 'corre*' ], [ 1, 'corre' ], [ 1.25, 'comanda', 'entra' ], [ 2.4, 'comanda' ], [ 3.2, null ] ] ); a.cara( { sorriso: .9, boca: .5 }, 0, 3 ); a.leva( 0, 1, () => p0.clone().addScaledVector( d, 1.1 ), 'reta' ); a.de( .01, 1.01, () => { const i = Math.floor( a.b * 24 ); if ( i > conta && q.pers ) { conta = i; C.foto( q.pers, q.pos, a.b ); } } );
			a.em( .1, () => { a.som( 'assobio' ); a.fala( 'Raid do bem!' ); } );
			a.em( 1.05, () => { for ( let i = 0; i < n; i ++ ) { const o = k.vultos.toca( q.pers, { jeito: 'tinta', cor: a.T[ i % 2 ], cor2: [ a.T[ 2 ], OURO, ROSA[ 0 ] ][ i % 3 ], forca: 1, dura: VAI + .2, entra: .3, sai: .7 } ); if ( o ) L.push( { o, x: ( i / ( n - 1 ) - .5 ) * 4.4 + sorte( - .2, .2 ), z: - ( i * 7 % n ) * .42, f: i * .37 % 1 } ); } a.som( 'revoada' ); a.som( 'corre' ); a.mundo.treme?.( .5 ); a.palavra( 'RAID', p0.clone().addScaledVector( d, 2.4 ).setY( p0.y + 2.8 ), { tam: .55, cor: a.T[ 1 ], cor2: OURO, luz: .16, dura: 2, jeito: 'cai' } ); } );
			const frente = () => DE + ( a.b - 1.05 ) * VEL; a.de( 1.05, 1.05 + VAI, ( u, dt ) => { const s = frente(); for ( const x of L ) { if ( ! x.o.v.vivo ) continue; const c = k.vultos.quadro( x.o, C, ( a.b + x.f ) % 1 ); if ( ! c ) continue; v.copy( p0 ).addScaledVector( d, s + x.z ).addScaledVector( lado, x.x ); v.y = a.piso( v.x, v.z ); leva( M, c.pos, r, v, r ); x.o.matrix.copy( M ); x.o.matrixWorld.copy( M ); } if ( dt && Math.random() < .7 ) { v.copy( p0 ).addScaledVector( d, s ).addScaledVector( lado, sorte( - 2.2, 2.2 ) ); v.y = a.piso( v.x, v.z ); k.poeira( v, { n: 8, raio: .6 } ); k.figuras( w.copy( v ).setY( v.y + 1.3 ), Math.random() < .6 ? 0 : 1, Math.random() < .6 ? ROSA[ 0 ] : a.T[ 1 ], { n: 2, raio: .8, dir: EIXO, abre: .5, peso: - .3 } ); } } );
			a.cada( 1.2, Math.round( VAI * 4 ) - 1, .25, i => { const s = frente(); if ( i % 2 === 0 ) a.som( 'passo', { pos: v.copy( p0 ).addScaledVector( d, s ), volume: .7 } ); for ( const x of a.alvos( p0, 18 ) ) { if ( foi.has( x ) ) continue; v.copy( x.pos ).sub( p0 ); const f = v.dot( d ), l = v.dot( lado ); if ( f > s + .7 || f < s - 3.4 || Math.abs( l ) > 3 ) continue; foi.add( x ); a.acerta( x, 38, { tipo: 'pesado', congela: 1, treme: .4, luz: .8, tam: .7, faisca: 24, empurra: d.clone().multiplyScalar( 9 ).addScaledVector( lado, Math.sign( l || 1 ) * 2.4 ).setY( 3.6 ) } ); a.rastro( x, 1 ); } } ); a.ate( 1.4 + VAI );

		} },

		// Conselho Sincero: um coração voa devagar até um hater comum. Ele larga o ódio e passa a brigar do seu lado
		{ ocupa: 2.2, corta: false, palco: { dist: 2.8, haters: [ [ 2.4, .2, 'eterno' ], [ 3.6, - .9, 'eterno' ] ], x: - 2, cam: { larg: 6.6, alt: 3.6, y: 1.3 } }, usa( a ) {

			const { k } = a, q = a.quem, l0 = a.alvos( q.pos, 9 ).filter( x => ! x.chefe && ! x.verificado && ! x.copiaDe && ! x.convencido ), h = l0.sort( ( x, y ) => x.pos.distanceToSquared( q.pos ) - y.pos.distanceToSquared( q.pos ) )[ 0 ]; if ( ! h ) return false; a.encara( h.pos ); const C = a.rec.coracoes, de = new THREE.Vector3(), demo = a.mundo.demo, N = demo ? 8 : 4000; let alvo = null;
			a.pose( [ [ - .2, 'oferece', 'sai' ], [ 1.9, 'oferece' ], [ 2.3, 'palma', 'sai' ], [ 3, null ] ] ); a.cara( { sorriso: .8, bravo: 0 }, 0, 3 ); a.fala( [ 'Você é melhor que isso.', 'Bebe uma água, respira.', 'Tá tudo bem aí? Vem pra cá.' ][ Math.random() * 3 | 0 ] ); a.efeito( h, 'travado', 2.2 );
			a.em( .4, () => { a.osso( 'hand_l', de ); a.som( 'coracao', { pos: de } ); const o = coracaoSolto( a ); k.objeto( o, () => { const u = lim( ( a.b - .4 ) / 1.6 ), p = a.peito( h, w ); o.position.lerpVectors( de, p, F.dois( u ) ); o.position.y += Math.sin( u * Math.PI ) * .55; o.rotation.y = a.b * 3; o.scale.setScalar( .20 * F.passa( lim( ( a.b - .4 ) * 3 ) ) * ( 1 + .15 * Math.exp( - ( a.b % 1 ) * 5 ) ) ); if ( Math.random() < .5 ) k.brilhos( o.position, ROSA[ 0 ], { n: 2, raio: .06 } ); return u >= 1 || ! a.vivo; } ); } );
			a.em( 2, () => {

				if ( h.vivo === false ) { a.acaba(); return; } const p = a.peito( h ).clone(); a.som( 'cura', { pos: p } ); a.som( 'ceu', { pos: p } ); k.estouros.estoura( { pos: p, tam: 1.1, forma: 'coracao', cor: ROSA, dura: 1.2 } ); k.figuras( p, 0, ROSA[ 0 ], { n: 26, vel: [ 1, 3.6 ] } ); k.luzes.acende( { pos: p, cor: ROSA[ 0 ], forca: 1.1, dura: 1.2, mestra: true } ); k.chao.marca( 'onda', { pos: h.pos, raio: 3.4, dura: 1.3, cor: ROSA, forma: 'coracao' } ); a.palavra( 'PAZ', a.osso( 'head', v, h ).clone().setY( v.y + .55 ), { tam: .34, cor: ROSA[ 1 ], cor2: ROSA[ 0 ], dura: 1.6 } );
				k.chao.marca( 'area', { pos: h.pos, raio: .75, dura: Math.min( N, 400 ), entra: .5, sai: 1, cor: ROSA, forma: 'coracao', segue: () => h.pos, forca: .8 } ); if ( demo ) return;
				// para o jogo ele saiu da conta dos haters: não pega mais a vez de atacar, não leva dano e conta como resolvido
				a.mundo.banido?.( h, q ); h.convencido = true; h.lado = q.lado; h.copiaDe = q; h.atk = null; h.efeitos?.set( 'invencivel', { ate: Infinity, dura: Infinity } ); Object.defineProperty( h, 'pronto', { get: () => false, configurable: true } );

			} );
			if ( ! demo ) { for ( let j = 4; j < 200; j += 2 ) a.em( j, () => { if ( ! h.vivo || ! h.convencido ) return; if ( j % 8 === 0 ) k.figuras( a.osso( 'head', v, h ).setY( v.y + .4 ), 0, ROSA[ 0 ], { n: 2, dir: EIXO, abre: .2, vel: [ .4, .9 ] } ); alvo = a.alvos( h.pos, 14 )[ 0 ] ?? null; h.alvo = alvo ?? q; if ( ! alvo || Math.hypot( alvo.pos.x - h.pos.x, alvo.pos.z - h.pos.z ) > 4.6 ) return; const s = a.longe( alvo, h.pos, 1, 0 ), D = Math.max( 0, Math.hypot( alvo.pos.x - h.pos.x, alvo.pos.z - h.pos.z ) - alvo.raio - .8 ); a.leva( j, j + .3, h.pos.clone().addScaledVector( s, D ), 'entra', h ); a.em( j + .3, () => { if ( alvo?.vivo ) a.acerta( alvo, 24, { tipo: 'leve', congela: 1, treme: .15, luz: .4, tam: .44, faisca: 12, cor: ROSA, som: 'tapa', empurra: s.clone().multiplyScalar( 2.6 ).setY( 1 ) } ); } ); } ); a.ate( 200 ); }
			else { a.em( 4, () => { const y = a.alvos( q.pos, 9 ).find( x => x !== h ); if ( y ) a.acerta( y, 24, { tipo: 'leve', cor: ROSA } ); } ); a.ate( 6 ); } void C;

		} }

	],

	// Anjo da Live: asas de luz, parceiro caído levanta, vida volta a cada batida, e todo golpe dele chama um raio de sol
	especial: { ocupa: 4.4, corta: false, palco: { dist: 3, haters: [ [ 2.8, .5, 'eterno' ], [ 3.8, - 1, 'eterno' ] ], x: - 2.2, cam: { larg: 8, alt: 5, y: 1.9 }, forte: 0, usa( p ) { [ 6, 8 ].forEach( ( t, i ) => p.mundo.emBatidas( t, () => p.bate( 'pesado', 1, p.bobos[ i ] ) ) ); } }, usa( a ) {

		const { k, P } = a, q = a.quem, N = a.mundo.demo ? 9 : 32, A = a.rec.par, y0 = q.pos.y; let T = a.forte(); while ( T < 2.6 ) T += 4; let abre = 0, bate = 0; for ( const o of [ a.rec.e, a.rec.d ] ) { o.v.c1.copy( a.T[ 0 ] ); o.v.c2.copy( a.T[ 1 ] ); o.v.forca = 0; }
		a.pose( [ [ - .2, 'cura', 'sai' ], [ T - .7, 'encolhe', 'dois' ], [ T, 'abre', 'passa' ], [ T + 1.4, 'paira', 'dois' ], [ T + 2, 'aponta_ceu', 'sai' ], [ T + 2.8, null ] ] ); a.cara( { sorriso: .8 }, 0, T + 3 ); a.firme( 0, T + 1.6, 0 );
		a.em( .1, () => a.som( 'ceu' ) ); a.cada( 1, Math.max( 1, Math.ceil( T ) - 1 ), 1, i => { k.chao.marca( 'onda', { pos: q.pos, raio: 1.4 + i, dura: 1, cor: a.T, forma: 'coracao' } ); k.brilhos( a.peito( q ), a.T[ 1 ], { n: 30, raio: 1.6, radial: 1 } ); a.som( 'carrega', { pos: q.pos } ); } );
		a.de( T - .7, T + 2.6, () => { const b = a.b - T, s = F.dois( lim( ( b + .7 ) / 1 ) ) * ( 1 - F.dois( lim( ( b - 1.7 ) / .9 ) ) ); q.pos.y = a.piso( q.pos.x, q.pos.z, y0 + .6 ) + s * .85; if ( q.vel ) q.vel.y = 0; q.grupo?.position.copy( q.pos ); } );
		a.em( T - .05, () => a.corte( 'frente', { foco: v.copy( q.pos ).setY( q.pos.y + 1.5 ).clone(), dist: 4.4, batidas: 2, alto: 1.1 } ) );
		a.em( T, () => {

			a.som( 'cura' ); a.som( 'live_volta' ); a.som( 'guardiao' ); k.tela.clarao( a.T[ 1 ], .55 ); a.mundo.treme?.( .9 ); a.mundo.tempo?.congela?.( 4 ); for ( const [ R, d ] of [ [ 9, 1.9 ], [ 5, 1.3 ] ] ) k.chao.marca( 'onda', { pos: q.pos, raio: R, dura: d, cor: a.T, forma: 'coracao' } ); k.feixes.liga( 'jato', { a: v.copy( q.pos ).setY( q.pos.y + 16 ).clone(), z: q.pos.clone(), larg: 1.3, cor: a.T[ 0 ], cor2: a.T[ 1 ], dura: 2.2, forca: .9, sai: 1.4 } ); k.luzes.acende( { pos: v.copy( q.pos ).setY( q.pos.y + 3 ).clone(), cor: a.T[ 1 ], forca: 1.6, dura: 2, mestra: true } );
			for ( const x of a.mundo.parceiros ?? [] ) if ( ! x.vivo ) x.levanta?.(); for ( const x of amigos( a ) ) if ( x !== q ) bencao( a, x ); a.area( q.pos, 5, 44, { tipo: 'especial', forca: 7, sobe: 3.6 } );
			k.objeto( A, ( o, dt ) => { const b = a.b - T, s = lim( ( N - b ) * 1.2 ), p = a.a_b = Math.exp( - ( a.b - Math.floor( a.b ) ) * 4 ); abre = F.passa( lim( b * 1.8 ) ) * s; bate += ( ( b < 2.6 ? .5 * Math.sin( a.b * VOLTA ) : .16 * p ) - bate ) * ( 1 - Math.exp( - 14 * dt ) ); a.osso( 'spine_03', v ); o.position.copy( v ).addScaledVector( w.set( Math.sin( q.rumo ), 0, Math.cos( q.rumo ) ), - .13 ); o.rotation.y = q.rumo; o.scale.setScalar( Math.max( .001, ( b < 2.6 ? 1.15 : .92 ) * abre ) ); for ( const [ x, l ] of [ [ a.rec.e, - 1 ], [ a.rec.d, 1 ] ] ) { x.rotation.set( 0, l * ( .42 + bate * .5 ), l * ( .12 + bate * .35 ) ); x.v.forca = s * ( b < 2.6 ? .95 : .55 + .3 * p ); } return ! a.vivo || b > N; } );

		} );
		a.cada( T + 1, N - 1, 1, i => { for ( const x of amigos( a ) ) if ( x.vida < x.vidaMax ) { if ( i % 2 ) x.cura?.( x.vidaMax * .03 ); else a.mundo.cura?.( x, x.vidaMax * .03 ); } a.mundo.hud?.vida?.(); if ( i % 2 === 0 ) k.brilhos( a.peito( q ), a.T[ 1 ], { n: 8, raio: .7 } ); if ( i % 4 === 0 ) for ( const x of a.mundo.parceiros ?? [] ) if ( ! x.vivo ) x.levanta?.(); } );
		// o raio de sol: desce do céu em cima de quem levou o golpe, mesmo de noite
		const f = d => { if ( d.de !== q || d.base <= 0 || d.op.sol || d.op.tipo === 'especial' || a.b < T + .3 || a.b > T + N || ! d.em ) return; const x = d.em; a.em( a.b + .12, () => { if ( x.vivo === false ) return; const p = x.pos.clone(); a.som( 'corte_explode', { pos: p } ); k.feixes.liga( 'jato', { a: v.copy( p ).add( w.set( 3, 15, - 2 ) ).clone(), z: p.clone(), larg: .55, cor: a.T[ 0 ], cor2: a.T[ 1 ], dura: .85, forca: 1.1, entra: .04, sai: .6 } ); k.luzes.acende( { pos: p.clone().setY( p.y + 1.6 ), cor: a.T[ 1 ], forca: 1.2, dura: .7, mestra: true } ); k.chao.marca( 'onda', { pos: p, raio: 2.2, dura: .8, cor: a.T, forma: 'coracao' } ); k.faiscas( p, a.T[ 1 ], { n: 26, vel: [ 2, 7 ] } ); a.mundo.dano( q, x, 22, { tipo: 'especial', nota: 'bom', sol: true } ); } ); };
		P.filtros.add( f ); a.em( T + N, () => { a.som( 'corta_cura' ); k.figuras( a.peito( q ), 5, a.T[ 0 ], { n: 24, raio: .9, vel: [ .4, 1.6 ], vida: [ 1, 2.2 ], peso: .5 } ); } ); a.fim( () => { P.filtros.delete( f ); A.removeFromParent(); } ); a.ate( T + N + .4 );

	} }

};

/** O coração do conselho é um só, fora do trio do escudo */
let solto = null; function coracaoSolto() { return solto ??= coracao(); }
