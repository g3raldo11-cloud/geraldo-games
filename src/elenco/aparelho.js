// Que aparelho é este, quanto ele aguenta e quais gráficos a pessoa escolheu. Todas as partes do jogo perguntam aqui.
// Para testar no computador: ?celular (ou ?celular=fraco) e ?graficos=batata, baixo, medio, alto ou ultra no endereço.
const q = new URLSearchParams( location.search ), n = navigator, forca = q.get( 'celular' );

/** celular ou tablet: o dedo é o comando principal */
export const CELULAR = ! q.has( 'pc' ) && ( forca !== null || !! n.userAgentData?.mobile || /Android|iPhone|iPad|iPod/i.test( n.userAgent ) || ( /Mac/.test( n.platform ) && n.maxTouchPoints > 1 ) || matchMedia( '(pointer: coarse)' ).matches );
const fraco = forca === 'fraco' || ( CELULAR && ( ( n.deviceMemory ?? 8 ) <= 4 || ( /Android/i.test( n.userAgent ) && ( n.hardwareConcurrency ?? 8 ) <= 6 ) ) );

/** Os cinco gráficos, do mais leve ao mais bonito. Nenhum desliga uma técnica: só encolhe distância, reflexo, partículas e sombra.
 *  capricho: partículas, fitas e cacos · lado: maior textura, em pontos · pontos: nitidez da tela no celular e no computador · longe e chao: até onde a rua aparece caprichada, em metros
 *  sombra: lado do mapa de sombra · tapas: maciez da borda dela · espelho, brilho e pelo: parte do tamanho cheio · teto: haters de pé ao mesmo tempo */
const LEVES = {
	batata: { capricho: .2, lado: 512, pontos: [ .6, .6 ], longe: 30, chao: 24, sombra: 512, tapas: 3, espelho: .14, brilho: .2, pelo: .4, teto: 4 },
	baixo: { capricho: .3, lado: 512, pontos: [ 1, .8 ], longe: 38, chao: 30, sombra: 768, tapas: 5, espelho: .22, brilho: .25, pelo: .55, teto: 5 },
	medio: { capricho: .5, lado: 1024, pontos: [ 1.35, 1 ], longe: 56, chao: 46, sombra: 1024, tapas: 5, espelho: .22, brilho: .25, pelo: .55, teto: 7 },
	alto: { capricho: .55, lado: 1024, pontos: [ 1.7, 1.25 ], longe: 80, chao: 70, sombra: 1536, tapas: 7, espelho: .3, brilho: .35, pelo: .75, teto: 9 },
	ultra: { capricho: .59, lado: 2048, pontos: [ 2.2, 1.5 ], longe: 120, chao: 110, sombra: 2048, tapas: 9, espelho: .4, brilho: .5, pelo: 1, teto: 12 }
};
/** no computador, ALTO e ULTRA usam corpos, ruas e texturas de tamanho cheio, que não cabem na memória de um celular */
const CHEIOS = {
	alto: { ...LEVES.alto, capricho: .8, lado: 2048, longe: 230, chao: 260, tapas: 9, espelho: .35, pelo: .8, teto: 14 },
	ultra: { ...LEVES.ultra, capricho: 1, lado: 4096, longe: 230, chao: 260, espelho: .5, teto: 20 }
};
const ficha = g => ! CELULAR && CHEIOS[ g ] || LEVES[ g ], GUARDA = 'hate-rush-graficos', guardado = () => { try { return localStorage.getItem( GUARDA ); } catch { return null; } };
/** a ficha que corresponde a um capricho de 0 a 1 */
export const fichaDe = c => [ ...Object.values( LEVES ), ...Object.values( CHEIOS ) ].findLast( f => f.capricho <= c + .001 ) ?? LEVES.batata;

export const NIVEIS = Object.keys( LEVES );
/** o que combina com este aparelho, para quem ainda não escolheu */
export const INDICADO = CELULAR ? fraco ? 'baixo' : 'medio' : ( n.hardwareConcurrency ?? 8 ) < 8 || ( n.deviceMemory ?? 8 ) < 8 ? 'alto' : 'ultra';
/** os gráficos desta página: os do endereço, os guardados neste aparelho ou os indicados */
export const GRAFICOS = [ q.get( 'graficos' ), guardado(), INDICADO ].find( g => NIVEIS.includes( g ) );
export const guardaGraficos = g => { try { localStorage.setItem( GUARDA, g ); } catch { /* página sem lugar para guardar: a escolha segue no endereço */ } };

export const GRAF = ficha( GRAFICOS ), CAPRICHO = GRAF.capricho, LADO = GRAF.lado;
/** arquivos leves: corpos, ruas e texturas pequenas. Sempre no celular; no computador, até o MÉDIO */
export const LEVE = CAPRICHO < .6;
/** nitidez máxima da tela: quantos pontos desenhados por ponto da página */
export const nitidezDe = g => Math.min( devicePixelRatio, ficha( g ).pontos[ CELULAR ? 0 : 1 ] ), NITIDEZ = nitidezDe( GRAFICOS );

/** encolhe uma imagem já baixada. Devolve a mesma quando ela já cabe */
export async function encolheImagem( img, lado = LADO ) {

	const w = img?.width ?? 0, h = img?.height ?? 0, k = lado / Math.max( w, h ); if ( ! w || k >= 1 || img.data ) return img; const W = Math.max( 1, Math.round( w * k ) ), H = Math.max( 1, Math.round( h * k ) );
	try { const b = await createImageBitmap( img, { resizeWidth: W, resizeHeight: H, resizeQuality: 'medium', premultiplyAlpha: 'none', colorSpaceConversion: 'none' } ); if ( b.width === W ) { img.close?.(); return b; } b.close?.(); } catch { /* navegador sem esse recurso: vai pelo desenho */ }
	const c = document.createElement( 'canvas' ); c.width = W; c.height = H; c.getContext( '2d' ).drawImage( img, 0, 0, W, H ); img.close?.(); return c;

}

/** o mesmo, na hora e sem esperar, para imagem que acabou de chegar pelo TextureLoader (o envio para a placa é no quadro seguinte) */
export function encolheJa( t, lado = LADO ) {

	const i = t.image, k = lado / Math.max( i?.width ?? 0, i?.height ?? 0, 1 ); if ( k >= 1 ) return t;
	const c = document.createElement( 'canvas' ); c.width = Math.max( 1, Math.round( i.width * k ) ); c.height = Math.max( 1, Math.round( i.height * k ) ); const x = c.getContext( '2d' ); x.imageSmoothingQuality = 'high'; x.drawImage( i, 0, 0, c.width, c.height ); t.image = c; t.needsUpdate = true; return t;

}

/** encolhe todas as texturas de um modelo antes de irem para a placa de vídeo */
export async function encolhe( raiz, lado = LADO ) {

	if ( LADO >= 4096 ) return raiz; const fontes = new Map();
	raiz.traverse?.( o => { for ( const m of [ o.material ].flat() ) if ( m ) for ( const v of Object.values( m ) ) if ( v?.isTexture && v.source?.data ) fontes.set( v.source, v ); } );
	await Promise.all( [ ...fontes.keys() ].map( async s => { s.data = await encolheImagem( s.data, lado ); s.needsUpdate = true; } ) ); return raiz;

}

/** tremida curta na mão quando o aparelho tem (Android) */
export const vibra = ms => { if ( CELULAR ) try { n.vibrate?.( ms ); } catch { /* sem vibração */ } };
