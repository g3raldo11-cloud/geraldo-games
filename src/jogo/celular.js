// O que o celular precisa para virar um videogame: tela cheia deitada, som mesmo no silencioso e tela que não apaga.
import { CELULAR } from '../elenco/aparelho.js';

const IPHONE = /iPhone|iPod/.test( navigator.userAgent ); let vela = null, dentro = false;

async function acesa() {

	if ( vela || document.hidden || ! navigator.wakeLock ) return;
	try { vela = await navigator.wakeLock.request( 'screen' ); vela.addEventListener( 'release', () => { vela = null; } ); } catch { /* bateria no fim: o aparelho manda */ }

}

/** Tela cheia e travada deitada onde o navegador deixa. O iPhone só faz isso com o jogo na Tela de Início */
export async function telaCheia() {

	const r = document.documentElement, pede = r.requestFullscreen ?? r.webkitRequestFullscreen; if ( ! pede || matchMedia( '(display-mode: fullscreen), (display-mode: standalone)' ).matches ) return;
	try { if ( ! document.fullscreenElement ) await pede.call( r, { navigationUI: 'hide' } ); await screen.orientation?.lock?.( 'landscape' ); } catch { /* sem tela cheia ou sem trava: o aviso de deitar resolve */ }

}

/** Chame de dentro do toque do dedo: sem isso o navegador recusa tudo */
export function aoEntrar() {

	dentro = true; try { if ( navigator.audioSession ) navigator.audioSession.type = 'playback'; } catch { /* navegador antigo */ } // com a chave do iPhone no silencioso, a música toca como a de um vídeo
	acesa(); if ( CELULAR ) telaCheia();

}

/** O aviso de deitar o aparelho. emPe: chamado quando a pessoa levanta o celular no meio do jogo */
export function vigia( emPe ) {

	document.addEventListener( 'visibilitychange', () => { if ( dentro ) acesa(); } ); if ( ! CELULAR ) return; const g = document.createElement( 'button' ), b = document.createElement( 'b' ), s = document.createElement( 'span' ), i = document.createElement( 'i' ); g.type = 'button'; g.className = 'girar'; b.textContent = 'Deite o celular para jogar';
	s.textContent = IPHONE ? 'Não virou? Solte a trava de rotação na Central de Controle.' : 'Ou toque aqui para virar sozinho.'; g.append( i, b, s ); g.addEventListener( 'click', () => { if ( ! IPHONE ) telaCheia(); } ); document.body.append( g );
	matchMedia( '(orientation: portrait)' ).addEventListener( 'change', e => { if ( e.matches ) emPe?.(); } );

}
