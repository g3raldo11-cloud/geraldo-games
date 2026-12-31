// Coisas no chão: moeda de hater banido e batata que cura. Dois desenhos para tudo.
import * as THREE from 'three/webgpu';
import { mix, vec3, positionLocal, mx_noise_float, mx_fractal_noise_float } from 'three/tsl';
import { CAMADA } from '../elenco/comum.js';

const v = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3( 1, 1, 1 );

export class Itens {

	constructor( mundo ) {

		this.m = mundo; this.L = []; this.tom = 0; this.ate = 0;
		const g = new THREE.IcosahedronGeometry( .13, 5 ), P = g.attributes.position; for ( let i = 0; i < P.count; i ++ ) { v.fromBufferAttribute( P, i ); const r = 1 + .10 * Math.sin( v.x * 31 + 1 ) * Math.cos( v.z * 27 ) + .07 * Math.sin( v.y * 41 + v.x * 13 ); P.setXYZ( i, v.x * r * 1.45, v.y * r * .95, v.z * r * 1.05 ); } g.computeVertexNormals();
		const mb = new THREE.MeshStandardNodeMaterial( { roughness: .82 } ), n = mx_fractal_noise_float( positionLocal.mul( 24 ), 3 ), pinta = mx_noise_float( positionLocal.mul( 58 ) ).smoothstep( .35, .55 ); mb.colorNode = mix( mix( vec3( .50, .31, .14 ), vec3( .68, .47, .24 ), n.mul( .5 ).add( .5 ) ), vec3( .24, .14, .07 ), pinta );
		const mm = new THREE.MeshStandardNodeMaterial( { color: 0xffc21c, metalness: .85, roughness: .28 } ), gm = new THREE.CylinderGeometry( .085, .085, .022, 20 ).rotateX( Math.PI / 2 ); mm.emissive = new THREE.Color( 1, .55, .05 ); mm.emissiveIntensity = .35;
		this.batatas = this.malha( g, mb, 24 ); this.moedas = this.malha( gm, mm, 60 );

	}
	malha( g, m, n ) { const o = new THREE.InstancedMesh( g, m, n ); o.count = 0; o.visible = false; o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; o.layers.set( CAMADA ); this.m.cena.add( o ); return o; }
	solta( tipo, pos, { alto = 1, n = 1, abre = 1.6 } = {} ) { let ha = 0; for ( const x of this.L ) if ( x.tipo === tipo ) ha ++; for ( let i = 0; i < n && ha + i < ( tipo === 'batata' ? 24 : 60 ); i ++ ) { const a = Math.random() * 6.28, r = Math.random() * abre; this.L.push( { tipo, x: pos.x, y: pos.y + alto, z: pos.z, vx: Math.cos( a ) * r, vy: alto > 4 ? 0 : 3 + Math.random() * 2, vz: Math.sin( a ) * r, g: Math.random() * 6, t: 0, vai: false } ); } }
	moeda( pos, n ) { n = this.m.bonus?.moedas( n ) ?? n; this.solta( 'moeda', pos, { n, alto: .8 } ); }
	batata( pos, alto = 9 ) { this.solta( 'batata', pos, { alto, abre: .5 } ); }

	atualiza( dt ) {

		if ( ! this.L.length ) { if ( this.batatas.visible || this.moedas.visible ) { this.batatas.visible = this.moedas.visible = false; } return; } const W = this.m, J = W.jogador; let nb = 0, nm = 0;
		for ( let i = this.L.length - 1; i >= 0; i -- ) {

			const o = this.L[ i ]; o.t += dt; const dx = J.pos.x - o.x, dz = J.pos.z - o.z, dy = J.pos.y + J.altura * .5 - o.y, d = Math.hypot( dx, dz ); if ( J.vivo && o.t > .45 && ( d < ( o.tipo === 'batata' ? 1.6 : 3.2 ) || o.tipo === 'moeda' && o.t > 1.3 ) ) o.vai = true;
			if ( o.vai && J.vivo ) { const k = Math.min( 1, dt * ( 5 + ( o.t - .4 ) * 7 ) ); o.x += dx * k; o.z += dz * k; o.y += dy * k; if ( d < .45 && Math.abs( dy ) < .9 ) { this.pega( o ); this.L.splice( i, 1 ); continue; } }
			else { o.vy -= 15 * dt; o.x += o.vx * dt; o.z += o.vz * dt; o.y += o.vy * dt; const y = W.cidade.chao( o.x, o.z, o.y + .3 ) + ( o.tipo === 'batata' ? .13 : .10 ); if ( o.y < y ) { if ( o.vy < - 6 && o.tipo === 'batata' ) { W.fx.poeira( { x: o.x, y, z: o.z }, 0, 0, 6 ); W.som( 'passo', { pos: o, volume: 2 } ); } o.y = y; o.vy = Math.abs( o.vy ) > 1.4 ? - o.vy * .38 : 0; o.vx *= .6; o.vz *= .6; } }
			o.g += dt * ( o.tipo === 'moeda' ? 5 : 1.2 ); if ( o.t > 24 ) { this.L.splice( i, 1 ); continue; } const some = o.t > 21 && ( o.t * 8 | 0 ) % 2; S.setScalar( some ? .001 : o.tipo === 'batata' ? 1.25 : 1 ); M.compose( v.set( o.x, o.y + ( o.vy === 0 && ! o.vai ? .05 + W.ritmo.golpe * .06 : 0 ), o.z ), Q.setFromEuler( E.set( o.tipo === 'batata' ? .3 : 0, o.g, 0 ) ), S ); if ( o.tipo === 'batata' ) this.batatas.setMatrixAt( nb ++, M ); else this.moedas.setMatrixAt( nm ++, M );

		}
		for ( const [ m, n ] of [ [ this.batatas, nb ], [ this.moedas, nm ] ] ) { m.count = n; m.visible = n > 0; if ( n ) m.instanceMatrix.needsUpdate = true; }

	}
	pega( o ) { const W = this.m, J = W.jogador; if ( o.tipo === 'batata' ) { W.cura( J, J.vidaMax * .10 ); W.som( 'sobe', { volume: .5 } ); W.ligado( 'batata' ); } else { this.tom = W.t < this.ate ? Math.min( 7, this.tom + 1 ) : 0; this.ate = W.t + .6; W.som( 'moeda', { tom: this.tom, volume: .7 } ); W.moedas = ( W.moedas ?? 0 ) + 1; W.hud?.moedas( W.moedas ); } }
	limpa() { this.L.length = 0; }

}
