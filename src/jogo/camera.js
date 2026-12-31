// Câmera de ação: segue por trás, abre na briga, não entra em parede, treme no impacto e corta na hora do especial.
import * as THREE from 'three/webgpu';
const lim = ( x, a, b ) => Math.min( b, Math.max( a, x ) ), volta = a => Math.atan2( Math.sin( a ), Math.cos( a ) ), V = () => new THREE.Vector3(), o = V(), d = V(), alvo = V(), a1 = V(), lado = V(), CIMA = new THREE.Vector3( 0, 1, 0 );

export class CameraAcao {

	constructor( cam, cidade ) { this.cam = cam; this.cidade = cidade; this.giro = 0; this.sobe = .20; this.dist = 4.6; this.foco = V(); this.trauma = 0; this.empurra = 0; this.parada = 9; this.fov = 48; this.zoom = 0; this.cena = null; this.t = 0; this.forcaTremor = 1; this.distReal = 4.6; this.alem = 0; }

	treme( f ) { this.trauma = Math.min( 1, this.trauma + f ); }
	/** Corte de cinema: { pos, olha, batidas }. olha pode ser um Vector3 que se mexe */
	corte( c, bat ) { this.cena = { pos: c.pos.clone(), olha: c.olha, ate: bat + Math.min( 4, c.batidas ?? 2 ), fov: c.fov ?? 38, segue: c.segue }; }
	atras( rumo ) { this.giro = rumo; this.sobe = .20; }
	vai( pos, rumo, altura = 1.8 ) { this.atras( rumo ); this.foco.copy( pos ); this.foco.y += altura * .74; this.distReal = this.dist; this.cena = null; }

	/** j: jogador; olha: movimento pedido na câmera; trava: lutador em mira; briga: { n, x, z } centro dos inimigos perto */
	atualiza( dt, bat, j, olha, trava, briga, golpe ) {

		const c = this.cam; this.t += dt; const mexeu = Math.abs( olha.x ) + Math.abs( olha.y ) > 1e-4; this.parada = mexeu ? 0 : this.parada + dt; this.giro -= olha.x; this.sobe = lim( this.sobe + olha.y, - .28, 1.05 ); olha.x = olha.y = 0;
		const v = Math.hypot( j.vel.x, j.vel.z );
		if ( trava?.vivo ) { const q = Math.atan2( trava.pos.x - j.pos.x, trava.pos.z - j.pos.z ); this.giro += volta( q - this.giro ) * ( 1 - Math.exp( - 5 * dt ) ); if ( ! mexeu ) this.sobe += ( .26 - this.sobe ) * ( 1 - Math.exp( - 2 * dt ) ); }
		else if ( this.parada > .8 ) { // sem mão na câmera ela procura o melhor lado sozinha

			let q = null, k = 0; if ( briga.n && briga.perto < 7 ) { q = Math.atan2( briga.x - j.pos.x, briga.z - j.pos.z ); k = Math.abs( volta( q - this.giro ) ) > .55 ? 1.5 : 0; } else if ( v > 1.5 ) { q = Math.atan2( j.vel.x, j.vel.z ); const e = Math.abs( volta( q - this.giro ) ); k = e < 2.5 ? 1.3 * Math.min( 1, e * 1.4 ) : 0; }
			if ( k ) this.giro += volta( q - this.giro ) * ( 1 - Math.exp( - k * dt ) ); this.sobe += ( ( briga.n ? .30 : .19 ) - this.sobe ) * ( 1 - Math.exp( - .8 * dt ) );

		}
		// alvo suave: anda com o jogador e pende um pouco para a briga
		alvo.copy( j.pos ); alvo.y += j.altura * .74 - ( j.noAr ? j.alturaAr * .45 : 0 ); if ( briga.n ) { const k = Math.min( .24, briga.n * .08 ); alvo.x += lim( ( briga.x - j.pos.x ) * k, - 1.1, 1.1 ); alvo.z += lim( ( briga.z - j.pos.z ) * k, - 1.1, 1.1 ); }
		const kf = 1 - Math.exp( - 13 * dt ); this.foco.x += ( alvo.x - this.foco.x ) * kf; this.foco.z += ( alvo.z - this.foco.z ) * kf; this.foco.y += ( alvo.y - this.foco.y ) * ( 1 - Math.exp( - 8 * dt ) );
		const longe = ( briga.n ? 5.5 + Math.min( 1.6, briga.n * .16 ) : 4.5 + v * .06 ) * ( .72 + j.altura * .155 ) + this.zoom; this.dist += ( longe - this.dist ) * ( 1 - Math.exp( - 2.2 * dt ) );
		this.fov += ( ( briga.n ? 50 : 47 + Math.min( 6, v * .7 ) ) - this.fov ) * ( 1 - Math.exp( - 3 * dt ) ); this.empurra *= Math.exp( - 9 * dt ); this.trauma = Math.max( 0, this.trauma - dt * 1.9 );
		if ( this.cena && bat >= this.cena.ate ) { this.cena = null; this.foco.copy( alvo ); }
		if ( this.cena ) { const q = this.cena; c.position.copy( q.pos ); a1.copy( q.olha.isVector3 ? q.olha : q.olha() ); c.fov = q.fov; }
		else {

			const L = this.dist + .35, minimo = Math.min( this.dist, 1.5 + j.altura * .62 ), mira = s => { const cs = Math.cos( s ); d.set( - Math.sin( this.giro ) * cs, Math.sin( s ), - Math.cos( this.giro ) * cs ); lado.crossVectors( CIMA, d ).normalize(); o.copy( this.foco ).addScaledVector( lado, .22 ); const r = this.cidade.raio( o, d, L ); return r ? r.dist - .30 : this.dist; };
			// encostado na parede ela sobe e olha por cima, em vez de entrar no personagem
			let sobra = mira( this.sobe ), quer = 0; for ( const e of [ .35, .7, 1.05 ] ) { if ( sobra >= minimo ) break; const s = Math.min( 1.42, this.sobe + e ), q = mira( s ); if ( q > sobra + .15 ) { sobra = q; quer = s - this.sobe; } if ( s >= 1.42 ) break; }
			this.alem += ( quer - this.alem ) * ( 1 - Math.exp( - ( quer > this.alem ? 9 : 2.5 ) * dt ) ); const livre = Math.max( 1.2, mira( Math.min( 1.42, this.sobe + this.alem ) ) ); this.distReal = livre < this.distReal ? livre : this.distReal + ( livre - this.distReal ) * ( 1 - Math.exp( - 5 * dt ) );
			c.position.copy( o ).addScaledVector( d, this.distReal - this.empurra * .55 ); const chao = this.cidade.chao( c.position.x, c.position.z, c.position.y ) + .22; if ( c.position.y < chao ) c.position.y = chao; a1.copy( o ); c.fov = this.fov - this.empurra * 5 - golpe * .55;

		}
		c.lookAt( a1 ); const k = this.trauma * this.trauma * this.forcaTremor; if ( k > .001 ) { const t = this.t * 34, n = s => Math.sin( t * 1.0 + s * 9 ) * .6 + Math.sin( t * 2.3 + s * 5 ) * .4; c.position.addScaledVector( lado, n( 1 ) * k * .10 ); c.position.y += n( 2 ) * k * .10; c.rotateZ( n( 3 ) * k * .030 ); c.rotateX( n( 4 ) * k * .014 ); }
		c.updateProjectionMatrix(); c.updateMatrixWorld();

	}

}
