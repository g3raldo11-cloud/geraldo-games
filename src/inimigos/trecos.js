// O que os inimigos jogam e largam: teclas, textões, fotos, recados do chat e as caixas-surpresa do Troll. Dois desenhos para tudo.
import * as THREE from 'three/webgpu';
import { attribute, texture, uv, uniform, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAMADA } from '../elenco/comum.js';
import { CELULAR } from '../elenco/aparelho.js';
import { miudo } from './leve.js';
import { BASE } from '../jogo/contas.js';
import { lim } from '../jogo/lutador.js';

const v = new THREE.Vector3(), w = new THREE.Vector3(), E = new THREE.Euler(), Q = new THREE.Quaternion(), M4 = new THREE.Matrix4(), S = new THREE.Vector3(), R = Math.random, MAX = 64, LADO = 1024;
const RECADOS = [ 'FLOPOU', 'NOTA ZERO', 'NINGUÉM PEDIU', 'VAI DAR RUIM', 'EU FARIA MELHOR', 'SÓ VIM RECLAMAR', 'DISLIKE', 'CADÊ A GRAÇA?' ];
/** cada figura: canto e tamanho na folha, e o tamanho no mundo */
const FIG = { textao: [ 0, 140, 420, 300, 1.05, .75, .05 ], foto: [ 430, 140, 250, 300, .62, .74, .025 ], proibido: [ 690, 140, 300, 300, .72, .72, .05 ], nota: [ 0, 990, 30, 30, .3, .3, .1 ] };
[ 'F', 'K', '0', '!', '@', '?', 'R' ].forEach( ( _, i ) => { FIG[ 'tecla' + i ] = [ i * 140, 0, 130, 130, .27, .27, .15 ]; } );
RECADOS.forEach( ( _, i ) => { FIG[ 'recado' + i ] = [ ( i % 2 ) * 512, 450 + ( i >> 1 ) * 128, 500, 120, 1.5, .36, .05 ]; } );

function folha() {

	const c = document.createElement( 'canvas' ); c.width = c.height = LADO; const x = c.getContext( '2d' ), F = '"Archivo Variable", Arial', bloco = ( a, b, l, h, r, cor ) => { x.fillStyle = cor; x.beginPath(); x.roundRect( a, b, l, h, r ); x.fill(); }; x.textAlign = 'center'; x.textBaseline = 'middle';
	[ 'F', 'K', '0', '!', '@', '?', 'R' ].forEach( ( t, i ) => { const [ a, b, l, h ] = FIG[ 'tecla' + i ]; x.fillStyle = '#8d8472'; x.fillRect( a, b, l, h ); bloco( a + 12, b + 8, l - 24, h - 28, 14, i % 3 === 1 ? '#c8402c' : '#ece6d8' ); x.fillStyle = i % 3 === 1 ? '#fff' : '#1b1a1e'; x.font = '900 74px ' + F; x.fillText( t, a + l / 2, b + h / 2 - 2 ); } );
	{ const [ a, b, l, h ] = FIG.textao; x.fillStyle = '#d3cdbf'; x.fillRect( a, b, l, h ); bloco( a + 8, b + 8, l - 16, h - 16, 10, '#f6f1e6' ); bloco( a + 8, b + 8, l - 16, 46, 10, '#c8281c' ); x.fillStyle = '#fff'; x.font = '900 32px ' + F; x.fillText( 'LEIA TUDO', a + l / 2, b + 33 ); let s = 3; for ( let i = 0; i < 9; i ++ ) { let p = a + 26; while ( p < a + l - 40 ) { s = ( s * 16807 ) % 2147483647; const q = 18 + s % 46; if ( i === 8 && p > a + l * .5 ) break; bloco( p, b + 72 + i * 24, Math.min( q, a + l - 26 - p ), 11, 5, i === 3 ? '#c8281c' : '#38343a' ); p += q + 9; } } }
	{ const [ a, b, l, h ] = FIG.foto; x.fillStyle = '#e8e4da'; x.fillRect( a, b, l, h ); const g = x.createLinearGradient( a, b, a, b + 220 ); g.addColorStop( 0, '#2a3350' ); g.addColorStop( 1, '#0c0f1c' ); x.fillStyle = g; x.fillRect( a + 16, b + 16, l - 32, 210 ); x.fillStyle = '#fff'; for ( const [ X, Y, r ] of [ [ 125, 78, 25 ] ] ) { x.beginPath(); x.arc( a + X, b + Y, r, 0, 7 ); x.fill(); } x.strokeStyle = '#fff'; x.lineWidth = 24; x.lineCap = 'round'; for ( const p of [ [ 125, 112, 118, 165 ], [ 118, 125, 178, 108 ], [ 118, 128, 80, 150 ], [ 118, 165, 92, 212 ], [ 118, 165, 160, 205 ] ] ) { x.beginPath(); x.moveTo( a + p[ 0 ], b + p[ 1 ] ); x.lineTo( a + p[ 2 ], b + p[ 3 ] ); x.stroke(); } x.fillStyle = '#c8281c'; x.font = '900 30px ' + F; x.fillText( 'PRINT', a + l / 2, b + 262 ); }
	{ const [ a, b, l, h ] = FIG.proibido; x.fillStyle = '#5c0b0b'; x.fillRect( a, b, l, h ); x.strokeStyle = '#ff3a2a'; x.lineWidth = 34; x.beginPath(); x.arc( a + 150, b + 150, 108, 0, 7 ); x.moveTo( a + 76, b + 76 ); x.lineTo( a + 224, b + 224 ); x.stroke(); }
	RECADOS.forEach( ( t, i ) => { const [ a, b, l, h ] = FIG[ 'recado' + i ]; x.fillStyle = '#7d1410'; x.fillRect( a, b, l, h ); bloco( a + 7, b + 7, l - 14, h - 14, 26, '#1c1118' ); x.fillStyle = '#ff5a46'; x.beginPath(); x.arc( a + 50, b + h / 2, 24, 0, 7 ); x.fill(); x.fillStyle = '#fff'; let z = 50; do x.font = `900 ${z --}px ` + F; while ( x.measureText( t ).width > l - 120 ); x.fillText( t, a + l / 2 + 32, b + h / 2 + 3 ); } );
	{ const [ a, b, l, h ] = FIG.nota; x.fillStyle = '#ffb21a'; x.fillRect( a, b, l, h ); }
	// caixa-surpresa: listras, estrela e tampa
	const cx = 40, cy = 970; for ( let i = 0; i < 8; i ++ ) { x.fillStyle = i % 2 ? '#ffd23a' : '#7a22c9'; x.fillRect( cx + i * 32, cy, 32, 50 ); } x.fillStyle = '#ffd23a'; x.fillRect( 300, 970, 100, 50 ); x.fillStyle = '#7a22c9'; x.fillRect( 306, 976, 88, 38 ); x.fillStyle = '#fff'; x.font = '900 36px ' + F; x.fillText( '?', 350, 997 ); x.fillStyle = '#e8262a'; x.fillRect( 410, 970, 50, 50 );
	const t = new THREE.CanvasTexture( miudo( c, CELULAR ? 512 : LADO ) ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;

}
const canto = ( g, a, b, l, h ) => { const u = g.attributes.uv; for ( let i = 0; i < u.count; i ++ ) u.setXY( i, ( a + u.getX( i ) * l ) / LADO, 1 - ( b + ( 1 - u.getY( i ) ) * h ) / LADO ); return g; };

export class Trecos {

	constructor( mundo ) {

		this.m = mundo; this.L = []; this.A = []; const map = folha(), luz = this.luz = uniform( mundo.cidade.luz ?? 4 ), bat = this.bat = uniform( 0 );
		// cartões e teclas: caixa fina, com frente e costas pintadas e a borda na cor da margem
		const g = new THREE.BoxGeometry( 1, 1, 1 ), u = g.attributes.uv; for ( let i = 0; i < 16; i ++ ) u.setXY( i, .012, .5 ); const ret = this.ret = new THREE.InstancedBufferAttribute( new Float32Array( MAX * 4 ), 4 ), cor = this.cor = new THREE.InstancedBufferAttribute( new Float32Array( MAX * 4 ), 4 ); for ( const a of [ ret, cor ] ) a.setUsage( THREE.DynamicDrawUsage ); g.setAttribute( 'tRet', ret ); g.setAttribute( 'tCor', cor );
		const m = new THREE.MeshStandardNodeMaterial( { roughness: .5 } ), r = attribute( 'tRet', 'vec4' ), c = attribute( 'tCor', 'vec4' ), px = texture( map, uv().mul( r.zw ).add( r.xy ) ).rgb; m.colorNode = px; m.emissiveNode = px.mul( c.rgb ).mul( c.w ).mul( bat.mul( .5 ).add( .6 ) ).mul( luz );
		const o = this.cartoes = new THREE.InstancedMesh( g, m, MAX ); o.count = 0; o.visible = false; o.frustumCulled = false; o.castShadow = true; o.layers.set( CAMADA ); o.name = 'inimigos_cartoes'; mundo.cena.add( o );
		const cx = ( l, h, p, y, f ) => { const b = new THREE.BoxGeometry( l, h, p ); b.translate( 0, y, 0 ); return f( b ); }, corpo = cx( .52, .36, .52, .18, b => canto( b, 40, 971, 256, 48 ) ), tampa = cx( .60, .08, .60, .40, b => canto( b, 300, 970, 100, 50 ) ), botao = new THREE.SphereGeometry( .06, 12, 8 ); botao.translate( 0, .47, 0 ); canto( botao, 414, 974, 40, 40 );
		const mt = new THREE.MeshStandardNodeMaterial( { roughness: .55 } ), pt = texture( map, uv() ).rgb; mt.colorNode = pt; mt.emissiveNode = pt.mul( vec3( bat.mul( .30 ).add( .05 ) ) ).mul( luz ); const q = this.caixas = new THREE.InstancedMesh( mergeGeometries( [ corpo, tampa, botao ] ), mt, 24 ); q.count = 0; q.visible = false; q.frustumCulled = false; q.castShadow = q.receiveShadow = true; q.layers.set( CAMADA ); q.name = 'inimigos_caixas'; mundo.cena.add( q );

	}

	/** Atira em alguém. op: { fig, sai, chega, dano, de (Vector3), lado (curva), alto, tam, pesado, mudo, volta (dano quando devolvido), aoAcertar( alvo ), aoVoltar() } */
	atira( quem, em, op ) {

		const M = this.m, t = { quem, em, a: op.de.clone(), pos: op.de.clone(), mira: new THREE.Vector3(), giro: R() * 6, tam: 1, lado: 0, alto: .5, ...op }; this.mira( t ); this.L.push( t );
		t.g = M.anuncia( quem, { bate: t.chega, dano: t.dano, area: { pos: t.mira, raio: .55, altura: 9 }, tiro: true, pesado: t.pesado, empurra: 1.6, mudo: t.mudo, adia: n => { t.sai += n; t.chega += n; }, fim: ( q, alvo ) => this.chegou( t, q, alvo ) } ); return t;

	}
	/** só enfeite: um cartão que cai do céu e estoura no chão na batida `chega` */
	cai( pos, sai, chega, fig, tam = 1.6 ) { const m = pos.clone(); this.L.push( { so: true, quem: { vivo: true }, fig, sai, chega, tam, a: pos.clone().setY( pos.y + 8 ), pos: pos.clone(), mira: m, miraY: pos.y + .1, giro: R() * 6, lado: 0, alto: 0, brilha: [ .3, .75, 1.5 ] } ); }
	/** uma defesa na batida manda de volta tudo o que esse inimigo tem no ar */
	devolveTudo( quem ) { const M = this.m; for ( const t of [ ...this.L ] ) if ( t.quem === quem && ! t.devolvido && ! t.so && t.passou === undefined ) { t.g?.cancela(); this.volta( t, M.jogador ); } }
	volta( t, alvo ) { const M = this.m; t.a.copy( t.pos ); t.devolvido = true; t.quemMandou = alvo; t.em = t.quem; t.sai = M.bat; t.chega = Math.floor( M.bat ) + 1 + ( M.ritmo.fase > .6 ? 1 : 0 ); t.tam *= 1.15; t.lado = 0; }
	mira( t ) { t.mira.copy( t.em.pos ); t.miraY = t.em.pos.y + t.em.altura * .62; }
	chegou( t, q, alvo ) {

		const M = this.m; if ( q === 'defendeu' && t.quem.vivo && t.volta !== 0 ) { this.volta( t, alvo ); M.hud?.numero( alvo, 'DEVOLVIDO', 'texto' ); t.aoDefender?.(); return; }
		if ( q === 'levou' ) t.aoAcertar?.( alvo ); if ( q === 'errou' || q === 'esquivou' ) { t.passou = M.bat; return; } this.quebra( t );

	}
	quebra( t ) { const i = this.L.indexOf( t ); if ( i >= 0 ) this.L.splice( i, 1 ); this.m.fx.pixels( w.copy( t.pos ).setY( t.pos.y - .3 ), .6, t.devolvido ? [ .4, .9, 1.5 ] : [ 1.2, .3, .15 ], 10 ); }

	// ───────────── caixas-surpresa

	/** Larga uma caixa. Fica quase toda dentro do chão até ser revelada ou alguém pisar */
	arma( dono, pos ) { const M = this.m, c = { dono, pos: pos.clone(), nasceu: M.bat, sobe: .55, vista: false, bate: null, giro: R() * 6 }; c.pos.y = M.cidade.chao( pos.x, pos.z, pos.y + 1.5 ); this.A.push( c ); M.fx.poeira( c.pos, 0, 0, 6 ); M.som( 'passo', { pos: c.pos, volume: .8, tom: 5 } ); return c; }
	doDono( d ) { return this.A.filter( c => c.dono === d ); }
	/** dano em área mostra todas e quebra as que estão perto */
	revela( c, raio ) { let n = 0; for ( const a of [ ...this.A ] ) { if ( ! a.vista ) { a.vista = true; n ++; } if ( Math.hypot( a.pos.x - c.x, a.pos.z - c.z ) < raio && a.bate === null ) this.some( a, true ); } if ( n ) this.m.hud?.numero( this.m.jogador, 'ARMADILHAS REVELADAS', 'texto' ); }
	some( a, quebra ) { const i = this.A.indexOf( a ); if ( i < 0 ) return; this.A.splice( i, 1 ); a.g?.cancela(); if ( quebra ) { this.m.fx.estouro( a.pos, [ 1.1, .8, .1 ], 14 ); this.m.som( 'quebra', { pos: a.pos, volume: .6 } ); } else this.m.fx.pixels( a.pos, .5, [ .7, .2, 1.1 ], 14 ); }

	batida( n ) {

		const M = this.m, J = M.jogador; for ( const a of [ ...this.A ] ) { if ( ! a.dono.vivo ) { this.some( a ); continue; } if ( a.bate !== null || n - a.nasceu < 2 || ! J.vivo || J.alturaAr > .5 ) continue; if ( Math.hypot( a.pos.x - J.pos.x, a.pos.z - J.pos.z ) > 1.0 ) continue;
			a.bate = n + 1; a.vista = true; M.som( 'tique', { pos: a.pos, tom: 7 } ); a.g = M.anuncia( a.dono, { bate: a.bate, dano: a.dono.dano * 1.4, area: { pos: a.pos, raio: 1.7 }, pesado: true, empurra: 5, adia: k => { a.bate += k; }, fim: q => { this.some( a ); M.fx.onda( a.pos, 1.9, [ .8, .25, 1.3 ], 1 ); M.fx.estouro( a.pos, [ 1.2, .9, .1 ], 26 ); M.som( 'pancada', { pos: a.pos, volume: .6 } ); if ( q === 'levou' ) a.dono.ri?.(); } } ); }

	}

	atualiza( dt ) {

		const M = this.m, bat = M.bat, L = this.L; this.bat.value = M.ritmo.golpe; let k = 0; for ( let i = L.length - 1; i >= 0; i -- ) {

			const t = L[ i ], u = ( bat - t.sai ) / Math.max( .01, t.chega - t.sai ); if ( ! t.devolvido && ! t.quem.vivo && u < 1 ) { this.quebra( t ); continue; } if ( u < 0 ) { t.pos.copy( t.a ); } if ( t.so ) { if ( u >= 1 ) { this.quebra( t ); continue; } } else if ( u < .7 && t.passou === undefined ) this.mira( t );
			const s = Math.max( 0, u ), my = t.miraY, dx = t.mira.x - t.a.x, dz = t.mira.z - t.a.z, D = Math.hypot( dx, dz ) || 1, arco = Math.sin( Math.PI * Math.min( 1, s ) ); v.set( t.a.x + dx * s + dz / D * t.lado * arco * 2, t.a.y + ( my - t.a.y ) * s + arco * t.alto, t.a.z + dz * s - dx / D * t.lado * arco * 2 ); t.pos.copy( v ); t.giro += dt * 10;
			if ( t.passou !== undefined && s > 1.8 ) { L.splice( i, 1 ); continue; }
			if ( t.devolvido && u >= 1 ) { const em = t.em; L.splice( i, 1 ); if ( em.vivo ) { w.copy( em.pos ).sub( t.a ).setY( 0 ).normalize().multiplyScalar( 5 ); w.y = 3; const e = w.clone(); if ( t.aoVoltar ) t.aoVoltar( e ); else M.dano( t.quemMandou, em, t.volta ?? BASE.pesado * 1.5, { tipo: 'pesado', empurra: e, nota: 'perfeito', fraco: true } ); em.osso( 'spine_03', v ); M.fx.impacto( v, [ .4, .9, 1.5 ], 1.4 ); M.som( 'pesado', { pos: em.pos } ); M.tempo.congela( 3 ); } continue; }
			for ( let j = 0, N = t.n ?? 1; j < N && k < MAX; j ++ ) { const f = j - ( N - 1 ) / 2; t.pos.set( v.x + dz / D * f * .34, v.y + ( j % 2 ) * .14, v.z - dx / D * f * .34 ); this.poe( k ++, t, s, j ); } t.pos.copy( v ); if ( dt && R() < dt * 40 ) M.fx.faisca( t.pos.x, t.pos.y, t.pos.z, 0, .3, 0, .25, t.devolvido ? [ .4, .9, 1.5 ] : [ 1.4, .3, .15 ], .07, 1, 1, 1 );

		}
		const o = this.cartoes; o.count = k; o.visible = k > 0; if ( k ) { o.instanceMatrix.needsUpdate = true; this.ret.needsUpdate = this.cor.needsUpdate = true; }
		const q = this.caixas; let n = 0; for ( const a of this.A ) { if ( n >= 24 ) break; const alvo = a.bate !== null ? 1.15 : a.vista ? 1 : .10; a.sobe += ( alvo - a.sobe ) * ( 1 - Math.exp( - 14 * dt ) ); const treme = a.bate !== null ? Math.sin( M.t * 60 ) * .05 : 0; E.set( treme, a.giro, treme ); w.copy( a.pos ); w.y += - .46 * ( 1 - Math.min( 1, a.sobe ) ); q.setMatrixAt( n ++, M4.compose( w, Q.setFromEuler( E ), S.setScalar( a.bate !== null ? 1.1 : 1 ) ) ); } q.count = n; q.visible = n > 0; if ( n ) q.instanceMatrix.needsUpdate = true;

	}
	poe( k, t, s, j = 0 ) {

		const F = FIG[ j ? t.figs?.[ j ] ?? t.fig : t.fig ] ?? FIG.textao, tecla = t.fig.startsWith( 'tecla' ), c = this.m.camera.position; if ( tecla ) E.set( t.giro + j * 2, t.giro * .7 + j, 0 ); else { const a = Math.atan2( c.x - t.pos.x, c.z - t.pos.z ); E.set( 0, a, Math.sin( t.giro * .8 ) * .10 ); } const e = t.tam * lim( .35 + s * 1.6, .35, 1 ); M4.compose( t.pos, Q.setFromEuler( E ), S.set( F[ 4 ] * e, F[ 5 ] * e, F[ 6 ] * e ) ); this.cartoes.setMatrixAt( k, M4 );
		this.ret.setXYZW( k, F[ 0 ] / LADO, 1 - ( F[ 1 ] + F[ 3 ] ) / LADO, F[ 2 ] / LADO, F[ 3 ] / LADO ); const d = t.devolvido, q = t.brilha; if ( d ) this.cor.setXYZW( k, .25, .7, 1.2, .55 ); else if ( q ) this.cor.setXYZW( k, q[ 0 ], q[ 1 ], q[ 2 ], .5 ); else this.cor.setXYZW( k, 1.1, .45, .32, .26 );

	}
	limpa() { this.L.length = 0; this.A.length = 0; this.cartoes.visible = this.caixas.visible = false; }
	descarta() { this.limpa(); for ( const o of [ this.cartoes, this.caixas ] ) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); o.dispose(); } }

}
export const recado = () => 'recado' + ( R() * RECADOS.length | 0 ), tecla = () => 'tecla' + ( R() * 7 | 0 );
