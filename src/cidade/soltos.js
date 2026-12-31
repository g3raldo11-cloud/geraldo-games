// Tudo que é cópia de um modelo: árvores, carros, barracas, mesas, caixas de som. Escolhe a cada passo quem aparece
// de perto, quem aparece na versão leve e o que já foi quebrado; os cacos caem com peso e somem depois.
import * as THREE from 'three/webgpu';
import { ritmo } from '../elenco/ritmo.js';
import { PERTO } from './sombra.js';

const ARVORE = new Set( [ 'oiti', 'ipe', 'rosa', 'palmeira' ] ), CARRO = new Set( [ 'hatch', 'seda', 'caminhonete', 'paredao', 'perua' ] ), PLANTA = new Set( [ 'moita', 'hibisco', 'capim' ] ), MIUDO = new Set( [ 'papelao', 'cone', 'cavalete', 'lixeira', 'tambor', 'caixote', 'banco', 'cadeira', 'mesa', 'xripa', 'xlasca', 'xchapa', 'xbola' ] );
const BAILA = { oiti: 1, ipe: 1, rosa: 1, palmeira: 1, hatch: 2, seda: 2, caminhonete: 2, paredao: 2, perua: 2, cone: 3, caixote: 3, papelao: 3, lixeira: 3, tambor: 3, cadeira: 3, mesa: 3, som: 4, barraca: 5, moita: 6, hibisco: 6, capim: 6, cavalete: 7 };
const CACO = { // o que cada coisa vira: [ caco, quantos, cor (- 1 = a da cópia) ]
	barraca: [ [ 'xripa', 12, '#7a5230' ], [ 'xlasca', 12, - 1 ], [ 'xbola', 20, '#f0a018' ], [ 'xchapa', 5, '#e8e2d2' ] ], mesa: [ [ 'xlasca', 9, - 1 ], [ 'xripa', 4, - 1 ], [ 'xlasca', 4, '#7a3d12' ] ], cadeira: [ [ 'xlasca', 7, - 1 ], [ 'xripa', 4, - 1 ] ], caixote: [ [ 'xripa', 9, '#b98a52' ], [ 'xbola', 9, '#f29a16' ] ], papelao: [ [ 'xchapa', 6, '#a87a48' ] ], cone: [ [ 'xlasca', 6, '#f0531c' ], [ 'xlasca', 2, '#f2efe8' ] ],
	som: [ [ 'xchapa', 9, '#23262b' ], [ 'xripa', 6, '#2f2a2a' ], [ 'xlasca', 6, - 1 ], [ 'xbola', 2, '#777777' ] ], cavalete: [ [ 'xripa', 6, '#7a5230' ], [ 'xlasca', 4, '#ffc21a' ] ], lixeira: [ [ 'xlasca', 9, '#e36a1c' ], [ 'xchapa', 5, '#efeadf' ] ], tambor: [ [ 'xchapa', 8, - 1 ] ], vidro: [ [ 'xlasca', 26, '#bfe3e6' ] ]
};
const COR = new THREE.Color(), Q = new THREE.Quaternion(), Y = new THREE.Vector3( 0, 1, 0 ), W = new THREE.Vector3(), rnd = ( a, b ) => a + Math.random() * ( b - a );

/** cópias de um modelo: uma chamada de desenho para todas */
class Copias {

	constructor( geos, mats, n, sombra = true ) {

		const at = k => { const a = new THREE.InstancedBufferAttribute( new Float32Array( n * k ), k ); a.setUsage( THREE.DynamicDrawUsage ); return a; }; this.pos = at( 4 ); this.giro = at( 4 ); this.cor = at( 4 ); this.n = 0; this.max = n;
		this.malhas = geos.map( ( { g, q }, i ) => { const o = new THREE.InstancedBufferGeometry(); for ( const [ k, a ] of Object.entries( g.attributes ) ) o.setAttribute( k, a ); o.setIndex( g.index ); o.setAttribute( 'iPos', this.pos ); o.setAttribute( 'iGiro', this.giro ); o.setAttribute( 'iCor', this.cor ); o.instanceCount = 0; const m = new THREE.Mesh( o, mats[ i ] ), e = 65535 / q.un; m.position.fromArray( q.o ); m.scale.setScalar( e ); m.updateMatrixWorld(); m.matrixAutoUpdate = false; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.visible = false; m.name = q.c; const id = q.c.split( '.' )[ 0 ]; if ( ! PLANTA.has( id ) && ! MIUDO.has( id ) ) m.layers.enable( 3 ); if ( sombra ) m.layers.enable( PERTO ); return m; } );

	}

	zera() { this.n = 0; }
	poe( o ) { const i = this.n ++ * 4, p = this.pos.array, g = this.giro.array, c = this.cor.array; p[ i ] = o.x; p[ i + 1 ] = o.y; p[ i + 2 ] = o.z; p[ i + 3 ] = o.e; g[ i ] = o.qx; g[ i + 1 ] = o.qy; g[ i + 2 ] = o.qz; g[ i + 3 ] = o.qw; c[ i ] = o.r; c[ i + 1 ] = o.g; c[ i + 2 ] = o.b; c[ i + 3 ] = o.f; }
	pronto() { for ( const m of this.malhas ) { m.geometry.instanceCount = this.n; m.visible = this.n > 0; } if ( this.n ) for ( const a of [ this.pos, this.giro, this.cor ] ) { a.clearUpdateRanges(); a.addUpdateRange( 0, this.n * 4 ); a.needsUpdate = true; } }

}

export class Soltos {

	constructor( cid, dados, geo ) {

		this.cid = cid; this.chao = cid.chaoC; this.tipos = new Map(); this.onde = new THREE.Vector3( 1e9, 0, 0 ); this.quebrados = []; this.vivos = []; this.fx = this.fz = 0; this.ouvintes = new Set(); const M = cid.mat, cores = dados.cores.map( c => new THREE.Color( c ) ), lista = new Map(), q = cid.q;
		dados.soltos.forEach( ( [ id, x, y, z, rumo, esc, cor, circ ], i ) => { const o = { id, x, y, z, e: esc, qx: 0, qy: Math.sin( rumo / 2 ), qz: 0, qw: Math.cos( rumo / 2 ), r: cores[ cor ].r, g: cores[ cor ].g, b: cores[ cor ].b, f: ( ( i * 5 ) % 32 ) / 32 + ( BAILA[ id ] || 0 ), cor, circ, rumo }; if ( ! lista.has( id ) ) lista.set( id, [] ); lista.get( id ).push( o ); } );
		const copias = ( ids, n, sombra ) => { const g = ids.filter( i => geo[ i ] ); return g.length ? new Copias( g.map( i => geo[ i ] ), g.map( i => /\.f\d?$/.test( i ) ? M.folha : M.solto ), n, sombra ) : null; }, leve = q < .6, k = Math.min( 1.6, cid.ficha.longe / 56 ), m = .55 + .45 * q;
		// de perto para longe: [ modelos, até quantos metros, entra na sombra de perto ]. No celular não existe o primeiro nível do computador
		const escada = id => ARVORE.has( id ) ? leve ? [ [ [ id + '.f1' ], 24 * k, 1 ], [ [ id + '.f2' ], 420 * k, 1 ] ] : [ [ [ id, id + '.f' ], 46 * m, 1 ], [ [ id + '.f1' ], 200 * m, 1 ], [ [ id + '.f2' ], 900, 0 ] ]
			: CARRO.has( id ) ? leve ? [ [ [ id + '.1' ], 85 * k, 1 ] ] : [ [ [ id ], 34 * m, 1 ], [ [ id + '.1' ], 190, 1 ] ] : PLANTA.has( id ) ? leve ? [ [ [ id + '.f1' ], 24 * k, 0 ] ] : [ [ [ id + '.f' ], 20 * m, 1 ], [ [ id + '.f1' ], 62, 0 ] ]
				: geo[ id + '.1' ] ? leve ? [ [ [ id + '.1' ], ( MIUDO.has( id ) ? 34 : 90 ) * k, 1 ] ] : [ [ [ id ], ( MIUDO.has( id ) ? 24 : 40 ) * m, 1 ], [ [ id + '.1' ], MIUDO.has( id ) ? 85 : 220, 1 ] ] : [ [ [ id ], leve ? 34 * k : 70, 1 ] ];
		this.todos = leve ? 20 : 30; this.sol = leve ? 84 : 140; for ( const [ id, l ] of lista ) { const t = { id, l, volta: ARVORE.has( id ) || CARRO.has( id ) ? this.sol : this.todos, niveis: escada( id ).map( ( [ ids, d, s ] ) => ( { d: d * d, c: copias( ids, l.length, s ) } ) ).filter( n => n.c ) }; for ( const n of t.niveis ) for ( const m of n.c.malhas ) cid.cena.add( m ); this.tipos.set( id, t ); }
		// vitrines: vidro inteiro que estilhaça
		this.vidros = dados.vidros.map( ( [ x, y, z, rumo, w, h ], i ) => ( { id: 'vidro', x, y, z, rumo, w, h, f: i } ) ); this.vidraca = this.fazVidros( M.vidro ); cid.cena.add( this.vidraca );
		this.cacos = new Map(); for ( const k of [ 'xripa', 'xlasca', 'xchapa', 'xbola' ] ) { const c = new Copias( [ geo[ k ] ], [ M.solto ], 140 ); for ( const m of c.malhas ) cid.cena.add( m ); this.cacos.set( k, c ); }

	}

	fazVidros( mat ) { const g = new THREE.PlaneGeometry( 1, 1 ), m = new THREE.InstancedMesh( g, mat, this.vidros.length ); m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false; m.renderOrder = 3; m.name = 'vitrines'; this.poeVidros( m ); return m; }
	poeVidros( m = this.vidraca ) { const M4 = new THREE.Matrix4(), s = new THREE.Vector3(); let n = 0; for ( const v of this.vidros ) if ( ! v.morto ) m.setMatrixAt( n ++, M4.compose( W.set( v.x, v.y, v.z ), Q.setFromAxisAngle( Y, v.rumo ), s.set( v.w, v.h, 1 ) ) ); m.count = n; m.instanceMatrix.needsUpdate = true; }

	/** refaz as listas quando a câmera anda ou vira: perto entra tudo (a sombra precisa), longe só o que está na frente */
	arruma( olho, fx = 0, fz = 0 ) {

		for ( const t of this.tipos.values() ) { const N = t.niveis, n = N.length, v2 = t.volta * t.volta, fim = N[ n - 1 ].d; for ( const k of N ) k.c.zera(); for ( const o of t.l ) { if ( o.morto ) continue; const dx = o.x - olho.x, dz = o.z - olho.z, d = dx * dx + dz * dz; if ( d >= fim || d > v2 && dx * fx + dz * fz < Math.sqrt( d ) * .40 ) continue; for ( let i = 0; i < n; i ++ ) if ( d < N[ i ].d ) { N[ i ].c.poe( o ); break; } } for ( const k of N ) k.c.pronto(); }

	}

	quebra( pos, raio, forca = 1 ) {

		let n = 0; const mata = ( o, onde, r ) => { o.morto = true; o.volta = 75; this.quebrados.push( o ); if ( o.circ !== undefined ) this.chao.moveis.add( - 1 - o.circ ); this.solta( o, pos, forca ); n ++; for ( const f of this.ouvintes ) f( { tipo: o.id, pos: new THREE.Vector3( o.x, o.y, o.z ), forca } ); void onde; void r; };
		for ( const t of this.tipos.values() ) { if ( ! CACO[ t.id ] ) continue; const r = this.cid.dados.modelos[ t.id ]?.raio || .4; for ( const o of t.l ) if ( ! o.morto && Math.abs( pos.y - o.y ) < raio + 2 && Math.hypot( o.x - pos.x, o.z - pos.z ) < raio + r * .7 ) mata( o ); }
		let v = 0; for ( const o of this.vidros ) if ( ! o.morto ) { const c = Math.cos( o.rumo ), s = Math.sin( o.rumo ), dx = pos.x - o.x, dz = pos.z - o.z, u = Math.max( - o.w / 2, Math.min( o.w / 2, dx * c - dz * s ) ), d = dx * s + dz * c; if ( Math.hypot( dx * c - dz * s - u, d ) < raio && Math.abs( pos.y - o.y ) < raio + 1.4 ) { mata( o ); v ++; } } if ( v ) this.poeVidros(); if ( n ) this.onde.set( 1e9, 0, 0 ); return n;

	}

	solta( o, pos, forca ) {

		const cx = this.cid.dados.modelos[ o.id ]?.caixa || [ o.w / 2, .05, o.h ], c = Math.cos( o.rumo ), s = Math.sin( o.rumo ), k = Math.min( 2.2, .7 + forca * .5 ); for ( const [ id, qtd, cor ] of CACO[ o.id ] ) for ( let i = 0; i < qtd; i ++ ) {

			if ( this.vivos.length > 420 ) this.vivos.shift(); const u = rnd( - 1, 1 ) * cx[ 0 ], d = rnd( - 1, 1 ) * cx[ 1 ], x = o.x + u * c + d * s, z = o.z - u * s + d * c, y = o.id === 'vidro' ? o.y + rnd( - .5, .5 ) * o.h : o.y + rnd( .15, 1 ) * cx[ 2 ]; if ( cor !== - 1 ) COR.set( cor );
			const dx = x - pos.x, dz = z - pos.z, l = Math.hypot( dx, dz ) || 1, f = rnd( 1.4, 4.6 ) * k, b = rnd( .75, 1.2 ); this.vivos.push( { t: id, x, y, z, e: rnd( .7, 1.45 ), qx: 0, qy: 0, qz: 0, qw: 1, giro: new THREE.Quaternion().setFromEuler( new THREE.Euler( rnd( 0, 6 ), rnd( 0, 6 ), rnd( 0, 6 ) ) ), eixo: new THREE.Vector3( rnd( - 1, 1 ), rnd( - 1, 1 ), rnd( - 1, 1 ) ).normalize(), va: rnd( 4, 15 ), vx: dx / l * f + rnd( - 1, 1 ), vy: rnd( 1.8, 5.2 ) * k, vz: dz / l * f + rnd( - 1, 1 ), r: ( cor === - 1 ? o.r : COR.r ) * b, g: ( cor === - 1 ? o.g : COR.g ) * b, b: ( cor === - 1 ? o.b : COR.b ) * b, f: Math.random(), vida: rnd( 6, 10 ), chao: this.chao.piso( x, z ) } );

		}

	}

	atualiza( dt, camera ) {

		const olho = camera ? W.setFromMatrixPosition( camera.matrixWorld ) : W.copy( this.cid.jogador ); const e = camera?.matrixWorld.elements, fk = e ? Math.hypot( e[ 8 ], e[ 10 ] ) || 1 : 1, fx = e ? - e[ 8 ] / fk : 0, fz = e ? - e[ 10 ] / fk : 0; if ( Math.abs( olho.x - this.onde.x ) + Math.abs( olho.z - this.onde.z ) > 3 || fx * this.fx + fz * this.fz < .985 ) { this.onde.copy( olho ); this.fx = fx; this.fz = fz; this.arruma( olho, fx, fz ); }
		// o que quebrou volta quando ninguém está olhando de perto
		if ( this.quebrados.length ) { const j = this.cid.jogador; let v = false, m = false; this.quebrados = this.quebrados.filter( o => { o.volta -= dt; if ( o.volta > 0 || Math.hypot( o.x - j.x, o.z - j.z ) < 45 ) return true; o.morto = false; if ( o.circ !== undefined ) this.chao.moveis.delete( - 1 - o.circ ); o.id === 'vidro' ? v = true : m = true; return false; } ); if ( v ) this.poeVidros(); if ( m ) this.onde.set( 1e9, 0, 0 ); }
		if ( ! this.vivos.length && ! this.tinha ) return; this.tinha = this.vivos.length > 0; for ( const c of this.cacos.values() ) c.zera(); const salto = ritmo.golpe > .93 ? 1 : 0;
		this.vivos = this.vivos.filter( o => { o.vida -= dt; if ( o.vida <= 0 ) return false; if ( ! o.parado ) { o.vy -= 13 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.giro.premultiply( Q.setFromAxisAngle( o.eixo, o.va * dt ) ); const h = o.chao + .02; if ( o.y < h ) { o.y = h; if ( Math.abs( o.vy ) < 1.1 ) { o.parado = true; o.giro.setFromAxisAngle( Y, o.va ); } o.vy *= - .34; o.vx *= .62; o.vz *= .62; o.va *= .5; o.chao = this.chao.piso( o.x, o.z ); } } else if ( salto && o.vida > 2 && Math.random() < .3 ) { o.parado = false; o.vy = rnd( .9, 1.5 ); o.va = rnd( 1, 5 ); } // no golpe da música os cacos pulam
			o.qx = o.giro.x; o.qy = o.giro.y; o.qz = o.giro.z; o.qw = o.giro.w; const e = o.e; o.e = e * Math.min( 1, o.vida ); const c = this.cacos.get( o.t ); if ( c.n < c.max ) c.poe( o ); o.e = e; return true; } ); for ( const c of this.cacos.values() ) c.pronto();

	}

}
