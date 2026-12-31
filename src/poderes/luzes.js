// As luzes dos poderes. São sempre as mesmas (mudar a quantidade faria todos os materiais serem refeitos no meio da luta):
// apagadas valem zero. A primeira faz sombra de verdade no chão e nos corpos, calculada pelos ossos de quem está perto.
import * as THREE from 'three/webgpu';
import { Fn, If, Loop, uniform, uniformArray, float, int, positionWorld, length, dot, max, mix, smoothstep, select } from 'three/tsl';
import { CAMADA, CELULAR, CAPRICHO, clima, lim, F } from './comum.js';

const OSSOS = [ [ 'pelvis', 'neck_01', .150 ], [ 'neck_01', 'head', .105, .10 ], [ 'thigh_l', 'calf_l', .085 ], [ 'calf_l', 'foot_l', .060 ], [ 'thigh_r', 'calf_r', .085 ], [ 'calf_r', 'foot_r', .060 ], [ 'upperarm_l', 'lowerarm_l', .055 ], [ 'lowerarm_l', 'hand_l', .048, .10 ], [ 'upperarm_r', 'lowerarm_r', .055 ], [ 'lowerarm_r', 'hand_r', .048, .10 ] ];
const CAPS = 24, a = new THREE.Vector3(), b = new THREE.Vector3(), t3 = new THREE.Vector3();

export class Luzes {

	constructor( pai ) {

		const movel = CELULAR, n = this.quantas = Math.max( 1, Math.round( 3 * CAPRICHO ) ); this.vez = 0;
		this.no = uniformArray( Array.from( { length: n * 2 }, () => new THREE.Vector4() ), 'vec4' ); // para a poeira
		const caps = this.caps = uniformArray( Array.from( { length: CAPS * 2 }, () => new THREE.Vector4( 0, - 99, 0, .01 ) ), 'vec4' ), quantas = this.nCaps = uniform( 0, 'int' ), lugar = this.lugar = uniform( new THREE.Vector3() ), forca = this.forca = uniform( 0 );
		const gente = uniform( 0 ).onObjectUpdate( ( { object } ) => object.layers.mask & 1 << CAMADA && ! object.v ? 1 : 0 ); // no próprio corpo a sombra só vale longe da pele
		const sombra = Fn( () => {

			const s = float( 1 ).toVar();
			If( forca.greaterThan( .001 ), () => {

				const p = positionWorld, u = lugar.sub( p ), A = dot( u, u ).max( 1e-4 ), l = A.sqrt();
				Loop( { start: int( 0 ), end: quantas, type: 'int', condition: '<' }, ( { i } ) => {

					// menor distância entre o caminho da luz e o osso
					const P = caps.element( i.mul( 2 ) ), Q = caps.element( i.mul( 2 ).add( 1 ) ), v = Q.xyz.sub( P.xyz ), w = p.sub( P.xyz ), B = dot( u, v ), C = max( dot( v, v ), 1e-4 ), D = dot( u, w ), E = dot( v, w );
					const t1 = B.mul( E ).sub( C.mul( D ) ).div( max( A.mul( C ).sub( B.mul( B ) ), 1e-5 ) ).clamp( 0, 1 ), k = B.mul( t1 ).add( E ).div( C ).clamp( 0, 1 ), t = B.mul( k ).sub( D ).div( A ).clamp( 0, 1 );
					const d = length( w.add( u.mul( t ) ).sub( v.mul( k ) ) ), longe = t.mul( l ), macia = longe.mul( .10 ).add( .012 ), folga = select( gente.greaterThan( .5 ), .16, 0 );
					s.mulAssign( mix( 1, smoothstep( P.w.sub( macia ), P.w.add( macia ), d ), smoothstep( folga, folga.mul( 1.9 ).add( .03 ), longe ) ) );

				} );

			} );
			return s;

		} )();
		this.l = Array.from( { length: n }, ( _, i ) => {

			const l = new THREE.PointLight( 0xffffff, 0, 16, 2 ); l.layers.enable( CAMADA ); l.name = 'luz_poder_' + i; if ( i === 0 && ! movel ) { l.castShadow = true; l.shadow.shadowNode = sombra; }
			pai.add( l ); return { l, livre: true, id: 0, t: 0, dura: 1, sobe: 0, forca: 0, segue: null, fixa: false, solta: 0, pos: new THREE.Vector3(), cor: new THREE.Color(), alto: 0, treme: 0 };

		} );

	}

	/**
	 * Acende. forca 1 = clarão que lava o chão a 2 metros; dura e sobe em batidas; segue: () => Vector3;
	 * fixa: fica acesa até `apaga( luz )`. mestra: usa a que faz sombra. Devolve a luz (ou a mais fraca, se todas estiverem ocupadas).
	 */
	acende( { pos, cor, forca = 1, dura = 1, sobe = 0, segue = null, fixa = false, mestra = false, alto = 0, treme = 0, alcance = 16 } ) {

		let x = null; if ( mestra ) x = this.l[ 0 ]; else for ( const y of this.l ) if ( ! y.fixa && ( ! x || y.livre && ! x.livre || y.livre === x.livre && ( y === this.l[ 0 ] ? 1e3 : y.l.intensity ) < ( x === this.l[ 0 ] ? 1e3 : x.l.intensity ) ) ) x = y;
		x ??= this.l[ this.quantas - 1 ]; Object.assign( x, { livre: false, id: ++ this.vez, t: 0, dura, sobe, forca, segue, fixa, solta: 0, alto, treme } ); x.cor.copy( cor ); if ( pos ) x.pos.copy( pos ); x.l.distance = alcance; return { x, id: x.id };

	}

	apaga( luz, dura = .5 ) { const x = luz?.x; if ( x && x.id === luz.id && x.fixa ) { x.fixa = false; x.solta = Math.max( dura, .01 ); x.t = 0; x.dura = dura; } }
	muda( luz, forca, pos ) { const x = luz?.x; if ( x && x.id === luz.id ) { if ( forca !== undefined ) x.forca = forca; if ( pos ) x.pos.copy( pos ); } }

	atualiza( db, lutadores, perto ) {

		const k = 13 / clima.exp; let mais = false;
		this.l.forEach( ( x, i ) => {

			let f = 0; if ( ! x.livre ) {

				x.t += db; if ( x.segue ) { const p = x.segue(); if ( p ) x.pos.copy( p ); }
				f = x.fixa ? lim( x.sobe ? x.t / x.sobe : 1 ) : x.solta ? 1 - lim( x.t / x.solta ) : x.t < x.sobe ? F.entra( x.t / x.sobe ) : ( 1 - lim( ( x.t - x.sobe ) / x.dura ) ) ** 2.2;
				if ( ! x.fixa && x.t >= x.sobe + x.dura ) x.livre = true; if ( x.treme ) f *= 1 - x.treme * Math.random();

			}
			f *= x.forca * k; x.l.intensity = f; x.l.color.copy( x.cor ); x.l.position.set( x.pos.x, x.pos.y + x.alto, x.pos.z );
			this.no.array[ i * 2 ].set( x.l.position.x, x.l.position.y, x.l.position.z, 0 ); this.no.array[ i * 2 + 1 ].set( x.cor.r * f, x.cor.g * f, x.cor.b * f, 0 ); if ( i === 0 && f > .01 ) mais = true;

		} );
		this.forca.value = mais ? 1 : 0; if ( ! mais ) return; this.lugar.value.copy( this.l[ 0 ].l.position );
		// ossos de quem está perto da luz: o corpo inteiro do primeiro, tronco e pernas dos outros
		let c = 0; const L = this.caps.array, q = this.lugar.value; perto.length = 0; for ( const x of lutadores ) if ( x.vivo !== false && x.pos.distanceToSquared( q ) < 60 ) perto.push( x ); perto.sort( ( x, y ) => x.pos.distanceToSquared( q ) - y.pos.distanceToSquared( q ) );
		for ( let i = 0; i < perto.length && c < CAPS; i ++ ) {

			const o = perto[ i ].pers?.osso, e = ( perto[ i ].pers?.escala ?? 1 ) * ( perto[ i ].pers?.fator ?? 1 );
			if ( ! o?.pelvis ) { const h = perto[ i ].altura ?? 1.7, r = ( perto[ i ].raio ?? .35 ) * .8, p = perto[ i ].pos; L[ c * 2 ].set( p.x, p.y + r, p.z, r ); L[ c * 2 + 1 ].set( p.x, p.y + h - r, p.z, 0 ); c ++; continue; }
			for ( let j = 0; j < ( i ? 6 : 10 ) && c < CAPS; j ++, c ++ ) { const [ u, v, r, mais = 0 ] = OSSOS[ j ]; o[ u ].getWorldPosition( a ); o[ v ].getWorldPosition( b ); if ( mais ) b.addScaledVector( t3.copy( b ).sub( a ).normalize(), mais * e ); L[ c * 2 ].set( a.x, a.y, a.z, r * e ); L[ c * 2 + 1 ].set( b.x, b.y, b.z, 0 ); }

		}
		this.nCaps.value = c;

	}

	descarta() { for ( const x of this.l ) x.l.removeFromParent(); }

}
