// O guardião de JOSEPH: flutua atrás dele, acompanha o passo e, na hora da pose, solta 2 socos por batida
// na frente de um relógio de luz que corre, freia e para.
import * as THREE from 'three/webgpu';
import { uniform, uv, vec2, vec4, float, atan, abs, fract, length, max, min, smoothstep, sin, cos } from 'three/tsl';
import { MaterialArmadura, MaterialJoia } from './materiais.js';
import { CAMADA } from './comum.js';
import { ritmo } from './ritmo.js';

const suave = ( a, b, k, dt ) => a + ( b - a ) * ( 1 - Math.exp( - k * dt ) ), VOLTA = Math.PI * 2;

/** Mostrador riscado de luz: dois aros, 60 minutos, 12 horas e dois ponteiros */
function relogio() {

	const forca = uniform( 0 ), hora = uniform( 0 ), minuto = uniform( 0 ), nasce = uniform( 0 );
	const p = uv().mul( 2 ).sub( 1 ), r = length( p ), volta = atan( p.x, p.y ).div( VOLTA ).fract(); // 0 no alto, gira como relógio
	const linha = ( d, l ) => smoothstep( float( l ).mul( .25 ), l, abs( d ) ).oneMinus(), corta = ( a, f, x ) => smoothstep( a - f, a, x ).oneMinus(), aro = linha( r.sub( .965 ), .006 ).add( linha( r.sub( .80 ), .004 ).mul( .7 ) );
	const traco = ( n, de, ate, l ) => { const a = fract( volta.mul( n ).add( .5 ) ).sub( .5 ).div( n ).mul( VOLTA ).mul( r ); return linha( a, l ).mul( smoothstep( de, de + .008, r ) ).mul( corta( ate, .008, r ) ); };
	const ponteiro = ( ang, comp, l ) => { const d = vec2( sin( ang ), cos( ang ) ), ao = p.dot( d ), lado = p.x.mul( d.y ).sub( p.y.mul( d.x ) ); return linha( lado, max( float( l ).mul( float( comp ).sub( ao ).div( comp ).add( .25 ) ), .002 ) ).mul( smoothstep( - .14, - .13, ao ) ).mul( corta( comp, .02, ao ) ); };
	const desenho = aro.add( traco( 60, .90, .945, .0045 ).mul( .8 ) ).add( traco( 12, .84, .945, .010 ) ).add( ponteiro( hora, .50, .030 ) ).add( ponteiro( minuto, .74, .020 ) ).add( linha( r, .035 ) );
	const varre = smoothstep( 0, .06, nasce.sub( volta ) ); // o desenho nasce girando
	const m = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide } );
	m.colorNode = vec4( min( desenho, 1.4 ).mul( varre ).mul( forca ).mul( vec4( 5.2, 2.7, .62, 1 ).rgb ), 1 );
	const disco = new THREE.Mesh( new THREE.PlaneGeometry( 2.3, 2.3 ), m ); disco.layers.set( CAMADA ); disco.frustumCulled = false; disco.visible = false; disco.renderOrder = 5;
	return { disco, forca, hora, minuto, nasce };

}

/** Põe o companheiro do arquivo em cena. Devolve o passo de cada quadro */
export function guarda( p, pai ) {

	const g = p.companheiro, malhas = {}; pai.add( g );
	g.traverse( o => { if ( o.isMesh ) malhas[ o.name ] = o; } );

	for ( const [ n, m ] of Object.entries( malhas ) ) {

		const a = m.material, t = { cor: a.map, normal: a.normalMap, orm: a.roughnessMap };
		for ( const x of Object.values( t ) ) if ( x ) { x.anisotropy = 8; p.texturas.add( x ); }
		m.material = n === 'g_armadura' ? new MaterialArmadura( t ) : n === 'g_joia' ? new MaterialJoia( t, { luz: 1.3 } ) : new THREE.MeshPhysicalNodeMaterial( { map: t.cor, roughness: .18, clearcoat: 1, clearcoatRoughness: .04 } );
		m.material.name = `${p.nome}_${n}`; a.dispose();

	}

	const R = relogio(); R.disco.position.set( - .24, 1.36, - .42 ); pai.add( R.disco );
	const mixer = new THREE.AnimationMixer( g ), parado = mixer.clipAction( p.movimentos.g_parado ).play(), soco = mixer.clipAction( p.movimentos.g_soco ).play(), dur = soco.getClip().duration;
	soco.setEffectiveWeight( 0 ); let peso = 0, anda = 0, antes = null, desde = 0, saiu = 0;

	return t => {

		const salta = antes === null || t - antes > .5 || t < antes, dt = salta ? 0 : Math.min( .1, t - antes ), bate = p.modo === 'pose' ? 1 : 0; antes = t; if ( salta ) saiu = t;
		peso = dt ? suave( peso, bate, bate ? 7 : 3, dt ) : peso;
		anda = suave( anda, p.modo === 'andar' ? 1 : 0, 4, dt ); // andando, ele chega mais perto das costas
		parado.setEffectiveWeight( 1 - peso ); soco.setEffectiveWeight( peso ); soco.timeScale = 0; soco.time = ritmo.fase * dur; // o punho chega junto com o golpe da música
		mixer.update( dt );

		// ele sai de dentro do dono, passa um pouco do ponto e assenta no ar
		const k = Math.min( 1, Math.max( 0, ( t - saiu ) / .7 ) ) - 1, e = 1 + 2.4 * k * k * k + 1.4 * k * k;
		pai.position.set( ( .42 - .03 * peso - .10 * anda ) * e, .02 * Math.sin( t * 1.1 ) + .12 * peso - .30 * ( 1 - e ), - .20 - ( .64 - .32 * peso - .22 * anda ) * e ); pai.rotation.y = .10 * ( 1 - e ); pai.scale.setScalar( .55 + .45 * e );

		// o relógio corre, freia e para em cima da hora
		desde = bate ? desde + dt : Math.max( 0, desde - dt * 3 ); const f = Math.max( 0, 1 - desde / 1.5 ), corre = f * f * f;
		R.disco.visible = peso > .02; R.forca.value = peso * peso * ( .75 + .35 * ritmo.golpe ); R.nasce.value = Math.min( 1.1, desde * 3.2 ); R.minuto.value = VOLTA * ( 1 - corre * 5 ); R.hora.value = VOLTA * ( 1 - corre * 5 / 12 );

	};

}
