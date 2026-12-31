// Os haters: cada tipo do documento com o seu truque. Só atacam em cima da batida e avisam com luz e som uma batida antes.
import * as THREE from 'three/webgpu';
import { Lutador, volta, lim } from './lutador.js';
import { vidaHater, danoHater, VERIFICADO } from './contas.js';
import { CORPOS, Multidao } from './multidao.js';

const v = new THREE.Vector3(), w = new THREE.Vector3(), R = Math.random, um = a => a[ R() * a.length | 0 ];
/** cor do brilho: muda a cada 10 níveis, do cinza ao vermelho */
export const BRILHO = [ [ .62, .68, .78 ], [ .30, .62, 1.05 ], [ .10, .85, .95 ], [ .12, .95, .45 ], [ .60, .95, .12 ], [ 1.05, .85, .08 ], [ 1.15, .55, .05 ], [ 1.2, .30, .04 ], [ 1.25, .14, .10 ], [ 1.35, .04, .05 ], [ 1.5, .02, .02 ] ];
const NA = [ 'xX_Odio_Xx', 'CriticoDeSofa', 'EuFariaMelhor', 'NotaZero', 'SoVimReclamar', 'Discordo', 'TecladoQuente', 'ZeDasDores', 'FlopouHein', 'ComentaTudo', 'ReiDoRage', 'Bufando', 'NinguemPediu', 'OpiniaoForte', 'CtrlC_CtrlV', 'SemFotoSemNome', 'AzedoOficial', 'VaiDarRuim', 'JaFoiMelhor', 'Resmungao', 'DislikePremium', 'LeiOTitulo', 'ContaNova', 'PrintDoPrint', 'RespondeAi', 'BloqueadoDeNovo', 'Ranzinza', 'Limao_Azedo' ];
let ordem = R() * NA.length | 0; export const nick = () => { ordem = ( ordem + 5 ) % NA.length; const n = NA[ ordem ]; return n[ 0 ] === 'x' ? n : n + ( R() < .75 ? ( R() * 89 + 10 | 0 ) : '_br' ); };

/** nome, faixa de nível, golpes, alcance, distância que gosta de ficar */
export const TIPOS = {
	anonimo: { nome: 'Hater Anônimo', nivel: 1, golpes: [ 'direto', 'jab', 'gancho', 'tapa' ], fica: 2.7 },
	teclado: { nome: 'Hater de Teclado', nivel: 10, golpes: [ 'arremessa' ], fica: 7, longe: true, tiro: true },
	fake: { nome: 'Hater Fake', nivel: 20, golpes: [ 'gancho', 'chute', 'direto' ], fica: 2.8, copias: 2 },
	invejoso: { nome: 'Hater Invejoso', nivel: 30, golpes: [ 'chama', 'pesado' ], fica: 3.6, copia: true },
	caloteiro: { nome: 'Hater Caloteiro', nivel: 40, golpes: [ 'gancho' ], fica: 4.5, rouba: true, rapido: 1.35 },
	troll: { nome: 'Hater Troll', nivel: 50, golpes: [ 'tapa', 'chute' ], fica: 5, armadilha: true },
	toxico: { nome: 'Hater Tóxico', nivel: 60, golpes: [ 'chama', 'tapa' ], fica: 3.4, nuvem: true },
	hacker: { nome: 'Hater Hacker', nivel: 70, golpes: [ 'direto', 'gancho' ], fica: 5, pisca: true },
	cancelador: { nome: 'Hater Cancelador', nivel: 80, golpes: [ 'aponta', 'pesado' ], fica: 3.4, escudo: true },
	supremo: { nome: 'Hater Supremo', nivel: 90, golpes: [ 'direto', 'gancho', 'chute', 'moinho', 'pesado' ], fica: 2.8, forma: 3 }
};
export const tipoDoNivel = n => Object.keys( TIPOS )[ lim( Math.floor( n / 10 ), 0, 9 ) ];

export class Hater extends Lutador {

	constructor( mundo, tipo, nivel, pos, { verificado = false, copiaDe = null, corpo, escala, vida, chefe = null, nome } = {} ) {

		const T = TIPOS[ tipo ], C = corpo ?? R() * CORPOS.length | 0, E = escala ?? .95 + R() * .1, cor = BRILHO[ lim( Math.floor( nivel / 10 ), 0, 10 ) ], bon = mundo.inimigos.multidao.nasce( { corpo: C, escala: E, cor } );
		super( mundo, 'hater', { raio: .34 * E, altura: bon.altura, vida: vida ?? vidaHater( nivel ) * ( verificado ? VERIFICADO.vida : 1 ) } ); this.bon = bon; this.tipo = tipo; this.T = T; this.nivel = nivel; this.nick = nick(); this.nome = nome ?? T.nome; this.cor = cor; this.verificado = verificado; this.copiaDe = copiaDe; this.chefe = chefe; this.dano = danoHater( nivel ) * ( copiaDe ? .5 : 1 ) * ( chefe ? 1.6 : 1 );
		this.pos.copy( pos ); this.pos.y = mundo.cidade.chao( pos.x, pos.z, 50 ); this.rumo = R() * 6.28; this.estado = 'chega'; this.desde = mundo.t; bon.fim = 1; bon.semSombra = copiaDe ? 1 : 0; this.atk = null; this.gira = R() < .5 ? 1 : - 1; this.humor = R() * 6; this.lugar = R() * 6.28; this.tonto = 0; this.golpeN = 0; this.escudo = T.escudo || chefe?.escudo ? 1 : 0; this.sumido = 0; bon.falha = .75 + nivel * .006; bon.olho = 3.2;
		if ( T.copias && ! copiaDe && ! chefe ) this.ilusoes = Array.from( { length: T.copias }, ( _, i ) => mundo.inimigos.cria( tipo, nivel, w.set( pos.x + Math.cos( i * 3 + 1 ) * 1.6, 0, pos.z + Math.sin( i * 3 + 1 ) * 1.6 ), { copiaDe: this, corpo: C, escala: E, vida: 1 } ) );
		if ( copiaDe ) this.nick = copiaDe.nick; if ( T.armadilha ) this.sumido = 1;

	}
	osso( nome, saida = v ) { return this.bon.osso( nome, saida ); }
	muda( e ) { this.estado = e; this.desde = this.mundo.t; }
	get atacavel() { return this.vivo && this.estado !== 'chega'; }
	get pronto() { return this.vivo && this.estado === 'cerca' && this.tonto <= this.mundo.bat && this.tempo > 0 && ! this.tem( 'medo' ) && this.mundo.t - this.desde > .25; }

	/** marca um golpe para acertar na batida `bate` */
	ataca( bate, nome, opc = {} ) { this.atk = { ini: this.mundo.bat, bate, nome: nome ?? um( this.T.golpes ), avisou: false, bateu: false, animou: false, ...opc }; this.muda( 'ataca' ); }
	adia( n ) { if ( this.atk && ! this.atk.bateu ) { this.atk.bate += n; this.atk.ini += n; if ( this.bon.atual.bate !== null ) { this.bon.atual.bate += n; this.bon.atual.ini += n; } } this.tonto += this.tonto > this.mundo.bat ? n : 0; }
	desiste() { this.atk?.g?.cancela(); this.atk = null; this.bon.aviso = 0; if ( this.estado === 'ataca' ) this.muda( 'cerca' ); }

	// ───────────── levou

	/** chamado pelo mundo com a conta já feita. Devolve quanto tirou de verdade */
	leva( d, { tipo, empurra, de, nota } ) {

		const M = this.mundo, forte = tipo !== 'leve'; this.defendeu = false; if ( this.estado === 'chega' ) return 0;
		if ( this.sumido ) { this.sumido = 0; M.som( 'quebra', { pos: this.pos } ); }
		if ( this.escudo > 0 && de?.lado === 'viewer' ) { // escudo: só golpe pesado, poder ou parceiro quebra

			if ( forte || de.parceiro ) { this.escudo = 0; this.tonto = M.bat + 3; M.som( 'quebra', { pos: this.pos } ); M.fx.estouro( this.pos, [ .3, .8, 1.4 ], 26 ); M.hud?.numero( this, 'ESCUDO QUEBRADO', 'texto' ); M.esquenta( 5 ); }
			else { this.defendeu = true; this.bon.clarao = .5; M.som( 'bloqueio', { pos: this.pos } ); M.hud?.numero( this, 'BLOQUEOU', 'texto' ); return 0; }

		}
		if ( this.T.forma && nota === 'fora' ) d *= .2; // o Supremo ri de golpe fora do tempo
		this.vida -= d; this.bon.clarao = 1; if ( this.copiaDe ) { this.vida = 0; }
		if ( this.vida <= 0 ) { this.cai( empurra, tipo, de ); return d; }
		if ( this.chefe && ! this.chefe.sente( forte, tipo ) ) { this.chefe.levou?.( d, tipo ); return d; }
		const era = this.estado, A = this.atk; if ( era === 'ataca' && ! forte && A && ! A.bateu && ( M.turno.firme || A.avisou && A.bate - M.bat < .35 && this.golpeN % 2 ) ) return d; // já está batendo: aguenta e termina o golpe
		A?.g?.cancela(); this.atk = null; this.bon.aviso = 0;
		if ( empurra ) this.empurrao.set( empurra.x, 0, empurra.z );
		if ( forte && empurra?.y > 0 && ! this.chefe ) { this.noAr = true; this.vel.y = empurra.y; this.muda( 'voa' ); this.bon.toca( 'voa', { mistura: .05 } ); if ( de ) this.rumo = this.rumoPara( de.pos ); }
		else { if ( era !== 'voa' ) { this.muda( 'dano' ); this.bon.toca( ( this.golpeN ++ ) % 2 ? 'dano1' : 'dano2', { mistura: .04 } ); if ( de ) this.vira( this.rumoPara( de.pos ), 60, .05 ); } }
		return d;

	}

	/** fica no chão por n batidas */
	derruba( n ) { if ( ! this.vivo || this.chefe ) return; this.atk?.g?.cancela(); this.atk = null; this.bon.aviso = 0; this.caidoAte = this.mundo.bat + n; if ( this.estado !== 'voa' ) { this.muda( 'voa' ); this.bon.toca( 'voa', { mistura: .06 } ); } }

	cai( empurra, tipo, de ) {

		const M = this.mundo; this.vivo = false; this.atk = null; this.bon.aviso = 0; this.vida = 0; if ( empurra ) this.empurrao.set( empurra.x * .8, 0, empurra.z * .8 ); this.muda( 'banido' ); if ( this.copiaDe ) { this.bon.toca( 'dano1', { mistura: .03 } ); this.rapidoFim = true; } else { if ( tipo !== 'leve' ) { this.noAr = true; this.vel.y = Math.max( 2.6, ( empurra?.y ?? 2 ) * .8 ); } this.bon.toca( 'voa', { mistura: .05 } ); if ( de ) this.rumo = this.rumoPara( de.pos ); }
		if ( this.ilusoes ) for ( const i of this.ilusoes ) if ( i.vivo ) i.cai( null, 'leve', null ); M.hud?.soltou( this ); M.banido( this, de );

	}

	// ───────────── quadro a quadro

	passo( dt, bat ) {

		const M = this.mundo, B = this.bon, J = M.jogador, T = M.t - this.desde, spb = M.spb, alvo = this.alvo?.vivo ? this.alvo : J; if ( this.alvo && ! this.alvo.vivo ) this.alvo = null; B.clarao *= Math.exp( - 14 * dt ); let vx = 0, vz = 0, acel = 9, olha = null;
		if ( this.estado === 'chega' ) { B.fim = Math.max( 0, 1 - T / .7 ); if ( T > .75 ) { B.fim = 0; this.muda( 'cerca' ); } olha = alvo.pos; }
		else if ( this.estado === 'cerca' ) {

			const D = this.distancia( alvo ), fica = this.T.fica * ( this.chefe ? 1.1 : 1 ), r = this.rumoPara( alvo.pos ), sl = this.tonto > bat; olha = alvo.pos;
			if ( sl ) { if ( B.atual.c.nome !== 'dano2' || B.acabou ) B.toca( 'dano2', { vel: .5 } ); }
			else {

				const medo = this.tem( 'medo' ); let q = 0; if ( medo ) q = - 4.4; else if ( ! J.vivo ) q = 0; else if ( D > fica + 1.1 ) q = Math.min( 4.6, 1.4 + ( D - fica ) * .9 ); else if ( D < fica - .7 ) q = this.T.longe ? - 2.6 : - 1.1; q *= this.T.rapido ?? 1; const lado = Math.abs( D - fica ) < 1.6 && J.vivo ? .55 * this.gira * ( Math.sin( M.t * .5 + this.humor ) > - .2 ? 1 : 0 ) : 0; vx = Math.sin( r ) * q + Math.cos( r ) * lado; vz = Math.cos( r ) * q - Math.sin( r ) * lado; if ( medo ) olha = null;
				if ( this.bateu && Math.abs( lado ) > .1 ) this.gira *= - 1;
				// cada um guarda distância do vizinho
				for ( const o of M.lutadores ) if ( o !== this && o.vivo && o.lado === 'hater' ) { const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z, d2 = dx * dx + dz * dz; if ( d2 < 1.7 && d2 > 1e-4 ) { const k = ( 1.3 - Math.sqrt( d2 ) ) * 2.4 / Math.sqrt( d2 ); vx += dx * k; vz += dz * k; } }
				const s = Math.hypot( this.vel.x, this.vel.z ) / this.escalaPasso; if ( s > 2 ) B.toca( 'correr', { vel: lim( s / 5, .55, 1.4 ) } ); else if ( s > .28 ) B.toca( 'andar', { vel: lim( s / 1.05, .6, 1.7 ) } ); else if ( ! J.vivo ) B.toca( 'danca' ); else if ( B.atual.volta || B.acabou ) { if ( D < 5 ) B.toca( 'guarda' ); else if ( B.atual.c.nome !== 'fala' ) B.toca( this.humor > 3 ? 'parado' : 'fala' ); }

			}

		} else if ( this.estado === 'ataca' ) { const r = this.golpe( dt, bat, alvo ); vx = r.x; vz = r.z; acel = r.a; olha = this.atk?.travou ? null : alvo.pos; }
		else if ( this.estado === 'dano' ) { if ( T > .42 ) { this.muda( 'cerca' ); } }
		else if ( this.estado === 'voa' ) { if ( T > .85 && ! this.noAr && bat > ( this.caidoAte ?? 0 ) ) { this.muda( 'levanta' ); B.toca( 'levantar', { mistura: .10, vel: 1.25 } ); } }
		else if ( this.estado === 'levanta' ) { if ( T > .85 ) this.muda( 'cerca' ); }
		else if ( this.estado === 'banido' ) { const dur = this.rapidoFim ? .3 : 1.05; B.fim = lim( ( T - ( this.rapidoFim ? 0 : .28 ) ) / dur, 0, 1 ); B.falha = 1 + T * 5; if ( ! this.estourou && T > ( this.rapidoFim ? .02 : .42 ) ) { this.estourou = true; this.osso( 'pelvis', w ); w.y = Math.max( .05, w.y - .5 ); if ( ! this.rapidoFim ) { M.fx.pixels( w, this.altura * .8, this.cor ); M.som( 'banido', { pos: this.pos } ); M.hud?.carimbo( w.setY( w.y + 1.0 ) ); } else M.fx.pixels( w, this.altura * .8, this.cor, 16 ); } if ( B.fim >= 1 ) { this.sumiu = true; } }
		if ( olha ) this.vira( this.rumoPara( olha ), 8, dt ); const k = 1 - Math.exp( - acel * dt ); this.vel.x += ( vx - this.vel.x ) * k; this.vel.z += ( vz - this.vel.z ) * k; this.corpo( dt ); this.T.passo?.( this, dt, bat ); this.chefe?.passo?.( this, dt, bat );
		B.pos.copy( this.pos ); B.rumo = this.rumo; B.tom = this.sumido ? .4 : 1; B.passo( dt, bat, spb ); if ( this.sumido ) B.fim = Math.max( B.fim, .80 + Math.sin( M.t * 3 ) * .05 );

	}
	get escalaPasso() { return this.bon.escala; }

	golpe( dt, bat, J ) {

		const M = this.mundo, A = this.atk, B = this.bon, s = this._s ??= { x: 0, z: 0, a: 12 }; s.x = s.z = 0; s.a = 12; if ( ! A ) { this.muda( 'cerca' ); return s; } const D = this.distancia( J ), r = this.rumoPara( J.pos ), falta = A.bate - bat, longe = this.T.tiro && ! A.perto, chega = this.raio + J.raio + ( A.alcance ?? .55 ) * B.escala;
		if ( ! A.avisou && falta > 1 ) { // corre para o lugar

			if ( ! longe && D > chega ) { const q = lim( ( D - chega ) / Math.max( .12, ( falta - 1 ) * M.spb ), 0, 6.4 * ( this.T.rapido ?? 1 ) ); s.x = Math.sin( r ) * q; s.z = Math.cos( r ) * q; } const vv = Math.hypot( this.vel.x, this.vel.z ) / B.escala; if ( vv > 1.6 ) B.toca( 'correr', { vel: lim( vv / 5, .6, 1.4 ) } ); else B.toca( 'guarda' ); return s;

		}
		if ( ! A.avisou ) { // uma batida antes: luz e som

			if ( ! longe && ! A.certo && D > 3.1 ) { this.desiste(); return s; } A.avisou = true; if ( longe ) M.som( 'aviso', { pos: this.pos, bat: A.bate - 1, tom: 2, volume: .9 } ); else A.g = M.anuncia( this, { bate: A.bate, dano: this.dano * ( A.mult ?? 1 ), alcance: A.area ?? ( A.alcance ?? .55 ) * B.escala + .75, pesado: A.pesado, fim: q => { A.bateu = true; B.aviso = 0; if ( q === 'defendeu' ) { this.tonto = M.bat + 2; this.empurrao.set( - Math.sin( this.rumo ) * 4.5, 0, - Math.cos( this.rumo ) * 4.5 ); B.clarao = 1; } else if ( q === 'levou' ) this.T.acertou?.( this, J ); else if ( q === 'errou' ) M.som( 'vento', { pos: this.pos, volume: .5 } ); A.depois?.( q ); } } ); this.osso( 'head', w ); w.y += .42; M.fx.marca( 4, w, null, .1, .55, .45, [ 1.6, .3, .15 ], .1 ); B.toca( A.nome, { ini: bat, bate: A.bate, mistura: .12 } ); if ( A.pesado ) M.fx.marca( 0, { x: J.pos.x, y: J.pos.y + .05, z: J.pos.z }, [ 0, 1, 0 ], 2.2, .5, M.spb, [ 1.5, .2, .1 ], .08 );

		}
		if ( ! A.bateu ) {

			B.aviso = falta > 0 ? .35 + .65 * Math.pow( 1 - Math.min( 1, falta ), 2 ) : 1; if ( ! longe && D > chega ) { const q = lim( ( D - chega ) / Math.max( .10, falta * M.spb ), 0, falta < .45 ? 6 : 2.2 ); s.x = Math.sin( r ) * q; s.z = Math.cos( r ) * q; s.a = 30; }
			if ( longe ) { if ( bat >= A.bate ) { A.bateu = true; B.aviso = 0; M.tiro( this, A ); } }
			else if ( bat > A.bate + .5 ) { A.bateu = true; B.aviso = 0; }

		} else if ( bat > A.bate + .9 ) { if ( A.segue?.length ) { const p = A.segue.shift(); this.ataca( A.bate + p.d, p.nome, { ...p, segue: A.segue, certo: true } ); } else { this.atk = null; this.muda( 'cerca' ); this.golpeN ++; } }
		return s;

	}

}

/** Porta dos inimigos enquanto `src/inimigos/` não chega: mesma forma do combinado, com o Anônimo (e dois tipos de treino) */
export class InimigosReserva {

	static async cria( mundo, aviso ) { const e = new InimigosReserva( mundo ); e.multidao = await Multidao.cria( mundo.cena, aviso ); return e; }
	constructor( mundo ) { this.mundo = mundo; this.L = []; }
	nasce( nivel, pos, { verificado, nick } = {} ) { const h = this.cria( nivel < 10 ? 'anonimo' : nivel < 20 ? 'teclado' : 'fake', nivel, pos, { verificado } ); if ( nick ) h.nick = nick; return h; }
	async prepara() {}
	chefe( id, pos ) { return this.cria( 'anonimo', 9, pos, { verificado: true, escala: 1.25, vida: vidaHater( 9 ) * 8, nome: 'Chefe de treino' } ); }
	get vivos() { return this.L.filter( h => h.vivo && ! h.copiaDe ); }
	cria( tipo, nivel, pos, opc ) { const M = this.mundo, h = new Hater( M, tipo, nivel, pos, opc ); this.L.push( h ); M.lutadores.push( h ); if ( ! opc?.copiaDe ) { M.fx.marca( 0, { x: pos.x, y: h.pos.y + .04, z: pos.z }, [ 0, 1, 0 ], .1, 1.2, .6, h.cor, .2 ); M.fx.pixels( h.pos, 1.7, h.cor, 18 ); } return h; }

	/** a cada batida: quem tem a vez ataca daqui a 2. O mundo diz o compasso e quantos podem ir juntos */
	batida( n ) {

		const M = this.mundo, J = M.jogador, V = M.turno; for ( const h of this.L ) h.chefe?.batida?.( h, n ); if ( ! V.livre || ! J.vivo || M.t < J.intocavel - .6 || ( n + 2 ) % V.compasso !== 0 ) return;
		let vagas = V.juntos; const P = this.L.filter( h => h.pronto && ! h.chefe ).sort( ( a, b ) => ( a.ultimaVez ?? - 99 ) - ( b.ultimaVez ?? - 99 ) || a.distancia( J ) - b.distancia( J ) ); for ( const h of P ) { if ( ! vagas ) break; const D = h.distancia( J ); if ( h.T.longe ? D > 13 : D > 6.5 ) continue; h.ultimaVez = n; h.alvo = M.parceiros.length && M.briga.n > 2 && Math.random() < .25 ? M.parceiros[ Math.random() * M.parceiros.length | 0 ] : null; if ( h.alvo && h.distancia( h.alvo ) > 4.5 ) h.alvo = null; h.ataca( n + 2 ); vagas --; }

	}
	atualiza( dt ) { const bat = this.mundo.bat, L = this.L; for ( let i = 0; i < L.length; i ++ ) L[ i ].passo( dt * L[ i ].tempo, bat ); for ( let i = L.length - 1; i >= 0; i -- ) if ( L[ i ].sumiu ) this.tira( L[ i ], i ); this.multidao.atualiza(); }
	tira( h, i ) { this.multidao.some( h.bon ); this.L.splice( i, 1 ); const k = this.mundo.lutadores.indexOf( h ); if ( k >= 0 ) this.mundo.lutadores.splice( k, 1 ); }
	limpa() { for ( let i = this.L.length - 1; i >= 0; i -- ) { this.L[ i ].vivo = false; this.tira( this.L[ i ], i ); } }
	descarta() { this.limpa(); this.multidao.descarta(); }

}
