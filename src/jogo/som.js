// Efeitos sonoros: feitos na hora e afinados com a música. Um golpe marcado para a batida toca exatamente nela.
import { DSP, ESCALA } from './musica.js';
const { filtro, acaso, corda, NOTAS_HZ } = DSP, P2 = Math.PI * 2;

const RECEITA = { // nome: [duração, volume, função( t, i ) por amostra ou construtor]
	soco: [ .26, .9, sr => { let p = 0; const h = filtro( 'faixa', 1700, .8, sr ); return t => { p += ( 62 + 190 * Math.exp( - t * 55 ) ) / sr; return Math.tanh( Math.sin( P2 * p ) * 2.4 ) * Math.exp( - t * 17 ) + h( acaso() ) * Math.exp( - t * 48 ) * 1.5; }; } ],
	pesado: [ .55, 1, sr => { let p = 0; const h = filtro( 'baixo', 2400, .8, sr ); return t => { p += ( 42 + 150 * Math.exp( - t * 26 ) ) / sr; return Math.tanh( Math.sin( P2 * p ) * 3.4 ) * Math.exp( - t * 7 ) + h( acaso() ) * Math.exp( - t * 20 ) * .9; }; } ],
	pancada: [ 1.1, 1, sr => { let p = 0; const h = filtro( 'baixo', 1500, .7, sr ), a = filtro( 'alto', 3000, .7, sr ); return t => { p += ( 34 + 130 * Math.exp( - t * 15 ) ) / sr; return Math.tanh( Math.sin( P2 * p ) * 4 ) * Math.exp( - t * 4.2 ) + h( acaso() ) * Math.exp( - t * 7 ) + a( acaso() ) * Math.exp( - t * 24 ) * .7; }; } ],
	corda: [ .8, .5, ( sr, n ) => { const c = corda( n, sr, NOTAS_HZ( 64 ), .95, 1.1 ), d = corda( n, sr, NOTAS_HZ( 71 ), .95, .9 ); return ( t, i ) => ( c[ i ] + d[ i ] * .7 ) * 1.3; } ],
	vento: [ .24, .42, sr => { const h = filtro( 'faixa', 900, .7, sr ), g = filtro( 'faixa', 2600, .9, sr ); return t => { const k = Math.sin( Math.PI * Math.min( 1, t / .24 ) ); return ( h( acaso() ) * 1.6 + g( acaso() ) * k ) * k * k; }; } ],
	ventao: [ .42, .55, sr => { const h = filtro( 'faixa', 420, .7, sr ), g = filtro( 'faixa', 1500, .8, sr ); return t => { const k = Math.sin( Math.PI * Math.min( 1, t / .42 ) ); return ( h( acaso() ) * 2.2 + g( acaso() ) * k ) * k * k; }; } ],
	esquiva: [ .30, .5, sr => { const h = filtro( 'faixa', 1300, .6, sr ); let p = 0; return t => { p += ( 900 - 2200 * t ) / sr; return h( acaso() ) * Math.exp( - t * 9 ) * 1.5 + Math.sin( P2 * p ) * .12 * Math.exp( - t * 14 ); }; } ],
	perfeita: [ .9, .55, () => t => ( Math.sin( P2 * 1318.5 * t ) + .5 * Math.sin( P2 * 1975.5 * t ) + .3 * Math.sin( P2 * 2637 * t ) ) * Math.exp( - t * 5 ) * .5 ],
	defesa: [ .42, .7, sr => { const h = filtro( 'faixa', 3100, 2.2, sr ); return t => ( Math.sin( P2 * 740 * t ) * .5 + Math.sin( P2 * 1108 * t ) * .4 + Math.sin( P2 * 1865 * t ) * .3 ) * Math.exp( - t * 13 ) + h( acaso() ) * Math.exp( - t * 38 ) * 1.4; } ],
	bloqueio: [ .22, .6, sr => { let p = 0; return t => { p += ( 90 + 120 * Math.exp( - t * 40 ) ) / sr; return Math.sin( P2 * p ) * Math.exp( - t * 20 ) + acaso() * Math.exp( - t * 60 ) * .3; }; } ],
	aviso: [ .46, .42, sr => { let p = 0, q = 0; return t => { const f = 520 * Math.pow( 2, t * 1.7 ); p += f / sr; q += f * 1.5 / sr; const k = Math.min( 1, t * 14 ) * Math.min( 1, ( .46 - t ) * 30 ) * ( .35 + t * 1.6 ); return ( Math.sign( Math.sin( P2 * p ) ) * .35 + Math.sin( P2 * q ) * .4 ) * k; }; } ],
	apanha: [ .40, .9, sr => { let p = 0; const h = filtro( 'baixo', 900, .8, sr ); return t => { p += ( 70 + 90 * Math.exp( - t * 24 ) ) / sr; return Math.tanh( Math.sin( P2 * p ) * 2.6 ) * Math.exp( - t * 11 ) + h( acaso() ) * Math.exp( - t * 18 ) * 1.2; }; } ],
	banido: [ .70, .55, sr => { let v = 0, f = 900, p = 0; return ( t, i ) => { if ( i % ( sr * .028 | 0 ) === 0 ) { f = 220 * Math.pow( 2, Math.floor( Math.random() * 5 ) * .583 + ( .7 - t ) * 2.2 ); v = Math.random() < .85 ? 1 : 0; } p += f / sr; return ( p % 1 < .5 ? .5 : - .5 ) * v * Math.exp( - t * 4.4 ); }; } ],
	carimbo: [ .22, .8, sr => { let p = 0; const h = filtro( 'baixo', 1200, .8, sr ); return t => { p += ( 60 + 60 * Math.exp( - t * 60 ) ) / sr; return Math.sin( P2 * p ) * Math.exp( - t * 24 ) * 1.2 + h( acaso() ) * Math.exp( - t * 46 ) * 1.5; }; } ],
	moeda: [ .34, .4, () => t => ( t < .06 ? Math.sin( P2 * 988 * t ) : Math.sin( P2 * 1318.5 * t ) ) * Math.exp( - t * 8 ) ],
	sobe: [ .60, .5, () => t => { const k = [ 659.3, 830.6, 987.8, 1318.5 ][ Math.min( 3, t / .08 | 0 ) ]; return ( Math.sin( P2 * k * t ) + .3 * Math.sign( Math.sin( P2 * k * t ) ) ) * Math.exp( - Math.max( 0, t - .24 ) * 9 ) * .6; } ],
	desce: [ .60, .45, () => t => { const k = [ 659.3, 587.3, 493.9, 392 ][ Math.min( 3, t / .10 | 0 ) ]; return ( Math.sin( P2 * k * t ) + .3 * Math.sign( Math.sin( P2 * k * t ) ) ) * Math.exp( - Math.max( 0, t - .3 ) * 9 ) * .6; } ],
	tique: [ .06, .5, () => t => Math.sin( P2 * 1760 * t ) * Math.exp( - t * 90 ) ],
	hype: [ 1.2, .6, sr => { let p = 0; const h = filtro( 'faixa', 1800, .6, sr ); return t => { p += ( 110 + 700 * t * t ) / sr; return ( ( p % 1 ) * 2 - 1 ) * .4 * Math.min( 1, ( 1.2 - t ) * 8 ) * Math.min( 1, t * 4 ) + h( acaso() ) * t * .5 * Math.min( 1, ( 1.2 - t ) * 8 ); }; } ],
	tecla: [ .05, .35, sr => { const h = filtro( 'faixa', 2600, 1.5, sr ); return t => h( acaso() ) * Math.exp( - t * 110 ) * 2.4; } ],
	quebra: [ .5, .6, sr => { const h = filtro( 'faixa', 700, .7, sr ), g = filtro( 'alto', 2500, .7, sr ); return t => h( acaso() ) * Math.exp( - t * 13 ) * 1.8 + g( acaso() ) * Math.exp( - t * 9 ) * ( Math.random() < .3 ? .9 : .2 ); } ],
	passo: [ .07, .16, sr => { const h = filtro( 'baixo', 700, .8, sr ); return t => h( acaso() ) * Math.exp( - t * 60 ) * 3; } ],
	pulo: [ .22, .35, sr => { let p = 0; return t => { p += ( 180 + 900 * t ) / sr; return Math.sin( P2 * p ) * Math.exp( - t * 12 ) * .5 + acaso() * Math.exp( - t * 30 ) * .2; }; } ]
};

export class Som {

	constructor( musica ) { this.m = musica; this.pronto = {}; this.vezes = {}; }

	faz( nome ) { // cada efeito é calculado uma vez, na primeira vez que aparece

		const r = RECEITA[ nome ], c = this.m.ctx; if ( ! r || ! c ) return null; if ( this.pronto[ nome ] ) return this.pronto[ nome ];
		const sr = c.sampleRate, n = r[ 0 ] * sr | 0, b = c.createBuffer( 1, n, sr ), d = b.getChannelData( 0 ), f = r[ 2 ]( sr, n ); let pico = 0; for ( let i = 0; i < n; i ++ ) { d[ i ] = f( i / sr, i ); pico = Math.max( pico, Math.abs( d[ i ] ) ); } const g = .9 / ( pico || 1 ); for ( let i = 0; i < n; i ++ ) d[ i ] *= g * Math.min( 1, ( n - i ) / 90 ); return this.pronto[ nome ] = b;

	}
	aquece() { for ( const n in RECEITA ) this.faz( n ); }

	/** tom em graus da escala da música; bat: batida em que deve soar; lado: de -1 a 1 */
	toca( nome, { tom = 0, volume = 1, bat = null, lado = 0, sala = false, razao = 1 } = {} ) {

		const c = this.m.ctx, b = this.faz( nome ); tom = Math.round( tom ) || 0; if ( ! b || c.state !== 'running' ) return; const agora = c.currentTime, em = bat === null ? agora : Math.max( agora, this.m.quando( bat ) );
		if ( bat === null && this.vezes[ nome ] > agora - .025 ) return; this.vezes[ nome ] = agora; // vinte iguais no mesmo instante viram um só
		const f = c.createBufferSource(), g = c.createGain(); f.buffer = b; f.playbackRate.value = Math.pow( 2, ( ESCALA[ ( ( tom % 7 ) + 7 ) % 7 ] + 12 * Math.floor( tom / 7 ) ) / 12 ) * ( razao > 0 ? razao : 1 ); g.gain.value = volume * RECEITA[ nome ][ 1 ]; f.connect( g );
		let s = g; if ( lado && c.createStereoPanner ) { s = c.createStereoPanner(); s.pan.value = Math.max( - 1, Math.min( 1, lado ) ); g.connect( s ); } s.connect( this.m.gEfeitos ); if ( sala ) s.connect( this.m.sala ); f.start( em ); return f;

	}

}
