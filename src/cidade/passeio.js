// Passeio de teste pela cidade: anda livre, troca a hora e serve para tirar as fotos de conferência.
import * as THREE from 'three/webgpu';
import { pass, screenUV, vec2, vec4, renderOutput, smoothstep, length, saturation, hash, screenCoordinate, time } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ritmo } from '../elenco/ritmo.js';
import { CAMADA } from '../elenco/comum.js';
import { CELULAR, CAPRICHO, NITIDEZ } from '../elenco/aparelho.js';
import { Cidade, CHAO } from './cidade.js';

const $ = s => document.querySelector( s ), par = new URLSearchParams( location.search ), teste = par.has( 'teste' ), qual = + ( par.get( 'q' ) ?? CAPRICHO ); document.body.classList.toggle( 'dedo', CELULAR );
const r = new THREE.WebGPURenderer( { antialias: false, powerPreference: 'high-performance', forceWebGL: par.has( 'webgl' ) } ); document.body.prepend( r.domElement ); await r.init(); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setPixelRatio( teste ? 1 : NITIDEZ );
const cam = new THREE.PerspectiveCamera( 62, 1, .08, 1600 ); cam.layers.enable( CAMADA ); cam.layers.enable( CHAO );
const cid = await Cidade.cria( r, { hora: par.get( 'hora' ) || 'sol', qualidade: qual, aviso: v => $( '#barra i' ).style.width = `${v * 100}%` } );

const p1 = pass( cid.cena, cam, { samples: qual >= .6 ? 4 : 1 } ), c = p1.getTextureNode(), b = bloom( c, .22, .5, 2.4 ), t = renderOutput( vec4( c.rgb.add( b.rgb ), 1 ), THREE.AgXToneMapping, THREE.SRGBColorSpace ).rgb;
const s = t.sub( .5 ).mul( 1.18 ).add( .5 ).add( t.mul( t.oneMinus() ).mul( - .08 ) ).clamp(), canto = smoothstep( 1, .32, length( screenUV.sub( .5 ).mul( vec2( 1.05, 1 ) ) ) ).mul( .22 ).add( .78 ), grao = hash( screenCoordinate.x.add( screenCoordinate.y.mul( 4096 ) ).add( time.mul( 61 ).floor().mul( 97 ) ) ).sub( .5 ).mul( .012 );
const tela = new THREE.RenderPipeline( r ); tela.outputColorTransform = false; tela.outputNode = vec4( saturation( s, 1.14 ).mul( canto ).add( grao ).clamp(), 1 );
const mede = () => { r.setSize( innerWidth, innerHeight, false ); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < 1 ? 78 : 62; cam.updateProjectionMatrix(); }; addEventListener( 'resize', mede ); mede();

// ───────────── andar
const pos = cid.lugares.inicio.pos.clone(), vel = new THREE.Vector3(), tecla = new Set(), toqueV = new THREE.Vector2(); let gira = cid.lugares.inicio.rumo + Math.PI, olha = 0, voa = false, vy = 0, seguindo = true;
if ( par.has( 'pos' ) ) { const [ x, z, g ] = par.get( 'pos' ).split( ',' ).map( Number ); pos.set( x, cid.chao( x, z ), z ); gira = ( g || 0 ) * Math.PI / 180; }
addEventListener( 'keydown', e => { if ( e.repeat ) return; tecla.add( e.code ); if ( e.code === 'KeyV' ) voa = ! voa; if ( e.code === 'Space' ) { e.preventDefault(); if ( ! voa && vy === 0 ) vy = 5.2; } } ); addEventListener( 'keyup', e => tecla.delete( e.code ) ); addEventListener( 'blur', () => tecla.clear() );
let puxa = null, andou = 0; r.domElement.addEventListener( 'pointerdown', e => { puxa = { id: e.pointerId, x: e.clientX, y: e.clientY }; andou = 0; r.domElement.setPointerCapture( e.pointerId ); } );
r.domElement.addEventListener( 'pointermove', e => { if ( puxa?.id !== e.pointerId ) return; const dx = e.clientX - puxa.x, dy = e.clientY - puxa.y; andou += Math.abs( dx ) + Math.abs( dy ); gira -= dx * .004; olha = Math.max( - 1.4, Math.min( 1.4, olha - dy * .0035 ) ); puxa.x = e.clientX; puxa.y = e.clientY; } );
r.domElement.addEventListener( 'pointerup', () => { if ( andou < 6 ) { const d = cam.getWorldDirection( new THREE.Vector3() ), a = cid.raio( cam.position, d, 12 ); cid.quebra( a ? a.ponto : cam.position.clone().addScaledVector( d, 3 ), 1.8, 1 ); } puxa = null; } );
{ const q = $( '#controle' ), n = q.firstElementChild; let id = null; const mexe = e => { const c = q.getBoundingClientRect(); toqueV.set( ( e.clientX - c.x ) / c.width * 2 - 1, ( e.clientY - c.y ) / c.height * 2 - 1 ); if ( toqueV.length() > 1 ) toqueV.normalize(); n.style.transform = `translate(${toqueV.x * 44}px,${toqueV.y * 44}px)`; }; q.addEventListener( 'pointerdown', e => { id = e.pointerId; q.setPointerCapture( id ); mexe( e ); } ); q.addEventListener( 'pointermove', e => e.pointerId === id && mexe( e ) ); const solta = () => { id = null; toqueV.set( 0, 0 ); n.style.transform = ''; }; q.addEventListener( 'pointerup', solta ); q.addEventListener( 'pointercancel', solta ); }
for ( const o of document.querySelectorAll( '[data-h]' ) ) o.onclick = () => { for ( const k of document.querySelectorAll( '[data-h]' ) ) k.setAttribute( 'aria-pressed', k === o ); cid.mudaHora( o.dataset.h, 4 ); };

function anda( dt ) {

	const f = ( tecla.has( 'KeyW' ) || tecla.has( 'ArrowUp' ) ) - ( tecla.has( 'KeyS' ) || tecla.has( 'ArrowDown' ) ) - toqueV.y, l = ( tecla.has( 'KeyD' ) || tecla.has( 'ArrowRight' ) ) - ( tecla.has( 'KeyA' ) || tecla.has( 'ArrowLeft' ) ) + toqueV.x, k = ( tecla.has( 'ShiftLeft' ) || tecla.has( 'ShiftRight' ) ? 2.6 : 1 ) * ( voa ? 12 : 4.2 );
	const sn = Math.sin( gira ), cs = Math.cos( gira ), alvo = new THREE.Vector3( - sn * f + cs * l, voa ? Math.sin( olha ) * f : 0, - cs * f - sn * l ).clampLength( 0, 1 ).multiplyScalar( k ); vel.lerp( alvo, 1 - Math.exp( - dt * 11 ) ); pos.addScaledVector( vel, dt );
	if ( ! voa ) { cid.empurra( pos, .35, 1.8 ); const h = cid.chao( pos.x, pos.z, pos.y ); vy -= 14 * dt; pos.y += vy * dt; if ( pos.y <= h || ( vy < 0 && vy > - 1 && pos.y < h + .35 ) ) { pos.y += ( h - pos.y ) * Math.min( 1, dt * 18 ); if ( pos.y < h ) pos.y = h; vy = 0; } } else { pos.y = Math.max( pos.y, cid.chao( pos.x, pos.z ) + .2 ); vy = 0; }
	const passo = Math.min( 1, Math.hypot( vel.x, vel.z ) / 4 ) * ( voa ? 0 : 1 ); cam.position.set( pos.x, pos.y + 1.68 + Math.abs( Math.sin( performance.now() * .0088 ) ) * .035 * passo, pos.z ); cam.rotation.set( olha, gira, 0, 'YXZ' );

}
const ruaDe = () => { let d = 1e9, n = ''; for ( const o of cid.mapa.ruas ) for ( let i = 0; i < o.pontos.length - 1; i ++ ) { const [ ax, az ] = o.pontos[ i ], [ bx, bz ] = o.pontos[ i + 1 ], L = ( bx - ax ) ** 2 + ( bz - az ) ** 2 || 1, t = Math.max( 0, Math.min( 1, ( ( pos.x - ax ) * ( bx - ax ) + ( pos.z - az ) * ( bz - az ) ) / L ) ), q = Math.hypot( ax + ( bx - ax ) * t - pos.x, az + ( bz - az ) * t - pos.z ); if ( q < d ) { d = q; n = o.nome; } } $( '#rua' ).textContent = n || 'Perdizes'; };
let antes = performance.now(), cont = 0; const desenha = ( dt ) => { cam.updateMatrixWorld(); if ( seguindo ) cid.segue( pos ); cid.atualiza( dt, cam ); tela.render(); };
$( '#espera' ).classList.add( 'some' );

if ( teste ) {

	// fotos de conferência: posição, olhar e batida marcados na mão
	const quem = []; window.T = { THREE, cid, cam, r, pos, ritmo, quem, C: ( await import( './luz.js' ) ).C,
		async poe( id, x, z, rumo = 0 ) { const [ { Personagem }, { ELENCO }, { U } ] = await Promise.all( [ import( '../elenco/personagem.js' ), import( '../elenco/dados.js' ), import( '../elenco/materiais.js' ) ] ), p = await Personagem.carrega( id, ELENCO[ id ] ), g = new THREE.Group(); g.add( p.grupo ); g.position.set( x, cid.chao( x, z ), z ); g.rotation.y = rumo; cid.cena.add( g ); p.ambiente( cid.ambiente, 1 ); U.sol.value.copy( this.C.sol.value ); g.traverse( o => { if ( o.isMesh ) { o.castShadow = true; o.receiveShadow = true; } } ); quem.push( { p, g } ); for ( let i = 0; i < 20; i ++ ) p.atualiza( 1 / 30, cam ); },
		async foto( { de, para, fov = 62, batida = 8.02, w, h, tipo = 'image/jpeg', q = .86, passos = 3, alvo } ) {

			if ( w ) { r.setSize( w, h, false ); cam.aspect = w / h; } cam.fov = fov; cam.updateProjectionMatrix(); const y = v => v.length === 3 && v[ 2 ] !== undefined ? new THREE.Vector3( v[ 0 ], cid.chao( v[ 0 ], v[ 2 ] ) + v[ 1 ], v[ 2 ] ) : 0; cam.position.copy( y( de ) ); cam.lookAt( y( para ) ); cam.updateMatrixWorld(); seguindo = false; const a = alvo ? y( alvo ) : cam.position.clone().addScaledVector( cam.getWorldDirection( new THREE.Vector3() ), 9 ); a.y = cid.chao( a.x, a.z ) + 1; cid.segue( a );
			await cid.carregaPerto( cam.position ); const ms = b => b * 60000 / ritmo.bpm; for ( let i = passos; i >= 0; i -- ) { ritmo.atualiza( ms( batida - i * .02 ) ); for ( const o of quem ) o.p.atualiza( .01, cam ); cid.atualiza( .01, cam ); } r.info.autoReset = false; r.info.reset(); tela.render(); const i = r.info.render, M = r.info.memory, mb = v => + ( v / 1048576 ).toFixed( 1 ), rede = performance.getEntriesByType( 'resource' ).filter( e => /\/assets\//.test( e.name ) ), info = { chamadas: i.drawCalls, tri: i.triangles, texMB: mb( M.texturesSize ), malhaMB: mb( M.attributesSize + M.indexAttributesSize ), baixou: mb( rede.reduce( ( s, e ) => s + e.encodedBodySize, 0 ) ) }; const u = r.domElement.toDataURL( tipo, q ); await new Promise( k => setTimeout( k, 30 ) ); return { u, info };

		} }; document.title = 'pronto';

} else r.setAnimationLoop( ms => { const dt = Math.min( .05, ( ms - antes ) / 1000 ); antes = ms; ritmo.atualiza( ms ); anda( dt ); desenha( dt ); if ( ++ cont % 20 === 0 ) ruaDe(); } );
