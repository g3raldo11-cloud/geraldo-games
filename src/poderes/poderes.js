// Os poderes dos 12 personagens e do BENNET. Quem manda é a batida: cada poder começa, acerta e termina nela.
// O jogo cria um só `Poderes`, chama `prepara( id )` na tela de carregar, `usa( quem, i, { nota } )` no botão
// e `atualiza( dt )` em todo quadro, depois de `pers.atualiza( dt )` de todo mundo.
import * as THREE from 'three/webgpu';
import { ELENCO } from '../elenco/dados.js';
import { batida, tintas } from './comum.js';
import { chapa, metal } from '../elenco/armas.js';
import { Estoque, junta } from './objetos/junta.js';
import { Kit } from './kit.js';
import { Ato } from './ato.js';
import { esqueceSilhueta, silhueta } from './vultos.js';

const FICHA = {
	joseph: () => import( './joseph.js' ), b3nny: () => import( './b3nny.js' ), bennet: () => import( './bennet.js' ), omnimark: () => import( './omnimark.js' ), stef: () => import( './stef.js' ),
	geraldo: () => import( './geraldo.js' ), ripduck: () => import( './ripduck.js' ), nexus: () => import( './nexus.js' ), dollzita: () => import( './dollzita.js' ), souza: () => import( './souza.js' ), neex: () => import( './neex.js' ), cavalo: () => import( './cavalo.js' ), daviangel: () => import( './daviangel.js' )
};
const aqui = new THREE.Vector3(), idDe = q => q.pers?.nome ?? q.id, cor = {};
const estrela5 = () => { const s = new THREE.Shape(); for ( let i = 0; i < 10; i ++ ) { const a = i / 10 * Math.PI * 2, r = i % 2 ? .034 : .078; s[ i ? 'lineTo' : 'moveTo' ]( Math.sin( a ) * r, Math.cos( a ) * r ); } s.closePath(); return s; };

export class Poderes {

	constructor( mundo ) {

		this.mundo = mundo; this.kit = new Kit( mundo ); this.fichas = {}; this.atos = []; this.espera = new WeakMap(); this.filtros = new Set(); this.parados = new Set(); this.b = null;
		// quem quiser mudar um dano no caminho (bloqueio, escudo, tempo parado) entra aqui: ( d ) => false para cancelar, ou muda d.base e d.em
		const conta = this.dano0 = mundo.dano; mundo.dano = ( de, em, base, op = {} ) => {

			const d = { de, em, base: base * ( de?.multi ?? 1 ), op }; if ( ! op.direto ) for ( const f of [ ...this.filtros ] ) if ( f( d ) === false ) return 0; const r = conta.call( mundo, d.de, d.em, d.base, d.op );
			// o último golpe de cada hater e os 8 melhores de cada um: os clipes do RIP DUCK vivem disso
			if ( r > 0 && de && em && ! op.eco && d.base < 400 ) { em.ultimo = { base: d.base, tipo: d.op.tipo, b: batida.b }; const m = de.melhores ??= []; m.push( d.base ); if ( m.length > 8 ) { m.sort( ( x, y ) => y - x ); m.length = 8; } } return r;

		};

	}

	tontura() { this.tontos ??= new Estoque( 6, () => { const g = new THREE.Group(), m = this.ouro ??= metal( '#ffc21f', .22 ); this.geoEstrela ??= chapa( estrela5(), .035, .012, 2 ); for ( let i = 0; i < 4; i ++ ) { const o = new THREE.Mesh( this.geoEstrela, m ), a = i / 4 * Math.PI * 2; o.position.set( Math.cos( a ) * .24, 0, Math.sin( a ) * .24 ); o.rotation.y = - a; g.add( o ); } return junta( g ); } ); return this.tontos.pega(); }
	tintas( quem ) { const id = idDe( quem ); return cor[ id ] ??= tintas( ELENCO[ id ] ?? { tinta: [ '#ffffff', '#ffe500', '#ff7a1a' ] } ); }
	recursos( quem ) { return this.fichas[ idDe( quem ) ] ?? {}; }

	/** Carrega e monta o que o personagem usa. pers (opcional): já deixa pronta a silhueta dele */
	async prepara( id, pers ) {

		if ( ! this.fichas[ id ] ) { if ( ! FICHA[ id ] ) throw new Error( 'personagem sem poderes: ' + id ); const m = await FICHA[ id ](), r = { ...m.default }; for ( const f of [ r.forma, 'estrela' ] ) if ( f ) { this.kit.estouros.mat( f ); this.kit.chao.mat( 'onda', f ); } await r.prepara?.call( r, this.kit, this ); this.fichas[ id ] = r; }
		const S = pers ? ( this.kit.corpo.ator( pers ), silhueta( pers ) ) : null; this.kit.aquece( this.fichas[ id ], S ); return this.fichas[ id ];

	}

	// ───────────── tempo parado: dois poderes podem parar o tempo juntos, e a cor só volta quando o último soltar

	get tempoParado() { return this.parados.size > 0; }
	paraTempo( dono, n, exceto, op ) { const ja = this.tempoParado; this.parados.add( dono ); if ( ja ) return; this.kit.rapidez = 0; this.mundo.tempo?.para?.( n, exceto ); this.kit.tela.semCor( .9, op ); }
	voltaTempo( dono ) { if ( ! this.parados.delete( dono ) || this.parados.size ) return; this.kit.rapidez = 1; this.kit.tela.semCor( 0 ); }

	// ───────────── troca de corpo (B3NNY e BENNET)

	/** Traz outro personagem já carregado. O jogo pode dar o dele com mundo.personagem( id ) */
	async traz( id ) { this.trazidos ??= {}; if ( this.trazidos[ id ] ) return this.trazidos[ id ]; return this.trazidos[ id ] = await ( async () => { const p = await this.mundo.personagem?.( id ) ?? await ( await import( '../elenco/personagem.js' ) ).Personagem.carrega( id, ELENCO[ id ] ); if ( ! p.grupo.parent ) { p.grupo.visible = false; this.mundo.cena.add( p.grupo ); } this.mundo.ambienta?.( p ); this.kit.corpo.ator( p ); silhueta( p ); return p; } )(); }
	/** Troca o corpo de um lutador e devolve o antigo */
	troca( quem, pers ) { const a = quem.pers; if ( a === pers ) return a; if ( this.mundo.troca ) this.mundo.troca( quem, pers ); else { a.grupo.visible = false; pers.grupo.visible = true; pers.grupo.position.copy( quem.pos ); pers.giro = quem.rumo; quem.pers = pers; quem.grupo = pers.grupo; } quem.altura = pers.altura; quem.raio = pers.nome === 'bennet' ? .62 : .36; return a; }

	/** O jogo pergunta antes de dar um golpe comum: algum poder ligado muda ele (mergulho do voo, carro, raio de sol)? */
	golpe( quem, tipo, { nota } = {} ) { for ( let i = this.atos.length - 1; i >= 0; i -- ) { const a = this.atos[ i ]; if ( a.quem === quem && a.vivo && a.aoGolpear ) { const r = a.aoGolpear( tipo, nota ); if ( r ) return r; } } return null; }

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

		const b = batida.anda(), db = Math.min( 1, Math.max( 0, b - ( this.b ?? b ) ) ); this.b = b; const m = this.mundo; this.voz?.atualiza( dt ); this._pressa();
		this.kit.corpo.atualiza( dt ); for ( let i = 0; i < this.atos.length; i ++ ) if ( ! this._anda( this.atos[ i ], dt, db ) ) this.atos.splice( i --, 1 ); this.kit.atualiza( dt, m.camera, m.lutadores ?? [] ); this._guardaPasso(); if ( ! m.demo ) m.telaPresa = this.kit.tela.u.pb.value > .004; // o jogo não mexe na cor enquanto um poder manda nela

	}

	/** Um poder que falhar no meio acaba ali: a luta continua */
	_anda( a, dt, db ) { try { return a.passo( dt, db ); } catch ( e ) { console.error( `poder ${ idDe( a.quem ) } ${ a.i + 1 } parou:`, e ); try { a.acaba(); } catch { a.vivo = false; } this.kit.corpo.solta( a.quem.pers, .2 ); return false; } }

	/** Efeito `rapido`: o passo que o jogo deu neste quadro vale mais. O jogo não precisa saber disso */
	_pressa() {

		for ( const q of this.mundo.lutadores ?? [] ) { const e = q.efeitos?.get?.( 'rapido' ); if ( ! e || e.ate <= batida.b ) { if ( q._passo ) q._passo = null; continue; } const f = ( e.fator ?? e.dados?.fator ?? 1.5 ) - 1, a = q._passo; if ( a ) { const x = q.pos.x - a.x, z = q.pos.z - a.z, l = Math.hypot( x, z ); if ( l > 1e-4 && l < .5 && this.kit.rapidez ) { aqui.set( q.pos.x + x * f, q.pos.y, q.pos.z + z * f ); this.mundo.cidade?.empurra?.( aqui, q.raio ?? .35, q.altura ?? 1.7 ); q.pos.x = aqui.x; q.pos.z = aqui.z; q.grupo?.position.copy( q.pos ); } } else q._passo = new THREE.Vector3(); }

	}
	_guardaPasso() { for ( const q of this.mundo.lutadores ?? [] ) q._passo?.copy( q.pos ); }

	/** Para tudo de alguém (saiu de cena, trocou de personagem) */
	limpa( quem ) { for ( const a of [ ...this.atos ] ) if ( ! quem || a.quem === quem ) a.acaba(); this.atos = this.atos.filter( a => a.vivo ); if ( ! quem ) { this.filtros.clear(); this.parados.clear(); this.kit.limpa(); } if ( quem?.pers ) { this.kit.corpo.esquece( quem.pers ); } this.espera.delete( quem ); }
	esquece( pers ) { this.kit.corpo.esquece( pers ); esqueceSilhueta( pers ); }

	descarta() { this.limpa(); this.voz?.desliga(); this.voz = null; this.tontos?.descarta(); for ( const id in this.fichas ) this.fichas[ id ].descarta?.(); this.kit.descarta(); this.mundo.dano = this.dano0; this.fichas = {}; }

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
