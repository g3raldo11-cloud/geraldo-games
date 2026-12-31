/* HATE RUSH no celular (só neste site; roda antes do jogo, nas duas páginas).
   1. Navegador mais antigo ganha o que falta: sem isso a luta parava em "findLast is not a function" ou nas texturas da cidade.
   2. Celular simples, que só tem o WebGPU limitado, usa o WebGL2: o limitado deixava o menu preto e a luta sem cidade. Quem tem o WebGPU inteiro continua nele.
   3. Se a página cair enquanto abre, da próxima vez ela já vem pelo WebGL2 e com os gráficos um degrau abaixo.
   4. Se mesmo assim não abrir, o motivo aparece escrito na tela, para dar para mandar um print. */
( function () {

	function poe( o, k, f ) { if ( ! o[ k ] ) Object.defineProperty( o, k, { value: f, writable: true, configurable: true } ); }
	function em( i ) { i = Math.trunc( i ) || 0; return this[ i < 0 ? this.length + i : i ]; }
	poe( Array.prototype, 'at', em ); poe( String.prototype, 'at', em ); poe( Object.getPrototypeOf( Int8Array.prototype ), 'at', em );
	poe( Array.prototype, 'findLast', function ( f, t ) { for ( var i = this.length - 1; i >= 0; i -- ) if ( f.call( t, this[ i ], i, this ) ) return this[ i ]; } );

	// a mesma conta que o jogo faz para saber se é celular
	var q = new URLSearchParams( location.search ), n = navigator, d = document;
	var celular = ! q.has( 'pc' ) && ( q.has( 'celular' ) || !! ( n.userAgentData && n.userAgentData.mobile ) || /Android|iPhone|iPad|iPod/i.test( n.userAgent ) || ( /Mac/.test( n.platform ) && n.maxTouchPoints > 1 ) || matchMedia( '(pointer: coarse)' ).matches );

	function avisa( t, s ) {

		var p = d.getElementById( 'avisoCelular' ) || d.createElement( 'p' ); p.id = 'avisoCelular'; p.setAttribute( 'role', 'status' ); p.textContent = t;
		p.style.cssText = 'position:fixed;z-index:99;left:12px;right:12px;bottom:12px;margin:0;padding:12px 14px;background:#ffe500;color:#000;font:600 15px/1.35 system-ui,sans-serif';
		d.documentElement.appendChild( p ); if ( s ) setTimeout( function () { p.remove(); }, s * 1000 );

	}
	addEventListener( 'error', function ( e ) {

		var a = e.target, m = a && a.tagName === 'SCRIPT' ? 'um arquivo não baixou' : /SyntaxError/.test( e.message || '' ) ? e.message : '';
		if ( m ) avisa( 'O jogo não abriu: ' + m + '. Atualize o navegador ou recarregue a página.' );

	}, true );
	if ( ! celular ) return;

	if ( ! window.OffscreenCanvas ) window.Worker = function () { throw new Error( 'ajudante sem canvas' ); }; // iPhone parado no iOS 15: o jogo abre as texturas sem ajudante

	var NIVEIS = [ 'batata', 'baixo', 'medio', 'alto', 'ultra' ], NOMES = [ 'Batata', 'Baixo', 'Médio', 'Alto', 'Ultra' ], ESCOLHA = 'hate-rush-graficos', ABRINDO = 'hate-rush-abrindo', CAIU = 'hate-rush-caiu';
	function le( k ) { try { return localStorage.getItem( k ); } catch ( e ) { return null; } }
	function grava( k, v ) { try { if ( v === null ) localStorage.removeItem( k ); else localStorage.setItem( k, v ); } catch ( e ) { /* sem lugar para guardar */ } }
	function desce() { // um degrau abaixo do que estava valendo; no BATATA não tem mais para onde descer

		var i = NIVEIS.indexOf( q.get( 'graficos' ) || le( ESCOLHA ) || 'medio' ), g = Math.max( 0, ( i < 0 ? 2 : i ) - 1 ); grava( ESCOLHA, NIVEIS[ g ] );
		if ( q.has( 'graficos' ) ) { q.set( 'graficos', NIVEIS[ g ] ); try { history.replaceState( null, '', '?' + q + location.hash ); } catch ( e ) { /* página que não deixa mexer no endereço */ } } return NOMES[ g ];

	}

	// a marca fica guardada enquanto a página abre. Sair, trocar de aplicativo ou ficar um minuto aberta apaga; se ela sobrou, a página caiu
	var antes = + le( ABRINDO ); if ( antes && Date.now() - antes < 36e5 ) grava( CAIU, String( Date.now() ) ), avisa( 'O jogo fechou sozinho da última vez. Abrindo nos gráficos ' + desce() + ', mais leve.', 6 );
	function limpa() { grava( ABRINDO, null ); }
	if ( ! d.hidden ) grava( ABRINDO, String( Date.now() ) );
	addEventListener( 'pagehide', limpa ); d.addEventListener( 'visibilitychange', function () { if ( d.hidden ) limpa(); } ); setTimeout( limpa, 6e4 );

	// a placa de vídeo desistiu no meio: com o jogo na tela foi falta de memória, então recomeça mais leve, em vez de deixar tudo preto.
	// Com o celular guardado foi o aparelho que tomou a placa de volta: recomeça igual quando a pessoa voltar
	function perdeu() {

		function denovo() { limpa(); location.reload(); }
		if ( d.hidden ) return d.addEventListener( 'visibilitychange', function () { if ( ! d.hidden ) denovo(); } );
		if ( ( q.get( 'graficos' ) || le( ESCOLHA ) ) === 'batata' ) return avisa( 'A placa de vídeo do celular parou. Feche os outros aplicativos e recarregue a página.' );
		desce(); denovo();

	}
	addEventListener( 'webglcontextlost', perdeu, true );

	// quem caiu nos últimos 7 dias fica no WebGL2; os outros, só se o WebGPU for o limitado (é a mesma pergunta que o three faz)
	if ( window.GPU && ! q.has( 'webgpu' ) ) {

		var pede = GPU.prototype.requestAdapter, cria = window.GPUAdapter && GPUAdapter.prototype.requestDevice, fraco = Date.now() - ( + le( CAIU ) || 0 ) < 6048e5;
		GPU.prototype.requestAdapter = function ( o ) { return fraco ? Promise.resolve( null ) : pede.call( this, o ).then( function ( a ) { return a && a.features.has( 'core-features-and-limits' ) ? a : null; } ); };
		if ( cria ) GPUAdapter.prototype.requestDevice = function ( o ) { return cria.call( this, o ).then( function ( p ) { p.lost.then( function ( i ) { if ( i.reason !== 'destroyed' ) { grava( CAIU, String( Date.now() ) ); perdeu(); } } ); return p; } ); };

	}

} )();
