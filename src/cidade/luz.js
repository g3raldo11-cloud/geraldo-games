// As três horas do dia e tudo que os materiais da cidade leem a cada quadro.
import * as THREE from 'three/webgpu';
import { uniform, vec3, float, mix, smoothstep, texture, equirectUV, positionGeometry, positionWorld, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, vec4, fog, exp, dot, max, pow, min, Fn } from 'three/tsl';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { RAIZ } from '../elenco/comum.js';

// dir = para onde fica o sol de verdade em Perdizes naquela hora (x leste, z sul); à noite é a lua, escolhida no olho
export const HORAS = {
	sol: { nome: 'Sol', hora: '10h30', ceu: 'sol', solNoCeu: [ .5947, 47.99 ], dir: [ .411, .814, - .411 ], cor: [ 1, .925, .82 ], sol: 8.2, ceuF: 1, exp: .60, poste: 0, janela: .10, mol: 0, ar: .0007, corAr: [ .46, .56, .74 ], terra: 1 },
	tarde: { nome: 'Tarde', hora: '17h15', ceu: 'tarde', solNoCeu: [ .5957, 10.02 ], dir: [ - .967, .175, - .186 ], cor: [ 1, .55, .235 ], sol: 14, ceuF: .60, tom: [ 1.20, .96, .80 ], exp: .64, poste: .18, janela: .5, mol: 0, ar: .0026, corAr: [ 1.12, .70, .42 ], terra: 1 },
	noite: { nome: 'Noite', hora: '20h30', ceu: 'noite', solNoCeu: [ .10, 40 ], dir: [ - .45, .75, .48 ], cor: [ .55, .68, 1 ], sol: .22, ceuF: .030, exp: 1.30, poste: 1, janela: 1, mol: 1, ar: .0042, corAr: [ .050, .044, .060 ], terra: 0 }
};

export const C = { // o que muda durante o jogo
	batida: uniform( 0 ), tempo: uniform( 0 ), golpe: uniform( 0 ), // batida = número de batidas com fração
	sol: uniform( new THREE.Vector3( 0, 1, 0 ) ), corSol: uniform( new THREE.Color( 1, 1, 1 ) ), forcaSol: uniform( new THREE.Color( 1, 1, 1 ) ), poste: uniform( 0 ), janela: uniform( 0 ), molhado: uniform( 0 ), noite: uniform( 0 ), ar: uniform( .001 ), corAr: uniform( new THREE.Color( .5, .6, .8 ) ), chaoLuz: uniform( new THREE.Color( .3, .25, .2 ) ), centro: uniform( new THREE.Vector3() ), danca: uniform( 1 ), lampada: uniform( new THREE.Vector3( 0, - 999, 0 ) ), olho: uniform( new THREE.Vector3( 0, 1e4, 0 ) )
};

const S = { giroA: uniform( 0 ), giroB: uniform( 0 ), fA: uniform( 1 ), fB: uniform( 1 ), noiteA: uniform( 0 ), noiteB: uniform( 0 ), k: uniform( 0 ), tomA: uniform( new THREE.Color( 1, 1, 1 ) ), tomB: uniform( new THREE.Color( 1, 1, 1 ) ) }, vazio = () => { const t = new THREE.DataTexture( new Uint8Array( [ 90, 120, 160, 255 ] ), 1, 1 ); t.needsUpdate = true; return t; };

export class Ceu {

	constructor() {

		const olha = ( t, giro, f, noite, d, tom ) => { const q = vec3( d.x.mul( giro.cos() ).add( d.z.mul( giro.sin() ) ), d.y, d.z.mul( giro.cos() ).sub( d.x.mul( giro.sin() ) ) ), n = texture( t, equirectUV( q ) ), alto = smoothstep( - .02, .35, d.y ), esc = mix( vec3( .050, .040, .046 ), vec3( .006, .010, .026 ), alto ); return { n, cor: mix( n.rgb.mul( f ).mul( tom ), n.rgb.sub( .32 ).max( 0 ).mul( .12 ).mul( alto ).add( esc ), noite ) }; };
		const d = positionGeometry.normalize(), a = olha( vazio(), S.giroA, S.fA, S.noiteA, d, S.tomA ), b = olha( vazio(), S.giroB, S.fB, S.noiteB, d, S.tomB ); this.tA = a.n; this.tB = b.n; const cor = mix( a.cor, b.cor, S.k ); this.ceus = {};
		const m = new THREE.MeshBasicNodeMaterial( { side: THREE.BackSide, depthWrite: false, fog: false } ); m.vertexNode = Fn( () => { const p = cameraProjectionMatrix.mul( vec4( cameraViewMatrix.mul( vec4( positionGeometry, 0 ) ).xyz, 1 ) ); return vec4( p.xy, p.w.mul( .999999 ), p.w ); } )();
		// perto do horizonte o céu se junta com a névoa da rua
		m.colorNode = mix( cor, C.corAr, exp( d.y.max( 0 ).mul( - 14 ) ).mul( .55 ).mul( C.noite.mul( .4 ).oneMinus() ) ); this.malha = new THREE.Mesh( new THREE.BoxGeometry( 20, 20, 20 ), m ); this.malha.frustumCulled = false; this.malha.renderOrder = - 10; this.malha.name = 'céu';
		// céu e chão iluminado para a luz de ambiente
		const e = new THREE.MeshBasicNodeMaterial( { side: THREE.BackSide, fog: false } ); e.colorNode = mix( C.chaoLuz, cor, smoothstep( - .06, .03, d.y ) ); this.cenaAmb = new THREE.Scene(); this.cenaAmb.add( new THREE.Mesh( new THREE.BoxGeometry( 20, 20, 20 ), e ) );

	}

	async baixa( nome ) {

		if ( this.ceus[ nome ] ) return this.ceus[ nome ]; const t = await new HDRLoader().loadAsync( `${RAIZ}assets/ceu/${nome}.hdr` ), d = t.image.data, mx = THREE.DataUtils.toHalfFloat( 22 );
		for ( let i = 0; i < d.length; i ++ ) if ( ( i & 3 ) !== 3 && d[ i ] > mx ) d[ i ] = mx; // o disco do sol já é a luz principal
		t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; return this.ceus[ nome ] = t;

	}

	/** põe o céu da hora no lado A (o de agora) ou B (o que vem) */
	poe( lado, h, t ) { const fi = ( h.solNoCeu[ 0 ] - .5 ) * 2 * Math.PI, g = h.nome === 'Noite' ? 1.9 : Math.atan2( h.dir[ 0 ], h.dir[ 2 ] ) - Math.atan2( Math.cos( fi ), Math.sin( fi ) ); this[ 't' + lado ].value = t; S[ 'giro' + lado ].value = g; S[ 'f' + lado ].value = h.ceuF; S[ 'tom' + lado ].value.setRGB( ...( h.tom || [ 1, 1, 1 ] ) ); S[ 'noite' + lado ].value = h.nome === 'Noite' ? 1 : 0; }
	/** só fica na placa o céu que está em uso */
	solta( menos ) { const t = this.ceus[ menos ]; this.tA.value = this.tB.value = t; for ( const n in this.ceus ) if ( n !== menos ) { this.ceus[ n ].dispose(); delete this.ceus[ n ]; } }
	set k( v ) { S.k.value = v; }

}

/** névoa de poeira: some com a distância e clareia na direção do sol */
export const nevoa = () => { const v = positionWorld.sub( cameraPosition ), l = v.length(), d = v.div( l.max( .001 ) ), s = pow( max( dot( d, C.sol ), 0 ), 6 ).mul( .55 ).mul( C.noite.oneMinus() ); return fog( mix( vec3( C.corAr ), vec3( C.corSol ).mul( 1.6 ), s ), exp( min( l, 900 ).negate().mul( C.ar ).mul( smoothstep( 60, - 5, positionWorld.y.sub( C.centro.y ) ).mul( .5 ).add( .5 ) ) ).oneMinus() ); };
