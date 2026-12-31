// Pausa ("JÁ VOLTO"), evolução, Lojinha da Live, figurinhas, parceiros, opções e o resultado da missão.
import { ELENCO } from '../elenco/dados.js';
import { RAIZ } from '../elenco/comum.js';
import { GRAFICOS } from '../elenco/aparelho.js';
import { progresso } from './progresso.js';
import { TETO, ARMA } from './contas.js';
import { DUPLAS } from './parceiros.js';
import { FIGURINHAS, ESPACOS, PRECO_ARMA, PRECO_PODER } from './figurinhas.js';
import { LISTA, muda, calibra } from './opcoes.js';

let J = null; /** guarda o jogo para as telas que abrem depois dele */ export const liga = j => { J = j; };
const el = ( tag, cls, pai, texto ) => { const e = document.createElement( tag ); if ( cls ) e.className = cls; if ( texto !== undefined ) e.textContent = texto; pai?.append( e ); return e; };
const faz = cls => { const d = el( 'div', 'painel ' + cls, document.body ); d.setAttribute( 'role', 'dialog' ); return d; };
const bt = ( pai, t, f, cls = 'op' ) => { const b = el( 'button', cls, pai, t ); b.type = 'button'; b.onclick = f; return b; };
const troca = ( pai, id ) => { const a = el( 'a', 'op', pai, 'Trocar de personagem' ); a.href = `./index.html?graficos=${GRAFICOS}#${id}`; };
const reais = n => n.toLocaleString( 'pt-BR' ), som = ( n, t = 0 ) => J?.mundo.som( n, { volume: .7, tom: t } );
const cofre = pai => { const p = el( 'p', 'bolso', pai ); const m = () => { p.textContent = reais( progresso.d.moedas ) + ' moedas'; }; m(); return m; };

// ───────────── folhas

const STATUS = [ [ 'Vida', '+20 de vida' ], [ 'Força', '+5% de dano' ], [ 'Defesa', '2% menos dano recebido' ], [ 'Velocidade', 'corre 2% mais e recarrega 1% mais rápido' ], [ 'Ritmo', '+1 ms na janela do PERFEITO' ], [ 'Hype', 'a barra enche 4% mais rápido' ] ];
const FOLHAS = {

	mapa( f ) {

		const M = J.mundo, c = el( 'canvas', 'mapao', f ), W = c.width = 1000, H = c.height = 680, x = c.getContext( '2d' ), p = M.jogador.pos, mp = M.cidade.mapa, e = W / 420; c.setAttribute( 'aria-label', 'Mapa de Perdizes em volta de você' ); x.fillStyle = '#141417'; x.fillRect( 0, 0, W, H ); if ( ! mp ) return;
		const X = a => W / 2 + ( a - p.x ) * e, Y = a => H / 2 + ( a - p.z ) * e, tinta = getComputedStyle( document.documentElement ).getPropertyValue( '--t1' ); x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#46464f'; for ( const r of mp.ruas ) { x.lineWidth = Math.max( 3, r.largura * e ); x.beginPath(); r.pontos.forEach( ( q, i ) => x[ i ? 'lineTo' : 'moveTo' ]( X( q[ 0 ] ), Y( q[ 1 ] ) ) ); x.stroke(); } x.fillStyle = '#26262c'; for ( const q of mp.predios ) { x.beginPath(); q.forEach( ( b, i ) => x[ i ? 'lineTo' : 'moveTo' ]( X( b[ 0 ] ), Y( b[ 1 ] ) ) ); x.fill(); }
		x.font = '800 24px "Archivo Variable", Arial'; x.textAlign = 'center'; const ja = []; for ( const l of Object.values( M.cidade.lugares ) ) { const a = X( l.pos.x ), b = Y( l.pos.z ); if ( ! l.nome || a < 60 || a > W - 60 || b < 40 || b > H - 20 ) continue; x.fillStyle = tinta; x.fillRect( a - 6, b - 6, 12, 12 ); const m = x.measureText( l.nome ).width, y = b - 16; if ( a - m / 2 < 4 || a + m / 2 > W - 4 || ja.some( q => Math.abs( q[ 0 ] - a ) < ( q[ 2 ] + m ) / 2 && Math.abs( q[ 1 ] - y ) < 30 ) ) continue; ja.push( [ a, y, m ] ); x.lineWidth = 6; x.strokeStyle = '#000'; x.strokeText( l.nome, a, y ); x.fillStyle = '#fff'; x.fillText( l.nome, a, y ); }
		x.fillStyle = '#ff3a26'; for ( const h of M.haters ) if ( h.vivo ) { x.beginPath(); x.arc( X( h.pos.x ), Y( h.pos.z ), 7, 0, 7 ); x.fill(); } x.save(); x.translate( W / 2, H / 2 ); x.rotate( - M.jogador.rumo ); x.fillStyle = tinta; x.strokeStyle = '#000'; x.lineWidth = 4; x.beginPath(); x.moveTo( 0, 20 ); x.lineTo( 13, - 14 ); x.lineTo( 0, - 7 ); x.lineTo( - 13, - 14 ); x.closePath(); x.stroke(); x.fill(); x.restore();
		el( 'p', 'pe', f, 'Mapa: © colaboradores do OpenStreetMap, licença ODbL' );

	},

	evoluir( f, id ) {

		const t = el( 'h3', '', f ), g = el( 'div', 'status', f ), L = STATUS.map( ( [ n, faz ], i ) => { const d = el( 'div', 'st', g ); el( 'b', '', d, n ); const b = el( 'i', 'barrinha', d ), c = el( 'i', '', b ), v = el( 'span', 'v', d ); el( 'small', '', d, faz ); const m = bt( d, '+', () => { if ( progresso.gasta( id, i ) ) { som( 'moeda', i ); J?.mundo.bonus?.le(); } pinta(); }, 'mais' ); m.setAttribute( 'aria-label', 'Pôr um ponto em ' + n ); return { c, v, m }; } );
		const pinta = () => { const s = progresso.status( id ), q = progresso.sobra( id ); t.textContent = `Nível ${progresso.nivel} · ${q ? q + ( q === 1 ? ' ponto' : ' pontos' ) + ' para gastar' : 'sem pontos agora: cada nível dá 2'}`; L.forEach( ( l, i ) => { l.c.style.scale = s[ i ] / TETO + ' 1'; l.v.textContent = s[ i ]; l.m.disabled = ! q || s[ i ] >= TETO; } ); }; pinta();

	},

	loja( f, id ) {

		const D = ELENCO[ id ], m = cofre( f ), G = progresso.de( id ), g = el( 'div', 'vitrine', f ), compra = ( preco, faz_ ) => { if ( progresso.d.moedas < preco ) return; progresso.moedas( - preco ); faz_(); progresso.salva(); som( 'sobe', 2 ); J?.mundo.bonus?.le(); m(); pinta(); };
		const item = ( nome, sub, preco, faz_, cheio ) => { const d = el( 'div', 'item', g ), t = el( 'p', '', d ); el( 'b', '', t, nome ); el( 'small', '', t, sub ); const b = bt( d, cheio ?? reais( preco ), () => compra( preco, faz_ ), 'preco' ); b.disabled = !! cheio || progresso.d.moedas < preco; if ( ! cheio ) b.setAttribute( 'aria-label', `Comprar ${nome} por ${preco} moedas` ); return d; };
		const pinta = () => { const foco = [ ...g.querySelectorAll( 'button' ) ].indexOf( document.activeElement ); g.innerHTML = ''; const a = G.arma ?? 0; item( 'Arma de ' + D.nome, `Melhoria ${a} de ${ARMA.niveis}. Cada uma dá mais 15% de dano`, PRECO_ARMA[ a ], () => { G.arma = a + 1; }, a >= ARMA.niveis ? 'no máximo' : null ); D.poderes.forEach( ( p, i ) => { const n = G.poderes[ i ]; item( p[ 0 ], `Nível ${n} de 3. O próximo dá mais 25% de dano`, PRECO_PODER[ n - 1 ], () => { G.poderes[ i ] = n + 1; }, n >= 3 ? 'no máximo' : null ); } ); for ( const [ k, x ] of Object.entries( FIGURINHAS ) ) if ( x.preco && ! progresso.d.figurinhas[ k ] ) item( 'Figurinha ' + x.nome, x.faz, x.preco, () => progresso.figurinha( k ) ); g.querySelectorAll( 'button' )[ foco ]?.focus(); }; pinta();

	},

	album( f ) {

		const t = el( 'h3', '', f ), g = el( 'div', 'vitrine', f ), pinta = () => { const U = progresso.d.usadas; t.textContent = `${U.length} de ${ESPACOS} espaços em uso`; g.innerHTML = ''; for ( const [ k, x ] of Object.entries( FIGURINHAS ) ) { const tem = progresso.d.figurinhas[ k ], usa = U.includes( k ), d = el( 'div', 'item' + ( tem ? '' : ' falta' ), g ), p = el( 'p', '', d ); el( 'b', '', p, tem ? x.nome : x.preco ? x.nome : '???' ); el( 'small', '', p, x.faz ); if ( tem ) { const b = bt( d, usa ? 'Tirar' : 'Usar', () => { if ( usa ) U.splice( U.indexOf( k ), 1 ); else { if ( U.length >= ESPACOS ) U.shift(); U.push( k ); } progresso.salva(); som( 'tecla' ); J?.mundo.bonus?.le(); pinta(); }, 'preco' ); b.classList.toggle( 'ligado', usa ); } else el( 'span', 'preco nada', d, x.preco ? 'na Lojinha' : 'rara' ); } }; pinta();

	},

	dupla( f, id ) {

		el( 'h3', '', f, 'Escolha 2 para lutar do seu lado' ); let S = ( progresso.d.dupla?.length === 2 ? [ ...progresso.d.dupla ] : [ ...DUPLAS[ id ] ] ).filter( x => x !== id ); const g = el( 'div', 'turma', f ), pinta = () => { for ( const b of g.children ) { const k = S.indexOf( b.dataset.id ); b.classList.toggle( 'dentro', k >= 0 ); b.lastChild.textContent = ELENCO[ b.dataset.id ].nome; } };
		for ( const k of Object.keys( ELENCO ) ) { if ( k === id || k === 'bennet' ) continue; const b = bt( g, '', () => { if ( S.includes( k ) ) return; S = [ ...S, k ].slice( - 2 ); progresso.d.dupla = [ ...S ]; progresso.salva(); som( 'tecla' ); pinta(); J?.trocaDupla?.(); }, 'cara' ); b.dataset.id = k; b.style.setProperty( '--c', ELENCO[ k ].tinta[ 0 ] ); const i = el( 'img', '', b ); i.alt = ''; i.loading = 'lazy'; i.src = `${RAIZ}assets/tela/retrato/${k}.webp`; el( 'span', '', b ); } pinta();

	},

	/** no computador a luta fica limpa: os comandos e os poderes moram aqui */
	comandos( f, id ) {

		const D = ELENCO[ id ], pad = J.entrada.modo === 'controle', C = pad ? [ [ 'X', 'golpe leve' ], [ 'Y', 'golpe pesado' ], [ 'A', 'pulo' ], [ 'B', 'esquiva' ], [ 'LB', 'defesa' ], [ '← →', 'chamar os amigos' ], [ 'Select', 'travar a mira' ] ] : [ [ 'W A S D', 'andar' ], [ 'Clique', 'golpe leve' ], [ 'Botão direito', 'golpe pesado' ], [ 'Espaço', 'pulo' ], [ 'Shift', 'esquiva' ], [ 'F', 'defesa' ], [ 'Q E', 'chamar os amigos' ], [ 'T', 'travar a mira' ] ], P = pad ? [ 'RB+A', 'RB+B', 'RB+X', 'RB+Y', 'RB+LB', 'L3+R3' ] : [ '1', '2', '3', '4', '5', 'R' ];
		for ( const [ t, L ] of [ [ 'Luta', C ], [ 'Poderes de ' + D.nome, [ ...D.poderes, D.especial ].map( ( p, i ) => [ P[ i ], p[ 0 ], p.at( - 1 ) ] ) ] ] ) { const c = el( 'div', '', f ); el( 'h3', '', c, t ); const l = el( 'dl', 'lembra', c ); for ( const [ k, n, x ] of L ) { el( 'dt', '', l, k ); const d = el( 'dd', '', l, n ); if ( x ) el( 'small', '', d, x ); } }

	},

	opcoes( f ) {

		const o = progresso.d.opcoes, volta = f.parentNode.volta, l0 = el( 'div', 'dupla-bt', f ); if ( document.documentElement.requestFullscreen ) bt( l0, 'Tela cheia', () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); }, 'preco' ); if ( volta ) bt( l0, 'Refazer o tutorial', () => { volta(); J.tutorial(); }, 'preco' );
		for ( const [ grupo, itens ] of LISTA ) { el( 'h3', '', f, grupo ); for ( const [ k, nome, exp, tipo, a, b, passo ] of itens ) { const d = el( 'label', 'opc', f ), t = el( 'span', '', d ); el( 'b', '', t, nome ); if ( exp ) el( 'small', '', t, exp );
			if ( tipo === 'barra' ) { const i = el( 'input', '', d ), v = el( 'output', '', d ), m = () => { v.textContent = Math.round( i.value * 100 ) + '%'; }; i.type = 'range'; i.min = a; i.max = b; i.step = passo; i.value = o[ k ]; m(); i.oninput = () => { muda( J, k, + i.value ); m(); }; } else if ( tipo === 'chave' ) { const i = el( 'input', 'chave', d ); i.type = 'checkbox'; i.checked = o[ k ]; i.onchange = () => muda( J, k, i.checked ); } else { const s = el( 'select', '', d ); for ( const [ x, n ] of a ) { const q = el( 'option', '', s, n ); q.value = x; } s.value = o[ k ]; s.onchange = () => muda( J, k, s.value ); } } }
		el( 'h3', '', f, 'Atraso do som' ); const d = el( 'div', 'opc calib', f ), t = el( 'span', '', d ), b0 = el( 'b', '', t, 'Calibrar o ritmo' ), s0 = el( 'small', '', t, `Para TV, caixa ou fone sem fio. Agora: ${o.calibra} ms` ), b = bt( d, 'Começar', () => { if ( b.dataset.on ) return; b.dataset.on = 1; b.textContent = 'TOQUE AQUI'; b0.textContent = 'Ouça o tique e aperte junto, 10 vezes'; b.addEventListener( 'pointerdown', aperta ); para = calibra( J, { conta: n => { s0.textContent = n + ' de 10'; }, pronto: m => { b.removeEventListener( 'pointerdown', aperta ); delete b.dataset.on; b.textContent = 'De novo'; b0.textContent = 'Calibrar o ritmo'; para = null; s0.textContent = m === null ? 'Parou no meio. Nada mudou.' : Number.isNaN( m ) ? 'Os toques saíram muito espalhados. Tente de novo com o som mais alto.' : `Pronto: ${m} ms de atraso corrigidos.`; } } ); }, 'preco' ), aperta = e => { if ( e.isTrusted ) J.entrada.aperta( 'leve', e.timeStamp ); };

	}

};
let para = null;
const ABAS = [ [ 'mapa', 'Mapa' ], [ 'evoluir', 'Evoluir' ], [ 'loja', 'Lojinha da Live' ], [ 'album', 'Figurinhas' ], [ 'dupla', 'Parceiros' ], [ 'comandos', 'Comandos' ], [ 'opcoes', 'Opções' ] ];
function abas( d, menu, id, primeira ) { const f = el( 'section', 'folha', d ), B = {}, abre = k => { para?.(); para = null; for ( const x in B ) B[ x ].classList.toggle( 'aqui', x === k ); f.innerHTML = ''; f.className = 'folha f-' + k; FOLHAS[ k ]( f, id ); f.scrollTop = 0; }; for ( const [ k, t ] of ABAS ) { if ( k === 'comandos' && J?.entrada.modo === 'toque' ) continue; B[ k ] = bt( menu, t, () => abre( k ) ); if ( k === 'evoluir' && progresso.sobra( id ) > 0 ) el( 'i', 'novo', B[ k ], String( progresso.sobra( id ) ) ); } abre( primeira ); return f; }

export function abrePausa( j, id, volta ) {

	J = j; const d = faz( 'pausa' ), menu = el( 'nav', 'menu', d ); el( 'h2', '', menu, 'JÁ VOLTO' ); const c = bt( menu, 'Continuar', volta ); d.volta = volta; abas( d, menu, id, 'mapa' ); troca( menu, id ); c.focus( { preventScroll: true } ); const tira = d.remove.bind( d ); d.remove = () => { para?.(); para = null; tira(); }; return d;

}
/** evolução, loja e companhia por cima do resultado */
function porCima( id, primeira, aoVoltar ) { const d = faz( 'pausa cima' ), menu = el( 'nav', 'menu', d ); el( 'h2', '', menu, 'CAMARIM' ); const b = bt( menu, 'Voltar', () => { para?.(); para = null; d.remove(); aoVoltar?.(); } ); abas( d, menu, id, primeira ); b.focus( { preventScroll: true } ); return d; }

export function abreFim( r, { id, denovo, proxima, livre } ) {

	const min = Math.floor( r.tempo / 60 ), seg = String( r.tempo % 60 ).padStart( 2, '0' ), d = faz( 'fim' ); el( 'h3', '', d, 'Missão ' + r.missao + ': ' + r.nome ); el( 'p', 'selo', d, r.notaNome ); const dl = el( 'dl', '', d ), sobe = el( 'p', 'sobe', d ), L = el( 'div', 'linha', d );
	for ( const [ t, x ] of [ [ 'Tempo', min + ':' + seg ], [ 'Na batida', r.noTempo + '%' ], [ 'PERFEITO', r.perfeitos + '%' ], [ 'Maior combo', r.combo ], [ 'Pico de viewers', reais( r.viewers ) ], [ 'Moedas', '+' + r.moedas ] ] ) { const g = el( 'div', '', dl ); el( 'dt', '', g, t ); el( 'dd', '', g, x ); }
	const f = g => () => { d.remove(); g(); }, pontos = () => { const q = progresso.sobra( id ); sobe.hidden = ! ( r.subiu > 0 || q > 0 ); sobe.textContent = ( r.subiu > 0 ? `Nível ${r.nivel}! ` : '' ) + ( q ? `${q} ${q === 1 ? 'ponto' : 'pontos'} de status para gastar.` : 'Pontos gastos.' ); }; pontos();
	if ( r.proxima ) bt( L, 'Próxima missão', f( proxima ) ); bt( L, 'Evoluir', () => { const b = document.activeElement; porCima( id, progresso.sobra( id ) ? 'evoluir' : 'loja', () => { pontos(); b?.focus(); } ); } ); bt( L, 'Soltar na rua', f( livre ) ); bt( L, 'Jogar de novo', f( denovo ) ); troca( L, id ); L.firstChild.focus( { preventScroll: true } ); return d;

}

/** direcional e botões do controle andando pelas telas. Devolve true se a ação era daqui */
export function navega( ac ) {

	const d = [ ...document.querySelectorAll( '.painel' ) ].at( - 1 ); if ( ! d || J?.entrada.modo !== 'controle' ) return false; const F = [ ...d.querySelectorAll( 'button:not(:disabled), a, input, select' ) ], i = F.indexOf( document.activeElement ), vai = n => F[ ( n + F.length ) % F.length ]?.focus(), a = document.activeElement;
	if ( ac === 'usa' ) vai( i - 1 ); else if ( ac === 'baixo' ) vai( i + 1 ); else if ( ac === 'pulo' ) a?.click(); else if ( ( ac === 'parceiro1' || ac === 'parceiro2' ) && a?.type === 'range' ) { a[ ac === 'parceiro1' ? 'stepDown' : 'stepUp' ](); a.dispatchEvent( new Event( 'input' ) ); } else if ( ac === 'parceiro1' ) d.querySelector( '.menu .aqui' )?.focus(); else if ( ac === 'parceiro2' ) d.querySelector( '.folha button:not(:disabled), .folha input' )?.focus(); else if ( ac === 'esquiva' ) d.querySelector( '.menu .op' )?.click(); else return false; return true;

}
