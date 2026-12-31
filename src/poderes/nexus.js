// NEXUS: um pug de 1,25 m que late grave. Caixinhas de som que grudam, pulam no compasso e estouram quando ele late. Forma: barras de som.
import * as THREE from 'three/webgpu';
import { FAZ } from '../elenco/armas.js';
import { clima, lim, F, sorte, VOLTA } from './comum.js';
import { junta, Varios } from './objetos/junta.js';
import { bolha } from './objetos/bolha.js';

const v = new THREE.Vector3(), w = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), PRETO = new THREE.Color( '#140a0c' ), BRASA = [ new THREE.Color( '#ffb347' ), new THREE.Color( '#ff3d16' ) ], PO = new THREE.Color( .46, .36, .30 );
const gira = ( x, y, z ) => Q.setFromEuler( E.set( x, y, z ) );
/** Latido: a palavra sai da boca e a onda vai junto */
const late = ( a, alvo = null, t = 1 ) => { const h = a.osso( 'head' ).addScaledVector( a.dir, .35 ); h.y += .10; a.som( 'latido', { pos: h, tom: .7 } ); a.palavra( 'AU', h.clone().setY( h.y + .30 ), { tam: .30 * t, cor: a.T[ 0 ], cor2: PRETO, luz: .12, dura: 1, jeito: 'pula' } ); a.k.estouros.estoura( { pos: h, tam: .42 * t, forma: 'barras', cor: a.T, dura: .7, vem: .1 } ); if ( alvo ) a.k.feixes.liga( 'raio', { a: h, z: alvo, larg: .10, cor: a.T[ 1 ], dura: .35, forca: .7 } ); };
/** Caixinhas usadas por um poder: cada uma tem lugar p, giro r e tamanho s. Somem sozinhas quando ele acaba */
const caixas = ( a, n ) => { const V = a.rec.caixas, l = Array.from( { length: n }, () => ( { p: new THREE.Vector3(), r: new THREE.Vector3(), s: 0 } ) ); a.k.objeto( V.g, () => { for ( let i = 0; i < V.n; i ++ ) { const c = l[ i ]; if ( c && c.s > .001 ) V.em( i, c.p, gira( c.r.x, c.r.y, c.r.z ), c.s ); else V.some( i ); } return ! a.vivo; } ); return l; };
/** Pulso de contagem: a caixinha incha a cada batida, mais forte perto do fim */
const pulsa = ( b, T ) => 1 + Math.exp( - ( b % 1 ) * 7 ) * ( .10 + .16 * lim( 1 - ( T - b ) / 4 ) );

export default {

	forma: 'barras',
	async prepara( k ) { if ( this.caixas ) return; const g = new THREE.Group(); FAZ.nexus( g ); const c = g.children[ 0 ]; c.position.set( 0, 0, 0 ); c.rotation.set( 0, 0, 0 ); c.scale.setScalar( 1 ); const so = new THREE.Group(); so.add( c ); this.caixas = new Varios( junta( so ), 8 ); this.bola = bolha(); k.cacos.prepara( 'asfalto' ); for ( const d of [ 'queimado', 'rachadura', 'relogio' ] ) k.chao.mat( d ); k.chao.mat( 'area', 'barras' ); k.chao.mat( 'onda', 'aro' ); for ( const f of [ 'raio', 'cabo' ] ) k.feixes.mat( f ); await k.letras.apronta( '0123456789AUX!BUM' ); },
	descarta() { this.caixas?.descarta(); this.bola?.geometry.dispose(); },

	poderes: [

		// Bomba no Grave: joga, gruda no peito, conta com o som e estoura no tempo forte com um latido
		{ ocupa: 1.2, corta: false, palco: { dist: 3, haters: [ [ 2.8, 0, 'eterno' ] ], x: - 1.7, cam: { larg: 6, alt: 3, y: 1.05 }, forte: 1 }, usa( a ) {

			const em = a.mira( 11 ); if ( ! em ) return false; const { k } = a; a.encara( em.pos ); let T = a.forte(); while ( T < 2 ) T += 4; const [ c ] = caixas( a, 1 ), de = new THREE.Vector3(), g0 = sorte( VOLTA ), d = a.dir; a.pose( [ [ - .2, 'arremessa_prep', 'sai' ], [ .4, 'arremessa_prep' ], [ .62, 'arremessa', 'entra' ], [ 1.1, 'arremessa' ], [ 1.7, null ], [ T - .3, 'grita_prep' ], [ T, 'grita', 'entra' ], [ T + .5, 'grita' ], [ T + 1.2, null ] ] ); a.cara( { bravo: .5, sorriso: .4 }, 0, T + 1 );
			a.em( .55, () => { a.osso( 'hand_r', de ); a.som( 'joga', { pos: de } ); } );
			a.de( .55, T, () => { const b = a.b, t = lim( ( b - .55 ) / .45 ); a.peito( em, v ).addScaledVector( d, - em.raio * .9 ); if ( t < 1 ) { c.p.lerpVectors( de, v, t ); c.p.y += Math.sin( t * Math.PI ) * .7; c.r.set( t * 9, g0 + t * 5, 0 ); c.s = .34 + t * .12; } else { c.p.copy( v ); c.r.set( 0, a.rumo + Math.PI, Math.sin( b * Math.PI ) * .12 ); c.s = .50 * pulsa( b, T ); } } );
			a.em( 1, () => { k.estouros.estoura( { pos: c.p.clone(), tam: .34, forma: 'barras', cor: a.T, dura: .5 } ); a.som( 'gruda', { pos: c.p } ); em.bate?.( .3 ); } );
			for ( let b = 1; b < T; b ++ ) a.em( b, () => { a.som( 'grave', { pos: c.p, tom: .8 + b * .1 } ); k.chao.marca( 'onda', { pos: em.pos, raio: 1.5, dura: .9, cor: a.T, forma: 'barras', forca: .8 } ); k.luzes.acende( { pos: c.p.clone(), cor: a.T[ 1 ], forca: .45, dura: .5 } ); a.palavra( String( T - b ), v.copy( c.p ).setY( c.p.y + .75 ).clone(), { tam: .32, cor: a.T[ 0 ], cor2: PRETO, dura: .9, some: .12 } ); } );
			a.em( T, () => { const p = c.p.clone(); c.s = 0; late( a, p ); a.mundo.tempo?.congela?.( 4 ); a.explode( p, 1, { cor: BRASA } ); a.acerta( em, 62, { tipo: 'pesado', ponto: p, congela: 0, treme: .4, luz: 0, tam: .85, empurra: a.longe( em, p.clone().addScaledVector( d, - .6 ), 7, 4 ) } ); for ( const x of a.alvos( p, 2.4 ) ) if ( x !== em ) a.acerta( x, 30, { congela: 0, treme: 0, luz: 0, tam: .45, empurra: a.longe( x, p, 5, 3 ) } ); a.rastro( em, 1 ); } ); a.ate( T + 1.2 );

		} },

		// Minas no Compasso: quatro caixinhas no chão, uma explosão por batida, em fila
		{ ocupa: 1.4, corta: false, palco: { dist: 3, haters: [ [ 2.3, .5, 'eterno' ], [ 3.5, - .5, 'eterno' ], [ 4.9, .4, 'eterno' ] ], x: - 2.9, cam: { larg: 8.6, alt: 3.7, y: 1.15 } }, usa( a ) {

			const { k } = a, em = a.mira( 9 ); if ( em ) a.encara( em.pos ); const l = a.alvos( a.quem.pos, 8 ), cs = caixas( a, 4 ), onde = cs.map( ( _, i ) => { const x = l[ i ], p = x ? x.pos.clone().addScaledVector( a.dir, - .3 ) : a.frente( 1.8 + i * 1.35, ( i % 2 ? - 1 : 1 ) * .55 ); p.y = a.piso( p.x, p.z ); return p; } ), de = new THREE.Vector3(); onde.sort( ( x, y ) => x.distanceToSquared( a.quem.pos ) - y.distanceToSquared( a.quem.pos ) );
			for ( let i = 1; i < 4; i ++ ) if ( onde[ i ].distanceTo( onde[ i - 1 ] ) < .9 ) onde[ i ].add( v.set( sorte( - 1, 1 ), 0, sorte( - 1, 1 ) ).setLength( 1 ) );
			a.pose( [ [ - .2, 'joga_prep', 'sai' ], [ .35, 'joga_prep' ], [ .6, 'joga', 'entra' ], [ 1.1, 'joga' ], [ 1.8, null ] ] ); a.cara( { sorriso: .8 }, 0, 5 ); a.em( .42, () => { a.osso( 'hand_r', de ); a.som( 'joga', { pos: de } ); } );
			cs.forEach( ( c, i ) => { const T = 2 + i, y0 = i * 1.7; a.de( .42 + i * .06, T, () => { const b = a.b, t = lim( ( b - .42 - i * .06 ) / .5 ), o = onde[ i ]; if ( t < 1 ) { c.p.lerpVectors( de, o, t ); c.p.y += Math.sin( t * Math.PI ) * 1.1 + .16; c.r.set( t * 8, y0 + t * 4, 0 ); c.s = .28 + .22 * t; } else { const u = b - T + 1; c.p.copy( o ); c.p.y += .17 + ( u > 0 ? Math.sin( u * Math.PI ) * .55 : 0 ); c.r.set( u > 0 ? u * VOLTA : 0, y0 + b * .4, 0 ); c.s = .50 * pulsa( b, T ); } } );
				a.em( 1, () => { k.poeira( onde[ i ], { n: 8 } ); k.chao.marca( 'area', { pos: onde[ i ], raio: 1.55, dura: T - 1, entra: .3, sai: .1, cor: a.T, forma: 'barras', forca: .55 } ); } );
				a.em( T, () => { const p = c.p.clone().setY( onde[ i ].y + .3 ); c.s = 0; a.explode( p, .85, { cor: BRASA, som: null } ); a.som( 'explosao', { pos: p, tom: .8 + i * .16 } ); a.mundo.tempo?.congela?.( 2 ); a.area( p, 1.75, 45, { forca: 5, sobe: 4.4, congela: 0, tam: .6 } ); a.palavra( String( i + 1 ), p.clone().setY( p.y + 1.5 ), { tam: .4, cor: a.T[ i % 3 ], cor2: PRETO, dura: .9, some: .15 } ); } ); } ); a.em( 1, () => a.som( 'gruda' ) ); a.ate( 5.6 );

		} },

		// Salto Explosivo: a caixinha estoura embaixo dele e ele sobe rodando. Quem estava perto sobe junto
		{ ocupa: 3.3, corta: false, palco: { dist: 2, haters: [ [ 1.3, .4, 'eterno' ], [ - 1.3, - .5, 'eterno' ] ], x: 0, cam: { larg: 6.6, alt: 4.6, y: 1.75, sobe: .1 } }, usa( a ) {

			const { k } = a, q = a.quem, d = a.dir, p0 = q.pos.clone(), em = a.mira( 5 ), z = p0.clone().addScaledVector( d, 1.6 ), [ c ] = caixas( a, 1 ); if ( em ) z.copy( p0 ).addScaledVector( v.copy( em.pos ).sub( p0 ).setY( 0 ).normalize(), 1.6 ); z.y = a.piso( z.x, z.z, p0.y + 1 ); a.firme( .8, 3.1, .5 );
			a.pose( [ [ - .2, 'agacha', 'sai' ], [ .88, 'agacha' ], [ 1, 'pula', 'entra' ], [ 1.7, 'encolhe', 'dois' ], [ 2.4, 'encolhe' ], [ 2.75, 'mergulha' ], [ 3, 'bate_chao', 'entra' ], [ 3.5, 'bate_chao' ], [ 4.2, null ] ] ); a.cara( { sorriso: 1 }, 0, 3.4 ); a.de( 0, 1, () => { c.p.copy( p0 ).addScaledVector( d, .22 ); c.p.y += .15; c.r.set( 0, a.rumo, 0 ); c.s = .46 * F.passa( lim( a.b * 4 ) ) * pulsa( a.b, 1 ); } ); a.em( .02, () => a.som( 'grave', { pos: p0 } ) );
			a.em( 1, () => { c.s = 0; a.explode( p0.clone().setY( p0.y + .2 ), 1.35, { cor: BRASA } ); a.mundo.tempo?.congela?.( 4 ); k.chao.marca( 'rachadura', { pos: p0, raio: 2, dura: 6, entra: .06, sai: 2, brasa: .7, cor: a.T } ); for ( const x of a.alvos( p0, 2.8 ) ) { a.acerta( x, 48, { tipo: 'pesado', congela: 0, treme: 0, luz: 0, tam: .65, empurra: a.longe( x, p0, 1.6, 8.4 ) } ); a.efeito( x, 'voando', 1.6 ); a.rastro( x, 1.4, a.T[ 0 ] ); } a.rastro( q, 1.6, a.T[ 1 ], .16 ); } );
			a.de( 1, 3, ( t, dt ) => { v.lerpVectors( p0, z, t ); v.y += Math.sin( Math.PI * Math.min( 1, t ) ) * 3.1; if ( t >= 1 ) v.copy( z ); a.poe( q, v, t < 1 ); if ( dt ) k.fogo( a.osso( 'pelvis', w ), BRASA[ 0 ], BRASA[ 1 ], { n: 2, raio: .1, vel: [ .1, .6 ], tam: [ .06, .18 ], vida: [ .2, .45 ] } ); } );
			a.em( 3, () => { late( a, null, 1.2 ); a.mundo.treme?.( .9 ); a.mundo.tempo?.congela?.( 3 ); k.poeira( q.pos, { n: 40, forma: 2, radial: .94, vel: [ 2, 5 ] } ); k.chao.marca( 'onda', { pos: q.pos, raio: 3.6 * a.f, dura: 1, cor: a.T, forma: 'barras' } ); k.cacos.solta( 'asfalto', { n: 12, pos: q.pos, vel: [ 1.5, 4 ], tam: [ .02, .07 ] } ); a.area( q.pos, 2.5, 26, { forca: 4.5, sobe: 2.4, congela: 0 } ); } ); a.ate( 4.4 );

		} },

		// Reação em Cadeia: a caixinha marca um. Quando ele cai, estoura e o pavio corre até o próximo
		{ ocupa: 1.2, corta: false, palco: { dist: 2.4, duro: 1, haters: [ [ 1.9, .2, 'morre', 60 ], [ 3.2, - .9, 'morre', 55 ], [ 4.4, .5, 'morre', 55 ], [ 5.4, - .7, 'eterno' ] ], x: - 3, cam: { larg: 9, alt: 3.9, y: 1.2 }, usa( p ) { for ( const t of [ 2, 3 ] ) p.mundo.emBatidas( t - .5, () => p.bobos[ 0 ].vivo && p.bate( 'pesado', 1, p.bobos[ 0 ] ) ); } }, usa( a ) {

			let em = a.mira( 9 ); if ( ! em ) return false; const { k } = a, N = a.mundo.demo ? 12 : 20, [ c ] = caixas( a, 1 ), de = new THREE.Vector3(), ult = new THREE.Vector3(); let n = 0, pula = null, t0 = .55, anel = null; a.encara( em.pos ); a.pose( [ [ - .2, 'arremessa_prep', 'sai' ], [ .4, 'arremessa_prep' ], [ .62, 'arremessa', 'entra' ], [ 1.1, 'arremessa' ], [ 1.8, null ] ] ); a.cara( { sorriso: .7, bravo: .3 }, 0, 2 );
			const marca = () => { anel = k.chao.marca( 'area', { pos: em.pos, raio: 1.05, dura: N, entra: .2, sai: .2, cor: a.T, forma: 'barras', segue: () => em?.pos ?? ult } ); a.som( 'gruda', { pos: em.pos } ); k.estouros.estoura( { pos: a.osso( 'head', new THREE.Vector3(), em ).setY( em.pos.y + ( em.altura ?? 1.7 ) + .4 ), tam: .3, forma: 'barras', cor: a.T, dura: .5 } ); }; a.em( .55, () => a.osso( 'hand_r', de ) ); a.em( 1, marca );
			const boom = () => {

				const p = ult.clone().setY( ult.y + .8 ); n ++; if ( anel ) k.chao.some( anel, .1 ); c.s = 0; a.explode( p, .9 + n * .08, { cor: BRASA, som: null } ); a.som( 'explosao', { pos: p, tom: .8 + n * .1 } ); a.mundo.tempo?.congela?.( 2 ); a.palavra( `${ n }X`, p.clone().setY( p.y + 1.2 ), { tam: .32 + n * .05, cor: a.T[ ( n - 1 ) % 3 ], cor2: PRETO, dura: 1.2 } ); const perto = a.alvos( ult, 9 ).filter( x => x !== em && x.vivo !== false ); a.area( ult, 2.1, 40, { forca: 4, sobe: 3.4, congela: 0 } );
				const pr = perto.find( x => x.vivo !== false ) ?? perto[ 0 ]; if ( ! pr || n >= 6 ) { a.em( a.b + .6, () => a.acaba() ); em = null; return; } k.feixes.liga( 'cabo', { a: p, z: a.peito( pr ), larg: .09, cor: a.T[ 0 ], cor2: a.T[ 2 ], dura: 1, barriga: .5, sai: .3 } ); de.copy( p ); em = pr; t0 = a.b; a.em( a.b + .5, () => { if ( em ) marca(); } ); pula = null;

			};
			a.de( .55, N, () => { if ( ! em ) return; const b = a.b, t = lim( ( b - t0 ) / .45 ), alt = ( em.altura ?? 1.7 ); if ( em.vivo !== false ) ult.copy( em.pos ); w.copy( ult ).setY( ult.y + alt + .42 ); c.p.lerpVectors( de, w, F.dois( t ) ); if ( t < 1 ) c.p.y += Math.sin( t * Math.PI ) * .6; c.r.set( t < 1 ? t * 9 : 0, b * 1.4, Math.sin( b * Math.PI ) * .14 ); c.s = .40 * pulsa( b, b + 2 ); if ( em.vivo === false && b > 1 && pula === null ) { pula = Math.ceil( ( b + .05 ) * 2 ) / 2; a.em( pula, boom ); } } ); a.ate( N );

		} },

		// Implosão: uma caixinha pesada no meio, dois tempos puxando tudo para dentro, e o estouro
		{ ocupa: 1.6, corta: false, palco: { dist: 3, haters: [ [ 2, 1.2, 'eterno' ], [ 4.6, 1, 'eterno' ], [ 4.5, - 1.4, 'eterno' ], [ 2, - 1.5, 'eterno' ] ], x: - 2.6, cam: { larg: 8.4, alt: 4, y: 1.3 } }, usa( a ) {

			const { k } = a, l0 = a.alvos( a.quem.pos, 9 ), c0 = new THREE.Vector3(), R = 5.5, o = a.rec.bola, [ c ] = caixas( a, 1 ), de = new THREE.Vector3(); if ( l0.length ) { l0.forEach( x => c0.add( x.pos ) ); c0.divideScalar( l0.length ); } else c0.copy( a.frente( 3.4 ) ); a.encara( c0 ); c0.y = a.piso( c0.x, c0.z ); const alto = c0.y + 1.15;
			a.pose( [ [ - .2, 'arremessa_prep', 'sai' ], [ .4, 'arremessa_prep' ], [ .62, 'arremessa', 'entra' ], [ 1.1, 'puxa' ], [ 2.8, 'puxa' ], [ 3, 'explode', 'entra' ], [ 3.6, 'explode' ], [ 4.4, null ] ] ); a.cara( { bravo: .7, forca: .6 }, 0, 3.6 ); a.em( .55, () => { a.osso( 'hand_r', de ); a.som( 'joga' ); } ); a.de( .55, 3, () => { const b = a.b, t = lim( ( b - .55 ) / .45 ); c.p.lerpVectors( de, v.set( c0.x, alto, c0.z ), F.sai( t ) ); c.r.set( b * 3, b * 5, 0 ); c.s = ( .34 + .3 * t ) * ( b > 2.4 ? 1 - ( b - 2.4 ) * .9 : pulsa( b, 3 ) ); } );
			Object.assign( o.v, { c1: a.T[ 0 ], c2: a.T[ 2 ], forca: 0, tempo: 0 } ); o.v.toque.set( 0, 1, 0, 9 );
			a.em( 1, () => { a.som( 'implode', { pos: c0 } ); k.objeto( o, ( x, dt ) => { const b = a.b - 1; x.v.tempo += dt * 4; x.v.forca = lim( b * 4 ) * ( b > 2 ? 0 : 1 ); x.position.set( c0.x, alto, c0.z ); x.scale.setScalar( Math.max( .05, 1.35 * ( 1 - b / 2.15 ) * ( 1 + Math.sin( b * 30 ) * .03 ) ) ); return b >= 2 || ! a.vivo; } ); k.luzes.acende( { pos: v.set( c0.x, alto, c0.z ).clone(), cor: a.T[ 2 ], forca: 1, dura: 2.2, mestra: true } ); } );
			for ( let i = 0; i < 4; i ++ ) a.em( 1 + i * .5, () => { k.chao.marca( 'relogio', { pos: c0, raio: R * ( 1 - i * .2 ), dura: .6, entra: .05, sai: .5, cor: a.T, forca: .8 } ); a.som( 'grave', { pos: c0, tom: .7 + i * .15 } ); } );
			// tudo é sugado: poeira, faísca e gente
			a.de( 1, 3, ( t, dt, db ) => { if ( dt ) for ( let i = 0; i < 3; i ++ ) { const g = sorte( VOLTA ), r = sorte( 1.6, R ), y = sorte( .1, 2.2 ); v.set( c0.x + Math.cos( g ) * r, c0.y + y, c0.z + Math.sin( g ) * r ); w.set( c0.x, alto, c0.z ).sub( v ); const L = w.length(); w.divideScalar( L ); k.faisca.solta( { tipo: 'faisca', n: 2, pos: v, dir: w, abre: .06, vel: [ L * 2.2, L * 3 ], tam: [ .012, .026 ], vida: [ .28, .38 ], cor: a.T[ i ], forca: clima.luz.value, peso: 0 } ); if ( i === 0 ) k.po.solta( { tipo: 'po', n: 2, pos: v.setY( c0.y + .15 ), dir: w, abre: .2, vel: [ L * 1.2, L * 1.8 ], tam: [ .2, .5 ], vida: [ .4, .6 ], cor: PO, peso: - .2, chao: c0.y } ); } for ( const x of a.alvos( c0, R ) ) { if ( x.chefe ) continue; w.set( c0.x - x.pos.x, 0, c0.z - x.pos.z ); const L = w.length(); if ( L > .55 ) { w.multiplyScalar( Math.min( 1, db * ( .5 + t * 2.4 ) ) * ( 1 - .5 / L ) ); a.poe( x, v.copy( x.pos ).add( w ) ); } if ( x.vel ) { x.vel.x *= .8; x.vel.z *= .8; } } } );
			a.cada( 1, 2, 1, () => { for ( const x of a.alvos( c0, R ) ) { a.efeito( x, 'lento', 2, { fator: .3 } ); a.acerta( x, 8, { tipo: 'leve', carimbo: false, congela: 0, treme: .1, luz: 0, faisca: 6, som: null } ); } } );
			a.em( 3, () => { c.s = 0; const p = new THREE.Vector3( c0.x, c0.y + .8, c0.z ); a.mundo.tempo?.congela?.( 5 ); a.explode( p, 1.7, { cor: BRASA } ); k.tela.corre( a.T[ 0 ], .9 ); k.chao.marca( 'rachadura', { pos: c0, raio: 3, dura: 7, entra: .06, sai: 2, brasa: .8, cor: a.T } ); a.area( c0, 3.4, 92, { tipo: 'pesado', forca: 9, sobe: 5, congela: 0, tam: .75 } ); a.palavra( 'BUM!', p.clone().setY( p.y + 2 ), { tam: .6, cor: a.T[ 0 ], cor2: PRETO, dura: 1.4 } ); } ); a.ate( 4.6 );

		} }

	],

	// Supernova: a música some, a luz da rua cai num ponto só na mão dele, e no tempo forte volta tudo de uma vez
	especial: { ocupa: 6, corta: false, palco: { dist: 3, haters: [ [ 2.6, .6, 'eterno' ], [ 3.7, - 1.1, 'eterno' ], [ - 2.2, - .7, 'eterno' ], [ 4.7, .8, 'eterno' ] ], x: - 1.2, cam: { larg: 9.4, alt: 5, y: 1.7, max: 10 }, forte: 0 }, usa( a ) {

		const { k } = a, q = a.quem, M = a.mundo, N = M.demo ? 8 : 16, o = a.rec.bola, [ c ] = caixas( a, 1 ); let T = a.forte(); while ( T < 4 ) T += 4; const T0 = T - 4, p = new THREE.Vector3(); a.firme( 0, T + 1, .3 );
		a.pose( [ [ - .2, 'ergue', 'sai' ], [ T0 + .8, 'ergue' ], [ T0 + 1.6, 'encolhe', 'dois' ], [ T - .2, 'encolhe' ], [ T, 'explode', 'entra' ], [ T + 1.4, 'explode' ], [ T + 2, 'grita' ], [ T + 2.8, 'grita' ], [ T + 3.6, null ] ] ); a.cara( { bravo: .6, forca: 1 }, 0, T + 2 ); Object.assign( o.v, { c1: a.T[ 0 ], c2: a.T[ 2 ], forca: 0, tempo: 0 } ); o.v.toque.set( 0, 1, 0, 9 );
		a.em( T0 + .02, () => { M.musica?.abafa?.( 4 ); a.som( 'silencio' ); k.tela.apaga( .94, BREU ); a.corte( 'frente', { foco: a.osso( 'spine_03' ), dist: 2.3, batidas: 1.8, alto: 1 } ); k.luzes.acende( { pos: a.osso( 'spine_03' ).setY( q.pos.y + 1.6 ), cor: a.T[ 0 ], forca: .9, dura: 4.1, mestra: true } ); k.objeto( o, ( x, dt ) => { const b = a.b - T0; x.v.tempo += dt * 3; x.v.forca = lim( b * 2 ); x.position.copy( p ); x.scale.setScalar( Math.max( .04, .8 * ( 1 - F.dois( lim( b / 3.9 ) ) ) ) ); return b >= 4 || ! a.vivo; } ); } ); a.fim( () => k.tela.apaga( 0 ) );
		a.de( T0, T, ( t, dt ) => { a.osso( 'hand_l', v ); a.osso( 'hand_r', p ).lerp( v, .5 ).addScaledVector( a.dir, .16 ); p.y += .18 * ( 1 - t ); c.p.copy( p ); c.r.set( t * 9, t * 13, 0 ); c.s = .5 * ( 1 - t * .8 ); if ( ! dt ) return; for ( let i = 0; i < 2; i ++ ) { const g = sorte( VOLTA ), r = sorte( 2, 6 ); v.set( p.x + Math.cos( g ) * r, p.y + sorte( - .6, 2.6 ), p.z + Math.sin( g ) * r ); w.copy( p ).sub( v ); const L = w.length(); k.faisca.solta( { tipo: 'faisca', n: 2, pos: v, dir: w.divideScalar( L ), abre: .03, vel: [ L * 1.6, L * 2.2 ], tam: [ .010, .024 ], vida: [ .4, .55 ], cor: a.T[ i ], forca: clima.luz.value * .8, peso: 0 } ); } } );
		a.em( T, () => {

			c.s = 0; k.tela.apaga( 0 ); const s = q.pos.clone(), h = s.clone().setY( s.y + .9 ); M.tempo?.congela?.( 6 ); k.tela.clarao( a.T[ 0 ], .75 ); k.tela.corre( a.T[ 0 ], 1.4 ); a.explode( h, 2.6, { cor: BRASA, som: null, carimbo: 1.05 } ); a.som( 'supernova' ); M.treme?.( 2 ); k.luzes.acende( { pos: s.clone().setY( s.y + 3 ), cor: a.T[ 0 ], forca: 3.4 * a.f, dura: 1.8, mestra: true, alcance: 36 } ); for ( const [ R, f, d ] of [ [ 13, 'barras', 2.2 ], [ 9, 'aro', 1.5 ], [ 5, 'barras', 1 ] ] ) k.chao.marca( 'onda', { pos: s, raio: R, dura: d, cor: a.T, forma: f } );
			k.chao.marca( 'rachadura', { pos: s, raio: 6, dura: 12, entra: .1, sai: 3, brasa: 1, cor: a.T } ); k.cacos.solta( 'asfalto', { n: 50, pos: s, raio: 1.6, vel: [ 4, 11 ], tam: [ .05, .2 ], vida: [ 1.6, 3 ] } ); late( a, null, 2.4 ); for ( const x of a.alvos( s, 11 ) ) { a.acerta( x, 230, { tipo: 'especial', congela: 0, treme: 0, luz: 0, som: null, tam: .8, empurra: a.longe( x, s, 10, 6 ) } ); a.efeito( x, 'queimando', 8 ); a.rastro( x, 1.4, a.T[ 0 ], .18 ); }

		} );
		// brasas: caem devagar, uma leva por batida, e quem ficar embaixo queima
		a.cada( T + 1, N, 1, i => { const s = q.pos, f = 1 - i / N * .6; k.faisca.solta( { tipo: 'fogo', n: Math.round( 26 * f ), pos: v.set( s.x, s.y + 5, s.z ), raio: 6, forma: 1, dir: w.set( .1, - 1, .05 ), abre: .15, vel: [ 1, 2.2 ], tam: [ .03, .10 ], vida: [ 1.6, 2.4 ], cor: BRASA[ 0 ], cor2: BRASA[ 1 ], forca: clima.luz.value * .7, peso: .6, chao: s.y } ); const g = sorte( VOLTA ), r = sorte( 1.5, 5 ), z = new THREE.Vector3( s.x + Math.cos( g ) * r, 0, s.z + Math.sin( g ) * r ); z.y = a.piso( z.x, z.z ); k.chao.marca( 'queimado', { pos: z, raio: .7, dura: 4, entra: .1, sai: 2, forca: .8, cor: BRASA } ); k.luzes.acende( { pos: z.clone().setY( z.y + .3 ), cor: BRASA[ 0 ], forca: .4, dura: .8 } ); if ( i % 4 === 0 ) for ( const x of a.alvos( s, 8 ) ) a.efeito( x, 'queimando', 4 ); if ( i % 2 === 0 ) a.som( 'brasa', { pos: z } ); } ); a.ate( T + N + 1 ); a.ocupa = T + 2.6;

	} }

};
const BREU = new THREE.Color( .5, .35, .45 );
