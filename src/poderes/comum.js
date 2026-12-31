// Ferramentas que todas as peças dos poderes dividem: contas curtas, a batida corrida e a luz do lugar.
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { ritmo } from '../elenco/ritmo.js';
import { CAMADA, RAIZ } from '../elenco/comum.js';
import { U } from '../elenco/materiais.js';
import { CELULAR, CAPRICHO, LADO } from '../elenco/aparelho.js';

export { ritmo, CAMADA, RAIZ, CELULAR, CAPRICHO, LADO }; // no celular tudo diminui por aqui: partículas, fitas, luzes, cacos, desenhos e vultos
export const VOLTA = Math.PI * 2, g2r = Math.PI / 180, CIMA = new THREE.Vector3( 0, 1, 0 );
export const lim = ( x, a = 0, b = 1 ) => Math.min( b, Math.max( a, x ) ), entre = ( a, b, t ) => a + ( b - a ) * t;
export const suave = ( a, b, k, dt ) => a + ( b - a ) * ( 1 - Math.exp( - k * dt ) );
export const passo = ( a, b, x ) => { const t = lim( ( x - a ) / ( b - a ) ); return t * t * ( 3 - 2 * t ); };
export const sorte = ( a = 1, b ) => b === undefined ? Math.random() * a : a + Math.random() * ( b - a );
export const volta = a => Math.atan2( Math.sin( a ), Math.cos( a ) ); // ângulo entre −π e π

/** Curvas de tempo: como o movimento entra e sai */
export const F = {
	reta: t => t, entra: t => t * t * t, sai: t => 1 - ( 1 - t ) ** 3, dois: t => t * t * ( 3 - 2 * t ),
	seco: t => t >= 1 ? 1 : 1 - 2 ** ( - 10 * t ), passa: t => 1 + 2.7 * ( t - 1 ) ** 3 + 1.7 * ( t - 1 ) ** 2,
	mola: t => t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2 ** ( - 9 * t ) * Math.sin( ( t * 9 - .75 ) * VOLTA / 3 ),
	quica: t => { const n = 7.5625, d = 2.75; return t < 1 / d ? n * t * t : t < 2 / d ? n * ( t -= 1.5 / d ) * t + .75 : t < 2.5 / d ? n * ( t -= 2.25 / d ) * t + .9375 : n * ( t -= 2.625 / d ) * t + .984375; },
	sino: t => Math.sin( Math.PI * lim( t ) )
};

/** A batida corrida: sempre cresce, mesmo quando a música recomeça, e a fração é a mesma da música */
export const batida = {

	b: 0, base: 0, antes: null, seg: 60 / 128,

	anda() {

		const cru = ritmo.n + ritmo.fase; this.seg = 60 / ritmo.bpm;
		if ( this.antes !== null && ( cru < this.antes - .001 || cru > this.antes + 6 ) ) this.base += Math.round( this.antes - cru ); // a música pulou
		this.antes = cru; this.b = Math.max( this.b, cru + this.base ); return this.b;

	},

	/** Próximo tempo forte (1 a cada 4 batidas), com pelo menos `folga` batidas pela frente */
	forte( folga = .6 ) { const a = this.b - this.base + folga; return Math.ceil( a / 4 - 1e-6 ) * 4 + this.base; }

};

/** Valor que muda de objeto para objeto com o mesmo material: lê objeto.v[ nome ] */
export const doObjeto = ( nome, inicial, tipo ) => uniform( inicial, tipo ).onObjectUpdate( ( { object } ) => object.v?.[ nome ] );

/** As 3 tintas da ficha viram cores de luz (lineares) */
export const tintas = d => d.tinta.map( c => new THREE.Color( c ) );

/**
 * A luz do lugar, lida das lâmpadas da própria cena. Com ela a poeira pega o sol do jogo e a tinta
 * aparece igual de dia e de noite: `tinta` é o brilho de um papel no sol e `luz` é o de uma lâmpada.
 */
const AMB_DIA = new THREE.Color( .20, .23, .29 ), AMB_NOITE = new THREE.Color( .115, .10, .105 );
export const clima = {

	exp: .6, noite: 0, sol: uniform( new THREE.Color( 2.6, 2.4, 2.1 ) ), amb: uniform( new THREE.Color( .5, .55, .65 ) ), dir: U.sol, dirTela: uniform( new THREE.Vector3( 0, 1, 0 ) ).onRenderUpdate( ( { camera }, u ) => { u.value.copy( U.sol.value ).transformDirection( camera.matrixWorldInverse ); } ), tinta: uniform( 2 ), luz: uniform( 8 ), lista: null, em: 0,

	le( cena, renderer, dt ) {

		if ( ( this.em -= dt ) > 0 && this.cena === cena ) return; this.em = .4;
		if ( this.cena !== cena ) { this.cena = cena; this.lista = []; cena.traverse( o => { if ( o.isDirectionalLight ) this.lista.push( o ); } ); }
		const e = this.exp = renderer?.toneMappingExposure ?? .6; let m = null, f = 0;
		for ( const l of this.lista ) { const x = l.visible ? l.intensity * ( l.color.r * .3 + l.color.g * .59 + l.color.b * .11 ) : 0; if ( x > f ) { f = x; m = l; } }
		this.noite = lim( 1 - f * e / 2.4 ); if ( m ) this.sol.value.copy( m.color ).multiplyScalar( m.intensity / Math.PI );
		this.amb.value.copy( AMB_DIA ).lerp( AMB_NOITE, this.noite ).multiplyScalar( .62 / e ); // luz do céu
		this.tinta.value = 1.28 / e; this.luz.value = 5.4 / e;

	}

};
