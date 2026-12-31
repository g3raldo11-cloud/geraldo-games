// A luta é sempre deitada. Com o celular em pé a página vira sozinha: quem joga só vira o aparelho na mão,
// mesmo com o giro travado ou dentro de um aplicativo que não gira.
import { CELULAR } from '../elenco/aparelho.js';

/** tamanho da tela na conta do jogo (sempre deitada) */
export const TELA = { w: innerWidth, h: innerHeight, virada: false };
const raiz = document.documentElement;
function mede() {

	const v = CELULAR && innerHeight > innerWidth; if ( v !== TELA.virada ) raiz.classList.toggle( 'virada', TELA.virada = v );
	TELA.w = v ? innerHeight : innerWidth; TELA.h = v ? innerWidth : innerHeight;

}
mede(); addEventListener( 'resize', mede ); new ResizeObserver( mede ).observe( raiz );

/** onde o dedo está, na conta do jogo */
export const ponto = e => TELA.virada ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY };
/** a caixa de um elemento, na conta do jogo */
export const caixa = r => TELA.virada ? { left: r.top, top: innerWidth - r.right, width: r.height, height: r.width } : r;
