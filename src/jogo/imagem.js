// A imagem do jogo: uma passada só, brilho nas luzes, cor de filme e os empurrões da batida (borrão de velocidade, clarão, riscos).
import * as THREE from 'three/webgpu';
import { pass, screenUV, uniform, vec2, vec3, vec4, float, renderOutput, mix, smoothstep, exp, min, length, hash, time, screenCoordinate, luminance, saturation, Fn, If, atan, floor, fract, abs, screenSize } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { TETO } from '../elenco/armas.js';

export class Imagem {

	/** capricho: 1 no ULTRA do computador; abaixo disso o borrão usa menos amostras. brilho: parte dos pontos da tela em que o brilho das luzes é feito */
	constructor( r, cena, cam, { capricho = 1, brilho = capricho < 1 ? .25 : .5, amostras = capricho < .5 ? 0 : 4 } = {} ) {

		this.r = r; const F = this.f = { escuro: uniform( 0 ), clarao: uniform( 0 ), corClarao: uniform( new THREE.Color( 1, .3, .15 ) ), pb: uniform( 0 ), borra: uniform( 0 ), centro: uniform( new THREE.Vector2( .5, .5 ) ), riscos: uniform( 0 ), corRisco: uniform( new THREE.Color( 1, 1, 1 ) ), ar: uniform( .002 ), corAr: uniform( new THREE.Color( .52, .62, .8 ) ), quente: uniform( new THREE.Color( 1, 1, 1 ) ), dor: uniform( 0 ), frio: uniform( 0 ), batida: uniform( 0 ) }; Object.assign( this, F );
		const p = this.passe = pass( cena, cam, { samples: amostras } ), l = new THREE.Layers(); l.set( 0 ); l.enable( 1 ); l.enable( 2 ); p.setLayers( l );
		const tex = p.getTextureNode(), z = p.getViewZNode();
		// borrão que sai do jogador: ele fica nítido, o resto corre
		const cor = Fn( () => {

			const uv0 = screenUV.toVar(), c = tex.sample( uv0 ).level( 0 ).rgb.toVar(); If( F.borra.greaterThan( .004 ), () => { const v = uv0.sub( F.centro ), k = smoothstep( .08, .55, length( v.mul( vec2( screenSize.x.div( screenSize.y ), 1 ) ) ) ).mul( F.borra ), s = vec3( 0 ).toVar(); const N = capricho < 1 ? 3 : 5; for ( let i = 1; i <= N; i ++ ) { const q = float( i / N * .13 ).mul( k ); s.addAssign( capricho < 1 ? tex.sample( uv0.sub( v.mul( q ) ) ).level( 0 ).rgb : vec3( tex.sample( uv0.sub( v.mul( q.mul( 1.12 ) ) ) ).level( 0 ).r, tex.sample( uv0.sub( v.mul( q ) ) ).level( 0 ).g, tex.sample( uv0.sub( v.mul( q.mul( .9 ) ) ) ).level( 0 ).b ) ); } c.assign( c.add( s ).div( N + 1 ) ); } );
			const nevoa = exp( min( z.negate(), 60 ).negate().mul( F.ar ) ).oneMinus(); return mix( c, F.corAr, nevoa );

		} )();
		const b = this.brilho = bloom( tex, .28, .5, 2.6 ); b.setResolutionScale( brilho ); const somado = cor.add( b.rgb ).mul( F.quente ).mul( F.clarao.mul( 2.6 ).add( 1 ) ).add( F.corClarao.mul( F.clarao ).mul( .5 ) );
		const t = renderOutput( vec4( somado, 1 ), THREE.AgXToneMapping, THREE.SRGBColorSpace ).rgb;
		const s = t.sub( .5 ).mul( 1.17 ).add( .5 ).add( t.mul( t.oneMinus() ).mul( - .10 ) ).clamp(), v = screenUV.sub( .5 ).mul( vec2( 1.05, 1 ) ), r2 = length( v ), canto = smoothstep( .98, .30, r2 ).mul( F.batida.mul( .10 ).add( .26 ) ).add( float( .74 ).sub( F.batida.mul( .10 ) ) );
		const g = hash( screenCoordinate.x.add( screenCoordinate.y.mul( 4096 ) ).add( time.mul( 61 ).floor().mul( 97 ) ) ).sub( .5 ).mul( .016 ), sat = saturation( s, 1.14 ), cinza = vec3( luminance( sat ) );
		// riscos de velocidade nas bordas
		const vr = screenUV.sub( F.centro ).mul( vec2( screenSize.x.div( screenSize.y ), 1 ) ), a = atan( vr.y, vr.x ).mul( 34 ), q = floor( a ), h = hash( q.add( floor( time.mul( 22 ) ).mul( 31 ) ) ), risco = smoothstep( .5, .0, abs( fract( a ).sub( .5 ) ).mul( 2 ).div( h.mul( .9 ).add( .1 ) ) ).mul( smoothstep( float( .42 ).add( h.mul( .35 ) ), 1.05, length( vr ) ) ).mul( F.riscos );
		const frio = mix( vec3( 1 ), vec3( .74, .90, 1.16 ), F.frio ), fim = mix( mix( sat, cinza, F.pb ).mul( frio ), F.corRisco, risco.mul( .8 ).clamp() );
		const dor = smoothstep( .30, .80, r2 ).mul( F.dor );
		this.linha = new THREE.RenderPipeline( r ); this.linha.outputColorTransform = false; this.linha.outputNode = vec4( mix( fim, vec3( .75, .02, .02 ), dor.mul( .75 ) ).mul( canto ).mul( F.escuro.oneMinus() ).add( g ).clamp(), 1 );

	}

	hora( h, exp, ar ) { this.r.toneMappingExposure = exp ?? this.r.toneMappingExposure; if ( ar !== undefined ) this.ar.value = ar; if ( h === 'sol' ) this.corAr.value.setRGB( .52, .62, .80 ); else if ( h === 'tarde' ) this.corAr.value.setRGB( 1.7, 1.05, .60 ); else this.corAr.value.setRGB( .10, .085, .10 ); const n = h === 'noite'; this.brilho.strength.value = n ? .38 : .28; this.brilho.threshold.value = n ? 2.3 : 2.8; TETO.value = n ? 2.6 : 4; }
	/** parte dos pontos da tela em que a rua é desenhada, de 0 a 1. A tela em volta não muda */
	nitidez( k ) { this.passe.setResolutionScale( k ); }
	desenha() { this.linha.render(); }
	descarta() { this.linha.dispose(); this.passe.dispose?.(); }

}
