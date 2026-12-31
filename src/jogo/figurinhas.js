// Figurinhas e o que o dinheiro dos haters compra: 3 espaços para bônus, 5 melhorias de arma e 3 níveis em cada poder.
import { progresso } from './progresso.js';

export const FIGURINHAS = {
	raspao: { nome: 'De Raspão', faz: 'Esquiva perfeita dá 10 de HYPE', preco: 160 },
	batatao: { nome: 'Batata Dupla', faz: 'Cada batata cura o dobro', preco: 140 },
	cheguei: { nome: 'Já Cheguei', faz: 'A missão começa com 35 de HYPE', preco: 180 },
	muralha: { nome: 'Muralha', faz: 'Defesa na batida cura 4% da vida', preco: 200 },
	cofrinho: { nome: 'Cofrinho', faz: 'Os haters soltam 50% mais moedas', preco: 200 },
	compasso: { nome: 'No Compasso', faz: 'O PERFEITO fica 8 ms mais fácil', preco: 220 },
	pancadao: { nome: 'Pancadão', faz: 'A Pancada no Ritmo causa 20% mais dano', preco: 240 },
	couro: { nome: 'Couro Grosso', faz: 'Você leva 10% menos dano', preco: 240 },
	dupla: { nome: 'Dupla Afiada', faz: 'Os parceiros voltam em 12 batidas', preco: 260 },
	ouro: { nome: 'Hater de Ouro', faz: 'Seus poderes causam 15% mais dano. Só o Hater de Ouro solta' }
};
export const ESPACOS = 3, PRECO_ARMA = [ 120, 260, 480, 800, 1300 ], PRECO_PODER = [ 90, 240 ], POR_NIVEL_DO_PODER = .25;

/** status do personagem já com as figurinhas que mexem nele */
export function statusDeLuta( id ) { const s = progresso.status( id ); if ( progresso.usa( 'compasso' ) ) s[ 4 ] += 8; if ( progresso.usa( 'couro' ) ) s[ 2 ] += 5; return s; }

/** Liga os bônus na luta. `le()` de novo sempre que a pessoa mexe no que está usando */
export class Bonus {

	constructor( mundo ) {

		const M = this.m = mundo; this.le(); mundo.bonus = this;
		M.escuta( nome => { const J = M.jogador, U = this.usadas; if ( nome === 'esquivaPerfeita' && U.has( 'raspao' ) ) M.hype( J, 10 ); else if ( nome === 'defesaPerfeita' && U.has( 'muralha' ) ) M.cura( J, J.vidaMax * .04 ); else if ( nome === 'batata' && U.has( 'batatao' ) ) M.cura( J, J.vidaMax * .10 ); else if ( nome === 'comeca' && U.has( 'cheguei' ) ) M.hype( J, 35 ); } );

	}
	/** relê o guardado e passa para quem está jogando, sem mudar a parte da vida que ele tinha */
	le() { this.usadas = new Set( progresso.d.usadas ); const J = this.m.jogador; if ( ! J ) return; const id = this.m.dono ?? J.pers.nome, k = J.vida / J.vidaMax; J.evolui?.( statusDeLuta( id ), progresso.de( id ).arma ); J.vida = Math.max( 1, Math.round( J.vidaMax * k ) ); this.niveis = progresso.de( id ).poderes; this.m.hud?.vida(); }
	/** quanto o golpe ganha: nível do poder e figurinhas. Só vale para quem está sendo jogado */
	dano( de, tipo ) { if ( de !== this.m.jogador ) return 1; let k = 1; if ( tipo === 'pancada' && this.usadas.has( 'pancadao' ) ) k *= 1.2; if ( tipo === 'poder' ) { k *= 1 + POR_NIVEL_DO_PODER * ( ( this.niveis[ de.ultimoPoder ] ?? 1 ) - 1 ); if ( this.usadas.has( 'ouro' ) ) k *= 1.15; } return k; }
	get recarga() { return this.usadas.has( 'dupla' ) ? 12 : 16; }
	moedas( n ) { return this.usadas.has( 'cofrinho' ) ? Math.round( n * 1.5 ) : n; }

}
