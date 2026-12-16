// ============================================================
// Loja de frutas (fácil de editar e de acrescentar frutas).
// Cada fruta tem 3 poderes: teclas Z, X e C (nessa ordem).
// Só dá para ter 1 fruta por vez; quem come fruta não sabe nadar.
//
// Campos de cada poder:
//   nome, tipo, recarga (segundos) e os parâmetros do tipo:
//   'projetil'   dano, vel, alcance, tam, forma, cor, qtd, espalhar,
//                explode (raio), atravessa, teleguiado, gravidade, empurrao
//   'soco'       dano, alcance, largura, multi (golpes), intervalo,
//                esticar (braço elástico), explode, empurrao, anim
//   'cone'       dano, alcance, angulo (rad), fx, cor
//   'area'       dano, raio, centro ('eu' ou 'mira'), alcance, atraso,
//                empurrao, elevar, fx, cor
//   'zona'       raio, dur, dps, centro, alcance, puxar, prende,
//                mover (anda para a frente), room, fx, cor
//   'feixe'      dano, alcance, largura, cor
//   'chuva'      qtd, raio, dano, explode, forma, tam, intervalo, centro, poca
//   'investida'  dist, vel, dano, empurrao, elevar, fx, cor
//   'teleporte'  alcance, dano, raio (dano ao chegar)
//   'pulo'       forca, dano, raio (dano ao cair)
//   'estado'     estado ('intangivel', 'barreira', 'reflexo', 'invencivel',
//                'voo', 'andarAgua', 'regen'), dur, valor, cor
//   'invocar'    modelo ('biscoito', 'zumbi', 'nuvem'), qtd, vida, dano, dur, escala
//   'puxar'      raio, forca, dano, centro
//   'trocar'     alcance, dano (troca de lugar com o inimigo da mira)
//   'transformar' forma ('fenix', 'dragao', 'buda'), dur, voo, defesa,
//                regen, escala, ataque (poder usado no clique)
// Em qualquer poder: efeito, roubo (fração do dano que vira vida),
// extra (outro poder disparado junto), anim, fx, cor.
// efeito: { lento: [seg, fator], queimar: [seg, dano/s], veneno: [seg, dano/s],
//   congelar: seg, paralisar: seg, preso: seg, brinquedo: seg, crianca: seg,
//   velho: seg, semFruta: seg, desarmado: seg }
// ============================================================

export const RARIDADES = {
  comum: { nome: 'Comum', cor: '#9aa0a6' },
  rara: { nome: 'Rara', cor: '#3b82f6' },
  lendaria: { nome: 'Lendária', cor: '#a855f7' },
  mitica: { nome: 'Mítica', cor: '#f5b301' },
};

export const FRUTAS = [
  // ===================== COMUNS =====================
  { id: 'gomu', nome: 'Gomu Gomu no Mi', apelido: 'Borracha', raridade: 'comum', preco: 5000, cor: '#c0392b',
    desc: 'Corpo de borracha: estica, quica e pula alto.',
    poderes: [
      { nome: 'Soco Esticado', tipo: 'soco', esticar: true, alcance: 14, largura: 1.4, dano: 30, empurrao: 8, recarga: 2.5 },
      { nome: 'Estilingue Elástico', tipo: 'investida', dist: 22, vel: 46, dano: 42, empurrao: 14, fx: 'vento', recarga: 7 },
      { nome: 'Pulo de Borracha', tipo: 'pulo', forca: 27, dano: 40, raio: 6, cor: '#ffe0b0', recarga: 9 },
    ] },
  { id: 'bara', nome: 'Bara Bara no Mi', apelido: 'Separação', raridade: 'comum', preco: 8000, cor: '#4a90d9',
    desc: 'Separa o corpo em pedaços. É imune a dano de espada.', passivo: { imuneEspada: true },
    poderes: [
      { nome: 'Mãos Voadoras', tipo: 'projetil', forma: 'mao', qtd: 2, espalhar: 0.12, dano: 22, vel: 32, alcance: 35, cor: '#f1c27d', recarga: 3 },
      { nome: 'Festival de Pedaços', tipo: 'projetil', forma: 'pedaco', qtd: 6, espalhar: 0.6, dano: 15, vel: 26, teleguiado: 3.5, alcance: 40, cor: '#f1c27d', recarga: 8 },
      { nome: 'Tornado Separado', tipo: 'zona', centro: 'eu', raio: 6, dur: 4, dps: 30, fx: 'pedacos', cor: '#f1c27d', recarga: 15 },
    ] },
  { id: 'bomu', nome: 'Bomu Bomu no Mi', apelido: 'Bomba', raridade: 'comum', preco: 8000, cor: '#e67e22',
    desc: 'Qualquer parte do corpo explode.',
    poderes: [
      { nome: 'Soco Explosivo', tipo: 'soco', alcance: 3.2, largura: 1.6, dano: 34, explode: 3, cor: '#ff8a1a', recarga: 2.5 },
      { nome: 'Chute Bomba', tipo: 'soco', anim: 'chute', alcance: 3.4, largura: 1.8, dano: 46, explode: 4, empurrao: 12, cor: '#ff8a1a', recarga: 6 },
      { nome: 'Explosão Total', tipo: 'area', centro: 'eu', raio: 9, dano: 70, empurrao: 16, fx: 'explosao', cor: '#ff7a1a', recarga: 14 },
    ] },
  { id: 'hana', nome: 'Hana Hana no Mi', apelido: 'Flor', raridade: 'comum', preco: 9000, cor: '#e84393',
    desc: 'Faz braços brotarem de qualquer lugar.',
    poderes: [
      { nome: 'Braços do Chão', tipo: 'area', centro: 'mira', alcance: 28, raio: 2.8, dano: 30, efeito: { preso: 2 }, fx: 'bracos', cor: '#f1c27d', recarga: 4 },
      { nome: 'Mil Mãos', tipo: 'zona', centro: 'mira', alcance: 28, raio: 4.5, dur: 3.5, dps: 26, efeito: { preso: 0.6 }, fx: 'bracos', cor: '#f1c27d', recarga: 9 },
      { nome: 'Mão Gigante', tipo: 'area', centro: 'mira', alcance: 28, raio: 6, dano: 80, elevar: 9, atraso: 0.6, fx: 'maoGigante', cor: '#f1c27d', recarga: 16 },
    ] },
  { id: 'bisu', nome: 'Bisu Bisu no Mi', apelido: 'Biscoito', raridade: 'comum', preco: 10000, cor: '#c98b4a',
    desc: 'Cria soldados de biscoito que lutam por você.',
    poderes: [
      { nome: 'Biscoito Afiado', tipo: 'projetil', forma: 'biscoito', qtd: 3, espalhar: 0.25, dano: 24, vel: 34, alcance: 40, cor: '#c98b4a', recarga: 3 },
      { nome: 'Soldados de Biscoito', tipo: 'invocar', modelo: 'biscoito', qtd: 3, vida: 140, dano: 12, dur: 25, recarga: 18 },
      { nome: 'Gigante de Biscoito', tipo: 'invocar', modelo: 'biscoito', qtd: 1, escala: 2.2, vida: 520, dano: 38, dur: 25, recarga: 30 },
    ] },
  { id: 'noro', nome: 'Noro Noro no Mi', apelido: 'Lentidão', raridade: 'comum', preco: 10000, cor: '#ff9de2',
    desc: 'Raio que deixa tudo que atinge bem lento.',
    poderes: [
      { nome: 'Raio Lento', tipo: 'feixe', alcance: 32, largura: 1.6, dano: 16, efeito: { lento: [6, 0.25] }, cor: '#ff9de2', recarga: 5 },
      { nome: 'Chute Lento', tipo: 'soco', anim: 'chute', alcance: 3.2, largura: 1.6, dano: 42, efeito: { lento: [4, 0.3] }, cor: '#ff9de2', recarga: 5 },
      { nome: 'Onda Lenta', tipo: 'area', centro: 'eu', raio: 12, dano: 26, efeito: { lento: [8, 0.2] }, fx: 'onda', cor: '#ff9de2', recarga: 16 },
    ] },

  // ===================== RARAS =====================
  { id: 'mera', nome: 'Mera Mera no Mi', apelido: 'Fogo', raridade: 'rara', preco: 12000, cor: '#ff5a1a',
    desc: 'Controla e vira fogo.',
    poderes: [
      { nome: 'Bola de Fogo', tipo: 'projetil', forma: 'bola', tam: 0.8, dano: 40, vel: 38, alcance: 50, explode: 3, efeito: { queimar: [3, 8] }, cor: '#ff6a00', recarga: 3 },
      { nome: 'Punho de Fogo', tipo: 'projetil', forma: 'punho', tam: 2.2, dano: 70, vel: 30, alcance: 45, atravessa: true, efeito: { queimar: [4, 10] }, cor: '#ff5a00', recarga: 8 },
      { nome: 'Explosão de Chamas', tipo: 'area', centro: 'eu', raio: 10, dano: 90, empurrao: 12, efeito: { queimar: [5, 12] }, fx: 'explosao', cor: '#ff5a00', recarga: 16 },
    ] },
  { id: 'hie', nome: 'Hie Hie no Mi', apelido: 'Gelo', raridade: 'rara', preco: 12000, cor: '#7fd8ff',
    desc: 'Congela tudo, até o mar.',
    poderes: [
      { nome: 'Rajada Congelante', tipo: 'cone', alcance: 12, angulo: 0.55, dano: 34, efeito: { congelar: 3 }, cor: '#bff0ff', recarga: 6 },
      { nome: 'Lança de Gelo', tipo: 'projetil', forma: 'lanca', tam: 1.6, dano: 60, vel: 52, alcance: 55, atravessa: true, efeito: { lento: [3, 0.5] }, cor: '#bff0ff', recarga: 5 },
      { nome: 'Era do Gelo', tipo: 'estado', estado: 'andarAgua', dur: 25, cor: '#bff0ff', recarga: 25,
        extra: { tipo: 'area', centro: 'eu', raio: 8, dano: 30, efeito: { congelar: 3 }, fx: 'gelo', cor: '#bff0ff' } },
    ] },
  { id: 'suna', nome: 'Suna Suna no Mi', apelido: 'Areia', raridade: 'rara', preco: 18000, cor: '#e0c080',
    desc: 'Vira areia, cria tornados e seca a vida dos inimigos.',
    poderes: [
      { nome: 'Tornado de Areia', tipo: 'zona', centro: 'eu', raio: 3.2, dur: 4, mover: 11, dps: 34, puxar: 4, fx: 'tornado', cor: '#e0c080', recarga: 7 },
      { nome: 'Corpo de Areia', tipo: 'estado', estado: 'intangivel', dur: 4, cor: '#e0c080', recarga: 12 },
      { nome: 'Seca Total', tipo: 'area', centro: 'eu', raio: 8, dano: 60, roubo: 0.5, efeito: { lento: [3, 0.6] }, fx: 'areia', cor: '#e0c080', recarga: 15 },
    ] },
  { id: 'moku', nome: 'Moku Moku no Mi', apelido: 'Fumaça', raridade: 'rara', preco: 18000, cor: '#c8c8c8',
    desc: 'Vira fumaça para voar baixo e prende os inimigos.',
    poderes: [
      { nome: 'Punho de Fumaça', tipo: 'projetil', forma: 'punho', tam: 1.4, dano: 32, vel: 30, alcance: 40, efeito: { preso: 1.5 }, cor: '#d8d8d8', recarga: 3.5 },
      { nome: 'Voo de Fumaça', tipo: 'estado', estado: 'voo', dur: 8, valor: 6, cor: '#d8d8d8', recarga: 14 },
      { nome: 'Prisão de Fumaça', tipo: 'zona', centro: 'mira', alcance: 30, raio: 5, dur: 5, dps: 15, efeito: { preso: 0.6 }, fx: 'nuvem', cor: '#d8d8d8', recarga: 15 },
    ] },
  { id: 'doku', nome: 'Doku Doku no Mi', apelido: 'Veneno', raridade: 'rara', preco: 20000, cor: '#8e44ad',
    desc: 'Envenena: dano ao longo do tempo.',
    poderes: [
      { nome: 'Bala de Veneno', tipo: 'projetil', forma: 'bola', tam: 0.7, dano: 24, vel: 34, alcance: 45, efeito: { veneno: [6, 10] }, cor: '#a64ad8', recarga: 3 },
      { nome: 'Nuvem Tóxica', tipo: 'zona', centro: 'mira', alcance: 30, raio: 6, dur: 6, dps: 18, efeito: { veneno: [4, 8] }, fx: 'nuvem', cor: '#7ac943', recarga: 10 },
      { nome: 'Dragão de Veneno', tipo: 'feixe', alcance: 26, largura: 3, dano: 50, efeito: { veneno: [8, 14] }, cor: '#a64ad8', recarga: 16 },
    ] },
  { id: 'ito', nome: 'Ito Ito no Mi', apelido: 'Fios', raridade: 'rara', preco: 22000, cor: '#f0f0f0',
    desc: 'Fios resistentes que prendem e cortam.',
    poderes: [
      { nome: 'Fios Cortantes', tipo: 'feixe', alcance: 18, largura: 1, dano: 38, cor: '#ffffff', fx: 'fios', recarga: 3 },
      { nome: 'Marionete', tipo: 'projetil', forma: 'fio', tam: 0.5, dano: 20, vel: 45, alcance: 35, efeito: { preso: 4 }, cor: '#ffffff', recarga: 7 },
      { nome: 'Gaiola de Fios', tipo: 'zona', centro: 'eu', raio: 14, dur: 8, dps: 25, prende: true, fx: 'gaiola', cor: '#ffffff', recarga: 25 },
    ] },
  { id: 'bari', nome: 'Bari Bari no Mi', apelido: 'Barreira', raridade: 'rara', preco: 22000, cor: '#9be7ff',
    desc: 'Barreiras quase indestrutíveis.',
    poderes: [
      { nome: 'Soco Barreira', tipo: 'soco', alcance: 3.2, largura: 2, dano: 40, empurrao: 15, cor: '#9be7ff', recarga: 3 },
      { nome: 'Barreira', tipo: 'estado', estado: 'barreira', dur: 6, cor: '#9be7ff', recarga: 15 },
      { nome: 'Muros de Barreira', tipo: 'zona', centro: 'mira', alcance: 30, raio: 5, dur: 6, dps: 10, prende: true, fx: 'muros', cor: '#9be7ff', recarga: 16 },
    ] },
  { id: 'kage', nome: 'Kage Kage no Mi', apelido: 'Sombra', raridade: 'rara', preco: 25000, cor: '#4b3a6b',
    desc: 'Manipula sombras e invoca zumbis.',
    poderes: [
      { nome: 'Espinhos de Sombra', tipo: 'area', centro: 'mira', alcance: 28, raio: 3, dano: 42, fx: 'espinhos', cor: '#2a1a40', recarga: 4 },
      { nome: 'Exército de Zumbis', tipo: 'invocar', modelo: 'zumbi', qtd: 3, vida: 160, dano: 18, dur: 25, recarga: 20 },
      { nome: 'Sombra Gigante', tipo: 'area', centro: 'eu', raio: 8, dano: 75, efeito: { lento: [3, 0.5] }, fx: 'sombra', cor: '#2a1a40', recarga: 15 },
    ] },
  { id: 'mira', nome: 'Mira Mira no Mi', apelido: 'Espelho', raridade: 'rara', preco: 25000, cor: '#cfefff',
    desc: 'Espelhos que refletem ataques e levam a qualquer lugar.',
    poderes: [
      { nome: 'Estilhaços', tipo: 'projetil', forma: 'cristal', qtd: 5, espalhar: 0.4, dano: 18, vel: 40, alcance: 40, cor: '#e8f8ff', recarga: 3.5 },
      { nome: 'Espelho Refletor', tipo: 'estado', estado: 'reflexo', dur: 5, cor: '#e8f8ff', recarga: 14 },
      { nome: 'Mundo dos Espelhos', tipo: 'teleporte', alcance: 40, dano: 50, raio: 5, cor: '#e8f8ff', recarga: 10 },
    ] },
  { id: 'hobi', nome: 'Hobi Hobi no Mi', apelido: 'Brinquedo', raridade: 'rara', preco: 30000, cor: '#ffcc4d',
    desc: 'Transforma inimigos em brinquedos: eles não atacam e todos esquecem quem são.',
    poderes: [
      { nome: 'Soco de Mola', tipo: 'soco', esticar: true, alcance: 6, largura: 1.6, dano: 34, cor: '#ffcc4d', recarga: 3 },
      { nome: 'Toque Brinquedo', tipo: 'projetil', forma: 'estrela', tam: 0.8, dano: 15, vel: 36, alcance: 35, teleguiado: 4, efeito: { brinquedo: 10 }, cor: '#ffcc4d', recarga: 14 },
      { nome: 'Esquecimento', tipo: 'area', centro: 'eu', raio: 10, dano: 30, efeito: { brinquedo: 7 }, fx: 'onda', cor: '#ffcc4d', recarga: 25 },
    ] },

  // ===================== LENDÁRIAS =====================
  { id: 'pika', nome: 'Pika Pika no Mi', apelido: 'Luz', raridade: 'lendaria', preco: 60000, cor: '#fff27a',
    desc: 'Vira luz: teleporte, laser e chutes na velocidade da luz.',
    poderes: [
      { nome: 'Laser', tipo: 'feixe', alcance: 42, largura: 1.2, dano: 70, cor: '#fff27a', recarga: 3.5 },
      { nome: 'Teleporte de Luz', tipo: 'teleporte', alcance: 45, dano: 40, raio: 4, cor: '#fff27a', recarga: 7 },
      { nome: 'Chute da Luz', tipo: 'investida', anim: 'chute', dist: 30, vel: 95, dano: 115, empurrao: 18, fx: 'luz', cor: '#fff27a', recarga: 12 },
    ] },
  { id: 'goro', nome: 'Goro Goro no Mi', apelido: 'Trovão', raridade: 'lendaria', preco: 60000, cor: '#7fdcff',
    desc: 'Raios do céu, choques e corrida elétrica.',
    poderes: [
      { nome: 'Raio do Céu', tipo: 'area', centro: 'mira', alcance: 40, raio: 3.5, dano: 75, atraso: 0.25, fx: 'raio', cor: '#bfefff', recarga: 3.5 },
      { nome: 'Choque em Área', tipo: 'area', centro: 'eu', raio: 9, dano: 70, efeito: { paralisar: 1.5 }, fx: 'eletrico', cor: '#7fdcff', recarga: 9 },
      { nome: 'Corrida Elétrica', tipo: 'investida', dist: 36, vel: 72, dano: 85, efeito: { paralisar: 1 }, fx: 'eletrico', cor: '#7fdcff', recarga: 10 },
    ] },
  { id: 'magu', nome: 'Magu Magu no Mi', apelido: 'Magma', raridade: 'lendaria', preco: 70000, cor: '#ff3d00',
    desc: 'Magma mais quente que o fogo.',
    poderes: [
      { nome: 'Punho de Magma', tipo: 'projetil', forma: 'punho', tam: 2.4, dano: 95, vel: 30, alcance: 45, explode: 3.5, efeito: { queimar: [4, 16] }, cor: '#ff3d00', recarga: 4 },
      { nome: 'Chuva de Magma', tipo: 'chuva', centro: 'mira', alcance: 35, qtd: 10, raio: 8, dano: 55, explode: 2.5, forma: 'lava', efeito: { queimar: [3, 12] }, cor: '#ff3d00', recarga: 11 },
      { nome: 'Poça de Lava', tipo: 'zona', centro: 'mira', alcance: 30, raio: 6, dur: 8, dps: 45, efeito: { queimar: [2, 15] }, fx: 'lava', cor: '#ff3d00', recarga: 16 },
    ] },
  { id: 'mochi', nome: 'Mochi Mochi no Mi', apelido: 'Mochi', raridade: 'lendaria', preco: 70000, cor: '#f5efe0',
    desc: 'Mochi grudento que prende e soca.',
    poderes: [
      { nome: 'Soco de Mochi', tipo: 'soco', esticar: true, alcance: 9, largura: 1.8, dano: 75, cor: '#f5efe0', recarga: 3 },
      { nome: 'Mochi Grudento', tipo: 'projetil', forma: 'bola', tam: 1.4, dano: 40, vel: 30, alcance: 40, explode: 3.5, efeito: { preso: 4 }, cor: '#f5efe0', recarga: 8 },
      { nome: 'Mar de Mochi', tipo: 'area', centro: 'eu', raio: 10, dano: 95, efeito: { preso: 3 }, fx: 'onda', cor: '#f5efe0', recarga: 15 },
    ] },
  { id: 'ope', nome: 'Ope Ope no Mi', apelido: 'Operação', raridade: 'lendaria', preco: 80000, cor: '#4aa3ff',
    desc: 'Cria uma Room: troca de lugar, corta e se teletransporta. Dentro da Room os poderes recarregam 3x mais rápido.',
    poderes: [
      { nome: 'Corte', tipo: 'feixe', alcance: 16, largura: 2.2, dano: 70, fx: 'corte', cor: '#7fc4ff', recarga: 3 },
      { nome: 'Troca', tipo: 'trocar', alcance: 40, dano: 45, efeito: { paralisar: 1.5 }, cor: '#7fc4ff', recarga: 6 },
      { nome: 'Room', tipo: 'zona', centro: 'eu', raio: 16, dur: 14, dps: 12, efeito: { lento: [0.6, 0.6] }, room: true, fx: 'room', cor: '#4aa3ff', recarga: 22 },
    ] },
  { id: 'nikyu', nome: 'Nikyu Nikyu no Mi', apelido: 'Patas', raridade: 'lendaria', preco: 80000, cor: '#ff8fb8',
    desc: 'Palmas de pata que repelem qualquer coisa.',
    poderes: [
      { nome: 'Pata de Ar', tipo: 'projetil', forma: 'pata', tam: 1.6, dano: 60, vel: 46, alcance: 50, empurrao: 14, cor: '#ffb3cf', recarga: 3 },
      { nome: 'Repelir', tipo: 'area', centro: 'eu', raio: 7, dano: 30, empurrao: 30, fx: 'onda', cor: '#ffb3cf', recarga: 9,
        extra: { tipo: 'estado', estado: 'reflexo', dur: 2, cor: '#ffb3cf' } },
      { nome: 'Bomba de Patas', tipo: 'projetil', forma: 'pata', tam: 4, dano: 140, vel: 18, alcance: 45, explode: 8, empurrao: 20, cor: '#ff8fb8', recarga: 18 },
    ] },
  { id: 'jiki', nome: 'Jiki Jiki no Mi', apelido: 'Magnetismo', raridade: 'lendaria', preco: 80000, cor: '#b0b0c0',
    desc: 'Puxa e arremessa metais e tira a arma dos inimigos.',
    poderes: [
      { nome: 'Arremesso Metálico', tipo: 'projetil', forma: 'sucata', qtd: 4, espalhar: 0.3, dano: 30, vel: 38, alcance: 45, cor: '#b0b0c0', recarga: 3.5 },
      { nome: 'Desarmar', tipo: 'puxar', centro: 'eu', raio: 16, forca: 14, dano: 25, efeito: { desarmado: 8 }, cor: '#b0b0c0', recarga: 10 },
      { nome: 'Tempestade de Ferro', tipo: 'chuva', centro: 'mira', alcance: 35, qtd: 14, raio: 8, dano: 45, forma: 'sucata', cor: '#b0b0c0', recarga: 15 },
    ] },
  { id: 'zushi', nome: 'Zushi Zushi no Mi', apelido: 'Gravidade', raridade: 'lendaria', preco: 90000, cor: '#7d5fff',
    desc: 'Esmaga com gravidade e faz cair meteoros.',
    poderes: [
      { nome: 'Esmagar', tipo: 'area', centro: 'mira', alcance: 35, raio: 4, dano: 80, efeito: { preso: 1.5 }, fx: 'gravidade', cor: '#7d5fff', recarga: 4 },
      { nome: 'Campo Gravitacional', tipo: 'zona', centro: 'mira', alcance: 35, raio: 7, dur: 5, dps: 30, puxar: 3, efeito: { lento: [1, 0.15] }, fx: 'gravidade', cor: '#7d5fff', recarga: 11 },
      { nome: 'Meteoros', tipo: 'chuva', centro: 'mira', alcance: 40, qtd: 4, raio: 7, tam: 3, dano: 120, explode: 6, forma: 'meteoro', intervalo: 0.35, cor: '#ff7a3a', recarga: 20 },
    ] },
  { id: 'soru', nome: 'Soru Soru no Mi', apelido: 'Alma', raridade: 'lendaria', preco: 90000, cor: '#ffb347',
    desc: 'Rouba a vida dos inimigos e dá vida a objetos.',
    poderes: [
      { nome: 'Roubo de Alma', tipo: 'feixe', alcance: 16, largura: 1.6, dano: 60, roubo: 0.6, cor: '#ffb347', recarga: 4 },
      { nome: 'Objetos Vivos', tipo: 'invocar', modelo: 'nuvem', qtd: 3, vida: 220, dano: 26, dur: 25, recarga: 20 },
      { nome: 'Colheita de Almas', tipo: 'area', centro: 'eu', raio: 10, dano: 85, roubo: 0.5, fx: 'alma', cor: '#ffb347', recarga: 16 },
    ] },
  { id: 'toshi', nome: 'Toshi Toshi no Mi', apelido: 'Idade', raridade: 'lendaria', preco: 100000, cor: '#9ad1a0',
    desc: 'Deixa o inimigo criança (mais fraco) ou velho (mais lento).',
    poderes: [
      { nome: 'Rejuvenescer', tipo: 'projetil', forma: 'bola', tam: 0.8, dano: 35, vel: 36, alcance: 40, teleguiado: 3, efeito: { crianca: 10 }, cor: '#9af0a8', recarga: 6 },
      { nome: 'Envelhecer', tipo: 'projetil', forma: 'bola', tam: 0.8, dano: 35, vel: 36, alcance: 40, teleguiado: 3, efeito: { velho: 10 }, cor: '#c8c8c8', recarga: 6 },
      { nome: 'Onda do Tempo', tipo: 'area', centro: 'eu', raio: 10, dano: 60, efeito: { crianca: 7, velho: 7 }, fx: 'onda', cor: '#9ad1a0', recarga: 18 },
    ] },

  // ===================== MÍTICAS =====================
  { id: 'fenix', nome: 'Tori Tori no Mi, Modelo Fênix', apelido: 'Fênix', raridade: 'mitica', preco: 150000, cor: '#3fb6ff',
    desc: 'Vira uma fênix que voa, com chamas azuis que regeneram a vida.',
    poderes: [
      { nome: 'Garras Azuis', tipo: 'projetil', forma: 'garra', tam: 1.4, dano: 100, vel: 46, alcance: 50, roubo: 0.25, cor: '#3fb6ff', recarga: 3 },
      { nome: 'Chama Regeneradora', tipo: 'estado', estado: 'regen', dur: 6, valor: 0.08, cor: '#3fb6ff', recarga: 14,
        extra: { tipo: 'area', centro: 'eu', raio: 6, dano: 60, fx: 'explosao', cor: '#3fb6ff' } },
      { nome: 'Forma Fênix', tipo: 'transformar', forma: 'fenix', dur: 25, voo: true, regen: 0.03, defesa: 0.3, recarga: 45,
        ataque: { tipo: 'projetil', forma: 'garra', tam: 1.2, dano: 60, vel: 50, alcance: 50, cor: '#3fb6ff', recarga: 0.5 } },
    ] },
  { id: 'seiryu', nome: 'Uo Uo no Mi, Modelo Seiryu', apelido: 'Dragão', raridade: 'mitica', preco: 200000, cor: '#2fc6b4',
    desc: 'Vira um dragão oriental que voa e solta fogo.',
    poderes: [
      { nome: 'Bafo de Fogo', tipo: 'projetil', forma: 'bola', tam: 1.6, dano: 120, vel: 40, alcance: 55, explode: 5, efeito: { queimar: [4, 20] }, cor: '#ff9a2a', recarga: 3.5 },
      { nome: 'Tufão do Dragão', tipo: 'zona', centro: 'mira', alcance: 35, raio: 6, dur: 4, dps: 70, puxar: 6, fx: 'tornado', cor: '#9ff0e6', recarga: 12 },
      { nome: 'Forma Dragão', tipo: 'transformar', forma: 'dragao', dur: 25, voo: true, defesa: 0.5, recarga: 50,
        ataque: { tipo: 'cone', alcance: 14, angulo: 0.5, dano: 55, efeito: { queimar: [3, 15] }, cor: '#ff8a1a', recarga: 0.6 } },
    ] },
  { id: 'daibutsu', nome: 'Hito Hito no Mi, Modelo Daibutsu', apelido: 'Buda', raridade: 'mitica', preco: 200000, cor: '#ffd24a',
    desc: 'Vira um Buda gigante dourado que solta ondas de choque.',
    poderes: [
      { nome: 'Palma de Choque', tipo: 'projetil', forma: 'onda', tam: 3, dano: 130, vel: 30, alcance: 40, atravessa: true, empurrao: 18, cor: '#ffd24a', recarga: 3.5 },
      { nome: 'Impacto Dourado', tipo: 'area', centro: 'eu', raio: 10, dano: 150, empurrao: 22, fx: 'onda', cor: '#ffd24a', recarga: 12 },
      { nome: 'Forma Buda', tipo: 'transformar', forma: 'buda', dur: 25, escala: 2.8, defesa: 0.6, recarga: 50,
        ataque: { tipo: 'area', centro: 'frente', raio: 5, dano: 90, empurrao: 16, fx: 'onda', cor: '#ffd24a', recarga: 0.8 } },
    ] },
  { id: 'gura', nome: 'Gura Gura no Mi', apelido: 'Terremoto', raridade: 'mitica', preco: 250000, cor: '#e8e8ff',
    desc: 'Terremotos e ondas de choque que racham o chão.',
    poderes: [
      { nome: 'Soco Sísmico', tipo: 'soco', alcance: 6, largura: 3, dano: 140, empurrao: 20, explode: 4, cor: '#ffffff', recarga: 3.5 },
      { nome: 'Onda de Choque', tipo: 'projetil', forma: 'onda', tam: 5, dano: 160, vel: 36, alcance: 45, atravessa: true, empurrao: 24, cor: '#ffffff', recarga: 9 },
      { nome: 'Terremoto', tipo: 'area', centro: 'eu', raio: 18, dano: 220, elevar: 10, fx: 'terremoto', cor: '#ffffff', recarga: 20 },
    ] },
  { id: 'yami', nome: 'Yami Yami no Mi', apelido: 'Escuridão', raridade: 'mitica', preco: 300000, cor: '#3a1550',
    desc: 'Buraco negro que puxa os inimigos e anula os poderes deles.',
    poderes: [
      { nome: 'Vórtice Negro', tipo: 'projetil', forma: 'bola', tam: 1.3, dano: 120, vel: 34, alcance: 45, efeito: { semFruta: 6 }, cor: '#5a1a80', recarga: 3.5 },
      { nome: 'Buraco Negro', tipo: 'zona', centro: 'mira', alcance: 35, raio: 9, dur: 6, dps: 60, puxar: 9, efeito: { semFruta: 1 }, fx: 'buraco', cor: '#5a1a80', recarga: 14 },
      { nome: 'Libertação', tipo: 'area', centro: 'eu', raio: 14, dano: 200, efeito: { semFruta: 8 }, fx: 'escuridao', cor: '#5a1a80', recarga: 20 },
    ] },
];
