// ============================================================
// Opções de customização do personagem (fácil de editar)
// Cada lista tem { id, nome }. Cores são strings '#rrggbb'.
// ============================================================

export const TONS_PELE = [
  '#fde7d3', '#ffdbb4', '#f1c27d', '#e0ac69',
  '#c68642', '#8d5524', '#6b4226', '#4a2c17',
];

// Corpos. O corpo "gordo" só aparece depois de resgatar o código dele no Codebreaker.
export const CORPOS = [
  { id: 'normal', nome: 'Normal' },
  { id: 'magro',  nome: 'Magro' },
  { id: 'forte',  nome: 'Forte' },
  { id: 'gordo',  nome: 'Meio gordo', bloqueado: true }, // liberado por um código do Codebreaker
];

export const CABELOS = [
  { id: 'curto',    nome: 'Curto' },
  { id: 'espetado', nome: 'Espetado' },
  { id: 'longo',    nome: 'Longo' },
  { id: 'coque',    nome: 'Coque' },
  { id: 'cacheado', nome: 'Cacheado' },
  { id: 'moicano',  nome: 'Moicano' },
  { id: 'careca',   nome: 'Careca' },
];

export const CORES_CABELO = [
  '#1a1a1a', '#4a2c17', '#7a4a21', '#c68642',
  '#e8c35a', '#d9d9d9', '#c0392b', '#e84393',
  '#2e86de', '#27ae60', '#8e44ad',
];

export const ROSTOS = [
  { id: 'feliz',    nome: 'Feliz' },
  { id: 'serio',    nome: 'Sério' },
  { id: 'bravo',    nome: 'Bravo' },
  { id: 'surpreso', nome: 'Surpreso' },
  { id: 'piscada',  nome: 'Piscadinha' },
];

export const CORES_ROUPA = [
  '#f5f5f5', '#1a1a1a', '#7f8c8d', '#c0392b', '#e67e22', '#f1c40f',
  '#27ae60', '#16a085', '#2980b9', '#1e3a8a', '#8e44ad', '#e84393',
  '#6d4c2f', '#d7b98a',
];

export const CORES_SAPATO = [
  '#1a1a1a', '#4a2c17', '#7a4a21', '#f5f5f5', '#c0392b', '#2980b9', '#d7b98a',
];

export const CHAPEUS = [
  { id: 'nenhum',    nome: 'Nenhum' },
  { id: 'palha',     nome: 'Chapéu de palha' },
  { id: 'bandana',   nome: 'Bandana' },
  { id: 'bone',      nome: 'Boné' },
  { id: 'tricornio', nome: 'Tricórnio pirata' },
  { id: 'cartola',   nome: 'Cartola' },
];

// Aparência inicial de um jogador novo.
export const APARENCIA_PADRAO = {
  nome: '',
  tomPele: '#f1c27d',
  corpo: 'normal',
  cabelo: 'curto',
  corCabelo: '#4a2c17',
  rosto: 'feliz',
  corCamisa: '#c0392b',
  corCalca: '#1e3a8a',
  corSapato: '#4a2c17',
  chapeu: 'tricornio',
  corChapeu: '#1a1a1a',
};
