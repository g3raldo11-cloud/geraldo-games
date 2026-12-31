// Monta a versão do jogo que roda como página no claude.ai, onde só passam alguns tipos de arquivo e o total é de 256 MB.
// Modelos, texturas e dados viram pacotes .json (base64, apertados quando compensa) e a porta.js entrega cada um ao jogo como se fosse o arquivo.
// uso: npm run build && node ferramentas/pagina.mjs dist pagina
import fs from 'fs'; import path from 'path'; import zlib from 'zlib';
const [ , , D, O ] = process.argv, L = []; const anda = d => { for ( const f of fs.readdirSync( d, { withFileTypes: true } ) ) f.isDirectory() ? anda( path.join( d, f.name ) ) : L.push( path.relative( D, path.join( d, f.name ) ) ); }; anda( D ); fs.rmSync( O, { recursive: true, force: true } ); fs.mkdirSync( O + '/p', { recursive: true } );
// o que encolhe pelo menos 3% vai apertado (deflate puro) e leva um ~ na frente
const aperta = b => { const z = zlib.deflateRawSync( b, { level: 9 } ); return z.length < b.length * .97 ? '~' + z.toString( 'base64' ) : b.toString( 'base64' ); };
const M = {}, P = {}; const nome = f => f.split( '/' ).pop().replace( /\.\w+$/, '' );
const pacote = f => { if ( ! /^assets\/(elenco|cidade|jogo|mod|tex|ceu|inimigos|poderes)\//.test( f ) ) return null; const [ , a, b, c ] = f.split( '/' ), n = nome( f );
	if ( a === 'elenco' ) return b === 'tecido' ? c === 'p' ? 'tecido-p' : 'tecido' : 'corpo-' + n; if ( a === 'ceu' ) return 'ceu-' + n; if ( a === 'mod' || a === 'tex' ) return b === 'p' ? 'praca-p' : 'praca-' + a;
	// a luta em fatias: o celular só pede o que usa. golpes de cada um, os dois primeiros haters com os movimentos, e os outros por corpo e roupa
	if ( a === 'jogo' ) return b === 'leves' ? 'leve-' + n : b === 'golpes' ? 'golpe-' + n : /^(movimentos|m09|f08)$/.test( n ) ? 'haters' : 'hater-' + n; if ( a === 'inimigos' ) return /^anonim[oa]$/.test( n ) ? 'haters' : 'roupa-' + n; if ( a === 'poderes' ) return 'poderes';
	const m = n.match( /^([pl])_(\d+)_(\d+)$/ ); if ( m ) return m[ 1 ] === 'l' ? 'quadra-' + m[ 2 ] + '-' + m[ 3 ] : 'rua-' + ( m[ 2 ] >> 1 ) + '-' + ( m[ 3 ] >> 2 ); return b === 'p' ? 'cidade-p' : b === 'tex' ? 'cidade-tex' + ( /_r\./.test( f ) ? '-r' : '' ) : /^(arte|folhas)/.test( b ) ? 'cidade-arte' : 'cidade'; };
for ( const f of L ) { const p = pacote( f ), de = path.join( D, f ); if ( p ) { M[ f ] = p; ( P[ p ] ??= {} )[ f ] = aperta( fs.readFileSync( de ) ); } else if ( /webmanifest$|icone-/.test( f ) ) continue; else { const o = path.join( O, f ); fs.mkdirSync( path.dirname( o ), { recursive: true } ); fs.copyFileSync( de, o ); } }
for ( const k in P ) fs.writeFileSync( `${O}/p/${k}.json`, JSON.stringify( P[ k ] ) );
const G = {}; for ( const f in M ) ( G[ M[ f ] ] ??= [] ).push( f.slice( 7 ) );
fs.writeFileSync( O + '/p/porta.js', `// Esta página só serve alguns tipos de arquivo. Os modelos 3D, as texturas e os dados do jogo vêm em pacotes .json (base64), e esta porta entrega cada um quando o jogo pede.
( () => {

	const G = ${JSON.stringify( G )};
	const M = new Map(), base = new URL( '.', document.baseURI ), aberto = new Map(), nativo = window.fetch.bind( window ); for ( const p in G ) for ( const f of G[ p ] ) M.set( 'assets/' + f, p );
	const TIPO = { glb: 'model/gltf-binary', gltf: 'model/gltf+json', webp: 'image/webp', json: 'application/json' };
	const chave = u => { try { const x = new URL( u, document.baseURI ), i = x.pathname.indexOf( 'assets/' ), k = i < 0 ? '' : x.pathname.slice( i ); return x.origin === base.origin && M.has( k ) ? k : null; } catch { return null; } };
	const busca = async ( u, n = 2 ) => { for ( ;; ) try { const r = await nativo( u ); if ( ! r.ok ) throw new Error( r.status + ' ' + u ); return await r.json(); } catch ( e ) { if ( n -- <= 0 || /^4/.test( e.message ) ) throw e; await new Promise( f => setTimeout( f, 600 ) ); } };
	// um pacote com muitos arquivos fica na memória enquanto estiver em uso
	const abre = p => { let a = aberto.get( p ); if ( ! a ) { a = { j: busca( new URL( 'p/' + p + '.json', base ) ) }; aberto.set( p, a ); a.j.catch( () => aberto.delete( p ) ); } clearTimeout( a.t ); a.t = setTimeout( () => aberto.delete( p ), G[ p ].length > 1 ? 25000 : 500 ); return a.j; };
	const bytes = s => { if ( Uint8Array.fromBase64 ) return Uint8Array.fromBase64( s ); const b = atob( s ), u = new Uint8Array( b.length ); for ( let i = 0; i < u.length; i ++ ) u[ i ] = b.charCodeAt( i ); return u; };
	// ~ na frente: o arquivo veio apertado. O navegador abre sozinho; nos antigos, abre a conta feita à mão
	const infla = async u => { if ( window.DecompressionStream ) try { return new Uint8Array( await new Response( new Blob( [ u ] ).stream().pipeThrough( new DecompressionStream( 'deflate-raw' ) ) ).arrayBuffer() ); } catch { /* navegador que ainda não conhece este formato */ } return inflaMao( u ); };
	function inflaMao( s ) {

		let o = new Uint8Array( s.length * 4 + 64 ), n = 0, p = 0, b = 0, c = 0, fim = 0; const B = k => { while ( c < k ) { b |= s[ p ++ ] << c; c += 8; } const v = b & ( 1 << k ) - 1; b >>>= k; c -= k; return v; };
		const cabe = k => { if ( n + k > o.length ) { const q = new Uint8Array( Math.max( o.length * 2, n + k ) ); q.set( o ); o = q; } };
		const monta = L => { const q = new Uint16Array( 16 ), d = new Uint16Array( 17 ), y = new Uint16Array( L.length ); for ( const l of L ) if ( l ) q[ l ] ++; for ( let i = 1; i < 16; i ++ ) d[ i + 1 ] = d[ i ] + q[ i ]; L.forEach( ( l, i ) => { if ( l ) y[ d[ l ] ++ ] = i; } ); return [ q, y ]; };
		const le = ( [ q, y ] ) => { let k = 0, a = 0, i = 0; for ( let l = 1; l < 16; l ++ ) { k |= B( 1 ); const m = q[ l ]; if ( k - m < a ) return y[ i + k - a ]; i += m; a = a + m << 1; k <<= 1; } throw new Error( 'pacote estragado' ); };
		const LB = [ 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258 ], LE = [ 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0 ], DB = [ 1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577 ];
		while ( ! fim ) {

			fim = B( 1 ); const t = B( 2 ); if ( t === 0 ) { b = c = 0; const k = s[ p ] | s[ p + 1 ] << 8; p += 4; cabe( k ); o.set( s.subarray( p, p + k ), n ); p += k; n += k; continue; } let T, D;
			if ( t === 1 ) { T = monta( Array.from( { length: 288 }, ( _, i ) => i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8 ) ); D = monta( Array( 30 ).fill( 5 ) ); } else { const a = B( 5 ) + 257, d = B( 5 ) + 1, m = B( 4 ) + 4, L = Array( 19 ).fill( 0 ), Z = [ 16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15 ]; for ( let i = 0; i < m; i ++ ) L[ Z[ i ] ] = B( 3 ); const C = monta( L ), X = []; while ( X.length < a + d ) { const y = le( C ); if ( y < 16 ) X.push( y ); else { const v = y === 16 ? X[ X.length - 1 ] : 0; for ( let k = y === 16 ? 3 + B( 2 ) : y === 17 ? 3 + B( 3 ) : 11 + B( 7 ); k --; ) X.push( v ); } } T = monta( X.slice( 0, a ) ); D = monta( X.slice( a ) ); }
			for ( ;; ) { const y = le( T ); if ( y < 256 ) { cabe( 1 ); o[ n ++ ] = y; } else if ( y === 256 ) break; else { const k = LB[ y - 257 ] + B( LE[ y - 257 ] ), e = le( D ), d = DB[ e ] + B( e < 2 ? 0 : ( e >> 1 ) - 1 ); cabe( k ); for ( let i = 0; i < k; i ++, n ++ ) o[ n ] = o[ n - d ]; } }

		}
		return o.slice( 0, n );

	}
	const solta = s => s[ 0 ] === '~' ? infla( bytes( s.slice( 1 ) ) ) : bytes( s );
	// sem o corpo de alta definição, entra o leve do mesmo personagem
	const pega = async k => { try { return await solta( ( await abre( M.get( k ) ) )[ k ] ); } catch ( e ) { const l = k.replace( 'assets/elenco/', 'assets/jogo/leves/' ); if ( l === k || ! M.has( l ) ) throw e; return solta( ( await abre( M.get( l ) ) )[ l ] ); } }, tipo = k => TIPO[ k.split( '.' ).pop() ] ?? 'application/octet-stream';
	window.fetch = async ( q, o ) => { const k = chave( typeof q === 'string' ? q : q?.url ?? String( q ) ); if ( ! k ) return nativo( q, o ); const u = await pega( k ); return new Response( u, { status: 200, headers: { 'Content-Type': tipo( k ), 'Content-Length': String( u.length ) } } ); };
	const d = Object.getOwnPropertyDescriptor( HTMLImageElement.prototype, 'src' );
	Object.defineProperty( HTMLImageElement.prototype, 'src', { ...d, set( v ) { const k = chave( v ); if ( ! k ) { d.set.call( this, v ); return; } pega( k ).then( u => { const o = URL.createObjectURL( new Blob( [ u ], { type: tipo( k ) } ) ); this.addEventListener( 'load', () => setTimeout( () => URL.revokeObjectURL( o ), 4000 ), { once: true } ); d.set.call( this, o ); }, () => this.dispatchEvent( new Event( 'error' ) ) ); } } );
	// os ajudantes que abrem texturas em paralelo têm o próprio fetch: recebem o arquivo já pronto
	const manda = Worker.prototype.postMessage;
	Worker.prototype.postMessage = function ( m, ...r ) { const k = m && typeof m.url === 'string' ? chave( m.url ) : null; if ( ! k ) { manda.call( this, m, ...r ); return; } pega( k ).then( u => { const o = URL.createObjectURL( new Blob( [ u ], { type: tipo( k ) } ) ); manda.call( this, { ...m, url: o }, ...r ); setTimeout( () => URL.revokeObjectURL( o ), 60000 ); }, e => this.dispatchEvent( new MessageEvent( 'message', { data: { id: m.id, erro: String( e ) } } ) ) ); };

} )();
` );
const BUSCA = 'Jogo de luta e ritmo em 3D no navegador, passado nas ruas de Perdizes, Minas Gerais. Escolha um dos 12 personagens, aprenda no tutorial e bata nos haters na batida da música, sozinho ou com dois amigos. Funciona no computador, com teclado, mouse ou controle, e no celular deitado, com botões na tela. Visual realista com cartazes amarelos e pretos, letras pesadas e chat de live. Parecido com jogos de ação e ritmo e jogos de luta de rua.';
for ( const h of [ 'index.html', 'jogo.html' ] ) { let s = fs.readFileSync( path.join( O, h ), 'utf8' ); s = s.replace( /\s*<link rel="(manifest|apple-touch-icon)"[^>]*>/g, '' ).replace( /\s*<meta name="(apple-)?mobile-web-app[^>]*>/g, '' ).replace( /<!doctype html>/i, '<!DOCTYPE html>' ); const i = s.indexOf( '<script type="module"' ); s = s.slice( 0, i ) + '<script src="./p/porta.js"></script>\n  ' + s.slice( i ); if ( h === 'index.html' ) s = s.replace( '</title>', '</title>\n\t<meta name="claude:search" content="' + BUSCA + '">' ); fs.writeFileSync( path.join( O, h ), s ); }
const T = []; const mede = d => { for ( const f of fs.readdirSync( d, { withFileTypes: true } ) ) f.isDirectory() ? mede( path.join( d, f.name ) ) : T.push( [ path.relative( O, path.join( d, f.name ) ), fs.statSync( path.join( d, f.name ) ).size ] ); }; mede( O );
console.log( T.length, 'arquivos', ( T.reduce( ( a, x ) => a + x[ 1 ], 0 ) / 1048576 ).toFixed( 0 ), 'MB; maior', T.sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).slice( 0, 6 ).map( x => x[ 0 ] + ' ' + ( x[ 1 ] / 1048576 ).toFixed( 1 ) ).join( ', ' ) );
