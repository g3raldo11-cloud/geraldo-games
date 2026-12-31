# deixa o jogo abrir mais rápido: python3 carrega_rapido.py <pasta da fonte>
# tudo é baixado ao mesmo tempo, a placa de vídeo monta os efeitos em paralelo e a luta abre só com o que ela usa na hora
import re, sys, pathlib
R = pathlib.Path(sys.argv[1])
def troca(arq, *pares):
    p = R / arq; s = p.read_text()
    for a, b in pares:
        n = s.count(a); assert n == 1, f'{arq}: achei {n} vezes: {a[:90]!r}'
        s = s.replace(a, b)
    p.write_text(s)
def novo(arq, texto): (R / arq).write_text(texto)

# ───────────── 1. efeitos da imagem: todos ao mesmo tempo
novo('src/elenco/ensaio.js', """// Ensaio do quadro: passa a imagem inteira sem desenhar nada, só para descobrir quais efeitos ela usa. A placa de vídeo monta todos ao mesmo tempo.
// Sem isto o primeiro quadro montava um de cada vez, com a página parada.
const espera = s => new Promise( ok => setTimeout( ok, s * 1000 ) );

/** r: quem desenha. cena: onde estão as luzes. desenha: a função que faz o quadro. volta: refaz na hora a imagem que estava na tela */
export async function ensaia( r, cena, desenha, volta ) {

	const b = r.backend, monta = b.createRenderPipeline, lista = []; r.updateFrame( 0 ); b.createRenderPipeline = ( o, p ) => monta.call( b, o, p ?? lista ); b.draw = () => {};
	try { desenha(); } finally { b.createRenderPipeline = monta; delete b.draw; cena.traverse( o => { if ( o.shadow ) o.shadow.needsUpdate = true; } ); r.updateFrame( 0 ); } // as sombras do ensaio saíram vazias
	volta?.(); await Promise.race( [ Promise.all( lista ), espera( 60 ) ] );

}

/** Daqui em diante efeito novo é montado em segundo plano: a peça aparece quando ele fica pronto, em vez de o jogo parar. r.obra.naHora: o que é desenhado uma vez só (captura de luz) não pode esperar */
export function semTravar( r ) {

	const b = r.backend, monta = b.createRenderPipeline, obra = r.obra = { falta: 0, naHora: 0 };
	b.createRenderPipeline = ( o, p ) => { if ( p || obra.naHora || o.object.isQuadMesh ) return monta.call( b, o, p ?? null ); const l = []; monta.call( b, o, l ); for ( const x of l ) { obra.falta ++; x.finally( () => obra.falta -- ); } };

}
""")

# ───────────── 2. arquivos: um caminho só para tudo, que começa antes do jogo e guarda no aparelho
novo('src/elenco/porta.js', """// Imagem baixada pelo three passa pelo mesmo caminho dos outros arquivos: aproveita o que o cedo.js já está trazendo ou guardou no aparelho.
import { ImageLoader } from 'three/webgpu';

const comum = ImageLoader.prototype.load;
ImageLoader.prototype.load = function ( url, ok, anda, erro ) {

	if ( /^(blob|data):/.test( url ) ) return comum.call( this, url, ok, anda, erro );
	fetch( ( this.path ?? '' ) + url ).then( r => { if ( ! r.ok ) throw Error( r.status ); return r.blob(); } ).then( b => {

		const u = URL.createObjectURL( b ), fim = f => x => { URL.revokeObjectURL( u ); f?.( x ); }; comum.call( new ImageLoader( this.manager ), u, fim( ok ), anda, fim( erro ) );

	}, () => comum.call( this, url, ok, anda, erro ) );

};
""")
novo('src/cidade/celas.js', """// Quais quarteirões aparecem de perto de um lugar. O jogo e o cedo.js usam a mesma conta.
import { fichaDe } from '../elenco/aparelho.js';

/** até onde cada nível de detalhe aparece, em metros: detalhado e leve. No celular o detalhado nunca é baixado */
export const raios = q => [ q >= .9 ? 62 : q >= .6 ? 46 : 0, fichaDe( q ).longe ];

/** arquivos dos quarteirões em volta de um lugar do mapa */
export function pertoDe( mapa, lugar, q ) {

	const [ rp, rl ] = raios( q ), C = new Map(), l = mapa.lugares[ lugar ] ?? mapa.lugares.inicio, s = new Set();
	for ( const x of mapa.pecas ) if ( x.k === 'p' || x.k === 'l' ) { let c = C.get( x.c ); if ( ! c ) C.set( x.c, c = { x0: Infinity, z0: Infinity, x1: - Infinity, z1: - Infinity } ); c.x0 = Math.min( c.x0, x.mn[ 0 ] ); c.z0 = Math.min( c.z0, x.mn[ 2 ] ); c.x1 = Math.max( c.x1, x.mx[ 0 ] ); c.z1 = Math.max( c.z1, x.mx[ 2 ] ); c[ x.k ] = x.f; }
	for ( const c of C.values() ) { const d = Math.hypot( Math.max( c.x0 - l.x, 0, l.x - c.x1 ), Math.max( c.z0 - l.z, 0, l.z - c.z1 ) ); if ( c.p && d < rp ) s.add( c.p ); if ( c.l && d < Math.min( 110, rl + 12 ) ) s.add( c.l ); }
	return [ ...s ];

}
""")
novo('src/cedo.js', """// Primeiro código do jogo, antes de todo o resto: pede os arquivos da página de uma vez, guarda no aparelho o que já veio e, no menu, adianta os da luta.
// A marca de cada arquivo (self.__marcas, feita na montagem) só muda quando o conteúdo muda: atualizar o jogo não faz baixar de novo o que está igual.
// Se qualquer coisa aqui falhar, a página baixa do jeito comum.
import { LEVE, CAPRICHO } from './elenco/aparelho.js';
import { CAMADAS } from './cidade/camadas.js';
import { pertoDe } from './cidade/celas.js';

const M = self.__marcas ?? {}, LUTA = document.currentScript?.dataset.pagina === 'luta', RAIZ = new URL( 'assets/', document.baseURI ).href, busca = window.fetch.bind( window ), vindo = new Map(), falta = new Set(), espera = ms => new Promise( ok => setTimeout( ok, ms ) );
const chave = n => `${RAIZ}${n}?v=${M[ n ]}`, nome = u => { try { const h = new URL( u, document.baseURI ).href; return h.startsWith( RAIZ ) ? h.slice( RAIZ.length ).split( /[?#]/ )[ 0 ] : ''; } catch { return ''; } };

// ───────────── o que cada página usa

const PRIMEIRA = 'monumento'; // lugar da primeira missão
const corpo = id => LEVE ? `jogo/leves/${id}.glb` : `elenco/${id}.glb`, panos = [ 'micropele', 'suor', 'la', 'sarja', 'popeline', 'jeans', 'poliester', 'malha', 'couro', 'hexa', 'pelo' ].map( n => `elenco/tecido/${LEVE ? 'p/' : ''}${n}.webp` );
const rua = hora => [ 'cidade/cidade.json', 'cidade/base.bin', 'cidade/solidos.bin', `ceu/${hora}.hdr`, `cidade/${LEVE ? 'p/' : ''}folhas.webp`, 'cidade/chao.webp', ...[ 0, 1, 2, 3 ].map( i => `cidade/p/arte${i}.webp` ), ...CAMADAS.flatMap( c => [ `cidade/p/${c.id}_c.webp`, `cidade/p/${c.id}_r.webp` ] ) ];
const luta = ( id, hora ) => [ ...rua( hora ), corpo( id ), `jogo/golpes/${id}.glb`, 'jogo/haters/movimentos.bin', 'jogo/haters/m09.glb', 'jogo/haters/f08.glb', 'inimigos/anonimo.webp', 'inimigos/anonima.webp', 'poderes/letras.json', ...panos ];
const PISO = 'patterned_concrete_pavers', praca = [ 'ceu/sol.hdr', 'luz/sol.webp', ...Object.keys( M ).filter( n => n.startsWith( 'mod/p/' ) || n.startsWith( 'tex/p/' ) && ( LEVE || ! n.includes( PISO ) ) || ! LEVE && n.startsWith( `tex/${PISO}/` ) ), ...panos ];

// ───────────── guardado no aparelho

const abreCofre = async () => { const c = await caches.open( 'hate-rush' ), tem = new Set(); for ( const r of await c.keys() ) { const n = nome( r.url ); if ( r.url === chave( n ) ) tem.add( n ); else c.delete( r ); } return { c, tem }; };
const cofre = Promise.race( [ abreCofre(), espera( 1500 ).then( () => null ) ] ).catch( () => null ); // aparelho que demora para abrir a gaveta não segura o jogo
const marca = async b => [ ...new Uint8Array( await crypto.subtle.digest( 'SHA-256', b ) ) ].slice( 0, 5 ).map( x => x.toString( 16 ).padStart( 2, '0' ) ).join( '' );

/** do aparelho, se já estiver lá; senão, da internet */
async function traz( n, o ) { const k = await cofre; if ( k?.tem.has( n ) ) { const r = await k.c.match( chave( n ) ).catch( () => null ); if ( r ) return r; } falta.add( n ); return busca( chave( n ), o ); }

/** guarda o que esta página baixou, com o jogo já aberto. Lê do que o navegador acabou de baixar: nada vem da internet outra vez */
let guardando = false, aberta = false;
async function guarda() {

	const k = await cofre; if ( ! k || ! self.crypto?.subtle || guardando ) return; guardando = true;
	try { for ( let n; ( [ n ] = falta ), n; ) { falta.delete( n ); if ( k.tem.has( n ) ) continue; const r = await busca( chave( n ), { cache: 'only-if-cached', mode: 'same-origin' } ).catch( () => null ); if ( ! r?.ok ) continue; const b = await r.arrayBuffer(); if ( await marca( b ) !== M[ n ] ) continue; await k.c.put( chave( n ), new Response( b, { headers: { 'content-type': r.headers.get( 'content-type' ) ?? 'application/octet-stream', 'content-length': b.byteLength } } ) ); k.tem.add( n ); await espera( 50 ); } } catch { /* aparelho sem espaço: segue baixando do jeito comum */ } finally { guardando = false; }

}
let hora0 = 0; const logo = () => { if ( aberta ) { clearTimeout( hora0 ); hora0 = setTimeout( guarda, 4000 ); } };

// ───────────── pedidos

/** navegador antigo não aceita resposta feita de um fluxo: transforma em texto, e aí a resposta ganha um tipo sozinha */
const CORRE = ( () => { try { return ! new Response( new ReadableStream() ).headers.has( 'content-type' ); } catch { return false; } } )();
/** lê sem parar e vai entregando: sem isto o navegador só baixa o começo e espera o jogo pedir o resto */
function enche( r ) {

	if ( ! CORRE || ! r.ok || ! r.body ) return r; const l = r.body.getReader(); let c; const s = new ReadableStream( { start( x ) { c = x; } } );
	( async () => { try { for ( ; ; ) { const { done, value } = await l.read(); if ( done ) { c.close(); return; } c.enqueue( value ); } } catch ( e ) { try { c.error( e ); } catch { /* já fechado */ } } } )(); return new Response( s, { headers: r.headers } );

}
const pede = ( n, priority ) => { if ( ! M[ n ] || vindo.has( n ) ) return; const p = traz( n, priority && { priority } ).then( enche ); p.catch( () => 0 ); vindo.set( n, p ); };

window.fetch = ( a, o ) => {

	const n = ( o?.method ?? a?.method ?? 'GET' ) === 'GET' ? nome( a?.url ?? a ) : ''; if ( ! n || ! M[ n ] ) return busca( a, o ); const p = vindo.get( n ) ?? traz( n, o?.priority ? { priority: o.priority } : undefined ); vindo.delete( n ); logo();
	return p.then( r => r.ok ? r : busca( a, o ), () => busca( a, o ) );

};

const id = location.hash.slice( 1 ), eu = M[ corpo( id ) ] ? id : ''; ( LUTA ? luta( eu || 'stef', new URLSearchParams( location.search ).get( 'hora' ) ?? 'sol' ) : praca ).forEach( n => pede( n ) );
if ( ! LUTA ) pede( corpo( eu === 'bennet' ? 'b3nny' : eu || 'neex' ), 'low' ); // no menu o corpo é o maior e vem por último: enquanto ele chega, a placa prepara a praça

// ───────────── no menu, os arquivos da luta vão chegando enquanto a pessoa escolhe

const ja = new Set(); let vez = null;
/** larga o que estava adiantando: a internet fica toda para o personagem que a pessoa acabou de escolher */
function para() { vez?.corte.abort(); vez = null; }
async function adianta( id, hora = 'sol' ) {

	const c = navigator.connection; if ( LUTA || c?.saveData || /2g|3g/.test( c?.effectiveType ?? '' ) ) return; para(); const eu = vez = { corte: new AbortController() }, k = await cofre, l = luta( id, hora ); if ( id === 'b3nny' ) l.push( corpo( 'bennet' ), 'jogo/golpes/bennet.glb' );
	const baixa = async () => { for ( let n; eu === vez && ( n = l.shift() ); ) { if ( ! M[ n ] || ja.has( n ) ) continue; const mapa = n === 'cidade/cidade.json'; if ( k?.tem.has( n ) && ! mapa ) continue; try { const r = await traz( n, { priority: 'low', signal: eu.corte.signal } ); if ( mapa ) l.unshift( ...pertoDe( await r.json(), PRIMEIRA, CAPRICHO ).map( f => `cidade/${f}.bin` ) ); else for ( const x = r.body.getReader(); ! ( await x.read() ).done; ); if ( ! mapa ) ja.add( n ); } catch { return; } } };
	await Promise.all( [ baixa(), baixa(), baixa(), baixa() ] ); if ( eu === vez ) logo();

}
/** o jogo avisa que abriu */
function pronto() { aberta = true; logo(); }
self.__cedo = { pronto, adianta, para, sobra: () => [ ...vindo.keys() ] };
""")
troca('src/elenco/principal.js', ("import * as THREE from 'three/webgpu';", "import * as THREE from 'three/webgpu';\nimport './porta.js';"))
troca('src/jogo/principal.js', ("import * as THREE from 'three/webgpu';", "import * as THREE from 'three/webgpu';\nimport '../elenco/porta.js';"))

# ───────────── 3. menu
troca('src/elenco/cenario.js',
    ("const MIUDO = LEVE ? 'p/' : '', FUNDO = LEVE ? LADO / 2 : LADO; // o cenário fica desfocado: no celular ele leva metade do tamanho",
     "const MIUDO = 'p/', INTEIRO = LEVE ? '' : 'patterned_concrete_pavers', FUNDO = LEVE ? LADO / 2 : LADO; // o cenário fica desfocado: usa os arquivos pequenos em todo aparelho, menos o piso embaixo do personagem no computador"),
    ("`${RAIZ}assets/tex/${MIUDO}${nome}/${f}.webp`", "`${RAIZ}assets/tex/${nome === INTEIRO ? '' : MIUDO}${nome}/${f}.webp`"),
    ("${n}.${LEVE ? 'glb' : 'gltf'}`", "${n}.glb`"),
    # a luz do cenário sobre o personagem vem calculada (luz/<hora>.webp, feita pelo assa_luz.mjs). Ela e a do céu moram sempre nas mesmas duas texturas: com textura nova, o three refazia todos os efeitos a cada personagem escolhido
    ("\tprepara( k ) { return this.ceu( HORAS[ k ].ceu ); }",
     """\tprepara( k ) { return Promise.all( [ this.ceu( HORAS[ k ].ceu ), this.luzPronta( k ) ] ); }

	/** a praça inteira como luz para o personagem, já calculada: sem ela o menu desenhava tudo seis vezes a cada escolha e montava 49 efeitos só para isso */
	luzPronta( k ) {

		return ( this.prontas ??= {} )[ k ] ??= ( async () => {

			const r = await fetch( `${RAIZ}assets/luz/${k}.webp` ); if ( ! r.ok ) throw Error( r.status ); const i = await createImageBitmap( await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' } ), w = i.width, h = i.height;
			const q = Object.assign( document.createElement( 'canvas' ), { width: w, height: h } ).getContext( '2d', { willReadFrequently: true } ); q.drawImage( i, 0, 0 ); i.close(); const p = q.getImageData( 0, 0, w, h ).data, meio = THREE.DataUtils.toHalfFloat, T = Uint16Array.from( { length: 256 }, ( _, n ) => meio( ( 2 ** ( n / 255 * 14 ) - 1 ) / 256 ) ), d = new Uint16Array( p.length ); // claridade em escala de log: de 0 a 64 em 8 bits
			for ( let n = 0; n < p.length; n ++ ) d[ n ] = ( n & 3 ) === 3 ? 15360 : T[ p[ n ] ];
			const t = new THREE.DataTexture( d, w, h, THREE.RGBAFormat, THREE.HalfFloatType, THREE.EquirectangularReflectionMapping, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping, THREE.LinearFilter, THREE.LinearFilter ); t.needsUpdate = true; return t;

		} )().catch( e => { console.warn( 'luz pronta não veio, calcula aqui:', e ); return null; } );

	}"""),
    ("\tasync poeHora( k, alturaP = 1.8 ) {",
     """\t/** o menu abre com o personagem, o chão e o céu; casas e plantas entram em seguida, poucas por quadro, com a imagem andando */
	guarda() { this.resto = this.cena.children.filter( o => ( o.isMesh || o.isGroup || o.isSprite ) && o.visible && ! o.userData.chao && o.material !== this.matCeu ); for ( const o of this.resto ) o.visible = false; }
	mostra() { for ( const o of this.resto ?? [] ) o.visible = true; this.resto = null; }
	async entra() {

		const quadro = () => new Promise( ok => requestAnimationFrame( ok ) ), vistos = new Set(), sombra = this.solC.shadow, obra = this.r.obra; let n = 0, lote = 1; // cada quadro traz uma peça a mais que o anterior, até cinco
		for ( const o of this.resto ?? [] ) { if ( ! this.resto ) break; let novo = false; o.traverse( x => { if ( x.material && ! vistos.has( x.material ) ) { vistos.add( x.material ); novo = true; } } ); o.visible = true; if ( novo && ++ n >= lote ) { n = 0; lote = Math.min( 5, lote + 1 ); sombra.needsUpdate = true; await quadro(); } }
		this.resto = null; for ( let calmo = 0; calmo < 3; calmo = obra.falta ? 0 : calmo + 1 ) { sombra.needsUpdate = true; await quadro(); } // a sombra do sol é desenhada uma vez só: refaz até a última peça ficar pronta

	}

	async poeHora( k, alturaP = 1.8 ) {"""),
    ("const h = HORAS[ k ], t = await this.ceu( h.ceu ); this.hora = k;", "const h = HORAS[ k ], [ t, pronta ] = await this.prepara( k ); this.hora = k;"),
    ("const g = this.pmrem ??=", "if ( pronta && this.captada === k ) return h; this.captada = k; const obra = this.r.obra ?? {}; obra.naHora ++; if ( ! pronta ) this.mostra(); const g = this.pmrem ??="),
    ("const ceuT = g.fromScene( so, 0, 1, 500, { size: 256 } );", "const ceuT = this.alvoCeu = g.fromScene( so, 0, 1, 500, { size: 256, renderTarget: this.alvoCeu } );"),
    ("const am = g.fromScene( this.cena, 0, .05, 500, { size: 256, position: new THREE.Vector3( 0, alturaP * .72, .15 ) } ); this.ambienteP = am.texture; this.guarda?.forEach( x => x.dispose() ); this.guarda = [ ceuT, am ];", "const am = this.alvoP = pronta ? g.fromEquirectangular( pronta, this.alvoP ) : g.fromScene( this.cena, 0, .05, 500, { size: 256, position: new THREE.Vector3( 0, alturaP * .72, .15 ), renderTarget: this.alvoP } ); obra.naHora --; this.ambienteP = am.texture;"))
troca('src/elenco/principal.js',
    ("import { Quadro } from './quadro.js';", "import { Quadro } from './quadro.js';\nimport { ensaia, semTravar } from './ensaio.js';"),
    ("await cen.monta( f => diz( null, f * .5 ) );", "await cen.monta( f => diz( null, f * .5 ) ); cen.guarda();"),
    ("marcaHora();\n\tdiz( `Chamando ${e.nome}`, .5 ); const p = await traz( id, f => diz( null, .5 + f * .4 ) );", "marcaHora();\n\tlet palcoPronto; const palco1 = cen.poeHora( est.hora ).then( h => { quad.hora( h ); mede(); palcoPronto = ensaia( r, cen.cena, () => quad.desenha() ); } ); palco1.catch( () => 0 ); // chão, céu e acabamento vão ficando prontos enquanto o corpo termina de chegar\n\tdiz( `Chamando ${e.nome}`, .5 ); const p = await traz( id, f => diz( null, .5 + f * .4 ) ); await palco1;"),
    ("await naFila( () => luz() ); }", "await naFila( async () => { await luz(); await ensaia( r, cen.cena, () => quad.desenha() ); } ); }"),
    ("\tpasso( .016, performance.now() ); await espera( .05 ); passo( .016, performance.now() );", "\tawait Promise.all( [ ensaia( r, cen.cena, () => passo( .016, performance.now() ) ), palcoPronto ] ); passo( .016, performance.now() ); await espera( .05 ); passo( .016, performance.now() );"),
    ("antes = performance.now(); r.setAnimationLoop( laco );\n\tadianta( id );", "antes = performance.now(); r.setAnimationLoop( laco );\n\tsemTravar( r ); cen.entra(); adianta( id ); self.__cedo?.pronto(); setTimeout( () => { if ( ! baixando ) lutaVem = self.__cedo?.adianta( est.id, est.hora ); }, 1500 );"),
    ("\tlimpa( [ id ] ); adianta( id ); p.age", "\tlimpa( [ id ] ); adianta( id ); lutaVem = self.__cedo?.adianta( id, est.hora ); p.age"),
    # o personagem escolhido vem primeiro, depois a luta, e só então os vizinhos dele na grade
    ("let esperaVizinho = 0;", "let esperaVizinho = 0, lutaVem = null, baixando = 0;"),
    ("esperaVizinho = setTimeout( async () => { for (", "esperaVizinho = setTimeout( async () => { await lutaVem; for ("),
    ("if ( n !== pedido ) return; p = await traz( id, f => barra( id, f ) );", "if ( n !== pedido ) return; if ( ! vivos.has( id ) ) self.__cedo?.para(); baixando ++; try { p = await traz( id, f => barra( id, f ) ); } finally { baixando --; }"),
    ("async function poeNoPalco( p, id ) {\n\n\tconst antes = est.atual;", "/** a placa monta os efeitos de quem vai chegar enquanto o outro continua no palco */\nasync function ensaiaCorpo( p ) {\n\n\tconst a = est.atual?.grupo; if ( ! a || p.ensaiado ) return; p.ensaiado = true; const v = a.visible;\n\tawait ensaia( r, cen.cena, () => { a.visible = false; p.grupo.visible = true; try { quad.desenha(); } finally { a.visible = v; p.grupo.visible = false; } }, () => quad.desenha() );\n\n}\nasync function poeNoPalco( p, id ) {\n\n\tawait ensaiaCorpo( p ); const antes = est.atual;"),
    ("\tif ( n !== pedido ) return; // escolheram outro enquanto ele baixava\n", "\tif ( n !== pedido ) return; // escolheram outro enquanto ele baixava\n\tawait ensaiaCorpo( ben ); if ( n !== pedido ) return;\n"))

# ───────────── 4. rua: nasce no lugar da missão e, no computador, abre com as texturas pequenas e troca pelas grandes com o jogo rodando
troca('src/cidade/cidade.js',
    ("{ hora = 'sol', qualidade = CAPRICHO, aviso } = {} ) { const c = new Cidade( renderer, qualidade ); await", "{ hora = 'sol', qualidade = CAPRICHO, aviso, lugar } = {} ) { const c = new Cidade( renderer, qualidade ); c.lugar = lugar; await"),
    ("this.raioPerto = qualidade >= .9 ? 62 : qualidade >= .6 ? 46 : 0; this.raioLeve = F.longe;", "[ this.raioPerto, this.raioLeve ] = raios( qualidade );"),
    ("conta( baixa( 'cidade.json', 'json' ) )", "conta( baixa( 'cidade.json', 'json' ).then( d => ( this.adianta( d ), d ) ) )"),
    ("\tasync monta( hora, aviso ) {", "\t/** pede os quarteirões de onde o jogador nasce assim que o mapa chega */\n\tadianta( d ) { this.vindo = new Map(); this.grupos = new Map(); for ( const f of pertoDe( d, this.lugar, this.q ) ) { const p = f[ 0 ] === 'l' ? this.grupo( f ) : baixa( f + '.bin' ); p.catch( () => 0 ); if ( f[ 0 ] !== 'l' ) this.vindo.set( f, p ); } }\n\n\t/** no computador: troca as texturas pequenas da rua pelas grandes */\n\tasync capricha() { await this.tx.engrossa?.( this.r, () => this.morta ); }\n\n\tasync monta( hora, aviso ) {"),
    ("this.jogador.copy( this.lugares.inicio.pos );", "this.jogador.copy( ( this.lugares[ this.lugar ] ?? this.lugares.inicio ).pos );"),
    ("( x.q.k === 'p' ? baixa( x.q.f + '.bin' ) : this.grupo( x.q.f ) )", "( x.q.k === 'p' ? this.vez( x.q.f ) : this.grupo( x.q.f ) )"),
    ("\tpega( x ) { return x.vem ??=", "\tvez( f ) { const p = this.vindo?.get( f ); this.vindo?.delete( f ); return p?.catch( () => baixa( f + '.bin' ) ) ?? baixa( f + '.bin' ); }\n\n\tpega( x ) { return x.vem ??="),
    ("this.quadros = new Map(); this.grupos = new Map();", "this.quadros = new Map();"),
    ("import { Chao } from './chao.js';", "import { Chao } from './chao.js';\nimport { pertoDe, raios } from './celas.js';"))
troca('src/cidade/decodifica.js',
    ("export async function abre( { url, lado, relevo } ) {\n\n\tconst r = await fetch( url ); if ( ! r.ok ) throw Error( `não baixou ${url} (${r.status})` );\n\tconst b = await createImageBitmap( await r.blob(),", "export async function abre( { dados, lado, relevo } ) {\n\n\tconst b = await createImageBitmap( dados,"))
troca('src/cidade/texturas.js',
    ("const GRAU = q => q >= .6 ? { cor: 1024, rel: 1024, arte: 2048, folha: 2048, af: 8, pasta: '', tex: 'tex/' } : q >= .4 ? { cor: 512, rel: 256, arte: 1024, folha: 1024, af: q >= .55 ? 8 : 4, pasta: 'p/', tex: '' } : { cor: 256, rel: 256, arte: 512, folha: 512, af: 2, pasta: 'p/', tex: '' };",
     "const GRAU = q => q >= .6 ? { cor: 512, rel: 256, arte: 1024, folha: 2048, af: 8, folhas: '', cheia: true } : q >= .4 ? { cor: 512, rel: 256, arte: 1024, folha: 1024, af: q >= .55 ? 8 : 4, folhas: 'p/' } : { cor: 256, rel: 256, arte: 512, folha: 512, af: 2, folhas: 'p/' };\nconst pega = async ( u, priority ) => { const r = await fetch( new URL( u, location.href ).href, priority ? { priority } : undefined ); if ( ! r.ok ) throw Error( `não baixou ${u} (${r.status})` ); return r.blob(); };\nconst quadroNovo = () => new Promise( ok => { const t = setTimeout( ok, 250 ); requestAnimationFrame( () => { clearTimeout( t ); ok(); } ); } );\n\n/** A rua cheia do computador, com o jogo já rodando: uma camada por quadro vai para a placa e, quando a pilha completa, ela entra no lugar da pequena */\nasync function engrossa( tx, r, af, parou ) {\n\n\tconst E = equipe( 2 ), folhas = k => CAMADAS.map( c => `tex/${c.id}_${k}.webp` ); let fila = Promise.resolve();\n\ttry {\n\n\t\tfor ( const [ k, lado, arquivos ] of [ [ 'cor', 1024, folhas( 'c' ) ], [ 'art', 2048, [ 0, 1, 2, 3 ].map( i => `arte${i}.webp` ) ], [ 'rel', 1024, folhas( 'r' ) ] ] ) {\n\n\t\t\tconst velha = tx[ k ], t = pilha( lado, arquivos.length, k !== 'rel', af ); t.wrapS = t.wrapT = velha.wrapS; t.source.dataReady = false; t.needsUpdate = true; r.initTexture( t ); t.source.dataReady = true;\n\t\t\tawait Promise.all( arquivos.map( async ( u, i ) => { const d = await E.abre( { dados: await pega( PASTA + u, 'low' ), lado, relevo: k === 'rel' } ); await ( fila = fila.then( quadroNovo ).then( () => { if ( parou() ) return; t.image.data.set( d, i * d.length ); t.addLayerUpdate( i ); t.needsUpdate = true; r.initTexture( t ); } ) ); } ) );\n\t\t\tif ( parou() ) { t.dispose(); return; } t.image.data = null; tx[ k ] = t; for ( const n of tx.nos?.[ k ] ?? [] ) n.value = t; setTimeout( () => velha.dispose(), 3000 );\n\n\t\t}\n\n\t} finally { E.fim(); }\n\n}"),
    ("const G = GRAU( qualidade ), P = PASTA + G.pasta,", "const G = GRAU( qualidade ), P = PASTA + 'p/',"),
    ("E.abre( { ...o, url: new URL( P + o.url, location.href ).href } ).then( d =>", "pega( P + o.url ).then( dados => E.abre( { dados, lado: o.lado, relevo: o.relevo } ) ).then( d =>"),
    ("solta( P + 'folhas.webp' )", "solta( PASTA + G.folhas + 'folhas.webp' )"),
    ("url: `${G.tex}${c.id}_c.webp`", "url: `${c.id}_c.webp`"), ("url: `${G.tex}${c.id}_r.webp`", "url: `${c.id}_r.webp`"),
    ("return { cor, rel, art, ruido: ruido(), folha: await fl, chao: await ch, leve: qualidade < .6 };", "const tx = { cor, rel, art, ruido: ruido(), folha: await fl, chao: await ch, leve: qualidade < .6 }; if ( G.cheia ) tx.engrossa = ( r, parou ) => engrossa( tx, r, G.af, parou ); return tx;"))
p = R / 'src/cidade/material.js'; s = p.read_text(); s, n = re.subn(r"texture\( tx\.(cor|rel|art),", r"daPilha( tx, '\1',", s); assert n == 7, n
a = 'export function materialPredio('; assert s.count(a) == 1; i = s.rindex('\n\n', 0, s.index(a)) + 2
p.write_text(s[:i] + "/** guarda quem usa cada pilha de texturas: a rua cheia entra no lugar da pequena com o jogo rodando */\nconst daPilha = ( tx, k, uv ) => { const n = texture( tx[ k ], uv ); ( ( tx.nos ??= {} )[ k ] ??= [] ).push( n ); return n; };\n\n" + s[i:])

# ───────────── 5. luta: só o primeiro tipo de hater antes de abrir, e o BENNET do B3NNY chega com o jogo aberto
troca('src/inimigos/inimigos.js',
    ("...( LEVE ? { roupas: TIPOS[ 0 ].corpos } : {} ) }", "roupas: TIPOS[ 0 ].corpos }"),
    ("import { LEVE } from '../elenco/aparelho.js';\n", ""),
    ("\ttem( T ) { return T.corpos", "\ttem( T ) { return ! T.vem && T.corpos"),
    ("/** no celular cada tipo só é baixado", "/** cada tipo só é baixado"))
troca('src/poderes/poderes.js',
    ("\tconstructor( mundo ) {\n\n\t\tthis.mundo = mundo;", "\t/** o código dos poderes de um personagem pode vir antes da hora */\n\tstatic adianta( id ) { return FICHA[ id ]?.().catch( () => 0 ); }\n\n\tconstructor( mundo ) {\n\n\t\tthis.mundo = mundo;"),
    ("\t/** Traz outro personagem já carregado.", "\t/** Corpos que chegam com a luta já aberta (o jogo cria a lista `depois`; sem ela, vêm todos antes). pronta( grupo ): deixa a placa de vídeo preparada */\n\tasync resto( pronta ) { for ( const id of this.depois ?? [] ) try { const p = await this.traz( id ); await this.prepara( id ); await pronta?.( p.grupo ); } finally { this.depois = this.depois.filter( x => x !== id ); } }\n\tfalta( id ) { return !! this.depois?.includes( id ); }\n\n\t/** Traz outro personagem já carregado."))
troca('src/poderes/b3nny.js',
    ("await P.traz( 'bennet' ); await P.prepara( 'bennet' ); }", "if ( P.depois ) P.depois.push( 'bennet' ); else { await P.traz( 'bennet' ); await P.prepara( 'bennet' ); } }"),
    ("especial: { ocupa: 6, corta: false,", "especial: { ocupa: 6, corta: false, pode: ( q, P ) => ! P.falta( 'bennet' ),"))
troca('src/jogo/principal.js',
    ("import { Imagem } from './imagem.js';", "import { Imagem } from './imagem.js';\nimport { ensaia, semTravar } from '../elenco/ensaio.js';"),
    ("async function comeca() {\n", "async function comeca() {\n\n\tconst cidadeVem = pegaCidade(), inimigosVem = pegaInimigos(), poderesVem = pegaPoderes(), n0 = Q.has( 'livre' ) ? 0 : daVez(); poderesVem.then( P => P?.adianta?.( id ) );"),
    ("const Cidade_ = await pegaCidade(),", "const Cidade_ = await cidadeVem,"),
    ("{ hora, qualidade: capricho, aviso: avisa( 'cidade', .35 ) }", "{ hora, qualidade: capricho, aviso: avisa( 'cidade', .35 ), lugar: MISSOES[ n0 ]?.lugar }"),
    ("await ( await pegaInimigos() ).cria(", "await ( await inimigosVem ).cria("),
    ("const n0 = Q.has( 'livre' ) ? 0 : daVez(); M.vai(", "M.vai("),
    ("new PoderesDoJogo( await pegaPoderes(), M, { personagem: x => traz( x, { leve: J.leve } ), troca } );", "new PoderesDoJogo( await poderesVem, M, { personagem: x => traz( x, { leve: J.leve } ), troca } ); if ( M.poderes.r ) M.poderes.r.depois = [];"),
    ("avisa( 'fim', .1 )( 1 ); quadro( 1 / 60 ); for ( const x of Object.values( M.poderes.r?.trazidos ?? {} ) ) imagem.prepara( x.grupo ).catch( e => console.warn( 'corpo não ficou pronto antes:', e ) );",
     "quadro( 1 / 60, false ); await ensaia( r, cidade.cena, () => imagem.desenha() ); cidade.espelhou = false; avisa( 'fim', .1 )( 1 ); quadro( 1 / 60 ); semTravar( r ); self.__cedo?.pronto();\n\tPromise.resolve( M.poderes.r?.resto?.( g => imagem.prepara( g ) ) ).catch( e => console.warn( 'corpo não chegou:', e ) ).then( () => cidade.capricha?.() ).catch( e => console.warn( 'a rua cheia não chegou, segue a leve:', e ) );"))
print('carrega mais rápido')
