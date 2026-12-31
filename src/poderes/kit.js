// A caixa de peças: tudo o que um poder pode usar. Criada uma vez, reaproveitada sempre.
import * as THREE from 'three/webgpu';
import { CAMADA, CELULAR, CAPRICHO, clima, batida, ritmo, lim } from './comum.js';
import { Luzes } from './luzes.js';
import { Particulas } from './particulas.js';
import { Estouros } from './estouros.js';
import { Chao } from './chao.js';
import { Fitas, Feixes } from './fitas.js';
import { Vultos } from './vultos.js';
import { Cacos } from './cacos.js';
import { Letras } from './letras.js';
import { Tela } from './tela.js';
import { Corpo } from './corpo.js';

export class Kit {

	constructor( mundo ) {

		this.mundo = mundo; const g = this.grupo = new THREE.Group(); g.name = 'poderes'; mundo.cena.add( g );
		this.movel = CELULAR; const q = CAPRICHO;
		this.altura = ( x, z, y ) => mundo.cidade?.chao?.( x, z, y ) ?? 0;
		this.luzes = new Luzes( g ); this.po = new Particulas( g, Math.round( 1400 * q ), { lit: true, luzes: { no: this.luzes.no, quantas: this.luzes.quantas }, ordem: 5 } ); this.faisca = new Particulas( g, Math.round( 5200 * q ), { ordem: 8 } ); this.po.ganho = this.faisca.ganho = q;
		this.estouros = new Estouros( g ); this.chao = new Chao( g, this.altura ); this.fitas = new Fitas( g ); this.feixes = new Feixes( g ); this.vultos = new Vultos( g ); this.cacos = new Cacos( g, this.altura ); this.letras = new Letras( g ); this.tela = new Tela( g, mundo.tela ); this.corpo = new Corpo();
		this.perto = []; this.objetos = []; this.rapidez = 1; this.r = mundo.renderer ?? null; // rapidez 0: poeira e cacos param no ar
		if ( ! this.r ) { const o = this.sonda = new THREE.Mesh( new THREE.PlaneGeometry( 1e-4, 1e-4 ), new THREE.MeshBasicNodeMaterial( { transparent: true, opacity: 0 } ) ); o.frustumCulled = false; o.layers.set( CAMADA ); o.onBeforeRender = r => { this.r = r; o.visible = false; }; g.add( o ); }

	}

	/** Poeira levantada do chão. A cor segue a terra vermelha ou o cinza da rua */
	poeira( pos, { n = 26, raio = .3, vel = [ .8, 2.6 ], tam = [ .28, .8 ], vida = [ .6, 1.4 ], cor = TERRA, dir, abre = .9, forma = 1, radial = .8, peso = - .35, cor2 = CINZA, ate } = {} ) { this.po.solta( { tipo: 'po', n: Math.ceil( n * 1.5 ), pos, raio, vel, tam: [ tam[ 0 ] * .8, tam[ 1 ] * .85 ], vida, cor, cor2, dir, abre, forma, radial, peso, chao: this.altura( pos.x, pos.z, pos.y + .5 ), ate } ); }
	fumaca( pos, o = {} ) { this.po.solta( { tipo: 'fumaca', n: 18, pos, raio: .2, vel: [ .3, 1.1 ], tam: [ .4, 1.1 ], vida: [ .9, 2 ], cor: FUMACA, cor2: FUMACA2, peso: - .8, chao: this.altura( pos.x, pos.z, pos.y + .5 ), ...o } ); }
	/** Faíscas: forca multiplica a cor da tinta até virar luz */
	faiscas( pos, cor, o = {} ) { this.faisca.solta( { tipo: 'faisca', n: 30, pos, vel: [ 2, 8 ], tam: [ .012, .030 ], vida: [ .18, .55 ], cor, forca: clima.luz.value * 1.5, peso: 9, chao: this.altura( pos.x, pos.z, pos.y + .5 ), ...o } ); }
	brilhos( pos, cor, o = {} ) { this.faisca.solta( { tipo: 'brilho', n: 16, pos, vel: [ .3, 1.4 ], tam: [ .02, .07 ], vida: [ .5, 1.3 ], cor, forca: clima.luz.value, peso: - .4, ...o } ); }
	fogo( pos, cor, cor2, o = {} ) { this.faisca.solta( { tipo: 'fogo', n: 20, pos, vel: [ .5, 2 ], tam: [ .10, .30 ], vida: [ .3, .8 ], cor, cor2, forca: clima.luz.value * .8, peso: - 3, ...o } ); }
	figuras( pos, figura, cor, o = {} ) { this.faisca.solta( { tipo: 'icone', figura, n: 10, pos, vel: [ .8, 3 ], tam: [ .06, .15 ], vida: [ .7, 1.5 ], cor, forca: clima.tinta.value, peso: 1.4, ...o } ); }
	pixels( pos, cor, o = {} ) { this.faisca.solta( { tipo: 'pixel', n: 40, pos, vel: [ 1, 5 ], tam: [ .02, .055 ], vida: [ .5, 1.1 ], cor, forca: clima.tinta.value, peso: 8, chao: this.altura( pos.x, pos.z, pos.y + .5 ), ...o } ); }

	/** Um objeto 3D que entra em cena num poder. passo( o, dt, db ) → true quando acabou */
	objeto( o, passo ) { this.grupo.add( o ); o.visible = true; const x = { o, passo, vivo: true }; this.objetos.push( x ); return x; }

	atualiza( dt, camera, lutadores ) {

		const b0 = this.b0 ?? batida.b, b = batida.b, db = lim( b - b0, 0, 1 ), golpe = Math.exp( - ritmo.fase * 5 ); this.b0 = b; clima.le( this.mundo.cena, this.r, dt );
		this.esquenta(); this.luzes.atualiza( db, lutadores, this.perto ); this.estouros.atualiza( db, camera ); this.chao.atualiza( db, golpe ); this.fitas.atualiza( dt ); this.feixes.atualiza( db, dt ); this.vultos.atualiza( db, dt ); this.letras.atualiza( db, dt, camera ); this.tela.atualiza( db, dt, camera );
		for ( let i = this.objetos.length - 1; i >= 0; i -- ) { const x = this.objetos[ i ]; if ( ! x.vivo || x.passo( x.o, dt, db ) ) { x.vivo = false; x.o.visible = false; x.o.removeFromParent(); this.objetos.splice( i, 1 ); } }
		const d = dt * this.rapidez; this.cacos.atualiza( d ); if ( d > 0 || this.po.fila || this.faisca.fila ) { this.po.atualiza( d, this.r ); this.faisca.atualiza( d, this.r ); }

	}

	/** Some com tudo o que ficou de um poder. em batidas: quanto demora para apagar */
	limpa( em = .25 ) { for ( const o of this.chao.l ) this.chao.some( o, em ); for ( const o of this.feixes.l ) this.feixes.apaga( o, em ); for ( const o of this.vultos.l ) this.vultos.some( o, em ); this.letras.some( this.letras.l, em ); for ( const o of this.estouros.l ) { o.v.preso = false; } for ( const x of this.objetos ) { x.vivo = false; } for ( const x of this.luzes.l ) if ( x.fixa ) this.luzes.apaga( { x, id: x.id }, em ); this.tela.limpa(); this.cacos.limpa(); this.rapidez = 1; }

	/**
	 * Prepara a placa de vídeo antes da luta: cada material que o personagem usa é desenhado uma vez, do tamanho de um grão, um pouco por quadro.
	 * Assim nenhum programa é montado no meio de um golpe. Os objetos da ficha entram junto.
	 */
	aquece( ficha, S ) {

		const f = this.frio ??= [], poe = o => { if ( o && ! o.quente ) { o.quente = true; f.push( { o } ); } }; for ( const p of [ this.estouros, this.chao, this.feixes, this.vultos ] ) for ( const n in p.mats ) { const m = p.mats[ n ], id = p === this.vultos ? S?.geo.uuid : 'q'; if ( ( m.quente ??= {} )[ id ] || p === this.vultos && ! S ) continue; m.quente[ id ] = true; f.push( { p, m, S } ); }
		for ( const n in this.cacos.l ) poe( this.cacos.l[ n ].malha ); for ( const o of [ this.po.malha, this.faisca.malha, this.fitas.malha, this.tela.escuro, this.tela.pb, this.tela.claro, this.tela.riscos ] ) poe( o ); if ( this.letras.l[ 0 ].geometry?.attributes.position || this.letras.modelo( this.letras.l[ 0 ] ) ) poe( this.letras.l[ 0 ] );
		for ( const x of Object.values( ficha ?? {} ) ) { const o = x?.isObject3D ? x : x?.l?.[ 0 ]?.isObject3D && x.pega ? x.l[ 0 ] : x?.g?.isObject3D ? x.g : null; poe( o ); } this.porQuadro = Math.max( 1, Math.ceil( f.length / 40 ) );

	}
	esquenta() {

		for ( const x of this.morno ?? [] ) { const o = x.o; if ( x.escala ) o.scale.copy( x.escala ); if ( x.fora && ! this.objetos.some( y => y.o === o ) ) o.removeFromParent(); if ( ! x.fora && ! o.v?.vivo ) o.visible = x.via; } this.morno = null; if ( ! this.frio?.length ) return; this.morno = [];
		for ( let i = 0; i < this.porQuadro && this.frio.length; i ++ ) { const x = this.frio.shift(); let o = x.o; if ( x.p === this.vultos ) { o = this.vultos.pega( x.S ); o.material = x.m; o.bind( x.S.esqueleto, PARADA ); } else if ( x.p ) { const z = x.p.l[ 0 ]; o = new THREE.Mesh( z.geometry, x.m ); o.v = {}; o.frustumCulled = false; o.layers.mask = z.layers.mask; o.renderOrder = z.renderOrder; } else if ( this.objetos.some( y => y.o === o ) ) continue; const fora = ! o.parent, via = o.visible; if ( fora ) this.grupo.add( o ); const m = { o, fora, via, escala: x.o && ! fora ? null : o.scale.clone() }; if ( m.escala ) o.scale.setScalar( 1e-4 ); o.visible = true; this.morno.push( m ); }

	}

	descarta() { for ( const p of [ this.luzes, this.po, this.faisca, this.estouros, this.chao, this.fitas, this.feixes, this.vultos, this.cacos, this.letras, this.tela ] ) p.descarta(); this.sonda?.geometry.dispose(); this.grupo.removeFromParent(); }

}
const PARADA = new THREE.Matrix4();
export const TERRA = new THREE.Color( .50, .27, .17 ), CINZA = new THREE.Color( .46, .43, .40 ), FUMACA = new THREE.Color( .30, .29, .30 ), FUMACA2 = new THREE.Color( .55, .54, .55 ), BRANCO = new THREE.Color( 1, 1, 1 );
