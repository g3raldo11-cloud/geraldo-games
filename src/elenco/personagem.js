// Um personagem vivo: carrega o arquivo, troca os materiais, anima corpo, rosto e olhar.
import * as THREE from 'three/webgpu';
import { uniform, attribute } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CELULAR, LADO, encolhe, encolheJa } from './aparelho.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { MaterialPele, MaterialCabelo, MaterialPelo, MaterialBicho, MaterialOlho, MaterialCornea, MaterialTecido, MaterialArmadura, MaterialJoia, MaterialBoca, escalaUV } from './materiais.js';
import { CAMADA, RAIZ } from './comum.js';
import { equipa } from './equipa.js';
export { CAMADA, RAIZ };

const leitor = new GLTFLoader().setMeshoptDecoder( MeshoptDecoder ), imagens = new THREE.TextureLoader();
const suave = ( a, b, k, dt ) => a + ( b - a ) * ( 1 - Math.exp( - k * dt ) );
const lim = ( x, a, b ) => Math.min( b, Math.max( a, x ) );

let comuns = null;
function tecidosComuns() {

	if ( comuns ) return comuns;
	const T = n => { const t = imagens.load( `${RAIZ}assets/elenco/tecido/${CELULAR ? 'p/' : ''}${n}.webp`, t => encolheJa( t, LADO / 2 ) ); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
	comuns = Object.fromEntries( [ 'micropele', 'suor', 'la', 'sarja', 'popeline', 'jeans', 'poliester', 'malha', 'couro', 'hexa', 'pelo' ].map( n => [ n, T( n ) ] ) );
	return comuns;

}

// Expressão de descanso de cada um, por cima do rosto esculpido
const CARA = {
	neex: { sorriso: .22, piscar: .02 },
	b3nny: { surpresa: .10, sorriso: .06 },
	bennet: { bravo: .85, forca: .16 },
	geraldo: { sorriso: .16, bravo: .16 },
	stef: { bravo: .10, sorriso: .10, piscar: .02 },
	ripduck: { sorriso: .14, surpresa: .06 },
	nexus: { sorriso: .14, piscar: .04 },
	dollzita: { sorriso: .16 },
	souza: { bravo: .22 },
	joseph: { sorriso: .42, bravo: .40 },
	cavalo: { sorriso: .24 },
	daviangel: { sorriso: .22 },
	omnimark: { bravo: .10, sorriso: .16 }
};
const CARA_POSE = {
	neex: { sorriso: .55 }, b3nny: { sorriso: .8, surpresa: .2 }, bennet: { bravo: 1, forca: .8, boca: .55 }, geraldo: { sorriso: .5, bravo: .3 },
	stef: { sorriso: .45, bravo: .15 }, ripduck: { sorriso: .7, surpresa: .15 }, nexus: { sorriso: .75 }, dollzita: { sorriso: .7, surpresa: .2 }, souza: { bravo: .75, forca: .25, boca: .45 },
	joseph: { sorriso: .30, bravo: .85 }, cavalo: { sorriso: .9, boca: .2 }, daviangel: { sorriso: .65 }, omnimark: { sorriso: .85, bravo: .20 }
};

// Gargalhada que faz parte do movimento parado: de quando a quando (s), a cara e quantas vezes por segundo o queixo bate
const RISO = { joseph: { de: .28, ate: 3.1, cara: { riso: .95, sorriso: .10, bravo: .30 }, ritmo: 4.6 } };

// Cor dos fios: cabelo, pontas [cor, onde começa, onde termina], mechas marcadas e pelos do rosto
const FIO = {
	stef: { cor: [ .040, .0185, .0100 ], tinta: .60, brilho: .9, pelo: [ .017, .0088, .0056 ] },
	ripduck: { cor: [ .078, .0330, .0120 ], tinta: .72, brilho: .55, pelo: [ .026, .0135, .0072 ] },
	nexus: { cor: [ .0105, .0072, .0056 ], brilho: .8, ponta: [ [ .62, .165, .018 ], .60, .80 ], pelo: [ .0070, .0048, .0038 ], fosco: .6 },
	dollzita: { cor: [ .86, .075, .270 ], fosco: 1.25, ponta: [ [ .42, .150, .80 ], .34, .92 ], pelo: [ .075, .034, .036 ] },
	souza: { cor: [ .038, .0165, .0088 ], pelo: [ .034, .0145, .0078 ] },
	joseph: { cor: [ 1, .63, .150 ], tinta: .86, fosco: 2.5, brilho: .8, pelo: [ .020, .0105, .0062 ] },
	cavalo: { cor: [ .0145, .0092, .0066 ], brilho: .75, ponta: [ [ .030, .017, .010 ], .55, 1 ], tinta: .75 },
	daviangel: { cor: [ 1.0, .80, .46 ], fosco: 2.5, pelo: [ .115, .078, .048 ] },
	omnimark: { cor: [ .0125, .0135, .0175 ], brilho: .85, fosco: .7 }
};

// Pelo e couro dos bichos
const PELO = {
	nexus: { tile: .030, fosco: 2.5, brilho: .30, tinta: .72 },
	cavalo: { tile: .034, fosco: 2.1, brilho: .22, tinta: .70, rug: .50 },
	ripduck: { tile: .046, fosco: 2.1, brilho: .24, tinta: .60, rug: .46, furta: [ .030, .085, .46 ] }
};
const COURO = { nexus: { tile: .022, forca: .9 }, cavalo: { tile: .05, forca: .35 }, ripduck: { tile: .035, forca: .55, viva: 1.15 }, dollzita: { pano: 'popeline', tile: .040, forca: 1.1, viva: 1.40, tom: 1.62 } }; // boneca: tudo é pano

// Jeito de cada pano: trama de perto, relevo dela, quanto o fio aparece na cor, penugem e brilho
const PANO = {
	jeans: { trama: 'jeans', forca: .70, fio: .55, lanugem: .08, corLanugem: [ .6, .65, .8 ], brilho: .5 },
	sarja: { trama: 'sarja', forca: .50, fio: .45, lanugem: .10, corLanugem: [ .8, .8, .7 ], brilho: .5 },
	la: { trama: 'la', forca: .45, fio: .45, lanugem: .24, corLanugem: [ .42, .38, .55 ], brilho: .45 },
	malha: { trama: 'malha', forca: .40, fio: .30, lanugem: .14, corLanugem: [ .7, .7, .7 ], brilho: .45 },
	moletom: { trama: 'malha', tile: .30, forca: .42, fio: .30, lanugem: .38, corLanugem: [ .85, .80, .72 ], brilho: .38 },
	nylon: { trama: 'poliester', forca: .45, fio: .20, lanugem: .10, corLanugem: [ .6, .9, .7 ], brilho: .42 },
	cordura: { trama: 'sarja', tile: .20, forca: .75, fio: .45, lanugem: .06, brilho: .55 },
	popeline: { trama: 'popeline', forca: .40, fio: .22, brilho: .5 },
	flanela: { trama: 'la', tile: .22, forca: .40, fio: .30, lanugem: .32, corLanugem: [ .75, .62, .55 ], brilho: .4 },
	viscose: { trama: 'popeline', forca: .28, fio: .16, lanugem: .10, brilho: .7 },
	brocado: { trama: 'popeline', tile: .18, forca: .30, fio: .20, lanugem: .26, corLanugem: [ .62, .45, .85 ], brilho: .85 },
	seda: { trama: 'popeline', tile: .14, forca: .22, fio: .12, lanugem: .16, corLanugem: [ .8, .7, .9 ], brilho: 1 },
	meia: { trama: 'malha', tile: .18, forca: .60, fio: .40, lanugem: .16, brilho: .4 },
	lycra: { trama: 'poliester', tile: .15, forca: .55, fio: .30, brilho: .95, luz: 5 },
	couro: { trama: 'couro', tile: .12, forca: .85, fio: .45, brilho: 1 },
	brim: { trama: 'sarja', forca: .50, fio: .45, lanugem: .05, corLanugem: [ .9, .75, .3 ], brilho: .5, viva: 1.32, avesso: [ .006, .006, .007 ] },
	// uniforme de herói: tela elástica de hexágonos, luva e bota de pelica. liso: vale também para peça sem pintura
	traje: { trama: 'hexa', tile: .048, forca: .55, fio: .34, brilho: .55, viva: 1.38, tom: .90, liso: true },
	pelica: { trama: 'couro', tile: .10, forca: .60, fio: .35, brilho: .9, viva: 1.38, tom: .90, liso: true },
	bota: { trama: 'couro', tile: .12, forca: .50, fio: .26, brilho: .8, liso: true }
};
// Sol virado (graus) só para quem tem a arma entre a luz e o rosto
const SOL = { stef: { sol: 66, noite: 79 } };
// Folga entre a sola e o chão no arquivo de cada um (metros): aqui todo mundo pisa de verdade
const PISO = { neex: .0055, geraldo: .0056, ripduck: 0, nexus: 0, souza: .0052, cavalo: 0, daviangel: .0051, b3nny: .0056, bennet: .0068 };
const SAPATO = { stef: .16, nexus: .12, souza: .16, ripduck: .45, daviangel: .14, dollzita: .12, joseph: .02, cavalo: .35, omnimark: .12 };

// Letras do português → forma da boca
const BOCA = { a: 'fala_a', á: 'fala_a', ã: 'fala_a', â: 'fala_a', à: 'fala_a', e: 'fala_e', é: 'fala_e', ê: 'fala_e', i: 'fala_i', í: 'fala_i', y: 'fala_i', o: 'fala_o', ó: 'fala_o', õ: 'fala_o', ô: 'fala_o', u: 'fala_u', ú: 'fala_u', w: 'fala_u', m: 'fala_m', p: 'fala_m', b: 'fala_m', f: 'fala_f', v: 'fala_f', l: 'fala_l', n: 'fala_l', t: 'fala_l', d: 'fala_l', s: 'fala_s', z: 'fala_s', c: 'fala_s', ç: 'fala_s', x: 'fala_s', j: 'fala_s', g: 'fala_s', q: 'fala_e', k: 'fala_e', r: 'fala_r' };

export class Personagem {

	constructor( nome, dados, gltf ) {

		this.nome = nome; this.dados = dados; this.grupo = new THREE.Group(); this.grupo.name = nome;
		const [ cena = gltf.scene, companheiro = null ] = gltf.scene.children; this.modelo = cena; this.companheiro = companheiro; // quem luta ao lado dele vem no mesmo arquivo
		const x = cena.userData; this.escala = dados.escala ?? 1; this.altura = ( x.altura + ( x.flutua ?? 0 ) ) * this.escala; this.velocidade = x.velocidade * this.escala; this.postura = x.postura === 1; this.manter = .32; this.entrada = this.postura ? 'parado' : 'pose'; // movimento de quando ele é escolhido
		cena.scale.setScalar( this.escala ); cena.position.y -= ( PISO[ nome ] ?? 0 ) * this.escala; this.grupo.add( cena );
		this.osso = {}; this.malha = {}; this.texturas = new Set();
		cena.traverse( o => { if ( o.isBone ) this.osso[ o.name ] = o; if ( o.isMesh ) this.malha[ o.name ] = o; } );
		this.grupo.updateMatrixWorld( true ); this.repouso = {}; for ( const n in this.osso ) this.repouso[ n ] = this.osso[ n ].getWorldPosition( new THREE.Vector3() ).divideScalar( this.escala );
		this.boca = uniform( 0 ); this.racha = nome === 'b3nny' ? uniform( 0 ) : null; this.fator = 1; this.luz = {}; this.sol = SOL[ nome ] ?? {};
		this.movimentos = Object.fromEntries( gltf.animations.map( c => [ c.name, c ] ) ); this.material(); this.carga = equipa( this );
		this.rostos = Object.values( this.malha ).filter( m => m.morphTargetDictionary && Object.keys( m.morphTargetDictionary ).length );
		this.peso = {}; for ( const k in this.rostos[ 0 ].morphTargetDictionary ) this.peso[ k ] = 0;
		this.mixer = new THREE.AnimationMixer( cena ); this.clipes = {};
		for ( const c of gltf.animations ) { if ( c.name.startsWith( 'g_' ) ) continue; this.clipes[ c.name ] = [ this.mixer.clipAction( c ), this.mixer.clipAction( c.clone() ) ]; }
		this.frente = this.medeFrente(); this.giroMov = this.frente.parado;
		this.olhar = { x: 0, y: 0, ax: 0, ay: 0, prox: 0, cab: new THREE.Vector2() };
		this.pisca = { em: 1.2, t: - 1 }; this.t = 0; this.fala = null; this.modo = null; this.giro = 0; this.rumo = 0; this.depois = null; this.tremor = 0;
		this.age( 'parado', 0 );

	}

	static async carrega( nome, dados, aviso ) {

		tecidosComuns(); // no celular vem o corpo leve, o mesmo da luta
		const g = await new Promise( ( ok, erro ) => leitor.load( `${RAIZ}assets/${CELULAR ? 'jogo/leves' : 'elenco'}/${nome}.glb`, ok, e => aviso?.( e.total ? e.loaded / e.total : 0 ), erro ) );
		await encolhe( g.scene ); return new Personagem( nome, dados, g );

	}

	/** Mesmo que carrega, mas com o arquivo já baixado */
	static async deArquivo( nome, dados, dadosBrutos ) {

		tecidosComuns(); const g = await leitor.parseAsync( dadosBrutos, '' ); await encolhe( g.scene ); return new Personagem( nome, dados, g );

	}

	/** Tamanho extra por cima do natural (nascer, dobrar de tamanho) */
	cresce( f ) { this.fator = f; this.grupo.scale.setScalar( f ); }

	material() {

		const T = this.tecidos = tecidosComuns(), nome = this.nome, M = this.malha, fio = FIO[ nome ] ?? {}, x = this.modelo.userData;
		const mapas = m => { const a = m.material; for ( const k of [ 'map', 'normalMap', 'roughnessMap', 'emissiveMap' ] ) if ( a[ k ] ) { a[ k ].anisotropy = 8; this.texturas.add( a[ k ] ); } return { cor: a.map, normal: a.normalMap, orm: a.roughnessMap, luz: a.emissiveMap }; };
		// rosto: a altura do nariz e do peito vem do próprio esqueleto
		const cab = this.osso.head.getWorldPosition( new THREE.Vector3() ).divideScalar( this.escala );
		if ( ! M.olho_e ) this.meioOlhos = new THREE.Vector3( 0, x.medidas.olho[ 1 ], x.medidas.olho[ 2 ] ); // olho escondido (óculos, máscara): vale o ponto medido na cabeça
		const olhoY = M.olho_e ? M.olho_e.getWorldPosition( new THREE.Vector3() ).divideScalar( this.escala ).y : cab.y + x.medidas.olho[ 1 ];
		const voo = this.modelo.userData.flutua ?? 0; this.alturaOlho = ( olhoY + voo ) * this.escala; this.alturaCabeca = ( cab.y + voo ) * this.escala;

		for ( const [ n, m ] of Object.entries( M ) ) {

			m.layers.set( CAMADA ); m.castShadow = ! /cornea|olho|dentes|lingua$/.test( n ); m.receiveShadow = true; m.frustumCulled = false;
			const t = mapas( m ), esc = m.geometry.attributes.uv ? escalaUV( m.geometry ) : null; let novo;

			if ( n === 'cabeca' || n === 'corpo' || n === 'pescoco' ) { this.luz[ n ] = t.luz; novo = new MaterialPele( { ...t, poros: T.micropele, suor: T.suor }, { escala: esc, parte: n, rosto: olhoY - .032, peito: cab.y - .32, poros: n === 'cabeca' ? .75 : .9, racha: this.racha } ); }
			else if ( n.startsWith( 'olho_' ) || n.startsWith( 'cornea_' ) ) {

				m.geometry.computeBoundingSphere(); const l = n.slice( - 1 ), g = ( this.giroOlho ??= {} )[ l ] ??= uniform( new THREE.Matrix3() );
				const R = M[ 'olho_' + l ].geometry.boundingSphere ?? ( M[ 'olho_' + l ].geometry.computeBoundingSphere(), M[ 'olho_' + l ].geometry.boundingSphere );
				novo = n.startsWith( 'olho' ) ? new MaterialOlho( t, { giro: g, R: R.radius, palpebra: m.userData.palpebra } ) : new MaterialCornea( { giro: g, R: R.radius } );
				m.renderOrder = n.startsWith( 'cornea' ) ? 3 : 0;

			} else if ( n === 'cabelo' ) novo = new MaterialCabelo( { fios: t.cor }, { ...fio, balanco: .010, cheio: 1.0, corte: .46, solto: m.isSkinnedMesh } );
			else if ( n === 'cabelo_base' ) novo = new MaterialCabelo( { fios: t.cor }, { ...fio, balanco: .010, solido: .50, solto: m.isSkinnedMesh } );
			else if ( n === 'pelinhos' ) { novo = new MaterialCabelo( { fios: t.cor }, { cor: fio.pelo ?? [ .0095, .0058, .0040 ], rug: .6, suave: true, engrossa: .06, cheio: 1.2, fosco: .35, brilho: .45, tinta: .56 } ); m.renderOrder = 1; m.castShadow = false; }
			else if ( n === 'cilios' ) { novo = new MaterialCabelo( { fios: t.cor }, { cor: [ .005, .004, .0035 ], rug: .6, suave: true, engrossa: .08, cheio: 1.3, fosco: .3 } ); m.renderOrder = 4; }
			else if ( n === 'dentes' || n === 'lingua' ) { m.geometry.computeBoundingBox(); novo = new MaterialBoca( t.cor, { frente: m.geometry.boundingBox.max.z, aberta: this.boca, tom: n === 'lingua' ? [ .72, .46, .44 ] : undefined, rug: n === 'lingua' ? .35 : .2 } ); }
			else if ( n.endsWith( '__pelo' ) ) {

				const q = m.userData, nc = CELULAR ? Math.max( 7, Math.round( q.camadas * .55 ) ) : q.camadas, k = { ...PELO[ nome ], escala: esc, comp: q.pelo, camadas: nc }, mc = new MaterialPelo( { pelo: T.pelo }, { ...k, casca: true } ), s = this.malha[ n + '_fios' ] = m.isSkinnedMesh ? new THREE.SkinnedMesh( m.geometry, mc ) : new THREE.Mesh( m.geometry, mc );
				novo = new MaterialPelo( { pelo: T.pelo }, k ); if ( m.isSkinnedMesh ) s.bind( m.skeleton, m.bindMatrix ); if ( m.morphTargetDictionary ) { s.morphTargetDictionary = m.morphTargetDictionary; s.morphTargetInfluences = m.morphTargetInfluences; }
				s.name = n + '_fios'; s.count = nc; s.layers.set( CAMADA ); s.receiveShadow = true; s.frustumCulled = false; m.add( s );

			} else if ( n.endsWith( '__bicho' ) ) novo = new MaterialBicho( { couro: T[ COURO[ nome ]?.pano ?? 'couro' ] }, { escala: esc, fino: n.startsWith( 'palpebra' ), ...COURO[ nome ] } );
			else if ( n.includes( '__' ) ) {

				const pano = PANO[ n.split( '__' )[ 1 ] ], a = m.material;
				if ( n.endsWith( '__armadura' ) ) novo = new MaterialArmadura( t );
				else if ( n.endsWith( '__joia' ) ) novo = new MaterialJoia( t );
				else if ( n.endsWith( '__lente' ) ) novo = new THREE.MeshPhysicalNodeMaterial( { color: a.color, roughness: .05, clearcoat: 1, clearcoatRoughness: .02, iridescence: .55, iridescenceIOR: 1.7 } );
				else if ( pano && t.cor ) novo = new MaterialTecido( { ...t, trama: T[ pano.trama ] }, { ...pano, escala: esc } );
				else if ( pano?.liso ) novo = new MaterialTecido( { trama: T[ pano.trama ] }, { ...pano, escala: esc, cor: a.color.toArray(), rug: a.roughness } );
				else { novo = new THREE.MeshPhysicalNodeMaterial( { color: a.color, roughness: a.roughness, metalness: a.metalness, side: THREE.DoubleSide } ); novo.aoNode = attribute( 'color', 'vec4' ).r.clamp( 0, 1 ); }

			} else if ( n === 'blazer' ) novo = new MaterialTecido( { ...t, trama: T.la }, { escala: esc, forca: .55, fio: .55, lanugem: .30, corLanugem: [ .30, .36, .55 ], brilho: .45 } );
			else if ( n === 'calca' ) novo = new MaterialTecido( { ...t, trama: T.sarja }, { escala: esc, forca: .5, fio: .45, lanugem: .12, corLanugem: [ .9, .8, .62 ], brilho: .5 } );
			else if ( n === 'camisa' ) novo = new MaterialTecido( { ...t, trama: T.popeline }, { escala: esc, forca: .4, fio: .25, brilho: .5, corte: .5 } );
			else if ( n === 'jeans' ) novo = new MaterialTecido( { ...t, trama: T.jeans }, { escala: esc, forca: .7, fio: .55, lanugem: .08, corLanugem: [ .6, .65, .8 ], brilho: .5 } );
			else if ( n === 'short' ) novo = new MaterialTecido( { ...t, trama: T.poliester }, { escala: esc, forca: .45, fio: .35, lanugem: .10, corLanugem: [ .7, .7, .8 ], brilho: .8, corte: nome === 'bennet' ? .5 : 0 } );
			else if ( n === 'tenis_cabedal' ) novo = new MaterialTecido( { ...t, trama: T.malha }, { escala: esc, tile: .14, forca: nome === 'neex' ? .55 : SAPATO[ nome ] ?? .12, fio: nome === 'neex' ? .5 : .1, brilho: .7 } );
			else if ( n === 'tenis_sola' ) novo = new MaterialTecido( t, { escala: esc, brilho: 1 } );
			else if ( n.startsWith( 'tenis_' ) ) novo = new MaterialTecido( { trama: T.malha }, { escala: new THREE.Vector2( .3, .3 ), cor: FIO[ nome ] ? m.material.color.toArray() : [ .018, .018, .020 ], rug: .85, forca: .3 } );
			else if ( n === 'botao' ) { novo = new THREE.MeshPhysicalNodeMaterial( { color: 0x0b0c10, roughness: .32, clearcoat: .5 } ); }
			else if ( n === 'anel' ) { novo = new THREE.MeshPhysicalNodeMaterial( { color: 0xd9d9dd, roughness: .16, metalness: 1 } ); }
			else novo = m.material;

			novo.name = `${nome}_${n}`; m.material.dispose(); m.material = novo;

			if ( n === 'cabelo' ) { // segunda demão, transparente: pontas e bordas macias

				const ms = new MaterialCabelo( { fios: t.cor }, { ...fio, balanco: .010, cheio: .8, suave: true, engrossa: .10, solto: m.isSkinnedMesh } ), s = this.malha.cabelo_suave = m.isSkinnedMesh ? new THREE.SkinnedMesh( m.geometry, ms ) : new THREE.Mesh( m.geometry, ms );
				if ( m.isSkinnedMesh ) s.bind( m.skeleton, m.bindMatrix );
				s.name = 'cabelo_suave'; s.layers.set( CAMADA ); s.renderOrder = 2; s.receiveShadow = true; s.frustumCulled = false; m.add( s );

			}

		}

	}

	/** Cada movimento gravado olha para um lado: mede o rumo médio do peito para virar o corpo de frente */
	medeFrente() {

		if ( this.postura ) return { andar: 0, parado: 0, pose: 0 }; // pose desenhada à mão já olha para o lado certo
		const r = { andar: 0 }, f = new THREE.Vector3(), q = new THREE.Quaternion(), inv = this.grupo.getWorldQuaternion( new THREE.Quaternion() ).invert();
		for ( const m of [ 'parado', 'pose' ] ) {

			const a = this.clipes[ m ][ 0 ], d = a.getClip().duration; let x = 0, z = 0; a.reset().play();
			for ( let i = 0; i < 12; i ++ ) { a.time = d * ( i + .5 ) / 12; this.mixer.update( 0 ); this.osso.spine_03.updateWorldMatrix( true, false ); f.set( 0, 0, 1 ).applyQuaternion( this.osso.spine_03.getWorldQuaternion( q ).premultiply( inv ) ); x += f.x; z += f.z; }
			a.stop(); r[ m ] = Math.atan2( x, z ) * .9;

		}
		return r;

	}

	/** Empresta a pintura de luz do BENNET para a pele do B3NNY rachar */
	rachaCom( outro ) {

		for ( const n of [ 'cabeca', 'corpo' ] ) if ( outro.luz[ n ] ) this.malha[ n ].material.luzNode.value = outro.luz[ n ];

	}

	/** Reflexos do lugar onde ele está (capturados do próprio cenário) */
	ambiente( tex, forca = 1 ) {

		for ( const m of Object.values( this.malha ) ) { m.material.envMap = tex; m.material.envMapIntensity = forca; }
		for ( const m of this.carga?.mats ?? [] ) if ( m.isMeshStandardNodeMaterial ) { m.envMap = tex; m.envMapIntensity = forca; }

	}

	age( modo, tempo = .45 ) {

		if ( this.modo === modo && modo !== 'pose' ) return;
		const antes = this.acao, [ a, b ] = this.clipes[ modo ], nova = antes === a ? b : a;
		nova.reset(); nova.setLoop( modo === 'andar' ? THREE.LoopRepeat : THREE.LoopOnce, Infinity ); nova.clampWhenFinished = true; nova.setEffectiveWeight( 1 ).play();
		if ( antes ) { if ( tempo > 0 ) nova.crossFadeFrom( antes, tempo, false ); else antes.stop(); }
		this.acao = nova; this.modo = modo;

	}

	/** Mexe a boca enquanto a frase aparece. dur em segundos */
	diz( frase, dur ) {

		const l = [ ...frase.toLowerCase() ], q = dur / l.length, s = []; let ant = null;
		l.forEach( ( c, i ) => { const b = BOCA[ c ] ?? ( c === ' ' || c === 'h' ? null : 'fala_m' ); if ( b && b !== ant ) s.push( [ i * q, b ] ); if ( ! b && c !== 'h' ) s.push( [ i * q, null ] ); ant = b; } );
		this.fala = { t: 0, s, dur, i: 0 };

	}

	atualiza( dt, camera ) {

		this.t += dt; const clip = this.acao.getClip();
		// emenda: antes de acabar, começa a outra cópia do mesmo movimento
		if ( this.modo !== 'andar' && this.acao.time > clip.duration - .7 ) this.age( this.modo === 'pose' ? 'parado' : 'parado', .65 ), this.modo = 'parado';
		if ( this.modo === 'parado' && this.acao.time > clip.duration - .7 ) { this.modo = null; this.age( 'parado', .65 ); }
		this.mixer.update( dt );
		// captura de movimento: o rosto não fica virado para o lado. Pose desenhada: fica como foi desenhada
		this.manter = suave( this.manter, this.modo === 'andar' ? .55 : this.postura ? 1 : .32, 8, dt );
		if ( this.manter < .995 ) for ( const n of [ 'neck_01', 'head' ] ) { const b = this.osso[ n ]; if ( b ) { const e = new THREE.Euler().setFromQuaternion( b.quaternion, 'YXZ' ); e.y *= this.manter; b.quaternion.setFromEuler( e ); } }

		this.passeia( dt ); this.giroMov = suave( this.giroMov, this.frente[ this.modo ] ?? 0, 6, dt ); this.grupo.rotation.y = this.rumo + this.giro - this.giroMov;

		this.rosto( dt, camera ); this.carga?.passo( this.t );

	}

	/** Pede um movimento. Se ele está andando, primeiro vira para a frente e só então para */
	pede( modo ) {

		if ( this.modo === 'andar' && modo !== 'andar' ) this.depois = modo; else { this.depois = null; this.age( modo ); }

	}

	/** Andar de verdade: o corpo avança na velocidade dos pés, dando a volta na praça */
	passeia( dt ) {

		const P = this.grupo.position; this.rumo = Math.atan2( Math.sin( this.rumo ), Math.cos( this.rumo ) );
		if ( this.modo !== 'andar' ) { this.rumo = suave( this.rumo, 0, 5, dt ); return; }
		const k = this.escala * this.fator, R = 1.55 * Math.sqrt( k ), cz = - .2, w = lim( this.acao.getEffectiveWeight(), 0, 1 ), a = Math.atan2( P.x, P.z - cz ) + .75;
		const alvo = this.depois ? 0 : Math.atan2( Math.sin( a ) * R - P.x, Math.cos( a ) * R + cz - P.z ), d = Math.atan2( Math.sin( alvo - this.rumo ), Math.cos( alvo - this.rumo ) );
		this.rumo += lim( d * 3, - 1, 1 ) * ( this.depois ? 3 : 1.5 ) / Math.sqrt( k ) * w * dt;
		const v = this.velocidade * this.fator * w * dt; P.x += Math.sin( this.rumo ) * v; P.z += Math.cos( this.rumo ) * v;
		if ( this.depois && Math.abs( this.rumo ) < .4 ) { const m = this.depois; this.depois = null; this.age( m, .5 ); }

	}

	rosto( dt, camera ) {

		const O = this.olhar, cab = this.osso.head; cab.updateWorldMatrix( true, false );
		// para onde a câmera está, vista do pescoço (ou da própria cabeça, quando a pose já escolheu o rumo dela)
		const livre = this.postura && this.modo !== 'andar';
		const p = camera.getWorldPosition( new THREE.Vector3() ), olho = this.meioOlhos ? cab.localToWorld( this.meioOlhos.clone() ) : this.malha.olho_e.getWorldPosition( new THREE.Vector3() ).add( this.malha.olho_d.getWorldPosition( new THREE.Vector3() ) ).multiplyScalar( .5 );
		const d = p.clone().sub( olho ), pai = ( livre ? cab : cab.parent ).getWorldQuaternion( new THREE.Quaternion() ).invert(), dp = d.clone().applyQuaternion( pai ).normalize();
		const yaw = Math.atan2( dp.x, dp.z ), pit = Math.asin( lim( dp.y, - 1, 1 ) ), ve = Math.abs( yaw ) < 1.35 ? 1 : 0;
		// a cabeça acompanha um pouco
		const seg = livre ? .45 : 1, kx = lim( yaw, - .55, .55 ) * .78 * ve * seg, ky = lim( pit, - .35, .35 ) * .80 * ve * seg; O.cab.x = suave( O.cab.x, kx, 3.2, dt ); O.cab.y = suave( O.cab.y, ky, 3.2, dt );
		const q = new THREE.Quaternion().setFromEuler( new THREE.Euler( - O.cab.y, O.cab.x, 0, 'YXZ' ) ); if ( livre ) cab.quaternion.multiply( q ); else cab.quaternion.premultiply( q ); cab.updateWorldMatrix( false, true );
		// olhos: pulos rápidos entre pontos, quase sempre na câmera
		if ( ( O.prox -= dt ) < 0 ) { const foge = Math.random() < .22; O.sx = foge ? ( Math.random() - .5 ) * .34 : ( Math.random() - .5 ) * .045; O.sy = foge ? ( Math.random() - .5 ) * .16 : ( Math.random() - .5 ) * .03; O.prox = foge ? .4 + Math.random() * .7 : .7 + Math.random() * 2.2; }
		const dc = d.applyQuaternion( cab.getWorldQuaternion( new THREE.Quaternion() ).invert() ).normalize();
		const ax = lim( Math.atan2( dc.x, dc.z ) * ve + ( O.sx ?? 0 ), - .55, .55 ), ay = lim( Math.asin( lim( dc.y, - 1, 1 ) ) * ve + ( O.sy ?? 0 ), - .32, .30 );
		O.ax = suave( O.ax, ax, 34, dt ); O.ay = suave( O.ay, ay, 34, dt );
		if ( ! this.meioOlhos ) for ( const l of [ 'e', 'd' ] ) { const conv = l === 'e' ? - .02 : .02; const g = new THREE.Quaternion().setFromEuler( new THREE.Euler( - O.ay, O.ax + conv, 0, 'YXZ' ) ); this.malha[ 'olho_' + l ].quaternion.copy( g ); this.malha[ 'cornea_' + l ].quaternion.copy( g ); this.giroOlho[ l ].value.setFromMatrix4( new THREE.Matrix4().makeRotationFromQuaternion( g ) ); }

		// piscar
		const P = this.pisca; if ( ( P.em -= dt ) < 0 ) { P.t = 0; P.em = Math.random() < .16 ? .28 : 1.8 + Math.random() * 3.6; }
		let fecha = 0; if ( P.t >= 0 ) { P.t += dt; const a = P.t; fecha = a < .07 ? a / .07 : a < .10 ? 1 : a < .24 ? 1 - ( a - .10 ) / .14 : 0; if ( a > .24 ) P.t = - 1; }
		const alvo = { ...CARA[ this.nome ] }; if ( this.modo === 'pose' ) Object.assign( alvo, CARA_POSE[ this.nome ] ); if ( this.cara ) Object.assign( alvo, this.cara );
		const R = RISO[ this.nome ], tr = this.acao.time, rindo = R && ! this.fala && ! this.cara && this.modo === 'parado' && tr > R.de && tr < R.ate;
		if ( rindo ) { Object.assign( alvo, R.cara ); alvo.riso *= .88 + .12 * Math.sin( 2 * Math.PI * R.ritmo * tr ); }
		const F = this.fala; if ( F ) { F.t += dt; while ( F.i < F.s.length - 1 && F.s[ F.i + 1 ][ 0 ] <= F.t ) F.i ++; const b = F.s[ F.i ]?.[ 1 ]; if ( b ) alvo[ b ] = .82; if ( F.t > F.dur + .15 ) this.fala = null; }
		for ( const k in this.peso ) {

			if ( k.startsWith( 'piscar' ) ) { const b = lim( ( alvo.piscar ?? 0 ) - .10 - O.ay * .60, - .30, .6 ); this.peso[ k ] = b + ( 1 - b ) * fecha; } // a pálpebra acompanha o olhar
			else this.peso[ k ] = suave( this.peso[ k ], alvo[ k ] ?? 0, k.startsWith( 'fala' ) ? 22 : k === 'riso' ? 15 : 7, dt );

		}

		for ( const m of this.rostos ) for ( const k in this.peso ) { const i = m.morphTargetDictionary[ k ]; if ( i !== undefined ) m.morphTargetInfluences[ i ] = this.peso[ k ]; }
		const s = this.peso; this.boca.value = lim( s.boca + s.forca * .6 + s.fala_a * .7 + s.fala_e * .4 + s.fala_o * .5 + s.sorriso * .1 + ( s.riso ?? 0 ) * .9, 0, 1 );

	}

	descarta() {

		// devolve a memória da placa de vídeo: malhas, materiais e imagens deste personagem
		this.mixer.stopAllAction(); this.mixer.uncacheRoot( this.modelo ); this.grupo.removeFromParent(); this.carga?.descarta();
		for ( const m of Object.values( this.malha ) ) { m.geometry.dispose(); m.material.dispose(); m.skeleton?.dispose?.(); }
		for ( const t of this.texturas ) { t.dispose(); t.source?.data?.close?.(); }
		this.texturas.clear();

	}

}
