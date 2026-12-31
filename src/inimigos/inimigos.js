// A porta dos inimigos para o jogo: carrega os corpos, faz nascer hater e chefe, dá a vez de atacar e desenha todo mundo.
import * as THREE from 'three/webgpu';
import { CELULAR } from '../elenco/aparelho.js';
import { ritmo } from '../elenco/ritmo.js';
import { Corpos } from './corpos.js';
import { TIPOS, CHEFES, TIPO, tipoDoNivel } from './dados.js';
import { Hater } from './hater.js';
import { Trecos } from './trecos.js';
import { fazChefe, preparaChefe } from './chefes.js';

export { TIPOS, CHEFES };
const R = Math.random;

export class Inimigos {

	/** carrega os corpos; aviso( 0 a 1 ) */
	static async cria( mundo, aviso ) { const e = new Inimigos( mundo ); e.corpos = await Corpos.cria( mundo.cena, { luz: mundo.cidade.luz ?? 4, aviso, ...( CELULAR ? { roupas: TIPOS[ 0 ].corpos } : {} ) } ); e.trecos = new Trecos( mundo ); e.aquece(); return e; }
	constructor( mundo ) { this.mundo = mundo; this.L = []; this.naLuz = null; this.para = mundo.escuta( ( n, d ) => this.sinal( n, d ) ); }
	/** desenha cada roupa uma vez embaixo do chão, para o jogo não engasgar quando o primeiro de cada tipo aparece */
	aquece( roupas = Object.keys( this.corpos.malhas ) ) { this.frio = [ ...( this.frio ?? [] ), ...roupas.map( roupa => { const b = this.corpos.nasce( { roupa } ); b.pos.set( 0, - 40, 0 ); return b; } ) ]; this.quadros = 0; this.corpos.atualiza( 0 ); }
	tem( T ) { return T.corpos.every( c => this.corpos.malhas[ c ] ); }
	/** no celular cada tipo só é baixado quando o nível dele está chegando. Enquanto não chega, aparece um tipo que já está pronto */
	chama( T ) { if ( T.vem || this.tem( T ) ) return; T.vem = Promise.all( T.corpos.map( c => this.corpos.prepara( c ) ) ).then( () => { if ( ! this.morto ) this.aquece( T.corpos ); }, e => { console.warn( 'hater ' + T.id + ' não chegou:', e ); } ).finally( () => { T.vem = null; } ); }

	/** faz nascer um hater do nível pedido. Devolve o lutador, que já entra em mundo.lutadores */
	nasce( nivel, pos, { verificado = false, nick } = {} ) { this.chama( tipoDoNivel( nivel + 5 ) ); return this.cria( tipoDoNivel( nivel ), nivel, pos, { verificado, nick } ); }
	cria( T, nivel, pos, opc = {} ) { if ( typeof T === 'string' ) T = TIPO[ T ]; if ( ! this.tem( T ) ) { this.chama( T ); T = TIPOS.slice( 0, TIPOS.indexOf( T ) ).reverse().find( t => this.tem( t ) ) ?? TIPOS[ 0 ]; } const h = this.entra( new Hater( this.mundo, T, nivel, pos, opc ) ), M = this.mundo; if ( ! opc.copiaDe ) { M.fx.marca( 0, { x: h.pos.x, y: h.pos.y + .04, z: h.pos.z }, [ 0, 1, 0 ], .1, 1.2, .6, h.cor, .2 ); M.fx.pixels( h.pos, 1.7, h.cor, 18 ); } return h; }
	entra( h ) { this.L.push( h ); this.mundo.lutadores.push( h ); return h; }
	/** baixa o que o chefe precisa antes da luta */
	async prepara( id ) { await preparaChefe( this, id ); }
	/** devolve o lutador do chefe. Chame prepara( id ) antes */
	chefe( id, pos ) { const h = fazChefe( this, id, pos ); this.mundo.hud?.chefe( h ); return h; }
	/** quem está de pé, sem contar cópias e contas falsas */
	get vivos() { return this.L.filter( h => h.vivo && ! h.copiaDe ); }

	/** recado de luta do jogador: golpe, pancada, poder, especial… */
	sinal( nome, d ) { const J = this.mundo.jogador; if ( [ 'pancada', 'poder', 'especial' ].includes( nome ) || nome === 'golpe' && d?.tipo !== 'leve' ) this.trecos.revela( J.pos, 3.4 ); for ( const h of [ ...this.L ] ) if ( h.vivo ) { h.X.sinal?.( h, nome, d ); h.sinal?.( nome, d ); } }
	/** a cada batida: quem tem a vez ataca daqui a 2. O mundo diz o compasso e quantos podem ir juntos */
	batida( n ) {

		const M = this.mundo, J = M.jogador, V = M.turno; this.trecos.batida( n ); for ( const h of [ ...this.L ] ) if ( h.vivo && ! h.copiaDe ) { h.X.batida?.( h, n ); h.batida?.( n ); } if ( ! V.livre || ! J.vivo || M.t < J.intocavel - .6 || ( n + 2 ) % V.compasso !== 0 ) return;
		let vagas = V.juntos; const P = this.L.filter( h => h.pronto && ! h.chefe && ! h.copia ).sort( ( a, b ) => ( a.ultimaVez ?? - 99 ) - ( b.ultimaVez ?? - 99 ) || a.distancia( J ) - b.distancia( J ) ); for ( const h of P ) { if ( ! vagas ) break; const D = h.distancia( J ); if ( D > ( h.T.longe ? 13 : h.T.fica > 4.9 ? 9 : 6.5 ) ) continue; h.ultimaVez = n; h.alvo = M.parceiros.length && M.briga.n > 2 && R() < .25 ? M.parceiros[ R() * M.parceiros.length | 0 ] : null; if ( h.alvo && h.distancia( h.alvo ) > 4.5 ) h.alvo = null; h.joga( n + 2 ); vagas --; }

	}
	/** uma vez por quadro. dt em segundos, já com congelada e câmera lenta */
	atualiza( dt ) {

		const bat = this.mundo.bat, L = this.L; for ( const h of [ ...L ] ) h.passo( dt * h.tempo, bat ); for ( let i = L.length - 1; i >= 0; i -- ) if ( L[ i ].sumiu ) this.tira( L[ i ], i ); this.trecos.atualiza( dt ); if ( this.frio && ++ this.quadros > 3 ) { for ( const b of this.frio ) this.corpos.some( b ); this.frio = null; } this.corpos.atualiza( ritmo.golpe );
		if ( this.baguncado && bat > this.baguncado ) this.desembaralha();

	}
	tira( h, i = this.L.indexOf( h ) ) { h.descarta?.(); this.corpos.some( h.bon ); if ( i >= 0 ) this.L.splice( i, 1 ); const k = this.mundo.lutadores.indexOf( h ); if ( k >= 0 ) this.mundo.lutadores.splice( k, 1 ); }
	limpa() { for ( let i = this.L.length - 1; i >= 0; i -- ) { this.L[ i ].vivo = false; this.tira( this.L[ i ], i ); } this.trecos.limpa(); this.desembaralha(); this.mundo.hud?.chefe( null ); }
	descarta() { this.morto = true; this.limpa(); this.para(); this.trecos.descarta(); this.corpos.descarta(); }

	/** o Hacker embaralha a tela: os poderes trocam de lugar e os painéis falham por umas batidas */
	embaralha( batidas ) { const e = this.mundo.hud?.e; if ( ! e?.poderes ) return; this.baguncado = this.mundo.bat + batidas; const P = [ ...e.poderes.children ]; P.forEach( ( x, i ) => { x.style.order = ( i * 3 + 2 ) % P.length; } ); this.falhas?.forEach( a => a.cancel() ); if ( matchMedia( '(prefers-reduced-motion: reduce)' ).matches ) return; const q = k => ( { duration: 420 + k * 90, iterations: Infinity, easing: 'steps(1)' } ); this.falhas = [ e.poderes, e.eu, e.hype ].filter( Boolean ).map( ( x, k ) => x.animate( [ { translate: '0 0', filter: 'none' }, { translate: '7px -3px', filter: 'hue-rotate(90deg)', offset: .2 }, { translate: '-5px 2px', filter: 'none', offset: .35 }, { translate: '0 0', filter: 'none', offset: .5 } ], q( k ) ) ); }
	desembaralha() { if ( ! this.baguncado ) return; this.baguncado = null; for ( const x of this.mundo.hud?.e?.poderes?.children ?? [] ) x.style.order = ''; this.falhas?.forEach( a => a.cancel() ); this.falhas = null; }

}

