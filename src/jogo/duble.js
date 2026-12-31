// Dublês: a pracinha da tela de personagens fechada dos quatro lados faz o papel da cidade, e um empurrão faz o papel do poder,
// até as partes de verdade chegarem. No jogo final estes dois não aparecem.
import * as THREE from 'three/webgpu';
import { Cenario, HORAS } from '../elenco/cenario.js';

const REDONDOS = [ [ 4.7, - 2.0, .80 ], [ - 7.4, - 1.6, .80 ], [ 11.5, - 1.2, .80 ], [ - 2.75, - 2.55, .28 ], [ 2.6, - 2.45, .55 ], [ 3.5, - 2.45, .55 ], [ - 5.5, - 2.3, .55 ], [ - 4.65, - 2.3, .55 ], [ - 3.95, - 2.65, .55 ], [ 6.6, - 2.6, .55 ], [ - 9.7, - 2.5, .55 ], [ 8.4, - 2.5, .55 ], [ 2.9, - 10.85, .30 ] ], X = 15.2, Z0 = - 9.9, Z1 = 10.6;

export class CidadeDuble {

	static async cria( renderer, { hora = 'sol', aviso } = {} ) { const c = new CidadeDuble(); await c.monta( renderer, hora, aviso ); return c; }

	async monta( r, hora, aviso ) {

		const k = this.cen = new Cenario( r ), C = this.cena = k.cena; await k.monta( aviso );
		// fecha a rua: as mesmas fachadas dos quatro lados e mais calçada
		const casas = C.children.filter( o => o.name.startsWith( 'casas_' ) ), piso = C.children.find( o => o.userData.chao && Math.abs( o.position.z - 2.8 ) < .01 ); if ( piso ) { const p = piso.clone(); p.position.z = 14.8; C.add( p ); }
		for ( const [ giro, x, z ] of [ [ Math.PI, 0, .4 ], [ Math.PI / 2, - 5.4, 0 ], [ - Math.PI / 2, 5.4, 0 ] ] ) { const g = new THREE.Group(); for ( const c of casas ) { const o = c.clone(); o.castShadow = c.castShadow; o.receiveShadow = c.receiveShadow; g.add( o ); } g.rotation.y = giro; g.position.set( x, 0, z ); C.add( g ); }
		await k.poeHora( hora ); this.hora = hora; this.ambiente = k.ambienteP; const h = HORAS[ hora ]; this.exposicao = h.exp; this.ar = h.ar; this.luz = hora === 'noite' ? 1.4 : 4.2;
		k.solP.visible = false; this.sol = k.solC; this.sol.layers.enable( 1 ); const s = this.sol.shadow; Object.assign( s.camera, { left: - 11, right: 11, top: 11, bottom: - 11, near: 1, far: 70 } ); s.camera.updateProjectionMatrix(); s.mapSize.set( 2048, 2048 ); s.normalBias = .022; s.radius = 1.6; s.autoUpdate = true; this.dir = k.dirSol.clone();
		C.traverse( o => { if ( o.isMesh && ! o.userData.semSombra && o.name.startsWith( 'casas_' ) && o.parent !== C ) o.castShadow = false; } );
		this.lugares = { inicio: { nome: 'Pracinha', pos: new THREE.Vector3( 0, 0, 3 ), rumo: Math.PI, raio: 3 } }; this.mapa = { ruas: [ { nome: '', pontos: [ [ - 22, - 6.8 ], [ 22, - 6.8 ] ], largura: 7 } ], predios: [ [ [ - 22, - 16 ], [ 22, - 16 ], [ 22, - 12.5 ], [ - 22, - 12.5 ] ], [ [ - 22, 13 ], [ 22, 13 ], [ 22, 16 ], [ - 22, 16 ] ] ], areas: [], limites: [ - 18, - 13, 18, 13 ] }; this.f = new THREE.Vector3( 1e9, 0, 0 );

	}
	atualiza() {}
	mudaHora() {}
	segue( a ) { if ( a.distanceToSquared( this.f ) > .04 ) { this.f.copy( a ); const p = 22 / 2048, x = Math.round( a.x / p / 8 ) * p * 8, z = Math.round( a.z / p / 8 ) * p * 8; this.sol.target.position.set( x, 0, z ); this.sol.position.copy( this.dir ).multiplyScalar( 34 ).add( this.sol.target.position ); } }
	chao( x, z ) { return z < - 3.2 && z > - 10.3 ? - .15 * Math.min( 1, ( - 3.2 - z ) / .12, ( z + 10.3 ) / .12 ) : 0; }
	empurra( p, raio ) {

		let t = false; for ( const [ x, z, r ] of REDONDOS ) { const dx = p.x - x, dz = p.z - z, d = Math.hypot( dx, dz ), m = r + raio; if ( d < m ) { const k = m / ( d || 1e-3 ); p.x = x + dx * k; p.z = z + dz * k; t = true; } }
		const a = X - raio, b = Z0 + raio, c = Z1 - raio; if ( p.x < - a ) { p.x = - a; t = true; } else if ( p.x > a ) { p.x = a; t = true; } if ( p.z < b ) { p.z = b; t = true; } else if ( p.z > c ) { p.z = c; t = true; } return t;

	}
	raio( o, d, dist ) { let t = dist, nx = 0, nz = 0; if ( d.x > 1e-4 ) { const k = ( 16.4 - o.x ) / d.x; if ( k < t ) { t = k; nx = - 1; nz = 0; } } if ( d.x < - 1e-4 ) { const k = ( - 16.4 - o.x ) / d.x; if ( k < t ) { t = k; nx = 1; nz = 0; } } if ( d.z > 1e-4 ) { const k = ( 12.1 - o.z ) / d.z; if ( k < t ) { t = k; nx = 0; nz = - 1; } } if ( d.z < - 1e-4 ) { const k = ( - 12.1 - o.z ) / d.z; if ( k < t ) { t = k; nx = 0; nz = 1; } } return t < dist ? { dist: Math.max( 0, t ), ponto: o.clone().addScaledVector( d, t ), normal: new THREE.Vector3( nx, 0, nz ) } : null; }
	quebra() { return 0; }
	descarta() {}

}

/** Um poder de reserva: um empurrão em volta, no tempo da música */
export class PoderesDuble {

	constructor( mundo ) { this.m = mundo; this.espera = new Map(); this.dados = null; }
	async prepara() {}
	chave( q, i ) { return q.id + i; }
	recarga( q, i ) { return Math.max( 0, ( this.espera.get( this.chave( q, i ) ) ?? 0 ) - this.m.ritmo.n ); }
	pode( q, i ) { return i === 5 ? q.hype >= 100 : this.recarga( q, i ) <= 0; }
	usa( q, i, { nota } = {} ) {

		if ( ! this.pode( q, i ) ) return null; const M = this.m, esp = i === 5; if ( esp ) M.hype( q, - 100 ); else this.espera.set( this.chave( q, i ), M.ritmo.n + ( M.recargaDe?.( q, i ) ?? 8 ) );
		const bate = Math.ceil( M.ritmo.n + M.ritmo.fase + ( esp ? 1.4 : .5 ) ), b = bate - M.ritmo.n - M.ritmo.fase, R = esp ? 8 : 3.6 + i * .3; M.anima?.( q, [ 'poder', 'chama', 'pisa', 'grito', 'poder', 'grito' ][ i ], bate );
		M.emBatidas( b, () => { M.fx?.onda( q.pos, R, M.corDe( q, i % 3 ), esp ? 1.1 : .7 ); M.fx?.estouro( q.pos, M.corDe( q, i % 3 ), esp ? 70 : 34 ); M.som( esp ? 'pancada' : 'pesado', { pos: q.pos } ); M.treme( esp ? .9 : .5 ); for ( const a of M.alvos( q, q.pos, R ) ) { const d = a.pos.clone().sub( q.pos ).setY( 0 ).normalize().multiplyScalar( esp ? 9 : 6 ); d.y = 3; M.dano( q, a, esp ? 150 : 40 + i * 6, { tipo: esp ? 'especial' : 'poder', empurra: d, nota } ); } } );
		return { batidas: b + ( esp ? 1 : .6 ) };

	}
	solta() {}
	interrompe() {}
	limpa() {}
	atualiza() {}
	descarta() {}

}
