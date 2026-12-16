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
// Cada chefe é um personagem da turma do Super Treta BR, com o modelo 3D de
// verdade (assets/turma/turma.json) e os mesmos golpes do jogo de luta.
//   turma: id do modelo da turma. "ap" (ou modelo 'pato'/'cavalo') é o
//          visual de reserva, usado só se os modelos não carregarem.
//   ataques: poderes (mesmos tipos das frutas, mais os da turma: buff, lag,
//          pausa, queda e contra). "dano" aqui é um multiplicador do dano
//          do chefe (60 de dano no Super Treta ≈ 1.0).
//   perto: só usa quando o jogador está a menos de X metros.
//   ult: é a ULT (o nome aparece grande na tela; só com até 75% da vida).
//   soEmBuff / semBuff: só durante (ou só fora) do Modo Bennet / Rage Total.
export const CHEFES = {
  'B3NNY 44': {
    id: 'bennet', turma: 'benny', escala: 1.3,
    ap: { corpo: 'normal', tomPele: '#6b4226', cabelo: 'cacheado', corCabelo: '#151515', corCamisa: '#151515', estampa: { texto: '44', cor: '#ffd24a', costas: '44' }, corCalca: '#3b4a6b', corSapato: '#f5f5f5', chapeu: 'nenhum', rosto: 'piscada', barba: 'cavanhaque', fone: { cor: '#f2f2f2', detalhe: '#c0392b' } },
    falas: ['Tá fácil demais!', 'Cadê o GOAT agora?', '44 na veia!', 'Vem, vem!'],
    ataques: [
      // 4 golpes andando para a frente; o último derruba
      { nome: 'Rajada 44', tipo: 'soco', multi: 4, intervalo: 0.11, atrasoGolpe: 0.1, alcance: 3.4, largura: 2, dano: 0.37, avanco: 3.5, anim: 'rajada', ultimo: { dano: 0.67, empurrao: 16, elevar: 8 }, cor: '#ffd21f', perto: 6, recarga: 4.5, semBuff: true },
      // no Modo Bennet o especial vira um gancho de baixo para cima
      { nome: 'Gancho do Bennet', tipo: 'soco', anim: 'gancho', durAnim: 0.6, atrasoGolpe: 0.25, alcance: 3.6, largura: 2.4, dano: 1.5, empurrao: 12, elevar: 16, cor: '#ffd21f', textoAcerto: 'GANCHO!', perto: 5, recarga: 3.5, soEmBuff: true },
      // ULT: onda de choque e vira o BENNET por 12 s (mais dano, armadura, um pouco mais lento)
      { nome: 'Modo Bennet', tipo: 'buff', ult: true, dur: 12, mDano: 1.5, mVel: 0.9, armadura: true, modelo: true, anim: 'flex', durAnim: 1, cor: '#ffd21f', onda: { raio: 6.5, dano: 1.0, empurrao: 18, elevar: 9, fx: 'bennet', atraso: 0.3 }, recarga: 30 },
      { nome: 'Provocar', tipo: 'provocar', dur: 2.2, recarga: 10, semBuff: true },
    ] },
  Stef: {
    id: 'stef', turma: 'stef', escala: 1.3,
    ap: { corpo: 'feminino', tomPele: '#f1c27d', cabelo: 'mechas', corCabelo: '#5a2e1a', corCamisa: '#b03a8c', corCalca: '#1a1a1a', corSapato: '#f5f5f5', chapeu: 'nenhum', rosto: 'bravo', cilios: true, batom: '#b0304a' },
    falas: ['BANIDO!', 'Vai pro castigo!', 'Regras são regras.', 'Quem manda no servidor sou eu.'],
    ataques: [
      // tira os poderes por 5 s
      { nome: 'Mutar', tipo: 'projetil', forma: 'mudo', cor: '#ff5a5a', tam: 0.9, dano: 0.42, vel: 24, alcance: 40, teleguiado: 2, efeito: { mudo: 5 }, anim: 'snap', atraso: 0.13, recarga: 8 },
      // dois chutes girando, andando para a frente; o segundo derruba
      { nome: 'Meia-Lua', tipo: 'soco', multi: 2, intervalo: 0.2, atrasoGolpe: 0.14, emVolta: true, alcance: 3.4, dano: 0.75, avanco: 2.5, anim: 'meialua', giro: 1, durAnim: 0.55, ultimo: { dano: 0.92, empurrao: 16, elevar: 9 }, fxGolpe: 'meialua', cor: '#e5e7eb', perto: 5, recarga: 4 },
      // ULT: a marca segue o alvo e o martelo do ban cai do céu
      { nome: 'Banir', tipo: 'area', ult: true, centro: 'alvo', seguir: true, travar: 0.45, raio: 3.2, atraso: 1.5, dano: 2.6, efeito: { ban: 3 }, fx: 'martelo', anim: 'apontar', durAnim: 1.5, cor: '#ff3b3b', alcance: 45, recarga: 28 },
    ] },
  Neex: {
    id: 'neex', turma: 'neex', escala: 1.3,
    ap: { corpo: 'normal', tomPele: '#e0ac69', cabelo: 'cacheado', corCabelo: '#2b1a10', corCamisa: '#7c3aed', corCalca: '#1a1a1a', corSapato: '#4a2c17', chapeu: 'nenhum', rosto: 'feliz' },
    falas: ['Tá lagado?', 'Olha atrás de você...', 'Hehehe!', 'Minha internet é melhor.'],
    ataques: [
      // some, aparece nas costas e chuta
      { nome: 'Lag', tipo: 'lag', dano: 1.2, empurrao: 14, elevar: 7, alcance: 30, cor: '#39ff88', recarga: 4.5 },
      { nome: 'Pacote Perdido', tipo: 'projetil', forma: 'pacote', cor: '#39ff88', tam: 0.8, dano: 0.58, vel: 30, alcance: 40, teleguiado: 1.5, anim: 'arremesso', atraso: 0.13, recarga: 5 },
      // ULT: o pacote acerta, ele aparece dos dois lados batendo e o alvo fica com lag
      { nome: 'Ping 999', tipo: 'projetil', ult: true, forma: 'pacote', cor: '#39ff88', tam: 1, dano: 0.67, danoCombo: 0.5, lag: 4, aoAcertar: 'glitch', vel: 34, alcance: 45, teleguiado: 2.5, anim: 'snap', atraso: 0.13, recarga: 25 },
    ] },
  Souza: {
    id: 'souza', turma: 'souza', escala: 1.3,
    ap: { corpo: 'forte', tomPele: '#c68642', cabelo: 'curto', corCabelo: '#1a1a1a', corCamisa: '#1a1a1a', corCalca: '#2a2a2a', corSapato: '#1a1a1a', chapeu: 'nenhum', rosto: 'bravo', barba: 'cavanhaque' },
    falas: ['SAI DA FRENTE!', 'Tá olhando o quê?', 'Bora treinar!', 'MONSTRO!'],
    ataques: [
      // o palavrão sai voando e machuca
      { nome: 'Xingamento', tipo: 'projetil', forma: 'balao', cor: '#ff5a3a', tam: 1, raio: 0.8, dano: 1.0, vel: 20, alcance: 40, empurrao: 8, textoAcerto: 'XINGADO!', corTexto: '#ff8a3a', anim: 'soco', atraso: 0.13, recarga: 3.5 },
      // aguenta pancada sem recuar e solta uma onda de choque
      { nome: 'Pose Monstra', tipo: 'area', centro: 'eu', raio: 5, atraso: 0.3, armadura: 0.75, dano: 1.0, empurrao: 18, elevar: 10, fx: 'monstro', anim: 'flex', durAnim: 0.75, grito: 'MONSTRO!', cor: '#ff8a3a', perto: 6, recarga: 6 },
      // ULT: 7 xingamentos seguidos e um gigante no fim
      { nome: 'Xingamento Supremo', tipo: 'projetil', ult: true, seq: true, qtd: 7, intervalo: 0.067, atraso: 0.17, forma: 'balao', cor: '#ff5a3a', tam: 1, raio: 0.8, dano: 0.47, vel: 26, alcance: 40, espalhar: 0.3, final: { forma: 'balaoG', raio: 1.6, dano: 2.3, vel: 22, empurrao: 24, elevar: 12, atraso: 0.2 }, anim: 'provocar', durAnim: 0.3, recarga: 26 },
    ] },
  'Rip Duck': {
    id: 'ripduck', turma: 'duck', escala: 1.45, modelo: 'pato', escalaReserva: 3.4,
    falas: ['QUÁ!', 'Clipado!', 'Vai pro vídeo!', 'QUÁÁÁ!'],
    ataques: [
      // a cada 3 clipes que acertam, a roda gira e ele fica maior e mais forte
      { nome: 'Clipar', tipo: 'projetil', forma: 'claquete', cor: '#ff2a2a', tam: 1, dano: 0.9, vel: 24, alcance: 40, teleguiado: 1.5, textoAcerto: 'CLIPADO!', corTexto: '#ff4a4a', aoAcertar: 'clipe', anim: 'arremesso', atraso: 0.13, recarga: 3.5 },
      { nome: 'Bicada', tipo: 'investida', dist: 8, vel: 22, dano: 1.2, empurrao: 14, elevar: 7, anim: 'bicada', cor: '#ffe14d', perto: 10, recarga: 4 },
      // ULT: pausa o vídeo e só ele se mexe
      { nome: 'Pausar o Vídeo', tipo: 'pausa', ult: true, dur: 3, raio: 40, anim: 'apontar', durAnim: 0.7, cor: '#ffffff', recarga: 30 },
    ] },
  'Omni Mark': {
    id: 'omnimark', turma: 'omni', escala: 1.3, voa: true,
    ap: { corpo: 'forte', tomPele: '#e0ac69', cabelo: 'curto', corCabelo: '#151515', corCamisa: '#1d2b5a', mangaLonga: true, luvas: '#d4a017', corCalca: '#1d2b5a', corSapato: '#d4a017', estampa: { texto: 'M', cor: '#d4a017', emblema: true }, capa: '#8b1a1a', chapeu: 'nenhum', rosto: 'serio' },
    falas: ['Pensa que pode me vencer?', 'Isso nem doeu.', 'Força viltrumita!', 'Eu vou te ensinar.'],
    ataques: [
      { nome: 'Investida Voadora', tipo: 'investida', dist: 16, vel: 32, dano: 1.5, empurrao: 20, elevar: 9, anim: 'voosoco', fx: 'vento', cor: '#ffd21f', recarga: 4.5 },
      { nome: 'Decolagem', tipo: 'soco', anim: 'gancho', durAnim: 0.6, atrasoGolpe: 0.2, alcance: 3.4, largura: 2.4, dano: 1.25, empurrao: 8, elevar: 15, subir: 11, cor: '#ffd21f', perto: 4.5, recarga: 4.5 },
      // ULT: voa, agarra, sobe até o céu e crava no chão
      { nome: 'Queda Viltrumita', tipo: 'queda', ult: true, dano: 2.8, dist: 18, vel: 30, altura: 13, cor: '#ffd21f', recarga: 28 },
    ] },
  Geraldo: {
    id: 'geraldo', turma: 'geraldo', escala: 1.3,
    ap: { corpo: 'gordo', tomPele: '#e0ac69', cabelo: 'curto', corCabelo: '#2b1a10', corCamisa: '#ff8fbd', estampa: { texto: '♥', cor: '#ffffff' }, corCalca: '#3b4a6b', corSapato: '#f5f5f5', chapeu: 'nenhum', rosto: 'feliz' },
    falas: ['Você foi moggado.', 'Olha pra mim e chora.', 'Pequenininho!', 'Senpai, olha pra mim!'],
    ataques: [
      // o olhar trava o alvo por um instante
      { nome: 'Olhar de Mog', tipo: 'projetil', forma: 'mog', cor: '#ffd65a', tam: 1, raio: 0.9, dano: 0.5, vel: 19, alcance: 16, efeito: { paralisar: 0.8 }, textoAcerto: 'MOGADO!', corTexto: '#ffd65a', anim: 'mog', durAnim: 0.6, atraso: 0.15, perto: 16, recarga: 5 },
      { nome: 'Chinelada', tipo: 'projetil', forma: 'chinelo', cor: '#2563eb', tam: 1, dano: 1.4, vel: 22, alcance: 40, empurrao: 10, elevar: 5, anim: 'arremesso', atraso: 0.17, recarga: 4 },
      // ULT: quem estiver perto fica pequenininho e fraco por 8 s
      { nome: 'Mog Supremo', tipo: 'area', ult: true, centro: 'eu', raio: 9, atraso: 0.25, dano: 1.2, efeito: { mini: 8 }, fx: 'mog', anim: 'mog', durAnim: 1.2, cor: '#ffd65a', recarga: 28 },
    ] },
  Cavalo: {
    id: 'cavalo', turma: 'cavalo', escala: 1.3, modelo: 'cavalo', escalaReserva: 2.6,
    falas: ['IIIIRRRÍÍÍ!', 'Atende o telefone!', 'Caiu no rage bait!', 'RAGE!'],
    ataques: [
      // o celular vai devagar e acerta até 3 vezes
      { nome: 'Ligação Sem Parar', tipo: 'projetil', forma: 'celular', cor: '#4ade80', tam: 0.9, raio: 0.8, dano: 0.37, multiHit: 3, intervaloHit: 0.2, vel: 13, alcance: 32, teleguiado: 1.2, anim: 'telefone', durAnim: 0.5, atraso: 0.13, recarga: 4 },
      // provoca: quem bater nele nessa hora leva um coice
      { nome: 'Rage Bait', tipo: 'contra', janela: 0.6, danoContra: 1.6, perto: 6, recarga: 6 },
      // ULT: onda de choque e 10 s de rage (mais rápido, mais forte e sem recuar)
      { nome: 'Rage Total', tipo: 'buff', ult: true, dur: 10, mDano: 1.35, mVel: 1.3, armadura: true, brilho: '#ff3b1f', anim: 'poder', durAnim: 0.9, cor: '#ff3b1f', onda: { raio: 6.5, dano: 1.3, empurrao: 20, elevar: 10, fx: 'rage', atraso: 0.3 }, recarga: 30 },
    ] },
};
