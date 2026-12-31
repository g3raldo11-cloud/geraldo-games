// A música do jogo, feita na hora por conta de matemática: rock, funk, eletrônico e viola caipira em 5 camadas.
// Cada nota da luta (FLOPOU a LENDA) acende mais uma. O relógio dela é o relógio do jogo inteiro.
import { ritmo } from '../elenco/ritmo.js';

const DOIS_PI = Math.PI * 2, NOTAS_HZ = m => 440 * Math.pow( 2, ( m - 69 ) / 12 );
let semente = 7; const acaso = () => { semente = ( semente * 16807 ) % 2147483647; return semente / 1073741823.5 - 1; };

// ───────────── instrumentos: cada um soma o seu som numa trilha pronta (Float32Array)

function filtro( tipo, f, q, sr ) { // biquad simples, com memória

	const w = DOIS_PI * Math.min( f, sr * .45 ) / sr, c = Math.cos( w ), a = Math.sin( w ) / ( 2 * q ), n = 1 + a; let b0, b1, b2;
	if ( tipo === 'baixo' ) { b1 = ( 1 - c ) / n; b0 = b2 = b1 / 2; } else if ( tipo === 'alto' ) { b1 = - ( 1 + c ) / n; b0 = b2 = - b1 / 2; } else { b0 = a / n; b1 = 0; b2 = - b0; }
	const a1 = - 2 * c / n, a2 = ( 1 - a ) / n; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
	return x => { const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };

}

/** escreve dando a volta no fim da trilha: o rabo da última nota entra no começo e a emenda não estala */
const soma = ( b, i, v ) => { b[ i % b.length ] += v; };

function bumbo( b, i0, sr, v = 1, f = 46 ) { const n = sr * .34 | 0; let fase = 0; for ( let i = 0; i < n; i ++ ) { const t = i / sr; fase += ( f + 150 * Math.exp( - t * 38 ) ) / sr; soma( b, i0 + i, v * ( Math.tanh( 2.2 * Math.sin( DOIS_PI * fase ) ) * Math.exp( - t * 8.5 ) * .8 + ( t < .006 ? acaso() * .35 * ( 1 - t / .006 ) : 0 ) ) ); } }
function caixa( b, i0, sr, v = 1 ) { const n = sr * .22 | 0, h = filtro( 'alto', 1400, .7, sr ); for ( let i = 0; i < n; i ++ ) { const t = i / sr; soma( b, i0 + i, v * ( h( acaso() ) * Math.exp( - t * 20 ) * .75 + Math.sin( DOIS_PI * ( 196 * t + 1.1 * Math.exp( - t * 60 ) ) ) * Math.exp( - t * 26 ) * .5 ) ); } }
function palma( b, i0, sr, v = 1 ) { const n = sr * .20 | 0, h = filtro( 'faixa', 1500, 1.1, sr ); for ( let i = 0; i < n; i ++ ) { const t = i / sr; let e = Math.exp( - Math.max( 0, t - .026 ) * 26 ); if ( t < .026 ) e = Math.exp( - ( t % .0088 ) * 260 ); soma( b, i0 + i, v * h( acaso() ) * e * 1.7 ); } }
function chimbal( b, i0, sr, v = 1, aberto = false ) { const n = sr * ( aberto ? .26 : .055 ) | 0, h = filtro( 'alto', 7600, .8, sr ), k = aberto ? 13 : 70; for ( let i = 0; i < n; i ++ ) { const t = i / sr; soma( b, i0 + i, v * h( acaso() ) * Math.exp( - t * k ) * .5 ); } }
function atabaque( b, i0, sr, v = 1, f = 210, seco = false ) { const n = sr * .24 | 0; let fase = 0; const h = filtro( 'faixa', 2400, .9, sr ); for ( let i = 0; i < n; i ++ ) { const t = i / sr; fase += f * ( 1 + .55 * Math.exp( - t * 45 ) ) / sr; soma( b, i0 + i, v * ( Math.sin( DOIS_PI * fase ) * Math.exp( - t * ( seco ? 34 : 15 ) ) * .75 + h( acaso() ) * Math.exp( - t * 90 ) * ( seco ? .9 : .35 ) ) ); } }
function agogo( b, i0, sr, v = 1, f = 880 ) { const n = sr * .20 | 0; for ( let i = 0; i < n; i ++ ) { const t = i / sr; soma( b, i0 + i, v * ( Math.sin( DOIS_PI * f * t ) + .6 * Math.sin( DOIS_PI * f * 2.71 * t ) ) * Math.exp( - t * 20 ) * .3 ); } }
function baixo( b, i0, sr, m, dur, v = 1 ) { const n = dur * sr | 0, f = NOTAS_HZ( m ), l = filtro( 'baixo', 900, 1.2, sr ); let p = 0; for ( let i = 0; i < n; i ++ ) { const t = i / sr; p = ( p + f / sr ) % 1; const e = Math.min( 1, t * 220 ) * Math.exp( - t * 2.4 ) * Math.min( 1, ( dur - t ) * 60 ); soma( b, i0 + i, v * Math.tanh( l( ( p * 2 - 1 ) * .8 + ( p < .5 ? .55 : - .55 ) ) * 1.9 + Math.sin( DOIS_PI * p ) * .7 ) * e * .55 ); } }

/** corda dedilhada (Karplus-Strong): serve para a guitarra e para a viola */
function corda( n, sr, f, brilho, dura ) {

	const L = sr / f, d = new Float32Array( Math.ceil( L ) + 2 ), o = new Float32Array( n ), N = Math.floor( L ), fr = L - N; let u = 0; for ( let i = 0; i <= N; i ++ ) { const x = acaso(); u += ( x - u ) * brilho; d[ i ] = u; }
	const g = Math.pow( .001, 1 / ( dura * f ) ); let ant = 0; for ( let i = 0, k = 0; i < n; i ++ ) { const a = d[ k ], c = d[ ( k + 1 ) % ( N + 1 ) ], x = a * ( 1 - fr * .5 ) + c * fr * .5, y = ( x * .5 + ant * .5 ) * ( 1 - brilho * .5 ) + x * brilho * .5; ant = x; o[ i ] = x; d[ k ] = y * g; k = ( k + 1 ) % ( N + 1 ); }
	return o;

}
function guitarra( b, i0, sr, ms, dur, v = 1, abafa = false ) { const n = dur * sr | 0, s = new Float32Array( n ); for ( const m of ms ) { const c = corda( n, sr, NOTAS_HZ( m ), abafa ? .35 : .7, abafa ? .22 : 2.4 ); for ( let i = 0; i < n; i ++ ) s[ i ] += c[ i ]; } const h = filtro( 'alto', 130, .7, sr ), l = filtro( 'baixo', 3900, .8, sr ), m = filtro( 'faixa', 1100, .7, sr ); for ( let i = 0; i < n; i ++ ) { const x = Math.tanh( h( s[ i ] ) * 7 ); soma( b, i0 + i, v * ( l( x ) * .34 + m( x ) * .22 ) * Math.min( 1, ( n - i ) / ( sr * .012 ) ) ); } }
function viola( b, i0, sr, m, dur, v = 1 ) { const n = dur * sr | 0, f = NOTAS_HZ( m ), a = corda( n, sr, f * 1.0016, .95, 1.5 ), c = corda( n, sr, ( m < 64 ? 2 : 1 ) * f * .9985, .95, 1.2 ), q = filtro( 'faixa', 2600, .6, sr ), g = filtro( 'faixa', 420, .8, sr ); for ( let i = 0; i < n; i ++ ) { const x = a[ i ] + c[ i ] * .7; soma( b, i0 + i, v * ( x * .45 + q( x ) * .5 + g( x ) * .4 ) * Math.min( 1, ( n - i ) / ( sr * .02 ) ) ); } }
function sinte( b, i0, sr, m, dur, v = 1 ) { const n = dur * sr | 0, f = NOTAS_HZ( m ), l = filtro( 'baixo', 3200, 1.6, sr ); let p = 0, q = 0; for ( let i = 0; i < n; i ++ ) { const t = i / sr, k = 1 + .004 * Math.sin( DOIS_PI * 5.6 * t ) * Math.min( 1, t * 6 ); p = ( p + f * k / sr ) % 1; q = ( q + f * 1.007 / sr ) % 1; soma( b, i0 + i, v * l( ( p < .32 ? .7 : - .35 ) + ( q * 2 - 1 ) * .35 ) * Math.min( 1, t * 160 ) * Math.min( 1, ( dur - t ) * 40 ) * ( .55 + .45 * Math.exp( - t * 7 ) ) * .4 ); } }

/** vozeirão de torcida: três gargantas por vogal */
const VOGAL = { e: [ [ 480, 1 ], [ 1750, .55 ], [ 2500, .30 ] ], o: [ [ 450, 1 ], [ 850, .6 ], [ 2500, .10 ] ], a: [ [ 760, 1 ], [ 1250, .7 ], [ 2550, .22 ] ], u: [ [ 330, 1 ], [ 700, .35 ], [ 2300, .06 ] ] };
function voz( b, i0, sr, m, dur, vog = 'e', v = 1, cai = 0 ) {

	const n = dur * sr | 0, F = VOGAL[ vog ]; for ( const d of [ - .13, .02, .16 ] ) { const f = NOTAS_HZ( m + d ), r = F.map( ( [ x, g ] ) => [ filtro( 'faixa', x * ( 1 + d * .25 ), 5, sr ), g ] ), so = .008 + Math.abs( d ) * .06; let p = Math.abs( acaso() ); for ( let i = 0; i < n; i ++ ) { const t = i / sr - so; if ( t < 0 ) continue; const k = Math.pow( 2, ( - 1.6 * Math.exp( - t * 28 ) - cai * t / dur ) / 12 ) * ( 1 + .006 * Math.sin( DOIS_PI * 5.2 * t + d * 9 ) ); p = ( p + f * k / sr ) % 1; const x = ( p * 2 - 1 ) + acaso() * .10; let y = 0; for ( const [ g, a ] of r ) y += g( x ) * a; soma( b, i0 + i, v * y * Math.min( 1, t * 45 ) * Math.min( 1, Math.max( 0, dur - t ) * 14 ) * .75 ); } }

}

// ───────────── a composição: 8 compassos em mi, com a sétima menor do rock e da moda de viola

const TONICA = 40, ACORDE = [ 0, 0, - 2, 5, 0, 3, - 2, 7 ]; // mi mi ré lá mi sol ré si
export const ESCALA = [ 0, 2, 4, 5, 7, 9, 10 ]; // mixolídio
const RIFF = [ // viola em terças: [passo, nota, duração em passos]
	[ [ 0, 12, 2 ], [ 2, 16, 1 ], [ 3, 14, 1 ], [ 4, 12, 2 ], [ 6, 10, 2 ], [ 8, 12, 1 ], [ 9, 14, 1 ], [ 10, 16, 2 ], [ 12, 17, 1 ], [ 13, 16, 1 ], [ 14, 14, 2 ] ],
	[ [ 0, 19, 2 ], [ 2, 17, 1 ], [ 3, 16, 1 ], [ 4, 14, 2 ], [ 6, 16, 2 ], [ 8, 12, 3 ], [ 11, 10, 1 ], [ 12, 12, 4 ] ],
	[ [ 0, 14, 1 ], [ 1, 14, 1 ], [ 2, 17, 2 ], [ 4, 16, 1 ], [ 5, 14, 1 ], [ 6, 10, 2 ], [ 8, 14, 2 ], [ 10, 12, 1 ], [ 11, 10, 1 ], [ 12, 9, 2 ], [ 14, 10, 2 ] ],
	[ [ 0, 9, 2 ], [ 2, 12, 2 ], [ 4, 17, 1 ], [ 5, 16, 1 ], [ 6, 14, 2 ], [ 8, 16, 2 ], [ 10, 14, 1 ], [ 11, 12, 1 ], [ 12, 9, 4 ] ]
];
const terca = n => { const o = Math.floor( n / 12 ), g = ESCALA.indexOf( ( ( n % 12 ) + 12 ) % 12 ); if ( g < 0 ) return n + 4; const h = g + 2; return ESCALA[ h % 7 ] + 12 * ( o + Math.floor( h / 7 ) ); };

/** Toca a partitura inteira de uma camada numa trilha */
function escreve( camada, sr, bpm ) {

	const passo = 60 / bpm / 4, comp = 8, n = Math.round( comp * 16 * passo * sr ), b = new Float32Array( n ), em = ( c, p ) => Math.round( ( c * 16 + p ) * passo * sr ); semente = 11 + camada * 97;
	for ( let c = 0; c < comp; c ++ ) {

		const a = ACORDE[ c ], vira = c % 4 === 3;
		if ( camada === 0 ) { // bateria: a batida que manda no jogo

			for ( const p of [ 0, 4, 8, 12 ] ) bumbo( b, em( c, p ), sr, p === 0 ? 1.05 : .88 );
			for ( const p of c % 2 ? [ 6, 10, 11 ] : [ 6, 14 ] ) bumbo( b, em( c, p ), sr, .5 );
			for ( const p of [ 4, 12 ] ) { caixa( b, em( c, p ), sr, .8 ); palma( b, em( c, p ), sr, .42 ); }
			for ( let p = 0; p < 16; p ++ ) chimbal( b, em( c, p ), sr, p % 4 === 2 ? .8 : p % 2 ? .24 : .4, p % 4 === 2 );
			if ( vira ) for ( const [ p, v ] of [ [ 13, .4 ], [ 14, .6 ], [ 15, .75 ] ] ) caixa( b, em( c, p ), sr, v );

		} else if ( camada === 1 ) { // baixo e tambor de funk

			for ( const [ p, d, o ] of [ [ 0, 2.6, 0 ], [ 3, 2.6, 0 ], [ 6, 1.7, 12 ], [ 8, 1.8, 0 ], [ 10, 1.7, 0 ], [ 12, 1.6, 7 ], [ 14, 1.6, vira ? 5 : 10 ] ] ) baixo( b, em( c, p ), sr, TONICA + a + o - ( a + o > 9 ? 12 : 0 ), d * passo, .95 );
			for ( const [ p, f, v, s ] of [ [ 0, 150, .75 ], [ 3, 205, .7 ], [ 4, 330, .5, 1 ], [ 6, 205, .72 ], [ 7, 330, .4, 1 ], [ 10, 150, .75 ], [ 11, 205, .55 ], [ 12, 330, .55, 1 ], [ 14, 260, .6 ] ] ) atabaque( b, em( c, p ), sr, v * .62, f, s );

		} else if ( camada === 2 ) { // guitarra

			const r = TONICA + 12 + ( a > 5 ? a - 12 : a ), ac = [ r, r + 7, r + 12 ];
			if ( c % 2 === 0 ) { guitarra( b, em( c, 0 ), sr, ac, passo * 3, .9 ); for ( const p of [ 3, 4, 6, 7, 10, 11 ] ) guitarra( b, em( c, p ), sr, [ r, r + 7 ], passo * .95, .7, true ); guitarra( b, em( c, 8 ), sr, ac, passo * 2, .85 ); guitarra( b, em( c, 12 ), sr, ac, passo * 4, .85 ); }
			else { for ( const p of [ 0, 2, 3, 5, 6 ] ) guitarra( b, em( c, p ), sr, [ r, r + 7 ], passo * .95, .72, true ); guitarra( b, em( c, 8 ), sr, ac, passo * 3, .9 ); guitarra( b, em( c, 11 ), sr, ac, passo * 5, .85 ); }
			for ( const p of [ 2, 6, 9, 12, 14 ] ) agogo( b, em( c, p ), sr, .5, p % 4 === 2 ? 988 : 740 );

		} else if ( camada === 3 ) { // viola caipira em duas vozes e um sintetizador respondendo

			for ( const [ p, m, d ] of RIFF[ c % 4 ] ) { viola( b, em( c, p ), sr, 52 + m, d * passo * 1.6, .62 ); viola( b, em( c, p ) + ( sr * .006 | 0 ), sr, 52 + terca( m ), d * passo * 1.6, .46 ); }
			if ( c > 3 ) for ( const [ p, k ] of [ [ 0, 0 ], [ 3, 7 ], [ 6, 12 ], [ 8, 10 ], [ 11, 7 ], [ 14, 4 ] ] ) sinte( b, em( c, p ), sr, 64 + a + k, passo * 1.7, .34 );

		} else { // vocal de arquibancada

			voz( b, em( c, 0 ), sr, 52 + ( a > 5 ? a - 12 : a ) + 12, passo * 2.6, 'e', .9, 1.5 ); if ( c % 2 ) voz( b, em( c, 6 ), sr, 64 + ( a > 5 ? a - 12 : a ), passo * 1.6, 'e', .75, 1.5 );
			for ( const [ p, m, d, v ] of [ [ [ 8, 12, 3, 'o' ], [ 11, 10, 2, 'o' ], [ 13, 7, 3, 'o' ] ], [ [ 8, 14, 2, 'a' ], [ 10, 12, 2, 'a' ], [ 12, 10, 4, 'o' ] ], [ [ 4, 10, 4, 'o' ], [ 8, 14, 3, 'o' ], [ 11, 17, 5, 'a' ] ], [ [ 4, 16, 3, 'a' ], [ 7, 14, 1, 'a' ], [ 8, 12, 8, 'o' ] ] ][ c % 4 ] ) voz( b, em( c, p ), sr, 52 + m, d * passo * .95, v, .7 );

		}

	}
	// nivela: cada camada sai com o mesmo peso médio
	let s = 0, pico = 0; for ( let i = 0; i < n; i ++ ) { s += b[ i ] * b[ i ]; pico = Math.max( pico, Math.abs( b[ i ] ) ); }
	const g = Math.min( [ .20, .15, .125, .115, .115 ][ camada ] / Math.sqrt( s / n ), 1.05 / pico ); for ( let i = 0; i < n; i ++ ) b[ i ] *= g; return b;

}

/** Relógio de parede em segundos. O robô de teste troca por um dele */
export const parede = { agora: () => performance.now() / 1000 };

const espera = () => new Promise( ok => setTimeout( ok, 0 ) );

export class Musica {

	constructor() {

		this.ctx = null; this.bat0 = 0; this.t0 = parede.agora(); this.desvio = 0; this.bpm = ritmo.bpm; this.nivel = 0; this.volume = { musica: .8, efeitos: .9 }; this.fontes = []; this.camadas = []; this.trilhas = new Map(); this.erro = 0; this.parada = null;
		ritmo.relogio = () => this.batida() * 60 / ritmo.bpm;

	}

	// ───────────── relógio

	/** Batida que o jogador está ouvindo agora (ou estava, no instante ms do performance.now) */
	batida( ms ) { return this.bat0 + ( ( ms === undefined ? parede.agora() : ms / 1000 ) - this.t0 ) * this.bpm / 60; }
	/** Instante do WebAudio em que uma batida soa */
	quando( bat ) { return this.t0 + ( bat - this.bat0 ) * 60 / this.bpm - this.desvio; }
	mudaBpm( bpm ) { this.bat0 = this.batida(); this.t0 = parede.agora(); this.bpm = ritmo.bpm = bpm; if ( this.ctx ) this.recomeca(); }

	/** O relógio da tela segue o do som sem dar pulo */
	acerta() {

		const c = this.ctx; if ( ! c || c.state !== 'running' ) return; const d = parede.agora() - ( c.currentTime - ( c.outputLatency || c.baseLatency || 0 ) );
		if ( Math.abs( d - this.desvio ) > .12 ) { this.desvio = d; this.recomeca(); return; }
		this.erro += ( d - this.desvio - this.erro ) * .01; if ( Math.abs( this.erro ) > .006 ) { const e = this.erro * .02; this.desvio += e; this.t0 += e; this.erro -= e; }

	}

	// ───────────── som

	/** Só pode ser chamada depois de um toque na tela ou tecla */
	async liga() {

		if ( this.ctx ) { if ( this.ctx.state === 'suspended' ) await this.ctx.resume(); return; }
		const c = this.ctx = new ( globalThis.AudioContext ?? globalThis.webkitAudioContext )( { latencyHint: 'interactive' } ); c.resume?.();
		this.desvio = parede.agora() - ( c.currentTime - ( c.outputLatency || c.baseLatency || 0 ) );
		const lim = this.saida = c.createDynamicsCompressor(); Object.assign( lim.threshold, { value: - 9 } ); lim.ratio.value = 12; lim.attack.value = .002; lim.release.value = .12; lim.connect( c.destination );
		this.abafo = c.createBiquadFilter(); this.abafo.type = 'lowpass'; this.abafo.frequency.value = 20000; this.abafo.Q.value = .8; this.gMusica = c.createGain(); this.gMusica.gain.value = this.volume.musica; this.gMusica.connect( this.abafo ).connect( lim );
		this.gEfeitos = c.createGain(); this.gEfeitos.gain.value = this.volume.efeitos; this.gEfeitos.connect( lim );
		// sala curta para os efeitos não soarem secos
		const n = c.sampleRate * .7 | 0, ir = c.createBuffer( 2, n, c.sampleRate ); for ( let k = 0; k < 2; k ++ ) { const d = ir.getChannelData( k ); for ( let i = 0; i < n; i ++ ) d[ i ] = ( Math.random() * 2 - 1 ) * Math.pow( 1 - i / n, 3.2 ) * ( i < 400 ? i / 400 : 1 ); } this.sala = c.createConvolver(); this.sala.buffer = ir; const gs = c.createGain(); gs.gain.value = .16; this.sala.connect( gs ).connect( lim );
		await this.prepara(); this.recomeca();

	}

	/** Compõe as 5 camadas, uma por vez, sem travar a tela */
	async prepara( bpm = this.bpm ) {

		if ( ! this.ctx ) return; const sr = this.ctx.sampleRate; let L = this.trilhas.get( bpm ); if ( ! L ) { if ( this.trilhas.size > 1 ) this.trilhas.delete( this.trilhas.keys().next().value ); this.trilhas.set( bpm, L = [] ); }
		for ( let k = L.length; k < 5; k ++ ) { const d = escreve( k, sr, bpm ), a = this.ctx.createBuffer( 1, d.length, sr ); a.copyToChannel( d, 0 ); L.push( a ); if ( bpm === this.bpm && this.tocando ) this.entra( k ); await espera(); if ( k === 0 && ! this.tocando && bpm === this.bpm ) this.recomeca(); }

	}

	/** (Re)encaixa todas as trilhas na batida certa */
	recomeca() { if ( ! this.ctx ) return; this.fontes.forEach( f => { try { f.stop(); } catch { /* já parou */ } } ); this.fontes = []; this.tocando = true; ( this.trilhas.get( this.bpm ) ?? [] ).forEach( ( _, k ) => this.entra( k ) ); if ( ! this.trilhas.get( this.bpm )?.length ) this.prepara(); }

	entra( k ) {

		const c = this.ctx, a = this.trilhas.get( this.bpm )[ k ], g = this.camadas[ k ] ??= ( () => { const x = c.createGain(); x.gain.value = 0; const p = c.createStereoPanner?.(); if ( p ) { p.pan.value = [ 0, 0, - .22, .25, 0 ][ k ]; x.connect( p ).connect( this.gMusica ); } else x.connect( this.gMusica ); return x; } )();
		const f = c.createBufferSource(); f.buffer = a; f.loop = true; f.connect( g ); const em = c.currentTime + .03, b = this.bat0 + ( em + this.desvio - this.t0 ) * this.bpm / 60; f.start( em, ( ( b % 32 + 32 ) % 32 ) * 60 / this.bpm % a.duration ); this.fontes.push( f ); this.poeNivel( this.nivel );

	}

	/** nota da luta, de 0 a 4: quantas camadas tocam */
	poeNivel( n ) { this.nivel = n; if ( ! this.ctx ) return; const t = this.ctx.currentTime; this.camadas.forEach( ( g, k ) => { const alvo = this.parada ? 0 : k <= n ? 1 : 0; g.gain.cancelScheduledValues( t ); g.gain.setTargetAtTime( alvo, t, alvo ? .05 : .22 ); } ); }
	/** mundo lento: a música fica debaixo d'água */
	abafa( bat, f = 700 ) { if ( ! this.ctx ) return; const t = this.ctx.currentTime, q = this.abafo.frequency; q.cancelScheduledValues( t ); q.setTargetAtTime( f, t, .02 ); q.setTargetAtTime( 20000, t + bat * 60 / this.bpm, .10 ); }
	silencia( sim ) { this.parada = sim; this.poeNivel( this.nivel ); }
	poeVolume( m, e ) { this.volume = { musica: m, efeitos: e }; if ( this.ctx ) { this.gMusica.gain.value = m; this.gEfeitos.gain.value = e; } }
	dorme() { this.pausada = this.batida(); this.ctx?.suspend(); }
	acorda() { if ( this.pausada === undefined ) return; this.bat0 = this.pausada; this.t0 = parede.agora(); this.pausada = undefined; const volta = () => { if ( ! this.ctx ) return; this.desvio = parede.agora() - ( this.ctx.currentTime - ( this.ctx.outputLatency || this.ctx.baseLatency || 0 ) ); this.recomeca(); }; if ( this.ctx ) this.ctx.resume().then( volta ); }

}

export const DSP = { filtro, bumbo, caixa, palma, chimbal, atabaque, agogo, corda, guitarra, viola, sinte, voz, acaso, escreve, NOTAS_HZ };
