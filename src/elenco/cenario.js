// A praça onde os personagens ficam. Lugar inventado, no clima de cidade pequena de Minas.
import * as THREE from 'three/webgpu';
import {
	Fn, float, vec2, vec3, vec4, uniform, uniformArray, uv, texture, attribute, positionWorld, normalWorld, normalMap, mix, smoothstep, abs, sin, fract,
	floor, dot, length, step, mx_noise_float, mx_fractal_noise_float, time, reflector, cameraPosition, instanceIndex, instancedArray, hash, positionLocal,
	If, equirectUV, positionGeometry, Loop, cos
} from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RAIZ, CAMADA } from './comum.js';
import { CELULAR, LADO, encolhe, encolheJa } from './aparelho.js';
import { U } from './materiais.js';

const g2r = g => g * Math.PI / 180;

/** Sombra em cima do personagem: 16 amostras em espiral, sempre no mesmo lugar. O filtro padrão sorteia a posição em cada pixel e deixava a pele pontilhada. */
const sombraFina = Fn( ( { depthTexture, shadowCoord, shadow } ) => {

	const n = 16, r = shadow.radius / shadow.mapSize.x;
	let soma = float( 0 );
	for ( let i = 0; i < n; i ++ ) { const d = Math.sqrt( ( i + .5 ) / n ) * r, t = i * 2.399963; soma = soma.add( texture( depthTexture, shadowCoord.xy.add( vec2( Math.cos( t ) * d, Math.sin( t ) * d ) ) ).compare( shadowCoord.z ) ); }
	return soma.div( n );

} );
export const CHAO = 2; // camada do chão com espelho
const CIMA = new THREE.Vector3( 0, 1, 0 );
export const HORAS = {
	sol: { nome: 'Sol', hora: '10h30', ceu: 'sol', solNoCeu: [ .5947, 47.99 ], az: - 46, el: 54, cor: [ 1, .925, .82 ], sol: 8.2, ceuF: 1, exp: .60, poste: 0, janela: .10, mol: 0, ar: .0022 },
	tarde: { nome: 'Tarde', hora: '17h15', ceu: 'tarde', solNoCeu: [ .5957, 10.02 ], az: 62, el: 10, cor: [ 1, .60, .30 ], sol: 11.5, ceuF: .62, exp: .62, poste: .15, janela: .5, mol: 0, ar: .0045 },
	noite: { nome: 'Noite', hora: '20h30', ceu: 'noite', solNoCeu: [ .10, 40 ], az: 150, el: 40, cor: [ .55, .68, 1 ], sol: .10, ceuF: .030, exp: 1.30, poste: 1, janela: 1, mol: 1, ar: .010 }
};

const E = { noite: uniform( 0 ), janela: uniform( 0 ), ceuF: uniform( 1 ), giro: uniform( 0 ), pes: uniformArray( Array.from( { length: 6 }, () => new THREE.Vector4( 0, - 9, 0, .01 ) ), 'vec4' ) };

const MIUDO = CELULAR ? 'p/' : '', FUNDO = CELULAR ? LADO / 2 : LADO; // o cenário fica desfocado: no celular ele leva metade do tamanho
const imagem = new THREE.TextureLoader(), carregaG = new GLTFLoader(), carregaImg = { load: u => imagem.load( u, t => encolheJa( t, FUNDO ) ) }, SOMBRA = CELULAR ? .5 : 1;
function tex( nome ) {

	const T = ( f, srgb ) => { const t = carregaImg.load( `${RAIZ}assets/tex/${MIUDO}${nome}/${f}.webp` ); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if ( srgb ) t.colorSpace = THREE.SRGBColorSpace; return t; };
	return { cor: T( 'cor', true ), normal: T( 'normal' ), arm: T( 'arm' ) };

}

/** Material de parede/chão com escala em metros, cor por vértice e sujeira perto do chão */
function mat( nome, o = {} ) {

	const t = tex( nome ), p = ( o.uv ?? uv() ).div( o.tam ?? 2 ), m = new THREE.MeshStandardNodeMaterial( { side: o.lado ?? THREE.FrontSide } );
	const c = texture( t.cor, p ), arm = texture( t.arm, p ); let cor = c.rgb;
	if ( o.cinza ) cor = mix( vec3( dot( cor, vec3( .3, .59, .11 ) ) ), cor, 1 - o.cinza ).mul( o.ganho ?? 1.6 );
	if ( o.tinta !== false ) cor = cor.mul( attribute( 'color', 'vec3' ) );
	if ( o.suja ) { const n = mx_fractal_noise_float( positionWorld.mul( vec3( 1.3, .8, 1.3 ) ), 3 ); const pe = smoothstep( .95, .0, positionWorld.y.add( n.mul( .5 ) ) ); cor = cor.mul( mix( vec3( 1 ), vec3( .50, .40, .32 ), pe.mul( .75 ) ) ).mul( n.mul( .12 ).add( 1 ) ); }
	m.colorNode = o.cor ? o.cor( cor, p ) : cor; m.normalNode = normalMap( texture( t.normal, p ), vec2( o.relevo ?? 1 ) ); m.roughnessNode = arm.g.mul( o.rug ?? 1 ).clamp( .05, 1 ); m.metalnessNode = o.metal ? arm.b : float( 0 ); m.aoNode = arm.r;
	return m;

}

// ───────────── formas

const pinta = ( g, c ) => { const n = g.attributes.position.count, a = new Float32Array( n * 3 ), k = new THREE.Color( c ); for ( let i = 0; i < n; i ++ ) k.toArray( a, i * 3 ); g.setAttribute( 'color', new THREE.BufferAttribute( a, 3 ) ); return g; };
/** Caixa com UV em metros */
function caixa( w, h, d, x, y, z, c = 0xffffff, rx = 0 ) {

	const g = new THREE.BoxGeometry( w, h, d ).toNonIndexed(), P = g.attributes.position, N = g.attributes.normal, T = g.attributes.uv;
	for ( let i = 0; i < P.count; i ++ ) { const [ X, Y, Z ] = [ P.getX( i ), P.getY( i ), P.getZ( i ) ]; if ( Math.abs( N.getX( i ) ) > .5 ) T.setXY( i, Z + z, Y + y ); else if ( Math.abs( N.getY( i ) ) > .5 ) T.setXY( i, X + x, Z + z ); else T.setXY( i, X + x, Y + y ); }
	if ( rx ) g.rotateX( rx ); g.translate( x, y, z ); return pinta( g, c );

}

/** Parede com buracos: furos = [x, y, largura, altura] a partir do canto de baixo */
function parede( w, h, furos, esp, x, z, c ) {

	const s = new THREE.Shape( [ new THREE.Vector2( 0, 0 ), new THREE.Vector2( w, 0 ), new THREE.Vector2( w, h ), new THREE.Vector2( 0, h ) ] );
	for ( const [ a, b, l, k ] of furos ) s.holes.push( new THREE.Path( [ new THREE.Vector2( a, b ), new THREE.Vector2( a, b + k ), new THREE.Vector2( a + l, b + k ), new THREE.Vector2( a + l, b ) ] ) );
	const g = new THREE.ExtrudeGeometry( s, { depth: esp, bevelEnabled: false } ); g.translate( x, 0, z - esp ); const T = g.attributes.uv; for ( let i = 0; i < T.count; i ++ ) T.setXY( i, T.getX( i ) + x, T.getY( i ) );
	g.deleteAttribute( 'normal' ); const f = g.index ? g.toNonIndexed() : g; f.computeVertexNormals(); return pinta( f, c );

}

function placa( texto, sub, fundo, cor, w, h ) {

	const c = document.createElement( 'canvas' ); c.width = 1024; c.height = Math.round( 1024 * h / w ); const x = c.getContext( '2d' );
	x.fillStyle = fundo; x.fillRect( 0, 0, c.width, c.height ); x.strokeStyle = cor; x.lineWidth = 10; x.strokeRect( 18, 18, c.width - 36, c.height - 36 );
	x.fillStyle = cor; x.textAlign = 'center'; x.textBaseline = 'middle'; let t = c.height * ( sub ? .44 : .6 ); const f = s => `900 ${s}px "Archivo Variable", "Arial Black", Impact, sans-serif`; x.font = f( t ); while ( x.measureText( texto ).width > c.width - 90 ) { t *= .95; x.font = f( t ); }
	x.fillText( texto, c.width / 2, c.height * ( sub ? .40 : .53 ) ); if ( sub ) { x.font = `700 ${c.height * .17}px "Archivo Variable", Arial, sans-serif`; x.fillText( sub, c.width / 2, c.height * .76 ); }
	// desgaste de sol e chuva
	for ( let i = 0; i < 260; i ++ ) { x.globalAlpha = Math.random() * .10; x.fillStyle = Math.random() < .5 ? '#000' : '#fff'; x.fillRect( Math.random() * c.width, Math.random() * c.height, Math.random() * 46, Math.random() * 5 ); } x.globalAlpha = 1;
	const m = new THREE.CanvasTexture( c ); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 8; return m;

}

/** Fundo de loja desenhado: prateleira, balcão e telas. Fica sempre desfocado atrás do personagem */
function interior( tipo, w, h ) {

	const c = document.createElement( 'canvas' ); c.width = 1024; c.height = Math.round( 1024 * h / w ); const x = c.getContext( '2d' ), W = c.width, H = c.height, R = ( () => { let s = 7 + w * 31; return () => ( s = ( s * 16807 ) % 2147483647 ) / 2147483647; } )(), cx = ( cor, a, b, l, k ) => { x.fillStyle = cor; x.fillRect( a, b, l, k ); };
	const g = x.createLinearGradient( 0, 0, 0, H ); if ( tipo === 'lan' ) { g.addColorStop( 0, '#2a3350' ); g.addColorStop( 1, '#10131f' ); } else { g.addColorStop( 0, '#c9a878' ); g.addColorStop( 1, '#6b4d33' ); } x.fillStyle = g; x.fillRect( 0, 0, W, H );
	if ( tipo === 'lan' ) {

		for ( let i = 0; i < 6; i ++ ) { const a = 40 + i * 165, k = [ '#5fb4ff', '#8f6bff', '#58e0a0', '#5fb4ff', '#ff8a5c', '#7fd2ff' ][ i ], b = H * .46; cx( '#0b0d14', a - 6, b - 6, 142, 92 ); const q = x.createLinearGradient( a, b, a + 130, b + 80 ); q.addColorStop( 0, k ); q.addColorStop( 1, '#16203c' ); x.fillStyle = q; x.fillRect( a, b, 130, 80 ); for ( let j = 0; j < 5; j ++ ) cx( 'rgba(255,255,255,.5)', a + 10 + R() * 60, b + 10 + j * 14, 20 + R() * 40, 4 ); }
		cx( '#3b2f2a', 0, H * .62, W, 26 ); for ( let i = 0; i < 6; i ++ ) { const a = 62 + i * 165; x.fillStyle = '#14161c'; x.beginPath(); x.roundRect( a, H * .55, 92, H * .27, 24 ); x.fill(); cx( '#0c0d11', a + 40, H * .8, 12, H * .15 ); cx( i % 2 ? '#b32c2c' : '#2c62b3', a + 12, H * .57, 9, H * .2 ); }
		for ( let i = 0; i < 4; i ++ ) cx( [ '#7a3140', '#31557a', '#6b5a2a', '#3f6b48' ][ i ], 90 + i * 240, H * .12, 110, H * .22 );

	} else {

		for ( let l = 0; l < 3; l ++ ) { const b = H * ( .14 + l * .15 ); cx( '#5b3d25', 30, b + H * .10, W - 60, 10 ); for ( let a = 44; a < W - 70; ) { const s = 26 + R() * 34, k = 24 + R() * H * .06, d = 25 + R() * 14; x.fillStyle = tipo === 'pao' ? `hsl(${d},${50 + R() * 20}%,${34 + R() * 26}%)` : `hsl(${[ 8, 30, 45, 120, 205 ][ R() * 5 | 0 ]},${30 + R() * 30}%,${28 + R() * 30}%)`; x.beginPath(); x.roundRect( a, b + H * .10 - k, s, k, tipo === 'pao' ? 14 : 5 ); x.fill(); a += s + 5 + R() * 14; } }
		cx( '#efe2c8', W * .60, H * .05, W * .32, H * .07 ); cx( '#8a2c20', 0, H * .64, W, H * .3 ); cx( '#d9c7a4', 0, H * .62, W, 18 ); const q = x.createLinearGradient( 0, H * .66, 0, H * .84 ); q.addColorStop( 0, '#f3d9a0' ); q.addColorStop( 1, '#a8793f' ); x.fillStyle = q; x.fillRect( 40, H * .67, W - 80, H * .15 ); for ( let a = 60; a < W - 100; a += 44 ) { x.fillStyle = `hsl(${28 + R() * 10},60%,${38 + R() * 16}%)`; x.beginPath(); x.ellipse( a + 16, H * .79, 19, 13, 0, 0, 7 ); x.fill(); }

	}
	const s = x.createRadialGradient( W / 2, H * .3, H * .1, W / 2, H * .5, W * .7 ); s.addColorStop( 0, 'rgba(0,0,0,0)' ); s.addColorStop( 1, 'rgba(0,0,0,.6)' ); x.fillStyle = s; x.fillRect( 0, 0, W, H );
	const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; return t;

}

export class Cenario {

	constructor( renderer ) {

		this.r = renderer; this.cena = new THREE.Scene(); this.ceus = {}; this.capturas = {}; this.hora = null; this.cai = [];

	}

	async monta( aviso ) {

		const C = this.cena; let feito = 0; const conta = p => p.then( x => { aviso?.( ++ feito / 9 ); return x; } );
		const G = n => conta( carregaG.loadAsync( `${RAIZ}assets/mod/${MIUDO}${n}/${n}.${CELULAR ? 'glb' : 'gltf'}` ).then( g => encolhe( g.scene, FUNDO ) ) );
		this.luzes(); this.ceuMalha(); this.chao(); this.casas();
		const [ arv, poste, banco, vaso, moita, planta, cad, som ] = await Promise.all( [ conta( carregaG.loadAsync( `${RAIZ}assets/mod/${MIUDO}jacaranda/jacaranda.glb` ).then( g => encolhe( g.scene, FUNDO ) ) ), G( 'street_lamp_01' ), G( 'painted_wooden_bench' ), G( 'planter_box_01' ), G( 'shrub_02' ), G( 'pachira_aquatica_01' ), G( 'plastic_monobloc_chair_01' ), G( 'boombox' ) ] );
		this.arvores( arv ); this.moveis( { poste, banco, vaso, moita, planta, cad, som } ); this.varal(); this.petalas();
		C.traverse( o => { if ( o.isMesh && ! o.userData.semSombra ) { o.receiveShadow = true; o.castShadow = ! o.userData.chao; } } );

	}

	// ───────────── luz

	luzes() {

		const C = this.cena, s = this.solC = new THREE.DirectionalLight( 0xffffff, 1 ), p = this.solP = new THREE.DirectionalLight( 0xffffff, 1 );
		s.castShadow = true; Object.assign( s.shadow.camera, { left: - 15, right: 15, top: 13, bottom: - 13, near: 1, far: 90 } ); s.shadow.mapSize.set( 4096 * SOMBRA, 4096 * SOMBRA ); s.shadow.bias = - .0006; s.shadow.normalBias = .03; s.shadow.radius = 2.5; s.shadow.autoUpdate = false;
		// sombra só do personagem: fina e nítida
		p.castShadow = true; Object.assign( p.shadow.camera, { near: .5, far: 14 } ); p.shadow.mapSize.set( 2048 * SOMBRA, 2048 * SOMBRA ); p.shadow.bias = - .0005; p.shadow.normalBias = .003; p.shadow.radius = 1.8; p.shadow.filterNode = sombraFina; p.shadow.camera.layers.mask = 1 << CAMADA; p.layers.set( CAMADA );
		const l = this.lampada = new THREE.SpotLight( 0xffffff, 0, 14, g2r( 62 ), .7, 1.6 ); l.castShadow = true; l.shadow.mapSize.set( 2048 * SOMBRA, 2048 * SOMBRA ); Object.assign( l.shadow.camera, { near: .4, far: 14 } ); l.shadow.bias = - .0012; l.shadow.normalBias = .012; l.shadow.radius = 5; l.shadow.filterNode = sombraFina; l.shadow.camera.layers.mask = 1 | 1 << CAMADA; l.layers.enable( CAMADA );
		const c = this.contra = new THREE.SpotLight( 0xffffff, 0, 16, g2r( 40 ), .8, 1.4 ); c.layers.set( CAMADA );
		this.vitrine = new THREE.PointLight( 0xffc27a, 0, 11, 1.7 ); this.vitrine.position.set( 1.6, 2.1, - 11.2 ); this.vitrine2 = new THREE.PointLight( 0x9fd0ff, 0, 10, 1.7 ); this.vitrine2.position.set( - 6.2, 2.1, - 11.2 );
		C.add( s, s.target, p, p.target, l, l.target, c, c.target, this.vitrine, this.vitrine2 );

	}

	ceuMalha() {

		const d = positionGeometry.normalize(), a = E.giro, q = vec3( d.x.mul( a.cos() ).add( d.z.mul( a.sin() ) ), d.y, d.z.mul( a.cos() ).sub( d.x.mul( a.sin() ) ) );
		this.texCeu = texture( new THREE.DataTexture( new Uint8Array( 4 ), 1, 1 ), equirectUV( q ) ); const m = this.matCeu = new THREE.MeshBasicNodeMaterial( { side: THREE.BackSide, depthWrite: false } );
		const alto = smoothstep( - .02, .35, d.y ), noite = mix( vec3( .050, .040, .046 ), vec3( .006, .010, .026 ), alto );
		m.colorNode = mix( this.texCeu.rgb.mul( E.ceuF ), this.texCeu.rgb.sub( .32 ).max( 0 ).mul( .12 ).mul( alto ).add( noite ), E.noite );
		const s = new THREE.Mesh( new THREE.SphereGeometry( 300, 48, 32 ), m ); s.renderOrder = - 10; s.frustumCulled = false; s.castShadow = false; s.userData.semSombra = true; this.cena.add( s );

	}

	// ───────────── chão

	chao() {

		const C = this.cena, plano = ( w, d, x, y, z, m ) => { const g = new THREE.PlaneGeometry( w, d, 1, 1 ).rotateX( - Math.PI / 2 ), T = g.attributes.uv, P = g.attributes.position; for ( let i = 0; i < T.count; i ++ ) T.setXY( i, P.getX( i ) + x, P.getZ( i ) + z ); pinta( g, 0xffffff ); const o = new THREE.Mesh( g, m ); o.position.set( x, y, z ); o.userData.chao = true; o.castShadow = false; C.add( o ); return o; };

		// sombra suave de contato embaixo dos pés
		const contato = Fn( () => { const a = float( 1 ).toVar(); Loop( 6, ( { i } ) => { const e = E.pes.element( i ), d = e.xyz.sub( positionWorld ), l = length( d ).max( .001 ); a.mulAssign( float( 1 ).sub( d.y.max( 0 ).div( l ).mul( e.w.mul( e.w ).div( l.mul( l ) ) ).mul( 1.5 ).clamp( 0, .94 ) ) ); } ); return a; } )();
		const poca = () => { const n = mx_fractal_noise_float( vec3( positionWorld.xz.mul( .62 ), 3.1 ), 3 ).add( mx_noise_float( vec3( positionWorld.xz.mul( 3.1 ), .7 ) ).mul( .10 ) ); return smoothstep( .02, .26, n ); };
		const folha = p => { const q = p.mul( 7.5 ), c = floor( q ), f = fract( q ).sub( .5 ), h = hash( c.x.add( c.y.mul( 57.3 ) ).add( 900 ) ), a = h.mul( 40 ), r = vec2( f.x.mul( cos( a ) ).add( f.y.mul( sin( a ) ) ), f.y.mul( cos( a ) ).sub( f.x.mul( sin( a ) ) ) ).add( vec2( h.sub( .5 ).mul( .4 ), fract( h.mul( 17 ) ).sub( .5 ).mul( .4 ) ) ); return smoothstep( .16, .13, length( r.mul( vec2( 1, 1.9 ) ) ) ).mul( step( .80, fract( h.mul( 91.7 ) ) ) ); };

		const base = ( nome, tam, o = {}, t = tex( nome ) ) => {

			const p = positionWorld.xz.div( tam ), c = texture( t.cor, p ).rgb, arm = texture( t.arm, p ), m = new THREE.MeshStandardNodeMaterial();
			const n = mx_fractal_noise_float( vec3( positionWorld.xz.mul( .45 ), 1 ), 3 ), mancha = n.mul( .22 ).add( 1 );
			const agua = poca().mul( E.noite ).mul( o.agua ?? 1 ), umido = E.noite.mul( .55 ).add( agua.mul( .45 ) );
			let cor = c.mul( mancha ).mul( o.tom ?? 1 );
			if ( o.petala ) { const f = folha( positionWorld.xz ), k = smoothstep( - .15, .35, mx_noise_float( vec3( positionWorld.xz.mul( .5 ).add( vec2( 3.3, 1.2 ) ), 2 ) ) ).mul( smoothstep( .4, 2.6, abs( positionWorld.x ).add( positionWorld.z.negate().mul( .4 ) ) ) ); cor = mix( cor, vec3( .30, .19, .52 ), f.mul( k ).mul( .85 ) ); }
			m.colorNode = cor.mul( mix( 1, .42, umido ) );
			const nr = texture( t.normal, p ).xyz.mul( 2 ).sub( 1 );
			m.normalNode = normalMap( vec4( vec3( nr.xy.mul( mix( 1, .04, agua ) ), nr.z ).mul( .5 ).add( .5 ), 1 ) );
			m.roughnessNode = mix( arm.g, mix( .42, .045, agua ), E.noite ).clamp( .04, 1 ); m.metalnessNode = float( 0 ); m.aoNode = arm.r.mul( contato );
			return { m, agua, nr, refaz: () => base( nome, tam, o, t ) };

		};

		const calc = base( 'patterned_concrete_pavers', 1.6, { petala: true, tom: 1.05 } ), asf = base( 'asphalt_02', 4, { tom: .82 } );
		this.calcada = plano( 44, 12, 0, 0, 2.8, calc.m ); const rua = plano( 44, 7, 0, - .15, - 6.8, asf.m ); plano( 44, 2.4, 0, - .004, - 11.6, base( 'concrete_pavement', 1.6, { agua: .5 } ).m ); plano( 90, 60, 0, - .2, - 40, base( 'red_laterite_soil_stones', 3, { agua: .2 } ).m );
		// reflexo de espelho nas poças, só à noite. O chão fica numa camada própria para não se refletir nele mesmo
		const refl = this.refl = reflector( { resolutionScale: CELULAR ? .32 : .5, bounces: false, generateMipmaps: true } ); refl.target.rotateX( - Math.PI / 2 ); C.add( refl.target ); this.espelhos = [];
		for ( const [ obj, seco ] of [ [ this.calcada, calc ], [ rua, asf ] ] ) {

			const k = seco.refaz(), V = cameraPosition.sub( positionWorld ).normalize(), F = V.y.clamp().oneMinus().pow( 5 ).mul( .96 ).add( .04 );
			// chão molhado espicha as luzes na vertical: bastante no piso úmido, pouco na poça
			const base = refl.uvNode.add( k.nr.xy.mul( mix( .035, .009, k.agua ) ) ), passo = mix( .017, .0042, k.agua ), nivel = mix( 3.4, 1.3, k.agua ); let soma = vec3( 0 ), peso = 0;
			for ( let i = - 4; i <= 4; i ++ ) { const g = Math.exp( - i * i / 7 ); soma = soma.add( refl.sample( base.add( vec2( 0, passo.mul( i ) ) ) ).level( nivel ).rgb.min( 14 ).mul( g ) ); peso += g; }
			k.m.emissiveNode = soma.div( peso ).mul( F ).mul( mix( .28, 1, k.agua ) );
			this.espelhos.push( { obj, seco: seco.m, molhado: k.m } );

		}

		// meio-fio
		const mf = mat( 'concrete_wall_004', { tam: 1.4, suja: false } ), g = []; for ( let x = - 22; x < 22; x += 1 ) { g.push( caixa( .985, .20, .14, x + .5, - .095, - 3.27, 0xcfccc4 ), caixa( .985, .20, .14, x + .5, - .095, - 10.37, 0xcfccc4 ) ); }
		const o = new THREE.Mesh( mergeGeometries( g ), mf ); o.userData.chao = true; C.add( o );
		// faixa do meio da rua, gasta
		const fx = []; for ( let x = - 20; x < 20; x += 5 ) fx.push( caixa( 2.4, .004, .11, x, - .147, - 6.8, 0xf0c033 ) ); const mfx = new THREE.MeshStandardNodeMaterial( { roughness: .8 } ); mfx.colorNode = attribute( 'color', 'vec3' ).mul( .8 ); mfx.opacityNode = smoothstep( - .1, .2, mx_noise_float( positionWorld.mul( 9 ) ).add( .25 ) ); mfx.transparent = true; const of = new THREE.Mesh( mergeGeometries( fx ), mfx ); of.userData.chao = true; C.add( of );

	}

	// ───────────── casas e lojas do outro lado da rua

	casas() {

		const C = this.cena, L = { reboco: [], liso: [], porta: [], madeira: [], vidro: [], telha: [], metal: [], ferro: [], escuro: [], tanque: [] }, z = - 12.55, luzes = [];
		const poe = ( k, ...a ) => L[ k ].push( ...a );
		const janela = ( x, y, w, h, c, venez ) => { // folha, marco e vidro no vão
			poe( 'vidro', caixa( w, h, .02, x + w / 2, y + h / 2, z - .13 ) ); const f = .055; poe( 'madeira', caixa( w, f, .07, x + w / 2, y + f / 2, z - .10, c ), caixa( w, f, .07, x + w / 2, y + h - f / 2, z - .10, c ), caixa( f, h, .07, x + f / 2, y + h / 2, z - .10, c ), caixa( f, h, .07, x + w - f / 2, y + h / 2, z - .10, c ), caixa( f, h, .06, x + w / 2, y + h / 2, z - .10, c ), caixa( w, .035, .05, x + w / 2, y + h * .62, z - .10, c ) );
			poe( 'liso', caixa( w + .24, .07, .16, x + w / 2, y - .035, z + .05, 0xe9e4d8 ) ); if ( venez ) for ( const s of [ - 1, 1 ] ) { const cx = x + w / 2 + s * ( w / 2 + w * .25 + .02 ); poe( 'madeira', caixa( w * .5, h, .035, cx, y + h / 2, z + .03, c ) ); for ( let k = .08; k < h - .06; k += .075 ) poe( 'madeira', caixa( w * .42, .05, .02, cx, y + k, z + .055, c, .5 ) ); }
		};
		const porta = ( x, w, h, c ) => { poe( 'porta', caixa( w, h, .05, x + w / 2, h / 2, z - .09, c ) ); for ( const [ a, b ] of [ [ .28, .42 ], [ .72, .42 ] ] ) for ( const s of [ .27, .73 ] ) poe( 'porta', caixa( w * .34, h * b * .8, .03, x + w * s, h * a, z - .055, c ) ); poe( 'metal', caixa( .03, .13, .05, x + w * .9, h * .48, z - .03, 0xb8a060 ) ); poe( 'liso', caixa( w + .3, .16, .4, x + w / 2, .08 - .004, z + .2, 0xcfcac0 ) ); };
		const telhado = ( x, w, h, d = 2.6, inc = .42 ) => { const c = Math.hypot( d, d * inc ), a = Math.atan( inc ), g = caixa( w + .3, .09, c, 0, 0, 0, 0xffffff ); g.rotateX( a ); g.translate( x + w / 2, h + d * inc / 2 - .11, z - d / 2 + .52 ); poe( 'telha', g ); poe( 'madeira', caixa( w + .3, .16, .04, x + w / 2, h - .16, z + .50, 0xd9d2c3 ) ); for ( let k = x + .2; k < x + w; k += .55 ) poe( 'madeira', caixa( .06, .09, .5, k, h - .13, z + .26, 0x8a6a4c ) ); };
		const ar = ( x, y ) => { poe( 'metal', caixa( .78, .54, .30, x, y, z + .17, 0xe4e4e0 ) ); poe( 'escuro', new THREE.CylinderGeometry( .21, .21, .02, 24 ).rotateX( Math.PI / 2 ).translate( x - .12, y, z + .325 ).toNonIndexed() ); };
		const loja = ( x, w, h, abre, c ) => { poe( 'escuro', caixa( w, h, .02, x + w / 2, h / 2, z - 2.2 ) ); const s = h * abre; if ( abre < 1 ) poe( 'ferro', caixa( w, h - s, .04, x + w / 2, s + ( h - s ) / 2, z - .10, c ) ); luzes.push( [ x, w, h ] ); };

		// 1: casinha azul com venezianas brancas
		poe( 'reboco', parede( 6.2, 3.5, [ [ .75, .95, 1.1, 1.35 ], [ 2.65, 0, .95, 2.25 ], [ 4.35, .95, 1.1, 1.35 ] ], .16, - 20.4, z, 0x7fb0d6 ) ); poe( 'liso', caixa( 6.2, .55, .03, - 17.3, .275, z + .015, 0x3f6f9c ) ); janela( - 19.65, .95, 1.1, 1.35, 0xf1eee6, true ); janela( - 16.05, .95, 1.1, 1.35, 0xf1eee6, true ); porta( - 17.75, .95, 2.25, 0xf1eee6 ); telhado( - 20.4, 6.2, 3.6 );
		// 2: pastelaria amarela
		poe( 'reboco', parede( 5.6, 4.3, [ [ .4, 0, 3.0, 2.7 ], [ 4.0, 0, 1.0, 2.3 ] ], .16, - 14.1, z, 0xf0c25a ) ); poe( 'liso', caixa( 5.6, .16, .10, - 11.3, 4.28, z + .03, 0xf5ead0 ), caixa( 5.6, .42, .03, - 11.3, .21, z + .015, 0xa4502c ) ); loja( - 13.7, 3.0, 2.7, .78, 0x9aa7ad ); porta( - 10.1, 1.0, 2.3, 0x8a3b22 );
		// 3: casa branca antiga, reboco gasto
		poe( 'reboco', parede( 5.4, 3.7, [ [ .7, .95, 1.0, 1.4 ], [ 2.25, 0, .95, 2.3 ], [ 3.75, .95, 1.0, 1.4 ] ], .16, - 8.45, z, 0xf3efe4 ) ); poe( 'liso', caixa( 5.4, .6, .03, - 5.75, .3, z + .015, 0x2f5f4a ) ); janela( - 7.75, .95, 1.0, 1.4, 0x2f6b4f, true ); janela( - 4.7, .95, 1.0, 1.4, 0x2f6b4f, true ); porta( - 6.2, .95, 2.3, 0x2f6b4f ); telhado( - 8.45, 5.4, 3.8 );
		// 4: lan house, prédio de dois andares
		poe( 'reboco', parede( 6.4, 6.9, [ [ .45, 0, 3.7, 2.8 ], [ 4.75, 0, 1.0, 2.3 ], [ .7, 4.1, 1.5, 1.25 ], [ 3.9, 4.1, 1.5, 1.25 ] ], .16, - 3.0, z, 0xe2a08a ) ); poe( 'liso', caixa( 6.4, .20, .12, .2, 6.88, z + .04, 0xf2e6da ), caixa( 6.4, .16, .08, .2, 3.45, z + .03, 0xf2e6da ), caixa( 6.4, .42, .03, .2, .21, z + .015, 0x7a4a40 ) ); loja( - 2.55, 3.7, 2.8, .92, 0x55606a ); porta( 1.75, 1.0, 2.3, 0x5a4636 ); janela( - 2.3, 4.1, 1.5, 1.25, 0xf2efe8 ); janela( .9, 4.1, 1.5, 1.25, 0xf2efe8 ); ar( 3.0, 4.6 );
		// 5: casa verde-água
		poe( 'reboco', parede( 6.0, 3.6, [ [ .8, .95, 1.4, 1.25 ], [ 2.9, 0, .95, 2.25 ], [ 4.4, .95, 1.0, 1.25 ] ], .16, 3.5, z, 0x9fd0bd ) ); poe( 'liso', caixa( 6.0, .5, .03, 6.5, .25, z + .015, 0x4e8272 ) ); janela( 4.3, .95, 1.4, 1.25, 0x7a4a2a ); janela( 7.9, .95, 1.0, 1.25, 0x7a4a2a ); porta( 6.4, .95, 2.25, 0x7a4a2a ); telhado( 3.5, 6.0, 3.7 );
		// 6: padaria
		poe( 'reboco', parede( 6.6, 4.5, [ [ .5, 0, 4.0, 2.8 ], [ 5.0, 0, 1.0, 2.3 ] ], .16, 9.6, z, 0xf4ead2 ) ); poe( 'liso', caixa( 6.6, .18, .12, 12.9, 4.48, z + .04, 0xc8402f ), caixa( 6.6, .45, .03, 12.9, .225, z + .015, 0xc8402f ) ); loja( 10.1, 4.0, 2.8, 1, 0x888888 ); porta( 14.6, 1.0, 2.3, 0x6a3a24 );
		// 7: casa ocre
		poe( 'reboco', parede( 5.8, 3.6, [ [ .8, .95, 1.1, 1.3 ], [ 2.6, 0, .95, 2.25 ], [ 4.1, .95, 1.1, 1.3 ] ], .16, 16.4, z, 0xd98f4e ) ); janela( 17.2, .95, 1.1, 1.3, 0xf1eee6, true ); janela( 20.5, .95, 1.1, 1.3, 0xf1eee6, true ); porta( 19, .95, 2.25, 0xf1eee6 ); telhado( 16.4, 5.8, 3.7 );
		// caixa-d'água azul, antena e muro de fundo
		for ( const [ x, y, r ] of [ [ - 11.8, 5.0, .75 ], [ 1.9, 7.6, .8 ], [ 12.2, 5.2, .72 ] ] ) { poe( 'tanque', pinta( new THREE.CylinderGeometry( r, r * .84, .95, 28 ).toNonIndexed(), 0x2f7fc4 ).translate( x, y, z - 1.7 ), pinta( new THREE.CylinderGeometry( r * .55, r * 1.05, .18, 28 ).toNonIndexed(), 0x2a70b0 ).translate( x, y + .55, z - 1.7 ) ); poe( 'liso', caixa( 1.9, .7, 1.9, x, y - .82, z - 1.8, 0xb9b2a5 ) ); }
		poe( 'escuro', caixa( 44, 3.3, .1, 0, 1.65, z - 2.6 ) ); poe( 'liso', caixa( 44, .1, 3, 0, 4.2, z - 4.2, 0x9d978b ) );

		const M = { reboco: mat( 'plastered_wall_04', { tam: 2.6, suja: true, cinza: 1, ganho: 1.75, relevo: .8 } ), liso: mat( 'white_rough_plaster', { tam: 2.2, cinza: .8, ganho: 1.35, suja: true } ), porta: mat( 'wood_peeling_paint_weathered', { tam: 1.3, cinza: 1, ganho: 3.4 } ), madeira: mat( 'wood_peeling_paint_weathered', { tam: .9, cinza: 1, ganho: 4.2 } ), telha: mat( 'clay_roof_tiles_02', { tam: 2.4, cor: c => c.mul( vec3( .78, .74, .70 ) ) } ), ferro: mat( 'painted_metal_shutter', { tam: 1.5, metal: false } ), metal: new THREE.MeshStandardNodeMaterial( { roughness: .5 } ), tanque: new THREE.MeshStandardNodeMaterial( { roughness: .55 } ), escuro: new THREE.MeshStandardNodeMaterial( { color: 0x14110f, roughness: .9 } ) };
		M.metal.colorNode = attribute( 'color', 'vec3' ); M.tanque.colorNode = attribute( 'color', 'vec3' ).mul( mx_noise_float( positionWorld.mul( 3 ) ).mul( .2 ).add( .9 ) );
		const V = M.vidro = new THREE.MeshPhysicalNodeMaterial( { roughness: .06, metalness: 0, color: 0x0c0f12, specularIntensity: 1, ior: 1.7 } ); const cel = hash( floor( positionWorld.x.mul( .42 ) ).add( floor( positionWorld.y.mul( .3 ) ).mul( 7 ) ).add( 40 ) ); V.emissiveNode = mix( vec3( 1, .62, .28 ), vec3( .75, .85, 1 ), step( .8, fract( cel.mul( 7 ) ) ) ).mul( step( .45, cel ) ).mul( E.janela ).mul( smoothstep( - .2, .8, mx_noise_float( vec3( positionWorld.x.mul( 9 ), 0, 0 ) ).add( .55 ) ) ).mul( .85 );
		for ( const k in L ) if ( L[ k ].length ) { const gs = L[ k ].map( g => { const f = g.index ? g.toNonIndexed() : g; if ( ! f.attributes.color ) pinta( f, 0xffffff ); return f; } ), o = new THREE.Mesh( mergeGeometries( gs ), M[ k ] ); o.name = 'casas_' + k; C.add( o ); }

		// interior aceso das lojas
		luzes.forEach( ( [ x, w, h ], i ) => {

			const t = interior( [ 'pastel', 'lan', 'pao' ][ i ], w, h ), m = new THREE.MeshStandardNodeMaterial( { roughness: .85 } ), c = texture( t, uv() ).rgb;
			m.colorNode = c; m.emissiveNode = c.mul( E.janela.mul( 2.4 ).add( .12 ) );
			const o = new THREE.Mesh( new THREE.PlaneGeometry( w, h ), m ); o.position.set( x + w / 2, h / 2, z - 1.6 ); C.add( o );
			const piso = new THREE.Mesh( new THREE.PlaneGeometry( w, 1.6 ).rotateX( - Math.PI / 2 ), new THREE.MeshStandardNodeMaterial( { color: 0x8d8377, roughness: .35 } ) ); piso.position.set( x + w / 2, .02, z - .8 ); C.add( piso );
			const teto = new THREE.Mesh( new THREE.BoxGeometry( w * .7, .04, .08 ), new THREE.MeshBasicNodeMaterial() ); teto.material.colorNode = ( i === 1 ? vec3( .55, .75, 1 ) : vec3( 1, .82, .58 ) ).mul( E.janela ).mul( 9 ).add( .05 ); teto.position.set( x + w / 2, h - .18, z - .8 ); teto.userData.semSombra = true; C.add( teto );

		} );

		// placas (nomes inventados)
		for ( const [ t, s, f, c, x, y, w, h ] of [ [ 'PASTELARIA VENTO FRITO', 'PASTEL DE VENTO · CALDO DE CANA', '#b3261e', '#ffe9b8', - 12.2, 3.35, 3.4, .85 ], [ 'LAN HOUSE CAIU A NET', 'JOGO · IMPRESSÃO · FOFOCA', '#141a3c', '#7df0ff', - .7, 3.18, 3.9, .62 ], [ 'PADARIA PÃO DE ONTEM', 'QUENTINHO DESDE ONTEM', '#5a2a14', '#ffd98a', 12.1, 3.5, 4.1, .9 ] ] ) { const m = new THREE.MeshStandardNodeMaterial( { roughness: .45 } ), tx = placa( t, s, f, c, w, h ); m.colorNode = texture( tx, uv() ).rgb; m.emissiveNode = texture( tx, uv() ).rgb.mul( E.janela ).mul( 1.5 ); const o = new THREE.Mesh( new THREE.BoxGeometry( w, h, .10 ), m ); o.position.set( x, y, z + .09 ); C.add( o ); }
		// toldos listrados
		for ( const [ x, w, a, b ] of [ [ - 12.2, 3.3, 0xc9342a, 0xf4eee0 ], [ 12.1, 4.3, 0xf4eee0, 0xc8402f ] ] ) { const g = new THREE.PlaneGeometry( w, 1.25, Math.round( w / .33 ), 3 ), P = g.attributes.position; for ( let i = 0; i < P.count; i ++ ) { const k = ( P.getY( i ) + .625 ) / 1.25; P.setXYZ( i, P.getX( i ), - .52 * ( 1 - k ), 1.15 * ( 1 - k ) + .02 ); } const f = g.toNonIndexed(); f.computeVertexNormals(); const c1 = new THREE.Color( a ), c2 = new THREE.Color( b ), A = new Float32Array( f.attributes.position.count * 3 ); for ( let i = 0; i < A.length / 9; i ++ ) { const cx = ( f.attributes.position.getX( i * 3 ) + f.attributes.position.getX( i * 3 + 1 ) + f.attributes.position.getX( i * 3 + 2 ) ) / 3, c = Math.floor( ( cx + w / 2 ) / .33 ) % 2 ? c1 : c2; for ( let k = 0; k < 3; k ++ ) c.toArray( A, i * 9 + k * 3 ); } f.setAttribute( 'color', new THREE.BufferAttribute( A, 3 ) ); const m = new THREE.MeshStandardNodeMaterial( { roughness: .85, side: THREE.DoubleSide } ); m.colorNode = attribute( 'color', 'vec3' ).mul( .9 ); const o = new THREE.Mesh( f, m ); o.position.set( x, 2.88, z ); C.add( o ); }

		// postes de luz de rua e fios
		const mp = mat( 'concrete_wall_004', { tam: 2.5, cinza: .7, ganho: 1.5, tinta: false } ), fio = new THREE.MeshBasicNodeMaterial( { color: 0x15161a } ), pts = [ - 15.2, 2.9, 21 ];
		for ( const x of pts ) { const p = new THREE.Mesh( new THREE.CylinderGeometry( .10, .17, 8.4, 14 ), mp ); p.position.set( x, 4.2, - 10.85 ); C.add( p ); const b = new THREE.Mesh( new THREE.BoxGeometry( 1.9, .11, .11 ), mp ); b.position.set( x, 7.75, - 10.85 ); b.rotation.y = Math.PI / 2 * .0; C.add( b ); for ( const k of [ - .8, - .3, .3, .8 ] ) { const i = new THREE.Mesh( new THREE.CylinderGeometry( .045, .06, .16, 10 ), M.metal ); i.geometry = pinta( i.geometry, 0x7a3b22 ); i.position.set( x + k, 7.9, - 10.85 ); C.add( i ); } }
		const cabo = ( a, b, q, r = .014 ) => { const c = new THREE.CatmullRomCurve3( Array.from( { length: 9 }, ( _, i ) => { const t = i / 8, p = a.clone().lerp( b, t ); p.y -= q * 4 * t * ( 1 - t ); return p; } ) ), o = new THREE.Mesh( new THREE.TubeGeometry( c, 26, r, 4 ), fio ); o.castShadow = false; o.userData.semSombra = true; C.add( o ); };
		for ( let i = 0; i < 2; i ++ ) { for ( const k of [ - .8, - .3, .3, .8 ] ) cabo( new THREE.Vector3( pts[ i ] + k, 7.98, - 10.85 ), new THREE.Vector3( pts[ i + 1 ] + k, 7.98, - 10.85 ), .55 ); for ( const y of [ 6.3, 6.05, 5.9 ] ) cabo( new THREE.Vector3( pts[ i ], y, - 10.8 ), new THREE.Vector3( pts[ i + 1 ], y, - 10.8 ), .5 + ( 6.3 - y ), .022 ); }
		for ( const [ x, y ] of [ [ - 17, 3.4 ], [ 6.5, 3.5 ], [ - 5.5, 3.6 ] ] ) cabo( new THREE.Vector3( pts[ x < - 9 ? 0 : 1 ], 6.1, - 10.8 ), new THREE.Vector3( x, y, z ), .25, .010 );

	}

	// ───────────── árvores

	arvores( arv ) {

		const T = ( f, s ) => { const t = carregaImg.load( `${RAIZ}assets/mod/${MIUDO}jacaranda/${f}` ); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if ( s ) t.colorSpace = THREE.SRGBColorSpace; return t; };
		const tr = new THREE.MeshStandardNodeMaterial( { map: T( 'jacaranda_tree_trunk_diff_1k.webp', true ), normalMap: T( 'jacaranda_tree_trunk_nor_gl_1k.webp' ) } ); const a = T( 'jacaranda_tree_trunk_arm_1k.webp' ); tr.roughnessMap = a; tr.metalness = 0;
		const fo = new THREE.MeshStandardNodeMaterial( { side: THREE.DoubleSide, roughness: .62, metalness: 0 } ), tf = texture( T( 'folha.webp', true ), uv() );
		// parte da copa florida: roxo de jacarandá
		const w = mx_noise_float( positionWorld.mul( .85 ) ), flor = smoothstep( - .10, .22, w.add( mx_noise_float( positionWorld.mul( 5 ) ).mul( .25 ) ) ).mul( .92 ), luz = dot( tf.rgb, vec3( .3, .6, .1 ) );
		const tom = mix( tf.rgb.mul( vec3( .95, 1.05, .75 ) ), vec3( .43, .27, .80 ).mul( luz.mul( 2.4 ).add( .25 ) ), flor );
		fo.colorNode = vec4( tom, tf.a ); fo.alphaTest = .38; fo.alphaToCoverage = true;
		// folha é fina: a luz do sol passa por ela
		const contra = dot( normalWorld.negate(), U.sol ).clamp().mul( .6 ).add( dot( cameraPosition.sub( positionWorld ).normalize().negate(), U.sol ).clamp().pow( 3 ).mul( .7 ) ); fo.emissiveNode = tom.mul( vec3( 1.1, 1.0, .8 ) ).mul( contra ).mul( this.forcaSol = uniform( new THREE.Color( 1, 1, 1 ) ) ).mul( .20 );
		const t2 = time.mul( .9 ); fo.positionNode = positionLocal.add( vec3( mx_noise_float( vec3( positionLocal.xy.mul( .7 ), t2 ) ), mx_noise_float( vec3( positionLocal.yz.mul( .7 ), t2.add( 9 ) ) ).mul( .5 ), 0 ).mul( .05 ) );
		arv.traverse( o => { if ( o.isMesh ) { const n = o.material.name; o.material = /leaves/.test( n ) ? fo : tr; } } ); arv.updateMatrixWorld( true );
		const b = new THREE.Box3().setFromObject( arv ), alt = b.max.y - b.min.y; this.alturaArvore = alt;
		for ( const [ x, z, h, g ] of [ [ 4.7, - 2.0, 7.4, .4 ], [ - 7.4, - 1.6, 7.0, 2.2 ], [ 11.5, - 1.2, 7.8, 4.1 ], [ - 14, - 17.5, 9.5, 1 ], [ - 2, - 21, 10.5, 3 ], [ 8.5, - 18.5, 9.6, 5 ], [ 18, - 20, 10, 2 ] ] ) { const k = arv.clone(); k.position.set( x, - .05, z ); k.scale.setScalar( h / alt ); k.rotation.y = g; this.cena.add( k ); }
		// canteiro em volta dos troncos da calçada
		const cant = mat( 'grass_ground', { tam: 1.2, tinta: false } ), bor = mat( 'concrete_wall_004', { tam: 1.2, tinta: false } ); for ( const [ x, z ] of [ [ 4.7, - 2.0 ], [ - 7.4, - 1.6 ], [ 11.5, - 1.2 ] ] ) { const g = new THREE.Mesh( new THREE.CircleGeometry( .62, 32 ).rotateX( - Math.PI / 2 ), cant ); g.position.set( x, .055, z ); const r = new THREE.Mesh( new THREE.TorusGeometry( .66, .07, 10, 40 ).rotateX( Math.PI / 2 ), bor ); r.position.set( x, .02, z ); this.cena.add( g, r ); }

	}

	moveis( { poste, banco, vaso, moita, planta, cad, som } ) {

		const C = this.cena, ajeita = o => { o.traverse( m => { if ( m.isMesh ) { const a = m.material; if ( a.transparent || a.alphaTest > 0 ) { a.transparent = false; a.alphaTest = .4; a.alphaToCoverage = true; a.side = THREE.DoubleSide; } } } ); return o; };
		const p = poste; p.position.set( - 2.75, 0, - 2.55 ); C.add( p ); this.poste = p;
		// lâmpada do poste
		p.traverse( m => { if ( m.isMesh && m.material.transparent ) { m.material = new THREE.MeshStandardNodeMaterial( { transparent: true, opacity: .35, roughness: .15, depthWrite: false } ); m.material.emissiveNode = vec3( 1, .72, .40 ).mul( E.noite ).mul( 1.6 ); m.castShadow = false; m.userData.semSombra = true; } } );
		const bul = new THREE.Mesh( new THREE.SphereGeometry( .075, 20, 14 ), new THREE.MeshBasicNodeMaterial() ); bul.material.colorNode = vec3( 1, .74, .42 ).mul( E.noite.mul( 60 ).add( .4 ) ); bul.userData.semSombra = true; bul.castShadow = false; bul.position.set( - 2.75, 3.42, - 2.55 ); C.add( bul );
		const hal = new THREE.Sprite( new THREE.SpriteNodeMaterial( { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } ) ); { const d = length( uv().sub( .5 ) ).mul( 2 ); hal.material.colorNode = vec4( vec3( 1, .66, .34 ).mul( d.oneMinus().clamp().pow( 3 ).mul( .55 ).add( d.mul( 9 ).add( 1 ).reciprocal().mul( smoothstep( 1, .4, d ) ).mul( .30 ) ) ).mul( E.noite ), 1 ); } hal.scale.setScalar( 3.4 ); hal.position.set( - 2.75, 3.42, - 2.45 ); hal.userData.semSombra = true; C.add( hal );
		const fac = new THREE.Mesh( new THREE.CylinderGeometry( .12, 1.55, 3.35, 48, 1, true ), new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending } ) ); { const f = abs( dot( normalWorld, cameraPosition.sub( positionWorld ).normalize() ) ), y = positionLocal.y.div( 3.35 ).add( .5 ); fac.material.colorNode = vec4( vec3( 1, .66, .36 ).mul( f.pow( 2.4 ) ).mul( y.pow( 1.7 ) ).mul( .13 ).mul( mx_noise_float( positionWorld.mul( 1.6 ).add( vec3( time.mul( .10 ), time.mul( - .06 ), 0 ) ) ).mul( .35 ).add( 1 ) ).mul( E.noite ), 1 ); } fac.position.set( - 2.75, 1.72, - 2.55 ); fac.userData.semSombra = true; C.add( fac );
		const b1 = banco; b1.scale.setScalar( .94 ); b1.position.set( 3.05, 0, - 2.45 ); b1.rotation.y = - .22; C.add( b1 ); const b2 = banco.clone(); b2.position.set( - 5.1, 0, - 2.3 ); b2.rotation.y = .15; C.add( b2 );
		ajeita( moita ); ajeita( planta ); ajeita( vaso );
		const pecas = []; moita.traverse( o => { if ( o.isMesh ) pecas.push( o ); } );
		for ( const [ x, z, s, g ] of [ [ - 3.95, - 2.65, 1.25, 0 ], [ 6.6, - 2.6, 1.25, .1 ], [ - 9.7, - 2.5, 1.3, 0 ], [ 8.4, - 2.5, 1.25, 0 ] ] ) { const v = vaso.clone(); v.scale.setScalar( s ); v.position.set( x, 0, z ); v.rotation.y = g; C.add( v ); for ( let i = 0; i < 3; i ++ ) { const q = pecas[ ( i + ( x > 0 ? 1 : 0 ) ) % pecas.length ].clone(); q.position.set( x + ( i - 1 ) * .30, .40, z ); q.rotation.set( 0, i * 2.1 + x, 0 ); q.scale.setScalar( .42 + .08 * ( i % 2 ) ); C.add( q ); } }
		for ( const [ x, z, g, s ] of [ [ - 9.7, - 11.9, 1, 1 ], [ 9.2, - 11.8, 2, .9 ], [ 2.75, - 12, 0, .85 ] ] ) { const k = planta.clone(); k.position.set( x, .02, z ); k.rotation.y = g; k.scale.setScalar( s ); C.add( k ); }
		for ( const [ x, z, g, c ] of [ [ - 12.9, - 11.4, .5, 0xffffff ], [ - 11.9, - 11.5, - .4, 0xffffff ], [ 11.2, - 11.5, .3, 0xffffff ], [ 12.4, - 11.35, - .6, 0xffffff ] ] ) { const k = cad.clone(); k.position.set( x, 0, z ); k.rotation.y = g; C.add( k ); }
		b1.updateMatrixWorld( true ); const rai = new THREE.Raycaster( new THREE.Vector3( 2.80, 3, - 2.32 ), new THREE.Vector3( 0, - 1, 0 ) ); som.position.set( 2.80, rai.intersectObject( b1 )[ 0 ]?.point.y ?? .6, - 2.36 ); som.rotation.y = - .30; som.scale.setScalar( .8 ); C.add( som );

	}

	/** Bandeirinhas e lâmpadas penduradas de um lado ao outro da rua */
	varal() {

		const C = this.cena, linhas = [ [ [ - 15.2, 6.2, - 10.8 ], [ - 6.8, 5.6, - 2.2 ], 1.0 ], [ [ - 6.8, 5.5, - 2.2 ], [ 2.9, 6.3, - 10.8 ], 1.05 ], [ [ 2.9, 6.3, - 10.8 ], [ 11.5, 5.4, - 1.5 ], 1.05 ], [ [ 11.5, 5.4, - 1.5 ], [ 21, 6.2, - 10.8 ], 1.0 ] ];
		const band = [], bul = [], cores = [ 0xe23b3b, 0xf6c22e, 0x2f8fdc, 0x35a85a, 0xf3efe6, 0xe8702a, 0x7a49c9 ], fio = new THREE.MeshBasicNodeMaterial( { color: 0x1b1b1f } );
		for ( const [ a, b, q ] of linhas ) { const A = new THREE.Vector3( ...a ), B = new THREE.Vector3( ...b ), n = Math.round( A.distanceTo( B ) / .30 ), f = t => { const p = A.clone().lerp( B, t ); p.y -= q * 4 * t * ( 1 - t ); return p; }; for ( let i = 1; i < n; i ++ ) { ( i % 5 === 0 ? bul : band ).push( [ f( i / n ), Math.atan2( B.x - A.x, B.z - A.z ) ] ); } const o = new THREE.Mesh( new THREE.TubeGeometry( new THREE.CatmullRomCurve3( Array.from( { length: 13 }, ( _, i ) => f( i / 12 ) ) ), 40, .008, 4 ), fio ); o.castShadow = false; o.userData.semSombra = true; C.add( o ); }
		const s = new THREE.Shape( [ [ - .10, 0 ], [ .10, 0 ], [ .10, - .27 ], [ 0, - .19 ], [ - .10, - .27 ] ].map( p => new THREE.Vector2( ...p ) ) ), g = new THREE.ShapeGeometry( s ), m = new THREE.MeshStandardNodeMaterial( { side: THREE.DoubleSide, roughness: .8 } );
		const fase = hash( instanceIndex ).mul( 6.28 ), ba = sin( time.mul( 2.2 ).add( fase ) ).mul( .35 ).add( .12 ), y = positionLocal.y; m.positionNode = positionLocal; m.colorNode = attribute( 'corI', 'vec3' ); m.emissiveNode = attribute( 'corI', 'vec3' ).mul( dot( normalWorld.negate(), U.sol ).clamp() ).mul( this.forcaSol2 = uniform( new THREE.Color( 1, 1, 1 ) ) ).mul( .10 );
		m.positionNode = positionLocal.add( vec3( 0, 0, y.negate().mul( ba ) ) );
		const I = new THREE.InstancedMesh( g, m, band.length ), M = new THREE.Matrix4(), cor = new Float32Array( band.length * 3 ), k = new THREE.Color(); band.forEach( ( [ p, r ], i ) => { M.makeRotationY( r + Math.PI / 2 ).setPosition( p ); I.setMatrixAt( i, M ); k.set( cores[ i % cores.length ] ).toArray( cor, i * 3 ); } ); g.setAttribute( 'corI', new THREE.InstancedBufferAttribute( cor, 3 ) ); I.frustumCulled = false; C.add( I );
		const mb = new THREE.MeshBasicNodeMaterial(); mb.colorNode = vec3( 1, .66, .32 ).mul( E.janela.mul( 34 ).mul( E.noite.mul( .8 ).add( .2 ) ).add( .25 ) ); const L = new THREE.InstancedMesh( new THREE.SphereGeometry( .042, 12, 10 ), mb, bul.length ); bul.forEach( ( [ p ], i ) => { M.identity().setPosition( p.x, p.y - .06, p.z ); L.setMatrixAt( i, M ); } ); L.frustumCulled = false; L.castShadow = false; L.userData.semSombra = true; C.add( L );

	}

	/** Pétalas caindo, calculadas na placa de vídeo */
	petalas() {

		const n = 260, pos = instancedArray( n, 'vec3' ), vel = instancedArray( n, 'vec4' ), cx = vec3( 16, 6.5, 9 );
		const nasce = Fn( () => { const h = k => hash( instanceIndex.add( k * 1013 ) ); pos.element( instanceIndex ).assign( vec3( h( 1 ).sub( .5 ), h( 2 ), h( 3 ).sub( .62 ) ).mul( cx ) ); vel.element( instanceIndex ).assign( vec4( h( 4 ), h( 5 ), h( 6 ), h( 7 ) ) ); } )().compute( n );
		const dt = this.dt = uniform( 0 ); this.passoPet = Fn( () => { const p = pos.element( instanceIndex ), v = vel.element( instanceIndex ), t = time.mul( v.x.mul( .8 ).add( .7 ) ).add( v.y.mul( 40 ) ); p.addAssign( vec3( sin( t ).mul( .32 ).add( .18 ), v.z.mul( .22 ).add( .34 ).negate(), sin( t.mul( .8 ).add( 2 ) ).mul( .28 ) ).mul( dt ) ); If( p.y.lessThan( .01 ), () => { p.y.assign( 6.5 ); p.x.assign( hash( instanceIndex.add( time.mul( 60 ).toUint() ) ).sub( .5 ).mul( 16 ) ); } ); } )().compute( n );
		this.r.compute( nasce );
		const g = new THREE.CircleGeometry( .0125, 9 ).scale( .82, 1.45, 1 ); { const P = g.attributes.position; for ( let i = 0; i < P.count; i ++ ) P.setZ( i, Math.abs( P.getY( i ) ) * .35 ); g.computeVertexNormals(); }
		const m = new THREE.MeshStandardNodeMaterial( { side: THREE.DoubleSide, roughness: .7 } ), v = vel.toAttribute(), a = time.mul( v.w.mul( 3 ).add( 1.2 ) ).add( v.y.mul( 20 ) ), b = time.mul( v.x.mul( 2 ).add( .8 ) ).add( v.z.mul( 20 ) ); const P = positionLocal, q = vec3( P.x.mul( cos( a ) ).add( P.z.mul( sin( a ) ) ), P.y, P.z.mul( cos( a ) ).sub( P.x.mul( sin( a ) ) ) ), w = vec3( q.x, q.y.mul( cos( b ) ).sub( q.z.mul( sin( b ) ) ), q.y.mul( sin( b ) ).add( q.z.mul( cos( b ) ) ) );
		m.positionNode = w.add( pos.toAttribute() ); m.colorNode = mix( vec3( .34, .20, .66 ), vec3( .50, .36, .80 ), v.x ); const o = new THREE.Mesh( g, m ); o.count = n; o.frustumCulled = false; o.castShadow = false; o.userData.semSombra = true; this.cena.add( o );

	}

	// ───────────── hora do dia

	async ceu( nome ) {

		if ( this.ceus[ nome ] ) return this.ceus[ nome ]; const t = await new HDRLoader().loadAsync( `${RAIZ}assets/ceu/${nome}.hdr` ), d = t.image.data, mx = THREE.DataUtils.toHalfFloat( 22 );
		for ( let i = 0; i < d.length; i ++ ) if ( ( i & 3 ) !== 3 && d[ i ] > mx ) d[ i ] = mx; // o disco do sol já é a luz principal
		t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; return this.ceus[ nome ] = t;

	}

	/** Baixa o céu daquela hora antes de escurecer a tela */
	prepara( k ) { return this.ceu( HORAS[ k ].ceu ); }

	async poeHora( k, alturaP = 1.8 ) {

		const h = HORAS[ k ], t = await this.ceu( h.ceu ); this.hora = k; this.h = h;
		this.texCeu.value = t; const dir = this.dirSol = new THREE.Vector3( Math.sin( g2r( h.az ) ) * Math.cos( g2r( h.el ) ), Math.sin( g2r( h.el ) ), Math.cos( g2r( h.az ) ) * Math.cos( g2r( h.el ) ) );
		// gira o céu até o sol pintado nele ficar na direção da luz
		const fi = ( h.solNoCeu[ 0 ] - .5 ) * 2 * Math.PI, sx = Math.cos( fi ), sz = Math.sin( fi ); E.giro.value = Math.atan2( dir.x, dir.z ) - Math.atan2( sx, sz ); if ( k === 'noite' ) E.giro.value = 1.9;
		E.noite.value = k === 'noite' ? 1 : 0; E.janela.value = h.janela; E.ceuF.value = h.ceuF; U.sol.value.copy( k === 'noite' ? new THREE.Vector3( - .45, .75, .48 ).normalize() : dir );
		for ( const l of [ this.solC, this.solP ] ) { l.color.setRGB( ...h.cor ); l.intensity = h.sol; } this.solC.position.copy( dir ).multiplyScalar( 40 ).add( new THREE.Vector3( 0, 1, - 5 ) ); this.solC.target.position.set( 0, 1, - 5 ); this.solC.shadow.needsUpdate = true;
		this.forcaSol?.value.setRGB( ...h.cor ).multiplyScalar( h.sol ); this.forcaSol2?.value.setRGB( ...h.cor ).multiplyScalar( h.sol );
		const n = h.poste; this.lampada.color.setRGB( 1, .70, .40 ); this.lampada.intensity = k === 'noite' ? 78 : 0; this.lampada.position.set( - 1.9, 3.75, 2.3 ); this.lampada.target.position.set( 0, .9, - .1 ); this.contra.color.setRGB( .50, .70, 1 ); this.contra.intensity = k === 'noite' ? 11 : 0; U.fio.value = k === 'noite' ? .24 : 1; this.contra.position.set( 2.7, 3.1, - 3.1 ); this.contra.target.position.set( 0, 1.2, 0 );
		this.vitrine.intensity = k === 'noite' ? 26 : 0; this.vitrine2.intensity = k === 'noite' ? 14 : 0; this.lampada.shadow.autoUpdate = k === 'noite'; this.solP.shadow.autoUpdate = k !== 'noite'; this.solP.shadow.needsUpdate = true;
		// luz do céu para o cenário e, depois, o cenário inteiro como luz para o personagem
		const g = this.pmrem ??= new THREE.PMREMGenerator( this.r ), so = new THREE.Scene(), cm = this.cena.children.find( o => o.material === this.matCeu ), pai = cm.parent; so.add( cm );
		const ceuT = g.fromScene( so, 0, 1, 500, { size: 256 } ); pai.add( cm ); this.cena.environment = ceuT.texture; this.cena.environmentIntensity = 1; for ( const e of this.espelhos ) { e.obj.material = e.seco; e.obj.layers.set( 0 ); }
		const am = g.fromScene( this.cena, 0, .05, 500, { size: 256, position: new THREE.Vector3( 0, alturaP * .72, .15 ) } ); this.ambienteP = am.texture; this.guarda?.forEach( x => x.dispose() ); this.guarda = [ ceuT, am ]; if ( k === 'noite' ) for ( const e of this.espelhos ) { e.obj.material = e.molhado; e.obj.layers.set( CHAO ); }
		return h;

	}

	/** Leva a luz fina e a sombra dos pés para onde o personagem está */
	segue( per, dt ) {

		const p = per.grupo.position, a = per.altura * ( per.fator ?? 1 ), r = Math.max( 1.15, a * .62 ), s = this.solP; if ( this.dt ) { this.dt.value = Math.min( dt, .05 ); this.r.compute( this.passoPet ); }
		s.target.position.set( p.x, a * .5, p.z ); s.position.copy( this.dirSol ).applyAxisAngle( CIMA, g2r( per.sol?.[ this.hora ] ?? 0 ) ).multiplyScalar( 7 ).add( s.target.position ); const c = s.shadow.camera; if ( c.right !== r ) { Object.assign( c, { left: - r, right: r, top: r, bottom: - r } ); c.updateProjectionMatrix(); }
		if ( this.hora === 'noite' ) this.lampada.position.set( - 1.9, 3.75, 2.3 ).applyAxisAngle( CIMA, g2r( per.sol?.noite ?? 0 ) );
		const o = per.osso, v = new THREE.Vector3(), E_ = per.escala * ( per.fator ?? 1 ); [ [ 'foot_l', .062, - .02 ], [ 'foot_r', .062, - .02 ], [ 'ball_l', .050, 0 ], [ 'ball_r', .050, 0 ], [ 'calf_l', .075, - .12 ], [ 'calf_r', .075, - .12 ] ].forEach( ( [ n, raio, y ], i ) => { const b = o[ n ]; if ( b ) { b.getWorldPosition( v ); E.pes.array[ i ].set( v.x, v.y + y, v.z, raio * E_ * 1.25 ); } } );

	}

}
