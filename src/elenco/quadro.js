// Monta a imagem final: cenário desfocado como em lente de retrato, personagem nítido na frente, brilho e cor de filme.
import * as THREE from 'three/webgpu';
import { pass, texture, screenUV, uniform, vec2, vec3, vec4, positionGeometry, builtinShadowContext, shadow, renderOutput, mix, smoothstep, exp, min, length, hash, time, screenCoordinate, luminance, saturation } from 'three/tsl';
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { CAMADA } from './comum.js';
import { CHAO } from './cenario.js';
import { TETO } from './armas.js';

const camada = n => { const l = new THREE.Layers(); l.set( n ); return l; };

export class Quadro {

	constructor( renderer, cenario, camera ) {

		this.r = renderer; this.cen = cenario; this.cam = camera; const cena = cenario.cena, F = this.f = { foco: uniform( 5 ), alcance: uniform( 9 ), borrao: uniform( 5 ), ar: uniform( .01 ), corAr: uniform( new THREE.Color( .6, .7, .85 ) ), clarao: uniform( 0 ), corClarao: uniform( new THREE.Color( 1, .25, .12 ) ), quente: uniform( new THREE.Color( 1, 1, 1 ) ), escuro: uniform( 0 ), pb: uniform( 0 ) };

		// a mesma sombra do personagem vale no corpo dele e no chão do cenário
		const sp = shadow( cenario.solP ); cenario.solP.shadow.shadowNode = sp;
		const fundo = this.fundo = pass( cena, camera, { samples: 4 } ); const cf = camada( 0 ); cf.enable( CHAO ); fundo.setLayers( cf ); fundo.contextNode = builtinShadowContext( sp, cenario.solC );
		const z = fundo.getViewZNode(), nevoa = exp( min( z.negate(), 26 ).negate().mul( F.ar ) ).oneMinus(), corF = mix( fundo.getTextureNode().rgb, F.corAr, nevoa );
		this.rt = new THREE.RenderTarget( 4, 4, { type: THREE.HalfFloatType, depthBuffer: false } );
		this.p1 = new THREE.RenderPipeline( renderer ); this.p1.outputColorTransform = false; this.p1.outputNode = dof( vec4( corF, 1 ), z, F.foco, F.alcance, F.borrao );

		// pano de fundo dentro da camada do personagem: cabelo fino mistura direto com o fundo pronto
		const m = new THREE.MeshBasicNodeMaterial( { depthTest: false, depthWrite: false, fog: false } ); m.vertexNode = vec4( positionGeometry.xy, 0, 1 ); m.colorNode = texture( this.rt.texture, screenUV );
		const tela = this.tela = new THREE.Mesh( new THREE.PlaneGeometry( 2, 2 ), m ); tela.layers.set( CAMADA ); tela.renderOrder = - 100; tela.frustumCulled = false; tela.castShadow = false; cena.add( tela );
		const frente = this.frente = pass( cena, camera, { samples: 4 } ); frente.setLayers( camada( CAMADA ) );

		const c = frente.getTextureNode(), b = this.brilho = bloom( c, .30, .55, 1.05 );
		const cor = c.rgb.add( b.rgb ).mul( F.quente ).mul( F.clarao.mul( 4 ).add( 1 ) ).add( F.corClarao.mul( F.clarao ).mul( .45 ) ); // o clarão estoura a exposição, como em foto
		const t = renderOutput( vec4( cor, 1 ), THREE.AgXToneMapping, THREE.SRGBColorSpace ).rgb;
		// revelação: contraste, cor, canto escuro e grão fino
		const s = t.sub( .5 ).mul( 1.16 ).add( .5 ).add( t.mul( t.oneMinus() ).mul( - .10 ) ).clamp(), v = screenUV.sub( .5 ).mul( vec2( 1.05, 1 ) ), canto = smoothstep( .95, .30, length( v ) ).mul( .30 ).add( .70 );
		const g = hash( screenCoordinate.x.add( screenCoordinate.y.mul( 4096 ) ).add( time.mul( 61 ).floor().mul( 97 ) ) ).sub( .5 ).mul( .020 );
		const sat = saturation( s, 1.09 ), pb = vec3( luminance( sat ) );
		this.p2 = new THREE.RenderPipeline( renderer ); this.p2.outputColorTransform = false;
		this.p2.outputNode = vec4( mix( sat, pb, F.pb ).mul( canto ).mul( F.escuro.oneMinus() ).add( g ).clamp(), 1 );

	}

	hora( h ) {

		const F = this.f; F.ar.value = h.ar; this.r.toneMappingExposure = h.exp;
		if ( h.nome === 'Sol' ) F.corAr.value.setRGB( .52, .62, .80 ); else if ( h.nome === 'Tarde' ) F.corAr.value.setRGB( 1.7, 1.05, .60 ); else F.corAr.value.setRGB( .10, .085, .10 );
		const noite = h.nome === 'Noite'; this.brilho.strength.value = noite ? .38 : .26; this.brilho.threshold.value = noite ? 2.3 : 2.6; TETO.value = noite ? 2.6 : 4; // roupa branca não brilha: só lâmpada, letreiro e arma acesa

	}

	desenha() {

		const r = this.r, s = r.getDrawingBufferSize( new THREE.Vector2() ); if ( this.rt.width !== s.x || this.rt.height !== s.y ) this.rt.setSize( s.x, s.y );
		this.cen.refl.reflector.getVirtualCamera( this.cam ).layers.mask = 1 | 1 << CAMADA; // no espelho aparecem cenário e personagem, menos o chão
		r.setRenderTarget( this.rt ); this.p1.render(); r.setRenderTarget( null ); this.p2.render();

	}

}
