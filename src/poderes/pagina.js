// Página de teste dos poderes: poderes.html?id=joseph&i=0 (só no modo dev). Repete o poder na batida, em cima de haters infláveis.
import * as THREE from 'three/webgpu';
import '@fontsource-variable/archivo/wdth.css';
import { ELENCO } from '../elenco/dados.js';
import { Personagem, CAMADA } from '../elenco/personagem.js';
import { Cenario } from '../elenco/cenario.js';
import { Quadro } from '../elenco/quadro.js';
import { ritmo } from './comum.js';
import { demonstra } from './poderes.js';

const Q = new URLSearchParams( location.search ), $ = s => document.querySelector( s ), foto = Q.has( 'foto' );
const r = new THREE.WebGPURenderer( { antialias: false, forceWebGL: Q.has( 'gl' ) } ); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; $( '#palco' ).append( r.domElement ); await r.init();
const cen = new Cenario( r ), cam = new THREE.PerspectiveCamera( 24, 16 / 9, .05, 600 ); await document.fonts.load( '900 40px "Archivo Variable"' ).catch( () => 0 ); await cen.monta(); await new Promise( f => setTimeout( f, 700 ) );
const quad = new Quadro( r, cen, cam ), elenco = {}; let per = null, demo = null, id = Q.get( 'id' ) ?? 'joseph', i = + ( Q.get( 'i' ) ?? 0 ), ms = 0, hora = Q.get( 'hora' ) ?? 'sol';
const tamanho = () => { const w = innerWidth, h = innerHeight; r.setPixelRatio( Math.min( devicePixelRatio, 1.5 ) ); r.setSize( w, h ); cam.aspect = w / h; cam.updateProjectionMatrix(); }; tamanho(); addEventListener( 'resize', tamanho );

async function escolhe( novo, k, h = hora ) {

	demo?.para(); demo = null; if ( per ) per.grupo.visible = false; id = novo; i = k; per = elenco[ id ] ??= await Personagem.carrega( id, ELENCO[ id ] ); if ( ! per.grupo.parent ) cen.cena.add( per.grupo );
	if ( ! cen.h || hora !== h || ! per.temAmbiente ) { hora = h; quad.hora( await cen.poeHora( hora, per.altura ) ); for ( const n in elenco ) elenco[ n ].temAmbiente = false; } per.ambiente( cen.ambienteP, 1 ); per.temAmbiente = true; per.grupo.visible = true; per.giro = 0; per.grupo.position.set( 0, 0, 0 );
	quad.f.foco.value = 7; quad.f.alcance.value = 9; quad.f.borrao.value = 3 * innerHeight / 1080; demo = await demonstra( per, i, cen.cena, cam, { renderer: r, tela: quad.f, ambienta: p => p.ambiente( cen.ambienteP, 1 ), nota: Q.get( 'nota' ) ?? 'PERFEITO', laco: ! foto, espera: 1 } ); botoes(); return demo;

}
function botoes() {

	if ( foto ) return; const P = [ ...ELENCO[ id ].poderes, [ ELENCO[ id ].especial[ 0 ], 0, ELENCO[ id ].especial[ 1 ] ] ]; $( '#texto' ).textContent = P[ i ][ 2 ]; const faz = ( ul, l ) => ul.replaceChildren( ...l.map( ( [ t, liga, f ] ) => { const li = document.createElement( 'li' ), b = document.createElement( 'button' ); b.type = 'button'; b.textContent = t; b.setAttribute( 'aria-pressed', liga ); b.onclick = f; li.append( b ); return li; } ) );
	faz( $( '#poderes' ), P.map( ( p, k ) => [ p[ 0 ], k === i, () => troca( id, k ) ] ) ); faz( $( '#elenco' ), Object.entries( ELENCO ).map( ( [ n, d ] ) => [ d.nome, n === id, () => troca( n, 0 ) ] ) );

}
const troca = ( n, k ) => { history.replaceState( null, '', `?id=${n}&i=${k}&hora=${hora}` ); return escolhe( n, k ).catch( e => { $( '#texto' ).textContent = 'Este ainda não está pronto: ' + n; console.error( e ); } ); };
addEventListener( 'keydown', e => { const k = '123456'.indexOf( e.key ); if ( k >= 0 ) troca( id, k ); } );

/** Um passo do tempo, sem desenhar */
function passo( dt ) { ms += dt * 1000; ritmo.atualiza( ms ); const p = demo?.palco, d = p ? p.passoDe( dt ) : dt; per.atualiza( d, cam ); demo?.atualiza( dt ); cen.segue( per, dt ); }
function desenha() { const d = cam.position.distanceTo( per.grupo.position ); quad.f.foco.value = d; quad.f.alcance.value = 7 + d * .4; quad.desenha(); }

await escolhe( id, i ); $( '#aviso' ).hidden = true; $( '#barra' ).hidden = foto; document.title = 'pronto';
if ( foto ) Object.assign( window, { POD: { THREE, r, cen, quad, cam, passo, desenha, escolhe, ritmo, CAMADA, tamanho: ( w, h ) => { r.setPixelRatio( 1 ); r.setSize( w, h ); cam.aspect = w / h; cam.updateProjectionMatrix(); quad.f.borrao.value = 3 * h / 1080; }, get per() { return per; }, get demo() { return demo; } } } );
else { let antes = performance.now(); r.setAnimationLoop( t => { const dt = Math.min( .05, ( t - antes ) / 1000 ); antes = t; passo( dt ); desenha(); } ); }
