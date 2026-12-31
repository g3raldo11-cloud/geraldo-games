// Arena simples: ondas que misturam os tipos de hater. A missão de verdade entra no lugar deste roteiro.
const ONDAS = [ { t: 'ONDA 1', s: 'Bata em cima da batida', L: [ [ 'anonimo', 1 ], [ 'anonimo', 1 ], [ 'anonimo', 2 ] ], c: 4, j: 1 }, { t: 'ONDA 2', s: 'Hater de Teclado atira de longe: defenda na batida para devolver', L: [ [ 'anonimo', 2 ], [ 'anonimo', 3 ], [ 'anonimo', 3 ], [ 'teclado', 10 ] ], c: 3, j: 1 }, { t: 'ONDA 3', s: 'Hater Fake: só o verdadeiro tem sombra', L: [ [ 'fake', 20 ], [ 'anonimo', 4 ], [ 'anonimo', 4 ], [ 'teclado', 11 ] ], c: 2, j: 1 } ];

export class Arena {

	constructor( mundo ) { this.m = mundo; this.i = - 1; this.em = 2; this.total = 0; }
	batida() { const M = this.m; if ( ! M.jogador.vivo || this.fim ) return; M.hud.tarefa( 'Onda ' + ( this.i + 1 ), M.bando.vivos + ' na rua' ); if ( M.bando.vivos || this.entrando ) return; if ( -- this.em > 0 ) return; this.em = 6; this.proxima(); }
	proxima() { const M = this.m; this.i ++; const O = ONDAS[ this.i % ONDAS.length ], volta = Math.floor( this.i / ONDAS.length ); M.hud.grande( this.i < 3 ? O.t : 'ONDA ' + ( this.i + 1 ), O.s, 2.2, 'tinta' ); M.bando.compasso = Math.max( 1, O.c - volta ); M.bando.juntos = O.j + ( volta > 1 ? 1 : 0 ); this.entrando = true; const L = [ ...O.L, ...Array.from( { length: Math.min( 8, volta * 2 ) }, () => [ 'anonimo', 5 + volta ] ) ]; L.forEach( ( [ t, n ], k ) => M.emBatidas( 1 + k * .5, () => { M.bando.cria( t, n, M.bando.ponto( t === 'teclado' ? 9 : 6.5 ) ); if ( k === L.length - 1 ) this.entrando = false; } ) ); }
	caiu() { this.m.bando.livre = false; }
	voltou() { this.m.bando.livre = true; }

}
