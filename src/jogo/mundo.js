// O mundo da luta: guarda todo mundo, faz a conta do dano, manda no tempo e liga som, câmera, efeitos e HUD.
import * as THREE from 'three/webgpu';
import { ritmo } from '../elenco/ritmo.js';
import { CAMADA } from '../elenco/comum.js';
import { ELENCO } from '../elenco/dados.js';
import { danoGolpe, recebe, EFEITOS, NOTAS } from './contas.js';
import { Bando } from './hater.js';
import { golpes } from './golpes.js';
import { volta, lim } from './lutador.js';

const v = new THREE.Vector3(), w = new THREE.Vector3(), E = new THREE.Euler(), Q = new THREE.Quaternion(), M4 = new THREE.Matrix4(), S = new THREE.Vector3();

export class Mundo {

	constructor( { renderer, cidade, camera, camera3, musica, sons, fx, imagem, multidao, entrada } ) {

		Object.assign( this, { renderer, cidade, camera, camera3, musica, sons, fx, imagem, multidao, entrada } ); this.cena = cidade.cena; this.tela = imagem; this.ritmo = ritmo; this.lutadores = []; this.tiros = []; this.jogador = null; this.parceiros = []; this.t = 0; this.bat = 0; this.calor = 0; this.nota = 0; this.fila = []; this.gelo = 0; this.lentoAte = - 1; this.fator = 1; this.lentoTodos = false; this.paradoAte = - 1; this.exceto = null; this.briga = { n: 0, x: 0, z: 0, perto: 99 }; this.qualidade = 1; this.valor = { dor: 0, pulso: 0, borra: 0, riscos: 0 }; this.banidos = 0; this.numeroGolpes = 0; this.bando = new Bando( this ); this.hud = null; this.cds = new Map();
		const eu = this; this.tempo = { congela( q ) { eu.gelo = Math.max( eu.gelo, q / 60 ); }, lento( f, b, todos = false ) { eu.fator = f; eu.lentoAte = eu.bat + b; eu.lentoTodos = todos; eu.musica.abafa( b ); if ( b >= .75 ) eu.adia( Math.max( 1, Math.round( b ) ) ); }, para( b, exceto ) { eu.paradoAte = eu.bat + b; eu.exceto = exceto ? new Set( [].concat( exceto ) ) : null; eu.adia( Math.ceil( b ) ); } };
		ritmo.ouvintes.add( this.ouvinte = n => this.batida( n ) ); this.teclas();

	}
	get spb() { return 60 / ritmo.bpm; }
	adia( n ) { for ( const h of this.bando.L ) h.adia( n ); for ( const t of this.tiros ) if ( t.de?.lado === 'hater' && t.chega ) { t.chega += n; t.saiu += n; } }
	parado( l ) { return this.paradoAte > this.bat && ! this.exceto?.has( l ) || l.tem( 'travado' ); }

	// ───────────── quem está perto

	alvos( quem, c, raio ) { const L = []; for ( const l of this.lutadores ) if ( l.vivo && l.lado !== quem.lado && l.atacavel !== false ) { const d = Math.hypot( l.pos.x - c.x, l.pos.z - c.z ) - l.raio; if ( d <= raio && Math.abs( l.pos.y - c.y ) < 3 ) { l._d = d; L.push( l ); } } return L.sort( ( a, b ) => a._d - b._d ); }
	/** o melhor alvo para onde o jogador aponta: direção do botão, depois a frente dele */
	melhorAlvo( j, raio ) { let m = null, n = 1e9; const d = j.dir, r = d.n > .25 ? Math.atan2( d.x, d.z ) : j.rumo, k = d.n > .25 ? 1.9 : .8; for ( const l of this.lutadores ) { if ( ! l.vivo || l.lado === j.lado || l.atacavel === false || l.sumido ) continue; const D = j.distancia( l ); if ( D > raio ) continue; const a = Math.abs( volta( j.rumoPara( l.pos ) - r ) ), q = D * .8 + a * k + ( l === j.alvo ? - .5 : 0 ) + ( l.copiaDe ? .3 : 0 ); if ( q < n ) { n = q; m = l; } } return m; }
	/** golpe inimigo que vai chegar perto da batida b (até `folga` batidas) */
	ameaca( j, b, folga ) { let m = null, n = folga; for ( const h of this.bando.L ) { const a = h.atk; if ( ! h.vivo || ! a?.avisou || a.bateu || h.T.tiro && ! a.perto || h.distancia( j ) > ( a.area ?? 2.5 ) + 1.2 ) continue; const d = Math.abs( a.bate - b ); if ( d <= n ) { n = d; m = a; } } for ( const t of this.tiros ) if ( t.chega && t.de.lado !== j.lado ) { const d = Math.abs( t.chega - b ); if ( d <= n ) { n = d; m = { bate: t.chega }; } } return m; }

	// ───────────── dano

	dano( de, em, base, { tipo = 'leve', empurra, nota = 'bom', fraco = false } = {} ) {

		if ( ! em?.vivo || em.tem( 'invencivel' ) ) return 0; let d; const viewer = de && de.lado !== 'hater';
		if ( viewer ) { d = danoGolpe( base, de.status, { arma: de.arma, ritmo: nota ?? 'fora', nota: this.nota, fraco } ) * de.mult * ( this.bonus?.( de, em, tipo, nota ) ?? 1 ); }
		else d = base; if ( de?.tem?.( 'mogado' ) ) d *= EFEITOS.mogado.causa; if ( em.tem( 'raiva' ) ) d *= EFEITOS.raiva.recebe; if ( em.lado !== 'hater' ) d *= recebe( em.status );
		if ( de && em.tem( 'medo' ) && Math.abs( volta( em.rumoPara( de.pos ) - em.rumo ) ) > 1.6 ) d *= EFEITOS.medo.costas;
		d = Math.max( 1, Math.round( d ) ); const tirou = em.leva( d, { tipo, empurra, de, nota } ) ?? d; if ( viewer && tirou > 0 ) { this.hud?.numero( em, Math.round( tirou ), tipo === 'leve' ? nota : 'forte' ); if ( em.lado === 'hater' ) em.marcado = this.bat + 8; } return tirou;

	}
	efeito( em, nome, batidas, dados = {} ) { if ( ! em?.vivo ) return; const b = batidas ?? EFEITOS[ nome ]?.batidas ?? 4; if ( em.chefe && [ 'travado', 'medo' ].includes( nome ) ) { nome = 'lento'; } em.efeitos.set( nome, { ate: this.bat + b, dura: b, ...dados } ); if ( em === this.jogador ) this.hud?.efeitos(); if ( nome === 'travado' && em.adia ) em.adia( Math.ceil( b ) ); }
	cura( em, q ) { if ( ! em?.vivo ) return; em.cura( q ); if ( em === this.jogador ) this.hud?.vida(); this.hud?.numero( em, '+' + Math.round( q ), 'cura' ); em.osso( 'spine_02', w ); for ( let i = 0; i < 10; i ++ ) this.fx.faisca( w.x + ( Math.random() - .5 ) * .7, w.y + ( Math.random() - .7 ) * .8, w.z + ( Math.random() - .5 ) * .7, 0, 1 + Math.random(), 0, .7, [ .3, 1.3, .4 ], .05, 1, - 1, 1 ); }
	hype( em, q ) { if ( em !== this.jogador ) { em.hype = lim( ( em.hype ?? 0 ) + q, 0, 100 ); return; } const antes = em.hype; em.hype = lim( em.hype + q, 0, 100 ); if ( antes < 100 && em.hype >= 100 ) { this.som( 'hype', { volume: .9 } ); this.hud?.hypeCheio(); } this.hud?.hype(); }
	esquenta( q ) { this.calor = lim( this.calor + q, 0, 100 ); let n = 0; for ( let i = 0; i < NOTAS.length; i ++ ) if ( this.calor >= NOTAS[ i ].calor - ( i <= this.nota ? 5 : 0 ) ) n = i; if ( n !== this.nota ) { const subiu = n > this.nota; this.nota = n; this.musica.poeNivel( n ); this.hud?.nota( n, subiu ); this.som( subiu ? 'sobe' : 'desce', { volume: subiu ? .7 : .4 } ); this.melhorNota = Math.max( this.melhorNota ?? 0, n ); } }

	// ───────────── corte, tremida, som, recado

	corte( c ) { this.camera3.corte( c, this.bat ); }
	treme( f ) { this.camera3.treme( f ); }
	dor( f ) { this.valor.dor = Math.max( this.valor.dor, f ); }
	pulso( f ) { this.valor.pulso = Math.max( this.valor.pulso, f ); }
	som( nome, { pos, tom = 0, volume = 1, bat = null, sala } = {} ) { let lado = 0; if ( pos ) { const c = this.camera3, a = Math.atan2( pos.x - this.camera.position.x, pos.z - this.camera.position.z ), d = Math.hypot( pos.x - this.camera.position.x, pos.z - this.camera.position.z ); lado = - Math.sin( volta( a - c.giro ) ) * .6 * Math.min( 1, d / 6 ); volume *= Math.min( 1, 8 / Math.max( 6, d ) ); } this.sons.toca( nome, { tom, volume, bat, lado, sala: sala ?? ( nome === 'pancada' || nome === 'pesado' ) } ); }
	emBatidas( n, fn ) { const e = { b: this.bat + n, fn }; this.fila.push( e ); return () => { e.fn = null; }; }
	fala( t, quem ) { this.hud?.legenda( t, quem ); }
	anima( q, nome, bate ) { q.luta?.toca( golpes.tem( q.pers, nome ) ? nome : 'poder', { ini: this.bat, bate, mistura: .08 } ); }
	corDe( q, i ) { return q.tinta?.[ i ] ?? q.cor ?? [ 1, 1, 1 ]; }
	recargaDe( q, i ) { return Math.round( ( ELENCO[ q.pers?.nome ]?.poderes[ i ]?.[ 1 ] ?? 8 ) ); }
	poderBloqueado( q, i ) { return i === 5 ? q.hype < 100 : q.efeitos.get( 'cancelado' )?.poder === i; }

	// ───────────── tiros: teclas e textões que voam uma batida e podem voltar

	teclas() {

		const c = document.createElement( 'canvas' ); c.width = c.height = 128; const x = c.getContext( '2d' ); x.fillStyle = '#e9e4d8'; x.fillRect( 0, 0, 128, 128 ); x.strokeStyle = '#a59c8a'; x.lineWidth = 10; x.strokeRect( 5, 5, 118, 118 ); x.fillStyle = '#1a1a1e'; x.font = '900 84px "Archivo Variable", Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText( 'F', 64, 70 ); const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace;
		const g = new THREE.BoxGeometry( .24, .24, .13 ), m = new THREE.MeshStandardNodeMaterial( { map: t, roughness: .55 } ); m.emissive = new THREE.Color( 1, .25, .12 ); m.emissiveIntensity = .5; const o = this.malhaTiros = new THREE.InstancedMesh( g, m, 48 ); o.count = 0; o.frustumCulled = false; o.castShadow = true; o.layers.set( CAMADA ); this.cena.add( o );

	}
	tiro( de, A ) {

		de.osso( 'hand_r', v ); const texto = A.textao, n = texto ? 1 : 3; for ( let i = 0; i < n; i ++ ) this.tiros.push( { de, em: this.jogador, a: v.clone(), pos: v.clone(), saiu: A.bate, chega: A.bate + 1, i, lado: ( i - ( n - 1 ) / 2 ) * .5, giro: Math.random() * 6, dano: de.dano / n * ( texto ? 1.2 : 1.1 ), grande: texto } ); this.som( 'tecla', { pos: de.pos } ); this.som( 'aviso', { pos: de.pos, bat: A.bate, tom: 4, volume: .5 } );

	}
	voa( dt ) {

		const T = this.tiros; let k = 0; for ( let i = T.length - 1; i >= 0; i -- ) {

			const t = T[ i ]; if ( ! t.chega ) continue; const u = ( this.bat - t.saiu ) / ( t.chega - t.saiu ), em = t.em; if ( u < .7 || ! t.mira ) { ( t.mira ??= new THREE.Vector3() ).copy( em.pos ); t.mira.y += em.altura * .62; } w.copy( t.mira ); const s = lim( u, 0, 1.2 ); t.pos.lerpVectors( t.a, w, s ); const dx = w.x - t.a.x, dz = w.z - t.a.z, L = Math.hypot( dx, dz ) || 1; t.pos.x += dz / L * t.lado * Math.sin( Math.PI * Math.min( 1, s ) ) * 2; t.pos.z -= dx / L * t.lado * Math.sin( Math.PI * Math.min( 1, s ) ) * 2; t.pos.y += Math.sin( Math.PI * Math.min( 1, s ) ) * .5; t.giro += dt * 14;
			if ( k < 48 ) { E.set( t.giro, t.giro * .7, 0 ); M4.compose( t.pos, Q.setFromEuler( E ), S.setScalar( t.grande ? 2.4 : 1 ) ); this.malhaTiros.setMatrixAt( k ++, M4 ); } if ( Math.random() < dt * 40 ) this.fx.faisca( t.pos.x, t.pos.y, t.pos.z, 0, .3, 0, .25, t.de.lado === 'hater' ? [ 1.4, .3, .15 ] : [ .4, .9, 1.5 ], .07, 1, 1, 1 );
			if ( ( this.bat - t.chega ) * this.spb < .07 ) continue; T.splice( i, 1 ); if ( em === this.jogador ) { if ( Math.hypot( em.pos.x - t.mira.x, em.pos.z - t.mira.z ) > 1.2 ) continue; const q = this.resTiro === t.chega ? this.resQ : em.recebe( t.de, t.dano, t.chega, { empurra: 1.6, tiro: true } ); if ( q === 'defendeu' ) { this.resTiro = t.chega; this.resQ = q; if ( t.de.vivo ) T.push( { ...t, de: em, em: t.de, a: t.pos.clone(), pos: t.pos.clone(), mira: null, saiu: this.bat, chega: Math.floor( this.bat ) + 1 + ( this.ritmo.fase > .6 ? 1 : 0 ), volta: true } ); } }
			else if ( em.vivo ) { v.copy( em.pos ).sub( t.a ).setY( 0 ).normalize().multiplyScalar( 5 ); v.y = 3; this.dano( t.de, em, 24, { tipo: 'pesado', empurra: v.clone(), nota: 'perfeito' } ); em.osso( 'spine_03', v ); this.fx.impacto( v, [ .4, .9, 1.5 ], 1.2 ); this.som( 'soco', { pos: em.pos } ); }

		}
		this.malhaTiros.count = k; this.malhaTiros.visible = k > 0; if ( k ) this.malhaTiros.instanceMatrix.needsUpdate = true;

	}

	// ───────────── tempo

	batida( n ) {

		if ( this.pausado ) return; this.bando.batida( n ); this.roteiro?.batida?.( n ); this.hud?.batida( n );
		for ( const l of this.lutadores ) { if ( ! l.vivo ) continue; for ( const [ k, e ] of l.efeitos ) { if ( e.ate <= this.bat ) { l.efeitos.delete( k ); if ( l === this.jogador ) this.hud?.efeitos(); continue; } const p = e.porBatida ?? EFEITOS[ k ]?.porBatida; if ( p ) { const d = Math.max( 1, Math.round( l.vidaMax * p * ( l.chefe ? .15 : 1 ) ) ); l.vida = Math.max( l === this.jogador ? 1 : 0, l.vida - d ); this.hud?.numero( l, d, 'efeito' ); if ( l === this.jogador ) this.hud?.vida(); else if ( l.vida <= 0 ) l.cai?.( null, 'leve', this.jogador ); } } }
		const j = this.jogador; if ( j && this.bat - Math.max( j.ultimoAcerto, 0 ) > 3 ) this.esquenta( - 1.2 );

	}

	/** um passo do jogo inteiro. dt em segundos de verdade */
	passo( dt ) {

		this.musica.acerta(); ritmo.atualiza( 0 ); this.bat = ritmo.n + ritmo.fase; this.t += dt; const cong = this.gelo > 0; if ( cong ) this.gelo -= dt; const lento = this.bat < this.lentoAte ? this.fator : 1, para = this.bat < this.paradoAte;
		for ( let i = 0; i < this.fila.length; i ++ ) { const e = this.fila[ i ]; if ( this.bat >= e.b ) { this.fila.splice( i --, 1 ); e.fn?.(); } }
		const b = this.briga; b.n = 0; b.x = b.z = 0; b.perto = 99; const J = this.jogador; for ( const h of this.bando.L ) if ( h.vivo && ! h.copiaDe && ! h.sumido ) { const d = h.distancia( J ); if ( d < 11 ) { b.n ++; b.x += h.pos.x; b.z += h.pos.z; b.perto = Math.min( b.perto, d ); } } if ( b.n ) { b.x /= b.n; b.z /= b.n; }
		for ( let i = 0; i < this.lutadores.length; i ++ ) { const l = this.lutadores[ i ]; const d = cong || para && ! this.exceto?.has( l ) ? 0 : dt * ( lento < 1 && ( this.lentoTodos || l !== J ) ? lento : 1 ) * l.tempo; l.passo( d, this.bat ); }
		this.separa(); this.voa( cong ? 0 : dt * lento ); this.poderes?.atualiza( cong ? 0 : dt ); this.bando.varre(); this.multidao.atualiza(); this.aneis(); this.fx.atualiza( dt * ( lento < 1 ? Math.max( .4, lento ) : 1 ) );
		// empurrões da imagem
		const V = this.valor, I = this.imagem, k = r => 1 - Math.exp( - r * dt ); V.dor *= Math.exp( - 3.2 * dt ); V.pulso *= Math.exp( - 5 * dt ); const esq = J?.estado === 'esquiva' ? 1 : 0, le = lento < 1 && ! this.lentoTodos ? 1 : 0; V.borra += ( Math.max( esq * .55, V.pulso * 1.1, le * .4, J?.corrida > 1.1 ? .22 : 0 ) - V.borra ) * k( 14 ); V.riscos += ( Math.max( esq * .35, V.pulso * .6, J?.corrida > 1.1 ? .22 : 0 ) - V.riscos ) * k( 12 ); V.frio = ( V.frio ?? 0 ) + ( le - ( V.frio ?? 0 ) ) * k( 10 );
		I.dor.value = Math.max( V.dor, J && J.vida < J.vidaMax * .25 && J.vivo ? .28 + .14 * ritmo.golpe : 0 ); I.borra.value = V.borra * this.borrao; I.riscos.value = V.riscos * this.borrao; if ( ! this.telaPresa ) { I.clarao.value = V.pulso * .16; I.pb.value = V.frio * .45; } I.frio.value = V.frio * .8; I.batida.value = ritmo.golpe * ( .3 + this.nota * .18 ); if ( J ) { w.copy( J.pos ); w.y += J.altura * .55; w.project( this.camera ); I.centro.value.set( lim( w.x * .5 + .5, .1, .9 ), lim( .5 - w.y * .5, .1, .9 ) ); }

	}
	borrao = 1;
	/** ninguém fica dentro de ninguém */
	separa() { const L = this.lutadores; for ( let i = 0; i < L.length; i ++ ) for ( let j = i + 1; j < L.length; j ++ ) { const a = L[ i ], b = L[ j ]; if ( ! a.vivo || ! b.vivo || a.noAr || b.noAr || a.estado === 'esquiva' || b.estado === 'esquiva' ) continue; const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, m = a.raio + b.raio, d2 = dx * dx + dz * dz; if ( d2 < m * m && d2 > 1e-6 ) { const d = Math.sqrt( d2 ), k = ( m - d ) / d * .5, pa = a === this.jogador ? .3 : a.chefe ? .05 : 1, pb = b === this.jogador ? .3 : b.chefe ? .05 : 1, s = pa + pb; a.pos.x -= dx * k * 2 * pa / s; a.pos.z -= dz * k * 2 * pa / s; b.pos.x += dx * k * 2 * pb / s; b.pos.z += dz * k * 2 * pb / s; } } }

	/** anel de luz nos pés, anel da Pancada, mira e o aviso de quem vai bater */
	aneis() {

		const J = this.jogador, F = this.fx, g = ritmo.golpe, n = [ 0, 1, 0 ]; if ( ! J ) return; const y = J.solo + .035, luta = this.briga.n ? 1 : .35, c = J.cor; if ( J.vivo && ! this.semAnel ) { const k = 1 - ritmo.fase; F.fixa( 0, 3, J.pos.x, y, J.pos.z, n, .62, [ c[ 0 ] * ( .35 + g * .9 ) * luta, c[ 1 ] * ( .35 + g * .9 ) * luta, c[ 2 ] * ( .35 + g * .9 ) * luta ], .09, .3 ); F.fixa( 1, 3, J.pos.x, y + .005, J.pos.z, n, .62 + k * .75, [ .9 * luta * ( 1 - k ), .9 * luta * ( 1 - k ), .9 * luta * ( 1 - k ) ], .035, .3 ); } else { F.tira( 0 ); F.tira( 1 ); }
		const A = J.anel; if ( A?.alvo?.vivo ) { A.alvo.osso( 'spine_03', w ); const k = Math.max( 0, A.bate - this.bat ), q = Math.abs( A.bate - this.bat ) * this.spb < .12 ? 2.4 : 1; F.fixa( 2, 3, w.x, w.y, w.z, null, .46 + k * 1.5, [ 1.5 * q, 1.25 * q, .2 * q ], .10, .3 ); F.fixa( 3, 3, w.x, w.y, w.z, null, .46, [ 1.2, 1.2, 1.2 ], .06, .3 ); } else { F.tira( 2 ); F.tira( 3 ); }
		const m = J.trava?.vivo ? J.trava : null; if ( m ) { m.osso( 'spine_02', w ); F.fixa( 4, 3, m.pos.x, m.solo + .04, m.pos.z, n, .75 + g * .08, [ 1.4, .2, .12 ], .12, .3 ); } else F.tira( 4 );
		let i = 5; for ( const h of this.bando.L ) { const a = h.atk; if ( i > 11 ) break; if ( ! h.vivo || ! a?.avisou || a.bateu ) continue; const k = Math.max( 0, a.bate - this.bat ); F.fixa( i ++, 3, h.pos.x, h.solo + .045, h.pos.z, n, .5 + k * 1.3, [ 1.5, .22, .10 ], .08, .3 ); } for ( ; i <= 11; i ++ ) F.tira( i );

	}

	banido( h, de ) { if ( ! h.copiaDe ) { this.banidos ++; this.esquenta( 2.5 ); this.roteiro?.banido?.( h, de ); this.hud?.banido?.( h ); } }
	descarta() { ritmo.ouvintes.delete( this.ouvinte ); }

}
