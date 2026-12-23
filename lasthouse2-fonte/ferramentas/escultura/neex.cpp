// NEEX — o entregador: moço magro, boné e camisa polo vermelhos da pizzaria, calça escura, cara de quem não dorme.
#include "corpo.hpp"
static TomPele TP; static Estampa PIZZA, FATIA; static Calca CA;
static const V MANGA = {0, 0, 0}; static float along(V m) { return dot(m - B.ombro, unit(B.cotov - B.ombro)); }

// ---------------- camisa polo ----------------
static const V GOLA{0, 151.6f, -2.0f};
static float gola(V p, float *botao = nullptr) { // gola dobrada: faixa que sobe no pescoço e cai em duas pontas na frente
  V q = giraX(p - GOLA, -.30f); float a = std::atan2(std::fabs(q.x), q.z), r = std::hypot(q.x, q.z * .96f); float ab = passo(.42f, .10f, a); // ab: abertura na frente
  float topo = 1.6f - 1.4f * ab, base = -3.8f - 2.4f * sino((a - .60f) / .30f); float rt = 6.6f, rb = 9.8f + 1.0f * sino((a - .60f) / .4f); float h = cl((q.y - base) / (topo - base)); float s = std::fabs(r - mix(rb, rt, std::pow(h, .8f))) - .24f; float d = smax(s * .85f, std::max(q.y - topo, base - q.y), .3f); d = smax(d, (.30f - a) * 7.f, .3f); (void)botao; return d; }
static float polo(V p) {
  V m{std::fabs(p.x), p.y, p.z}; int sl = p.x < 0 ? 40 : 0; float d = troncoPano(p, .93f) - .9f; float t = cl((p.y - 86) / 44); V c{0, 0, -.4f};
  float cil = elips2(m.x, p.z - c.z, mix(17.6f, 14.8f, t), mix(12.4f, 10.9f, t)) * .97f; cil = smax(cil, p.y - 124, 9); d = smin(d, cil, 5);
  // dobras: leque da axila, sobra em cima do cinto, caimento
  V ax{B.ombro.x - 2.6f, 135.5f, 0}; float fr = p.z > -1 ? 0.f : 7.f, lad = passo(0, 4, std::fabs(p.z)); d -= raios(m, ax, {1, 0, 0}, {0, 1, 0}, 2.1f, 100 + sl + int(fr), 6, 17) * 1.15f * lad * passo(150, 138, p.y) * passo(.5f, 5, m.x);
  d -= (aneis(p.y + .22f * p.x, std::atan2(p.x, p.z), .13f, 131) - .3f) * .85f * passo(118, 100, p.y); d -= (caimento(p, 2.6f, 133) - .35f) * .75f * passo(122, 92, p.y);
  // manga solta
  float al = along(m), L = 18.0f; V e = unit(B.cotov - B.ombro), O = B.ombro + V{-2.6f, .3f, 0}; V mq = m; float rr = mix(6.0f, 7.0f, cl(al / L)); float mg = cone(mq, O, B.ombro + e * (L + 3), 6.2f, rr + .3f); float am = std::atan2(m.z - (B.ombro + e * al).z, dot(m - (B.ombro + e * al), cruz(e, V{0, 0, 1})));
  mg -= (aneis(al, am, .15f, 150 + sl) - .3f) * .8f * passo(2, 9, al); { V Oi = B.ombro + e * (L + 1); mg = smax(mg, al - L, .35f); mg = corta(mg, cone(m, B.ombro + e * (L - 7), Oi, rr - 2.2f, rr - .75f), .2f); } d = smin(d, mg, 3.0f);
  // barra e frente com botões
  float ba = 86.6f + .5f * std::sin(p.x * .23f + 1) + .35f * std::sin(p.x * .6f); d = smax(d, ba - p.y, .35f); if (p.z > 0) { float pl = std::max(std::fabs(p.x) - 1.55f, std::max(p.y - 148, 131.5f - p.y)); d -= .16f * passo(.12f, -.12f, pl); }
  return d;
}
static float botoes(V p) { float d = 9; for (int i = 0; i < 3; i++) { float y = 144.4f - i * 5.4f; V q{p.x, p.y - y, 0}; float r = std::hypot(q.x, q.y); if (p.z > 0) d = std::min(d, std::max(r - .52f, 0.f) + std::fabs(polo(p) - .10f) - .11f); } return d; }

// ---------------- boné ----------------
static float bone(V p, float *aba = nullptr) { V q = noRosto(p); float a = std::atan2(q.x, q.z); float d = elips(q, {0, 4.0f, -.8f}, {8.45f, 9.35f, 10.35f}); d = smin(d, elips(q, {0, 7.5f, 3.2f}, {6.7f, 5.2f, 6.2f}), 2.5f); d -= .10f * (fbm(q * .5f, 3, 170) - .5f) * 3; float k = a / (PI / 3) + .0f, cs = std::fabs(k - std::round(k)) * (PI / 3) * std::hypot(q.x, q.z); d += .09f * sino(cs / .16f); float bo = 2.75f + .13f * q.z; d = smax(d, bo - q.y, .25f); d = corta(d, elips(q, {0, 3.6f, -.8f}, {7.95f, 8.6f, 9.8f}), .15f); d = std::min(d, elips(q, {0, 13.25f, -.8f}, {.95f, .42f, .95f})); d = std::min(d, smax(smax(elips(q, {0, 4.0f, -.8f}, {8.62f, 9.52f, 10.52f}), bo - q.y, .15f), q.y - bo - 1.1f, .15f));
  float ys = 4.05f - .036f * q.x * q.x - .20f * (q.z - 8.5f) + .10f; float pl = elips2(q.x, q.z - 7.4f, 7.9f, 9.6f); float ab = smax(smax(pl, std::fabs(q.y - ys) - .20f, .2f), 4.0f - q.z, .3f); if (aba) *aba = ab; return smin(d, ab, .3f) * R.esc; }
static float bordaBone(V q) { return 2.75f + .13f * q.z; }
static float cabeloCurto(V p, float *w = nullptr) { V q = noRosto(p); float a = std::fabs(q.x); float lim = q.z > .8f ? mix(-2.6f, 1.5f, passo(1.2f, 3.6f, q.z)) : mix(-5.6f, -1.6f, passo(-6, -.5f, q.z)); float z = passo(lim - .5f, lim + .7f, q.y + .8f * (fbm(p * .9f, 2, 180) - .5f)); (void)a; z *= passo(bordaBone(q) + 1.4f, bordaBone(q) + .1f, q.y); if (w) *w = z; return z; }

static float pele(V p) { V m{std::fabs(p.x), p.y, p.z}; float d = cabecaH(p); if (p.y < 146) d = std::min(d, smax(bracoPele(m, .88f), 13.5f - along(m), .3f)); if (p.y < 104) d = smin(d, maoH(naMao(m), B.mao), 1.2f); return d; }
static float pelo(V p) { float w; cabeloCurto(p, &w); V q = noRosto(p); if (q.y < -8 || q.y > 14) return 0; float fio = ruido({std::atan2(q.x, q.z) * 46 + q.y * 1.3f, q.y * 1.0f, 4}, 182); return w * (.22f + .26f * fio + .16f * ruido(p * .9f, 183)); }
static float roupa(V p, int *qual = nullptr) { V m{std::fabs(p.x), p.y, p.z}; float d = 1e9f; int k = 0; auto poe = [&](float x, int i) { if (x < d) { d = x; k = i; } }; if (p.y > 80) { poe(polo(p), 1); poe(gola(p), 2); if (p.z > 5 && p.y > 130 && std::fabs(p.x) < 2) poe(botoes(p), 3); } if (p.y < 104) poe(calca(p, CA), 4); if (p.y < 14) { V q = m - B.torno; float so, ca, t = tenis(q, &so, &ca); poe(t, t == ca ? 7 : (so < t + .02f ? 6 : 5)); } if (p.y > 158) poe(bone(p), 8); if (qual) *qual = k; return d; }
static float corpoTodo(V p) { float d = pele(p); if (p.y > 156 && p.y < 180) d -= pelo(p) * 1.f; return std::min(d, roupa(p)); }
static float olhos(V p) { return p.y > 158 ? std::min(esfera(p, centroOlho(1), R.olhoR * R.esc), esfera(p, centroOlho(-1), R.olhoR * R.esc)) : 9; }
static float forma(V p) { return std::min(corpoTodo(p), bocaDentro(p)); }
static float fina(V p) { int k; float r = roupa(p, &k), a = pele(p); if (p.y > 156 && p.y < 180) a -= pelo(p); float d; if (r < a) { float x = .05f * (amarrotado(p, .55f, 190) - .4f) + .02f * (fbm(p * 3, 2, 191) - .5f); if (k == 4) x += .10f * (amarrotado(p, .34f, 192) - .4f); if (k >= 5) x = .02f * (fbm(p * 2.f, 3, 193) - .5f); if (k == 8 || k == 6) x *= .5f; d = r - x; } else d = a - poros(p); return std::min(d, bocaDentro(p)); }
static Tinta pinta(V p, V n) {
  Tinta t; int k; float r = roupa(p, &k), a = pele(p), pl = 0; if (p.y > 156 && p.y < 180) { pl = pelo(p); a -= pl; } if (bocaDentro(p) < std::min(r, a)) return corBocaDentro(p); float ao = fresta(forma, p, n, 2.5f), g = fbm(p * .5f, 4, 194), h = fbm(p * 2.2f, 3, 195);
  if (r < a) { t.sub = 0; float suj = passo(.52f, .72f, fbm(p * V{.12f, .08f, .12f}, 4, 196)); V verm = mix(V{.150f, .010f, .010f}, V{.215f, .018f, .015f}, g), esc{.012f, .011f, .013f};
    if (k == 1) { t.cor = verm; t.asp = .82f; if (p.z > 0 && p.x > 0) { float u = (p.x - 3.6f) / 9.0f, v = (p.y - 126.4f) / 9.0f; float e = PIZZA.ler(u, v) * passo(.25f, .5f, .35f + h); t.cor = mix(t.cor, V{.58f, .50f, .40f}, e * .92f); } } else if (k == 2) { t.cor = esc * 1.6f; t.asp = .85f; } else if (k == 3) { t.cor = {.42f, .38f, .32f}; t.asp = .35f; } else if (k == 4) { t.cor = mix(V{.010f, .010f, .012f}, V{.022f, .022f, .026f}, h); t.asp = .86f; float cos = sino((std::fabs(std::fabs(p.x) - B.quadril.x - 1) - 9.5f) / .3f); (void)cos; } else if (k == 5) { t.cor = V{.014f, .013f, .013f} * mix(.8f, 1.3f, g); t.asp = .5f; } else if (k == 6) { t.cor = mix(V{.05f, .045f, .04f}, V{.022f, .018f, .015f}, h); t.asp = .7f; } else if (k == 7) { t.cor = {.03f, .028f, .027f}; t.asp = .9f; }
    if (k == 8) { float ab; bone(p, &ab); V q = noRosto(p); t.cor = verm * 1.05f; t.asp = .78f; if (ab * R.esc < r + .03f && q.y < 4.05f - .036f * q.x * q.x - .20f * (q.z - 8.5f) - .02f) t.cor = V{.05f, .008f, .008f}; if (q.z > 3 && q.y > 4.6f) { float e = FATIA.ler((q.x + 2.9f) / 5.8f, (q.y - 5.3f) / 5.8f); t.cor = mix(t.cor, V{.58f, .50f, .40f}, e * .92f); } if (elips(q, {0, 3.6f, -.8f}, {8.05f, 8.7f, 9.9f}) < 0) t.cor = t.cor * .25f; }
    t.cor = mix(t.cor, V{.055f, .036f, .024f}, suj * .45f * passo(160, 20, p.y) + passo(12, 3, p.y) * .3f * h); t.cor = t.cor * mix(.55f, 1.f, passo(.08f, .75f, ao)); return t; }
  t.asp = mix(.52f, .42f, g); t.sub = .9f; V c = corPele(p, TP); if (p.y > 146) { Pontos q; cabecaH(p, &q); c = corRosto(p, c, TP, q, t.asp, 1.f); if (pl > .03f) { float f = ruido({std::atan2(p.x, p.z) * 46 + p.y * 1.3f, p.y * 1.0f, 4}, 182); c = mix(c, V{.014f, .010f, .008f} * mix(.6f, 1.7f, f), passo(.05f, .30f, pl) * .96f); t.asp = .55f; } } else { V m{std::fabs(p.x), p.y, p.z}; float u = 9; maoH(naMao(m), B.mao, &u); if (u < .05f) { c = mix(c, V{.42f, .24f, .18f}, .7f); t.asp = .32f; } else c = mix(c, V{.16f, .07f, .045f}, passo(.35f, .0f, u) * .5f + passo(.55f, .8f, h) * .25f * passo(104, 92, p.y)); }
  t.cor = c * mix(.5f, 1.f, passo(.08f, .75f, ao)); return t; }
// prévia mostra também os olhos (no jogo são peças separadas)
static float pf(V p) { return std::min(forma(p), olhos(p)); } static float pn(V p) { return std::min(fina(p), olhos(p)); }
static Tinta pp(V p, V n) { if (olhos(p) < forma(p)) { Tinta t; V o = centroOlho(p.x > 0 ? 1 : -1); float a = std::hypot(p.x - o.x, p.y - o.y); t.cor = {.42f, .38f, .34f}; t.asp = .12f; if (a < .60f) t.cor = {.045f, .022f, .012f}; if (a < .24f) t.cor = {.002f, .002f, .002f}; return t; } return pinta(p, n); }
static float peso(V p) { float m = 1; if (p.y > 151) m = pesoRosto(p); if (std::fabs(p.x) > 36 && p.y < 104) m = 2.6f; if (p.y > 140 && p.y < 151) m = 1.4f; return m; }
int main(int c, char **v) {
  R.c = {0, 164, .6f}; R.magro = .22f; R.gordo = 0; R.cranio = .96f; R.mandibula = .90f; R.queixo = .85f; R.nariz = 1.0f; R.narizLargo = .95f; R.boca = .92f; R.labio = .9f; R.olho = .58f; R.pescoco = 5.1f; R.pomo = 1.0f; SORRISO = -.022f; TP.base = {.43f, .255f, .185f}; TP.escura = {.24f, .115f, .080f}; TP.barba = .28f; TP.olheira = 1.0f; BO.podre = .35f; BO.torto = .28f;
  B.ombro.x = 15.6f; B.cotov.x = 30; B.punho.x = 41.5f; CA.cintura = 90; CA.rCoxa = 8.7f; CA.rJoelho = 6.7f; CA.rBarra = 6.9f; CA.quadrilX = 14.6f; CA.quadrilZ = 10.6f; prontaMao(.98f, .22f); fazerBoca(); PIZZA.abrir("pizza"); FATIA.abrir("fatia"); bool previa = c > 1 && std::string(v[1]) == "previa";
  Escultura e{previa ? pf : forma, previa ? pn : fina, previa ? pp : pinta, corpoTodo, {-58, -1, -20}, {58, 182, 24}, .30f, 19000, peso}; e.extras = bocaMalha; e.marca = [](V p) -> uint8_t { int k; float r = roupa(p, &k), a = pele(p) - (p.y > 156 ? pelo(p) : 0); return r < a + .02f ? (k == 8 ? 11 : 10) : 0; }; Juntas j = juntasPessoa(); e.ossos = esqueleto(j); e.focoUV = R.c + V{0, -3.5f, 5}; e.raioUV = 12; e.escalaUV = 2.6f; e.escalaMalha = 2.4f;
  e.vistas = {{"corpo", {-56, -1, -20}, {56, 180, 24}, 1.2f, {{0, 100, 430}, {270, 120, 330}, {-120, 110, -400}}, {0, 89, 0}, 26, 420, 760}, {"cabeca", {-13, 142, -14}, {13, 181, 20}, .6f, {{0, 162, 80}, {48, 163, 64}, {79, 161, 6}}, {0, 162.5f, 1.5f}, 27, 560, 700}, {"busto", {-26, 110, -16}, {26, 181, 20}, .8f, {{0, 146, 150}, {90, 150, 120}, {-60, 150, -140}}, {0, 144, 0}, 28, 560, 700}, {"mao", {30, 70, -14}, {60, 108, 16}, .6f, {{45, 88, 90}, {120, 90, 20}, {0, 88, 60}}, {47, 88, 1}, 26, 480, 640}, {"pe", {-24, -1, -20}, {24, 40, 24}, .8f, {{0, 40, 130}, {110, 30, 60}, {60, 60, -110}}, {0, 14, 2}, 26, 480, 480}};
  return oficina(c, v, e);
}
