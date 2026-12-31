// Os chefes do documento, na ordem das missões. Cada um tem corpo, máquina, fases e um ataque especial em cima do ritmo.
// Quase todo ataque é uma sequência que quem joga pode repetir no mesmo ritmo: acertando todas as batidas, o chefe trava e apanha mais.
import * as THREE from 'three/webgpu';
import { texture, uv, uniform, vec3, normalView, positionViewDirection, dot, positionWorld, fract, step, time } from 'three/tsl';
import { CAMADA } from '../elenco/comum.js';
import { CELULAR } from '../elenco/aparelho.js';
import { U } from '../elenco/materiais.js';
import { ritmo } from '../elenco/ritmo.js';
import { traz } from '../jogo/corpos.js';
import { vidaHater, danoHater, CHEFE, BASE } from '../jogo/contas.js';
import { Lutador, lim } from '../jogo/lutador.js';
import { CHEFES, corDoNivel } from './dados.js';
import { Hater, cancela } from './hater.js';
import { recado } from './trecos.js';

const V = ( x, y, z ) => new THREE.Vector3( x, y, z ), v = V(), w = V(), R = Math.random, um = a => a[ R() * a.length | 0 ], RUBRO = [ 1.5, .10, .05 ], OURO = [ 1.4, 1.05, .15 ], AZUL = [ .25, .75, 1.6 ];

// ───────────── o que todo chefe tem

class Chefe extends Hater {

	/** T: { roupa, escala, golpes, fica, forca }. FASES: [ { ate (vida que falta para virar), nome, sub, bpm, pausa, faz: [ ações em rodízio ] } ] */
	constructor( I, id, pos, T, opc = {} ) {

		const C = CHEFES[ id ], M = I.mundo; super( M, { id, nome: C.nome, corpos: [ T.roupa ], golpes: [ 'direto', 'gancho' ], fica: 3.4, ...T }, C.nivel, pos, { roupa: T.roupa, escala: T.escala ?? 1.35, vida: Math.round( vidaHater( C.nivel ) * ( id === 'prime' ? CHEFE.prime : CHEFE.vida ) ), nome: C.nome, nick: C.nome, chefe: true, dano: danoHater( C.nivel ) * ( T.forca ?? 1.2 ), ...opc } );
		this.I = I; this.ficha = C; this.fase = 0; this.acaoN = 0; this.proxima = Math.ceil( M.bat ) + 6; this.vezDele = null; this.bpm0 = ritmo.bpm; this.folego = 0;

	}
	get F() { return this.FASES[ this.fase ]; }
	get livre() { return this.vivo && this.estado === 'cerca' && this.tonto <= this.mundo.bat && ! this.vezDele && this.mundo.jogador.vivo && this.mundo.turno.livre; }

	/** a cada batida: vira de fase, abre a vez de quem joga ou escolhe o próximo ataque. As ações devolvem quantas batidas ocupam */
	batida( n ) {

		if ( ! this.vivo || this.estado === 'chega' ) return; if ( this.virar ) { this.virar = false; this.viraFase(); return; } this.pulsa?.( n ); if ( ! this.livre || n < this.proxima ) return;
		const F = this.F, a = F.faz[ this.acaoN ++ % F.faz.length ], [ nome, ...x ] = [].concat( a ), dura = this[ nome ]( n + 2, ...x ) ?? 4; this.proxima = n + 2 + dura + ( F.pausa ?? 1 );

	}
	/** chefe não perde o passo com golpe leve; com pesado ele sente depois de alguns */
	firme( p ) { if ( p.forte && this.tonto <= this.mundo.bat && this.estado === 'cerca' ) { this.folego ++; if ( this.folego >= 4 ) { this.folego = 0; this.atordoa( 3, 'PERDEU O FÔLEGO' ); } } return true; }
	leva( d, o ) {

		const lim0 = this.vidaMax * ( this.F.ate ?? 0 ); if ( this.estado === 'vira' ) return 0; if ( this.F.ate && this.vida - d * ( this.mundo.bat < this.aberto ? 1.5 : 1 ) <= lim0 ) { const tirou = Math.max( 1, Math.round( this.vida - lim0 ) ); this.vida = lim0; this.bon.clarao = 1; if ( ! this.virar ) { this.virar = true; } return tirou; }
		return super.leva( d, o );

	}
	viraFase() { const M = this.mundo, n = this.FASES[ this.fase + 1 ]; if ( ! n ) return; this.desiste(); this.sai?.( this.F ); this.fase ++; this.acaoN = 0; this.vezDele = null; this.tonto = this.aberto = - 9; const b = n.vira ?? 5; this.muda( 'vira' ); this.ate = M.bat + b; this.proxima = Math.ceil( M.bat ) + b + 1; this.bon.toca( 'grito', { mistura: .1, vel: .8 } ); M.hud?.grande( n.nome, n.sub, 2.2, 'ruim' ); M.som( 'ventao', { pos: this.pos, tom: - 5 } ); M.treme( .6 ); if ( n.bpm && n.bpm !== ritmo.bpm ) M.mudaBpm( n.bpm ).then( () => { if ( this.vivo ) M.hud?.numero( this, n.bpm + ' BPM', 'texto' ); } ); this.entra?.( n ); this.empurraTodos( 7 ); }
	e_vira( dt, bat ) { this.m.olha = this.mundo.jogador.pos; if ( this.bon.acabou ) this.bon.toca( 'guarda' ); this.bon.aviso = .5 + .5 * ritmo.golpe; if ( bat > this.ate ) { this.bon.aviso = 0; this.muda( 'cerca' ); } }
	empurraTodos( f ) { const M = this.mundo; for ( const l of [ M.jogador, ...M.parceiros ] ) { const d = this.distancia( l ); if ( d < 5 ) { v.copy( l.pos ).sub( this.pos ).setY( 0 ).normalize().multiplyScalar( f ); l.empurrao.x += v.x; l.empurrao.z += v.z; } } M.fx.onda( this.pos, 5, this.cor, 1.4 ); }

	/** sequência: 'x' bate, '-' espera. Depois as mesmas batidas são de quem joga */
	sequencia( b, d, golpes = this.T.golpes, o = {} ) {

		const L = [ ...d ].flatMap( ( c, i ) => c === 'x' ? [ i ] : [] ), k = { mult: .75, certo: true, resto: .3, ...o }; this.ataca( b, golpes[ 0 ], { ...k, segue: L.slice( 1 ).map( ( l, i ) => ( { ...k, nome: golpes[ ( i + 1 ) % golpes.length ], d: l - L[ i ] } ) ) } );
		this.vezDele = { L, ini: b + d.length, fim: b + d.length + L.at( - 1 ) + .7, feitos: new Set() }; return d.length * 2 + 1;

	}
	adia( n ) { super.adia( n ); if ( this.vezDele ) { this.vezDele.ini += n; this.vezDele.fim += n; } this.proxima += n; }
	sinal( nome, d ) { const z = this.vezDele; if ( nome === 'golpe' && z && d?.q !== 'fora' ) { const k = Math.round( this.mundo.bat ) - z.ini; if ( z.L.includes( k ) ) z.feitos.add( k ); } this.viu?.( nome, d ); }
	quadro( dt, bat ) {

		const z = this.vezDele, M = this.mundo; if ( ! z ) return; if ( bat >= z.ini - 1 ) { if ( ! z.disse ) { z.disse = true; this.texto( 'SUA VEZ' ); } const b = z.L.map( l => z.ini + l ).find( b => b > bat - .14 ), k = b - bat, e = Math.max( 1, this.bon.escala * .8 ); if ( b !== undefined && k < 1 ) { this.osso( 'spine_03', v ); const q = Math.abs( k ) * M.spb < .12 ? 2.4 : 1; M.fx.fixa( 20, 3, v.x, v.y, v.z, null, ( .46 + Math.max( 0, k ) * 1.6 ) * e, OURO.map( c => c * q ), .10, .3 ); M.fx.fixa( 21, 3, v.x, v.y, v.z, null, .46 * e, [ 1.2, 1.2, 1.2 ], .06, .3 ); } else this.semAnel(); }
		if ( bat > z.fim ) { this.vezDele = null; this.semAnel(); if ( z.feitos.size >= z.L.length ) { this.atordoa( 4, 'NO MESMO RITMO' ); M.hype( M.jogador, 8 ); M.esquenta( 6 ); M.som( 'perfeita', { volume: .9 } ); this.proxima = Math.ceil( bat ) + 5; } }

	}
	semAnel() { this.mundo.fx.tira( 20 ); this.mundo.fx.tira( 21 ); }
	atordoa( b, t ) { this.vezDele = null; this.semAnel(); super.atordoa( b, t ); }
	passo( dt, bat ) { super.passo( dt, bat ); if ( this.vivo ) this.quadro( dt, bat ); }

	/** golpe no chão que cai na batida b, sem prender o corpo dele. onde: Vector3 ou função */
	chao( b, onde, raio, { mult = 1, pesado = true, altura = 1.1, cor = RUBRO, antes, fim, empurra } = {} ) {

		const M = this.mundo, f = this.fase; M.emBatidas( Math.max( .01, b - 1 - M.bat ), () => { if ( ! this.vivo || f !== this.fase || this.tonto > M.bat || ! M.turno.livre ) return; const pos = typeof onde === 'function' ? onde() : onde.clone(); antes?.( pos ); M.anuncia( this, { bate: b, dano: this.dano * mult, area: { pos, raio, altura }, pesado, empurra, fim: ( q, a ) => { M.fx.onda( pos, raio * 1.1, cor, 1 ); M.som( 'pancada', { pos, volume: .55 } ); M.treme( .15 ); fim?.( q, a, pos ); } } ); } );

	}
	/** uma saraivada: um tiro por batida */
	tiros( b, n, o ) { const M = this.mundo, f = this.fase; for ( let i = 0; i < n; i ++ ) M.emBatidas( Math.max( .01, b + i - M.bat ), () => { if ( ! this.vivo || f !== this.fase || this.tonto > M.bat || ! M.jogador.vivo ) return; const x = typeof o === 'function' ? o( i ) : o; this.I.trecos.atira( this, M.jogador, { sai: b + i, chega: b + i + 1, de: this.boca(), dano: this.dano * .6, volta: BASE.pesado, lado: ( i % 2 ? 1 : - 1 ) * .6, ...x } ); } ); return n + 1; }
	boca() { return this.osso( 'spine_03', V() ); }
	/** devolve a música ao que era quando a luta acaba */
	cai( ...a ) { super.cai( ...a ); this.fecha(); this.mundo.hud?.chefe( null ); }
	fecha() { if ( this.fechou ) return; this.fechou = true; this.semAnel(); this.apagao?.( false ); if ( ritmo.bpm !== this.bpm0 ) this.mundo.mudaBpm( this.bpm0 ); }
	descarta() { this.fecha(); }

}

// ───────────── missão 5: Sr. Print. Tira print do que você repete e joga de volta

class Print extends Chefe {

	FASES = [ { ate: .66, faz: [ [ 'sequencia', 'x-x' ], 'foto', [ 'sequencia', 'xx' ], 'foto' ] }, { ate: .33, nome: 'RAJADA', sub: 'Varie os golpes, ele está com o dedo no botão', faz: [ 'foto', [ 'sequencia', 'x-xx' ], 'chuva', 'foto', [ 'sequencia', 'xx-x' ] ] }, { nome: 'GALERIA CHEIA', sub: 'Um print por batida', pausa: 0, faz: [ 'foto', 'chuva', [ 'sequencia', 'xxxx' ], 'foto', 'chuva' ] } ];
	constructor( I, pos ) { super( I, 'print', pos, { roupa: 'print', escala: 1.32, golpes: [ 'direto', 'gancho', 'chute' ], fica: 3.6 } ); this.filme = []; }
	viu( nome, d ) { if ( nome === 'golpe' ) this.filme.push( { k: d.tipo, b: this.mundo.bat } ); else if ( nome === 'poder' ) this.filme.push( { k: 'poder' + d, b: this.mundo.bat } ); if ( this.filme.length > 12 ) this.filme.shift(); }
	/** o flash dispara na batida: golpes repetidos saem nítidos e voltam; variados saem tremidos e travam ele */
	foto( b ) { this.ataca( b, 'aponta', { cor: AZUL, tom: 6, resto: .6, solta: () => this.revela( b ) } ); this.mundo.hud?.numero( this, 'OLHA O FLASH', 'texto' ); return this.fase + 5; }
	revela( b ) {

		const M = this.mundo, J = M.jogador, F = this.filme.filter( f => M.bat - f.b < 10 ).slice( - 5 ), c = {}; for ( const f of F ) c[ f.k ] = ( c[ f.k ] ?? 0 ) + 1; const [ tipo, vezes ] = Object.entries( c ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] )[ 0 ] ?? [ null, 0 ]; this.filme.length = 0;
		for ( const s of [ - 1, 1 ] ) { this.bon.ponto?.( 'spine_03', s * .37, .42, - .04, v ); M.fx.marca( 2, v, null, .2, 1.5, .22, [ 2.2, 2.4, 2.8 ], .1, R() * 6 ); } M.pulso( 1 ); M.som( 'carimbo', { pos: this.pos, tom: 8, volume: .8 } );
		if ( F.length >= 3 && vezes / F.length < .75 ) { this.atordoa( 5, 'PRINT TREMIDO' ); M.som( 'quebra', { pos: this.pos } ); M.esquenta( 5 ); return; } if ( F.length < 2 ) { this.texto( 'NADA PARA COPIAR' ); return; }
		this.texto( 'PRINT NÍTIDO' ); const forte = tipo !== 'leve'; this.tiros( b + 1, 2 + this.fase, { fig: 'foto', tam: 1.35, brilha: J.cor, dano: this.dano * ( forte ? .8 : .6 ), alto: .9 } );

	}
	/** especial: prints caem do céu em cima de você, um por batida, e o último é gigante */
	chuva( b ) { const M = this.mundo, J = M.jogador, n = 4 + this.fase * 2; this.ataca( b, 'chama', { cor: AZUL, solta: () => {}, resto: n - 1 } ); this.texto( 'CHUVA DE PRINT' ); for ( let i = 0; i < n; i ++ ) { const g = i === n - 1; this.chao( b + i, () => J.pos.clone().add( w.set( J.vel.x, 0, J.vel.z ).multiplyScalar( g ? 0 : .25 ) ), g ? 2.8 : 1.35, { mult: g ? 1.2 : .7, pesado: g, cor: AZUL, antes: p => this.I.trecos.cai( p, b + i - 1, b + i, 'foto', g ? 3.4 : 1.7 ) } ); } return n; }

}

// ───────────── missão 10: DJ Flood. Em cima do paredão ele manda na música; derrubando as caixas, ele cai

/** um pedaço do paredão: apanha no lugar do chefe */
class Caixa extends Lutador {

	constructor( dono, pos, vida ) { super( dono.mundo, 'hater', { raio: 1.15, altura: 3, vida } ); this.dono = dono; this.copiaDe = dono; this.chefe = true; this.bon = null; this.X = {}; this.base = pos.clone(); this.pos.copy( pos ); this.solo = pos.y; this.cor = dono.cor; this.nome = 'Paredão'; this.nivel = dono.nivel; this.batidaT = 0; this.queda = 0; this.estado = 'fixa'; }
	get atacavel() { return this.vivo && this.dono.estado !== 'chega'; }
	leva( d, { tipo } = {} ) { if ( ! this.vivo ) return 0; d = Math.min( d, this.vida ); this.vida -= d; this.dono.vida = Math.max( 1, this.dono.vida - d ); this.batidaT = 1; this.mundo.som( tipo === 'leve' ? 'bloqueio' : 'quebra', { pos: this.pos, volume: .6 } ); if ( this.vida <= 0 ) { this.vivo = false; this.dono.perdeu( this ); } return d; }
	osso( n, s = v ) { return s.set( this.pos.x, this.pos.y + 1.3, this.pos.z ); }
	cai() { this.vivo = false; }
	passo( dt ) { this.pos.copy( this.base ); this.empurrao.set( 0, 0, 0 ); this.batidaT *= Math.exp( - 8 * dt ); if ( ! this.vivo ) { this.queda += dt; if ( this.queda > 2.4 ) this.sumiu = true; } }

}
class Paredao { // dez caixas de som num desenho só

	constructor( mundo, pos, rumo ) {

		this.m = mundo; this.bat = uniform( 0 ); const c = document.createElement( 'canvas' ), L = CELULAR ? 256 : 512; c.width = c.height = L; const x = c.getContext( '2d' ), q = L / 512; x.scale( q, q ); x.fillStyle = '#17151b'; x.fillRect( 0, 0, 512, 512 ); for ( let i = 0; i < 900; i ++ ) { x.fillStyle = `rgba(255,255,255,${R() * .05})`; x.fillRect( R() * 512, R() * 512, 2, 2 ); } x.fillStyle = '#2c2930'; for ( const [ a, b ] of [ [ 14, 14 ], [ 474, 14 ], [ 14, 474 ], [ 474, 474 ] ] ) { x.beginPath(); x.arc( a + 12, b + 12, 11, 0, 7 ); x.fill(); }
		const cone = ( X, Y, r ) => { const g = x.createRadialGradient( X, Y, r * .1, X, Y, r ); g.addColorStop( 0, '#5a545e' ); g.addColorStop( .28, '#3a363e' ); g.addColorStop( .30, '#0c0a0d' ); g.addColorStop( .80, '#2b272e' ); g.addColorStop( .84, '#08070a' ); g.addColorStop( 1, '#3e3942' ); x.fillStyle = g; x.beginPath(); x.arc( X, Y, r, 0, 7 ); x.fill(); }; cone( 256, 330, 156 ); cone( 140, 96, 66 ); x.fillStyle = '#08070a'; x.fillRect( 236, 40, 236, 112 ); x.strokeStyle = '#3e3942'; x.lineWidth = 8; x.strokeRect( 236, 40, 236, 112 ); for ( let i = 1; i < 6; i ++ ) x.strokeRect( 236 + i * 39, 40, 1, 112 );
		const map = new THREE.CanvasTexture( c ); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; const e = document.createElement( 'canvas' ); e.width = e.height = 256; const y = e.getContext( '2d' ); y.scale( .5, .5 ); y.fillStyle = '#000'; y.fillRect( 0, 0, 512, 512 ); y.lineWidth = 13; y.strokeStyle = '#ff1f8e'; y.beginPath(); y.arc( 256, 330, 166, 0, 7 ); y.stroke(); y.strokeStyle = '#19ff70'; y.beginPath(); y.arc( 140, 96, 76, 0, 7 ); y.stroke(); y.strokeStyle = '#ff1f8e'; y.strokeRect( 226, 30, 256, 132 ); const luz = new THREE.CanvasTexture( e ); luz.colorSpace = THREE.SRGBColorSpace;
		const g = new THREE.BoxGeometry( 1.4, 1.5, 1.25 ), u = g.attributes.uv; for ( let i = 0; i < 24; i ++ ) if ( i < 16 || i > 19 ) u.setXY( i, .02 + u.getX( i ) * .06, .42 + u.getY( i ) * .06 ); const m = new THREE.MeshStandardNodeMaterial( { map, roughness: .72 } ); m.emissiveNode = texture( luz, uv() ).rgb.mul( this.bat.mul( 1.1 ).add( .18 ) ).mul( uniform( mundo.cidade.luz ?? 4 ) ); const o = this.o = new THREE.InstancedMesh( g, m, 10 ); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.layers.set( CAMADA ); o.name = 'paredao'; mundo.cena.add( o ); this.pos = pos.clone(); this.rumo = rumo;
		this.L = []; for ( let i = 0; i < 10; i ++ ) { const col = i % 5, lin = i / 5 | 0; this.L.push( { x: ( col - 2 ) * 1.44, y: .75 + lin * 1.52, z: ( R() - .5 ) * .12, parte: col < 2 ? 0 : col === 2 ? 1 : 2, giro: ( R() - .5 ) * .07, s: R() } ); }

	}
	ponto( x, y, z, s = V() ) { const c = Math.cos( this.rumo ), k = Math.sin( this.rumo ); return s.set( this.pos.x + x * c + z * k, this.pos.y + y, this.pos.z + z * c - x * k ); }
	atualiza( golpe, partes ) { this.bat.value = golpe; const E = new THREE.Euler(), q = new THREE.Quaternion(), M4 = new THREE.Matrix4(), S = V(); let n = 0; this.L.forEach( ( c, i ) => { const p = partes[ c.parte ], t = p.queda, z = Math.max( 0, 1 - Math.max( 0, t - 1.5 ) * 1.4 ), pulo = 1 + golpe * .035 * ( .5 + c.s ) + p.batidaT * .05; this.ponto( c.x + t * ( c.s - .5 ) * 1.6, Math.max( .6, c.y - 4.6 * t * t * ( .7 + c.s * .4 ) ), c.z + Math.min( t, 1 ) * ( 1.2 + c.s * 1.6 ), v ); E.set( Math.min( t * 2.2, 1.5 ), this.rumo + c.giro + t * ( c.s - .5 ), t * ( c.s - .5 ) * 1.5 ); if ( z > 0 ) this.o.setMatrixAt( n ++, M4.compose( v, q.setFromEuler( E ), S.setScalar( z * pulo ) ) ); } ); this.o.count = n; this.o.visible = n > 0; this.o.instanceMatrix.needsUpdate = true; }
	descarta() { const o = this.o; o.removeFromParent(); o.geometry.dispose(); o.material.map.dispose(); o.material.dispose(); o.dispose(); }

}
class Flood extends Chefe {

	FASES = [ { ate: 0, pausa: 1, faz: [ [ 'grave', 'x---x---' ], 'flood' ] }, { nome: 'NO CHÃO', sub: 'Agora é no soco', faz: [ [ 'sequencia', 'x-xx' ], 'roda', [ 'sequencia', 'xx-x' ], 'flood' ] } ];
	constructor( I, pos ) {

		super( I, 'flood', pos, { roupa: 'flood', escala: 1.28, golpes: [ 'jab', 'direto', 'chute' ], fica: 3.4 } ); const M = this.mundo, r = this.rumo; this.p = new Paredao( M, this.pos, r ); this.emCima = true; this.caidas = 0; this.solo0 = this.pos.y;
		this.partes = [ - 2.2, 0, 2.2 ].map( x => { const c = new Caixa( this, this.p.ponto( x, 0, .1 ), Math.round( this.vidaMax * .15 ) ); I.entra( c ); return c; } ); this.pos.copy( this.p.ponto( 0, 3.05, 0 ) );

	}
	get atacavel() { return this.vivo && ! this.emCima && this.estado !== 'chega'; }
	corpo( dt ) { if ( ! this.emCima ) return super.corpo( dt ); this.vel.set( 0, 0, 0 ); this.p.ponto( Math.sin( this.mundo.bat * Math.PI / 4 ) * .5, 3.05, .1, this.pos ); this.solo = this.solo0; }
	cerca( dt, bat, alvo, J ) { if ( ! this.emCima ) return super.cerca( dt, bat, alvo, J ); this.m.olha = J.pos; this.bon.toca( 'danca', { vel: ritmo.bpm / 128 } ); }
	golpe( dt, bat, J ) { super.golpe( dt, bat, J ); if ( this.emCima ) this.m.x = this.m.z = 0; }
	pulsa( n ) { if ( this.emCima && n % 2 === 0 ) { for ( const x of [ - 2.9, 2.9 ] ) this.mundo.fx.marca( 3, this.p.ponto( x, 1.2, .75, v ), [ Math.sin( this.p.rumo ), 0, Math.cos( this.p.rumo ) ], .3, .75, .3, [ 1.4, .1, .7 ], .08 ); } }
	passo( dt, bat ) { super.passo( dt, bat ); this.p?.atualiza( ritmo.golpe, this.partes ); }
	/** onda de grave: um anel corre o chão a partir do paredão e chega em você em cima da batida. Pulo ou esquiva passam por cima */
	grave( b, d ) {

		const M = this.mundo, J = M.jogador, d2 = this.caidas === 0 ? d : this.caidas === 1 ? 'x-x-x-x-' : 'xx-xxx-x'; this.texto( 'GRAVE' ); [ ...d2 ].forEach( ( c, i ) => { if ( c !== 'x' ) return; M.emBatidas( Math.max( .01, b + i - 1 - M.bat ), () => { if ( ! this.vivo || ! this.emCima ) return; const o = this.p.ponto( 0, .06, .8 ), D = Math.max( 2.5, Math.hypot( J.pos.x - o.x, J.pos.z - o.z ) ); for ( const [ k, l ] of [ [ 1, .10 ], [ .93, .04 ] ] ) M.fx.marca( 3, o, [ 0, 1, 0 ], .8, D / .905 * k, M.spb * 1.6, l > .05 ? [ 1.6, .12, .8 ] : [ .2, 1.4, .6 ], l ); this.bon.clarao = .6; M.anuncia( this, { bate: b + i, dano: this.dano * .8, area: { pos: o, raio: 26, altura: .35 }, empurra: 5, fim: () => { M.treme( .2 ); M.som( 'pesado', { pos: o, volume: .5, tom: - 6 } ); } } ); } ); } ); return d2.length;

	}
	/** enche a tela de recado: um por batida, e dá para devolver */
	flood( b ) { const n = 3 + this.caidas + this.fase; this.ataca( b, 'arremessa', { tom: 4, solta: () => {}, resto: 1 } ); return this.tiros( b, n, () => ( { fig: recado(), alto: 1.2, tam: 1.05, aoVoltar: e => { const c = this.partes.find( c => c.vivo ), M = this.mundo; M.dano( M.jogador, this.emCima && c ? c : this, BASE.pesado * 1.5, { tipo: 'pesado', empurra: e, nota: 'perfeito', fraco: true } ); } } ) ); }
	roda( b ) { this.ataca( b, 'moinho', { mult: 1.1, area: { raio: 3 }, cor: [ .2, 1.5, .6 ] } ); this.chao( b + 1, () => this.pos.clone(), 3.6, { mult: .8, cor: [ 1.5, .1, .8 ] } ); return 3; }
	/** uma parte do paredão caiu: a música acelera; na terceira ele vem para o chão */
	perdeu( c ) {

		const M = this.mundo; this.caidas ++; M.fx.estouro( v.copy( c.pos ).setY( c.pos.y + 1.4 ), [ 1.5, .1, .8 ], 40 ); M.treme( .9 ); M.tempo.congela( 5 ); M.som( 'quebra', { pos: c.pos } ); M.esquenta( 8 ); if ( this.caidas < 3 ) { const q = [ 0, 140, 156 ][ this.caidas ]; M.hud?.grande( 'BPM ' + q, this.caidas === 1 ? 'O paredão perdeu um lado' : 'Falta uma parte', 1.8, 'tinta' ); M.mudaBpm( q ); this.proxima = Math.ceil( M.bat ) + 4; return; }
		this.desiste(); this.emCima = false; this.noAr = true; this.vel.y = 3; this.empurrao.set( Math.sin( this.p.rumo ) * 5, 0, Math.cos( this.p.rumo ) * 5 ); this.fase = 1; this.acaoN = 0; this.muda( 'cerca' ); this.atordoa( 8, 'CAIU DO PAREDÃO' ); M.hud?.grande( 'NO CHÃO', 'Agora é no soco', 2, 'tinta' ); M.mudaBpm( 140 ); this.proxima = Math.ceil( M.bat ) + 9;

	}
	leva( d, o ) { return this.emCima ? 0 : super.leva( d, o ); }
	descarta() { super.descarta(); this.p?.descarta(); this.p = null; for ( const c of this.partes ) { c.vivo = false; c.sumiu = true; } }

}

// ───────────── missão 15: Multiconta. Cem contas coladas num gigante, que se solta conta por conta

class Multi extends Chefe {

	FASES = [ { ate: .6, faz: [ 'pisao', [ 'sequencia', 'x--x' ], 'varre' ] }, { ate: .25, nome: 'CONTAS SOLTAS', sub: 'Cada pancada solta mais', faz: [ 'varre', 'pisao', 'recados', [ 'sequencia', 'x-x-' ] ] }, { nome: 'QUAL É A PRINCIPAL?', sub: 'Só a conta de verdade tem sombra', vira: 4, faz: [ [ 'sequencia', 'xx' ], 'recados' ] } ];
	constructor( I, pos ) { super( I, 'multiconta', pos, { roupa: 'multiconta', escala: 2.7, golpes: [ 'pesado', 'gancho' ], fica: 4.6, forca: 1.3 }, { contas: 100 } ); this.falsas = []; this.soltas = 0; }
	/** conta falsa: um hater de um golpe só */
	falsa( pos, o = {} ) { const h = this.I.cria( 'anonimo', this.nivel, pos, { copiaDe: this, vida: 1, dano: this.dano * .25, ...o } ); h.bon.semSombra = o.roupa ? 1 : 0; this.falsas.push( h ); return h; }
	leva( d, o ) {

		const t = super.leva( d, o ); if ( ! t || ! this.vivo || this.fase === 2 ) return t; const M = this.mundo, n = Math.max( 0, Math.ceil( ( this.vida / this.vidaMax - .25 ) / .75 * 100 ) ), perdeu = this.bon.contas - n; if ( perdeu <= 0 ) return t; this.bon.contas = n; this.soltas += perdeu; this.osso( um( [ 'spine_03', 'upperarm_l', 'upperarm_r', 'thigh_l' ] ), w ); M.fx.pixels( w, .8, [ .9, .92, 1 ], 8 + perdeu * 3 );
		this.falsas = this.falsas.filter( f => f.vivo ); if ( this.soltas >= 7 && this.falsas.length < ( CELULAR ? 4 : 6 ) ) { this.soltas = 0; this.falsa( M.ponto( 3.5, V() ) ); this.texto( n + ' CONTAS' ); } return t;

	}
	pisao( b ) { this.ataca( b, 'pesado', { mult: 1.3, pesado: true, area: { raio: 3.4 }, cor: [ 1.2, 1.25, 1.4 ] } ); this.chao( b + 1, () => this.mundo.jogador.pos.clone(), 1.8, { mult: .8, cor: [ 1.2, 1.25, 1.4 ] } ); return 4; }
	varre( b ) { this.ataca( b, 'moinho', { mult: 1.1, area: { raio: 4.2, altura: .9 }, cor: [ 1.4, .5, .1 ] } ); return 4; }
	recados( b ) { this.ataca( b, 'chama', { tom: 4, solta: () => {}, resto: 1 } ); return this.tiros( b, 3 + this.fase, () => ( { fig: recado(), alto: 1 } ) ); }
	/** no fim o gigante se desfaz: seis contas iguais, uma só é a de verdade */
	entra() { if ( this.fase !== 2 ) return; const M = this.mundo; for ( const f of this.falsas ) if ( f.vivo ) f.cai( null, 'leve', null ); M.fx.pixels( this.pos, 4.2, [ .9, .92, 1 ], 120 ); this.bon.contas = 14; this.bon.escala = 1.05; this.altura = this.bon.C.altura * 1.05; this.raio = .36; this.T = { ...this.T, fica: 2.8 }; this.espalha(); }
	espalha() { const M = this.mundo, a = R() * 6.28, n = CELULAR ? 4 : 5, c = this.pos.clone(), L = Array.from( { length: n + 1 }, ( _, i ) => V( c.x + Math.cos( a + i * 6.28 / ( n + 1 ) ) * 2.6, c.y, c.z + Math.sin( a + i * 6.28 / ( n + 1 ) ) * 2.6 ) ); for ( const p of L ) M.cidade.empurra( p, .5, 1.8 ); this.pos.copy( L.splice( R() * L.length | 0, 1 )[ 0 ] ); for ( const p of L ) { const f = this.falsa( p, { roupa: 'multiconta', escala: 1.05 } ); f.bon.contas = 14; f.bon.cor = this.cor; f.nome = this.nome; } this.semFalsas = M.bat; }
	pulsa() { if ( this.fase !== 2 ) return; const M = this.mundo; if ( this.falsas.some( f => f.vivo ) ) this.semFalsas = M.bat; else if ( M.bat - this.semFalsas > 8 && this.estado === 'cerca' && this.tonto < M.bat ) { M.fx.pixels( this.pos, 1.8, [ .9, .92, 1 ], 40 ); this.texto( 'CRIOU MAIS CONTAS' ); this.espalha(); } }
	cai( ...a ) { for ( const f of this.falsas ) if ( f.vivo ) f.cai( null, 'leve', null ); super.cai( ...a ); }

}

// ───────────── missão 25: Cancelador-Geral. Um carimbo do tamanho de um poste e um poder a menos por fase

class Geral extends Chefe {

	FASES = [ { ate: .66, faz: [ 'carimba', [ 'sequencia', 'x-x' ], 'varre' ] }, { ate: .33, nome: 'SEGUNDA VIA', sub: 'Mais um poder cancelado', faz: [ 'carimba', 'varre', [ 'sequencia', 'x-xx' ], 'fila' ] }, { nome: 'CANCELAMENTO GERAL', sub: 'O último carimbo é o maior', pausa: 0, faz: [ 'fila', 'carimba', [ 'sequencia', 'xx-x' ], 'varre' ] } ];
	constructor( I, pos ) { super( I, 'geral', pos, { roupa: 'geral', escala: 1.55, golpes: [ 'pesado', 'gancho' ], fica: 4.2, forca: 1.25 } ); this.ordem = [ 0, 1, 2, 3, 4 ].sort( () => R() - .5 ); this.mundo.emBatidas( 5, () => this.entra() ); }
	entra() { if ( ! this.vivo ) return; const M = this.mundo; this.jaCancelou = true; cancela( this, M, this.ordem[ this.fase % 5 ], 9999 ); M.treme( .7 ); }
	pulsa( n ) { const J = this.mundo.jogador; if ( n % 8 === 0 && J.vivo && this.fase >= 0 && this.jaCancelou && ! J.tem( 'cancelado' ) ) this.mundo.efeito( J, 'cancelado', 9999, { poder: this.ordem[ this.fase % 5 ] } ); }
	marca( p ) { const M = this.mundo; for ( let i = 0; i < 16; i ++ ) { const a = i / 16 * 6.28; M.fx.faisca( p.x + Math.cos( a ), p.y + .1, p.z + Math.sin( a ), Math.cos( a ) * 3, 1.5, Math.sin( a ) * 3, .5, RUBRO, .06, 1, 6, 1 ); } M.som( 'carimbo', { pos: p } ); }
	/** três carimbadas em cima de você, no ritmo x-x-x */
	carimba( b ) { const J = this.mundo.jogador; this.ataca( b, 'pesado', { mult: 1.2, pesado: true, area: { raio: 2.2, em: J.pos }, segue: [ 2, 2 ].map( d => ( { nome: 'pesado', d, mult: 1.2, pesado: true, area: { raio: 2.2, em: J.pos } } ) ), depois: () => this.marca( this.pos ) } ); return 6; }
	varre( b ) { this.ataca( b, 'moinho', { mult: 1.1, area: { raio: 3.6, altura: .9 } } ); return 4; }
	/** especial: uma fila de carimbos atravessa a praça na sua direção, um por batida */
	fila( b ) { const M = this.mundo, J = M.jogador, r = this.rumoPara( J.pos ), n = 5 + this.fase; this.ataca( b, 'grito', { solta: () => {}, resto: n - 2 } ); this.texto( 'CARIMBO EM FILA' ); for ( let i = 0; i < n; i ++ ) { const D = 2 + i * 1.9, p = V( this.pos.x + Math.sin( r ) * D, this.pos.y, this.pos.z + Math.cos( r ) * D ); p.y = M.cidade.chao( p.x, p.z, p.y + 1.5 ); this.chao( b + i, p, 1.7, { mult: 1, fim: () => this.marca( p ) } ); } return n; }
	fecha() { super.fecha(); this.mundo.jogador?.efeitos.delete( 'cancelado' ); this.mundo.hud?.efeitos(); }

}

// ───────────── BENNET (missão 20) e BENNET PRIME (missão 30): corpos do elenco com a mesma porta dos bonecos

const MAPA = { andar: 'correr', zumbi: 'correr', fala: 'parado', danca: 'parado', jab: 'leve1', direto: 'leve2', gancho: 'leve3', tapa: 'leve1', chute: 'leve4', moinho: 'pancada', arremessa: 'poder', aponta: 'poder' }, SEGUE = /^(parado|fala|andar|zumbi|danca|guarda|correr|disparar|noar|defesa)$/;
class Ator {

	constructor( mundo, pers, { fator = 1, cor = [ 1, .1, .05 ] } = {} ) { Object.assign( this, { m: mundo, pers, fator, cor, roupa: '', pos: V(), rumo: 0, visivel: true, clarao: 0, aviso: 0, corAviso: cor, fim: 0, falha: 0, olho: 1, carga: 1, tom: 1, semSombra: 0, vento: 0, contas: 0, selo: 0, atual: { c: { nome: 'parado' }, volta: true, bate: null } } ); this.poeFator( fator ); mundo.cena.add( pers.grupo ); pers.ambiente( mundo.cidade.ambiente ); pers.modo = 'parado'; pers.luta.toca( 'parado', { mistura: 0 } ); }
	poeFator( f ) { this.fator = f; this.escala = this.pers.escala * f / 1.1; this.altura = this.pers.altura * f; this.pers.cresce( f ); }
	toca( nome, { mistura = .10, vel = 1, ini = null, bate = null } = {} ) { const L = this.pers.luta, n = MAPA[ nome ] ?? nome, volta = SEGUE.test( nome ); if ( volta && bate === null && this.atual.c.nome === nome ) { L.atual.vel = vel; return; } L.toca( L.tem( n ) ? n : 'guarda', { mistura, vel: nome === 'andar' ? vel * .45 : vel, ini, bate } ); this.atual = { c: { nome }, volta, bate }; }
	get acabou() { return this.pers.luta.acabou; }
	adia( n ) { for ( const c of this.pers.luta.camadas ) if ( ! c.feito ) { c.bate += n; c.ini += n; } }
	passo( dt, bat ) { const P = this.pers, g = P.grupo; g.visible = this.visivel && this.fim < .97; P.cresce( this.fator * ( 1 - this.fim * .9 ) ); P.luta.passo( dt, bat ); g.position.copy( this.pos ); g.rotation.y = this.rumo - P.luta.giroMov; if ( g.visible ) P.rosto( dt, this.m.camera ); }
	osso( n, s = v ) { const o = this.pers.osso[ n ]; if ( ! o || ! this.pers.grupo.visible ) return s.set( this.pos.x, this.pos.y + this.altura * .6, this.pos.z ); return o.getWorldPosition( s ); }
	some() { this.pers.grupo.removeFromParent(); }

}
/** ataques que BENNET e BENNET PRIME dividem: os cinco golpes dele, contra você */
class Monstro extends Chefe {

	constructor( I, id, pos, T, ator ) { super( I, id, pos, T, { bon: ator } ); this.ator = ator; }
	batida( n ) { super.batida( n ); if ( this.brasa ) U.brasa.value = this.brasa; }
	quadro( dt, bat ) { super.quadro( dt, bat ); if ( this.brasa ) U.brasa.value = this.brasa * ( 1 + ritmo.golpe * .5 + this.bon.aviso * 1.2 ); if ( R() < dt * 14 ) { this.osso( um( [ 'spine_03', 'upperarm_l', 'upperarm_r', 'head' ] ), v ); this.mundo.fx.faisca( v.x + ( R() - .5 ) * .5, v.y, v.z + ( R() - .5 ) * .5, 0, .8 + R(), 0, .7, [ 1.4, .22, .03 ], .05, 0, - 1, 1 ); } }
	foco( b ) { this.texto( 'SOCO 100 FOCO' ); this.ataca( b, 'pesado', { mult: 1.5, pesado: true, certo: true, empurra: 7 } ); return 3; }
	chute( b ) { this.texto( 'CHUTE DEMOLIDOR' ); this.ataca( b, 'chute', { mult: 1.3, pesado: true, certo: true, empurra: 15 } ); return 3; }
	cabecada( b ) { this.texto( 'CABEÇADA DO MONSTRO' ); const r = 2.6 * this.bon.fator + 1; this.ataca( b, 'pisa', { mult: 1.3, pesado: true, area: { raio: r } } ); this.chao( b + 1, () => this.pos.clone(), r * 1.6, { mult: .7, altura: .4 } ); return 4; }
	/** garras puxam você para perto e roubam vida. Esquiva ou defesa na batida corta o puxão */
	cobranca( b ) { const M = this.mundo, J = M.jogador; this.texto( 'COBRANÇA' ); this.ataca( b, 'chama', { mult: .7, area: { raio: 1.1, em: J.pos }, cor: [ 1.5, .3, .04 ], depois: ( q, a ) => { if ( q !== 'levou' || a !== J ) return; const D = this.distancia( J ); v.copy( this.pos ).sub( J.pos ).setY( 0 ).normalize().multiplyScalar( Math.min( 22, D * 6 ) ); J.empurrao.set( v.x, 0, v.z ); this.cura( this.vidaMax * .015 ); M.hud?.numero( this, 'ROUBOU VIDA', 'texto' ); } } ); return 4; }
	/** apaga as luzes: só os olhos e as rachaduras dele ficam acesos */
	caiu( b, n = 8 ) { const M = this.mundo; this.texto( 'LIVE CAIU' ); this.ataca( b, 'grito', { tom: - 6, solta: () => { this.apagao( true ); const f = this.fase; M.emBatidas( n, () => { if ( f === this.fase && ! this.F.escuro ) this.apagao( false ); } ); }, resto: 1 } ); return 2; }
	apagao( sim ) { const M = this.mundo; if ( !! this.breu === sim ) return; this.breu = sim; const t = M.poderes?.r?.kit?.tela ?? M.poderes?.kit?.tela; if ( t?.apaga ) t.apaga( sim ? .93 : 0, new THREE.Color( 1, .35, .25 ) ); else if ( M.imagem?.escuro ) M.imagem.escuro.value = sim ? .8 : 0; this.dano *= sim ? 1.5 : 1 / 1.5; M.som( sim ? 'desce' : 'sobe', { volume: .9 } ); }
	descarta() { super.descarta(); U.brasa.value = 1; this.ator.some(); }

}
class Bennet extends Monstro {

	FASES = [ { ate: .7, faz: [ 'foco', [ 'sequencia', 'x-x' ], 'cabecada' ] }, { ate: .35, nome: 'CEM POR CENTO FOCO', sub: 'O sol está baixando', faz: [ 'chute', 'cobranca', [ 'sequencia', 'x-xx' ], 'caiu', 'foco', 'cabecada' ] } , { nome: 'PÔR DO SOL', sub: 'Aguente mais um pouco', pausa: 0, faz: [ 'foco', 'chute', [ 'sequencia', 'xx-x' ], 'cobranca', 'cabecada' ] } ];
	constructor( I, pos ) { super( I, 'bennet', pos, { golpes: [ 'direto', 'gancho', 'chute' ], fica: 3.8, forca: 1.2, escala: 1.6 }, new Ator( I.mundo, I.guardados.bennet, { fator: .92 } ) ); this.brasa = 1.4; this.raio = .7; }
	leva( d, o ) { const t = super.leva( d, o ); if ( this.vivo && this.fase === 2 && this.vida <= this.vidaMax * .12 ) this.foge(); return t; }
	/** ele não cai: some no pôr do sol, para voltar na missão 30 */
	foge() { if ( this.fugiu ) return; this.fugiu = true; const M = this.mundo; this.desiste(); this.apagao( false ); this.vivo = false; this.muda( 'banido' ); this.bon.toca( 'pulo' ); this.noAr = true; this.vel.y = 13; M.fala( 'Isso ainda não acabou.', 'BENNET' ); M.hud?.grande( 'ELE FUGIU', 'BENNET some no pôr do sol', 2.6, 'tinta' ); M.fx.onda( this.pos, 5, this.cor, 1.6 ); M.treme( 1 ); M.hud?.soltou( this ); M.banido( this, M.jogador ); this.fecha(); M.hud?.chefe( null ); }

}
/** cópia do personagem escolhido: corpo dele em vermelho de tela, com linhas correndo */
function vesteEspelho( pers, luz ) { const m = new THREE.MeshStandardNodeMaterial( { roughness: .5 } ), b = dot( normalView, positionViewDirection ).abs().oneMinus().pow( 2 ), l = step( .5, fract( positionWorld.y.mul( 34 ).sub( time.mul( 2 ) ) ) ); m.colorNode = vec3( .05, .008, .010 ); m.emissiveNode = vec3( 1.4, .06, .03 ).mul( b.mul( 1.3 ).add( l.mul( .07 ) ).add( .02 ) ).mul( luz ); for ( const o of Object.values( pers.malha ) ) o.material = /olho/.test( o.name ) ? Object.assign( new THREE.MeshBasicNodeMaterial(), { colorNode: vec3( 1.6, .5, .1 ).mul( luz ) } ) : m; }
class Prime extends Monstro {

	FASES = [
		{ ate: .75, nome: 'O ESPELHO', bpm: 130, faz: [ [ 'sequencia', 'xxxx' ], 'eco', [ 'sequencia', 'x-xxx' ], 'foco' ] },
		{ ate: .5, nome: 'O CHAT', sub: 'Defender na batida manda todas de volta', bpm: 145, faz: [ [ 'chat', 'xxxx' ], 'cabecada', [ 'chat', 'x-xxx-xx' ], [ 'sequencia', 'xx-x' ], 'cobranca' ] },
		{ ate: .25, nome: 'O APAGÃO', sub: 'Só os olhos dele ficam acesos', bpm: 150, escuro: true, faz: [ 'foco', [ 'sequencia', 'x-xx' ], 'cabecada', 'chute', [ 'chat', 'x-x-' ] ] },
		{ nome: 'PRIME', sub: 'Doze metros de ódio', bpm: 160, vira: 8, faz: [ 'pisada', 'punhos', [ 'chat', 'xx-xxx-x' ], 'pisada', 'cobranca' ] }
	];
	constructor( I, pos ) {

		const M = I.mundo, B = new Ator( M, I.guardados.prime ), E = I.guardados.espelho ? new Ator( M, I.guardados.espelho, { fator: 1.12 } ) : null; super( I, 'prime', pos, { golpes: [ 'jab', 'direto', 'gancho', 'chute' ], fica: 3.4, forca: 1.15, escala: 1.6 }, E ?? B ); this.grande = B; this.espelho = E; this.brasa = 2.2; this.eco0 = [];
		if ( E ) { B.pos.copy( this.pos ); B.rumo = this.rumo; B.toca( 'defesa' ); this.fundo = M.ponto( 11, V() ); } this.bpm0 = 128; M.mudaBpm( 130 ); M.emBatidas( 1, () => M.hud?.grande( 'O ESPELHO', 'Ele copia quem você escolheu', 2.4, 'ruim' ) );

	}
	viu( nome, d ) { if ( nome === 'golpe' ) { this.eco0.push( { leve1: 'jab', leve2: 'direto', leve3: 'gancho', leve4: 'chute' }[ 'leve' + d.n ] ?? 'pesado' ); if ( this.eco0.length > 4 ) this.eco0.shift(); } }
	/** repete os seus quatro últimos golpes */
	eco( b ) { const L = this.eco0.length > 1 ? [ ...this.eco0 ] : [ 'jab', 'direto', 'gancho', 'chute' ]; this.texto( 'IGUAL A VOCÊ' ); return this.sequencia( b, 'x'.repeat( L.length ), L, { mult: .85 } ); }
	/** mensagens de hate viram tiros, no desenho pedido. Uma defesa na batida devolve todas as que estão no ar */
	chat( b, d ) { const M = this.mundo, f = this.fase; this.ataca( b, 'grito', { tom: 4, solta: () => {}, resto: 1 } ); [ ...d ].forEach( ( c, i ) => { if ( c === 'x' ) M.emBatidas( Math.max( .01, b + i - M.bat ), () => { if ( ! this.vivo || f !== this.fase || this.tonto > M.bat || ! M.jogador.vivo ) return; this.I.trecos.atira( this, M.jogador, { fig: recado(), sai: b + i, chega: b + i + 1, de: this.boca(), dano: this.dano * .55, volta: BASE.pesado * 1.2, lado: ( i % 2 ? 1 : - 1 ) * .8, alto: 1.2, tam: 1.1, aoDefender: () => this.I.trecos.devolveTudo( this ) } ); } ); } ); return d.length + 1; }
	pisada( b ) { this.texto( 'PISADA' ); const M = this.mundo, J = M.jogador; this.ataca( b, 'pisa', { mult: 1.4, pesado: true, area: { raio: 5 } } ); this.chao( b + 1, () => J.pos.clone(), 2.4, { mult: 1 } ); this.chao( b + 2, () => J.pos.clone(), 2.4, { mult: 1 } ); return 5; }
	punhos( b ) { const J = this.mundo.jogador; this.ataca( b, 'pesado', { mult: 1.4, pesado: true, area: { raio: 3, em: J.pos }, segue: [ { nome: 'pancada', d: 2, mult: 1.6, pesado: true, area: { raio: 3.6, em: J.pos } } ] } ); return 5; }
	entra( F ) {

		const M = this.mundo; if ( this.fase === 1 ) { if ( this.espelho ) { this.osso( 'pelvis', w ); M.fx.pixels( this.pos, 1.9, RUBRO, 90 ); this.espelho.visivel = false; this.espelho.passo( 0, M.bat ); this.bon = this.grande; this.pos.copy( this.grande.pos ); this.altura = this.bon.altura; this.raio = .75; } this.bon.toca( 'grito' ); M.fala( 'Cada mensagem dessas me fez crescer.', 'BENNET PRIME' ); }
		if ( F.escuro ) { this.apagao( true ); this.brasa = 4; } else this.apagao( false ); if ( this.fase === 3 ) { this.brasa = 3; this.cresceAte = M.bat + 7; this.f0 = this.bon.fator; this.T = { ...this.T, fica: 6, golpes: [ 'pesado' ] }; }

	}
	quadro( dt, bat ) {

		super.quadro( dt, bat ); const M = this.mundo; if ( this.espelho && this.bon !== this.grande ) { const g = this.grande; g.pos.copy( this.fundo ); g.pos.y = M.cidade.chao( g.pos.x, g.pos.z, this.pos.y + 1.5 ); g.rumo = Math.atan2( M.jogador.pos.x - g.pos.x, M.jogador.pos.z - g.pos.z ); g.passo( dt, bat ); }
		if ( this.fase === 3 && this.cresceAte ) { const k = lim( 1 - ( this.cresceAte - bat ) / 7, 0, 1 ), s = k * k * ( 3 - 2 * k ), alvo = 12 / this.bon.pers.altura; this.bon.poeFator( this.f0 + ( alvo - this.f0 ) * s ); this.altura = this.bon.altura; this.raio = .75 + 1.6 * s; if ( k >= 1 ) this.cresceAte = null; M.treme( dt * 1.4 ); }

	}
	cai( ...a ) { const M = this.mundo; if ( ! this.disse ) { this.disse = true; M.fala( 'Fui eu que te criei.', 'B3NNY' ); } super.cai( ...a ); }
	descarta() { super.descarta(); this.grande.some(); this.espelho?.some(); }

}

// ───────────── a porta

const QUEM = { print: Print, flood: Flood, multiconta: Multi, geral: Geral, bennet: Bennet, prime: Prime };
/** baixa roupa ou personagem antes da luta */
export async function preparaChefe( I, id ) {

	I.guardados ??= {}; if ( [ 'print', 'flood', 'multiconta', 'geral' ].includes( id ) ) { await I.corpos.prepara( id ); return; }
	if ( ! I.guardados[ id ] ) I.guardados[ id ] = await traz( 'bennet', { leve: CELULAR } ); if ( id === 'prime' && ! I.guardados.espelho ) { const E = await traz( I.mundo.jogador.pers.nome, { leve: true } ); vesteEspelho( E, uniform( I.mundo.cidade.luz ?? 4 ) ); I.guardados.espelho = E; }

}
export function fazChefe( I, id, pos ) { const M = I.mundo, h = I.entra( new QUEM[ id ]( I, pos ) ); M.fx.marca( 0, { x: pos.x, y: h.pos.y + .05, z: pos.z }, [ 0, 1, 0 ], .2, 4, .9, corDoNivel( h.nivel ), .15 ); M.fx.pixels( h.pos, h.altura, h.cor, 70 ); M.hud?.grande( h.nome, h.ficha.titulo, 2.4, 'ruim' ); M.emBatidas( 6, () => { if ( h.vivo ) M.hud?.legenda( h.ficha.dica ); } ); return h; }
