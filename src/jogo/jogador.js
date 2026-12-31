// O jogador: lê os apertos na hora da batida e transforma em golpe, esquiva, defesa e pulo. Todo golpe acerta em cima da batida.
import * as THREE from 'three/webgpu';
import { Lutador, volta, lim } from './lutador.js';
import { BASE, JANELA, EFEITOS, vidaMax, julga, enche, corre, recebe, tintaDeLuta } from './contas.js';
import { ELENCO } from '../elenco/dados.js';

const v = new THREE.Vector3(), w = new THREE.Vector3(), TOM = [ 0, 2, 4, 7 ], CUSTO = { leve: 1, pesado: 2 }, ALCANCE = { leve: 1.75, pesado: 2.35, pancada: 3.5, mergulho: 2.6 }, ARCO = { leve: 1.25, pesado: 1.7, pancada: 4, mergulho: 4 };

export class Jogador extends Lutador {

	constructor( mundo, pers, { id, status, arma = 0, lado = 'viewer' } = {} ) {

		super( mundo, lado, { id: id ?? pers.nome, status: status ?? ELENCO[ pers.nome ].status, raio: .40, altura: pers.altura } ); this.arma = arma; this.veste( pers ); this.estado = 'livre'; this.desde = 0; this.g = null; this.fila = null; this.passoCombo = 0; this.anel = null; this.ultimo = - 9; this.seguidos = 0; this.ultimoAcerto = - 9; this.esquivas = 0; this.ultimaEsquiva = - 9; this.def = null; this.trava = null; this.intocavel = 0; this.alvo = null; this.dir = { x: 0, z: 0, n: 0 }; this.corrida = 0; this.golpesDados = 0; this.calibra = 0;

	}

	/** troca de corpo (o B3NNY vira BENNET e volta) */
	veste( pers ) { this.pers = pers; this.grupo = pers.grupo; this.luta = pers.luta; this.altura = pers.altura; this.tinta = tintaDeLuta( pers.nome, ELENCO[ pers.nome ].tinta ).map( c => new THREE.Color( c ) ).map( c => [ c.r, c.g, c.b ] ); this.mult = pers.nome === 'b3nny' ? .4 : pers.nome === 'bennet' ? 2 : 1; pers.modo = 'parado'; }
	/** ganhou ponto, arma ou figurinha: refaz o que depende disso */
	evolui( status, arma ) { this.status = [ ...status ]; this.arma = arma; this.vidaMax = vidaMax( status ); }
	get cor() { return this.tinta[ 0 ]; }
	/** só quem está sendo jogado mexe na tela, na nota e no controle; parceiro luta igual, mas quieto */
	get eu() { return this.mundo.jogador === this; }
	muda( e ) { this.estado = e; this.desde = this.mundo.t; }

	// ───────────── apertos

	/** b: batida em que o botão foi apertado (com a calibração) */
	aperta( a, b ) {

		const M = this.mundo; if ( ! this.vivo || this.estado === 'vence' ) return; const perto = Math.round( b ), ms = ( b - perto ) * M.spb * 1000, q = julga( ms, this.status );
		if ( a === 'tudo' ) a = M.ameaca( this, b, 1.1 ) ? 'defesa1' : 'leve';
		if ( a === 'defesa1' ) { M.hud?.julgou( q, ms ); this.def = { b, q, ate: M.t + .45 }; if ( [ 'livre', 'defesa' ].includes( this.estado ) || this.estado === 'golpe' ) { this.muda( 'defesa' ); this.g = null; this.luta.toca( 'defesa', { mistura: .06, segura: true } ); } return; }
		if ( a === 'leve' || a === 'pesado' ) { if ( this.estado === 'dano' || this.estado === 'poder' || M.parado( this ) ) return; if ( this.ringue( b, q, ms ) ) return; M.hud?.julgou( q, ms ); this.contaAperto( q ); this.golpe( a, b, q ); }
		else if ( a === 'esquiva' ) this.esquiva( b );
		else if ( a === 'defesa' ) { this.def = { b, q, ate: M.t + .28 }; M.hud?.julgou( q, ms ); if ( this.estado === 'livre' || this.estado === 'golpe' && ( ! this.g || this.g.feito || this.g.bate - b > .3 ) ) { this.muda( 'defesa' ); this.g = this.fila = null; this.luta.toca( 'defesa', { mistura: .06, segura: true } ); } }
		else if ( a === 'pulo' ) { if ( ! this.noAr && ( this.estado === 'livre' || this.estado === 'defesa' || this.estado === 'golpe' && this.g?.feito ) ) { this.muda( 'livre' ); this.g = null; this.noAr = true; this.vel.y = 7.4; this.luta.toca( 'pulo', { mistura: .05, segura: true } ); M.som( 'pulo', { pos: this.pos } ); M.fx.poeira( this.pos, 0, 0, 6 ); } }
		else if ( a === 'trava' ) { this.trava = this.trava ? null : M.melhorAlvo( this, 14 ); if ( this.trava ) M.som( 'tique', {} ); }
		else if ( a === 'especial' ) this.poder( 5, q, ms ); else if ( a[ 0 ] === 'p' && a.length === 2 ) this.poder( + a[ 1 ] - 1, q, ms );

	}
	contaAperto( q ) { const A = this.mundo.roteiro?.apertos; if ( A ) A[ q ] ++; }
	solta( a ) { if ( a[ 0 ] === 'p' && a.length === 2 ) this.mundo.poderes?.solta?.( this, + a[ 1 ] - 1 ); }

	/** O anel da Pancada no Ritmo: devolve true se o aperto foi dele */
	ringue( b, q, ms ) {

		const A = this.anel; if ( ! A ) return false; if ( b < A.bate - .5 ) return true; // ainda não é a hora: quem segue batendo no tempo não perde nada
		this.anel = null; if ( b > A.bate + .5 ) return false; this.mundo.hud?.julgou( q, ms ); if ( q !== 'fora' ) this.contaAperto( q );
		if ( q === 'fora' || ! A.alvo?.vivo ) { this.passoCombo = 0; this.mundo.hud?.dica( 'ANEL PERDIDO' ); return false; }
		this.passoCombo = 0; this.comeca( 'pancada', A.bate + 1, q, A.alvo, b ); return true;

	}

	golpe( tipo, b, q ) {

		const M = this.mundo, g = this.g; if ( this.estado === 'golpe' && g && ! g.feito ) { if ( g.tipo !== 'pancada' ) this.fila = { tipo, q, b }; return; }
		if ( this.estado === 'esquiva' && M.t - this.desde < .16 ) { this.fila = { tipo, q, b }; return; }
		const mudou = M.poderes?.golpe?.( this, tipo, { nota: q } ); if ( mudou ) { this.g = this.fila = this.anel = null; this.muda( 'poder' ); this.ocupado = M.bat + mudou.batidas; return; } // voando, o leve vira mergulho
		if ( this.noAr && this.alturaAr > .5 ) { this.mergulho( b, q ); return; }
		const livre = Math.ceil( b + ( tipo === 'leve' ? .35 : 1.35 ) ), i = g && b < g.bate + 1.5 ? Math.max( g.bate + CUSTO[ tipo ], livre - ( livre - b > CUSTO[ tipo ] + .2 ? 1 : 0 ) ) : livre;
		if ( b - this.ultimo > 2.2 ) this.passoCombo = 0; this.comeca( tipo, i, q, null, b );

	}

	comeca( tipo, bate, q, alvo, b ) {

		const M = this.mundo, bat = M.bat; if ( tipo !== 'pancada' ) this.passoCombo = this.passoCombo % 4 + 1; const n = tipo === 'pancada' ? 4 : this.passoCombo, nome = tipo === 'leve' ? 'leve' + n : tipo; alvo ??= this.trava?.vivo && this.distancia( this.trava ) < 6 ? this.trava : M.melhorAlvo( this, tipo === 'pesado' ? 5.5 : 5 );
		this.alvo = alvo; this.g = { tipo, n, nome, ini: bat, bate, q, alvo, feito: false, som: false }; this.fila = null; this.muda( 'golpe' ); this.luta.toca( nome, { ini: bat, bate, mistura: .075 } ); this.pers.modo = 'pose';
		M.som( tipo === 'leve' ? 'vento' : 'ventao', { pos: this.pos, bat: bate - ( tipo === 'leve' ? .12 : .20 ) / M.spb, tom: n - 1, volume: .8 } );

	}

	mergulho( b, q ) { const M = this.mundo, i = Math.max( Math.ceil( b + .35 ), Math.ceil( M.bat + .3 ) ), T = ( i - M.bat ) * M.spb; this.vel.y = - this.alturaAr / T + 8.5 * T; this.alvo = M.melhorAlvo( this, 5 ); this.g = { tipo: 'mergulho', n: 1, nome: 'mergulho', ini: M.bat, bate: i, q, alvo: this.alvo, feito: false, som: false }; this.muda( 'golpe' ); this.luta.toca( 'mergulho', { ini: M.bat, bate: i, mistura: .07 } ); }

	esquiva( b ) {

		const M = this.mundo; if ( this.estado === 'poder' || this.estado === 'dano' && M.t - this.desde < .18 ) return; if ( M.t - this.ultimaEsquiva > .75 ) this.esquivas = 0; if ( this.esquivas >= 3 || this.estado === 'esquiva' && M.t - this.desde < .20 ) return;
		const am = M.ameaca( this, b, JANELA.bom / 1000 / M.spb + .02 ), d = this.dir, tras = d.n < .2; this.esquivas ++; this.ultimaEsquiva = M.t; this.g = this.fila = null; this.def = null; this.muda( 'esquiva' ); const r = tras ? this.rumo + Math.PI : Math.atan2( d.x, d.z ); this.rumoEsq = r; if ( ! tras ) this.rumo = r; this.intocavel = M.t + .33;
		this.luta.toca( this.esquivas === 3 ? 'rolar' : tras ? 'esquiva_tras' : 'esquiva', { mistura: .04, t: .02 } ); M.fx.poeira( this.pos, - Math.sin( r ) * 1.5, - Math.cos( r ) * 1.5, 8 );
		if ( am ) { // esquiva perfeita: o mundo fica lento por 1 batida

			this.perfeitas = ( this.perfeitas ?? 0 ) + 1; this.intocavel = M.t + .6; M.tempo.lento( .22, 1 ); M.hud?.julgou( 'perfeito', ( b - am.bate ) * M.spb * 1000, 'ESQUIVA PERFEITA' ); M.som( 'perfeita', { volume: 1 } ); M.hype( this, 6 * enche( this.status ) ); M.esquenta( 6 ); M.vulto?.( this ); M.fx.marca( 3, w.copy( this.pos ).setY( this.pos.y + 1 ), null, .3, 2.6, .5, this.cor, .05 ); M.entrada?.vibra( .5, 60 ); M.ligado( 'esquivaPerfeita' );

		} else { M.som( 'esquiva', { pos: this.pos } ); if ( M.ameaca( this, b, 1.1 ) ) M.ligado( 'esquivaSolta' ); }

	}

	poder( i, q, ms ) {

		const M = this.mundo, P = M.poderes; if ( ! P || this.estado === 'dano' || this.estado === 'poder' || this.noAr && this.alturaAr > 1.2 ) return; if ( M.poderBloqueado( this, i ) ) { M.hud?.dica( i === 5 ? 'HYPE INCOMPLETO' : 'PODER CANCELADO' ); return; } if ( ! P.pode( this, i ) ) { M.hud?.nega( i ); return; }
		this.ultimoPoder = i; const r = P.usa( this, i, { nota: q } ); if ( ! r ) return; M.hud?.julgou( q, ms ); this.g = this.fila = this.anel = null; this.muda( 'poder' ); this.ocupado = M.bat + ( r.batidas ?? 1 ); this.ultimoPoder = i; M.poderUsado( this, i );

	}

	// ───────────── o golpe acerta

	acerta( g ) {

		const M = this.mundo, a = g.alvo; g.feito = true; this.ultimo = g.bate; const R = ALCANCE[ g.tipo ] * ( .7 + this.altura * .165 ), arco = ARCO[ g.tipo ], L = M.alvos( this, this.pos, R ).filter( x => arco > 3 || Math.abs( volta( this.rumoPara( x.pos ) - this.rumo ) ) < arco );
		const base = g.tipo === 'mergulho' ? BASE.leve * 1.4 : BASE[ g.tipo ], forte = g.tipo !== 'leve'; let caiu = 0, acertou = 0;
		if ( g.tipo === 'pancada' || g.tipo === 'mergulho' ) { M.fx.onda( this.pos, R * 1.15, this.cor, g.tipo === 'pancada' ? 1.2 : .6 ); M.fx.estouro( this.pos, this.cor, g.tipo === 'pancada' ? 46 : 18 ); M.cidade.quebra?.( this.pos, R, g.tipo === 'pancada' ? 1 : .5 ); }
		for ( const x of L ) { if ( g.tipo === 'leve' && x !== a && acertou >= 2 ) break; w.copy( x.pos ).sub( this.pos ).setY( 0 ).normalize(); const f = g.tipo === 'pancada' ? 9.5 : g.tipo === 'pesado' ? 7.5 : g.tipo === 'mergulho' ? 4.5 : 1.9, em = new THREE.Vector3( w.x * f, forte ? g.tipo === 'pancada' ? 5.6 : 3.4 : 0, w.z * f ); const d = M.dano( this, x, base * ( x === a || forte ? 1 : .5 ), { tipo: g.tipo === 'mergulho' ? 'pesado' : g.tipo, empurra: em, nota: g.q } ); if ( d > 0 || x.defendeu ) { acertou ++; x.osso( x.vivo ? 'spine_03' : 'spine_02', v ); v.x -= w.x * .16; v.z -= w.z * .16; M.fx.impacto( v, g.q === 'perfeito' ? this.tinta[ 1 ] : this.cor, forte ? 1.8 : g.q === 'perfeito' ? 1.1 : .7, w ); if ( ! x.vivo ) caiu ++; } }
		if ( acertou ) {

			const e = enche( this.status ) * ( this.pers.nome === 'b3nny' ? 2 : 1 ), p = g.q === 'perfeito' ? 4 : g.q === 'bom' ? 2 : .5; this.golpesDados ++; if ( ! this.eu ) return; M.hype( this, ( g.tipo === 'pancada' ? 8 : p ) * e ); M.esquenta( g.q === 'perfeito' ? 3.2 : g.q === 'bom' ? 2 : .6 ); this.seguidos += acertou; this.ultimoAcerto = M.bat; M.hud?.combo( this.seguidos );
			M.tempo.congela( g.tipo === 'pancada' ? 5 : forte ? 4 : g.q === 'perfeito' ? 3 : 2 ); M.treme( g.tipo === 'pancada' ? .75 : forte ? .48 : .22 ); M.camera3.empurra = Math.max( M.camera3.empurra, g.tipo === 'pancada' ? 1 : forte ? .6 : .22 ); M.entrada?.vibra( g.tipo === 'pancada' ? 1 : forte ? .7 : g.q === 'perfeito' ? .4 : .15, forte ? 120 : 45, g.q !== 'fora' ); if ( g.tipo === 'pancada' ) { M.pulso( 1 ); M.tempo.lento( .35, .5, true ); M.ligado( 'pancada' ); } M.ligado( 'golpe', g );

		} else { this.passoCombo = Math.min( this.passoCombo, 3 ); }
		// depois do quarto golpe o anel fecha no alvo
		if ( this.eu && g.tipo !== 'pancada' && g.tipo !== 'mergulho' && g.n === 4 ) { const alvo = a?.vivo && this.distancia( a ) < 5 ? a : M.melhorAlvo( this, 4.5 ); if ( alvo && acertou ) { this.anel = { bate: g.bate + 1, ini: g.bate, alvo }; } this.passoCombo = 0; }

	}

	// ───────────── apanhar

	/** Um golpe chegou. Devolve o que aconteceu: 'esquivou', 'defendeu', 'segurou' ou 'levou' */
	recebe( de, dano, bate, { empurra = 3.2, tiro = false, pesado = false } = {} ) {

		const M = this.mundo; if ( ! this.vivo || M.t < this.intocavel || this.tem( 'invencivel' ) ) return 'esquivou'; const D = this.def, r = this.rumoPara( de.pos );
		if ( ( this.estado === 'defesa' || D && M.t < D.ate ) && D ) {

			const ms = Math.abs( D.b - bate ) * M.spb * 1000; this.rumo = r; w.copy( this.pos ); w.y += this.altura * .62; w.x += Math.sin( r ) * .45; w.z += Math.cos( r ) * .45;
			if ( ms <= JANELA.bom ) { M.hud?.julgou( ms <= JANELA.perfeito ? 'perfeito' : 'bom', ( D.b - bate ) * M.spb * 1000, 'DEFESA NA BATIDA' ); this.luta.toca( 'defendeu', { mistura: .03 } ); M.som( 'defesa', { pos: this.pos } ); M.fx.impacto( w, [ .5, .9, 1.4 ], 1.5 ); M.hype( this, 10 * enche( this.status ) * ( this.pers.nome === 'b3nny' ? 2 : 1 ) ); M.esquenta( 5 ); M.tempo.congela( 4 ); M.treme( .3 ); M.entrada?.vibra( .8, 80 ); this.intocavel = M.t + .25; this.defesas = ( this.defesas ?? 0 ) + 1; M.ligado( 'defesaPerfeita' ); return 'defendeu'; }
			if ( ! pesado ) { M.som( 'bloqueio', { pos: this.pos } ); M.fx.impacto( w, [ .5, .5, .6 ], .5 ); this.vida = Math.max( 1, this.vida - dano * .25 * recebe( this.status ) ); this.empurrao.set( - Math.sin( r ) * 3, 0, - Math.cos( r ) * 3 ); M.treme( .15 ); M.hud?.vida(); M.ligado( 'defesaSolta' ); return 'segurou'; }

		}
		M.dano( de, this, dano, { tipo: pesado ? 'pesado' : 'leve', empurra: v.set( - Math.sin( r ) * empurra, 0, - Math.cos( r ) * empurra ).clone() } ); return 'levou';

	}
	leva( d, { empurra, tipo } ) {

		const M = this.mundo; if ( ! this.eu ) { this.vida -= d; if ( empurra ) this.empurrao.set( empurra.x, 0, empurra.z ); M.som( 'apanha', { pos: this.pos, volume: .5 } ); if ( this.vida <= 0 ) { this.vida = 0; this.vivo = false; this.volta0 = M.bat + 24; this.muda( 'caido' ); this.vel.set( 0, 0, 0 ); this.luta.toca( 'cair', { mistura: .06, segura: true } ); } else if ( this.estado !== 'poder' ) { this.g = null; this.muda( 'dano' ); this.luta.toca( 'dano1', { mistura: .04 } ); } this.intocavel = M.t + 1; return d; }
		this.vida -= d; M.hud?.vida(); M.dor( Math.min( 1, .35 + d / this.vidaMax * 3 ) ); this.seguidos = 0; M.hud?.combo( 0 ); M.esquenta( - 18 ); this.passoCombo = 0; this.anel = this.fila = this.g = null; if ( empurra ) this.empurrao.set( empurra.x, 0, empurra.z ); this.osso( 'spine_03', v ); M.fx.impacto( v, [ 1.6, .25, .15 ], .9 ); M.som( 'apanha', { pos: this.pos } ); M.treme( .4 ); M.tempo.congela( 3 ); M.entrada?.vibra( .9, 140 ); M.poderes?.interrompe?.( this );
		if ( this.vida <= 0 ) { this.vida = 0; this.vivo = false; this.muda( 'caido' ); this.vel.set( 0, 0, 0 ); this.luta.toca( 'cair', { mistura: .06, segura: true } ); M.perdeu(); return; }
		if ( this.tem( 'blindado' ) || this.estado === 'poder' && this.pers.nome === 'bennet' ) { this.intocavel = M.t + .3; return; }
		this.muda( 'dano' ); this.intocavel = M.t + .55; this.luta.toca( tipo === 'pesado' ? 'dano2' : 'dano' + ( 1 + ( Math.random() * 2 | 0 ) ), { mistura: .04 } );

	}
	volta( pos, rumo ) { this.vivo = true; this.vida = this.vidaMax; this.efeitos.clear(); this.pos.copy( pos ); this.rumo = rumo ?? this.rumo; this.vel.set( 0, 0, 0 ); this.empurrao.set( 0, 0, 0 ); this.muda( 'livre' ); this.g = this.anel = this.fila = this.trava = null; this.intocavel = this.mundo.t + 2; this.luta.toca( 'levantar', { mistura: 0 } ); this.levantando = this.mundo.t + .9; if ( this.eu ) this.mundo.hud?.vida(); }

	// ───────────── quadro a quadro

	/** dir: direção pedida no mundo, com n de 0 a 1 */
	passo( dt, bat ) {

		const M = this.mundo, T = M.t - this.desde, d = this.dir, L = this.luta; let vx = 0, vz = 0, acel = 30; if ( this.trava && ( ! this.trava.vivo || this.distancia( this.trava ) > 18 ) ) this.trava = this.trava.vivo ? null : M.melhorAlvo( this, 8 );
		if ( bat - this.ultimoAcerto > 4 && this.seguidos ) { this.seguidos = 0; if ( this.eu ) M.hud?.combo( 0 ); } if ( this.anel && bat > this.anel.bate + .32 ) this.anel = null;
		const vmax = 5.4 * ( this.tem( 'rapido' ) ? EFEITOS.rapido.corre : 1 ) * corre( this.status ) * ( this.pers.nome === 'geraldo' ? .96 : 1 );
		if ( this.estado === 'livre' ) {

			if ( M.t < ( this.levantando ?? 0 ) ) { /* ainda ficando de pé */ }
			else {

				this.corrida = d.n > .7 && ! M.briga.n ? this.corrida + dt : 0; const v0 = vmax * d.n * ( this.corrida > 1.1 ? 1.32 : 1 ); vx = d.x * v0; vz = d.z * v0; if ( d.n > .1 ) this.vira( Math.atan2( d.x, d.z ), 13, dt ); else if ( M.briga.n && this.alvo?.vivo && this.distancia( this.alvo ) < 4 ) this.vira( this.rumoPara( this.alvo.pos ), 7, dt );
				const v = Math.hypot( this.vel.x, this.vel.z ); if ( this.noAr ) { if ( L.atual.nome !== 'pulo' || L.acabou || T > .3 ) L.toca( 'noar', { mistura: .12 } ); } else if ( this.pousou ) { L.toca( 'pousa', { mistura: .05 } ); this.pousouEm = M.t; M.fx.poeira( this.pos, 0, 0, 5 ); M.som( 'passo', { volume: 1.4, pos: this.pos } ); }
				else if ( v > .7 ) { const c = v > 6.9 ? 'disparar' : 'correr', cv = ( L.clipes[ c ].userData.vel ?? 5 ) * this.pers.escala * ( this.pers.fator ?? 1 ); L.toca( c, { mistura: .13, vel: lim( v / cv, .55, 2.1 ) } ); const f = L.atual.t / L.atual.clip.duration * 2 | 0; if ( f !== this.pe ) { this.pe = f; M.som( 'passo', { pos: this.pos, volume: .7, tom: f } ); } }
				else if ( M.t - ( this.pousouEm ?? - 1 ) > .16 ) { if ( M.briga.n ) L.toca( 'guarda', { mistura: .20, compasso: 2 } ); else L.toca( 'parado', { mistura: .30 } ); }

			}
			this.pers.modo = Math.hypot( this.vel.x, this.vel.z ) > .7 ? 'andar' : 'parado';

		} else if ( this.estado === 'golpe' ) {

			const g = this.g; if ( ! g ) this.muda( 'livre' ); else {

				const falta = ( g.bate - bat ) * M.spb, a = g.alvo; if ( ! g.feito ) {

					if ( a?.vivo ) { const r = this.rumoPara( a.pos ), D = this.distancia( a ), quer = this.raio + a.raio + ( g.tipo === 'pesado' ? .62 : .42 ) * ( .6 + this.altura * .22 ); this.vira( r, 16, dt ); const s = D - quer; if ( s > .02 && falta > .02 ) { const v = Math.min( 12, s / Math.max( .05, falta - .05 ) ); vx = Math.sin( r ) * v; vz = Math.cos( r ) * v; acel = 220; } else if ( s < - .25 ) { vx = - Math.sin( r ) * 1.6; vz = - Math.cos( r ) * 1.6; acel = 60; } }
					else { if ( d.n > .2 ) this.vira( Math.atan2( d.x, d.z ), 9, dt ); const k = g.tipo === 'leve' ? 1.7 : 1.2; vx = Math.sin( this.rumo ) * k; vz = Math.cos( this.rumo ) * k; }
					if ( ! g.som && falta < .09 ) { g.som = true; const perto = M.alvos( this, this.pos, ALCANCE[ g.tipo ] * 1.12 ).length; if ( perto || g.tipo !== 'leve' ) { M.som( g.tipo === 'leve' ? 'soco' : g.tipo === 'pancada' ? 'pancada' : 'pesado', { pos: this.pos, bat: g.bate, volume: g.q === 'perfeito' ? 1 : .85 } ); if ( perto && g.q !== 'fora' ) M.som( 'corda', { pos: this.pos, bat: g.bate, tom: TOM[ ( g.n - 1 ) % 4 ] + ( g.tipo === 'pancada' ? 7 : 0 ), volume: g.q === 'perfeito' ? .9 : .5 } ); }
						w.set( this.pos.x + Math.sin( this.rumo ) * .55, this.pos.y + this.altura * ( g.tipo === 'pesado' ? .62 : .68 ), this.pos.z + Math.cos( this.rumo ) * .55 ); const lado = g.n % 2 ? 1 : - 1; M.fx.corte( w, g.tipo === 'pesado' || g.tipo === 'pancada' ? [ Math.cos( this.rumo ) * lado, .15, - Math.sin( this.rumo ) * lado ] : [ Math.sin( this.rumo ) * .25 * lado, 1, Math.cos( this.rumo ) * .25 * lado ], g.tipo === 'leve' ? 1.0 : 1.45, g.q === 'perfeito' ? this.tinta[ 1 ] : this.cor, this.rumo * ( g.tipo === 'leve' ? 1 : 0 ) + ( lado > 0 ? 0 : 3.1 ), g.tipo === 'leve' ? .20 : .28 ); }
					if ( bat >= g.bate ) this.acerta( g );

				} else {

					const passou = bat - g.bate; if ( this.fila && g.tipo !== 'pancada' ) { const f = this.fila; this.fila = null; if ( ! this.ringue( f.b, f.q, 0 ) ) { if ( ! this.g?.feito ) return; this.comeca( f.tipo, Math.max( g.bate + CUSTO[ f.tipo ], Math.ceil( bat + .25 ) ), f.q, null, f.b ); } }
					else if ( passou > ( g.tipo === 'pancada' ? 1.1 : .5 ) && d.n > .3 || L.falta <= 0 && passou > .5 && L.acabou || passou > 1.6 ) { this.g = null; this.muda( 'livre' ); }

				}

			}

		} else if ( this.estado === 'esquiva' ) { const k = this.esquivas === 3 ? .52 : .34, v0 = ( this.esquivas === 3 ? 8.6 : 11.5 ) * Math.max( .10, 1 - T / k * .9 ) * ( .8 + .2 * corre( this.status ) ); vx = Math.sin( this.rumoEsq ) * v0; vz = Math.cos( this.rumoEsq ) * v0; acel = 400; if ( T > k ) { this.muda( 'livre' ); if ( this.fila ) { const f = this.fila; this.fila = null; this.golpe( f.tipo, Math.max( f.b, bat - .3 ), f.q ); } } }
		else if ( this.estado === 'defesa' ) { const s = this.def; vx = d.x * 1.5 * d.n; vz = d.z * 1.5 * d.n; const a = M.melhorAlvo( this, 6 ); if ( a ) this.vira( this.rumoPara( a.pos ), 12, dt ); if ( L.atual.nome === 'defendeu' ? L.falta <= 0 : L.atual.nome !== 'defesa' ) L.toca( 'defesa', { mistura: .12, segura: true, t: .16 } ); if ( ! ( this.eu && M.entrada?.segura.defesa ) && M.t > ( s?.ate ?? 0 ) ) this.muda( 'livre' ); }
		else if ( this.estado === 'dano' ) { if ( T > .40 ) this.muda( 'livre' ); }
		else if ( this.estado === 'poder' ) { if ( bat >= this.ocupado ) { this.muda( 'livre' ); } }
		const k = 1 - Math.exp( - acel / 4 * dt ), ar = this.noAr && this.estado === 'livre' ? .35 : 1; this.vel.x += ( vx - this.vel.x ) * k * ar; this.vel.z += ( vz - this.vel.z ) * k * ar; this.pousou = false; this.corpo( dt, this.estado === 'golpe' && this.g?.tipo === 'mergulho' ? 17 : 19 ); this.desenha( dt, bat );

	}

	desenha( dt, bat ) { const g = this.grupo, p = this.pers; g.position.copy( this.pos ); g.rotation.y = this.rumo - this.luta.giroMov; this.luta.passo( dt, bat ); p.t += dt; }

}
export { ALCANCE };
