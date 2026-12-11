// ============================================================
// Tipos de barco (fácil de editar). Os modelos 3D ficam em assets/barcos/.
// comp  = comprimento no jogo (metros) — o modelo é redimensionado.
// rot   = giro para a proa apontar para +Z (frente do jogo).
// agua  = altura da linha d'água no modelo original (unidades do modelo).
// popa  = distância do leme (onde o piloto fica) a partir do centro, em metros.
// convesY = altura do convés do piloto acima da água, em metros.
// ============================================================
export const TIPOS_BARCO = {
  pirata:  { nome: 'Barco Pirata',    arquivo: 'barco_pirata.glb', comp: 12, larg: 4.2,  rot: Math.PI,      agua: 0.42, popa: 3.6, convesY: 1.5, velMax: 27, acel: 18, giro: 1.5 },
  pinnace: { nome: 'Pinnace',         arquivo: 'pinnace.glb',      comp: 20, larg: 5.2,  rot: 0,            agua: 0.0,  popa: 6.2, convesY: 2.4, velMax: 24, acel: 15, giro: 1.2 },
  medio:   { nome: 'Navio Holandês',  arquivo: 'dutch_medium.glb', comp: 28, larg: 7.2,  rot: -Math.PI / 2, agua: 0.0,  popa: 9.0, convesY: 3.2, velMax: 21, acel: 12, giro: 0.95 },
  grande:  { nome: 'Galeão Holandês', arquivo: 'dutch_large.glb',  comp: 38, larg: 9.4,  rot: -Math.PI / 2, agua: 0.0,  popa: 12.5, convesY: 4.2, velMax: 18, acel: 9,  giro: 0.75 },
};
