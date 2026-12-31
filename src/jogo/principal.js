// HATE RUSH Perdizes, a luta: junta música, personagem, haters, câmera e tela, e roda o quadro.
import '@fontsource-variable/archivo/wdth.css';
import './jogo.css';
import * as THREE from 'three/webgpu';
import { ELENCO, GRADE } from '../elenco/dados.js';
import { Personagem } from '../elenco/personagem.js';
import { RAIZ } from '../elenco/comum.js';
import { ritmo } from '../elenco/ritmo.js';
import { U } from '../elenco/materiais.js';
import { Musica, parede } from './musica.js';
import { Som } from './som.js';
import { Entrada } from './entrada.js';
import { golpes } from './golpes.js';
import { Multidao } from './multidao.js';
import { Mundo } from './mundo.js';
import { Jogador } from './jogador.js';
import { CameraAcao } from './camera.js';
import { Imagem } from './imagem.js';
import { Fx } from './fx.js';
import { Hud } from './hud.js';
import { Arena } from './arena.js';
import { CidadeDuble, PoderesDuble } from './duble.js';

const $ = s => document.querySelector( s ), Q = new URLSearchParams( location.search ), TESTE = import.meta.env.DEV && Q.has( 'teste' ), palco = $( '#palco' ), capa = $( '#capa' ), J = { TESTE };
const ids = Object.keys( ELENCO ), id = ids.includes( location.hash.slice( 1 ) ) ? location.hash.slice( 1 ) : ( GRADE?.[ 0 ] ?? 'joseph' );
addEventListener( 'hashchange', () => location.reload() );

function abreCapa() {

	const D = ELENCO[ id ]; D.tinta.forEach( ( c, i ) => document.documentElement.style.setProperty( '--t' + ( i + 1 ), c ) ); document.documentElement.dataset.modo = J.entrada.modo;
	capa.innerHTML = `<img alt="" src="${RAIZ}assets/tela/retrato/${id}.webp"><div class="capa-t"><h1></h1><p class="sub"></p><dl></dl><div class="barra"><i></i></div><button class="entrar" type="button" hidden>ENTRAR AO VIVO</button></div>`; capa.querySelector( 'h1' ).textContent = D.nome; capa.querySelector( '.sub' ).textContent = D.classe ?? D.tipo;
	for ( const [ t, d ] of [ [ 'Clique', 'golpe leve, 1 batida' ], [ 'Botão direito', 'golpe pesado, 2 batidas' ], [ 'Shift', 'esquiva' ], [ 'F', 'defesa' ], [ '1 a 5', 'poderes' ], [ 'R', 'especial com o HYPE cheio' ] ] ) { const a = document.createElement( 'dt' ), b = document.createElement( 'dd' ); a.textContent = t; b.textContent = d; capa.querySelector( 'dl' ).append( a, b ); }
	const g = document.createElement( 'div' ); g.className = 'girar'; g.textContent = 'Deite o celular para jogar'; document.body.append( g );

}

async function comeca() {

	J.entrada = new Entrada( palco ); abreCapa(); const barra = capa.querySelector( '.barra i' ), parte = {}, avisa = ( k, peso ) => f => { parte[ k ] = f * peso; barra.style.scale = Math.min( 1, Object.values( parte ).reduce( ( a, b ) => a + b, 0 ) ) + ' 1'; };
	const r = J.r = new THREE.WebGPURenderer( { antialias: false, powerPreference: 'high-performance', forceWebGL: Q.has( 'webgl' ) } ); await r.init(); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; palco.append( r.domElement ); const cam = J.cam = new THREE.PerspectiveCamera( 48, 1, .06, 600 ); cam.layers.enable( 1 ); cam.layers.enable( 2 );
	J.pr = Math.min( devicePixelRatio, J.entrada.modo === 'toque' ? 1.35 : 1.5 ); const mede = () => { r.setPixelRatio( J.pr ); r.setSize( innerWidth, innerHeight ); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; mede(); addEventListener( 'resize', mede );
	const musica = J.musica = new Musica(), sons = new Som( musica ), hora = Q.get( 'hora' ) ?? 'sol';
	const [ cidade, pers ] = await Promise.all( [ CidadeDuble.cria( r, { hora, aviso: avisa( 'cidade', .35 ) } ), Personagem.carrega( id, ELENCO[ id ], avisa( 'pers', .35 ) ) ] ); J.cidade = cidade;
	const [ multidao ] = await Promise.all( [ Multidao.cria( cidade.cena, avisa( 'haters', .2 ) ), golpes.prepara( pers ) ] );
	const fx = new Fx( cidade.cena, cidade.luz ?? 4 ), imagem = J.imagem = new Imagem( r, cidade.cena, cam ); imagem.hora( hora, cidade.exposicao, cidade.ar ); const camera3 = new CameraAcao( cam, cidade );
	const M = J.mundo = new Mundo( { renderer: r, cidade, camera: cam, camera3, musica, sons, fx, imagem, multidao, entrada: J.entrada } ); cidade.cena.add( pers.grupo ); pers.ambiente( cidade.ambiente ); const eu = J.eu = new Jogador( M, pers ); M.jogador = eu; M.lutadores.push( eu ); const L = cidade.lugares.inicio; eu.pos.copy( L.pos ); eu.rumo = L.rumo; camera3.atras( L.rumo ); camera3.foco.copy( L.pos ).setY( L.pos.y + 1.4 );
	M.poderes = new PoderesDuble( M ); await M.poderes.prepara( id ); const hud = J.hud = new Hud( $( '#hud' ), $( '#toque' ), M ); M.hud = hud; hud.veste( eu, 1 ); J.entrada.trocou = m => hud.modo( m ); J.entrada.toque( $( '#toque' ), $( '#toque .manche' ) );
	M.perdeu = () => { hud.grande( 'CAIU A CONEXÃO', 'Voltando em 2 segundos', 2, 'ruim' ); M.roteiro?.caiu?.(); musica.abafa( 3, 500 ); const t = M.t; const volta = () => { if ( M.t - t < 2 ) { M.emBatidas( .25, volta ); return; } eu.volta( cidade.lugares.inicio.pos ); M.roteiro?.voltou?.(); }; M.emBatidas( 1, volta ); };
	avisa( 'fim', .1 )( 1 ); quadro( 1 / 60 ); if ( ! TESTE ) r.setAnimationLoop( laco ); const bt = capa.querySelector( '.entrar' ); capa.querySelector( '.barra' ).hidden = true; bt.hidden = false;
	const entra = () => { if ( J.dentro ) return; J.dentro = true; J.entrada.ouve = null; J.entrada.ligada = true; J.entrada.fila.length = 0; musica.liga().then( () => sons.aquece() ); capa.classList.add( 'saindo' ); setTimeout( () => { capa.hidden = true; }, 460 ); $( '#hud' ).hidden = false; hud.modo( J.entrada.modo ); M.roteiro = new Arena( M ); if ( J.entrada.modo === 'toque' ) document.documentElement.requestFullscreen?.( { navigationUI: 'hide' } )?.then?.( () => screen.orientation?.lock?.( 'landscape' ).catch( () => {} ) )?.catch?.( () => {} ); };
	J.entra = entra; bt.addEventListener( 'click', entra ); J.entrada.ouve = a => { if ( a !== 'pausa' ) entra(); return true; }; bt.focus( { preventScroll: true } ); document.addEventListener( 'visibilitychange', () => { if ( document.hidden && J.dentro ) pausa( true ); } ); document.title = 'pronto'; if ( TESTE ) window.__jogo = J; setTimeout( () => { if ( ! TESTE ) document.title = ELENCO[ id ].nome + ' ao vivo: HATE RUSH Perdizes'; }, 50 );

}

// ───────────── pausa simples

let painel = null;
function pausa( sim ) {

	if ( ! J.dentro || sim === !! painel ) return; const M = J.mundo; if ( sim ) { M.pausado = true; J.musica.dorme(); document.exitPointerLock?.(); painel = document.createElement( 'div' ); painel.className = 'painel'; painel.innerHTML = '<h2>JÁ VOLTO</h2><button class="op" type="button">Continuar</button><button class="op" type="button">Tela cheia</button><a class="op" href="./index.html">Trocar de personagem</a>'; const [ a, b ] = painel.querySelectorAll( 'button' ); a.onclick = () => pausa( false ); b.onclick = () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); }; painel.querySelector( 'a' ).href = './index.html#' + id; document.body.append( painel ); a.focus(); J.entrada.ligada = false; J.entrada.ouve = ac => { if ( ac === 'pausa' ) pausa( false ); return true; }; }
	else { painel.remove(); painel = null; J.musica.acorda(); M.pausado = false; J.entrada.ligada = true; J.entrada.ouve = null; J.entrada.soltaTudo(); }

}

// ───────────── quadro

let antes = 0; const olha0 = { x: 0, y: 0 };
function laco( ms ) { const dt = Math.min( .05, ( ms - antes ) / 1000 || 1 / 60 ); antes = ms; quadro( dt ); }

function quadro( dt, desenha = true ) {

	const M = J.mundo, E = J.entrada, j = J.eu, c = M.camera3; if ( ! M.pausado ) {

		E.atualiza( dt ); const m = E.move, n = Math.hypot( m.x, m.y ), d = j.dir; const s = Math.sin( c.giro ), k = Math.cos( c.giro ); d.n = J.dentro ? Math.min( 1, n ) : 0; if ( n > .01 ) { d.x = ( s * m.y - k * m.x ) / n; d.z = ( k * m.y + s * m.x ) / n; }
		if ( J.dentro ) for ( const a of E.fila ) { if ( a.a === 'pausa' ) { E.fila.length = 0; pausa( true ); break; } if ( a.a[ 0 ] === '-' ) j.solta( a.a.slice( 1 ) ); else if ( a.a !== 'mic' && ! a.a.startsWith( 'parceiro' ) ) j.aperta( a.a, J.musica.batida( a.ms ) - j.calibra / 1000 / M.spb ); else M.acao?.( a.a ); } E.fila.length = 0; if ( M.pausado ) return;
		M.passo( dt ); if ( ! J.dentro ) c.giro += dt * .12; c.atualiza( dt, M.bat, j, J.dentro ? E.olha : olha0, j.trava, M.briga, ritmo.golpe ); U.batida.value = ritmo.golpe; M.cidade.atualiza( dt, J.cam ); M.cidade.segue( j.pos ); for ( const l of M.lutadores ) if ( l.pers ) { l.pers.rosto( dt, J.cam ); l.pers.carga?.passo( l.pers.t ); } if ( J.dentro ) J.hud.atualiza( dt );

	}
	if ( desenha ) J.imagem.desenha();

}
Object.assign( J, { quadro, pausa, parede, ritmo } );
comeca().catch( e => { console.error( e ); capa.innerHTML = '<p class="abrindo"></p>'; capa.firstChild.textContent = 'O jogo não abriu: ' + ( e.message ?? e ) + '. Recarregue a página.'; } );
