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
  vec4 vista[2];
  for ( int k = 0; k < qSalas; k ++ ) {
    float peso = k == 0 ? 1.0 - qQuem.z : qQuem.z; int q = int( k == 0 ? qQuem.x : qQuem.y ); vista[k] = vistaDosFocos( q, pw ) * peso;
    irradiance += peso * PI * luzSonda( q, pw + nw * 0.05, nw );
    #ifdef SEM_CUBO
      radiance += peso * 0.7 * luzSonda( q, pw, rw );
    #endif
  }
  // todas as luzes num laço só (ver tinta.ts): lâmpadas do cômodo, lanterna, soltas e, na passagem, as do outro cômodo
  int qtd = qSalas > 1 ? 11 : uLuzes;
  for ( int i = 0; i < qtd; i ++ ) {
    vec3 c, L; float e, kk = 0.0, longe = 0.0; gPula = - 1;
    if ( i < 4 || i > 6 ) {
      int k = i < 4 ? 0 : 1, j = i < 4 ? i : i - 3, ch = int( qLado[j].w ); if ( ch < 0 ) continue;
      c = qCanal[k * 9 + ch]; if ( c.r + c.g + c.b < 1e-5 ) continue;
      Raio r = raioDe( qPos[j], qDim[j], qLado[j], pw ); L = r.L; e = r.e * vista[k][j - k * 4]; kk = qDim[j].w; longe = r.d - 0.05;
    } else if ( i == 4 ) {
      c = uLanternaCor; if ( c.r <= 0.0 ) continue;
      vec3 v = uLanterna.xyz - pw; float d2 = dot( v, v ), d = sqrt( d2 ); L = v / d; e = facho( L, d2 ); if ( e <= 1e-5 ) continue;
      gPula = 0; kk = 26.0; longe = d - 0.1;
    } else {
      c = uSoltaCor[i - 5]; if ( c.r + c.g + c.b <= 0.0 ) continue;
      vec4 o = uSolta[i - 5]; vec3 v = o.xyz - pw; float d2 = dot( v, v ), x = d2 / ( o.w * o.w ); if ( x > 1.0 ) continue;
      L = v / sqrt( d2 ); e = ( 1.0 - x ) * ( 1.0 - x ) / ( d2 + 0.03 );
    }
    if ( kk > 0.0 ) e *= sombraVultos( pw + nw * 0.012, L, longe, kk ); // a luz solta não faz sombra em ninguém
    luz.direction = normalize( ( viewMatrix * vec4( L, 0.0 ) ).xyz ); luz.color = c * ( e * PI );
    RE_Direct( luz, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  }
  gPula = - 1;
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
uniform vec3 qQuem, qCanal[18]; uniform vec4 qPos[8], qDim[8], qLado[8]; uniform int qMeu, qSalas; uniform samplerCube qCubo; uniform float qCuboForca;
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
      qLado: { value: new Float32Array(32) }, qMeu: { value: -1 }, qSalas: { value: 1 }, qCubo: { value: c.uniformesDe('quarto').tCubo.value }, qCuboForca: { value: 0 },
    };
  }
  get comodo(): number { return Math.max(0, this.agora); }
  atualizar(dt: number, x: number, z: number): void {
    const n = comodoEm(x, z), u = this.u, c = this.c;
    if (this.agora < 0) { this.agora = this.antes = n; this.resto = 0; } else if (n !== this.agora) { this.antes = this.agora; this.agora = n; this.resto = 1; }
    this.resto = Math.max(0, this.resto - dt / 0.3);
    u.qQuem.value.set(this.agora, this.antes, this.resto);
    u.qSalas.value = this.resto > 0.01 ? 2 : 1;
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
