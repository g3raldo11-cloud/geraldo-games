// ============================================================
// Progressão e equilíbrio (fácil de editar):
// nível, XP, vida, dano e recompensas dos inimigos.
// ============================================================

export const JOGADOR = {
  berriesIniciais: 1000,
  nivelMax: 100,
  // XP que falta para passar do nível n para o n+1
  xpParaSubir: (n) => Math.round(60 * Math.pow(n, 1.35)),
  vidaMax: (n) => 100 + (n - 1) * 14,
  // multiplicador de dano (armas, frutas e poderes) por nível
  multDano: (n) => 1 + (n - 1) * 0.06,
  danoSoco: 9,            // soco sem arma
  regenDepoisDe: 6,       // segundos sem levar dano para começar a recuperar vida
  regen: 0.035,           // fração da vida recuperada por segundo
  perdaNoMar: 0.09,       // fração da vida perdida por segundo afundando (com fruta)
};

// Inimigos comuns. L = nível recomendado da ilha.
export const INIMIGO = {
  vida: (L) => 60 + L * 24,
  dano: (L) => 5 + L * 1.7,
  berries: (L) => 35 + L * 16,
  xp: (L) => 25 + L * 10,
  reaparece: 35,          // segundos
};

// Chefes das ilhas: bem mais fortes, recompensa grande.
export const CHEFE = {
  vida: (L) => 1000 + L * 210,
  dano: (L) => 11 + L * 2.4,
  berries: (L) => 2500 + L * 900,
  xp: (L) => 450 + L * 130,
  reaparece: 180,         // segundos (3 minutos)
};

// Navios inimigos (piratas e marinha) no mar aberto.
export const NAVIO = {
  vida: (L) => 450 + L * 70,
  dano: (L) => 10 + L * 1.6,
  berries: (L) => 600 + L * 160,
  xp: (L) => 150 + L * 30,
  reaparece: 90,
};
