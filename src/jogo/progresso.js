// O que fica guardado no navegador: nível, pontos, moedas, figurinhas, missão e opções. Sem internet e sem conta.
import { ELENCO } from '../elenco/dados.js';
import { nivelDoXp, PONTOS_POR_NIVEL, TETO } from './contas.js';

const CHAVE = 'hate-rush-perdizes', NOVO = () => ( { v: 1, xp: 0, moedas: 0, missao: 1, gente: {}, figurinhas: {}, usadas: [], dupla: [], recordes: {}, opcoes: { musica: .8, efeitos: .9, tremor: 1, borrao: 1, calibra: 0, sens: 1, umBotao: false, daltonico: false, legenda: true, metronomo: false, streamer: false, vibra: true, qualidade: 'auto' } } );
let d = null; const junta = ( a, b ) => { for ( const k in b ) if ( b[ k ] && typeof b[ k ] === 'object' && ! Array.isArray( b[ k ] ) && a[ k ] && typeof a[ k ] === 'object' ) junta( a[ k ], b[ k ] ); else if ( typeof a[ k ] === typeof b[ k ] || a[ k ] === undefined ) a[ k ] = b[ k ]; return a; };

export const progresso = {

	get d() { if ( ! d ) { d = NOVO(); try { junta( d, JSON.parse( localStorage.getItem( CHAVE ) ?? '{}' ) ); } catch { /* guardado estragado: começa do zero */ } } return d; },
	salva() { try { localStorage.setItem( CHAVE, JSON.stringify( this.d ) ); } catch { /* navegador sem espaço ou em modo anônimo */ } },
	/** o nível é do jogador e vale para o elenco todo; os pontos cada personagem gasta do seu jeito */
	get nivel() { return nivelDoXp( this.d.xp ).nivel; },
	de( id ) { return this.d.gente[ id ] ??= { pontos: [ 0, 0, 0, 0, 0, 0 ], arma: 0, poderes: [ 1, 1, 1, 1, 1 ] }; },
	status( id ) { const p = this.de( id ).pontos; return ELENCO[ id ].status.map( ( x, i ) => Math.min( TETO, x + ( p[ i ] ?? 0 ) ) ); },
	sobra( id ) { return ( this.nivel - 1 ) * PONTOS_POR_NIVEL - this.de( id ).pontos.reduce( ( a, b ) => a + b, 0 ); },
	gasta( id, i ) { if ( this.sobra( id ) <= 0 || this.status( id )[ i ] >= TETO ) return false; this.de( id ).pontos[ i ] ++; this.salva(); return true; },
	/** soma experiência e devolve quantos níveis subiu */
	ganha( xp ) { const n = this.nivel; this.d.xp += Math.round( xp ); this.salva(); return this.nivel - n; },
	moedas( q ) { this.d.moedas = Math.max( 0, this.d.moedas + q ); return this.d.moedas; },
	figurinha( id ) { this.d.figurinhas[ id ] = ( this.d.figurinhas[ id ] ?? 0 ) + 1; this.salva(); },
	usa( id ) { return this.d.usadas.includes( id ); }

};
