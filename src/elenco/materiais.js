// Materiais dos personagens: pele com luz passando por baixo, cabelo em fios, olho úmido, tecido com trama, armadura e vidro.
import * as THREE from 'three/webgpu';
import {
	float, vec2, vec3, vec4, uniform, uv, texture, attribute, varying, normalMap, positionGeometry, positionWorld, positionViewDirection, normalView,
	normalViewGeometry, normalWorldGeometry, transformNormalToView, BRDF_GGX, diffuseContribution, roughness, tangentLocal, normalLocal, mix, smoothstep,
	clamp, pow, exp, sqrt, abs, sin, cos, dot, cross, normalize, max, length, refract, mx_noise_float, screenCoordinate, time, dFdx, dFdy, log2, floor, frontFacing, select,
	positionLocal, normalGeometry, fract, instanceIndex, step
} from 'three/tsl';

// Controles que valem para todos os personagens ao mesmo tempo
export const U = {
	esforco: uniform( 0 ), // 0 = descansado, 1 = vermelho e suado
	brasa: uniform( 1 ), // força da luz nas rachaduras do BENNET
	vento: uniform( .5 ),
	sol: uniform( new THREE.Vector3( 0, 1, 0 ) ), // direção da luz principal, no mundo
	molhado: uniform( 0 ),
	batida: uniform( 0 ), // 1 no golpe da música, cai até a próxima
	fio: uniform( 1 ) // brilho da casca do fio de cabelo: menor à noite, com a luz por trás
};

const PI = Math.PI;
const ESCURO = new THREE.DataTexture( new Uint8Array( [ 0, 0, 0, 255 ] ), 1, 1 ); ESCURO.colorSpace = THREE.SRGBColorSpace; ESCURO.needsUpdate = true;
const abre = t => t.mul( 2 ).sub( 1 );
const fecha = n => normalMap( vec4( n.mul( .5 ).add( .5 ), 1 ) );

/** Metros por unidade de UV em cada eixo: serve para a trama e os poros terem o tamanho real. */
export function escalaUV( geo ) {

	const P = geo.attributes.position, T = geo.attributes.uv, I = geo.index, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
	const lu = [], lv = [], passo = Math.max( 1, Math.floor( I.count / 3 / 6000 ) ) * 3;

	for ( let i = 0; i < I.count; i += passo ) {

		const [ x, y, z ] = [ I.getX( i ), I.getX( i + 1 ), I.getX( i + 2 ) ];
		a.fromBufferAttribute( P, x ); b.fromBufferAttribute( P, y ).sub( a ); c.fromBufferAttribute( P, z ).sub( a );
		const u1 = T.getX( y ) - T.getX( x ), v1 = T.getY( y ) - T.getY( x ), u2 = T.getX( z ) - T.getX( x ), v2 = T.getY( z ) - T.getY( x ), d = u1 * v2 - u2 * v1;
		if ( Math.abs( d ) < 1e-12 ) continue;
		lu.push( Math.hypot( b.x * v2 - c.x * v1, b.y * v2 - c.y * v1, b.z * v2 - c.z * v1 ) / Math.abs( d ) );
		lv.push( Math.hypot( c.x * u1 - b.x * u2, c.y * u1 - b.y * u2, c.z * u1 - b.z * u2 ) / Math.abs( d ) );

	}

	const med = l => l.length ? l.sort( ( p, q ) => p - q )[ l.length >> 1 ] : 1;
	return new THREE.Vector2( med( lu ), med( lv ) );

}

// ───────────────────────────── pele

/** Quanto da luz passou pela sombra (0 a 1), para poder tingir a borda da sombra. */
const sombraDe = ln => ln && ln.baseColorNode && ln.colorNode ? ln.colorNode.g.div( ln.baseColorNode.g.max( 1e-5 ) ).clamp( .02, 1 ) : float( 1 );

class LuzPele extends THREE.PhysicalLightingModel {

	constructor( fina, oc ) {

		super( true );
		this.fina = fina;
		this.oc = oc;

	}

	direct( luz, builder ) {

		// luz de fogo e de arma não tem sombra: a dobra escondida e a pele debaixo do pano abafam essa luz
		if ( luz.lightNode?.light?.isPointLight ) luz = { ...luz, lightColor: luz.lightColor.mul( smoothstep( .25, .95, this.oc ) ) };

		const { lightDirection: L, lightColor, lightNode, reflectedLight } = luz;
		const V = positionViewDirection, N = normalView, G = normalViewGeometry.normalize();

		// brilho: dois lóbulos (óleo + pele) e o suor por cima
		super.direct( { ...luz, reflectedLight: { ...reflectedLight, directDiffuse: vec3().toVar() } }, builder );
		const oleo = BRDF_GGX( { lightDirection: L, f0: vec3( .028 ), f90: float( 1 ), roughness: roughness.mul( .58 ) } );
		reflectedLight.directSpecular.addAssign( lightColor.mul( dot( N, L ).clamp() ).mul( oleo ).mul( .22 ) );

		// difusa: o vermelho espalha mais que o verde e o azul
		const nr = normalize( mix( N, G, .62 ) ), ng = normalize( mix( N, G, .32 ) ), nb = normalize( mix( N, G, .10 ) );
		const w = vec3( .34, .13, .06 );
		const onda = clamp( vec3( dot( nr, L ), dot( ng, L ), dot( nb, L ) ).add( w ).div( w.add( 1 ) ), 0, 1 ).pow( w.mul( 1.6 ).add( 1 ) );
		const s = sombraDe( lightNode );
		const tinta = vec3( s.pow( - .17 ), s.pow( - .02 ), s.pow( .06 ) ); // borda da sombra só um pouco avermelhada: mais que isso parece sangue
		const dif = lightColor.mul( tinta ).mul( onda ).toVar();

		// orelha, nariz e dedos: a luz de trás atravessa
		if ( lightNode && lightNode.light && lightNode.light.isDirectionalLight && lightNode.baseColorNode ) {

			const tras = dot( G.negate(), L ).mul( .55 ).add( .45 ).clamp();
			dif.addAssign( lightNode.baseColorNode.mul( vec3( 1, .20, .075 ) ).mul( this.fina.pow( 1.8 ) ).mul( smoothstep( .15, .6, this.oc ) ).mul( tras ).mul( .40 ) ); // só onde a luz chega: pele dentro da gola não acende

		}

		reflectedLight.directDiffuse.addAssign( dif.mul( diffuseContribution ).mul( 1 / PI ) );

		// penugem: um fio de luz no contorno
		const borda = dot( G, V ).clamp().oneMinus().pow( 3.5 );
		reflectedLight.directDiffuse.addAssign( lightColor.mul( borda ).mul( dot( G, L ).mul( .6 ).add( .4 ).clamp() ).mul( .020 ) );

	}

}

export class MaterialPele extends THREE.MeshPhysicalNodeMaterial {

	/** t: { cor, normal, orm, luz, poros, suor }  o: { escala (m por UV), centro (rosto), parte } */
	constructor( t, o ) {

		super();
		const p = uv(), m = vec2( o.escala.x, o.escala.y );
		const orm = texture( t.orm, p ), base0 = texture( t.cor, p ).rgb, base = mix( vec3( dot( base0, vec3( .30, .59, .11 ) ) ), base0, .86 ), g = positionGeometry;
		const n = abre( texture( t.normal, p ).xyz );
		const poros = abre( texture( t.poros, p.mul( m ).div( .03 ) ).xyz ), liso = length( poros ).clamp( .5, 1 ).oneMinus().mul( 2 ); // liso: quanto relevo se perdeu com a distância
		const cava = poros.z.clamp( 0, 1 ).pow( 6 ), graxa = mx_noise_float( g.mul( 260 ) ).mul( .30 ).add( mx_noise_float( g.mul( 90 ) ).mul( .28 ) ).add( 1 );
		const gota = texture( t.suor, p.mul( m ).div( .11 ) ), gota2 = texture( t.suor, p.mul( m ).div( .17 ).add( .37 ) );
		const oc = attribute( 'color', 'vec4' ).r.clamp( 0, 1 ); // em triângulo visto de lado o valor passa de 1 e estoura a luz

		// onde a pele cora e onde sua primeiro
		const onde = o.parte === 'cabeca'
			? smoothstep( .055, .0, length( vec2( abs( g.x ).sub( .044 ), g.y.sub( o.rosto - .012 ) ) ) ).mul( .8 ).add( smoothstep( .03, .0, length( vec2( g.x, g.y.sub( o.rosto - .004 ) ) ) ).mul( .5 ) ).add( .42 )
			: smoothstep( .5, 0., abs( g.y.sub( o.peito ) ) ).mul( .5 ).add( .35 );
		const mancha = mx_noise_float( g.mul( 21 ) ).mul( .35 ).add( .85 );
		const cora = U.esforco.mul( onde ).mul( mancha ).clamp( 0, 1 ).toVar();
		const cor = base.mul( mix( vec3( 1 ), vec3( 1.04, .70, .66 ), cora ) );

		const molhada = U.esforco.mul( mx_noise_float( g.mul( 13 ).add( 4 ) ).mul( .5 ).add( .85 ) ).clamp( 0, 1 );
		const gotas = max( gota.b, gota2.b.mul( .9 ) ).mul( smoothstep( .15, .75, molhada ) );

		this.colorNode = vec4( cor.mul( mix( 1, .90, molhada ) ).mul( cava.mul( .30 ).add( .72 ) ).mul( mx_noise_float( g.mul( 330 ) ).mul( .05 ).add( 1 ) ), 1 );
		this.roughnessNode = orm.g.mul( mix( 1, .66, molhada ) ).pow( 2 ).add( liso.mul( .22 ) ).sqrt().clamp( .16, 1 );
		this.metalnessNode = float( 0 );
		this.normalNode = fecha( vec3( n.xy.add( poros.xy.mul( o.poros ?? .85 ) ), n.z ) );
		this.aoNode = oc;
		this.ior = 1.4;
		this.specularIntensityNode = mix( .45, 1, oc ).mul( cava.mul( .6 ).add( .4 ) ).mul( graxa ).clamp( 0, 1 );
		this.clearcoatNode = max( molhada.mul( .34 ), gotas ).clamp( 0, 1 );
		this.clearcoatRoughnessNode = mix( .30, .07, gotas );
		this.clearcoatNormalNode = fecha( vec3( n.xy.mul( .35 ).add( mix( vec2( 0 ), abre( gota.xy ), gota.b ).add( mix( vec2( 0 ), abre( gota2.xy ), gota2.b ) ).mul( gotas ) ), 1 ) );
		this.receivedShadowPositionNode = positionWorld.add( normalWorldGeometry.mul( .0035 ) ).add( U.sol.mul( .0035 ) );
		this.fina = orm.b;

		if ( t.luz || o.racha ) {

			const luz = this.luzNode = texture( t.luz ?? ESCURO, p ), cresce = o.racha ? smoothstep( 0, .22, o.racha.mul( 1.25 ).sub( mx_noise_float( g.mul( 7 ) ).mul( .5 ).add( .5 ) ) ) : float( 1 );
			const pulso = sin( time.mul( 2.1 ) ).mul( .10 ).add( mx_noise_float( vec3( g.xy.mul( 6 ), time.mul( .7 ) ) ).mul( .28 ) ).add( 1 );
			const f = luz.rgb.mul( cresce ); // R fenda, G miolo, B clarão na pele
			this.emissiveNode = vec3( 1.9, .045, .012 ).mul( f.r ).add( vec3( 4.2, 1.35, .16 ).mul( f.g.mul( f.g ) ) ).add( vec3( .34, .006, .002 ).mul( f.b.mul( f.b ) ) ).mul( pulso ).mul( U.brasa );

		}

	}

	setupLightingModel() {

		return new LuzPele( this.fina, this.aoNode );

	}

}

// ───────────────────────────── cabelo

const gauss = ( B, t ) => exp( t.mul( t ).mul( - .5 ).div( B * B ) ).div( Math.sqrt( 2 * PI ) * B );
const fresnelFio = c => { const f0 = ( ( 1 - 1.55 ) / ( 1 + 1.55 ) ) ** 2; return c.clamp().oneMinus().pow( 5 ).mul( 1 - f0 ).add( f0 ); };

/** Fio de cabelo com três brilhos: reflexo na casca, luz que atravessa e luz que entra, bate no fundo e volta. */
class LuzCabelo extends THREE.LightingModel {

	constructor( d ) {

		super();
		this.d = d;

	}

	direct( { lightDirection: L, lightColor, reflectedLight } ) {

		const { T, cor, rug, oc, sorte } = this.d, V = positionViewDirection;
		const B0 = rug * rug, B1 = B0 / 2, B2 = B0 * 2, desvio = .035;
		const sl = dot( T, L ).clamp( - 1, 1 ), sv = dot( T, V ).clamp( - 1, 1 ), vol = dot( V, L );
		const td = cos( abs( sv.asin().sub( sl.asin() ) ).mul( .5 ) ).max( .05 );
		const Lp = L.sub( T.mul( sl ) ), Vp = V.sub( T.mul( sv ) );
		const cp = dot( Lp, Vp ).mul( dot( Lp, Lp ).mul( dot( Vp, Vp ) ).add( 1e-4 ).inverseSqrt() ).clamp( - 1, 1 );
		const ch = sqrt( cp.mul( .5 ).add( .5 ).clamp() );
		const soma = sl.add( sv ).add( sorte.sub( .5 ).mul( .10 ) );
		const S = vec3( 0 ).toVar();
		// casca (R)
		S.addAssign( gauss( B0, soma.add( 2 * desvio ) ).mul( ch ).mul( .25 ).mul( fresnelFio( sqrt( vol.mul( .5 ).add( .5 ).clamp() ) ) ).mul( this.d.brilho ?? 1.25 ).mul( U.fio ) );
		// atravessa (TT)
		const a = float( 1 ).div( td.reciprocal().mul( 1.19 ).add( td.mul( .36 ) ) );
		const h = ch.mul( a.mul( cp.mul( - .8 ).add( .6 ) ).add( 1 ) ), f1 = fresnelFio( td.mul( sqrt( h.mul( h ).oneMinus().clamp() ) ) );
		const t1 = pow( cor, vec3( sqrt( h.mul( a ).pow( 2 ).oneMinus().clamp() ).mul( .5 ).div( td ) ) );
		S.addAssign( t1.mul( gauss( B1, soma.sub( desvio ) ) ).mul( exp( cp.mul( - 3.65 ).sub( 3.98 ) ) ).mul( f1.oneMinus().pow( 2 ) ).mul( .8 ) );
		// entra e volta (TRT)
		const f2 = fresnelFio( td.mul( .5 ) ), t2 = pow( cor, vec3( float( .8 ).div( td ) ) );
		S.addAssign( t2.mul( gauss( B2, soma.sub( desvio * 4 ) ) ).mul( exp( cp.mul( 17 ).sub( 16.78 ) ) ).mul( f2.oneMinus().pow( 2 ).mul( f2 ) ) );
		// luz espalhada entre os fios
		const Nf = normalize( V.sub( T.mul( sv ) ) ), nl = dot( mix( Nf, this.d.N, .6 ).normalize(), L ).add( 1 ).div( 4 ).clamp();
		S.addAssign( pow( cor, vec3( this.d.tinta ?? .5 ) ).mul( nl ).mul( ( this.d.fosco ?? 1 ) * .34 / PI ) );
		reflectedLight.directSpecular.addAssign( S.max( 0 ).mul( lightColor ).mul( mix( .30, 1, oc ) ) );

	}

	indirect( builder ) {

		const { radiance, irradiance, reflectedLight } = builder.context, { cor, oc, sorte } = this.d;
		const o2 = oc.mul( oc ).mul( .8 ).add( .2 );
		reflectedLight.indirectDiffuse.addAssign( irradiance.mul( pow( cor, vec3( this.d.tinta ?? .5 ) ) ).mul( ( this.d.fosco ?? 1 ) * .30 / PI ).mul( o2 ) );
		reflectedLight.indirectSpecular.addAssign( radiance.mul( .020 ).mul( o2 ).mul( sorte.add( .5 ) ) );

	}

}

export class MaterialCabelo extends THREE.MeshStandardNodeMaterial {

	/** o: { cor, rug, balanco (m), suave, ponta: [cor, início, fim], mecha: cor das mechas marcadas, solto: os fios seguem os ossos, solido: volume fechado que fica por baixo dos fios } */
	constructor( t, o = {} ) {

		super( { side: THREE.DoubleSide } );
		const c = attribute( 'color', 'vec4' ).clamp( 0, 1 ), p = uv();
		const Tv = varying( transformNormalToView( o.solto ? tangentLocal : attribute( 'tangent', 'vec4' ).xyz ) ).normalize();
		const Nv = varying( transformNormalToView( o.solto ? normalLocal : normalGeometry ) ).normalize();
		const mapa = texture( t.fios, p ), fio = o.solido ? mapa.r : mapa.r.sub( .2 ).div( .8 ).clamp(); // fio: número sorteado de cada fio dentro da mecha
		let tom = vec3( ...( o.cor ?? [ .020, .0125, .0085 ] ) );
		if ( o.ponta ) tom = mix( tom, vec3( ...o.ponta[ 0 ] ), smoothstep( o.ponta[ 1 ], o.ponta[ 2 ], c.r.add( c.g.sub( .5 ).mul( .16 ) ) ) );
		if ( o.mecha ) tom = mix( vec3( ...o.mecha ), tom, c.a );
		const cor = tom.mul( mix( .7, 1.35, c.g ) ).mul( mix( .45, 1.75, fio ) ).mul( o.solido ?? 1 );

		// longe da câmera o fio fica mais fino que um pixel: compensa para o cabelo não sumir
		const d = max( length( dFdx( p.mul( 1024 ) ) ), length( dFdy( p.mul( 1024 ) ) ) );
		const a = o.solido ? float( 1 ) : mapa.a.mul( log2( d.max( 1 ) ).mul( o.engrossa ?? .22 ).add( 1 ) ).mul( o.cheio ?? 1 ).clamp();
		const V = positionViewDirection, N = normalize( Nv.sub( Tv.mul( dot( Nv, Tv ) ) ) );
		// cada fio tem a sua própria inclinação: o brilho se quebra em linhas finas
		const Tf = normalize( Tv.add( cross( N, Tv ).mul( fio.sub( .5 ).mul( .42 ) ) ).add( N.mul( fract( fio.mul( 7.31 ).add( c.g ) ).sub( .5 ).mul( .30 ) ) ) );

		this.colorNode = vec4( cor, a );
		this.normalNode = normalize( mix( N, V, .25 ) );
		this.roughnessNode = float( .52 );
		this.metalnessNode = float( 0 );
		this.dados = { T: Tf, N: Nv, cor, rug: o.rug ?? .36, oc: c.b, fosco: o.fosco, tinta: o.tinta, brilho: o.brilho, sorte: fract( c.g.add( fio.mul( 3.7 ) ) ) };
		this.receivedShadowPositionNode = positionWorld.add( normalWorldGeometry.mul( .004 ) ).add( U.sol.mul( .006 ) );

		// fio sozinho deixa passar parte da luz e faz sombra leve; cabelo cheio, com muitas camadas, continua fazendo sombra escura
		const furo = fract( float( 52.9829189 ).mul( fract( dot( screenCoordinate.xy, vec2( .06711056, .00583715 ) ) ) ) );
		this.maskShadowNode = fract( furo.add( c.g.mul( 7.13 ) ) ).lessThan( o.sombra ?? .58 );

		if ( o.solido ) this.maskShadowNode = null;
		else if ( o.suave ) {

			this.transparent = true; this.depthWrite = false; this.alphaTest = .01; this.forceSinglePass = true;

		} else {

			this.alphaTest = o.corte ?? .42; this.alphaToCoverage = true;

		}

		if ( o.balanco ) { // as pontas mexem com o vento; a raiz fica presa

			const g = positionGeometry, fase = time.mul( 1.35 );
			const q = vec3( mx_noise_float( vec3( g.x.mul( 7 ).add( fase ), g.y.mul( 7 ), g.z.mul( 7 ) ) ), mx_noise_float( vec3( g.y.mul( 8 ), g.z.mul( 8 ).add( fase ), g.x.mul( 8 ) ) ).mul( .5 ), mx_noise_float( vec3( g.z.mul( 7 ), g.x.mul( 7 ), g.y.mul( 7 ).sub( fase ) ) ) );
			this.positionNode = positionLocal.add( q.mul( c.r.mul( c.r ) ).mul( o.balanco ).mul( U.vento ) );

		}

	}

	setupLightingModel() {

		return new LuzCabelo( this.dados );

	}

}

// ───────────────────────────── bicho: pelo e couro

/** Pelo de bicho: camadas finas em volta do corpo, cada uma só com os fios que chegam àquela altura. Cor e sombra vêm no vértice; a tangente diz para onde o pelo deita e, em w, o comprimento */
export class MaterialPelo extends THREE.MeshStandardNodeMaterial {

	/** t: { pelo: altura, sorte e moita de cada fio }  o: { escala, comp (m), camadas, casca: é a malha das camadas (e não a pele de baixo), tile (m), brilho, fosco, tinta, rug, furta: cor de lado, para pena que muda de cor } */
	constructor( t, o ) {

		super();
		const c = attribute( 'color', 'vec4' ).clamp( 0, 1 ), g = attribute( 'tangent', 'vec4' ).w.clamp( 0, 1 ), f = texture( t.pelo, uv().mul( vec2( o.escala.x, o.escala.y ) ).div( o.tile ?? .030 ) );
		const s = o.casca ? varying( float( instanceIndex ).add( 1 ).div( o.camadas ) ) : float( 0 ), L = g.mul( o.comp );
		const sobe = s.mul( s.mul( - .35 ).add( 1.05 ) ).mul( .72 ), deita = s.mul( s ).mul( .55 ).add( s.mul( .30 ) );
		const Nv = varying( transformNormalToView( normalLocal ) ).normalize(), Tv = varying( transformNormalToView( tangentLocal ) );
		const T = normalize( Nv.mul( s.mul( - .50 ).add( .75 ) ).add( Tv.mul( s.mul( 1.1 ).add( .30 ) ) ).add( vec3( f.g.sub( .5 ), fract( f.g.mul( 7.31 ) ).sub( .5 ), 0 ).mul( .28 ) ) );
		const curto = smoothstep( .12, .40, g ); // pelo rente quase não faz sombra na raiz
		let tom = pow( c.rgb, vec3( 2.2 ) ); if ( o.furta ) { const v = dot( Nv, positionViewDirection ).clamp(), verde = smoothstep( .02, .12, tom.g.sub( tom.r ) ); tom = mix( tom, vec3( ...o.furta ), v.oneMinus().pow( 2.4 ).mul( verde ) ); }
		const cor = tom.mul( mix( .70, 1.32, f.g ) ).mul( mix( .86, 1.12, f.b ) ).mul( mix( .92, o.casca ? mix( .42, 1.12, s.pow( .7 ) ) : float( .42 ), curto ) );

		this.colorNode = vec4( cor, o.casca ? smoothstep( - .10, .10, f.r.sub( s.mul( .93 ) ) ).mul( step( .045, g ) ) : step( .045, g ) );
		this.normalNode = normalize( mix( Nv, positionViewDirection, .12 ) ); this.roughnessNode = float( .6 ); this.metalnessNode = float( 0 );
		this.dados = { T, N: Nv, cor, rug: o.rug ?? .44, oc: c.a.mul( o.casca ? mix( .50, 1, s ) : float( .5 ) ), fosco: o.fosco ?? 1.5, tinta: o.tinta ?? .80, brilho: o.brilho ?? .8, sorte: f.g };
		this.receivedShadowPositionNode = positionWorld.add( normalWorldGeometry.mul( .006 ) ).add( U.sol.mul( .006 ) );
		this.positionNode = positionLocal.add( normalLocal.mul( L.mul( sobe ).add( .0003 ) ) ).add( tangentLocal.mul( L.mul( deita ) ) ); this.alphaTest = .5; this.alphaToCoverage = true; // a pele fica um fiapo acima do couro: a divisa sai por pixel, sem dente de triângulo

	}

	setupLightingModel() {

		return new LuzCabelo( this.dados );

	}

}

/** Couro de bicho sem pelo: focinho, bico, casco, garra, pata. Cor e sombra no vértice, aspereza em w da tangente */
export class MaterialBicho extends THREE.MeshPhysicalNodeMaterial {

	constructor( t, o ) {

		super( { side: o.fino ? THREE.DoubleSide : THREE.FrontSide } );
		const c = attribute( 'color', 'vec4' ).clamp( 0, 1 ), r = attribute( 'tangent', 'vec4' ).w.clamp( .05, 1 ), g = texture( t.couro, uv().mul( vec2( o.escala.x, o.escala.y ) ).div( o.tile ?? .05 ) );
		let tom = pow( c.rgb, vec3( 2.2 ) ); if ( o.viva ) tom = mix( vec3( dot( tom, vec3( .2126, .7152, .0722 ) ) ), tom, o.viva ).max( .001 ).mul( o.tom ?? 1 ); // o filme lava cor clara: aqui ela volta
		this.colorNode = vec4( tom.mul( mix( 1, g.z.mul( 2 ), .30 ) ), 1 ); this.roughnessNode = r; this.metalnessNode = float( 0 ); this.aoNode = c.a;
		this.normalNode = fecha( vec3( abre( g.xy ).mul( o.forca ?? .45 ), 1 ) ); this.clearcoatNode = smoothstep( .55, .20, r ).mul( .8 ); this.clearcoatRoughnessNode = float( .16 );

	}

}

// ───────────────────────────── olho

export class MaterialOlho extends THREE.MeshPhysicalNodeMaterial {

	/** giro: uniform mat3 que leva o olho para os eixos da cabeça; R: raio do globo; palpebra: curvas da borda de cima e da de baixo */
	constructor( t, o ) {

		super( { roughness: .35, metalness: 0 } );
		const q = o.giro.mul( positionGeometry ).div( o.R ); // posição no globo, sem depender para onde ele olha
		// com o desenho das pálpebras (curvas em raios do globo), a sombra acompanha o corte do olho
		const P = o.palpebra, curva = i => q.x.mul( P[ i + 3 ] ).add( P[ i + 2 ] ).mul( q.x ).add( P[ i + 1 ] ).mul( q.x ).add( P[ i ] );
		const cima = P ? smoothstep( - .02, .28, curva( 0 ).sub( q.y ) ) : smoothstep( .46, - .04, q.y ), baixo = P ? smoothstep( - .03, .16, q.y.sub( curva( 4 ) ) ) : smoothstep( - .62, - .22, q.y ), lado = smoothstep( .95, .45, abs( q.x ) );
		const oc = cima.mul( .80 ).add( .20 ).mul( baixo.mul( .45 ).add( .55 ) ).mul( lado.mul( .65 ).add( .35 ) );
		const cor = texture( t.cor, uv() ).rgb;
		this.colorNode = vec4( cor.mul( mix( vec3( .34, .20, .175 ), vec3( 1 ), oc ) ), 1 );
		this.aoNode = oc;
		this.specularIntensity = .25;
		if ( t.luz ) this.emissiveNode = texture( t.luz, uv() ).rgb.pow( 1.2 ).mul( vec3( 9, 3.2, 1.2 ) ).mul( U.brasa );

	}

}

/** Película de lágrima: só soma o reflexo, sem escurecer a íris. */
export class MaterialCornea extends THREE.MeshPhysicalNodeMaterial {

	constructor( o ) {

		super( { color: 0x000000, roughness: .045, metalness: 0, ior: 1.376, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } );
		const q = o.giro.mul( positionGeometry ).div( o.R );
		const oc = smoothstep( .50, .16, q.y ).mul( smoothstep( - .60, - .34, q.y ) ).mul( smoothstep( .95, .55, abs( q.x ) ) );
		this.specularIntensityNode = oc.mul( .92 ).add( .08 );
		this.aoNode = oc.mul( .85 ).add( .15 );

	}

}

// ───────────────────────────── roupa e resto

export class MaterialTecido extends THREE.MeshPhysicalNodeMaterial {

	/** t: { cor, normal, orm, trama, luz }  o: { escala, tile (m), forca, fio, lanugem, corLanugem, corte, avesso: cor do forro, viva: quanto a cor resiste à luz forte, luz: força do brilho próprio } */
	constructor( t, o ) {

		super( { side: THREE.DoubleSide } );
		const p = uv(), m = vec2( o.escala.x, o.escala.y ), q = p.mul( m ).div( o.tile ?? .27 );
		const mapa = t.cor ? texture( t.cor, p ) : vec4( ...( o.cor ?? [ .5, .5, .5 ] ), 1 ), orm = t.orm ? texture( t.orm, p ) : vec4( 1, o.rug ?? .8, 0, 1 );
		const n = t.normal ? abre( texture( t.normal, p ).xyz ) : vec3( 0, 0, 1 );
		const tr = t.trama ? texture( t.trama, q ) : vec4( .5, .5, .5, 1 );
		const nt = abre( tr.xy ).mul( o.forca ?? .8 ), oc = attribute( 'color', 'vec4' ).r.clamp( 0, 1 );
		const fio = mix( 1, tr.z.mul( 2 ), o.fio ?? .5 );
		// dobra apertada: o pedacinho de pano fica de costas para a câmera, mas ainda é o lado de fora. A luz dele segue o pano em volta
		const Nf = normalViewGeometry, relevo = fecha( vec3( n.xy.add( nt ), n.z ) ), costas = frontFacing.not(), dobra = dot( Nf, positionViewDirection ).greaterThan( .08 );
		const cru = o.viva ? mix( vec3( dot( mapa.rgb, vec3( .2126, .7152, .0722 ) ) ), mapa.rgb, o.viva ) : mapa.rgb; // viva: cor forte que a curva de luz não desbota
		const pano = o.avesso ? select( costas, vec3( ...o.avesso ), cru ) : cru; // avesso: cor do forro
		this.colorNode = vec4( pano.mul( fio ).mul( o.tom ?? 1 ), mapa.a );
		this.normalNode = select( costas.and( dobra ), relevo.sub( Nf.mul( dot( relevo, Nf ).mul( 2 ) ) ), relevo );
		this.roughnessNode = orm.g.clamp( .2, 1 );
		this.metalnessNode = float( 0 );
		this.aoNode = oc;
		this.specularIntensityNode = oc.mul( .75 ).add( .25 ).mul( o.brilho ?? .6 ).mul( o.avesso ? select( costas, .2, 1 ) : 1 );
		if ( o.lanugem ) { this.sheen = o.lanugem; this.sheenColor = new THREE.Color( ...( o.corLanugem ?? [ 1, 1, 1 ] ) ); this.sheenRoughness = .45; }
		if ( o.corte ) { this.alphaTest = o.corte; this.alphaToCoverage = true; }
		if ( t.luz ) this.emissiveNode = texture( t.luz, p ).rgb.mul( o.luz ?? 3 ).mul( U.batida.mul( .9 ).add( .75 ) );

	}

}

// ───────────────────────────── armadura e vidro

/** Metal, esmalte e laca na mesma peça: o mapa ORM diz a sombra (R), o polido (G) e onde é metal (B). */
export class MaterialArmadura extends THREE.MeshPhysicalNodeMaterial {

	constructor( t, o = {} ) {

		super( { side: THREE.DoubleSide } );
		const p = uv(), orm = texture( t.orm, p ), oc = attribute( 'color', 'vec4' ).r.clamp( 0, 1 );
		this.colorNode = vec4( texture( t.cor, p ).rgb.mul( o.tom ?? 1 ), 1 );
		this.normalNode = fecha( abre( texture( t.normal, p ).xyz ) );
		this.roughnessNode = orm.g.clamp( .07, 1 );
		this.metalnessNode = orm.b;
		this.aoNode = oc.mul( orm.r );
		this.specularIntensityNode = oc.mul( .7 ).add( .3 );
		this.receivedShadowPositionNode = positionWorld.add( normalWorldGeometry.mul( .004 ) ).add( U.sol.mul( .004 ) );

	}

}

/** Pedra de vidro: a superfície só reflete; a luz entra, dobra e bate nas facetas do fundo, que acendem com a música. */
export class MaterialJoia extends THREE.MeshPhysicalNodeMaterial {

	constructor( t, o = {} ) {

		super( { roughness: .07, metalness: 0, clearcoat: 1, clearcoatRoughness: .02, ior: 1.62, side: THREE.DoubleSide } );
		const cor = texture( t.cor, uv() ).rgb, V = positionViewDirection, N = normalView, f = dot( N, V ).abs().clamp( 0, 1 ), oc = attribute( 'color', 'vec4' ).r.clamp( 0, 1 );
		const dentro = refract( V.negate(), N, 1 / 1.62 ), fundo = k => positionGeometry.add( dentro.mul( k ) ); // ponto onde o olhar bate, lá no fundo da pedra
		// lapidação: três famílias de planos cortam o fundo em cacos, cada caco com o seu brilho
		const caco = ( k, f, a, b, c ) => { const x = fundo( k ).mul( f ); return fract( sin( floor( dot( x, a ) ).mul( 12.9898 ).add( floor( dot( x, b ) ).mul( 78.233 ) ).add( floor( dot( x, c ) ).mul( 37.719 ) ) ).mul( 4375.85 ) ); };
		const c1 = caco( .009, 150, vec3( .86, .50, .10 ), vec3( - .72, .66, .22 ), vec3( .08, 1, - .18 ) ), c2 = caco( .020, 96, vec3( .55, .83, .12 ), vec3( - .95, .28, .16 ), vec3( .30, - .94, .20 ) );
		const faceta = c1.mul( .45 ).add( c2.mul( .55 ) ), brasa = pow( smoothstep( .45, .98, faceta ), 2 );
		this.colorNode = vec4( cor.mul( cor.add( .15 ) ).mul( mix( .30, 1.25, faceta ) ).mul( mix( .6, 1, f ) ), 1 );
		this.emissiveNode = cor.mul( cor.add( .10 ) ).mul( brasa.mul( 1.5 ).add( .30 ) ).mul( f ).mul( oc.mul( .6 ).add( .4 ) ).mul( U.batida.mul( .75 ).add( .45 ) ).mul( o.luz ?? .9 );
		this.aoNode = oc;

	}

}

export class MaterialBoca extends THREE.MeshPhysicalNodeMaterial {

	/** dentes e língua: escurecem para o fundo da boca. frente = z do dente da frente */
	constructor( mapa, o ) {

		super( { roughness: o.rug ?? .22, metalness: 0, clearcoat: .6, clearcoatRoughness: .1 } );
		const fundo = smoothstep( o.frente - .034, o.frente - .001, positionGeometry.z );
		const oc = fundo.mul( .80 ).add( .05 ).mul( o.aberta.mul( .75 ).add( .25 ) );
		this.colorNode = vec4( texture( mapa, uv() ).rgb.mul( vec3( ...( o.tom ?? [ .86, .82, .74 ] ) ) ).mul( mix( vec3( .55, .25, .2 ), vec3( 1 ), fundo ) ), 1 );
		this.aoNode = oc;
		this.specularIntensityNode = oc;

	}

}
