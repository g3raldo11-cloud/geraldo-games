// HATE RUSH Perdizes, a luta: junta música, personagem, haters, câmera e tela, e roda o quadro.
import '@fontsource-variable/archivo/wdth.css';
import './jogo.css';
import * as THREE from 'three/webgpu';
import { ELENCO, GRADE } from '../elenco/dados.js';
import { RAIZ } from '../elenco/comum.js';
import { ritmo } from '../elenco/ritmo.js';
import { U } from '../elenco/materiais.js';
import { Musica, parede } from './musica.js';
import { Som } from './som.js';
import { Entrada } from './entrada.js';
import { Mundo } from './mundo.js';
import { Jogador } from './jogador.js';
import { CameraAcao } from './camera.js';
import { Imagem } from './imagem.js';
import { Fx } from './fx.js';
import { Hud } from './hud.js';
import { traz } from './corpos.js';
import { Turma, DUPLAS } from './parceiros.js';
import { Itens } from './itens.js';
import { Missao, MISSOES } from './missao.js';
import { Diretor } from './diretor.js';
import { Tutorial } from './tutorial.js';
import { progresso } from './progresso.js';
import { tintaDeLuta } from './contas.js';
import { abrePausa, abreFim, liga, navega } from './paineis.js';
import { Bonus, statusDeLuta } from './figurinhas.js';
import { aplica } from './opcoes.js';
import { PoderesDoJogo } from './encaixe.js';
import { CELULAR, CAPRICHO, NITIDEZ } from '../elenco/aparelho.js';
import { Nitidez } from './nitidez.js';
import { aoEntrar, vigia } from './celular.js';
import { TELA } from './tela.js';

// as outras partes entram sozinhas quando a pasta delas existe; até lá, os dublês
const parte = async ( achou, nome, reserva ) => { const f = Object.values( achou )[ 0 ]; if ( f && ! ( import.meta.env.DEV && new URLSearchParams( location.search ).has( 'duble' ) ) ) try { const m = await f(); if ( m[ nome ] ) return m[ nome ]; } catch ( e ) { console.warn( nome + ' não abriu, usando a reserva:', e ); } return reserva(); };
const pegaCidade = () => parte( import.meta.glob( '../cidade/cidade.js' ), 'Cidade', async () => ( await import( './duble.js' ) ).CidadeDuble ), pegaPoderes = () => parte( import.meta.glob( '../poderes/poderes.js' ), 'Poderes', () => null ), pegaInimigos = () => parte( import.meta.glob( '../inimigos/inimigos.js' ), 'Inimigos', async () => ( await import( './hater.js' ) ).InimigosReserva );

const $ = s => document.querySelector( s ), Q = new URLSearchParams( location.search ), TESTE = import.meta.env.DEV && Q.has( 'teste' ), palco = $( '#palco' ), capa = $( '#capa' ), J = { TESTE };
const ids = Object.keys( ELENCO ), id = ids.includes( location.hash.slice( 1 ) ) ? location.hash.slice( 1 ) : ( GRADE?.[ 0 ] ?? 'joseph' );
addEventListener( 'hashchange', () => location.reload() );

function abreCapa() {

	const D = ELENCO[ id ]; tintaDeLuta( id, D.tinta ).forEach( ( c, i ) => document.documentElement.style.setProperty( '--t' + ( i + 1 ), c ) ); document.documentElement.dataset.modo = J.entrada.modo;
	capa.innerHTML = `<img alt="" src="${RAIZ}assets/tela/retrato/${id}.webp"><div class="capa-t"><h1></h1><p class="sub"></p><dl></dl><div class="barra"><i></i></div><button class="entrar" type="button" hidden>ENTRAR AO VIVO</button></div>`; capa.querySelector( 'h1' ).textContent = D.nome; capa.querySelector( '.sub' ).textContent = D.classe ?? D.tipo;
	for ( const [ t, d ] of [ [ 'Clique', 'golpe leve, 1 batida' ], [ 'Botão direito', 'golpe pesado, 2 batidas' ], [ 'Shift', 'esquiva' ], [ 'F', 'defesa' ], [ '1 a 5', 'poderes' ], [ 'R', 'especial com o HYPE cheio' ] ] ) { const a = document.createElement( 'dt' ), b = document.createElement( 'dd' ); a.textContent = t; b.textContent = d; capa.querySelector( 'dl' ).append( a, b ); }
	capa.querySelector( '.entrar' ).addEventListener( 'click', aoEntrar ); vigia( () => pausa( true ) );

}

async function comeca() {

	J.entrada = new Entrada( palco ); abreCapa(); const barra = capa.querySelector( '.barra i' ), parte = {}, avisa = ( k, peso ) => f => { parte[ k ] = f * peso; barra.style.scale = Math.min( 1, Object.values( parte ).reduce( ( a, b ) => a + b, 0 ) ) + ' 1'; };
	const r = J.r = new THREE.WebGPURenderer( { antialias: false, powerPreference: 'high-performance', forceWebGL: Q.has( 'webgl' ) } ); await r.init(); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; palco.append( r.domElement ); const cam = J.cam = new THREE.PerspectiveCamera( 48, 1, .06, 600 ); cam.layers.enable( 1 ); cam.layers.enable( 2 );
	J.pr = NITIDEZ; const mede = () => { const w = palco.clientWidth || TELA.w, h = palco.clientHeight || TELA.h; r.setPixelRatio( J.pr ); r.setSize( w, h ); cam.aspect = w / h; cam.updateProjectionMatrix(); }; mede(); new ResizeObserver( mede ).observe( palco ); // o iPhone muda o tamanho da página depois de avisar que virou
	J.leve = CELULAR && ! Q.has( 'cheio' ) || Q.has( 'leve' ); const capricho = J.capricho = Q.has( 'leve' ) ? Math.min( .5, CAPRICHO ) : CAPRICHO; const musica = J.musica = new Musica(), sons = new Som( musica ), hora = Q.get( 'hora' ) ?? 'sol';
	const Cidade_ = await pegaCidade(), [ cidade, pers ] = await Promise.all( [ Cidade_.cria( r, { hora, qualidade: capricho, aviso: avisa( 'cidade', .35 ) } ), traz( id, { leve: J.leve, aviso: avisa( 'pers', .35 ) } ) ] ); J.cidade = cidade;
	const fx = new Fx( cidade.cena, cidade.luz ?? 4 ), imagem = J.imagem = new Imagem( r, cidade.cena, cam, { capricho } ); J.nitidez = new Nitidez( x => imagem.nitidez( x / NITIDEZ ), { max: NITIDEZ } ); if ( CELULAR ) J.nitidez.vai( 1, 3 ); imagem.hora( hora, cidade.exposicao, cidade.ar ); const camera3 = new CameraAcao( cam, cidade );
	const M = J.mundo = new Mundo( { renderer: r, cidade, camera: cam, camera3, musica, sons, fx, imagem, entrada: J.entrada } ); cidade.cena.add( pers.grupo ); pers.ambiente( cidade.ambiente ); M.inimigos = await ( await pegaInimigos() ).cria( M, avisa( 'haters', .2 ) ); M.itens = new Itens( M ); const eu = J.eu = new Jogador( M, pers, { status: statusDeLuta( id ), arma: progresso.de( id ).arma } ); M.dono = id; M.jogador = eu; M.lutadores.push( eu ); const n0 = Q.has( 'livre' ) ? 0 : daVez(); M.vai( M.casa( MISSOES[ n0 ]?.lugar ) ); await Promise.all( [ cidade.carregaPerto?.( eu.pos ) ] );
	M.qualidade = capricho; M.teto = capricho >= 1 ? 20 : capricho >= .5 ? 7 : 5; M.poderes = new PoderesDoJogo( await pegaPoderes(), M, { personagem: x => traz( x, { leve: J.leve } ), troca } ); const hud = J.hud = new Hud( $( '#hud' ), $( '#toque' ), M ); M.hud = hud; hud.veste( eu, progresso.nivel ); await M.poderes.prepara( id, pers ); new Bonus( M ); aplica( J ); liga( J ); J.entrada.trocou = m => hud.modo( m ); J.entrada.toque( $( '#toque' ), $( '#toque .manche' ) );
	M.aoPerder = () => { hud.grande( 'CAIU A CONEXÃO', 'Voltando em 2 segundos', 2, 'ruim' ); musica.abafa( 3, 500 ); const t = M.t; const volta = () => { if ( M.t - t < 2 ) { M.emBatidas( .25, volta ); return; } const casa = M.roteiro?.casa; eu.volta( casa?.pos ?? M.ponto( 2.5 ), casa?.rumo ); if ( casa ) M.vai( casa ); M.roteiro?.voltou?.(); }; M.emBatidas( 1, volta ); };
	M.turma = new Turma( M ); M.acao = a => { if ( a.startsWith( 'parceiro' ) ) M.turma.chama( + a.slice( - 1 ) - 1 ); }; avisa( 'fim', .1 )( 1 ); quadro( 1 / 60 ); if ( ! TESTE ) r.setAnimationLoop( laco ); const bt = capa.querySelector( '.entrar' ); capa.querySelector( '.barra' ).hidden = true; bt.hidden = false;
	const entra = () => { if ( J.dentro ) return; J.dentro = true; J.entrada.ouve = null; J.entrada.ligada = true; J.entrada.fila.length = 0; musica.liga().then( () => sons.aquece() ); capa.classList.add( 'saindo' ); setTimeout( () => { capa.hidden = true; }, 460 ); $( '#hud' ).hidden = false; hud.modo( J.entrada.modo ); M.diretor = new Diretor( M ); if ( Q.has( 'livre' ) ) livre(); else if ( faltaAula() ) tutorial( ! Object.keys( progresso.d.aulas ?? {} ).length ); else missao( daVez() ); if ( J.entrada.modo === 'toque' ) document.documentElement.requestFullscreen?.( { navigationUI: 'hide' } )?.then?.( () => screen.orientation?.lock?.( 'landscape' ).catch( () => {} ) )?.catch?.( () => {} ); };
	J.entra = entra; bt.addEventListener( 'click', entra ); J.entrada.ouve = a => { if ( a !== 'pausa' ) entra(); return true; }; bt.focus( { preventScroll: true } ); document.addEventListener( 'visibilitychange', () => { if ( document.hidden && J.dentro ) pausa( true ); } ); document.title = 'pronto'; if ( TESTE ) window.__jogo = J; setTimeout( () => { if ( ! TESTE ) document.title = ELENCO[ id ].nome + ' ao vivo: HATE RUSH Perdizes'; }, 50 );

}

// ───────────── parceiros: baixam com o jogo andando e entram quando ficam prontos

let chamando = 0;
async function chegaTurma() {

	const M = J.mundo, vez = ++ chamando, quem = ( progresso.d.dupla?.length === 2 ? progresso.d.dupla : DUPLAS[ id ] ).filter( x => x !== id && ELENCO[ x ] ).slice( 0, 2 ); for ( const i of [ 0, 1 ] ) { const p = M.turma.L[ i ]; if ( p && p.pers.nome !== quem[ i ] ) M.turma.sai( i ); }
	for ( const [ i, x ] of quem.entries() ) if ( ! M.turma.L[ i ] ) try {

		const p = await traz( x, { leve: true } ); if ( vez !== chamando ) { p.descarta?.(); return; } p.ambiente( M.cidade.ambiente ); p.grupo.position.y = - 50; M.cena.add( p.grupo ); if ( ! TESTE ) await J.r.compileAsync( p.grupo, J.cam, M.cena ); await M.poderes.prepara( x, p ); if ( vez !== chamando ) { p.grupo.removeFromParent(); p.descarta?.(); return; } M.turma.entra( p, i );

	} catch ( e ) { console.warn( 'parceiro não veio:', x, e ); }

}

// ───────────── roteiros: missão ou rua sem parar

const daVez = () => Math.min( progresso.d.missao, Math.max( ...Object.keys( MISSOES ).map( Number ) ) );
/** troca de corpo no meio da luta: B3NNY vira BENNET e volta */
function troca( q, pers ) { const M = J.mundo; q.pers.grupo.visible = false; if ( ! pers.grupo.parent ) M.cena.add( pers.grupo ); pers.grupo.visible = true; q.veste( pers ); q.desenha( 0, M.bat ); if ( q === M.jogador ) J.hud.veste( q, progresso.nivel ); }
function recomeca() { const M = J.mundo; M.roteiro?.descarta?.(); M.bat = J.musica.batida(); M.inimigos.limpa(); M.itens.limpa(); M.golpesVindo.length = M.tiros.length = 0; M.calor = 0; M.melhorNota = 0; M.moedas = 0; M.camera3.cena = null; M.diretor.livre = false; M.diretor.ev = null; if ( J.eu.estado === 'vence' ) J.eu.muda( 'livre' ); J.eu.vida = J.eu.vidaMax; J.hud.vida(); }
/** o tutorial vem logo depois da escolha. Quem já aprendeu com outro personagem só vê os poderes do novo */
const faltaAula = () => Q.has( 'aula' ) || ! TESTE && ! progresso.d.aulas?.[ id ];
function tutorial( todo = true ) { recomeca(); const M = J.mundo; M.roteiro = new Tutorial( M, { so: todo ? null : [ 'poderes', 'especial' ], fim: () => missao( daVez() ) } ); M.roteiro.comeca(); }
/** os amigos só chegam depois do tutorial, para não roubar a vez de quem está aprendendo */
let turmaVem = false; const juntaTurma = () => { if ( turmaVem || Q.has( 'so' ) ) return; turmaVem = true; chegaTurma(); };
function missao( n ) { recomeca(); juntaTurma(); const M = J.mundo; M.roteiro = new Missao( M, n, { fim: fimDaMissao } ); M.roteiro.comeca(); }
function livre() { recomeca(); juntaTurma(); const M = J.mundo; M.roteiro = M.diretor; M.diretor.soltaRua(); }
function fimDaMissao( r ) {

	const M = J.mundo; r.moedas += M.moedas ?? 0; progresso.moedas( r.moedas ); const subiu = progresso.ganha( progresso.d.missao > r.missao ? r.xp * .25 : r.xp ); progresso.d.missao = Math.max( progresso.d.missao, r.missao + 1 ); progresso.salva(); r.subiu = subiu; r.nivel = progresso.nivel; r.proxima = MISSOES[ r.missao + 1 ] ? r.missao + 1 : null; document.exitPointerLock?.(); J.entrada.ligada = false; J.entrada.ouve = () => true;
	J.fim = abreFim( r, { id, denovo: () => { solta(); missao( r.missao ); }, proxima: () => { solta(); missao( r.proxima ); }, livre: () => { solta(); livre(); } } );

}
function solta() { J.fim = null; J.entrada.ouve = null; J.entrada.ligada = true; J.entrada.soltaTudo(); }

// ───────────── pausa

let painel = null;
function pausa( sim ) {

	if ( ! J.dentro || J.fim || sim === !! painel ) return; const M = J.mundo; if ( sim ) { M.pausado = true; J.musica.dorme(); document.exitPointerLock?.(); J.entrada.ligada = false; J.entrada.ouve = ac => { if ( ac === 'pausa' ) pausa( false ); else navega( ac ); return true; }; painel = abrePausa( J, id, () => pausa( false ) ); }
	else { painel.remove(); painel = null; J.musica.acorda(); M.pausado = false; J.entrada.ligada = true; J.entrada.ouve = null; J.entrada.soltaTudo(); }

}

// ───────────── quadro

let antes = 0; const olha0 = { x: 0, y: 0 };
function laco( ms ) { const dt = Math.min( .05, ( ms - antes ) / 1000 || 1 / 60 ); if ( J.dentro && ! J.mundo.pausado ) J.nitidez.quadro( ( ms - antes ) / 1000 ); antes = ms; quadro( dt ); }

function quadro( dt, desenha = true ) {

	const M = J.mundo, E = J.entrada, j = J.eu, c = M.camera3; if ( M.pausado ) E.atualiza( dt ); else {

		E.atualiza( dt ); const m = E.move, n = Math.hypot( m.x, m.y ), d = j.dir; const s = Math.sin( c.giro ), k = Math.cos( c.giro ); d.n = J.dentro ? Math.min( 1, n ) : 0; if ( n > .01 ) { d.x = ( s * m.y - k * m.x ) / n; d.z = ( k * m.y + s * m.x ) / n; }
		if ( J.dentro ) for ( const a of E.fila ) { if ( a.a === 'pausa' ) { E.fila.length = 0; pausa( true ); break; } if ( a.a === 'pula' || a.a === 'usa' && E.modo === 'controle' && M.roteiro?.pula ) M.roteiro?.pula?.(); else if ( a.a[ 0 ] === '-' ) j.solta( a.a.slice( 1 ) ); else if ( a.a !== 'mic' && ! a.a.startsWith( 'parceiro' ) ) j.aperta( a.a, J.musica.batida( a.ms ) - j.calibra / 1000 / M.spb ); else M.acao?.( a.a ); } E.fila.length = 0; if ( M.pausado ) return;
		M.passo( dt ); if ( J.dentro && ! M.roteiro?.poderes ) M.diretor.atualiza( dt ); if ( ! J.dentro ) c.giro += dt * .12; c.atualiza( dt, M.bat, j, J.dentro ? E.olha : olha0, j.trava, M.briga, ritmo.golpe ); U.batida.value = ritmo.golpe; M.cidade.atualiza( dt, J.cam ); M.cidade.segue( j.pos ); for ( const l of M.lutadores ) if ( l.pers ) { l.pers.rosto( dt, J.cam ); l.pers.carga?.passo( l.pers.t ); } if ( J.dentro ) J.hud.atualiza( dt );

	}
	if ( desenha ) J.imagem.desenha();

}
Object.assign( J, { trocaDupla: () => turmaVem && chegaTurma(), quadro, pausa, parede, ritmo, missao, livre, tutorial, progresso } );
comeca().catch( e => { console.error( e ); capa.innerHTML = '<p class="abrindo"></p>'; capa.firstChild.textContent = 'O jogo não abriu: ' + ( e.message ?? e ) + '. Recarregue a página.'; } );
