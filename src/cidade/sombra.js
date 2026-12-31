// Sombra do sol em três alcances: só personagens (nítida), rua em volta do jogador e quarteirões em volta (parada).
import * as THREE from 'three/webgpu';
import { Fn, If, float, vec2, uniform, shadow, texture, positionWorld, max, min, mix, smoothstep, abs, select } from 'three/tsl';
import { CAMADA } from '../elenco/comum.js';

const filtro = n => Fn( ( { depthTexture, shadowCoord, shadow } ) => { const r = shadow.radius / shadow.mapSize.x; let s = float( 0 ); for ( let i = 0; i < n; i ++ ) { const d = Math.sqrt( ( i + .5 ) / n ) * r, t = i * 2.399963; s = s.add( texture( depthTexture, shadowCoord.xy.add( vec2( Math.cos( t ) * d, Math.sin( t ) * d ) ) ).compare( shadowCoord.z ) ); } return s.div( n ); } );
class Luzinha extends THREE.Object3D { constructor() { super(); this.target = new THREE.Object3D(); this.castShadow = true; } }
const M = new THREE.Matrix4(), O = new THREE.Vector3(), CIMA = new THREE.Vector3( 0, 1, 0 ), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), P = new THREE.Vector3();

export class SombraCidade extends THREE.ShadowBaseNode {

	static get type() { return 'SombraCidade'; }

	constructor( luz, qualidade ) {

		super( luz ); const L = qualidade >= .9 ? 2048 : qualidade >= .6 ? 1536 : 1024; this.centro = new THREE.Vector3(); this.dir = new THREE.Vector3( 0, 1, 0 );
		this.niveis = [ { raio: 3.2, lado: L, tapas: 12, larg: 2.2, folga: .004, vies: - .0004, mask: 1 << CAMADA, longe: 24, cada: 1 }, { raio: 21, lado: L, tapas: 9, larg: 1.7, folga: .022, vies: - .0005, mask: 1 | 1 << CAMADA, longe: 130, cada: 1 }, { raio: 125, lado: L, tapas: 5, larg: 1.4, folga: .14, vies: - .0008, mask: 1, longe: 420, cada: 0 } ];
		if ( qualidade < .6 ) this.niveis.shift(); for ( const n of this.niveis ) { n.luz = new Luzinha(); const s = n.luz.shadow = luz.shadow.clone(); s.mapSize.set( n.lado, n.lado ); s.radius = n.larg; s.bias = n.vies; s.normalBias = n.folga; s.filterNode = filtro( n.tapas ); s.autoUpdate = false; s.needsUpdate = true; s.camera = new THREE.OrthographicCamera( - n.raio, n.raio, n.raio, - n.raio, .5, n.longe ); s.camera.layers.mask = n.mask; if ( ! ( n.mask & ~ 1 ) ) s.camera.layers.enable( 30 ); n.luz.name = `alcance ${n.raio}`; n.no = shadow( n.luz, s ); n.meio = uniform( new THREE.Vector3( 1e6, 0, 0 ) ); n.pos = new THREE.Vector3( 1e6, 0, 0 ); }
		this.eixoX = uniform( new THREE.Vector3( 1, 0, 0 ) ); this.eixoY = uniform( new THREE.Vector3( 0, 1, 0 ) );

	}

	/** chama uma vez por quadro, antes de desenhar */
	anda( centro, dir, forca ) {

		const virou = this.dir.distanceToSquared( dir ) > 1e-7; this.dir.copy( dir ); M.lookAt( dir, O, CIMA ); M.extractBasis( X, Y, Z ); this.eixoX.value.copy( X ); this.eixoY.value.copy( Y ); this.quadro = ( this.quadro || 0 ) + 1;
		for ( const n of this.niveis ) {

			const largo = n.cada === 0; if ( largo && ! virou && ! forca && n.pos.distanceTo( centro ) < 22 ) continue; const t = n.raio * 2 / n.lado, x = Math.round( centro.dot( X ) / t ) * t, y = Math.round( centro.dot( Y ) / t ) * t, z = centro.dot( Z ); n.pos.copy( centro );
			P.copy( X ).multiplyScalar( x ).addScaledVector( Y, y ).addScaledVector( Z, z ); n.meio.value.copy( P ); n.luz.target.position.copy( P ); n.luz.position.copy( P ).addScaledVector( Z, n.longe * .55 ); n.luz.updateMatrixWorld(); n.luz.target.updateMatrixWorld(); n.luz.shadow.needsUpdate = true;

		}

	}

	build( b ) { for ( const n of this.niveis ) if ( ! n.luz.parent && this.light.parent ) this.light.parent.add( n.luz, n.luz.target ); return super.build( b ); }

	setup() {

		return Fn( b => {

			this.setupShadowPosition( b ); const N = this.niveis, s = float( 1 ).toVar(), fora = n => { const d = positionWorld.sub( n.meio ); return max( abs( d.dot( this.eixoX ) ), abs( d.dot( this.eixoY ) ) ).div( n.raio ); }, a = N[ N.length - 2 ], c = N[ N.length - 1 ], fa = fora( a ).toVar(), fc = fora( c ).toVar();
			If( fc.lessThan( 1 ).and( fa.greaterThan( .86 ) ), () => { s.assign( mix( c.no, 1, smoothstep( .9, 1, fc ) ) ); } );
			If( fa.lessThan( 1 ), () => { s.assign( mix( a.no, s, smoothstep( .88, .99, fa ) ) ); } );
			if ( N.length > 2 ) If( fora( N[ 0 ] ).lessThan( .98 ), () => { s.assign( min( s, N[ 0 ].no ) ); } );
			return s;

		} )();

	}

	dispose() { for ( const n of this.niveis ) { n.no.dispose(); n.luz.removeFromParent(); n.luz.target.removeFromParent(); } super.dispose(); }

}
