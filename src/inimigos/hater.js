// Os haters: um corpo de luta só (chega, cerca, ataca, apanha, cai e vira pixel) e um truque por tipo, como no documento.
// Só atacam em cima da batida, com luz e som uma batida antes. Quem resolve se acertou é o mundo.
import * as THREE from 'three/webgpu';
import { ELENCO } from '../elenco/dados.js';
import { Lutador, volta, lim } from '../jogo/lutador.js';
import { vidaHater, danoHater, VERIFICADO, FRAQUEZA, BASE } from '../jogo/contas.js';
import { corDoNivel, nick } from './dados.js';
import { tecla } from './trecos.js';

const v = new THREE.Vector3(), w = new THREE.Vector3(), R = Math.random, um = a => a[ R() * a.length | 0 ], VERMELHO = [ 1.2, .16, .06 ];

export class Hater extends Lutador {

	constructor( mundo, T, nivel, pos, { verificado = false, copiaDe = null, roupa, escala, vida, nome, nick: apelido, chefe = null, dano, contas = 0, bon: corpo = null } = {} ) {

		const I = mundo.inimigos, E = escala ?? .95 + R() * .1, cor = corDoNivel( nivel ), bon = corpo ?? I.corpos.nasce( { roupa: roupa ?? um( T.corpos ), escala: E, cor, selo: verificado ? 1 : 0, solto: T.id === 'hacker' ? 1 : 0, contas } );
		super( mundo, 'hater', { raio: .34 * E, altura: bon.altura, vida: vida ?? vidaHater( nivel ) * ( verificado ? VERIFICADO.vida : 1 ) } );
		Object.assign( this, { bon, T, tipo: T.id, nivel, nick: copiaDe?.nick ?? apelido ?? nick(), nome: nome ?? T.nome, cor, verificado, copiaDe, chefe, dano: dano ?? danoHater( nivel ) * ( copiaDe ? .5 : 1 ), X: chefe ? {} : TRUQUES[ T.id ] ?? {} } );
		this.pos.copy( pos ); this.pos.y = mundo.cidade.chao( pos.x, pos.z, 50 ); this.rumo = this.rumoPara( mundo.jogador.pos ); this.estado = 'chega'; this.desde = mundo.t; this.atk = null; this.gira = R() < .5 ? 1 : - 1; this.humor = R() * 6; this.tonto = - 9; this.aberto = - 9; this.golpeN = 0; this.seguidos = 0; this.ultimaDor = - 9; this.vez0 = 0; this.sumido = 0; this.m = { x: 0, z: 0, a: 9, olha: null };
		bon.fim = 1; bon.semSombra = copiaDe ? 1 : 0; bon.falha = ( copiaDe ? 1.5 : .75 ) + nivel * .006; bon.olho = 3.2; bon.pos.copy( this.pos ); bon.rumo = this.rumo; if ( ! copiaDe ) this.X.nasce?.( this );

	}
	osso( nome, saida = v ) { return this.bon.osso( nome, saida ); }
	muda( e ) { this.estado = e; this.desde = this.mundo.t; }
	get atacavel() { return this.vivo && this.estado !== 'chega' && this.estado !== 'escapa'; }
	get pronto() { return this.vivo && this.estado === 'cerca' && this.tonto <= this.mundo.bat && this.tempo > 0 && ! this.tem( 'medo' ) && this.mundo.t - this.desde > .25; }
	texto( t ) { this.mundo.hud?.numero( this, t, 'texto' ); }

	// ───────────── atacar

	/** a vez dele chegou: o truque decide, e se não quiser sai um golpe comum */
	joga( bate ) { this.vez0 ++; if ( ! this.X.vez?.( this, bate ) ) this.ataca( bate ); }
	/** marca um golpe para acertar na batida `bate`. opc: { mult, alcance, pesado, certo, segue: [ { nome, d, … } ], area: { raio, em } , solta( A ), depois( q ), cor, tom } */
	ataca( bate, nome, opc = {} ) { this.atk = { ini: this.mundo.bat, bate, nome: nome ?? um( this.T.golpes ), avisou: false, bateu: false, ...opc }; this.muda( 'ataca' ); }
	adia( n ) { const M = this.mundo, A = this.atk; if ( A && ! A.bateu ) { A.bate += n; A.ini += n; this.bon.adia( n ); } for ( const k of [ 'tonto', 'aberto', 'ate' ] ) if ( this[ k ] > M.bat ) this[ k ] += n; if ( this.copia ) this.copia.bate += n; if ( this.tele ) this.tele.b += n; }
	desiste() { this.atk?.g?.cancela(); this.atk = null; this.bon.aviso = 0; if ( this.estado === 'ataca' ) this.muda( 'cerca' ); }
	/** fica tonto e aberto: leva 50% a mais enquanto dura */
	atordoa( b, texto ) { this.desiste(); if ( this.vivo && ! [ 'voa', 'levanta' ].includes( this.estado ) ) this.muda( 'cerca' ); this.tonto = this.aberto = this.mundo.bat + b; if ( texto ) this.texto( texto ); }

	golpe( dt, bat, J ) {

		const M = this.mundo, A = this.atk, B = this.bon, m = this.m; m.a = 12; if ( ! A ) { this.muda( 'cerca' ); return; } const D = this.distancia( J ), r = this.rumoPara( J.pos ), falta = A.bate - bat, parado = A.solta || A.area, chega = this.raio + J.raio + ( A.alcance ?? .55 ) * B.escala;
		if ( ! A.avisou && falta > 1 ) { // corre para o lugar

			if ( ! parado && D > chega ) { const q = lim( ( D - chega ) / Math.max( .12, ( falta - 1 ) * M.spb ), 0, 6.4 * ( this.T.rapido ?? 1 ) * Math.max( 1, B.escala * .9 ) ); m.x = Math.sin( r ) * q; m.z = Math.cos( r ) * q; } const vv = Math.hypot( this.vel.x, this.vel.z ) / B.escala; if ( vv > 1.6 ) B.toca( 'correr', { vel: lim( vv / 5, .6, 1.4 ) } ); else B.toca( 'guarda' ); return;

		}
		if ( ! A.avisou && ! this.avisa( A, bat, J, D ) ) return;
		if ( ! A.bateu ) {

			B.aviso = falta > 0 ? .35 + .65 * Math.pow( 1 - Math.min( 1, falta ), 2 ) : 1; if ( ! parado && D > chega ) { const q = lim( ( D - chega ) / Math.max( .10, falta * M.spb ), 0, falta < .45 ? 6 : this.chefe ? 4.4 : 2.2 ) * Math.max( 1, B.escala * .9 ); m.x = Math.sin( r ) * q; m.z = Math.cos( r ) * q; m.a = 30; }
			if ( A.solta ) { if ( bat >= A.bate ) { A.bateu = true; B.aviso = 0; A.solta( A ); } } else if ( bat > A.bate + .5 ) { A.bateu = true; B.aviso = 0; }

		} else if ( bat > A.bate + ( A.resto ?? .9 ) || A.segue?.length && bat > A.bate + .12 ) { if ( A.segue?.length ) { const p = A.segue.shift(); this.ataca( A.bate + p.d, p.nome, { ...p, segue: A.segue, certo: true } ); } else { this.atk = null; this.muda( 'cerca' ); this.golpeN ++; } }

	}
	/** uma batida antes: luz, som e o golpe anunciado para o mundo */
	avisa( A, bat, J, D ) {

		const M = this.mundo, B = this.bon, c = A.cor ?? VERMELHO; if ( ! A.solta && ! A.area && ! A.certo && D > 3.1 * Math.max( 1, B.escala ) ) { this.desiste(); return false; } A.avisou = true; B.corAviso = c; this.osso( 'head', w ); w.y += .42 * B.escala; M.fx.marca( 4, w, null, .1, .55 * B.escala, .45, c, .1 ); B.toca( A.nome, { ini: bat, bate: A.bate, mistura: .12 } );
		if ( A.solta ) { M.som( 'aviso', { pos: this.pos, bat: A.bate - 1, tom: A.tom ?? 2, volume: .9 } ); return true; }
		const area = A.area ? { pos: ( A.area.em ?? this.pos ).clone(), raio: A.area.raio, altura: A.area.altura } : undefined; A.pos = area?.pos; A.g = M.anuncia( this, { bate: A.bate, dano: this.dano * ( A.mult ?? 1 ), alcance: ( A.alcance ?? .55 ) * B.escala + .75, area, pesado: A.pesado, empurra: A.empurra, mudo: A.mudo, fim: ( q, alvo ) => this.resolveu( A, q, alvo ) } ); if ( A.pesado && ! area ) M.fx.marca( 0, { x: J.pos.x, y: J.pos.y + .05, z: J.pos.z }, [ 0, 1, 0 ], 2.2, .5, M.spb, [ 1.5, .2, .1 ], .08 ); return true;

	}
	resolveu( A, q, alvo ) {

		const M = this.mundo, B = this.bon; A.bateu = true; B.aviso = 0; if ( A.area ) { M.fx.onda( A.pos, A.area.raio * 1.1, A.cor ?? [ 1.4, .3, .12 ], 1 ); M.som( 'pancada', { pos: A.pos, volume: .5 } ); }
		if ( q === 'defendeu' ) { B.clarao = 1; if ( ! this.chefe ) { this.tonto = M.bat + 2; this.empurrao.set( - Math.sin( this.rumo ) * 4.5, 0, - Math.cos( this.rumo ) * 4.5 ); } } else if ( q === 'levou' ) this.X.acertou?.( this, alvo, A ); else if ( q === 'errou' && ! A.area ) M.som( 'vento', { pos: this.pos, volume: .5 } ); A.depois?.( q, alvo );

	}

	// ───────────── apanhar

	/** chamado pelo mundo com a conta já feita. Devolve quanto tirou de verdade */
	leva( d, { tipo = 'leve', empurra, de, nota } = {} ) {

		const M = this.mundo, B = this.bon, forte = tipo !== 'leve'; this.defendeu = false; if ( ! this.vivo || this.estado === 'chega' || this.estado === 'escapa' ) return 0; if ( M.bat < this.aberto ) d *= FRAQUEZA;
		const p = { d, tipo, forte, empurra, de, nota }; if ( this.X.leva?.( this, p ) === false ) { this.defendeu = true; B.clarao = .5; return 0; } d = Math.max( 1, Math.round( p.d ) );
		this.vida -= d; B.clarao = 1; if ( this.copiaDe ) this.vida = 0; if ( this.vida <= 0 ) { this.cai( empurra, tipo, de ); return d; } if ( this.firme?.( p ) ) return d; if ( this.cansou( p ) ) return d;
		const era = this.estado, A = this.atk; if ( era === 'ataca' && ! forte && A && ! A.bateu && ( M.turno.firme || A.avisou && A.bate - M.bat < .35 && this.golpeN % 2 ) ) return d; // já está batendo: aguenta e termina o golpe
		A?.g?.cancela(); this.atk = null; B.aviso = 0; if ( empurra ) this.empurrao.set( empurra.x, 0, empurra.z ); if ( forte && empurra?.y > 0 ) { this.noAr = true; this.vel.y = empurra.y; this.muda( 'voa' ); B.toca( 'voa', { mistura: .05 } ); if ( de ) this.rumo = this.rumoPara( de.pos ); }
		else if ( era !== 'voa' ) { this.muda( 'dano' ); B.toca( ( this.golpeN ++ ) % 2 ? 'dano1' : 'dano2', { mistura: .04 } ); if ( de ) this.vira( this.rumoPara( de.pos ), 60, .05 ); } return d;

	}
	/** apanhou demais sem parar: pula para trás, respira e já devolve o truque. Anônimo, cópia e quem está tonto não escapam */
	cansou( p ) {

		const M = this.mundo; this.seguidos = M.bat - this.ultimaDor < 2.6 ? this.seguidos + 1 : 1; this.ultimaDor = M.bat; if ( this.T.id === 'anonimo' || this.copiaDe || M.bat < this.aberto || M.turno.firme || this.noAr || this.estado === 'voa' || this.seguidos < ( this.T.folego ?? 5 ) ) return false;
		this.seguidos = 0; this.atk?.g?.cancela(); this.atk = null; this.bon.aviso = 0; this.muda( 'escapa' ); this.bon.toca( 'esquiva_tras', { mistura: .04, vel: 1.15 } ); this.rumo = p.de ? this.rumoPara( p.de.pos ) : this.rumo; M.fx.poeira( this.pos, Math.sin( this.rumo ) * 1.4, Math.cos( this.rumo ) * 1.4, 7 ); M.som( 'esquiva', { pos: this.pos, volume: .7 } ); return true;

	}
	e_escapa( dt, bat, T ) { const m = this.m, q = 8.5 * Math.max( 0, 1 - T / .5 ); m.x = - Math.sin( this.rumo ) * q; m.z = - Math.cos( this.rumo ) * q; m.a = 60; if ( T < .55 ) return; this.muda( 'cerca' ); if ( this.mundo.turno.livre && this.mundo.jogador.vivo ) this.joga( Math.ceil( bat ) + 1 ); }
	cai( empurra, tipo, de ) {

		const M = this.mundo, B = this.bon; if ( ! this.vivo ) return; this.atk?.g?.cancela(); this.vivo = false; this.atk = null; B.aviso = 0; this.vida = 0; this.sumido = 0; if ( empurra ) this.empurrao.set( empurra.x * .8, 0, empurra.z * .8 ); this.muda( 'banido' );
		if ( this.copiaDe ) { B.toca( 'dano1', { mistura: .03 } ); this.rapidoFim = true; } else { if ( tipo !== 'leve' ) { this.noAr = true; this.vel.y = Math.max( 2.6, ( empurra?.y ?? 2 ) * .8 ); } B.toca( 'voa', { mistura: .05 } ); if ( de ) this.rumo = this.rumoPara( de.pos ); } this.X.cai?.( this, de ); M.hud?.soltou( this ); M.banido( this, de );

	}

	// ───────────── quadro a quadro

	passo( dt, bat ) {

		const M = this.mundo, B = this.bon, J = M.jogador, T = M.t - this.desde, m = this.m, alvo = this.alvo?.vivo ? this.alvo : J; if ( this.alvo && ! this.alvo.vivo ) this.alvo = null; B.clarao *= Math.exp( - 14 * dt ); m.x = m.z = 0; m.a = 9; m.olha = null;
		if ( this.estado === 'chega' ) { B.fim = Math.max( 0, 1 - T / .7 ); if ( T > .75 ) { B.fim = 0; this.muda( 'cerca' ); } m.olha = alvo.pos; }
		else if ( this.estado === 'cerca' ) this.cerca( dt, bat, alvo, J );
		else if ( this.estado === 'ataca' ) { m.olha = this.atk?.reto ? null : alvo.pos; this.golpe( dt, bat, alvo ); }
		else if ( this.estado === 'dano' ) { if ( T > .42 ) this.muda( 'cerca' ); }
		else if ( this.estado === 'voa' ) { if ( T > .85 && ! this.noAr ) { this.muda( 'levanta' ); B.toca( 'levantar', { mistura: .10, vel: 1.25 } ); } }
		else if ( this.estado === 'levanta' ) { if ( T > .85 ) this.muda( 'cerca' ); }
		else if ( this.estado === 'banido' ) this.apaga( T );
		else if ( this[ 'e_' + this.estado ] ) this[ 'e_' + this.estado ]( dt, bat, T ); else this.X[ this.estado ]?.( this, dt, bat, T );
		if ( m.olha ) this.vira( this.rumoPara( m.olha ), 8, dt ); const k = 1 - Math.exp( - m.a * dt ); this.vel.x += ( m.x - this.vel.x ) * k; this.vel.z += ( m.z - this.vel.z ) * k; this.corpo( dt ); if ( this.vivo ) this.X.quadro?.( this, dt, bat );
		B.pos.copy( this.pos ); B.rumo = this.rumo; B.vento += ( Math.min( 1.4, Math.hypot( this.vel.x, this.vel.z ) / 4 ) - B.vento ) * ( 1 - Math.exp( - 5 * dt ) ); B.passo( dt, bat, M.spb );

	}
	cerca( dt, bat, alvo, J ) {

		const M = this.mundo, B = this.bon, m = this.m, D = this.distancia( alvo ), fica = this.T.fica, r = this.rumoPara( alvo.pos ); m.olha = alvo.pos; if ( this.tonto > bat ) { if ( B.atual.c.nome !== 'dano2' || B.acabou ) B.toca( 'dano2', { vel: .5 } ); return; }
		const medo = this.tem( 'medo' ); let q = 0; if ( medo ) q = - 4.4; else if ( ! J.vivo ) q = 0; else if ( D > fica + 1.1 ) q = Math.min( 4.6, 1.4 + ( D - fica ) * .9 ); else if ( D < fica - .7 ) q = this.T.longe ? - 2.6 : - 1.1; q *= this.T.rapido ?? 1; const lado = Math.abs( D - fica ) < 1.6 && J.vivo ? .55 * this.gira * ( Math.sin( M.t * .5 + this.humor ) > - .2 ? 1 : 0 ) : 0; m.x = Math.sin( r ) * q + Math.cos( r ) * lado; m.z = Math.cos( r ) * q - Math.sin( r ) * lado; if ( medo ) m.olha = null; if ( this.bateu && Math.abs( lado ) > .1 ) this.gira *= - 1;
		if ( ! this.chefe ) for ( const o of M.lutadores ) if ( o !== this && o.vivo && o.lado === 'hater' ) { const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z, d2 = dx * dx + dz * dz; if ( d2 < 1.7 && d2 > 1e-4 ) { const k = ( 1.3 - Math.sqrt( d2 ) ) * 2.4 / Math.sqrt( d2 ); m.x += dx * k; m.z += dz * k; } } // cada um guarda distância do vizinho
		const s = Math.hypot( this.vel.x, this.vel.z ) / B.escala; if ( s > 2 ) B.toca( 'correr', { vel: lim( s / 5, .55, 1.4 ) } ); else if ( s > .28 ) B.toca( 'andar', { vel: lim( s / 1.05, .6, 1.7 ) } ); else if ( ! J.vivo ) B.toca( 'danca' ); else if ( B.atual.volta || B.acabou ) { if ( D < 5 || this.chefe ) B.toca( 'guarda' ); else if ( B.atual.c.nome !== 'fala' ) B.toca( this.humor > 3 ? 'parado' : 'fala' ); }

	}
	/** virou pixel: sem sangue, só blocos e o carimbo de banido */
	apaga( T ) {

		const M = this.mundo, B = this.bon, z = this.rapidoFim, dur = z ? .3 : 1.05; B.fim = lim( ( T - ( z ? 0 : .28 ) ) / dur, 0, 1 ); B.falha = 1 + T * 5; if ( ! this.estourou && T > ( z ? .02 : .42 ) ) { this.estourou = true; this.osso( 'pelvis', w ); w.y = Math.max( .05, w.y - .5 ); M.fx.pixels( w, this.altura * .8, this.cor, z ? 16 : 44 ); if ( ! z ) { M.som( 'banido', { pos: this.pos } ); M.hud?.carimbo( w.setY( w.y + 1 ) ); } } if ( B.fim >= 1 ) this.sumiu = true;

	}

}

// ───────────── os truques, um por tipo

const mao = h => h.osso( 'hand_r', new THREE.Vector3() ), corDoJogador = J => J.cor ?? [ 1, 1, 1 ];
/** roda a cada `n` batidas */
const acada = ( h, chave, n, bat ) => { if ( bat - ( h[ chave ] ?? bat - n * .5 ) < n ) { h[ chave ] ??= bat - n * .5; return false; } h[ chave ] = bat; return true; };

export const TRUQUES = {

	// Anda em bando e dá soco fraco. Qualquer golpe resolve
	anonimo: {},

	// Fica longe e atira teclas; a cada três, um textão. Defender na batida devolve
	teclado: {

		vez( h, bate ) {

			const M = h.mundo, alvo = h.alvo ?? M.jogador; if ( h.distancia( alvo ) < 2 ) { h.ataca( bate, 'tapa', { mult: .8 } ); return true; } const texto = h.vez0 % 3 === 0;
			h.ataca( bate, 'arremessa', { tom: texto ? - 3 : 2, solta: A => { const f = texto ? 'textao' : tecla(); M.inimigos.trecos.atira( h, alvo, { fig: f, figs: [ f, tecla(), tecla() ], n: texto ? 1 : 3, sai: A.bate, chega: A.bate + 1, de: mao( h ), dano: h.dano * ( texto ? 1.3 : 1 ), volta: ( texto ? BASE.pesado : BASE.leve ) * 1.5, lado: R() - .5 } ); M.som( 'tecla', { pos: h.pos } ); } } ); return true;

		}

	},

	// Duas cópias dele mesmo. Só o verdadeiro tem sombra, e as cópias somem com um golpe ou quando ele cai
	fake: {

		nasce( h ) { h.ilusoes = []; h.refez = 0; TRUQUES.fake.copia( h ); },
		copia( h ) { const M = h.mundo, a = R() * 6.28, meu = h.pos.clone(), L = [ 0, 1, 2 ].map( i => new THREE.Vector3( meu.x + Math.cos( a + i * 2.1 ) * 1.5, meu.y, meu.z + Math.sin( a + i * 2.1 ) * 1.5 ) ); h.pos.copy( L.splice( R() * 3 | 0, 1 )[ 0 ] ); h.ilusoes = L.map( p => M.inimigos.cria( h.T, h.nivel, p, { copiaDe: h, roupa: h.bon.roupa, escala: h.bon.escala, vida: 1 } ) ); h.semCopia = M.bat; M.fx.pixels( meu, 1.7, h.cor, 26 ); },
		batida( h ) { const M = h.mundo; if ( h.ilusoes.some( i => i.vivo ) ) h.semCopia = M.bat; else if ( h.estado === 'cerca' && h.refez < 2 && M.bat - h.semCopia > 14 ) { h.refez ++; h.texto( 'MAIS DUAS CONTAS' ); TRUQUES.fake.copia( h ); } },
		cai( h ) { for ( const i of h.ilusoes ?? [] ) if ( i.vivo ) i.cai( null, 'leve', null ); }

	},

	// Copia o último poder usado e devolve quatro batidas depois. Fechar o combo antes disso corta a cópia
	invejoso: {

		sinal( h, nome, d ) {

			const M = h.mundo, J = M.jogador; if ( nome === 'poder' && ! h.copia && [ 'cerca', 'ataca' ].includes( h.estado ) && h.tonto < M.bat && h.distancia( J ) < 12 ) { h.copia = { i: d, bate: Math.ceil( M.bat ) + 4, nome: ELENCO[ J.pers?.nome ]?.poderes?.[ d ]?.[ 0 ] ?? 'SEU PODER' }; h.texto( 'COPIOU ' + h.copia.nome.toUpperCase() ); h.bon.olho = 7; }
			if ( nome === 'pancada' && h.copia ) { h.copia = null; h.bon.olho = 3.2; h.atordoa( 4, 'CÓPIA CORTADA' ); }

		},
		quadro( h, dt, bat ) {

			const c = h.copia, M = h.mundo, J = M.jogador; if ( ! c ) return; const k = corDoJogador( J ); h.osso( 'spine_03', v ); if ( R() < dt * 26 ) { const a = R() * 6.28; M.fx.faisca( v.x + Math.cos( a ) * .9, v.y + R() * .8 - .3, v.z + Math.sin( a ) * .9, - Math.cos( a ) * 1.6, .2, - Math.sin( a ) * 1.6, .5, k, .07, 0, 0, .4 ); }
			if ( bat > c.bate - 1.6 && h.estado === 'cerca' && h.tonto < bat ) { h.copia = null; h.bon.olho = 3.2; const perto = h.distancia( J ) < 7; h.ataca( Math.max( c.bate, Math.ceil( bat ) + 1 ), 'chama', { mult: 1.7, pesado: true, cor: k, tom: - 4, area: { raio: 2.6, em: perto ? J.pos : h.pos, altura: 1.4 } } ); }

		}

	},

	// Rouba HYPE e foge. Quem alcança e bate recebe de volta com troco
	caloteiro: {

		acertou( h, alvo ) { const M = h.mundo; if ( alvo !== M.jogador ) return; const q = Math.min( alvo.hype, 18 ); if ( q >= 1 ) { M.hype( alvo, - q ); h.texto( 'ROUBOU ' + Math.round( q ) + ' DE HYPE' ); } h.bolso = Math.max( 8, q ); h.atk = null; h.bon.aviso = 0; h.ate = M.bat + 14; h.bon.olho = 6; h.muda( 'foge' ); },
		foge( h, dt, bat ) {

			const M = h.mundo, J = M.jogador, m = h.m, a = h.fugaRumo ??= h.rumoPara( J.pos ) + Math.PI, alvo = h.rumoPara( J.pos ) + Math.PI; h.fugaRumo = a + volta( alvo - a ) * ( 1 - Math.exp( - 1.6 * dt ) ) + ( h.bateu ? dt * 5 * h.gira : 0 ); const q = lim( 6.4 - ( bat - h.ate + 14 ) * .12, 4.8, 6.4 ); m.x = Math.sin( h.fugaRumo ) * q; m.z = Math.cos( h.fugaRumo ) * q; m.a = 14; h.vira( h.fugaRumo, 12, dt ); h.bon.toca( 'disparar', { vel: 1.05 } );
			h.osso( 'spine_03', v ); if ( R() < dt * 18 ) M.fx.faisca( v.x, v.y, v.z, ( R() - .5 ), 1 + R(), ( R() - .5 ), .6, [ 1.2, .85, .08 ], .05, 1, 6, 1 ); if ( bat > h.ate ) { h.bolso = 0; h.fugaRumo = null; h.bon.olho = 3.2; h.texto( 'GASTOU TUDO' ); h.muda( 'cerca' ); }

		},
		leva( h, p ) { const M = h.mundo; if ( ! h.bolso ) return; p.d *= FRAQUEZA; M.hype( M.jogador, h.bolso * 1.3 ); h.texto( 'HYPE DE VOLTA' ); h.bolso = 0; h.fugaRumo = null; h.bon.olho = 3.2; h.osso( 'pelvis', w ); M.fx.estouro( w, [ 1.2, .85, .08 ], 22 ); M.som( 'moeda', { pos: h.pos } ); h.tonto = h.aberto = M.bat + 3; },
		cai( h ) { if ( h.bolso ) h.mundo.hype( h.mundo.jogador, h.bolso ); }

	},

	// Espalha caixas-surpresa quase dentro do chão e ri de quem pisa. Dano em área mostra e quebra
	troll: {

		vez( h, bate ) {

			const M = h.mundo, J = M.jogador, t = M.inimigos.trecos; if ( h.distancia( J ) < 2.4 && h.vez0 % 3 === 0 || t.doDono( h ).length >= 3 ) return false;
			h.ataca( bate, 'arremessa', { tom: 5, solta: () => { const a = Math.atan2( J.vel.x, J.vel.z ) + ( R() - .5 ) * 2.4, r = 1.5 + R() * 1.6; w.set( J.pos.x + Math.sin( a ) * r, J.pos.y, J.pos.z + Math.cos( a ) * r ); M.cidade.empurra( w, .4, 1 ); t.arma( h, w ); } } ); return true;

		},
		cai( h ) { const t = h.mundo.inimigos.trecos; for ( const a of t.doDono( h ) ) t.some( a ); },
		ri( h, dt, bat, T ) { h.m.olha = h.mundo.jogador.pos; h.bon.toca( 'danca', { vel: 1.2 } ); if ( bat > h.ate ) h.muda( 'cerca' ); }

	},

	// Nuvem laranja em volta dele: quem fica dentro perde 1% da vida por batida. De longe ele leva 50% a mais
	toxico: {

		raio: 2.7,
		batida( h ) { const M = h.mundo, J = M.jogador; if ( h.estado !== 'chega' && J.vivo && h.distancia( J ) < TRUQUES.toxico.raio && ! M.inimigos.naLuz?.( J.pos ) ) M.efeito( J, 'intoxicado', 1.5 ); M.fx.marca( 3, { x: h.pos.x, y: h.solo + .05, z: h.pos.z }, [ 0, 1, 0 ], TRUQUES.toxico.raio * .96, TRUQUES.toxico.raio, .5, [ .55, .22, .02 ], .04 ); },
		quadro( h, dt ) { const M = h.mundo; if ( R() < dt * 30 ) { const a = R() * 6.28, r = Math.sqrt( R() ) * TRUQUES.toxico.raio; M.fx.faisca( h.pos.x + Math.cos( a ) * r, h.pos.y + .1 + R() * 1.1, h.pos.z + Math.sin( a ) * r, ( R() - .5 ) * .4, .25 + R() * .3, ( R() - .5 ) * .4, 1.3 + R() * .7, [ .30, .12, .012 ], .34 + R() * .3, 0, - .05, .3 ); } },
		leva( h, p ) { const M = h.mundo; if ( p.de && ( h.distancia( p.de ) > TRUQUES.toxico.raio || M.inimigos.naLuz?.( p.de.pos ) ) ) { p.d *= FRAQUEZA; h.texto( 'DE LONGE' ); } }

	},

	// Some, passa um instante no meio do caminho e aparece atrás de quem joga. Acertar no meio deixa ele travado
	hacker: {

		batida( h, n ) { const M = h.mundo, J = M.jogador; if ( h.estado !== 'cerca' || h.tonto > M.bat || ! J.vivo || h.distancia( J ) > 12 || ! acada( h, 'ultTele', 9, n ) ) return; const r = J.rumo + Math.PI + ( R() - .5 ) * 1.4; w.set( J.pos.x + Math.sin( r ) * 1.9, J.pos.y, J.pos.z + Math.cos( r ) * 1.9 ); M.cidade.empurra( w, .4, 1.8 ); h.tele = { b: n, de: h.pos.clone(), ate: w.clone(), f: 0 }; h.muda( 'pula' ); h.bon.toca( 'grito', { mistura: .08, vel: 1.3 } ); M.som( 'aviso', { pos: h.pos, tom: 7, volume: .8 } ); },
		pula( h, dt, bat ) {

			const M = h.mundo, B = h.bon, t = h.tele; if ( ! t ) { h.muda( 'cerca' ); return; } const k = bat - t.b; h.m.a = 60; if ( k < 1 ) B.fim = lim( k * .95, 0, .9 );
			else if ( k < 2 ) { if ( t.f < 1 ) { t.f = 1; M.fx.pixels( h.pos, 1.7, h.cor, 26 ); h.pos.lerpVectors( t.de, t.ate, .5 ); h.pos.y = M.cidade.chao( h.pos.x, h.pos.z, t.de.y + 1.5 ); h.aberto = t.b + 2; B.toca( 'noar', { mistura: .05 } ); M.som( 'tique', { pos: h.pos, tom: 9 } ); M.fx.marca( 3, { x: h.pos.x, y: h.pos.y + 1, z: h.pos.z }, null, 1.5, .3, M.spb, [ .3, 1.2, 1.5 ], .06 ); } B.fim = .42 + Math.sin( M.t * 40 ) * .08; B.falha = 6; }
			else { M.fx.pixels( h.pos, 1.7, h.cor, 20 ); h.pos.copy( t.ate ); h.pos.y = M.cidade.chao( h.pos.x, h.pos.z, t.de.y + 1.5 ); M.fx.pixels( h.pos, 1.7, h.cor, 20 ); h.tele = null; B.fim = 0; B.falha = 1.2; h.muda( 'cerca' ); h.rumo = h.rumoPara( M.jogador.pos ); M.inimigos.embaralha( 6 ); M.som( 'quebra', { pos: h.pos, volume: .5, tom: 6 } ); if ( M.turno.livre ) h.ataca( Math.ceil( bat ) + 1, um( h.T.golpes ), { certo: true } ); }

		},
		leva( h, p ) { if ( ! h.tele ) return; const meio = h.mundo.bat - h.tele.b >= 1; h.tele = null; h.bon.fim = 0; h.bon.falha = 1.2; if ( meio ) { p.d *= FRAQUEZA; p.empurra = null; h.atordoa( 5, 'TRAVOU NO MEIO' ); h.mundo.som( 'quebra', { pos: h.pos } ); } }

	},

	// Escudo na frente: golpe leve bate e volta. Pesado, poder ou parceiro quebra. De longe, cancela um poder
	cancelador: {

		nasce( h ) { h.escudo = 1; },
		vez( h, bate ) {

			const M = h.mundo, alvo = M.jogador; if ( h.vez0 % 3 || h.distancia( alvo ) > 9 ) { h.ataca( bate, h.escudo ? 'gancho' : um( h.T.golpes ), { pesado: h.vez0 % 3 === 2, mult: h.vez0 % 3 === 2 ? 1.4 : 1 } ); return true; }
			h.ataca( bate, 'aponta', { tom: - 5, cor: [ 1.5, .05, .05 ], solta: A => M.inimigos.trecos.atira( h, alvo, { fig: 'proibido', sai: A.bate, chega: A.bate + 1, de: mao( h ), dano: h.dano * .6, alto: .2, volta: BASE.pesado, aoAcertar: () => cancela( h, M, um( [ 0, 1, 2, 3, 4 ] ) ) } ) } ); return true;

		},
		leva( h, p ) {

			const M = h.mundo; if ( ! h.escudo || ! p.de || p.de.lado === 'hater' ) return; if ( p.forte || p.de.parceiro || p.de !== M.jogador ) { h.escudo = 0; h.semEscudo = M.bat; h.bon.carga = 0; M.som( 'quebra', { pos: h.pos } ); h.osso( 'spine_02', w ); M.fx.estouro( w, [ 1.4, .2, .12 ], 26 ); h.tonto = h.aberto = M.bat + 4; h.texto( 'ESCUDO QUEBRADO' ); M.esquenta( 5 ); return; }
			M.som( 'bloqueio', { pos: h.pos } ); h.texto( 'BLOQUEOU' ); return false;

		},
		batida( h ) { const M = h.mundo; if ( ! h.escudo && h.estado === 'cerca' && h.tonto < M.bat && M.bat - h.semEscudo > 24 ) { h.escudo = 1; h.bon.carga = 1; h.texto( 'ESCUDO NOVO' ); M.fx.onda( h.pos, 1.4, [ 1.3, .2, .1 ], .6 ); } }

	},

	// Troca de estilo a cada oito batidas: sequência rápida, giro que limpa em volta e pancada no chão. Fora do tempo, só 20%
	supremo: {

		CORES: [ [ 1.5, .40, .04 ], [ 1.3, .06, 1.1 ], [ .10, .85, 1.5 ] ],
		nasce( h ) { h.estilo = R() * 3 | 0; TRUQUES.supremo.veste( h ); },
		veste( h ) { const c = TRUQUES.supremo.CORES[ h.estilo ]; h.bon.corAviso = c; h.osso( 'head', w ); h.mundo.fx.marca( 3, w, null, .2, 1.1, .4, c, .06 ); },
		batida( h, n ) { if ( h.estado === 'cerca' && acada( h, 'ultEstilo', 8, n ) ) { h.estilo = ( h.estilo + 1 ) % 3; TRUQUES.supremo.veste( h ); } },
		vez( h, bate ) {

			const J = h.alvo ?? h.mundo.jogador, cor = TRUQUES.supremo.CORES[ h.estilo ], D = h.distancia( J ); if ( h.estilo === 0 ) h.ataca( bate, 'jab', { cor, mult: .7, segue: [ { nome: 'direto', d: 1, cor, mult: .7 }, { nome: 'gancho', d: 1, cor, mult: 1, pesado: true } ] } );
			else if ( h.estilo === 1 ) { if ( D > 3.4 ) return false; h.ataca( bate, 'moinho', { cor, mult: 1.1, area: { raio: 2.5 } } ); } else h.ataca( bate, 'pesado', { cor, mult: 1.6, pesado: true, area: { raio: 1.8, em: J.pos } } ); return true;

		},
		leva( h, p ) { if ( p.nota === 'fora' ) { p.d *= .2; h.texto( 'FORA DO TEMPO' ); } }

	}

};
/** um poder do jogador fica bloqueado por um tempo */
export function cancela( h, M, i, batidas = 16 ) { M.efeito( M.jogador, 'cancelado', batidas, { poder: i } ); h.texto( 'CANCELOU ' + ( ELENCO[ M.jogador.pers?.nome ]?.poderes?.[ i ]?.[ 0 ] ?? 'UM PODER' ).toUpperCase() ); M.som( 'carimbo', { volume: .8 } ); }
/** o Troll ri três batidas quando alguém cai na caixa */
Hater.prototype.ri = function () { if ( ! this.vivo || ! [ 'cerca', 'ataca' ].includes( this.estado ) ) return; this.desiste(); this.ate = this.mundo.bat + 3; this.texto( 'KKKKKK' ); this.muda( 'ri' ); };
