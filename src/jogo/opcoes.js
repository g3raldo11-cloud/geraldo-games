// As opções e o que cada uma muda no jogo. Vale na hora e fica guardado no navegador.
import { progresso } from './progresso.js';
import { CELULAR } from '../elenco/aparelho.js';

/** [ chave, nome, explicação, tipo ]: de 0 a 1 é barra, sim/não é chave, lista é escolha */
export const LISTA = [
	[ 'Som', [ [ 'musica', 'Música', '', 'barra', 0, 1, .05 ], [ 'efeitos', 'Efeitos', '', 'barra', 0, 1, .05 ], [ 'legenda', 'Legendas', 'Escreve o que cada um fala', 'chave' ] ] ],
	[ 'Imagem', [ [ 'qualidade', 'Nitidez', 'Automática baixa sozinha quando o aparelho sofre', 'escolha', [ [ 'auto', 'Automática' ], [ 'alta', 'Alta' ], [ 'media', 'Média' ], [ 'baixa', 'Baixa' ] ] ], [ 'tremor', 'Tremor da câmera', '', 'barra', 0, 1, .1 ], [ 'borrao', 'Desfoque de velocidade', '', 'barra', 0, 1, .1 ] ] ],
	[ 'Controles', [ [ 'sens', 'Velocidade da câmera', '', 'barra', .3, 2.5, .1 ], [ 'vibra', 'Vibração', 'No celular e no controle', 'chave' ] ] ],
	[ 'Acessibilidade', [ [ 'umBotao', 'Modo de um botão', 'O golpe leve também defende quando vem ataque', 'chave' ], [ 'metronomo', 'Metrônomo visual', 'A borda da tela pisca em cada batida', 'chave' ], [ 'daltonico', 'Cores para daltônicos', 'O aviso de ataque fica azul', 'chave' ] ] ],
	[ 'Streamer', [ [ 'streamer', 'Canto livre para a webcam', 'Tira o chat do jogo: use o da sua live', 'chave' ] ] ]
];

export function aplica( J ) {

	const o = progresso.d.opcoes, M = J.mundo, E = J.entrada, N = J.nitidez, C = document.documentElement.classList; J.musica.poeVolume( o.musica, o.efeitos ); M.borrao = o.borrao; M.tremor = o.tremor; E.sens = o.sens * ( CELULAR ? 1.15 : 1 ); E.umBotao = o.umBotao; E.semVibra = ! o.vibra; J.eu.calibra = o.calibra; J.hud.semLegenda = ! o.legenda;
	C.toggle( 'metronomo', o.metronomo ); C.toggle( 'streamer', o.streamer ); M.corAviso = o.daltonico ? [ .10, .55, 1.7 ] : null; N?.trava( { auto: null, alta: 0, media: Math.floor( N.niveis.length / 2 ), baixa: N.niveis.length - 1 }[ o.qualidade ] ?? null );

}
export function muda( J, chave, valor ) { progresso.d.opcoes[ chave ] = valor; progresso.salva(); aplica( J ); }

/** Mede o atraso do som e da tela: a pessoa aperta 8 vezes com o tique. Devolve função que cancela */
export function calibra( J, { conta, pronto } ) {

	const M = J.musica, L = [], ouve0 = J.entrada.ouve, parada = M.pausada; let vivo = true, ult = null; if ( parada !== undefined ) M.acorda(); const fim = () => { if ( ! vivo ) return; vivo = false; J.entrada.ouve = ouve0; if ( parada !== undefined ) { M.dorme(); M.pausada = parada; } }; // a luta volta na mesma batida em que parou
	const laco = () => { if ( ! vivo ) return; const b = Math.floor( M.batida() ); if ( b !== ult ) { ult = b; J.mundo.sons.toca( 'tique', { bat: b + 1, volume: 1.4, tom: ( b + 1 ) % 4 ? 0 : 4 } ); conta( L.length, b ); } requestAnimationFrame( laco ); }; laco();
	J.entrada.ouve = ( a, ms ) => { if ( a === 'pausa' ) { fim(); pronto( null ); return true; } const b = M.batida( ms ); L.push( ( b - Math.round( b ) ) * 60000 / M.bpm ); conta( L.length, null ); if ( L.length >= 10 ) { const s = L.slice( 2 ).sort( ( x, y ) => x - y ), m = Math.round( ( s[ 3 ] + s[ 4 ] ) / 2 ), solto = s[ 6 ] - s[ 1 ] > 170; fim(); if ( ! solto ) muda( J, 'calibra', Math.max( - 120, Math.min( 220, m ) ) ); pronto( solto ? NaN : m ); } return true; }; return () => { fim(); };

}
