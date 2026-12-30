// Fogo do BENNET: brasas calculadas na placa de vídeo, luz vermelha e onda de choque
import * as THREE from 'three/webgpu';
import { Fn, If, instancedArray, instanceIndex, uniform, hash, vec3, vec4, sin, cos, mix, smoothstep, uv, length, time, mx_noise_float, positionLocal } from 'three/tsl';
import { CAMADA } from './comum.js';

export class Brasas {

	constructor( renderer, cena ) {

		const n = 420; this.r = renderer; this.forca = uniform( 0 ); this.centro = uniform( new THREE.Vector3() ); this.alto = uniform( 3 ); this.dt = uniform( 0 );
		const pos = instancedArray( n, 'vec3' ), vid = instancedArray( n, 'vec4' ), h = k => hash( instanceIndex.add( k * 7919 ) );
		renderer.compute( Fn( () => { vid.element( instanceIndex ).assign( vec4( h( 1 ), h( 2 ).mul( 1.6 ).add( .9 ), h( 3 ), h( 4 ) ) ); pos.element( instanceIndex ).assign( vec3( 0, - 5, 0 ) ); } )().compute( n ) );
		this.passo = Fn( () => {

			const p = pos.element( instanceIndex ), v = vid.element( instanceIndex ); v.x.addAssign( this.dt.div( v.y ) );
			If( v.x.greaterThan( 1 ), () => {

				const s = instanceIndex.add( time.mul( 91 ).toUint().mul( 131 ) ), a = hash( s ).mul( 6.283 ), r = hash( s.add( 17 ) ).mul( .10 ).add( .08 ).mul( this.alto );
				v.x.assign( 0 ); p.assign( this.centro.add( vec3( cos( a ).mul( r ), hash( s.add( 31 ) ).pow( .8 ).mul( this.alto ).mul( .86 ), sin( a ).mul( r ).mul( .7 ) ) ) );

			} );
			const q = p.mul( 1.7 ).add( vec3( 0, time.mul( .5 ), v.z.mul( 9 ) ) );
			p.addAssign( vec3( mx_noise_float( q ).mul( .9 ), v.w.mul( .7 ).add( .35 ), mx_noise_float( q.add( 31 ) ).mul( .9 ) ).mul( this.dt ).mul( this.alto.mul( .33 ) ) );

		} )().compute( n );
		const m = new THREE.SpriteNodeMaterial( { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } ), v = vid.toAttribute(), disco = smoothstep( .5, .05, length( uv().sub( .5 ) ) );
		m.positionNode = pos.toAttribute(); m.scaleNode = v.w.pow( 3 ).mul( .016 ).add( .006 ).mul( this.alto.mul( .33 ) ).mul( smoothstep( 0, .08, v.x ) );
		m.colorNode = vec4( mix( vec3( 9, 2.6, .35 ), vec3( 4, .28, .03 ), v.x ).mul( disco ).mul( smoothstep( 1, .55, v.x ) ).mul( sin( time.mul( 17 ).add( v.z.mul( 40 ) ) ).mul( .25 ).add( .85 ) ).mul( this.forca ), 1 );
		const s = this.malha = new THREE.Sprite( m ); s.count = n; s.frustumCulled = false; s.layers.set( CAMADA ); s.renderOrder = 8; s.visible = false; cena.add( s );

		const l = this.luz = new THREE.PointLight( 0xff2a0a, 0, 9, 1.8 ); l.layers.enable( CAMADA ); cena.add( l );

		// onda no chão quando ele nasce
		this.onda = uniform( 1 ); const mo = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide } ), d = length( positionLocal.xz ).div( 5 );
		const borda = smoothstep( this.onda.sub( .16 ), this.onda, d ).mul( smoothstep( this.onda.add( .012 ), this.onda, d ) ); mo.colorNode = vec4( vec3( 5, .55, .06 ).mul( borda ).mul( this.onda.oneMinus().clamp().pow( 1.4 ) ).mul( mx_noise_float( vec3( positionLocal.x, positionLocal.z, 0 ).mul( 5 ) ).mul( .5 ).add( .8 ) ), 1 );
		const o = this.anel = new THREE.Mesh( new THREE.PlaneGeometry( 10, 10 ).rotateX( - Math.PI / 2 ), mo ); o.position.y = .012; o.layers.set( CAMADA ); o.renderOrder = - 5; o.visible = false; cena.add( o );

	}

	atualiza( dt, per, noite ) {

		const f = this.forca.value; this.malha.visible = f > .01; this.anel.visible = this.onda.value < 1; if ( this.anel.visible ) this.onda.value = Math.min( 1, this.onda.value + dt * 1.25 );
		const a = per.altura * ( per.fator ?? 1 ), p = per.grupo.position; this.luz.intensity = f * ( noite ? 9 : 3 ) * ( .85 + .15 * Math.sin( performance.now() * .013 ) ); this.luz.position.set( p.x, a * .62, p.z + a * .34 );
		if ( ! this.malha.visible ) return; this.centro.value.set( p.x, 0, p.z ); this.alto.value = a; this.dt.value = Math.min( dt, .05 ); this.r.compute( this.passo );

	}

}
