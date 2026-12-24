import { COMODOS, GLSL_SONDAS } from './sondas';

// Os shaders da casa. A luz já foi calculada antes (reflexões entre as paredes, sombras macias) e aqui ela só
// é somada, lâmpada por lâmpada, com a cor e a força de agora. Por cima vão o relevo, o brilho, as sombras de
// quem anda pela casa e a lanterna.

export const MAX_VULTOS = 3, MAX_CAPSULAS = 30;

// sombras de quem se mexe: cada corpo é um punhado de cápsulas (ideia do Inigo Quilez). Saem macias, sem mapa
// de sombra e sem redesenhar ninguém
export const GLSL_VULTOS = /* glsl */`
uniform vec4 uCaps[${MAX_CAPSULAS * 2}];
uniform vec4 uVulto[${MAX_VULTOS}];
uniform vec2 uVultoFaixa[${MAX_VULTOS}];
uniform int uVultos;
int gMeu = - 1, gPula = - 1; // gMeu: o corpo que está sendo pintado (a sombra dele nele mesmo é mais fina); gPula: quem não conta
float sombraCapsula( vec3 ro, vec3 rd, vec3 a, vec3 b, float r, float k, float longe ) {
  vec3 ba = b - a, oa = ro - a;
  float oad = dot( oa, rd ), dba = dot( rd, ba ), baba = dot( ba, ba ), oaba = dot( oa, ba );
  vec2 th = vec2( - oad * baba + dba * oaba, oaba - oad * dba ) / max( baba - dba * dba, 1e-5 );
  th.x = max( th.x, 1e-3 ); th.y = clamp( th.y, 0.0, 1.0 );
  if ( th.x > longe ) return 1.0;
  float d = length( a + ba * th.y - ro - rd * th.x ) - r, s = clamp( k * d / th.x + 0.5, 0.0, 1.0 );
  return s * s * ( 3.0 - 2.0 * s );
}
float sombraVultos( vec3 p, vec3 L, float longe, float k ) {
  float s = 1.0;
  for ( int v = 0; v < uVultos; v ++ ) {
    if ( v == gPula ) continue;
    float enc = v == gMeu ? 0.66 : 1.0;
    vec3 o = uVulto[v].xyz - p; float R = uVulto[v].w, t = dot( o, L ), fora = R + max( t, 0.0 ) * 0.5 / k;
    if ( R <= 0.0 || t < - R || dot( o, o ) - t * t > fora * fora ) continue;
    int i = int( uVultoFaixa[v].x ), f = int( uVultoFaixa[v].y );
    for ( ; i < f; i ++ ) s = min( s, sombraCapsula( p, L, uCaps[i * 2].xyz, uCaps[i * 2 + 1].xyz, uCaps[i * 2].w * enc, k, longe ) );
  }
  return s;
}
float frestaVultos( vec3 p, vec3 n ) {
  float s = 1.0;
  for ( int v = 0; v < uVultos; v ++ ) {
    vec3 o = uVulto[v].xyz - p; float R = uVulto[v].w + 0.55;
    if ( uVulto[v].w <= 0.0 || dot( o, o ) > R * R ) continue;
    int i = int( uVultoFaixa[v].x ), f = int( uVultoFaixa[v].y );
    for ( ; i < f; i ++ ) {
      vec3 a = uCaps[i * 2].xyz, ba = uCaps[i * 2 + 1].xyz - a, pa = p - a; float r = uCaps[i * 2].w;
      vec3 d = pa - ba * clamp( dot( pa, ba ) / max( dot( ba, ba ), 1e-5 ), 0.0, 1.0 ); float l = max( length( d ), r );
      s *= 1.0 - max( 0.0, dot( - d, n ) ) * r * r / ( l * l * l );
    }
  }
  return s;
}`;

// focos (lâmpadas com lugar certo), lanterna e a luz solta que os monstros trazem
export const GLSL_FOCOS = /* glsl */`
uniform vec4 uLanterna, uLanternaDir; uniform vec3 uLanternaCor;
uniform vec4 uSolta[2]; uniform vec3 uSoltaCor[2];
struct Raio { vec3 L; float e; float d; };
Raio raioDe( vec4 pos, vec4 dim, vec4 lado, vec3 p ) {
  if ( pos.w > 1.5 ) return Raio( pos.xyz, dim.x, 100.0 );
  vec3 v = pos.xyz - p; float d2 = max( dot( v, v ), 1e-4 ), d = sqrt( d2 ); vec3 L = v / d;
  float e = dim.x / max( d2, 0.004 );
  if ( pos.w > 0.5 ) e *= max( - dot( L, lado.xyz ), 0.0 );
  return Raio( L, e, d );
}
// o miolo do facho, uma sobra fraca em volta, e um alcance que não estoura de perto nem some de longe
float facho( vec3 L, float d2 ) { float c = dot( - L, uLanternaDir.xyz ), m = smoothstep( uLanterna.w, uLanternaDir.w, c ); return ( m * m * 0.94 + 0.06 * smoothstep( 0.2, 0.95, c ) ) / ( d2 * 0.32 + 0.9 ); }
float brilhoGGX( float a, vec3 n, vec3 v, vec3 l, out float vh ) {
  vec3 h = normalize( v + l ); float nh = max( dot( n, h ), 0.0 ), nv = max( dot( n, v ), 1e-3 ), nl = max( dot( n, l ), 1e-3 ); vh = max( dot( v, h ), 0.0 );
  float a2 = a * a, d = nh * nh * ( a2 - 1.0 ) + 1.0;
  return a2 / ( d * d ) * 0.5 / ( nl * sqrt( nv * nv * ( 1.0 - a2 ) + a2 ) + nv * sqrt( nl * nl * ( 1.0 - a2 ) + a2 ) );
}`;

const VERT = /* glsl */`
in vec2 uv0; in vec4 cor; in vec4 dad;
#ifdef LUZ_PRONTA
in vec2 uv1; out vec2 vU1;
#endif
#ifdef INSTANCIA
in vec4 lugar; in vec4 lugar2;
#endif
uniform float uTempo;
out vec3 vPos, vNor; out vec2 vU0; out vec4 vCor, vDad;
void main() {
  vec3 p = position.xyz; vec3 n = normal.xyz;
  vec4 w = modelMatrix * vec4( p, 1.0 ); mat3 g = mat3( modelMatrix );
  vU0 = uv0 / 4096.0;
  #ifdef INSTANCIA
    // lugar: x, z, altura do chão, escala; lugar2: seno e cosseno do giro, fase do vento, dobra
    float h = w.y; vec2 vento = vec2( sin( uTempo * 0.7 + lugar2.z ) + 0.5 * sin( uTempo * 1.9 + lugar2.z * 2.3 + h ), cos( uTempo * 0.53 + lugar2.z * 1.7 ) ) * lugar2.w * h * h;
    if ( dad.x > 17.5 ) vento += 0.035 * vec2( sin( uTempo * 3.1 + w.x * 5.0 + lugar2.z ), cos( uTempo * 2.7 + w.z * 5.0 ) );
    mat2 r = mat2( lugar2.y, lugar2.x, - lugar2.x, lugar2.y );
    w.xz += vento; w.xyz *= lugar.w; w.xz = r * w.xz + lugar.xy; w.y += lugar.z;
    n = g * n; n.xz = r * n.xz; vNor = n;
  #else
    vNor = g * n;
  #endif
  #ifdef LUZ_PRONTA
    vU1 = uv1;
  #endif
  if ( dad.y > 7.5 && dad.y < 8.5 ) {
    // roupa no varal: presa em cima, solta embaixo
    float solto = max( 0.0, 1.75 - w.y ), fase = w.x * 1.7;
    w.z += solto * ( 0.10 * sin( uTempo * 0.9 + fase ) + 0.05 * sin( uTempo * 2.3 + fase * 2.0 + w.y * 3.0 ) + 0.05 );
  }
  vPos = w.xyz; vCor = vec4( 2.5 * cor.rgb * cor.rgb, cor.a ); vDad = dad;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = /* glsl */`
precision highp sampler2DArray;
in vec3 vPos, vNor; in vec2 vU0; in vec4 vCor, vDad;
#ifdef LUZ_PRONTA
in vec2 vU1; uniform sampler2D tLuzA, tLuzB, tLuzC;
#endif
out vec4 saida;
uniform sampler2DArray tCor, tRel;
#if defined( LUZ_PRONTA ) || defined( INSTANCIA )
  #define NQ 1
#else
  #define NQ ${COMODOS.length}
#endif
uniform vec3 uCanal[9 * NQ]; uniform vec4 uFocoPos[4 * NQ], uFocoDim[4 * NQ], uFocoLado[4 * NQ]; // em uFocoLado.w: o canal
uniform vec3 uEmite[10];
uniform samplerCube tCubo; uniform vec3 uCuboPos, uCuboMin, uCuboMax; uniform float uCuboForca, uCuboMedia;
uniform vec4 uNeblina; uniform vec3 uCeuTopo; uniform float uTempo;
uniform int uComodo;
#ifndef LUZ_PRONTA
${GLSL_SONDAS}
#endif
${GLSL_VULTOS}
${GLSL_FOCOS}
float lum( vec3 c ) { return dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); }
#if defined( CHAO ) || defined( INSTANCIA )
float sorteio( vec2 p ) { p = fract( p * vec2( 123.34, 345.45 ) ); p += dot( p, p + 34.345 ); return fract( p.x * p.y ); }
float nuvem( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( sorteio( i ), sorteio( i + vec2( 1, 0 ) ), f.x ), mix( sorteio( i + vec2( 0, 1 ) ), sorteio( i + vec2( 1, 1 ) ), f.x ), f.y ); }
#endif
#ifdef CHAO
uniform float uEstrada[18];
float meioDaEstrada( float z ) { float t = clamp( ( z - 2.0 ) / 4.0, 0.0, 16.99 ); int i = int( t ); float f = t - float( i ); f = f * f * ( 3.0 - 2.0 * f ) * 0.35 + f * 0.65; return mix( uEstrada[i], uEstrada[i + 1], f ); }
#endif
#if ! defined( LUZ_PRONTA ) && ! defined( INSTANCIA )
// em que cômodo está este pedaço de porta ou cortina (as portas pegam a luz dos dois lados)
int comodoDe( vec3 p ) {
  if ( p.z > 1.87 ) return 4; if ( p.z < - 4.67 ) return 5;
  if ( p.x < - 7.07 || p.x > 2.17 ) return p.z > - 1.4 ? 4 : 5;
  if ( p.x > - 2.17 ) return p.z > - 1.87 ? 0 : ( p.x < 0.37 ? 2 : 5 );
  return p.x < - 3.37 ? 3 : 1;
}
#endif
void main() {
  #ifdef CHAO
    vec2 uvc = vPos.xz / 2.6; vec4 tc = texture( tCor, vec3( uvc, 14.0 ) ); vec3 tr = texture( tRel, vec3( uvc, 14.0 ) ).rgb;
    float grande = nuvem( vPos.xz * 0.33 ) * 0.6 + nuvem( vPos.xz * 1.1 + 7.0 ) * 0.4;
    vec2 foraCasa = max( vec2( - 7.4 - vPos.x, vPos.x - 3.0 ), 0.0 ) + max( vec2( - 6.2 - vPos.z, vPos.z - 5.4 ), 0.0 );
    float ex = vPos.z < 2.0 ? 9.0 : abs( vPos.x - meioDaEstrada( vPos.z ) ), longe = max( foraCasa.x, foraCasa.y );
    float mato = smoothstep( 0.35, 0.75, grande + smoothstep( 0.5, 7.0, longe ) * 0.55 - 0.25 ) * smoothstep( 1.3, 2.3, ex + ( grande - 0.5 ) * 0.9 );
    vec2 u2 = mat2( 0.83, 0.56, - 0.56, 0.83 ) * vPos.xz / 3.0; tc = mix( tc, texture( tCor, vec3( u2, 15.0 ) ), mato ); tr = mix( tr, texture( tRel, vec3( u2, 15.0 ) ).rgb, mato );
    // marca dos pneus: dois sulcos mais fundos, mais escuros e um pouco úmidos
    float sulco = smoothstep( 0.30, 0.10, abs( ex - 0.72 ) ) * smoothstep( 2.0, 6.0, vPos.z ) * ( 0.65 + 0.35 * nuvem( vPos.xz * vec2( 2.0, 0.6 ) ) );
    vec3 alb = tc.rgb * mix( 0.78, 1.18, grande ) * ( 1.0 - 0.42 * sulco ); tr.b *= 1.0 - 0.3 * sulco; float metal = 0.0, rel = 1.0, asp = 1.0;
  #else
    vec4 tc = texture( tCor, vec3( vU0, vDad.x ) );
    #ifdef ALFA
      if ( tc.a < 0.45 ) discard;
    #endif
    vec3 tr = texture( tRel, vec3( vU0, vDad.x ) ).rgb, alb = tc.rgb * vCor.rgb; float metal = vCor.a, rel = vDad.w * 3.0 / 255.0, asp = vDad.z * 3.0 / 255.0;
  #endif
  vec3 V = cameraPosition - vPos; float dv = length( V ); V /= dv;
  vec3 Ng = normalize( vNor ) * ( gl_FrontFacing ? 1.0 : - 1.0 ), N = Ng;
  // relevo: a direção da textura na superfície sai das derivadas (não precisa guardar tangente)
  { vec3 q0 = dFdx( vPos ), q1 = dFdy( vPos );
    #ifdef CHAO
      vec2 s0 = dFdx( uvc ), s1 = dFdy( uvc );
    #else
      vec2 s0 = dFdx( vU0 ), s1 = dFdy( vU0 );
    #endif
    vec3 a = cross( q1, Ng ), b = cross( Ng, q0 ), T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y; float m = max( dot( T, T ), dot( B, B ) );
    if ( m > 0.0 ) { m = inversesqrt( m ); vec2 r = ( tr.rg * 2.0 - 1.0 ) * rel; N = normalize( T * ( m * r.x ) - B * ( m * r.y ) + Ng * sqrt( max( 0.04, 1.0 - min( 0.96, dot( r, r ) ) ) ) ); } }
  if ( dot( N, V ) < 0.02 ) N = normalize( N + V * ( 0.02 - dot( N, V ) ) );
  float rug = clamp( tr.b * asp, 0.05, 1.0 );
  // relevo mais fino que um pixel vira brilho espalhado, em vez de pontinhos piscando
  { vec3 dx = dFdx( N ), dy = dFdy( N ); float r2 = rug * rug; rug = sqrt( sqrt( min( 1.0, r2 * r2 + min( 0.18, 0.5 * ( dot( dx, dx ) + dot( dy, dy ) ) ) ) ) ); }
  float a = rug * rug;
  vec3 F0 = mix( vec3( 0.04 ), min( alb, vec3( 1.0 ) ), metal ), difusa = vec3( 0.0 ), espec = vec3( 0.0 );
  #ifdef LUZ_PRONTA
    const int q = 0; float lm[9]; vec3 la = texture( tLuzA, vU1 ).rgb, lb = texture( tLuzB, vU1 ).rgb, lc = texture( tLuzC, vU1 ).rgb;
    lm[0] = la.r; lm[1] = la.g; lm[2] = la.b; lm[3] = lb.r; lm[4] = lb.g; lm[5] = lb.b; lm[6] = lc.r; lm[7] = lc.g; lm[8] = 0.0;
    for ( int i = 0; i < 8; i ++ ) difusa += uCanal[q * 9 + i] * lm[i];
  #else
    vec3 onde = vPos + Ng * 0.09;
    #ifdef INSTANCIA
      // dentro da copa é escuro: a folhagem varia de tufo em tufo
      float tufo = 0.25 + 0.95 * nuvem( vPos.xy * 1.9 + vPos.zz * 1.3 ) * nuvem( vPos.zy * 0.8 + 3.0 ); alb *= mix( 1.0, tufo, smoothstep( 1.5, 5.0, vPos.y ) );
      const int q = 0; vec4 vista = vec4( 0.32, 0.8, 0.8, 0.3 );
      difusa = luzSonda( uComodo, onde, N ) * ( 0.42 + 0.2 * smoothstep( 0.0, 3.0, vPos.y ) );
    #else
      int q = comodoDe( onde ); vec4 vista = vistaDosFocos( q, onde );
      difusa = luzSonda( q, onde, N );
    #endif
  #endif
  float ao = frestaVultos( vPos, Ng );
  #if ! defined( CHAO ) && ! defined( INSTANCIA )
    // pano no varal: as dobras que caem dos pregadores
    if ( vDad.y > 7.5 ) { float x = vPos.x * 7.0 + sin( vPos.y * 2.1 + vPos.x * 1.3 ) * 0.5, cai = smoothstep( 0.35, 1.7, vPos.y ), fundo = 0.5 + 0.5 * sin( x + 0.6 * sin( x * 2.3 + 1.0 ) ); difusa *= mix( 0.86, 0.34 + 0.8 * fundo, 0.45 + 0.4 * cai ); }
  #endif
  difusa *= ao;
  float sombraMaior = 1.0;
  for ( int i = 0; i < 4; i ++ ) {
    int k = q * 4 + i; int ch = int( uFocoLado[k].w ); if ( ch < 0 ) continue;
    vec3 c = uCanal[q * 9 + ch]; if ( c.r + c.g + c.b < 1e-5 ) continue;
    Raio r = raioDe( uFocoPos[k], uFocoDim[k], uFocoLado[k], vPos ); float ng = dot( Ng, r.L );
    #ifdef LUZ_PRONTA
      if ( ng <= 0.0 ) continue;
      // na sombra dos móveis só chega luz rebatida, que não tem direção
      float reto = min( lm[ch], r.e * ng ) / max( ng, 0.06 ) * smoothstep( 0.08, 0.55, lm[ch] / max( r.e * ng, 1e-7 ) );
    #else
      float reto = r.e * vista[i];
    #endif
    if ( reto < 1e-6 ) continue;
    float s = sombraVultos( vPos + Ng * 0.012, r.L, r.d - 0.05, uFocoDim[k].w ), nl = max( dot( N, r.L ), 0.0 );
    #ifdef LUZ_PRONTA
      difusa += c * reto * ( nl * s - ng * ao );
    #else
      difusa += c * reto * nl * s;
    #endif
    // brilho: numa tela ou janela, o ponto do retângulo mais perto do reflexo
    vec3 L = r.L; float a2 = a;
    if ( uFocoPos[k].w < 1.5 ) {
      vec3 R = reflect( - V, N ), ln = uFocoLado[k].xyz; float den = dot( R, ln );
      if ( uFocoPos[k].w > 0.5 ) { if ( den < - 0.01 ) { vec3 e = normalize( vec3( ln.z, 0.0, - ln.x ) ), x = vPos + R * ( dot( uFocoPos[k].xyz - vPos, ln ) / den ) - uFocoPos[k].xyz; L = normalize( uFocoPos[k].xyz + e * clamp( dot( x, e ), - uFocoDim[k].y, uFocoDim[k].y ) + vec3( 0, 1, 0 ) * clamp( x.y, - uFocoDim[k].z, uFocoDim[k].z ) - vPos ); } }
      a2 = min( 1.0, a + uFocoDim[k].y / ( 3.0 * r.d ) );
    }
    float vh, D = brilhoGGX( a2, N, V, L, vh ) * ( a * a ) / ( a2 * a2 );
    espec += c * reto * s * max( dot( N, L ), 0.0 ) * D * ( F0 + ( 1.0 - F0 ) * pow( 1.0 - vh, 5.0 ) );
  }
  // lanterna: fica na mão de quem olha; o corpo dele (o primeiro vulto) não tampa a própria luz
  if ( uLanternaCor.r > 0.0 ) {
    vec3 v = uLanterna.xyz - vPos; float d2 = dot( v, v ); vec3 L = v / sqrt( d2 ); float e = facho( L, d2 );
    if ( e > 1e-5 ) { gPula = 0; e *= sombraVultos( vPos + Ng * 0.012, L, sqrt( d2 ) - 0.1, 26.0 ); gPula = - 1; float nl = max( dot( N, L ), 0.0 ), vh, D = brilhoGGX( max( a, 0.02 ), N, V, L, vh ); difusa += uLanternaCor * e * nl; espec += uLanternaCor * e * nl * D * ( F0 + ( 1.0 - F0 ) * pow( 1.0 - vh, 5.0 ) ); }
  }
  for ( int i = 0; i < 2; i ++ ) if ( uSoltaCor[i].r + uSoltaCor[i].g + uSoltaCor[i].b > 0.0 ) {
    vec3 v = uSolta[i].xyz - vPos; float d2 = dot( v, v ), x = d2 / ( uSolta[i].w * uSolta[i].w ); if ( x > 1.0 ) continue;
    float d = sqrt( d2 ); vec3 L = v / d; float nl = max( dot( N, L ), 0.0 ) * 0.85 + 0.15 * max( dot( Ng, L ) * 0.5 + 0.5, 0.0 ), e = ( 1.0 - x ) * ( 1.0 - x ) / ( d2 + 0.03 ), s = sombraVultos( vPos + Ng * 0.012, L, d - 0.05, 7.0 ), vh, D = brilhoGGX( max( a, 0.02 ), N, V, L, vh );
    difusa += uSoltaCor[i] * e * nl * s; espec += uSoltaCor[i] * e * nl * s * D * ( F0 + ( 1.0 - F0 ) * pow( 1.0 - vh, 5.0 ) );
  }
  difusa = max( difusa, 0.0 );
  vec3 cor = alb * ( 1.0 - metal ) * difusa + espec;
  // reflexo do cômodo, com a paralaxe da caixa; onde a parede é escura o reflexo também é
  #ifndef SEM_REFLEXO
  #ifdef MOVEL
  if ( uCuboForca > 0.0 && q == uComodo ) {
  #else
  if ( uCuboForca > 0.0 ) {
  #endif
    vec3 R = reflect( - V, N ), x = ( mix( uCuboMin, uCuboMax, vec3( greaterThan( R, vec3( 0.0 ) ) ) ) - vPos ) / ( R + vec3( equal( R, vec3( 0.0 ) ) ) * 1e-5 ); float t = max( min( min( x.x, x.y ), x.z ), 0.0 );
    vec3 c = textureLod( tCubo, mix( vPos + R * t - uCuboPos, R, a ), rug * 6.0 ).rgb; float nv = max( dot( N, V ), 0.0 );
    vec4 z = rug * vec4( - 1.0, - 0.0275, - 0.572, 0.022 ) + vec4( 1.0, 0.0425, 1.04, - 0.04 ); float w = min( z.x * z.x, exp2( - 9.28 * nv ) ) * z.x + z.y; vec2 ab = vec2( - 1.04, 1.04 ) * w + z.zw;
    float trava = mix( 1.0, clamp( lum( difusa ) / max( uCuboMedia, 1e-5 ), 0.0, 1.6 ), 0.35 + 0.65 * rug );
    cor += c * ( F0 * ab.x + ab.y ) * trava * uCuboForca * mix( 1.0, ao, 0.7 );
  }
  #endif
  int brilha = int( vDad.y + 0.5 );
  #ifndef CHAO
    if ( brilha > 0 && brilha < 8 ) cor += uEmite[brilha] * ( brilha == 2 || brilha == 3 ? vec3( 1.0 ) : tc.rgb * vCor.rgb );
  #endif
  if ( uNeblina.a > 0.0 ) { float f = 1.0 - exp( - uNeblina.a * uNeblina.a * dv * dv ); cor = mix( cor, mix( uNeblina.rgb, uCeuTopo, pow( clamp( - V.y, 0.0, 1.0 ), 0.6 ) ), f ); }
  saida = vec4( cor, 1.0 );
}`;
export { VERT as VERT_CASA, FRAG as FRAG_CASA };
