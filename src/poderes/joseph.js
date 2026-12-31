// JOSEPH: o guardião dele soca, a hora para, o ponteiro corta. Forma: engrenagem. Tudo tem mostrador, ponteiro e tique.
import * as THREE from 'three/webgpu';
import { chapa, metal, cil, poe } from '../elenco/armas.js';
import { batida, clima, lim, F, VOLTA, sorte, CIMA, passo, ritmo } from './comum.js';
import { osso } from './ato.js';
import { junta, Estoque } from './objetos/junta.js';
import { rolo } from './objetos/rolo.js';

const v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion(), RUBI = new THREE.Color( '#ff1f3d' ), GELO = new THREE.Color( '#e9dcff' ), BRASA = new THREE.Color( '#ff8a2a' );
const M = { l: 0 };

/** Faca em forma de ponteiro de relógio */
function faca() {

	const s = new THREE.Shape(); s.moveTo( 0, .30 ); s.quadraticCurveTo( .030, .20, .026, .13 ); s.lineTo( .014, .10 ); s.lineTo( .012, .035 ); s.lineTo( .034, .02 ); s.lineTo( .010, 0 ); s.lineTo( .010, - .05 ); s.lineTo( - .010, - .05 ); s.lineTo( - .010, 0 ); s.lineTo( - .034, .02 ); s.lineTo( - .012, .035 ); s.lineTo( - .014, .10 ); s.lineTo( - .026, .13 ); s.quadraticCurveTo( - .030, .20, 0, .30 );
	const g = new THREE.Group(); poe( g, chapa( s, .012, .004, 2 ), M.aco ??= metal( '#e6ebf2', .12 ) ); poe( g, new THREE.TorusGeometry( .024, .006, 8, 24 ), M.ouro ??= metal( '#e8b23c', .2 ), 0, - .072, 0 ); g.children.forEach( o => o.geometry.rotateX( Math.PI / 2 ) ); g.children[ 1 ].position.set( 0, 0, - .072 ); const r = junta( g ); r.scale.setScalar( 1.25 ); return r;

}

/** Os dois olhos, medidos pelo osso da cabeça */
export function olhos( p, l, saida = new THREE.Vector3() ) { const o = p.osso.head, e = p.escala; o.updateWorldMatrix( true, false ); return saida.set( l * .032 * e, p.alturaOlho - p.alturaCabeca, .098 * e ).divideScalar( e ).applyMatrix4( o.matrixWorld ); }

/** Leva o guardião a um ponto do mundo. k: 0 nas costas do dono, 1 no ponto */
function guarda( a, ponto, rumo, k ) {

	const c = a.quem.pers?.companheiro, g = c?.parent, dono = a.quem.pers.grupo; if ( ! g || k <= 0 ) return; dono.updateWorldMatrix( true, false ); w.copy( ponto ); dono.worldToLocal( w ); g.position.lerp( w, k ); g.rotation.y = ( rumo - dono.rotation.y ) * k; g.scale.setScalar( 1 );

}
const ossoG = ( a, n, s = new THREE.Vector3() ) => { let o = null; a.quem.pers.companheiro?.traverse( x => { if ( x.name === 'g_' + n ) o ??= x; } ); return o ? o.getWorldPosition( s ) : s.copy( a.peito( a.quem ) ); };
/** Mostrador no chão, com o ponteiro dando o tique em cada batida */
const mostrador = ( a, pos, raio, dura, op = {} ) => a.k.chao.marca( 'relogio', { pos, raio, dura, entra: .8, sai: .5, cor: a.T, giro: 0, extra: { hora: .08, minuto: 0, passo: u => { const n = Math.floor( u.b ), k = F.mola( lim( ( u.b - n ) * 2.4 ) ); u.minuto = ( n - 1 + k ) / 12; u.hora = .08 + u.minuto / 12; } }, ...op } );
const engrenagens = ( a, p, n = 8, o = {} ) => a.k.cacos.solta( 'engrenagem', { n: Math.round( n * a.f ), pos: p, vel: [ 1.5, 5 ], tam: [ .025, .065 ], vida: [ .8, 1.6 ], ...o } );

export default {

	forma: 'engrenagem',
	prepara( k ) { this.facas ??= new Estoque( 18, faca ); this.rolo ??= rolo(); k.cacos.prepara( 'engrenagem', 'concreto' ); k.chao.mat( 'relogio' ); k.chao.mat( 'corte' ); k.chao.mat( 'rachadura' ); for ( const j of [ 'jato', 'cabo' ] ) k.feixes.mat( j ); },
	descarta() { this.facas?.descarta(); this.rolo?.traverse( o => o.geometry?.dispose() ); },

	poderes: [

		// Rajada de Socos: o guardião passa à frente e bate 2 vezes por batida enquanto o botão estiver apertado
		{ ocupa: 9.5, segura: 8, palco: { haters: [ [ 2.5, 0, 'eterno' ] ], solta: 5, cam: { larg: 5 } }, usa( a ) {

			const em = a.mira( 8 ); if ( ! em ) return false; a.encara( em.pos ); const { k } = a, pers = a.quem.pers, G = k.corpo.guardiao( pers ), fim = { t: 8 };
			const posto = () => { const p = em.pos, d = v.set( p.x - a.quem.pos.x, 0, p.z - a.quem.pos.z ), l = d.length(); return new THREE.Vector3( p.x, a.quem.pos.y, p.z ).addScaledVector( d.divideScalar( l || 1 ), - ( .98 + em.raio * .5 ) ); };
			a.pose( [ [ - .3, 'puxa', 'sai' ], [ .55, 'comanda', 'passa' ], [ 9, 'comanda' ] ] ); pers.cara = { bravo: .9, sorriso: .5 }; a.fim( () => { pers.cara = null; } );
			const seq = [ [ .3, 'encolhe' ], [ .75, 'soco_prep' ] ]; for ( let i = 0; i < 16; i ++ ) seq.push( [ 1 + i * .5, i % 2 ? 'soco*' : 'soco', 'entra' ], [ 1.10 + i * .5, i % 2 ? 'soco*' : 'soco' ] ); G?.toca( seq, a.t0 );
			let ida = 0, volta = 0, casa = null; a.sai = null; a.de( .25, 12, () => { const b = a.b; ida = F.dois( lim( ( b - .25 ) / .6 ) ); if ( a.sai !== null ) volta = F.dois( lim( ( b - a.sai - .9 ) / .8 ) ); const p = casa && volta ? casa : posto(); if ( a.sai !== null && ! casa ) casa = p; guarda( a, p, a.rumo, ida * ( 1 - volta ) ); if ( volta >= 1 ) a.acaba(); } );
			const mao = [ k.fitas.nova( { cor: a.T[ 0 ], vida: .16 } ), k.fitas.nova( { cor: a.T[ 2 ], vida: .16 } ) ], A = new THREE.Vector3(), B = new THREE.Vector3(); a.de( .8, 10, () => { if ( volta > .1 ) return; [ 'r', 'l' ].forEach( ( s, j ) => { ossoG( a, 'middle_01_' + s, A ); ossoG( a, 'lowerarm_' + s, B ); B.lerp( A, .45 ); k.fitas.ponto( mao[ j ], A.clone().setY( A.y + .07 ), B.clone().setY( B.y - .03 ) ); } ); } );
			a.em( .3, () => { k.vultos.guardiao( pers, true, { jeito: 'luz', cor: a.T[ 1 ], cor2: a.T[ 2 ], dura: .9, forca: .9 } ); k.poeira( a.quem.pos, { n: 10, raio: .4 } ); a.som( 'guardiao' ); } );
			const luz = k.luzes.acende( { cor: a.T[ 1 ], forca: .22, fixa: true, segue: () => ossoG( a, 'spine_03', w ).clone(), treme: .3 } ); a.fim( () => k.luzes.apaga( luz ) );
			const acaba = t => { if ( a.sai !== null ) return; a.sai = t; a.fila = a.fila.filter( x => ! x.soco || x.t < t - .01 ); G?.toca( [ [ t - .5, 'gancho_prep' ], [ t, 'gancho', 'entra' ], [ t + .7, 'gancho' ], [ t + 1.6, null ] ], a.t0 );
				a.em( t, () => { const p = a.peito( em ); a.acerta( em, 64, { tipo: 'pesado', congela: 4, treme: .8, luz: 1.5, tam: 1.05, empurra: a.longe( em, undefined, 5.5, 4.6 ), faisca: 60, dir: v.set( a.dir.x * .5, 1, a.dir.z * .5 ).normalize().clone() } ); k.estouros.estoura( { pos: p, tam: 1.5 * a.f, forma: 'cone', cor: [ a.T[ 0 ], a.T[ 1 ], a.T[ 2 ] ], dura: .7, forca: .7 } ); engrenagens( a, p, 14 ); k.poeira( em.pos, { n: 40, raio: .5, vel: [ 1.5, 4 ] } ); k.chao.marca( 'onda', { pos: em.pos, raio: 2.8 * a.f, dura: 1, cor: a.T, forma: 'engrenagem' } ); k.tela.corre( a.T[ 0 ], .9 ); a.som( 'golpe_final' ); } );
				a.pose( [ [ t - .5, 'comanda' ], [ t, 'chama', 'passa' ], [ t + 1, 'chama' ], [ t + 1.6, null ] ] ); a.ocupa = t + 1; a.ate( t + 1.8 ); };
			for ( let i = 0; i < 16; i ++ ) { const t = 1 + i * .5; a.em( t, () => { if ( a.sai !== null && t >= a.sai - .01 ) return; const p = a.peito( em ).add( v.set( sorte( - .18, .18 ), sorte( - .22, .28 ), 0 ) ).addScaledVector( a.dir, - em.raio * .7 ); a.acerta( em, 14, { tipo: 'leve', ponto: p, congela: 1, treme: .16, luz: .45, tam: .34 + ( i % 4 === 0 ? .12 : 0 ), faisca: 12, tom: 1 + ( i % 4 ) * .06, empurra: v.copy( a.dir ).multiplyScalar( .35 ).setY( 0 ).clone() } ); k.corpo.baque( pers, .25 ); if ( i % 2 === 0 ) k.vultos.guardiao( pers, true, { jeito: 'luz', cor: a.T[ 0 ], cor2: a.T[ 2 ], dura: .55, sai: .5, forca: .55 } ); if ( i % 4 === 3 ) engrenagens( a, p, 3 ); if ( ! em.vivo ) acaba( Math.ceil( a.b ) ); } ); a.fila.at( - 1 ).soco = true; }
			a.aoSoltar = () => acaba( Math.max( 2, Math.ceil( a.b + .15 ) ) ); a.em( 7.9, () => acaba( 9 ) ); void fim;

		} },

		// Facas: 6 ponteiros em leque. Com o tempo parado, ficam no ar esperando
		{ ocupa: 1.5, palco: { haters: [ [ 2.9, 0, 'eterno' ], [ 3.4, 1.25, 'eterno' ], [ 3.3, - 1.3, 'eterno' ] ], cam: { larg: 6 } }, usa( a ) {

			const em = a.mira( 11 ); if ( em ) a.encara( em.pos ); const { k } = a, l = a.alvos( a.quem.pos, 11 ).filter( x => Math.abs( Math.atan2( Math.sin( Math.atan2( x.pos.x - a.quem.pos.x, x.pos.z - a.quem.pos.z ) - a.rumo ), Math.cos( Math.atan2( x.pos.x - a.quem.pos.x, x.pos.z - a.quem.pos.z ) - a.rumo ) ) ) < .75 );
			a.pose( [ [ - .3, 'joga_prep', 'sai' ], [ .32, 'joga_prep' ], [ .5, 'joga', 'entra' ], [ 1.1, 'joga' ], [ 1.7, null ] ] ); a.cara( { sorriso: .7, bravo: .6 }, 0, 1.6 ); const parado = a.P.tempoParado;
			const F6 = Array.from( { length: 6 }, ( _, i ) => { const o = a.rec.facas.pega(), g = ( i - 2.5 ) * .155, alvo = l.length ? l.reduce( ( m, x ) => { const d = Math.abs( Math.atan2( x.pos.x - a.quem.pos.x, x.pos.z - a.quem.pos.z ) - a.rumo - g ); return d < m[ 1 ] ? [ x, d ] : m; }, [ l[ 0 ], 9 ] )[ 0 ] : null; return { o, g, alvo, de: new THREE.Vector3(), ate: new THREE.Vector3(), fita: k.fitas.nova( { cor: i % 2 ? a.T[ 2 ] : a.T[ 0 ], vida: .20, forca: .9 } ), n: new THREE.Vector3( sorte( - .10, .10 ), sorte( - .22, .20 ), 0 ) }; } );
			a.em( .04, () => { k.brilhos( a.osso( 'hand_r' ), a.T[ 0 ], { n: 14, vel: [ .2, 1 ], vida: [ .2, .5 ] } ); a.som( 'faca_saca' ); } );
			for ( const f of F6 ) {

				let vivo = true, preso = null, solta = null; const chega = 1; k.objeto( f.o, ( o, dt ) => {

					const b = a.b; if ( ! vivo ) return true; const s = Math.sin( a.rumo + f.g ), c = Math.cos( a.rumo + f.g );
					if ( b < .46 ) { a.osso( 'hand_r', v ); a.osso( 'middle_01_r', w ); f.o.position.copy( w ).lerp( v, - .3 ); f.o.rotation.set( - 1.15, a.rumo + f.g * 2.6, 0, 'YXZ' ); f.o.scale.setScalar( 1.25 * lim( b * 8 ) ); f.de.copy( f.o.position ); return false; }
					if ( ! f.foi ) { f.foi = true; f.o.scale.setScalar( 1.25 ); if ( f.alvo ) a.peito( f.alvo, f.ate ).add( f.n ); else f.ate.set( f.de.x + s * 9, a.piso( f.de.x + s * 9, f.de.z + c * 9 ) + .1, f.de.z + c * 9 ); if ( a.P.tempoParado ) f.para = f.de.clone().add( v.set( s, .12 + f.n.y * .5, c ).multiplyScalar( 1.1 + Math.abs( f.g ) ) ); }
					if ( f.para ) { // tempo parado: anda um pouco e trava no ar

						if ( a.P.tempoParado ) { f.o.position.lerpVectors( f.de, f.para, F.seco( lim( ( b - .46 ) / .5 ) ) ); f.o.lookAt( f.ate ); f.o.rotateZ( .9 ); f.o.position.y += Math.sin( batida.b * 25 + f.g * 40 ) * .0012; solta = null; a.ate( b + 3 ); return false; }
						if ( solta === null ) { solta = b; f.de.copy( f.o.position ); }

					}
					const t0 = solta ?? .46, t1 = solta === null ? chega : solta + .3, t = lim( ( b - t0 ) / ( t1 - t0 ) ); if ( f.alvo ) a.peito( f.alvo, f.ate ).add( f.n ).addScaledVector( v.set( s, 0, c ), - f.alvo.raio * .55 );
					if ( t < 1 ) { f.o.position.lerpVectors( f.de, f.ate, t ); f.o.position.y += Math.sin( t * Math.PI ) * .10; f.o.lookAt( f.ate ); f.o.rotateZ( t * 9 ); k.fitas.risco( f.fita, f.o.position, .022, a.mundo.camera ); return false; }
					if ( preso === null ) { // cravou

						preso = b; k.fitas.risco( f.fita, f.ate, .022, a.mundo.camera ); if ( f.alvo ) { f.lugar = f.ate.clone().sub( f.alvo.pos ); a.acerta( f.alvo, 13, { ponto: f.ate.clone(), congela: 2, treme: .22, luz: .5, tam: .30, faisca: 14, mestra: false, dir: v.set( - s, .4, - c ).clone(), empurra: v.set( s, 0, c ).multiplyScalar( .5 ).clone() } ); } else k.faiscas( f.ate, a.T[ 0 ], { n: 10 } ); a.ate( b + 1.8 );

					}
					if ( f.alvo ) f.o.position.copy( f.alvo.pos ).add( f.lugar ); f.o.rotation.z += Math.sin( b * 60 ) * .04 * Math.exp( - ( b - preso ) * 6 ); if ( b > preso + 1.5 || f.alvo && ! f.alvo.vivo ) { k.brilhos( f.o.position, a.T[ 0 ], { n: 10, vel: [ .2, .8 ] } ); vivo = false; return true; } void dt; return false;

				} );

			}
			a.em( .5, () => a.som( 'faca_voa' ) ); a.ate( 2.6 ); a.fim( () => { if ( ! parado ) for ( const f of F6 ) f.o.visible = false; } );

		} },

		// Tempo Pulado: o mundo perde a cor por 1 batida; quando ela volta, ele já está atrás do alvo
		{ ocupa: 1.9, palco: { haters: [ [ 2.6, 0, 'eterno' ] ], x: - 1.5, cam: { larg: 5.6, x: .1 } }, usa( a ) {

			const em = a.mira( 9 ); if ( ! em ) return false; a.encara( em.pos ); const { k } = a, d = a.dir, de = a.quem.pos.clone(), ate = em.pos.clone().addScaledVector( d, .98 + em.raio ); ate.y = a.piso( ate.x, ate.z ); const pers = a.quem.pers;
			a.pose( [ [ - .2, 'chama', 'seco' ], [ .2, 'chama' ], [ .5, 'soco_prep', 'seco' ], [ .82, 'soco_prep' ], [ 1, 'soco', 'entra' ], [ 1.5, 'soco' ], [ 2.2, null ] ] ); a.cara( { sorriso: .8, bravo: .7 }, 0, 2 );
			a.em( .02, () => { a.mundo.tempo?.para?.( 1, [ a.quem ] ); a.P.tempoParado = true; k.rapidez = 0; k.tela.semCor( .92, { varre: .34, ponto: () => a.peito( a.quem, w ), cor: a.T[ 1 ] } ); a.som( 'tempo_para' ); mostrador( a, de, 1.7, 1.5, { entra: .3 } ); k.luzes.acende( { pos: a.frente( .3, 0, 1.2 ), cor: a.T[ 2 ], forca: .8, dura: .8, mestra: true } ); } );
			a.em( .36, () => { k.vultos.congela( pers, { jeito: 'tinta', cor: a.T[ 1 ], cor2: a.T[ 2 ], dura: 1.35, sai: .7 } ); for ( let i = 0; i < 9; i ++ ) { const p = de.clone().lerp( ate, ( i + .5 ) / 9 ); p.y += .06; k.faisca.solta( { tipo: 'icone', figura: 15, n: 1, pos: p.clone().setY( p.y + .55 + Math.sin( i ) * .1 ), vel: [ 0, .01 ], tam: [ .12, .12 ], vida: [ .55, .55 ], cor: a.T[ i % 3 ], forca: clima.tinta.value * 1.2 } ); } a.poe( a.quem, ate ); a.vira( a.rumo + Math.PI ); k.rapidez = .02; } );
			a.em( .97, () => { a.P.tempoParado = false; k.rapidez = 1; k.tela.semCor( 0 ); a.som( 'tempo_volta' ); } );
			a.em( 1, () => { const p = a.peito( em ).addScaledVector( d, em.raio * .8 ); a.acerta( em, 48, { tipo: 'pesado', ponto: p, congela: 4, treme: .6, luz: 1.2, tam: .85, empurra: d.clone().multiplyScalar( - 4.6 ).setY( 1.6 ), faisca: 40, dir: d.clone().negate() } ); engrenagens( a, p, 10 ); engrenagens( a, de.clone().setY( de.y + 1 ), 8 ); k.poeira( ate, { n: 18 } ); k.tela.corre( a.T[ 0 ], .6 ); } );
			a.fim( () => { if ( a.P.tempoParado && a.P.donoTempo !== 'especial' ) { a.P.tempoParado = false; k.rapidez = 1; k.tela.semCor( 0 ); } } ); a.ate( 2.4 );

		} },

		// Olhar Cortante: dois jatos finos saem dos olhos, abrem um corte no chão e atravessam todo mundo em linha
		{ ocupa: 2.6, palco: { haters: [ [ 2.5, .02, 'eterno' ], [ 3.9, - .1, 'eterno' ] ], x: - 1.9, cam: { larg: 6.6, x: .3 } }, usa( a ) {

			const em = a.mira( 13 ); if ( em ) a.encara( em.pos ); const { k } = a, p = a.quem.pers, d = a.dir, L = 11, pers = p, o1 = new THREE.Vector3(), alvo = new THREE.Vector3();
			a.pose( [ [ - .3, 'mira', 'sai' ], [ .72, 'mira' ], [ 1, 'jato', 'entra' ], [ 2.1, 'jato' ], [ 2.8, null ] ] ); a.cara( { bravo: 1, forca: .5, boca: .35 }, 0, 2.4 );
			const l0 = k.luzes.acende( { cor: a.T[ 2 ], forca: .5, fixa: true, sobe: 1, segue: () => olhos( pers, 0, w ).addScaledVector( d, .25 ).clone() } ); a.fim( () => k.luzes.apaga( l0 ) );
			a.de( 0, 1, ( t, dt ) => { for ( const s of [ - 1, 1 ] ) { olhos( p, s, o1 ); k.faisca.solta( { tipo: 'brilho', n: 2, pos: o1, vel: [ 0, .08 ], tam: [ .02, .035 + t * .03 ], vida: [ .06, .12 ], cor: GELO, forca: clima.luz.value * ( .5 + t ) } ); } if ( dt ) k.faisca.solta( { tipo: 'faisca', n: 3, pos: olhos( p, 0, o1 ), raio: .55, radial: 1, vel: [ - 2.4, - 1.4 ], vida: [ .16, .26 ], tam: [ .006, .012 ], cor: a.T[ 2 ], forca: clima.luz.value } ); } );
			let jatos = null; const mira = b => { const t = F.sai( lim( ( b - 1 ) / .30 ) ); alvo.copy( a.quem.pos ).addScaledVector( d, 1.1 + t * L ); alvo.y = a.piso( alvo.x, alvo.z ) + .02 + t * .55; return alvo; };
			a.em( 1, () => { mira( 1 ); jatos = [ - 1, 1 ].map( s => k.feixes.liga( 'jato', { a: olhos( p, s ), z: alvo, larg: .036 * a.f, cor: a.T[ 2 ], cor2: a.T[ 2 ], forca: .9 } ) ); a.som( 'jato' ); k.chao.marca( 'corte', { pos: a.frente( L * .5 + .7 ), raio: L * .5, dura: 6, entra: .32, sai: 1.5, brasa: 1.5, cor: [ BRASA, new THREE.Color( '#ff3a10' ), a.T[ 2 ] ], extra: { largo: .040 * a.f, eixo: a.rumo + Math.PI } } ); k.tela.corre( a.T[ 2 ], .7 ); } );
			const linha = () => a.alvos( a.quem.pos, L + 2 ).filter( x => { const X = x.pos.x - a.quem.pos.x, Z = x.pos.z - a.quem.pos.z, f = X * d.x + Z * d.z; return f > 0 && Math.abs( X * d.z - Z * d.x ) < .55 + x.raio; } );
			a.em( 1.0, () => { for ( const x of linha() ) { a.acerta( x, 66, { congela: 3, treme: .5, luz: .8, tam: .62, faisca: 30, dir: d.clone(), empurra: d.clone().multiplyScalar( 1.2 ).setY( .3 ) } ); } } );
			a.de( 1, 2, ( t, dt ) => { mira( a.b ); jatos?.forEach( ( f, i ) => { olhos( p, i * 2 - 1, f.v.a ); f.v.z.copy( alvo ).addScaledVector( v.crossVectors( d, CIMA ), ( i * 2 - 1 ) * - .03 ); } ); if ( dt ) { k.faisca.solta( { tipo: 'gota', n: 5, pos: olhos( p, 0, o1 ), ate: alvo, forma: 3, vel: [ .3, 1.2 ], vida: [ .2, .5 ], tam: [ .008, .02 ], cor: GELO, forca: clima.tinta.value, peso: 5 } ); k.po.solta( { tipo: 'fumaca', n: 2, pos: w.copy( a.quem.pos ).addScaledVector( d, 1 + Math.random() * L * lim( ( a.b - 1 ) * 3 ) ), vel: [ .3, .9 ], tam: [ .15, .4 ], vida: [ .5, 1.1 ], cor: GELO, cor2: GELO, peso: - 1.2 } ); } } );
			a.em( 2, () => { jatos?.forEach( f => k.feixes.apaga( f, .12 ) ); a.som( 'corte_explode' ); const c = a.quem.pos; for ( let i = 0; i < 6; i ++ ) { v.copy( c ).addScaledVector( d, 1.6 + i * 1.5 ); v.y = a.piso( v.x, v.z ) + .03; k.fogo( v, BRASA, new THREE.Color( '#ff3a10' ), { n: 8, vel: [ 1, 3.5 ], dir: CIMA, abre: .25, tam: [ .05, .16 ], vida: [ .25, .6 ] } ); k.faiscas( v, BRASA, { n: 9, dir: CIMA, abre: .35, vel: [ 2, 6 ] } ); } for ( const x of linha() ) a.acerta( x, 34, { congela: 2, treme: .4, tam: .5, luz: .7, cor: [ BRASA, a.T[ 1 ], a.T[ 2 ] ], empurra: v.set( 0, 3.2, 0 ).clone() } ); } ); a.ate( 3.2 );

		} },

		// Sede de Vampiro: agarra, ergue e bebe a energia pelo braço. Sem sangue: é a luz do hater que passa para ele
		{ ocupa: 3.8, palco: { haters: [ [ 2.4, 0, 'eterno' ] ], cam: { larg: 4.4, alt: 2.6, y: 1.12 } }, usa( a ) {

			const em = a.mira( 7 ); if ( ! em ) return false; a.encara( em.pos ); const { k } = a, d = a.dir, pers = a.quem.pers, perto = em.pos.clone().addScaledVector( d, - ( .62 + em.raio ) ); a.leva( .3, .95, perto, 'dois' ); const A = k.corpo.ator( pers ), chao0 = em.pos.clone();
			a.pose( [ [ - .2, 'agacha', 'sai' ], [ .35, 'corre' ], [ .7, 'soco_prep' ], [ 1, 'agarra', 'entra' ], [ 1.25, 'agarra' ], [ 1.6, 'levanta', 'passa' ], [ 3, 'levanta' ], [ 3.25, 'puxa' ], [ 3.5, 'empurra', 'entra' ], [ 4, 'empurra' ], [ 4.7, null ] ] ); a.cara( { bravo: 1, sorriso: .7, boca: .5 }, .6, 3.5 );
			const fita = k.fitas.nova( { cor: RUBI, vida: .3 } ); a.de( .3, 1, () => { a.osso( 'hand_r', v ); k.fitas.ponto( fita, v.clone().setY( v.y + .06 ), v.clone().setY( v.y - .06 ) ); } );
			a.em( 1, () => { a.acerta( em, 20, { tipo: 'leve', congela: 3, treme: .4, tam: .5, luz: .6, cor: [ RUBI, a.T[ 1 ], a.T[ 2 ] ] } ); a.efeito( em, 'travado', 2.5 ); em.fora = true; a.som( 'agarra' ); } ); a.fim( () => { em.fora = false; } );
			a.de( 1, 3.5, () => { const s = F.passa( lim( ( a.b - 1.25 ) / .4 ) ) * .42, t = a.b * 40; a.osso( 'hand_r', v ); a.poe( em, w.set( v.x + d.x * em.raio * .55, chao0.y + s + Math.sin( t ) * .006, v.z + d.z * em.raio * .55 ), false ); } );
			let cabos = []; a.em( 1.5, () => { cabos = [ 0, 1, 2, 3 ].map( i => k.feixes.liga( 'cabo', { a: a.peito( em ), z: a.osso( 'spine_03' ), larg: .030 - i * .004, cor: i % 2 ? a.T[ 0 ] : new THREE.Color( '#ff7a5a' ), cor2: RUBI, forca: .75 * a.f, barriga: .05 + i * .045 } ) ); a.som( 'suga' ); } );
			const lz = { x: null }; a.em( 1.4, () => { lz.x = k.luzes.acende( { cor: RUBI, forca: .75 * a.f, fixa: true, sobe: .4, mestra: true, segue: () => a.osso( 'hand_r', w ).clone(), treme: .25 } ); k.vultos.veste( pers, { cor: a.T[ 0 ], cor2: RUBI, dura: 2.2, forca: .8, entra: .3 } ); } ); a.fim( () => k.luzes.apaga( lz.x ) );
			a.de( 1.5, 3.2, ( t, dt ) => { a.osso( 'hand_r', v ); a.osso( 'spine_03', w ); cabos.forEach( ( c, i ) => { a.peito( em, c.v.a ); c.v.a.y += ( i - 1.5 ) * .13; if ( i % 2 ) c.v.z.copy( w ); else c.v.z.copy( v ).lerp( w, .3 ); } ); if ( dt ) k.faisca.solta( { tipo: 'pixel', n: 3, pos: a.peito( em, v ), raio: .22, dir: w.sub( v ).normalize(), abre: .18, vel: [ 1.6, 2.8 ], vida: [ .25, .45 ], tam: [ .014, .030 ], cor: RUBI, cor2: a.T[ 0 ], forca: clima.luz.value * .8 } ); } );
			a.cada( 1.5, 4, .5, i => { a.mundo.dano( a.quem, em, 9, { tipo: 'poder', nota: a.notaCrua } ); a.mundo.cura?.( a.quem, ( a.quem.vidaMax ?? 100 ) * .05 ); k.brilhos( a.osso( 'spine_03' ), a.T[ 0 ], { n: 12, raio: .25, vel: [ .2, .9 ], peso: - 1.6 } ); k.chao.marca( 'onda', { pos: a.quem.pos, raio: 1.1, dura: .5, cor: [ a.T[ 0 ], RUBI, RUBI ], forma: 'engrenagem', forca: .55 } ); a.som( 'cura', { pos: a.quem.pos, tom: 1 + i * .12 } ); } );
			a.em( 3.2, () => cabos.forEach( c => k.feixes.apaga( c, .2 ) ) );
			a.em( 3.5, () => { em.fora = false; a.acerta( em, 32, { tipo: 'pesado', congela: 4, treme: .7, tam: .9, luz: 1.2, empurra: d.clone().multiplyScalar( 6.5 ).setY( 2.4 ), faisca: 44, dir: d.clone(), cor: [ a.T[ 0 ], RUBI, a.T[ 2 ] ] } ); k.poeira( a.quem.pos, { n: 22 } ); k.tela.corre( RUBI, .7 ); } ); a.ate( 4.8 );

		} }

	],

	// O TEMPO PAROU: 9 segundos. O que ele bate fica guardado e cai tudo junto, com um rolo compressor por cima
	especial: { ocupa: 2, corta: false, palco: { haters: [ [ 2.4, .1, 'eterno' ], [ 3.3, 1.5, 'eterno' ], [ 3.2, - 1.2, 'eterno' ] ], x: - 1.5, cam: { larg: 7.4, alt: 3.6, y: 1.35, x: .5, sobe: .7 }, forte: 3, usa( p, eu ) { const A = [ [ 3, 2 ], [ 6, 1 ], [ 9, 0 ] ]; for ( const [ t, i ] of A ) p.mundo.emBatidas( t, () => { const u = p.poderes.usa( eu, i, { livre: true, nota: 'BOM' } ); if ( i === 0 ) p.mundo.emBatidas( 4, () => u?.solta() ); } ); } }, usa( a ) {

		const { k, P } = a, pers = a.quem.pers, dur = Math.max( 8, Math.round( 9 / batida.seg ) ), fim = 1 + Math.ceil( ( dur + ( a.t0 + 1 - batida.base ) % 4 ) / 4 ) * 4 - ( a.t0 + 1 - batida.base ) % 4, c = a.frente( 1.8 ), G = k.corpo.guardiao( pers ), guardados = [], selos = [];
		a.pose( [ [ - .2, 'encolhe', 'sai' ], [ .7, 'encolhe' ], [ 1, 'abre', 'entra' ], [ 2, 'abre' ], [ 2.6, null ] ] ); G?.toca( [ [ .2, 'encolhe' ], [ .7, 'encolhe' ], [ 1, 'abre', 'entra' ], [ 2.4, 'abre' ], [ 3, null ] ], a.t0 ); a.cara( { bravo: 1, boca: .9, forca: .6 }, .5, 2.2 );
		a.de( .2, 3, () => { const b = a.b, s = F.dois( lim( ( b - .3 ) / .6 ) ) * ( 1 - F.dois( lim( ( b - 2.3 ) / .6 ) ) ); if ( s > 0 ) guarda( a, a.frente( - .75, .05, .55 ), a.rumo, s ); } );
		a.em( .5, () => { k.poeira( c, { n: 60, raio: 3, vel: [ .6, 2.4 ], vida: [ 1.2, 2.4 ], radial: .4 } ); k.cacos.solta( 'concreto', { n: 16, pos: c, raio: 2, vel: [ 2, 4.5 ], tam: [ .03, .09 ], vida: [ 3, 4 ] } ); a.corte( 'baixo', { foco: a.quem.pos.clone().setY( a.quem.pos.y + 1.5 ), dist: 3.6, batidas: 1.4, sobe: .1 } ); } );
		const antes = P.tempoParado; a.em( 1, () => {

			P.tempoParado = true; P.donoTempo = 'especial'; k.rapidez = 0; a.mundo.tempo?.para?.( fim - 1, [ a.quem ] ); k.tela.clarao( a.T[ 1 ], .5 ); k.tela.semCor( .88, { varre: .9, ponto: () => a.peito( a.quem, w ), cor: a.T[ 0 ] } ); a.som( 'tempo_para' ); a.mundo.treme?.( .7 );
			a.relogio = mostrador( a, c, 6.5, fim + .4, { entra: .9, sai: .4 } ); k.luzes.acende( { pos: a.peito( a.quem ), cor: a.T[ 1 ], forca: 2, dura: 1.4, mestra: true } ); k.vultos.congela( pers, { jeito: 'luz', cor: a.T[ 0 ], cor2: a.T[ 2 ], dura: 1.2 } ); engrenagens( a, a.peito( a.quem ), 12 );
			a.filtro = d => { if ( d.de?.lado !== a.quem.lado || ! P.tempoParado ) return; guardados.push( [ d.em, d.base, d.op ] ); const p = d.op.ponto ?? osso( d.em, 'spine_03' ); if ( selos.length < 9 ) selos.push( k.estouros.estoura( { pos: p.clone().add( v.set( sorte( - .3, .3 ), sorte( - .4, .4 ), sorte( .1, .3 ) ) ), tam: .34, forma: 'engrenagem', cor: a.T, dura: 1, preso: true } ) ); return false; }; P.filtros.add( a.filtro );

		} );
		a.cada( 2, fim - 2, 1, i => { const p = a.relogio?.position ?? c; a.som( 'tique', { pos: p, tom: i % 4 === 3 ? 1.5 : 1 } ); k.chao.marca( 'onda', { pos: p, raio: 6.2, dura: .7, cor: a.T, forma: 'aro', forca: .30, extra: { largo: .4 } } ); } );
		// o rolo aparece lá no alto, desce devagar enquanto o tempo está parado e cai no tempo forte
		const R = a.rec.rolo, alvo = () => { const l = a.alvos( c, 9 ); if ( ! l.length ) return c.clone(); const m = new THREE.Vector3(); l.forEach( x => m.add( x.pos ) ); return m.divideScalar( l.length ); }; let onde = null, sombra = null;
		a.em( fim - 3, () => { onde = alvo(); onde.y = a.piso( onde.x, onde.z ); sombra = k.chao.marca( 'queimado', { pos: onde, raio: 2.6, dura: 3.2, entra: 2.8, sai: .2, forca: .55, cor: a.T } ); a.som( 'rolo_aparece' ); k.objeto( R, o => { const b = a.b - fim; if ( b < 0 ) { const t = lim( ( b + 3 ) / 3 ); o.position.set( onde.x, onde.y + 5.6 - t * 1.6 - F.entra( lim( ( b + .35 ) / .35 ) ) * 4.0, onde.z ); o.rotation.set( .22 * ( 1 - F.entra( lim( ( b + .35 ) / .35 ) ) ), a.rumo + 1.2, .16 * ( 1 - F.entra( lim( ( b + .35 ) / .35 ) ) ), 'YXZ' ); o.scale.setScalar( F.passa( lim( ( b + 3 ) / .6 ) ) ); } else { const t = Math.exp( - b * 5 ); o.position.y = onde.y - .06 - Math.abs( Math.sin( b * 9 ) ) * t * - .16; o.rotation.set( 0, a.rumo + 1.2, Math.sin( b * 14 ) * t * .05, 'YXZ' ); if ( b > 1.9 ) { o.scale.setScalar( Math.max( .001, 1 - F.entra( lim( ( b - 1.9 ) / .4 ) ) ) ); } } return b > 2.35 || ! a.vivo && b < 0; } ); } );
		a.em( fim - 1, () => a.corte( 'baixo', { foco: onde.clone().setY( onde.y + 1.6 ), dist: 7, batidas: 2.6, alto: .5, vira: - .5, sobe: .5 } ) );
		a.em( fim - .04, () => { P.tempoParado = false; P.donoTempo = null; k.rapidez = 1; k.tela.semCor( 0 ); P.filtros.delete( a.filtro ); } );
		a.em( fim, () => {

			a.som( 'tempo_volta' ); a.som( 'rolo_cai' ); for ( const o of selos ) o.v.preso = false; const soma = new Map(); for ( const [ em, b, op ] of guardados ) soma.set( em, [ ( soma.get( em )?.[ 0 ] ?? 0 ) + b, op ] ); for ( const [ em, [ b, op ] ] of soma ) if ( em.vivo !== false ) a.mundo.dano( a.quem, em, b, { ...op, tipo: 'poder', direto: true } );
			for ( const x of a.alvos( onde, 4.2 ) ) a.acerta( x, 230, { tipo: 'especial', congela: 5, treme: 1.4, luz: 0, tam: .9, empurra: a.longe( x, onde, 5.5, 5 ) } );
			k.luzes.acende( { pos: onde.clone().setY( onde.y + 1 ), cor: a.T[ 1 ], forca: 3 * a.f, dura: 1.2, mestra: true } ); k.chao.marca( 'rachadura', { pos: onde, raio: 4.6, dura: 9, entra: .12, sai: 2, brasa: .9, cor: a.T } ); for ( const [ r, f ] of [ [ 7.5, 'engrenagem' ], [ 5, 'aro' ] ] ) k.chao.marca( 'onda', { pos: onde, raio: r * a.f, dura: 1.6, cor: a.T, forma: f } );
			k.poeira( onde, { n: 130, raio: 1.6, vel: [ 3, 8 ], tam: [ .5, 1.5 ], vida: [ .9, 2.2 ], forma: 2, radial: .92 } ); k.cacos.solta( 'concreto', { n: 46, pos: onde, raio: 1.4, vel: [ 3, 9 ], tam: [ .05, .20 ], vida: [ 1.4, 2.6 ] } ); engrenagens( a, onde.clone().setY( onde.y + 1.2 ), 26, { vel: [ 3, 9 ] } ); k.faiscas( onde.clone().setY( onde.y + .3 ), a.T[ 0 ], { n: 120, vel: [ 4, 13 ], cor2: a.T[ 1 ], raio: 1.4 } ); k.tela.corre( a.T[ 0 ], 1.3 ); k.tela.clarao( a.T[ 0 ], .55 ); a.mundo.cidade?.quebra?.( onde, 4.5, 1 );

		} );
		a.em( fim + 2, () => { engrenagens( a, onde.clone().setY( onde.y + 1 ), 18 ); k.poeira( onde, { n: 40, raio: 1.4 } ); } );
		a.fim( () => { P.filtros.delete( a.filtro ); if ( P.donoTempo === 'especial' ) { P.donoTempo = null; P.tempoParado = false; k.rapidez = 1; k.tela.semCor( 0 ); } for ( const o of selos ) o.v.preso = false; void antes; } ); a.ate( fim + 3 );

	} }

};
void q; void passo; void ritmo; void cil; void VOLTA;
