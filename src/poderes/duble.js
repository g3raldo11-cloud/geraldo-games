// O palco da demonstração: um mundo de mentira com o mesmo formato do combinado e haters infláveis que apanham,
// balançam e voltam. Usado pela página de teste e pela tela de personagens. Nunca entra no jogo.
import * as THREE from 'three/webgpu';
import { uv, vec3, float, texture, mix, smoothstep, positionLocal, normalView, positionViewDirection, dot, abs, mx_noise_float, normalLocal, transformNormalToView } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAMADA, ritmo, batida, clima, doObjeto, lim, suave, sorte, F, VOLTA, volta } from './comum.js';
import { Poderes } from './poderes.js';

const ALT = 1.74, CORES = [ [ '#6d5a8c', '#40325c' ], [ '#5a7d86', '#2f4a55' ], [ '#8c5a5a', '#5a2f34' ], [ '#7d7a55', '#4b4930' ], [ '#5f6f9a', '#343f66' ], [ '#86608a', '#4d3352' ] ], v = new THREE.Vector3(), w = new THREE.Vector3(), eixo = new THREE.Vector3();

let forma = null; const peles = [];
function geoBobo() {

	if ( forma ) return forma; const P = [ [ .02, 0 ], [ .20, .015 ], [ .315, .08 ], [ .37, .24 ], [ .355, .52 ], [ .305, .82 ], [ .245, 1.05 ], [ .200, 1.17 ], [ .215, 1.27 ], [ .245, 1.40 ], [ .225, 1.55 ], [ .150, 1.67 ], [ .02, ALT ] ].map( p => new THREE.Vector2( ...p ) );
	const corpo = new THREE.LatheGeometry( new THREE.SplineCurve( P ).getPoints( 60 ).map( p => ( p.x = Math.max( p.x, .001 ), p ) ), 56 ).rotateY( Math.PI ), braco = s => { const g = new THREE.LatheGeometry( new THREE.SplineCurve( [ [ .001, - .24 ], [ .075, - .22 ], [ .105, - .13 ], [ .085, - .03 ], [ .060, .05 ], [ .065, .18 ], [ .001, .24 ] ].map( p => new THREE.Vector2( ...p ) ) ).getPoints( 22 ).map( p => ( p.x = Math.max( p.x, .001 ), p ) ), 20 ); g.rotateZ( s * .55 ).translate( s * .37, .93, .03 ); const U = g.attributes.uv; for ( let i = 0; i < U.count; i ++ ) U.setXY( i, .02 + U.getX( i ) * .05, .30 + U.getY( i ) * .05 ); return g; };
	return forma = mergeGeometries( [ corpo, braco( 1 ), braco( - 1 ) ] );

}
/** Rosto de conta sem foto, com cara de bravo e o comentário no peito */
function pele( i ) {

	if ( peles[ i ] ) return peles[ i ]; const [ a, b ] = CORES[ i % CORES.length ], c = document.createElement( 'canvas' ); c.width = c.height = 1024; const x = c.getContext( '2d' ), g = x.createLinearGradient( 0, 0, 0, 1024 ); g.addColorStop( 0, a ); g.addColorStop( .62, a ); g.addColorStop( 1, b ); x.fillStyle = g; x.fillRect( 0, 0, 1024, 1024 );
	x.fillStyle = b; x.fillRect( 0, 860, 1024, 164 ); x.fillStyle = 'rgba(255,255,255,.75)'; for ( let k = 0; k < 16; k ++ ) x.fillRect( k * 64, 852, 32, 8 );
	const Y = y => 1024 - y / 1024 * 0 - y; x.save(); x.translate( 512, 1024 - 1024 * .785 ); x.lineCap = x.lineJoin = 'round'; // rosto na altura da cabeça
	x.fillStyle = '#f3efe6'; for ( const s of [ - 1, 1 ] ) { x.beginPath(); x.ellipse( s * 62, 0, 40, 31, 0, 0, 7 ); x.fill(); } x.fillStyle = '#17131c'; for ( const s of [ - 1, 1 ] ) { x.beginPath(); x.ellipse( s * 50, 6, 15, 17, 0, 0, 7 ); x.fill(); } x.strokeStyle = '#17131c'; x.lineWidth = 22; x.beginPath(); x.moveTo( - 118, - 44 ); x.lineTo( - 28, - 20 ); x.moveTo( 118, - 44 ); x.lineTo( 28, - 20 ); x.stroke();
	x.fillStyle = '#17131c'; x.beginPath(); x.moveTo( - 58, 62 ); x.quadraticCurveTo( 0, 36, 58, 62 ); x.quadraticCurveTo( 48, 96, 0, 94 ); x.quadraticCurveTo( - 48, 96, - 58, 62 ); x.fill(); x.fillStyle = '#f3efe6'; x.fillRect( - 32, 52, 64, 11 ); x.restore();
	x.save(); x.translate( 512, 1024 - 1024 * .50 ); x.fillStyle = '#f3efe6'; x.beginPath(); x.roundRect( - 118, - 74, 236, 132, 26 ); x.fill(); x.beginPath(); x.moveTo( - 50, 50 ); x.lineTo( - 70, 104 ); x.lineTo( 4, 52 ); x.fill(); x.fillStyle = '#d3203a'; x.scale( 1, - 1 ); const m = new Path2D( 'M-44-4h18v46h-18zM-20 0C-4-10 2-26 2-44 18-52 26-32 17-10H40C53-10 53 7 45 10 53 16 49 27 42 28 47 37 39 45 31 45H-9L-20 40Z' ); x.translate( 0, 6 ); x.fill( m ); x.restore();
	x.globalAlpha = .22; x.fillStyle = '#000'; x.fillRect( 0, 0, 5, 1024 ); x.fillRect( 1019, 0, 5, 1024 ); x.globalAlpha = 1; const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; void Y; return peles[ i ] = t;

}
const mats = [];
function matBobo( i ) {

	if ( mats[ i ] ) return mats[ i ]; const m = new THREE.MeshPhysicalNodeMaterial( { clearcoat: .35, clearcoatRoughness: .22 } ), t = texture( pele( i ), uv() ).rgb, dor = doObjeto( 'dor', 0 ), raiva = doObjeto( 'raiva', 0 ), frio = doObjeto( 'frio', 0 ), n = mx_noise_float( positionLocal.mul( vec3( 9, 3, 9 ) ) );
	m.colorNode = mix( mix( t, t.mul( vec3( 1.7, .42, .34 ) ), raiva.mul( .75 ) ), vec3( t.dot( vec3( .33 ) ) ).mul( vec3( .75, .85, 1.1 ) ), frio.mul( .8 ) ); m.roughnessNode = n.mul( .10 ).add( .36 );
	const p = positionLocal, h = q => mx_noise_float( q.mul( vec3( 16, 5, 16 ) ) ).mul( .0045 ).mul( smoothstep( .35, 0, abs( q.y.sub( 1.17 ) ) ).add( smoothstep( .3, 0, q.y ) ).add( .25 ) ), e = .004, a = h( p ), gr = vec3( h( p.add( vec3( e, 0, 0 ) ) ).sub( a ), h( p.add( vec3( 0, e, 0 ) ) ).sub( a ), h( p.add( vec3( 0, 0, e ) ) ).sub( a ) ).div( e ); m.normalNode = transformNormalToView( normalLocal.sub( gr.sub( normalLocal.mul( dot( gr, normalLocal ) ) ) ).normalize() );
	const fr = abs( dot( normalView, positionViewDirection ) ).oneMinus(); m.emissiveNode = vec3( 1, .92, .85 ).mul( clima.tinta ).mul( dor ).mul( fr.pow( 1.8 ).mul( .55 ).add( .05 ) ).add( vec3( 1, .06, .02 ).mul( clima.tinta ).mul( raiva ).mul( fr.pow( 2 ) ).mul( .5 ) ); return mats[ i ] = m;

}

/** Um hater inflável: pesado embaixo, sempre volta */
export class Bobo {

	constructor( palco, i ) {

		this.palco = palco; this.id = 'bobo' + i; this.lado = 'hater'; this.pers = null; this.raio = .36; this.altura = ALT; this.vivo = true; this.vida = this.vidaMax = 100; this.status = [ 5, 5, 5, 5, 5, 5 ]; this.hype = 0; this.efeitos = new Map(); this.rumo = 0;
		const g = this.grupo = new THREE.Group(), m = this.malha = new THREE.Mesh( geoBobo(), matBobo( i % CORES.length ) ); m.v = { dor: 0, raiva: 0, frio: 0 }; m.layers.set( CAMADA ); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add( m ); this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.casa = new THREE.Vector3(); this.i = i;
		this.a = new THREE.Vector2(); this.va = new THREE.Vector2(); this.amassa = 0; this.vAm = 0; this.sumiu = 0; this.fora = false; this.zera( 0, 0, 0 );

	}
	zera( x, z, rumo ) { this.casa.set( x, 0, z ); this.pos.set( x, 0, z ); this.vel.set( 0, 0, 0 ); this.a.set( 0, 0 ); this.va.set( 0, 0 ); this.rumo = this.rumo0 = rumo; this.vida = 100; this.vivo = true; this.efeitos.clear(); this.sumiu = 0; this.malha.visible = true; this.malha.scale.setScalar( 1 ); this.golpeia = null; this.escalaF = this.quer = 1; this.trocou = false; this.lado = 'hater'; }
	osso( n, saida = new THREE.Vector3() ) { const h = /head/.test( n ) ? 1.42 : /neck/.test( n ) ? 1.20 : /spine/.test( n ) ? 1.02 : /pelvis/.test( n ) ? .62 : /hand|arm/.test( n ) ? .92 : .1, s = /_l$/.test( n ) ? .34 : /_r$/.test( n ) ? - .34 : 0; this.malha.updateWorldMatrix( true, false ); return saida.set( s, h, /spine|head/.test( n ) ? .10 : 0 ).applyMatrix4( this.malha.matrixWorld ); }
	tem( n ) { const e = this.efeitos.get( n ); return e && e.ate > batida.b ? e : null; }
	bate( forca, dir ) { if ( dir ) { this.vel.x += dir.x; this.vel.z += dir.z; this.vel.y += dir.y; const c = Math.cos( this.rumo ), s = Math.sin( this.rumo ); this.va.x += ( dir.x * s + dir.z * c ) * 2.4; this.va.y += ( dir.x * c - dir.z * s ) * 2.4; } else { this.va.x -= 3.2 * forca; this.va.y += sorte( - 2, 2 ) * forca; } this.vAm -= 5 * Math.min( forca, 1.6 ); this.malha.v.dor = 1; }
	/** Ele vai para cima de alguém: cabeçada que acerta daqui a n batidas */
	ataca( em, n = 1, base = 20 ) { this.golpeia = { em, t0: batida.b, t: batida.b + n, base, foi: false }; }

	atualiza( dt, parado ) {

		const M = this.malha, b = batida.b; M.v.dor = Math.max( 0, M.v.dor - dt * 9 ); M.v.raiva = suave( M.v.raiva, this.tem( 'raiva' ) ? 1 : 0, 8, dt ); M.v.frio = suave( M.v.frio, this.tem( 'travado' ) || this.tem( 'cancelado' ) ? 1 : 0, 10, dt ); if ( this.sumiu ) { this.sumiu -= dt; if ( this.sumiu <= 0 ) { const c = this.casa; this.zera( c.x, c.z, this.rumo0 ); this.amassa = - .9; } else return; }
		if ( parado || this.tem( 'travado' ) ) { this.poe(); return; } dt *= this.tem( 'lento' ) ? this.tem( 'lento' ).dados?.fator ?? .5 : 1;
		const raiva = this.tem( 'raiva' ), medo = this.tem( 'medo' ), isca = raiva?.dados?.alvo; if ( isca && ! this.fora ) { const p = isca.pos ?? isca; v.set( p.x - this.pos.x, 0, p.z - this.pos.z ); const l = v.length(); this.rumo += volta( Math.atan2( v.x, v.z ) - this.rumo ) * Math.min( 1, dt * 8 ); if ( l > .75 ) { v.multiplyScalar( Math.min( 2.6, l * 3 ) * dt / l ); this.pos.add( v ); } if ( ritmo.fase < .1 && this.pulo !== ritmo.n ) { this.pulo = ritmo.n; this.va.x += 5; } }
		if ( medo && ! this.fora ) { const j = this.palco.mundo.jogador.pos; v.set( this.pos.x - j.x, 0, this.pos.z - j.z ).normalize(); this.rumo += volta( Math.atan2( v.x, v.z ) - this.rumo ) * Math.min( 1, dt * 7 ); if ( Math.hypot( this.pos.x - this.casa.x, this.pos.z - this.casa.z ) < .9 ) this.pos.addScaledVector( v, dt * 1.5 ); this.a.y += Math.sin( b * 40 ) * .02; }
		if ( ! this.fora ) { this.pos.addScaledVector( this.vel, dt ); this.vel.y -= 13 * dt; const piso = this.palco.piso( this.pos.x, this.pos.z ); if ( this.pos.y < piso ) { this.pos.y = piso; if ( this.vel.y < - 2 ) { this.vAm -= Math.min( 6, - this.vel.y ); this.vel.y *= - .32; } else this.vel.y = 0; const f = Math.exp( - 3.4 * dt ); this.vel.x *= f; this.vel.z *= f; } }
		// pêndulo com o peso embaixo + amassado de borracha
		if ( this.tem( 'arrastado' ) ) { this.a.y = - 1.32; this.a.x = 0; this.va.set( 0, 0 ); } const k = this.tem( 'mogado' ) ? 26 : 46; for ( const e of [ 'x', 'y' ] ) { const p = Math.sin( this.a[ e ] ) * k + ( e === 'x' && this.tem( 'mogado' ) ? 8 : 0 ); this.va[ e ] += - p * dt; this.va[ e ] *= Math.exp( - 1.9 * dt ); this.a[ e ] = lim( this.a[ e ] + this.va[ e ] * dt, - 1.45, 1.45 ); if ( Math.abs( this.a[ e ] ) >= 1.45 ) this.va[ e ] *= - .35; }
		this.vAm += ( - this.amassa * 260 - this.vAm * 14 ) * dt; this.amassa = lim( this.amassa + this.vAm * dt, - .55, .4 );
		const G = this.golpeia; let inc = 0; if ( G ) { const q = ( b - G.t0 ) / ( G.t - G.t0 ); this.rumo += volta( Math.atan2( G.em.pos.x - this.pos.x, G.em.pos.z - this.pos.z ) - this.rumo ) * Math.min( 1, dt * 10 ); inc = q < .75 ? - .42 * F.dois( q / .75 ) : q < 1 ? - .42 + 1.15 * F.entra( ( q - .75 ) / .25 ) : .73 * ( 1 - lim( ( q - 1 ) * 1.6 ) ); if ( q >= 1 && ! G.foi ) { G.foi = true; if ( ! G.falha ) this.palco.mundo.dano( this, G.em, G.base, { tipo: 'pesado', nota: null } ); } if ( q > 1.8 ) this.golpeia = null; } this.inc = inc; this.poe();

	}
	poe() { const mog = this.tem( 'mogado' ); this.escalaF += ( ( mog?.dados?.escala ?? 1 ) * ( this.quer ?? 1 ) - this.escalaF ) * .16; const g = this.grupo, M = this.malha; g.position.copy( this.pos ); const c = Math.cos( this.rumo ), s = Math.sin( this.rumo ), x = this.a.x + ( this.inc ?? 0 ), y = this.a.y, l = Math.hypot( x, y ); g.rotation.set( 0, 0, 0 ); g.quaternion.setFromAxisAngle( CIMA, this.rumo ); if ( l > 1e-4 ) { eixo.set( x / l, 0, - y / l ); M.quaternion.setFromAxisAngle( eixo, l ); } else M.quaternion.identity(); const k = this.escalaF ?? 1; M.scale.set( ( 1 - this.amassa * .45 ) * k, ( 1 + this.amassa ) * k, ( 1 - this.amassa * .45 ) * k ); M.position.y = Math.sin( Math.min( l, 1.2 ) ) * .20; void c; void s; }
	/** Vira pixel, como todo hater. Volta a encher dali a pouco */
	cai() { if ( this.sumiu ) return; const p = this.osso( 'spine_03', w ), K = this.palco.poderes.kit, cor = new THREE.Color( CORES[ this.i % CORES.length ][ 0 ] ); this.vivo = false; this.malha.visible = false; this.sumiu = 2.2; for ( const y of [ - .7, - .3, .1, .45 ] ) K.pixels( v.set( p.x, p.y + y, p.z ), cor, { n: 45, raio: .28, vel: [ .6, 3.4 ], tam: [ .025, .06 ], vida: [ .6, 1.3 ], peso: 5 } ); K.cacos.solta( 'pixel', { n: 26, pos: p, vel: [ 1.5, 4.5 ], tam: [ .02, .05 ], vida: [ 1, 2 ], cor: [ cor, new THREE.Color( CORES[ this.i % CORES.length ][ 1 ] ), new THREE.Color( '#f3efe6' ) ], raio: .3 } ); }

}
const CIMA = new THREE.Vector3( 0, 1, 0 );

/** Comentário maldoso voando: o tiro dos haters à distância */
function balao() { const g = new THREE.PlaneGeometry( .52, .36 ), c = document.createElement( 'canvas' ); c.width = 256; c.height = 180; const x = c.getContext( '2d' ); x.fillStyle = '#d3203a'; x.beginPath(); x.roundRect( 6, 6, 244, 128, 26 ); x.fill(); x.beginPath(); x.moveTo( 60, 128 ); x.lineTo( 44, 176 ); x.lineTo( 120, 130 ); x.fill(); x.fillStyle = '#fff'; x.font = '900 92px "Archivo Variable", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText( '#@!', 128, 74 ); const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshBasicNodeMaterial( { transparent: true, side: THREE.DoubleSide, alphaTest: .4 } ), k = texture( t, uv() ); m.colorNode = k.rgb.mul( clima.tinta ); m.opacityNode = k.a; return [ g, m ]; }

export class Palco {

	constructor( cena, camera, op = {} ) {

		const { renderer = null, tela = null, cidade = null, qualidade } = op;

		this.cena = cena; this.camera = camera; this.piso = ( x, z ) => cidade?.chao?.( x, z, 2 ) ?? 0; this.gelo = 0; this.escalaT = 1; this.lentoAte = 0; this.paradoAte = 0; this.sacode = 0; this.registro = []; this.agenda = []; this.bobos = []; this.grupo = new THREE.Group(); this.grupo.name = 'palco'; cena.add( this.grupo );
		const P = this, M = this.mundo = {

			demo: true, cena, camera, renderer, tela, ambienta: op.ambienta, cidade: cidade ?? { chao: () => 0, empurra: () => false, raio: () => null, quebra: () => 0 }, ritmo, qualidade, jogador: null, lutadores: [], tiros: [],
			alvos: ( q, c, r ) => M.lutadores.filter( x => x !== q && x.lado !== q.lado && x.vivo && Math.hypot( x.pos.x - c.x, x.pos.z - c.z ) <= r + x.raio ).sort( ( a, z ) => a.pos.distanceToSquared( c ) - z.pos.distanceToSquared( c ) ),
			dano( de, em, base, o = {} ) { const b = batida.b; P.registro.push( { o: 'dano', b, erro: Math.abs( b * 2 - Math.round( b * 2 ) ) / 2, base, em: em.id, de: de?.id ?? de?.pers?.nome, tipo: o.tipo } ); em.levou = b; if ( em.bate ) { em.bate( lim( base / 45, .25, 2 ), o.empurra ); em.vida -= base * ( em.tem( 'raiva' ) ? 1.5 : 1 ) * ( P.duro ?? .35 ); if ( em.vida <= 0 && em.vivo && ! em.eterno ) { em.vida = 0; em.cai(); M.aoCair?.( em, de ); } } return base; },
			efeito( em, nome, n, dados ) { P.registro.push( { o: 'efeito', b: batida.b, nome, n, em: em.id } ); em.efeitos?.set( nome, { ate: batida.b + n, dados } ); },
			cura( em, q ) { P.registro.push( { o: 'cura', b: batida.b, q } ); em.vida = Math.min( em.vidaMax, em.vida + q ); }, hype( em, q ) { em.hype = lim( ( em.hype ?? 0 ) + q, 0, 100 ); },
			tempo: { congela( n ) { P.gelo = Math.max( P.gelo, n / 60 ); }, lento( f, n ) { P.escalaT = f; P.lentoAte = batida.b + n; }, para( n, exceto ) { P.paradoAte = Math.max( P.paradoAte, batida.b + n ); P.exceto = exceto; } },
			corte( o ) { P.plano = { ...o, ate: batida.b + o.batidas, t0: batida.b }; }, treme( f ) { P.sacode = Math.max( P.sacode, f ); }, som( nome ) { P.registro.push( { o: 'som', b: batida.b, nome } ); }, emBatidas( n, fn ) { const x = { t: batida.b + n, fn }; P.agenda.push( x ); return () => { P.agenda = P.agenda.filter( y => y !== x ); }; }, fala( t ) { P.registro.push( { o: 'fala', t } ); }

		};
		this.poderes = new Poderes( M ); this.cam0 = { pos: new THREE.Vector3(), olha: new THREE.Vector3() }; this.posA = new THREE.Vector3(); this.olhaA = new THREE.Vector3();

	}

	/** Monta um lutador do lado da live em volta de um personagem */
	lutador( pers ) { return pers.lutador ??= { id: pers.nome, lado: 'viewer', pers, grupo: pers.grupo, pos: new THREE.Vector3().copy( pers.grupo.position ), vel: new THREE.Vector3(), rumo: pers.giro, raio: .36, altura: pers.altura, vivo: true, vida: 100, vidaMax: 100, status: pers.dados.status, hype: 100, efeitos: new Map(), osso( n, s ) { const o = pers.osso[ n ]; return o ? o.getWorldPosition( s ) : null; } }; }

	/** Arruma a cena para um poder: quem apanha, onde e de onde se vê */
	arruma( pers, def ) {

		const p = def.palco ?? {}, q = this.mundo.jogador = this.lutador( pers ), lado = p.dist ?? 2.3, x0 = p.x ?? - lado * .5, rumo = p.rumo ?? Math.PI / 2 - .10, L = p.haters ?? [ [ lado, 0 ] ]; this.palcoDef = p;
		q.altura = pers.altura * ( pers.fator ?? 1 ); q.rumo = rumo; pers.giro = rumo; pers.rumo = 0; q.pos.set( x0, this.piso( x0, p.z ?? 0 ), p.z ?? 0 ); pers.grupo.position.copy( q.pos ); q.efeitos.clear(); q.vida = 70; this.mundo.lutadores.length = 0; this.mundo.lutadores.push( q );
		while ( this.bobos.length < L.length ) { const b = new Bobo( this, this.bobos.length ); this.bobos.push( b ); this.grupo.add( b.grupo ); }
		this.bobos.forEach( ( b, i ) => { b.grupo.visible = i < L.length; if ( i >= L.length ) return; const x = q.pos.x + L[ i ][ 0 ], z = q.pos.z + L[ i ][ 1 ]; b.eterno = L[ i ][ 2 ] === 'eterno'; b.zera( x, z, Math.atan2( q.pos.x - x, q.pos.z - z ) ); if ( L[ i ][ 3 ] ) b.vida = L[ i ][ 3 ]; b.atualiza( 0 ); this.mundo.lutadores.push( b ); } );
		for ( const t of this.mundo.tiros ) t.grupo.removeFromParent(); this.mundo.tiros.length = 0; this.agenda.length = 0; this.duro = p.duro ?? .35; this.plano = null; this.meio = 0; this.largo = p.cam?.larg ?? 5.4; q.multi = 1; q.voo = 0; for ( const o of this.poderes.kit.chao.l ) this.poderes.kit.chao.some( o, .4 ); p.antes?.( this, q );

	}

	/** Um golpe comum de quem está na demonstração, daqui a n batidas: 'leve' ou 'pesado' */
	bate( tipo = 'leve', n = 1, em = null ) { const q = this.mundo.jogador, M = this.mundo, K = this.poderes.kit, t0 = Math.round( batida.b ); if ( this.poderes.golpe( q, tipo, { nota: 2 } ) ) return; const s = tipo === 'pesado' ? [ 'martelo_prep', 'martelo' ] : [ [ 'soco_prep', 'soco' ], [ 'soco_prep*', 'soco*' ], [ 'chute_prep', 'chute' ] ][ ( this.vezGolpe = ( this.vezGolpe ?? - 1 ) + 1 ) % 3 ]; K.corpo.toca( q.pers, [ [ n - .8, s[ 0 ], 'sai' ], [ n - .22, s[ 0 ] ], [ n, s[ 1 ], 'entra' ], [ n + .35, s[ 1 ] ], [ n + .8, null ] ], t0 ); M.emBatidas( t0 + n - batida.b, () => { const x = em ?? M.alvos( q, q.pos, 3.4 )[ 0 ]; if ( ! x ) return; const p = x.osso( 'spine_03', new THREE.Vector3() ), d = new THREE.Vector3( x.pos.x - q.pos.x, 0, x.pos.z - q.pos.z ).normalize(); M.dano( q, x, tipo === 'pesado' ? 45 : 20, { tipo, nota: 2, empurra: d.clone().multiplyScalar( .6 ).setY( .3 ) } ); K.estouros.estoura( { pos: p.addScaledVector( d, - .3 ), tam: tipo === 'pesado' ? .5 : .34, forma: 'estrela', cor: this.poderes.tintas( q ), dura: .5 } ); K.faiscas( p, this.poderes.tintas( q )[ 0 ], { n: 14 } ); this.gelo = Math.max( this.gelo, .033 ); } ); }

	/** Um tiro de hater contra alguém */
	atira( de, em, n = 2 ) { this.balao ??= balao(); const o = new THREE.Mesh( ...this.balao ), a = de.osso( 'head', new THREE.Vector3() ), t0 = batida.b; o.layers.set( CAMADA ); o.frustumCulled = false; this.grupo.add( o ); const T = { pos: a.clone(), lado: 'hater', de, vivo: true, grupo: o, apaga: () => { T.vivo = false; o.removeFromParent(); this.mundo.tiros.splice( this.mundo.tiros.indexOf( T ), 1 ); }, passo: () => { const k = ( batida.b - t0 ) / n, z = em.osso?.( 'spine_03', w ) ?? w; T.pos.lerpVectors( a, z, k ); T.pos.y += Math.sin( k * Math.PI ) * .35; o.position.copy( T.pos ); o.quaternion.copy( this.camera.quaternion ); o.rotateZ( Math.sin( batida.b * 6 ) * .12 ); if ( k >= 1 ) T.apaga(); } }; T.passo(); this.mundo.tiros.push( T ); return T; }

	async demonstra( pers, i, { enquadra = true, laco = true, nota = 'PERFEITO', espera = 2, prepara = true } = {} ) {

		if ( prepara ) await this.poderes.prepara( pers.nome, pers ); this.para(); const def = this.poderes.fichas[ pers.nome ][ i === 5 ? 'especial' : 'poderes' ]; const d = i === 5 ? def : def[ i ];
		this.atual = { pers, i, def: d, nota, laco, espera, enquadra, em: null, uso: null }; this.arruma( pers, d ); if ( enquadra ) { this.cam0.pos.copy( this.camera.position ); this.cam0.q = this.camera.quaternion.clone(); this.camPronta = false; }
		const A = this.atual; batida.anda(); A.em = Math.ceil( batida.b + ( espera ? .4 : 0 ) ); if ( d.palco?.forte !== undefined ) while ( ( A.em - batida.base + 400 ) % 4 !== d.palco.forte ) A.em ++;
		return { batidas: d.ocupa ?? 1, atualiza: dt => this.atualiza( dt ), para: () => this.para(), palco: this, get usando() { return A.uso; } };

	}
	para() { const A = this.atual; if ( ! A ) return; this.poderes.limpa(); const L = A.pers.lutador; if ( L.pers !== A.pers ) this.poderes.troca( L, A.pers ); L.pers = A.pers; L.grupo = A.pers.grupo; L.multi = 1; L.voo = 0; const at = this.poderes.kit.corpo.ator( A.pers ); if ( at ) at.seq = null; this.paradoAte = this.lentoAte = 0; A.pers.cara = null; A.pers.giro = 0; A.pers.grupo.position.set( 0, 0, 0 ); this.bobos.forEach( b => b.grupo.visible = false ); this.mundo.lutadores.length = 0; if ( A.enquadra && this.cam0.q ) { this.camera.position.copy( this.cam0.pos ); this.camera.quaternion.copy( this.cam0.q ); } this.atual = null; }

	/** Quanto tempo passa para o mundo neste quadro (congelada, câmera lenta) */
	passoDe( dt ) { return this.gelo > 0 ? 0 : dt * ( batida.b < this.lentoAte ? this.escalaT : 1 ); }

	atualiza( dt ) {

		batida.anda(); const A = this.atual, gelo = this.gelo > 0, d = this.passoDe( dt ), parado = batida.b < this.paradoAte; if ( gelo ) this.gelo -= dt; const M = this.mundo;
		if ( A ) {

			if ( ! A.uso && batida.b >= A.em - .02 ) { A.def.palco?.usa?.( this, M.jogador ); A.uso = this.poderes.usa( M.jogador, A.i, { nota: A.nota, livre: true } ); if ( A.def.segura ) M.emBatidas( A.def.palco?.solta ?? A.def.segura, () => A.uso?.solta() ); }
			else if ( A.uso && A.laco && ! A.uso.ato.vivo && batida.b >= A.uso.ato.t0 + A.uso.ato.dura + A.espera ) { A.uso = null; this.arruma( A.pers, A.def ); A.em = Math.ceil( batida.b + .6 ); if ( A.def.palco?.forte !== undefined ) while ( ( A.em - batida.base + 400 ) % 4 !== A.def.palco.forte ) A.em ++; }

		}
		for ( const x of this.agenda.filter( x => x.t <= batida.b ) ) { this.agenda.splice( this.agenda.indexOf( x ), 1 ); x.fn(); }
		for ( const b of this.bobos ) if ( b.grupo.visible ) b.atualiza( d, parado || b.fora === 'preso' ); if ( ! parado ) for ( const t of [ ...M.tiros ] ) t.passo();
		const J = M.jogador; if ( A && J.pers !== A.pers ) { J.pers.giro = J.rumo; J.pers.atualiza( d, this.camera ); } this.poderes.atualiza( d ); if ( A?.enquadra ) this.filma( dt, A );

	}

	/** Câmera da demonstração: de lado, com todo mundo no quadro; os cortes dos poderes passam na frente */
	filma( dt, A ) {

		const c = this.camera, p = this.palcoDef.cam ?? {}, q = this.mundo.jogador, meia = Math.tan( c.fov * Math.PI / 360 ), P = this.plano, corte = P && batida.b < P.ate, k = this.cortou || ! this.camPronta ? 1 : 1 - Math.exp( - 5 * dt );
		let a = q.pos.x, z = a, y = q.pos.y; for ( const b of this.bobos ) if ( b.grupo.visible && b.vivo ) { a = Math.min( a, b.pos.x ); z = Math.max( z, b.pos.x ); }
		const alto = q.altura > 2.4 ? .8 : 0, larg = lim( Math.max( p.larg ?? 5.4, z - a + 2.6 + alto ), 3, p.max ?? 9.5 ), folga = larg / 2 - 1.35 - alto, meio = lim( ( a + z ) / 2 + ( p.x ?? 0 ), q.pos.x - folga, q.pos.x + folga ); // quem usa o poder nunca sai do quadro
		this.meio += ( meio - this.meio ) * k; this.largo += ( larg - this.largo ) * k; this.alto = ( this.alto ?? 0 ) + ( ( p.segue === false ? 0 : lim( y * .75, 0, 6 ) ) - ( this.alto ?? 0 ) ) * k;
		const D = Math.max( ( p.alt ?? 2.7 ) / 2 / meia, this.largo / 2 / meia / c.aspect ), foco = v.set( this.meio, ( p.y ?? 1.08 ) + this.alto, 0 ), g = p.gira ?? - .10; w.set( foco.x + Math.sin( g ) * D, foco.y + ( p.sobe ?? .38 ), foco.z + Math.cos( g ) * D );
		if ( corte ) { w.copy( P.pos ); foco.copy( P.olha ); } this.cortou = corte; this.camPronta = true; this.posA.copy( w ); this.olhaA.copy( foco );
		this.sacode *= Math.exp( - 8 * dt ); const s = Math.min( this.sacode, 1.6 ) * .06, t = batida.b * 40; c.position.copy( this.posA ); c.position.x += Math.sin( t * 1.7 ) * s; c.position.y += Math.sin( t * 2.3 ) * s; c.lookAt( this.olhaA.x + Math.sin( t * 1.3 ) * s * .5, this.olhaA.y + Math.cos( t * 1.9 ) * s * .5, this.olhaA.z ); c.updateMatrixWorld();

	}

	descarta() { this.para(); this.poderes.descarta(); this.grupo.removeFromParent(); this.bobos.length = 0; }

}
void VOLTA; void float;
