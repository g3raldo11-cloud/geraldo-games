// O Centro da Perdizes, em tamanho de verdade, dançando na batida.
import * as THREE from 'three/webgpu';
import { lights, reflector } from 'three/tsl';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { ritmo } from '../elenco/ritmo.js';
import { RAIZ, CAMADA } from '../elenco/comum.js';
import { carregaTexturas, PASSOS } from './texturas.js';
import { C, Ceu, HORAS, nevoa } from './luz.js';
import { SombraCidade, PosteDePerto } from './sombra.js';
import { materialPredio, materialChao, materialPintura, materialFolha, materialVidro, preparaPostes, ponto, POTENCIA, COR_POSTE } from './material.js';
import { Soltos } from './soltos.js';
import { fios } from './fios.js';
import { halos, poeira, materialVaza } from './noite.js';
import { Chao } from './chao.js';

export { HORAS };
export const CHAO = 2; // camada do chão com espelho
const REFLEXO = 3; // o que o espelho das poças enxerga (só versões leves)
const PASTA = `${RAIZ}assets/cidade/`, V = new THREE.Vector3(), FRENTE = new THREE.Vector3( 0, 0, 1 ), baixa = async ( u, como ) => { const r = await fetch( PASTA + u ); if ( ! r.ok ) throw Error( `não baixou ${u} (${r.status})` ); return como === 'json' ? r.json() : new Uint8Array( await r.arrayBuffer() ); };

/** abre um pedaço comprimido: dois blocos de dados por ponto e a lista de triângulos */
export function abrePedaco( b, i, q ) {

	const a = new Uint8Array( q.nv * 16 ), c = new Uint8Array( q.nv * 16 ), d = new Uint8Array( q.ni * 4 ), [ ta, tb, ti ] = q.t; MeshoptDecoder.decodeVertexBuffer( a, q.nv, 16, b.subarray( i, i + ta ) ); MeshoptDecoder.decodeVertexBuffer( c, q.nv, 16, b.subarray( i + ta, i + ta + tb ) ); MeshoptDecoder.decodeIndexBuffer( d, q.ni, 4, b.subarray( i + ta + tb, i + ta + tb + ti ) );
	const A = new THREE.InterleavedBuffer( new Uint16Array( a.buffer ), 8 ), B = new THREE.InterleavedBuffer( c, 16 ), g = new THREE.BufferGeometry(), at = ( n, b, k, o ) => g.setAttribute( n, new THREE.InterleavedBufferAttribute( b, k, o, true ) ), I = new Uint32Array( d.buffer );
	at( 'position', A, 3, 0 ); at( 'posao', A, 4, 0 ); at( 'dado', A, 4, 4 ); at( 'tinta', B, 4, 0 ); at( 'normal', B, 3, 4 ); at( 'norma', B, 4, 4 ); at( 'dir', B, 4, 8 ); at( 'jeito', B, 4, 12 ); g.setIndex( new THREE.BufferAttribute( q.nv < 65536 ? new Uint16Array( I ) : I, 1 ) );
	const e = q.un / 65535, f = 1 * e, p = v => v.map( ( x, k ) => ( x - q.o[ k ] ) * e ); g.boundingBox = new THREE.Box3( new THREE.Vector3( ...p( q.mn ) ).subScalar( f ), new THREE.Vector3( ...p( q.mx ) ).addScalar( f ) ); g.boundingSphere = g.boundingBox.getBoundingSphere( new THREE.Sphere() ); return g;

}

export class Cidade {

	static async cria( renderer, { hora = 'sol', qualidade = 1, aviso } = {} ) { const c = new Cidade( renderer, qualidade ); await c.monta( hora, aviso ); return c; }

	constructor( renderer, qualidade ) {

		this.r = renderer; this.q = qualidade; this.cena = new THREE.Scene(); this.cena.name = 'cidade'; this.jogador = new THREE.Vector3(); this.lugares = {}; this.perto = new Map(); this.pedidos = 0; this.vivos = []; this.raioPerto = qualidade >= .9 ? 62 : qualidade >= .6 ? 46 : 30;

	}

	async monta( hora, aviso ) {

		let feito = 0; const total = PASSOS + 5, passo = () => aviso?.( Math.min( 1, ++ feito / total ) ), conta = p => p.then( x => { passo(); return x; } ), h = HORAS[ hora ]; this.ceu = new Ceu();
		const [ dados, base, sol, tx, tCeu ] = await Promise.all( [ conta( baixa( 'cidade.json', 'json' ) ), conta( baixa( 'base.bin' ) ), conta( baixa( 'solidos.bin' ) ), carregaTexturas( this.q, passo ), conta( this.ceu.baixa( h.ceu ) ), MeshoptDecoder.ready ] );
		this.dados = dados; this.tx = tx; this.chaoC = new Chao( { relevo: dados.relevo, quadras: dados.quadras, limites: dados.limites, solidos: new Float32Array( sol.buffer ), circulos: dados.circulos } );
		this.luzes(); this.postes = new PosteDePerto( dados.lampadas, this.cena, COR_POSTE, POTENCIA * Math.PI, this.q ); preparaPostes( dados.lampadas, dados.limites, this.postes.no ); const so = lights( [ this.sol ] ); this.mat = { predio: materialPredio( tx, so ), chao: materialChao( tx, so ), pintura: materialPintura( tx, so ), solto: materialPredio( tx, so, true ), folha: materialFolha( tx, so ), vidro: materialVidro(), vaza: materialVaza( ponto ) };
		const refl = this.refl = reflector( { resolutionScale: this.q >= .9 ? .5 : this.q >= .6 ? .35 : .22, bounces: false, generateMipmaps: true } ); this.cena.add( refl.target ); this.mat.molhado = materialChao( tx, so, refl );
		this.pedacos( dados, base ); this.quebraveis = new Soltos( this, dados, this.modelos ); this.vivos.push( this.quebraveis ); this.cena.add( fios( dados, this.chaoC ), halos( dados.lampadas ), poeira( Math.round( 700 * this.q ) ) ); this.cena.add( this.ceu.malha ); this.ceu.malha.layers.enable( REFLEXO ); this.cena.fogNode = nevoa(); this.lugaresDe( dados ); this.mapaDe( dados ); this.jogador.copy( this.lugares.inicio.pos );
		this.hora = hora; this.h = { ...h }; this.ceu.poe( 'A', h, tCeu ); this.ceu.k = 0; this.poeLuz( h ); await this.carregaPerto( this.jogador ); passo();

	}

	luzes() { const s = this.sol = new THREE.DirectionalLight( 0xffffff, 1 ); s.castShadow = true; s.layers.enableAll(); s.name = 'sol'; this.sombra = new SombraCidade( s, this.q ); s.shadow.shadowNode = this.sombra; this.cena.add( s, s.target ); }

	malha( g, q, m, camada = 0 ) { const o = new THREE.Mesh( g, m ), e = 65535 / q.un; o.position.fromArray( q.o ); o.scale.setScalar( e ); o.layers.set( camada ); o.updateMatrixWorld(); o.matrixAutoUpdate = false; o.receiveShadow = true; o.castShadow = true; return o; }

	pedacos( d, base ) {

		this.celas = []; this.pisos = []; this.modelos = {}; const longe = new Map(), M = this.mat; for ( const q of d.pecas ) {

			if ( q.k === 'm' ) { this.modelos[ q.c ] = { g: abrePedaco( base, q.i, q ), q }; continue; }
			if ( q.k === 'p' ) { this.celas.push( { q, caixa: new THREE.Box3( new THREE.Vector3( ...q.mn ), new THREE.Vector3( ...q.mx ) ), malha: null, usada: 0 } ); continue; }
			const o = this.malha( abrePedaco( base, q.i, q ), q, q.k === 'c' ? M.chao : q.k === 'd' ? M.pintura : q.k === 'g' ? M.vaza : M.predio, q.k === 'l' ? 0 : CHAO ); if ( q.k !== 'l' ) o.castShadow = false; if ( q.k === 'd' ) o.renderOrder = 1; if ( q.k === 'g' ) { o.renderOrder = 2; o.receiveShadow = false; } if ( q.k === 'c' ) this.pisos.push( o ); if ( q.k === 'l' ) { longe.set( q.c, o ); o.layers.enable( REFLEXO ); } o.name = q.k + ( q.c || '' ); this.cena.add( o );

		}
		for ( const c of this.celas ) c.longe = longe.get( c.q.c );

	}

	/** busca os pedaços detalhados em volta de um ponto e espera chegarem */
	carregaPerto( p, raio = this.raioPerto ) { return Promise.all( this.celas.filter( c => ! c.malha && c.caixa.distanceToPoint( p ) < raio ).map( c => this.pega( c ) ) ); }

	pega( c ) { return c.vem ??= ( async () => { this.pedidos ++; try { const g = abrePedaco( await baixa( c.q.f + '.bin' ), 0, c.q ); if ( this.morta ) return; c.malha = this.malha( g, c.q, this.mat.predio ); c.malha.visible = false; c.malha.name = c.q.f; this.cena.add( c.malha ); } finally { this.pedidos --; c.vem = null; } } )(); }

	/** troca longe por perto conforme a câmera anda */
	niveis( olho ) {

		const agora = performance.now(); for ( const c of this.celas ) { const d = c.caixa.distanceToPoint( olho ), R = this.raioPerto; if ( d < R + 40 && ! c.malha && ! c.vem && this.pedidos < 3 ) this.pega( c ).catch( () => {} ); const v = c.malha && d < ( c.malha.visible ? R + 6 : R ); if ( c.malha ) { c.malha.visible = !! v; if ( v ) c.usada = agora; else if ( d > 230 && agora - c.usada > 2e4 ) { this.cena.remove( c.malha ); c.malha.geometry.dispose(); c.malha = null; } } if ( c.longe ) { const k = c.longe.layers; v ? k.disable( 0 ) : k.enable( 0 ); d < 150 ? k.enable( REFLEXO ) : k.disable( REFLEXO ); } }

	}

	lugaresDe( d ) { for ( const [ id, l ] of Object.entries( d.lugares ) ) { const p = new THREE.Vector3( l.x, this.chaoC.chao( l.x, l.z ), l.z ); for ( let i = 0; i < 4 && this.chaoC.empurra( p, .6, 1.8 ); i ++ ); p.y = this.chaoC.chao( p.x, p.z ); this.lugares[ id ] = { nome: l.nome, pos: p, rumo: l.rumo || 0, raio: l.raio || 6 }; } }

	mapaDe( d ) { this.mapa = { ruas: d.ruas, predios: d.predios, areas: d.areas, limites: d.limites }; }

	// ───────────── hora do dia

	/** aplica uma hora (ou a mistura de duas) em todas as luzes */
	poeLuz( h ) {

		C.sol.value.set( ...h.dir ).normalize(); C.corSol.value.setRGB( ...h.cor ); C.forcaSol.value.setRGB( ...h.cor ).multiplyScalar( h.sol ); this.sol.color.setRGB( ...h.cor ); this.sol.intensity = h.sol; this.sol.position.copy( C.sol.value ).multiplyScalar( 50 ); C.poste.value = h.poste; C.janela.value = h.janela; C.molhado.value = h.mol; C.noite.value = h.noite ?? ( h.nome === 'Noite' ? 1 : 0 ); C.ar.value = h.ar; C.corAr.value.setRGB( ...h.corAr );
		const k = h.sol * Math.max( .05, C.sol.value.y ) * .55 / Math.PI, n = C.noite.value, ceu = [ .42, .55, .80 ].map( v => v * h.ceuF * ( 1 - n * .9 ) * .55 ); C.chaoLuz.value.setRGB( ...[ .30, .235, .185 ].map( ( a, i ) => a * ( h.cor[ i ] * k * 1.9 + ceu[ i ] ) + h.poste * [ .05, .032, .018 ][ i ] ) ); this.r.toneMappingExposure = h.exp; this.sombra.anda( this.jogador, C.sol.value, true );
		this.pmrem ??= new THREE.PMREMGenerator( this.r ); this.rtAmb = this.pmrem.fromScene( this.ceu.cenaAmb, 0, .1, 60, this.rtAmb ? { size: 256, renderTarget: this.rtAmb } : { size: 256 } ); this.cena.environment = this.rtAmb.texture; this.ambiente = this.rtAmb.texture;

	}

	async mudaHora( hora, segundos = 0 ) {

		const h = HORAS[ hora ], t = await this.ceu.baixa( h.ceu ); if ( this.troca ) { this.ceu.poe( 'A', HORAS[ this.troca.hora ], this.ceu.ceus[ HORAS[ this.troca.hora ].ceu ] ); } const de = { ...this.h }; this.ceu.poe( 'B', h, t );
		this.troca = { de, para: { ...h, noite: h.nome === 'Noite' ? 1 : 0 }, hora, t: 0, dura: Math.max( 0, segundos ), espera: 0 }; de.noite ??= de.nome === 'Noite' ? 1 : 0; if ( ! segundos ) this.passaHora( 1 ); else return new Promise( ok => this.troca.fim = ok );

	}

	passaHora( dt ) {

		const T = this.troca; if ( ! T ) return; T.t += dt; const k = T.dura ? Math.min( 1, T.t / T.dura ) : 1, e = k * k * ( 3 - 2 * k ), m = ( a, b ) => a + ( b - a ) * e, l = ( a, b ) => a.map( ( v, i ) => m( v, b[ i ] ) ), h = { ...T.para }; T.espera -= dt;
		if ( k < 1 && T.espera > 0 ) return; T.espera = .06; for ( const c of [ 'sol', 'ceuF', 'exp', 'poste', 'janela', 'mol', 'ar', 'noite' ] ) h[ c ] = m( T.de[ c ], T.para[ c ] ); for ( const c of [ 'cor', 'corAr', 'dir' ] ) h[ c ] = l( T.de[ c ], T.para[ c ] ); this.ceu.k = e;
		if ( k >= 1 ) { this.ceu.poe( 'A', HORAS[ T.hora ], this.ceu.ceus[ HORAS[ T.hora ].ceu ] ); this.ceu.k = 0; this.hora = T.hora; this.troca = null; T.fim?.(); } this.h = h; this.poeLuz( h );

	}

	// ───────────── a cada quadro

	segue( alvo ) { this.alvo = alvo; if ( alvo ) this.jogador.copy( alvo ); }

	atualiza( dt, camera ) {

		C.batida.value = ( ritmo.n % 4096 ) + ritmo.fase; C.golpe.value = ritmo.golpe; C.tempo.value = ( C.tempo.value + dt ) % 7200; if ( this.troca ) this.passaHora( dt );
		if ( this.alvo ) this.jogador.copy( this.alvo ); else if ( camera ) { camera.getWorldPosition( this.jogador ); this.jogador.y = Math.min( this.jogador.y, this.chaoC.piso( this.jogador.x, this.jogador.z ) + 1 ); }
		C.centro.value.copy( this.jogador ); this.espelha( camera ); this.sombra.anda( this.jogador, C.sol.value ); this.postes.atualiza( dt, this.jogador, C.poste.value ); this.niveis( camera ? camera.getWorldPosition( V ) : this.jogador ); for ( const v of this.vivos ) v.atualiza( dt, camera );

	}

	/** o espelho das poças acompanha a ladeira onde o jogador está; de dia ele nem é desenhado */
	espelha( camera ) {

		const mo = C.molhado.value > .001; if ( mo !== this.estaMolhado ) { this.estaMolhado = mo; for ( const o of this.pisos ) o.material = mo ? this.mat.molhado : this.mat.chao; } if ( ! mo || ! camera ) return;
		const t = this.refl.target, p = this.jogador, c = this.chaoC, y = c.terreno( p.x, p.z ), e = 6; V.set( ( c.terreno( p.x - e, p.z ) - c.terreno( p.x + e, p.z ) ) / ( 2 * e ), 1, ( c.terreno( p.x, p.z - e ) - c.terreno( p.x, p.z + e ) ) / ( 2 * e ) ).normalize(); t.position.set( p.x, y + .02, p.z ); t.quaternion.setFromUnitVectors( FRENTE, V ); t.updateMatrixWorld(); this.refl.reflector.getVirtualCamera( camera ).layers.mask = 1 << REFLEXO | 1 << CAMADA;

	}

	chao( x, z, y ) { return this.chaoC.chao( x, z, y ); }
	empurra( pos, raio, altura ) { return this.chaoC.empurra( pos, raio, altura ); }
	raio( origem, dir, dist ) { return this.chaoC.raio( origem, dir, dist ); }
	quebra( pos, raio, forca = 1 ) { return this.quebraveis ? this.quebraveis.quebra( pos, raio, forca ) : 0; }

	descarta() { this.morta = true; for ( const v of this.vivos ) v.descarta?.(); this.sombra.dispose(); this.postes.descarta(); this.cena.traverse( o => { o.geometry?.dispose(); if ( o.material ) for ( const m of [ o.material ].flat() ) m.dispose(); } ); for ( const t of [ this.tx.cor, this.tx.rel, this.tx.art, this.tx.ruido, this.tx.folha, ...Object.values( this.ceu.ceus ) ] ) t.dispose(); this.rtAmb.dispose(); this.pmrem.dispose(); this.cena.clear(); }

}
