// Os materiais da cidade. Cada ponto da malha traz camada, tinta, altura no muro, jeito de dançar e o que acende;
// aqui isso vira parede com poeira vermelha no pé, escorrido embaixo da platibanda, placa que bate na música e vidro aceso.
import * as THREE from 'three/webgpu';
import {
	Fn, attribute, uniformArray, varying, texture, float, vec2, vec3, vec4, mix, smoothstep, step, select, positionWorld, modelWorldMatrix, cameraViewMatrix,
	cameraPosition, dFdx, dFdy, cross, dot, inverseSqrt, max, min, sin, cos, fract, floor, exp, abs, transformDirection, hash, time, If, Loop, int, bool, screenCoordinate, interleavedGradientNoise
} from 'three/tsl';
import { CAMADAS } from './camadas.js';
import { C } from './luz.js';

const TAM = uniformArray( CAMADAS.map( c => c.tam ), 'float' ), MASC = uniformArray( CAMADAS.map( c => c.mascara ? 1 : 0 ), 'float' ), FORCA = uniformArray( CAMADAS.map( c => c.relevo ), 'float' );
const PI = Math.PI, TERRA = vec3( .33, .135, .062 );
const golpeEm = ( f, k = 5 ) => exp( fract( f ).mul( - k ) );

/** vaivém com peso: arranca no golpe, passa um pouco do ponto e assenta até a próxima batida ( - 1 a 1 ) */
const vaivem = b => { const f = fract( b ), e = exp( f.mul( - 6.5 ) ).mul( cos( f.mul( 9.5 ) ) ).oneMinus(); return fract( floor( b ).mul( .5 ) ).mul( 4 ).sub( 1 ).mul( e.mul( 2 ).sub( 1 ) ); };

/** a cidade inteira estica e pende no golpe, em onda que sai de onde o jogador está; só depende do lugar, então nada se solta da parede */
export const pulsaMundo = pw => { const v = pw.xz.sub( C.centro.xz ), d = v.length(), b = C.batida.sub( d.mul( .011 ) ), f = fract( b ), m = exp( f.mul( - 4.2 ) ).mul( cos( f.mul( 10 ) ) ), h = pw.y.sub( C.centro.y ).add( 1 ).clamp( 0, 14 ), k = smoothstep( 120, 40, d ).mul( C.danca ); return vec3( vaivem( b ).mul( h ).mul( .0075 ), m.mul( h ).mul( .026 ), 0 ).mul( k ); };

/** quanto um ponto anda agora: jeito diz como, fase desencontra um do outro, peso é o tamanho em metros */
export const danca = ( tipo, fase, pw ) => {

	const b = C.batida, f = fract( b.sub( fase.mul( .2 ) ) ), d = fract( b.mul( .5 ).add( step( .5, fase ).mul( .5 ) ) ).mul( 2 ), g = fract( b );
	const galho = sin( C.tempo.mul( .9 ).add( fase.mul( 6.28 ) ).add( pw.x.mul( .21 ) ).add( pw.z.mul( .17 ) ) ).mul( .30 ).add( vaivem( b.sub( fase.mul( .12 ) ) ).mul( .75 ) ).add( exp( f.mul( - 5 ) ).mul( cos( f.mul( 12 ) ) ).mul( .22 ) );
	const balanca = vaivem( b.add( fase.step( .5 ) ) ).add( exp( f.mul( - 6 ) ).mul( .25 ) ), pula = d.lessThan( 1 ).select( d.mul( d.oneMinus() ).mul( 4 ), 0 ), cone = exp( g.mul( - 9 ) ).mul( cos( g.mul( 26 ) ) );
	const onda = sin( b.mul( PI ).add( fase.mul( 6.28 ) ).add( pw.y.mul( 2.2 ) ) ).mul( .6 ).add( exp( f.mul( - 5 ) ).mul( .8 ) ), bate = exp( d.mul( - 4.5 ) ).mul( cos( d.mul( 11 ) ) ), respira = sin( b.mul( PI / 2 ).add( fase.mul( 6.28 ) ) ).mul( .5 ).add( .5 );
	return select( tipo.lessThan( .5 ), 0, select( tipo.lessThan( 1.5 ), galho, select( tipo.lessThan( 2.5 ), balanca, select( tipo.lessThan( 3.5 ), pula, select( tipo.lessThan( 4.5 ), cone, select( tipo.lessThan( 5.5 ), onda, select( tipo.lessThan( 6.5 ), bate, respira ) ) ) ) ) ) ).mul( C.danca );

};

/** o corpo inteiro de uma cópia dança: 1 árvore, 2 carro na suspensão, 3 coisa que pula, 4 caixa de som, 5 barraca, 6 planta, 7 placa de pé */
const baila = ( v, K ) => {

	const j = floor( K.w ), q = fract( K.w ), e = k => step( k - .5, j ).mul( step( j, k + .5 ) ), b = C.batida, f = fract( b.sub( q.mul( .10 ) ) ), g = exp( f.mul( - 5 ) ), mola = exp( f.mul( - 3.4 ) ).mul( cos( f.mul( 13 ) ) ), d = fract( b.mul( .5 ).add( step( .5, q ).mul( .5 ) ) ).mul( 2 ), pulo = d.lessThan( 1 ).select( d.mul( d.oneMinus() ).mul( 4 ), 0 ), lado = vaivem( b.sub( q.mul( .12 ) ) ), y = v.y, lata = smoothstep( .28, .52, y ), alto = y.div( 4 ).min( 2.2 );
	const cresce = e( 1 ).mul( mola.mul( - .075 ) ).add( e( 4 ).mul( g.mul( .15 ) ) ).add( e( 5 ).mul( mola.mul( .07 ) ) ).add( e( 6 ).mul( mola.mul( - .16 ) ) ), larga = e( 1 ).mul( mola.mul( .085 ) ).add( e( 4 ).mul( g.mul( .11 ) ) ).add( e( 6 ).mul( mola.mul( .11 ) ) );
	const pende = e( 1 ).mul( alto.mul( alto ).mul( .17 ) ).add( e( 3 ).mul( y.mul( pulo ).mul( .16 ) ) ).add( e( 5 ).mul( y.mul( y ).mul( .022 ) ) ).add( e( 6 ).mul( y.mul( .14 ) ) ).add( e( 7 ).mul( y.mul( .10 ) ) ).add( e( 2 ).mul( y.mul( lata ).mul( .022 ) ) ).mul( lado );
	const sobe = e( 2 ).mul( lata ).mul( abs( mola ).mul( .085 ).add( v.x.mul( lado ).mul( .030 ) ) ).add( e( 3 ).mul( pulo ).mul( .12 ) ).add( e( 4 ).mul( pulo ).mul( .035 ) ), D = C.danca;
	return vec3( v.x.mul( larga.mul( D ).add( 1 ) ).add( pende.mul( D ) ), y.mul( cresce.mul( D ).add( 1 ) ).add( sobe.mul( D ) ), v.z.mul( larga.mul( D ).add( 1 ) ) );

};

/** 0 a 1: quanto sobra de um ponto que está colado na câmera (menos de 2,5 m) ou no caminho entre ela e o jogador */
const sobra = pw => { const v = pw.sub( C.olho ), J = C.centro.add( vec3( 0, .9, 0 ) ).sub( C.olho ), l = J.length().max( .01 ), t = dot( v, J ).div( l ), fora = v.sub( J.mul( t.div( l ) ) ).length(); return min( smoothstep( .7, 2.5, v.length() ), max( smoothstep( .45, 1.15, fora ), smoothstep( l.sub( 1.1 ), l.sub( .4 ), t ) ) ); };
/** apaga ponto por ponto, sem misturar camadas: custa quase nada */
const apaga = ( m, k ) => { m.maskNode = k.greaterThan( interleavedGradientNoise( screenCoordinate.xy ).mul( .98 ).add( .01 ) ); m.maskShadowNode = bool( true ); };

/** abre os dados do ponto; serve para todos os materiais da malha pronta */
export function ponto( solto, mundo, encolhe ) {

	const A = attribute( 'posao', 'vec4' ), D = attribute( 'dado', 'vec4' ), T = attribute( 'tinta', 'vec4' ), NN = attribute( 'norma', 'vec4' ), Q = attribute( 'dir', 'vec4' ), J = attribute( 'jeito', 'vec4' );
	const v8 = a => a.xyz.mul( 255 ).sub( 128 ).div( 127 ), esc = modelWorldMatrix.element( 0 ).x, o = modelWorldMatrix.element( 3 ).xyz, I = solto && attribute( 'iPos', 'vec4' ), G = solto && attribute( 'iGiro', 'vec4' ), K = solto && attribute( 'iCor', 'vec4' ), vira = v => solto ? v.add( cross( G.xyz, cross( G.xyz, v ).add( v.mul( G.w ) ) ).mul( 2 ) ) : v;
	const p0 = A.xyz.mul( esc ).add( o ), miudo = solto && encolhe && step( 2.5, K.w ).mul( step( K.w, 3.999 ) ).add( step( 6.5, K.w ) ).min( 1 ), pw = solto ? vira( baila( p0.mul( encolhe ? I.w.mul( mix( 1, sobra( I.xyz.add( vec3( 0, .4, 0 ) ) ), miudo ) ) : I.w ), K ) ).add( I.xyz ) : mundo ? p0.add( pulsaMundo( p0 ) ) : p0, n = vira( v8( NN ).normalize() );
	const jf = floor( J.x.mul( 255 ).add( .5 ) ), tipo = floor( jf.div( 32 ) ), fase0 = jf.sub( tipo.mul( 32 ) ).div( 32 ), fase = solto ? fract( fase0.add( fract( K.w ).mul( .5 ) ) ) : fase0, anda = vira( v8( Q ) ).mul( Q.w.mul( Q.w ).mul( .5 ) ).mul( danca( tipo, fase, pw ) );
	const cam = floor( T.w.mul( 255 ).add( .5 ) ), baixo = floor( J.w.mul( 255 ).add( .5 ) ), art = cam.greaterThan( 63.5 ), base = select( art, solto ? float( 0 ) : baixo, cam );
	const uvB = select( art, vec2( p0.x.mul( n.z ).sub( p0.z.mul( n.x ) ), p0.y ), D.xy.mul( 65535 / 1024 ) ).div( TAM.element( base.toInt() ) );
	const tinta = T.xyz.mul( T.xyz ), pinta = solto ? mix( vec3( 1 ), K.xyz, step( 98.5, baixo ).mul( step( baixo, 99.5 ) ) ) : vec3( 1 );
	return { lugar: pw.add( anda ), posicao: solto || mundo ? pw.add( anda ).sub( o ).div( esc ) : A.xyz.add( anda.div( esc ) ), uv: varying( vec4( uvB, D.xy ) ), alt: varying( vec4( D.z.mul( 65535 / 4096 ), D.w.mul( 65535 / 4096 ), A.w, fase ) ), tinta: varying( vec4( tinta.mul( pinta ), base ) ), tipo: varying( vec4( cam, NN.w.mul( 255 ), J.y, J.z ) ), n: varying( n ), baixo: varying( baixo ) };

}

/** relevo da textura no mundo, sem precisar de tangente na malha */
const comRelevo = ( N, uv, nx, ny ) => { const a = dFdx( positionWorld ), b = dFdy( positionWorld ), u = dFdx( uv ), v = dFdy( uv ), p = cross( b, N ), q = cross( N, a ), T = p.mul( u.x ).add( q.mul( v.x ) ), B = p.mul( u.y ).add( q.mul( v.y ) ), k = inverseSqrt( max( dot( T, T ), dot( B, B ) ).max( 1e-16 ) ); return T.mul( nx.mul( k ) ).add( B.mul( ny.mul( k ) ) ).add( N ).normalize(); };

const sinal = f => { const i = floor( fract( f.mul( 2 ) ).mul( 4 ).add( .1 ) ), c = fract( C.batida.div( 16 ).add( floor( f.mul( 2 ).add( .01 ) ).mul( .5 ) ) ).mul( 16 ); return select( i.lessThan( .5 ), step( c, 7 ), select( i.lessThan( 1.5 ), step( 7, c ).mul( step( c, 8 ) ), step( 8, c ) ) ).mul( .97 ).add( .03 ); };

export function materialPredio( tx, luzes, solto ) {

	const p = ponto( solto, ! solto, tx.leve ), m = new THREE.MeshStandardNodeMaterial(); m.positionNode = p.posicao; if ( luzes ) m.lightsNode = luzes; if ( solto && ! tx.leve ) apaga( m, sobra( positionWorld ) );
	const iB = p.tinta.w.add( .5 ).toInt(), uvS = vec2( p.uv.x, p.uv.y.negate() ), c = texture( tx.cor, uvS ).depth( iB ), r = texture( tx.rel, uvS ).depth( iB ), a = texture( tx.art, p.uv.zw ).depth( p.tipo.x.sub( 64 ).max( 0 ).add( .5 ).toInt() );
	const mk = MASC.element( iB ), mask = mix( 1, r.w, mk ), aoT = mix( r.w, 1, mk ), art = step( 63.5, p.tipo.x ).mul( a.a ), luz = floor( p.tipo.y.add( .5 ) ), e = k => step( k - .5, luz ).mul( step( luz, k + .5 ) );
	const N = p.n.normalize(), par = step( abs( N.y ), .5 ), at = vec2( positionWorld.x.add( positionWorld.z ), positionWorld.y ), ru = texture( tx.ruido, mix( positionWorld.xz, at, par ).mul( .083 ) ), rs = texture( tx.ruido, at.mul( vec2( .21, .16 ) ) );
	const detalhe = dot( c.rgb, vec3( .3333 ) ).mul( 1.6 ).add( .35 ).min( 1.15 );
	let alb = mix( c.rgb.mul( mix( vec3( 1 ), p.tinta.rgb.mul( 2 ), mask ) ), a.rgb.mul( p.tinta.rgb ).mul( mix( 1, detalhe, step( .5, p.baixo ) ) ), art );
	// poeira de terra vermelha no pé, escorrido de chuva embaixo da platibanda e manchas grandes
	const po = smoothstep( .95, .0, p.alt.x.sub( ru.r.mul( .75 ) ) ).mul( .62 ).mul( par ), esco = smoothstep( .52, .86, rs.g ).mul( smoothstep( 2.6, .05, p.alt.y ) ).mul( .55 ).mul( par ), limo = smoothstep( .5, .85, ru.a ).mul( par.oneMinus() ).mul( step( p.tipo.x, 6.5 ) ).mul( .5 );
	alb = mix( alb, TERRA.mul( c.g.mul( .8 ).add( .5 ) ), po ).mul( esco.oneMinus() ).mul( limo.oneMinus() ).mul( mix( .86, 1.10, ru.r ) );
	const vidro = e( 7 ); m.colorNode = mix( alb, vec3( .055, .075, .085 ), vidro );
	const f = FORCA.element( iB ), nr = r.xy.mul( 2 ).sub( 1 ).mul( mix( f, f.mul( .5 ), art ) ).mul( vidro.oneMinus() ); m.normalNode = comRelevo( N, p.uv.xy, nr.x, nr.y ).transformDirection( cameraViewMatrix );
	const lu = p.tipo.z, rug = mix( r.z, mix( r.z, lu.oneMinus(), .8 ), step( .02, lu ) ); m.roughnessNode = mix( mix( rug, .85, po ), .05, vidro ).clamp( .05, 1 ); m.metalnessNode = mix( p.tipo.w, .32, vidro );
	// sombra de canto: pé da parede, embaixo do beiral e o que a textura já traz
	const pe = mix( .58, 1, smoothstep( - .1, 1.5, p.alt.x ) ), topo = mix( .62, 1, smoothstep( 0, .7, p.alt.y ) ), ao = p.alt.z.mul( pe ).mul( topo ).mul( aoT ); m.aoNode = ao;
	// o que acende
	const g = golpeEm( C.batida.add( step( .5, p.alt.w ).mul( .5 ) ) ), g2 = golpeEm( C.batida.mul( .5 ).add( step( .5, p.alt.w ).mul( .5 ) ), 7 ), J = C.janela, sorte = hash( p.alt.w.mul( 97 ).add( 3 ).floor() ), acesa = step( .42, sorte ), quente = mix( vec3( 1, .66, .33 ), vec3( .80, .92, 1 ), step( .82, sorte ) );
	m.emissiveNode = alb.mul( e( 1 ) ).mul( J.mul( J ).mul( 2.7 ).add( .10 ) ).mul( g.mul( .85 ).add( .62 ) )
		.add( alb.mul( vec3( 1, .84, .62 ) ).mul( e( 2 ) ).mul( J.mul( .95 ).add( .30 ) ).mul( g.mul( .22 ).add( .88 ) ) )
		.add( vec3( 1, .80, .55 ).mul( e( 3 ) ).mul( C.poste.mul( 13 ).add( .5 ) ) )
		.add( p.tinta.rgb.mul( e( 4 ) ).mul( sinal( p.alt.w ) ).mul( g.mul( 1.5 ).add( 5 ) ) )
		.add( alb.mul( e( 5 ) ).mul( exp( fract( C.batida.mul( .5 ).sub( p.alt.w ) ).mul( - 4.2 ) ).mul( .95 ).add( .16 ) ).mul( C.noite.mul( 6.5 ).add( 1.3 ) ) )
		.add( p.tinta.rgb.mul( e( 6 ) ).mul( g ).mul( C.noite.mul( 5 ).add( 1.6 ) ) )
		.add( quente.mul( vidro ).mul( acesa ).mul( J.mul( J ) ).mul( g2.mul( .5 ).add( .7 ) ).mul( smoothstep( 1.3, .1, abs( p.uv.y.mul( 1.4 ).sub( .55 ) ) ) ).mul( .9 ) )
		.add( postes( N, alb.mul( vidro.oneMinus() ), ao ) );
	return m;

}

/** folha, flor e capim: recorte macio, luz que atravessa contra o sol e cor que muda de árvore para árvore */
export function materialFolha( tx, luzes ) {

	const p = ponto( true ), m = new THREE.MeshStandardNodeMaterial( { side: THREE.DoubleSide, alphaTest: .4 } ); m.positionNode = p.posicao; if ( luzes ) m.lightsNode = luzes; m.alphaToCoverage = ! tx.leve; apaga( m, varying( sobra( p.lugar ) ) );
	const uv = p.uv.zw, t = texture( tx.folha, uv ), d = max( dFdx( uv ).length(), dFdy( uv ).length() ).mul( tx.folha.image.width ), N = p.n.normalize(), alb = t.rgb.mul( p.tinta.rgb ).mul( 2 ), contra = max( dot( N.negate().add( vec3( 0, .25, 0 ) ), C.sol ), 0 ), ao = p.alt.z;
	m.colorNode = vec4( alb, t.a.mul( max( d.log2(), 0 ).mul( .22 ).add( 1 ) ) ); m.normalNode = N.transformDirection( cameraViewMatrix ); m.roughnessNode = float( .62 ); m.metalnessNode = float( 0 ); m.aoNode = ao; const g = golpeEm( C.batida.sub( p.alt.w.mul( .4 ) ) );
	m.emissiveNode = alb.mul( vec3( 1.05, 1.1, .55 ) ).mul( C.forcaSol ).mul( contra.mul( .11 ).add( .018 ) ).mul( ao ).mul( g.mul( .25 ).add( .9 ) ).add( postes( N, alb, ao ) ); return m;

}

/** vidro de vitrine: quase invisível de frente, espelha o céu de lado */
export function materialVidro() { const m = new THREE.MeshStandardNodeMaterial( { transparent: true, depthWrite: false, side: THREE.DoubleSide } ); m.colorNode = vec4( vec3( .05, .075, .08 ), .16 ); m.roughnessNode = float( .04 ); m.metalnessNode = float( .1 ); return m; }

export function materialChao( tx, luzes, refl ) {

	const p = ponto(), m = new THREE.MeshStandardNodeMaterial(); m.positionNode = p.posicao; if ( luzes ) m.lightsNode = luzes;
	const iB = p.tinta.w.add( .5 ).toInt(), uvS = vec2( p.uv.x, p.uv.y.negate() ), c = texture( tx.cor, uvS ).depth( iB ), r = texture( tx.rel, uvS ).depth( iB ), X = positionWorld.xz, q = floor( p.baixo.add( .5 ) ), rua = step( abs( q.sub( 1 ) ), .1 ), mato = step( abs( q.sub( 3 ) ), .1 ), agua = step( abs( q.sub( 4 ) ), .1 );
	const ru = texture( tx.ruido, X.mul( .031 ) ), r2 = texture( tx.ruido, X.mul( .23 ).add( .37 ) ), longe = tx.leve ? c.rgb : texture( tx.cor, uvS.mul( .37 ).add( .21 ) ).depth( iB ).rgb, dist = positionWorld.sub( cameraPosition ).length();
	const base = mix( c.rgb, longe, smoothstep( 14, 60, dist ).mul( .5 ) ); let alb = base.mul( p.tinta.rgb.mul( 2 ) ).mul( mix( .80, 1.14, ru.r ) );
	// rua: trilho dos pneus, remendo de asfalto e terra vermelha juntando na sarjeta
	const d = abs( p.alt.x.sub( 8 ) ), me = p.alt.y, faixa = abs( d.sub( me.mul( .5 ) ) ).sub( .78 ), trilho = exp( faixa.mul( faixa ).mul( - 9 ) ).mul( rua ), remendo = smoothstep( .70, .72, ru.a ).mul( rua ), sarjeta = smoothstep( 1.7, .1, me.sub( d ).add( r2.r.sub( .5 ).mul( 1.6 ) ) ).mul( rua );
	alb = alb.mul( trilho.mul( .17 ).oneMinus() ).mul( remendo.mul( .34 ).oneMinus() ); const po = max( sarjeta.mul( .60 ), smoothstep( .56, .92, ru.r.mul( .6 ).add( r2.a.mul( .4 ) ) ).mul( mix( .40, .16, rua ) ).mul( mato.oneMinus() ) ); alb = mix( alb, TERRA.mul( r2.b.mul( .5 ).add( .75 ) ), po.mul( agua.oneMinus() ) );
	alb = mix( alb, alb.mul( vec3( 1.45, 1.05, .55 ) ), smoothstep( .45, .8, ru.a ).mul( mato ).mul( .55 ) );
	const N = p.n.normalize(), par = step( abs( N.y ), .5 ), f = FORCA.element( iB ), nr = r.xy.mul( 2 ).sub( 1 ).mul( f ).mul( agua.oneMinus() ); m.colorNode = alb; m.normalNode = comRelevo( N, p.uv.xy, nr.x, nr.y ).transformDirection( cameraViewMatrix );
	m.roughnessNode = mix( r.z.mul( trilho.mul( .16 ).oneMinus() ), .06, agua ).clamp( .06, 1 ); m.metalnessNode = float( 0 ); const ao = p.alt.z.mul( r.w ).mul( mix( 1, .8, par ) ); m.aoNode = ao; if ( ! refl ) { m.emissiveNode = postes( N, alb, ao ); return m; }

	// noite molhada: poças onde o ruído manda e na sarjeta; o golpe da música faz anel na água
	const M = C.molhado, liso = par.oneMinus().mul( mato.mul( .8 ).oneMinus() ), poca = smoothstep( .53, .66, ru.a.mul( .55 ).add( r2.r.mul( .45 ) ).add( sarjeta.mul( .16 ) ).sub( r2.b.mul( .06 ) ) ).mul( liso ).toVar(), umido = M.mul( poca.mul( .45 ).add( .55 ) ).mul( mix( .5, 1, liso ) ), cel = X.mul( .42 ), dc = fract( cel ).sub( .5 ), on = fract( C.batida ), rd = dc.length(), anel = sin( rd.sub( on.mul( .55 ) ).mul( 62 ) ).mul( exp( abs( rd.sub( on.mul( .55 ) ) ).mul( - 16 ) ) ).mul( exp( on.mul( - 2.4 ) ) ).mul( step( .55, hash( floor( cel.x ).add( floor( cel.y ).mul( 57 ) ).add( 900 ) ) ) ).mul( poca );
	const cor = alb.mul( mix( 1, .40, umido ) ), V = cameraPosition.sub( positionWorld ).normalize(), F = V.y.clamp( 0, 1 ).oneMinus().pow( 5 ).mul( .96 ).add( .04 ), nm = nr.mul( mix( 1, .05, poca.mul( M ) ) ).add( dc.div( rd.max( .01 ) ).mul( anel ).mul( .22 ).mul( M ) ); m.colorNode = cor; m.normalNode = comRelevo( N, p.uv.xy, nm.x, nm.y ).transformDirection( cameraViewMatrix ); m.roughnessNode = mix( r.z, mix( .40, .05, poca ), M.mul( liso ) ).clamp( .05, 1 );
	const uvR = refl.uvNode.add( nm.mul( mix( .030, .010, poca ) ) ).add( dc.mul( anel ).mul( .05 ) ), passo = mix( .017, .0040, poca ), nivel = mix( 3.2, 1.0, poca ); let soma = vec3( 0 ), peso = 0; for ( const i of tx.leve ? [ - 2, 0, 2 ] : [ - 3, - 2, - 1, 0, 1, 2, 3 ] ) { const g = Math.exp( - i * i / 5 ); soma = soma.add( refl.sample( uvR.add( vec2( 0, passo.mul( i ) ) ) ).level( nivel ).rgb.min( 12 ).mul( g ) ); peso += g; }
	m.emissiveNode = postes( N, cor, ao ).add( soma.div( peso ).mul( F ).mul( mix( .30, 1, poca ) ).mul( M ).mul( liso ) );
	return m;

}

/** chão de longe: um mapa pintado em cima do relevo, com a mesma poeira e a mesma luz de poste do chão de perto */
export function materialLonge( tx, luzes ) {

	const p = ponto(), m = new THREE.MeshStandardNodeMaterial(); m.positionNode = p.posicao; if ( luzes ) m.lightsNode = luzes; const ru = texture( tx.ruido, positionWorld.xz.mul( .031 ) ), N = p.n.normalize(), alb = mix( texture( tx.chao, p.uv.zw ).rgb.mul( mix( .82, 1.12, ru.r ) ), TERRA, smoothstep( .56, .92, ru.r.mul( .6 ).add( .2 ) ).mul( .22 ).add( .05 ) ).mul( C.molhado.mul( .45 ).oneMinus() );
	m.colorNode = alb; m.normalNode = N.transformDirection( cameraViewMatrix ); m.roughnessNode = mix( .92, .42, C.molhado ); m.metalnessNode = float( 0 ); m.emissiveNode = postes( N, alb, float( 1 ) ); return m;

}

export function materialPintura( tx, luzes ) {

	const p = ponto(), m = new THREE.MeshStandardNodeMaterial( { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: - 2, polygonOffsetUnits: - 2 } ); m.positionNode = p.posicao; if ( luzes ) m.lightsNode = luzes;
	const X = positionWorld.xz, ru = texture( tx.ruido, X.mul( .9 ) ), r2 = texture( tx.ruido, X.mul( .11 ) ), g = golpeEm( C.batida.sub( p.alt.w.mul( .35 ) ), 4 ), a = texture( tx.art, p.uv.zw ).depth( p.tipo.x.sub( 64 ).max( 0 ).add( .5 ).toInt() ), art = step( 63.5, p.tipo.x ), alb = mix( p.tinta.rgb, a.rgb.mul( p.tinta.rgb ), art );
	const gasto = smoothstep( .20, .46, ru.b.mul( .62 ).add( r2.r.mul( .55 ) ).sub( .08 ) ); m.colorNode = alb.mul( mix( .82, 1.05, ru.r ) ); m.opacityNode = gasto.mul( .94 ).mul( mix( 1, a.a, art ) ); m.roughnessNode = float( .62 ); m.metalnessNode = float( 0 );
	m.normalNode = p.n.normalize().transformDirection( cameraViewMatrix ); const neon = step( 4.5, p.tipo.y ).mul( step( p.tipo.y, 5.5 ) ); m.emissiveNode = alb.mul( g ).mul( neon ).mul( C.noite.mul( .9 ).add( .55 ) ).add( postes( p.n.normalize(), alb, float( 1 ) ) );
	return m;

}

// ---------- luz dos postes à noite: cada pedaço do chão sabe quais são os 4 postes mais perto ----------
const L = { leve: false, mapa: null, lista: null, sombra: null, x0: 0, z0: 0, passo: 8, n: 1, m: 1 };
export function preparaPostes( lista, limites, sombra, leve ) {

	const [ x0, z0, x1, z1 ] = limites, passo = 8, n = Math.ceil( ( x1 - x0 ) / passo ), m = Math.ceil( ( z1 - z0 ) / passo ), d = new Uint16Array( n * m * 4 ), vazio = lista.length; Object.assign( L, { x0, z0, passo, n, m, sombra, leve } );
	for ( let j = 0; j < m; j ++ ) for ( let i = 0; i < n; i ++ ) { const x = x0 + ( i + .5 ) * passo, z = z0 + ( j + .5 ) * passo, p = lista.map( ( q, k ) => [ Math.hypot( q[ 0 ] - x, q[ 2 ] - z ), k ] ).filter( q => q[ 0 ] < 34 ).sort( ( a, b ) => a[ 0 ] - b[ 0 ] ).slice( 0, 4 ); for ( let k = 0; k < 4; k ++ ) d[ ( j * n + i ) * 4 + k ] = THREE.DataUtils.toHalfFloat( p[ k ] ? p[ k ][ 1 ] : vazio ); }
	const t = new THREE.DataTexture( d, n, m, THREE.RGBAFormat, THREE.HalfFloatType ); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; L.mapa = t; L.lista = uniformArray( [ ...lista.map( q => new THREE.Vector4( ...q, 1 ) ), new THREE.Vector4( 0, - 900, 0, 0 ) ], 'vec4' );

}
export const POTENCIA = 88, COR_POSTE = [ 1, .64, .33 ], corPoste = vec3( ...COR_POSTE );
function postes( N, alb, ao ) {

	if ( ! L.mapa ) return vec3( 0 );
	return Fn( () => {

		const s = vec3( 0 ).toVar(); If( C.poste.greaterThan( .01 ), () => {

			const g = texture( L.mapa, positionWorld.xz.sub( vec2( L.x0, L.z0 ) ).div( vec2( L.n * L.passo, L.m * L.passo ) ) ).level( 0 ), E = float( 0 ).toVar(), sb = L.sombra ? float( L.sombra ).toVar() : float( 1 );
			for ( const k of L.leve ? [ 'x', 'y' ] : [ 'x', 'y', 'z', 'w' ] ) { const q = L.lista.element( g[ k ].add( .5 ).toInt() ), v = q.xyz.sub( positionWorld ), d2 = dot( v, v ).max( .5 ), d = d2.sqrt(), j = smoothstep( 26, 9, d ), cone = smoothstep( .05, .55, v.y.div( d ) ); E.addAssign( dot( N, v ).div( d ).add( .12 ).max( 0 ).div( d2 ).mul( j ).mul( cone ).mul( q.w ).mul( mix( 1, sb, step( q.xyz.sub( C.lampada ).length(), .1 ) ) ) ); }
			s.assign( corPoste.mul( alb ).mul( E ).mul( C.poste ).mul( POTENCIA ).mul( ao ) );

		} ); return s;

	} )();

}
