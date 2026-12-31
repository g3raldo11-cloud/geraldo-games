// Um ato é um poder em cena: uma lista de coisas com hora marcada em batidas, mais os atalhos de quem está lutando.
import * as THREE from 'three/webgpu';
import { batida, clima, tintas, lim, F, CIMA, volta, sorte } from './comum.js';

const v = new THREE.Vector3(), w = new THREE.Vector3(), BREU = new THREE.Color( '#141018' ), QUENTE = [ new THREE.Color( '#ff9a3a' ), new THREE.Color( '#ff4a1a' ), new THREE.Color( '#fff0c0' ) ];
export const NOTA = n => typeof n === 'number' ? lim( Math.round( n ), 0, 2 ) : /perf/i.test( n ?? '' ) ? 2 : /bom|boa/i.test( n ?? '' ) ? 1 : 0;

export class Ato {

	constructor( P, quem, i, nota, def ) {

		Object.assign( this, { P, k: P.kit, mundo: P.mundo, quem, i, def, nota: NOTA( nota ), notaCrua: nota, vivo: true, fila: [], faixas: [], fins: [], ocupa: def.ocupa ?? 1, dura: 1, solto: false, d: {} } );
		this.perf = this.nota === 2; this.f = [ 1, 1.14, 1.36 ][ this.nota ]; this.t0 = Math.round( batida.b ); this.T = P.tintas( quem ); this.rec = P.recursos( quem ); this.origem = quem.pos.clone();

	}

	// ───────────── o tempo

	/** Em que batida do poder estamos (0 = a batida em que ele começou) */
	get b() { return batida.b - this.t0; }
	/** Quantas batidas faltam para o próximo tempo forte, contando do começo do poder */
	forte( folga = .6 ) { return batida.forte( folga ) - this.t0; }
	em( t, fn ) { this.fila.push( { t, fn } ); this.dura = Math.max( this.dura, t + .01 ); return this; }
	/** De uma batida até outra, a cada quadro: fn( k de 0 a 1, dt, db ). A última chamada é sempre com k = 1 */
	de( t, z, fn, curva = 'reta' ) { this.faixas.push( { t, z, fn, c: F[ curva ] ?? F.reta } ); this.dura = Math.max( this.dura, z ); return this; }
	cada( t, n, passo, fn ) { for ( let j = 0; j < n; j ++ ) this.em( t + j * passo, () => fn( j ) ); return this; }
	fim( fn ) { this.fins.push( fn ); return this; }
	ate( t ) { this.dura = Math.max( this.dura, t ); return this; }

	passo( dt, db ) {

		const b = this.b; if ( ! this.vivo ) return false;
		if ( this.fila.length ) { const ja = this.fila.filter( x => x.t <= b + 1e-4 ); if ( ja.length ) { this.fila = this.fila.filter( x => x.t > b + 1e-4 ); ja.sort( ( a, z ) => a.t - z.t ); for ( const x of ja ) if ( this.vivo ) x.fn(); } }
		for ( let i = 0; i < this.faixas.length; i ++ ) { const x = this.faixas[ i ]; if ( b < x.t ) continue; const k = lim( ( b - x.t ) / Math.max( x.z - x.t, .001 ) ); if ( k >= 1 ) { this.faixas.splice( i --, 1 ); } x.fn( x.c( k ), dt, db ); if ( ! this.vivo ) return false; }
		if ( b >= this.dura && ! this.fila.length && ! this.faixas.length ) this.acaba(); return this.vivo;

	}
	acaba() { if ( ! this.vivo ) return; this.vivo = false; for ( const f of this.fins ) f(); this.fins.length = 0; }
	/** O jogador soltou o botão (poderes de segurar) */
	solta() { if ( ! this.solto ) { this.solto = true; this.aoSoltar?.(); } }

	// ───────────── o corpo

	/** Sequência de poses: [ [ batida, pose, curva ], … ] */
	pose( seq, op ) { this.k.corpo.toca( this.quem.pers, seq, this.t0, op ); return this; }
	cara( c, t = 0, z = 1 ) { const p = this.quem.pers; if ( ! p ) return this; this.em( t, () => { p.cara = c; } ); this.em( z, () => { if ( p.cara === c ) p.cara = null; } ); this.fim( () => { if ( p.cara === c ) p.cara = null; } ); return this; }
	osso( n, saida = new THREE.Vector3(), quem = this.quem ) { return osso( quem, n, saida ); }

	// ───────────── o espaço

	get rumo() { return this.quem.rumo ?? 0; }
	get dir() { return new THREE.Vector3( Math.sin( this.rumo ), 0, Math.cos( this.rumo ) ); }
	/** Ponto na frente dele: d metros, lado (direita dele é negativa) e altura */
	frente( d, lado = 0, alto = 0, de = this.quem.pos ) { const s = Math.sin( this.rumo ), c = Math.cos( this.rumo ); return new THREE.Vector3( de.x + s * d + c * lado, de.y + alto, de.z + c * d - s * lado ); }
	piso( x, z, y = this.quem.pos.y + .6 ) { return this.k.altura( x, z, y ); }
	vira( ang, quem = this.quem ) { quem.rumo = ang; if ( quem.pers && ! quem.manda ) quem.pers.giro = ang; }
	encara( p, quem = this.quem ) { this.vira( Math.atan2( p.x - quem.pos.x, p.z - quem.pos.z ), quem ); }
	poe( quem, p, bate = true ) { if ( bate ) { v.copy( p ); this.mundo.cidade?.empurra?.( v, quem.raio ?? .35, quem.altura ?? 1.7 ); quem.pos.set( v.x, p.y, v.z ); } else quem.pos.copy( p ); if ( quem.vel ) quem.vel.y = 0; quem.grupo?.position.copy( quem.pos ); }
	/** Desliza o corpo até um ponto entre duas batidas */
	leva( t, z, ate, curva = 'sai', quem = this.quem ) { let a = null, b = null; return this.de( t, z, k => { a ??= quem.pos.clone(); b ??= typeof ate === 'function' ? ate() : ate; w.lerpVectors( a, b, k ); if ( Math.abs( a.y - b.y ) < .4 ) w.y = this.k.altura( w.x, w.z, w.y + .6 ); this.poe( quem, w ); }, curva ); }

	// ───────────── os outros

	/** Haters perto de um ponto, do mais perto para o mais longe */
	alvos( centro = this.quem.pos, raio = 5 ) { return ( this.mundo.alvos( this.quem, centro, raio ) ?? [] ).filter( x => x.vivo !== false ); }
	/** O melhor alvo na frente: perto e dentro da mira */
	mira( raio = 7, abre = 1.2 ) { let m = null, n = 1e9; const l = this.alvos( this.quem.pos, raio ); for ( const x of l ) { const d = Math.hypot( x.pos.x - this.quem.pos.x, x.pos.z - this.quem.pos.z ), a = Math.abs( volta( Math.atan2( x.pos.x - this.quem.pos.x, x.pos.z - this.quem.pos.z ) - this.rumo ) ), p = d * ( 1 + a * 1.4 ) + ( a > abre ? 6 : 0 ); if ( p < n ) { n = p; m = x; } } return m ?? l[ 0 ] ?? null; }
	peito( q, saida = new THREE.Vector3() ) { return osso( q, 'spine_03', saida ); }

	/**
	 * Um acerto inteiro: dano na conta do jogo, congelada curta, tremor, luz, carimbo com a forma do personagem e faíscas.
	 * base segue a régua do jogo: leve 20, pesado 45, Pancada no Ritmo 68.
	 */
	acerta( em, base, { tipo = 'poder', empurra = null, forca = 1, ponto = null, forma = this.rec.forma ?? 'estrela', cor = this.T, congela = 3, treme = .35, luz = 1, tam = .62, faisca = 26, som = 'acerto_poder', tom = 1, carimbo = true, dir = null, mestra = true, vem } = {} ) {

		const p = ponto ?? this.peito( em ), f = forca * this.f, k = this.k; const d = this.mundo.dano( this.quem, em, base, { tipo, empurra, nota: this.notaCrua } );
		if ( congela ) this.mundo.tempo?.congela?.( Math.round( congela * ( this.perf ? 1.35 : 1 ) ) ); if ( treme ) this.mundo.treme?.( treme * f ); if ( som ) this.mundo.som?.( som, { pos: p, tom, volume: Math.min( 1, .6 + .3 * f ) } );
		if ( carimbo ) k.estouros.estoura( { pos: p, tam: tam * f, forma, cor, dura: this.perf ? .95 : .72, vem } ); if ( faisca ) k.faiscas( p, cor[ 0 ], { n: faisca * f, cor2: cor[ 1 ], dir: dir ?? undefined, abre: dir ? .55 : 1, vel: [ 2, 8 * f ] } );
		if ( luz ) k.luzes.acende( { pos: p, cor: cor[ 1 ], forca: luz * f, dura: .55, mestra } ); if ( this.perf && carimbo ) k.chao.marca( 'onda', { pos: em.pos, raio: 1.5 * f, dura: .8, cor, forma, forca: .8 } ); k.corpo.baque( em.pers, .7 ); return d;

	}
	/** Dano em todo mundo num raio, cada um jogado para fora */
	area( pos, raio, base, { forca = 4, sobe = 3, ...op } = {} ) { const l = this.alvos( pos, raio ); for ( const x of l ) this.acerta( x, base, { luz: 0, treme: 0, congela: 2, tam: .5, som: null, faisca: 12, empurra: this.longe( x, pos, forca, sobe ), ...op } ); return l; }
	/** Explosão inteira: luz, fogo, fumaça, pedaços e chão queimado. t = 1 é uma bomba de mão */
	explode( pos, t = 1, { cor = QUENTE, forma = this.rec.forma, pedaco = 'asfalto', som = 'explosao', chao = true, onda = true, fumo = 1, carimbo = .9 } = {} ) {

		const { k } = this, y = this.piso( pos.x, pos.z, pos.y + .3 ), g = t * this.f, p = new THREE.Vector3( pos.x, Math.max( pos.y, y + .25 ), pos.z ), solo = new THREE.Vector3( pos.x, y, pos.z ), perto = chao && p.y - y < 1.6 * t; k.luzes.acende( { pos: p.clone().setY( p.y + .4 ), cor: cor[ 0 ], forca: 1.7 * g, dura: .85, mestra: true, alcance: 14 + 10 * t } ); if ( carimbo ) k.estouros.estoura( { pos: p, tam: carimbo * g, forma, cor, dura: .8 } );
		k.fogo( p, cor[ 0 ], cor[ 1 ], { n: 26 * t, raio: .30 * t, vel: [ .8 * t, 3.6 * t ], tam: [ .18 * t, .55 * t ], vida: [ .25, .7 ] } ); if ( fumo ) k.fumaca( p, { n: 15 * t * fumo, raio: .35 * t, vel: [ .5, 2.2 * t ], tam: [ .4 * t, 1.1 * t ], vida: [ .9, 2 ] } ); k.faiscas( p, cor[ 0 ], { n: 44 * t, cor2: cor[ 1 ], vel: [ 3, 9 * Math.sqrt( t ) ], raio: .2 * t } );
		if ( perto ) { k.poeira( solo, { n: 34 * t, raio: .4 * t, vel: [ 2, 5 * Math.sqrt( t ) ], tam: [ .3, .8 * t ], forma: 2, radial: .94 } ); k.cacos.solta( pedaco, { n: 14 * t, pos: solo, raio: .4 * t, vel: [ 2, 6 * Math.sqrt( t ) ], tam: [ .03, .11 * Math.sqrt( t ) ], vida: [ 1.2, 2.2 ] } ); k.chao.marca( 'queimado', { pos: solo, raio: 1.2 * t, dura: 7, entra: .08, sai: 2, forca: .8, cor } ); if ( onda ) k.chao.marca( 'onda', { pos: solo, raio: 2.6 * g, dura: .9, cor, forma } ); }
		this.mundo.treme?.( .55 * g ); if ( som ) this.som( som, { pos: p, tom: 1.2 - .2 * t } ); this.mundo.cidade?.quebra?.( pos, 1.5 * t, t );

	}
	/** Palavra em 3D de frente para a câmera. jeito: pula, cai, sobe */
	palavra( txt, pos, { tam = .3, cor = this.T[ 0 ], cor2 = BREU, luz = .1, dura = 1.4, jeito = 'pula', some = .25 } = {} ) {

		const c = this.mundo.camera, r = c ? Math.atan2( c.position.x - pos.x, c.position.z - pos.z ) : 0, J = { pula: ( o, i, n, t ) => { o.scale.multiplyScalar( Math.max( .01, F.passa( lim( t * 4.5 - i * .14 ) ) ) ); o.position.y = o.v.casa.y + Math.sin( t * 6 + i * .7 ) * .03 * tam + t * .10; }, cai: ( o, i, n, t ) => { const q = lim( t * 4 - i * .10 ), b = 1 - F.entra( q ); o.position.y = o.v.casa.y + b * 2.4 + ( q >= 1 ? Math.abs( Math.sin( ( t * 4 - i * .1 - 1 ) * 4 ) ) * Math.exp( - ( t * 4 - i * .1 - 1 ) * 2.4 ) * .4 * tam : 0 ); o.rotation.z = b * ( i % 2 ? .6 : - .6 ); }, sobe: ( o, i, n, t ) => { o.scale.multiplyScalar( Math.max( .01, F.sai( lim( t * 5 - i * .1 ) ) ) ); o.position.y = o.v.casa.y + F.sai( lim( t / dura ) ) * .5; } };
		this.ate( Math.max( 0, this.b ) + dura ); return this.k.letras.escreve( txt, { pos, rumo: r, tam, cor, cor2, luz, dura, some, passo: J[ jeito ] } );

	}
	/** Ponta da arma que está na mão direita: L metros acima do punho, no eixo do cabo */
	arma( L = .6, saida = new THREE.Vector3() ) { const g = this.quem.pers?.osso?.hand_r?.children.find( o => ! o.isBone ); if ( ! g ) return this.osso( 'hand_r', saida ); g.updateWorldMatrix( true, false ); return saida.set( 0, L, 0 ).applyMatrix4( g.matrixWorld ); }
	/** Rastro largo entre dois pontos da arma enquanto ela passa */
	lamina( t, z, L0, L1, cor = this.T[ 0 ], op = {} ) { const f = this.k.fitas.nova( { cor, vida: .24, forca: 1, ...op } ), A = new THREE.Vector3(), B = new THREE.Vector3(); return this.de( t, z, () => this.k.fitas.ponto( f, this.arma( L1, A ), this.arma( L0, B ) ) ); }
	/** De t até z, golpe não derruba nem interrompe: só tira vida, multiplicada por fator */
	firme( t, z, fator = 1, fn ) { const f = d => { if ( d.em !== this.quem || this.b < t || this.b > z || d.base <= 0 ) return; const q = this.quem; q.vida = Math.max( 1, q.vida - d.base * fator ); this.mundo.hud?.vida?.(); fn?.( d ); return false; }; this.P.filtros.add( f ); return this.fim( () => this.P.filtros.delete( f ) ); }
	/** O jogador vira o corpo com o direcional enquanto o poder anda sozinho */
	guia( dt, k = 3 ) { const d = this.quem.dir; if ( d?.n > .25 ) this.vira( this.rumo + volta( Math.atan2( d.x, d.z ) - this.rumo ) * Math.min( 1, k * dt ) ); return this.dir; }
	/** Empurrão para longe de um ponto, com altura */
	longe( em, de = this.quem.pos, forca = 5, sobe = 1.5 ) { const e = new THREE.Vector3( em.pos.x - de.x, 0, em.pos.z - de.z ); if ( e.lengthSq() < 1e-4 ) e.copy( this.dir ); return e.normalize().multiplyScalar( forca ).setY( sobe ); }
	/** Rastro de luz atrás de quem saiu voando */
	rastro( em, n = 1.2, cor = this.T[ 1 ], larg = .10 ) { const f = this.k.fitas.nova( { cor, vida: .28, forca: .8 } ), t = Math.max( 0, this.b ); return this.de( t, t + n, () => this.k.fitas.risco( f, this.peito( em, w ), larg, this.mundo.camera ) ); }
	/** Estrelinhas girando em cima da cabeça de quem ficou tonto */
	tonteia( em, n = 1, l = 3 ) { const o = this.P.tontura(), t0 = this.b, h = new THREE.Vector3(); this.ate( t0 + n + .2 ); this.k.objeto( o, ( g, dt, db ) => { const b = this.b - t0; osso( em, 'head', h ); g.position.set( h.x, h.y + ( em.pers ? .24 : .34 ), h.z ); g.rotation.set( .22 * Math.sin( b * 3 ), g.rotation.y + db * 3.4, .16 ); g.scale.setScalar( Math.max( .001, F.passa( lim( b * 5 ) ) * lim( ( n + .2 - b ) * 5 ) ) ); return b >= n + .2 || ! this.vivo; } ); void l; return this; }
	efeito( em, nome, n, dados ) { this.mundo.efeito?.( em, nome, n, dados ); }

	// ───────────── câmera, som e fala

	/**
	 * Corte de câmera curto. jeito: lado, frente, baixo, costas, alto. Fica sempre fora do corpo dele.
	 * foco: o ponto que interessa; dist: distância
	 */
	corte( jeito, { foco = null, dist = 4, batidas = 1, alto, vira: g = 0, sobe = 0 } = {} ) {

		const alvo = foco ?? this.frente( .5, 0, ( this.quem.altura ?? 1.8 ) * .6 ), r = this.rumo + g, L = { lado: [ r + Math.PI / 2 - .35, .95 ], outro: [ r - Math.PI / 2 + .35, .95 ], frente: [ r + .45, 1.15 ], baixo: [ r + .75, .28 ], costas: [ r + Math.PI - .5, 1.9 ], alto: [ r + 2.4, 5 ] }[ jeito ] ?? [ r, 1.2 ];
		const pos = new THREE.Vector3( alvo.x + Math.sin( L[ 0 ] ) * dist, this.piso( alvo.x, alvo.z, alvo.y + .5 ) + ( alto ?? L[ 1 ] ), alvo.z + Math.cos( L[ 0 ] ) * dist ), d = v.copy( pos ).sub( alvo ), l = d.length(), bate = this.mundo.cidade?.raio?.( alvo, d.normalize(), l ); if ( bate ) pos.copy( alvo ).addScaledVector( d, Math.max( .8, bate.dist - .25 ) );
		this.mundo.corte?.( { pos, olha: alvo.clone().setY( alvo.y + sobe ), batidas: Math.min( batidas, 4 ) } ); return this;

	}
	som( nome, o ) { this.mundo.som?.( nome, o ?? { pos: this.quem.pos } ); return this; }
	fala( t ) { this.mundo.fala?.( t ); return this; }

}

/** Lugar de um osso no mundo, tenha o lutador esqueleto ou não */
export function osso( q, n, saida = new THREE.Vector3() ) {

	if ( typeof q.osso === 'function' ) { const r = q.osso( n, saida ); if ( r ) return saida; } const o = q.pers?.osso?.[ n ]; if ( o ) return o.getWorldPosition( saida );
	return saida.set( q.pos.x, q.pos.y + ( q.altura ?? 1.7 ) * ( /head|neck/.test( n ) ? .92 : /spine/.test( n ) ? .70 : /pelvis/.test( n ) ? .52 : .3 ), q.pos.z );

}
void CIMA; void sorte;
