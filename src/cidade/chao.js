// Contas de chão, parede e tiro: relevo, calçadas, telhados e tudo que segura o jogador.
import * as THREE from 'three/webgpu';

const CEL = 8, dentro = ( g, x, z ) => { let d = false; for ( let i = 0, j = g.length - 1; i < g.length; j = i ++ ) { const a = g[ i ], b = g[ j ]; if ( ( a[ 1 ] > z ) !== ( b[ 1 ] > z ) && x < ( b[ 0 ] - a[ 0 ] ) * ( z - a[ 1 ] ) / ( b[ 1 ] - a[ 1 ] ) + a[ 0 ] ) d = ! d; } return d; };
const caixaDe = g => { const c = [ 1e9, 1e9, - 1e9, - 1e9 ]; for ( const [ x, z ] of g ) { if ( x < c[ 0 ] ) c[ 0 ] = x; if ( z < c[ 1 ] ) c[ 1 ] = z; if ( x > c[ 2 ] ) c[ 2 ] = x; if ( z > c[ 3 ] ) c[ 3 ] = z; } return c; };

export class Chao {

	/** solidos: 10 números por caixa (x, z, eixo x, eixo z, meia largura, meio fundo, pé, topo, telhado, quanto o telhado sobe); circulos: [x, z, raio, pé, topo] */
	constructor( { relevo, quadras, limites, solidos, circulos } ) {

		this.R = relevo; this.S = solidos; this.nS = solidos.length / 10; this.C = circulos; this.lim = limites; this.G = new Map(); this.Q = new Map(); this.quadras = quadras.map( q => ( { ...q, c: caixaDe( q.g ), canteiros: ( q.canteiros || [] ).map( g => ( { g, c: caixaDe( g ) } ) ) } ) );
		const poe = ( m, c, v ) => { for ( let j = Math.floor( c[ 1 ] / CEL ); j <= Math.floor( c[ 3 ] / CEL ); j ++ ) for ( let i = Math.floor( c[ 0 ] / CEL ); i <= Math.floor( c[ 2 ] / CEL ); i ++ ) { const k = i * 4096 + j; let l = m.get( k ); if ( ! l ) m.set( k, l = [] ); l.push( v ); } };
		for ( let i = 0; i < this.nS; i ++ ) { const [ x, z, rx, rz, w, d ] = solidos.subarray( i * 10, i * 10 + 6 ), a = Math.abs( rx * w ) + Math.abs( rz * d ), b = Math.abs( rz * w ) + Math.abs( rx * d ); poe( this.G, [ x - a, z - b, x + a, z + b ], i ); }
		circulos.forEach( ( c, i ) => poe( this.G, [ c[ 0 ] - c[ 2 ], c[ 1 ] - c[ 2 ], c[ 0 ] + c[ 2 ], c[ 1 ] + c[ 2 ] ], - 1 - i ) ); this.quadras.forEach( ( q, i ) => poe( this.Q, q.c, i ) ); this.moveis = new Set(); // caixas que somem quando quebram

	}

	/** altura do terreno, sem calçada */
	terreno( x, z ) { const r = this.R, a = Math.min( Math.max( ( x - r.x0 ) / r.passo, 0 ), r.n - 1.001 ), b = Math.min( Math.max( ( z - r.z0 ) / r.passo, 0 ), r.m - 1.001 ), i = Math.floor( a ), j = Math.floor( b ), u = a - i, v = b - j, o = j * r.n + i, h = r.h; return ( ( h[ o ] * ( 1 - u ) + h[ o + 1 ] * u ) * ( 1 - v ) + ( h[ o + r.n ] * ( 1 - u ) + h[ o + r.n + 1 ] * u ) * v ) / 100; }

	/** altura do piso: rua, calçada, canteiro ou fundo do canal */
	piso( x, z ) {

		const l = this.Q.get( Math.floor( x / CEL ) * 4096 + Math.floor( z / CEL ) ); let y = 0; if ( l ) for ( const i of l ) { const q = this.quadras[ i ]; if ( x < q.c[ 0 ] || x > q.c[ 2 ] || z < q.c[ 1 ] || z > q.c[ 3 ] || ! dentro( q.g, x, z ) ) continue; y = q.y ?? .15; for ( const c of q.canteiros ) if ( x >= c.c[ 0 ] && x <= c.c[ 2 ] && z >= c.c[ 1 ] && z <= c.c[ 3 ] && dentro( c.g, x, z ) ) y = c.y ?? .33; if ( q.aguas ) for ( const g of q.aguas ) if ( dentro( g, x, z ) ) y = - 2.2; break; }
		return this.terreno( x, z ) + y;

	}

	/** topo da caixa i em cima do ponto, ou null se o ponto está fora dela */
	topo( i, x, z, folga = 0 ) { const S = this.S, o = i * 10, dx = x - S[ o ], dz = z - S[ o + 1 ], u = dx * S[ o + 2 ] + dz * S[ o + 3 ], d = - dx * S[ o + 3 ] + dz * S[ o + 2 ], w = S[ o + 4 ], h = S[ o + 5 ]; if ( Math.abs( u ) > w + folga || Math.abs( d ) > h + folga ) return null; const t = S[ o + 8 ]; return S[ o + 7 ] + ( t === 1 ? S[ o + 9 ] * Math.max( 0, 1 - Math.abs( d ) / h ) : t === 2 ? S[ o + 9 ] * Math.max( 0, 1 - Math.abs( u ) / w ) : 0 ); }

	vale( i ) { return ! this.moveis.has( i ); }

	chao( x, z, y = - Infinity ) {

		let h = this.piso( x, z ); if ( y === - Infinity || y < h + .05 ) return h; const l = this.G.get( Math.floor( x / CEL ) * 4096 + Math.floor( z / CEL ) ); if ( l ) for ( const i of l ) if ( i >= 0 && this.vale( i ) ) { const t = this.topo( i, x, z ); if ( t !== null && t > h && t <= y + .45 ) h = t; } return h;

	}

	empurra( pos, raio = .35, altura = 1.8 ) {

		let tocou = false; const L = this.lim, S = this.S; for ( let volta = 0; volta < 3; volta ++ ) {

			let mexeu = false; const vistos = new Set(); for ( let j = Math.floor( ( pos.z - raio ) / CEL ); j <= Math.floor( ( pos.z + raio ) / CEL ); j ++ ) for ( let i = Math.floor( ( pos.x - raio ) / CEL ); i <= Math.floor( ( pos.x + raio ) / CEL ); i ++ ) for ( const k of this.G.get( i * 4096 + j ) || [] ) {

				if ( vistos.has( k ) ) continue; vistos.add( k ); if ( k < 0 ) { const c = this.C[ - 1 - k ]; if ( ! this.vale( k ) || pos.y > c[ 4 ] - .3 || pos.y + altura < c[ 3 ] ) continue; const dx = pos.x - c[ 0 ], dz = pos.z - c[ 1 ], d = Math.hypot( dx, dz ), r = raio + c[ 2 ]; if ( d < r ) { const e = d || 1; pos.x = c[ 0 ] + ( d ? dx / e : 1 ) * r; pos.z = c[ 1 ] + dz / e * r; mexeu = true; } continue; }
				if ( ! this.vale( k ) ) continue; const o = k * 10, dx = pos.x - S[ o ], dz = pos.z - S[ o + 1 ], rx = S[ o + 2 ], rz = S[ o + 3 ], u = dx * rx + dz * rz, d = - dx * rz + dz * rx, w = S[ o + 4 ], h = S[ o + 5 ]; if ( Math.abs( u ) > w + raio || Math.abs( d ) > h + raio || pos.y + altura < S[ o + 6 ] ) continue;
				const t = this.topo( k, Math.abs( u ) <= w && Math.abs( d ) <= h ? pos.x : S[ o ], Math.abs( u ) <= w && Math.abs( d ) <= h ? pos.z : S[ o + 1 ] ) ?? S[ o + 7 ]; if ( pos.y > Math.min( t, S[ o + 7 ] + S[ o + 9 ] ) - .3 || ( S[ o + 8 ] && pos.y > S[ o + 7 ] - .3 ) ) continue; // está em cima
				const cu = Math.max( - w, Math.min( w, u ) ), cd = Math.max( - h, Math.min( h, d ) ); let nu, nd, f; if ( cu === u && cd === d ) { const a = w - Math.abs( u ), b = h - Math.abs( d ); if ( a < b ) { nu = Math.sign( u ) || 1; nd = 0; f = a + raio; } else { nu = 0; nd = Math.sign( d ) || 1; f = b + raio; } } else { nu = u - cu; nd = d - cd; const e = Math.hypot( nu, nd ); if ( e >= raio ) continue; f = raio - e; nu /= e; nd /= e; }
				f += .001; pos.x += ( nu * rx - nd * rz ) * f; pos.z += ( nu * rz + nd * rx ) * f; mexeu = true;

			}
			if ( ! mexeu ) break; tocou = true;

		}
		const x = Math.max( L[ 0 ] + 6, Math.min( L[ 2 ] - 6, pos.x ) ), z = Math.max( L[ 1 ] + 6, Math.min( L[ 3 ] - 6, pos.z ) ); if ( x !== pos.x || z !== pos.z ) { pos.x = x; pos.z = z; tocou = true; } return tocou;

	}

	raio( origem, dir, dist = 100 ) {

		const S = this.S, D = new THREE.Vector3().copy( dir ).normalize(), n = new THREE.Vector3( 0, 1, 0 ); let t = dist, achou = false; const vistos = new Set(), testa = k => {

			if ( vistos.has( k ) ) return; vistos.add( k ); if ( ! this.vale( k ) ) return;
			if ( k < 0 ) { const c = this.C[ - 1 - k ], dx = origem.x - c[ 0 ], dz = origem.z - c[ 1 ], a = D.x * D.x + D.z * D.z, b = dx * D.x + dz * D.z, e = dx * dx + dz * dz - c[ 2 ] * c[ 2 ], q = b * b - a * e; if ( a < 1e-9 || q < 0 ) return; const s = ( - b - Math.sqrt( q ) ) / a, y = origem.y + D.y * s; if ( s > 0 && s < t && y > c[ 3 ] && y < c[ 4 ] ) { t = s; achou = true; n.set( dx + D.x * s, 0, dz + D.z * s ).normalize(); } return; }
			const o = k * 10, rx = S[ o + 2 ], rz = S[ o + 3 ], dx = origem.x - S[ o ], dz = origem.z - S[ o + 1 ], O3 = [ dx * rx + dz * rz, origem.y, - dx * rz + dz * rx ], V = [ D.x * rx + D.z * rz, D.y, - D.x * rz + D.z * rx ], A = [ - S[ o + 4 ], S[ o + 6 ], - S[ o + 5 ] ], B = [ S[ o + 4 ], S[ o + 7 ], S[ o + 5 ] ]; let a = 0, b = t, eixo = - 1, sinal = 0;
			for ( let i = 0; i < 3; i ++ ) { if ( Math.abs( V[ i ] ) < 1e-9 ) { if ( O3[ i ] < A[ i ] || O3[ i ] > B[ i ] ) return; continue; } let p = ( A[ i ] - O3[ i ] ) / V[ i ], q = ( B[ i ] - O3[ i ] ) / V[ i ], s = - 1; if ( p > q ) { [ p, q ] = [ q, p ]; s = 1; } if ( p > a ) { a = p; eixo = i; sinal = s; } if ( q < b ) b = q; if ( a > b ) return; }
			if ( eixo < 0 || a >= t ) return; t = a; achou = true; eixo === 1 ? n.set( 0, sinal, 0 ) : eixo === 0 ? n.set( rx * sinal, 0, rz * sinal ) : n.set( - rz * sinal, 0, rx * sinal );

		};
		// anda de quadrado em quadrado; no caminho confere também o terreno
		let x = Math.floor( origem.x / CEL ), z = Math.floor( origem.z / CEL ); const px = Math.sign( D.x ), pz = Math.sign( D.z ), ex = D.x ? Math.abs( CEL / D.x ) : Infinity, ez = D.z ? Math.abs( CEL / D.z ) : Infinity; let tx = D.x ? ( ( x + ( px > 0 ) ) * CEL - origem.x ) / D.x : Infinity, tz = D.z ? ( ( z + ( pz > 0 ) ) * CEL - origem.z ) / D.z : Infinity, s = 0;
		for ( let i = 0; i < 400 && s < t; i ++ ) { for ( const k of this.G.get( x * 4096 + z ) || [] ) testa( k ); if ( tx < tz ) { x += px; s = tx; tx += ex; } else { z += pz; s = tz; tz += ez; } }
		let a = 0; const f = s => origem.y + D.y * s - this.piso( origem.x + D.x * s, origem.z + D.z * s ); if ( f( 0 ) > 0 && ( D.y < .15 || t < dist ) ) for ( let q = Math.min( .5, t ); ; q = Math.min( q + Math.max( .5, q * .06 ), t ) ) { if ( f( q ) < 0 ) { let b = q; for ( let i = 0; i < 9; i ++ ) { const m = ( a + b ) / 2; f( m ) < 0 ? b = m : a = m; } t = b; achou = true; const X = origem.x + D.x * t, Z = origem.z + D.z * t; n.set( this.terreno( X - .5, Z ) - this.terreno( X + .5, Z ), 1, this.terreno( X, Z - .5 ) - this.terreno( X, Z + .5 ) ).normalize(); break; } if ( q >= t ) break; a = q; }
		return achou ? { dist: t, ponto: new THREE.Vector3().copy( origem ).addScaledVector( D, t ), normal: n } : null;

	}

}
