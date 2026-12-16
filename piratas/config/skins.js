// ============================================================
// Skins, acessórios e veículos (fácil de editar). As skins com "chefe"
// vêm de derrotar o chefe de cada ilha; as outras, dos códigos do
// Codebreaker (as dos códigos têm os poderes de sempre, sem ULT).
// Elas NÃO aparecem na customização: depois de ganhas ficam no
// Inventário (tecla I) e podem ser equipadas a qualquer hora.
//
// "aparencia" usa os mesmos campos da customização, mais alguns extras:
//   estampa {texto, costas, cor, emblema}, mangaLonga, luvas, capa,
//   barba, oculos {tipo, cor}, fone {cor, detalhe}, cilios, batom, chamas.
// "poder" (tecla Q) e "ult" (tecla R) usam os mesmos tipos de poder das
// frutas (veja config/frutas.js) e os da turma (buff, lag, pausa, queda e
// contra). Só funcionam com a skin equipada.
// ============================================================

export const SKINS = {
  // ---------- A turma do Super Treta ----------
  // turma: modelo 3D de verdade (assets/turma/turma.json); "aparencia" é a
  //        reserva, usada só se o modelo não carregar.
  // chefe: id do chefe da ilha que dá esta skin quando é derrotado.
  // poder (Q) = especial do Super Treta; ult (R) = ULT do Super Treta.
  // poderBuff: o Q vira este poder durante a ULT de buff (Modo Bennet).
  bennet: {
    nome: 'B3NNY 44', turma: 'benny', chefe: 'bennet',
    desc: 'Magrinho e ligeiro. Na ULT vira o BENNET: um monstro de músculos que bate mais e não se abala com golpe fraco. Aperte T para provocar.',
    emote: true,
    aparencia: {
      corpo: 'normal', tomPele: '#6b4226', cabelo: 'cacheado', corCabelo: '#151515',
      corCamisa: '#151515', estampa: { texto: '44', cor: '#ffd24a', costas: '44' },
      corCalca: '#3b4a6b', corSapato: '#f5f5f5', chapeu: 'nenhum', rosto: 'piscada',
      barba: 'cavanhaque', fone: { cor: '#f2f2f2', detalhe: '#c0392b' },
    },
    // 4 golpes andando para a frente; o último derruba
    poder: { nome: 'Rajada 44', tipo: 'soco', multi: 4, intervalo: 0.11, atrasoGolpe: 0.1, alcance: 3.4, largura: 2, dano: 22, avanco: 3.5, anim: 'rajada', ultimo: { dano: 40, empurrao: 16, elevar: 8 }, cor: '#ffd21f', recarga: 4 },
    poderBuff: { nome: 'Gancho do Bennet', tipo: 'soco', anim: 'gancho', durAnim: 0.6, atrasoGolpe: 0.25, alcance: 3.6, largura: 2.4, dano: 130, empurrao: 12, elevar: 16, cor: '#ffd21f', textoAcerto: 'GANCHO!', recarga: 3 },
    ult: { nome: 'Modo Bennet', tipo: 'buff', ult: true, dur: 12, mDano: 1.5, mVel: 0.9, armadura: true, modelo: true, anim: 'flex', durAnim: 1, cor: '#ffd21f', onda: { raio: 6.5, dano: 60, empurrao: 18, elevar: 9, fx: 'bennet', atraso: 0.3 }, recarga: 40 },
  },
  stef: {
    nome: 'Stef', turma: 'stef', chefe: 'stef',
    desc: 'Manda no servidor. O Mutar tira os poderes do adversário por 5 segundos. Na ULT, desce o martelo do ban.',
    aparencia: {
      corpo: 'feminino', tomPele: '#f1c27d', cabelo: 'mechas', corCabelo: '#5a2e1a',
      corCamisa: '#b03a8c', corCalca: '#1a1a1a', corSapato: '#f5f5f5', chapeu: 'nenhum',
      rosto: 'feliz', cilios: true, batom: '#b0304a',
    },
    poder: { nome: 'Mutar', tipo: 'projetil', forma: 'mudo', cor: '#ff5a5a', tam: 0.9, dano: 25, vel: 30, alcance: 40, teleguiado: 4, efeito: { mudo: 5 }, anim: 'snap', atraso: 0.13, recarga: 7 },
    // a marca segue o alvo e o martelo do BAN cai do céu (BANIDO por 6 s)
    ult: { nome: 'Banir', tipo: 'area', ult: true, centro: 'alvo', seguir: true, travar: 0.3, raio: 3.4, atraso: 1.1, dano: 280, efeito: { ban: 6 }, semResistencia: true, fx: 'martelo', anim: 'apontar', durAnim: 1.1, cor: '#ff3b3b', alcance: 45, recarga: 35 },
  },
  neex: {
    nome: 'Neex', turma: 'neex', chefe: 'neex',
    desc: 'Sempre sorrindo, some e aparece nas costas do adversário. A ULT dá lag no adversário.',
    aparencia: {
      corpo: 'normal', tomPele: '#e0ac69', cabelo: 'cacheado', corCabelo: '#2b1a10',
      corCamisa: '#7c3aed', corCalca: '#1a1a1a', corSapato: '#4a2c17', chapeu: 'nenhum', rosto: 'feliz',
    },
    poder: { nome: 'Lag', tipo: 'lag', dano: 70, empurrao: 14, elevar: 7, alcance: 30, cor: '#39ff88', recarga: 5 },
    // o pacote acerta, ele aparece dos dois lados batendo 6 vezes e o alvo fica com lag
    ult: { nome: 'Ping 999', tipo: 'projetil', ult: true, forma: 'pacote', cor: '#39ff88', tam: 1, dano: 40, danoCombo: 30, lag: 4, aoAcertar: 'glitch', vel: 34, alcance: 45, teleguiado: 4, anim: 'snap', atraso: 0.13, recarga: 30 },
  },
  souza: {
    nome: 'Souza', turma: 'souza', chefe: 'souza',
    desc: 'Monstro da academia que resolve tudo no grito: o xingamento sai voando e machuca. Na ULT, é xingamento atrás de xingamento.',
    aparencia: {
      corpo: 'forte', tomPele: '#c68642', cabelo: 'curto', corCabelo: '#1a1a1a', corCamisa: '#1a1a1a',
      corCalca: '#2a2a2a', corSapato: '#1a1a1a', chapeu: 'nenhum', rosto: 'bravo', barba: 'cavanhaque',
    },
    poder: { nome: 'Xingamento', tipo: 'projetil', forma: 'balao', cor: '#ff5a3a', tam: 1, raio: 0.8, dano: 60, vel: 24, alcance: 40, teleguiado: 2, empurrao: 8, textoAcerto: 'XINGADO!', corTexto: '#ff8a3a', anim: 'soco', atraso: 0.13, recarga: 3.5 },
    ult: { nome: 'Xingamento Supremo', tipo: 'projetil', ult: true, seq: true, qtd: 7, intervalo: 0.067, atraso: 0.17, forma: 'balao', cor: '#ff5a3a', tam: 1, raio: 0.8, dano: 28, vel: 28, alcance: 40, teleguiado: 2, espalhar: 0.3, final: { forma: 'balaoG', raio: 1.6, dano: 140, vel: 24, empurrao: 24, elevar: 12, atraso: 0.2 }, anim: 'provocar', durAnim: 0.3, recarga: 30 },
  },
  ripduck: {
    nome: 'Rip Duck', turma: 'duck', chefe: 'ripduck',
    desc: 'Pato clipador que se adapta: a cada 3 clipes que acertam, a roda gira e ele fica maior e mais forte (até 3 vezes). Na ULT, pausa o vídeo e só ele se mexe.',
    aparencia: {
      corpo: 'normal', tomPele: '#f1c27d', cabelo: 'careca', corCabelo: '#e8c35a', corCamisa: '#f1c40f',
      corCalca: '#f1c40f', corSapato: '#e67e22', chapeu: 'bone', corChapeu: '#1a1a1a', rosto: 'feliz',
      oculos: { tipo: 'escuro', cor: '#1a1a1a' },
    },
    poder: { nome: 'Clipar', tipo: 'projetil', forma: 'claquete', cor: '#ff2a2a', tam: 1, dano: 55, vel: 28, alcance: 40, teleguiado: 3, textoAcerto: 'CLIPADO!', corTexto: '#ff4a4a', aoAcertar: 'clipe', anim: 'arremesso', atraso: 0.13, recarga: 3.5 },
    // todo mundo em volta fica parado (os chefes, menos tempo)
    ult: { nome: 'Pausar o Vídeo', tipo: 'pausa', ult: true, dur: 4, raio: 40, anim: 'apontar', durAnim: 0.7, cor: '#ffffff', recarga: 45 },
  },
  omni: {
    nome: 'Omni Mark', turma: 'omni', chefe: 'omnimark', puloDuplo: true,
    desc: 'Herói de capa com poder de viltrumita: voa (pulo duplo), avança voando com o punho na frente e, na ULT, agarra o adversário, sobe até o céu e crava ele no chão.',
    aparencia: {
      corpo: 'forte', tomPele: '#e0ac69', cabelo: 'curto', corCabelo: '#151515',
      corCamisa: '#1d2b5a', mangaLonga: true, luvas: '#d4a017', corCalca: '#1d2b5a',
      corSapato: '#d4a017', estampa: { texto: 'M', cor: '#d4a017', emblema: true },
      capa: '#8b1a1a', chapeu: 'nenhum', rosto: 'serio',
    },
    poder: { nome: 'Investida Voadora', tipo: 'investida', dist: 16, vel: 32, dano: 90, empurrao: 20, elevar: 9, anim: 'voosoco', fx: 'vento', cor: '#ffd21f', recarga: 5 },
    ult: { nome: 'Queda Viltrumita', tipo: 'queda', ult: true, dano: 300, dist: 18, vel: 30, altura: 13, cor: '#ffd21f', recarga: 30 },
  },
  geraldo: {
    nome: 'Geraldo', turma: 'geraldo', chefe: 'geraldo',
    desc: 'Pesado e cheio de si. O olhar de mog trava o adversário e, na ULT, deixa todo mundo em volta pequenininho por 8 segundos.',
    aparencia: {
      corpo: 'gordo', tomPele: '#e0ac69', cabelo: 'curto', corCabelo: '#2b1a10', corCamisa: '#ff8fbd',
      estampa: { texto: '♥', cor: '#ffffff' }, corCalca: '#3b4a6b', corSapato: '#f5f5f5', chapeu: 'nenhum', rosto: 'feliz',
    },
    poder: { nome: 'Olhar de Mog', tipo: 'projetil', forma: 'mog', cor: '#ffd65a', tam: 1, raio: 0.9, dano: 30, vel: 19, alcance: 16, efeito: { paralisar: 0.8 }, textoAcerto: 'MOGADO!', corTexto: '#ffd65a', anim: 'mog', durAnim: 0.6, atraso: 0.15, recarga: 5 },
    ult: { nome: 'Mog Supremo', tipo: 'area', ult: true, centro: 'eu', raio: 10, atraso: 0.25, dano: 70, efeito: { mini: 8 }, fx: 'mog', anim: 'mog', durAnim: 1.2, cor: '#ffd65a', recarga: 35 },
  },
  cavalo: {
    nome: 'Cavalo', turma: 'cavalo', chefe: 'cavalo',
    desc: 'Liga na call sem parar (o celular acerta até 3 vezes) e, na ULT, entra em rage total: mais rápido, mais forte e sem recuar.',
    aparencia: {
      corpo: 'forte', tomPele: '#8d5524', cabelo: 'moicano', corCabelo: '#1a1a1a', corCamisa: '#6d4c2f',
      corCalca: '#1a1a1a', corSapato: '#1a1a1a', chapeu: 'nenhum', rosto: 'bravo',
    },
    poder: { nome: 'Ligação Sem Parar', tipo: 'projetil', forma: 'celular', cor: '#4ade80', tam: 0.9, raio: 0.8, dano: 22, multiHit: 3, intervaloHit: 0.2, vel: 13, alcance: 32, teleguiado: 2, anim: 'telefone', durAnim: 0.5, atraso: 0.13, recarga: 4 },
    ult: { nome: 'Rage Total', tipo: 'buff', ult: true, dur: 10, mDano: 1.35, mVel: 1.3, armadura: true, brilho: '#ff3b1f', anim: 'poder', durAnim: 0.9, cor: '#ff3b1f', onda: { raio: 6.5, dano: 80, empurrao: 20, elevar: 10, fx: 'rage', atraso: 0.3 }, recarga: 40 },
  },

  // ---------- Skins dos códigos do Codebreaker ----------
  // Os poderes são os de sempre (só tecla Q, sem ULT). O visual é o
  // modelo de verdade da turma; "aparencia" é a reserva.
  b3nny44: {
    nome: 'b3nny44', turma: 'benny',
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
    nome: 'Rainha do BAN', turma: 'stef',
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
    nome: 'Omni-Mark', turma: 'omni',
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
