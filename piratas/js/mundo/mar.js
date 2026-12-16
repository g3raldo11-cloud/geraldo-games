// ============================================================
// Mar (shader com reflexo, espuma e águas rasas), céu físico e nuvens.
// waveY(x,z,t) é a altura da onda — usada por barcos e nadadores.
// A mesma fórmula existe no shader (GLSL) para as ondas visuais.
// ============================================================
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { alturaTerreno, MUNDO } from './terreno.js';

export function waveY(x, z, t) {
  return Math.sin(x * 0.045 + t * 1.1) * 0.3 + Math.cos(z * 0.052 + t * 0.9) * 0.25 + Math.sin((x + z) * 0.021 + t * 0.6) * 0.3
    + Math.sin(x * 0.16 + z * 0.12 + t * 1.9) * 0.08;
}

// Direção do sol (única fonte de verdade para céu, luz e brilho no mar)
export const SOL = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 40), THREE.MathUtils.degToRad(215));

// Mapa de alturas do terreno (para águas rasas e espuma no shader do mar)
function mapaDeAlturas() {
  const N = 625, TAM = (MUNDO.raio + 100) * 2, dados = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const h = alturaTerreno((i / (N - 1) - 0.5) * TAM, (j / (N - 1) - 0.5) * TAM);
    dados[j * N + i] = Math.max(0, Math.min(255, ((h + 3) / 9) * 255));
  }
  const t = new THREE.DataTexture(dados, N, N, THREE.RedFormat, THREE.UnsignedByteType);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return { tex: t, tam: TAM };
}

const VERT = /* glsl */`
uniform float uTime;
varying vec3 vW;
#include <fog_pars_vertex>
float waveY(vec2 p, float t) {
  return sin(p.x*0.045+t*1.1)*0.3 + cos(p.y*0.052+t*0.9)*0.25 + sin((p.x+p.y)*0.021+t*0.6)*0.3 + sin(p.x*0.16+p.y*0.12+t*1.9)*0.08;
}
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  wp.y = waveY(wp.xz, uTime);
  vW = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const FRAG = /* glsl */`
uniform float uTime; uniform vec3 uSun; uniform sampler2D uAltura; uniform float uTam;
uniform vec3 uDeep, uShallow, uHorizon, uZenith;
varying vec3 vW;
#include <fog_pars_fragment>
float waveY(vec2 p, float t) {
  return sin(p.x*0.045+t*1.1)*0.3 + cos(p.y*0.052+t*0.9)*0.25 + sin((p.x+p.y)*0.021+t*0.6)*0.3 + sin(p.x*0.16+p.y*0.12+t*1.9)*0.08;
}
void main() {
  float t = uTime; vec2 p = vW.xz;
  float e = 0.7, h = waveY(p,t);
  vec3 n = normalize(vec3(-(waveY(p+vec2(e,0.),t)-h)/e*1.6, 1.0, -(waveY(p+vec2(0.,e),t)-h)/e*1.6));
  // marolas pequenas (somem com a distância para não fazer padrão quadriculado)
  float dist = length(cameraPosition - vW);
  float fadeR = 1.0 / (1.0 + dist*dist*0.00002);
  n.xz += fadeR * ( 0.07*vec2(sin(p.x*0.9+t*1.7+sin(p.y*0.6)), cos(p.y*0.8-t*1.3)) + 0.04*vec2(sin(p.y*2.3+t*2.0), cos(p.x*2.1-t*1.8)) + 0.02*vec2(sin(p.x*5.1+t*3.1), cos(p.y*4.7-t*2.7)));
  n = normalize(n);
  vec3 V = normalize(cameraPosition - vW);
  float fres = 0.02 + 0.98*pow(1.0 - max(dot(n, V), 0.0), 5.0);
  vec3 R = reflect(-V, n);
  vec3 sky = mix(uHorizon, uZenith, pow(clamp(R.y, 0.0, 1.0), 0.45));
  float sd = max(dot(R, uSun), 0.0);
  float spec = pow(sd, 900.0)*9.0 + pow(sd, 60.0)*0.25;
  float hh = texture2D(uAltura, (p / uTam) + 0.5).r * 9.0 - 3.0;     // altura do fundo
  float raso = smoothstep(-3.0, -0.3, hh);
  vec3 base = mix(uDeep, uShallow, raso*0.95);
  base += vec3(0.01,0.05,0.045) * smoothstep(0.0, 0.9, vW.y);          // cristas mais claras
  vec3 col = mix(base, sky, fres) + vec3(1.0,0.95,0.85)*spec;
  // espuma na arrebentação e nas cristas
  float onda = 0.5 + 0.5*sin(t*0.9 + vW.x*0.12 + vW.z*0.09);
  float ruido = 0.5 + 0.5*fadeR*sin(p.x*1.7+t)*sin(p.y*1.9-t*0.8);
  float espuma = smoothstep(0.55, 0.0, abs(hh + 0.05 - onda*0.5)) * (0.5 + 0.5*ruido);
  espuma += smoothstep(0.62, 0.8, vW.y) * ruido * 0.25;
  col = mix(col, vec3(0.95,0.98,1.0), clamp(espuma, 0.0, 0.9));
  float alpha = 1.0 - 0.78*smoothstep(-2.6, -0.2, hh)*(1.0 - fres);
  gl_FragColor = vec4(col, clamp(alpha, 0.2, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export function criarMar(cena) {
  const TAM = 1800, SEG = 280;
  const geo = new THREE.PlaneGeometry(TAM, TAM, SEG, SEG).rotateX(-Math.PI / 2);
  const { tex, tam } = mapaDeAlturas();
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, fog: true, transparent: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 }, uSun: { value: SOL.clone() }, uAltura: { value: tex }, uTam: { value: tam },
      uDeep: { value: new THREE.Color('#06304f') }, uShallow: { value: new THREE.Color('#2bb5b0') },
      uHorizon: { value: new THREE.Color('#9fc7e6') }, uZenith: { value: new THREE.Color('#3f7fc0') },
    }]),
  });
  const mar = new THREE.Mesh(geo, mat); mar.frustumCulled = false; mar.renderOrder = 1;
  cena.add(mar);
  const CEL = TAM / SEG;
  // fundo distante (cor lisa, some no nevoeiro)
  const longe = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#0b4a73' }));
  longe.position.y = -1.6; cena.add(longe);
  return {
    atualizar(t, cx, cz) {
      mar.position.set(Math.round(cx / CEL) * CEL, 0, Math.round(cz / CEL) * CEL);
      longe.position.x = cx; longe.position.z = cz;
      mat.uniforms.uTime.value = t;
    },
  };
}

export function criarCeu(cena, renderer) {
  cena.fog = new THREE.FogExp2('#a9c9e6', 0.0008);
  // céu físico
  const sky = new Sky(); sky.scale.setScalar(5000);
  const u = sky.material.uniforms;
  u.turbidity.value = 2.2; u.rayleigh.value = 2.4; u.mieCoefficient.value = 0.003; u.mieDirectionalG.value = 0.8;
  u.sunPosition.value.copy(SOL);
  // o disco do sol ganha a marca de luz (alfa > 1) e brilha com o pós-processamento
  sky.material.fragmentShader = sky.material.fragmentShader.replace('gl_FragColor = vec4( texColor, 1.0 );', 'gl_FragColor = vec4( texColor, 1.0 + sundisc );');
  cena.add(sky);
  // iluminação por imagem a partir do céu (reflexos nos navios, vidros, pele...)
  const pm = new THREE.PMREMGenerator(renderer);
  const tmp = new THREE.Scene(); const sky2 = new Sky(); sky2.scale.setScalar(5000);
  Object.keys(u).forEach((k) => { sky2.material.uniforms[k].value = u[k].value; });
  tmp.add(sky2);
  cena.environment = pm.fromScene(tmp, 0.02).texture;
  cena.environmentIntensity = 0.45;
  sky2.geometry.dispose(); sky2.material.dispose();

  const hemi = new THREE.HemisphereLight('#cfe4ff', '#6b5d4a', 0.35); cena.add(hemi);
  const sol = new THREE.DirectionalLight('#fff0d8', 2.6);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  const c = sol.shadow.camera; c.left = -70; c.right = 70; c.top = 70; c.bottom = -70; c.near = 10; c.far = 400;
  sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.06;
  sol.shadow.radius = 3; // bordas da sombra suaves
  cena.add(sol, sol.target);
  // eixos da "câmera" do sol: a sombra anda de texel em texel e não tremula
  const eixoX = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), SOL).normalize();
  const eixoY = new THREE.Vector3().crossVectors(SOL, eixoX).normalize();
  const texel = (c.right - c.left) / sol.shadow.mapSize.x;

  // Nuvens volumétricas simples (esferas achatadas macias)
  const nuvens = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.92, fog: false });
  const geo = new THREE.IcosahedronGeometry(1, 2);
  for (let i = 0; i < 30; i++) {
    const g = new THREE.Group(); const n = 5 + (i % 4);
    for (let j = 0; j < n; j++) {
      const m = new THREE.Mesh(geo, mat);
      m.scale.set(16 + ((j * 7 + i) % 11), 6 + ((j * 3) % 5), 12 + ((j * 5) % 7));
      m.position.set(j * 15 - n * 7, ((j % 3) - 1) * 2, ((j * 5) % 9) - 4);
      g.add(m);
    }
    const a = i * 2.399, d = 120 + (i * 97) % 1200;
    g.position.set(Math.cos(a) * d, 140 + (i * 13) % 60, Math.sin(a) * d);
    nuvens.add(g);
  }
  cena.add(nuvens);
  return {
    atualizar(t, jog, camera) {
      sky.position.copy(camera.position);
      nuvens.position.x = Math.sin(t * 0.01) * 80;
      // a luz do sol e a sombra seguem o jogador (presas à grade de texels)
      const px = jog.x, py = Math.max(jog.y, 0), pz = jog.z;
      const a = px * eixoX.x + py * eixoX.y + pz * eixoX.z, b = px * eixoY.x + py * eixoY.y + pz * eixoY.z;
      const da = a - Math.round(a / texel) * texel, db = b - Math.round(b / texel) * texel;
      const tx = px - eixoX.x * da - eixoY.x * db, ty = py - eixoX.y * da - eixoY.y * db, tz = pz - eixoX.z * da - eixoY.z * db;
      sol.position.set(tx + SOL.x * 160, ty + SOL.y * 160, tz + SOL.z * 160);
      sol.target.position.set(tx, ty, tz);
    },
  };
}
