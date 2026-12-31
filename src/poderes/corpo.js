// O corpo nos poderes. As poses (poses.js) dizem onde vão quadril, tronco, mãos e pés, em medidas do próprio corpo;
// aqui elas viram giro de osso por conta de braço e perna (2 ossos), então servem para gente, pug, cavalo, pato e boneca.
// Tudo entra por cima do movimento gravado e volta para ele. A chamada tem o mesmo jeito de `golpes.toca`, para trocar fácil.
import * as THREE from 'three/webgpu';
import { VOLTA, F, g2r, lim, batida } from './comum.js';
import { POSES } from './poses.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion, M4 = THREE.Matrix4;
const DEDOS = [ 'index', 'middle', 'ring', 'pinky' ].flatMap( d => [ 1, 2, 3 ].map( i => `${d}_0${i}` ) ).concat( [ 'thumb_01', 'thumb_02', 'thumb_03' ] );
// cada osso chega um pouco depois do anterior: quadril puxa, mão chicoteia
const ATRASO = { pelvis: 0, spine_01: .012, spine_02: .022, spine_03: .032, neck_01: .05, head: .062, clavicle: .036, upperarm: .046, lowerarm: .058, hand: .074, thigh: 0, calf: .006, foot: .012, ball: .012, dedo: .06 }, FIM = .074;
const CORPO = [ 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', ...[ 'l', 'r' ].flatMap( s => [ 'clavicle_', 'upperarm_', 'lowerarm_', 'hand_', 'thigh_', 'calf_', 'foot_', 'ball_' ].map( n => n + s ) ) ];
const PAI = { spine_01: 'pelvis', spine_02: 'spine_01', spine_03: 'spine_02', neck_01: 'spine_03', head: 'neck_01' }; for ( const s of [ 'l', 'r' ] ) Object.assign( PAI, { [ 'clavicle_' + s ]: 'spine_03', [ 'upperarm_' + s ]: 'clavicle_' + s, [ 'lowerarm_' + s ]: 'upperarm_' + s, [ 'hand_' + s ]: 'lowerarm_' + s, [ 'thigh_' + s ]: 'pelvis', [ 'calf_' + s ]: 'thigh_' + s, [ 'foot_' + s ]: 'calf_' + s, [ 'ball_' + s ]: 'foot_' + s } );
const eu = ( [ x = 0, y = 0, z = 0 ] = [] ) => new Q4().setFromEuler( new THREE.Euler( x * g2r, y * g2r, z * g2r, 'YXZ' ) );
/** Giro que leva o par (direção, eixo da dobra) de repouso para o par pedido */
const vira = ( d0, n0, d1, n1 ) => { const B = ( d, n ) => { const x = d.clone().normalize(), z = new V3().crossVectors( x, n ).normalize(), y = new V3().crossVectors( z, x ); return new M4().makeBasis( x, y, z ); }; return new Q4().setFromRotationMatrix( B( d1, n1 ).multiply( B( d0, n0 ).transpose() ) ); };

/** Um esqueleto pronto para posar: o do personagem ou o do guardião dele */
export class Boneco {

	constructor( esqueleto, prefixo = '' ) {

		this.osso = {}; this.rep = {}; const m = new M4(); esqueleto.bones.forEach( ( b, i ) => { const n = b.name.slice( prefixo.length ); this.osso[ n ] = b; this.rep[ n ] = new V3().setFromMatrixPosition( m.copy( esqueleto.boneInverses[ i ] ).invert() ); } );
		const R = this.rep, l = ( a, b ) => R[ a ].distanceTo( R[ b ] ); this.perna = l( 'thigh_l', 'calf_l' ) + l( 'calf_l', 'foot_l' ); this.braco = l( 'upperarm_l', 'lowerarm_l' ) + l( 'lowerarm_l', 'hand_l' ); this.cache = new Map(); this.eixos = {};
		for ( const s of [ 'l', 'r' ] ) { // para que lado cada dedo dobra

			const i = R[ 'index_01_' + s ], p = R[ 'pinky_01_' + s ], h = R[ 'hand_' + s ]; if ( ! i ) continue; const palma = new V3().crossVectors( i.clone().sub( h ), p.clone().sub( h ) ).normalize(); if ( s === 'r' ) palma.negate(); // sai da palma
			for ( const d of DEDOS ) { const a = R[ `${d}_${s}` ], n = d.replace( /\d$/, x => + x + 1 ), b = R[ `${n}_${s}` ], dir = ( b ? b.clone().sub( a ) : a.clone().sub( R[ `${d.replace( /\d$/, x => x - 1 )}_${s}` ] ) ).normalize(); this.eixos[ `${d}_${s}` ] = new V3().crossVectors( palma, dir ).normalize().multiplyScalar( - 1 ); }

		}

	}

	/** Vira giros de osso. Fica guardado: cada pose é resolvida uma vez por corpo */
	resolve( nome ) {

		if ( typeof nome !== 'string' ) return this._conta( nome ); let r = this.cache.get( nome ); if ( ! r ) { let p = nome; const esp = nome.endsWith( '*' ); if ( esp ) p = nome.slice( 0, - 1 ); let o = POSES[ p ]; if ( ! o ) { console.warn( 'pose que não existe: ' + nome ); o = POSES.guarda; } if ( o.base ) o = { ...POSES[ o.base ], ...o }; if ( esp ) o = espelho( o ); r = this._conta( o ); this.cache.set( nome, r ); } return r;

	}

	_conta( o ) {

		const R = this.rep, W = {}, J = {}, q = {}, L = this.perna, A = this.braco, off = ( a, b ) => R[ b ].clone().sub( R[ a ] );
		const poe = ( n, w ) => { W[ n ] = w; const p = PAI[ n ]; J[ n ] = n === 'pelvis' ? J.pelvis : off( p, n ).applyQuaternion( W[ p ] ).add( J[ p ] ); q[ n ] = p ? W[ p ].clone().invert().multiply( w ) : w.clone(); };
		const qd = o.q ?? [ 0, 0, 0 ], desl = new V3( ( qd[ 0 ] ?? 0 ) * L, ( qd[ 1 ] ?? 0 ) * L, ( qd[ 2 ] ?? 0 ) * L ); J.pelvis = R.pelvis.clone().add( desl ); poe( 'pelvis', eu( o.Q ) );
		const t = o.t ?? [ 0, 0, 0 ], terco = eu( t.map( x => x / 3 ) ); for ( const n of [ 'spine_01', 'spine_02', 'spine_03' ] ) poe( n, W[ PAI[ n ] ].clone().multiply( terco ) );
		// cabeça: olha para onde a pose manda, dividindo o giro com o pescoço
		const alvo = eu( o.c ), rel = W.spine_03.clone().invert().multiply( alvo ), ang = 2 * Math.acos( lim( Math.abs( rel.w ) ) ), k = ang > 1.35 ? 1.35 / ang : 1, meio = new Q4().slerp( rel, .5 * k ); poe( 'neck_01', W.spine_03.clone().multiply( meio ) ); poe( 'head', W.neck_01.clone().multiply( meio ) );
		for ( const s of [ 'l', 'r' ] ) {

			const S = s === 'l' ? 1 : - 1, e = s === 'l' ? o.e : o.d, P = ( s === 'l' ? o.E : o.D ) ?? [ .55, - .75, - .40 ], m = ( s === 'l' ? o.me : o.md ) ?? [ 0, 0, 0 ], C = 'clavicle_' + s, U = 'upperarm_' + s, Fz = 'lowerarm_' + s, H = 'hand_' + s;
			const v = new V3( ( e?.[ 0 ] ?? .3 ) * S, e?.[ 1 ] ?? - .9, e?.[ 2 ] ?? .1 ), d0 = v.clone().normalize(); // ombro acompanha a mão que sobe ou estica
			poe( C, W.spine_03.clone().premultiply( new Q4().setFromAxisAngle( new V3( 0, 0, 1 ), S * lim( ( d0.y + .25 ) * .42, - .08, .48 ) ) ).premultiply( new Q4().setFromAxisAngle( new V3( 0, 1, 0 ), - S * lim( d0.z * .30, - .25, .30 ) * Math.min( 1, v.length() ) ) ) );
			const ombro = off( C, U ).applyQuaternion( W[ C ] ).add( J[ C ] ), l1 = R[ U ].distanceTo( R[ Fz ] ), l2 = R[ Fz ].distanceTo( R[ H ] ), d = lim( v.length() * A, Math.abs( l1 - l2 ) + .02, ( l1 + l2 ) * .996 );
			const pl = new V3( P[ 0 ] * S, P[ 1 ], P[ 2 ] ), lado = pl.sub( d0.clone().multiplyScalar( pl.dot( d0 ) ) ); if ( lado.lengthSq() < 1e-4 ) lado.set( 0, 0, - 1 ).sub( d0.clone().multiplyScalar( - d0.z ) ); lado.normalize(); const ca = lim( ( l1 * l1 + d * d - l2 * l2 ) / ( 2 * l1 * d ), - 1, 1 ), sa = Math.sqrt( 1 - ca * ca );
			const cot = d0.clone().multiplyScalar( l1 * ca ).addScaledVector( lado, l1 * sa ), ate = d0.clone().multiplyScalar( d ).sub( cot ), n1 = new V3().crossVectors( lado, d0 ).normalize();
			const r1 = off( U, Fz ).normalize(), r2 = off( Fz, H ).normalize(), n0 = new V3().crossVectors( r1, r2 ).add( new V3().crossVectors( r1, new V3( 0, 0, 1 ) ).multiplyScalar( .25 ) ).normalize();
			poe( U, vira( r1, n0, cot, n1 ) ); poe( Fz, vira( r2, n0, ate, n1 ) );
			const tr = new V3().crossVectors( r2, n0 ).normalize(); poe( H, W[ Fz ].clone().multiply( new Q4().setFromAxisAngle( r2, ( m[ 2 ] ?? 0 ) * g2r * S ) ).multiply( new Q4().setFromAxisAngle( n0, ( m[ 0 ] ?? 0 ) * g2r ) ).multiply( new Q4().setFromAxisAngle( tr, ( m[ 1 ] ?? 0 ) * g2r * S ) ) );
			// perna
			const f = ( s === 'l' ? o.pe : o.pd ) ?? [ .12, 0, 0, 8 ], T = 'thigh_' + s, K = 'calf_' + s, Pe = 'foot_' + s, B = 'ball_' + s, kj = ( s === 'l' ? o.je : o.jd ) ?? [ .22, 0, 1 ];
			const qu = off( 'pelvis', T ).applyQuaternion( W.pelvis ).add( J.pelvis ), torn = new V3( f[ 0 ] * L * S, R[ Pe ].y + ( f[ 2 ] ?? 0 ) * L, R[ Pe ].z + ( f[ 1 ] ?? 0 ) * L ); if ( o.ar ) torn.add( desl );
			const w = torn.sub( qu ), dw = w.clone().normalize(), a1 = R[ T ].distanceTo( R[ K ] ), a2 = R[ K ].distanceTo( R[ Pe ] ), dd = lim( w.length(), Math.abs( a1 - a2 ) + .03, ( a1 + a2 ) * .997 ), jo = new V3( kj[ 0 ] * S, kj[ 1 ], kj[ 2 ] ); jo.sub( dw.clone().multiplyScalar( jo.dot( dw ) ) ).normalize();
			const cc = lim( ( a1 * a1 + dd * dd - a2 * a2 ) / ( 2 * a1 * dd ), - 1, 1 ), cx = dw.clone().multiplyScalar( a1 * cc ).addScaledVector( jo, a1 * Math.sqrt( 1 - cc * cc ) ), ct = dw.clone().multiplyScalar( dd ).sub( cx ), nk = new V3().crossVectors( jo, dw ).normalize(), X = new V3( 1, 0, 0 );
			poe( T, vira( off( T, K ).normalize(), X, cx, nk ) ); poe( K, vira( off( K, Pe ).normalize(), X, ct, nk ) ); poe( Pe, eu( [ f[ 4 ] ?? 0, ( f[ 3 ] ?? 0 ) * S, f[ 5 ] ?? 0 ] ) ); poe( B, W[ Pe ].clone().multiply( eu( [ - lim( ( f[ 4 ] ?? 0 ) * ( ( f[ 2 ] ?? 0 ) > .12 ? .15 : .9 ), - 10, 55 ), 0, 0 ] ) ) );

		}
		return { q, desl, ar: !! o.ar, fe: o.fe, fd: o.fd, chao: ! o.ar };

	}

}

/** Troca esquerda por direita */
export function espelho( o ) { const g = v => v && [ v[ 0 ], - ( v[ 1 ] ?? 0 ), - ( v[ 2 ] ?? 0 ) ]; return { ...o, q: o.q && [ - o.q[ 0 ], o.q[ 1 ], o.q[ 2 ] ], Q: g( o.Q ), t: g( o.t ), c: g( o.c ), e: o.d, d: o.e, E: o.D, D: o.E, me: o.md, md: o.me, pe: o.pd, pd: o.pe, je: o.jd, jd: o.je, fe: o.fd, fd: o.fe }; }

const qa = new Q4(), qb = new Q4(), qc = new Q4(), va = new V3(), vb = new V3(), I = new Q4();

/** Um ator: quem está posando agora, com a sequência de poses e a hora de cada uma */
export class Ator {

	constructor( boneco ) { this.b = boneco; this.seq = null; this.baque = 0; this.fase = Math.random() * 9; this.antes = null; this.mao = {}; }

	/** seq: [ [ batida, pose, curva ], … ]; pose null = o movimento gravado */
	toca( seq, t0, { peso = 1, maos = true } = {} ) { if ( this.seq ) this.antes = { q: this.foto(), desl: this.desl.clone(), t: batida.b }; this.seq = seq.map( ( [ t, p, c = 'dois' ] ) => ( { t, p: p === null ? null : this.b.resolve( p ), c: F[ c ] ?? F.dois } ) ); this.t0 = t0; this.peso = peso; this.maos = maos; this.fim = t0 + seq.at( - 1 )[ 0 ] + FIM; }
	foto() { const r = {}; for ( const n of CORPO ) r[ n ] = this.b.osso[ n ].quaternion.clone(); return r; }
	/** Segura a última pose até `volta` */
	solta( em = .4 ) { if ( ! this.seq ) return; const t = batida.b - this.t0, u = this.seq.filter( k => k.t <= t + FIM ).at( - 1 ) ?? this.seq[ 0 ]; this.seq = [ { ...u, t }, { t: t + em, p: null, c: F.dois } ]; this.fim = this.t0 + t + em + FIM; }

	passo( dt, vivo = 1 ) {

		const S = this.seq; if ( ! S ) return false; const b = batida.b; if ( b > this.fim ) { this.seq = this.antes = null; return false; }
		const O = this.b.osso, tt = b - this.t0 + FIM; this.fase += dt; this.desl ??= new V3();
		const acha = t => { let i = 0; while ( i < S.length - 1 && S[ i + 1 ].t <= t ) i ++; const a = S[ i ], z = S[ i + 1 ]; if ( t < S[ 0 ].t ) return [ null, S[ 0 ].p, 0 ]; if ( ! z ) return [ a.p, a.p, 1 ]; return [ a.p, z.p, z.c( lim( ( t - a.t ) / Math.max( z.t - a.t, .001 ) ) ) ]; };
		const base = O.pelvis.position, [ a0, z0, k0 ] = acha( tt ), w0 = ( a0 ? z0 ? 1 : 1 - k0 : z0 ? k0 : 0 ) * this.peso; // base: o quadril do movimento gravado
		if ( a0 && z0 ) this.desl.copy( a0.desl ).lerp( z0.desl, k0 ); else this.desl.copy( ( a0 ?? z0 )?.desl ?? I0 ); base.lerp( va.copy( this.b.rep.pelvis ).add( this.desl ), w0 );
		const mexe = Math.sin( this.fase * 2.1 ) * .016 * vivo, treme = this.baque > .01 ? Math.sin( this.fase * 95 ) * this.baque * .10 : 0; this.baque *= Math.exp( - 9 * dt );
		for ( const n of CORPO ) {

			const raiz = n.replace( /_[lr]$/, '' ), [ a, z, k ] = acha( tt - ( ATRASO[ n ] ?? ATRASO[ raiz ] ?? 0 ) ), o = O[ n ].quaternion; qc.copy( o );
			qa.copy( a ? a.q[ n ] : qc ); qb.copy( z ? z.q[ n ] : qc ); qa.slerp( qb, Math.min( k, 1.25 ) ); if ( this.peso < 1 ) qa.slerp( qc, 1 - this.peso ); o.copy( qa );
			if ( n.startsWith( 'spine' ) ) o.multiply( qb.setFromAxisAngle( EX, mexe + treme ) ); else if ( raiz === 'upperarm' ) o.multiply( qb.setFromAxisAngle( EZ, mexe * ( n.endsWith( 'l' ) ? 1.6 : - 1.6 ) + treme * .6 ) );

		}
		if ( this.antes ) { const k = ( b - this.antes.t ) / .14; if ( k >= 1 ) this.antes = null; else { const e = F.dois( lim( k ) ); for ( const n of CORPO ) O[ n ].quaternion.slerpQuaternions( qa.copy( this.antes.q[ n ] ), qb.copy( O[ n ].quaternion ), e ); } }
		if ( this.maos ) { const [ a, z, k ] = acha( tt - ATRASO.dedo ); for ( const s of [ 'l', 'r' ] ) { if ( s === 'r' && this.armado ) continue; const c = s === 'l' ? 'fe' : 'fd', x = a?.[ c ], y = z?.[ c ]; if ( x === undefined && y === undefined ) continue; const f = ( x ?? y ) + ( ( y ?? x ) - ( x ?? y ) ) * lim( k ), w = ( x === undefined ? lim( k ) : y === undefined ? 1 - lim( k ) : 1 ) * this.peso; this.fecha( s, f, w ); } }
		if ( ( a0 ?? z0 )?.chao && ( z0 ?? a0 )?.chao ) this.pisa( w0 ); return true;

	}

	/** Fecha a mão: 0 aberta, 1 punho; negativo = dedos esticados e abertos, como garra */
	fecha( s, f, w = 1 ) { for ( const d of DEDOS ) { const o = this.b.osso[ `${d}_${s}` ], e = this.b.eixos[ `${d}_${s}` ]; if ( ! o || ! e ) continue; const g = d.startsWith( 'thumb' ) ? [ .25, .45, .55 ][ d.at( - 1 ) - 1 ] : [ 1.35, 1.55, 1.05 ][ d.at( - 1 ) - 1 ]; o.quaternion.slerp( qa.setFromAxisAngle( e, f >= 0 ? g * f : g * f * .22 ), w ); } }

	/** Quem está no chão pisa no chão: nem flutua nem afunda */
	pisa( w ) {

		const O = this.b.osso, R = this.b.rep, p = O.pelvis; let menor = 9;
		for ( const s of [ 'l', 'r' ] ) { va.set( 0, 0, 0 ); qa.identity(); let n = [ 'pelvis', 'thigh_' + s, 'calf_' + s, 'foot_' + s, 'ball_' + s ]; for ( const k of n ) { const o = O[ k ]; va.add( vb.copy( o.position ).applyQuaternion( qa ) ); qa.multiply( o.quaternion ); if ( k === 'foot_' + s || k === 'ball_' + s ) menor = Math.min( menor, va.y - R[ k ].y ); } }
		p.position.y -= menor * w * ( menor > 0 ? .9 : 1 );

	}

	/** Leva a mão até um ponto do mundo (agarrar, encostar), por cima da pose. w de 0 a 1 */
	alcanca( s, ponto, w = 1 ) {

		if ( w <= 0 ) return; const O = this.b.osso, U = O[ 'upperarm_' + s ], Fz = O[ 'lowerarm_' + s ], H = O[ 'hand_' + s ]; U.updateWorldMatrix( true, true );
		const a = new V3().setFromMatrixPosition( U.matrixWorld ), c = new V3().setFromMatrixPosition( Fz.matrixWorld ), h = new V3().setFromMatrixPosition( H.matrixWorld ), l1 = a.distanceTo( c ), l2 = c.distanceTo( h ), T = h.clone().lerp( ponto, w ), dir = T.clone().sub( a ), d = lim( dir.length(), Math.abs( l1 - l2 ) + .01, ( l1 + l2 ) * .998 ); dir.normalize();
		const pol = c.clone().sub( a ), eixo = dir.clone(); pol.addScaledVector( eixo, - pol.dot( eixo ) ).normalize(); const ca = lim( ( l1 * l1 + d * d - l2 * l2 ) / ( 2 * l1 * d ), - 1, 1 ), novo = a.clone().addScaledVector( dir, l1 * ca ).addScaledVector( pol, l1 * Math.sqrt( 1 - ca * ca ) ), fim = a.clone().addScaledVector( dir, d );
		const roda = ( o, de, para ) => { const pw = o.parent.getWorldQuaternion( new Q4() ), w0 = o.getWorldQuaternion( new Q4() ); o.quaternion.copy( pw.invert().multiply( new Q4().setFromUnitVectors( de.normalize(), para.normalize() ).multiply( w0 ) ) ); o.updateWorldMatrix( false, true ); };
		roda( U, c.clone().sub( a ), novo.clone().sub( a ) ); const c2 = new V3().setFromMatrixPosition( Fz.matrixWorld ), h2 = new V3().setFromMatrixPosition( H.matrixWorld ); roda( Fz, h2.sub( c2 ), fim.sub( c2 ) );

	}

}
const I0 = new V3(), EX = new V3( 1, 0, 0 ), EZ = new V3( 0, 0, 1 );

export class Corpo {

	constructor() { this.m = new Map(); this.guardas = new Map(); }
	ator( pers ) { let a = this.m.get( pers ); if ( ! a && pers?.modelo ) { let e = null; pers.modelo.traverse( o => { if ( o.isSkinnedMesh ) e ??= o.skeleton; } ); if ( e ) { this.m.set( pers, a = new Ator( new Boneco( e ) ) ); a.armado = !! pers.modelo.userData.medidas?.pega; } } return a; }
	guardiao( pers ) { let a = this.guardas.get( pers ); if ( ! a && pers?.companheiro ) { let e = null; pers.companheiro.traverse( o => { if ( o.isSkinnedMesh ) e ??= o.skeleton; } ); if ( e ) this.guardas.set( pers, a = new Ator( new Boneco( e, 'g_' ) ) ); } return a; }
	toca( pers, seq, t0 = Math.round( batida.b ), op ) { this.ator( pers )?.toca( seq, t0, op ); }
	solta( pers, em ) { this.ator( pers )?.solta( em ); }
	baque( pers, f = 1 ) { const a = this.ator( pers ); if ( a ) a.baque = Math.max( a.baque, f ); }
	/** Põe o corpo numa pose só para tirar o molde: fn() roda com ela no lugar, e o corpo volta como estava antes do próximo quadro */
	molde( pers, pose, fn ) {

		const a = this.ator( pers ); if ( ! a ) return null; const O = a.b.osso, p = O.pelvis, r = a.b.resolve( pose ), q0 = CORPO.map( n => O[ n ].quaternion.clone() ), p0 = p.position.clone();
		for ( const n of CORPO ) O[ n ].quaternion.copy( r.q[ n ] ); p.position.copy( a.b.rep.pelvis ).add( r.desl ); if ( r.chao ) a.pisa( 1 ); p.updateWorldMatrix( true, true ); const x = fn(); CORPO.forEach( ( n, i ) => O[ n ].quaternion.copy( q0[ i ] ) ); p.position.copy( p0 ); p.updateWorldMatrix( false, true ); return x;

	}
	/** Depois de `pers.atualiza( dt )` de todo mundo */
	atualiza( dt ) { for ( const a of this.m.values() ) a.passo( dt ); for ( const a of this.guardas.values() ) a.passo( dt ); }
	esquece( pers ) { this.m.delete( pers ); this.guardas.delete( pers ); }

}
