// Página de teste dos inimigos (só no modo dev): ?fila mostra os 10 lado a lado, ?tipo=fake um de perto, ?chefe=print um chefe.
import '@fontsource-variable/archivo/wdth.css';
import * as THREE from 'three/webgpu';
import { ritmo } from '../elenco/ritmo.js';
import { CidadeDuble } from '../jogo/duble.js';
import { Imagem } from '../jogo/imagem.js';
import { Corpos, ROUPAS } from './corpos.js';
import { TIPOS, TIPO, CHEFES, corDoNivel, nick } from './dados.js';

const Q = new URLSearchParams( location.search ), palco = document.querySelector( '#palco' ), nomes = document.querySelector( '#nomes' ), v = new THREE.Vector3();

async function comeca() {

	const r = new THREE.WebGPURenderer( { antialias: false, forceWebGL: Q.has( 'webgl' ) } ); await r.init(); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; r.setPixelRatio( 1 ); r.setSize( innerWidth, innerHeight ); palco.append( r.domElement ); const cam = new THREE.PerspectiveCamera( 30, innerWidth / innerHeight, .06, 400 ); cam.layers.enable( 1 ); cam.layers.enable( 2 );
	const hora = Q.get( 'hora' ) ?? 'sol', cidade = await CidadeDuble.cria( r, { hora } ), img = new Imagem( r, cidade.cena, cam ); img.hora( hora, cidade.exposicao, cidade.ar );
	const tipo = Q.get( 'tipo' ), lista = tipo ? [ tipo ] : TIPOS.map( t => t.id ), roupas = lista.flatMap( t => TIPO[ t ]?.corpos ?? [ t ] ), C = await Corpos.cria( cidade.cena, { luz: cidade.luz ?? 4, roupas } ), J = window.__in = { r, cam, img, C, cidade, vivos: [], ritmo, bat: 0 };
	const poe = ( roupa, nivel, x, z, o = {} ) => { const b = C.nasce( { roupa, cor: corDoNivel( nivel ), semente: o.semente ?? Math.random(), selo: o.selo ? 1 : 0, solto: roupa === 'hacker' ? 1 : 0, escala: o.escala ?? 1, contas: roupa === 'multiconta' ? 100 : 0 } ); b.pos.set( x, 0, z ); b.rumo = o.rumo ?? 0; b.falha = .8 + nivel * .006; b.toca( o.pose ?? 'guarda', { mistura: 0, t: o.t ?? Math.random() } ); const d = document.createElement( 'div' ); d.className = 'rot' + ( J.vivos.length % 2 ? ' alto' : '' ); d.innerHTML = '<b></b><span></span>'; const c = corDoNivel( nivel ).map( k => Math.round( 255 * Math.pow( Math.min( 1, k * .85 + .15 ), 1 / 2.2 ) ) ); d.children[ 0 ].textContent = nick(); d.children[ 0 ].style.color = `rgb(${c})`; d.children[ 1 ].textContent = ( TIPO[ o.tipo ?? roupa ]?.nome ?? CHEFES[ roupa ]?.nome ?? roupa ) + ' Nv. ' + nivel; if ( o.selo ) d.children[ 0 ].insertAdjacentHTML( 'beforeend', '<i class="selo">✓</i>' ); nomes.append( d ); J.vivos.push( { b, d } ); return b; };
	J.poe = poe; J.limpa = () => { for ( const { b, d } of J.vivos ) { C.some( b ); d.remove(); } J.vivos.length = 0; };
	J.olha = ( x, y, z, ax, ay, az, fov = 30 ) => { cam.fov = fov; cam.position.set( x, y, z ); cam.lookAt( ax, ay, az ); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); };
	J.passo = dt => { ritmo.atualiza( ( J.ms = ( J.ms ?? 0 ) + dt * 1000 ) ); for ( const { b } of J.vivos ) b.passo( dt, ritmo.n + ritmo.fase, 60 / ritmo.bpm ); C.atualiza( ritmo.golpe ); };
	J.desenha = () => { img.batida.value = ritmo.golpe; img.desenha(); for ( const { b, d } of J.vivos ) { b.osso( 'head', v ); v.y += .42 * b.escala; v.project( cam ); d.style.left = ( v.x * .5 + .5 ) * innerWidth + 'px'; d.style.top = ( .5 - v.y * .5 ) * innerHeight + 'px'; } };
	if ( ! tipo ) TIPOS.forEach( ( t, i ) => poe( t.corpos[ 0 ], t.de + 3, ( i - 4.5 ) * 1.28, - .6 + ( i % 2 ) * .4, { tipo: t.id, t: i * .13, semente: ( i * .37 + .11 ) % 1 } ) ); else { poe( roupas[ 0 ], TIPO[ tipo ]?.de + 3 || CHEFES[ tipo ]?.nivel || 1, 0, 4, { tipo } ); if ( roupas[ 1 ] ) poe( roupas[ 1 ], 5, 1.1, 4, { tipo } ); }
	cidade.segue( new THREE.Vector3( 0, 0, 1 ) ); if ( tipo ) J.olha( .9, 1.5, 8.6, 0, .98, 4, 30 ); else J.olha( 0, 1.75, 10.2, 0, 1.02, - .4, 32 ); J.passo( .03 ); J.desenha(); document.title = 'pronto';
	if ( ! Q.has( 'parado' ) ) { let a = performance.now(); r.setAnimationLoop( t => { const dt = Math.min( .05, ( t - a ) / 1000 ); a = t; J.passo( dt ); J.desenha(); } ); }

}
comeca().catch( e => { console.error( e ); document.title = 'erro'; nomes.textContent = 'Não abriu: ' + ( e.message ?? e ); } );
export { ROUPAS };
