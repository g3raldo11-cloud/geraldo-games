// ============================================================
// Skins, acessórios e veículos ganhos no Codebreaker (fácil de editar).
// Eles NÃO aparecem na customização: depois de resgatados ficam no
// Inventário (tecla I) e podem ser equipados a qualquer hora.
//
// "aparencia" usa os mesmos campos da customização, mais alguns extras:
//   estampa {texto, costas, cor, emblema}, mangaLonga, luvas, capa,
//   barba, oculos {tipo, cor}, fone {cor, detalhe}, cilios, batom, chamas.
// "poder" (tecla Q) usa os mesmos tipos de poder das frutas
// (veja config/frutas.js). Só funciona com a skin equipada.
// ============================================================

export const SKINS = {
  b3nny44: {
    nome: 'b3nny44',
    desc: 'Provocador nato. Aperte T para provocar.',
    emote: true,
    aparencia: {
      corpo: 'normal', tomPele: '#6b4226', cabelo: 'cacheado', corCabelo: '#151515',
      corCamisa: '#151515', estampa: { texto: '44', cor: '#ffd24a', costas: '44' },
      corCalca: '#3b4a6b', corSapato: '#f5f5f5', chapeu: 'nenhum', rosto: 'piscada',
      barba: 'cavanhaque', fone: { cor: '#f2f2f2', detalhe: '#c0392b' },
    },
    poder: { nome: 'Rajada de Socos', tipo: 'soco', multi: 12, intervalo: 0.065, alcance: 3.2, largura: 1.7, dano: 10, anim: 'rajada', recarga: 9 },
  },
  rainha: {
    nome: 'Rainha do BAN',
    desc: 'Cabelo impecável e o temido BAN.',
    aparencia: {
      corpo: 'feminino', tomPele: '#f1c27d', cabelo: 'mechas', corCabelo: '#5a2e1a',
      corCamisa: '#b03a8c', corCalca: '#1a1a1a', corSapato: '#f5f5f5', chapeu: 'nenhum',
      rosto: 'feliz', cilios: true, batom: '#b0304a',
    },
    // BAN: o inimigo fica paralisado por 10 segundos com "BANIDO" em cima
    poder: { nome: 'BAN', tipo: 'projetil', forma: 'ban', cor: '#ff3b3b', dano: 5, vel: 42, teleguiado: 8, alcance: 45, efeito: { ban: 10 }, semResistencia: true, anim: 'lancar', recarga: 30 },
  },
  omnimark: {
    nome: 'Omni-Mark',
    desc: 'Variante do Invencível, com capa e emblema.',
    aparencia: {
      corpo: 'forte', tomPele: '#e0ac69', cabelo: 'curto', corCabelo: '#151515',
      corCamisa: '#1d2b5a', mangaLonga: true, luvas: '#d4a017', corCalca: '#1d2b5a',
      corSapato: '#d4a017', estampa: { texto: 'M', cor: '#d4a017', emblema: true },
      capa: '#8b1a1a', chapeu: 'nenhum', rosto: 'serio',
    },
    poder: { nome: 'Invencível', tipo: 'estado', estado: 'invencivel', dur: 20, cor: '#ffd24a', recarga: 60 },
  },
  primeiro: {
    nome: 'O Primeiro',
    desc: 'Cabelo cacheado, óculos e camisa azul.',
    aparencia: {
      corpo: 'normal', tomPele: '#e0ac69', cabelo: 'cacheado', corCabelo: '#2b1a10',
      corCamisa: '#2980b9', corCalca: '#1a1a1a', corSapato: '#4a2c17', chapeu: 'nenhum',
      rosto: 'feliz', oculos: { tipo: 'grau', cor: '#1a1a1a' },
    },
    poder: null, // sem poder por enquanto
  },
  chamas: {
    nome: 'Homem em Chamas',
    desc: 'Um cara pegando fogo da cabeça aos pés.',
    aparencia: {
      corpo: 'forte', tomPele: '#c68642', cabelo: 'espetado', corCabelo: '#ff6a00',
      corCamisa: '#2a1208', corCalca: '#1a1a1a', corSapato: '#1a1a1a', chapeu: 'nenhum',
      rosto: 'bravo', chamas: true,
    },
    poder: null, // sem poder por enquanto
  },
};

// Poder ligado ao corpo (não a uma skin): um código libera o corpo
// "meio gordo" e a Barrigada, que só funciona com esse corpo.
export const PODER_CORPO = {
  gordo: { nome: 'Barrigada', tipo: 'investida', dist: 8, vel: 24, dano: 32, empurrao: 34, elevar: 11, anim: 'barrigada', recarga: 10 },
};

// Acessórios: "slot" é onde ele fica (ombro ou costas).
export const ACESSORIOS = {
  pato: { nome: 'Pato de óculos', slot: 'ombro', desc: 'Um pato estiloso no seu ombro.' },
  mochila: { nome: 'Mochila da boneca', slot: 'costas', desc: 'Boneca de pelúcia segurando um videogame.' },
};

// Veículos
export const VEICULOS = {
  cavalo: { nome: 'Cavalo', desc: 'Equipe e aperte H para chamar (H de novo guarda).' },
};
