// O que o celular precisa para virar um videogame: tela cheia deitada, som mesmo no silencioso e tela que não apaga.
import { CELULAR } from '../elenco/aparelho.js';

let vela = null, dentro = false;

async function acesa() {

	if ( vela || document.hidden || ! navigator.wakeLock ) return;
	try { vela = await navigator.wakeLock.request( 'screen' ); vela.addEventListener( 'release', () => { vela = null; } ); } catch { /* bateria no fim: o aparelho manda */ }

}

/** Tela cheia e travada deitada onde o navegador deixa. O iPhone só faz isso com o jogo na Tela de Início */
export async function telaCheia() {

	const r = document.documentElement, pede = r.requestFullscreen ?? r.webkitRequestFullscreen; if ( ! pede || matchMedia( '(display-mode: fullscreen), (display-mode: standalone)' ).matches ) return;
	try { if ( ! document.fullscreenElement ) await pede.call( r, { navigationUI: 'hide' } ); await screen.orientation?.lock?.( 'landscape' ); } catch { /* sem tela cheia ou sem trava: a página já vira sozinha */ }

}

/** Chame de dentro do toque do dedo: sem isso o navegador recusa tudo */
export function aoEntrar() {

	dentro = true; try { if ( navigator.audioSession ) navigator.audioSession.type = 'playback'; } catch { /* navegador antigo */ } // com a chave do iPhone no silencioso, a música toca como a de um vídeo
	acesa(); if ( CELULAR ) telaCheia();

}

/** Com o celular em pé o jogo já aparece virado: este aviso só passa e some. emPe: chamado quando a pessoa levanta o celular no meio do jogo */
export function vigia( emPe ) {

	document.addEventListener( 'visibilitychange', () => { if ( dentro ) acesa(); } ); if ( ! CELULAR ) return; const avisa = () => { const g = document.createElement( 'div' ); g.className = 'girar'; g.setAttribute( 'role', 'status' ); g.append( document.createElement( 'i' ), 'Vire o celular' ); document.documentElement.append( g ); setTimeout( () => g.remove(), 2500 ); };
	const m = matchMedia( '(orientation: portrait)' ); if ( m.matches ) avisa(); m.addEventListener( 'change', e => { if ( ! e.matches ) return; avisa(); if ( dentro ) emPe?.(); } );

}
