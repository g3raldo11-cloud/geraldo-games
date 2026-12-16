// ============================================================
// Ilhas do mundo (fácil de editar).
// angulo (graus) e distancia (unidades) são medidos a partir da cidade.
// nivel = nível recomendado (aparece na placa do porto da ilha).
// O chefe só aparece de verdade na Etapa 7.
// ============================================================

export const CIDADE = { id: 'cidade', nome: 'Cidade Portuária', tema: 'cidade', raio: 125, altura: 2.5, x: 0, z: 0 };

export const ILHAS = [
  { id: 'perdizes',   nome: 'Perdizes',            tema: 'perdizes',   nivel: 1,  angulo: 200, distancia: 340, raio: 95,  chefe: 'B3NNY 44' },
  { id: 'corinthians',nome: 'Arena do Corinthians',tema: 'corinthians',nivel: 5,  angulo: 250, distancia: 450, raio: 100, chefe: 'Stef' },
  { id: 'cabare',     nome: 'Ilha do Cabaré',      tema: 'cabare',     nivel: 10, angulo: 300, distancia: 540, raio: 95,  chefe: 'Neex' },
  { id: 'magma',      nome: 'Ilha do Magma',       tema: 'magma',      nivel: 15, angulo: 350, distancia: 640, raio: 105, chefe: 'Souza' },
  { id: 'virtual',    nome: 'Ilha Virtual',        tema: 'virtual',    nivel: 20, angulo: 40,  distancia: 700, raio: 95,  chefe: 'Rip Duck' },
  { id: 'viltrumita', nome: 'Ilha Viltrumita',     tema: 'viltrumita', nivel: 25, angulo: 90,  distancia: 780, raio: 105, chefe: 'Omni Mark' },
  { id: 'dokidoki',   nome: 'Ilha Doki Doki',      tema: 'dokidoki',   nivel: 30, angulo: 140, distancia: 850, raio: 95,  chefe: 'Geraldo' },
  { id: 'princesas',  nome: 'Ilha das Princesas',  tema: 'princesas',  nivel: 35, angulo: 175, distancia: 950, raio: 105, chefe: 'Cavalo' },
];
