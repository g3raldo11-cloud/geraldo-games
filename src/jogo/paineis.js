// Pausa ("JÁ VOLTO") e resultado da missão.
const faz = ( cls, html ) => { const d = document.createElement( 'div' ); d.className = 'painel ' + cls; d.innerHTML = html; document.body.append( d ); return d; };
const bt = ( pai, t, f ) => { const b = document.createElement( 'button' ); b.className = 'op'; b.type = 'button'; b.textContent = t; b.onclick = f; pai.append( b ); return b; };
const troca = ( pai, id ) => { const a = document.createElement( 'a' ); a.className = 'op'; a.textContent = 'Trocar de personagem'; a.href = './index.html#' + id; pai.append( a ); };

export function abrePausa( J, id, volta ) {

	const d = faz( 'pausa', '<h2>JÁ VOLTO</h2><div class="corpo"></div>' ), c = d.querySelector( '.corpo' ); bt( c, 'Continuar', volta ).focus(); if ( document.documentElement.requestFullscreen ) bt( c, 'Tela cheia', () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); } ); troca( c, id ); return d;

}

export function abreFim( r, { id, denovo, proxima, livre } ) {

	const min = Math.floor( r.tempo / 60 ), seg = String( r.tempo % 60 ).padStart( 2, '0' ), d = faz( 'fim', `<h3></h3><p class="selo"></p><dl></dl><p class="sobe" hidden></p><div class="linha"></div>` ); d.querySelector( 'h3' ).textContent = 'Missão ' + r.missao + ': ' + r.nome; d.querySelector( '.selo' ).textContent = r.notaNome;
	for ( const [ t, x ] of [ [ 'Tempo', min + ':' + seg ], [ 'Na batida', r.noTempo + '%' ], [ 'PERFEITO', r.perfeitos + '%' ], [ 'Maior combo', r.combo ], [ 'Pico de viewers', r.viewers.toLocaleString( 'pt-BR' ) ], [ 'Moedas', '+' + r.moedas ] ] ) { const g = document.createElement( 'div' ), a = document.createElement( 'dt' ), b = document.createElement( 'dd' ); a.textContent = t; b.textContent = x; g.append( a, b ); d.querySelector( 'dl' ).append( g ); }
	if ( r.subiu > 0 ) { const s = d.querySelector( '.sobe' ); s.hidden = false; s.textContent = `Nível ${r.nivel}. Você ganhou ${r.subiu * 2} pontos de status.`; }
	const L = d.querySelector( '.linha' ), f = g => () => { d.remove(); g(); }; if ( r.proxima ) bt( L, 'Próxima missão', f( proxima ) ); bt( L, 'Soltar na rua', f( livre ) ); bt( L, 'Jogar de novo', f( denovo ) ); troca( L, id ); L.firstChild.focus(); return d;

}
