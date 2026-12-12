// ============================================================
// Inimigos das ilhas e chefes (fácil de editar).
// "ap" é a aparência (mesmos campos da customização).
// estilo: 'soco' (corpo a corpo), 'espada' (corpo a corpo com espada),
//         'tiro' (atira de longe) ou 'arremesso' (joga coisas).
// A força (vida, dano e recompensa) vem do nível da ilha
// (config/ilhas.js) e das fórmulas de config/progressao.js.
// ============================================================

export const INIMIGOS_TEMA = {
  perdizes: [
    { nome: 'Motoboy Apressado', estilo: 'soco', ap: { corCamisa: '#e74c3c', corCalca: '#2c3e50', chapeu: 'bone', corChapeu: '#e74c3c', cabelo: 'curto', corCabelo: '#1a1a1a', rosto: 'bravo', tomPele: '#c68642' } },
    { nome: 'Playboy da Ladeira', estilo: 'arremesso', projetil: { forma: 'bola', cor: '#f1c40f', tam: 0.35 }, ap: { corCamisa: '#f5f5f5', corCalca: '#d7b98a', chapeu: 'nenhum', cabelo: 'curto', corCabelo: '#e8c35a', rosto: 'serio', tomPele: '#ffdbb4', oculos: { tipo: 'escuro', cor: '#111' } } },
  ],
  corinthians: [
    { nome: 'Torcedor Fanático', estilo: 'soco', ap: { corCamisa: '#111111', estampa: { texto: '', costas: '10', cor: '#ffffff' }, corCalca: '#f5f5f5', chapeu: 'nenhum', cabelo: 'moicano', corCabelo: '#1a1a1a', rosto: 'bravo', tomPele: '#8d5524' } },
    { nome: 'Gandula Bravo', estilo: 'arremesso', projetil: { forma: 'bola', cor: '#ffffff', tam: 0.4 }, ap: { corCamisa: '#f5f5f5', corCalca: '#111111', chapeu: 'bone', corChapeu: '#111111', cabelo: 'curto', corCabelo: '#4a2c17', rosto: 'serio', tomPele: '#e0ac69' } },
  ],
  cabare: [
    { nome: 'Segurança do Cabaré', estilo: 'soco', ap: { corpo: 'forte', corCamisa: '#111111', mangaLonga: true, corCalca: '#111111', chapeu: 'nenhum', cabelo: 'careca', rosto: 'serio', tomPele: '#6b4226', oculos: { tipo: 'escuro', cor: '#111' } } },
    { nome: 'Dançarina Neon', estilo: 'arremesso', projetil: { forma: 'estrela', cor: '#ff4fd8', tam: 0.4 }, ap: { corpo: 'feminino', corCamisa: '#ff4fd8', corCalca: '#5b2a86', chapeu: 'nenhum', cabelo: 'longo', corCabelo: '#9b59b6', rosto: 'piscada', tomPele: '#f1c27d', cilios: true, batom: '#ff2d95' } },
  ],
  magma: [
    { nome: 'Cultista do Vulcão', estilo: 'arremesso', projetil: { forma: 'bola', cor: '#ff4a00', tam: 0.45 }, ap: { corCamisa: '#7a1010', mangaLonga: true, corCalca: '#3a0a0a', chapeu: 'nenhum', cabelo: 'careca', rosto: 'bravo', tomPele: '#c68642' } },
    { nome: 'Homem de Magma', estilo: 'soco', ap: { corpo: 'forte', corCamisa: '#2a1208', corCalca: '#1a0a05', chapeu: 'nenhum', cabelo: 'espetado', corCabelo: '#ff5a00', rosto: 'bravo', tomPele: '#4a2c17', chamas: true } },
  ],
  virtual: [
    { nome: 'Avatar Bugado', estilo: 'soco', ap: { corCamisa: '#00e5ff', corCalca: '#0a0a3a', chapeu: 'nenhum', cabelo: 'espetado', corCabelo: '#00ff88', rosto: 'surpreso', tomPele: '#9be7ff' } },
    { nome: 'Hacker Sombrio', estilo: 'tiro', projetil: { forma: 'cristal', cor: '#00ff66', tam: 0.35 }, ap: { corCamisa: '#1a1a1a', mangaLonga: true, corCalca: '#1a1a1a', chapeu: 'nenhum', cabelo: 'curto', corCabelo: '#1a1a1a', rosto: 'serio', tomPele: '#e0ac69', oculos: { tipo: 'escuro', cor: '#00ff66' } } },
  ],
  viltrumita: [
    { nome: 'Soldado Viltrumita', estilo: 'soco', ap: { corpo: 'forte', corCamisa: '#f5f5f5', mangaLonga: true, luvas: '#111111', corCalca: '#111111', corSapato: '#111111', capa: '#5a5a5a', chapeu: 'nenhum', cabelo: 'curto', corCabelo: '#1a1a1a', rosto: 'serio', tomPele: '#e0ac69' } },
    { nome: 'Guerreira do Império', estilo: 'espada', arma: 'katana', ap: { corpo: 'feminino', corCamisa: '#3a3a5a', mangaLonga: true, corCalca: '#1a1a2a', chapeu: 'nenhum', cabelo: 'coque', corCabelo: '#d9d9d9', rosto: 'bravo', tomPele: '#c68642' } },
  ],
  dokidoki: [
    { nome: 'Fã Apaixonado', estilo: 'soco', ap: { corCamisa: '#ff8fbd', estampa: { texto: '♥', cor: '#ffffff' }, corCalca: '#f5f5f5', chapeu: 'nenhum', cabelo: 'espetado', corCabelo: '#e84393', rosto: 'feliz', tomPele: '#ffdbb4' } },
    { nome: 'Idol Ciumenta', estilo: 'arremesso', projetil: { forma: 'coracao', cor: '#ff4f9a', tam: 0.45 }, ap: { corpo: 'feminino', corCamisa: '#ffffff', corCalca: '#ff8fbd', chapeu: 'nenhum', cabelo: 'longo', corCabelo: '#ff8fbd', rosto: 'bravo', tomPele: '#fde7d3', cilios: true, batom: '#e84393' } },
  ],
  princesas: [
    { nome: 'Guarda Real', estilo: 'espada', arma: 'sabre', ap: { corpo: 'forte', corCamisa: '#c0c0c8', mangaLonga: true, luvas: '#8a8a95', corCalca: '#5a5a66', corSapato: '#5a5a66', chapeu: 'tricornio', corChapeu: '#1e3a8a', cabelo: 'curto', corCabelo: '#7a4a21', rosto: 'serio', tomPele: '#f1c27d' } },
    { nome: 'Princesa Rebelde', estilo: 'arremesso', projetil: { forma: 'estrela', cor: '#ffd24a', tam: 0.4 }, ap: { corpo: 'feminino', corCamisa: '#ff9ad5', corCalca: '#ff9ad5', chapeu: 'nenhum', cabelo: 'longo', corCabelo: '#e8c35a', rosto: 'piscada', tomPele: '#fde7d3', cilios: true, batom: '#e84393' } },
  ],
};

// Piratas e marinheiros: aparecem nas ilhas e nos navios do mar.
export const PIRATA = { nome: 'Pirata', estilo: 'espada', arma: 'sabre', ap: { corCamisa: '#f5f5f5', estampa: { texto: '', costas: '☠', cor: '#111111' }, corCalca: '#6d4c2f', chapeu: 'bandana', corChapeu: '#c0392b', cabelo: 'longo', corCabelo: '#1a1a1a', rosto: 'bravo', tomPele: '#c68642', barba: 'cavanhaque' } };
export const MARINHEIRO = { nome: 'Marinheiro', estilo: 'tiro', arma: 'mosquete', projetil: { forma: 'bala', cor: '#ffd27a', tam: 0.2 }, ap: { corCamisa: '#f5f5f5', corCalca: '#1e3a8a', chapeu: 'bone', corChapeu: '#f5f5f5', cabelo: 'curto', corCabelo: '#4a2c17', rosto: 'serio', tomPele: '#f1c27d' } };

// Quantos inimigos por ilha
export const POR_ILHA = { tema: 6, piratas: 2 };

// ---------- Chefes ----------
// modelo: 'personagem' (usa "ap"), 'pato' ou 'cavalo'.
// ataques: lista de poderes (mesmos tipos das frutas). "dano" aqui é um
// multiplicador do dano do chefe. "perto" = só usa quando o jogador está
// a menos de X metros.
export const CHEFES = {
  Bennet: {
    id: 'bennet', modelo: 'personagem', escala: 1.35,
    ap: { corpo: 'normal', tomPele: '#6b4226', cabelo: 'cacheado', corCabelo: '#151515', corCamisa: '#151515', estampa: { texto: '44', cor: '#ffd24a', costas: '44' }, corCalca: '#3b4a6b', corSapato: '#f5f5f5', chapeu: 'nenhum', rosto: 'piscada', barba: 'cavanhaque', fone: { cor: '#f2f2f2', detalhe: '#c0392b' } },
    falas: ['Tá fácil demais!', 'Cadê o GOAT agora?', '44 na veia!', 'Vem, vem!'],
    ataques: [
      { nome: 'Rajada de Socos', tipo: 'soco', multi: 10, intervalo: 0.08, alcance: 3.6, largura: 2, dano: 0.45, anim: 'rajada', perto: 5, recarga: 4 },
      { nome: 'Investida', tipo: 'investida', dist: 14, vel: 30, dano: 1.1, empurrao: 12, recarga: 6 },
      { nome: 'Provocar', tipo: 'provocar', dur: 2.2, recarga: 9 },
    ] },
  Stef: {
    id: 'stef', modelo: 'personagem', escala: 1.3,
    ap: { corpo: 'feminino', tomPele: '#f1c27d', cabelo: 'mechas', corCabelo: '#5a2e1a', corCamisa: '#b03a8c', corCalca: '#1a1a1a', corSapato: '#f5f5f5', chapeu: 'nenhum', rosto: 'bravo', cilios: true, batom: '#b0304a' },
    falas: ['BANIDO!', 'Vai pro castigo!', 'Regras são regras.'],
    ataques: [
      { nome: 'BAN', tipo: 'projetil', forma: 'ban', cor: '#ff3b3b', dano: 0.6, vel: 24, teleguiado: 3, alcance: 45, efeito: { ban: 3 }, anim: 'lancar', recarga: 7 },
      { nome: 'Chicote de Cabelo', tipo: 'area', centro: 'eu', raio: 6.5, dano: 1.1, empurrao: 16, fx: 'onda', cor: '#b03a8c', perto: 7, recarga: 5 },
      { nome: 'Soco', tipo: 'soco', alcance: 3.4, largura: 2, dano: 1, perto: 4, recarga: 2 },
    ] },
  Neex: {
    id: 'neex', modelo: 'personagem', escala: 1.3,
    ap: { corpo: 'normal', tomPele: '#e0ac69', cabelo: 'cacheado', corCabelo: '#2b1a10', corCamisa: '#2980b9', corCalca: '#1a1a1a', corSapato: '#4a2c17', chapeu: 'nenhum', rosto: 'feliz', oculos: { tipo: 'grau', cor: '#1a1a1a' } },
    falas: ['O show não pode parar!', 'Luz, câmera, porrada!', 'Mais um aplauso!'],
    ataques: [
      { nome: 'Holofote', tipo: 'area', centro: 'alvo', raio: 4, dano: 1.6, atraso: 1.4, fx: 'holofote', cor: '#fff6a0', recarga: 5 },
      { nome: 'Chuva de Notas', tipo: 'chuva', centro: 'alvo', qtd: 9, raio: 6, dano: 0.7, explode: 2, forma: 'nota', cor: '#ff4fd8', recarga: 8 },
      { nome: 'Passinho Mortal', tipo: 'investida', dist: 12, vel: 26, dano: 1.2, empurrao: 16, fx: 'neon', cor: '#ff4fd8', recarga: 6 },
    ] },
  Souza: {
    id: 'souza', modelo: 'personagem', escala: 1.45,
    ap: { corpo: 'forte', tomPele: '#5a3a2a', cabelo: 'espetado', corCabelo: '#ff4a00', corCamisa: '#1a0a05', corCalca: '#2a1208', corSapato: '#1a0a05', chapeu: 'nenhum', rosto: 'bravo', chamas: true, barba: 'cavanhaque' },
    falas: ['Sente o calor!', 'Vai derreter!', 'O vulcão acordou!'],
    ataques: [
      { nome: 'Chuva de Lava', tipo: 'chuva', centro: 'alvo', qtd: 10, raio: 9, dano: 0.8, explode: 2.5, forma: 'lava', efeito: { queimar: [3, 6] }, cor: '#ff3d00', recarga: 7 },
      { nome: 'Poça Ardente', tipo: 'zona', centro: 'alvo', raio: 5, dur: 7, dps: 0.45, efeito: { queimar: [2, 6] }, fx: 'lava', cor: '#ff3d00', recarga: 9 },
      { nome: 'Punho de Magma', tipo: 'projetil', forma: 'punho', tam: 2, dano: 1.4, vel: 26, alcance: 45, explode: 3, cor: '#ff3d00', recarga: 4 },
    ] },
  'Rip Duck': {
    id: 'ripduck', modelo: 'pato', escala: 3.4,
    falas: ['QUÁ!', 'QUÁÁÁ!', 'Quá quá quá!'],
    ataques: [
      { nome: 'Bicada', tipo: 'investida', dist: 9, vel: 24, dano: 1.3, empurrao: 10, anim: 'bicada', recarga: 3.5 },
      { nome: 'Grasnado', tipo: 'area', centro: 'eu', raio: 13, dano: 0.6, empurrao: 32, fx: 'grasnado', cor: '#ffe14d', recarga: 7 },
      { nome: 'Glitch', tipo: 'teleporte', alcance: 30, paraAlvo: true, dano: 0.8, raio: 5, cor: '#00e5ff', recarga: 9 },
    ] },
  'Omni Mark': {
    id: 'omnimark', modelo: 'personagem', escala: 1.35, voa: true,
    ap: { corpo: 'forte', tomPele: '#e0ac69', cabelo: 'curto', corCabelo: '#151515', corCamisa: '#1d2b5a', mangaLonga: true, luvas: '#d4a017', corCalca: '#1d2b5a', corSapato: '#d4a017', estampa: { texto: 'M', cor: '#d4a017', emblema: true }, capa: '#8b1a1a', chapeu: 'nenhum', rosto: 'serio' },
    falas: ['Eu sou invencível!', 'Pensa que pode me vencer?', 'Isso nem doeu.'],
    ataques: [
      { nome: 'Mergulho Aéreo', tipo: 'investida', dist: 20, vel: 40, dano: 1.5, empurrao: 22, elevar: 6, fx: 'vento', recarga: 5 },
      { nome: 'Soco Fortíssimo', tipo: 'soco', alcance: 3.8, largura: 2.2, dano: 2.2, empurrao: 28, elevar: 6, perto: 5, recarga: 3.5 },
      { nome: 'Invencível', tipo: 'estado', estado: 'invencivel', dur: 5, cor: '#ffd24a', recarga: 16 },
    ] },
  Geraldo: {
    id: 'geraldo', modelo: 'personagem', escala: 1.5,
    ap: { corpo: 'gordo', tomPele: '#e0ac69', cabelo: 'curto', corCabelo: '#2b1a10', corCamisa: '#ff8fbd', estampa: { texto: '♥', cor: '#ffffff' }, corCalca: '#3b4a6b', corSapato: '#f5f5f5', chapeu: 'nenhum', rosto: 'feliz' },
    falas: ['Barrigada!', 'Senpai, olha pra mim!', 'Doki doki!'],
    ataques: [
      { nome: 'Barrigada', tipo: 'investida', dist: 12, vel: 26, dano: 1.4, empurrao: 40, elevar: 14, anim: 'barrigada', recarga: 5 },
      { nome: 'Pisão', tipo: 'area', centro: 'eu', raio: 8, dano: 0.9, elevar: 6, fx: 'onda', cor: '#ff8fbd', perto: 9, recarga: 6 },
      { nome: 'Chuva de Corações', tipo: 'chuva', centro: 'alvo', qtd: 8, raio: 6, dano: 0.6, explode: 2, forma: 'coracao', cor: '#ff4f9a', recarga: 8 },
    ] },
  Cavalo: {
    id: 'cavalo', modelo: 'cavalo', escala: 2.6,
    falas: ['IIIIRRRÍÍÍ!', 'Hrrrrr!', '*relincho*'],
    ataques: [
      { nome: 'Coice', tipo: 'area', centro: 'tras', raio: 5.5, dano: 1.7, empurrao: 28, atraso: 0.35, fx: 'onda', cor: '#c8a070', anim: 'coice', recarga: 4 },
      { nome: 'Investida', tipo: 'investida', dist: 22, vel: 34, dano: 1.4, empurrao: 22, recarga: 6 },
      { nome: 'Pisotear', tipo: 'area', centro: 'eu', raio: 7.5, dano: 1.1, elevar: 6, atraso: 0.5, fx: 'onda', cor: '#c8a070', anim: 'empinar', perto: 9, recarga: 7 },
    ] },
};
