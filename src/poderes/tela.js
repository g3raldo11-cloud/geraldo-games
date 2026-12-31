// O que toma a tela inteira: luzes que se apagam, preto e branco, clarão curto e riscos de velocidade na borda.
// Se o jogo tiver a própria revelação (mundo.tela com pb, escuro e clarao), ela é usada; senão, um véu na frente da câmera.
import * as THREE from 'three/webgpu';
import { Fn, vec2, vec3, vec4, float, uniform, positionGeometry, screenUV, screenSize, length, atan, fract, floor, hash, abs, mix, smoothstep, viewportSharedTexture, luminance, max, select } from 'three/tsl';
import { CAMADA, VOLTA, clima, suave, lim } from './comum.js';

const quad = ( pai, m, ordem ) => { m.vertexNode = vec4( positionGeometry.xy, 0, 1 ); const o = new THREE.Mesh( new THREE.PlaneGeometry( 2, 2 ), m ); o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.layers.set( CAMADA ); o.renderOrder = ordem; o.visible = false; pai.add( o ); return o; };
const soma = { transparent: true, depthTest: false, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

export class Tela {

	constructor( pai, tela ) {

		this.tela = tela; const u = this.u = { escuro: uniform( 0 ), corE: uniform( new THREE.Color( .55, .6, 1 ) ), pb: uniform( 0 ), varre: uniform( 0 ), centro: uniform( new THREE.Vector2( .5, .5 ) ), corV: uniform( new THREE.Color( 1, .8, .3 ) ), claro: uniform( 0 ), corC: uniform( new THREE.Color( 1, 1, 1 ) ), risco: uniform( 0 ), corR: uniform( new THREE.Color( 1, 1, 1 ) ), vez: uniform( 0 ) };
		// escuro: multiplica o que já foi desenhado; o que brilha vem depois e continua aceso
		const me = new THREE.MeshBasicNodeMaterial( { ...soma, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor } ); me.colorNode = vec4( mix( vec3( 1 ), u.corE.mul( .045 ), u.escuro ), 1 ); this.escuro = quad( pai, me, 1 );
		// preto e branco: lê a tela e varre como ponteiro de relógio a partir de um ponto
		const asp = screenSize.x.div( screenSize.y ), p = screenUV.sub( u.centro ).mul( vec2( asp, - 1 ) ), g = atan( p.x, p.y ).div( VOLTA ).fract(), dentro = smoothstep( 0, .004, u.varre.mul( 1.006 ).sub( g ) ), fio = smoothstep( .012, 0, abs( u.varre.sub( g ) ) ).mul( select( u.varre.lessThan( .999 ), 1, 0 ) ).mul( select( u.varre.greaterThan( .001 ), 1, 0 ) );
		const mp = new THREE.MeshBasicNodeMaterial( soma ), t = viewportSharedTexture( screenUV ).rgb, l = luminance( t ); mp.colorNode = vec4( mix( t, vec3( l ).mul( vec3( .96, .98, 1.10 ) ), u.pb.mul( dentro ) ).add( u.corV.mul( clima.luz ).mul( fio ).mul( smoothstep( .9, 0, length( p ) ).mul( .5 ).add( .3 ) ) ), 1 ); this.pb = quad( pai, mp, 2 );
		const mc = new THREE.MeshBasicNodeMaterial( soma ); mc.colorNode = vec4( u.corC.mul( clima.tinta ).mul( u.claro ), u.claro.mul( .35 ) ); this.claro = quad( pai, mc, 20 );
		// riscos de velocidade só na beirada, para não cobrir ninguém
		const q = screenUV.sub( .5 ).mul( vec2( asp.min( 1.5 ), 1 ) ), gr = atan( q.x, q.y ).div( VOLTA ).add( 1 ).mul( 90 ), i = floor( gr ).add( u.vez.mul( 131 ) ), h = hash( i.toUint() ), r = length( q ), risca = smoothstep( .34, .10, abs( fract( gr ).sub( .5 ) ) ).mul( select( h.greaterThan( .55 ), 1, 0 ) ).mul( smoothstep( h.mul( .22 ).add( .44 ), h.mul( .22 ).add( .74 ), r ) ).mul( u.risco );
		const mr = new THREE.MeshBasicNodeMaterial( soma ); mr.colorNode = vec4( u.corR.mul( clima.tinta ).mul( 1.3 ).mul( risca ), risca.mul( .75 ) ); this.riscos = quad( pai, mr, 19 );
		this.alvo = { escuro: 0, pb: 0, varre: 0 }; this.veloc = 0; this.claroF = 0; this.riscoF = 0;

	}

	/** 0 = normal, 1 = breu. As luzes dos poderes compensam sozinhas */
	apaga( f, cor ) { this.alvo.escuro = f; if ( cor ) this.u.corE.value.copy( cor ); }
	/** Tira a cor. varre em batidas: 0 = de uma vez; senão, a cor sai girando a partir do ponto */
	semCor( f, { varre = 0, ponto = null, cor = null } = {} ) { this.alvo.pb = f; this.varreEm = varre; if ( f && varre ) this.u.varre.value = 0; else if ( f ) this.u.varre.value = 1; this.ponto = ponto; if ( cor ) this.u.corV.value.copy( cor ); if ( f ) this.u.pb.value = f; }
	clarao( cor, f = .5 ) { this.u.corC.value.copy( cor ); this.claroF = Math.max( this.claroF, Math.min( f, .8 ) ); }
	corre( cor, f = 1 ) { this.u.corR.value.copy( cor ); this.riscoF = Math.max( this.riscoF, f ); }

	atualiza( db, dt, camera ) {

		const u = this.u, A = this.alvo; u.escuro.value = suave( u.escuro.value, A.escuro, A.escuro > u.escuro.value ? 16 : 7, dt ); u.pb.value = A.pb ? A.pb : suave( u.pb.value, 0, 32, dt ); if ( A.pb && u.varre.value < 1 ) u.varre.value = Math.min( 1, u.varre.value + db / ( this.varreEm || .01 ) );
		if ( this.ponto && camera ) { const p = this.ponto().clone().project( camera ); u.centro.value.set( p.x * .5 + .5, .5 - p.y * .5 ); }
		this.claroF = Math.max( 0, this.claroF - db * 3.4 ); u.claro.value = this.claroF * this.claroF; this.riscoF = Math.max( 0, this.riscoF - db * 1.5 ); u.risco.value = Math.min( 1, this.riscoF ); u.vez.value = ( u.vez.value + 1 ) % 97;
		this.escuro.visible = u.escuro.value > .004; this.claro.visible = u.claro.value > .004; this.riscos.visible = u.risco.value > .01;
		const T = this.tela; if ( T?.pb && ! this.varreEm ) { T.pb.value = u.pb.value; this.pb.visible = false; } else { if ( T?.pb ) T.pb.value = 0; this.pb.visible = u.pb.value > .01; }

	}

	limpa() { this.alvo.escuro = this.alvo.pb = this.claroF = this.riscoF = 0; }
	descarta() { for ( const o of [ this.escuro, this.pb, this.claro, this.riscos ] ) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); } }

}
