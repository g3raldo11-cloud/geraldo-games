import * as THREE from 'three';
import { texturaCanvas } from '../mundo/recursos';
import { Aleatorio } from '../util';
import { VERTICE_SOLTO_NORMAL, VERTICE_SOLTO_PARS, VERTICE_SOLTO_POS, type CabeloSolto } from './cabelo';

// Pele dos personagens esculpidos. O relevo vem calculado da própria escultura, guardado no espaço do corpo
// (não depende dos triângulos), e gira junto com os ossos. A textura "orm" traz: sombra de fresta, aspereza e
// quanta luz atravessa a carne naquele ponto.

export function materialEsculpido(o: THREE.MeshStandardMaterial, op: { tinge?: THREE.Color; dupla?: boolean } = {}): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    map: o.map, normalMap: o.normalMap, normalMapType: THREE.ObjectSpaceNormalMap, roughnessMap: o.roughnessMap, aoMap: o.roughnessMap,
    roughness: 1, metalness: 0, color: op.tinge ?? new THREE.Color(1, 1, 1), side: op.dupla ? THREE.DoubleSide : THREE.FrontSide,
  });
  for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = 4;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying mat3 vGiro;')
      .replace('#include <skinnormal_vertex>', `#include <skinnormal_vertex>
        #ifdef USE_SKINNING
          vGiro = normalMatrix * mat3( skinMatrix );
        #else
          vGiro = normalMatrix;
        #endif`);
    const luzes = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
      'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );',
      `vec3 atravessa = vec3( 0.42, 0.15, 0.09 ) * gOrm.b;
       vec3 nlMacio = saturate( ( vec3( dot( geometryNormal, directLight.direction ) ) + atravessa ) / ( 1.0 + atravessa ) );
       reflectedLight.directDiffuse += nlMacio * directLight.color * diffuseBRDF * ( 1.0 - F ) * mix( 0.35, 1.0, smoothstep( 0.02, 0.6, gOrm.r ) );`,
    ).replace('reflectedLight.directSpecular += irradiance * specularBRDF', 'reflectedLight.directSpecular += smoothstep( 0.12, 0.7, gOrm.r ) * irradiance * specularBRDF');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying mat3 vGiro;\nvec3 gOrm = vec3( 1.0 );')
      .replace('#include <lights_physical_pars_fragment>', luzes)
      .replace('#include <map_fragment>', '#include <map_fragment>\n gOrm = texture2D( roughnessMap, vRoughnessMapUv ).rgb;')
      .replace('#include <normal_fragment_maps>', `normal = normalize( vGiro * ( texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0 ) );
        #ifdef DOUBLE_SIDED
          normal *= faceDirection;
        #endif`)
      // onde a pele é quase preta (olho oco, fundo da boca) nada reflete, nem com luz em cima
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        float fundo = smoothstep( 0.003, 0.022, max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ) );
        material.specularColor *= fundo; material.specularColorBlended *= fundo; material.specularF90 *= fundo;`);
  };
  m.customProgramCacheKey = () => 'esculpido_v1';
  return m;
}

// fios de cabelo: textura repetida ao longo do cacho (claro e escuro por fio) e brilho em faixa, como cabelo molhado
let fios: THREE.Texture | null = null;
function texturaFios(): THREE.Texture {
  if (fios) return fios;
  const r = new Aleatorio(77);
  fios = texturaCanvas(64, 64, (c) => {
    c.fillStyle = '#808080';
    c.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 90; i++) { const x = r.entre(0, 64), k = r.entre(0, 255) | 0; c.strokeStyle = `rgba(${k},${k},${k},0.5)`; c.lineWidth = r.entre(0.5, 2.2); for (const d of [-64, 0, 64]) { c.beginPath(); c.moveTo(x + d, -2); c.bezierCurveTo(x + d + r.entre(-3, 3), 20, x + d + r.entre(-3, 3), 44, x + d, 66); c.stroke(); } }
  }, false);
  fios.wrapS = fios.wrapT = THREE.RepeatWrapping;
  return fios;
}

// brilho de cabelo (Kajiya-Kay com dois reflexos): uma faixa clara atravessada nos fios, quebrada fio a fio
const BRILHO_FIO = `float faixaFio( vec3 t, vec3 h, float e ) { float d = dot( t, h ); return smoothstep( -1.0, 0.0, d ) * pow( sqrt( max( 0.0, 1.0 - d * d ) ), e ); }
` + THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directSpecular += irradiance * specularBRDF', `
  vec3 tF = normalize( vDirFio + vec3( 1e-5 ) ), hF = normalize( directLight.direction + geometryViewDir ); float desF = ( gFio - 0.5 ) * 0.5;
  float b1 = faixaFio( normalize( tF + geometryNormal * ( desF - 0.10 ) ), hF, 90.0 ), b2 = faixaFio( normalize( tF + geometryNormal * ( desF + 0.16 ) ), hF, 22.0 );
  reflectedLight.directSpecular += directLight.color * saturate( dotNL * 0.75 + 0.25 ) * ( b1 * vec3( 0.050 ) + b2 * vec3( 0.013, 0.0095, 0.0075 ) ) * smoothstep( 0.0, 0.85, gLuzFio );
  reflectedLight.directSpecular += 0.12 * irradiance * specularBRDF`);

// em cada mecha: para onde o fio corre naquele ponto (a malha guarda anéis seguidos, da raiz à ponta)
export function prepararFios(g: THREE.BufferGeometry): void {
  if (g.hasAttribute('dirFio')) return;
  const p = g.getAttribute('position'), uv = g.getAttribute('uv'), n = p.count, d = new Float32Array(n * 3);
  let lados = 1; while (lados < n && Math.abs(uv.getY(lados) - uv.getY(0)) < 1e-4) lados++;
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const prox = i + lados < n && uv.getY(i + lados) > uv.getY(i) ? i + lados : i, ant = i - lados >= 0 && uv.getY(i - lados) < uv.getY(i) ? i - lados : i;
    a.fromBufferAttribute(p, prox).sub(b.fromBufferAttribute(p, ant)); if (a.lengthSq() < 1e-12) a.set(0, -1, 0); a.normalize().toArray(d, i * 3);
  }
  g.setAttribute('dirFio', new THREE.BufferAttribute(d, 3));
}

export function materialCabelo(cor: THREE.ColorRepresentation = 0x0b0908, aspereza = 0.4, solto?: CabeloSolto): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: cor, roughness: aspereza, metalness: 0, vertexColors: true, side: THREE.DoubleSide, bumpMap: texturaFios(), bumpScale: 1.1 });
  m.onBeforeCompile = (sh) => {
    if (solto) {
      sh.uniforms.uQueda = solto.uQueda; sh.uniforms.uAbertura = solto.uAbertura;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERTICE_SOLTO_PARS)
        .replace('#include <beginnormal_vertex>', VERTICE_SOLTO_NORMAL).replace('#include <begin_vertex>', VERTICE_SOLTO_POS);
    }
    // direção do fio, para o brilho correr ao longo dele
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 dirFio; varying vec3 vDirFio;')
      .replace('#include <skinnormal_vertex>', `#include <skinnormal_vertex>
        vec3 dF = dirFio; ${solto ? 'dF = girarFio( dF, raizFio.w );' : ''}
        #ifdef USE_SKINNING
          dF = mat3( skinMatrix ) * dF;
        #endif
        vDirFio = normalMatrix * dF;`);
    // cor do vértice: r = luz que chega na mecha (raiz escura), g = sorteio da mecha
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <color_fragment>', 'float luzFio = vColor.r; gLuzFio = luzFio; gFio = texture2D( bumpMap, vBumpMapUv ).x + ( vColor.g - 0.5 ) * 0.8;\n diffuseColor.rgb *= ( 0.6 + 0.8 * vColor.g ) * ( 0.25 + 0.75 * luzFio );')
      .replace('#include <common>', '#include <common>\nvarying vec3 vDirFio; float gFio = 0.5; float gLuzFio = 1.0;')
      .replace('#include <lights_physical_pars_fragment>', BRILHO_FIO)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= luzFio; reflectedLight.indirectSpecular *= luzFio * luzFio;
        reflectedLight.directDiffuse *= 0.25 + 0.75 * luzFio; reflectedLight.directSpecular *= smoothstep( 0.05, 0.8, luzFio );`);
  };
  m.customProgramCacheKey = () => (solto ? 'cabelo_solto_v3' : 'cabelo_v3');
  return m;
}
