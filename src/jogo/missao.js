// As missões: o que fazer, quem aparece e quando. Cada passo ensina um golpe e só passa quando o jogador pega o jeito.
import * as THREE from 'three/webgpu';
import { NOTAS, xpDaMissao } from './contas.js';
import { ELENCO } from '../elenco/dados.js';

const v = new THREE.Vector3();
/** aula: nesse passo os haters aguentam mais e terminam o golpe mesmo apanhando, para dar tempo de aprender.
 * onda: nível de cada hater. turno: de quantas em quantas batidas atacam e quantos juntos. sinal: o que conta para a meta */
export const MISSOES = {
	1: { nome: 'Bem-vindo a Perdizes', lugar: 'monumento', hora: 'sol', total: 30, tarefa: 'Haters banidos', passos: [
		{ t: 'Acerte 4 golpes na batida', sinal: 'noTempo', meta: 4, onda: [ 1, 1, 1 ], turno: null, dica: { teclado: 'Clique quando os anéis do chão se encontrarem', controle: 'Aperte X quando os anéis do chão se encontrarem', toque: 'Toque em LEVE quando os anéis do chão se encontrarem' }, chat: '+escuta a batida, não corre' },
		{ t: 'Solte 2 Pancadas no Ritmo', sinal: 'pancada', meta: 2, onda: [ 1, 1, 2, 2 ], turno: [ 8, 1 ], dica: { todos: 'Depois do quarto golpe, bata de novo quando o anel dourado fechar no alvo' }, chat: '+vai fechar o anel, espera' },
		{ t: 'Defenda 2 golpes na batida', sinal: 'defesaPerfeita', meta: 2, onda: [ 1, 2, 2 ], turno: [ 4, 1 ], aula: 2.6, dica: { teclado: 'Luz vermelha e apito: aperte F na batida seguinte', controle: 'Luz vermelha e apito: aperte LB na batida seguinte', toque: 'Luz vermelha e apito: toque em DEFESA na batida seguinte' }, chat: '-duvido defender isso' },
		{ t: 'Faça 2 esquivas perfeitas', sinal: 'esquivaPerfeita', meta: 2, onda: [ 2, 2, 2 ], turno: [ 4, 1 ], aula: 2.6, dica: { teclado: 'Aperte Shift no instante do golpe: o mundo fica lento', controle: 'Aperte B no instante do golpe: o mundo fica lento', toque: 'Toque em ESQUIVA no instante do golpe: o mundo fica lento' }, chat: '+passou raspando' },
		{ t: 'Acerte 3 golpes pesados', sinal: 'pesado', meta: 3, onda: [ 2, 2, 3, 3 ], turno: [ 4, 1 ], dica: { teclado: 'Botão direito: leva 2 batidas e derruba', controle: 'Y: leva 2 batidas e derruba', toque: 'PESADO: leva 2 batidas e derruba' }, chat: '-isso aí é apelação' },
		{ t: 'Use 2 poderes no bando', sinal: 'poder', meta: 2, onda: [ 2, 3, 3, 3, 3 ], turno: [ 3, 1 ], dica: { teclado: 'Teclas 1 a 5. Cada poder volta depois de algumas batidas', controle: 'Segure RB e aperte A, B, X, Y ou LB', toque: 'Os 5 poderes ficam em cima dos botões' }, chat: '+usa o poder logo!!' },
		{ t: 'Limpe a praça', sinal: 'banido', meta: 8, onda: [ 2, 3, 3, 3, 3, 3, 3, 3 ], turno: [ 2, 1 ], hype: 70, dica: { teclado: 'HYPE cheio? Aperte R', controle: 'HYPE cheio? Aperte os dois analógicos', toque: 'HYPE cheio? Toque na barra' }, chat: '+SOLTA O ESPECIAL' }
	] }
};

export class Missao {

	constructor( mundo, n, { fim } = {} ) { this.m = mundo; this.n = n; this.d = MISSOES[ n ]; this.aoFim = fim; this.i = - 1; this.feitos = 0; this.conta = 0; this.espera = 0; this.entrando = 0; this.fase = 'chegada'; this.t0 = mundo.t; this.quedas = 0; this.maior = 0; this.apertos = { perfeito: 0, bom: 0, fora: 0 }; this.pico = 0; this.dicaEm = 0; }

	/** câmera de frente para o jogador, sem entrar em parede */
	frente( giro, dist, alto ) { const J = this.m.jogador, a = J.rumo + giro; v.set( J.pos.x + Math.sin( a ) * dist, J.pos.y, J.pos.z + Math.cos( a ) * dist ); this.m.cidade.empurra( v, .3, 1.6 ); return new THREE.Vector3( v.x, J.pos.y + alto, v.z ); }
	comeca() { const M = this.m, J = M.jogador, h = M.hud, F = ELENCO[ J.pers.nome ]; this.casa = M.casa( this.d.lugar ); M.vai( this.casa ); M.ligado( 'comeca' ); M.turno.livre = false; h.grande( this.d.nome.toUpperCase(), 'Missão ' + this.n, 3.4, 'tinta' ); h.tarefa( this.d.nome ); const o = new THREE.Vector3(); M.corte( { pos: this.frente( .75, 3.3, 1.0 ), olha: () => o.set( J.pos.x, J.pos.y + J.altura * .72, J.pos.z ), batidas: 4, fov: 36 } ); M.fala( F.falas[ Math.random() * F.falas.length | 0 ], F.nome ); this.espera = 4; }
	texto( d ) { return d?.todos ?? d?.[ this.m.entrada.modo ] ?? d?.teclado ?? ''; }

	proximo() {

		const M = this.m, h = M.hud; this.i ++; const P = this.P = this.d.passos[ this.i ]; if ( ! P ) { this.vence(); return; }
		this.fase = 'luta'; this.conta = 0; this.rodada = 0; this.mostra(); h.grande( P.t.toUpperCase(), this.texto( P.dica ), 3.2 ); if ( P.chat ) h.chat.manda( P.chat ); M.turno.livre = !! P.turno; if ( P.turno ) [ M.turno.compasso, M.turno.juntos ] = P.turno; M.turno.firme = M.turno.aula = !! P.aula; if ( P.hype && M.jogador.hype < P.hype ) M.hype( M.jogador, P.hype - M.jogador.hype ); this.poe( P.onda ); this.dicaEm = 16;

	}
	/** põe uma onda na rua, meia batida entre um e outro */
	poe( niveis ) { const M = this.m; this.entrando = niveis.length; niveis.forEach( ( n, k ) => M.emBatidas( .5 + k * .5, () => M.chega( () => { this.entrando --; if ( ! this.acabou && M.roteiro === this ) { const h = M.inimigos.nasce( n, M.ponto( 6 + k % 3 ) ); if ( h && M.turno.aula ) { h.casca = this.P.aula; h.vidaMax *= h.casca; h.vida = h.vidaMax; } } } ) ) ); }
	/** aprendeu: os haters voltam ao normal */
	fimDaAula() { const M = this.m; M.turno.firme = M.turno.aula = false; for ( const h of M.inimigos.vivos ) if ( h.casca ) { h.vidaMax /= h.casca; h.vida = Math.min( h.vida, h.vidaMax ); h.casca = 0; } }
	mostra() { const P = this.P; this.m.hud.tarefa( P ? P.t : this.d.tarefa, ( P && P.sinal !== 'banido' ? Math.min( this.conta, P.meta ) + '/' + P.meta + '   ' : '' ) + Math.min( this.d.total, this.feitos ) + '/' + this.d.total + ' banidos' ); }

	/** aconteceu algo que pode contar para a meta */
	sinal( nome, g ) {

		if ( nome === 'golpe' ) { this.maior = Math.max( this.maior, this.m.jogador.seguidos ); if ( g.q !== 'fora' ) this.sinal( 'noTempo' ); if ( g.tipo === 'pesado' ) this.sinal( 'pesado' ); return; } if ( nome === 'especial' ) nome = 'poder';
		const P = this.P; if ( ! P || this.fase !== 'luta' || P.sinal !== nome || this.conta >= P.meta ) return; this.conta ++; this.mostra(); if ( this.conta >= P.meta && P.sinal !== 'banido' ) { this.fimDaAula(); this.m.som( 'sobe', { volume: .8, tom: 2 } ); this.m.hud.grande( 'BOA!', '', .9, 'tinta' ); this.m.hud.chat.manda( '+BOAAA' ); }

	}
	banido() { this.feitos ++; this.sinal( 'banido' ); this.mostra(); }

	batida() {

		const M = this.m; this.pico = Math.max( this.pico, M.hud.genteAlvo ); if ( this.acabou || ! M.jogador.vivo ) return; if ( this.espera > 0 ) { if ( -- this.espera === 0 ) this.proximo(); return; } if ( this.fase !== 'luta' ) return;
		const P = this.P, vivos = M.inimigos.vivos.length + this.entrando; if ( -- this.dicaEm === 0 && this.conta < P.meta ) { M.hud.legenda( this.texto( P.dica ) ); this.dicaEm = 24; }
		if ( vivos ) return; if ( this.conta >= P.meta || this.rodada >= 3 ) { this.fimDaAula(); this.fase = 'passou'; this.espera = 3; return; }
		this.rodada ++; const falta = this.d.total - this.feitos; this.poe( falta > 6 ? [ 1, 1, 2 ] : [ 1, 2 ] ); M.hud.legenda( this.texto( P.dica ) ); // faltou aprender: chega reforço

	}
	caiu() { this.quedas ++; this.m.turno.livre = false; }
	voltou() { this.m.turno.livre = !! this.P?.turno; }

	vence() {

		if ( this.acabou ) return; this.acabou = true; const M = this.m, J = M.jogador; M.turno.livre = false; J.muda( 'vence' ); J.vel.set( 0, 0, 0 ); J.g = J.anel = J.fila = null; J.luta.toca( 'pose', { mistura: .25 } ); J.pers.modo = 'pose';
		const o = new THREE.Vector3(), p = this.frente( .35, 3.9 * ( .6 + J.altura * .22 ), 1.0 ), L = Math.hypot( J.pos.x - p.x, J.pos.z - p.z ) || 1, lx = ( J.pos.z - p.z ) / L, lz = - ( J.pos.x - p.x ) / L; M.camera3.cena = { pos: p, olha: () => o.set( J.pos.x + lx * L * .30, J.pos.y + J.altura * .52, J.pos.z + lz * L * .30 ), ate: 1e9, fov: 36 }; M.hud.grande( 'MISSÃO CUMPRIDA', this.d.nome, 3, 'tinta' ); M.som( 'pancada', {} ); M.pulso( .8 ); M.hud.chat.manda( '+GG' );
		M.emBatidas( 6, () => this.aoFim?.( this.resultado() ) );

	}
	resultado() {

		const A = this.apertos, t = A.perfeito + A.bom + A.fora || 1, tempo = Math.round( this.m.t - this.t0 ), noTempo = ( A.perfeito + A.bom * .55 ) / t, q = noTempo * 62 + Math.min( 18, this.maior * .6 ) + this.m.melhorNota * 4 + ( this.quedas ? 0 : 6 ) - Math.min( 18, this.quedas * 6 ); let n = 0; [ 22, 42, 62, 80 ].forEach( ( x, i ) => { if ( q >= x ) n = i + 1; } );
		return { missao: this.n, nome: this.d.nome, tempo, perfeitos: Math.round( A.perfeito / t * 100 ), noTempo: Math.round( ( A.perfeito + A.bom ) / t * 100 ), combo: this.maior, nota: n, notaNome: NOTAS[ n ].nome, quedas: this.quedas, viewers: Math.round( this.pico ), xp: xpDaMissao( this.n ), moedas: 40 + n * 30 };

	}

}
