// A tela da live: tudo pulsa na batida, some quando não tem luta e nenhum texto cobre o outro.
import * as THREE from 'three/webgpu';
import { ritmo } from '../elenco/ritmo.js';
import { RAIZ } from '../elenco/comum.js';
import { TELA, caixa } from './tela.js';
import { ELENCO } from '../elenco/dados.js';
import { Chat } from '../elenco/chat.js';
import { NOTAS, JANELA, janelaPerfeita, tintaDeLuta } from './contas.js';

const v = new THREE.Vector3(), $ = ( p, s ) => p.querySelector( s ), el = ( tag, cls, pai ) => { const e = document.createElement( tag ); if ( cls ) e.className = cls; pai?.append( e ); return e; }, lim = ( x, a, b ) => Math.min( b, Math.max( a, x ) );
const TECLA = { teclado: [ '1', '2', '3', '4', '5', 'R' ], controle: [ 'RB+A', 'RB+B', 'RB+X', 'RB+Y', 'RB+LB', 'L3+R3' ], toque: [ '', '', '', '', '', '' ] };
const TECLA_AMIGO = { teclado: [ 'Q', 'E' ], controle: [ '←', '→' ], toque: [ '', '' ] };
/** Botões do toque em volta do LEVE, onde o polegar direito descansa: [ ângulo (0 = esquerda, 90 = cima), distância, tamanho ], em pontos de uma tela de 360 de altura */
const ALCANCE = { leve: [ 0, 0, 88 ], pesado: [ - 6, 86, 66 ], esquiva: [ 45, 86, 66 ], defesa: [ 96, 86, 66 ], p1: [ - 8, 160, 64 ], p2: [ 17.5, 160, 64 ], p3: [ 43, 160, 64 ], p4: [ 68.5, 160, 64 ], p5: [ 94, 160, 64 ], pulo: [ 12, 234, 64 ], especial: [ 30, 234, 74 ], parceiro1: [ 52, 234, 64 ], parceiro2: [ 76, 234, 64 ] };
const aoAlcance = ( b, nome ) => { const [ a, r, d ] = ALCANCE[ nome ], t = a * Math.PI / 180; b.style.setProperty( '--x', ( - r * Math.cos( t ) ).toFixed( 1 ) ); b.style.setProperty( '--y', ( - r * Math.sin( t ) ).toFixed( 1 ) ); b.style.setProperty( '--d', d ); return b; };
const NOME_EFEITO = { raiva: 'COM RAIVA', mogado: 'MOGADO', lento: 'LENTO', travado: 'TRAVADO', medo: 'COM MEDO', queimando: 'QUEIMANDO', intoxicado: 'INTOXICADO', cancelado: 'CANCELADO', invencivel: 'INVENCÍVEL' };
const HTML = `
<section class="eu"><img class="foto" alt=""><div class="eu-dados"><p class="eu-nome"><b></b><i class="nivel"></i></p><div class="vida" role="img"><i class="perdeu"></i><i class="cheio"></i><b></b></div><p class="efeitos"></p></div></section>
<section class="live"><b>AO VIVO</b><span class="gente">0</span></section>
<section class="chefao" hidden><p><b></b><i></i></p><div class="vida"><i class="perdeu"></i><i class="cheio"></i></div></section>
<p class="cofre" hidden><b>0</b> moedas</p>
<section class="alto"><canvas class="mapa" width="220" height="220" aria-label="Mapa"></canvas><p class="hora"></p><p class="tarefa"><b></b><span></span></p></section>
<section class="serie" hidden><p class="nota"></p><i class="calor"><i></i></i><p class="golpes"><b></b> <span>golpes</span></p></section>
<ul class="chat" aria-hidden="true"></ul>
<section class="poderes"></section>
<section class="regua" aria-hidden="true"><i class="bom"></i><i class="perf"></i><i class="meio"></i><i class="tic a"></i><i class="tic b"></i><i class="tic c"></i><i class="tic d"></i><b class="julgou"></b></section>
<section class="hype"><p><b>HYPE</b><span>0</span></p><div><i></i></div><em>ESPECIAL</em></section>
<div class="amigos"></div>
<div class="etiquetas"></div><div class="numeros" aria-hidden="true"></div><div class="carimbos" aria-hidden="true"></div>
<div class="grande" aria-live="polite"></div><p class="legenda" aria-live="polite"></p>`;

export class Hud {

	constructor( raiz, toque, mundo ) {

		this.raiz = raiz; this.m = mundo; raiz.innerHTML = HTML; const q = s => $( raiz, s ); this.e = { eu: q( '.eu' ), foto: q( '.foto' ), nome: q( '.eu-nome b' ), nivel: q( '.nivel' ), vida: q( '.eu .vida' ), vidaC: q( '.eu .cheio' ), vidaP: q( '.eu .perdeu' ), vidaN: q( '.eu .vida b' ), efeitos: q( '.efeitos' ), gente: q( '.gente' ), chefao: q( '.chefao' ), serie: q( '.serie' ), nota: q( '.nota' ), calor: q( '.calor i' ), golpes: q( '.golpes' ), golpesN: q( '.golpes b' ), poderes: q( '.poderes' ), regua: q( '.regua' ), julgou: q( '.julgou' ), hype: q( '.hype' ), hypeN: q( '.hype span' ), hypeC: q( '.hype i' ), tarefa: q( '.tarefa' ), mapa: q( '.mapa' ), hora: q( '.hora' ), etiquetas: q( '.etiquetas' ), numeros: q( '.numeros' ), carimbos: q( '.carimbos' ), grande: q( '.grande' ), legenda: q( '.legenda' ), amigos: q( '.amigos' ), cofre: q( '.cofre' ) };
		this.tics = [ ...raiz.querySelectorAll( '.tic' ) ]; this.chat = new Chat( q( '.chat' ) ); this.gente = 1180; this.genteAlvo = 1180; this.ctx = this.e.mapa.getContext( '2d' ); this.quadro = 0; this.vistos = '';
		this.etq = Array.from( { length: 8 }, () => { const d = el( 'div', 'etq', this.e.etiquetas ); d.innerHTML = '<p class="nick"></p><p class="tipoN"></p><div class="vida"><i class="perdeu"></i><i class="cheio"></i></div>'; d.hidden = true; return { d, nick: d.children[ 0 ], tipo: d.children[ 1 ], barra: d.children[ 2 ].children[ 1 ], perdeu: d.children[ 2 ].children[ 0 ], h: null }; } );
		this.nums = Array.from( { length: 16 }, () => el( 'b', 'num', this.e.numeros ) ); this.numI = 0; this.carim = Array.from( { length: 6 }, () => { const b = el( 'b', 'carimbo', this.e.carimbos ); b.textContent = 'BANIDO'; return b; } ); this.carI = 0; this.marcas = Array.from( { length: 5 }, () => el( 'i', 'marca', this.e.regua ) ); this.marI = 0;
		this.toque = toque; toque.innerHTML = '<div class="manche"><i></i></div><button data-acao="pausa" class="bt pausa" type="button" tabindex="-1" aria-label="Pausa"><i></i><i></i></button><div class="acoes"></div>'; this.acoes = $( toque, '.acoes' ); aoAlcance( this.e.hype, 'especial' );
		for ( const x of [ 'leve', 'pesado', 'esquiva', 'defesa', 'pulo' ] ) { const b = aoAlcance( el( 'button', 'bt ' + x, this.acoes ), x ); b.type = 'button'; b.tabIndex = - 1; b.dataset.acao = x; b.textContent = x.toUpperCase(); }

	}

	/** monta o que depende do personagem */
	veste( j, nivel = 1 ) {

		const id = j.pers.nome, D = ELENCO[ id ], E = this.e, R = document.documentElement.style; tintaDeLuta( id, D.tinta ).forEach( ( c, i ) => R.setProperty( '--t' + ( i + 1 ), c ) ); E.foto.src = `${RAIZ}assets/tela/retrato/${id}.webp`; E.nome.textContent = D.nome; E.nivel.textContent = 'Nv. ' + nivel; this.chat.assunto( id ); this.j = j;
		E.poderes.innerHTML = ''; this.slots = D.poderes.map( ( p, i ) => { const b = aoAlcance( el( 'button', 'poder', E.poderes ), 'p' + ( i + 1 ) ), curto = p[ 0 ].replace( /^Sugestão: /, '' ); b.type = 'button'; b.style.setProperty( '--fs', Math.min( 12, 118 / Math.max( ...curto.split( /[ -]/ ).map( x => x.length ) ) ).toFixed( 1 ) ); b.dataset.acao = 'p' + ( i + 1 ); b.innerHTML = `<kbd></kbd><span></span><i class="falta"></i><b></b>`; b.children[ 1 ].textContent = p[ 0 ]; b.tabIndex = - 1; return { b, nome: b.children[ 1 ], todo: p[ 0 ], curto, tecla: b.children[ 0 ], falta: b.children[ 2 ], n: b.children[ 3 ], era: - 1, total: + p[ 1 ] || 8 }; } ); E.hype.querySelector( 'em' ).textContent = D.especial?.[ 0 ] ?? 'ESPECIAL'; this.modo( this.m.entrada.modo ); this.vida(); this.hype(); this.recargas();

	}
	modo( m ) { this.modoAtual = m; this.wEra = null; document.documentElement.dataset.modo = m; this.toque.hidden = m !== 'toque'; const T = TECLA[ m ]; this.slots?.forEach( ( s, i ) => { s.tecla.textContent = T[ i ]; s.nome.textContent = m === 'toque' ? s.curto : s.todo; } ); this.e.hype.querySelector( 'em' ).dataset.tecla = T[ 5 ]; if ( m === 'toque' ) { this.acoes.append( this.e.poderes, this.e.hype, this.e.amigos ); this.e.hype.dataset.acao = 'especial'; } else { this.raiz.append( this.e.poderes, this.e.hype, this.e.amigos ); this.am?.forEach( ( a, i ) => { if ( a ) a.k.textContent = TECLA_AMIGO[ m ]?.[ i ] ?? ''; } ); delete this.e.hype.dataset.acao; } }

	// ───────────── vida, efeitos, hype

	vida() { const j = this.m.jogador, k = lim( j.vida / j.vidaMax, 0, 1 ), E = this.e; E.vidaC.style.scale = k + ' 1'; E.vidaP.style.scale = k + ' 1'; E.vidaN.textContent = Math.ceil( j.vida ); E.eu.classList.toggle( 'mal', k < .28 ); if ( k < ( this.vidaAntes ?? 1 ) ) { E.eu.classList.remove( 'bateu' ); void E.eu.offsetWidth; E.eu.classList.add( 'bateu' ); } this.vidaAntes = k; }
	efeitos() { this.e.efeitos.textContent = [ ...this.m.jogador.efeitos.keys() ].map( k => NOME_EFEITO[ k ] ?? k ).join( ' · ' ); }
	hype() { const h = Math.floor( this.m.jogador.hype ); if ( h === this.hypeEra ) return; this.hypeEra = h; this.e.hypeN.textContent = h; this.e.hypeC.style.scale = h / 100 + ' 1'; this.e.hype.style.setProperty( '--h', h ); this.e.hype.classList.toggle( 'cheia', h >= 100 ); }
	hypeCheio() { this.chat.manda( '+SOLTA O ESPECIAL!!' ); }
	recargas() { const P = this.m.poderes, j = this.m.jogador; if ( ! P || ! this.slots ) return; this.slots.forEach( ( s, i ) => { const r = this.m.poderBloqueado( j, i ) ? - 2 : P.recarga( j, i ); if ( r === s.era ) return; s.era = r; const x = r === - 2; s.b.classList.toggle( 'pronto', r === 0 ); s.n.textContent = x ? 'X' : r > 0 ? r : ''; const q = x ? 1 : lim( r / s.total, 0, 1 ); s.falta.style.scale = `1 ${q}`; s.b.style.setProperty( '--f', q.toFixed( 3 ) ); } ); }
	/** poder ainda carregando: no celular o botão treme, no computador o aviso sai em cima da régua */
	nega( i ) { if ( this.modoAtual !== 'toque' ) { const r = this.m.poderes?.recarga( this.m.jogador, i ); this.dica( r > 0 ? `VOLTA EM ${r}` : 'AINDA NÃO' ); return; } const s = this.slots?.[ i ]; if ( s ) { s.b.classList.remove( 'nao' ); void s.b.offsetWidth; s.b.classList.add( 'nao' ); } }

	// ───────────── ritmo

	julgou( q, ms, texto ) {

		const E = this.e, W = this.meiaRegua ?? 250; const x = lim( ms / ( this.m.spb * 1000 ), - .5, .5 ), m = this.marcas[ this.marI = ( this.marI + 1 ) % 5 ]; m.className = 'marca ' + q; m.style.translate = `calc(${( x * W ).toFixed( 1 )} * var(--u)) 0`; m.getAnimations().forEach( a => a.cancel() ); m.animate( [ { opacity: 1 }, { opacity: .8, offset: .5 }, { opacity: 0 } ], { duration: 900, fill: 'forwards' } );
		E.julgou.textContent = texto ?? ( q === 'perfeito' ? 'PERFEITO' : q === 'bom' ? 'BOM' : ms < 0 ? 'CEDO' : 'TARDE' ); E.julgou.className = 'julgou ' + q; E.julgou.getAnimations().forEach( a => a.cancel() ); E.julgou.animate( [ { scale: 1.35, opacity: 1 }, { scale: 1, opacity: 1, offset: .18 }, { scale: 1, opacity: 1, offset: .7 }, { scale: 1, opacity: 0 } ], { duration: texto ? 1100 : 620, fill: 'forwards' } );

	}
	/** a live caiu: a tela some por n batidas, só a régua fica */
	apagao( n ) { this.apagadoAte = n ? this.m.bat + n : 0; this.raiz.classList.toggle( 'apagado', n > 0 ); }
	dica( t ) { this.julgou( 'fora', 0, t ); }
	batida( n ) {

		const M = this.m; if ( this.apagadoAte && M.bat > this.apagadoAte ) this.apagao( 0 ); this.recargas(); this.amigosBate(); this.chat.batida(); this.genteAlvo += ( 3 + M.nota * 14 ) * ( M.briga.n ? 1 : .3 ) - ( M.nota === 0 ? 1 : 0 ); if ( M.nota > 2 && Math.random() < .06 ) this.chat.manda( [ '+LENDA DEMAIS', '+CLIPA ISSO', '+que combo é esse', '-tá, essa foi boa' ][ Math.random() * 4 | 0 ] );
		const luta = M.briga.n > 0 || M.bat - M.jogador.ultimoAcerto < 6 || M.jogador.vida < M.jogador.vidaMax; if ( luta !== this.luta ) { this.luta = luta; this.raiz.classList.toggle( 'calmo', ! luta ); } this.raiz.style.setProperty( '--n', n % 4 );

	}
	combo( n ) { const E = this.e; if ( n > 1 ) { E.golpesN.textContent = n; E.golpes.classList.remove( 'fora' ); E.golpes.getAnimations().forEach( a => a.cancel() ); E.golpes.animate( [ { scale: 1.22 }, { scale: 1 } ], { duration: 160 } ); } else E.golpes.classList.add( 'fora' ); }
	nota( n, subiu ) { const E = this.e; E.serie.hidden = false; E.serie.dataset.n = n; E.nota.textContent = NOTAS[ n ].nome; E.nota.getAnimations().forEach( a => a.cancel() ); E.nota.animate( subiu ? [ { scale: 1.7, rotate: '-6deg' }, { scale: 1, rotate: '0deg' } ] : [ { translate: '0 -20%' }, { translate: '0 0' } ], { duration: 260, easing: 'cubic-bezier(.2,.9,.2,1)' } ); if ( n === 4 && subiu ) this.chat.manda( '+LENDAAAA' ); }

	// ───────────── no mundo

	tela( p, s ) { v.copy( p ).project( this.m.camera ); s.x = ( v.x * .5 + .5 ) * this.w; s.y = ( .5 - v.y * .5 ) * this.h; s.z = v.z; return s; }
	numero( em, d, tipo ) { const n = this.nums[ this.numI = ( this.numI + 1 ) % 16 ], s = this._s ??= {}; em.osso( 'head', v ); v.x += ( Math.random() - .5 ) * .6; v.y += .25 + Math.random() * .25; this.tela( v.clone(), s ); if ( s.z > 1 ) return; n.textContent = d; n.className = 'num ' + tipo; n.style.left = lim( s.x, 40, this.w - 40 ) + 'px'; n.style.top = lim( s.y, 50, this.h - 60 ) + 'px'; n.getAnimations().forEach( a => a.cancel() ); const dx = ( Math.random() - .5 ) * 60; n.animate( [ { opacity: 1, transform: 'translate(-50%,-50%) scale(1.7)' }, { opacity: 1, transform: `translate(calc(-50% + ${dx * .4}px),-90%) scale(1)`, offset: .2 }, { opacity: 1, transform: `translate(calc(-50% + ${dx * .8}px),-150%) scale(1)`, offset: .65 }, { opacity: 0, transform: `translate(calc(-50% + ${dx}px),-190%) scale(.9)` } ], { duration: 760, fill: 'forwards', easing: 'cubic-bezier(.2,.8,.4,1)' } ); }
	carimbo( p ) { const b = this.carim[ this.carI = ( this.carI + 1 ) % 6 ], s = this._s ??= {}; this.tela( p, s ); if ( s.z > 1 ) return; b.style.left = lim( s.x, 90, this.w - 90 ) + 'px'; b.style.top = lim( s.y, 60, this.h - 70 ) + 'px'; const r = - 14 + Math.random() * 10; b.getAnimations().forEach( a => a.cancel() ); b.animate( [ { opacity: 0, transform: `translate(-50%,-50%) rotate(${r - 8}deg) scale(2.4)` }, { opacity: 1, transform: `translate(-50%,-50%) rotate(${r}deg) scale(.94)`, offset: .10 }, { opacity: 1, transform: `translate(-50%,-50%) rotate(${r}deg) scale(1)`, offset: .16 }, { opacity: 1, transform: `translate(-50%,-50%) rotate(${r}deg) scale(1)`, offset: .75 }, { opacity: 0, transform: `translate(-50%,-50%) rotate(${r}deg) scale(1)` } ], { duration: 1000, fill: 'forwards' } ); this.m.som( 'carimbo', { volume: .7 } ); }
	soltou( h ) { for ( const e of this.etq ) if ( e.h === h ) { e.h = null; e.d.hidden = true; } }

	/** ali já tem texto ou botão? */
	tapado( x, y, w, h ) {

		const U = this.u; if ( this.modoAtual !== 'toque' ) return x < 640 * U && y < 210 * U || x > this.w - 330 * U && y < 390 * U; const k = U / .5625; if ( x - w / 2 < 236 * k && y < 172 * k || Math.abs( x - this.w / 2 ) < 122 * k + w / 2 && y < 46 * k ) return true;
		const C = this.discos ??= [ ...this.toque.querySelectorAll( '[data-acao]' ) ].map( b => { const r = caixa( b.getBoundingClientRect() ); return [ r.left + r.width / 2, r.top + r.height / 2, r.width / 2 ]; } ); for ( const [ a, b, r ] of C ) { const dx = Math.max( 0, Math.abs( a - x ) - w / 2 ), dy = Math.max( 0, y - b, b - y - h ); if ( dx * dx + dy * dy < r * r ) return true; } return false;

	}
	etiquetas() {

		const M = this.m, L = this._L ??= [], s = this._e ??= {}, alvo = M.jogador.trava ?? M.jogador.alvo; L.length = 0; for ( const h of M.haters ) if ( h.vivo && ! h.sumido && h.estado !== 'chega' && ! h.chefe ) { const d = h.distancia( M.jogador ); if ( d < 9 ) { h._q = ( h === alvo ? - 5 : 0 ) + d + ( h.marcado > M.bat ? - 2 : 0 ); L.push( h ); } } L.sort( ( a, b ) => a._q - b._q ); const U = this.u, aceitos = this._r ??= []; aceitos.length = 0; const usa = new Set();
		for ( let i = 0; i < L.length && aceitos.length < this.etq.length; i ++ ) {

			const h = L[ i ]; v.set( h.pos.x, h.pos.y + h.altura + .24, h.pos.z ); this.tela( v.clone(), s ); if ( s.z > 1 ) continue; const cheia = h === alvo || aceitos.length === 0, wd = ( cheia ? 250 : 96 ) * U, ht = ( cheia ? 78 : 20 ) * U, x = s.x, y = s.y - ht; if ( x < wd / 2 || x > this.w - wd / 2 || y < 100 * U || y > this.h * .8 || aceitos.some( r => Math.abs( r.x - x ) < ( r.w + wd ) / 2 + 6 * U && y < r.y + r.h && r.y < y + ht ) || this.tapado( x, y, wd, ht ) || this.m.t < this.grandeAte && Math.abs( x - this.w / 2 ) < this.grandeL && y > this.h * .20 && y < this.h * .48 ) continue; aceitos.push( { x, y, w: wd, h: ht } );
			let e = this.etq.find( e => e.h === h ) ?? this.etq.find( e => ! e.h || ! e.h.vivo || ! usa.has( e ) && ! L.includes( e.h ) ) ?? this.etq.find( e => ! usa.has( e ) ); if ( ! e ) break; usa.add( e ); if ( e.h !== h ) { e.h = h; e.nick.textContent = h.nick; e.tipo.textContent = h.nome + ' Nv. ' + h.nivel; e.d.classList.toggle( 'selo', h.verificado ); e.k = - 1; const c = h.cor; e.d.style.setProperty( '--c', `rgb(${c.map( x => Math.min( 255, 60 + x * 200 | 0 ) ).join( ' ' )})` ); }
			if ( e.cheia !== cheia ) { e.cheia = cheia; e.d.classList.toggle( 'curta', ! cheia ); } const k = Math.round( lim( h.vida / h.vidaMax, 0, 1 ) * 100 ); if ( k !== e.k ) { e.k = k; e.barra.style.scale = e.perdeu.style.scale = k / 100 + ' 1'; } e.d.style.transform = `translate(${x.toFixed( 1 )}px,${( y + ht ).toFixed( 1 )}px) translate(-50%,-100%)`; if ( e.d.hidden ) e.d.hidden = false;

		}
		for ( const e of this.etq ) if ( ! usa.has( e ) && ! e.d.hidden ) { e.d.hidden = true; e.h = null; }

	}

	// ───────────── recados

	grande( t, sub = '', dur = 1.6, cls = '' ) { this.grandeAte = this.m.t + dur * .95; if ( this.modoAtual === 'toque' ) this.toque.classList.toggle( 'falando', this.falando = true ); const g = this.e.grande; g.className = 'grande ' + cls; g.innerHTML = ''; const b = el( 'b', '', g ); b.textContent = t; if ( sub ) el( 'span', '', g ).textContent = sub; this.grandeL = Math.max( b.scrollWidth, 10 ) / 2 + 160 * this.u; { const r = document.createRange(); r.selectNodeContents( g ); this.grandeL = caixa( r.getBoundingClientRect() ).width / 2 + 130 * this.u; } g.getAnimations( { subtree: true } ).forEach( a => a.cancel() ); g.animate( [ { opacity: 0, transform: 'translate(-50%,-50%) scale(1.5)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: .10 }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: .86 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1)' } ], { duration: dur * 1000, fill: 'forwards', easing: 'cubic-bezier(.2,.8,.2,1)' } ); }
	legenda( t, quem ) { const l = this.e.legenda; l.innerHTML = ''; if ( ! t ) return; if ( this.semLegenda ) return; if ( quem ) { el( 'b', '', l ).textContent = quem + ': '; } l.append( t ); clearTimeout( this.legT ); this.legT = setTimeout( () => { l.innerHTML = ''; }, 1800 + t.length * 55 ); }
	/** retratos dos parceiros com a tecla e a recarga da chamada */
	amigos( turma ) {

		this.turma = turma; const E = this.e.amigos; turma.L.forEach( ( p, i ) => { if ( ! p ) return; let a = this.am?.[ i ]; if ( ! a ) { const d = el( 'button', 'amigo', E ); d.type = 'button'; d.tabIndex = - 1; aoAlcance( d, d.dataset.acao = 'parceiro' + ( i + 1 ) ); d.style.order = i; d.innerHTML = '<span class="fotoA"><img alt=""><i class="falta"></i><b></b></span><kbd></kbd>'; a = ( this.am ??= [] )[ i ] = { d, img: d.querySelector( 'img' ), falta: d.querySelector( '.falta' ), n: d.querySelector( 'b' ), k: d.querySelector( 'kbd' ), era: - 1 }; } a.img.src = `${RAIZ}assets/tela/retrato/${p.pers.nome}.webp`; a.d.setAttribute( 'aria-label', 'Chamar ' + ELENCO[ p.pers.nome ].nome ); a.d.style.setProperty( '--c', ELENCO[ p.pers.nome ].tinta[ 0 ] ); a.k.textContent = TECLA_AMIGO[ this.modoAtual ]?.[ i ] ?? ''; } ); this.discos = null; this.amigosBate();

	}
	amigosBate() { const t = this.turma; if ( ! t ) return; this.am.forEach( ( a, i ) => { const p = t.L[ i ], r = ! p ? 0 : p.vivo ? t.recarga( i ) : - 1; if ( r === a.era ) return; if ( r === 0 && a.era > 0 ) this.m.som( 'tique', { volume: .6, tom: 4 } ); a.era = r; a.d.classList.toggle( 'pronto', r === 0 ); a.d.classList.toggle( 'caido', r < 0 ); a.n.textContent = r < 0 ? 'CAIU' : r || ''; const q = r < 0 ? 1 : lim( r / 16, 0, 1 ); a.falta.style.scale = `1 ${q}`; a.d.style.setProperty( '--f', q.toFixed( 3 ) ); } ); }
	amigoNao( i ) { const a = this.am?.[ i ]; if ( a ) { a.d.classList.remove( 'nao' ); void a.d.offsetWidth; a.d.classList.add( 'nao' ); } }
	moedas( n ) { const c = this.e.cofre; c.hidden = false; c.firstChild.textContent = n; c.getAnimations().forEach( a => a.cancel() ); c.animate( [ { scale: 1.2 }, { scale: 1 } ], 140 ); }
	tarefa( t, conta = '' ) { const e = this.e.tarefa; e.children[ 0 ].textContent = t; e.children[ 1 ].textContent = conta; }
	chefe( h ) { const c = this.e.chefao; this.boss = h; c.hidden = ! h; if ( h ) { $( c, 'b' ).textContent = h.nome; $( c, 'p i' ).textContent = 'Nv. ' + h.nivel; this.bossK = - 1; } }

	mapa() {

		const M = this.m, c = this.ctx, W = 220, J = M.jogador, mp = M.cidade.mapa, esc = 220 / 64; c.setTransform( 1, 0, 0, 1, 0, 0 ); c.fillStyle = '#17171b'; c.fillRect( 0, 0, W, W ); if ( ! mp ) return; c.setTransform( esc, 0, 0, esc, W / 2 - J.pos.x * esc, W / 2 - J.pos.z * esc ); const perto = p => Math.abs( p[ 0 ] - J.pos.x ) < 60 && Math.abs( p[ 1 ] - J.pos.z ) < 60;
		c.strokeStyle = '#4a4a52'; c.lineCap = 'round'; for ( const r of mp.ruas ) if ( r.pontos.some( perto ) || r.pontos.length < 4 ) { c.lineWidth = r.largura; c.beginPath(); r.pontos.forEach( ( p, i ) => i ? c.lineTo( p[ 0 ], p[ 1 ] ) : c.moveTo( p[ 0 ], p[ 1 ] ) ); c.stroke(); } c.fillStyle = '#2b2b32'; for ( const p of mp.predios ) if ( p.some( perto ) ) { c.beginPath(); p.forEach( ( q, i ) => i ? c.lineTo( q[ 0 ], q[ 1 ] ) : c.moveTo( q[ 0 ], q[ 1 ] ) ); c.fill(); }
		c.fillStyle = '#ff3a26'; for ( const h of M.haters ) if ( h.vivo && ! h.copiaDe && ! h.sumido ) { c.beginPath(); c.arc( h.pos.x, h.pos.z, h.chefe ? 2 : 1.1, 0, 7 ); c.fill(); } if ( this.meta ) { c.fillStyle = '#fff'; const dx = lim( this.meta.x - J.pos.x, - 29, 29 ), dz = lim( this.meta.z - J.pos.z, - 29, 29 ); c.beginPath(); c.arc( J.pos.x + dx, J.pos.z + dz, 1.8 + ritmo.golpe * 1.2, 0, 7 ); c.fill(); }
		c.translate( J.pos.x, J.pos.z ); c.rotate( - J.rumo ); c.fillStyle = getComputedStyle( document.documentElement ).getPropertyValue( '--t1' ) || '#ffe500'; c.beginPath(); c.moveTo( 0, 2.9 ); c.lineTo( 1.9, - 2 ); c.lineTo( 0, - 1 ); c.lineTo( - 1.9, - 2 ); c.fill();

	}

	/** uma vez por quadro */
	atualiza( dt ) {

		if ( this.wEra !== TELA.w + ',' + TELA.h || ! this.u ) { this.wEra = TELA.w + ',' + TELA.h; this.w = TELA.w; this.h = TELA.h; this.u = parseFloat( getComputedStyle( this.raiz ).getPropertyValue( '--px' ) ) || Math.max( TELA.h / 1080, .5 ); const t = el( 'i', '', this.raiz ); t.style.cssText = 'position:absolute;width:calc(100 * var(--u));visibility:hidden'; this.u = t.offsetWidth / 100 || this.u; t.remove(); this.meiaRegua = this.e.regua.offsetWidth / 2 / this.u; this.jpEra = null; this.discos = null; }
		const f = ritmo.fase, W = this.meiaRegua * this.u, a = 1 - f, T = this.tics; T[ 0 ].style.transform = `translateX(${- a * W}px)`; T[ 1 ].style.transform = `translateX(${a * W}px)`; const op = Math.min( 1, f * 3 ); if ( f < .06 !== this.pisca ) { this.pisca = f < .06; this.e.regua.classList.toggle( 'bate', this.pisca ); }
		T[ 2 ].style.transform = `translateX(${- ( f < .24 ? f : 0 ) * W}px)`; T[ 3 ].style.opacity = 0; T[ 2 ].style.opacity = 0; T[ 0 ].style.opacity = T[ 1 ].style.opacity = op;
		const gp = ritmo.golpe.toFixed( 2 ); this.raiz.style.setProperty( '--g', gp ); if ( this.modoAtual === 'toque' ) this.toque.style.setProperty( '--g', gp ); this.etiquetas(); this.gente += ( this.genteAlvo - this.gente ) * Math.min( 1, dt * 2 ); const g = Math.round( this.gente ); if ( g !== this.genteEra ) { this.genteEra = g; this.e.gente.textContent = g.toLocaleString( 'pt-BR' ); } const c = Math.round( this.m.calor ); if ( c !== this.calorEra ) { this.calorEra = c; this.e.calor.style.scale = c / 100 + ' 1'; }
		if ( this.boss ) { const h = this.boss, k = Math.round( lim( h.vida / h.vidaMax, 0, 1 ) * 400 ); if ( k !== this.bossK ) { this.bossK = k; for ( const i of this.e.chefao.querySelectorAll( '.vida i' ) ) i.style.scale = k / 400 + ' 1'; } }
		if ( this.falando && this.m.t > this.grandeAte ) this.toque.classList.toggle( 'falando', this.falando = false ); if ( ( this.quadro ++ ) % 6 === 0 ) this.mapa(); const jp = janelaPerfeita( this.m.jogador.status ) / 1000 / this.m.spb, jb = JANELA.bom / 1000 / this.m.spb; if ( this.jpEra !== jp ) { this.jpEra = jp; this.e.regua.style.setProperty( '--perf', ( jp * this.meiaRegua ).toFixed( 1 ) ); this.e.regua.style.setProperty( '--bom', ( jb * this.meiaRegua ).toFixed( 1 ) ); }

	}

}
