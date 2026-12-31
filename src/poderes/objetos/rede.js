// As coisas de rede social do CAVALO: o post absurdo, o painel do assunto do momento e a ferradura.
import * as THREE from 'three/webgpu';
import { chapa, cx, cil, letra, metal, plastico, pintado, poe, aceso } from '../../elenco/armas.js';
import { VOLTA } from '../comum.js';
import { papel, tinta } from './tinta.js';
import { junta } from './junta.js';

/** Opinião que ninguém pediu. Só comida: briga boba */
export const ABSURDOS = [ [ 'BOLACHA E BISCOITO', 'SÃO A MESMA COISA.' ], [ 'PIZZA BOA É FRIA', 'E COM FEIJÃO.' ], [ 'CAFÉ BOM MESMO', 'É O DE ONTEM.' ], [ 'FEIJÃO VAI POR CIMA', 'DO SORVETE. SEMPRE.' ] ];
const ferro = ( r = 1 ) => { const s = new THREE.Shape(), n = 30, L = .62; for ( let i = 0; i <= n; i ++ ) { const a = L + ( VOLTA - 2 * L ) * i / n - Math.PI / 2; s[ i ? 'lineTo' : 'moveTo' ]( Math.cos( a ) * r * .92, Math.sin( a ) * r ); } for ( let i = n; i >= 0; i -- ) { const a = L * 1.12 + ( VOLTA - 2.24 * L ) * i / n - Math.PI / 2; s.lineTo( Math.cos( a ) * r * .56, Math.sin( a ) * r * .64 ); } s.closePath(); for ( let i = 0; i < 6; i ++ ) { const a = 1.25 + i * ( VOLTA - 2.5 ) / 5 - Math.PI / 2, h = new THREE.Path(); h.absarc( Math.cos( a ) * r * .75, Math.sin( a ) * r * .82, r * .05, 0, VOLTA, true ); s.holes.push( h ); } return s; };
export function ferradura() { const g = new THREE.Group(); poe( g, chapa( ferro( .30 ), .06, .016, 3 ), metal( '#c98a3a', .26 ) ); return junta( g ); }

const icone = ( x, px, py, t, cor, d ) => { x.save(); x.translate( px, py ); x.scale( t, t ); x.fillStyle = x.strokeStyle = cor; x.lineWidth = .18; x.lineCap = x.lineJoin = 'round'; const p = new Path2D( d ); x.fill( p ); x.restore(); };
const CORACAO = 'M0 .9C-1.5-.1-.9-1.1 0-.45.9-1.1 1.5-.1 0 .9Z', BALAO = 'M-.9-.7H.9V.45H.1L-.4.95V.45H-.9Z', RAIO = 'M.2-1L-.65.15H-.05L-.25 1 .65-.25H.08Z';
/** Post em pé no chão, do tamanho de uma porta. `.escreve( [ linha, linha ] )` troca o texto na mesma textura */
export function post() {

	const W = 768, H = 560, K = { c: null }, t = papel( W, H, ( x, w, h ) => { K.x = x; K.w = w; K.h = h; } ), g = new THREE.Group();
	const pinta = ( [ a, b ] ) => { const { x, w, h } = K; x.fillStyle = '#fbf8f1'; x.fillRect( 0, 0, w, h ); x.fillStyle = '#ff8a1f'; x.beginPath(); x.arc( 86, 84, 52, 0, 7 ); x.fill(); x.save(); x.translate( 86, 92 ); x.strokeStyle = '#fff'; x.lineWidth = 15; x.beginPath(); x.arc( 0, - 8, 25, 2.3, 7.1 ); x.stroke(); x.restore(); letra( x, 'cavalo', 158, 66, 50, '#1b1720', { a: 'left' } ); letra( x, 'agora mesmo', 158, 112, 30, '#8b8590', { a: 'left', p: 600 } ); const cabe = ( s, y ) => { let n = 78; x.font = `900 ${n}px "Archivo Variable", "Arial Black", sans-serif`; while ( x.measureText( s ).width > w - 72 && n > 30 ) { n -= 3; x.font = `900 ${n}px "Archivo Variable", "Arial Black", sans-serif`; } letra( x, s, 36, y, n, '#1b1720', { a: 'left' } ); }; cabe( a, 236 ); cabe( b, 326 ); x.fillStyle = '#e8e2d6'; x.fillRect( 30, 418, w - 60, 4 ); icone( x, 82, 484, 28, '#e0301f', CORACAO ); letra( x, '3', 142, 488, 42, '#8b8590', { p: 700 } ); icone( x, 262, 484, 28, '#ff8a1f', BALAO ); letra( x, '98 MIL', 390, 488, 42, '#ff5a1f' ); icone( x, 566, 484, 30, '#1b1720', RAIO ); letra( x, 'TRETA', 662, 488, 42, '#1b1720' ); t.needsUpdate = true; };
	pinta( ABSURDOS[ 0 ] ); const m = pintado( t, .32, { verniz: .4 } ); poe( g, cx( 1.62, 1.20, .09, .04 ), plastico( '#fbf8f1', .32, .4 ) ); for ( const s of [ 1, - 1 ] ) poe( g, new THREE.PlaneGeometry( 1.52, 1.108 ), m, 0, 0, s * .0465, 0, s > 0 ? 0 : Math.PI ); poe( g, cx( 1.70, .05, .13, .02 ), tinta( '#ff8a1f', .5 ), 0, - .62, 0 ); const r = junta( g ); r.escreve = pinta; return r;

}
/** Painel gigante do assunto do momento, com pernas de andaime e lâmpadas */
export function painel() {

	const g = new THREE.Group(), aco = metal( '#5a5f68', .4 ), luz = aceso( '#ffd98a', 2.6 ), t = papel( 1024, 448, ( x, w, h ) => { const d = x.createLinearGradient( 0, 0, 0, h ); d.addColorStop( 0, '#ff8a1f' ); d.addColorStop( 1, '#ff4a1a' ); x.fillStyle = d; x.fillRect( 0, 0, w, h ); x.fillStyle = 'rgba(0,0,0,.10)'; for ( let i = 0; i < 12; i ++ ) { x.beginPath(); x.moveTo( i * 96, 0 ); x.lineTo( i * 96 + 48, 0 ); x.lineTo( i * 96 - 60, h ); x.lineTo( i * 96 - 108, h ); x.fill(); } letra( x, 'ASSUNTO DO MOMENTO', w / 2, 84, 80, '#fff' ); x.fillStyle = '#1b1720'; x.fillRect( 60, 146, w - 120, 196 ); letra( x, '#CAVALOFALOU', w / 2, 400, 64, '#ffe9a8' ); } );
	poe( g, cx( 6.6, 2.95, .22, .06 ), plastico( '#241d22', .5 ), 0, 3.35, 0 ); poe( g, new THREE.PlaneGeometry( 6.35, 2.74 ), pintado( t, .4, { luz: .22 } ), 0, 3.35, .115 ); for ( const s of [ - 1, 1 ] ) { poe( g, cil( .07, .07, 2.2, 14 ), aco, s * 2.3, .95, - .05 ); poe( g, cil( .05, .05, 2.5, 12 ).rotateZ( s * .5 ), aco, s * 1.75, .95, - .08 ); } for ( let i = 0; i < 22; i ++ ) { const u = i / 22 * 2 * ( 6.6 + 2.95 ), p = u < 6.6 ? [ u - 3.3, 4.86 ] : u < 9.55 ? [ 3.34, 4.83 - ( u - 6.6 ) ] : u < 16.15 ? [ 3.3 - ( u - 9.55 ), 1.84 ] : [ - 3.34, 1.88 + ( u - 16.15 ) ]; poe( g, new THREE.SphereGeometry( .062, 12, 8 ), luz, p[ 0 ], p[ 1 ], .10 ); } return junta( g );

}
