// Todas as contas do documento, num lugar só. Aqui não entra nada de tela nem de 3D: dá para testar sozinho.

/** Janelas do botão, em milissegundos de distância da batida */
export const JANELA = { perfeito: 60, bom: 120 };

/** dano = base × (1 + 0,05 × Força) × arma × ritmo × nota × fraqueza */
export const BASE = { leve: 20, pesado: 45, pancada: 68 };
export const RITMO = { fora: 1, bom: 1.2, perfeito: 1.5 };
export const FRAQUEZA = 1.5;
export const ARMA = { niveis: 5, passo: .15 }; // 5 melhorias de 15%: de 1,0 até 1,75

/** Notas da luta. calor = de 0 a 100, quanto a luta está boa; cada nota acende uma camada da música */
export const NOTAS = [
	{ nome: 'FLOPOU', dano: 1, calor: 0 },
	{ nome: 'MORNO', dano: 1.05, calor: 16 },
	{ nome: 'HYPADO', dano: 1.1, calor: 38 },
	{ nome: 'VIRAL', dano: 1.2, calor: 62 },
	{ nome: 'LENDA', dano: 1.3, calor: 86 }
];

const lim = ( x, a, b ) => Math.min( b, Math.max( a, x ) );

// ───────────── status de 0 a 30, na ordem do documento

export const VIDA = 0, FORCA = 1, DEFESA = 2, VELOCIDADE = 3, RITMO_ = 4, HYPE = 5, TETO = 30;
export const vidaMax = s => 100 + 20 * s[ VIDA ];
export const forca = s => 1 + .05 * s[ FORCA ];
export const recebe = s => 1 - .02 * Math.min( TETO, s[ DEFESA ] );
export const corre = s => 1 + .02 * s[ VELOCIDADE ];
export const recarrega = s => 1 + .01 * s[ VELOCIDADE ];
export const janelaPerfeita = s => JANELA.perfeito + s[ RITMO_ ];
export const enche = s => 1 + .04 * s[ HYPE ];
export const arma = n => 1 + ARMA.passo * lim( n, 0, ARMA.niveis );

/** Diz se o botão veio no tempo. ms = distância até a batida mais perto (negativo = adiantado) */
export const julga = ( ms, status ) => { const d = Math.abs( ms ); return d <= janelaPerfeita( status ) ? 'perfeito' : d <= Math.max( JANELA.bom, janelaPerfeita( status ) ) ? 'bom' : 'fora'; };

/** Dano de um golpe do lado dos viewers, antes da defesa e dos efeitos de quem apanha */
export const danoGolpe = ( base, status, { arma: a = 0, ritmo = 'fora', nota = 0, fraco = false } = {} ) => base * forca( status ) * arma( a ) * ( RITMO[ ritmo ] ?? 1 ) * NOTAS[ nota ].dano * ( fraco ? FRAQUEZA : 1 );

// ───────────── haters, do nível 1 ao 100

export const vidaHater = n => 100 + 12 * ( n - 1 );
export const danoHater = n => 8 + .4 * n;
export const CHEFE = { vida: 30, prime: 45 }, VERIFICADO = { vida: 2, aCada: 3 };

// ───────────── efeitos da luta (o que cada um muda em quem está com ele)

export const EFEITOS = {
	raiva: { recebe: 1.5, ataque: 1.5 },          // ataca mais rápido e leva 50% a mais
	mogado: { causa: .7 },                        // causa 30% menos
	lento: { tempo: .5 },                         // anda e ataca na metade da velocidade
	travado: { tempo: 0 },                        // não se mexe
	medo: { costas: 2 },                          // foge e leva o dobro nas costas
	queimando: { porBatida: .02, batidas: 8 },    // perde 2% da vida por batida, por 8 batidas
	intoxicado: { porBatida: .01 },               // o jogador perde vida até se curar
	cancelado: { batidas: 16 },                   // um poder do jogador fica bloqueado
	invencivel: { recebe: 0 },
	blindado: { recebe: .2 },                     // leva 80% menos e não balança
	sem_defesa: { recebe: 1.2 },                  // escudo no chão
	arrastado: { tempo: 0 },                      // vai para onde puxam
	caido: {},                                    // no chão até acabar
	rapido: { corre: 1.35 },
	voando: {}
};

// ───────────── evolução: do nível 1 ao 50, 2 pontos por nível

export const NIVEL_MAX = 50, PONTOS_POR_NIVEL = 2, MISSOES = 30;
/** Experiência de cada subida: cresce devagar, para as primeiras missões já darem nível */
export const xpDoNivel = n => 60 + 12 * n;
/** Quem joga as 30 missões uma vez chega ao 50: a missão m paga o que falta até o nível dela */
export const nivelDepois = m => 1 + ( NIVEL_MAX - 1 ) * m / MISSOES;
export function xpTotal( nivel ) { let s = 0; const n = Math.floor( nivel ); for ( let i = 1; i < n; i ++ ) s += xpDoNivel( i ); return s + ( nivel - n ) * xpDoNivel( n ); }
export const xpDaMissao = m => Math.ceil( xpTotal( nivelDepois( m ) ) - xpTotal( nivelDepois( m - 1 ) ) );
export function nivelDoXp( xp ) { let n = 1; while ( n < NIVEL_MAX && xp >= xpDoNivel( n ) ) { xp -= xpDoNivel( n ); n ++; } return { nivel: n, resto: n === NIVEL_MAX ? 0 : xp, falta: n === NIVEL_MAX ? 0 : xpDoNivel( n ) }; }

/** tinta de cada um na luta: a do BENNET no cartaz é quase preta e some na rua, então aqui ela acende */
export const tintaDeLuta = ( id, tinta ) => id === 'bennet' ? [ '#ff3b1f', '#ff8f4a', '#b01205' ] : tinta;
