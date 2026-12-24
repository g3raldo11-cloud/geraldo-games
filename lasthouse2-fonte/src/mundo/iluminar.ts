import * as THREE from 'three';
import { COMODOS, GLSL_SONDAS } from './sondas';
import { GLSL_FOCOS, GLSL_VULTOS } from './tinta';
import { comodoEm, type Cenario } from './cenario';

// A luz da casa em quem anda por ela: Pablo, os monstros e os objetos soltos. O material continua sendo o do
// three.js; só a parte das lâmpadas é trocada pelas sondas do cômodo, pelos focos e pela lanterna.

const LUZ = /* glsl */`
{
  mat3 paraMundo = transpose( mat3( viewMatrix ) );
  vec3 pw = paraMundo * ( - vViewPosition ) + cameraPosition, nw = normalize( paraMundo * geometryNormal ), rw = paraMundo * reflect( - geometryViewDir, geometryNormal );
  #ifdef STANDARD
    material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / max( material.dfg.x + material.dfg.y, 1e-3 ) - 1.0 );
  #endif
  gMeu = qMeu;
  IncidentLight luz; luz.visible = true;
  for ( int k = 0; k < 2; k ++ ) {
    float peso = k == 0 ? 1.0 - qQuem.z : qQuem.z; if ( peso < 0.01 ) continue;
    int q = int( k == 0 ? qQuem.x : qQuem.y ); vec4 vista = vistaDosFocos( q, pw );
    irradiance += peso * PI * luzSonda( q, pw + nw * 0.05, nw );
    #ifdef SEM_CUBO
      radiance += peso * 0.7 * luzSonda( q, pw, rw );
    #endif
    for ( int i = 0; i < 4; i ++ ) {
      int j = k * 4 + i, ch = int( qLado[j].w ); if ( ch < 0 ) continue;
      vec3 c = qCanal[k * 9 + ch]; if ( c.r + c.g + c.b < 1e-5 ) continue;
      Raio r = raioDe( qPos[j], qDim[j], qLado[j], pw );
      luz.direction = normalize( ( viewMatrix * vec4( r.L, 0.0 ) ).xyz );
      luz.color = c * ( r.e * PI * vista[i] * peso * sombraVultos( pw + nw * 0.012, r.L, r.d - 0.05, qDim[j].w ) );
      RE_Direct( luz, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
    }
  }
  if ( uLanternaCor.r > 0.0 ) {
    vec3 v = uLanterna.xyz - pw; float d2 = dot( v, v ); vec3 L = v / sqrt( d2 ); float e = facho( L, d2 );
    if ( e > 1e-5 ) {
      gPula = 0; e *= sombraVultos( pw + nw * 0.012, L, sqrt( d2 ) - 0.1, 26.0 ); gPula = - 1;
      luz.direction = normalize( ( viewMatrix * vec4( L, 0.0 ) ).xyz ); luz.color = uLanternaCor * ( e * PI );
      RE_Direct( luz, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
    }
  }
  for ( int i = 0; i < 2; i ++ ) if ( uSoltaCor[i].r + uSoltaCor[i].g + uSoltaCor[i].b > 0.0 ) {
    vec3 v = uSolta[i].xyz - pw; float d2 = dot( v, v ), x = d2 / ( uSolta[i].w * uSolta[i].w ); if ( x > 1.0 ) continue;
    luz.direction = normalize( ( viewMatrix * vec4( v, 0.0 ) ).xyz ); luz.color = uSoltaCor[i] * ( PI * ( 1.0 - x ) * ( 1.0 - x ) / ( d2 + 0.03 ) );
    RE_Direct( luz, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  }
  #ifndef SEM_CUBO
    radiance += textureLod( qCubo, rw, roughnessFactor * 6.0 ).rgb * qCuboForca;
  #endif
  #ifdef USE_CLEARCOAT
    #ifdef SEM_CUBO
      clearcoatRadiance += radiance;
    #else
      clearcoatRadiance += textureLod( qCubo, rw, 0.6 ).rgb * qCuboForca;
    #endif
  #endif
  gMeu = - 1;
}`;

const PARS = `
${GLSL_SONDAS}
${GLSL_VULTOS}
${GLSL_FOCOS}
uniform vec3 qQuem, qCanal[18]; uniform vec4 qPos[8], qDim[8], qLado[8]; uniform int qMeu; uniform samplerCube qCubo; uniform float qCuboForca;
`;

// Quem é iluminado: guarda em que cômodo está e o de onde acabou de sair (a luz passa de um para o outro sem pulo)
export class Iluminado {
  private agora = -1;
  private antes = 0;
  private resto = 0;
  readonly u: Record<string, THREE.IUniform>;
  constructor(private c: Cenario) {
    this.u = {
      qQuem: { value: new THREE.Vector3() }, qCanal: { value: new Float32Array(54) }, qPos: { value: new Float32Array(32) }, qDim: { value: new Float32Array(32) },
      qLado: { value: new Float32Array(32) }, qMeu: { value: -1 }, qCubo: { value: c.uniformesDe('quarto').tCubo.value }, qCuboForca: { value: 0 },
    };
  }
  get comodo(): number { return Math.max(0, this.agora); }
  atualizar(dt: number, x: number, z: number): void {
    const n = comodoEm(x, z), u = this.u, c = this.c;
    if (this.agora < 0) { this.agora = this.antes = n; this.resto = 0; } else if (n !== this.agora) { this.antes = this.agora; this.agora = n; this.resto = 1; }
    this.resto = Math.max(0, this.resto - dt / 0.3);
    u.qQuem.value.set(this.agora, this.antes, this.resto);
    [this.agora, this.antes].forEach((q, k) => {
      (u.qCanal.value as Float32Array).set(c.canaisTodos.subarray(q * 27, q * 27 + 27), k * 27);
      for (const [de, para] of [['uFocoPos', 'qPos'], ['uFocoDim', 'qDim'], ['uFocoLado', 'qLado']] as const) (u[para].value as Float32Array).set((c.focosTodos[de].value as Float32Array).subarray(q * 16, q * 16 + 16), k * 16);
    });
    const r = c.uniformesDe(COMODOS[this.agora]);
    u.qCubo.value = r.tCubo.value; u.qCuboForca.value = r.uCuboForca.value;
  }
}

const feitos = new WeakSet<THREE.Material>();
export function iluminar(raiz: THREE.Object3D, c: Cenario, quem: Iluminado): void {
  raiz.traverse((o) => {
    const ms = (o as THREE.Mesh).material;
    for (const m of (Array.isArray(ms) ? ms : [ms]) as THREE.MeshStandardMaterial[]) {
      if (!m?.isMeshStandardMaterial || feitos.has(m)) continue;
      feitos.add(m);
      const antes = m.onBeforeCompile, chave = m.customProgramCacheKey.call(m), semCubo = !c.q.reflexo;
      m.onBeforeCompile = (sh, r) => {
        antes.call(m, sh, r);
        Object.assign(sh.uniforms, c.comuns, quem.u);
        sh.fragmentShader = (semCubo ? '#define SEM_CUBO\n' : '') + sh.fragmentShader
          .replace('#include <lights_physical_pars_fragment>', PARS + '#include <lights_physical_pars_fragment>')
          .replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\n' + LUZ);
        // materiais que já trocaram o trecho das luzes: a parte da casa entra antes da função principal
        if (!sh.fragmentShader.includes('uniform vec3 qQuem')) sh.fragmentShader = sh.fragmentShader.replace('void main() {', PARS + 'void main() {');
      };
      m.customProgramCacheKey = () => `${chave}|casa_v1${semCubo ? '|s' : ''}`;
      m.needsUpdate = true;
    }
  });
}
