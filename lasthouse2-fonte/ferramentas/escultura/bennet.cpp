// BENNET — a criatura do desenho do criador do jogo: carne seca, cachos, olhos ocos e a boca rasgada até o pescoço.
#include "escultor.hpp"

// juntas (cm). Os mesmos pontos viram o esqueleto do jogo.
static const V OMBRO{19.5f, 183, -1.5f}, COTOV{33, 137, -5}, PUNHO{44, 88, 3};
static const V QUADRIL{8.6f, 114, 0}, JOELHO{12.2f, 61, 3}, TORNO{13.5f, 9.5f, -2};
static const V CAB{0, 215, 4.5f}; // centro da cabeça
static V tortaCab(V p) { V q = p - CAB; return q + V{.25f * std::sin(q.y * .22f + 1), 0, 0}; }

struct Fibra { float w = 0, f = 0, osso = 0, wo = 0; };
static float fio(float a, float l, int s) {
  float g = 1 - std::fabs(2 * ruido({a * 1.15f, l * .055f, s * 3.7f}, s) - 1);
  float f = 1 - std::fabs(2 * ruido({a * 3.6f, l * .11f, s * 1.3f + 9}, s + 5) - 1);
  return .55f * g * g + .45f * f;
}
// músculo: fuso de carne entre duas pontas, com fibras no comprimento
static float fuso(V p, V a, V b, float r, float fim, Fibra *fb, int s) {
  V ba = b - a, pa = p - a; float L2 = dot(ba, ba), h = cl(dot(pa, ba) / L2); V q = pa - ba * h;
  float sn = std::sin(PI * h); float d = comp(q) - r * (fim + (1 - fim) * std::pow(std::max(sn, 0.f), .8f));
  if (fb && d < 1.f) {
    float L = std::sqrt(L2); V e = ba / L, u = unit(cruz(std::fabs(e.y) < .9f ? V{0, 1, 0} : V{1, 0, 0}, e)), w = cruz(e, u);
    float ang = std::atan2(dot(q, w), dot(q, u)); float k = std::exp(-5 * std::max(d, 0.f));
    fb->w += k; fb->f += k * fio(std::cos(ang) * r * 1.3f + ang * r * .5f, h * L, s);
  }
  return d;
}
static float osso(V p, V a, V b, float ra, float rb, Fibra *fb) { float d = cone(p, a, b, ra, rb); if (fb && d < 1.f) fb->wo += std::exp(-5 * std::max(d, 0.f)); return d; }
static float bola(V p, V c, float r, Fibra *fb) { float d = esfera(p, c, r); if (fb && d < 1.f) fb->wo += 1.6f * std::exp(-5 * std::max(d, 0.f)); return d; }
static void marcaOsso(Fibra *fb, float d, float k) { if (fb && d < 1.f) fb->wo += k * std::exp(-5 * std::max(d, 0.f)); }

// ---------------- tronco ----------------
static float tronco(V p, Fibra *fb) {
  V m{std::fabs(p.x), p.y, p.z};
  // caixa do peito e costelas
  V c{0, 163, -.8f}, r{13.4f, 20.5f, 9.4f}; float caixaP = elips(m, c, r);
  float ang = std::atan2((m.z - c.z) / r.z, m.x / r.x); // -90 graus atrás, +90 na frente
  float cai = 7.5f * (ang / PI + .5f) + 2.2f * std::sin(ang + PI / 2); // a costela desce para a frente
  float yy = m.y + cai, vao = 3.55f, kc = std::round((yy - 142) / vao), dy = yy - 142 - kc * vao;
  float dc = std::hypot(dy * .93f, caixaP - .25f) - (.98f - .10f * std::fabs(ang));
  float d = caixaP + .75f; // couro fundo entre as costelas
  if (kc >= 1 && kc <= 11 && ang < 1.32f - std::max(0.f, 4 - kc) * .23f) { d = smin(d, dc, 1.1f); marcaOsso(fb, dc, .8f); }
  // esterno e clavículas
  d = smin(d, osso(m, {0, 181, 6.6f}, {0, 158, 9.0f}, 1.55f, 1.2f, fb), 1.4f);
  { V cl1[4] = {{1.6f, 184, 6.9f}, {7, 185.6f, 8.0f}, {13.5f, 186.8f, 4.0f}, {18.6f, 187, -.6f}}; float q = traco(m, cl1) - .98f; marcaOsso(fb, q, 1.4f); d = smin(d, q, .8f); }
  // escápula: placa saltada nas costas
  { V q = m - V{11.5f, 172, -9.8f}; q = giraY(q, .45f); q = giraZ(q, -.25f); float s = elips(q, {0, 0, 0}, {5.6f, 9.5f, 1.5f}); marcaOsso(fb, s, .6f); d = smin(d, s, 1.6f);
    d = smin(d, osso(m, {5, 178.5f, -10.6f}, {18.8f, 186.6f, -4.4f}, .8f, 1.15f, fb), 1.0f); }
  // coluna: vértebras saltadas
  { float yv = std::round((m.y - 118) / 3.7f) * 3.7f + 118;
    if (yv > 112 && yv < 204) { float zc = -8.6f + 4.2f * sino((m.y - 139) / 13) + 3.5f * passo(182, 204, m.y); float s = elips(m, {0, yv, zc - 1.1f}, {1.15f, 1.25f, 1.9f}); marcaOsso(fb, s, 1); d = smin(d, s, 1.1f); }
    V col[5] = {{0, 114, -5.5f}, {0, 139, -2.6f}, {0, 160, -7.4f}, {0, 184, -6}, {0, 203, -2.5f}}; d = smin(d, traco(m, col) - 2.6f, 1.6f); }
  for (int i = 0; i < 2; i++) d = smin(d, fuso(m, {2.6f + i * 1.6f, 116, -6.2f}, {3.2f + i * 2.2f, 178, -9.2f + i * .6f}, 1.75f, .5f, fb, 30 + i), 1.0f); // eretores
  // barriga funda: a pele cola na coluna
  { float zf = 3.6f - 2.6f * sino((m.y - 138) / 9); float s = elips(m, {0, 137, -1}, {7.6f, 18, 5.0f}); s = smax(s, m.z - zf, 2.f); d = smin(d, s, 2.4f); }
  for (int i = 0; i < 3; i++) d = smin(d, fuso(m, {1.7f + .5f * i, 158 - i * 2.f, 8.2f - i * .9f}, {1.4f + .5f * i, 117, 5.2f}, 1.05f, .55f, fb, 34 + i), .9f); // reto do abdome
  for (int i = 0; i < 5; i++) { float t = i / 4.f; V a{12.2f - t * 1.5f, 153 - t * 5, 3 - t * 8}, meio{7.9f - t * .6f, 137.5f, 2.2f - t * 5.4f}, b{10.8f - t * 1.5f, 124.5f, 5 - t * 9}; d = smin(d, fuso(m, a, meio, 1.25f, .72f, fb, 38 + i), 1.1f); d = smin(d, fuso(m, meio, b, 1.25f, .72f, fb, 38 + i), 1.1f); } // oblíquos
  d = smin(d, elips(m, {9.5f, 181.5f, -2.2f}, {9.5f, 4.2f, 4.6f}), 2.2f); d = smin(d, elips(m, {15.5f, 173, -1.5f}, {4.6f, 9.5f, 4.4f}), 2.4f); // carne funda que fecha o ombro
  // bacia
  { V il[4] = {{9.2f, 121, 6.8f}, {11.9f, 126.5f, 2.0f}, {9.6f, 127, -4}, {4, 122.5f, -7.6f}}; float s = traco(m, il) - 1.05f; marcaOsso(fb, s, 1.4f);
    d = smin(d, elips(m, {0, 116, -1.2f}, {9.6f, 7.6f, 6.6f}), 2.2f); d = smin(d, s, 1.2f); d = smin(d, osso(m, {0, 111, 5}, {6, 114, 5.4f}, 1.3f, 1.0f, fb), 1.2f); }
  // peitorais secos (tiras do esterno ao braço), dorsais e trapézio
  for (int i = 0; i < 5; i++) { float t = i / 4.f; d = smin(d, fuso(m, {1.8f + t * .8f, 180 - t * 15, 7.6f + t * 1.6f}, {19.2f, 178.5f - t * 4, 2.4f - t * .8f}, 1.45f, .35f, fb, 44 + i), .8f); }
  for (int i = 0; i < 4; i++) { float t = i / 3.f; d = smin(d, fuso(m, {5 + t * 3, 142 + t * 14, -7.5f - t * 1.2f}, {17.8f, 175, -4.5f}, 1.55f, .35f, fb, 50 + i), .9f); }
  for (int i = 0; i < 4; i++) { float t = i / 3.f; d = smin(d, fuso(m, {1.6f, 203 - t * 13, -4.6f - t * 3.2f}, {18.2f - t * 3, 187 - t * 2.4f, -3.6f - t * 2.6f}, 1.5f, .4f, fb, 56 + i), 1.0f); }
  for (int i = 0; i < 4; i++) d = smin(d, fuso(m, {12.8f, 166 - i * 5.2f, 4.6f - i * .8f}, {13.4f - i * .3f, 170 - i * 4.0f, -4.5f}, 1.05f, .3f, fb, 62 + i), .7f); // serrátil
  return d;
}

// ---------------- braço ----------------
static const V DEDO0[5] = {{-1.4f, -4.2f, 3.6f}, {-1.35f, -13.2f, 2.9f}, {0.35f, -14.2f, 1.2f}, {1.7f, -13.6f, -.9f}, {2.5f, -12.2f, -2.8f}}; // base dos dedos, a partir do punho
static const V DEDOD[5] = {{-.62f, -.62f, .62f}, {-.22f, -.93f, .30f}, {-.02f, -.985f, .16f}, {.16f, -.98f, .02f}, {.34f, -.92f, -.12f}};
static const float DEDOC[5][3] = {{7.4f, 6.2f, 5.4f}, {10.4f, 8.2f, 7.6f}, {11.4f, 9.2f, 8.4f}, {10.8f, 8.6f, 7.8f}, {8.8f, 6.9f, 6.6f}};
static V JD[5][4];
static void fazerDedos() { for (int d = 0; d < 5; d++) { V p = PUNHO + DEDO0[d], di = unit(DEDOD[d]); JD[d][0] = p; for (int i = 0; i < 3; i++) { p = p + di * DEDOC[d][i]; di = unit(di + V{-1, .02f, .30f} * (d == 0 ? .10f : .19f)); JD[d][i + 1] = p; } } }

static float braco(V p, Fibra *fb) {
  const V O = OMBRO, C = COTOV, P = PUNHO; float d = osso(p, O, C, 1.75f, 1.35f, fb);
  d = smin(d, bola(p, O + V{.6f, 1.6f, 0}, 2.75f, fb), 1.2f); // cabeça do úmero saltada
  V ins = mix(O, C, .42f); // deltoide em tiras, bíceps, tríceps
  for (int i = 0; i < 4; i++) { float t = i / 3.f; d = smin(d, fuso(p, O + V{-1.6f + t * 1.2f, 2.8f - t * .3f, 3.2f - t * 6.6f}, ins + V{.5f, 0, 1.0f - t * 1.6f}, 1.5f, .35f, fb, 70 + i), .7f); }
  d = smin(d, fuso(p, O + V{-.8f, -4, 2.6f}, C + V{-.6f, 2.5f, 1.8f}, 1.95f, .22f, fb, 75), .7f);
  d = smin(d, fuso(p, O + V{.8f, -6, 2.4f}, C + V{.8f, 3.5f, 1.6f}, 1.6f, .22f, fb, 76), .6f);
  d = smin(d, fuso(p, O + V{.3f, -5, -2.8f}, C + V{.4f, 4, -2.2f}, 2.0f, .22f, fb, 77), .7f);
  d = smin(d, fuso(p, O + V{-1.6f, -8, -1.8f}, C + V{-1.0f, 4, -1.9f}, 1.5f, .22f, fb, 78), .6f);
  // cotovelo
  d = smin(d, bola(p, C + V{0, .3f, -1.4f}, 1.45f, fb), 1.1f); d = smin(d, bola(p, C + V{1.3f, .6f, .2f}, 1.05f, fb), 1.1f); d = smin(d, bola(p, C + V{-1.4f, .6f, .1f}, 1.1f, fb), 1.1f);
  // antebraço: dois ossos separados com vão no meio
  d = smin(d, osso(p, C + V{-.9f, 0, -1.0f}, P + V{1.35f, 1.5f, -1.2f}, 1.05f, .85f, fb), .5f);
  d = smin(d, osso(p, C + V{1.0f, -1, .5f}, P + V{-1.2f, 1.5f, 1.1f}, .95f, 1.05f, fb), .5f);
  for (int i = 0; i < 5; i++) { float t = i / 4.f, a = -.6f + t * 2.6f; d = smin(d, fuso(p, C + V{std::cos(a) * 1.7f, .5f - t * 1.5f, std::sin(a) * 1.5f}, P + V{std::cos(a - .5f) * 1.25f, 6 + t * 3, std::sin(a - .5f) * 1.2f}, 1.35f, .16f, fb, 80 + i), .5f); }
  for (int i = 0; i < 3; i++) { float t = i / 2.f, a = 2.9f + t * 1.5f; d = smin(d, fuso(p, C + V{std::cos(a) * 1.7f, 0, std::sin(a) * 1.4f}, P + V{std::cos(a), 8, std::sin(a) * .9f}, 1.35f, .16f, fb, 86 + i), .5f); }
  // punho e mão
  d = smin(d, bola(p, P + V{1.5f, 1.4f, -1.4f}, 1.15f, fb), .7f); d = smin(d, elips(p, P + V{0, -1.6f, .2f}, {2.3f, 2.9f, 2.0f}), 1.0f);
  float bm = esfera(p, P + V{0, -22, 3}, 30); if (bm > 3) return std::min(d, bm + 1);
  float mao = 1e9f;
  for (int f = 0; f < 5; f++) {
    V b0 = JD[f][0];
    if (f) { V ini = P + V{mix(-1.1f, 1.5f, (f - 1) / 3.f), -1.5f, mix(1.4f, -1.4f, (f - 1) / 3.f)}; mao = smin(mao, osso(p, ini, b0, .72f, .74f, fb), .9f); mao = smin(mao, fuso(p, ini + V{1.0f, 1, .35f}, b0 + V{.75f, .4f, .3f}, .38f, .6f, fb, 90 + f), .35f); }
    else mao = smin(mao, fuso(p, P + V{-1.2f, -1, 1.4f}, b0, 1.5f, .5f, fb, 96), 1.0f);
    for (int k = 0; k < 3; k++) {
      V a = JD[f][k], b = JD[f][k + 1]; float ra = (f == 0 ? .98f : .90f) - k * .13f, rb = ra - .06f;
      float s = k < 2 ? osso(p, a, b, ra * .82f, rb * .80f, fb) : cone(p, a, b, ra * .82f, .10f);
      mao = smin(mao, s, .35f); mao = smin(mao, bola(p, a, ra * 1.22f, fb), .45f);
      if (k < 2) mao = smin(mao, fuso(p, mix(a, b, .1f) + V{-.25f, 0, .25f}, mix(a, b, .9f) + V{-.22f, 0, .22f}, ra * .72f, .35f, fb, 100 + f * 3 + k), .3f);
    }
  }
  for (int f = 1; f < 4; f++) mao = smin(mao, caps(p, JD[f][0] + V{0, 2.6f, 0}, JD[f + 1][0] + V{0, 2.6f, 0}, .42f), 1.1f); // pele entre os dedos
  return smin(d, mao, .8f);
}

// ---------------- perna ----------------
static float perna(V p, Fibra *fb) {
  const V Q = QUADRIL, J = JOELHO, T = TORNO; float d = osso(p, Q, J, 2.2f, 1.9f, fb);
  d = smin(d, bola(p, Q + V{4.2f, -1, -.6f}, 2.3f, fb), 1.6f);
  d = smin(d, fuso(p, Q + V{.6f, 5, 4.6f}, J + V{0, 5, 1.6f}, 2.7f, .25f, fb, 120), .8f);
  d = smin(d, fuso(p, Q + V{3.6f, -3, 1.6f}, J + V{2.2f, 5, .6f}, 2.7f, .22f, fb, 121), .8f);
  d = smin(d, fuso(p, Q + V{-2.4f, -6, 2.4f}, J + V{-2.2f, 4, .8f}, 2.5f, .22f, fb, 122), .8f);
  d = smin(d, fuso(p, Q + V{-3.4f, -2, -.4f}, J + V{-2.6f, 6, -1.4f}, 2.6f, .22f, fb, 123), .8f);
  d = smin(d, fuso(p, Q + V{1.6f, -3, -4}, J + V{2.2f, 2, -3.0f}, 2.5f, .22f, fb, 124), .8f);
  d = smin(d, fuso(p, Q + V{-1.4f, -3, -4}, J + V{-2.2f, 2, -2.8f}, 2.4f, .22f, fb, 125), .8f);
  d = smin(d, fuso(p, Q + V{3.4f, 5.5f, 3.2f}, J + V{-2.2f, 1, 1.4f}, 1.0f, .35f, fb, 126), .7f);
  d = smin(d, elips(p, Q + V{-1, -1.5f, -5.4f}, {4.8f, 6.4f, 4.2f}), 2.2f);
  // joelho
  d = smin(d, bola(p, J + V{0, .6f, 2.6f}, 2.05f, fb), .9f); d = smin(d, bola(p, J + V{2.0f, 0, -.2f}, 2.15f, fb), 1.0f); d = smin(d, bola(p, J + V{-2.0f, 0, -.2f}, 2.15f, fb), 1.0f);
  d = smin(d, fuso(p, J + V{0, -1, 2.9f}, J + V{-.2f, -7.5f, 2.0f}, .95f, .7f, fb, 127), .6f);
  // canela e panturrilha
  d = smin(d, osso(p, J + V{-.4f, -4, .6f}, T + V{-.7f, 2, .6f}, 1.85f, 1.25f, fb), .8f); d = smin(d, osso(p, J + V{2.2f, -4, -1.2f}, T + V{1.6f, 1, -.4f}, .95f, .9f, fb), .6f);
  d = smin(d, fuso(p, J + V{1.4f, -2, -2.6f}, T + V{.2f, 9, -2.6f}, 2.35f, .18f, fb, 128), .7f);
  d = smin(d, fuso(p, J + V{-1.5f, -2, -2.6f}, T + V{-.1f, 11, -2.5f}, 2.45f, .18f, fb, 129), .7f);
  d = smin(d, fuso(p, J + V{1.7f, -5, 1.0f}, T + V{-.6f, 4, 2.0f}, 1.45f, .25f, fb, 130), .6f);
  d = smin(d, fuso(p, T + V{0, 14, -2.8f}, T + V{0, -3, -3.6f}, .85f, .8f, fb, 131), .7f);
  // tornozelo e pé
  d = smin(d, bola(p, T + V{2.0f, 0, -.3f}, 1.35f, fb), .8f); d = smin(d, bola(p, T + V{-1.9f, .8f, .3f}, 1.45f, fb), .8f);
  d = smin(d, elips(p, T + V{0, -4.6f, -3.0f}, {2.7f, 3.4f, 3.6f}), 1.2f); d = smin(d, elips(p, T + V{0, -3.4f, 3}, {2.8f, 3.0f, 5.6f}), 1.4f);
  for (int i = 0; i < 5; i++) {
    float t = i / 4.f; V a = T + V{-1.8f + t * 3.6f, -4.2f - t * .8f, 5.5f - t * 1.2f}, b = T + V{-2.6f + t * 6.4f, -7.6f, 14.8f - t * 3.4f}; d = smin(d, osso(p, a, b, .95f, .85f, fb), .7f);
    V c = b + unit(V{-.12f + t * .34f, .10f, 1}) * (i ? 3.0f - t * .7f : 3.4f), e = c + unit(V{-.12f + t * .34f, -.35f, 1}) * (i ? 2.2f - t * .4f : 2.6f); float r = i ? .72f - t * .1f : 1.0f;
    d = smin(d, osso(p, b, c, r * .85f, r * .85f, fb), .4f); d = smin(d, bola(p, c, r * 1.05f, fb), .4f); d = smin(d, cone(p, c, e, r * .9f, r * .55f), .35f);
  }
  return smax(d, -(p.y + .1f), .5f);
}

// ---------------- cabeça ----------------
static float yBoca(float x) { return -5.9f + .055f * x * x; } // borda de cima da boca: sobe até as orelhas
struct Cabeca { float d, oco, boca; }; // oco: distância à parede dos olhos; boca: distância ao vão da boca
static float orelha(V q) { // q: em relação ao centro da orelha, x para fora
  q = giraY(q, -.45f); q = giraZ(q, .08f);
  V a[9] = {{.1f, .4f, 1.0f}, {.5f, 1.7f, 1.2f}, {.8f, 2.8f, .5f}, {.9f, 3.1f, -.7f}, {.9f, 2.4f, -1.7f}, {.8f, .9f, -2.0f}, {.6f, -.7f, -1.6f}, {.4f, -2.0f, -.7f}, {.2f, -2.6f, .2f}};
  float d = traco(q, a) - .34f; d = smin(d, elips(q, {.1f, .3f, -.5f}, {.35f, 2.6f, 1.7f}), .5f);
  V b[5] = {{.55f, 1.9f, .1f}, {.75f, 1.3f, -.9f}, {.75f, .1f, -1.1f}, {.6f, -1.0f, -.6f}, {.45f, -1.3f, .2f}}; d = smin(d, traco(q, b) - .26f, .3f);
  d = smin(d, elips(q, {.3f, -2.5f, .0f}, {.42f, .95f, .75f}), .4f); d = smin(d, elips(q, {.35f, -.2f, .95f}, {.4f, .6f, .4f}), .3f);
  return corta(d, elips(q, {.75f, .0f, -.1f}, {.55f, .85f, .55f}), .3f);
}
static Cabeca cabeca(V p, Fibra *fb) {
  V q = p - CAB; q = q + V{.25f * std::sin(q.y * .22f + 1), 0, 0}; // torta de leve
  float lado = q.x < 0 ? -1.f : 1.f; V m{std::fabs(q.x), q.y, q.z}; V t = torcer(q, .22f, .35f, 3); V mt{std::fabs(t.x), t.y, t.z};
  float d = elips(mt, {0, 2.6f, -1.3f}, {7.3f, 8.3f, 9.3f}); // crânio
  d = smin(d, caps(mt, {0, 2.0f, 7.0f}, {4.9f, 1.9f, 5.2f}, 1.15f), 1.6f); // sobrancelhas de osso
  d = corta(d, elips(mt, {8.6f, .4f, 3.4f}, {2.0f, 3.2f, 3.4f}), 1.6f); // têmporas fundas
  d = smin(d, elips(mt, {0, -3.6f, 3.4f}, {4.3f, 3.6f, 4.6f}), 1.4f); // maxilar de cima
  { V z[4] = {{2.6f, -2.9f, 7.0f}, {4.7f, -2.6f, 6.2f}, {6.4f, -2.1f, 3.2f}, {7.1f, -1.7f, -.6f}}; float s = traco(mt, z) - .92f; marcaOsso(fb, s, 1); d = smin(d, s, .9f); } // maçã do rosto
  // nariz gasto
  d = smin(d, cone(mt, {0, .8f, 7.5f}, {0, -2.6f, 9.5f}, .72f, .74f), .9f); d = smin(d, elips(mt, {0, -3.0f, 9.1f}, {.84f, .74f, .95f}), .8f);
  d = smin(d, elips(mt, {.92f, -3.3f, 8.3f}, {.55f, .62f, 1.1f}), .8f); d = corta(d, elips(mt, {.50f, -3.75f, 8.7f}, {.40f, .75f, .75f}), .3f); if (lado > 0) d = corta(d, elips(mt, {1.25f, -3.2f, 9.0f}, {.55f, .5f, .6f}), .3f); // uma narina comida
  // pescoço: coluna e tendões dos lados do rasgo
  { V col[3] = {{0, -34, -8.5f}, {0, -20, -6.5f}, {0, -6, -5}}; d = smin(d, traco(q, col) - 3.3f, 2.0f);
    d = smin(d, fuso(m, {2.2f, -33, 2.4f}, {6.3f, -6, -2.6f}, 1.45f, .45f, fb, 140), .8f); d = smin(d, fuso(m, {5.6f, -31, -2.5f}, {6.0f, -5, -4.2f}, 1.7f, .4f, fb, 141), .9f); d = smin(d, fuso(m, {3.2f, -30, -5.5f}, {3.4f, -4, -7.4f}, 1.9f, .5f, fb, 142), .9f); }
  d = smin(d, caixa(q, {0, -13.5f, -5.4f}, {5.0f, 11.5f, 2.2f}, 2.f), 1.8f); // fundo da garganta
  // o vão da boca: largo em cima, estreito embaixo
  float f = cl((-6 - q.y) / 16.5f), larg = mix(5.5f, 2.5f, std::pow(f, .8f)), vao;
  { float dx = m.x - larg, dt = q.y - yBoca(m.x), db = -(q.y + 21.2f - .10f * m.x * m.x), dz = -(q.z + 2.6f - .10f * m.x * m.x + 1.5f * f); vao = smax(smax(dx, dt, 1.2f), smax(db, dz, 1.6f), 1.4f); }
  d = corta(d, vao, .7f);
  // olhos ocos
  V qo = mt - V{3.35f, -.25f, 6.6f}; float an = std::atan2(qo.y, qo.x), bor = 1 + .07f * std::sin(an * 3 + lado) + .05f * std::sin(an * 7 + lado * 2);
  float oco = elips(V{qo.x / bor, qo.y / bor, qo.z}, {0, 0, 0}, {2.2f, 2.05f, 4.4f});
  { float an2 = std::hypot(qo.x / 2.35f, qo.y / 2.2f); float beira = std::hypot((an2 - 1.06f) * 2.2f, d + .1f) - .34f; d = smin(d, beira, .6f); }
  d = corta(d, oco, .38f);
  d = smin(d, orelha(m - V{7.15f, -1.2f, -1.4f}), .45f);
  // queixo caído: osso fino, longe do rosto
  { V mb[5] = {{6.5f, -4.4f, .4f}, {6.0f, -10.5f, .6f}, {4.7f, -17.0f, 2.4f}, {2.7f, -21.4f, 5.2f}, {0, -22.4f, 6.6f}}; float tt; float s = traco(mt, mb, &tt); s -= mix(.68f, .98f, tt); marcaOsso(fb, s, .8f); d = smin(d, s, .8f); d = smin(d, elips(mt, {.75f, -22.9f, 6.7f}, {1.0f, 1.0f, .95f}), .8f); }
  d = smin(d, elips(mt, {5.5f, -3.9f, 3.8f}, {1.35f, 1.9f, 2.6f}), 1.3f); // carne da bochecha, de onde saem os fios
  // gengiva de cima
  if (m.x < 5.6f) { float yb = yBoca(m.x), zb = 7.0f - .135f * m.x * m.x, s = std::hypot(q.y - yb + .1f, q.z - zb) - .52f; d = smin(d, std::max(s, m.x - 5.4f), .7f); }
  // tiras de carne esticada da bochecha até o queixo
  static const float TI[7][8] = {{5.9f, -4.6f, 3.6f, 5.6f, -13.0f, 1.8f, .40f, .0f}, {5.4f, -4.9f, 4.7f, 5.0f, -16.2f, 2.7f, .30f, .5f}, {4.9f, -5.0f, 5.4f, 3.6f, -19.8f, 4.4f, .24f, .9f}, {6.2f, -4.2f, 2.4f, 5.9f, -11.4f, .8f, .46f, .2f}, {4.3f, -5.1f, 5.9f, 4.4f, -17.6f, 3.0f, .17f, 1.6f}, {5.7f, -4.7f, 4.1f, 4.0f, -19.0f, 3.6f, .20f, 2.3f}, {6.1f, -4.4f, 3.0f, 5.3f, -14.8f, 1.7f, .26f, 3.1f}};
  for (int i = 0; i < 7; i++) {
    if ((i == 4 && lado < 0) || (i == 5 && lado > 0)) continue;
    const float *T = TI[i]; V a{T[0], T[1], T[2]}, b{T[3], T[4], T[5]}, ba = b - a; float h = cl(dot(mt - a, ba) / dot(ba, ba)); V w = mt - a - ba * h - V{.35f * std::sin(h * 5 + T[7] + lado), 0, .3f * std::sin(h * 4 + T[7] * 2)};
    float s = comp(w) - T[6] * (2.1f - 4.4f * h * (1 - h)); if (fb && s < 1) { float k = std::exp(-5 * std::max(s, 0.f)); fb->w += k; fb->f += k * fio(w.x * 3, h * 14, 150 + i); } d = smin(d, s, .75f);
  }
  return {d, oco, vao};
}

// ---------------- dentes (malha à parte no jogo; aqui só para a prévia) ----------------
struct Dente { V a, b; float r; };
static std::vector<Dente> DENTES;
static void fazerDentes() {
  for (int i = 0; i < 17; i++) { float s = (i - 8) / 8.f, x = 5.1f * s + .22f * (acaso(i, 1, 1) - .5f), y = yBoca(std::fabs(x)) - .25f, z = 6.9f - .135f * x * x, c = (1.3f + 3.6f * std::pow(acaso(i, 2, 5), 1.2f)) * (1 - .25f * std::fabs(s)); V a{x, y, z}; DENTES.push_back({a, a + V{.35f * (acaso(i, 3, 1) - .5f) - x * .02f, -c, -.165f * c + .5f * (acaso(i, 4, 1) - .5f)}, .23f + .09f * acaso(i, 5, 1)}); }
  for (int i = 0; i < 11; i++) { float s = (i - 5) / 5.f, x = 3.1f * s, y = -21.1f + .16f * x * x, z = 6.4f - .17f * x * x, c = .9f + 1.5f * acaso(i, 7, 2); V a{x, y, z}; DENTES.push_back({a, a + V{.3f * (acaso(i, 8, 1) - .5f), c, -.25f}, .22f + .08f * acaso(i, 9, 1)}); }
}
static float dentes(V p) { V q = tortaCab(p); float d = 1e9f; for (auto &t : DENTES) d = std::min(d, cone(q, t.a, t.b, t.r, .04f)); return d; }

// ---------------- tudo junto ----------------
static float anatomia(V p, Fibra *fb) {
  V w = p + V{ruido(p * .06f, 11) - .5f, ruido(p * .06f, 12) - .5f, ruido(p * .06f, 13) - .5f} * (p.y > 196 ? .2f : 1.1f); // assimetria
  V m{std::fabs(w.x), w.y, w.z}; float d = 1e9f;
  auto grupo = [&](float limite, auto g, float k) { if (limite > 3) d = std::min(d, limite); else d = smin(d, g(), k); };
  grupo(caixa(w, {0, 156, -1}, {22, 50, 13}, 2), [&] { return tronco(w, fb); }, 0);
  grupo(std::min({caps(m, OMBRO, COTOV, 6.5f), caps(m, COTOV, PUNHO, 6), esfera(m, PUNHO + V{0, -20, 3}, 27)}), [&] { return braco(m, fb); }, 1.4f);
  grupo(std::min({caps(m, QUADRIL, JOELHO, 9.5f), caps(m, JOELHO, TORNO, 6.5f), esfera(m, TORNO + V{0, -4, 6}, 14)}), [&] { return perna(m, fb); }, 1.8f);
  grupo(std::min(esfera(p, CAB + V{0, 1, 0}, 13), caps(p, CAB + V{0, -8, 0}, CAB + V{0, -30, -2}, 10)), [&] { return cabeca(p, fb).d; }, 1.6f);
  return d;
}
static float anat(V p) { return anatomia(p, nullptr); }
// pele que sobrou, rasgada: 1 onde há pele, com beira levantada
static float mancha(V p) { return fbm(torcer(p, .25f, 1.6f, 60) * V{.15f, .085f, .15f}, 4, 61) + .05f * (fbm(p * 1.1f, 3, 62) - .5f); }
static float pedaco(V p) { return passo(.425f, .447f, mancha(p)); }
static float beirada(V p) { return sino((mancha(p) - .438f) / .016f); }
static Grade PELE, PELEMAO; // pele esticada do corpo e das mãos
static void vestir(float h) { Grade a; a.encher(anat, {-62, -4, -26}, {62, 212, 34}, h); PELE = esticar(a, 2.6f); Grade b; b.encher(anat, {26, 40, -16}, {64, 100, 30}, h * .6f); PELEMAO = esticar(b, .55f); }
static float couroDe(V p) { // distância até a pele esticada (some na cabeça, onde a carne está exposta)
  float some = passo(p.z > 1 ? 187.f : 199.f, p.z > 1 ? 194.f : 209.f, p.y), mao = passo(94, 88, p.y) * passo(27, 31, std::fabs(p.x)), pe = passo(9, 4, p.y) * passo(4, 7, p.z); float d = macio(PELE, p) + 3 * std::max(some, std::max(mao, pe));
  if (p.y < 98 && std::fabs(p.x) > 27) d = std::min(d, macio(PELEMAO, V{std::fabs(p.x), p.y, p.z}) + 1.5f * (1 - mao)); return d;
}
static float inteiro(V p, Fibra *fb) { float d = anatomia(p, fb); if (d > 4) return d; return smin(d, couroDe(p) + mix(1.1f, .10f, pedaco(p)), .55f); }
static float forma(V p) { return inteiro(p, nullptr); }
static float fina(V p) {
  Fibra fb; float d = inteiro(p, &fb), s = fb.w + fb.wo * 1.5f + .15f, f = fb.w > 0 ? fb.f / fb.w : .5f, pm = fb.w / s; // pm: quanto é músculo
  float rosto = passo(203, 209, p.y), pele = std::max(pedaco(p), rosto * .75f), bei = beirada(p) * (1 - rosto);
  float ruga = crista(torcer(p, .5f, .5f, 63) * V{.9f, 2.1f, .9f}, 3, 22);
  float rel = .15f * (f - .5f) * pm * (1 - .8f * pele) + pele * (1 - rosto) * .10f + bei * .07f + .055f * (ruga - .4f) * mix(.45f, 1.f, pele) + .045f * (fbm(p * 3.4f, 3, 25) - .5f) + .02f * (fbm(p * 9.f, 2, 26) - .5f);
  return d - rel;
}

// onde nasce cabelo: testa baixa, em volta das orelhas e nuca
static float ondeCabelo(V p) { V q = tortaCab(p); float r = 1.1f * (fbm(p * .5f, 2, 80) - .5f), lim = q.z > 1 ? mix(1.8f, 4.7f, passo(1, 8.0f, q.z)) : mix(-4.5f, 2.2f, passo(-7, 1, q.z)); lim += 1.3f * passo(3.f, 6.f, std::fabs(q.x)) * passo(3, 7, q.z) * -1.f; return passo(lim - .5f + r, lim + .5f + r, q.y); }
static Tinta pinta(V p, V n) {
  Tinta t; Fibra fb; inteiro(p, &fb); float s = fb.w + fb.wo * 1.5f + .15f, f = fb.w > 0 ? fb.f / fb.w : .5f, pm = fb.w / s, po = cl(fb.wo * 1.5f / s);
  float ao = fresta(forma, p, n, 2.2f), ao2 = fresta(forma, p, n, 7.f), g = fbm(p * .33f, 4, 40), h = fbm(p * 1.4f, 3, 41), mi = fbm(p * 5.f, 2, 42), rosto = passo(203, 209, p.y);
  V carne = mix(V{.034f, .0055f, .0045f}, V{.215f, .040f, .026f}, cl(f * 1.15f + g * .5f - .40f)), tendao{.33f, .185f, .118f}, couro = mix(V{.040f, .017f, .014f}, V{.200f, .112f, .086f}, cl(h * .9f + mi * .35f - .1f)), ossoC = mix(V{.20f, .115f, .075f}, V{.36f, .255f, .175f}, h);
  V sangue = mix(V{.070f, .0045f, .0035f}, V{.185f, .011f, .008f}, g);
  V c = mix(couro * .8f, carne, cl(pm * 1.25f - .10f)); c = mix(c, tendao, passo(.60f, .95f, f) * pm * .5f); c = mix(c, ossoC, passo(.35f, .95f, po) * .5f * passo(.35f, .8f, ao) * (1 - .85f * (rosto > 0 ? 0 : pedaco(p))));
  float pele = pedaco(p) * (1 - rosto), bei = beirada(p) * (1 - rosto); c = mix(c, couro, pele * .88f); c = mix(c, sangue, bei * .75f);
  float sujo = passo(.50f, .72f, fbm(p * V{.22f, .07f, .22f}, 4, 48)); c = mix(c, c * V{.28f, .22f, .22f}, sujo * .8f * (1 - rosto)); // escorridos escuros
  float vz = passo(.38f, .75f, fbm(p * V{.30f, .16f, .30f}, 4, 52)); c = mix(c, V{.105f, .020f, .016f}, vz * .55f * (1 - rosto)); // hematoma e carne viva por baixo da pele
  float escoB = passo(.54f, .72f, ruido(V{p.x * .9f, p.y * .05f, p.z * .9f}, 49)) * passo(96, 170, p.y) * (1 - rosto) * passo(-3, 3, p.z + 2); float peitoS = sino(p.x / 6.5f) * passo(-2, 3, p.z) * passo(104, 180, p.y) * passo(.28f, .6f, fbm(p * V{.5f, .10f, .5f}, 4, 53)); escoB = std::max(escoB, peitoS); // sangue que desceu da boca
  float pernaS = passo(.60f, .75f, ruido(V{p.x * 1.1f, p.y * .045f, p.z * 1.1f}, 54)) * passo(125, 60, p.y); escoB = std::max(escoB, pernaS * .8f); c = mix(c, sangue, escoB * .82f);
  float asp = mix(.66f, .30f, passo(.42f, .66f, fbm(p * .21f + V{5, 0, 0}, 3, 50))) + .14f * (mi - .5f); asp = mix(asp, .26f, std::max(bei, escoB) * .7f);
  if (rosto > 0) { // rosto: pele morta e pálida, sangue em volta dos buracos
    Cabeca k = cabeca(p, nullptr); float yl = p.y - CAB.y, zl = p.z - CAB.z;
    V palida = mix(V{.175f, .092f, .074f}, V{.42f, .275f, .222f}, cl(h * .6f + g * .5f)); palida = mix(palida, V{.20f, .045f, .036f}, passo(.45f, .72f, fbm(p * .9f, 4, 55)) * .55f); palida = mix(palida, V{.13f, .085f, .088f}, passo(.52f, .74f, fbm(p * .5f, 4, 44)) * .65f); palida = palida * mix(.8f, 1.08f, mi);
    V r = mix(c, palida, rosto * passo(-7.2f, -4.4f, yl)); float sang = std::max(passo(1.9f, .0f, k.oco + 1.9f * (h - .5f)), passo(1.7f, .0f, k.boca + 1.8f * (h - .5f)));
    r = mix(r, sangue, sang * .9f * rosto); float escorre = passo(.60f, .74f, ruido({p.x * 1.5f, p.y * .10f, 3}, 47)) * passo(-13, -3, yl) * passo(2, -2, yl); r = mix(r, sangue, escorre * .65f * rosto);
    float dentro = std::max(passo(.7f, .15f, k.oco) * passo(6.9f, 5.4f, zl), passo(-.2f, -1.8f, k.boca) * passo(4.5f, 1.5f, zl)); r = mix(r, V{.0025f, .0006f, .0006f}, dentro);
    r = mix(r, V{.010f, .0065f, .006f}, passo(.35f, .75f, ondeCabelo(p)) * .93f); c = mix(c, r, rosto); asp = mix(asp, mix(mix(.55f, .40f, h), .24f, std::max(sang, escorre)), rosto); if (dentro > .3f) asp = .95f;
  }
  if (p.y > 186 && p.y < 211) { V q = tortaCab(p); Cabeca k = cabeca(p, nullptr); float gar = passo(2.4f, .5f, k.boca) * passo(6.2f, 5.2f, std::fabs(q.x)) * passo(3.4f, -.4f, q.z) * passo(-4.6f, -6.2f, q.y); c = mix(c, V{.0042f, .0006f, .0005f}, gar * .98f); asp = mix(asp, .85f, gar); } // fundo da garganta
  c = c * (mix(.22f, 1.f, passo(.10f, .78f, ao)) * mix(.45f, 1.f, passo(.1f, .8f, ao2)));
  V m{std::fabs(p.x), p.y, p.z}; float e = 1e9f; for (int d = 0; d < 5; d++) e = std::min(e, comp(m - JD[d][3])); float ponta = passo(9.5f, 2.f, e); c = mix(c, V{.022f, .013f, .011f}, ponta * .85f);
  t.asp = cl(mix(asp, .22f, ponta * .7f), .16f, .95f); t.cor = c; t.sub = .55f; return t;
}
static Tinta pintaDentes(V p, V n) {
  if (p.y > 180 && dentes(p) < forma(p)) { Tinta t; float k = 0; V q = tortaCab(p); for (auto &e : DENTES) if (cone(q, e.a, e.b, e.r, .04f) < .06f) k = cl(dot(q - e.a, e.b - e.a) / dot(e.b - e.a, e.b - e.a)); t.cor = mix(V{.20f, .06f, .03f}, V{.72f, .60f, .42f}, passo(.0f, .5f, k)); t.asp = .22f; t.sub = .4f; return t; }
  return pinta(p, n);
}

// ---------------- peças da malha e esqueleto ----------------
static V tortaInv(V q) { return q - V{.25f * std::sin(q.y * .22f + 1), 0, 0} + CAB; }
static const V LINGUA[7] = {{0, -13.5f, -.6f}, {.1f, -14.2f, 1.6f}, {.3f, -15.6f, 3.9f}, {.6f, -18.6f, 5.6f}, {.9f, -23.0f, 7.4f}, {1.3f, -27.0f, 8.3f}, {2.0f, -30.4f, 7.8f}};
static float lingua(V p) { float t; V q = tortaCab(p); float a = traco(q, LINGUA, &t); return a - mix(1.55f, .42f, t); }
static float tudo(V p) { float d = forma(p); return p.y > 178 ? std::min({d, dentes(p), lingua(p)}) : d; }
static float tudoFina(V p) { float d = fina(p); if (p.y < 178) return d; float l = lingua(p); if (l < .5f) l += .07f * (crista(p * V{1.6f, .8f, 1.6f}, 3, 70) - .5f); return std::min({d, dentes(p), l}); }
static Tinta tudoPinta(V p, V n) {
  if (p.y > 178 && lingua(p) < std::min(forma(p), dentes(p))) { Tinta t; float k; traco(tortaCab(p), LINGUA, &k); float h = fbm(p * 1.3f, 3, 71); t.cor = mix(V{.060f, .007f, .007f}, V{.165f, .030f, .026f}, h) * mix(.35f, 1.f, passo(.05f, .5f, k)); t.asp = mix(.18f, .34f, h); t.sub = .6f; return t; }
  return pintaDentes(p, n);
}
static void extras(Malha &m, std::vector<uint8_t> &g) {
  for (size_t i = 0; i < DENTES.size(); i++) { auto &d = DENTES[i]; std::vector<V> pt; std::vector<float> r; V ini = d.a - unit(d.b - d.a) * .35f; for (float t : {0.f, .35f, .72f, 1.f}) { pt.push_back(tortaInv(mix(ini, d.b, t))); r.push_back(mix(d.r, .04f, t)); } tubo(m, g, i < 17 ? 1 : 2, pt, r, 6); }
  std::vector<V> pt; std::vector<float> r; for (int i = 0; i <= 16; i++) { float t = i / 16.f * 6; int k = std::min(int(t), 5); V a = LINGUA[std::max(k - 1, 0)], b = LINGUA[k], c = LINGUA[k + 1], d = LINGUA[std::min(k + 2, 6)]; float u = t - k; V p = (b * 2 + (c - a) * u + (a * 2 - b * 5 + c * 4 - d) * (u * u) + (b * 3 - a - c * 3 + d) * (u * u * u)) * .5f; pt.push_back(tortaInv(p)); r.push_back(mix(1.55f, .42f, i / 16.f)); } tubo(m, g, 3, pt, r, 9);
}
static float peso(V p) { float m = 1; if (p.y > 190) m = 3.4f; if (std::fabs(p.x) > 27 && p.y < 90) m = std::max(m, 2.6f); if (p.y < 8) m = std::max(m, 1.6f); return m; }
static std::vector<Osso> ossosBennet() {
  Juntas j; V col[6] = {{0, 114, -2}, {0, 126, -1.5f}, {0, 139, -1.5f}, {0, 153, -3}, {0, 168, -4.5f}, {0, 184, -5}}; for (int i = 0; i < 6; i++) j.coluna[i] = col[i]; V pe[4] = {{0, 184, -5}, {0, 191, -4}, {0, 198, -2.8f}, {0, 206, -1.4f}}; for (int i = 0; i < 4; i++) j.pescoco[i] = pe[i];
  j.topo = {0, 226, 2}; j.queixoA = CAB + V{0, -3.6f, .2f}; j.queixoB = CAB + V{0, -22, 7}; j.claviA = {2, 184, 4}; j.ombro = OMBRO; j.cotovelo = COTOV; j.punho = PUNHO; for (int d = 0; d < 5; d++) for (int k = 0; k < 4; k++) j.dedos[d][k] = JD[d][k];
  j.quadril = QUADRIL; j.joelho = JOELHO; j.tornozelo = TORNO; j.peA = TORNO + V{1, -7, 13}; j.peB = TORNO + V{1.4f, -7.4f, 19}; j.rTronco = 10; j.rBraco = 3.4f; j.rPerna = 6; j.rPesc = 6; j.rDedo = .8f; return esqueleto(j);
}

int main(int c, char **v) {
  fazerDedos(); fazerDentes(); std::string modo = c > 1 ? v[1] : ""; vestir(modo == "previa" ? .8f : .5f);
  Escultura e{tudo, tudoFina, tudoPinta, forma, {-64, -2, -26}, {64, 232, 34}, .28f, 17000, peso}; e.extras = extras; e.ossos = ossosBennet(); e.focoUV = {0, 207, 3}; e.raioUV = 17; e.escalaUV = 2.3f;
  static Cabelo cab{CAB + V{0, 1.5f, -1}, 400, 2.6f, 4.9f, .92f, .60f, .16f, ondeCabelo}; cab.pontos = 15; cab.voltas = 1.9f; e.cabelo = &cab;
  e.vistas = {{"corpo", {-62, -3, -24}, {62, 236, 32}, 1.5f, {{0, 128, 520}, {330, 150, 400}, {-120, 140, -500}}, {0, 114, 0}, 27, 420, 760}, {"cabeca", {-16, 178, -16}, {16, 232, 22}, .8f, {{0, 210, 95}, {55, 214, 78}, {88, 206, 20}}, {0, 206, 2}, 30, 560, 700},
    {"mao", {24, 40, -16}, {66, 104, 30}, .8f, {{40, 80, 130}, {150, 80, 60}, {70, 75, -120}}, {45, 70, 5}, 30, 480, 640}, {"tronco", {-30, 100, -20}, {30, 200, 24}, 1.f, {{0, 160, 230}, {150, 170, 170}, {-60, 170, -220}}, {0, 152, 0}, 27, 520, 640}};
  return oficina(c, v, e);
}
