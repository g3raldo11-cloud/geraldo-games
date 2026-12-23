// ESCULTOR — oficina de escultura do LAST HOUSE ONLINE.
// Uma escultura é uma função f(p) = distância até a pele (negativa por dentro), em centímetros.
// Daqui saem: prévia rápida, malha leve, mapa de relevo (normal no espaço do objeto), cor, brilho e sombra de fresta.
// Tudo é calculado direto da função, então o detalhe do relevo não depende do tamanho da malha.
#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <queue>
#include <string>
#include <unordered_map>
#include <vector>
#include <omp.h>

// ------------------------------------------------------------ conta
struct V { float x, y, z; };
static inline V operator+(V a, V b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static inline V operator-(V a, V b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static inline V operator-(V a) { return {-a.x, -a.y, -a.z}; }
static inline V operator*(V a, float k) { return {a.x * k, a.y * k, a.z * k}; }
static inline V operator*(float k, V a) { return a * k; }
static inline V operator*(V a, V b) { return {a.x * b.x, a.y * b.y, a.z * b.z}; }
static inline V operator/(V a, float k) { return a * (1.f / k); }
static inline V operator/(V a, V b) { return {a.x / b.x, a.y / b.y, a.z / b.z}; }
static inline V &operator+=(V &a, V b) { a = a + b; return a; }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline float comp(V a) { return std::sqrt(dot(a, a)); }
static inline V cruz(V a, V b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static inline V unit(V a) { float l = comp(a); return l > 1e-12f ? a / l : V{0, 1, 0}; }
static inline V vabs(V a) { return {std::fabs(a.x), std::fabs(a.y), std::fabs(a.z)}; }
static inline float mix(float a, float b, float t) { return a + (b - a) * t; }
static inline V mix(V a, V b, float t) { return a + (b - a) * t; }
static inline float cl(float x, float a = 0.f, float b = 1.f) { return x < a ? a : (x > b ? b : x); }
static inline float passo(float a, float b, float x) { float t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); } // smoothstep (aceita a > b)
static inline float sino(float x) { return std::exp(-x * x); }
static const float PI = 3.14159265f;

static inline V giraX(V p, float a) { float c = std::cos(a), s = std::sin(a); return {p.x, c * p.y - s * p.z, s * p.y + c * p.z}; }
static inline V giraY(V p, float a) { float c = std::cos(a), s = std::sin(a); return {c * p.x + s * p.z, p.y, -s * p.x + c * p.z}; }
static inline V giraZ(V p, float a) { float c = std::cos(a), s = std::sin(a); return {c * p.x - s * p.y, s * p.x + c * p.y, p.z}; }

// ------------------------------------------------------------ juntar e cortar macio
static inline float smin(float a, float b, float k) { if (k <= 0) return std::min(a, b); float h = std::max(k - std::fabs(a - b), 0.f) / k; return std::min(a, b) - h * h * k * 0.25f; }
static inline float smax(float a, float b, float k) { return -smin(-a, -b, k); }
static inline float corta(float a, float b, float k) { return smax(a, -b, k); } // tira b de a

// ------------------------------------------------------------ formas
static inline float esfera(V p, V c, float r) { return comp(p - c) - r; }
static inline float elips(V p, V c, V r) { V q = p - c; float k0 = comp(q / r), k1 = comp(q / (r * r)); return k1 < 1e-9f ? -std::min(r.x, std::min(r.y, r.z)) : k0 * (k0 - 1.f) / k1; }
static inline float caps(V p, V a, V b, float r) { V pa = p - a, ba = b - a; float h = cl(dot(pa, ba) / dot(ba, ba)); return comp(pa - ba * h) - r; }
// cone arredondado: raio ra em a, rb em b
static inline float cone(V p, V a, V b, float ra, float rb) { V pa = p - a, ba = b - a; float h = cl(dot(pa, ba) / dot(ba, ba)); return comp(pa - ba * h) - mix(ra, rb, h); }
static inline float caixa(V p, V c, V m, float r) { V q = vabs(p - c) - m + V{r, r, r}; V o{std::max(q.x, 0.f), std::max(q.y, 0.f), std::max(q.z, 0.f)}; return comp(o) + std::min(std::max(q.x, std::max(q.y, q.z)), 0.f) - r; }
static inline float cilY(V p, V c, float r, float h, float a) { V q = p - c; float dx = std::hypot(q.x, q.z) - r + a, dy = std::fabs(q.y) - h + a; return std::min(std::max(dx, dy), 0.f) + std::hypot(std::max(dx, 0.f), std::max(dy, 0.f)) - a; }
// distância até uma linha quebrada; devolve também a posição ao longo dela (0..1)
static inline float linha(V p, const V *pt, int n, float *tt = nullptr) {
  float melhor = 1e9f, tm = 0;
  for (int i = 0; i + 1 < n; i++) { V pa = p - pt[i], ba = pt[i + 1] - pt[i]; float h = cl(dot(pa, ba) / dot(ba, ba)); float d = dot(pa - ba * h, pa - ba * h); if (d < melhor) { melhor = d; tm = (i + h) / (n - 1); } }
  if (tt) *tt = tm;
  return std::sqrt(melhor);
}
template <int N> static inline float traco(V p, const V (&pt)[N], float *tt = nullptr) { return linha(p, pt, N, tt); }

// ------------------------------------------------------------ ruído
static inline uint32_t emb(uint32_t x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
static inline float acaso(int x, int y, int z, int s = 0) { return (emb(uint32_t(x) * 73856093u ^ uint32_t(y) * 19349663u ^ uint32_t(z) * 83492791u ^ uint32_t(s) * 2654435761u) & 0xffffff) / 16777216.f; }
static inline float ruido(V p, int s = 0) { // 0..1
  float fx = std::floor(p.x), fy = std::floor(p.y), fz = std::floor(p.z); int X = int(fx), Y = int(fy), Z = int(fz);
  float u = p.x - fx, v = p.y - fy, w = p.z - fz; u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10); w = w * w * w * (w * (w * 6 - 15) + 10);
  auto a = [&](int i, int j, int k) { return acaso(X + i, Y + j, Z + k, s); };
  return mix(mix(mix(a(0, 0, 0), a(1, 0, 0), u), mix(a(0, 1, 0), a(1, 1, 0), u), v), mix(mix(a(0, 0, 1), a(1, 0, 1), u), mix(a(0, 1, 1), a(1, 1, 1), u), v), w);
}
static inline float fbm(V p, int oit, int s = 0) { float a = 0.5f, t = 0, n = 0; for (int i = 0; i < oit; i++) { t += a * ruido(p, s + i * 17); n += a; a *= 0.5f; p = p * 2.03f + V{17.1f, 9.2f, 3.7f}; } return t / n; }
static inline float crista(V p, int oit, int s = 0) { float a = 0.5f, t = 0, n = 0; for (int i = 0; i < oit; i++) { float r = 1 - std::fabs(2 * ruido(p, s + i * 13) - 1); t += a * r * r; n += a; a *= 0.5f; p = p * 2.07f + V{7.3f, 11.9f, 5.1f}; } return t / n; }
// células: distância ao 1º e 2º pontos mais próximos e um número por célula
static inline void celulas(V p, float &d1, float &d2, float &id, int s = 0) {
  int X = int(std::floor(p.x)), Y = int(std::floor(p.y)), Z = int(std::floor(p.z)); d1 = d2 = 9; id = 0;
  for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    int a = X + i, b = Y + j, c = Z + k; V q{a + acaso(a, b, c, s), b + acaso(a, b, c, s + 1), c + acaso(a, b, c, s + 2)}; float d = comp(p - q);
    if (d < d1) { d2 = d1; d1 = d; id = acaso(a, b, c, s + 3); } else if (d < d2) d2 = d;
  }
}
static inline V torcer(V p, float esc, float forca, int s) { return p + V{ruido(p * esc, s) - .5f, ruido(p * esc, s + 1) - .5f, ruido(p * esc, s + 2) - .5f} * (2 * forca); }

// ------------------------------------------------------------ o que cada ponto da pele tem
struct Tinta { V cor{.5f, .4f, .35f}; float asp = .6f; float sub = 0; float metal = 0; }; // cor (linear), aspereza, luz que atravessa

template <class F> static inline V normalDe(const F &f, V p, float e) {
  // tetraedro: 4 contas em vez de 6
  float a = f(p + V{e, -e, -e}), b = f(p + V{-e, -e, e}), c = f(p + V{-e, e, -e}), d = f(p + V{e, e, e});
  return unit(V{a - b - c + d, -a - b + c + d, -a + b - c + d});
}
// sombra de fresta tirada da própria escultura
template <class F> static inline float fresta(const F &f, V p, V n, float alcance) { float o = 0, w = 0; for (int i = 1; i <= 6; i++) { float h = alcance * i * i / 36.f; float k = 1.f / (0.3f + i); o += k * cl(f(p + n * h) / h); w += k; } return o / w; }

// ------------------------------------------------------------ grade grossa (acelera a prévia e as sombras)
struct Grade { V lo, hi; float h; int nx, ny, nz; std::vector<float> d;
  template <class F> void encher(const F &f, V a, V b, float hh) { lo = a; hi = b; h = hh; nx = int((b.x - a.x) / h) + 2; ny = int((b.y - a.y) / h) + 2; nz = int((b.z - a.z) / h) + 2; d.resize(size_t(nx) * ny * nz);
#pragma omp parallel for schedule(dynamic, 2)
    for (int k = 0; k < nz; k++) for (int j = 0; j < ny; j++) for (int i = 0; i < nx; i++) d[(size_t(k) * ny + j) * nx + i] = f(V{lo.x + i * h, lo.y + j * h, lo.z + k * h}); }
  inline float ler(V p) const { float x = (p.x - lo.x) / h, y = (p.y - lo.y) / h, z = (p.z - lo.z) / h; int i = int(x), j = int(y), k = int(z); if (x < 0 || y < 0 || z < 0 || i >= nx - 1 || j >= ny - 1 || k >= nz - 1) return 1e3f; x -= i; y -= j; z -= k; const float *q = &d[(size_t(k) * ny + j) * nx + i]; size_t sy = nx, sz = size_t(nx) * ny; return mix(mix(mix(q[0], q[1], x), mix(q[sy], q[sy + 1], x), y), mix(mix(q[sz], q[sz + 1], x), mix(q[sz + sy], q[sz + sy + 1], x), y), z); }
};
// leitura macia (B-spline quadrática): sem quina entre as células, para a pele não mostrar a grade
static inline float macio(const Grade &g, V p) {
  float x = (p.x - g.lo.x) / g.h, y = (p.y - g.lo.y) / g.h, z = (p.z - g.lo.z) / g.h; int i = int(std::floor(x + .5f)), j = int(std::floor(y + .5f)), k = int(std::floor(z + .5f)); if (i < 1 || j < 1 || k < 1 || i >= g.nx - 1 || j >= g.ny - 1 || k >= g.nz - 1) return 1e3f;
  auto pesos = [](float t, float *w) { w[0] = .5f * (.5f - t) * (.5f - t); w[1] = .75f - t * t; w[2] = .5f * (.5f + t) * (.5f + t); }; float a[3], b[3], c[3]; pesos(x - i, a); pesos(y - j, b); pesos(z - k, c); float r = 0; size_t sy = g.nx, sz = size_t(g.nx) * g.ny; const float *q = &g.d[(size_t(k) - 1) * sz + (size_t(j) - 1) * sy + i - 1];
  for (int w = 0; w < 3; w++) for (int v = 0; v < 3; v++) { const float *l = q + w * sz + v * sy; r += c[w] * b[v] * (a[0] * l[0] + a[1] * l[1] + a[2] * l[2]); } return r;
}
// pele esticada: a superfície que uma bola de raio r toca rolando por fora (cobre os vãos entre costelas, tendões e ossos)
static Grade esticar(const Grade &A, float r) {
  Grade g = A; size_t sy = A.nx, sz = size_t(A.nx) * A.ny; std::vector<float> E(A.d.size(), 1e3f); std::vector<char> livre(A.d.size(), 0);
#pragma omp parallel for schedule(static)
  for (int k = 1; k < A.nz - 1; k++) for (int j = 1; j < A.ny - 1; j++) for (int i = 1; i < A.nx - 1; i++) { size_t q = k * sz + j * sy + i; float a = r - A.d[q]; if (a <= 0) { E[q] = 0; continue; } if (a > r + 3 * A.h + 2) continue; float soma = 0; for (size_t pas : {size_t(1), sy, sz}) { float t = 1e9f; for (int l = 0; l < 2; l++) { float b = r - A.d[l ? q + pas : q - pas]; if (b <= 0) t = std::min(t, A.h * a / (a - b)); } if (t < 1e8f) soma += 1 / (t * t + 1e-9f); } if (soma > 0) E[q] = 1 / std::sqrt(soma); else livre[q] = 1; }
  // varredura rápida: resolve |grad E| = 1 a partir da borda
  for (int volta = 0; volta < 8; volta++) { int di = volta & 1 ? -1 : 1, dj = volta & 2 ? -1 : 1, dk = volta & 4 ? -1 : 1;
    for (int k = dk > 0 ? 1 : A.nz - 2; k > 0 && k < A.nz - 1; k += dk) for (int j = dj > 0 ? 1 : A.ny - 2; j > 0 && j < A.ny - 1; j += dj) for (int i = di > 0 ? 1 : A.nx - 2; i > 0 && i < A.nx - 1; i += di) { size_t q = k * sz + j * sy + i; if (!livre[q]) continue; float a = std::min(E[q - 1], E[q + 1]), b = std::min(E[q - sy], E[q + sy]), c = std::min(E[q - sz], E[q + sz]); if (a > b) std::swap(a, b); if (b > c) std::swap(b, c); if (a > b) std::swap(a, b); if (a > 900) continue; float h = A.h, u = a + h; if (u > b) { float s = a + b, D = 2 * h * h - (a - b) * (a - b); u = .5f * (s + std::sqrt(std::max(D, 0.f))); if (u > c) { s = a + b + c; D = s * s - 3 * (a * a + b * b + c * c - h * h); u = (s + std::sqrt(std::max(D, 0.f))) / 3; } } if (u < E[q]) E[q] = u; } }
#pragma omp parallel for schedule(static)
  for (size_t q = 0; q < g.d.size(); q++) if (E[q] > 0 && E[q] < 900) g.d[q] = std::min(A.d[q], r - E[q]);
  return g;
}
static inline bool eixoRaio(float O, float D, float L, float H, float &t0, float &t1) { if (std::fabs(D) < 1e-9f) return O >= L && O <= H; float u = (L - O) / D, v = (H - O) / D; t0 = std::max(t0, std::min(u, v)); t1 = std::min(t1, std::max(u, v)); return true; }
static inline bool caixaRaio(V o, V d, V lo, V hi, float &t0, float &t1) { t0 = 0; t1 = 1e9f; return eixoRaio(o.x, d.x, lo.x, hi.x, t0, t1) && eixoRaio(o.y, d.y, lo.y, hi.y, t0, t1) && eixoRaio(o.z, d.z, lo.z, hi.z, t0, t1) && t0 < t1; }

struct Luz { V dir; V cor; float macia; };
struct Camera { V olho, alvo; float fov; int w, h; };

// prévia: a escultura com pele, luz principal, contraluz, sombra e fresta. Grava PPM.
template <class F, class P>
static void previa(const F &f, const P &pinta, const Grade &g, Camera c, const std::vector<Luz> &luzes, V ceu, const char *arq, bool barro = false, float expo = 1.f) {
  std::vector<uint8_t> img(size_t(c.w) * c.h * 3);
  V fr = unit(c.alvo - c.olho), di = unit(cruz(fr, V{0, 1, 0})), ci = cruz(di, fr); float tf = std::tan(c.fov * PI / 360);
#pragma omp parallel for schedule(dynamic, 4)
  for (int y = 0; y < c.h; y++) for (int x = 0; x < c.w; x++) {
    V soma{0, 0, 0};
    for (int am = 0; am < 1; am++) {
      float u = (2 * (x + .5f) / c.w - 1) * tf * c.w / c.h, v = (1 - 2 * (y + .5f) / c.h) * tf; V d = unit(fr + di * u + ci * v); float t0, t1; V cor{0.012f, 0.013f, 0.016f};
      if (caixaRaio(c.olho, d, g.lo, g.hi, t0, t1)) {
        float t = t0 + .01f; bool bateu = false; V p{0, 0, 0};
        for (int i = 0; i < 260 && t < t1; i++) { p = c.olho + d * t; float q = g.ler(p); if (q > g.h * 1.8f) { t += (q - g.h * .9f) * .8f; continue; } q = f(p); if (q < 0.0015f * t * .1f + .004f) { bateu = true; break; } t += std::max(q * .7f, .006f); }
        if (bateu) {
          float px = t * tf * 2 / c.h; V n = normalDe(f, p, std::max(.02f, px * .6f)); Tinta m; if (!barro) m = pinta(p, n); else { m.cor = {.42f, .36f, .32f}; m.asp = .55f; }
          float ao = fresta(f, p, n, 4.f); V vv = -d; V luz = ceu * (ao * (.6f + .4f * n.y));
          V espec{0, 0, 0};
          for (auto &L : luzes) {
            float nl = dot(n, L.dir); float som = 1; if (nl > -.35f) { float tt = .25f; for (int i = 0; i < 40 && tt < 60; i++) { V q = p + n * .12f + L.dir * tt; float h = g.ler(q); if (h > 500) break; if (h < g.h * 1.5f) h = f(q); som = std::min(som, L.macia * h / tt + .0f); if (som < .002f) { som = 0; break; } tt += std::max(h * .8f, .12f); } som = cl(som); }
            V wr = barro ? V{.0f, .0f, .0f} : V{.35f, .14f, .08f} * m.sub; V dif{cl((nl + wr.x) / (1 + wr.x)), cl((nl + wr.y) / (1 + wr.y)), cl((nl + wr.z) / (1 + wr.z))}; float sm = mix(som, 1.f, 0.f);
            luz += dif * L.cor * sm; if (nl > 0) { V hh = unit(vv + L.dir); float nh = cl(dot(n, hh)), nv = std::max(1e-3f, dot(n, vv)), a = m.asp * m.asp, a2 = a * a; float D = a2 / (PI * std::pow(nh * nh * (a2 - 1) + 1, 2.f)); float kk = (m.asp + 1) * (m.asp + 1) / 8; float G = 1 / ((nl * (1 - kk) + kk) * (nv * (1 - kk) + kk) * 4); float Fz = .04f + .96f * std::pow(1 - cl(dot(hh, vv)), 5.f); espec += L.cor * (D * G * Fz * nl * sm * PI); }
          }
          cor = m.cor * luz + espec * (.3f + .7f * ao);
        }
      }
      soma += cor;
    }
    V k = soma * expo; auto tom = [](float q) { q = std::max(0.f, q); q = q * (2.51f * q + .03f) / (q * (2.43f * q + .59f) + .14f); return uint8_t(255 * cl(std::pow(q, 1 / 2.2f))); };
    uint8_t *o = &img[(size_t(y) * c.w + x) * 3]; o[0] = tom(k.x); o[1] = tom(k.y); o[2] = tom(k.z);
  }
  FILE *a = std::fopen(arq, "wb"); std::fprintf(a, "P6\n%d %d\n255\n", c.w, c.h); std::fwrite(img.data(), 1, img.size(), a); std::fclose(a);
}

// ------------------------------------------------------------ malha
struct Malha { std::vector<V> v, n; std::vector<std::array<int, 3>> t; };

// redes de superfície em blocos: só calcula perto da pele
template <class F> static Malha malhar(const F &f, V lo, V hi, float h, float folga = 1.5f) {
  const int B = 12; int bx = int(std::ceil((hi.x - lo.x) / (h * B))), by = int(std::ceil((hi.y - lo.y) / (h * B))), bz = int(std::ceil((hi.z - lo.z) / (h * B)));
  struct Bloco { std::vector<float> d; std::vector<int> id; }; std::vector<Bloco *> bl(size_t(bx) * by * bz, nullptr); float raio = h * B * .8661f;
#pragma omp parallel for schedule(dynamic, 8)
  for (int64_t q = 0; q < int64_t(bl.size()); q++) { int i = q % bx, j = (q / bx) % by, k = q / (int64_t(bx) * by); V c{lo.x + (i + .5f) * h * B, lo.y + (j + .5f) * h * B, lo.z + (k + .5f) * h * B}; if (std::fabs(f(c)) > raio * folga) continue; auto *b = new Bloco; b->d.resize((B + 1) * (B + 1) * (B + 1)); bool pos = false, neg = false; for (int z = 0; z <= B; z++) for (int y = 0; y <= B; y++) for (int x = 0; x <= B; x++) { float d = f(V{lo.x + (i * B + x) * h, lo.y + (j * B + y) * h, lo.z + (k * B + z) * h}); if (d == 0) d = 1e-6f; b->d[(z * (B + 1) + y) * (B + 1) + x] = d; (d < 0 ? neg : pos) = true; } if (pos && neg) { b->id.assign(B * B * B, -1); bl[q] = b; } else delete b; }
  Malha m; auto idx = [&](int x, int y, int z) { return (z * (B + 1) + y) * (B + 1) + x; };
  for (int64_t q = 0; q < int64_t(bl.size()); q++) if (auto *b = bl[q]) { int bi = q % bx, bj = (q / bx) % by, bk = q / (int64_t(bx) * by); for (int z = 0; z < B; z++) for (int y = 0; y < B; y++) for (int x = 0; x < B; x++) { float c[8]; int s = 0; for (int e = 0; e < 8; e++) { c[e] = b->d[idx(x + (e & 1), y + ((e >> 1) & 1), z + (e >> 2))]; if (c[e] < 0) s |= 1 << e; } if (s == 0 || s == 255) continue; V a{0, 0, 0}; int nn = 0; static const int E[12][2] = {{0, 1}, {2, 3}, {4, 5}, {6, 7}, {0, 2}, {1, 3}, {4, 6}, {5, 7}, {0, 4}, {1, 5}, {2, 6}, {3, 7}}; for (auto &e : E) if (((s >> e[0]) & 1) != ((s >> e[1]) & 1)) { float t = c[e[0]] / (c[e[0]] - c[e[1]]); V p0{float(e[0] & 1), float((e[0] >> 1) & 1), float(e[0] >> 2)}, p1{float(e[1] & 1), float((e[1] >> 1) & 1), float(e[1] >> 2)}; a += mix(p0, p1, t); nn++; } a = a / float(nn); b->id[(z * B + y) * B + x] = int(m.v.size()); m.v.push_back(V{lo.x + (bi * B + x + a.x) * h, lo.y + (bj * B + y + a.y) * h, lo.z + (bk * B + z + a.z) * h}); } }
  auto pega = [&](int X, int Y, int Z) -> int { if (X < 0 || Y < 0 || Z < 0) return -1; int i = X / B, j = Y / B, k = Z / B; if (i >= bx || j >= by || k >= bz) return -1; auto *b = bl[(size_t(k) * by + j) * bx + i]; return b ? b->id[((Z % B) * B + (Y % B)) * B + (X % B)] : -1; };
  for (int64_t q = 0; q < int64_t(bl.size()); q++) if (auto *b = bl[q]) { int bi = q % bx, bj = (q / bx) % by, bk = q / (int64_t(bx) * by); for (int z = 0; z < B; z++) for (int y = 0; y < B; y++) for (int x = 0; x < B; x++) { float d0 = b->d[idx(x, y, z)]; int X = bi * B + x, Y = bj * B + y, Z = bk * B + z; for (int e = 0; e < 3; e++) { float d1 = b->d[e == 0 ? idx(x + 1, y, z) : e == 1 ? idx(x, y + 1, z) : idx(x, y, z + 1)]; if ((d0 < 0) == (d1 < 0)) continue; int a, bb, c, d; if (e == 0) { a = pega(X, Y - 1, Z - 1); bb = pega(X, Y, Z - 1); c = pega(X, Y, Z); d = pega(X, Y - 1, Z); } else if (e == 1) { a = pega(X - 1, Y, Z - 1); bb = pega(X - 1, Y, Z); c = pega(X, Y, Z); d = pega(X, Y, Z - 1); } else { a = pega(X - 1, Y - 1, Z); bb = pega(X, Y - 1, Z); c = pega(X, Y, Z); d = pega(X - 1, Y, Z); } if (a < 0 || bb < 0 || c < 0 || d < 0) continue; if (d0 > 0) std::swap(bb, d); V A = m.v[a], Bv = m.v[bb], C = m.v[c], Dv = m.v[d]; if (dot(A - C, A - C) < dot(Bv - Dv, Bv - Dv)) { m.t.push_back({a, bb, c}); m.t.push_back({a, c, d}); } else { m.t.push_back({bb, c, d}); m.t.push_back({bb, d, a}); } } } }
  for (auto *b : bl) delete b; return m;
}

static void normais(Malha &m) { m.n.assign(m.v.size(), V{0, 0, 0}); for (auto &t : m.t) { V n = cruz(m.v[t[1]] - m.v[t[0]], m.v[t[2]] - m.v[t[0]]); for (int i : t) m.n[i] += n; } for (auto &n : m.n) n = unit(n); }

// deixa só pedaços com pelo menos "minimo" triângulos (some com farelos)
static void tirarFarelo(Malha &m, int minimo) { std::vector<int> p(m.v.size()); for (size_t i = 0; i < p.size(); i++) p[i] = int(i); auto acha = [&](int a) { while (p[a] != a) a = p[a] = p[p[a]]; return a; }; for (auto &t : m.t) { int a = acha(t[0]); p[acha(t[1])] = a; p[acha(t[2])] = a; } std::unordered_map<int, int> c; for (auto &t : m.t) c[acha(t[0])]++; std::vector<std::array<int, 3>> nt; for (auto &t : m.t) if (c[acha(t[0])] >= minimo) nt.push_back(t); std::vector<int> r(m.v.size(), -1); std::vector<V> nv; for (auto &t : nt) for (int &i : t) { if (r[i] < 0) { r[i] = int(nv.size()); nv.push_back(m.v[i]); } i = r[i]; } m.v = nv; m.t = nt; }

// emagrecer a malha (erro quadrático), com peso por região: onde o peso é maior sobra mais triângulo
struct Q10 { double a[10] = {0}; void mais(const Q10 &o) { for (int i = 0; i < 10; i++) a[i] += o.a[i]; } double erro(double x, double y, double z) const { return a[0] * x * x + 2 * a[1] * x * y + 2 * a[2] * x * z + 2 * a[3] * x + a[4] * y * y + 2 * a[5] * y * z + 2 * a[6] * y + a[7] * z * z + 2 * a[8] * z + a[9]; } };
template <class W> static void emagrecer(Malha &m, int alvo, const W &peso) {
  int nv = int(m.v.size()); std::vector<Q10> q(nv); std::vector<std::vector<int>> vt(nv); std::vector<char> tv(m.t.size(), 1), vv(nv, 1); std::vector<int> ver(nv, 0);
  for (size_t i = 0; i < m.t.size(); i++) { auto &t = m.t[i]; V a = m.v[t[0]], b = m.v[t[1]], c = m.v[t[2]]; V n = cruz(b - a, c - a); double ar = comp(n); if (ar > 1e-12) { n = n / float(ar); double w = ar * std::pow(double(peso((a + b + c) / 3.f)), 2.0), d = -dot(n, a), x = n.x, y = n.y, z = n.z; Q10 k; double v[10] = {x * x, x * y, x * z, x * d, y * y, y * z, y * d, z * z, z * d, d * d}; for (int e = 0; e < 10; e++) k.a[e] = v[e] * w; for (int e : t) q[e].mais(k); } for (int e : t) vt[e].push_back(int(i)); }
  struct It { float c; int a, b, va, vb; V p; bool operator<(const It &o) const { return c > o.c; } }; std::priority_queue<It> fila;
  auto custo = [&](int a, int b) { Q10 s = q[a]; s.mais(q[b]); V A = m.v[a], B = m.v[b]; double M[3][4] = {{s.a[0], s.a[1], s.a[2], -s.a[3]}, {s.a[1], s.a[4], s.a[5], -s.a[6]}, {s.a[2], s.a[5], s.a[7], -s.a[8]}}; V melhor = (A + B) * .5f; double cm = s.erro(melhor.x, melhor.y, melhor.z); for (V p : {A, B}) { double c = s.erro(p.x, p.y, p.z); if (c < cm) { cm = c; melhor = p; } } double det = M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]); if (std::fabs(det) > 1e-9) { auto D = [&](int c) { double N[3][3]; for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) N[i][j] = j == c ? M[i][3] : M[i][j]; return N[0][0] * (N[1][1] * N[2][2] - N[1][2] * N[2][1]) - N[0][1] * (N[1][0] * N[2][2] - N[1][2] * N[2][0]) + N[0][2] * (N[1][0] * N[2][1] - N[1][1] * N[2][0]); }; V p{float(D(0) / det), float(D(1) / det), float(D(2) / det)}; if (comp(p - melhor) < 2 * comp(A - B)) { double c = s.erro(p.x, p.y, p.z); if (c < cm) { cm = c; melhor = p; } } } It r; r.a = a; r.b = b; r.va = ver[a]; r.vb = ver[b]; r.p = melhor; float w = peso(melhor); r.c = float(std::max(cm, 0.0) + 1e-7 * dot(A - B, A - B) * w * w); return r; };
  for (auto &t : m.t) for (int e = 0; e < 3; e++) { int a = t[e], b = t[(e + 1) % 3]; if (a < b) fila.push(custo(a, b)); }
  int nt = int(m.t.size()); std::vector<int> marca(nv, 0); int mk = 0;
  while (nt > alvo && !fila.empty()) { It i = fila.top(); fila.pop(); if (!vv[i.a] || !vv[i.b] || i.va != ver[i.a] || i.vb != ver[i.b]) continue; int a = i.a, b = i.b; mk++; int viz = 0; for (int t : vt[a]) if (tv[t]) for (int e : m.t[t]) if (e != a) marca[e] = mk; std::vector<int> cm2; for (int t : vt[b]) if (tv[t]) for (int e : m.t[t]) if (e != b && e != a && marca[e] == mk) { marca[e] = -mk; viz++; } if (viz != 2) continue; bool vira = false; for (int s = 0; s < 2 && !vira; s++) { int x = s ? b : a, y = s ? a : b; for (int t : vt[x]) if (tv[t]) { auto &T = m.t[t]; if (T[0] == y || T[1] == y || T[2] == y) continue; V p[3], r[3]; for (int e = 0; e < 3; e++) { p[e] = m.v[T[e]]; r[e] = T[e] == x ? i.p : p[e]; } V n0 = cruz(p[1] - p[0], p[2] - p[0]), n1 = cruz(r[1] - r[0], r[2] - r[0]); float l0 = comp(n0), l1 = comp(n1); if (l1 < 1e-10f || dot(n0, n1) < .25f * l0 * l1) { vira = true; break; } float mx = std::max(comp(r[1] - r[0]), std::max(comp(r[2] - r[1]), comp(r[0] - r[2]))); if (l1 / (mx * mx + 1e-12f) < .035f) { vira = true; break; } } } if (vira) continue;
    m.v[a] = i.p; q[a].mais(q[b]); vv[b] = 0; ver[a]++; for (int t : vt[b]) if (tv[t]) { auto &T = m.t[t]; if (T[0] == a || T[1] == a || T[2] == a) { tv[t] = 0; nt--; } else { for (int &e : T) if (e == b) e = a; vt[a].push_back(t); } } std::vector<int> l; mk++; for (int t : vt[a]) if (tv[t]) { l.push_back(t); } vt[a] = l; for (int t : l) for (int e : m.t[t]) if (e != a && marca[e] != mk) { marca[e] = mk; fila.push(custo(a, e)); } }
  std::vector<int> r(nv, -1); Malha o; for (size_t i = 0; i < m.t.size(); i++) if (tv[i]) { auto T = m.t[i]; for (int &e : T) { if (r[e] < 0) { r[e] = int(o.v.size()); o.v.push_back(m.v[e]); } e = r[e]; } o.t.push_back(T); } m = o;
}

// ------------------------------------------------------------ arquivos crus (o Python lê com numpy)
template <class T> static void gravar(const std::string &nome, const T *d, size_t n) { FILE *a = std::fopen(nome.c_str(), "wb"); std::fwrite(d, sizeof(T), n, a); std::fclose(a); }
template <class T> static std::vector<T> ler(const std::string &nome) { FILE *a = std::fopen(nome.c_str(), "rb"); if (!a) { std::fprintf(stderr, "sem %s\n", nome.c_str()); std::exit(1); } std::fseek(a, 0, SEEK_END); size_t n = std::ftell(a) / sizeof(T); std::rewind(a); std::vector<T> d(n); if (std::fread(d.data(), sizeof(T), n, a) != n) std::exit(1); std::fclose(a); return d; }
static void gravarMalha(const std::string &base, const Malha &m) { gravar(base + ".v", m.v.data(), m.v.size()); gravar(base + ".t", m.t.data(), m.t.size()); }

// ------------------------------------------------------------ assar: calcula relevo, cor e brilho em cada ponto da textura
// entrada: base.uvv (posições), base.uvn (normais), base.uvu (uv), base.uvt (triângulos). Saída: base.nor/.cor/.orm (RGB 8 bits)
template <class F, class FD, class P>
static void assar(const F &forma, const FD &fina, const P &pinta, const std::string &base, int N, float e, float alcance) {
  auto v = ler<V>(base + ".uvv"), n = ler<V>(base + ".uvn"); auto uv = ler<std::array<float, 2>>(base + ".uvu"); auto tr = ler<std::array<int, 3>>(base + ".uvt");
  std::vector<int> dono(size_t(N) * N, -1); std::vector<std::array<float, 2>> ba(size_t(N) * N);
  for (size_t i = 0; i < tr.size(); i++) { auto &T = tr[i]; float X[3], Y[3]; for (int k = 0; k < 3; k++) { X[k] = uv[T[k]][0] * N - .5f; Y[k] = uv[T[k]][1] * N - .5f; } float ar = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]); if (std::fabs(ar) < 1e-9f) continue; int x0 = std::max(0, int(std::floor(std::min({X[0], X[1], X[2]}) - 1))), x1 = std::min(N - 1, int(std::ceil(std::max({X[0], X[1], X[2]}) + 1))), y0 = std::max(0, int(std::floor(std::min({Y[0], Y[1], Y[2]}) - 1))), y1 = std::min(N - 1, int(std::ceil(std::max({Y[0], Y[1], Y[2]}) + 1)));
    for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) { float w1 = ((x - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (y - Y[0])) / ar, w2 = ((X[1] - X[0]) * (y - Y[0]) - (x - X[0]) * (Y[1] - Y[0])) / ar, w0 = 1 - w1 - w2; float mi = std::min(w0, std::min(w1, w2)); size_t q = size_t(y) * N + x; if (mi >= -1e-4f) { dono[q] = int(i); ba[q] = {w1, w2}; } else if (dono[q] < 0) { float dl = -mi * std::sqrt(std::fabs(ar)); if (dl < 1.2f) { dono[q] = -2 - int(i); ba[q] = {w1, w2}; } } } }
  std::vector<uint8_t> nor(size_t(N) * N * 3), cor(size_t(N) * N * 3), orm(size_t(N) * N * 3); std::vector<char> tem(size_t(N) * N, 0);
#pragma omp parallel for schedule(dynamic, 8)
  for (int y = 0; y < N; y++) for (int x = 0; x < N; x++) { size_t q = size_t(y) * N + x; int d = dono[q]; if (d == -1) continue; if (d < -1) d = -2 - d; auto &T = tr[d]; float w1 = ba[q][0], w2 = ba[q][1], w0 = 1 - w1 - w2; V p0 = v[T[0]] * w0 + v[T[1]] * w1 + v[T[2]] * w2, nn = unit(n[T[0]] * w0 + n[T[1]] * w1 + n[T[2]] * w2); V p = p0; float anda = 0; for (int i = 0; i < 14; i++) { float k = forma(p); if (std::fabs(k) < .0015f) break; anda = cl(anda - k * .85f, -alcance, alcance); p = p0 + nn * anda; }
    if (std::fabs(forma(p)) > .05f) { p = p0; for (int i = 0; i < 8; i++) { float k = forma(p); if (std::fabs(k) < .002f) break; p = p - normalDe(forma, p, .05f) * (k * .9f); } }
    V nf = normalDe(fina, p, e); Tinta m = pinta(p, nf); float ao = fresta(forma, p, normalDe(forma, p, .06f), 5.f); float dit = acaso(x, y, 7) - .5f; auto b8 = [&](float k) { return uint8_t(cl(k * 255 + .5f + dit * .6f, 0, 255)); }; auto srgb = [](float k) { k = cl(k); return k <= .0031308f ? k * 12.92f : 1.055f * std::pow(k, 1 / 2.4f) - .055f; };
    uint8_t *a = &nor[q * 3], *b = &cor[q * 3], *c = &orm[q * 3]; a[0] = b8(nf.x * .5f + .5f); a[1] = b8(nf.y * .5f + .5f); a[2] = b8(nf.z * .5f + .5f); b[0] = b8(srgb(m.cor.x)); b[1] = b8(srgb(m.cor.y)); b[2] = b8(srgb(m.cor.z)); c[0] = b8(ao); c[1] = b8(m.asp); c[2] = b8(m.sub); tem[q] = 1; }
  // borda: espalha a cor para fora das ilhas, para não aparecer risco
  for (int r = 0; r < 12; r++) { std::vector<std::pair<size_t, size_t>> nv; for (int y = 0; y < N; y++) for (int x = 0; x < N; x++) { size_t q = size_t(y) * N + x; if (tem[q]) continue; for (auto &o : {std::pair<int, int>{1, 0}, {-1, 0}, {0, 1}, {0, -1}}) { int X = x + o.first, Y = y + o.second; if (X < 0 || Y < 0 || X >= N || Y >= N) continue; size_t s = size_t(Y) * N + X; if (tem[s]) { nv.push_back({q, s}); break; } } } for (auto &k : nv) { for (int c = 0; c < 3; c++) { nor[k.first * 3 + c] = nor[k.second * 3 + c]; cor[k.first * 3 + c] = cor[k.second * 3 + c]; orm[k.first * 3 + c] = orm[k.second * 3 + c]; } tem[k.first] = 1; } }
  for (size_t q = 0; q < tem.size(); q++) if (!tem[q]) { nor[q * 3] = nor[q * 3 + 1] = 128; nor[q * 3 + 2] = 255; orm[q * 3] = 255; orm[q * 3 + 1] = 160; }
  gravar(base + ".nor", nor.data(), nor.size()); gravar(base + ".cor", cor.data(), cor.size()); gravar(base + ".orm", orm.data(), orm.size());
}
static double agora() { return omp_get_wtime(); }

// ============================================================ oficina: tudo que vira um personagem do jogo
// peças extras da malha (dente, garra, língua, cacho): tubo por anéis ao longo de uma linha
static void tubo(Malha &m, std::vector<uint8_t> &g, uint8_t tag, const std::vector<V> &pt, const std::vector<float> &r, int lados, bool ponta = true) {
  int n = int(pt.size()), b0 = int(m.v.size()); V u{0, 0, 0};
  for (int i = 0; i < n; i++) { V d = unit(pt[std::min(i + 1, n - 1)] - pt[std::max(i - 1, 0)]); if (i == 0) u = unit(cruz(std::fabs(d.y) < .9f ? V{0, 1, 0} : V{1, 0, 0}, d)); u = unit(u - d * dot(u, d)); V w = cruz(d, u); for (int k = 0; k < lados; k++) { float a = 2 * PI * k / lados; m.v.push_back(pt[i] + (u * std::cos(a) + w * std::sin(a)) * r[i]); g.push_back(tag); } }
  for (int i = 0; i + 1 < n; i++) for (int k = 0; k < lados; k++) { int a = b0 + i * lados + k, b = b0 + i * lados + (k + 1) % lados, c = a + lados, d = b + lados; m.t.push_back({a, b, d}); m.t.push_back({a, d, c}); }
  if (ponta) { V d = unit(pt[n - 1] - pt[n - 2]); m.v.push_back(pt[n - 1] + d * r[n - 1] * .7f); g.push_back(tag); int c = int(m.v.size()) - 1; for (int k = 0; k < lados; k++) m.t.push_back({b0 + (n - 1) * lados + k, b0 + (n - 1) * lados + (k + 1) % lados, c}); }
}
// mechas compridas: nascem no couro, deslizam por cima da cabeça e do corpo e caem com o próprio peso
struct Mecha { std::vector<V> p; float larg, fina; bool costas; float claro; };
struct Mechas { Malha m; std::vector<uint8_t> g; std::vector<float> luz; std::vector<std::array<float, 2>> uv; int k = 0;
  // fita grossa no meio e fina nas bordas, de frente para fora do corpo
  template <class F> void fita(const Mecha &a, const F &f, float luzAlta, int lados = 4) { int n = int(a.p.size()); size_t b0 = m.v.size(); V fora{0, 0, 0}; uint8_t tag = uint8_t((int(255 * acaso(k, 13, 0)) & ~1) | (a.costas ? 1 : 0));
    for (int i = 0; i < n; i++) { V d = unit(a.p[std::min(i + 1, n - 1)] - a.p[std::max(i - 1, 0)]); V nn = normalDe(f, a.p[i], .6f); fora = i ? unit(fora * .55f + nn * .45f) : nn; fora = unit(fora - d * dot(fora, d)); V l = cruz(d, fora); float s = i / float(n - 1), w = a.larg * mix(.55f, 1.f, passo(0, .12f, s)) * (1 - .93f * passo(.55f, 1.f, s) * s); float e = a.fina * (1 - .8f * passo(.6f, 1, s)); for (int q = 0; q < lados; q++) { float t = 2 * PI * q / lados; V x = a.p[i] + l * (std::cos(t) * w) + fora * (std::sin(t) * e); m.v.push_back(x); g.push_back(tag); uv.push_back({std::fabs(2.f * q / lados - 1), s}); luz.push_back(a.claro * mix(.10f, 1.f, passo(-.1f, luzAlta, f(x)))); } }
    for (int i = 0; i + 1 < n; i++) for (int q = 0; q < lados; q++) { int A = int(b0) + i * lados + q, B = int(b0) + i * lados + (q + 1) % lados, C = A + lados, D = B + lados; m.t.push_back({A, B, D}); m.t.push_back({A, D, C}); } k++; }
  void gravarTudo(const std::string &base) { normais(m); gravarMalha(base + "_cabelo", m); gravar(base + "_cabelo.n", m.n.data(), m.n.size()); gravar(base + "_cabelo.g", g.data(), g.size()); gravar(base + "_cabelo.u", uv.data(), uv.size()); gravar(base + "_cabelo.c", luz.data(), luz.size()); std::printf("cabelo: %d mechas, %zu triangulos\n", k, m.t.size()); } };
// esqueleto: mesmos nomes de osso que o jogo já usa. y = direção do osso; z = para onde ele dobra
struct Osso { std::string nome, pai; V a, b, z; float raio, macio; };
struct Juntas { // tudo do lado esquerdo (+x); o direito é espelhado
  V coluna[6], pescoco[4], topo, queixoA, queixoB, olho{0, 0, 0}, claviA, ombro, cotovelo, punho, dedos[5][4], quadril, joelho, tornozelo, peA, peB, palma{-1, 0, 0};
  float rTronco = 11, rBraco = 4, rPerna = 7, rPesc = 5, rDedo = .9f, macio = 1; bool temDedos = true, temPernas = true, temBracos = true;
};
static std::vector<Osso> esqueleto(const Juntas &j) {
  std::vector<Osso> o; float k = j.macio; const char *col[5] = {"spine05", "spine04", "spine03", "spine02", "spine01"}; for (int i = 0; i < 5; i++) o.push_back({col[i], i ? col[i - 1] : "raiz", j.coluna[i], j.coluna[i + 1], {0, 0, 1}, j.rTronco, 5 * k});
  const char *pe[3] = {"neck01", "neck02", "neck03"}; for (int i = 0; i < 3; i++) o.push_back({pe[i], i ? pe[i - 1] : "spine01", j.pescoco[i], j.pescoco[i + 1], {0, 0, 1}, j.rPesc, 2.4f * k}); o.push_back({"head", "neck03", j.pescoco[3], j.topo, {0, 0, 1}, 8, 2 * k}); if (comp(j.queixoB - j.queixoA) > .1f) o.push_back({"jaw", "head", j.queixoA, j.queixoB, {0, -1, 0}, 3, .9f * k});
  for (int l = 0; l < 2; l++) { std::string s = l ? ".R" : ".L"; auto e = [&](V p) { return l ? V{-p.x, p.y, p.z} : p; }; auto poe = [&](const std::string &n, const std::string &pai, V a, V b, V z, float r, float m) { o.push_back({n + s, pai, e(a), e(b), e(z), r, m}); };
    if (comp(j.olho) > .1f) poe("eye", "head", j.olho, j.olho + V{0, 0, 2}, {0, -1, 0}, 1.2f, .2f);
    if (j.temBracos) { poe("clavicle", "spine01", j.claviA, j.ombro, {0, 0, 1}, j.rBraco, 3.5f * k); V mu = mix(j.ombro, j.cotovelo, .5f), ma = mix(j.cotovelo, j.punho, .5f); poe("upperarm01", "clavicle" + s, j.ombro, mu, {0, 0, 1}, j.rBraco, 3 * k); poe("upperarm02", "upperarm01" + s, mu, j.cotovelo, {0, 0, 1}, j.rBraco, 3 * k); poe("lowerarm01", "upperarm02" + s, j.cotovelo, ma, {0, 0, 1}, j.rBraco * .8f, 2.2f * k); poe("lowerarm02", "lowerarm01" + s, ma, j.punho, {0, 0, 1}, j.rBraco * .7f, 3 * k);
      V mao = mix(j.dedos[2][0], j.punho, .25f); poe("wrist", "lowerarm02" + s, j.punho, mao, j.palma, j.rBraco * .8f, 1.4f * k); if (j.temDedos) for (int d = 0; d < 5; d++) for (int f = 0; f < 3; f++) { std::string n = "finger" + std::to_string(d + 1) + "-" + std::to_string(f + 1), p = f ? "finger" + std::to_string(d + 1) + "-" + std::to_string(f) : "wrist"; poe(n, p + s, j.dedos[d][f], j.dedos[d][f + 1], j.palma, j.rDedo, .55f * k); } }
    if (j.temPernas) { V mu = mix(j.quadril, j.joelho, .5f), ma = mix(j.joelho, j.tornozelo, .5f); poe("upperleg01", "raiz", j.quadril, mu, {0, 0, -1}, j.rPerna, 4.5f * k); poe("upperleg02", "upperleg01" + s, mu, j.joelho, {0, 0, -1}, j.rPerna, 4 * k); poe("lowerleg01", "upperleg02" + s, j.joelho, ma, {0, 0, -1}, j.rPerna * .8f, 2.6f * k); poe("lowerleg02", "lowerleg01" + s, ma, j.tornozelo, {0, 0, -1}, j.rPerna * .7f, 3 * k); poe("foot", "lowerleg02" + s, j.tornozelo, j.peA, {0, 1, 0}, 3.5f, 1.8f * k); poe("toe", "foot" + s, j.peA, j.peB, {0, 1, 0}, 2.5f, 1.2f * k); } }
  return o;
}
// cabelo cacheado: cada mecha é uma mola grossa que nasce no couro cabeludo. "onde" diz se ali nasce cabelo (0..1)
struct Cabelo { V centro; int n; float compMin, compMax, raio, grossura, queda; float (*onde)(V); int pontos = 18, lados = 4; float voltas = 2.1f; };
static void cachear(const std::string &base, float (*f)(V), const Cabelo &c) {
  Malha m; std::vector<uint8_t> g; std::vector<float> luz; std::vector<std::array<float, 2>> uv; int k = 0;
  for (int i = 0; i < c.n; i++) {
    float y = 1 - 2 * (i + .5f) / c.n, r = std::sqrt(1 - y * y), a = i * 2.39996323f; V d{r * std::cos(a), y, r * std::sin(a)}; d = unit(d + V{acaso(i, 1, 0) - .5f, acaso(i, 2, 0) - .5f, acaso(i, 3, 0) - .5f} * .16f);
    float t = 40; for (int e = 0; e < 200 && t > 0; e++) { float q = f(c.centro + d * t); if (q < .02f) break; t -= std::max(q * .7f, .02f); } V p = c.centro + d * t; if (t <= 0 || acaso(i, 9, 0) > c.onde(p)) continue;
    V n = normalDe(f, p, .4f); V eixo = unit(n + V{acaso(i, 4, 0) - .5f, acaso(i, 5, 0) - .5f, acaso(i, 6, 0) - .5f} * .9f + V{0, .15f, 0}), u = unit(cruz(std::fabs(eixo.y) < .9f ? V{0, 1, 0} : V{1, 0, 0}, eixo)), w = cruz(eixo, u); float L = mix(c.compMin, c.compMax, acaso(i, 7, 0)), fase = 2 * PI * acaso(i, 8, 0), sent = acaso(i, 10, 0) < .5f ? -1.f : 1.f, vt = c.voltas * mix(.75f, 1.3f, acaso(i, 11, 0)), Rh = c.raio * mix(.75f, 1.25f, acaso(i, 12, 0));
    std::vector<V> pt; std::vector<float> rr; for (int e = 0; e < c.pontos; e++) { float s = e / float(c.pontos - 1); float ang = fase + sent * 2 * PI * vt * s; float R = Rh * passo(0.f, .22f, s) * mix(1.f, .62f, s); V q = p - n * .25f + eixo * (L * s) + (u * std::cos(ang) + w * std::sin(ang)) * R + V{0, -c.queda * L * s * s, 0}; for (int z = 0; z < 3; z++) { float q0 = f(q); if (q0 > c.grossura * .8f * s) break; q = q + normalDe(f, q, .3f) * (c.grossura * .8f * s - q0 + .02f); } pt.push_back(q); rr.push_back(c.grossura * mix(1.f, .30f, s * s) * (e == 0 ? .8f : 1.f)); }
    size_t b0 = m.v.size(); tubo(m, g, uint8_t(255 * acaso(i, 13, 0)), pt, rr, c.lados); for (size_t e = b0; e < m.v.size(); e++) { size_t anel = (e - b0) / c.lados, lad = (e - b0) % c.lados; uv.push_back({std::fabs(2.f * lad / c.lados - 1), std::min(1.f, anel / float(c.pontos - 1))}); luz.push_back(mix(.05f, 1.f, passo(-.2f, c.compMax * .75f, f(m.v[e])))); } k++;
  }
  normais(m); gravarMalha(base + "_cabelo", m); gravar(base + "_cabelo.n", m.n.data(), m.n.size()); gravar(base + "_cabelo.g", g.data(), g.size()); gravar(base + "_cabelo.u", uv.data(), uv.size()); gravar(base + "_cabelo.c", luz.data(), luz.size()); std::printf("cabelo: %d cachos, %zu triangulos\n", k, m.t.size());
}
struct Vista { std::string nome; V lo, hi; float h; std::vector<V> olhos; V alvo; float fov; int w, a; };
struct Escultura {
  float (*forma)(V), (*fina)(V); Tinta (*pinta)(V, V); // forma: com as peças extras; pinta: cor e brilho
  float (*corpo)(V); V lo, hi; float celula; int triangulos; float (*peso)(V); // o que vira malha
  void (*extras)(Malha &, std::vector<uint8_t> &) = nullptr; std::vector<Osso> ossos; std::vector<Vista> vistas; float escalaUV = 2.2f; V focoUV{0, 0, 0}; float raioUV = 0; // região com mais textura (o rosto)
  float escalaMalha = 1; uint8_t (*marca)(V) = nullptr; void (*fios)(const std::string &) = nullptr; const Cabelo *cabelo = nullptr; float (*couro)(V) = nullptr; float relevo = .035f, alcance = .5f; std::vector<Luz> luzes = {{unit({-.55f, .65f, .75f}), V{1.0f, .94f, .86f} * 2.7f, 9}, {unit({.9f, .25f, -.5f}), V{.42f, .55f, .85f} * 3.0f, 9}, {unit({.7f, -.1f, .6f}), V{.5f, .6f, .8f} * .45f, 6}}; V ceu{.16f, .17f, .20f};
};
static int oficina(int c, char **v, const Escultura &e) {
  std::string modo = c > 1 ? v[1] : "", base = c > 2 ? v[2] : "."; double t0 = agora();
  if (modo == "previa") { std::string q = c > 3 ? v[3] : ""; bool barro = c > 4 && std::string(v[4]) == "barro"; for (auto &w : e.vistas) if (w.nome == q) { Grade g; g.encher(e.forma, w.lo, w.hi, w.h); int i = 0; for (V o : w.olhos) previa(e.fina, e.pinta, g, {o, w.alvo, w.fov, w.w, w.a}, e.luzes, e.ceu, (base + "/" + q + std::to_string(i++) + ".ppm").c_str(), barro); } std::printf("previa %s em %.1fs\n", q.c_str(), agora() - t0); }
  if (modo == "malha") { Malha m; if (e.escalaMalha > 1 && e.raioUV > 0) { V f = e.focoUV; float R = e.raioUV, s = e.escalaMalha, x = (s - 1) * R; auto volta = [=](V q) { V d = q - f; float r = comp(d) + 1e-6f; return f + d * (r < R * s ? 1 / s : (r - R * s + R) / r); }; auto corpo = e.corpo; m = malhar([=](V q) { return corpo(volta(q)); }, e.lo - V{x, x, x}, e.hi + V{x, x, x}, e.celula); for (V &p : m.v) p = volta(p); } // lupa no rosto: pálpebra e lábio saem finos
    else m = malhar(e.corpo, e.lo, e.hi, e.celula); tirarFarelo(m, 400); std::printf("malha cheia %zu triangulos, %.1fs\n", m.t.size(), agora() - t0); emagrecer(m, e.triangulos, e.peso); tirarFarelo(m, 30); std::vector<uint8_t> g(m.v.size(), 0); if (e.marca) for (size_t i = 0; i < m.v.size(); i++) g[i] = e.marca(m.v[i]); if (e.fios) e.fios(base); if (e.extras) e.extras(m, g); if (e.cabelo) cachear(base, e.couro ? e.couro : e.corpo, *e.cabelo); normais(m); gravarMalha(base, m); gravar(base + ".n", m.n.data(), m.n.size()); gravar(base + ".g", g.data(), g.size());
    FILE *a = std::fopen((base + ".ossos").c_str(), "w"); for (auto &o : e.ossos) std::fprintf(a, "%s %s %g %g %g %g %g %g %g %g %g %g %g\n", o.nome.c_str(), o.pai.c_str(), o.a.x, o.a.y, o.a.z, o.b.x, o.b.y, o.b.z, o.z.x, o.z.y, o.z.z, o.raio, o.macio); std::fclose(a); a = std::fopen((base + ".uvfoco").c_str(), "w"); std::fprintf(a, "%g %g %g %g %g\n", e.focoUV.x, e.focoUV.y, e.focoUV.z, e.raioUV, e.escalaUV); std::fclose(a); std::printf("malha leve %zu triangulos, %zu pontos, %.1fs\n", m.t.size(), m.v.size(), agora() - t0); }
  if (modo == "assar") { int N = c > 3 ? std::atoi(v[3]) : 1024; assar(e.forma, e.fina, e.pinta, base, N, e.relevo, e.alcance); std::printf("textura %d em %.1fs\n", N, agora() - t0); }
  return 0;
}
