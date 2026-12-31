// Peças para montar a cidade: malha com todos os dados por ponto, quadro da fachada (u para a direita de quem
// olha, y para cima, d para fora da parede) e formas simples.
import { N, LUZ, JEITO, CAMADAS } from '../../src/cidade/camadas.js';
export { N, LUZ, JEITO };
export const lin = h => [ 1, 3, 5 ].map( i => parseInt( h.slice( i, i + 2 ), 16 ) / 255 ).map( c => c <= .04045 ? c / 12.92 : ( ( c + .055 ) / 1.055 ) ** 2.4 );
export const vezes = ( c, k ) => c.map( v => Math.min( 1, v * k ) );
export const mistura = ( a, b, t ) => a.map( ( v, i ) => v + ( b[ i ] - v ) * t );
export function sorteio( s ) { s = ( s * 2654435761 ) >>> 0 || 1; const f = ( a = 1, b ) => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; const r = s / 4294967296; return b === undefined ? r * a : a + ( b - a ) * r; }; f(); f(); f.um = l => l[ Math.floor( f() * l.length ) ]; f.sim = p => f() < p; return f; }

const TAM = CAMADAS.map( c => c.tam );
/** tira voltas inteiras da textura para a coordenada caber em 16 bits */
const volta = ( e, l ) => { if ( ( e.cam || 0 ) >= 64 ) return 0; let k = Infinity; for ( const v of l ) if ( v < k ) k = v; return Math.floor( k / TAM[ e.cam || 0 ] ) * TAM[ e.cam || 0 ]; };

export class Malha {
	constructor() { this.v = []; this.i = []; this.n = 0; }
	ponto( e, x, y, z, nx, ny, nz, u, v ) {
		const w = typeof e.peso === 'function' ? e.peso( x, y, z ) : e.peso || 0, c = e.cor || BRANCO, d = e.dir || CIMA;
		this.v.push( x, y, z, e.ao ?? 1, u, v, e.base === undefined ? 15 : y - e.base, e.topo === undefined ? 15 : e.topo - y, c[ 0 ], c[ 1 ], c[ 2 ], e.cam || 0, nx, ny, nz, e.luz || 0, d[ 0 ], d[ 1 ], d[ 2 ], w, e.jeito || 0, e.fase || 0, e.lustro || 0, e.metal || 0, e.baixo || 0 );
		return this.n ++;
	}
	quad( e, a, b, c, d, uv ) {
		let ax = b[ 0 ] - a[ 0 ], ay = b[ 1 ] - a[ 1 ], az = b[ 2 ] - a[ 2 ], bx = d[ 0 ] - a[ 0 ], by = d[ 1 ] - a[ 1 ], bz = d[ 2 ] - a[ 2 ];
		let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; let k = Math.hypot( nx, ny, nz );
		if ( k < 1e-9 ) { ax = c[ 0 ] - b[ 0 ]; ay = c[ 1 ] - b[ 1 ]; az = c[ 2 ] - b[ 2 ]; bx = d[ 0 ] - b[ 0 ]; by = d[ 1 ] - b[ 1 ]; bz = d[ 2 ] - b[ 2 ]; nx = ay * bz - az * by; ny = az * bx - ax * bz; nz = ax * by - ay * bx; k = Math.hypot( nx, ny, nz ); if ( k < 1e-9 ) return; }
		nx /= k; ny /= k; nz /= k; const s = this.n, U = volta( e, [ uv[ 0 ], uv[ 2 ], uv[ 4 ], uv[ 6 ] ] ), V = volta( e, [ uv[ 1 ], uv[ 3 ], uv[ 5 ], uv[ 7 ] ] ); if ( U || V ) uv = uv.map( ( v, i ) => v - ( i & 1 ? V : U ) );
		this.ponto( e, ...a, nx, ny, nz, uv[ 0 ], uv[ 1 ] ); this.ponto( e, ...b, nx, ny, nz, uv[ 2 ], uv[ 3 ] ); this.ponto( e, ...c, nx, ny, nz, uv[ 4 ], uv[ 5 ] ); this.ponto( e, ...d, nx, ny, nz, uv[ 6 ], uv[ 7 ] );
		this.i.push( s, s + 1, s + 2, s, s + 2, s + 3 );
	}
	tri( e, a, b, c, uv ) {
		const ax = b[ 0 ] - a[ 0 ], ay = b[ 1 ] - a[ 1 ], az = b[ 2 ] - a[ 2 ], bx = c[ 0 ] - a[ 0 ], by = c[ 1 ] - a[ 1 ], bz = c[ 2 ] - a[ 2 ]; let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const k = Math.hypot( nx, ny, nz ) || 1; nx /= k; ny /= k; nz /= k;
		const s = this.n, U = volta( e, [ uv[ 0 ], uv[ 2 ], uv[ 4 ] ] ), V = volta( e, [ uv[ 1 ], uv[ 3 ], uv[ 5 ] ] ); this.ponto( e, ...a, nx, ny, nz, uv[ 0 ] - U, uv[ 1 ] - V ); this.ponto( e, ...b, nx, ny, nz, uv[ 2 ] - U, uv[ 3 ] - V ); this.ponto( e, ...c, nx, ny, nz, uv[ 4 ] - U, uv[ 5 ] - V ); this.i.push( s, s + 1, s + 2 );
	}
	/** superfície lisa a partir de uma grade de pontos [linha][coluna] com normal suave */
	grade( e, P, du = 1, dv = 1, fecha = false ) {
		const L = P.length, C = P[ 0 ].length, s = this.n;
		for ( let j = 0; j < L; j ++ ) for ( let i = 0; i < C; i ++ ) {
			const p = P[ j ][ i ], a = P[ j ][ fecha ? ( i + 1 ) % ( C - 1 ) : Math.min( C - 1, i + 1 ) ], b = P[ j ][ fecha ? ( i - 1 + C - 1 ) % ( C - 1 ) : Math.max( 0, i - 1 ) ], c = P[ Math.min( L - 1, j + 1 ) ][ i ], d = P[ Math.max( 0, j - 1 ) ][ i ];
			let ux = a[ 0 ] - b[ 0 ], uy = a[ 1 ] - b[ 1 ], uz = a[ 2 ] - b[ 2 ], vx = c[ 0 ] - d[ 0 ], vy = c[ 1 ] - d[ 1 ], vz = c[ 2 ] - d[ 2 ]; if ( Math.hypot( ux, uy, uz ) < 1e-6 ) { const q = P[ Math.min( L - 1, j + 1 ) ], q2 = P[ Math.max( 0, j - 1 ) ], m = q[ i ] === undefined ? q2 : ( Math.hypot( q[ 0 ][ 0 ] - q[ C >> 1 ][ 0 ], q[ 0 ][ 2 ] - q[ C >> 1 ][ 2 ] ) > 1e-6 ? q : q2 ), a2 = m[ fecha ? ( i + 1 ) % ( C - 1 ) : Math.min( C - 1, i + 1 ) ], b2 = m[ fecha ? ( i - 1 + C - 1 ) % ( C - 1 ) : Math.max( 0, i - 1 ) ]; ux = a2[ 0 ] - b2[ 0 ]; uy = a2[ 1 ] - b2[ 1 ]; uz = a2[ 2 ] - b2[ 2 ]; }
			let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const k = Math.hypot( nx, ny, nz ) || 1;
			this.ponto( e, p[ 0 ], p[ 1 ], p[ 2 ], nx / k, ny / k, nz / k, i * du, j * dv );
		}
		for ( let j = 0; j < L - 1; j ++ ) for ( let i = 0; i < C - 1; i ++ ) { const a = s + j * C + i, b = a + 1, c = b + C, d = a + C; this.i.push( a, b, c, a, c, d ); }
	}
	get tris() { return this.i.length / 3; }
}

const cruz = ( a, b, c ) => { const x = b[ 0 ] - a[ 0 ], y = b[ 1 ] - a[ 1 ], z = b[ 2 ] - a[ 2 ], u = c[ 0 ] - a[ 0 ], v = c[ 1 ] - a[ 1 ], w = c[ 2 ] - a[ 2 ]; return [ y * w - z * v, z * u - x * w, x * v - y * u ]; }, longo = l => Math.max( ...l.map( ( p, i ) => { const q = l[ ( i + 1 ) % l.length ]; return Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ], p[ 2 ] - q[ 2 ] ); } ) );
/** vulto de longe: a mesma construção, mas só fica o que tem tamanho para aparecer (nada fino, nada virado para o chão) */
export class MalhaMagra extends Malha {
	constructor( menor = .6, fino = .34 ) { super(); this.magra = true; this.menor = menor; this.fino = fino; }
	serve( e, l ) { let s = 0, y = 0; for ( let i = 2; i < l.length; i ++ ) { const c = cruz( l[ 0 ], l[ i - 1 ], l[ i ] ), k = Math.hypot( ...c ) / 2; s += k; y += c[ 1 ] / 2; } return s >= this.menor && y > - s * .5 && ( e.fica || s / longo( l ) >= this.fino ); }
	quad( e, a, b, c, d, uv ) { if ( this.serve( e, [ a, b, c, d ] ) ) super.quad( e, a, b, c, d, uv ); }
	tri( e, a, b, c, uv ) { if ( this.serve( e, [ a, b, c ] ) ) super.tri( e, a, b, c, uv ); }
	grade( e, P, du = 1, dv = 1, fecha = false ) { const mn = [ 1e9, 1e9, 1e9 ], mx = [ - 1e9, - 1e9, - 1e9 ]; for ( const l of P ) for ( const p of l ) for ( let k = 0; k < 3; k ++ ) { mn[ k ] = Math.min( mn[ k ], p[ k ] ); mx[ k ] = Math.max( mx[ k ], p[ k ] ); } const t = mx.map( ( v, k ) => v - mn[ k ] ).sort( ( a, b ) => b - a ); if ( t[ 1 ] < .9 ) return; const corta = ( l, n ) => l.length <= n ? l : Array.from( { length: n }, ( _, i ) => l[ Math.round( i * ( l.length - 1 ) / ( n - 1 ) ) ] ); super.grade( e, corta( P, 4 ).map( l => corta( l, 7 ) ), du, dv, fecha ); }
}
const BRANCO = [ 1, 1, 1 ], CIMA = [ 0, 1, 0 ];

export class Quadro {
	constructor( x, y, z, fx, fz, du = 0 ) { this.x = x; this.y = y; this.z = z; this.fx = fx; this.fz = fz; this.rx = fz; this.rz = - fx; this.du = du; }
	p( u, y, d = 0 ) { return [ this.x + this.rx * u + this.fx * d, this.y + y, this.z + this.rz * u + this.fz * d ]; }
	/** outro quadro com a origem em (u,y,d) e virado: 0 frente, 1 lado direito, 2 fundo, 3 lado esquerdo */
	vira( u, y, d, q = 0 ) { const [ x, yy, z ] = this.p( u, y, d ), f = [ [ this.fx, this.fz ], [ this.rx, this.rz ], [ - this.fx, - this.fz ], [ - this.rx, - this.rz ] ][ q ]; return new Quadro( x, yy, z, f[ 0 ], f[ 1 ], this.du + q * 3.7 ); }
	gira( u, y, d, a ) { const [ x, yy, z ] = this.p( u, y, d ), c = Math.cos( a ), s = Math.sin( a ); return new Quadro( x, yy, z, this.fx * c + this.rx * s, this.fz * c + this.rz * s, this.du ); }
	get rumo() { return Math.atan2( this.fx, this.fz ); }
}

/** painel virado para a rua */
export function painel( M, e, q, u0, u1, y0, y1, d = 0, uv ) { M.quad( e, q.p( u0, y0, d ), q.p( u1, y0, d ), q.p( u1, y1, d ), q.p( u0, y1, d ), uv || [ u0 + q.du, y0, u1 + q.du, y0, u1 + q.du, y1, u0 + q.du, y1 ] ); }
/** painel com um desenho da folha de arte */
export function arte( M, e, q, u0, u1, y0, y1, d, a, corte ) { let [ p, x, y, w, h ] = a; if ( corte ) { x += w * corte[ 0 ]; y += h * corte[ 1 ]; w *= corte[ 2 ]; h *= corte[ 3 ]; } const g = 1.5, T = 2048; painel( M, { ...e, cam: 64 + p }, q, u0, u1, y0, y1, d, [ ( x + g ) / T, ( y + h - g ) / T, ( x + w - g ) / T, ( y + h - g ) / T, ( x + w - g ) / T, ( y + g ) / T, ( x + g ) / T, ( y + g ) / T ] ); }
/** caixa; faces: f frente, t trás, d direita, e esquerda, c cima, b baixo */
export function caixa( M, e, q, u0, u1, y0, y1, d0, d1, faces = 'fdec' ) {
	const p = ( u, y, d ) => q.p( u, y, d ), k = q.du;
	if ( faces.includes( 'f' ) ) M.quad( e, p( u0, y0, d1 ), p( u1, y0, d1 ), p( u1, y1, d1 ), p( u0, y1, d1 ), [ u0 + k, y0, u1 + k, y0, u1 + k, y1, u0 + k, y1 ] );
	if ( faces.includes( 't' ) ) M.quad( e, p( u1, y0, d0 ), p( u0, y0, d0 ), p( u0, y1, d0 ), p( u1, y1, d0 ), [ u1 + k, y0, u0 + k, y0, u0 + k, y1, u1 + k, y1 ] );
	if ( faces.includes( 'd' ) ) M.quad( e, p( u1, y0, d1 ), p( u1, y0, d0 ), p( u1, y1, d0 ), p( u1, y1, d1 ), [ - d1 + k, y0, - d0 + k, y0, - d0 + k, y1, - d1 + k, y1 ] );
	if ( faces.includes( 'e' ) ) M.quad( e, p( u0, y0, d0 ), p( u0, y0, d1 ), p( u0, y1, d1 ), p( u0, y1, d0 ), [ d0 + k, y0, d1 + k, y0, d1 + k, y1, d0 + k, y1 ] );
	if ( faces.includes( 'c' ) ) M.quad( e, p( u0, y1, d1 ), p( u1, y1, d1 ), p( u1, y1, d0 ), p( u0, y1, d0 ), [ u0 + k, - d1, u1 + k, - d1, u1 + k, - d0, u0 + k, - d0 ] );
	if ( faces.includes( 'b' ) ) M.quad( e, p( u0, y0, d0 ), p( u1, y0, d0 ), p( u1, y0, d1 ), p( u0, y0, d1 ), [ u0 + k, d0, u1 + k, d0, u1 + k, d1, u0 + k, d1 ] );
}
/** parede com furos: cada furo { u0, u1, y0, y1 }; devolve nada, só desenha o reboco em volta e a grossura do vão */
export function parede( M, e, q, u0, u1, y0, y1, furos = [], d = 0, fundo = .14, eVao ) {
	const xs = [ ...new Set( [ u0, u1, ...furos.flatMap( f => [ f.u0, f.u1 ] ) ].map( v => Math.min( u1, Math.max( u0, v ) ).toFixed( 3 ) ) ) ].map( Number ).sort( ( a, b ) => a - b ), g = .0008;
	let ant = null;
	const solta = () => { if ( ant ) for ( const [ a, b ] of ant.v ) painel( M, e, q, ant.a - g, ant.b + g, a, b, d ); ant = null; };
	for ( let i = 0; i < xs.length - 1; i ++ ) {
		const a = xs[ i ], b = xs[ i + 1 ], m = ( a + b ) / 2; if ( b - a < .002 ) continue; let v = [ [ y0, y1 ] ];
		for ( const f of furos ) if ( m > f.u0 && m < f.u1 ) v = v.flatMap( ( [ s, t ] ) => { const r = []; if ( f.y0 > s + .002 ) r.push( [ s, Math.min( t, f.y0 ) ] ); if ( f.y1 < t - .002 ) r.push( [ Math.max( s, f.y1 ), t ] ); return f.y1 <= s || f.y0 >= t ? [ [ s, t ] ] : r; } );
		if ( ant && ant.v.length === v.length && ant.v.every( ( k, j ) => k[ 0 ] === v[ j ][ 0 ] && k[ 1 ] === v[ j ][ 1 ] ) ) ant.b = b; else { solta(); ant = { a, b, v }; }
	}
	solta(); const x = { ...( eVao || e ), topo: undefined };
	if ( fundo ) for ( const f of furos ) {
		const p = q.p.bind( q ), h = f.y1 - f.y0, w = f.u1 - f.u0;
		M.quad( { ...x, ao: .8 }, p( f.u0, f.y0, d ), p( f.u0, f.y0, d - fundo ), p( f.u0, f.y1, d - fundo ), p( f.u0, f.y1, d ), [ 0, f.y0, fundo, f.y0, fundo, f.y1, 0, f.y1 ] );
		M.quad( { ...x, ao: .8 }, p( f.u1, f.y0, d - fundo ), p( f.u1, f.y0, d ), p( f.u1, f.y1, d ), p( f.u1, f.y1, d - fundo ), [ 0, f.y0, fundo, f.y0, fundo, f.y1, 0, f.y1 ] );
		M.quad( { ...x, ao: .6 }, p( f.u0, f.y1, d ), p( f.u0, f.y1, d - fundo ), p( f.u1, f.y1, d - fundo ), p( f.u1, f.y1, d ), [ 0, 0, 0, fundo, w, fundo, w, 0 ] );
		if ( f.y0 > .02 ) M.quad( x, p( f.u0, f.y0, d - fundo ), p( f.u0, f.y0, d ), p( f.u1, f.y0, d ), p( f.u1, f.y0, d - fundo ), [ 0, 0, 0, fundo, w, fundo, w, 0 ] );
	}
}
/** tubo por uma lista de pontos */
export function tubo( M, e, P, r, n = 6, tampa = true ) {
	const R = typeof r === 'function' ? r : () => r, L = P.length, G = []; if ( M.magra && Math.max( ...P.map( ( _, i ) => R( i / ( L - 1 || 1 ), i ) ) ) < .14 ) return; let c = 0; const cs = P.map( ( p, i ) => i ? ( c += Math.hypot( p[ 0 ] - P[ i - 1 ][ 0 ], p[ 1 ] - P[ i - 1 ][ 1 ], p[ 2 ] - P[ i - 1 ][ 2 ] ) ) : 0 ); let rf = null;
	for ( let i = 0; i < L; i ++ ) {
		const a = P[ Math.max( 0, i - 1 ) ], b = P[ Math.min( L - 1, i + 1 ) ]; let t = [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ]; const k = Math.hypot( ...t ) || 1; t = t.map( v => v / k );
		let u = rf || ( Math.abs( t[ 1 ] ) > .9 ? [ 1, 0, 0 ] : [ 0, 1, 0 ] ); const s = u[ 0 ] * t[ 0 ] + u[ 1 ] * t[ 1 ] + u[ 2 ] * t[ 2 ]; u = u.map( ( v, j ) => v - t[ j ] * s ); const m = Math.hypot( ...u ) || 1; u = u.map( v => v / m ); rf = u;
		const w = [ t[ 1 ] * u[ 2 ] - t[ 2 ] * u[ 1 ], t[ 2 ] * u[ 0 ] - t[ 0 ] * u[ 2 ], t[ 0 ] * u[ 1 ] - t[ 1 ] * u[ 0 ] ], ra = R( cs[ i ] / ( c || 1 ), i ), l = [];
		for ( let j = 0; j <= n; j ++ ) { const g = j / n * 6.28318, x = Math.cos( g ) * ra, y = Math.sin( g ) * ra; l.push( [ P[ i ][ 0 ] + u[ 0 ] * x + w[ 0 ] * y, P[ i ][ 1 ] + u[ 1 ] * x + w[ 1 ] * y, P[ i ][ 2 ] + u[ 2 ] * x + w[ 2 ] * y ] ); }
		G.push( l );
	}
	const s = M.n, ini = M.v.length; M.grade( e, G, R( 0, 0 ) * 6.28 / n, 1, true ); if ( M.magra ) return; for ( let i = 0; i < L; i ++ ) for ( let j = 0; j <= n; j ++ ) M.v[ ini + ( i * ( n + 1 ) + j ) * CAMPOS + 5 ] = cs[ i ];
	if ( tampa ) for ( const [ i, inv ] of [ [ L - 1, 0 ], [ 0, 1 ] ] ) for ( let j = 1; j < n - 1; j ++ ) { const a = G[ i ][ 0 ], b = G[ i ][ j ], d = G[ i ][ j + 1 ]; inv ? M.tri( e, a, d, b, [ 0, 0, .1, 0, .1, .1 ] ) : M.tri( e, a, b, d, [ 0, 0, .1, 0, .1, .1 ] ); }
}
export const CAMPOS = 25;
/** corpo de revolução em volta da vertical: perfil [ [ raio, altura ] … ] de baixo para cima */
export function torno( M, e, q, u, y, d, perfil, n = 12 ) { if ( M.magra ) { if ( Math.max( ...perfil.map( p => p[ 0 ] ) ) < .5 ) return; n = Math.min( n, 6 ); } const o = q.p( u, y, d ), G = perfil.map( ( [ r, h ] ) => Array.from( { length: n + 1 }, ( _, j ) => { const a = - j / n * 6.28318; return [ o[ 0 ] + Math.cos( a ) * r, o[ 1 ] + h, o[ 2 ] + Math.sin( a ) * r ]; } ) ); M.grade( e, G.map( l => l.slice() ), perfil[ 0 ][ 0 ] * 6.28 / n || .1, .3, true ); }
