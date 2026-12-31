// Monta a cidade: lê o mapa (mapa.py), ergue chão, casas, lojas e marcos e grava os pedaços comprimidos.
// Uso: node gera.mjs mapa.json medias.json arte.json saida
import fs from 'fs'; import path from 'path'; import { MeshoptEncoder as ME } from 'meshoptimizer'; import { ShapeUtils, Vector2 } from 'three';
import { N, LUZ, JEITO, lin, vezes, mistura, sorteio, Malha, Quadro, CAMPOS, painel, arte, caixa } from './malha.mjs';
import { planeja, ergue, COR, m, liso } from './casas.mjs';
import { modelos, cacos } from './modelos.mjs';
import { plantas } from './arvores.mjs';
import { limpa } from './limpa.mjs';
await ME.ready;
const [ , , fMapa, fMed, fArte, saida ] = process.argv, mapa = JSON.parse( fs.readFileSync( fMapa ) ), medias = JSON.parse( fs.readFileSync( fMed ) ), arteJ = JSON.parse( fs.readFileSync( fArte ) );
const A = id => { const a = arteJ.onde[ id ]; if ( !a ) throw Error( 'sem arte ' + id ); return a; };
const RL = mapa.relevo, h = ( x, z ) => { const a = Math.min( Math.max( ( x - RL.x0 ) / RL.passo, 0 ), RL.n - 1.001 ), b = Math.min( Math.max( ( z - RL.z0 ) / RL.passo, 0 ), RL.m - 1.001 ), i = Math.floor( a ), j = Math.floor( b ), u = a - i, v = b - j, g = RL.h, o = j * RL.n + i; return ( ( g[ o ] * ( 1 - u ) + g[ o + 1 ] * u ) * ( 1 - v ) + ( g[ o + RL.n ] * ( 1 - u ) + g[ o + RL.n + 1 ] * u ) * v ) / 100; };
const grupos = new Map(), CEL = 72, malha = ( tipo, x, z, cel ) => { const i = Math.floor( ( x + 720 ) / cel ), j = Math.floor( ( z + 424 ) / cel ), k = `${tipo}_${i}_${j}`; if ( !grupos.has( k ) ) grupos.set( k, new Malha() ); return grupos.get( k ); };
const perto = ( x, z ) => malha( 'p', x, z, CEL ), longe = ( x, z ) => malha( 'l', x, z, CEL ), S = [], vidros = [], soltos = [], circulos = [];
export const ctx = { mapa, medias, A, h, perto, longe, S, vidros, soltos, circulos, malha, COR };

// ---------- lotes ----------
const telhas = [ medias.telha, vezes( medias.telha, .8 ), mistura( medias.telha, COR.areia, .18 ), vezes( mistura( medias.telha, COR.carvao, .3 ), .9 ), vezes( medias.telha, 1.15 ) ];
const planos = mapa.lotes.map( ( L, i ) => planeja( L, i, mapa, h, medias ) ), ordem = planos.filter( P => [ 'loja', 'boteco', 'predinho', 'galpao' ].includes( P.tipo ) ).sort( ( a, b ) => Math.hypot( a.a[ 0 ] - 70, a.a[ 1 ] + 5 ) - Math.hypot( b.a[ 0 ] - 70, b.a[ 1 ] + 5 ) );
const BARES = [ 0, 31, 41, 5, 15 ]; { let n = 0, bar = 0; const fila = arteJ.nomes.map( ( _, i ) => i ).filter( i => ![ 0, 31 ].includes( i ) ); const r = sorteio( 77 ); fila.sort( () => r() - .5 ); for ( const P of ordem ) P.nome = P.tipo === 'boteco' && bar < 40 ? BARES[ bar ++ % ( bar < 3 ? 2 : 5 ) ] : fila[ n ++ % fila.length ]; }
for ( const P of planos ) { P.A = A; P.medias = medias; P.vidros = vidros; P.telha = telhas[ P.i % telhas.length ]; const c = P.q.p( P.w / 2, 0, -6 ); ergue( perto( c[ 0 ], c[ 2 ] ), 0, P, S ); ergue( longe( c[ 0 ], c[ 2 ] ), 1, P, S ); }

// ---------- chão ----------
const chaoM = ( x, z ) => malha( 'c', x, z, 160 ), tri2 = ( f, b = [] ) => { let c = f.map( p => new Vector2( ...p ) ); const B = b.map( l => l.map( p => new Vector2( ...p ) ) ); if ( ShapeUtils.area( c ) < 0 ) c = c.reverse(); B.forEach( ( l, i ) => { if ( ShapeUtils.area( l ) > 0 ) B[ i ] = l.reverse(); } ); return [ [ ...c, ...B.flat() ], ShapeUtils.triangulateShape( c, B ) ]; };
const hash = s => { let k = 7; for ( const c of s ) k = ( k * 31 + c.charCodeAt( 0 ) ) >>> 0; return ( k % 1000 ) / 1000; }, eps = .5;
export function piso( M, f, b, y, cam, cor, ang, o = {} ) {
	const [ P, T ] = tri2( f, b ), ca = Math.cos( ang ), sa = Math.sin( ang ), us = P.map( p => p.x * ca + p.y * sa ), vs = P.map( p => - p.x * sa + p.y * ca ), t = [ 2.4, 2.6, 2.6, 1.9, 2, 2.5, 1.8, 2.4, 2.2, 2, 3, 2.4, 2, 1, 1.5, 1.4, 2.4, 1.6, 3.2, 1.2, 1.6, .5, 1, 1.5 ][ N[ cam ] ], U = Math.floor( Math.min( ...us ) / t ) * t, V = Math.floor( Math.min( ...vs ) / t ) * t, s = M.n;
	P.forEach( ( p, i ) => { const nx = ( h( p.x - eps, p.y ) - h( p.x + eps, p.y ) ), nz = h( p.x, p.y - eps ) - h( p.x, p.y + eps ), k = Math.hypot( nx, 1, nz ), e = { cam: N[ cam ], cor, baixo: o.tipo || 2, ...o.e }; M.ponto( e, p.x, h( p.x, p.y ) + y, p.y, nx / k, 1 / k, nz / k, us[ i ] - U, vs[ i ] - V ); if ( o.dist ) { const [ a, c ] = o.dist( p.x, p.y ); M.v[ ( M.n - 1 ) * CAMPOS + 6 ] = a; M.v[ ( M.n - 1 ) * CAMPOS + 7 ] = c; } } );
	for ( const [ a, c, d ] of T ) { const A2 = P[ a ], B2 = P[ c ], C2 = P[ d ]; ( B2.x - A2.x ) * ( C2.y - A2.y ) - ( B2.y - A2.y ) * ( C2.x - A2.x ) > 0 ? M.i.push( s + a, s + d, s + c ) : M.i.push( s + a, s + c, s + d ); }
}
const GER = -.166, guiaCor = mistura( COR.concreto, COR.branco, .25 );
for ( const o of mapa.chao ) {
	const c = o.f[ 0 ], M = chaoM( ...c ), y = o.y || 0, P = o.l >= 0 ? planos[ o.l ] : null, q = o.q >= 0 ? mapa.quadras[ o.q ] : null, hq = o.q >= 0 ? hash( 'q' + o.q ) : 0;
	if ( o.t === 'pista' ) { const [ ax, az, dx, dz, me ] = o.e; piso( M, o.f, o.b, y, 'asfalto', vezes( medias.asfalto, .92 ), GER, { tipo: 1, dist: ( x, z ) => [ Math.max( 0, Math.min( 15.9, 8 - ( x - ax ) * dz + ( z - az ) * dx ) ), me ] } ); }
	else if ( o.t === 'guia' ) piso( M, o.f, o.b, y, 'concreto', guiaCor, GER, { tipo: 2 } );
	else if ( o.t === 'calcada' ) P ? piso( M, o.f, o.b, y, P.calcada, P.calCor, o.a || 0, { tipo: P.calcada === 'terra' || P.calcada === 'grama' ? 3 : 2 } ) : piso( M, o.f, o.b, y, 'cimento', medias.cimento, GER, {} );
	else if ( o.t === 'lote' ) piso( M, o.f, o.b, y - ( P.tipo === 'vazio' ? .02 : 0 ), P.piso, P.pisoCor, GER, { tipo: P.piso === 'terra' || P.piso === 'grama' ? 3 : 2 } );
	else if ( o.t === 'piso_praca' ) piso( M, o.f, o.b, y, 'portuguesa', medias.portuguesa, o.a, {} );
	else if ( o.t === 'piso_vargas' ) piso( M, o.f, o.b, y, 'caquinho', medias.caquinho, o.a, {} );
	else if ( o.t === 'largo' ) piso( M, o.f, o.b, y, 'paralelo', medias.paralelo, o.a, {} );
	else if ( o.t === 'patio' ) piso( M, o.f, o.b, y, 'bloquete', medias.bloquete, GER, {} );
	else if ( o.t === 'agua' ) piso( M, o.f, o.b, y, 'asfalto', lin( '#3f5a4c' ), GER, { tipo: 4, e: { lustro: .9 } } );
	else if ( o.t === 'miolo' ) piso( M, o.f, o.b, y, hq < .5 ? 'terra' : 'grama', hq < .5 ? medias.terra : medias.grama, GER, { tipo: 3 } );
	else if ( o.t === 'campo' ) piso( M, o.f, o.b, y, 'grama', mistura( medias.grama, COR.verde, .4 ), GER, { tipo: 3 } );
	else piso( M, o.f, o.b, y, 'grama', o.t === 'mato' ? vezes( mistura( medias.grama, COR.verde, .3 ), .8 ) : mistura( medias.grama, COR.verde, .35 ), GER, { tipo: 3 } );
}
// espelho do meio-fio, muretas dos canteiros e paredes do canal
function espelho( g, y0, y1, cor, fora = 1, cam = 'concreto' ) {
	const n = g.length; let ar = 0; g.forEach( ( p, i ) => { const b = g[ ( i + 1 ) % n ]; ar += p[ 0 ] * b[ 1 ] - b[ 0 ] * p[ 1 ]; } ); let u = 0;
	for ( let i = 0; i < n; i ++ ) { let a = g[ i ], b = g[ ( i + 1 ) % n ]; if ( ( ar > 0 ) === ( fora > 0 ) ) [ a, b ] = [ b, a ]; const L = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), k = Math.max( 1, Math.ceil( L / 5 ) ); for ( let j = 0; j < k; j ++ ) { const p = [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * j / k, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * j / k ], q = [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * ( j + 1 ) / k, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * ( j + 1 ) / k ], hp = h( ...p ), hq = h( ...q ); chaoM( ...p ).quad( { cam: N[ cam ], cor, baixo: 2 }, [ p[ 0 ], hp + y0, p[ 1 ] ], [ q[ 0 ], hq + y0, q[ 1 ] ], [ q[ 0 ], hq + y1, q[ 1 ] ], [ p[ 0 ], hp + y1, p[ 1 ] ], [ u, 0, u + L / k, 0, u + L / k, y1 - y0, u, y1 - y0 ] ); u += L / k; } }
}
for ( const q of mapa.quadras ) { espelho( q.g, -.03, .15, guiaCor ); for ( const c of q.canteiros ) espelho( c, .12, .33, mistura( guiaCor, COR.branco, .3 ) ); }
for ( const a of mapa.aguas ) espelho( a, -2.4, .14, COR.concreto, -1 );

// ---------- pintura do chão: faixas de pedestre coloridas e a roda da praça ----------
const D = malha( 'd', 0, 0, 5000 ), PINTA = [ null, null, '#ff2f6d', '#1fc7b2', '#ffc400', '#7b4bff' ];
const risco = ( cx, cz, dx, dz, a0, a1, b0, b1, cor, y = .012, o = {} ) => { const p = ( a, b ) => { const x = cx + dx * a - dz * b, z = cz + dz * a + dx * b; return [ x, h( x, z ) + y, z ]; }; D.quad( { cam: N.reboco, cor, baixo: 1, ...o }, p( a0, b1 ), p( a1, b1 ), p( a1, b0 ), p( a0, b0 ), [ a0 + 9, b0 + 9, a1 + 9, b0 + 9, a1 + 9, b1 + 9, a0 + 9, b1 + 9 ] ); };
mapa.faixas.forEach( ( [ x, z, dx, dz, me, s ], i ) => { const c = PINTA[ i % PINTA.length ], n = Math.floor( ( me * 2 - .5 ) / .8 ); if ( c ) risco( x, z, dx, dz, -1.7, 1.7, - me + .15, me - .15, vezes( lin( c ), .8 ), .008, { fase: ( i % 4 ) / 4, luz: LUZ.neon } ); for ( let j = 0; j < n; j ++ ) { const b = - n * .4 + j * .8 + .2; risco( x, z, dx, dz, -1.5, 1.5, b, b + .4, [ .72, .71, .66 ], .013, { fase: j / n } ); } if ( s < 0 ) risco( x, z, dx, dz, -2.6, -2.25, .1, me - .2, [ .7, .69, .64 ] ); else risco( x, z, dx, dz, 2.25, 2.6, - me + .2, -.1, [ .7, .69, .64 ] ); } );
for ( const r of mapa.ruas ) { if ( r.mao || r.classe !== 'tertiary' && !/João Luciano|Augusto Luis|Euclides|Nossa Senhora/.test( r.nome ) ) continue; for ( let i = 0; i < r.pontos.length - 1; i ++ ) { const a = r.pontos[ i ], b = r.pontos[ i + 1 ], L = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), dx = ( b[ 0 ] - a[ 0 ] ) / L, dz = ( b[ 1 ] - a[ 1 ] ) / L; for ( let t = 9; t < L - 11; t += 6 ) risco( a[ 0 ] + dx * t, a[ 1 ] + dz * t, dx, dz, 0, 2.6, -.07, .07, lin( '#d9a21b' ) ); } }

// ---------- luz de loja vazando para a calçada ----------
const G = malha( 'g', 0, 0, 5000 ); for ( const P of planos ) for ( const v of P.vaos || [] ) if ( P.L.com && ( v.tipo === 'aberta' || v.tipo === 'vitrine' ) ) { const q = P.q, k = 4, sai = 3.1, L = ( u, d ) => { const p = q.p( u, 0, d ); return [ p[ 0 ], h( p[ 0 ], p[ 2 ] ) + .165, p[ 2 ] ]; }, um = ( v.u0 + v.u1 ) / 2, w = ( v.u1 - v.u0 ) / 2; for ( let i = 0; i < k; i ++ ) { const d0 = .02 + sai * i / k, d1 = .02 + sai * ( i + 1 ) / k, a = w * ( 1 + d0 * .28 ), b = w * ( 1 + d1 * .28 ), U = i / k, V = ( i + 1 ) / k; G.quad( { cam: 64, cor: mistura( [ 1, .62, .30 ], P.vivo, .25 ), luz: LUZ.janela, fase: v.fase }, L( um - b, d1 ), L( um + b, d1 ), L( um + a, d0 ), L( um - a, d0 ), [ 0, V, 1, V, 1, U, 0, U ] ); } }

// ---------- resto (marcos, postes, carros...) ----------
const noPol = ( g, x, z ) => { let d = false; for ( let i = 0, j = g.length - 1; i < g.length; j = i ++ ) { const a = g[ i ], b = g[ j ]; if ( ( a[ 1 ] > z ) !== ( b[ 1 ] > z ) && x < ( b[ 0 ] - a[ 0 ] ) * ( z - a[ 1 ] ) / ( b[ 1 ] - a[ 1 ] ) + a[ 0 ] ) d = ! d; } return d; };
ctx.pisoEm = ( x, z ) => mapa.quadras.some( q => noPol( q.g, x, z ) ) ? .15 : 0; ctx.planos = planos; ctx.modelos = modelos( A );
for ( const f of [ './marcos.mjs', './coisas.mjs' ] ) await ( await import( f ) ).default( ctx );
for ( const [ id, o ] of Object.entries( ctx.modelos ) ) { grupos.set( 'm_' + id, o.M ); if ( o.L ) grupos.set( 'm_' + id + '.1', o.L ); } for ( const [ id, M ] of Object.entries( { ...cacos(), ...plantas() } ) ) grupos.set( 'm_' + id, M );

// ---------- grava ----------
fs.mkdirSync( saida, { recursive: true } ); for ( const f of fs.readdirSync( saida ) ) if ( f.endsWith( '.bin' ) ) fs.unlinkSync( path.join( saida, f ) );
const u16 = v => Math.max( 0, Math.min( 65535, Math.round( v ) ) ), u8 = v => Math.max( 0, Math.min( 255, Math.round( v ) ) ), n8 = v => u8( v * 127 + 128 );
export function empacota( M ) {
	const nv = M.n, V = M.v; if ( !nv ) return null; const mn = [ 1e9, 1e9, 1e9 ], mx = [ -1e9, -1e9, -1e9 ]; for ( let i = 0; i < nv; i ++ ) for ( let k = 0; k < 3; k ++ ) { const v = V[ i * CAMPOS + k ]; if ( v < mn[ k ] ) mn[ k ] = v; if ( v > mx[ k ] ) mx[ k ] = v; }
	const ext = Math.max( ...mx.map( ( v, k ) => v - mn[ k ] ) ), un = ext < 126 ? 512 : ext < 254 ? 256 : ext < 1020 ? 64 : 32, o = mn.map( v => Math.floor( v * un ) / un ), idx = new Uint32Array( M.i ), [ re, unicos ] = ME.reorderMesh( idx, true, true ), a = new Uint16Array( unicos * 8 ), b = new Uint8Array( unicos * 16 );
	for ( let i = 0; i < nv; i ++ ) { const j = re[ i ]; if ( j === 0xffffffff ) continue; const s = i * CAMPOS, p = j * 8, q = j * 16, art = V[ s + 11 ] >= 64; a[ p ] = u16( ( V[ s ] - o[ 0 ] ) * un ); a[ p + 1 ] = u16( ( V[ s + 1 ] - o[ 1 ] ) * un ); a[ p + 2 ] = u16( ( V[ s + 2 ] - o[ 2 ] ) * un ); a[ p + 3 ] = u16( V[ s + 3 ] * 65535 ); a[ p + 4 ] = u16( art ? V[ s + 4 ] * 65535 : V[ s + 4 ] * 1024 ); a[ p + 5 ] = u16( art ? V[ s + 5 ] * 65535 : V[ s + 5 ] * 1024 ); a[ p + 6 ] = u16( V[ s + 6 ] * 4096 ); a[ p + 7 ] = u16( V[ s + 7 ] * 4096 );
		b[ q ] = u8( Math.sqrt( V[ s + 8 ] ) * 255 ); b[ q + 1 ] = u8( Math.sqrt( V[ s + 9 ] ) * 255 ); b[ q + 2 ] = u8( Math.sqrt( V[ s + 10 ] ) * 255 ); b[ q + 3 ] = V[ s + 11 ]; b[ q + 4 ] = n8( V[ s + 12 ] ); b[ q + 5 ] = n8( V[ s + 13 ] ); b[ q + 6 ] = n8( V[ s + 14 ] ); b[ q + 7 ] = V[ s + 15 ]; b[ q + 8 ] = n8( V[ s + 16 ] ); b[ q + 9 ] = n8( V[ s + 17 ] ); b[ q + 10 ] = n8( V[ s + 18 ] ); b[ q + 11 ] = u8( Math.sqrt( V[ s + 19 ] / .5 ) * 255 ); b[ q + 12 ] = V[ s + 20 ] * 32 + ( Math.floor( V[ s + 21 ] * 32 ) & 31 ); b[ q + 13 ] = u8( V[ s + 22 ] * 255 ); b[ q + 14 ] = u8( V[ s + 23 ] * 255 ); b[ q + 15 ] = V[ s + 24 ]; }
	const by = t => new Uint8Array( t.buffer, t.byteOffset, t.byteLength ), P = [ ME.encodeVertexBuffer( by( a ), unicos, 16 ), ME.encodeVertexBuffer( b, unicos, 16 ), ME.encodeIndexBuffer( by( idx ), idx.length, 4 ) ];
	return { P, info: { nv: unicos, ni: idx.length, o, un, mn: mn.map( v => + v.toFixed( 2 ) ), mx: mx.map( v => + v.toFixed( 2 ) ), t: P.map( p => p.length ) } };
}
const pecas = [], tot = {}; let junto = []; const grava = ( nome, l ) => { const b = Buffer.concat( l.map( x => Buffer.from( x ) ) ); fs.writeFileSync( path.join( saida, nome ), b ); return b.length; };
let base = 0, blocos = []; for ( const [ k, M ] of [ ...grupos ].sort() ) { const t = k[ 0 ], r = empacota( M ); if ( !r ) continue; const T = tot[ t ] || ( tot[ t ] = { pedacos: 0, tri: 0, kb: 0 } ); T.pedacos ++; T.tri += r.info.ni / 3; const tam = r.info.t.reduce( ( a, b ) => a + b ); T.kb += tam / 1024; if ( t === 'p' ) { grava( k + '.bin', r.P ); pecas.push( { k: t, f: k, c: k.slice( 2 ), ...r.info } ); } else { pecas.push( { k: t, c: k.slice( 2 ), i: base, ...r.info } ); blocos.push( ...r.P ); base += tam; } }
grava( 'base.bin', blocos );
const cor = v => + v.toFixed( 3 ); for ( const s of soltos ) { const o = ctx.modelos[ s[ 0 ] ]; if ( o?.quebra ) { s.push( circulos.length ); const [ w, d, al ] = o.caixa; circulos.push( [ s[ 1 ], s[ 3 ], Math.max( .14, Math.min( o.raio, Math.max( w, d ) ) * .92 ), s[ 2 ] - .1, s[ 2 ] + al ] ); } } const sol = new Float32Array( S.length * 10 ); S.forEach( ( s, i ) => sol.set( [ s.x, s.z, s.rx, s.rz, s.hw, s.hd, s.y0, s.y1, s.teto, s.sobe ], i * 10 ) ); grava( 'solidos.bin', [ new Uint8Array( sol.buffer ) ] );
const predios = S.filter( s => s.y1 - s.y0 > 2.6 && s.hd > 2 ).map( s => [ [ -1, -1 ], [ 1, -1 ], [ 1, 1 ], [ -1, 1 ] ].map( ( [ a, b ] ) => [ + ( s.x + s.rx * s.hw * a - s.rz * s.hd * b ).toFixed( 1 ), + ( s.z + s.rz * s.hw * a + s.rx * s.hd * b ).toFixed( 1 ) ] ) );
const quadrasJ = mapa.quadras.map( ( q, i ) => ( { t: q.tipo, g: q.g.map( p => p.map( v => + v.toFixed( 2 ) ) ), canteiros: q.canteiros.map( c => c.map( p => p.map( v => + v.toFixed( 2 ) ) ) ), ...( q.tipo === 'canal' ? { aguas: mapa.aguas } : {} ) } ) ), lugares = { inicio: { nome: 'Praça Governador Valadares', x: 40, z: 6, rumo: 0, raio: 12 }, ...ctx.lugares }, livres = limpa( soltos, lugares, { relevo: RL, quadras: quadrasJ, limites: mapa.regiao, solidos: sol, circulos } );
fs.writeFileSync( path.join( saida, 'cidade.json' ), JSON.stringify( { relevo: RL, pecas, vidros: vidros.map( v => v.map( cor ) ), circulos: circulos.map( c => c.map( cor ) ), soltos: livres, cores: ctx.cores, modelos: Object.fromEntries( Object.entries( ctx.modelos ).map( ( [ k, o ] ) => [ k, { raio: o.raio, caixa: o.caixa, quebra: o.quebra || 0 } ] ) ), lugares, ramais: ctx.ramais || [], ruas: mapa.ruas.map( r => ( { nome: r.nome, largura: r.largura, classe: r.classe, pontos: r.pontos.map( p => p.map( v => + v.toFixed( 1 ) ) ) } ) ), predios, areas: [ ...mapa.quadras.filter( q => [ 'praca', 'vargas', 'canteiro', 'trevo' ].includes( q.tipo ) ).map( q => ( { tipo: q.tipo, pontos: q.g.map( p => p.map( v => + v.toFixed( 1 ) ) ) } ) ), ...mapa.areas.filter( a => a.tipo !== 'building' && a.tipo !== 'amenity' ).map( a => ( { tipo: a.valor, nome: a.nome, pontos: a.g.map( p => p.map( v => + v.toFixed( 1 ) ) ) } ) ) ], postes: mapa.postes.map( p => [ p.x, p.z, p.rumo, p.dx, p.dz ] ), fios: mapa.fios, limites: mapa.regiao, lampadas: ctx.lampadas || mapa.postes.map( p => [ + ( p.x + p.dx * 1.6 ).toFixed( 2 ), + ( h( p.x, p.z ) + 7.2 ).toFixed( 2 ), + ( p.z + p.dz * 1.6 ).toFixed( 2 ) ] ), quadras: quadrasJ } ) );
console.log( tot, 'sólidos', S.length, 'vidros', vidros.length, 'json KB', Math.round( fs.statSync( path.join( saida, 'cidade.json' ) ).size / 1024 ), 'total MB', ( fs.readdirSync( saida ).filter( f => /bin|json/.test( f ) ).reduce( ( a, f ) => a + fs.statSync( path.join( saida, f ) ).size, 0 ) / 1e6 ).toFixed( 1 ), Object.fromEntries( [ ...new Set( planos.map( p => p.tipo ) ) ].map( t => [ t, planos.filter( p => p.tipo === t ).length ] ) ) );
