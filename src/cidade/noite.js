// Brilhos que somam luz: halo dos postes, luz de loja na calçada e poeira que pula na batida.
import * as THREE from 'three/webgpu';
import { attribute, vec2, vec3, vec4, float, uv, exp, fract, sin, cos, smoothstep, length, max, positionGeometry, cameraPosition, cameraViewMatrix, instanceIndex, hash, mix, abs, uniform, positionWorld, step } from 'three/tsl';
import { C } from './luz.js';

const base = o => Object.assign( new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide } ), o ), folha = ( g, m, n ) => { const o = new THREE.InstancedBufferGeometry(); o.index = g.index; for ( const k in g.attributes ) o.setAttribute( k, g.attributes[ k ] ); o.instanceCount = n; const q = new THREE.Mesh( o, m ); q.frustumCulled = false; q.castShadow = q.receiveShadow = false; return q; };
const deLado = () => { const M = cameraViewMatrix; return { x: vec3( M.element( 0 ).x, M.element( 1 ).x, M.element( 2 ).x ), y: vec3( M.element( 0 ).y, M.element( 1 ).y, M.element( 2 ).y ) }; };

/** halo macio em volta de cada lâmpada acesa */
export function halos( lampadas ) {

	const m = base(), P = attribute( 'onde', 'vec3' ), L = deLado(), g = exp( fract( C.batida.add( hash( instanceIndex ).mul( .5 ).step( .25 ).mul( .5 ) ) ).mul( - 4 ) ), t = float( 1.7 ).mul( g.mul( .16 ).add( .92 ) ), olha = cameraPosition.sub( P ); m.positionNode = P.add( olha.div( olha.length().max( .1 ) ).mul( .3 ) ).add( L.x.mul( positionGeometry.x.mul( t ) ) ).add( L.y.mul( positionGeometry.y.mul( t ) ) );
	const d = length( uv().sub( .5 ) ).mul( 2 ), b = exp( d.mul( d ).mul( - 9 ) ).mul( .30 ).add( exp( d.mul( - 3.4 ) ).mul( .16 ) ).mul( smoothstep( 1, .6, d ) ); m.colorNode = vec4( vec3( 1, .68, .36 ).mul( b ).mul( C.poste ).mul( C.noite.mul( .8 ).add( .2 ) ), 1 );
	const q = folha( new THREE.PlaneGeometry( 1, 1 ), m, lampadas.length ); q.geometry.setAttribute( 'onde', new THREE.InstancedBufferAttribute( new Float32Array( lampadas.flat() ), 3 ) ); q.renderOrder = 6; q.name = 'halos'; return q;

}

/** poeira em volta de quem anda: de dia brilha contra o sol, à noite pega a cor dos postes; no golpe ela sobe */
export function poeira( n ) {

	const m = base(), i = float( instanceIndex ), h = k => hash( i.mul( 7 ).add( k ) ), CX = uniform( 26 ), L = deLado(), gira = C.tempo.mul( h( 5 ).mul( .25 ).add( .08 ) ), solto = vec3( h( 1 ).mul( CX ).add( gira.mul( 1.6 ) ), 0, h( 2 ).mul( CX ).add( gira.sin().mul( 1.2 ) ) ), rel = solto.xz.sub( C.centro.xz ), wrap = rel.sub( rel.div( CX ).floor().mul( CX ) ).sub( CX.mul( .5 ) );
	const f = fract( C.batida.add( h( 4 ).mul( .12 ) ) ), pulo = f.mul( f.oneMinus() ).mul( exp( f.mul( - 2 ) ) ).mul( 1.5 ), y = h( 3 ).mul( h( 3 ) ).mul( 3.2 ).add( pulo.mul( h( 6 ).mul( .5 ).add( .3 ) ) ).add( sin( gira.mul( 3 ).add( i ) ).mul( .12 ) ), c = vec3( wrap.x.add( C.centro.x ), C.centro.y.sub( .95 ).add( y ), wrap.y.add( C.centro.z ) ), t = h( 7 ).mul( .016 ).add( .008 );
	m.positionNode = c.add( L.x.mul( positionGeometry.x.mul( t ) ) ).add( L.y.mul( positionGeometry.y.mul( t ) ) ); const d = length( uv().sub( .5 ) ).mul( 2 ), dir = positionWorld.sub( cameraPosition ).normalize(), contra = max( dir.dot( C.sol ), 0 ).pow( 4 ).mul( 1.4 ).add( .12 ), borda = smoothstep( 13, 8, length( wrap ) );
	m.colorNode = vec4( mix( vec3( C.forcaSol ).mul( .10 ).mul( contra ), vec3( .30, .19, .09 ).mul( C.poste ), C.noite ).mul( smoothstep( 1, .1, d ) ).mul( borda ).mul( exp( f.mul( - 3 ) ).mul( .8 ).add( .5 ) ), 1 );
	const q = folha( new THREE.PlaneGeometry( 1, 1 ), m, n ); q.renderOrder = 6; q.name = 'poeira'; return q;

}

/** luz que vaza das lojas abertas para a calçada (malha pronta do gerador: uv.x de lado a lado, uv.y da porta para fora) */
export function materialVaza( ponto ) { const m = base( { polygonOffset: true, polygonOffsetFactor: - 3, polygonOffsetUnits: - 3 } ), p = ponto(), u = p.uv.z, v = p.uv.w, g = exp( fract( C.batida.add( step( .5, p.alt.w ).mul( .5 ) ) ).mul( - 5 ) ); m.positionNode = p.posicao; m.colorNode = vec4( p.tinta.rgb.mul( smoothstep( 0, .28, u ).mul( smoothstep( 1, .72, u ) ) ).mul( v.oneMinus().pow( 1.7 ) ).mul( C.janela.mul( C.janela ) ).mul( C.noite ).mul( g.mul( .5 ).add( .75 ) ).mul( .55 ), 1 ); void cos; void abs; void vec2; return m; }
