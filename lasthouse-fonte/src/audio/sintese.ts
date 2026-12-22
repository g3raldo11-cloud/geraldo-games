// Sons feitos por síntese (sem arquivos): batidas, respiração, grilos, vento, PC, relógio,
// remédio, coração, susto distorcido, notificação, teclado, passos, rangidos e música lo-fi.

type Gerador = (sr: number) => Float32Array[];

function ruidoBranco(n: number, semente = 1): Float32Array {
  const a = new Float32Array(n);
  let s = semente >>> 0 || 1;
  for (let i = 0; i < n; i++) {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    a[i] = ((s >>> 0) / 4294967296) * 2 - 1;
  }
  return a;
}

// filtro passa-baixa de um polo (no lugar)
function passaBaixa(a: Float32Array, fc: number, sr: number): Float32Array {
  const k = 1 - Math.exp((-2 * Math.PI * fc) / sr);
  let y = 0;
  for (let i = 0; i < a.length; i++) { y += k * (a[i] - y); a[i] = y; }
  return a;
}
function passaAlta(a: Float32Array, fc: number, sr: number): Float32Array {
  const k = Math.exp((-2 * Math.PI * fc) / sr);
  let xp = 0, y = 0;
  for (let i = 0; i < a.length; i++) { y = k * (y + a[i] - xp); xp = a[i]; a[i] = y; }
  return a;
}
// passa-faixa ressonante (biquad simples)
function passaFaixa(a: Float32Array, f: number, q: number, sr: number): Float32Array {
  const w = (2 * Math.PI * f) / sr, al = Math.sin(w) / (2 * q), c = Math.cos(w);
  const b0 = al, b2 = -al, a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = (b0 * x + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x; y2 = y1; y1 = y; a[i] = y;
  }
  return a;
}
function normalizar(a: Float32Array, pico = 0.9): Float32Array {
  let m = 0;
  for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i]));
  if (m > 0) for (let i = 0; i < a.length; i++) a[i] *= pico / m;
  return a;
}
function somar(dest: Float32Array, src: Float32Array, inicio: number, ganho = 1): void {
  for (let i = 0; i < src.length && inicio + i < dest.length; i++) if (inicio + i >= 0) dest[inicio + i] += src[i] * ganho;
}
const mono = (a: Float32Array): Float32Array[] => [a];

// ---------- batidas ----------
function toqueVidro(sr: number, semente: number): Float32Array {
  const n = Math.floor(sr * 0.18);
  const r = ruidoBranco(n, semente);
  const a = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    a[i] = r[i] * Math.exp(-t / 0.002) * 0.6 +
      Math.sin(2 * Math.PI * (2150 + semente * 37) * t) * Math.exp(-t / 0.045) * 0.35 +
      Math.sin(2 * Math.PI * 3420 * t) * Math.exp(-t / 0.02) * 0.15 +
      Math.sin(2 * Math.PI * 190 * t) * Math.exp(-t / 0.025) * 0.5;
  }
  return a;
}
function toqueMadeira(sr: number, semente: number, grave = 1): Float32Array {
  const n = Math.floor(sr * 0.3);
  const r = passaBaixa(ruidoBranco(n, semente), 1800, sr);
  const a = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    a[i] = r[i] * Math.exp(-t / 0.006) * 0.9 + Math.sin(2 * Math.PI * 95 * grave * t) * Math.exp(-t / 0.06) * 0.9 +
      Math.sin(2 * Math.PI * 210 * grave * t) * Math.exp(-t / 0.035) * 0.4;
  }
  return a;
}
const batidaJanela: Gerador = (sr) => {
  const out = new Float32Array(Math.floor(sr * 1.4));
  [0, 0.3, 0.55].forEach((t0, k) => somar(out, toqueVidro(sr, 3 + k), Math.floor(t0 * sr), k === 2 ? 1.1 : 0.9));
  return mono(normalizar(out, 0.8));
};
const batidaLenta: Gerador = (sr) => {
  const out = new Float32Array(Math.floor(sr * 3.2));
  [0, 1.0, 2.0].forEach((t0, k) => somar(out, toqueMadeira(sr, 5 + k, 0.9), Math.floor(t0 * sr)));
  return mono(normalizar(out, 0.85));
};
const batidaTorta: Gerador = (sr) => {
  const out = new Float32Array(Math.floor(sr * 1.6));
  [0, 0.11, 0.19, 0.42, 0.5, 0.71, 0.77].forEach((t0, k) => somar(out, toqueMadeira(sr, 9 + k, 1.15), Math.floor(t0 * sr), 0.6 + (k % 3) * 0.2));
  return mono(normalizar(out, 0.8));
};

// ---------- corpo ----------
const respiracao: Gerador = (sr) => {
  // inspira (2 s) e solta (2,4 s), perto, áspera
  const n = Math.floor(sr * 4.8);
  const r = ruidoBranco(n, 21);
  const ins = passaFaixa(Float32Array.from(r), 900, 0.8, sr);
  const exp = passaFaixa(Float32Array.from(r), 520, 0.7, sr);
  const a = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const e1 = t < 2.0 ? Math.sin((t / 2.0) * Math.PI) ** 1.5 : 0;
    const e2 = t > 2.3 && t < 4.6 ? Math.sin(((t - 2.3) / 2.3) * Math.PI) ** 1.2 : 0;
    const tremor = 1 + 0.25 * Math.sin(2 * Math.PI * 7.5 * t) * Math.sin(2 * Math.PI * 0.9 * t);
    a[i] = (ins[i] * e1 * 0.7 + exp[i] * e2 * 1.0) * tremor;
  }
  return mono(normalizar(a, 0.7));
};
const coracao: Gerador = (sr) => {
  const n = Math.floor(sr * 0.85);
  const a = new Float32Array(n);
  for (const [t0, g] of [[0, 1], [0.24, 0.7]] as const) {
    for (let i = 0; i < Math.floor(sr * 0.2); i++) {
      const t = i / sr;
      const idx = Math.floor(t0 * sr) + i;
      if (idx < n) a[idx] += Math.sin(2 * Math.PI * (52 - t * 60) * t) * Math.exp(-t / 0.05) * g;
    }
  }
  return mono(normalizar(a, 0.9));
};
const engolir: Gerador = (sr) => {
  const n = Math.floor(sr * 0.5);
  const r = passaBaixa(ruidoBranco(n, 33), 700, sr);
  const a = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    a[i] = r[i] * Math.exp(-((t - 0.12) ** 2) / 0.002) * 0.8 + Math.sin(2 * Math.PI * (140 - t * 120) * t) * Math.exp(-((t - 0.2) ** 2) / 0.003) * 0.7;
  }
  return mono(normalizar(a, 0.6));
};
const comprimidos: Gerador = (sr) => {
  const n = Math.floor(sr * 1.0);
  const a = new Float32Array(n);
  let s = 77;
  for (let k = 0; k < 26; k++) {
    s = (s * 16807) % 2147483647;
    const t0 = 0.05 + (k / 26) * 0.55 + ((s % 1000) / 1000) * 0.03;
    const c = toqueVidro(sr, 40 + k).subarray(0, Math.floor(sr * 0.03));
    const h = passaAlta(Float32Array.from(c), 2500, sr);
    somar(a, h, Math.floor(t0 * sr), 0.25 + ((s % 100) / 100) * 0.3);
  }
  // tampa abrindo
  somar(a, toqueMadeira(sr, 71, 2.2).subarray(0, Math.floor(sr * 0.08)), Math.floor(0.78 * sr), 0.6);
  return mono(normalizar(a, 0.7));
};

// ---------- casa ----------
const rangido: Gerador = (sr) => {
  const n = Math.floor(sr * 1.3);
  const a = new Float32Array(n);
  let fase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const f = 70 + 40 * Math.sin(t * 5.3) + 25 * Math.sin(t * 17.1);
    fase += f / sr;
    const pulso = fase % 1 < 0.08 ? 1 : 0;
    a[i] = pulso * Math.sin(Math.PI * (t / 1.3)) ** 0.6;
  }
  passaFaixa(a, 900, 2.5, sr);
  return mono(normalizar(a, 0.6));
};
const cadeiraPuxada: Gerador = (sr) => {
  const n = Math.floor(sr * 1.0);
  const r = passaBaixa(ruidoBranco(n, 91), 1200, sr);
  const a = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const env1 = t < 0.05 ? t / 0.05 : Math.exp(-(t - 0.05) / 0.35);
    a[i] = r[i] * env1 * (0.7 + 0.3 * Math.sin(2 * Math.PI * 38 * t));
  }
  const rg = rangido(sr)[0];
  somar(a, rg, 0, 0.5);
  somar(a, toqueMadeira(sr, 93, 0.7), Math.floor(sr * 0.55), 0.8);
  return mono(normalizar(a, 0.9));
};
const passo: Gerador = (sr) => {
  const a = toqueMadeira(sr, 101, 0.8).subarray(0, Math.floor(sr * 0.2));
  const b = Float32Array.from(a);
  passaBaixa(b, 900, sr);
  return mono(normalizar(b, 0.5));
};
const tique: Gerador = (sr) => {
  const n = Math.floor(sr * 0.04);
  const r = ruidoBranco(n, 5);
  for (let i = 0; i < n; i++) r[i] *= Math.exp(-i / (sr * 0.002));
  passaFaixa(r, 3200, 3, sr);
  return mono(normalizar(r, 0.35));
};
const tecla: Gerador = (sr) => {
  const n = Math.floor(sr * 0.05);
  const r = ruidoBranco(n, 13);
  for (let i = 0; i < n; i++) r[i] *= Math.exp(-i / (sr * 0.004));
  passaFaixa(r, 2400, 1.5, sr);
  return mono(normalizar(r, 0.4));
};
const notificacao: Gerador = (sr) => {
  const n = Math.floor(sr * 0.32);
  const a = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const f = t < 0.09 ? 880 : 1320;
    const t2 = t < 0.09 ? t : t - 0.09;
    a[i] = Math.sin(2 * Math.PI * f * t) * Math.exp(-t2 / 0.06) * 0.5;
  }
  return mono(normalizar(a, 0.35));
};

// ---------- ambiente (loops) ----------
const grilos: Gerador = (sr) => {
  const n = Math.floor(sr * 8);
  const e = new Float32Array(n), d = new Float32Array(n);
  let s = 9;
  const aleat = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (const canal of [e, d]) {
    for (let g = 0; g < 26; g++) {
      const t0 = aleat() * 7.5, f = 4300 + aleat() * 700, chirps = 2 + Math.floor(aleat() * 3), vol = 0.2 + aleat() * 0.6;
      for (let c = 0; c < chirps; c++) {
        const ini = Math.floor((t0 + c * 0.09) * sr);
        for (let i = 0; i < Math.floor(sr * 0.05); i++) {
          const t = i / sr;
          if (ini + i < n) canal[ini + i] += Math.sin(2 * Math.PI * f * t) * (0.5 + 0.5 * Math.sin(2 * Math.PI * 30 * t)) * Math.sin((Math.PI * t) / 0.05) * vol;
        }
      }
    }
    normalizar(canal, 0.3);
  }
  return [e, d];
};
const vento: Gerador = (sr) => {
  const n = Math.floor(sr * 10);
  const canais: Float32Array[] = [];
  for (let c = 0; c < 2; c++) {
    const r = passaBaixa(passaBaixa(ruidoBranco(n, 200 + c), 420, sr), 380, sr);
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      r[i] *= 0.55 + 0.45 * Math.sin(2 * Math.PI * (t / 10) + c) * Math.sin(2 * Math.PI * (t / 3.3));
    }
    // emenda do loop
    const m = Math.floor(sr * 0.3);
    for (let i = 0; i < m; i++) { const k = i / m; r[i] *= k; r[n - 1 - i] *= k; }
    canais.push(normalizar(r, 0.5));
  }
  return canais;
};
const ventoinha: Gerador = (sr) => {
  const n = Math.floor(sr * 4);
  const r = passaBaixa(ruidoBranco(n, 300), 260, sr);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    r[i] = r[i] * 0.8 + Math.sin(2 * Math.PI * 120 * t) * 0.06 + Math.sin(2 * Math.PI * 240 * t) * 0.02;
  }
  return mono(normalizar(r, 0.3));
};
const chiado: Gerador = (sr) => {
  const n = Math.floor(sr * 2);
  const r = ruidoBranco(n, 400);
  passaAlta(r, 1500, sr);
  return mono(normalizar(r, 0.5));
};
const drone: Gerador = (sr) => {
  const n = Math.floor(sr * 6);
  const a = new Float32Array(n);
  const r = passaBaixa(ruidoBranco(n, 500), 200, sr);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    a[i] = Math.sin(2 * Math.PI * 55 * t) * 0.4 + Math.sin(2 * Math.PI * 58.3 * t) * 0.35 + Math.sin(2 * Math.PI * 110.7 * t) * 0.12 + r[i] * 0.6;
  }
  const m = Math.floor(sr * 0.2);
  for (let i = 0; i < m; i++) { const k = i / m; a[i] *= k; a[n - 1 - i] *= k; }
  return mono(normalizar(a, 0.6));
};

// ---------- susto: distorção (não volume). O limitador do motor segura o pico. ----------
const susto: Gerador = (sr) => {
  const n = Math.floor(sr * 1.8);
  const a = new Float32Array(n);
  const r = ruidoBranco(n, 666);
  let f1 = 0, f2 = 0, f3 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const sobe = 380 + 1600 * Math.min(1, t / 0.5);
    f1 += sobe / sr; f2 += (sobe * 1.06) / sr; f3 += (sobe * 0.5) / sr;
    const grito = (2 * (f1 % 1) - 1) + (2 * (f2 % 1) - 1) * 0.8 + Math.sin(2 * Math.PI * f3) * 0.6;
    const boom = Math.sin(2 * Math.PI * (60 - t * 30) * t) * Math.exp(-t / 0.4) * 2.0;
    const e = t < 0.01 ? t / 0.01 : Math.exp(-(t - 0.01) / 0.7);
    const x = (grito * 0.7 + r[i] * 0.6 + boom) * e * 4.0; // drive alto
    a[i] = Math.tanh(x) * 0.9; // corte suave = som "estourado"
  }
  return mono(normalizar(a, 0.7));
};

// ---------- música lo-fi da live (loop de 16 compassos curtos) ----------
const musica: Gerador = (sr) => {
  const bpm = 74, batida = 60 / bpm, compasso = batida * 4;
  const acordes = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 52, 55, 59], [55, 59, 62, 64]]; // Am7 Fmaj7 Cmaj7 G6
  const dur = compasso * 4 * 2;
  const n = Math.floor(sr * dur);
  const e = new Float32Array(n), d = new Float32Array(n);
  const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
  for (let c = 0; c < 8; c++) {
    const ac = acordes[c % 4];
    const t0 = c * compasso;
    ac.forEach((nota, k) => {
      const f = hz(nota) * (1 + (k - 1.5) * 0.0015);
      const ini = Math.floor((t0 + k * 0.012) * sr);
      const len = Math.floor(compasso * sr);
      for (let i = 0; i < len && ini + i < n; i++) {
        const t = i / sr;
        const env1 = Math.min(1, t / 0.01) * Math.exp(-t / 1.6);
        const v = (Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(4 * Math.PI * f * t) * Math.exp(-t / 0.3)) * env1 * 0.12 * (1 + 0.15 * Math.sin(2 * Math.PI * 4 * t));
        e[ini + i] += v * (k % 2 ? 0.8 : 1.0);
        d[ini + i] += v * (k % 2 ? 1.0 : 0.8);
      }
    });
    // baixo
    const fb = hz(ac[0] - 24);
    const iniB = Math.floor(t0 * sr);
    for (let i = 0; i < Math.floor(compasso * sr) && iniB + i < n; i++) {
      const t = i / sr;
      const v = Math.sin(2 * Math.PI * fb * t) * Math.min(1, t / 0.02) * Math.exp(-t / 2.2) * 0.22;
      e[iniB + i] += v; d[iniB + i] += v;
    }
  }
  // bateria macia: bumbo, caixa abafada, chimbal
  const kick = new Float32Array(Math.floor(sr * 0.35));
  for (let i = 0; i < kick.length; i++) { const t = i / sr; kick[i] = Math.sin(2 * Math.PI * (55 + 80 * Math.exp(-t / 0.03)) * t) * Math.exp(-t / 0.12) * 0.55; }
  const caixa = passaBaixa(ruidoBranco(Math.floor(sr * 0.25), 808), 2600, sr);
  for (let i = 0; i < caixa.length; i++) caixa[i] *= Math.exp(-i / (sr * 0.06)) * 0.25;
  const chimbal = passaAlta(ruidoBranco(Math.floor(sr * 0.06), 909), 6000, sr);
  for (let i = 0; i < chimbal.length; i++) chimbal[i] *= Math.exp(-i / (sr * 0.012)) * 0.12;
  const passos = Math.floor(dur / (batida / 2));
  for (let s = 0; s < passos; s++) {
    const t = s * (batida / 2) + (s % 2 ? 0.045 : 0); // swing
    const idx = Math.floor(t * sr);
    const pos = s % 8;
    if (pos === 0 || pos === 5) { somar(e, kick, idx); somar(d, kick, idx); }
    if (pos === 2 || pos === 6) { somar(e, caixa, idx); somar(d, caixa, idx); }
    somar(e, chimbal, idx, 0.8); somar(d, chimbal, idx, 1.0);
  }
  // chiado de vinil
  const vin = ruidoBranco(n, 1234);
  for (let i = 0; i < n; i++) {
    const estalo = vin[i] > 0.9993 ? vin[i] * 0.3 : 0;
    e[i] += estalo + vin[i] * 0.006; d[i] += estalo + vin[(i * 7) % n] * 0.006;
  }
  passaBaixa(e, 5200, sr); passaBaixa(d, 5200, sr);
  return [normalizar(e, 0.6), normalizar(d, 0.6)];
};

export const GERADORES: Record<string, Gerador> = {
  batida_janela: batidaJanela, batida_lenta: batidaLenta, batida_torta: batidaTorta,
  respiracao, coracao, engolir, comprimidos, rangido, cadeira: cadeiraPuxada, passo, tique, tecla, notificacao,
  grilos, vento, ventoinha, chiado, drone, susto, musica,
};
