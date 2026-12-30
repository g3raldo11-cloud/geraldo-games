// Armas e objetos dos personagens. Reagem à batida.
import * as THREE from 'three/webgpu';
import { float, vec2, vec3, vec4, uv, mix, smoothstep, positionLocal, normalLocal, mx_noise_float, mx_fractal_noise_float, time, sin, cos, fract, abs, max, dot, length, texture, uniform, transformNormalToView, instanceIndex, hash, output, min } from 'three/tsl';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CAMADA, RAIZ } from './comum.js';
import { ritmo } from './ritmo.js';

export const G = uniform( 0 ); // força da batida, de 1 a 0
export const TETO = uniform( 4 ); // até onde o reflexo de metal e plástico pode brilhar, para não estourar por cima do rosto
const segura = m => { m.outputNode = vec4( output.rgb.mul( min( 1, TETO.div( max( output.r, max( output.g, output.b ) ).max( .001 ) ) ) ), output.a ); return m; };
const mix_ = ( a, b, t ) => a + ( b - a ) * t;

// ───────────── formas

export const poe = ( pai, g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0 ) => { const o = new THREE.Mesh( g, m ); o.position.set( x, y, z ); o.rotation.set( rx, ry, rz ); pai.add( o ); return o; };
export const cil = ( a, b, h, n = 56 ) => new THREE.CylinderGeometry( a, b, h, n );
export const cx = ( w, h, d, r = .012 ) => new RoundedBoxGeometry( w, h, d, 5, r );
/** Peça de torno com quinas levemente chanfradas */
export const torno = ( pts, b = .003, n = 72 ) => {

	const V = pts.map( p => new THREE.Vector2( ...p ) ), S = [ V[ 0 ] ]; for ( let i = 1; i < V.length - 1; i ++ ) for ( const o of [ V[ i - 1 ], V[ i + 1 ] ] ) { const d = o.clone().sub( V[ i ] ), l = d.length(); S.push( V[ i ].clone().addScaledVector( d.divideScalar( l || 1 ), Math.min( b, l * .45 ) ) ); }
	S.push( V.at( - 1 ) ); return new THREE.LatheGeometry( S, n );

};
export const chapa = ( s, d, b = .006, seg = 4 ) => { const g = new THREE.ExtrudeGeometry( s, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: seg, curveSegments: 28 } ); g.translate( 0, 0, - d / 2 + b ); return g; };
export const tubo = ( pts, r, n = 90, aneis = 10 ) => new THREE.TubeGeometry( new THREE.CatmullRomCurve3( pts.map( p => new THREE.Vector3( ...p ) ) ), n, r, aneis );

// ───────────── materiais

export const cor3 = c => { const k = new THREE.Color( c ); return vec3( k.r, k.g, k.b ); };
const relevo = ( h, f, e = .0015 ) => { const p = positionLocal, n = normalLocal, a = h( p ), g = vec3( h( p.add( vec3( e, 0, 0 ) ) ).sub( a ), h( p.add( vec3( 0, e, 0 ) ) ).sub( a ), h( p.add( vec3( 0, 0, e ) ) ).sub( a ) ).div( e ); return transformNormalToView( n.sub( g.sub( n.mul( dot( g, n ) ) ).mul( f ) ).normalize() ); };
export const metal = ( c, rug = .28, o = {} ) => { const m = new THREE.MeshPhysicalNodeMaterial( { metalness: 1 } ), P = positionLocal, manchas = mx_fractal_noise_float( P.mul( 7 ), 3 ), risco = mx_noise_float( P.mul( o.risco ?? vec3( 260, 18, 260 ) ) ); m.colorNode = cor3( c ).mul( manchas.mul( .12 ).add( .95 ) ); m.roughnessNode = float( rug ).add( manchas.mul( .14 ) ).add( risco.mul( .07 ) ).clamp( .06, 1 ); if ( o.batido ) m.normalNode = relevo( p => mx_noise_float( p.mul( 38 ) ).mul( .0016 ), 1 ); return segura( m ); };
export const plastico = ( c, rug = .38, verniz = 0 ) => { const m = new THREE.MeshPhysicalNodeMaterial( { metalness: 0, clearcoat: verniz, clearcoatRoughness: .12 } ), n = mx_fractal_noise_float( positionLocal.mul( 9 ), 3 ); m.colorNode = cor3( c ).mul( n.mul( .06 ).add( 1 ) ); m.roughnessNode = float( rug ).add( n.mul( .10 ) ).clamp( .08, 1 ); return segura( m ); };
export const couro = c => { const m = new THREE.MeshPhysicalNodeMaterial( { metalness: 0 } ), h = p => mx_noise_float( p.mul( 210 ) ).mul( .0010 ).add( mx_noise_float( p.mul( 60 ) ).mul( .0012 ) ); m.colorNode = cor3( c ).mul( mx_fractal_noise_float( positionLocal.mul( 22 ), 3 ).mul( .28 ).add( 1 ) ); m.roughnessNode = mx_noise_float( positionLocal.mul( 30 ) ).mul( .16 ).add( .62 ); m.normalNode = relevo( h, 1 ); return m; };
export const madeira = ( a, b ) => { const m = new THREE.MeshPhysicalNodeMaterial( { metalness: 0 } ), p = positionLocal, v = mx_fractal_noise_float( p.mul( vec3( 42, 2.6, 42 ) ), 4 ), l = sin( p.x.mul( 90 ).add( v.mul( 7 ) ) ).mul( .5 ).add( .5 ); m.colorNode = mix( cor3( a ), cor3( b ), l.mul( .5 ).add( v.mul( .5 ) ).add( .15 ).clamp() ); m.roughnessNode = v.mul( .15 ).add( .5 ); return m; };
export const aceso = ( c, f = 6, no = null ) => { const m = new THREE.MeshBasicNodeMaterial(); m.colorNode = cor3( c ).mul( no ?? f ); return m; };
/** Desenho em canvas virando pintura da peça */
export const desenho = ( w, h, f ) => { const c = document.createElement( 'canvas' ); c.width = w; c.height = h; f( c.getContext( '2d' ), w, h ); const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
export const letra = ( x, t, px, py, s, cor, o = {} ) => { x.fillStyle = cor; x.textAlign = o.a ?? 'center'; x.textBaseline = 'middle'; x.font = `${o.p ?? 900} ${s}px "Archivo Variable", "Arial Black", sans-serif`; x.fillText( t, px, py ); };
const gasta = ( x, w, h, n, cores = [ '#000', '#fff' ], a = .12 ) => { for ( let i = 0; i < n; i ++ ) { x.globalAlpha = Math.random() * a; x.fillStyle = cores[ i % cores.length ]; x.fillRect( Math.random() * w, Math.random() * h, 1 + Math.random() * 40, 1 + Math.random() * 3 ); } x.globalAlpha = 1; };
export const pintado = ( t, rug = .5, o = {} ) => { const m = new THREE.MeshPhysicalNodeMaterial( { metalness: 0, transparent: !! o.alfa, clearcoat: o.verniz ?? 0 } ), c = texture( t, uv() ); m.colorNode = o.alfa ? c : c.rgb; m.roughnessNode = mx_fractal_noise_float( positionLocal.mul( 12 ), 3 ).mul( .12 ).add( rug ); if ( o.luz ) m.emissiveNode = c.rgb.mul( o.luz ); return m; };

/** Engrenagem de n dentes e raio R, com furo no meio e raios */
export const engrenagem = ( pai, n, R, fundo, mat, furo = .22, raios = 5 ) => { const s = new THREE.Shape(), p = [], d = R * 2 / n * 1.05; for ( let i = 0; i < n; i ++ ) for ( const [ a, r ] of [ [ - .30, R - d ], [ - .17, R ], [ .17, R ], [ .30, R - d ] ] ) { const t = ( i + a ) / n * 2 * Math.PI; p.push( new THREE.Vector2( Math.cos( t ) * r, Math.sin( t ) * r ) ); } s.setFromPoints( p ); const c = new THREE.Path(); c.absarc( 0, 0, R * furo * .5, 0, 2 * Math.PI, true ); s.holes.push( c ); const r0 = R * furo * .5 + R * .16, r1 = R - d * 2.2; if ( raios ) for ( let i = 0; i < raios; i ++ ) { const a0 = ( i + .13 ) / raios * 2 * Math.PI, a1 = ( i + .87 ) / raios * 2 * Math.PI, q = new THREE.Path(); q.absarc( 0, 0, r1, a0, a1, false ); q.absarc( 0, 0, r0, a1, a0, true ); q.closePath(); s.holes.push( q ); } return poe( pai, chapa( s, fundo, Math.min( .006, fundo * .2 ), 2 ), mat ); };
/** Ponteiro de relógio de comprimento l */
export const ponteiro = ( pai, l, w, mat, z = 0 ) => { const s = new THREE.Shape(); s.moveTo( - w * .5, - .11 ); s.lineTo( w * .5, - .11 ); s.lineTo( w * .42, l * .58 ); s.lineTo( w * 1.25, l * .70 ); s.lineTo( 0, l ); s.lineTo( - w * 1.25, l * .70 ); s.lineTo( - w * .42, l * .58 ); s.closePath(); return poe( pai, chapa( s, .014, .004, 2 ), mat, 0, 0, z ); };

/** Microfone de mão: o cabo corre em y e a bola fica em cima */
export function microfone() {

	const cromo = metal( '#dfe3e8', .10 ), preto = couro( '#151517' ), corpo = plastico( '#1c1d20', .32, .4 ), verm = plastico( '#c8170c', .3, .6 );
	const m = new THREE.Group(); poe( m, torno( [ [ 0, - .185 ], [ .016, - .185 ], [ .018, - .17 ], [ .0195, - .03 ], [ .029, .085 ], [ .030, .10 ], [ .012, .105 ] ], .002 ), corpo ); poe( m, new THREE.TorusGeometry( .0305, .0035, 12, 60 ).rotateX( Math.PI / 2 ), verm, 0, .092, 0 ); poe( m, torno( [ [ 0, - .06 ], [ .0265, - .06 ], [ .0265, .02 ], [ .024, .02 ] ], .002 ), preto, 0, 0, 0 );
	const t = new THREE.MeshPhysicalNodeMaterial( { metalness: 1, roughness: .28, side: THREE.DoubleSide, alphaTest: .5 } ); { const p = uv().mul( vec2( 54, 34 ) ), a = p.x.add( p.y ), b = p.x.sub( p.y ), f = max( smoothstep( .26, .20, abs( fract( a ).sub( .5 ) ).oneMinus().sub( .5 ) ), smoothstep( .26, .20, abs( fract( b ).sub( .5 ) ).oneMinus().sub( .5 ) ) ); t.colorNode = vec4( vec3( .78, .79, .81 ).mul( f.mul( .3 ).add( .7 ) ), f ); }
	const bola = new THREE.SphereGeometry( .040, 60, 40 ); bola.scale( 1, 1.08, 1 ); poe( m, bola, t, 0, .134, 0 ); poe( m, new THREE.SphereGeometry( .036, 32, 24 ), couro( '#26262a' ), 0, .134, 0 ); poe( m, torno( [ [ .037, - .006 ], [ .0418, - .006 ], [ .0418, .006 ], [ .037, .006 ] ], .002 ), cromo, 0, .134, 0 );
	return m;

}

/** Chave de roda em cruz: o cabo corre em y, a mão fica em y = 0 e o cruzamento em cima. A cruz fica no plano xy */
export function chaveDeRoda() {

	const m = new THREE.Group(), cromo = metal( '#d3d8de', .15 ), aco = metal( '#8d939b', .30 ), tinta = plastico( '#ff5a10', .30, .7 ), meio = .150, L = .205;
	// fita enrolada: um degrau que sobe em espiral, com a trama do pano
	const fita = new THREE.MeshPhysicalNodeMaterial( { metalness: 0 } ), volta = p => fract( p.y.mul( 62 ).add( p.z.atan( p.x ).div( 2 * Math.PI ) ) );
	fita.colorNode = cor3( '#17181b' ).mul( smoothstep( 0, .10, volta( positionLocal ) ).mul( .55 ).add( .45 ) ).mul( mx_fractal_noise_float( positionLocal.mul( 60 ), 2 ).mul( .25 ).add( 1 ) ); fita.roughnessNode = mx_noise_float( positionLocal.mul( 70 ) ).mul( .10 ).add( .72 );
	fita.normalNode = relevo( p => { const f = volta( p ); return smoothstep( 0, .12, f ).mul( smoothstep( 1, .90, f ).mul( .5 ).add( .5 ) ).mul( .0009 ).add( mx_noise_float( p.mul( vec3( 900, 900, 900 ) ) ).mul( .00006 ) ); }, 1, .0006 );
	const c = new THREE.Group(); c.position.y = meio; m.add( c );
	// forja do meio: os dois ferros se fundem num nó engrossado
	const no = torno( [ [ .0082, - .034 ], [ .0088, - .026 ], [ .0125, - .012 ], [ .0140, 0 ], [ .0125, .012 ], [ .0088, .026 ], [ .0082, .034 ] ], .004 );
	poe( c, no, cromo ); poe( c, no, cromo, 0, 0, 0, 0, 0, Math.PI / 2 ); poe( c, new THREE.SphereGeometry( .0158, 40, 28 ), cromo ).scale.z = .86;
	const boca = ( larg, fundo ) => { const s = new THREE.Shape(), h = new THREE.Path(), r = larg / 2 / Math.cos( Math.PI / 6 ), R = r + .0036; s.absarc( 0, 0, R, 0, 2 * Math.PI, false ); for ( let i = 0; i <= 6; i ++ ) h[ i ? 'lineTo' : 'moveTo' ]( Math.cos( - i * Math.PI / 3 ) * r, Math.sin( - i * Math.PI / 3 ) * r ); s.holes.push( h ); return { g: chapa( s, fundo, .0010, 3 ).rotateX( - Math.PI / 2 ), R }; };
	[ .017, .019, .021, .023 ].forEach( ( larg, i ) => { // quatro bocas, uma medida em cada ponta

		const b = new THREE.Group(); b.rotation.z = - i * Math.PI / 2; c.add( b ); const l = i === 2 ? meio + .095 : L, { g, R } = boca( larg, .034 );
		poe( b, cil( .0080, .0080, l - .02, 40 ), cromo, 0, l / 2 - .01, 0 ); poe( b, torno( [ [ .0080, l - .040 ], [ .0086, l - .034 ], [ R - .001, l - .016 ], [ R, l - .010 ], [ R, l + .001 ], [ 0, l + .001 ] ], .002 ), aco ); poe( b, g, aco, 0, l + .016, 0 );
		poe( b, torno( [ [ R - .001, l - .0085 ], [ R + .0008, l - .0080 ], [ R + .0008, l + .0060 ], [ R - .001, l + .0065 ] ], .0006 ), tinta );

	} );
	poe( m, torno( [ [ .0078, - .066 ], [ .0120, - .064 ], [ .0126, - .050 ], [ .0126, .050 ], [ .0120, .064 ], [ .0078, .066 ] ], .002 ), fita );
	return m;

}

// ───────────── cada arma: devolve { altura, flutua, passo }

export const FAZ = {

	// martelo de ban
	stef( g ) {

		const aco = metal( '#c9ced6', .24 ), escuro = metal( '#4a4e57', .38, { batido: true } ), cabo = madeira( '#3a1f10', '#7c4a26' ), fita = couro( '#23130c' ), verde = aceso( '#19ff7a', 5, G.mul( 5 ).add( 1.6 ) ), h = new THREE.Group(); g.add( h );
		poe( h, cil( .028, .024, 1.18 ), cabo, 0, - .28, 0 ); poe( h, torno( [ [ 0, - .055 ], [ .028, - .055 ], [ .046, - .03 ], [ .046, .012 ], [ .034, .03 ], [ .026, .05 ] ] ), aco, 0, - .88, 0 );
		for ( let i = 0; i < 23; i ++ ) { const t = new THREE.TorusGeometry( .0285, .0088, 10, 40 ); t.rotateX( Math.PI / 2 + .18 ); poe( h, t, fita, 0, - .80 + i * .0175, 0 ); }
		poe( h, torno( [ [ .026, - .07 ], [ .045, - .07 ], [ .062, .0 ], [ .062, .05 ], [ .02, .05 ] ] ), aco, 0, .18, 0 );
		const q = new THREE.Shape( [ [ - .125, - .09 ], [ - .09, - .125 ], [ .09, - .125 ], [ .125, - .09 ], [ .125, .09 ], [ .09, .125 ], [ - .09, .125 ], [ - .125, .09 ] ].map( p => new THREE.Vector2( ...p ) ) );
		const miolo = chapa( q, .36, .010 ); miolo.rotateY( Math.PI / 2 ); poe( h, miolo, escuro, 0, .37, 0 );
		for ( const s of [ - 1, 1 ] ) {

			const f = chapa( new THREE.Shape( q.getPoints().map( p => p.multiplyScalar( 1.22 ) ) ), .10, .014 ); f.rotateY( Math.PI / 2 ); poe( h, f, aco, s * .245, .37, 0 ); const n = chapa( new THREE.Shape( q.getPoints().map( p => p.multiplyScalar( .98 ) ) ), .05, .01 ); n.rotateY( Math.PI / 2 ); poe( h, n, escuro, s * .30, .37, 0 );
			const a = chapa( new THREE.Shape( q.getPoints().map( p => p.multiplyScalar( 1.045 ) ) ), .014, .003 ); a.rotateY( Math.PI / 2 ); poe( h, a, verde, s * .172, .37, 0 );
			const t = desenho( 640, 440, ( x, w, k ) => { x.fillStyle = '#b3160c'; x.fillRect( 0, 0, w, k ); x.strokeStyle = '#ffe9d8'; x.lineWidth = 14; x.strokeRect( 22, 22, w - 44, k - 44 ); letra( x, 'BAN', w / 2, k * .54, 270, '#ffe9d8' ); gasta( x, w, k, 900, [ '#3a0a06', '#6b6b70' ], .5 ); } );
			poe( h, cx( .27, .185, .012, .005 ), escuro, 0, .37, s * .131 ); poe( h, new THREE.PlaneGeometry( .25, .168 ), pintado( t, .35, { verniz: .6 } ), 0, .37, s * .1385, 0, s > 0 ? 0 : Math.PI ); for ( const [ a, b ] of [ [ - .125, .08 ], [ .125, .08 ], [ - .125, - .08 ], [ .125, - .08 ] ] ) poe( h, new THREE.SphereGeometry( .0075, 14, 10 ), aco, a, .37 + b, s * .137 );

		}
		h.rotation.z = - .32; h.position.set( - .06, 1.06, 0 ); return { altura: 1.75, flutua: .035 };

	},

	// claquete que bate no tempo
	ripduck( g ) {

		const pau = madeira( '#6b4526', '#b98650' ), lat = metal( '#c79a3e', .3 ), W = 1.06, H = .74, h = new THREE.Group(); g.add( h );
		const lousa = desenho( 1400, 980, ( x, w, k ) => {

			x.fillStyle = '#17191b'; x.fillRect( 0, 0, w, k ); for ( let i = 0; i < 260; i ++ ) { x.globalAlpha = .012 + Math.random() * .03; x.fillStyle = '#fff'; x.beginPath(); x.ellipse( Math.random() * w, Math.random() * k, 40 + Math.random() * 220, 8 + Math.random() * 40, Math.random() * 3, 0, 7 ); x.fill(); } x.globalAlpha = 1;
			x.strokeStyle = '#eceae2'; x.lineWidth = 7; for ( const [ a, b, c, d ] of [ [ 40, 40, w - 80, k - 80 ], [ 40, 40, w - 80, 250 ], [ 40, 290, ( w - 80 ) / 3, 300 ], [ 40 + ( w - 80 ) / 3, 290, ( w - 80 ) / 3, 300 ] ] ) x.strokeRect( a, b, c, d );
			letra( x, 'FILME', 70, 82, 46, '#eceae2', { a: 'left', p: 700 } ); letra( x, 'HATE RUSH', w / 2, 190, 170, '#f7f5ee' ); [ [ 'CENA', '1' ], [ 'CORTE', '8' ], [ 'TOMADA', '4' ] ].forEach( ( [ a, b ], i ) => { const X = 40 + ( w - 80 ) / 3 * i; letra( x, a, X + 30, 332, 46, '#eceae2', { a: 'left', p: 700 } ); letra( x, b, X + ( w - 80 ) / 6, 470, 210, '#f7f5ee' ); } );
			letra( x, 'CIDADE', 70, 640, 46, '#eceae2', { a: 'left', p: 700 } ); letra( x, 'PERDIZES, MG', w / 2, 770, 150, '#f7f5ee' ); gasta( x, w, k, 1500, [ '#17191b' ], .5 );

		} );
		const lista = desenho( 1400, 130, ( x, w, k ) => { x.fillStyle = '#f2efe6'; x.fillRect( 0, 0, w, k ); x.fillStyle = '#141414'; for ( let i = - 1; i < 9; i ++ ) { const a = i * 180; x.beginPath(); x.moveTo( a, k ); x.lineTo( a + 90, k ); x.lineTo( a + 180, 0 ); x.lineTo( a + 90, 0 ); x.fill(); } gasta( x, w, k, 700, [ '#6b5a44', '#000', '#fff' ], .35 ); } );
		poe( h, cx( W, H, .030, .010 ), pau, 0, 0, 0 ); for ( const s of [ - 1, 1 ] ) poe( h, new THREE.PlaneGeometry( W - .05, H - .05 ), pintado( lousa, .72 ), 0, 0, s * .0162, 0, s > 0 ? 0 : Math.PI );
		const vara = ( pai, x, y ) => { poe( pai, cx( W, .098, .042, .006 ), pau, x, y, 0 ); for ( const s of [ - 1, 1 ] ) poe( pai, new THREE.PlaneGeometry( W - .012, .090 ), pintado( lista, .55 ), x, y, s * .0216, 0, s > 0 ? 0 : Math.PI ); };
		vara( h, 0, H / 2 + .052 ); const b = new THREE.Group(); b.position.set( - W / 2 + .04, H / 2 + .115, 0 ); h.add( b ); vara( b, W / 2 - .04, .045 ); poe( h, cx( .10, .20, .058, .008 ), lat, - W / 2 + .045, H / 2 + .085, 0 ); for ( const [ x, y ] of [ [ .02, .03 ], [ .07, .03 ], [ .045, .115 ] ] ) for ( const s of [ - 1, 1 ] ) poe( h, cil( .011, .011, .012, 20 ), lat, - W / 2 + x, H / 2 + .03 + y, s * .031, Math.PI / 2 );
		h.position.set( 0, .92, 0 ); h.rotation.set( - .06, 0, .07 ); return { altura: 1.62, flutua: .03, passo: () => { b.rotation.z = .50 * ( 1 - Math.exp( - ritmo.fase * 5 ) ) * ( ritmo.fase > .86 ? ( 1 - ritmo.fase ) / .14 : 1 ); } };

	},

	// bombas de caixinha de som
	nexus( g ) {

		const bor = couro( '#121214' ), ferro = metal( '#8b9098', .3 ), cone = plastico( '#17181b', .55 ), ouro = metal( '#e0912c', .22 ), cones = [], luz = aceso( '#ff3a1a', 5, G.mul( 9 ).add( .7 ) );
		const tela = new THREE.MeshPhysicalNodeMaterial( { metalness: .9, roughness: .42, alphaTest: .5, side: THREE.DoubleSide } ); { const p = uv().mul( vec2( 64, 64 ) ), f = fract( p ).sub( .5 ); tela.colorNode = vec4( vec3( .10, .10, .11 ), smoothstep( .30, .34, length( f ) ) ); }
		const caixa = ( pai, s ) => {

			const c = new THREE.Group(); pai.add( c ); poe( c, cx( .60, .60, .44, .06 ), bor ); const frente = new THREE.Group(); frente.position.z = .222; c.add( frente );
			poe( frente, new THREE.TorusGeometry( .205, .020, 18, 90 ), ferro ); const k = new THREE.Group(); frente.add( k ); const l = torno( [ [ .062, - .055 ], [ .165, - .004 ], [ .176, .010 ], [ .190, .010 ], [ .198, .0 ] ], .004 ); l.rotateX( Math.PI / 2 ); l.scale( 1, 1, - 1 ); cone.side = THREE.DoubleSide; poe( k, l, cone, 0, 0, 0 ); const d = new THREE.SphereGeometry( .072, 40, 20, 0, 6.3, 0, 1.25 ); d.rotateX( Math.PI / 2 ); poe( k, d, ouro, 0, 0, - .078 ); cones.push( k );
			poe( frente, new THREE.TorusGeometry( .222, .006, 10, 90 ), luz, 0, 0, .004 ); for ( const [ x, y ] of [ [ - .245, .245 ], [ .245, .245 ], [ - .245, - .245 ], [ .245, - .245 ] ] ) { const q = cil( .017, .017, .012, 6 ); q.rotateX( Math.PI / 2 ); poe( frente, q, ferro, x, y, .002 ); }
			for ( const a of [ - 1, 1 ] ) for ( const b of [ - 1, 1 ] ) for ( const z of [ - 1, 1 ] ) poe( c, new THREE.SphereGeometry( .052, 24, 16 ), ferro, a * .265, b * .265, z * .185 );
			poe( c, torno( [ [ .0, .30 ], [ .062, .30 ], [ .062, .345 ], [ .040, .355 ], [ .034, .385 ], [ 0, .385 ] ] ), ferro ); const pv = tubo( [ [ 0, .38, 0 ], [ .01, .45, .01 ], [ .07, .50, .02 ], [ .10, .57, 0 ], [ .06, .63, - .02 ] ], .0125, 60, 12 ); const corda = couro( '#b59a6b' ); poe( c, pv, corda ); poe( c, new THREE.SphereGeometry( .017, 16, 12 ), aceso( '#ffb347', 30 ), .06, .632, - .02 );
			const f = new THREE.Sprite( new THREE.SpriteNodeMaterial( { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } ) ); { const p = uv().sub( .5 ).mul( 2 ), r = length( p ), a = p.y.atan( p.x ), raio = sin( a.mul( 7 ).add( time.mul( 31 ) ) ).mul( sin( a.mul( 11 ).sub( time.mul( 47 ) ) ) ).abs().pow( 3 ); f.material.colorNode = vec4( vec3( 1, .55, .16 ).mul( smoothstep( 1, 0, r ).pow( 4 ).mul( 5 ).add( raio.mul( smoothstep( 1, .1, r ) ).mul( 2.4 ) ) ), 1 ); } f.scale.setScalar( .26 ); f.position.set( .06, .632, - .02 ); c.add( f );
			c.scale.setScalar( s ); return c;

		};
		const a = caixa( g, 1.12 ); a.position.set( 0, .92, 0 ); a.rotation.set( .06, - .30, .05 ); const b = caixa( g, .52 ); b.position.set( .50, .40, .34 ); b.rotation.set( 0, - .55, - .10 ); const c = caixa( g, .52 ); c.position.set( - .52, .50, .28 ); c.rotation.set( .05, .35, .14 );
		return { altura: 1.66, flutua: .035, passo: () => { for ( const k of cones ) k.position.z = .026 * ritmo.golpe - .004; } };

	},

	// controle gigante
	dollzita( g ) {

		const casca = plastico( '#f4e9f0', .30, .5 ); casca.colorNode = mix( casca.colorNode, cor3( '#ff4f97' ), smoothstep( - .02, - .20, positionLocal.y.add( abs( positionLocal.x ).mul( - .55 ) ).add( .16 ) ) ); const rosa = plastico( '#ff5fa2', .32, .5 ), preto = couro( '#1b1a20' ), esc = plastico( '#2a2833', .45 ), h = new THREE.Group(); g.add( h );
		const s = new THREE.Shape(); s.moveTo( - .20, .235 ); s.bezierCurveTo( - .30, .262, - .43, .245, - .485, .165 ); s.bezierCurveTo( - .565, .04, - .63, - .20, - .60, - .335 ); s.bezierCurveTo( - .575, - .43, - .47, - .435, - .405, - .355 ); s.bezierCurveTo( - .345, - .28, - .30, - .195, - .20, - .185 ); s.lineTo( .20, - .185 ); s.bezierCurveTo( .30, - .195, .345, - .28, .405, - .355 ); s.bezierCurveTo( .47, - .435, .575, - .43, .60, - .335 ); s.bezierCurveTo( .63, - .20, .565, .04, .485, .165 ); s.bezierCurveTo( .43, .245, .30, .262, .20, .235 ); s.closePath();
		poe( h, chapa( s, .20, .072, 12 ), casca ); const m = new THREE.Shape(); m.moveTo( - .15, .2 ); m.lineTo( .15, .2 ); m.lineTo( .12, .02 ); m.lineTo( - .12, .02 ); m.closePath(); poe( h, chapa( m, .03, .012, 5 ), esc, 0, 0, .098 );
		for ( const l of [ - 1, 1 ] ) { const o = cx( .24, .085, .11, .034 ); poe( h, o, rosa, l * .345, .262, - .005, 0, 0, - l * .10 ); const gt = cx( .20, .07, .09, .03 ); poe( h, gt, esc, l * .36, .245, - .115, .25, 0, - l * .10 ); const an = new THREE.Group(); an.position.set( l * .185, - .085, .10 ); h.add( an ); poe( an, new THREE.TorusGeometry( .092, .014, 16, 72 ), esc ); const hs = torno( [ [ 0, 0 ], [ .040, 0 ], [ .036, .045 ], [ .058, .060 ], [ .074, .066 ], [ .076, .080 ], [ .062, .086 ], [ .045, .080 ], [ 0, .078 ] ], .004 ); hs.rotateX( Math.PI / 2 ); const st = poe( an, hs, preto ); ( h.userData.st ??= [] ).push( st ); }
		const cr = new THREE.Shape( [ [ - .035, .1 ], [ .035, .1 ], [ .035, .035 ], [ .1, .035 ], [ .1, - .035 ], [ .035, - .035 ], [ .035, - .1 ], [ - .035, - .1 ], [ - .035, - .035 ], [ - .1, - .035 ], [ - .1, .035 ], [ - .035, .035 ] ].map( p => new THREE.Vector2( ...p ) ) ); poe( h, chapa( cr, .05, .010, 5 ), esc, - .37, .07, .108 ); poe( h, new THREE.CircleGeometry( .13, 60 ), plastico( '#e3cfdb', .5 ), - .37, .07, .1005 );
		const bs = []; [ [ 0, .082, '#ffd000' ], [ .082, 0, '#ff3d5a' ], [ 0, - .082, '#19d27a' ], [ - .082, 0, '#28a8ff' ] ].forEach( ( [ x, y, c ], i ) => { const b = torno( [ [ 0, 0 ], [ .040, 0 ], [ .040, .026 ], [ .030, .036 ], [ 0, .041 ] ], .006 ); b.rotateX( Math.PI / 2 ); const mt = plastico( c, .18, 1 ); mt.emissiveNode = cor3( c ).mul( uniform( .15 ).onObjectUpdate( () => .12 + ( ( ( ritmo.n % 4 ) + 4 ) % 4 === i ? ritmo.golpe * 2.2 : 0 ) ) ); bs.push( poe( h, b, mt, .37 + x, .07 + y, .096 ) ); } );
		for ( const l of [ - 1, 1 ] ) poe( h, cx( .062, .022, .02, .009 ), casca, l * .062, .135, .117, 0, 0, l * .3 ); const c = new THREE.Shape(); c.moveTo( 0, - .032 ); c.bezierCurveTo( - .052, .008, - .034, .046, 0, .022 ); c.bezierCurveTo( .034, .046, .052, .008, 0, - .032 ); poe( h, chapa( c, .014, .004 ), aceso( '#ff4f93', 4, G.mul( 6 ).add( 1.4 ) ), 0, .072, .118 );
		h.scale.setScalar( 1.18 ); h.position.set( 0, 1.0, 0 ); h.rotation.set( - .30, 0, - .10 ); return { altura: 1.5, flutua: .045, passo: t => { bs.forEach( ( b, i ) => { b.position.z = .096 - ( ( ( ritmo.n % 4 ) + 4 ) % 4 === i ? ritmo.golpe * .016 : 0 ); } ); h.userData.st.forEach( ( s, i ) => { s.rotation.set( Math.sin( t * 1.7 + i ) * .16, Math.cos( t * 1.3 + i * 2 ) * .16, 0 ); } ); } };

	},

	// microfone no pedestal
	souza( g ) {

		const cromo = metal( '#dfe3e8', .10 ), ferro = metal( '#2b2d31', .55, { batido: true } ), preto = couro( '#151517' ), corpo = plastico( '#1c1d20', .32, .4 );
		poe( g, torno( [ [ 0, 0 ], [ .175, 0 ], [ .178, .012 ], [ .165, .026 ], [ .05, .036 ], [ .030, .055 ], [ .020, .075 ], [ 0, .075 ] ], .004 ), ferro ); poe( g, cil( .0125, .0125, .82 ), cromo, 0, .47, 0 ); poe( g, torno( [ [ 0, 0 ], [ .019, 0 ], [ .021, .02 ], [ .021, .085 ], [ .016, .1 ], [ 0, .1 ] ] ), preto, 0, .84, 0 ); poe( g, cil( .009, .009, .50 ), cromo, 0, 1.16, 0 ); poe( g, cx( .034, .05, .03, .008 ), corpo, 0, 1.415, .006 );
		const m = microfone(); m.position.set( 0, 1.44, .02 ); m.rotation.x = .92; g.add( m );
		const fio = [ [ 0, 1.33, - .155 ], [ .03, 1.18, - .17 ], [ .06, .95, - .08 ], [ - .03, .72, .03 ], [ .035, .5, .05 ], [ - .03, .28, .04 ], [ .06, .07, .05 ], [ .22, .012, .16 ], [ .42, .012, .05 ], [ .50, .012, - .20 ], [ .30, .012, - .36 ], [ .02, .012, - .30 ], [ - .25, .012, - .42 ], [ - .60, .012, - .60 ] ]; poe( g, tubo( fio, .0045, 260, 10 ), couro( '#101012' ) );
		const os = [], on = new THREE.Group(); on.position.set( 0, 1.52, .13 ); on.rotation.x = - .55; g.add( on ); for ( let i = 0; i < 3; i ++ ) { const f = uniform( 0 ), mt = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide } ); mt.colorNode = vec4( vec3( 3.2, .55, .12 ).mul( f ), 1 ); const o = poe( on, new THREE.TorusGeometry( 1, .012, 8, 120 ), mt ); o.userData.semSombra = true; os.push( [ o, f ] ); }
		g.scale.setScalar( 1.08 ); return { altura: 1.72, flutua: 0, passo: () => os.forEach( ( [ o, f ], i ) => { const k = ( ( ritmo.n + ritmo.fase ) / 3 + i / 3 ) % 1, e = ( k + 1 ) % 1; o.scale.setScalar( .05 + e * .42 ); o.position.z = e * .30; f.value = Math.pow( 1 - e, 2 ) * .9 * Math.min( 1, e * 12 ); } ) };

	},

	// coração do guardião: engrenagens e ponteiros
	joseph( g ) {

		const ouro = metal( '#d9a441', .20 ), cobre = metal( '#b5653a', .28 ), aco = metal( '#aeb6c2', .22 ), negro = metal( '#2c2f38', .35 ), h = new THREE.Group(); g.add( h );
		const engr = ( ...a ) => engrenagem( h, ...a );
		poe( h, new THREE.TorusGeometry( .70, .034, 24, 160 ), ouro ); poe( h, new THREE.TorusGeometry( .615, .012, 14, 140 ), ouro, 0, 0, .02 ); const al = new THREE.RingGeometry( .615, .69, 140 ); negro.side = THREE.DoubleSide; poe( h, al, negro, 0, 0, .004 ); for ( let i = 0; i < 60; i ++ ) { const a = i / 60 * 2 * Math.PI, f = i % 5 === 0; poe( h, cx( f ? .014 : .005, f ? .055 : .026, .012, .002 ), f ? ouro : aco, Math.sin( a ) * .652, Math.cos( a ) * .652, .012, 0, 0, - a ); }
		const G1 = engr( 36, .43, .040, ouro, .20, 6 ), G2 = engr( 18, .215, .045, cobre, .3, 5 ), G3 = engr( 24, .287, .036, aco, .24, 5 ), G4 = engr( 12, .145, .05, negro, .36, 0 ); G1.position.set( - .10, - .10, - .055 ); G2.position.set( .345, .325, - .055 ); G3.position.set( - .22, .30, - .11 ); G4.position.set( .33, - .32, - .10 ); for ( const o of [ G1, G2, G3, G4 ] ) poe( o, torno( [ [ 0, - .05 ], [ .03, - .05 ], [ .03, .04 ], [ .018, .05 ], [ 0, .052 ] ] ).rotateX( Math.PI / 2 ), aco );
		const pont = ( ...a ) => ponteiro( h, ...a ); const PH = pont( .40, .05, aceso( '#ffd98a', 3, G.mul( 5 ).add( 1.3 ) ), .075 ), PM = pont( .58, .034, aco, .095 ); poe( h, torno( [ [ 0, 0 ], [ .046, 0 ], [ .046, .06 ], [ .03, .075 ], [ 0, .08 ] ] ).rotateX( Math.PI / 2 ), ouro, 0, 0, .05 );
		const l = new THREE.PointLight( 0xffc46b, 1.2, 3, 1.6 ); l.position.set( 0, 0, - .25 ); l.layers.enable( CAMADA ); h.add( l ); h.position.set( 0, 1.03, 0 ); h.rotation.y = - .35; return { altura: 1.8, flutua: .05, passo: () => { const b = ritmo.n + 1 - Math.exp( - ritmo.fase * 11 ) * Math.cos( ritmo.fase * 26 ), a = b * .14; G1.rotation.z = a; G2.rotation.z = - a * 2 + .09; G3.rotation.z = - a * 1.5; G4.rotation.z = - a * 3; PM.rotation.z = - b * Math.PI / 30; PH.rotation.z = 1.05 - b * Math.PI / 360; } };

	},

	// celular no pau de selfie
	cavalo( g ) {

		const cromo = metal( '#d4d8de', .16 ), preto = couro( '#17171a' ), pl = plastico( '#222327', .4, .3 ), bor = metal( '#3a3d45', .25 ), h = new THREE.Group(); g.add( h );
		poe( h, torno( [ [ 0, 0 ], [ .026, 0 ], [ .029, .015 ], [ .027, .27 ], [ .021, .285 ], [ 0, .285 ] ], .003 ), preto ); for ( let i = 0; i < 7; i ++ ) poe( h, new THREE.TorusGeometry( .0278, .0022, 8, 40 ).rotateX( Math.PI / 2 ), preto, 0, .05 + i * .026, 0 ); poe( h, cil( .010, .010, .008, 24 ).rotateX( Math.PI / 2 ), aceso( '#ff3322', 3, G.mul( 6 ).add( 1 ) ), 0, .245, .026 );
		[ [ .0165, .285, .34 ], [ .0135, .61, .28 ], [ .0105, .875, .24 ] ].forEach( ( [ r1, y, l ] ) => { poe( h, cil( r1, r1, l ), cromo, 0, y + l / 2, 0 ); poe( h, torno( [ [ r1, 0 ], [ r1 + .003, 0 ], [ r1 + .003, .02 ], [ r1, .02 ] ], .001 ), pl, 0, y, 0 ); } );
		const c = new THREE.Group(); c.position.set( 0, 1.135, .01 ); c.rotation.x = - .10; h.add( c ); poe( c, new THREE.SphereGeometry( .024, 28, 20 ), pl ); poe( c, cx( .40, .034, .046, .010 ), pl, 0, .045, .0 ); for ( const s of [ - 1, 1 ] ) poe( c, cx( .024, .11, .05, .009 ), preto, s * .196, .085, .004 );
		const tl = desenho( 760, 1500, ( x, w, k ) => {

			x.fillStyle = '#101218'; x.fillRect( 0, 0, w, k ); const cartao = ( y, a, cor, nick, txt, n ) => { x.fillStyle = '#1d2029'; x.beginPath(); x.roundRect( 34, y, w - 68, a, 34 ); x.fill(); x.fillStyle = cor; x.beginPath(); x.arc( 96, y + 66, 34, 0, 7 ); x.fill(); letra( x, nick, 150, y + 66, 40, '#c9cede', { a: 'left', p: 800 } ); txt.forEach( ( t, i ) => letra( x, t, 66, y + 146 + i * 66, n ?? 50, '#ffffff', { a: 'left', p: 800 } ) ); };
			letra( x, 'AO VIVO', 66, 74, 44, '#ff4a3a', { a: 'left' } ); cartao( 130, 440, '#ff8a1f', 'CAVALO', [ 'Biscoito é melhor', 'que bolacha.', 'Provem o contrário.' ], 68 ); letra( x, '4.812 comentários', 66, 530, 42, '#ff8a1f', { a: 'left' } );
			cartao( 600, 214, '#ff6a5a', 'CriticoDeSofa99', [ 'Discordo.' ] ); cartao( 836, 214, '#8a6bff', 'EuFariaMelhor', [ 'APAGA ISSO' ] ); cartao( 1072, 214, '#ff6a5a', 'xX_Odio_Xx', [ 'não vou responder' ] ); letra( x, '12 pessoas digitando...', w / 2, 1390, 46, '#c9cede', { p: 700 } );

		} );
		const f = new THREE.Group(); f.position.set( 0, .47, .002 ); f.rotation.z = 0; c.add( f ); poe( f, cx( .392, .770, .030, .014 ), bor ); poe( f, cx( .380, .758, .031, .012 ), plastico( '#050506', .1, 1 ) ); const m = new THREE.MeshPhysicalNodeMaterial( { metalness: 0, roughness: .08, clearcoat: 1, clearcoatRoughness: .03 } ), s = texture( tl, uv() ); m.colorNode = vec3( .01 ); m.emissiveNode = s.rgb.mul( G.mul( .5 ).add( 1.5 ) ); poe( f, new THREE.PlaneGeometry( .366, .722 ), m, 0, 0, .0158 );
		poe( f, cx( .11, .11, .010, .02 ), bor, - .11, .29, - .0185 ); for ( const [ a, b ] of [ [ - .132, .312 ], [ - .088, .268 ] ] ) poe( f, cil( .018, .018, .008, 30 ).rotateX( Math.PI / 2 ), plastico( '#08090c', .05, 1 ), a, b, - .024 ); h.position.set( .10, .04, 0 ); h.rotation.set( 0, - .16, .10 ); return { altura: 2.0, flutua: .025 };

	},

	// bastão de luz
	daviangel( g ) {

		const ouro = metal( '#e6bf62', .18 ), branco = plastico( '#f3efe6', .28, .8 ), luz = aceso( '#fff0c2', 14, G.mul( 9 ).add( 9 ) ), h = new THREE.Group(); g.add( h );
		poe( h, cil( .019, .019, 1.02 ), branco, 0, .56, 0 ); for ( const [ y, r ] of [ [ .05, .024 ], [ .30, .023 ], [ .335, .023 ], [ .70, .023 ], [ .735, .023 ], [ 1.05, .025 ] ] ) poe( h, torno( [ [ .018, - .012 ], [ r, - .012 ], [ r + .004, 0 ], [ r, .012 ], [ .018, .012 ] ], .002 ), ouro, 0, y, 0 ); poe( h, torno( [ [ 0, - .06 ], [ .010, - .045 ], [ .026, - .01 ], [ .026, .02 ], [ .019, .03 ] ], .003 ), ouro, 0, .05, 0 );
		poe( h, torno( [ [ .019, 0 ], [ .026, .01 ], [ .034, .05 ], [ .060, .085 ], [ .064, .10 ], [ .05, .11 ], [ 0, .11 ] ], .004 ), ouro, 0, 1.07, 0 ); poe( h, torno( [ [ 0, 0 ], [ .030, .01 ], [ .036, .05 ], [ .036, .36 ], [ .026, .42 ], [ 0, .445 ] ], .012 ), luz, 0, 1.18, 0 ); for ( let i = 0; i < 4; i ++ ) { const a = i * Math.PI / 2 + Math.PI / 4, c = Math.cos( a ), s = Math.sin( a ); poe( h, tubo( [ [ c * .055, 1.17, s * .055 ], [ c * .070, 1.28, s * .070 ], [ c * .062, 1.48, s * .062 ], [ c * .020, 1.655, s * .020 ], [ 0, 1.70, 0 ] ], .0052, 50, 10 ), ouro ); } poe( h, new THREE.OctahedronGeometry( .024 ).scale( .8, 1.5, .8 ), ouro, 0, 1.725, 0 );
		const pena = ( l, w ) => { const s = new THREE.Shape(); s.moveTo( 0, 0 ); s.bezierCurveTo( l * .3, w * .9, l * .8, w * .95, l, w * .15 ); s.bezierCurveTo( l * .8, - w * .3, l * .3, - w * .35, 0, 0 ); return chapa( s, .012, .004, 3 ); }; const asas = []; for ( const s of [ - 1, 1 ] ) { // asa: osso dourado em arco e penas que abrem da ponta para baixo

			const a = new THREE.Group(); a.position.set( s * .036, 1.15, 0 ); if ( s < 0 ) a.rotation.y = Math.PI; h.add( a );
			poe( a, tubo( [ [ - .01, 0, 0 ], [ .055, .075, 0 ], [ .135, .135, 0 ], [ .215, .150, 0 ] ], .0085, 40, 10 ), ouro );
			for ( let i = 0; i < 9; i ++ ) { const t = i / 8, o = poe( a, pena( mix_( .15, .33, t ), mix_( .034, .052, t ) ), branco, mix_( .015, .205, t ), mix_( .012, .145, Math.sqrt( t ) ), - .004 - i * .0045, 0, 0, mix_( - 1.45, .16, t ** 1.15 ) ); o.scale.y = - 1; branco.side = THREE.DoubleSide; }
			for ( let i = 0; i < 7; i ++ ) { const t = i / 6; const o = poe( a, pena( mix_( .075, .15, t ), .030 ), ouro, mix_( .02, .19, t ), mix_( .018, .143, Math.sqrt( t ) ), .008 + i * .0012, 0, 0, mix_( - 1.25, .10, t ) ); o.scale.y = - 1; ouro.side = THREE.DoubleSide; } asas.push( [ a, s ] );

		}
		const pl = new THREE.PointLight( 0xffe2a0, 3, 6, 1.6 ); pl.position.set( 0, 1.4, .2 ); pl.layers.enable( CAMADA ); h.add( pl ); const ha = new THREE.Sprite( new THREE.SpriteNodeMaterial( { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } ) ); { const d = length( uv().sub( .5 ) ).mul( 2 ); ha.material.colorNode = vec4( vec3( 1, .82, .48 ).mul( smoothstep( 1, 0, d ).pow( 3 ) ).mul( G.mul( .35 ).add( .35 ) ), 1 ); } ha.scale.setScalar( 1.3 ); ha.position.set( 0, 1.4, 0 ); h.add( ha );
		h.position.set( 0, .06, 0 ); h.rotation.set( 0, - .2, - .06 ); const r = { altura: 1.85, flutua: .03, asas, halo: ha, passo: () => { pl.intensity = ( 2.2 + 2.4 * ritmo.golpe ) * ( r.forca ?? 1 ); asas.forEach( ( [ a, s ] ) => { a.rotation.z = .16 * Math.exp( - ritmo.fase * 3 ); } ); } }; return r;

	},

	// sem arma: ele acabou de decolar e deixou o estrago
	omnimark( g ) {

		const L = new THREE.TextureLoader(), T = ( f, s ) => { const t = L.load( `${RAIZ}assets/tex/patterned_concrete_pavers/${f}.webp` ); t.wrapS = t.wrapT = THREE.RepeatWrapping; if ( s ) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }, c = T( 'cor', true ), topo = new THREE.MeshPhysicalNodeMaterial( { metalness: 0, roughness: .92 } ), semente = ( () => { let s = 11; return () => ( s = s * 16807 % 2147483647 ) / 2147483647; } )();
		{ const n = normalLocal, p = positionLocal, q = mx_fractal_noise_float( p.mul( 26 ), 3 ), b = texture( c, uv() ).rgb.mul( 1.05 ), quebra = vec3( .36, .33, .29 ).mul( q.mul( .5 ).add( 1 ) ); topo.colorNode = mix( quebra, b, smoothstep( .7, .9, n.z ) ); topo.normalNode = relevo( v => mx_fractal_noise_float( v.mul( 34 ), 3 ).mul( .0030 ), smoothstep( .95, .5, n.z ).mul( .9 ).add( .1 ) ); }
		const caco = ( R, d ) => { const n = 5 + Math.floor( semente() * 3 ), p = []; for ( let i = 0; i < n; i ++ ) { const a = ( i + ( semente() - .5 ) * .6 ) / n * 2 * Math.PI, r = R * ( .72 + semente() * .5 ); p.push( new THREE.Vector2( Math.cos( a ) * r, Math.sin( a ) * r ) ); } const k = chapa( new THREE.Shape( p ), d, .006, 1 ), u0 = semente(), v0 = semente(), P = k.attributes.position, U = k.attributes.uv; for ( let i = 0; i < P.count; i ++ ) U.setXY( i, P.getX( i ) / 1.6 + u0, P.getY( i ) / 1.6 + v0 ); return k; };
		for ( let i = 0; i < 58; i ++ ) { const a = i / 58 * 2 * Math.PI * 3 + semente() * .3, r = .42 + ( i % 3 ) * .24 + semente() * .16, R = .10 + semente() * .10, o = poe( g, caco( R, .055 ), topo ); o.position.set( Math.cos( a ) * r, .02 + ( 1.15 - r ) * .10 + semente() * .05, Math.sin( a ) * r ); o.rotation.set( - Math.PI / 2, 0, 0 ); o.rotateOnWorldAxis( new THREE.Vector3( - Math.sin( a ), 0, Math.cos( a ) ), - ( .25 + ( 1.2 - r ) * .75 + semente() * .35 ) ); }
		const terra = new THREE.MeshPhysicalNodeMaterial( { metalness: 0, roughness: 1, transparent: true, depthWrite: false } ); { const p = positionLocal.xz, r = length( p ), a = p.y.atan( p.x ), n = mx_fractal_noise_float( vec3( p.mul( 5 ), 1 ), 3 ), raio = smoothstep( .10, .0, abs( sin( a.mul( 6.5 ).add( mx_noise_float( vec3( p.mul( 3 ), 4 ) ).mul( 2.6 ) ) ) ).sub( .02 ).mul( r.mul( .8 ).add( .3 ) ) ); terra.colorNode = vec4( mix( vec3( .10, .055, .035 ), vec3( .24, .13, .08 ), n.mul( .5 ).add( .5 ) ), max( smoothstep( .95, .55, r.add( n.mul( .2 ) ) ), raio.mul( smoothstep( 2.1, .9, r ) ).mul( .9 ) ) ); } const ch = poe( g, new THREE.PlaneGeometry( 4.4, 4.4 ).rotateX( - Math.PI / 2 ), terra, 0, .004, 0 ); ch.userData.semSombra = true;
		const no = []; for ( let i = 0; i < 26; i ++ ) { const R = .025 + semente() ** 2 * .10, o = poe( g, caco( R, R * .7 ), topo ), a = semente() * 6.28, r = .40 + semente() * .30; no.push( [ o, Math.cos( a ) * r, Math.sin( a ) * r, semente(), .10 + semente() * .16, semente() * 2 - 1 ] ); }
		const po = new THREE.Sprite( new THREE.SpriteNodeMaterial( { transparent: true, depthWrite: false } ) ); { const h = k => hash( instanceIndex.add( k * 311 ) ), v = fract( time.mul( h( 1 ).mul( .05 ).add( .06 ) ).add( h( 2 ) ) ), a = h( 3 ).mul( 6.283 ), r = h( 4 ).mul( .7 ).add( .15 ).mul( v.mul( .7 ).add( .6 ) ), d = length( uv().sub( .5 ) ).mul( 2 ); po.material.positionNode = vec3( cos( a ).mul( r ), v.mul( 1.5 ).add( .05 ), sin( a ).mul( r ) ); po.material.scaleNode = v.mul( .9 ).add( .35 ); po.material.colorNode = vec4( vec3( .62, .47, .36 ), smoothstep( 1, 0, d ).pow( 1.6 ).mul( smoothstep( 0, .15, v ) ).mul( smoothstep( 1, .4, v ) ).mul( .10 ) ); } po.count = 26; po.frustumCulled = false; po.renderOrder = 6; g.add( po );
		return { altura: 1.7, flutua: 0, passo: t => no.forEach( ( [ o, x, z, f, v, s ] ) => { const k = ( f + t * v * .35 ) % 1; o.position.set( x * ( 1 + k * .5 ), .12 + k * 1.55, z * ( 1 + k * .5 ) ); o.rotation.set( t * s * .9 + f * 9, t * .6 * s + f * 5, f * 7 ); o.scale.setScalar( Math.min( 1, k * 8, ( 1 - k ) * 6 ) ); } ) };

	}

};
