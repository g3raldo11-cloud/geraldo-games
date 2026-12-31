// Fichas dos inimigos: os 10 tipos de hater, os 6 chefes, a cor do brilho e os nicks inventados na hora.
const R = Math.random;

/** Cor do brilho: muda a cada 10 níveis, do cinza ao vermelho */
export const BRILHO = [ [ .62, .68, .78 ], [ .20, .55, 1.15 ], [ .06, .90, 1.0 ], [ .10, 1.0, .42 ], [ .62, 1.0, .08 ], [ 1.10, .84, .05 ], [ 1.20, .52, .03 ], [ 1.25, .27, .02 ], [ 1.30, .11, .06 ], [ 1.40, .02, .03 ], [ 1.55, .0, .0 ] ];
export const corDoNivel = n => BRILHO[ Math.min( 10, Math.max( 0, Math.floor( n / 10 ) ) ) ];
const hex = c => '#' + c.map( x => Math.round( 255 * Math.pow( Math.min( 1, x ), 1 / 2.2 ) ).toString( 16 ).padStart( 2, '0' ) ).join( '' );

/** corpos: qual desenho usa. fica: distância que gosta de ficar. golpes: movimentos que ele sabe */
export const TIPOS = [
	{ id: 'anonimo', nome: 'Hater Anônimo', de: 1, ate: 9, corpos: [ 'anonimo', 'anonima' ], golpes: [ 'direto', 'jab', 'gancho', 'tapa' ], fica: 2.6, luta: 'Anda em bando e dá soco fraco', vence: 'Qualquer golpe' },
	{ id: 'teclado', nome: 'Hater de Teclado', de: 10, ate: 19, corpos: [ 'teclado' ], golpes: [ 'arremessa' ], fica: 7, longe: true, luta: 'Fica longe e atira teclas e textões', vence: 'Defender na batida devolve o texto' },
	{ id: 'fake', nome: 'Hater Fake', de: 20, ate: 29, corpos: [ 'fake' ], golpes: [ 'gancho', 'chute', 'direto' ], fica: 2.8, copias: 2, luta: 'Cria 2 cópias de si mesmo', vence: 'Só o verdadeiro tem sombra' },
	{ id: 'invejoso', nome: 'Hater Invejoso', de: 30, ate: 39, corpos: [ 'invejoso' ], golpes: [ 'tapa', 'gancho' ], fica: 3.6, luta: 'Copia o último poder que você usou', vence: 'Terminar o combo antes da cópia' },
	{ id: 'caloteiro', nome: 'Hater Caloteiro', de: 40, ate: 49, corpos: [ 'caloteiro' ], golpes: [ 'tapa' ], fica: 4.2, rapido: 1.3, luta: 'Rouba HYPE e foge correndo', vence: 'Alcançar com esquivas no tempo' },
	{ id: 'troll', nome: 'Hater Troll', de: 50, ate: 59, corpos: [ 'troll' ], golpes: [ 'tapa', 'chute' ], fica: 5.5, luta: 'Espalha armadilhas e ri quando você cai', vence: 'Dano em área revela tudo' },
	{ id: 'toxico', nome: 'Hater Tóxico', de: 60, ate: 69, corpos: [ 'toxico' ], golpes: [ 'tapa', 'direto' ], fica: 2.1, luta: 'Solta uma nuvem que tira vida', vence: 'Bater de longe ou de dentro do feixe de luz' },
	{ id: 'hacker', nome: 'Hater Hacker', de: 70, ate: 79, corpos: [ 'hacker' ], golpes: [ 'direto', 'gancho', 'chute' ], fica: 5, luta: 'Se teleporta e embaralha o HUD', vence: 'Atordoar no meio do teleporte' },
	{ id: 'cancelador', nome: 'Hater Cancelador', de: 80, ate: 89, corpos: [ 'cancelador' ], golpes: [ 'tapa', 'pesado' ], fica: 3, luta: 'Usa escudo e bloqueia um poder seu', vence: 'Golpe pesado ou parceiro quebra o escudo' },
	{ id: 'supremo', nome: 'Hater Supremo', de: 90, ate: 99, corpos: [ 'supremo' ], golpes: [ 'direto', 'gancho', 'chute', 'moinho', 'pesado' ], fica: 2.8, folego: 4, luta: 'Mistura três estilos de luta', vence: 'Fora do tempo, ele leva só 20% do dano' }
].map( ( t, i ) => ( { ...t, cor: hex( BRILHO[ i ] ) } ) );
export const TIPO = Object.fromEntries( TIPOS.map( t => [ t.id, t ] ) );
export const tipoDoNivel = n => TIPOS[ Math.min( 9, Math.max( 0, Math.floor( n / 10 ) ) ) ];

/** Os chefes, na ordem das missões */
export const CHEFES = {
	print: { nome: 'Sr. Print', missao: 5, nivel: 15, titulo: 'TIRA PRINT DE TUDO', dica: 'Varie os golpes: ele devolve o que você repete' },
	flood: { nome: 'DJ Flood', missao: 10, nivel: 33, titulo: 'DONO DO PAREDÃO', dica: 'Derrube o paredão de som enquanto o BPM muda' },
	multiconta: { nome: 'Multiconta', missao: 15, nivel: 49, titulo: '100 CONTAS, 1 HATER', dica: 'Bata até separar as contas e ache a principal' },
	bennet: { nome: 'BENNET', missao: 20, nivel: 66, titulo: 'O QUE FICOU PARA TRÁS', dica: 'Aguente os cinco golpes dele até o pôr do sol' },
	geral: { nome: 'Cancelador-Geral', missao: 25, nivel: 84, titulo: 'CARIMBA E CANCELA', dica: 'A cada fase, um poder seu fica cancelado' },
	prime: { nome: 'BENNET PRIME', missao: 30, nivel: 100, titulo: 'NASCIDO DO HATE', dica: 'Quatro fases: o espelho, o chat, o apagão e o PRIME' }
};
for ( const [ id, c ] of Object.entries( CHEFES ) ) { c.id = id; c.cor = hex( corDoNivel( c.nivel ) ); }

const NA = [ 'xX_Odio_Xx', 'CriticoDeSofa', 'EuFariaMelhor', 'NotaZero', 'SoVimReclamar', 'Discordo', 'TecladoQuente', 'ZeDasDores', 'FlopouHein', 'ComentaTudo', 'ReiDoRage', 'Bufando', 'NinguemPediu', 'OpiniaoForte', 'CtrlC_CtrlV', 'SemFotoSemNome', 'AzedoOficial', 'VaiDarRuim', 'JaFoiMelhor', 'Resmungao', 'DislikePremium', 'LeiOTitulo', 'ContaNova', 'PrintDoPrint', 'RespondeAi', 'BloqueadoDeNovo', 'Ranzinza', 'Limao_Azedo', 'ChatoDePlantao', 'SabeTudo', 'AchoPouco', 'PerfilFalso', 'VoltaPraCasa', 'CadeAEducacao', 'DonoDaRazao', 'MimimiPro' ];
let ordem = R() * NA.length | 0;
/** Um nick novo, sem repetir os últimos */
export const nick = () => { ordem = ( ordem + 5 ) % NA.length; const n = NA[ ordem ]; return n[ 0 ] === 'x' ? n : n + ( R() < .75 ? ( R() * 89 + 10 | 0 ) : '_br' ); };
