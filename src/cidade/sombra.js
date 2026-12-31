// Sombra do sol em três alcances: só personagens (nítida), rua em volta do jogador e quarteirões em volta (parada).
import * as THREE from 'three/webgpu';
import { Fn, If, float, vec2, uniform, shadow, texture, positionWorld, max, min, mix, smoothstep, abs, select } from 'three/tsl';
import { CAMADA } from '../elenco/comum.js';
import { C } from './luz.js';

export const PERTO = 4; // camada de quem faz sombra perto do jogador

const filtro = n => Fn( ( { depthTexture, shadowCoord, shadow } ) => { const r = shadow.radius / shadow.mapSize.x; let s = float( 0 ); for ( let i = 0; i < n; i ++ ) { const d = Math.sqrt( ( i + .5 ) / n ) * r, t = i * 2.399963; s = s.add( texture( depthTexture, shadowCoord.xy.add( vec2( Math.cos( t ) * d, Math.sin( t ) * d ) ) ).compare( shadowCoord.z ) ); } return s.div( n ); } );
class Luzinha extends THREE.Object3D { constructor() { super(); this.target = new THREE.Object3D(); this.castShadow = true; } }
const M = new THREE.Matrix4(), O = new THREE.Vector3(), CIMA = new THREE.Vector3( 0, 1, 0 ), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), P = new THREE.Vector3();

/** à noite, o poste mais perto do jogador é uma luz de verdade: faz sombra na rua e em quem passa por baixo */
export class PosteDePerto {

	constructor( lampadas, cena, cor, forca, qualidade ) {

		this.lampadas = lampadas; const luz = () => { const p = new THREE.PointLight( new THREE.Color( ...cor ), 0, 27, 2 ); p.layers.enableAll(); cena.add( p ); return p; }; this.a = luz(); this.b = luz(); this.forca = forca; this.qual = - 1; this.k = 0; this.a.name = 'poste com sombra'; this.b.name = 'poste vizinho';
		const L = this.luz = new Luzinha(), s = L.shadow = new THREE.LightShadow( new THREE.PerspectiveCamera( 132, 1, .45, 30 ) ), n = qualidade >= .9 ? 1536 : qualidade >= .6 ? 1024 : 512, leve = qualidade < .6; s.camera.up.set( 0, 0, 1 ); s.camera.layers.mask = 1 << PERTO | 1 << CAMADA; s.mapSize.set( n, n ); s.radius = 2.6; s.bias = - .0012; s.normalBias = .03; s.filterNode = filtro( leve ? 4 : 9 ); s.autoUpdate = false; s.needsUpdate = true; s.intensity = 0; cena.add( L, L.target ); this.no = shadow( L, s ); this.a.castShadow = true; this.a.shadow.shadowNode = this.no;

	}

	atualiza( dt, p, ligado, desenha = true ) {

		const l = this.lampadas; if ( ligado < .02 ) { this.a.intensity = this.b.intensity = 0; this.a.visible = this.b.visible = false; this.qual = - 1; return; } let i = - 1, j = - 1, di = 1e9, dj = 1e9; for ( let k = 0; k < l.length; k ++ ) { const d = ( l[ k ][ 0 ] - p.x ) ** 2 + ( l[ k ][ 2 ] - p.z ) ** 2; if ( d < di ) { j = i; dj = di; i = k; di = d; } else if ( d < dj ) { j = k; dj = d; } }
		const troca = this.qual !== i && this.qual !== - 1; this.k = Math.max( 0, Math.min( 1, this.k + ( troca ? - dt : dt ) * 5 ) ); if ( this.qual === - 1 || troca && this.k === 0 ) { this.qual = i; const q = l[ i ]; this.luz.position.set( ...q ); this.luz.target.position.set( q[ 0 ], q[ 1 ] - 5, q[ 2 ] ); this.luz.updateMatrixWorld(); this.luz.target.updateMatrixWorld(); C.lampada.value.set( ...q ); }
		const outro = this.qual === i ? j : i; this.a.position.set( ...l[ this.qual ] ); this.b.position.set( ...l[ outro ] ); this.a.visible = this.b.visible = true; this.a.intensity = this.b.intensity = this.forca * ligado; this.luz.shadow.intensity = this.k; if ( desenha || troca ) this.luz.shadow.needsUpdate = true;

	}

	descarta() { this.no.dispose(); for ( const o of [ this.a, this.b, this.luz, this.luz.target ] ) o.removeFromParent(); }

}

export class SombraCidade extends THREE.ShadowBaseNode {

	static get type() { return 'SombraCidade'; }

	constructor( luz, qualidade ) {

		super( luz ); const L = qualidade >= .9 ? 2048 : qualidade >= .6 ? 1536 : qualidade >= .4 ? 1024 : 768, leve = qualidade < .6; this.centro = new THREE.Vector3(); this.dir = new THREE.Vector3( 0, 1, 0 );
		this.niveis = [ { raio: 3.2, lado: 1024, tapas: 12, larg: 2.2, folga: .004, vies: - .0004, mask: 1 << CAMADA, longe: 24, cada: 1 }, { raio: leve ? 15 : 21, lado: L, tapas: leve ? 5 : 9, larg: 1.7, folga: .022, vies: - .0005, mask: 1 << PERTO | 1 << CAMADA, longe: 130, cada: leve ? 2 : 1 }, { raio: leve ? 80 : 125, lado: L, tapas: leve ? 3 : 5, larg: 1.4, folga: .14, vies: - .0008, mask: 1 << 3, longe: 420, cada: 0 } ];
		if ( qualidade < .6 ) this.niveis.shift(); for ( const n of this.niveis ) { n.luz = new Luzinha(); const s = n.luz.shadow = luz.shadow.clone(); s.mapSize.set( n.lado, n.lado ); s.radius = n.larg; s.bias = n.vies; s.normalBias = n.folga; s.filterNode = filtro( n.tapas ); s.autoUpdate = false; s.needsUpdate = true; s.camera = new THREE.OrthographicCamera( - n.raio, n.raio, n.raio, - n.raio, .5, n.longe ); s.camera.layers.mask = n.mask; if ( ! ( n.mask & ~ 1 ) ) s.camera.layers.enable( 30 ); n.luz.name = `alcance ${n.raio}`; n.no = shadow( n.luz, s ); n.meio = uniform( new THREE.Vector3( 1e6, 0, 0 ) ); n.pos = new THREE.Vector3( 1e6, 0, 0 ); }
		this.eixoX = uniform( new THREE.Vector3( 1, 0, 0 ) ); this.eixoY = uniform( new THREE.Vector3( 0, 1, 0 ) );

	}

	/** chama uma vez por quadro, antes de desenhar */
	anda( centro, dir, forca ) {

		const virou = this.dir.distanceToSquared( dir ) > 1e-7; this.dir.copy( dir ); M.lookAt( dir, O, CIMA ); M.extractBasis( X, Y, Z ); this.eixoX.value.copy( X ); this.eixoY.value.copy( Y ); this.quadro = ( this.quadro || 0 ) + 1; let refez = false;
		for ( const n of this.niveis ) {

			const largo = n.cada === 0; if ( ! largo && C.noite.value > .5 ) continue; if ( largo && ! virou && ! forca && n.pos.distanceTo( centro ) < n.raio * .176 ) continue; if ( n.cada === 2 && this.quadro & 1 && ! forca && n.feito ) continue; n.feito = true; if ( largo ) refez = true; const t = n.raio * 2 / n.lado, x = Math.round( centro.dot( X ) / t ) * t, y = Math.round( centro.dot( Y ) / t ) * t, z = centro.dot( Z ); n.pos.copy( centro );
			P.copy( X ).multiplyScalar( x ).addScaledVector( Y, y ).addScaledVector( Z, z ); n.meio.value.copy( P ); n.luz.target.position.copy( P ); n.luz.position.copy( P ).addScaledVector( Z, n.longe * .55 ); n.luz.updateMatrixWorld(); n.luz.target.updateMatrixWorld(); n.luz.shadow.needsUpdate = true;

		}
		return refez;

	}

	build( b ) { for ( const n of this.niveis ) if ( ! n.luz.parent && this.light.parent ) this.light.parent.add( n.luz, n.luz.target ); return super.build( b ); }

	setup() {

		return Fn( b => {

			this.setupShadowPosition( b ); const N = this.niveis, s = float( 1 ).toVar(), fora = n => { const d = positionWorld.sub( n.meio ); return max( abs( d.dot( this.eixoX ) ), abs( d.dot( this.eixoY ) ) ).div( n.raio ); }, a = N[ N.length - 2 ], c = N[ N.length - 1 ], fa = fora( a ).toVar(), fc = fora( c ).toVar();
			If( fc.lessThan( 1 ).and( fa.greaterThan( .86 ).or( C.noite.greaterThan( .5 ) ) ), () => { s.assign( mix( c.no, 1, smoothstep( .9, 1, fc ) ) ); } );
			If( fa.lessThan( 1 ).and( C.noite.lessThan( .5 ) ), () => { s.assign( mix( a.no, s, smoothstep( .88, .99, fa ) ) ); } );
			if ( N.length > 2 ) If( fora( N[ 0 ] ).lessThan( .98 ).and( C.noite.lessThan( .5 ) ), () => { s.assign( min( s, N[ 0 ].no ) ); } );
			return s;

		} )();

	}

	dispose() { for ( const n of this.niveis ) { n.no.dispose(); n.luz.removeFromParent(); n.luz.target.removeFromParent(); } super.dispose(); }

}
