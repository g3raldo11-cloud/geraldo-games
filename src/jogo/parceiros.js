// Parceiros: dois do elenco lutam ao lado, um em cada metade do compasso. Q e E chamam: o parceiro salta no alvo e solta um poder dele na hora.
import * as THREE from 'three/webgpu';
import { Jogador } from './jogador.js';
import { ELENCO } from '../elenco/dados.js';
import { lim } from './lutador.js';

/** quem combina com quem (o jogador pode trocar na pausa) */
export const DUPLAS = { joseph: [ 'daviangel', 'stef' ], b3nny: [ 'joseph', 'dollzita' ], bennet: [ 'joseph', 'dollzita' ], stef: [ 'geraldo', 'nexus' ], geraldo: [ 'stef', 'souza' ], souza: [ 'joseph', 'daviangel' ], daviangel: [ 'geraldo', 'cavalo' ], cavalo: [ 'souza', 'ripduck' ], ripduck: [ 'nexus', 'cavalo' ], nexus: [ 'stef', 'omnimark' ], omnimark: [ 'dollzita', 'joseph' ], dollzita: [ 'ripduck', 'neex' ], neex: [ 'omnimark', 'geraldo' ] };
export const RECARGA = 16; const v = new THREE.Vector3();

export class Parceiro extends Jogador {

	constructor( mundo, pers, vaga ) { super( mundo, pers, { id: 'parceiro-' + pers.nome, lado: 'viewer' } ); this.parceiro = true; this.vaga = vaga; this.fraco = this.mult * .34; this.forte = Math.max( .8, this.mult ); this.mult = this.fraco; this.proximo = 0; this.volta0 = 0; this.poderN = 0; this.presa = null; this.preso = 0; if ( pers.companheiro ) pers.companheiro.visible = false; }

	/** o lugar dele quando não tem briga: um de cada lado, um passo atrás */
	lugar( s ) { const J = this.mundo.jogador, a = J.rumo + ( this.vaga ? 1 : - 1 ) * 2.35, r = 1.9; return s.set( J.pos.x + Math.sin( a ) * r, J.pos.y, J.pos.z + Math.cos( a ) * r ); }
	salta( x, z, rumo ) { const M = this.mundo; M.fx.pixels( this.pos, this.altura, this.cor, 14 ); v.set( x, M.jogador.pos.y + .4, z ); M.cidade.empurra( v, this.raio, this.altura ); this.pos.set( v.x, M.cidade.chao( v.x, v.z, v.y + 1 ), v.z ); if ( rumo !== undefined ) this.rumo = rumo; this.vel.set( 0, 0, 0 ); this.empurrao.set( 0, 0, 0 ); this.noAr = false; M.fx.pixels( this.pos, this.altura, this.cor, 26 ); M.fx.poeira( this.pos, 0, 0, 6 ); }

	passo( dt, bat ) {

		const M = this.mundo, J = M.jogador, d = this.dir; if ( ! this.vivo ) { if ( bat > this.volta0 ) { this.volta( this.pos, this.rumo ); this.vida = this.vidaMax * .6; } else { this.desenha( dt, bat ); return; } }
		if ( dt > 0 && this.estado !== 'poder' ) this.pensa( dt, bat, J, d ); else d.n = 0; const forte = this.estado === 'poder' || bat < this.ocupado2; this.mult = forte ? this.forte : this.fraco; if ( this.pers.companheiro ) this.pers.companheiro.visible = forte; // o guardião só aparece na hora do poder: a tela é do jogador
		 super.passo( dt, bat );

	}
	ocupado2 = - 1;

	pensa( dt, bat, J, d ) {

		const M = this.mundo; let alvo = this.presa; if ( ! alvo?.vivo || alvo.sumido || bat > ( this.trocaEm ?? 0 ) ) { let m = null, n = 9; for ( const h of M.haters ) if ( h.vivo && ! h.sumido && h.atacavel !== false && h.distancia( J ) < 8.5 ) { const q = this.distancia( h ) + ( h === J.alvo ? 3 : 0 ) + ( h === this.par?.presa ? 2 : 0 ); if ( q < n ) { n = q; m = h; } } this.presa = alvo = m; this.trocaEm = bat + 8; }
		const longe = this.distancia( J ); if ( longe > 15 || Math.abs( this.pos.y - J.pos.y ) > 4 && ! J.noAr || this.preso > 1.6 ) { this.lugar( v ); this.preso = 0; this.salta( v.x, v.z, J.rumo ); return; }
		if ( this.estado !== 'livre' ) return; let tx, tz, ate; if ( alvo && J.vivo ) { tx = alvo.pos.x; tz = alvo.pos.z; ate = 2.1; } else { this.lugar( v ); tx = v.x; tz = v.z; ate = .45; }
		const dx = tx - this.pos.x, dz = tz - this.pos.z, D = Math.hypot( dx, dz ); if ( D > ate ) { d.x = dx / D; d.z = dz / D; d.n = alvo ? 1 : lim( ( D - ate ) * .8, .25, 1 ); if ( ! alvo && longe > 5 ) this.corrida = 2; this.preso = Math.hypot( this.vel.x, this.vel.z ) < .5 && D > ate + 1 ? this.preso + dt : 0; } else { d.n = 0; this.preso = 0; if ( ! alvo ) this.vira( J.rumo, 5, dt ); else this.vira( this.rumoPara( alvo.pos ), 8, dt ); }
		// bate na metade dele do compasso: um responde ao outro, como bateria
		if ( alvo && J.vivo && D < 3.6 && bat >= this.proximo && ! M.turno.aula ) { const n = Math.ceil( bat + .35 ), t = ( n + ( this.vaga ? 2 : 0 ) ) % 8; if ( t < 2 ) { this.comeca( t === 1 && this.passoCombo === 3 ? 'pesado' : 'leve', n, 'bom', alvo, bat ); this.proximo = n + .2; } }

	}
	/** metade dos golpes ele desvia sozinho: parceiro não pode virar peso */
	recebe( de, dano, bate, o ) { return ( Math.floor( bate ) + this.vaga ) % 2 === 0 ? 'esquivou' : super.recebe( de, dano, bate, o ); }
	/** chamado por quem levanta parceiro caído (poder do DAVI ANGEL) */
	levanta() { if ( ! this.vivo ) this.volta0 = 0; }

}
/** os dois parceiros e a recarga da chamada */
export class Turma {

	constructor( mundo ) { this.m = mundo; this.L = []; this.pronto = [ 0, 0 ]; }
	entra( pers, vaga ) { const M = this.m, p = new Parceiro( M, pers, vaga ); p.par = this.L.find( x => x ) ?? null; if ( p.par ) p.par.par = p; this.L[ vaga ] = p; M.cena.add( pers.grupo ); pers.ambiente( M.cidade.ambiente ); M.lutadores.push( p ); M.parceiros = this.L.filter( Boolean ); p.lugar( v ); p.salta( v.x, v.z, M.jogador.rumo ); this.pronto[ vaga ] = M.bat; M.hud?.amigos( this ); M.som( 'sobe', { volume: .5 } ); const F = ELENCO[ pers.nome ]; M.fala( F.falas[ Math.random() * F.falas.length | 0 ], F.nome ); return p; }
	sai( vaga ) { const p = this.L[ vaga ]; if ( ! p ) return; const M = this.m, k = M.lutadores.indexOf( p ); if ( k >= 0 ) M.lutadores.splice( k, 1 ); M.poderes?.limpa?.( p ); this.L[ vaga ] = null; if ( p.par ) p.par.par = null; M.parceiros = this.L.filter( Boolean ); p.pers.grupo.removeFromParent(); p.pers.descarta?.(); }
	recarga( i ) { return Math.max( 0, Math.ceil( this.pronto[ i ] - this.m.bat ) ); }

	/** solta um poder do parceiro agora */
	chama( i ) {

		const M = this.m, J = M.jogador, p = this.L[ i ], P = M.poderes; if ( ! p || ! P || ! J.vivo || M.roteiro?.acabou ) return false; if ( this.recarga( i ) || ! p.vivo || p.estado === 'poder' ) { M.hud?.amigoNao( i ); return false; }
		const alvo = J.trava ?? ( J.alvo?.vivo ? J.alvo : null ) ?? M.melhorAlvo( J, 9 ); if ( alvo?.vivo ) { const a = J.rumoPara( alvo.pos ) + ( i ? .9 : - .9 ); p.salta( alvo.pos.x - Math.sin( a ) * 2.3, alvo.pos.z - Math.cos( a ) * 2.3 ); p.rumo = p.rumoPara( alvo.pos ); p.alvo = p.presa = alvo; } else { p.lugar( v ); p.salta( J.pos.x + Math.sin( J.rumo + ( i ? .8 : - .8 ) ) * 1.6, J.pos.z + Math.cos( J.rumo + ( i ? .8 : - .8 ) ) * 1.6, J.rumo ); }
		p.g = p.fila = null; p.muda( 'livre' ); p.mult = p.forte; let r = null, k = 0; for ( let t = 0; t < 5 && ! r; t ++ ) { k = p.poderN ++ % 5; if ( P.pode( p, k ) ) r = P.usa( p, k, { nota: 'perfeito' } ); } if ( ! r ) { M.hud?.amigoNao( i ); return false; }
		p.muda( 'poder' ); p.ocupado = M.bat + ( r.batidas ?? 1 ); p.ocupado2 = p.ocupado + 8; this.pronto[ i ] = M.bat + ( M.bonus?.recarga ?? RECARGA ); M.som( 'pancada', { pos: p.pos, volume: .5 } ); M.camera3.empurra = Math.max( M.camera3.empurra, .5 ); M.esquenta( 4 ); M.fala( ELENCO[ p.pers.nome ].poderes[ k ][ 0 ] + '!', ELENCO[ p.pers.nome ].nome ); M.ligado( 'parceiro', p ); M.hud?.amigos( this ); return true;

	}

}
