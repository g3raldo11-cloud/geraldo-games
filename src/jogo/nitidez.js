// Nitidez que se ajusta sozinha: mede o tempo dos quadros e desenha a rua com menos pontos quando o aparelho sofre.
// Muda em degraus e com calma, para a imagem nunca piscar. A tela (HUD) continua sempre nítida.

const ALVO = 1 / 60, JANELA = .7; // segundos medidos antes de decidir

export class Nitidez {

	/** aplica( nitidez ) é chamado a cada mudança. max e min: pontos desenhados por ponto da página */
	constructor( aplica, { max = 1.35, min = .6, passo = .15 } = {} ) {

		this.aplica = aplica; this.niveis = []; for ( let x = max; x > min + .04; x -= passo ) this.niveis.push( + x.toFixed( 2 ) ); this.niveis.push( Math.min( max, min ) );
		this.i = 0; this.soma = this.n = 0; this.quieto = 3; this.lentas = 0; this.folga = 0; this.pena = 12; this.subiu = 99; this.antes = null; this.origem = 0; this.a_toa = 0; this.parado = 0; this.descanso = 60;

	}
	get atual() { return this.niveis[ this.i ]; }
	vai( i, quieto = .5 ) { i = Math.max( 0, Math.min( this.niveis.length - 1, i ) ); if ( i === this.i ) return; this.i = i; this.aplica( this.niveis[ i ] ); this.soma = this.n = 0; this.quieto = quieto; this.lentas = this.folga = 0; }

	/** escolha da pessoa: um degrau fixo, ou null para ajustar sozinha */
	trava( i ) { this.fixo = i; if ( i !== null ) this.vai( i ); }

	/** dt: tempo verdadeiro entre dois quadros, em segundos */
	quadro( dt ) {

		if ( this.fixo != null ) return; if ( dt > .25 || ! ( dt > 0 ) ) { this.soma = this.n = 0; this.quieto = Math.max( this.quieto, .5 ); return; } // voltou de outra aba ou travou carregando: não conta
		this.subiu += dt; if ( this.quieto > 0 ) { this.quieto -= dt; return; } this.soma += dt; this.n ++; if ( this.soma < JANELA || this.n < 12 ) return;
		const m = this.soma / this.n; this.soma = this.n = 0; this.media = m;
		// as descidas não mudaram nada: quem está lento é outra coisa (ou o aparelho travou em 30 quadros para poupar bateria). Volta a nitidez
		if ( this.antes !== null ) { if ( m > this.antes * .94 ) this.a_toa ++; else this.a_toa = 0; this.antes = null; if ( this.a_toa > 1 || this.a_toa && this.i === this.niveis.length - 1 ) { this.a_toa = 0; this.parado = this.descanso; this.descanso = Math.min( 600, this.descanso * 3 ); this.vai( this.origem ); return; } }
		if ( this.parado > 0 ) { this.parado -= JANELA; return; }
		if ( m > ALVO * 1.17 ) {

			this.folga = 0; this.lentas ++; const muito = m > ALVO * 1.65; if ( ! muito && this.lentas < 2 ) return; if ( this.i === this.niveis.length - 1 ) return;
			const tentou = this.subiu < 5; if ( tentou ) this.pena = Math.min( 240, this.pena * 2 ); else { if ( ! this.a_toa ) this.origem = this.i; this.antes = m; } this.subiu = 99; this.vai( this.i + ( muito && ! tentou ? 2 : 1 ) );

		} else { this.lentas = 0; this.folga += JANELA; if ( this.i > 0 && this.folga > ( m < ALVO * .8 ? 2.5 : this.pena ) ) { this.subiu = 0; this.vai( this.i - 1 ); } }

	}

}
