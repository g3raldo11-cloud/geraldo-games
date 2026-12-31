// Os poderes dos 12 personagens e do BENNET. Quem manda é a batida: cada poder começa, acerta e termina nela.
// O jogo cria um só `Poderes`, chama `prepara( id )` na tela de carregar, `usa( quem, i, { nota } )` no botão
// e `atualiza( dt )` em todo quadro, depois de `pers.atualiza( dt )` de todo mundo.
import * as THREE from 'three/webgpu';
import { ELENCO } from '../elenco/dados.js';
import { batida, tintas } from './comum.js';
import { Kit } from './kit.js';
import { Ato } from './ato.js';
import { esqueceSilhueta, silhueta } from './vultos.js';

const FICHA = {
	joseph: () => import( './joseph.js' )
};
const idDe = q => q.pers?.nome ?? q.id, cor = {};

export class Poderes {

	constructor( mundo ) {

		this.mundo = mundo; this.kit = new Kit( mundo ); this.fichas = {}; this.atos = []; this.espera = new WeakMap(); this.filtros = new Set(); this.b = null;
		// quem quiser mudar um dano no caminho (bloqueio, escudo, tempo parado) entra aqui: ( d ) => false para cancelar, ou muda d.base e d.em
		const conta = this.dano0 = mundo.dano; mundo.dano = ( de, em, base, op = {} ) => { const d = { de, em, base, op }; if ( ! op.direto ) for ( const f of [ ...this.filtros ] ) if ( f( d ) === false ) return 0; return conta.call( mundo, d.de, d.em, d.base, d.op ); };

	}

	tintas( quem ) { const id = idDe( quem ); return cor[ id ] ??= tintas( ELENCO[ id ] ?? { tinta: [ '#ffffff', '#ffe500', '#ff7a1a' ] } ); }
	recursos( quem ) { return this.fichas[ idDe( quem ) ] ?? {}; }

	/** Carrega e monta o que o personagem usa. pers (opcional): já deixa pronta a silhueta dele */
	async prepara( id, pers ) {

		if ( ! this.fichas[ id ] ) { if ( ! FICHA[ id ] ) throw new Error( 'personagem sem poderes: ' + id ); const m = await FICHA[ id ](), r = { ...m.default }; for ( const f of [ r.forma, 'estrela' ] ) if ( f ) { this.kit.estouros.mat( f ); this.kit.chao.mat( 'onda', f ); } await r.prepara?.call( r, this.kit, this ); this.fichas[ id ] = r; }
		if ( pers ) { this.kit.corpo.ator( pers ); silhueta( pers ); } return this.fichas[ id ];

	}

	_espera( quem ) { let e = this.espera.get( quem ); if ( ! e ) this.espera.set( quem, e = {} ); return e; }
	recarga( quem, i ) { return Math.max( 0, Math.ceil( ( this._espera( quem )[ idDe( quem ) + i ] ?? - 1 ) - batida.b - .5 ) ); }
	pode( quem, i ) { const d = this.def( quem, i ); if ( ! d || quem.vivo === false ) return false; if ( i === 5 && ( quem.hype ?? 0 ) < 100 ) return false; if ( this.recarga( quem, i ) > 0 ) return false; for ( const a of this.atos ) if ( a.quem === quem && a.b < a.ocupa - .5 && ! d.junto ) return false; return d.pode ? d.pode( quem, this ) : true; }
	def( quem, i ) { const r = this.fichas[ idDe( quem ) ]; return i === 5 ? r?.especial : r?.poderes[ i ]; }

	/** Começa o poder. Devolve { batidas: quanto o corpo fica ocupado, dura: até o efeito acabar, solta(), acaba() } ou null */
	usa( quem, i, { nota, livre = false } = {} ) {

		batida.anda(); if ( ! livre && ! this.pode( quem, i ) ) return null; const d = this.def( quem, i ); if ( ! d ) return null;
		const a = new Ato( this, quem, i, nota, d ), r = d.usa( a ); if ( r === false ) { a.acaba(); return null; }
		this.atos.push( a ); if ( i === 5 ) { if ( ! livre ) this.mundo.hype?.( quem, - 100 ); } else this._espera( quem )[ idDe( quem ) + i ] = a.t0 + ( ELENCO[ idDe( quem ) ]?.poderes[ i ][ 1 ] ?? d.recarga ?? 8 ); a.passo( 0, 0 );
		return { batidas: a.ocupa, dura: a.dura, ato: a, solta: () => a.solta(), acaba: () => a.acaba() };

	}
	/** Soltou o botão de um poder de segurar */
	solta( quem, i ) { for ( const a of this.atos ) if ( a.quem === quem && a.i === i ) a.solta(); }
	/** Levou uma pancada que interrompe: os poderes que podem ser cortados param */
	interrompe( quem ) { for ( const a of this.atos ) if ( a.quem === quem && a.def.corta !== false && a.b < a.ocupa ) { a.acaba(); this.kit.corpo.solta( quem.pers, .2 ); } }

	atualiza( dt ) {

		const b = batida.anda(), db = Math.min( 1, Math.max( 0, b - ( this.b ?? b ) ) ); this.b = b; const m = this.mundo;
		this.kit.corpo.atualiza( dt ); for ( let i = 0; i < this.atos.length; i ++ ) if ( ! this.atos[ i ].passo( dt, db ) ) this.atos.splice( i --, 1 ); this.kit.atualiza( dt, m.camera, m.lutadores ?? [] );

	}

	/** Para tudo de alguém (saiu de cena, trocou de personagem) */
	limpa( quem ) { for ( const a of [ ...this.atos ] ) if ( ! quem || a.quem === quem ) a.acaba(); this.atos = this.atos.filter( a => a.vivo ); if ( ! quem ) this.filtros.clear(); if ( quem?.pers ) { this.kit.corpo.esquece( quem.pers ); } this.espera.delete( quem ); }
	esquece( pers ) { this.kit.corpo.esquece( pers ); esqueceSilhueta( pers ); }

	descarta() { this.limpa(); for ( const id in this.fichas ) this.fichas[ id ].descarta?.(); this.kit.descarta(); this.mundo.dano = this.dano0; this.fichas = {}; }

}

// ───────────── demonstração ao vivo, para a tela de personagens

const palcos = new WeakMap();
/**
 * Mostra o poder i de `pers` na cena, em cima de um hater inflável, repetindo na batida.
 * op: { renderer, tela (uniforms pb/escuro/clarao da revelação), cidade, enquadra: mexe na câmera (true), laco (true), quantos: haters }
 * Devolve { batidas, atualiza( dt ), para() }. Chame `atualiza` em todo quadro, depois de `pers.atualiza`.
 */
export async function demonstra( pers, i, cena, camera, op = {} ) {

	const { Palco } = await import( './duble.js' ); let P = palcos.get( cena ); if ( ! P ) palcos.set( cena, P = new Palco( cena, camera, op ) ); return P.demonstra( pers, i, op );

}
/** Tira da memória os poderes e os infláveis criados pela demonstração */
export function descartaDemonstra( cena ) { palcos.get( cena )?.descarta(); palcos.delete( cena ); }
void THREE;
