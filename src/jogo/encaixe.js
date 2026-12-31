// Encaixe dos poderes: a porta por onde eles veem o mundo da luta, os sons deles e a reserva para quem ainda não tem poder próprio.
import { PoderesDuble } from './duble.js';

/** nome do som pedido → [ efeito, tom em graus da escala, volume, atraso em batidas ] */
const SONS = {
	acerto_poder: [ [ 'pesado', 0, .9 ] ], soco_monstro: [ [ 'pancada', - 5, 1 ] ], golpe_final: [ [ 'pancada', 0, 1 ], [ 'corda', - 7, 1 ] ], estrondo: [ [ 'pancada', - 3, 1 ] ], cabecada_monstro: [ [ 'pancada', - 4, 1 ] ],
	tempo_para: [ [ 'desce', - 7, .9 ], [ 'perfeita', - 7, .8 ] ], tempo_volta: [ [ 'sobe', - 7, .7 ], [ 'vento', 0, 1 ] ], live_caiu: [ [ 'desce', - 3, 1 ], [ 'banido', - 7, .8 ] ], live_volta: [ [ 'sobe', 0, .8 ] ],
	pele_racha: [ [ 'quebra', - 4, .8 ] ], racha: [ [ 'quebra', - 2, 1 ], [ 'pesado', - 3, .6 ] ], nasce_bennet: [ [ 'pancada', - 7, 1 ], [ 'hype', - 7, .9 ], [ 'quebra', - 5, 1 ] ], volta_b3nny: [ [ 'desce', 2, .7 ], [ 'pulo', 0, .6 ] ], urro: [ [ 'hype', - 9, 1 ], [ 'pancada', - 4, .7 ] ], garras: [ [ 'vento', 3, 1 ], [ 'vento', 5, .9, .12 ] ],
	decola: [ [ 'ventao', - 3, 1.2 ], [ 'pesado', 0, .7 ] ], mergulho: [ [ 'ventao', 2, 1 ] ], jato: [ [ 'ventao', - 1, 1 ] ], pousa: [ [ 'pesado', - 2, .6 ] ], meteoro: [ [ 'ventao', - 7, 1.3 ], [ 'hype', - 5, .7 ] ], corre: [ [ 'vento', 0, .8 ] ], revoada: [ [ 'vento', 4, .9 ], [ 'vento', 6, .6, .15 ] ], suga: [ [ 'ventao', - 6, 1 ] ], puxa: [ [ 'ventao', 3, .9 ] ], arrasta: [ [ 'quebra', - 6, .6 ] ], agarra: [ [ 'bloqueio', 0, 1 ] ], tranca: [ [ 'bloqueio', - 2, 1 ] ],
	cura: [ [ 'perfeita', 2, .6 ], [ 'sobe', 4, .4 ] ], ceu: [ [ 'perfeita', - 5, .9 ], [ 'sobe', - 2, .5 ] ], corta_cura: [ [ 'defesa', 2, .7 ] ], guardiao: [ [ 'hype', - 3, .7 ], [ 'perfeita', - 3, .5 ] ], coracao: [ [ 'soco', - 6, .9 ] ], assobio: [ [ 'perfeita', 7, .5 ] ], buzininha: [ [ 'aviso', 7, .7 ] ], toim: [ [ 'pulo', 5, 1.2 ] ], tombo: [ [ 'apanha', - 2, .9 ] ], escorrega: [ [ 'pulo', 2, .9 ], [ 'vento', - 2, .7 ] ],
	tecla_cai: [ [ 'tecla', - 5, 1.5 ], [ 'bloqueio', 3, .7 ] ], rolo_aparece: [ [ 'ventao', - 7, 1.2 ] ], rolo_cai: [ [ 'pancada', - 5, 1 ], [ 'quebra', - 3, 1 ] ], faca_saca: [ [ 'defesa', 5, .7 ] ], faca_voa: [ [ 'vento', 7, .9 ] ], corte_explode: [ [ 'quebra', 2, .9 ], [ 'pancada', 0, .7 ] ], moedas: [ [ 'moeda', 0, 1 ], [ 'moeda', 2, .8, .12 ], [ 'moeda', 4, .7, .25 ] ], cobranca: [ [ 'moeda', - 3, 1 ], [ 'bloqueio', 0, .7 ] ]
};

/** O mundo visto pelos poderes. Tudo que eles pedem cai no mundo de verdade; `extra` troca o que tem outra forma aqui */
export function porta( M, extra ) {

	const presos = {}, x = {

		som( nome, { pos, tom = 1, volume = 1 } = {} ) { const L = SONS[ nome ]; if ( ! L ) { M.som( nome, { pos, volume, razao: tom } ); return; } for ( const [ n, t, v, d ] of L ) M.som( n, { pos, tom: t, volume: volume * v, razao: tom, bat: d ? M.bat + d : null } ); },
		hud: ( mostra, n = 4 ) => M.hud?.apagao( mostra ? 0 : n ), moedas: ( q, n, em ) => M.itens?.moeda( ( em ?? q ).pos, n ), ambienta: p => p.ambiente( M.cidade.ambiente ), ...extra

	};
	return new Proxy( M, { get( m, k ) { if ( k in x ) return x[ k ]; const f = m[ k ]; if ( typeof f !== 'function' ) return f; const p = presos[ k ]; return p?.f === f ? p.g : ( presos[ k ] = { f, g: f.bind( m ) } ).g; }, set( m, k, f ) { m[ k ] = f; return true; } } );

}

/** Os poderes de verdade, com o empurrão simples para quem ainda não tem os seus */
export class PoderesDoJogo {

	constructor( Classe, mundo, extra ) { this.v = new PoderesDuble( mundo ); this.r = Classe ? new Classe( porta( mundo, extra ) ) : null; this.sem = new Set(); }
	de( q ) { return this.r && ! this.sem.has( q.pers?.nome ) ? this.r : this.v; }
	async prepara( id, pers ) { if ( ! this.r ) return; try { await this.r.prepara( id, pers ); this.sem.delete( id ); } catch ( e ) { this.sem.add( id ); if ( ! /sem poderes/.test( e?.message ) ) console.warn( 'poderes de ' + id + ' não abriram:', e ); } }
	pode( q, i ) { return this.de( q ).pode( q, i ); }
	usa( q, i, o ) { return this.de( q ).usa( q, i, o ); }
	recarga( q, i ) { return this.de( q ).recarga( q, i ); }
	golpe( q, tipo, o ) { return this.de( q ).golpe?.( q, tipo, o ) ?? null; }
	solta( q, i ) { this.de( q ).solta?.( q, i ); }
	interrompe( q ) { this.de( q ).interrompe?.( q ); }
	limpa( q ) { this.r?.limpa( q ); }
	atualiza( dt ) { this.r?.atualiza( dt ); }
	descarta() { this.r?.descarta(); }

}
