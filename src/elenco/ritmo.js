// O relógio da batida. Tudo na tela pulsa por ele; com o som ligado, ele segue a música.
export const ritmo = {

	bpm: 128, n: 0, fase: 0, golpe: 0, relogio: null, ouvintes: new Set(),

	atualiza( ms ) {

		const b = ( this.relogio ? this.relogio() : ms / 1000 ) * this.bpm / 60, n = Math.floor( b );
		this.fase = b - n; this.golpe = Math.exp( - this.fase * 5 );
		if ( n !== this.n ) { this.n = n; for ( const f of this.ouvintes ) f( n ); }

	},

	/** Espera a próxima batida (os cortes de câmera caem no ritmo) */
	proxima() {

		return new Promise( ok => { const f = () => { this.ouvintes.delete( f ); clearTimeout( t ); ok(); }, t = setTimeout( f, 60000 / this.bpm * 1.5 ); this.ouvintes.add( f ); } );

	}

};
