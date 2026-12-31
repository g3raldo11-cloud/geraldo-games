// O alfabeto de formas: cada personagem tem a sua. Cada função devolve a distância até a borda (negativa = dentro),
// num quadro de −1 a 1. A mesma forma serve para o estouro no ar, para a onda no chão e para a área.
import { float, vec2, vec3, uint, atan, abs, max, min, length, dot, sin, cos, fract, floor, hash, mix, select, smoothstep, sign, sqrt, mx_noise_float, fwidth } from 'three/tsl';
import { VOLTA } from './comum.js';

const PI = Math.PI;
/** Preenche a forma com borda lisa em qualquer distância */
export const cobre = d => { const f = fwidth( d ).max( .0015 ); return smoothstep( f, f.negate(), d ); };
/** Contorno de largura l */
export const contorno = ( d, l ) => cobre( abs( d ).sub( l ) );
export const gira = ( p, a ) => { const c = cos( a ), s = sin( a ); return vec2( p.x.mul( c ).sub( p.y.mul( s ) ), p.x.mul( s ).add( p.y.mul( c ) ) ); };
export const caixa = ( p, x, y, r = 0 ) => { const q = abs( p ).sub( vec2( x, y ) ).add( r ); return length( max( q, 0 ) ).add( min( max( q.x, q.y ), 0 ) ).sub( r ); };
const sorteio = ( n, s, k = 0 ) => hash( n.add( 64 ).add( s.mul( 977 ) ).add( k ).toUint() );

/** Estrela de n pontas; `var_` sorteia o tamanho de cada ponta */
export const estrela = ( p, n, a, b, s = float( 0 ), var_ = 0 ) => {

	const g = atan( p.x, p.y ).div( VOLTA ).add( 1 ).mul( n ), i = floor( g ).mod( n ), f = abs( fract( g ).sub( .5 ) ).mul( VOLTA / n ), r = length( p ), A = var_ ? float( a ).mul( sorteio( i, s ).mul( var_ ).add( 1 - var_ ) ) : float( a );
	const q = vec2( cos( f ), sin( f ) ).mul( r ), V = vec2( Math.cos( PI / n ), Math.sin( PI / n ) ).mul( b ), e = V.sub( vec2( A, 0 ) ), w = q.sub( vec2( A, 0 ) );
	return w.x.mul( e.y ).sub( w.y.mul( e.x ) ).div( length( e ) );

};
const octogono = ( p, r = .92 ) => { const q = abs( p ); return max( max( q.x, q.y ), q.x.add( q.y ).mul( Math.SQRT1_2 ) ).sub( r ); };
const losango = ( p, r = 1 ) => { const q = abs( p ); return q.x.mul( 1.22 ).add( q.y ).sub( r ).mul( .66 ); };
const coracao = p => {

	const q = vec2( abs( p.x ), p.y.add( .92 ) ).mul( .60 ), d1 = length( q.sub( vec2( .25, .75 ) ) ).sub( .3535 ), m = max( q.x.add( q.y ), 0 ).mul( .5 ), l = min( length( q.sub( vec2( 0, 1 ) ) ), length( q.sub( vec2( m, m ) ) ) ).mul( sign( q.x.sub( q.y ) ) );
	return select( q.x.add( q.y ).greaterThan( 1 ), d1, l ).div( .60 );

};

export const FORMA = {

	// STEF: placa de pare, com a tarja do meio vazada
	octogono: p => octogono( p ),
	// GERALDO: pedra lapidada
	losango: p => losango( p ),
	// RIP DUCK: um quadro de filme, com os furinhos
	quadro: p => { const c = caixa( p, .96, .76, .06 ), f = caixa( vec2( fract( p.x.mul( 3.5 ).add( .5 ) ).sub( .5 ).div( 3.5 ), abs( p.y ).sub( .64 ) ), .07, .05, .02 ); return max( c, f.negate() ); },
	// NEXUS: barras de som em volta de um alto-falante
	barras: ( p, s ) => { const n = 22, g = atan( p.x, p.y ).div( VOLTA ).add( 1 ).mul( n ), i = floor( g ).mod( n ), r = length( p ), l = abs( fract( g ).sub( .5 ) ).mul( VOLTA / n ).mul( r ), alt = sorteio( i, s ).mul( .46 ).add( .52 ); return min( r.sub( .40 ), max( max( l.sub( .080 ), r.sub( alt ) ), float( .44 ).sub( r ) ) ); },
	// DOLLZITA: coração de videogame antigo, feito de quadradinhos
	pixel: p => { const n = 5.5, c = floor( p.mul( n ).add( .5 ) ).div( n ), d = coracao( c.mul( vec2( 1.02, 1 ) ).sub( vec2( 0, .04 ) ) ), q = abs( fract( p.mul( n ).add( .5 ) ).sub( .5 ) ), b = max( q.x, q.y ).sub( .5 ).div( n ); return select( d.lessThan( .02 ), b.min( - .004 ), b.negate().add( .004 ) ); },
	// SOUZA: balão de grito
	balao: ( p, s ) => { const n = 13, g = atan( p.x, p.y ).div( VOLTA ).add( 1 ).mul( n ), i = floor( g ).mod( n ), f = abs( fract( g ).sub( .5 ) ).mul( 2 ), R = mix( .60, sorteio( i, s ).mul( .34 ).add( .66 ), f.oneMinus().pow( 2.4 ) ); return length( p.mul( vec2( .94, 1.08 ) ) ).sub( R ).mul( .75 ); },
	// JOSEPH: engrenagem
	engrenagem: p => { const g = atan( p.x, p.y ), r = length( p ), dente = smoothstep( - .28, .28, cos( g.mul( 12 ) ) ).mul( .17 ); return max( r.sub( dente.add( .79 ) ), float( .26 ).sub( r ) ); },
	// NEEX: pneu
	pneu: p => { const g = atan( p.x, p.y ), r = length( p ), s = smoothstep( - .1, .1, cos( g.mul( 26 ).add( r.mul( 14 ) ) ) ).mul( .055 ); return max( r.sub( s.add( .90 ) ), float( .50 ).sub( r ) ); },
	// CAVALO: ferradura, com os furos dos cravos
	ferradura: p => { const r = length( p.mul( vec2( 1.06, .96 ) ) ), aro = abs( r.sub( .70 ) ).sub( .22 ), g = abs( atan( p.x, p.y ) ), corta = min( p.y.add( .56 ), float( .40 ).sub( abs( p.x ) ) ).toVar(), abre = max( p.y.add( .50 ), abs( p.x ).sub( .46 ) ), furo = length( vec2( r.sub( .70 ), abs( g.sub( 1.25 ) ).sub( .42 ).mul( .7 ) ) ).sub( .065 ); return max( max( aro, max( abs( p.x ).sub( .46 ), p.y.add( .30 ) ).negate() ), furo.negate() ); },
	coracao: p => coracao( p.mul( 1.02 ) ),
	// OMNI MARK: anéis do som quebrando
	cone: p => { const r = length( p ); return min( abs( r.sub( .90 ) ).sub( .065 ), min( abs( r.sub( .64 ) ).sub( .045 ), r.sub( .40 ) ) ); },
	// B3NNY: soquinho de poeira, todo torto
	fofo: ( p, s ) => { const n = 7, g = atan( p.x, p.y ).div( VOLTA ).add( 1 ).mul( n ).add( s.mul( 3 ) ), i = floor( g ).mod( n ), f = fract( g ).sub( .5 ), R = sorteio( i, s ).mul( .20 ).add( .62 ).add( f.mul( f ).negate().add( .25 ).sqrt().mul( .42 ) ); return length( p ).sub( R ).mul( .8 ); },
	// BENNET: rocha rachada
	lava: ( p, s ) => { const n = 9, g = atan( p.x, p.y ).div( VOLTA ).add( 1 ).mul( n ).add( mx_noise_float( p.mul( 3 ).add( s.mul( 9 ) ) ).mul( .55 ) ), i = floor( g ).mod( n ), f = abs( fract( g ).sub( .5 ) ), r = length( p ), alt = sorteio( i, s ).mul( .42 ).add( .56 ); return max( r.sub( alt ), float( .055 ).sub( f.mul( r ).mul( .55 ) ).mul( select( r.greaterThan( .28 ), 1, - 1 ) ) ).min( r.sub( .24 ) ); },
	// ponta de seta, para golpes com rumo
	seta: p => max( abs( p.y.add( abs( p.x ).mul( .9 ) ).sub( .25 ) ).sub( .24 ), abs( p.x ).sub( .9 ) ).mul( .74 ),
	aro: p => length( p ).sub( .95 ),
	estrela: ( p, s ) => estrela( p, 12, 1, .52, s, .45 )

};
