// O nome no cartaz: letras de madeira que engordam uma de cada vez, na batida, sem o nome mudar de largura.
const EIXO = [ 62, 75, 87.5, 100, 112.5, 125 ], CAP = .686, tabela = new Map();
const parado = matchMedia( '(prefers-reduced-motion: reduce)' );
let regua = null;

/** Largura da letra, em relação ao tamanho da fonte, em cada ponto do eixo de largura */
function mede( l ) {

	if ( tabela.has( l ) ) return tabela.get( l );
	if ( ! regua ) { regua = document.createElement( 'span' ); regua.className = 'nome'; regua.style.cssText = 'position:absolute;visibility:hidden;left:0;top:0;font-size:200px;margin:0;width:auto;display:inline-block'; document.body.append( regua ); }
	regua.textContent = l; const t = EIXO.map( w => { regua.style.fontStretch = w + '%'; return regua.getBoundingClientRect().width / 200; } );
	tabela.set( l, t ); return t;

}

const larg = ( t, w ) => { let i = 0; while ( i < EIXO.length - 2 && w > EIXO[ i + 1 ] ) i ++; const f = ( w - EIXO[ i ] ) / ( EIXO[ i + 1 ] - EIXO[ i ] ); return t[ i ] + ( t[ i + 1 ] - t[ i ] ) * f; };
const acha = ( f, alvo, a = 62, b = 125 ) => { for ( let i = 0; i < 18; i ++ ) { const m = ( a + b ) / 2; if ( f( m ) < alvo ) a = m; else b = m; } return ( a + b ) / 2; };

export class NomeDanca {

	constructor( el, desloca = 0 ) { this.el = el; this.desloca = desloca; this.vez = - 1; }

	/** altura = altura máxima das letras, em px */
	poe( nome, altura ) {

		this.nome = nome; this.altura = altura; const el = this.el, W = el.clientWidth; if ( ! W ) return;
		el.textContent = ''; el.setAttribute( 'aria-label', nome ); this.spans = []; this.tab = []; let vao = 0;
		for ( const l of nome ) { const s = document.createElement( 'span' ); s.ariaHidden = 'true'; if ( l === ' ' ) { s.className = 'vao'; vao += .16; } else { s.textContent = l; s.style.setProperty( '--x', `${- 137 * this.spans.length}px` ); this.spans.push( s ); this.tab.push( mede( l ) ); } el.append( s ); }
		const soma = w => this.tab.reduce( ( a, t ) => a + larg( t, w ), vao ), max = altura / CAP;
		// nome curto fica largo; nome comprido condensa para continuar alto
		this.base = Math.min( 104, Math.max( 72, acha( soma, W / max ) ) ); this.S = Math.min( max, W / soma( this.base ) ); this.alvo = W / this.S - vao;
		el.style.fontSize = this.S + 'px'; this.w = this.tab.map( () => this.base ); this.de = [ ...this.w ]; this.para = [ ...this.w ]; this.pinta();

	}

	pinta() {

		let s = 0; this.w.forEach( ( w, i ) => { s += larg( this.tab[ i ], w ); } ); const k = this.alvo / s;
		this.spans.forEach( ( e, i ) => { e.style.fontStretch = this.w[ i ].toFixed( 2 ) + '%'; } ); this.el.style.letterSpacing = ( ( k - 1 ) * s / this.w.length ).toFixed( 4 ) + 'em';

	}

	/** Chame a cada quadro */
	atualiza( n, fase ) {

		if ( ! this.w || parado.matches ) return;
		if ( n !== this.vez ) {

			this.vez = n; const N = this.w.length, i = ( ( n + this.desloca ) % N + N ) % N, gorda = Math.min( 125, this.base + 34 ); this.de = [ ...this.w ];
			const resto = this.alvo - larg( this.tab[ i ], gorda ), x = acha( w => this.tab.reduce( ( a, t, j ) => a + ( j === i ? 0 : larg( t, w ) ), 0 ), resto ); this.para = this.tab.map( ( _, j ) => j === i ? gorda : x );

		}
		const e = 1 - Math.exp( - fase * 9 ); this.w = this.w.map( ( _, i ) => this.de[ i ] + ( this.para[ i ] - this.de[ i ] ) * e ); this.pinta();

	}

}
