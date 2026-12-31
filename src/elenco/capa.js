// Capa de pano de verdade: uma rede de pontos presa na gola, com peso, vento em rajadas e o corpo no caminho.
import * as THREE from 'three/webgpu';
import { MaterialTecido } from './materiais.js';
import { ritmo } from './ritmo.js';

const calmo = globalThis.matchMedia?.( '(prefers-reduced-motion: reduce)' );
const lim = ( x, a, b ) => Math.min( b, Math.max( a, x ) );

/**
 * p: personagem; rede: { nu colunas, nv linhas, fixos linhas presas, osso, P pontos em repouso }
 * o: { cor, forro, corpo: [ [ osso, a, b, raio ] ] cápsulas em repouso, vento: [ x, y, z ] m/s, trama }
 */
export function capa( p, rede, o ) {

	const { nu, nv, fixos } = rede, n = nu * nv, R0 = Float32Array.from( rede.P ), x = new Float32Array( n * 3 ), ant = new Float32Array( n * 3 ), forca = new Float32Array( n * 3 ), N = new Float32Array( n * 3 );
	const preso = new Float32Array( nu * fixos * 3 ), presoAnt = new Float32Array( nu * fixos * 3 ), osso = p.osso[ rede.osso ], pele = Object.values( p.malha ).find( m => m.isSkinnedMesh ).skeleton;
	const volta = b => pele.boneInverses[ pele.bones.indexOf( b ) ]; // leva um ponto do repouso para o osso

	// distâncias que o pano tenta manter: fio, trama, diagonal e dobra
	const A = [], B = [], L = [], K = [];
	const liga = ( i, j, k ) => { A.push( i ); B.push( j ); K.push( k ); L.push( Math.hypot( R0[ i * 3 ] - R0[ j * 3 ], R0[ i * 3 + 1 ] - R0[ j * 3 + 1 ], R0[ i * 3 + 2 ] - R0[ j * 3 + 2 ] ) ); };
	for ( let v = 0; v < nv; v ++ ) for ( let u = 0; u < nu; u ++ ) {

		const i = v * nu + u, livre = v >= fixos;
		if ( v + 1 < nv && v + 1 >= fixos ) { liga( i, i + nu, 1 ); if ( u + 1 < nu ) { liga( i, i + nu + 1, .35 ); liga( i + 1, i + nu, .35 ); } }
		if ( livre && u + 1 < nu ) liga( i, i + 1, 1 );
		if ( livre && u + 2 < nu ) liga( i, i + 2, .10 );
		if ( v + 2 < nv && v + 2 >= fixos ) liga( i, i + 2 * nu, .14 );

	}
	const nl = A.length, at = Int32Array.from( A ), bt = Int32Array.from( B ), lt = Float32Array.from( L ), kt = Float32Array.from( K );
	// nenhum ponto pode ficar mais longe da gola do que o comprimento do pano
	const cabo = new Float32Array( n ); for ( let u = 0; u < nu; u ++ ) for ( let v = fixos; v < nv; v ++ ) { const i = v * nu + u, j = i - nu; cabo[ i ] = cabo[ j ] + Math.hypot( R0[ i * 3 ] - R0[ j * 3 ], R0[ i * 3 + 1 ] - R0[ j * 3 + 1 ], R0[ i * 3 + 2 ] - R0[ j * 3 + 2 ] ); }

	// corpo no caminho
	const corpo = o.corpo.map( ( [ nome, a, b, r ] ) => { const q = p.osso[ nome ], M = volta( q ); return { q, a: new THREE.Vector3( ...a ).applyMatrix4( M ), b: new THREE.Vector3( ...b ).applyMatrix4( M ), r, A: new THREE.Vector3(), B: new THREE.Vector3(), A0: new THREE.Vector3(), B0: new THREE.Vector3() }; } );

	// malha da tela: o dobro de pontos, curva suave por cima da rede
	const mu = 2 * nu - 1, mv = 2 * nv - 1, g = new THREE.BufferGeometry(), pos = new Float32Array( mu * mv * 3 ), nor = new Float32Array( mu * mv * 3 ), tan = new Float32Array( mu * mv * 4 ), uv = new Float32Array( mu * mv * 2 ), cor = new Float32Array( mu * mv * 4 ), I = [];
	for ( let v = 0; v < mv; v ++ ) for ( let u = 0; u < mu; u ++ ) {

		const i = v * mu + u, s = v / ( mv - 1 ), b = Math.min( u, mu - 1 - u, mv - 1 - v ); uv[ i * 2 ] = u / ( mu - 1 ); uv[ i * 2 + 1 ] = 1 - s;
		cor[ i * 4 ] = ( .45 + .55 * lim( ( v - fixos ) / 9, 0, 1 ) ) * ( b === 1 ? .72 : 1 ); cor[ i * 4 + 1 ] = cor[ i * 4 + 2 ] = cor[ i * 4 + 3 ] = 1; // sombra embaixo da gola e na barra costurada
		if ( u + 1 < mu && v + 1 < mv ) I.push( i, i + 1, i + mu + 1, i, i + mu + 1, i + mu );

	}
	const aPos = new THREE.BufferAttribute( pos, 3 ).setUsage( THREE.DynamicDrawUsage ), aNor = new THREE.BufferAttribute( nor, 3 ).setUsage( THREE.DynamicDrawUsage ), aTan = new THREE.BufferAttribute( tan, 4 ).setUsage( THREE.DynamicDrawUsage );
	g.setAttribute( 'position', aPos ); g.setAttribute( 'normal', aNor ); g.setAttribute( 'tangent', aTan ); g.setAttribute( 'uv', new THREE.BufferAttribute( uv, 2 ) ); g.setAttribute( 'color', new THREE.BufferAttribute( cor, 4 ) ); g.setIndex( I );

	const t1 = new Float32Array( nu * mv * 3 );
	function suaviza() {

		for ( let u = 0; u < nu; u ++ ) for ( let v = 0; v < mv; v ++ ) for ( let c = 0; c < 3; c ++ ) {

			const k = v >> 1, d = ( v * nu + u ) * 3 + c, X = j => x[ ( lim( j, 0, nv - 1 ) * nu + u ) * 3 + c ];
			t1[ d ] = v & 1 ? ( 9 * ( X( k ) + X( k + 1 ) ) - X( k - 1 ) - X( k + 2 ) ) / 16 : X( k );

		}
		for ( let v = 0; v < mv; v ++ ) for ( let u = 0; u < mu; u ++ ) for ( let c = 0; c < 3; c ++ ) {

			const k = u >> 1, X = j => t1[ ( v * nu + lim( j, 0, nu - 1 ) ) * 3 + c ];
			pos[ ( v * mu + u ) * 3 + c ] = u & 1 ? ( 9 * ( X( k ) + X( k + 1 ) ) - X( k - 1 ) - X( k + 2 ) ) / 16 : X( k );

		}
		for ( let v = 0; v < mv; v ++ ) for ( let u = 0; u < mu; u ++ ) {

			const i = v * mu + u, a = ( v * mu + Math.max( 0, u - 1 ) ) * 3, b = ( v * mu + Math.min( mu - 1, u + 1 ) ) * 3, c = ( Math.max( 0, v - 1 ) * mu + u ) * 3, d = ( Math.min( mv - 1, v + 1 ) * mu + u ) * 3;
			const ax = pos[ b ] - pos[ a ], ay = pos[ b + 1 ] - pos[ a + 1 ], az = pos[ b + 2 ] - pos[ a + 2 ], bx = pos[ d ] - pos[ c ], by = pos[ d + 1 ] - pos[ c + 1 ], bz = pos[ d + 2 ] - pos[ c + 2 ];
			let nx = ( ay * bz - az * by ) * lado, ny = ( az * bx - ax * bz ) * lado, nz = ( ax * by - ay * bx ) * lado; const m = 1 / ( Math.hypot( nx, ny, nz ) || 1 ), q = 1 / ( Math.hypot( ax, ay, az ) || 1 );
			nor[ i * 3 ] = nx * m; nor[ i * 3 + 1 ] = ny * m; nor[ i * 3 + 2 ] = nz * m; tan[ i * 4 ] = ax * q; tan[ i * 4 + 1 ] = ay * q; tan[ i * 4 + 2 ] = az * q; tan[ i * 4 + 3 ] = - lado;

		}
		aPos.needsUpdate = aNor.needsUpdate = aTan.needsUpdate = true;

	}

	const M = new THREE.Matrix4(), v1 = new THREE.Vector3(), base = new THREE.Vector3(), antes = new THREE.Vector3(), giro = new THREE.Quaternion(), vento = new THREE.Vector3(); let esc = 1, solta = false, resto = 0, lado = 1;
	{ // o lado de fora é o que olha para as costas (z negativo) em repouso
		const a = 0, b = nu - 1, c = ( nv - 1 ) * nu, ax = R0[ b * 3 ] - R0[ a ], ay = R0[ b * 3 + 1 ] - R0[ a + 1 ], bx = R0[ c * 3 ] - R0[ a ], by = R0[ c * 3 + 1 ] - R0[ a + 1 ]; lado = ax * by - ay * bx > 0 ? - 1 : 1; if ( lado < 0 ) for ( let i = 0; i < I.length; i += 3 ) { const q = I[ i + 1 ]; I[ i + 1 ] = I[ i + 2 ]; I[ i + 2 ] = q; } g.setIndex( I );
	}

	/** Onde estão agora a gola e o corpo */
	function segue() {

		osso.updateWorldMatrix( true, false ); M.multiplyMatrices( osso.matrixWorld, volta( osso ) ); presoAnt.set( preso );
		for ( let i = 0; i < nu * fixos; i ++ ) { v1.fromArray( R0, i * 3 ).applyMatrix4( M ); v1.toArray( preso, i * 3 ); }
		for ( const c of corpo ) { c.A0.copy( c.A ); c.B0.copy( c.B ); c.q.updateWorldMatrix( true, false ); c.A.copy( c.a ).applyMatrix4( c.q.matrixWorld ); c.B.copy( c.b ).applyMatrix4( c.q.matrixWorld ); }
		esc = p.escala * p.fator; base.setFromMatrixPosition( osso.matrixWorld ); osso.getWorldQuaternion( giro );

	}

	function normais() {

		for ( let v = 0; v < nv; v ++ ) for ( let u = 0; u < nu; u ++ ) {

			const i = ( v * nu + u ) * 3, a = ( v * nu + Math.max( 0, u - 1 ) ) * 3, b = ( v * nu + Math.min( nu - 1, u + 1 ) ) * 3, c = ( Math.max( 0, v - 1 ) * nu + u ) * 3, d = ( Math.min( nv - 1, v + 1 ) * nu + u ) * 3;
			const ax = x[ b ] - x[ a ], ay = x[ b + 1 ] - x[ a + 1 ], az = x[ b + 2 ] - x[ a + 2 ], bx = x[ d ] - x[ c ], by = x[ d + 1 ] - x[ c + 1 ], bz = x[ d + 2 ] - x[ c + 2 ], nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, m = 1 / ( Math.hypot( nx, ny, nz ) || 1 );
			N[ i ] = nx * m; N[ i + 1 ] = ny * m; N[ i + 2 ] = nz * m;

		}

	}

	function anda( dt, t ) {

		const passos = Math.max( 1, Math.ceil( dt / .0026 ) ), h = dt / passos, h2 = h * h, manso = calmo?.matches ? .35 : 1;
		// vento: um sopro de lado que cresce e cansa, com ondas que descem pelo pano; a batida dá um empurrão
		const sopro = manso * ( .72 + .30 * Math.sin( t * .83 ) + .18 * Math.sin( t * 2.17 + 1.3 ) + .22 * ( ritmo.golpe ?? 0 ) ); vento.set( ...o.vento ).multiplyScalar( sopro );
		normais();
		for ( let i = nu * fixos; i < n; i ++ ) {

			const k = i * 3, s = ( ( i / nu ) | 0 ) / nv, w = ( i % nu ) / nu, onda = manso * ( Math.sin( t * 7.3 - s * 9 + w * 3.1 ) * 1.05 + Math.sin( t * 11.7 - s * 15 - w * 5.7 + 2 ) * .55 ) * s;
			const vx = vento.x + N[ k ] * onda - ( x[ k ] - ant[ k ] ) / velho, vy = vento.y + N[ k + 1 ] * onda - ( x[ k + 1 ] - ant[ k + 1 ] ) / velho, vz = vento.z + N[ k + 2 ] * onda - ( x[ k + 2 ] - ant[ k + 2 ] ) / velho, d = vx * N[ k ] + vy * N[ k + 1 ] + vz * N[ k + 2 ];
			forca[ k ] = N[ k ] * d * 7.2 + vx * .55; forca[ k + 1 ] = N[ k + 1 ] * d * 7.2 + vy * .55 - 9.8; forca[ k + 2 ] = N[ k + 2 ] * d * 7.2 + vz * .55;

		}
		const f0 = velho > 0 ? h / velho : 1, chao = .012; let primeiro = true;
		for ( let q = 1; q <= passos; q ++ ) {

			const f = q / passos, am = ( primeiro ? f0 : 1 ) * .9985; primeiro = false;
			for ( let k = nu * fixos * 3; k < n * 3; k ++ ) { const y = x[ k ]; x[ k ] = y + ( y - ant[ k ] ) * am + forca[ k ] * h2; ant[ k ] = y; }
			for ( let k = 0; k < nu * fixos * 3; k ++ ) x[ k ] = ant[ k ] = presoAnt[ k ] + ( preso[ k ] - presoAnt[ k ] ) * f;
			for ( let r = 0; r < 2; r ++ ) for ( let l = 0; l < nl; l ++ ) {

				const i = at[ l ] * 3, j = bt[ l ] * 3, dx = x[ j ] - x[ i ], dy = x[ j + 1 ] - x[ i + 1 ], dz = x[ j + 2 ] - x[ i + 2 ], c = Math.sqrt( dx * dx + dy * dy + dz * dz ) || 1e-6, solto = at[ l ] >= nu * fixos, e = ( c - lt[ l ] * esc ) / c * kt[ l ] * ( solto ? .5 : 1 );
				x[ j ] -= dx * e; x[ j + 1 ] -= dy * e; x[ j + 2 ] -= dz * e; if ( solto ) { x[ i ] += dx * e; x[ i + 1 ] += dy * e; x[ i + 2 ] += dz * e; }

			}
			for ( let i = nu * fixos; i < n; i ++ ) { const k = i * 3, a = ( ( fixos - 1 ) * nu + i % nu ) * 3, dx = x[ k ] - x[ a ], dy = x[ k + 1 ] - x[ a + 1 ], dz = x[ k + 2 ] - x[ a + 2 ], c = Math.sqrt( dx * dx + dy * dy + dz * dz ), m = cabo[ i ] * esc * 1.01; if ( c > m ) { const e = m / c; x[ k ] = x[ a ] + dx * e; x[ k + 1 ] = x[ a + 1 ] + dy * e; x[ k + 2 ] = x[ a + 2 ] + dz * e; } }
			if ( q & 1 && q !== passos ) continue;
			for ( const c of corpo ) {

				const ax = c.A0.x + ( c.A.x - c.A0.x ) * f, ay = c.A0.y + ( c.A.y - c.A0.y ) * f, az = c.A0.z + ( c.A.z - c.A0.z ) * f, bx = c.B0.x + ( c.B.x - c.B0.x ) * f - ax, by = c.B0.y + ( c.B.y - c.B0.y ) * f - ay, bz = c.B0.z + ( c.B.z - c.B0.z ) * f - az, bb = 1 / ( bx * bx + by * by + bz * bz + 1e-9 ), r = c.r * esc, r2 = r * r;
				for ( let k = nu * fixos * 3; k < n * 3; k += 3 ) {

					const px = x[ k ] - ax, py = x[ k + 1 ] - ay, pz = x[ k + 2 ] - az, u = lim( ( px * bx + py * by + pz * bz ) * bb, 0, 1 ), dx = px - bx * u, dy = py - by * u, dz = pz - bz * u, d2 = dx * dx + dy * dy + dz * dz;
					if ( d2 < r2 ) { const d = Math.sqrt( d2 ) || 1e-6, e = ( r - d ) / d; x[ k ] += dx * e; x[ k + 1 ] += dy * e; x[ k + 2 ] += dz * e; for ( let w = 0; w < 3; w ++ ) ant[ k + w ] += ( x[ k + w ] - ant[ k + w ] ) * .25; } // encosta e escorrega com atrito

				}

			}
			for ( let k = nu * fixos * 3 + 1; k < n * 3; k += 3 ) if ( x[ k ] < chao ) { x[ k ] = chao; ant[ k - 1 ] += ( x[ k - 1 ] - ant[ k - 1 ] ) * .5; ant[ k + 1 ] += ( x[ k + 1 ] - ant[ k + 1 ] ) * .5; }

		}
		velho = h;

	}

	let velho = 1 / 480;
	function assenta() { // começa pendurada e deixa o vento achar o lugar dela

		segue(); presoAnt.set( preso ); for ( const c of corpo ) { c.A0.copy( c.A ); c.B0.copy( c.B ); }
		for ( let i = 0; i < n; i ++ ) { v1.fromArray( R0, i * 3 ).applyMatrix4( M ).toArray( x, i * 3 ); } ant.set( x ); velho = 1 / 480; for ( let i = 0; i < 70; i ++ ) anda( 1 / 60, i / 60 ); antes.copy( base ); solta = true;

	}

	const mat = new MaterialTecido( { trama: o.trama }, { tile: .10, forca: .5, fio: .35, brilho: .5, viva: 1.38, tom: .90, cor: o.cor, rug: .62, avesso: o.forro, lanugem: .10, corLanugem: [ .9, .35, .3 ], escala: new THREE.Vector2( .62, .88 ) } );
	mat.name = `${p.nome}_capa`; const m = new THREE.Mesh( g, mat ); m.name = 'capa'; m.matrixAutoUpdate = false; m.frustumCulled = false; p.grupo.add( m );
	let tAnt = null;
	return {
		malha: m,
		passo( t ) {

			const dt = tAnt === null ? 1 / 60 : lim( t - tAnt, 0, .05 ); tAnt = t;
			if ( ! solta ) assenta(); else {

				segue(); if ( base.distanceTo( antes ) > .5 * esc ) assenta(); // mudou de lugar de uma vez: não estica o pano pelo mapa
				else if ( dt > 0 ) anda( dt, t ); antes.copy( base );

			}
			suaviza(); m.matrix.copy( p.grupo.matrixWorld ).invert(); m.matrixWorldNeedsUpdate = true;

		}
	};

}
