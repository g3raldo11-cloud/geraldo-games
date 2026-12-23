// Gente: cabeça, mãos e corpo com medidas de verdade (cm). Cada personagem muda os números.
#pragma once
#include "escultor.hpp"

struct Rosto {
  V c{0, 165.5f, 1.f}; float esc = 1;           // centro (entre as orelhas) e tamanho
  float cranio = 1, mandibula = 1, queixo = 1;  // larguras
  float gordo = 0, magro = 0;                   // bochecha cheia / rosto cavado
  float nariz = 1, narizComp = 1, narizLargo = 1; float boca = 1, labio = 1; float sobr = 1; // osso da sobrancelha
  float olho = 1;                               // abertura do olho (0 fechado, 1 aberto, 1.5 arregalado)
  float abre = .35f;                            // boca entreaberta na escultura (cm); o osso do queixo fecha
  float pescoco = 5.4f, pomo = 1, papada = 0; float torto = .0f; bool oco = false; bool orelhas = true; V olhoC{3.15f, .15f, 7.05f}; float olhoR = 1.22f;
};
static Rosto R;
static inline V noRosto(V p) { return (p - R.c) / R.esc; }

static float orelhaH(V q) { // centro da orelha na origem, x para fora, z para a frente
  q = giraY(q, -.42f); q = giraZ(q, .10f); q = giraX(q, .12f);
  V a[10] = {{.05f, -.1f, 1.05f}, {.25f, .8f, 1.35f}, {.6f, 2.1f, 1.35f}, {.95f, 3.05f, .45f}, {1.05f, 3.1f, -.75f}, {1.1f, 2.2f, -1.65f}, {1.0f, .7f, -1.85f}, {.75f, -.8f, -1.45f}, {.5f, -2.0f, -.65f}, {.3f, -2.7f, .15f}};
  float t; float d = traco(q, a, &t) - mix(.30f, .36f, t); d = smin(d, elips(q, {.25f, .5f, -.35f}, {.30f, 2.6f, 1.55f}), .45f);
  V b[6] = {{.55f, 2.0f, .5f}, {.95f, 1.65f, -.55f}, {1.05f, .6f, -1.0f}, {.95f, -.5f, -.8f}, {.75f, -1.15f, -.2f}, {.6f, -1.3f, .5f}}; d = smin(d, traco(q, b) - .24f, .28f);
  d = smin(d, elips(q, {.45f, -2.55f, .05f}, {.42f, .95f, .72f}), .35f); d = smin(d, elips(q, {.45f, -.35f, 1.0f}, {.35f, .55f, .32f}), .25f);
  d = corta(d, elips(q, {.85f, -.05f, .1f}, {.55f, .95f, .62f}), .3f); return d;
}
// pálpebras: casca em volta do globo, com a abertura em forma de amêndoa
static float palpebras(V q, float &fenda) { // q no olho esquerdo (x para fora)
  V e = q - R.olhoC; float r = comp(e); float u = e.x / 1.42f; float am = std::max(0.f, 1 - u * u); float sobe = (.50f * R.olho) * std::pow(am, .75f) + .06f * u, desce = -(.34f * std::min(R.olho, 1.25f)) * std::pow(am, .9f) + .06f * u;
  float casca = std::fabs(r - R.olhoR - .10f) - .10f; casca = std::max(casca, -(e.z + .2f)); float v = e.y; float ab = std::max(v - sobe, desce - v); if (std::fabs(u) > 1) ab = std::max(ab, (std::fabs(u) - 1) * 1.4f); fenda = e.z > .2f ? ab : 1.f; return casca;
}
static float SORRISO = .03f; static float linhaBoca(float x) { return -7.35f + SORRISO * x * x * (1 - .06f * std::fabs(x)) + .05f * std::cos(x * 2.2f) - .05f; }
struct Pontos { float labio = 1e3f, fenda = 1e3f, boca = 1e3f, orelha = 1e3f; };

static float cabecaH(V p, Pontos *pt = nullptr) {
  V q = noRosto(p); q.x += R.torto * passo(4, -8, q.y) * passo(0, 6, q.z); V m{std::fabs(q.x), q.y, q.z}; float g = R.gordo, mg = R.magro;
  V k{m.x / R.cranio, m.y, m.z};
  float d = elips(k, {0, 4.4f, -1.0f}, {7.45f, 7.9f, 9.2f}); d = smin(d, elips(k, {0, 4.3f, 3.2f}, {6.5f, 5.6f, 5.75f}), 2.2f); d = smin(d, elips(k, {0, -.5f, -4.6f}, {5.9f, 5.2f, 4.8f}), 2.5f); // crânio, testa e nuca
  d = corta(d, elips(k, {9.1f, 2.0f, 4.0f}, {1.75f, 3.4f, 2.9f}), 1.8f); // têmpora
  d = smin(d, elips(m, {0, -3.6f, 3.6f}, {5.3f + g * .8f, 6.2f, 5.0f}), 2.4f); // miolo do rosto
  { V s[3] = {{.9f, 1.75f, 8.55f}, {2.9f, 2.25f, 8.05f}, {5.3f, 1.75f, 5.9f}}; d = smin(d, traco(m, s) - .72f * R.sobr, 1.3f); } // osso da sobrancelha
  { V z[3] = {{3.6f, -2.0f, 7.0f}, {5.6f, -1.6f, 5.0f}, {7.0f, -.9f, .6f}}; d = smin(d, traco(m, z) - (.62f + .25f * mg), 3.2f); d = smin(d, elips(m, {4.9f, -1.9f, 5.7f}, {1.9f, 1.35f, 1.9f}), 2.0f); } // maçã do rosto
  { float J = R.mandibula; d = smin(d, elips(m, {4.9f * J, -4.4f, 1.9f}, {1.8f, 5.2f, 4.4f}), 3.2f); d = smin(d, elips(m, {3.7f, -4.9f, 5.7f}, {2.4f, 3.1f, 2.5f}), 2.0f); } // músculo da mordida e bochecha
  // mandíbula e queixo
  { float J = R.mandibula; V j[4] = {{6.35f * J, -2.6f, -.6f}, {5.75f * J, -7.0f, .1f}, {4.1f * J, -9.7f, 4.0f}, {1.5f * R.queixo, -11.2f - R.abre * .8f, 7.3f}}; d = smin(d, traco(m, j) - (1.25f + .5f * g), 2.1f); d = smin(d, elips(m, {0, -8.2f, 2.6f}, {4.9f * J, 2.9f, 5.2f}), 2.2f); }
  d = smin(d, elips(m, {0, -10.9f - R.abre * .8f, 7.7f}, {1.95f * R.queixo, 1.35f, 1.35f}), 1.5f); d = smin(d, elips(m, {.75f, -11.0f - R.abre * .8f, 8.05f}, {.75f, .8f, .8f}), .9f);
  if (g > 0) { d = smin(d, elips(m, {4.6f, -5.2f, 4.6f}, {3.4f * (.7f + .5f * g), 3.6f, 3.6f}), 2.4f); d = smin(d, elips(m, {0, -11.2f, 2.8f}, {5.6f, 2.4f + 1.3f * R.papada, 5.2f}), 2.6f); }
  if (mg > 0) d = corta(d, elips(m, {7.5f - 1.1f * mg, -5.6f, 5.2f}, {1.7f, 3.0f, 2.8f}), 3.6f);
  // almofada da boca e sulco do nariz
  d = smin(d, elips(m, {0, -6.7f, 6.35f}, {3.6f, 3.6f, 3.72f}), 1.7f);
  // pescoço
  { V n[3] = {{0, -4, -3.4f}, {0, -12, -2.6f}, {0, -26, -4.6f}}; float t; float s = traco(q, n, &t); d = smin(d, s - R.pescoco / R.esc * mix(.96f, 1.05f, t), 2.2f); d = smin(d, caps(m, {6.0f, -2.6f, -2.6f}, {1.7f, -21.5f, 2.6f}, .95f), 1.6f); d = smin(d, elips(m, {0, -14.6f, R.pescoco - 3.1f}, {1.0f, 1.5f, .6f * R.pomo + .3f}), 1.6f); }
  // órbitas
  d = corta(d, elips(m, {3.25f, .05f, 9.15f}, {2.05f, 1.35f, 1.55f}), 1.25f); d = corta(d, elips(m, {1.75f, .7f, 9.2f}, {.8f, .9f, .9f}), .9f);
  // nariz
  { float L = R.narizLargo, N = R.nariz, yC = -4.15f * R.narizComp; V n[4] = {{0, 1.5f, 8.45f}, {0, -.6f, 9.05f + .25f * N}, {0, -2.6f, 9.95f + .35f * N}, {0, yC, 10.65f + .4f * N}}; d = smin(d, elips(m, {0, -2.4f, 8.2f}, {1.75f * L, 3.0f, 1.75f}), 1.3f); float t; float s = traco(m, n, &t); d = smin(d, s - mix(.52f, .70f, t) * (.5f + .5f * L), 1.35f); d = smin(d, elips(m, {0, yC, 10.55f + .4f * N}, {.92f * L, .85f, .88f}), .55f); d = smin(d, elips(m, {.42f * L, yC + .05f, 10.75f + .4f * N}, {.5f, .55f, .55f}), .35f);
    d = smin(d, elips(m, {1.28f * L, yC - .35f, 9.35f + .2f * N}, {.62f, .78f, 1.05f}), .5f); d = smin(d, caps(m, {0, yC - .75f, 10.3f + .3f * N}, {0, yC - 1.15f, 9.1f}, .32f), .35f); // asas e base
    { V a[3] = {{1.55f * L, yC + .35f, 9.5f}, {1.98f * L, yC - .35f, 9.05f}, {1.75f * L, yC - 1.05f, 9.05f}}; float s = traco(V{m.x, m.y, 0}, {{a[0].x, a[0].y, 0}, {a[1].x, a[1].y, 0}, {a[2].x, a[2].y, 0}}); if (q.z > 6.5f) d += .20f * sino(s / .26f); }
    V b = m - V{.66f * L, yC - .95f, 9.95f + .3f * N}; b = giraX(b, .5f); b = giraZ(b, -.25f); d = corta(d, elips(b, {0, 0, 0}, {.36f * L, .72f, .62f}), .25f); }
  if (q.z > 5) { V a[4] = {{1.95f, -4.2f, 0}, {2.75f, -5.5f, 0}, {3.25f, -6.8f, 0}, {3.3f, -7.8f, 0}}; float t, s = traco(V{m.x, m.y, 0}, a, &t); d += (.17f + .10f * mg + .05f * g) * sino(s / .42f) * (1 - t * .7f); } // sulco do nariz até a boca
  d = corta(d, caps(m, {0, -5.6f, 10.42f}, {0, -6.4f, 10.42f}, .06f), .55f); // filtro
  // lábios: em cima com o arco, embaixo mais cheio
  float W = 2.55f * R.boca, ab = R.abre; { float x = m.x / W, li = linhaBoca(m.x), f = std::sqrt(std::max(0.f, 1 - x * x)); float zl = 10.12f - .15f * m.x * m.x; float cup = .10f * sino((m.x - .55f) / .40f) - .07f * sino(m.x / .25f);
    float sup = std::hypot((q.y - li - .34f * R.labio * f - cup * .5f) * .95f, q.z - zl + .22f) - (.13f + .36f * R.labio * f + cup * .4f); float inf = std::hypot((q.y - li + ab + .46f * R.labio * f) * .92f, q.z - zl + .40f + .12f * ab) - (.12f + .46f * R.labio * f); if (m.x > W) { float o = (m.x - W); sup = std::hypot(sup + .1f, o) ; inf = std::hypot(inf + .1f, o); }
    d = smin(d, sup, .42f); d = smin(d, inf, .42f); if (pt) pt->labio = std::min(sup, inf); d = corta(d, caps(m, {0, li - ab - 1.25f * R.labio - .15f, 10.15f}, {1.3f, li - ab - 1.1f * R.labio, 9.6f}, .12f), .7f); // covinha embaixo do lábio
    // vão da boca
    float topo = li + .02f, base = li - ab * f - .02f; float fd = std::max({q.y - topo, base - q.y, m.x - W * .985f}); float vao = std::max(fd, 5.5f - q.z); float dentro = smax(smax(std::fabs(q.y + 7.6f + ab * .5f) - (1.45f + ab * .5f), m.x - 2.72f * std::min(1.f, R.boca + .05f), 1.1f), smax(q.z - (9.62f - .165f * m.x * m.x), 3.4f - q.z, .6f), .7f); dentro = smax(dentro, d + .55f, .25f); d = corta(d, vao, .05f); d = corta(d, dentro, .12f); if (pt) pt->boca = std::min(vao, dentro); }
  // olhos
  { float fe; float c = palpebras(m, fe); float glob = comp(m - R.olhoC) - R.olhoR - .02f; d = smin(d, elips(m, R.olhoC + V{0, .1f, -.35f}, {1.75f, 1.45f, 1.45f}), .55f); d = corta(d, glob, .05f); float lid = smax(c, -fe, .08f); d = smin(std::max(d, -std::max(fe - .0f, R.olhoC.z + .15f - q.z)), lid, .16f); { V s[4] = {{1.75f, .55f, 8.05f}, {2.7f, 1.05f, 8.35f}, {3.7f, 1.05f, 8.15f}, {4.75f, .45f, 7.2f}}; d = corta(d, traco(m, s) - .02f, .28f); } if (R.oco) d = corta(d, glob - .3f, .1f); if (pt) pt->fenda = fe; }
  if (R.orelhas) { float o = orelhaH(m - V{7.25f * R.cranio, -.7f, -.9f}); d = smin(d, o, .5f); if (pt) pt->orelha = o; }
  return d * R.esc;
}
// globo do olho (malha à parte, com osso próprio)
static V centroOlho(int lado) { return R.c + V{R.olhoC.x * lado, R.olhoC.y, R.olhoC.z} * R.esc; }

// ---------------- mão de gente: punho na origem, dedos para -y, polegar para +z, palma para -x ----------------
struct Mao { V j[5][4]; float r = 1, gorda = 0; };
static Mao fazerMao(float tam, float curva, float abertura = 1) {
  Mao m; m.r = tam; static const V b[5] = {{-.9f, -2.2f, 2.4f}, {.05f, -8.9f, 2.75f}, {.30f, -9.2f, .75f}, {.25f, -8.8f, -1.15f}, {0, -8.0f, -2.85f}}; static const V dd[5] = {{-.42f, -.70f, .58f}, {-.02f, -1, .09f}, {-.03f, -1, .01f}, {-.03f, -1, -.06f}, {-.03f, -1, -.15f}}; static const float L[5][3] = {{4.3f, 3.2f, 2.6f}, {4.4f, 2.6f, 2.2f}, {4.9f, 3.0f, 2.3f}, {4.5f, 2.8f, 2.3f}, {3.5f, 2.1f, 2.0f}};
  for (int d = 0; d < 5; d++) { V p = b[d] * tam, dir = unit(V{dd[d].x, dd[d].y, dd[d].z * abertura}); m.j[d][0] = p; for (int k = 0; k < 3; k++) { float c = curva * (d ? (.8f + .12f * d) : .35f) * (k == 0 ? .6f : 1.f); V eixo = d ? V{0, 0, -1} : unit(V{.4f, .4f, -.8f}); float cs = std::cos(c), sn = std::sin(c); dir = dir * cs + cruz(eixo, dir) * sn + eixo * (dot(eixo, dir) * (1 - cs)); p = p + dir * (L[d][k] * tam); m.j[d][k + 1] = p; } } return m;
}
static float maoH(V p, const Mao &m, float *unha = nullptr) {
  float T = m.r, G = m.gorda; float lim = esfera(p, V{0, -10, 0} * T, 14 * T); if (lim > 3) return lim + .5f; float d = elips(p, V{0, -.5f, 0} * T, V{1.75f + G * .5f, 3.2f, 2.65f + G * .5f} * T);
  d = smin(d, caixa(p, V{.05f, -5.2f, .1f} * T, V{1.25f + G * .5f, 4.0f, 3.55f + G * .3f} * T, 1.1f * T), 1.4f * T); d = corta(d, elips(p, V{-2.3f, -5.6f, 0} * T, V{1.1f, 3.0f, 2.0f} * T), .9f * T); d = smin(d, elips(p, V{-.9f, -3.6f, 2.3f} * T, V{1.15f, 3.1f, 1.45f} * T), 1.0f * T); d = smin(d, elips(p, V{-.75f, -4.2f, -2.5f} * T, V{1.0f, 3.2f, 1.1f} * T), .9f * T);
  for (int f = 0; f < 5; f++) { float r0 = (f == 0 ? 1.02f : f == 4 ? .74f : .86f) * T * (1 + .28f * G); if (f) { V ini = V{.55f, -1.5f, mix(1.3f, -1.4f, (f - 1) / 3.f)} * T; d = smin(d, caps(p, ini, m.j[f][0] + V{.35f, .6f, 0} * T, .28f * T), .7f * T); d = smin(d, esfera(p, m.j[f][0] + V{.30f, 0, 0} * T, .80f * T), .6f * T); }
    for (int k = 0; k < 3; k++) { V a = m.j[f][k], b = m.j[f][k + 1]; float ra = r0 * (1 - .10f * k), rb = ra * (k == 2 ? .82f : .93f); V bb = k == 2 ? b - unit(b - a) * rb * .8f : b; float s = cone(p, a, bb, ra * .97f, rb); s = smin(s, esfera(p, a, ra * 1.03f), .3f * T); V me = mix(a, bb, .55f) + V{-.18f, 0, 0} * T; s = smin(s, elips(giraZ(p - me, 0), {0, 0, 0}, V{.75f, 1.1f, .72f} * (ra * 1.05f)), .35f * T); d = smin(d, s, (k == 0 ? .55f : .22f) * T);
      if (k == 2) { V dir = unit(b - a), fora = unit(V{1, 0, 0} - dir * dir.x); if (f == 0) fora = unit(V{.75f, .1f, .65f} - dir * dot(dir, V{.75f, .1f, .65f})); V c = b - dir * rb * .75f + fora * rb * .80f; V q = p - c; float lx = dot(q, dir), ly = dot(q, fora), lz = dot(q, cruz(dir, fora)); float u = std::max(std::hypot(std::max(std::fabs(lx) - rb * .42f, 0.f), std::max(std::fabs(lz) - rb * .38f, 0.f)) - rb * .32f, std::fabs(ly + lz * lz * .35f / rb) - .07f * T); d = smin(d, u, .05f * T); if (unha) *unha = std::min(*unha, u); } } }
  return d;
}

// ---------------- pele: cores ----------------
struct TomPele { V base{.46f, .265f, .175f}, escura{.27f, .125f, .075f}, rubor{.52f, .20f, .145f}; float barba = 0, sujeira = 0, olheira = .5f; };
static V corPele(V p, const TomPele &t) { float a = fbm(p * .22f, 3, 300), b = fbm(p * .9f, 3, 301), c = fbm(p * 3.4f, 2, 302); V k = mix(t.base, t.escura, cl(.55f * a + .35f * b - .22f)); k = mix(k, t.rubor, passo(.45f, .75f, fbm(p * .45f, 3, 303)) * .28f); return k * mix(.88f, 1.10f, c); }
static float poros(V p) { return .012f * (fbm(p * 7.f, 2, 310) - .5f) + .010f * (crista(p * 4.2f, 2, 311) - .4f); }
// maquiagem do rosto: lábio, olheira, sobrancelha, barba, rubor
static V corRosto(V p, V c, const TomPele &t, const Pontos &k, float &asp, float sobrancelha = 1, V corSob = {.018f, .011f, .008f}) {
  V q = noRosto(p), m{std::fabs(q.x), q.y, q.z}; float h = fbm(p * 1.8f, 3, 320);
  float rub = std::max({sino(comp(m - V{4.6f, -3.0f, 6.4f}) / 2.3f) * .55f, sino(comp(m - V{0, -4.0f, 10.8f}) / 1.4f) * .7f, passo(.35f, 0.f, k.orelha) * .6f}); c = mix(c, t.rubor, rub * (.6f + .6f * h));
  float ol = sino((m.y + .75f) / .85f) * sino((m.x - 2.9f) / 1.7f) * passo(4, 7, m.z); ol = std::max(ol, sino((m.y - .8f) / .6f) * sino((m.x - 3.1f) / 1.6f) * .7f * passo(4, 7, m.z)); c = mix(c, t.escura * V{.62f, .52f, .62f}, ol * t.olheira);
  if (t.barba > 0) { float b = passo(-5.0f, -6.6f, q.y + .25f * std::sin(m.x)) * passo(-16, -11.5f, q.y) * passo(-1.5f, 1.5f, q.z) + passo(3.2f, 2.0f, m.x) * passo(-5.2f, -5.8f, q.y) * passo(-7.4f, -6.6f, q.y); b = cl(b) * passo(-.05f, .30f, k.labio); float pel = passo(.42f, .7f, ruido(p * V{6.5f, 4.5f, 6.5f}, 330)); c = mix(c, c * V{.40f, .40f, .44f}, b * t.barba * (.45f + .55f * pel)); }
  float lab = passo(.10f, -.06f, k.labio) * passo(7.5f, 8.4f, q.z); c = mix(c, mix(V{.33f, .125f, .10f}, V{.42f, .18f, .14f}, h), lab * .85f); asp = mix(asp, .36f, lab);
  if (sobrancelha > 0) { V s[4] = {{1.35f, 1.55f, 8.7f}, {2.6f, 2.15f, 8.6f}, {4.0f, 2.35f, 7.7f}, {5.2f, 1.75f, 6.3f}}; float u = 0; for (auto &w : s) w.z = 0; float e = m.z > 3 ? traco(V{m.x, m.y, 0}, s, &u) : 9.f; float larg = mix(.42f, .16f, u) * (.8f + .2f * sobrancelha); float fio = passo(.25f, .60f, .6f * ruido({m.x * 13.f + m.y * 9.f, m.y * 2.6f - m.x * 1.9f, 3}, 340) + .4f * ruido({m.x * 23.f + m.y * 15.f, m.y * 4.f - m.x * 3.f, 8}, 341)); float z = passo(larg + .22f, larg - .12f, e); c = mix(c, corSob, z * (.35f + .65f * fio) * sobrancelha); }
  { V e = m - R.olhoC; float r = comp(e); float ci = passo(.10f, .0f, std::fabs(k.fenda)) * passo(R.olhoR + .45f, R.olhoR + .1f, r) * passo(.2f, .6f, e.z); c = mix(c, V{.045f, .018f, .014f}, ci * .75f); } // linha dos cílios
  float bo = passo(.02f, -.25f, k.boca); c = mix(c, V{.055f, .012f, .010f}, bo); c = mix(c, V{.006f, .001f, .001f}, passo(8.2f, 5.2f, q.z) * bo); float na = passo(.35f, -.2f, elips(giraZ(giraX(m - V{.66f * R.narizLargo, -4.15f * R.narizComp - .95f, 9.95f + .3f * R.nariz}, .5f), -.25f), {0, 0, 0}, {.36f, .72f, .62f})); c = mix(c, V{.030f, .009f, .007f}, na * .85f); return c;
}
// quanto triângulo cada parte do rosto merece
static float pesoRosto(V p) { V q = noRosto(p), m{std::fabs(q.x), q.y, q.z}; if (q.z > 2) { float e = comp((m - R.olhoC) * V{.75f, 1, 1}), b = comp((m - V{1.0f, linhaBoca(1) - .1f, 9.0f}) * V{.62f, 1, .7f}), n = comp(m - V{.8f, -4.2f, 9.8f}); if (e < 1.9f || b < 1.7f) return 8; if (e < 2.8f || b < 2.8f || n < 1.8f) return 5.5f; if (q.y < 4) return 3.2f; } return comp(m - V{7.6f, -.7f, -.9f}) < 3.6f ? 3.2f : 1.8f; }
