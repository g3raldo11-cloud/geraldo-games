// ============================================================
// Loja de armas (fácil de editar). Ataque com clique.
//   tipo: 'espada' (corpo a corpo, em arco na frente) ou 'arma' (tiro)
//   dano: dano base por golpe/tiro (cresce com o nível do jogador)
//   cadencia: segundos entre um ataque e outro
//   alcance: metros (espadas: comprimento do golpe; armas: distância do tiro)
//   modelo: formato 3D (sabre, katana, duplas, espadao, pistola, mosquete)
// ============================================================

export const ARMAS = [
  { id: 'sabre', nome: 'Sabre Pirata', preco: 800, dano: 16, tipo: 'espada', cadencia: 0.42, alcance: 2.7, modelo: 'sabre', icone: '🗡️', desc: 'A lâmina curva clássica de todo pirata.' },
  { id: 'katana', nome: 'Katana', preco: 2500, dano: 24, tipo: 'espada', cadencia: 0.4, alcance: 3.0, modelo: 'katana', icone: '⚔️', desc: 'Afiada e rápida. Golpes precisos.' },
  { id: 'pistola', nome: 'Pistola de Pederneira', preco: 3500, dano: 32, tipo: 'arma', cadencia: 0.85, alcance: 45, modelo: 'pistola', icone: '🔫', desc: 'Tiro de longe. Recarrega rápido.' },
  { id: 'duplas', nome: 'Espadas Duplas', preco: 7000, dano: 15, tipo: 'espada', cadencia: 0.24, alcance: 2.7, modelo: 'duplas', icone: '🔪', desc: 'Uma em cada mão: golpes muito rápidos.' },
  { id: 'mosquete', nome: 'Mosquete', preco: 10000, dano: 72, tipo: 'arma', cadencia: 1.8, alcance: 85, modelo: 'mosquete', icone: '🎯', desc: 'Lento, mas acerta forte e de muito longe.' },
  { id: 'espadao', nome: 'Espadão', preco: 15000, dano: 50, tipo: 'espada', cadencia: 0.85, alcance: 3.6, modelo: 'espadao', icone: '🪓', desc: 'Pesado. Cada golpe acerta todos em volta da frente.', largo: true },
];
