// A voz do SOUZA. O microfone é só medido aqui, na hora, para saber o volume: nada é gravado, guardado nem enviado.
// A permissão só é pedida quando o jogador solta um grito. Sem microfone, segurar o botão e soltar na batida vale o mesmo.
import { lim } from './comum.js';

/** Os quatro tamanhos de grito, de 25 em 25% do volume */
export const GRITOS = [ { nome: 'Resmungo', fator: .6 }, { nome: 'Reclamação', fator: 1 }, { nome: 'Esporro', fator: 1.6 }, { nome: 'BERRO', fator: 2.5 } ];
export const grau = n => lim( Math.floor( n * 4 ), 0, 3 );
const GUARDA = 'hate-rush-perdizes-voz', NORMAL = 3, GRITO = 2; // segundos de cada parte da calibração

export class Voz {

	constructor() {

		/** sem (ainda não pediu), pedindo, calibra, pronta, negada */
		this.estado = 'sem'; this.nivel = 0; this.baixo = - 42; this.alto = - 14; this.calibrada = false;
		/** quem desenha a tela pode ouvir a calibração: aviso( { fase: 'normal' | 'grito' | 'pronta' | 'negada', falta } ) */
		this.aviso = null;
		try { const g = JSON.parse( localStorage.getItem( GUARDA ) ); if ( g?.alto > g?.baixo ) Object.assign( this, { baixo: g.baixo, alto: g.alto, calibrada: true } ); } catch { /* sem memória: calibra de novo */ }

	}
	get pronta() { return this.estado === 'pronta'; }

	/** Pede o microfone. Chame só na hora do primeiro grito, ou num botão "testar microfone" */
	async liga() {

		if ( this.estado !== 'sem' ) return this.pronta; const m = navigator.mediaDevices; if ( ! m?.getUserMedia ) { this.estado = 'negada'; return false; } this.estado = 'pedindo';
		try {

			this.fluxo = await m.getUserMedia( { audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false }, video: false } );
			const c = this.ctx = new ( window.AudioContext ?? window.webkitAudioContext )(); await c.resume(); this.fonte = c.createMediaStreamSource( this.fluxo ); const a = this.mede = c.createAnalyser(); a.fftSize = 1024; this.fonte.connect( a ); // para aí: não vai para a caixa de som nem para lugar nenhum
			this.onda = new Float32Array( a.fftSize ); for ( const t of this.fluxo.getAudioTracks() ) t.onended = () => this.desliga(); if ( this.calibrada ) this.estado = 'pronta'; else this.calibra(); return true;

		} catch { this.desliga(); this.estado = 'negada'; this.aviso?.( { fase: 'negada', falta: 0 } ); return false; }

	}
	/** 3 segundos de voz normal e 2 de grito: viram o 0% e o 100% deste microfone */
	calibra() { if ( ! this.mede ) return; this.estado = 'calibra'; this.t = 0; this.fase = null; this.ouvido = { normal: [], grito: [] }; }
	esquece() { this.calibrada = false; try { localStorage.removeItem( GUARDA ); } catch { /* nada guardado */ } }
	desliga() { for ( const t of this.fluxo?.getTracks?.() ?? [] ) { t.onended = null; t.stop(); } this.fonte?.disconnect(); this.ctx?.close?.().catch?.( () => {} ); this.fluxo = this.fonte = this.mede = this.ctx = null; this.nivel = 0; if ( this.estado !== 'negada' ) this.estado = 'sem'; }

	/** Volume agora, em decibéis */
	db() { this.mede.getFloatTimeDomainData( this.onda ); let s = 0; for ( const x of this.onda ) s += x * x; return 10 * Math.log10( s / this.onda.length + 1e-9 ); }

	atualiza( dt ) {

		if ( ! this.mede ) return; const d = this.db();
		if ( this.estado === 'calibra' ) {

			const f = this.t < NORMAL ? 'normal' : 'grito', falta = ( f === 'normal' ? NORMAL : NORMAL + GRITO ) - this.t; if ( f !== this.fase || Math.ceil( falta ) !== this.falta ) { this.fase = f; this.falta = Math.ceil( falta ); this.aviso?.( { fase: f, falta: this.falta } ); } this.ouvido[ f ].push( d ); this.t += dt;
			if ( this.t >= NORMAL + GRITO ) { const q = ( l, k ) => l.sort( ( a, b ) => a - b )[ Math.floor( ( l.length - 1 ) * k ) ]; this.baixo = q( this.ouvido.normal, .75 ); this.alto = Math.max( q( this.ouvido.grito, .85 ), this.baixo + 9 ); this.calibrada = true; this.ouvido = null; this.estado = 'pronta'; try { localStorage.setItem( GUARDA, JSON.stringify( { baixo: this.baixo, alto: this.alto } ) ); } catch { /* só não lembra */ } this.aviso?.( { fase: 'pronta', falta: 0 } ); }

		}
		const n = lim( ( d - this.baixo ) / ( this.alto - this.baixo ) ); this.nivel = Math.max( n, this.nivel - dt * 2.6 );

	}

	/**
	 * Um grito, do botão até soltar. Chame passo() a cada quadro. n: volume agora; pico: o mais alto; naBatida: saiu no tempo.
	 * Sem microfone o volume enche em 1 batida e depois sobe e desce com a música: soltar na batida é o BERRO.
	 */
	grito( a ) {

		const eu = !! a.quem.eu && ! a.mundo.demo; if ( eu && this.estado === 'sem' && a.mundo.opcoes?.microfone !== false ) { this.aviso ??= x => a.mundo.fala?.( { normal: `Calibrando: fale normal (${x.falta})`, grito: `Agora GRITA! (${x.falta})`, pronta: 'Microfone pronto.', negada: 'Sem microfone: segure e solte na batida.' }[ x.fase ] ); this.liga(); }
		const g = { n: 0, pico: 0, naBatida: false, mic: eu && this.pronta }; let baixo = true; const noTempo = b => Math.abs( b - Math.round( b ) ) < .15;
		g.passo = () => {

			const b = Math.max( 0, a.b ); if ( g.mic ) { g.n = this.nivel; g.pico = Math.max( g.pico, g.n ); if ( baixo && g.n > .4 ) { baixo = false; g.naBatida ||= noTempo( b ); } return; }
			if ( ! eu ) { g.n = g.pico = lim( b / .9 ); g.naBatida = true; return; } if ( a.solto && g.fim ) return; g.n = g.pico = b < 1 ? b : .56 + .44 * Math.cos( ( b - 1 ) * Math.PI * 2 ); g.naBatida = noTempo( b ); if ( a.solto ) g.fim = true;

		};
		return g;

	}

}
