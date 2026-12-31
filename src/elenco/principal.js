// HATE RUSH Perdizes: tela de personagens
import '@fontsource-variable/archivo/wdth.css';
import './estilo.css';
import * as THREE from 'three/webgpu';
import { Personagem, RAIZ } from './personagem.js';
import { Cenario } from './cenario.js';
import { Quadro } from './quadro.js';
import { Brasas } from './brasas.js';
import { U } from './materiais.js';
import { ELENCO, GRADE, STATUS } from './dados.js';
import { NomeDanca } from './nome.js';
import { ritmo } from './ritmo.js';
import { Chat } from './chat.js';
import { CELULAR, LEVE, GRAFICOS, INDICADO, NIVEIS, nitidezDe, guardaGraficos } from './aparelho.js';

const $ = s => document.querySelector( s ), lim = ( x, a, b ) => Math.min( b, Math.max( a, x ) ), mix = ( a, b, t ) => a + ( b - a ) * t;
const suave = ( a, b, k, dt ) => a + ( b - a ) * ( 1 - Math.exp( - k * dt ) ), curva = t => t * t * ( 3 - 2 * t );
const espera = s => new Promise( ok => setTimeout( ok, s * 1000 ) );

const palco = $( '#palco' ), tela = $( '#tela' ), cartaz = $( '#cartaz' ), grade = $( '#grade' ), legenda = $( '#legenda' ), botao = $( '#virar' ), jogar = $( '#jogar' );
const danca = new NomeDanca( $( '#nome' ) ), titulo = [ new NomeDanca( $( '#titulo1' ) ), new NomeDanca( $( '#titulo2' ), 2 ) ], chat = new Chat( $( '#chat' ) );
const est = { id: null, atual: null, hora: 'sol', graficos: GRAFICOS, zoom: 0, z: 0, giro: 0, giroV: 0, az: 0, azA: 0, inc: 0, incA: 0, esforco: 0, ocupado: false, treme: 0, pb: 0, nf: 0, altRef: 1.94, centro: new THREE.Vector3(), olho: new THREE.Vector3( 0, 1.7, 0 ), desvio: [ 0, 0 ] };
let r, cen, quad, cam, brasas, pedido = 0;

// ───────────── arquivos e personagens vivos

const arquivos = new Map(), vivos = new Map();
function baixa( id, aviso ) {

	if ( ! arquivos.has( id ) ) {

		const a = { f: 0, ouve: new Set() }; arquivos.set( id, a );
		for ( const [ k, x ] of arquivos ) if ( arquivos.size > 6 && x.f === 1 && k !== est.id ) arquivos.delete( k ); // guarda só os últimos
		a.p = ( async () => {

			const q = await fetch( `${RAIZ}assets/${LEVE ? 'jogo/leves' : 'elenco'}/${id}.glb` ); if ( ! q.ok ) throw new Error( `${id}: ${q.status}` );
			const total = + q.headers.get( 'content-length' ) || 2.1e7, partes = []; let n = 0; for ( const l = q.body.getReader(); ; ) { const { done, value } = await l.read(); if ( done ) break; partes.push( value ); n += value.length; a.f = Math.min( 1, n / total ); for ( const f of a.ouve ) f( a.f ); }
			const b = new Uint8Array( n ); let i = 0; for ( const p of partes ) { b.set( p, i ); i += p.length; } a.f = 1; return b.buffer;

		} )(); a.p.catch( () => arquivos.delete( id ) );

	}
	const a = arquivos.get( id ); if ( aviso ) { a.ouve.add( aviso ); aviso( a.f ); } return a.p;

}

async function traz( id, aviso ) {

	if ( vivos.has( id ) ) return vivos.get( id );
	const p = await Personagem.deArquivo( id, ELENCO[ id ], await baixa( id, aviso ) );
	if ( vivos.has( id ) ) { p.descarta(); return vivos.get( id ); }
	p.grupo.visible = false; cen.cena.add( p.grupo ); if ( cen.ambienteP ) p.ambiente( cen.ambienteP, 1 ); vivos.set( id, p ); return p;

}

// deixa os dois vizinhos da grade prontos: trocar fica instantâneo sem baixar o elenco inteiro
let esperaVizinho = 0;
function adianta( id ) {

	clearTimeout( esperaVizinho ); const c = navigator.connection; if ( LEVE || c?.saveData || /2g|3g/.test( c?.effectiveType ) ) return; const i = GRADE.indexOf( ELENCO[ id ].forma ?? id );
	esperaVizinho = setTimeout( async () => { for ( const d of [ 1, 11 ] ) if ( est.id === id ) await baixa( GRADE[ ( i + d ) % 12 ] ).catch( () => 0 ); }, 2500 );

}

const limpa = ficam => { for ( const [ id, p ] of vivos ) if ( ! ficam.includes( id ) ) { p.descarta(); vivos.delete( id ); } };

// ───────────── cartaz

const tinta = ( el, t ) => t.forEach( ( c, i ) => el.style.setProperty( `--t${i + 1}`, c ) );
const u = () => parseFloat( getComputedStyle( cartaz ).paddingLeft ) / 28;

$( '#mesa' ).innerHTML = STATUS.map( n => `<div><dt>${n}</dt><dd><b></b></dd></div>` ).join( '' );
const colunas = [ ...document.querySelectorAll( '#mesa dd' ) ];

function pintaCartaz( id ) {

	const e = ELENCO[ id ]; tinta( cartaz, e.tinta ); tinta( jogar, e.tinta ); cartaz.classList.toggle( 'brasa', !! e.escuro );
	danca.poe( e.nome, 138 * u() ); $( '#tipo' ).textContent = e.tipo; $( '#classe' ).textContent = e.classe;
	colunas.forEach( ( c, i ) => { c.style.setProperty( '--v', e.status[ i ] ); c.firstChild.textContent = e.status[ i ]; } );
	const ol = $( '#poderes' ); ol.textContent = '';
	[ ...e.poderes, [ e.especial[ 0 ], 0, e.especial[ 1 ] ] ].forEach( ( [ n, rec, txt ], i ) => {

		const li = document.createElement( 'li' ), b = document.createElement( 'button' ); b.type = 'button'; b.setAttribute( 'aria-expanded', i === 0 );
		for ( const [ t, c ] of [ [ 'kbd', i < 5 ? i + 1 : 'R' ], [ 'strong', n ], [ 'em', rec ? `${rec} batidas` : 'Especial' ], [ 'span', txt ] ] ) { const x = document.createElement( t ); x.textContent = c; b.append( x ); }
		b.onclick = () => abrePoder( i ); li.append( b ); ol.append( li );

	} );
	botao.hidden = ! e.botao; botao.textContent = e.botao ?? ''; botao.disabled = true; // acende quando ele chega na praça
	rumo( id );
	cartaz.classList.remove( 'cola' ); void cartaz.offsetWidth; cartaz.classList.add( 'cola' );

}

/** o Jogar leva para a luta quem está no palco, na hora do dia e com os gráficos escolhidos */
function rumo( id = est.id, h = est.hora ) { jogar.href = `./jogo.html?graficos=${est.graficos}${h === 'sol' ? '' : '&hora=' + h}#${id}`; }

const EMPE = matchMedia( '(max-aspect-ratio: 29/20)' );
const abrePoder = i => document.querySelectorAll( '#poderes button' ).forEach( ( b, j ) => b.setAttribute( 'aria-expanded', i === j ) );

// ───────────── grade

const fichas = {};
for ( const id of GRADE ) {

	const e = ELENCO[ id ], b = document.createElement( 'button' ); b.type = 'button'; b.setAttribute( 'role', 'radio' ); b.setAttribute( 'aria-label', `${e.nome}, ${e.tipo}` ); b.title = e.nome; tinta( b, e.tinta );
	const i = document.createElement( 'img' ); i.alt = ''; i.src = `${RAIZ}assets/tela/retrato/${id}.webp`; const c = document.createElement( 'i' ); c.className = 'barra'; b.append( i, c );
	b.onclick = () => escolhe( id ); grade.append( b ); fichas[ id ] = b;

}

function setas( ev ) { // anda na grade: 2 linhas de 6

	const d = { ArrowRight: 1, ArrowLeft: - 1, ArrowDown: 6, ArrowUp: - 6 }[ ev.key ]; if ( ! d || est.ocupado ) return;
	ev.preventDefault(); const i = GRADE.indexOf( ELENCO[ est.id ].forma ?? est.id ), j = ( i + d + 12 ) % 12; fichas[ GRADE[ j ] ].focus( { preventScroll: true } ); escolhe( GRADE[ j ] );

}
grade.addEventListener( 'keydown', setas );

function marcaGrade( id ) {

	const lugar = ELENCO[ id ].forma ?? id; for ( const k in fichas ) { fichas[ k ].setAttribute( 'aria-checked', k === lugar ); fichas[ k ].tabIndex = k === lugar ? 0 : - 1; }
	const b = fichas.b3nny, forma = id === 'bennet' ? 'bennet' : 'b3nny'; b.firstChild.src = `${RAIZ}assets/tela/retrato/${forma}.webp`; tinta( b, forma === 'bennet' ? [ '#ff7a3a', '#ff3b1f', '#d11204' ] : ELENCO.b3nny.tinta );

}

const barra = ( id, f ) => fichas[ ELENCO[ id ].forma ?? id ].style.setProperty( '--c', f >= 1 ? 0 : f );

// ───────────── escolher

/** O nome troca na hora, mas o personagem só chega depois de baixar. Até lá, poder, fala e movimento esperam */
const noPalco = () => est.atual?.nome === est.id;

// uma troca de luz por vez: ninguém entra na praça enquanto a do outro ainda está acendendo
let fila = Promise.resolve();
const naFila = f => { const p = fila.then( f ); fila = p.catch( () => 0 ); return p; };

/** Cartaz, grade, chat e endereço da página passam a falar deste personagem */
function anuncia( id ) {

	est.id = id; marcaGrade( id ); pintaCartaz( id ); chat.assunto( id ); history.replaceState( null, '', '#' + id );

}

async function escolhe( id ) {

	if ( est.ocupado || id === est.id || ( id === 'b3nny' && est.id === 'bennet' ) ) return;
	const n = ++ pedido, e = ELENCO[ id ]; anuncia( id ); marcaModo( 'parado' ); calaBoca();
	const lento = setTimeout( () => { if ( n === pedido ) mostraLegenda( `Chamando ${e.nome}`, 60 ); }, 500 );
	let p; try {

		if ( ! vivos.has( id ) && ! arquivos.has( id ) ) await espera( .15 ); // quem só passa por ele com a seta não baixa nada
		if ( n !== pedido ) return; p = await traz( id, f => barra( id, f ) );

	} catch ( erro ) { // o cartaz volta para quem continua na praça

		console.error( erro ); if ( n !== pedido ) return; anuncia( est.atual.nome ); botao.disabled = false;
		mostraLegenda( `${e.nome} não carregou. Confira a internet e toque nele de novo.`, 8 ); return;

	} finally { clearTimeout( lento ); barra( id, 1 ); }
	if ( n !== pedido ) return; mostraLegenda( '', 0 ); await ritmo.proxima();
	await naFila( () => n === pedido && poeNoPalco( p, id ) ); if ( n !== pedido ) return;
	limpa( [ id ] ); adianta( id ); p.age( p.entrada, 0 ); marcaModo( p.entrada ); botao.disabled = false;
	if ( id === 'b3nny' ) setTimeout( () => { if ( est.id === 'b3nny' ) baixa( 'bennet' ).catch( () => 0 ); }, 1500 );

}

/** Corta para o personagem: troca quem está na praça e acerta a luz para a altura dele */
async function poeNoPalco( p, id ) {

	const antes = est.atual; est.pb = restam = 0; est.zoom = 0; est.z = 0; est.giro = est.giroV = 0; est.az = est.azA = est.inc = est.incA = 0; quad.f.escuro.value = 1;
	if ( antes ) antes.grupo.visible = false; p.grupo.position.set( 0, 0, 0 ); p.rumo = 0; p.cresce( 1 ); await luz( p ); p.grupo.visible = true; est.atual = p; descreve( id );
	est.altRef = refAltura( p ); est.centro.set( 0, 0, 0 ); brasas.forca.value = id === 'bennet' ? 1 : 0; est.corte = 1;

}

const descreve = id => r.domElement.setAttribute( 'aria-label', `${ELENCO[ id ].nome} em 3D na praça. Arraste para girar.` );

async function luz( p = est.atual ) {

	const v = p?.grupo.visible; if ( p ) p.grupo.visible = false;
	try { quad.hora( await cen.poeHora( est.hora, ( p?.altura ?? 1.8 ) * ( p?.fator ?? 1 ) ) ); for ( const x of vivos.values() ) x.ambiente( cen.ambienteP, 1 ); } finally { if ( p ) p.grupo.visible = v; }

}

// ───────────── movimentos, fala e luz do dia

function marcaModo( m ) { document.querySelectorAll( '#tirinhas [data-modo]' ).forEach( b => { if ( b.dataset.modo !== 'rosto' && b.dataset.modo !== 'falar' ) b.setAttribute( 'aria-pressed', b.dataset.modo === m ); } ); est.modo = m; }
const poeZoom = z => { est.zoom = lim( z, 0, 1 ); $( '#tirinhas [data-modo=rosto]' ).setAttribute( 'aria-pressed', est.zoom > .75 ); };

$( '#tirinhas' ).onclick = ev => {

	const m = ev.target.closest( 'button' )?.dataset.modo, p = est.atual; if ( ! m || est.ocupado || ! noPalco() ) return;
	if ( m === 'rosto' ) { poeZoom( est.zoom > .75 ? 0 : 1 ); if ( est.zoom && est.modo === 'andar' ) { p.pede( 'parado' ); marcaModo( 'parado' ); } } else if ( m === 'falar' ) fala();
	else { p.pede( m ); marcaModo( m ); if ( m === 'andar' ) { est.giroV = 0; poeZoom( Math.min( est.zoom, .35 ) ); } }

};

let fimLegenda = 0;
function mostraLegenda( t, s = 3 ) { legenda.textContent = t; clearTimeout( fimLegenda ); if ( t ) fimLegenda = setTimeout( () => { legenda.textContent = ''; }, s * 1000 ); }
const calaBoca = () => { globalThis.speechSynthesis?.cancel(); $( '#tirinhas [data-modo=falar]' ).setAttribute( 'aria-pressed', false ); };

function fala( frase ) {

	const e = ELENCO[ est.id ], p = est.atual, b = $( '#tirinhas [data-modo=falar]' ), f = frase ?? e.falas[ est.nf ++ % e.falas.length ], dur = Math.max( 1.1, f.length * .066 / e.voz[ 1 ] ); calaBoca();
	b.setAttribute( 'aria-pressed', true ); mostraLegenda( f, dur + 1 ); p.diz( f, dur ); clearTimeout( est.fimFala ); est.fimFala = setTimeout( () => b.setAttribute( 'aria-pressed', false ), dur * 1000 );
	// voz do próprio aparelho, se houver uma em português
	const v = globalThis.speechSynthesis?.getVoices().filter( x => x.localService && x.lang.replace( '_', '-' ).toLowerCase().startsWith( 'pt' ) ).sort( ( a, b ) => /br/i.test( b.lang ) - /br/i.test( a.lang ) )[ 0 ];
	if ( v ) { const x = new SpeechSynthesisUtterance( f ); Object.assign( x, { voice: v, lang: v.lang, pitch: e.voz[ 0 ], rate: e.voz[ 1 ] } ); x.onstart = () => { if ( est.atual === p ) p.diz( f, dur ); }; speechSynthesis.speak( x ); }

}

async function mudaHora( h ) {

	if ( h === est.hora || est.ocupado || est.mudando ) return; est.mudando = true; marcaHora( h );
	try { await cen.prepara( h ); while ( est.ocupado ) await ritmo.proxima(); est.hora = h; est.escuro = 1; await espera( .13 ); await naFila( () => luz() ); }
	catch ( e ) { console.error( e ); mostraLegenda( 'Essa luz não carregou. Confira a internet e tente de novo.', 6 ); }
	finally { est.escuro = 0; est.mudando = false; marcaHora(); }

}
const marcaHora = ( h = est.hora ) => { rumo( est.id, h ); return document.querySelectorAll( '[data-hora]' ).forEach( b => { const s = b.dataset.hora === h; b.setAttribute( 'aria-checked', s ); b.tabIndex = s ? 0 : - 1; } ); };
$( '.horas' ).onclick = ev => { const b = ev.target.closest( 'button' ); if ( b ) mudaHora( b.dataset.hora ); };
$( '.horas' ).onkeydown = ev => { const d = { ArrowRight: 1, ArrowLeft: 2 }[ ev.key ]; if ( ! d ) return; ev.preventDefault(); const h = [ 'sol', 'tarde', 'noite' ], n = h[ ( h.indexOf( est.hora ) + d ) % 3 ]; $( `[data-hora=${n}]` ).focus(); mudaHora( n ); };

// gráficos: aqui a nitidez muda na hora; o resto vale quando a luta abrir
const DIZ = { batata: 'Batata: roda até em aparelho velho. A imagem fica bem simples.', baixo: 'Baixo: leve, para aparelho simples.', medio: 'Médio: bonito e leve.', alto: 'Alto: mais nítido, com mais rua e mais sombra.', ultra: 'Ultra: tudo no máximo. Pede um aparelho forte.' };
const marcaGraficos = () => document.querySelectorAll( '[data-graficos]' ).forEach( b => { const s = b.dataset.graficos === est.graficos; b.setAttribute( 'aria-checked', s ); b.tabIndex = s ? 0 : - 1; } );
function mudaGraficos( g ) {

	est.graficos = g; marcaGraficos(); guardaGraficos( g ); rumo(); nitidez.max = maxima( g ); nitidez.espera = 1.2; r?.setPixelRatio( Math.min( nitidez.max, 1.5 ) ); mostraLegenda( DIZ[ g ] + ( g === INDICADO ? ' É o indicado para este aparelho.' : '' ), 5 );
	const u = new URL( location.href ); if ( u.searchParams.has( 'graficos' ) ) try { u.searchParams.set( 'graficos', g ); history.replaceState( null, '', u ); } catch { /* página que não deixa mexer no endereço */ }

}
$( '#graficos' ).onclick = ev => { const b = ev.target.closest( 'button' ); if ( b ) mudaGraficos( b.dataset.graficos ); };
$( '#graficos' ).onkeydown = ev => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: - 1, ArrowDown: - 1 }[ ev.key ]; if ( ! d ) return; ev.preventDefault(); const g = NIVEIS[ ( NIVEIS.indexOf( est.graficos ) + d + NIVEIS.length ) % NIVEIS.length ]; $( `[data-graficos=${g}]` ).focus(); mudaGraficos( g ); };
marcaGraficos();

$( '#esforco' ).oninput = ev => { est.esforco = ev.target.value / 100; ev.target.style.setProperty( '--e', ev.target.value ); };

// ───────────── transformações

const anima = ( s, f ) => new Promise( ok => { let t = 0; est.anima = dt => { t = Math.min( 1, t + dt / s ); f( t ); if ( t >= 1 ) { est.anima = null; ok(); } }; } );
const mola = t => 1 - Math.exp( - 6 * t ) * Math.cos( 11 * t );

/** Segura a tela durante a transformação e sempre solta no fim, mesmo se algo der errado */
async function transforma( f ) {

	est.ocupado = true; botao.disabled = true; calaBoca();
	try { await f( est.atual ); } catch ( e ) {

		console.error( e ); const p = est.atual; est.anima = null; est.treme = est.suor = est.pb = restam = 0; quad.f.clarao.value = 0; brasas.forca.value = p.nome === 'bennet' ? 1 : 0;
		p.cara = null; p.tremor = 0; p.cresce( 1 ); p.grupo.visible = true; est.altRef = refAltura( p ); anuncia( p.nome );

	} finally { est.ocupado = false; botao.disabled = ! noPalco(); }

}

async function viraBennet() {

	const n = ++ pedido; botao.disabled = true; botao.textContent = 'Enchendo o HYPE'; calaBoca(); mostraLegenda( '', 0 );
	let ben; try { ben = await traz( 'bennet', f => { if ( n === pedido ) botao.textContent = f < 1 ? `Enchendo o HYPE, ${Math.round( f * 100 )}%` : 'HYPE cheio'; } ); }
	catch ( e ) { console.error( e ); if ( n !== pedido ) return; botao.disabled = false; botao.textContent = ELENCO.b3nny.botao; mostraLegenda( 'O BENNET não carregou. Confira a internet e tente de novo.', 6 ); return; }
	if ( n !== pedido ) return; // escolheram outro enquanto ele baixava

	await transforma( async b3 => {

		b3.rachaCom( ben ); if ( b3.modo !== 'parado' ) b3.pede( 'parado' ); marcaModo( '' ); est.giro = 0; poeZoom( .34 ); await ritmo.proxima();
		await anima( 2.3, t => {

			b3.racha.value = Math.pow( t, 1.4 ); b3.tremor = t * t; b3.cara = { bravo: curva( t ), forca: t * t, boca: lim( t * 2 - 1.1, 0, .8 ), surpresa: Math.max( 0, .7 - t * 2 ) };
			est.suor = t; est.treme = t * t * t * .010; brasas.forca.value = t * t * .8; quad.f.clarao.value = Math.pow( t, 7 ) * .5; quad.f.escuro.value = curva( t ) * .22;

		} );
		// nasceu
		quad.f.escuro.value = 0; quad.f.clarao.value = 1.6; b3.grupo.visible = false; b3.racha.value = 0; b3.tremor = 0; b3.cara = null; ben.grupo.position.copy( b3.grupo.position ); ben.rumo = 0; ben.giro = 0; ben.cresce( 1 );
		est.atual = ben; est.altRef = refAltura( ben ); await naFila( () => luz( ben ) ); ben.cresce( .58 ); ben.grupo.visible = true; ben.age( 'pose', 0 ); ben.cara = { bravo: 1, forca: 1, boca: .9 }; anuncia( 'bennet' ); descreve( 'bennet' );
		est.zoom = 0; brasas.forca.value = 1.6; brasas.onda.value = 0;
		await anima( 1.5, t => { ben.cresce( mix( .58, 1, mola( t ) ) ); quad.f.clarao.value = 1.6 * Math.exp( - t * 9 ); est.treme = .06 * Math.exp( - t * 4 ); brasas.forca.value = mix( 1.6, 1, t ); } );
		quad.f.clarao.value = 0; est.treme = 0; est.suor = 0; ben.cresce( 1 ); marcaModo( 'pose' ); setTimeout( () => { ben.cara = null; if ( est.id === 'bennet' && ! est.ocupado ) fala( 'A live caiu.' ); }, 900 );

	} );

}

function voltaB3nny() {

	pedido ++; return transforma( async ben => {

		const b3 = await traz( 'b3nny', f => barra( 'b3nny', f ) );
		await anima( .8, t => { ben.cresce( mix( 1, .6, t * t ) ); brasas.forca.value = 1 - t; quad.f.clarao.value = Math.pow( t, 5 ) * 1.1; est.treme = t * .02; } );
		ben.grupo.visible = false; ben.cresce( 1 ); est.atual = b3; b3.cresce( 1 ); b3.grupo.position.copy( ben.grupo.position ); b3.rumo = 0; b3.giro = 0; await naFila( () => luz( b3 ) ); b3.grupo.visible = true; b3.age( 'parado', 0 ); b3.cara = { surpresa: .9 };
		est.altRef = refAltura( b3 ); anuncia( 'b3nny' ); descreve( 'b3nny' ); marcaModo( 'parado' );
		await anima( .7, t => { quad.f.clarao.value = 1.1 * Math.exp( - t * 8 ); est.treme = .015 * ( 1 - t ); } ); quad.f.clarao.value = 0; est.treme = 0; b3.cara = null;

	} );

}

let restam = 0; // batidas que faltam para o Gigachad acabar
function gigachad() {

	if ( restam > 0 ) { restam = 1; return; } // apertou de novo: volta na próxima batida
	pedido ++; return transforma( async g => {

		g.pede( 'parado' ); marcaModo( 'pose' ); est.giro = 0; await ritmo.proxima(); g.age( 'pose', .3 ); poeZoom( 0 ); est.pb = 1; brasas.onda.value = 0;
		await anima( 1.1, t => { g.cresce( mix( 1, 2, mola( t ) ) ); est.treme = .05 * Math.exp( - t * 4 ); if ( t > .35 ) est.altRef = refAltura( g ); } );
		g.cresce( 2 ); est.treme = 0; restam = 32;

	} );

}
const fimGigachad = () => transforma( async g => {

	est.pb = 0; await anima( .7, t => { g.cresce( mix( 2, 1, curva( t ) ) ); if ( est.atual === g ) est.altRef = refAltura( g ); } ); if ( noPalco() ) botao.textContent = ELENCO.geraldo.botao;

} );

botao.onclick = () => { if ( ! est.ocupado && noPalco() ) ( { b3nny: viraBennet, bennet: voltaB3nny, geraldo: gigachad }[ est.id ] )?.(); };

ritmo.ouvintes.add( () => {

	chat.batida(); if ( ! restam ) return;
	if ( -- restam === 0 ) fimGigachad(); else if ( noPalco() ) botao.textContent = `Volta em ${restam} ${restam > 1 ? 'batidas' : 'batida'}`;

} );

// ───────────── créditos

const creditos = $( '#creditos' ); $( '#verCreditos' ).onclick = () => creditos.showModal();
creditos.onclick = ev => { if ( ev.target === creditos ) { const q = creditos.getBoundingClientRect(); if ( ev.clientX < q.left || ev.clientX > q.right || ev.clientY < q.top || ev.clientY > q.bottom ) creditos.close(); } };

// ───────────── mão na tela: girar, inclinar e aproximar

const dedos = new Map(); let pinca = 0;
palco.onpointerdown = ev => { palco.setPointerCapture( ev.pointerId ); dedos.set( ev.pointerId, [ ev.clientX, ev.clientY ] ); est.giroV = 0; pinca = 0; };
palco.onpointermove = ev => {

	const d = dedos.get( ev.pointerId ); if ( ! d ) return; const dx = ev.clientX - d[ 0 ], dy = ev.clientY - d[ 1 ]; d[ 0 ] = ev.clientX; d[ 1 ] = ev.clientY;
	if ( dedos.size > 1 ) { const [ a, b ] = [ ...dedos.values() ], q = Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] ); if ( pinca ) poeZoom( est.zoom + ( q - pinca ) / 260 ); pinca = q; return; }
	if ( est.ocupado ) return; const k = 5.2 / palco.clientWidth * Math.min( 2.2, Math.max( 1, palco.clientWidth / 800 ) );
	if ( est.modo === 'andar' ) est.az = lim( est.az - dx * k * .5, - 1.05, 1.05 ); else { est.giro += dx * k; est.giroV = dx * k * 60; }
	if ( ev.pointerType === 'mouse' ) est.inc = lim( est.inc + dy * .0022, - .06, .42 );

};
palco.onpointerup = palco.onpointercancel = ev => { dedos.delete( ev.pointerId ); pinca = 0; };
palco.addEventListener( 'wheel', ev => { ev.preventDefault(); poeZoom( est.zoom - Math.sign( ev.deltaY ) * Math.min( .16, Math.abs( ev.deltaY ) * .0014 ) ); }, { passive: false } );
palco.ondblclick = () => poeZoom( est.zoom > .5 ? 0 : 1 );
addEventListener( 'keydown', ev => {

	if ( ! est.atual || ev.ctrlKey || ev.metaKey || ev.altKey || creditos.open || ev.target.matches?.( 'input' ) ) return;
	if ( '12345'.includes( ev.key ) ) abrePoder( ev.key - 1 ); else if ( ev.key.toLowerCase() === 'r' ) { abrePoder( 5 ); if ( ! botao.hidden && ! botao.disabled ) botao.click(); }
	else if ( ! ev.defaultPrevented && ! EMPE.matches ) setas( ev ); // com a tela em pé as setas rolam a página

} );

// ───────────── câmera

// quadro: [ altura que precisa caber na foto, quanto a foto anda para o lado ], para quem tem algo grande na mão ou atrás
// rosto: quantas vezes mais longe a câmera fica no zoom do rosto, para quem tem focinho, bico ou cabeça grande
const refAltura = p => { const f = p.fator ?? 1, a = p.altura * f, q = ELENCO[ p.nome ].quadro; return q ? q[ 0 ] * f : a < 2.1 ? 1.94 : a * ( a > 3.4 ? .97 : 1 ); };
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), alvo = new THREE.Vector3(), olhoV = new THREE.Vector3(); let tc = 0;

function camera( dt ) {

	const p = est.atual, f = p?.fator ?? 1, k = ( p?.escala ?? 1 ) * f; if ( ! p ) return; tc += dt;
	const corte = est.corte; est.corte = 0; const S = ( a, b, v ) => corte ? b : suave( a, b, v, dt );
	est.z = S( est.z, est.zoom, 4.5 ); est.azA = S( est.azA, est.modo === 'andar' ? est.az : 0, 5 ); est.incA = S( est.incA, est.inc, 6 ); est.ref = S( est.ref ?? 1.94, est.altRef, est.ocupado ? 6 : 2.6 );
	const P = p.grupo.position, R = est.ref, s = est.z, q = curva( s ); est.centro.set( S( est.centro.x, P.x + ( ELENCO[ p.nome ].quadro?.[ 1 ] ?? 0 ), 4 ), 0, S( est.centro.z, P.z, 4 ) );
	if ( p.malha.olho_e ) { p.malha.olho_e.getWorldPosition( v1 ); p.malha.olho_d.getWorldPosition( v2 ); olhoV.addVectors( v1, v2 ).multiplyScalar( .5 ); } else if ( p.meioOlhos ) p.osso.head.localToWorld( olhoV.copy( p.meioOlhos ) ); else olhoV.set( P.x, p.altura * .62, P.z );
	est.olho.set( S( est.olho.x, olhoV.x, 7 ), S( est.olho.y, olhoV.y, 7 ), S( est.olho.z, olhoV.z, 7 ) );
	const longe = est.longe ?? 1, d = Math.exp( mix( Math.log( 2.72 * R * longe ), Math.log( ( ELENCO[ p.nome ].rosto ?? 1 ) * k * Math.max( 1, longe * .92 ) ), s ) );
	alvo.set( mix( est.centro.x, est.olho.x, q ), mix( R * ( est.sobe ?? .50 ), est.olho.y - .035 * k, q ), mix( est.centro.z, est.olho.z - .03 * k, q ) );
	const el = mix( .018, .012, q ) + est.incA, a = est.azA; v1.set( Math.sin( a ) * Math.cos( el ), Math.sin( el ), Math.cos( a ) * Math.cos( el ) );
	cam.position.copy( alvo ).addScaledVector( v1, d ); // respiração de câmera na mão e tremor de impacto
	cam.position.x += ( Math.sin( tc * .71 ) + Math.sin( tc * 1.31 + 2 ) * .5 ) * .0016 * d; cam.position.y += ( Math.sin( tc * .93 + 1 ) + Math.sin( tc * 1.73 ) * .4 ) * .0012 * d;
	if ( est.treme ) { cam.position.x += ( Math.random() - .5 ) * est.treme * d; cam.position.y += ( Math.random() - .5 ) * est.treme * d; }
	cam.lookAt( alvo ); cam.updateMatrixWorld();
	quad.f.foco.value = d + mix( .1, .02, q ) * k; quad.f.alcance.value = mix( 9, 2.2, q ); quad.f.borrao.value = mix( 4, 13, q ) * palco.clientHeight * r.getPixelRatio() / 1080;

}

/** O personagem fica no meio do espaço livre entre o cartaz e a grade */
function mede() {

	const W = palco.clientWidth, H = palco.clientHeight; if ( ! W || ! H ) return; const pe = EMPE.matches; let dx = 0;
	if ( ! pe && ! tela.hidden ) { const a = cartaz.getBoundingClientRect().right, b = grade.getBoundingClientRect().left; dx = W / 2 - ( a + b ) / 2; }
	r.setSize( W, H ); cam.aspect = W / H; est.longe = pe ? Math.max( 1, .60 / ( W / H ) ) * 1.10 : 1; est.sobe = pe ? .525 : .50; if ( dx ) cam.setViewOffset( W, H, dx, 0, W, H ); else { cam.clearViewOffset(); cam.updateProjectionMatrix(); }
	if ( est.id ) danca.poe( ELENCO[ est.id ].nome, 138 * u() ); if ( $( '#abertura' ) ) poeTitulo();

}
const poeTitulo = () => { const h = innerHeight * .24; titulo[ 0 ].poe( 'HATE', h ); titulo[ 1 ].poe( 'RUSH', h ); };

// ───────────── resolução que se ajusta sozinha para manter 60 quadros

const maxima = g => ! CELULAR && g === 'ultra' ? Math.min( devicePixelRatio, 2 ) : nitidezDe( g ), nitidez = { max: maxima( est.graficos ), soma: 0, n: 0, espera: 3 }; // aqui só há uma pessoa no palco: o ULTRA do computador pode ir além do da luta
function ajusta( dt ) {

	if ( document.hidden || est.ocupado || ( nitidez.espera -= dt ) > 0 ) { nitidez.soma = nitidez.n = 0; return; }
	nitidez.soma += dt; if ( ++ nitidez.n < 45 ) return; const m = nitidez.soma / nitidez.n, a = r.getPixelRatio(); nitidez.soma = nitidez.n = 0;
	const b = lim( m > 1 / 50 ? a * .86 : m < 1 / 57 && a < nitidez.max ? a * 1.06 : a, Math.min( .6, nitidez.max ), nitidez.max ); if ( Math.abs( b - a ) > .01 ) { r.setPixelRatio( b ); nitidez.espera = 1.2; }

}

// ───────────── quadro a quadro

let antes = 0, ninguem = null;
function passo( dt, ms ) {

	ritmo.atualiza( ms ); tela.style.setProperty( '--g', ritmo.golpe.toFixed( 3 ) ); danca.atualiza( ritmo.n, ritmo.fase ); est.anima?.( dt );
	const p = est.atual; if ( ! p ) return;
	if ( ! dedos.size ) { est.giro += est.giroV * dt; est.giroV *= Math.exp( - 3.2 * dt ); } if ( est.modo === 'andar' ) est.giro = suave( Math.atan2( Math.sin( est.giro ), Math.cos( est.giro ) ), 0, 4, dt ); p.giro = est.giro;
	U.esforco.value = suave( U.esforco.value, Math.max( est.esforco, est.suor ?? 0 ), 3, dt ); U.brasa.value = .8 + .75 * ritmo.golpe; U.batida.value = ritmo.golpe; quad.f.pb.value = suave( quad.f.pb.value, est.pb, 7, dt );
	if ( ! est.anima ) quad.f.escuro.value = suave( quad.f.escuro.value, est.escuro ?? 0, est.escuro ? 22 : 9, dt );
	p.atualiza( dt, cam ); if ( p.tremor ) { p.grupo.position.x += ( Math.random() - .5 ) * .012 * p.tremor; p.grupo.rotation.z = ( Math.random() - .5 ) * .02 * p.tremor; p.grupo.rotation.x = p.tremor * .05; } else p.grupo.rotation.x = p.grupo.rotation.z = 0;
	if ( est.modo === 'pose' && p.modo === 'parado' && ! est.ocupado ) marcaModo( 'parado' );
	camera( dt ); cen.segue( p, dt ); brasas.atualiza( dt, p, est.hora === 'noite' ); quad.desenha();

}

function laco( ms ) { const dt = Math.min( .05, ( ms - antes ) / 1000 || .016 ); ajusta( ( ms - antes ) / 1000 ); antes = ms; passo( dt, ms ); }

async function abre() {

	const barraC = $( '#carga' ), diz = ( t, f ) => { if ( t ) $( '#aviso' ).textContent = t; barraC.style.width = f * 100 + '%'; barraC.parentElement.setAttribute( 'aria-valuenow', Math.round( f * 100 ) ); };
	await document.fonts.load( '900 40px "Archivo Variable"' ).catch( () => 0 ); poeTitulo(); let vivo = true; const baila = ms => { if ( ! vivo ) return; ritmo.atualiza( ms ); titulo.forEach( t => t.atualiza( ritmo.n, ritmo.fase ) ); requestAnimationFrame( baila ); }; requestAnimationFrame( baila );
	r = new THREE.WebGPURenderer( { antialias: false, powerPreference: 'high-performance' } ); palco.append( r.domElement ); r.domElement.setAttribute( 'role', 'img' ); await r.init();
	const caiu = r.onDeviceLost; r.onDeviceLost = info => { caiu.call( r, info ); r.setAnimationLoop( null ); est.ocupado = true; $( '#aviso' )?.append( '. A placa de vídeo parou, recarregue a página.' ); mostraLegenda( 'A placa de vídeo parou. Recarregue a página para continuar.', 1e6 ); };
	r.setPixelRatio( Math.min( nitidez.max, 1.5 ) ); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; cam = new THREE.PerspectiveCamera( 24, 1, .05, 600 ); cen = new Cenario( r );
	const quer = location.hash.slice( 1 ), id = quer === 'bennet' ? 'b3nny' : GRADE.includes( quer ) ? quer : 'neex', e = ELENCO[ id ]; baixa( id ).catch( () => 0 );
	await cen.monta( f => diz( null, f * .5 ) ); quad = new Quadro( r, cen, cam ); brasas = new Brasas( r, cen.cena ); marcaHora();
	diz( `Chamando ${e.nome}`, .5 ); const p = await traz( id, f => diz( null, .5 + f * .4 ) ); diz( 'Acendendo a luz', .92 ); await espera( .05 );
	est.id = id; tela.hidden = false; marcaGrade( id ); pintaCartaz( id ); mede(); await poeNoPalco( p, id ); p.age( p.entrada, 0 ); marcaModo( p.entrada ); botao.disabled = false;
	passo( .016, performance.now() ); await espera( .05 ); passo( .016, performance.now() ); quad.f.escuro.value = 0; diz( 'Pronto', 1 ); chat.assunto( id );
	new ResizeObserver( mede ).observe( palco ); addEventListener( 'resize', mede );
	if ( import.meta.env.DEV && location.search.includes( 'teste' ) ) { vivo = false; window.__jogo = { est, r, cen, cam, quad, brasas, ritmo, vivos, chat, passo, escolhe, mudaHora, viraBennet, voltaB3nny, gigachad, poeZoom, marcaModo, fala, danca, mede, luz }; $( '#abertura' ).remove(); document.title = 'pronto'; return; }
	await ritmo.proxima(); vivo = false; const ab = $( '#abertura' ); ab.classList.add( 'sai' ); setTimeout( () => ab.remove(), 900 ); antes = performance.now(); r.setAnimationLoop( laco );
	adianta( id );

}

abre().catch( e => { console.error( e ); $( '#aviso' ).textContent = 'O 3D não abriu neste navegador. Atualize o Chrome, o Edge ou o Safari e recarregue a página.'; } );
