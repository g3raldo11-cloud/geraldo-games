// Teclado e mouse, controle e toque viram as mesmas ações. Cada aperto guarda a hora exata: é por ela que a música julga.
import { CELULAR, vibra } from '../elenco/aparelho.js';

const TECLAS = { KeyW: 'frente', ArrowUp: 'frente', KeyS: 'tras', ArrowDown: 'tras', KeyA: 'esq', ArrowLeft: 'esq', KeyD: 'dir', ArrowRight: 'dir', Space: 'pulo', ShiftLeft: 'esquiva', ShiftRight: 'esquiva', KeyF: 'defesa', KeyJ: 'leve', KeyK: 'pesado', KeyL: 'defesa', Digit1: 'p1', Digit2: 'p2', Digit3: 'p3', Digit4: 'p4', Digit5: 'p5', KeyR: 'especial', KeyQ: 'parceiro1', KeyE: 'parceiro2', KeyV: 'mic', KeyT: 'trava', Tab: 'trava', KeyP: 'pausa', Escape: 'pausa', KeyC: 'usa', Enter: 'pula' };
const PAD = { 0: 'pulo', 1: 'esquiva', 2: 'leve', 3: 'pesado', 4: 'defesa', 7: 'mic', 8: 'trava', 9: 'pausa', 12: 'usa', 13: 'baixo', 14: 'parceiro1', 15: 'parceiro2' }, PADRB = { 0: 'p1', 1: 'p2', 2: 'p3', 3: 'p4', 4: 'p5' };
const lim = ( x, a, b ) => Math.min( b, Math.max( a, x ) );

export class Entrada {

	constructor( palco ) {

		this.palco = palco; this.fila = []; this.segura = {}; this.move = { x: 0, y: 0 }; this.olha = { x: 0, y: 0 }; this.modo = CELULAR ? 'toque' : 'teclado'; this.ouve = null; this.ligada = false; this.umBotao = false; this.sens = 1; this.pad = {}; this.manche = null; this.dedoCam = null; this.trocou = null; this.antesDe = null;
		const pe = ( alvo, tipo, f, o ) => alvo.addEventListener( tipo, f, o );
		pe( window, 'keydown', e => { const a = TECLAS[ e.code ]; if ( ! a || e.ctrlKey || e.metaKey || e.altKey ) return; if ( this.ligada ) e.preventDefault(); if ( e.repeat ) return; this.troca( 'teclado' ); this.aperta( a, e.timeStamp ); } );
		pe( window, 'keyup', e => { const a = TECLAS[ e.code ]; if ( a ) this.solta( a, e.timeStamp ); } ); pe( window, 'blur', () => this.soltaTudo() );
		pe( palco, 'contextmenu', e => e.preventDefault() );
		pe( palco, 'pointerdown', e => { if ( e.pointerType === 'touch' ) { this.troca( 'toque' ); return; } this.troca( 'teclado' ); if ( this.ligada && document.pointerLockElement !== palco ) palco.requestPointerLock?.()?.catch?.( () => {} ); const a = [ 'leve', 'trava', 'pesado' ][ e.button ]; if ( a ) this.aperta( a, e.timeStamp ); } );
		pe( window, 'pointerup', e => { if ( e.pointerType !== 'touch' ) { const a = [ 'leve', 'trava', 'pesado' ][ e.button ]; if ( a ) this.solta( a, e.timeStamp ); } } );
		pe( window, 'mousemove', e => { if ( document.pointerLockElement === palco ) { this.olha.x += e.movementX * .0024 * this.sens; this.olha.y += e.movementY * .0020 * this.sens; } } );

	}

	/** Botões e direcional na tela. raiz: elemento que cobre a tela inteira no modo de toque */
	toque( raiz, manche ) {

		const B = new Map(), bola = manche.firstElementChild; const R = () => Math.max( 34, manche.offsetWidth * .36 );
		raiz.addEventListener( 'pointerdown', e => {

			if ( e.pointerType !== 'touch' && ! this.testaToque ) return; this.troca( 'toque' ); const b = e.target.closest( '[data-acao]' ); if ( e.cancelable ) e.preventDefault();
			if ( b ) { B.set( e.pointerId, b ); b.__x = e.clientX; b.__y = e.clientY; b.__cam = false; b.classList.add( 'apertado' ); this.aperta( b.dataset.acao, e.timeStamp ); return; }
			if ( e.clientX < innerWidth * .45 && ! this.manche ) { this.manche = { id: e.pointerId, x: e.clientX, y: e.clientY }; manche.style.translate = `${e.clientX}px ${e.clientY}px`; manche.classList.add( 'vivo' ); bola.style.translate = '0 0'; }
			else if ( ! this.dedoCam ) this.dedoCam = { id: e.pointerId, x: e.clientX, y: e.clientY };

		} );
		addEventListener( 'pointermove', e => {

			const m = this.manche, c = this.dedoCam; if ( m?.id === e.pointerId ) { const r = R(); let x = ( e.clientX - m.x ) / r, y = ( e.clientY - m.y ) / r; const d = Math.hypot( x, y ); if ( d > 1 ) { x /= d; y /= d; if ( d > 1.6 ) { m.x = e.clientX - x * r * 1.6; m.y = e.clientY - y * r * 1.6; manche.style.translate = `${m.x}px ${m.y}px`; } } m.vx = x; m.vy = - y; bola.style.translate = `${x * r}px ${y * r}px`; }
			else if ( c?.id === e.pointerId ) { this.olha.x += ( e.clientX - c.x ) * .0062 * this.sens; this.olha.y += ( e.clientY - c.y ) * .0046 * this.sens; c.x = e.clientX; c.y = e.clientY; }
			else { const b = B.get( e.pointerId ); if ( ! b ) return; const dx = e.clientX - b.__x, dy = e.clientY - b.__y; if ( ! b.__cam && Math.hypot( dx, dy ) < 14 ) return; if ( b.__cam ) { this.olha.x += dx * .0062 * this.sens; this.olha.y += dy * .0046 * this.sens; } b.__cam = true; b.__x = e.clientX; b.__y = e.clientY; } // o dedo que apertou também arrasta a câmera

		} );
		const fim = e => { if ( this.manche?.id === e.pointerId ) { this.manche = null; manche.classList.remove( 'vivo' ); manche.style.translate = ''; bola.style.translate = '0 0'; } if ( this.dedoCam?.id === e.pointerId ) this.dedoCam = null; const b = B.get( e.pointerId ); if ( b ) { B.delete( e.pointerId ); b.classList.remove( 'apertado' ); this.solta( b.dataset.acao, e.timeStamp ); } }; addEventListener( 'pointerup', fim ); addEventListener( 'pointercancel', fim );
		raiz.addEventListener( 'contextmenu', e => e.preventDefault() ); addEventListener( 'gesturestart', e => e.preventDefault() ); // sem menu no toque longo e sem zoom de dois dedos
		raiz.addEventListener( 'touchstart', e => { if ( e.cancelable ) e.preventDefault(); }, { passive: false } );

	}

	troca( modo ) { if ( modo !== this.modo ) { this.modo = modo; this.trocou?.( modo ); } }
	/** ouve: quem quiser a próxima ação na hora (menu, calibração) devolve true para ela não ir para a luta */
	aperta( a, ms = performance.now() ) { this.segura[ a ] = true; if ( this.ouve?.( a, ms ) ) return; if ( this.umBotao && ( a === 'leve' || a === 'pesado' ) ) a = 'tudo'; if ( this.fila.length < 12 ) this.fila.push( { a, ms } ); }
	solta( a, ms = performance.now() ) { this.segura[ a ] = false; this.fila.push( { a: '-' + a, ms } ); }
	soltaTudo() { this.segura = {}; this.manche = null; this.dedoCam = null; }

	/** Lê o controle e junta tudo na direção do quadro. Chame uma vez por quadro */
	atualiza( dt ) {

		const s = this.segura, M = this.move; let x = ( s.dir ? 1 : 0 ) - ( s.esq ? 1 : 0 ), y = ( s.frente ? 1 : 0 ) - ( s.tras ? 1 : 0 ); const d = Math.hypot( x, y ); if ( d > 1 ) { x /= d; y /= d; }
		if ( this.manche?.vx !== undefined ) { x = this.manche.vx; y = this.manche.vy; const q = Math.hypot( x, y ), k = q < .18 ? 0 : 1; x *= k; y *= k; }
		const g = navigator.getGamepads?.() ?? []; let p = null; for ( const k of g ) if ( k?.connected && ( ! p || k.timestamp > p.timestamp ) ) p = k;
		if ( p ) {

			const ms = p.timestamp > 0 ? p.timestamp : performance.now(), e = i => Math.abs( p.axes[ i ] ?? 0 ) < .16 ? 0 : p.axes[ i ], rb = p.buttons[ 5 ]?.pressed; if ( e( 0 ) || e( 1 ) ) { x = e( 0 ); y = - e( 1 ); this.troca( 'controle' ); }
			const cx = e( 2 ), cy = e( 3 ); this.olha.x += cx * Math.abs( cx ) * 3.4 * dt * this.sens; this.olha.y += cy * Math.abs( cy ) * 2.2 * dt * this.sens;
			const os2 = p.buttons[ 10 ]?.pressed && p.buttons[ 11 ]?.pressed; if ( os2 && ! this.pad.os2 ) { this.troca( 'controle' ); this.aperta( 'especial', ms ); } else if ( ! os2 && this.pad.os2 ) this.solta( 'especial', ms ); this.pad.os2 = os2;
			for ( let i = 0; i < p.buttons.length; i ++ ) { const v = p.buttons[ i ].pressed || p.buttons[ i ].value > .5; if ( v && ! this.pad[ i ] ) { const a = rb && PADRB[ i ] || PAD[ i ]; this.pad[ i ] = a ?? true; if ( a ) { this.troca( 'controle' ); this.aperta( a, ms ); } } else if ( ! v && this.pad[ i ] ) { if ( this.pad[ i ] !== true ) this.solta( this.pad[ i ], ms ); this.pad[ i ] = false; } } this.gp = p;

		}
		M.x = lim( x, - 1, 1 ); M.y = lim( y, - 1, 1 );

	}

	/** Tremidinha no controle ou no celular */
	vibra( forte, ms, certo = true ) { if ( this.semVibra ) return; if ( this.modo === 'controle' ) this.gp?.vibrationActuator?.playEffect?.( 'dual-rumble', { duration: ms, strongMagnitude: forte, weakMagnitude: Math.min( 1, forte * 1.4 ) } )?.catch?.( () => {} ); else if ( this.modo === 'toque' && certo ) vibra( Math.round( 10 + forte * 34 ) ); }

}
