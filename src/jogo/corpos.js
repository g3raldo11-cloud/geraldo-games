// Traz um corpo pronto para lutar: o arquivo cheio no computador, o leve no celular e nos parceiros.
import { Personagem } from '../elenco/personagem.js';
import { ELENCO } from '../elenco/dados.js';
import { RAIZ } from '../elenco/comum.js';
import { golpes } from './golpes.js';
import { LADO, encolheImagem } from '../elenco/aparelho.js';

export async function traz( id, { leve = false, aviso } = {} ) {

	let pers = null; if ( leve ) try { const r = await fetch( `${RAIZ}assets/jogo/leves/${id}.glb` ); if ( r.ok && ! /html/.test( r.headers.get( 'content-type' ) ?? '' ) ) { pers = await Personagem.deArquivo( id, ELENCO[ id ], await r.arrayBuffer() ); aviso?.( 1 ); } } catch ( e ) { console.warn( 'corpo leve não abriu:', id, e ); }
	pers ??= await Personagem.carrega( id, ELENCO[ id ], aviso ); pers.leve = leve; if ( LADO < 4096 ) await Promise.all( [ ...new Set( [ ...pers.texturas ].map( t => t.source ) ) ].map( async s => { s.data = await encolheImagem( s.data ); s.needsUpdate = true; } ) ); await golpes.prepara( pers ); return pers;

}
