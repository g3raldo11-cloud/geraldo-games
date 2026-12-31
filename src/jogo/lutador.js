// O que todo lutador tem: vida, status, efeitos, corpo no chão e um jeito de achar cada osso.
import * as THREE from 'three/webgpu';
import { EFEITOS, vidaMax } from './contas.js';

const v = new THREE.Vector3();
export const volta = a => Math.atan2( Math.sin( a ), Math.cos( a ) ), lim = ( x, a, b ) => Math.min( b, Math.max( a, x ) );
let conta = 0;

export class Lutador {

	constructor( mundo, lado, { id, raio = .40, altura = 1.8, status = [ 0, 0, 0, 0, 0, 0 ], vida } = {} ) {

		this.mundo = mundo; this.id = id ?? lado + ( ++ conta ); this.lado = lado; this.pers = null; this.grupo = null; this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.rumo = 0; this.raio = raio; this.altura = altura; this.vivo = true; this.status = [ ...status ];
		this.vidaMax = vida ?? vidaMax( this.status ); this.vida = this.vidaMax; this.hype = 0; this.efeitos = new Map(); this.arma = 0; this.mult = 1; this.noAr = false; this.alturaAr = 0; this.solo = 0; this.empurrao = new THREE.Vector3();

	}
	tem( n ) { return this.efeitos.has( n ); }
	/** quanto o tempo dele anda: 1 normal, 0,5 lento, 0 travado */
	get tempo() { let t = 1; for ( const n of this.efeitos.keys() ) { const e = EFEITOS[ n ]; if ( e?.tempo !== undefined ) t = Math.min( t, e.tempo ); } return t; }
	/** anda, cai, escorrega do empurrão e não entra em parede */
	corpo( dt, gravidade = 17 ) {

		if ( dt <= 0 ) return; const p = this.pos, c = this.mundo.cidade, e = this.empurrao; p.x += ( this.vel.x + e.x ) * dt; p.z += ( this.vel.z + e.z ) * dt; const f = Math.exp( - ( this.noAr ? 1.6 : 7 ) * dt ); e.x *= f; e.z *= f;
		this.bateu = c.empurra( p, this.raio, this.altura ); const y = c.chao( p.x, p.z, p.y + .5 ); this.solo = y;
		if ( this.voo > 0 ) { this.noAr = false; this.vel.y = 0; } // voando: quem cuida da altura é o poder
		else if ( this.noAr || p.y > y + .35 ) { this.noAr = true; this.vel.y -= gravidade * dt; p.y += this.vel.y * dt; if ( p.y <= y && this.vel.y <= 0 ) { p.y = y; this.quedaV = this.vel.y; this.vel.y = 0; this.noAr = false; this.pousou = true; } } else { p.y += ( y - p.y ) * ( 1 - Math.exp( - 22 * dt ) ); this.vel.y = 0; }
		this.alturaAr = Math.max( 0, p.y - y );

	}
	vira( alvo, k, dt ) { this.rumo += volta( alvo - this.rumo ) * ( 1 - Math.exp( - k * dt ) ); }
	distancia( l ) { return Math.hypot( l.pos.x - this.pos.x, l.pos.z - this.pos.z ); }
	rumoPara( p ) { return Math.atan2( p.x - this.pos.x, p.z - this.pos.z ); }
	/** posição do osso no mundo */
	osso( nome, saida = v ) { const o = this.pers?.osso?.[ nome ]; return o ? o.getWorldPosition( saida ) : saida.set( this.pos.x, this.pos.y + this.altura * .6, this.pos.z ); }
	cura( q ) { this.vida = Math.min( this.vidaMax, this.vida + q ); }

}
