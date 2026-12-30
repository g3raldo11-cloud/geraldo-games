// O que cada um carrega: arma presa na mão, acessórios presos no corpo e o que fica em volta.
import * as THREE from 'three/webgpu';
import { vec3, vec4, uv, smoothstep, positionViewDirection, normalView, dot } from 'three/tsl';
import { FAZ, G, metal, plastico, couro, aceso, cil, cx, torno, chapa, tubo, poe, engrenagem, ponteiro, microfone, chaveDeRoda, cor3 } from './armas.js';
import { CAMADA } from './comum.js';
import { ritmo } from './ritmo.js';

const P3 = ( a, i = 0 ) => new THREE.Vector3( a[ i ], a[ i + 1 ], a[ i + 2 ] );
const grupo = ( pai, x = 0, y = 0, z = 0 ) => { const g = new THREE.Group(); g.position.set( x, y, z ); pai?.add( g ); return g; };

/** Ponto da pegada: a haste corre em y (polegar em cima) e z sai da palma */
function pegada( osso, m ) {

	const g = grupo( osso ); g.matrixAutoUpdate = false;
	g.matrix.makeBasis( P3( m, 3 ), P3( m, 6 ), P3( m, 9 ) ).setPosition( P3( m ) ); return g;

}

/** Monta a arma do jeito neutro (sem a pose de vitrine) dentro de um grupo com escala */
function nua( id, pai, escala ) {

	const g = grupo( pai ), r = FAZ[ id ]( g ), h = g.children[ 0 ]; h.position.set( 0, 0, 0 ); h.rotation.set( 0, 0, 0 ); g.scale.setScalar( escala ); return Object.assign( r, { g, h } );

}

/** Ponto mais de fora de uma peça de roupa, visto de um osso, numa direção do plano do chão */
function beirada( p, malha, osso, ang, y0, y1 ) {

	const m = p.malha[ malha ]; if ( ! m ) return null;
	const o = p.repouso[ osso ], A = m.geometry.attributes.position, s = Math.sin( ang ), c = Math.cos( ang ), v = new THREE.Vector3(), b = new THREE.Vector3(); let q = - 1e9;
	for ( let i = 0; i < A.count; i ++ ) { v.fromBufferAttribute( A, i ).sub( o ); if ( v.y < y0 || v.y > y1 ) continue; const d = v.x * s + v.z * c - Math.abs( v.x * c - v.z * s ) * .8; if ( d > q ) { q = d; b.copy( v ); } }
	return b;

}

/** Volume do cabelo em volta da cabeça: topo e lados, medidos nos fios */
function cabeleira( p, orelha ) {

	const m = p.malha.cabelo, A = m.geometry.attributes.position, o = m.isSkinnedMesh ? p.repouso.head : new THREE.Vector3(), t = [], l = [];
	for ( let i = 0; i < A.count; i += 3 ) { const x = A.getX( i ) - o.x, y = A.getY( i ) - o.y, z = A.getZ( i ) - o.z; if ( Math.abs( z - orelha.z ) > .03 ) continue; if ( Math.abs( x ) < .03 ) t.push( y ); if ( Math.abs( y - orelha.y ) < .02 ) l.push( Math.abs( x ) ); }
	const q = ( a, f ) => a.sort( ( x, y ) => x - y )[ Math.floor( ( a.length - 1 ) * f ) ] ?? 0; return { topo: q( t, .985 ), lado: q( l, .90 ) };

}

const vidro = ( cor = '#ffffff', f = .03 ) => { // lente fina: quase some de frente e reflete de lado

	const m = new THREE.MeshPhysicalNodeMaterial( { roughness: .03, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide, ior: 1.5 } );
	const b = dot( normalView, positionViewDirection ).abs().oneMinus().pow( 3 ); m.colorNode = vec4( cor3( cor ).mul( .02 ), b.mul( .30 ).add( f ) ); return m;

};

/** Tira chata que segue uma curva: arco de fone, haste de óculos */
function fita( pts, larg, esp, n = 60, para = null ) {

	const c = new THREE.CatmullRomCurve3( pts ), s = new THREE.Shape(), a = larg / 2, b = esp / 2, r = Math.min( a, b ) * .9;
	s.moveTo( - a + r, - b ); s.lineTo( a - r, - b ); s.quadraticCurveTo( a, - b, a, - b + r ); s.lineTo( a, b - r ); s.quadraticCurveTo( a, b, a - r, b ); s.lineTo( - a + r, b ); s.quadraticCurveTo( - a, b, - a, b - r ); s.lineTo( - a, - b + r ); s.quadraticCurveTo( - a, - b, - a + r, - b );
	// eixos próprios: a largura fica sempre na direção pedida, sem torcer
	const F = s.getPoints( 5 ), P = [], U = [], I = [], m = F.length - 1;
	for ( let i = 0; i <= n; i ++ ) { const o = c.getPointAt( i / n ), t = c.getTangentAt( i / n ), w = ( para ? para( i / n ) : new THREE.Vector3( 0, 0, 1 ) ).clone(); w.addScaledVector( t, - w.dot( t ) ).normalize(); const h = new THREE.Vector3().crossVectors( t, w ); for ( let j = 0; j <= m; j ++ ) { P.push( o.x + w.x * F[ j ].x + h.x * F[ j ].y, o.y + w.y * F[ j ].x + h.y * F[ j ].y, o.z + w.z * F[ j ].x + h.z * F[ j ].y ); U.push( i / n, j / m ); } }
	for ( let i = 0; i < n; i ++ ) for ( let j = 0; j < m; j ++ ) { const a = i * ( m + 1 ) + j, b = a + m + 1; I.push( a, a + 1, b, b, a + 1, b + 1 ); }
	for ( const k of [ 0, n ] ) for ( let j = 1; j < m - 1; j ++ ) { const a = k * ( m + 1 ); k ? I.push( a, a + j, a + j + 1 ) : I.push( a, a + j + 1, a + j ); }
	const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) ); g.setAttribute( 'uv', new THREE.Float32BufferAttribute( U, 2 ) ); g.setIndex( I ); g.computeVertexNormals(); return g;

}

/** Concha de fone deitada no eixo z: almofada para trás, tampa para a frente */
function concha( pai, r, casca, espuma, luz ) {

	poe( pai, torno( [ [ 0, .004 ], [ r * .55, .004 ], [ r * .62, .001 ], [ r * .92, - .002 ], [ r, - .012 ], [ r, - .022 ], [ r * .9, - .030 ], [ 0, - .030 ] ], .002 ).rotateX( Math.PI / 2 ), casca );
	const e = new THREE.TorusGeometry( r * .72, r * .30, 20, 60 ); e.scale( 1, 1, .9 ); poe( pai, e, espuma, 0, 0, - .036 );
	if ( luz ) poe( pai, new THREE.TorusGeometry( r * .58, .0018, 10, 60 ), luz, 0, 0, .004 );

}

/** Guardião de JOSEPH: peito de relógio, coroa de ponteiros, braços de engrenagem e um pêndulo no lugar das pernas */
function guardiao( pai ) {

	const ouro = metal( '#d9a441', .20 ), cobre = metal( '#b5653a', .28 ), aco = metal( '#aeb6c2', .22 ), negro = metal( '#2c2f38', .35 ), luz = aceso( '#ffd98a', 3, G.mul( 5 ).add( 1.6 ) ), V = grupo( pai );
	// peito: o relógio que já existia
	const peito = grupo( V, 0, 1.62, 0 ), rel = FAZ.joseph( peito ), h = peito.children[ 0 ]; h.position.set( 0, 0, 0 ); h.rotation.set( 0, 0, 0 ); h.scale.setScalar( .56 );
	// coluna de discos, bacia e pêndulo
	const col = grupo( V, 0, 1.18, - .02 ); for ( let i = 0; i < 6; i ++ ) poe( col, torno( [ [ 0, - .020 ], [ .050 - i * .004, - .020 ], [ .062 - i * .005, 0 ], [ .050 - i * .004, .020 ], [ 0, .020 ] ], .004 ), i % 2 ? cobre : ouro, 0, - i * .050, 0 );
	const bacia = grupo( V, 0, .87, - .02 ); engrenagem( bacia, 22, .150, .050, negro, .30, 5 ); poe( bacia, new THREE.TorusGeometry( .105, .010, 14, 80 ), ouro, 0, 0, .030 );
	const pend = grupo( V, 0, .84, - .02 ); poe( pend, cil( .008, .008, .60 ), aco, 0, - .30, 0 ); poe( pend, torno( [ [ 0, - .016 ], [ .098, - .016 ], [ .112, 0 ], [ .098, .016 ], [ 0, .016 ] ], .005 ).rotateX( Math.PI / 2 ), ouro, 0, - .62, 0 ); poe( pend, new THREE.TorusGeometry( .062, .006, 12, 60 ), luz, 0, - .62, .017 ); poe( pend, torno( [ [ 0, - .10 ], [ .012, - .06 ], [ .016, 0 ], [ 0, 0 ] ], .002 ), aco, 0, - .73, 0 );
	// cabeça: sino com uma fenda acesa e coroa de ponteiros
	const cab = grupo( V, 0, 2.13, .03 ); poe( cab, torno( [ [ 0, .165 ], [ .040, .160 ], [ .082, .130 ], [ .102, .080 ], [ .106, .020 ], [ .100, - .050 ], [ .084, - .105 ], [ .052, - .145 ], [ .030, - .150 ], [ 0, - .150 ] ], .010 ), negro );
	poe( cab, new THREE.TorusGeometry( .1055, .007, 12, 90 ).rotateX( Math.PI / 2 ), ouro, 0, .030, 0 ); poe( cab, new THREE.TorusGeometry( .089, .005, 12, 90 ).rotateX( Math.PI / 2 ), ouro, 0, - .092, 0 ); poe( cab, cx( .010, .150, .016, .004 ), luz, 0, - .010, .100, - .04 ); for ( const s of [ - 1, 1 ] ) poe( cab, cx( .046, .010, .014, .004 ), luz, s * .036, .010, .094, 0, s * .36, s * .22 );
	const coroa = grupo( cab, 0, .02, - .060 ); engrenagem( coroa, 28, .150, .018, ouro, .9, 0 ); for ( let i = 0; i < 9; i ++ ) { const a = ( i - 4 ) * .33, b = grupo( coroa ); b.rotation.z = - a; const q = ponteiro( b, .20 + ( i % 2 ? 0 : .085 ), .024, i % 2 ? aco : ouro ); q.position.y = .115; }
	poe( V, cil( .024, .032, .12 ), aco, 0, 1.955, 0 );
	// braços
	const ombro = [], cot = [], mao = [];
	for ( const s of [ - 1, 1 ] ) {

		const o = grupo( V, s * .47, 1.80, 0 ); ombro.push( o ); const g1 = grupo( o ); g1.rotation.y = s * .35; engrenagem( g1, 18, .150, .060, ouro, .30, 5 ); engrenagem( g1, 12, .085, .100, negro, .4, 0 ); const b = grupo( o ); poe( b, cil( .017, .017, .40 ), aco, - .030, - .21, 0 ); poe( b, cil( .017, .017, .40 ), aco, .030, - .21, 0 );
		const mola = []; for ( let i = 0; i <= 150; i ++ ) { const a = i / 150 * 2 * Math.PI * 9; mola.push( [ Math.cos( a ) * .021, - .07 - i / 150 * .27, Math.sin( a ) * .021 + .0 ] ); } poe( b, tubo( mola, .0055, 420, 8 ), cobre );
		const c = grupo( o, 0, - .43, 0 ); cot.push( c ); const g2 = grupo( c ); g2.rotation.y = Math.PI / 2; engrenagem( g2, 14, .078, .062, cobre, .34, 0 ); poe( c, torno( [ [ .0, 0 ], [ .040, 0 ], [ .056, - .10 ], [ .050, - .25 ], [ .034, - .33 ], [ 0, - .33 ] ], .006 ), negro ); for ( const y of [ - .06, - .28 ] ) poe( c, new THREE.TorusGeometry( y < - .1 ? .044 : .052, .007, 12, 60 ).rotateX( Math.PI / 2 ), ouro, 0, y, 0 );
		const lam = grupo( c, s * .050, - .16, 0 ); lam.rotation.set( 0, s * Math.PI / 2, Math.PI ); ponteiro( lam, .34, .030, luz );
		const m = grupo( c, 0, - .36, 0 ); mao.push( m ); poe( m, cx( .100, .085, .045, .016 ), negro, 0, - .030, 0 ); engrenagem( grupo( m, 0, - .030, .024 ), 12, .036, .014, ouro, .5, 0 );
		for ( let i = 0; i < 4; i ++ ) { const f = grupo( m, ( i - 1.5 ) * .026, - .070, 0 ); f.rotation.x = - .30; poe( f, cx( .020, .062, .020, .006 ), aco, 0, - .028, 0 ); const f2 = grupo( f, 0, - .060, 0 ); f2.rotation.x = - .55; poe( f2, cx( .017, .050, .017, .006 ), aco, 0, - .022, 0 ); const f3 = grupo( f2, 0, - .046, 0 ); f3.rotation.x = - .45; poe( f3, new THREE.ConeGeometry( .0085, .046, 14 ).rotateX( Math.PI ), ouro, 0, - .020, 0 ); }
		const d = grupo( m, - s * .050, - .025, .008 ); d.rotation.set( - .35, 0, - s * .75 ); poe( d, cx( .020, .050, .020, .006 ), aco, 0, - .022, 0 ); poe( d, new THREE.ConeGeometry( .0095, .050, 14 ).rotateX( Math.PI ), ouro, 0, - .070, 0 );

	}

	const S = [ - 1, 1 ];
	return t => {

		rel.passo?.(); const g = ritmo.golpe, b = ( ritmo.n + ritmo.fase ) * Math.PI; V.position.y = .06 * Math.sin( t * 1.3 );
		pend.rotation.z = .30 * Math.cos( b ); cab.rotation.set( .05 + .05 * g, .16 * Math.sin( t * .6 ), .05 * Math.sin( t * .9 ) ); coroa.rotation.z = .04 * Math.sin( b );
		S.forEach( ( s, i ) => { const k = i ? 1 : 0; ombro[ i ].rotation.set( - .25 - .30 * k - .08 * g + .05 * Math.sin( t * 1.1 + i ), 0, s * ( .34 + .03 * Math.sin( t * .9 + i * 2 ) ) ); cot[ i ].rotation.set( - 1.05 - .55 * k - .10 * g, s * - .25, 0 ); mao[ i ].rotation.x = .25 + .06 * Math.sin( t * 1.7 + i ); } );

	};

}

const MONTA = {

	stef( p, m ) {

		// martelo no ombro
		const a = nua( 'stef', pegada( p.osso.hand_r, m.pega ), .80 ); a.g.position.y = .80 * .46; a.g.rotation.y = .15;
		// fone descansando no pescoço
		if ( m.pescoco?.length < 3 ) return a.passo;
		const f = m.pescoco.map( v => P3( v ) ), F = f[ 0 ], L = f[ 1 ], T = f[ 2 ], casca = plastico( '#17191c', .34, .5 ), verde = aceso( '#19ff7a', 3, G.mul( 4 ).add( 1.2 ) ), espuma = couro( '#1b1b1d' ), g = grupo( p.osso.neck_01 );
		const rx = L.x + .034, cz = ( F.z + T.z ) / 2, rz = ( F.z - T.z ) / 2 + .036, pt = [], ang = 2.15; for ( let i = 0; i <= 24; i ++ ) { const q = - ang + i / 24 * 2 * ang, k = ( 1 - Math.cos( q ) ) / 2; pt.push( new THREE.Vector3( Math.sin( q ) * rx, T.y - .012 - k * .078, cz - Math.cos( q ) * rz ) ); }
		poe( g, fita( pt, .024, .008, 90, () => new THREE.Vector3( 0, 1, 0 ) ), casca ); poe( g, fita( pt.slice( 5, 20 ).map( v => v.clone().multiply( new THREE.Vector3( .955, 1, .965 ) ) ), .022, .010, 60, () => new THREE.Vector3( 0, 1, 0 ) ), espuma );
		for ( const s of [ - 1, 1 ] ) { const e = pt[ s < 0 ? 0 : 24 ], c = grupo( g, e.x * .93, e.y - .020, e.z + .006 ); c.rotation.set( - .62, s * .55, 0 ); concha( c, .037, casca, espuma, verde ); }
		if ( m.prende ) { const e = grupo( p.osso.head, ...m.prende.slice( 0, 3 ) ); e.quaternion.setFromUnitVectors( new THREE.Vector3( 0, 0, 1 ), P3( m.prende, 3 ).normalize() ); const r = m.prende[ 6 ]; for ( let i = 0; i < 3; i ++ ) poe( e, new THREE.TorusGeometry( r + .0015, .0042, 12, 50 ), couro( i === 1 ? '#0f6b3c' : '#0c0d0e' ), 0, 0, ( i - 1 ) * .0065 ); }

	},

	ripduck( p, m ) {

		const a = nua( 'ripduck', pegada( p.osso.hand_r, m.pega ), .30 ); a.g.rotation.z = Math.PI / 2 + .47; const cima = new THREE.Vector3( 0, 1, 0 ).applyAxisAngle( new THREE.Vector3( 0, 0, 1 ), a.g.rotation.z ); a.g.position.copy( cima ).multiplyScalar( .046 ); a.g.position.z = .026; // polegar na frente da tábua
		// óculos redondos
		const o = P3( m.olho ), or = P3( m.orelha ), te = m.tempora ? P3( m.tempora ) : new THREE.Vector3( .074, o.y, o.z - .05 ), pz = m.ponte[ 2 ], ouro = metal( '#b98a3a', .24 ), R = .0240, ex = Math.max( o.x + .0012, R + .0075 ), z = Math.max( pz + .0035, o.z + .0245 ), g = grupo( p.osso.head, 0, o.y - .0025, z ); g.rotation.x = .10;
		const lente = vidro(); for ( const s of [ - 1, 1 ] ) { const q = grupo( g, s * ex, 0, 0 ); q.rotation.y = s * .10; poe( q, new THREE.TorusGeometry( R, .00165, 14, 72 ), ouro ); const l = poe( q, new THREE.SphereGeometry( .085, 32, 12, 0, 2 * Math.PI, 0, Math.asin( R / .085 ) ).rotateX( Math.PI / 2 ).translate( 0, 0, - .0815 ), lente ); l.userData.semSombra = true; l.renderOrder = 5; }
		poe( g, tubo( [ [ - ex + R * .92, .0062, .0006 ], [ - ( ex - R ) * .55, .0098, .0022 ], [ 0, .0112, .0030 ], [ ( ex - R ) * .55, .0098, .0022 ], [ ex - R * .92, .0062, .0006 ] ], .00150, 40, 10 ), ouro );
		for ( const s of [ - 1, 1 ] ) { const y = - ( o.y - .0025 ), q = grupo( p.osso.head ); poe( q, tubo( [ [ s * ( ex + R * .985 ), - y + .0068, z - .0035 ], [ s * ( ex + R + .0030 ), - y + .0075, z - .0070 ], [ s * ( te.x + .0045 ), - y + .0070, te.z ], [ s * ( or.x - .0005 ), or.y + .0290, or.z + .006 ], [ s * ( or.x - .0045 ), or.y + .0190, or.z - .015 ], [ s * ( or.x - .0070 ), or.y - .0040, or.z - .021 ] ], .00140, 90, 10 ), ouro ); }
		return a.passo;

	},

	nexus( p, m ) {

		// a bomba grande em cima da palma
		const pg = pegada( p.osso.hand_r, m.pega ), base = grupo( pg ); base.matrixAutoUpdate = false; base.matrix.makeBasis( new THREE.Vector3( 0, - 1, 0 ), new THREE.Vector3( 0, 0, 1 ), new THREE.Vector3( - 1, 0, 0 ) );
		const a = nua( 'nexus', base, .36 ), [ , b, c ] = a.g.children; a.h.rotation.set( 0, .35, 0 );
		// duas pequenas penduradas no cinto
		for ( const [ o, ang ] of [ [ b, .95 ], [ c, - .80 ] ] ) { const q = beirada( p, 'cinto__nylon', 'pelvis', ang, - .2, .4 ); if ( ! q ) { o.removeFromParent(); continue; } const s = grupo( p.osso.pelvis, q.x + Math.sin( ang ) * .036, q.y - .045, q.z + Math.cos( ang ) * .036 ); s.rotation.y = ang; o.position.set( 0, 0, 0 ); o.rotation.set( 0, 0, 0 ); o.scale.setScalar( .145 ); s.add( o ); poe( s, cx( .026, .062, .006, .002 ), couro( '#17181a' ), 0, .040, - .030 ); }
		return a.passo;

	},

	dollzita( p, m ) {

		const e = P3( m.controle ), d = P3( m.controle, 3 ), meio = e.clone().add( d ).multiplyScalar( .5 ), w = e.distanceTo( d ), k = .26, a = nua( 'dollzita', p.osso.spine_03, k ); a.g.position.copy( meio ).add( new THREE.Vector3( 0, .31 * k, - .009 ) ); a.g.rotation.set( - .10, 0, Math.atan2( e.y - d.y, e.x - d.x ) ); a.g.scale.z = k * .62; // mãos nas laterais, dedos dobrados por cima das pontas
		// fone de gatinho por cima do cabelo
		const o = P3( m.orelha ), H = cabeleira( p, o ), g = grupo( p.osso.head ), lilas = plastico( '#b99be6', .30, .7 ), rosa = plastico( '#ff8fc0', .32, .6 ), espuma = couro( '#e9d7ee' ), luz = aceso( '#ff5fa8', 3, G.mul( 5 ).add( 1.5 ) ), sx = H.lado + .004, ty = H.topo + .004, y0 = o.y + .012, pt = [];
		for ( let i = 0; i <= 28; i ++ ) { const q = - Math.PI / 2 + i / 28 * Math.PI, c = Math.cos( q ), s = Math.sin( q ); pt.push( new THREE.Vector3( Math.sign( s ) * Math.abs( s ) ** .80 * ( sx + .010 ), y0 + ( ty - y0 ) * Math.max( c, 0 ) ** .80, o.z ) ); }
		poe( g, fita( pt, .026, .0085, 100 ), lilas ); poe( g, fita( pt.slice( 7, 22 ).map( v => new THREE.Vector3( v.x * .965, v.y - .006, v.z ) ), .023, .010, 60 ), espuma );
		for ( const s of [ - 1, 1 ] ) {

			const c = grupo( g, s * ( sx + .012 ), o.y - .004, o.z ); c.rotation.y = s * Math.PI / 2; concha( c, .043, lilas, espuma, luz ); poe( c, new THREE.CircleGeometry( .013, 40 ), luz, 0, - .006, .0052 ); for ( const [ x, y, r ] of [ [ - .0165, .008, .0050 ], [ - .0060, .0150, .0056 ], [ .0060, .0150, .0056 ], [ .0165, .008, .0050 ] ] ) poe( c, new THREE.CircleGeometry( r, 28 ), luz, x, y, .0052 );
			// orelha: triângulo arredondado com miolo aceso
			const t = pt[ s < 0 ? 9 : 19 ], n = new THREE.Vector3( t.x / ( sx * sx ), ( t.y - y0 ) / ( ( ty - y0 ) ** 2 ), 0 ).normalize(), q = grupo( g, t.x + n.x * .001, t.y + n.y * .001, t.z ); q.rotation.z = - Math.atan2( n.x, n.y ) * .72; const f = k => { const h = .062 * k, l = .031 * k, a = new THREE.Shape(); a.moveTo( - l, 0 ); a.quadraticCurveTo( - l * .78, h * .62, - l * .16, h * .95 ); a.quadraticCurveTo( 0, h * 1.05, l * .16, h * .95 ); a.quadraticCurveTo( l * .78, h * .62, l, 0 ); a.closePath(); return a; };
			poe( q, chapa( f( 1 ), .020, .005 ), lilas ); poe( q, chapa( f( .66 ), .0225, .002 ), luz, 0, .006, 0 );

		}
		// microfone do fone
		const bx = sx + .006; poe( g, tubo( [ [ bx, o.y - .030, o.z + .012 ], [ bx - .002, o.y - .058, o.z + .040 ], [ bx - .018, o.y - .076, o.z + .072 ], [ bx - .034, o.y - .080, o.z + .092 ] ], .0022, 50, 10 ), rosa ); poe( g, new THREE.SphereGeometry( .0078, 24, 16 ), couro( '#2a2430' ), bx - .036, o.y - .080, o.z + .095 );
		return a.passo;

	},

	souza( p, m ) {

		const g = grupo( pegada( p.osso.hand_r, m.pega ), 0, .062, 0 ); g.add( microfone() ); g.rotation.y = .4;

	},

	joseph( p ) {

		const g = grupo( p.grupo, .62, 0, - .92 ); g.rotation.y = - .22; g.userData.solto = true; return guardiao( g );

	},

	neex( p, m ) {

		const g = grupo( pegada( p.osso.hand_r, m.pega ) ); g.add( chaveDeRoda() ); g.rotation.y = - Math.PI / 2;

	},

	cavalo( p, m ) {

		const a = nua( 'cavalo', pegada( p.osso.hand_r, m.pega ), .54 ); a.g.rotation.y = - Math.PI / 2 - .25; a.g.position.y = - .54 * .15;

	},

	daviangel( p, m ) {

		const a = nua( 'daviangel', pegada( p.osso.hand_r, m.pega ), 1.10 ); a.g.rotation.y = - Math.PI / 2; a.g.position.y = - 1.10 * .93; a.asas.forEach( ( [ w ] ) => w.scale.setScalar( .56 ) ); a.halo.scale.setScalar( .50 ); a.forca = .30;
		// auréola de verdade, bem fininha
		const t = P3( m.topo ), o = P3( m.orelha ), H = cabeleira( p, o ), g = grupo( p.osso.head, 0, Math.max( t.y, H.topo ) + .055, o.z + .004 ), luz = aceso( '#ffe6a3', 6, G.mul( 5 ).add( 4.5 ) ); g.rotation.x = .16; const q = poe( g, new THREE.TorusGeometry( .112, .0034, 14, 120 ).rotateX( Math.PI / 2 ), luz );
		const vm = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide } ); { const d = uv().sub( .5 ).mul( 2 ).length(), f = smoothstep( .22, 0, d.sub( .70 ).abs() ).pow( 2 ); vm.colorNode = vec4( vec3( 1, .78, .38 ).mul( f ).mul( G.mul( .5 ).add( .45 ) ), 1 ); } const v = poe( g, new THREE.PlaneGeometry( .32, .32 ).rotateX( - Math.PI / 2 ), vm ); v.userData.semSombra = true; v.renderOrder = 6;
		return t => { a.passo?.(); g.position.y += 0; q.position.y = v.position.y = .006 * Math.sin( t * 1.9 ); };

	},

	omnimark( p ) {

		// o estrago fica no chão, onde ele decolou
		const g = grupo( p.grupo ); g.userData.solto = true; const r = FAZ.omnimark( g ), inv = new THREE.Matrix4(); g.matrixAutoUpdate = false; g.scale.setScalar( .9 );
		return t => { r.passo?.( t ); p.grupo.updateMatrix(); inv.copy( p.grupo.matrix ).invert(); const f = p.fator; g.matrix.makeScale( .9 * f, .9 * f, .9 * f ).premultiply( inv ); };

	}

};

/** Equipa um personagem. Devolve { passo, mats, descarta } ou null se ele não carrega nada */
export function equipa( p ) {

	const f = MONTA[ p.nome ]; if ( ! f ) return null;
	const antes = new Set(); p.grupo.traverse( o => antes.add( o ) );
	const passo = f( p, p.modelo.userData.medidas ?? {} ), mats = new Set(), novos = [];
	p.grupo.traverse( o => {

		if ( antes.has( o ) ) return; novos.push( o ); if ( o.isLight ) return; o.layers.set( CAMADA );
		if ( o.isMesh ) { o.castShadow = ! o.userData.semSombra && ! o.material.isMeshBasicNodeMaterial; o.receiveShadow = true; o.frustumCulled = false; mats.add( o.material ); } else if ( o.isSprite ) mats.add( o.material );

	} );
	return {
		mats,
		passo: t => { G.value = ritmo.golpe; passo?.( t ); },
		descarta() { for ( const o of novos ) { o.geometry?.dispose?.(); o.removeFromParent(); } for ( const m of mats ) m.dispose(); }
	};

}
