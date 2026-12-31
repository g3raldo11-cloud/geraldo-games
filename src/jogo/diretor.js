// Diretor de Hype: nunca passam 8 segundos sem algo acontecendo. Aos 3 o chat provoca, aos 5 aparece alguma coisa, aos 8 é emboscada.
import * as THREE from 'three/webgpu';
import { progresso } from './progresso.js';

const R = Math.random, um = a => a[ R() * a.length | 0 ];
const PROVOCA = [ '-dormiu no meio da live?', '-tá parado por quê?', '+tem hater no mapa, corre lá', '-vou trocar de canal hein', '+mexe esse boneco', '-prometeu ação e tá passeando' ];
const EVENTOS = { raid: 'RAID SURPRESA', ouro: 'HATER DE OURO', batata: 'CHUVA DE BATATA' };

export class Diretor {

	constructor( mundo ) { this.m = mundo; this.sem = 0; this.passo3 = this.passo5 = false; this.antigos = []; this.lutas = 0; this.livre = false; this.maiorVazio = 0; this.ev = null; this.n = 0; }
	/** ligado sozinho na rua (modo livre): ele manda em tudo. Durante a missão, só cobre os buracos */
	soltaRua() { const M = this.m; this.livre = true; this.n = 0; M.turno.livre = true; M.turno.compasso = 3; M.turno.juntos = 1; M.hud.tarefa( 'Perdizes sem parar', 'recorde ' + ( progresso.d.recordes.rua ?? 0 ) ); this.sem = 4; }
	get nivel() { return Math.max( 1, Math.min( 9, Math.round( progresso.nivel * .5 ) ) ); }

	atualiza( dt ) {

		const M = this.m, J = M.jogador; if ( M.pausado || ! J.vivo || M.roteiro?.acabou ) return; const acao = M.briga.n > 0 && M.briga.perto < 7.5 || M.bat - J.ultimoAcerto < 3 || M.golpesVindo.length || M.camera3.cena || this.ev?.dura > M.bat; this.ev?.passo?.( dt ); if ( acao ) { this.sem = 0; this.passo3 = this.passo5 = false; if ( ! this.ev ) M.hud.meta = null; return; }
		this.sem += dt; this.maiorVazio = Math.max( this.maiorVazio, this.sem );
		if ( this.sem > 3 && ! this.passo3 ) { this.passo3 = true; M.hud.chat.manda( um( PROVOCA ) ); const h = M.inimigos.vivos[ 0 ]; M.hud.meta = h ? h.pos : M.ponto( 11, new THREE.Vector3() ); M.som( 'tique', { volume: .8 } ); }
		if ( this.sem > 5 && ! this.passo5 ) { this.passo5 = true; this.passa(); }
		if ( this.sem > 7.6 ) { this.sem = 0; this.passo3 = this.passo5 = false; if ( this.livre ) { this.lutas ++; if ( this.lutas % 3 === 0 ) this.evento(); else this.emboscada(); } else for ( const h of M.inimigos.vivos ) if ( h.distancia( J ) > 9 ) { h.pos.copy( M.ponto( 6 ) ); M.fx.pixels( h.pos, 1.7, h.cor ?? [ 1, 1, 1 ], 24 ); } }

	}
	/** 5 segundos: cai um item perto */
	passa() { const M = this.m, J = M.jogador; if ( J.vida < J.vidaMax * .8 || R() < .4 ) M.itens.batata( M.ponto( 3.2 ), 9 ); else { const p = M.ponto( 4 ); p.y += 6; M.itens.moeda( p, 8 ); } M.hud.meta = null; }
	emboscada() { const M = this.m, n = 3 + ( R() * 4 | 0 ), N = this.nivel; M.hud.grande( 'EMBOSCADA', n + ' haters', 1.4 ); M.som( 'aviso', { tom: - 3 } ); M.turno.compasso = this.lutas > 4 ? 2 : 3; const de = M.roteiro; for ( let i = 0; i < n; i ++ ) M.emBatidas( .5 + i * .5, () => M.chega( () => { if ( M.roteiro === de && ! de?.acabou ) M.inimigos.nasce( Math.max( 1, N + ( R() * 3 | 0 ) - 1 ), M.ponto( 6 + i % 3 ) ); } ) ); this.ev = { dura: M.bat + n * .5 + 1.5 }; }

	evento() {

		const M = this.m, id = um( Object.keys( EVENTOS ).filter( k => ! this.antigos.includes( k ) ) ) ?? 'raid'; this.antigos.push( id ); if ( this.antigos.length > Math.min( 3, Object.keys( EVENTOS ).length - 1 ) ) this.antigos.shift(); M.som( 'hype', { volume: .7 } );
		if ( id === 'raid' ) { M.hud.grande( EVENTOS.raid, '20 haters, um por batida', 2, 'tinta' ); M.turno.compasso = 2; const de = M.roteiro; for ( let i = 0; i < 20; i ++ ) M.emBatidas( 1 + i, () => M.chega( () => { if ( M.roteiro !== de || de?.acabou ) return; const h = M.inimigos.nasce( Math.max( 1, this.nivel - 1 ), M.ponto( 4 + R() * 3 ) ); if ( h ) { h.pos.y += 8; h.noAr = true; } } ) ); this.ev = { dura: M.bat + 22 }; }
		else if ( id === 'ouro' ) { M.hud.grande( EVENTOS.ouro, 'Ele foge em 30 segundos com uma figurinha rara', 2.4, 'tinta' ); const h = M.inimigos.nasce( this.nivel, M.ponto( 7 ), { nick: 'ReiDoOuro' } ), fim = M.bat + 64; h.cor = [ 1.5, 1.05, .12 ]; if ( h.bon ) h.bon.cor = h.cor; h.ouro = true; h.vidaMax *= 1.6; h.vida = h.vidaMax; M.emBatidas( 1.6, () => M.efeito( h, 'medo', 62 ) ); this.ev = { dura: fim, passo: () => { if ( ! h.vivo ) { this.ev = null; M.hud.meta = null; return; } M.hud.meta = h.pos; if ( R() < .5 ) M.fx.faisca( h.pos.x + ( R() - .5 ) * .6, h.pos.y + R() * 1.7, h.pos.z + ( R() - .5 ) * .6, 0, .8, 0, .5, [ 1.5, 1.0, .1 ], .06, 1, 0, 1 ); if ( M.bat > fim - .2 ) { h.vivo = false; h.sumiu = true; M.fx.pixels( h.pos, 1.7, h.cor ); M.hud.legenda( 'O Hater de Ouro fugiu.' ); this.ev = null; } } }; }
		else { M.hud.grande( EVENTOS.batata, 'Cada batata cura 10% da vida', 2, 'tinta' ); for ( let i = 0; i < 14; i ++ ) M.emBatidas( i, () => M.itens.batata( M.ponto( 1.5 + R() * 4 ), 10 ) ); this.ev = { dura: M.bat + 16 }; M.emBatidas( 8, () => this.emboscada() ); }

	}
	banido( h ) { if ( h.ouro ) { progresso.figurinha( 'ouro' ); this.m.itens.moeda( h.pos, 20 ); this.m.hud.grande( 'FIGURINHA RARA', 'Hater de Ouro', 1.8, 'tinta' ); } if ( this.livre ) { this.n ++; const r = progresso.d.recordes; if ( this.n > ( r.rua ?? 0 ) ) r.rua = this.n; this.m.hud.tarefa( 'Perdizes sem parar', this.n + ' banidos' ); } }
	caiu() { this.m.turno.livre = false; if ( this.livre ) { progresso.salva(); this.n = 0; } }
	voltou() { this.m.turno.livre = true; }
	batida() {}
	sinal() {}

}
