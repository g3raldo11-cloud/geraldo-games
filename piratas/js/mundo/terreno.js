// ============================================================
// Terreno do mundo: altura do chão, docas (plataformas), colisões
// e zonas (cidade segura / ilhas). Tudo é determinístico — todos
// os jogadores (multiplayer) enxergam o mesmo mundo.
// ============================================================
import { CIDADE, ILHAS } from '../../config/ilhas.js';

export const MUNDO = { raio: 1150 };
export const FUNDO = -3;      // altura do fundo do mar
const BORDA = 0.78;           // até aqui (fração do raio) a ilha é plana
const LARG = 0.37;            // largura da descida até o fundo
const RAD = Math.PI / 180;

export const ilhas = [];
ilhas.push({ ...CIDADE, colinas: 0 });
for (const c of ILHAS) {
  ilhas.push({
    altura: 2.5, colinas: c.tema === 'perdizes' ? 2.6 : 0, ...c,
    x: Math.cos(c.angulo * RAD) * c.distancia,
    z: Math.sin(c.angulo * RAD) * c.distancia,
  });
}

const suave = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

// Ruído suave (-1..1) para dar relevo natural ao chão.
function ruido(x, z) {
  return Math.sin(x * 0.071 + Math.cos(z * 0.053) * 1.7) * 0.5 + Math.sin(z * 0.093 + x * 0.021) * 0.35 + Math.sin((x + z) * 0.19) * 0.15;
}

// Altura do chão de UMA ilha no ponto de mundo (x,z).
export function alturaIlha(il, x, z) {
  const lx = x - il.x, lz = z - il.z;
  const t = Math.hypot(lx, lz) / il.raio;
  if (t >= 1.15) return FUNDO;
  let h = il.altura;
  if (il.colinas) {
    const w = suave((BORDA - t) / 0.25);
    h += w * il.colinas * (Math.sin(lx * 0.045) * Math.cos(lz * 0.038) + 0.5 * Math.sin(lz * 0.09 + 1));
  }
  // relevo natural (mais suave na cidade, onde há ruas)
  h += suave((BORDA - t) / 0.15) * (il.id === 'cidade' ? 0.18 : 0.55) * ruido(lx, lz);
  if (t > BORDA) h = h + (FUNDO - h) * suave((t - BORDA) / LARG);
  return h;
}

export function alturaTerreno(x, z) {
  let m = FUNDO;
  for (const il of ilhas) {
    if (Math.abs(x - il.x) > il.raio * 1.15 || Math.abs(z - il.z) > il.raio * 1.15) continue;
    const h = alturaIlha(il, x, z);
    if (h > m) m = h;
  }
  return m;
}

// ---------- Plataformas (docas) ----------
const plataformas = [];
export function adicionarPlataforma(cx, cz, compr, larg, ang, y) {
  plataformas.push({ cx, cz, c: compr / 2, l: larg / 2, cos: Math.cos(ang), sin: Math.sin(ang), y });
}
export function alturaChao(x, z) {
  let h = alturaTerreno(x, z);
  for (const p of plataformas) {
    const dx = x - p.cx, dz = z - p.cz;
    const lx = dx * p.cos + dz * p.sin, lz = -dx * p.sin + dz * p.cos;
    if (Math.abs(lx) <= p.c && Math.abs(lz) <= p.l && p.y > h) h = p.y;
  }
  return h;
}

// ---------- Colisões (caixas alinhadas aos eixos e círculos) ----------
const colisores = [];
export function colCaixa(x, z, w, d) { colisores.push({ t: 0, x, z, hx: w / 2, hz: d / 2 }); }
export function colCirc(x, z, r) { colisores.push({ t: 1, x, z, r }); }

// Empurra o ponto (x,z) para fora de qualquer obstáculo. Devolve [x,z].
export function resolverColisao(x, z, raio) {
  for (let it = 0; it < 2; it++) {
    for (const c of colisores) {
      if (c.t === 0) {
        if (Math.abs(x - c.x) > c.hx + raio || Math.abs(z - c.z) > c.hz + raio) continue;
        const px = Math.max(c.x - c.hx, Math.min(x, c.x + c.hx));
        const pz = Math.max(c.z - c.hz, Math.min(z, c.z + c.hz));
        let dx = x - px, dz = z - pz;
        const d = Math.hypot(dx, dz);
        if (d >= raio) continue;
        if (d < 1e-4) { // está dentro da caixa: sai pelo lado mais perto
          const ex = c.hx - Math.abs(x - c.x), ez = c.hz - Math.abs(z - c.z);
          if (ex < ez) x += (x >= c.x ? 1 : -1) * (ex + raio); else z += (z >= c.z ? 1 : -1) * (ez + raio);
        } else { x = px + (dx / d) * raio; z = pz + (dz / d) * raio; }
      } else {
        const dx = x - c.x, dz = z - c.z, rr = c.r + raio;
        if (Math.abs(dx) > rr || Math.abs(dz) > rr) continue;
        const d = Math.hypot(dx, dz);
        if (d >= rr || d === 0) continue;
        x = c.x + (dx / d) * rr; z = c.z + (dz / d) * rr;
      }
    }
  }
  return [x, z];
}

// ---------- Zonas ----------
export const zonaSegura = (x, z) => Math.hypot(x, z) < CIDADE.raio * 0.97;
export function ilhaEm(x, z) {
  for (const il of ilhas) if (Math.hypot(x - il.x, z - il.z) < il.raio * 0.95) return il;
  return null;
}

// Doca de uma ilha: direção (para a cidade), raio onde começa e posição.
export function dadosDoca(il) {
  const ang = il.id === 'cidade' ? 0 : Math.atan2(-il.z, -il.x);
  const ux = Math.cos(ang), uz = Math.sin(ang);
  let r0 = il.raio * 0.9;
  for (let r = il.raio * 0.5; r < il.raio * 1.15; r += 0.5) {
    if (alturaIlha(il, il.x + ux * r, il.z + uz * r) < 1.2) { r0 = r; break; }
  }
  return { ang, ux, uz, r0 };
}

// Raio (a partir do centro) onde o chão cruza o nível do mar.
export function raioDaCosta(il) {
  let r = il.raio * BORDA;
  for (; r < il.raio * 1.15; r += 0.5) if (alturaIlha(il, il.x + r, il.z) < 0) break;
  return r;
}
