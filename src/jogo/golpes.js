// Movimento de luta dos personagens: o golpe carrega, acerta em cima da batida e volta. Quem manda no tempo é a música.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ritmo } from '../elenco/ritmo.js';
import { RAIZ } from '../elenco/comum.js';

const leitor = new GLTFLoader(), arquivos = new Map(), lim = ( x, a, b ) => Math.min( b, Math.max( a, x ) );
const VOLTAS = new Set( [ 'guarda', 'parado', 'andar', 'correr', 'disparar', 'noar' ] );
/** Outros jeitos de pedir o mesmo movimento */
const APELIDO = { soco: 'leve1', chute: 'leve2', leve: 'leve1', dano: 'dano1', 'levar dano': 'dano1', apanhar: 'dano1', 'lançar poder': 'poder', lancar: 'poder', poder1: 'poder', poder2: 'chama', poder3: 'pisa', poder4: 'grito', cai: 'cair', queda: 'voa', vencer: 'pose', vitoria: 'pose', corre: 'correr', levanta: 'levantar' };

class Corpo {

	constructor( pers, clipes ) {

		this.p = pers; this.clipes = {}; this.acoes = {}; for ( const c of [ ...Object.values( pers.movimentos ).filter( c => ! c.name.startsWith( 'g_' ) ), ...clipes ] ) this.clipes[ c.name ] = c;
		this.camadas = []; this.giroMov = 0; pers.mixer.stopAllAction(); this.toca( 'parado', { mistura: 0 } );

	}
	tem( nome ) { return ( APELIDO[ nome ] ?? nome ) in this.clipes; }
	acao( nome ) { // duas cópias de cada: a mesma pancada pode emendar nela mesma

		const L = this.acoes[ nome ] ??= [ this.p.mixer.clipAction( this.clipes[ nome ] ), this.p.mixer.clipAction( this.clipes[ nome ].clone() ) ]; return L.find( a => ! this.camadas.some( c => c.a === a ) ) ?? null;

	}
	get atual() { return this.camadas.at( - 1 ); }

	/** ini, bate: em batidas. mistura: segundos para sair do movimento anterior. ritmo: a volta inteira dura tantas batidas */
	toca( nome, { ini = null, bate = null, mistura = .10, vel = 1, compasso = 0, segura = false, dura = 0, t = 0 } = {} ) {

		nome = APELIDO[ nome ] ?? nome; const clip = this.clipes[ nome ] ?? this.clipes.parado, volta = VOLTAS.has( clip.name ), x = clip.userData ?? {}, topo = this.atual;
		if ( topo && topo.nome === clip.name && volta ) { topo.vel = vel; return topo; }
		let a = this.acao( clip.name ); if ( ! a ) { const i = this.camadas.findIndex( c => c.nome === clip.name && c !== topo ); if ( i >= 0 ) { a = this.camadas[ i ].a; this.camadas.splice( i, 1 ); } else { a = topo.a; this.camadas.pop(); } }
		a.reset(); a.enabled = true; a.setEffectiveTimeScale( 0 ); a.play(); const c = { a, nome: clip.name, clip, volta, t, vel: dura ? clip.duration / dura : vel, compasso, ini, bate, B: x.bate ?? 0, A: x.arma ?? ( x.bate ?? 0 ) * .4, fim: x.fim ?? clip.duration, feito: bate === null, segura, peso: mistura > 0 && topo ? 0 : 1, mis: mistura }; this.camadas.push( c ); return c;

	}

	passo( dt, bat ) {

		const spb = 60 / ritmo.bpm, L = this.camadas; for ( const c of L ) {

			if ( ! c.feito ) { // antes de acertar: carrega devagar, bate rápido

				const s = c.B - c.A, T = ( c.bate - c.ini ) * spb, r = ( c.bate - bat ) * spb; if ( r <= 0 ) { c.feito = true; c.t = c.B; } else if ( T <= s ) c.t = c.B * ( 1 - r / T ); else if ( r <= s ) c.t = c.B - r; else { const u = 1 - ( r - s ) / ( T - s ); c.t = c.A * ( 1 - ( 1 - u ) * ( 1 - u ) ); }

			} else if ( c.compasso ) c.t = ( ( bat % c.compasso + c.compasso ) % c.compasso ) / c.compasso * c.clip.duration;
			else { c.t += dt * c.vel; if ( c.volta ) c.t %= c.clip.duration; else if ( c.segura && c.t > c.fim ) c.t = c.fim; }
			c.a.time = Math.min( c.t, c.clip.duration - 1e-4 ); if ( c.peso < 1 ) c.peso = Math.min( 1, c.peso + dt / c.mis );

		}
		let resta = 1; for ( let i = L.length - 1; i >= 0; i -- ) { const c = L[ i ], p = c.peso * c.peso * ( 3 - 2 * c.peso ), w = i === 0 ? resta : resta * p; c.a.setEffectiveWeight( w ); resta -= w; if ( resta <= 1e-4 ) { for ( let j = 0; j < i; j ++ ) L[ j ].a.stop(); L.splice( 0, i ); break; } }
		this.p.mixer.update( 0 ); const alvo = this.p.frente?.[ this.atual.nome ] ?? 0; this.giroMov += ( alvo - this.giroMov ) * ( 1 - Math.exp( - 12 * dt ) );

	}
	/** segundos que faltam para dar para emendar outro golpe */
	get falta() { const c = this.atual; return c.volta ? 0 : Math.max( 0, c.fim - c.t ); }
	get acabou() { const c = this.atual; return ! c.volta && c.feito && c.t >= c.clip.duration - .02; }

}

export const golpes = {

	/** Baixa os movimentos de um personagem e prende nele. Pode chamar mais de uma vez */
	async prepara( pers ) {

		if ( pers.luta ) return pers.luta; const id = pers.nome; if ( ! arquivos.has( id ) ) { const p = leitor.loadAsync( `${RAIZ}assets/jogo/golpes/${id}.glb` ).then( g => g.animations ); p.catch( () => arquivos.delete( id ) ); arquivos.set( id, p ); }
		return pers.luta = new Corpo( pers, await arquivos.get( id ) );

	},
	/** golpes.toca( pers, 'poder', { batidas: 1 } ): o golpe acerta daqui a tantas batidas, em cima da batida */
	toca( pers, nome, { batidas = 1, ...o } = {} ) {

		const L = pers.luta; if ( ! L ) return null; const n = APELIDO[ nome ] ?? nome, b = ritmo.n + ritmo.fase, x = L.clipes[ n ]?.userData ?? {};
		if ( x.bate ) return L.toca( n, { ini: b, bate: Math.max( b + .2, Math.round( b + batidas ) ), ...o } );
		return L.toca( n, { dura: VOLTAS.has( n ) || n === 'defesa' ? 0 : batidas * 60 / ritmo.bpm, ...o } );

	},
	tem: ( pers, nome ) => !! pers.luta?.tem( nome )

};
