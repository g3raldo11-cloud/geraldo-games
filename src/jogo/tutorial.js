// O tutorial: aparece depois de escolher o personagem e ensina um botão de cada vez. A tecla desenhada afunda na batida, que é a hora de apertar.
import { ELENCO } from '../elenco/dados.js';
import { progresso } from './progresso.js';

const RATO = lado => `<svg class="rato" viewBox="0 0 44 62" aria-hidden="true"><rect x="3" y="3" width="38" height="56" rx="19" class="casca"/><path class="bt" d="${lado === 'esq' ? 'M21 5v22H5v-5A17 17 0 0 1 21 5z' : lado === 'dir' ? 'M23 5v22h16v-5A17 17 0 0 0 23 5z' : 'M18 13h8v14h-8z'}"/>${lado === 'anda' ? '<path class="seta" d="M-9 31l9-7v14zM53 31l-9-7v14z"/>' : ''}</svg>`;
const K = ( ...t ) => t.map( x => `<kbd>${x}</kbd>` ).join( '' );

/** t: título. diz: a explicação, por jeito de jogar. mostra: a tecla desenhada. botao: o que pulsa na tela do celular. conta: o que vale para passar. vivos: haters na rua. ataca: eles batem */
const PASSOS = [
	{ id: 'andar', t: 'Ande por aí', diz: { teclado: 'Também dá para andar com as setas.', controle: 'Use o analógico da esquerda.', toque: 'Arraste o polegar no lado esquerdo da tela.' }, mostra: { teclado: `<span class="cruz">${K( 'W', 'A', 'S', 'D' )}</span>`, controle: K( 'L' ) }, botao: 'manche', meta: 4 },
	{ id: 'olhar', t: 'Olhe em volta', diz: { teclado: 'Mexa o mouse para girar a câmera.', controle: 'Use o analógico da direita.', toque: 'Arraste o dedo no lado direito da tela.' }, mostra: { teclado: RATO( 'anda' ), controle: K( 'R' ) }, meta: 4 },
	{ id: 'leve', t: 'Bata no ritmo', diz: { teclado: 'Clique toda vez que o anel fechar no chão.', controle: 'Aperte toda vez que o anel fechar no chão.', toque: 'Toque em LEVE toda vez que o anel fechar no chão.' }, mostra: { teclado: RATO( 'esq' ), controle: K( 'X' ) }, botao: 'leve', conta: [ 'noTempo' ], meta: 4, vivos: 1, pulsa: true },
	{ id: 'pesado', t: 'Golpe pesado', diz: { teclado: 'Botão direito. Leva 2 batidas e derruba.', controle: 'Leva 2 batidas e derruba.', toque: 'Toque em PESADO. Leva 2 batidas e derruba.' }, mostra: { teclado: RATO( 'dir' ), controle: K( 'Y' ) }, botao: 'pesado', conta: [ 'pesado' ], meta: 2, vivos: 1, pulsa: true },
	{ id: 'defesa', t: 'Defenda', diz: { teclado: 'Quando ele brilhar vermelho e apitar, aperte na batida seguinte.', toque: 'Quando ele brilhar vermelho e apitar, toque em DEFESA na batida seguinte.' }, mostra: { teclado: K( 'F' ), controle: K( 'LB' ) }, botao: 'defesa', conta: [ 'defesaPerfeita', 'defesaSolta' ], meta: 2, vivos: 1, ataca: true, pulsa: true },
	{ id: 'esquiva', t: 'Esquive', diz: { teclado: 'Mesmo aviso. No instante do golpe, o mundo fica lento.', toque: 'Mesmo aviso, agora em ESQUIVA. No instante do golpe, o mundo fica lento.' }, mostra: { teclado: K( 'Shift' ), controle: K( 'B' ) }, botao: 'esquiva', conta: [ 'esquivaPerfeita', 'esquivaSolta' ], meta: 2, vivos: 1, ataca: true, pulsa: true },
	{ id: 'poderes', t: 'Seus poderes', diz: { teclado: 'Cada número solta um. Use 2 deles.', controle: 'Segure RB e aperte A, B, X, Y ou LB. Use 2.', toque: 'Os 5 ficam em cima dos botões. Use 2.' }, lista: true, botao: 'poderes', conta: [ 'poder' ], meta: 2, vivos: 3 },
	{ id: 'especial', t: 'Solte o especial', diz: { teclado: 'O HYPE encheu. É a hora do golpe mais forte.', toque: 'O HYPE encheu. Toque na barra dele.' }, mostra: { teclado: K( 'R' ), controle: K( 'L3', 'R3' ) }, botao: 'especial', conta: [ 'especial' ], meta: 1, vivos: 4, hype: 100 }
];
const TECLA_PODER = { teclado: [ '1', '2', '3', '4', '5' ], controle: [ 'RB+A', 'RB+B', 'RB+X', 'RB+Y', 'RB+LB' ] };

export class Tutorial {

	/** so: lista dos passos que interessam (quem já jogou com outro personagem só vê os poderes do novo) */
	constructor( mundo, { fim, so } = {} ) { this.m = mundo; this.aoFim = fim; this.L = so ? PASSOS.filter( p => so.includes( p.id ) ) : PASSOS; this.i = - 1; this.conta = 0; this.espera = 0; this.anda = 0; this.acabou = false; this.apertos = { perfeito: 0, bom: 0, fora: 0 }; this.quedas = 0; }

	comeca() {

		const M = this.m; this.casa = M.casa( 'monumento' ); M.vai( this.casa ); M.turno.livre = false; const D = ELENCO[ M.jogador.pers.nome ]; M.hud.chat.manda( '+ensina aí' ); M.hud.tarefa( 'Tutorial' ); this.nome = D.nome; this.poderes = D.poderes.map( p => p[ 0 ] );
		const e = this.e = document.createElement( 'section' ); e.className = 'aula'; e.setAttribute( 'aria-live', 'polite' ); e.innerHTML = '<div class="aula-tecla"></div><div class="aula-diz"><h2></h2><p></p><ol></ol></div><div class="aula-conta" aria-hidden="true"></div><p class="aula-pula"></p>'; M.hud.raiz.append( e );
		const b = this.b = document.createElement( 'button' ); b.type = 'button'; b.className = 'bt pula'; b.dataset.acao = 'pula'; b.textContent = 'Pular tutorial'; M.hud.toque.append( b ); this.espera = 1;

	}
	modo() { return this.m.entrada.modo; }
	texto( d ) { return d?.[ this.modo() ] ?? d?.teclado ?? ''; }

	/** escreve o passo no cartaz e acende o botão certo */
	mostra() {

		const P = this.P, e = this.e, m = this.modo(); this.escrito = m; if ( ! P ) return; const q = s => e.querySelector( s ); e.dataset.passo = P.id; e.classList.toggle( 'pulsa', !! P.pulsa ); q( 'h2' ).textContent = P.id === 'poderes' ? 'Poderes: ' + this.nome : P.t; q( 'p' ).textContent = this.texto( P.diz );
		const t = q( '.aula-tecla' ); t.innerHTML = m === 'toque' ? '' : P.mostra?.[ m ] ?? P.mostra?.teclado ?? ''; t.hidden = ! t.innerHTML; const ol = q( 'ol' ); ol.innerHTML = ''; ol.hidden = ! P.lista || m === 'toque';
		if ( ! ol.hidden ) this.poderes.forEach( ( n, i ) => { const li = document.createElement( 'li' ), k = document.createElement( 'kbd' ); k.textContent = TECLA_PODER[ m ][ i ]; li.append( k, n ); ol.append( li ); } );
		q( '.aula-pula' ).innerHTML = m === 'toque' ? '' : `<kbd>${m === 'controle' ? '↑' : 'Enter'}</kbd> pula o tutorial`; this.b.hidden = m !== 'toque'; q( '.aula-conta' ).innerHTML = '<i></i>'.repeat( P.meta ); this.pinta(); this.acende( P.botao );

	}
	pinta() { [ ...this.e.querySelectorAll( '.aula-conta i' ) ].forEach( ( x, i ) => x.classList.toggle( 'foi', i < this.conta ) ); this.m.hud.tarefa( 'Tutorial', `${this.i + 1}/${this.L.length}` ); }
	acende( qual ) { document.querySelectorAll( '.ensina' ).forEach( x => x.classList.remove( 'ensina' ) ); if ( ! qual ) return; const t = this.m.hud.toque; ( qual === 'manche' ? t.querySelector( '.manche' ) : qual === 'poderes' ? t.querySelector( '.poderes' ) : t.querySelector( `[data-acao="${qual}"]` ) )?.classList.add( 'ensina' ); }

	proximo() {

		const M = this.m, P = this.P = this.L[ ++ this.i ]; this.conta = 0; this.anda = 0; this.antes = null; if ( ! P ) { this.termina(); return; }
		M.turno.livre = !! P.ataca; M.turno.compasso = 4; M.turno.juntos = 1; M.turno.firme = M.turno.aula = !! P.ataca; if ( P.hype ) M.hype( M.jogador, P.hype - M.jogador.hype ); this.mostra(); this.e.getAnimations().forEach( a => a.cancel() ); this.e.animate( [ { translate: '0 -30%', opacity: 0 }, { translate: '0 0', opacity: 1 } ], { duration: 220, easing: 'cubic-bezier(.2,.9,.2,1)' } ); this.chama();

	}
	/** quem apanha na aula aguenta muito e chega aos poucos */
	chama() {

		const M = this.m, falta = ( this.P?.vivos ?? 0 ) - M.inimigos.vivos.length; for ( let k = 0; k < falta; k ++ ) M.emBatidas( .5 + k * .5, () => { if ( this.acabou || M.roteiro !== this ) return; const h = M.inimigos.nasce( 1, M.ponto( 5 ) ); if ( h && this.P?.vivos === 1 ) { h.vidaMax *= 8; h.vida = h.vidaMax; } } );

	}
	soma( n = 1 ) {

		const P = this.P; if ( ! P || this.espera > 0 || this.conta >= P.meta ) return; this.conta = Math.min( P.meta, this.conta + n ); this.pinta(); const M = this.m; M.som( 'tique', { volume: .8, tom: this.conta * 2 } );
		if ( this.conta >= P.meta ) { this.espera = 2; M.turno.livre = false; M.som( 'sobe', { volume: .8, tom: 2 } ); this.e.classList.add( 'feito' ); M.hud.chat.manda( [ '+boaaa', '+pegou rápido', '+isso aí', '+já tá sabendo' ][ this.i % 4 ] ); }

	}

	// ───────────── o que o jogo conta para o roteiro

	sinal( nome, g ) { const c = this.P?.conta; if ( ! c ) return; if ( nome === 'golpe' ) { if ( g.q !== 'fora' && c.includes( 'noTempo' ) ) this.soma(); if ( g.tipo === 'pesado' && c.includes( 'pesado' ) ) this.soma(); return; } if ( c.includes( nome ) ) this.soma(); }
	banido() {}
	caiu() { this.quedas ++; this.m.turno.livre = false; }
	voltou() { this.m.turno.livre = !! this.P?.ataca; }

	batida() {

		const M = this.m, J = M.jogador, c = M.camera3; if ( this.acabou || ! J.vivo ) return; if ( this.escrito && this.escrito !== this.modo() ) this.mostra();
		if ( J.vida < J.vidaMax * .5 ) { J.vida = J.vidaMax; M.hud.vida(); } // na aula ninguém cai
		if ( this.espera > 0 ) { if ( -- this.espera === 0 ) { this.e.classList.remove( 'feito' ); this.proximo(); } return; } const P = this.P; if ( ! P ) return;
		if ( P.id === 'andar' || P.id === 'olhar' ) { const a = this.antes; if ( a ) { this.anda += P.id === 'andar' ? Math.min( 5, Math.hypot( J.pos.x - a.x, J.pos.z - a.z ) ) / 2.2 : c.parada < .6 ? Math.abs( c.giro - a.g ) / .7 : 0; const n = Math.min( P.meta, Math.floor( this.anda ) ); if ( n > this.conta ) this.soma( n - this.conta ); } this.antes = { x: J.pos.x, z: J.pos.z, g: c.giro }; }
		if ( P.hype && J.hype < P.hype && this.conta < P.meta ) M.hype( J, P.hype - J.hype ); if ( P.vivos ) this.chama();

	}

	// ───────────── fim

	pula() { if ( ! this.acabou ) this.termina( true ); }
	termina( pulou = false ) {

		if ( this.acabou ) return; this.acabou = true; const M = this.m, d = progresso.d; M.turno.livre = true; M.turno.firme = M.turno.aula = false; this.acende(); this.b.remove(); ( d.aulas ??= {} )[ M.jogador.pers.nome ] = 1; progresso.salva(); const e = this.e; this.e.animate( [ { opacity: 1 }, { opacity: 0, translate: '0 -30%' } ], { duration: 200, fill: 'forwards' } ).onfinish = () => e.remove(); setTimeout( () => e.remove(), 400 );
		M.inimigos.limpa(); if ( pulou ) { this.aoFim?.(); return; } M.hud.grande( 'AGORA É PRA VALER', '', 2, 'tinta' ); M.hud.chat.manda( '+BORAAA' ); M.emBatidas( 4, () => { if ( M.roteiro === this ) this.aoFim?.(); } );

	}
	/** saiu no meio (trocou de roteiro) */
	descarta() { this.acabou = true; this.acende(); this.b?.remove(); this.e?.remove(); this.m.turno.firme = this.m.turno.aula = false; }

}
