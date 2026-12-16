// ============================================================
// Códigos do Codebreaker.
// Por segurança, guardamos só o HASH SHA-256 de cada código, nunca o
// texto: quem olhar o código-fonte não descobre os códigos.
// O hash é feito do código em minúsculas, sem espaços nas pontas e com
// espaços repetidos trocados por um só (ex.: "  Meu  Código NOVO " vira
// "meu código novo").
// Os nomes e ids dos prêmios também não devem repetir o texto do código.
//
// Para criar um código novo, gere o hash (veja o README) e acrescente
// uma linha. Tipos de prêmio:
//   skin      → id de uma skin de config/skins.js
//   acessorio → id de um acessório de config/skins.js
//   veiculo   → id de um veículo de config/skins.js
//   corpo     → id de um corpo bloqueado de config/personagem.js
//   berries   → "valor" em Berries
//   teleporte → libera o teleporte no mapa (tecla M)
// "conquista" é o id da conquista (config/conquistas.js).
// "repetivel": o código pode ser usado de novo quantas vezes quiser.
// ============================================================

export const CODIGOS = [
  { hash: 'ce52e234f03bc295e95f1b6ec2f30784b525698899c4636dacc144e2a946893a', premio: { tipo: 'skin', id: 'b3nny44' }, conquista: 'goat' },
  { hash: 'e6e3d5658c2a28076c78643e5cf57bcc19b73957d22f68d2686949d0cea2e47d', premio: { tipo: 'acessorio', id: 'pato' }, conquista: 'pato' },
  { hash: '78226897377066e0e761bf4cbc8f75598955bd137ca7c2f0a148254f5eb530e5', premio: { tipo: 'skin', id: 'rainha' }, conquista: 'banido' },
  { hash: 'caf59cf69f204f586bd734eca90b6f3bcbae741d66fea1c3403f1bd032da62d4', premio: { tipo: 'veiculo', id: 'cavalo' }, conquista: 'estrada' },
  { hash: '8afccb3aef1bc92af86901b982f698ac87668805d010523b97ca2f90c54d6d25', premio: { tipo: 'skin', id: 'omnimark' }, conquista: 'invencivel' },
  { hash: '82cd9aea217b16e597838c57bb2d6347e852ba207a90d96314fe97f61d57f637', premio: { tipo: 'skin', id: 'primeiro' }, conquista: 'primeiro' },
  { hash: '19b0d41ab6c32a071652c04ff652024a72a344bf3ee1f64fe929712bc17e9730', premio: { tipo: 'skin', id: 'chamas' }, conquista: 'fogo' },
  { hash: '41aa6cc66f0bb1bbc901f80e66978e9c320c3af717dd55e04cf9e1e7c33ada5a', premio: { tipo: 'acessorio', id: 'mochila' }, conquista: 'aquiainda' },
  { hash: 'e236e3e270eaeab2476e16a7afb746dcb819ceaa9aa4a445c6c39fd6e9649ecd', premio: { tipo: 'corpo', id: 'gordo' }, conquista: 'barrigada' },
  { hash: '8d2ac8b58ead9744d77286de9b0bcb7a894f238c3149fc9f3b1e3caff36330fe', premio: { tipo: 'berries', valor: 1000000 }, repetivel: true },
  { hash: 'e99f7ff1ebb40a91320378dcc36e550a66f22ed468fe7fcacc0604938460488f', premio: { tipo: 'teleporte' }, conquista: 'teleporte' },
];

// Mesmo jeito de normalizar usado para gerar os hashes acima.
export const normalizarCodigo = (txt) => txt.trim().toLowerCase().replace(/\s+/g, ' ');
