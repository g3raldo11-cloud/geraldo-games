// Que aparelho é este e quanto ele aguenta. Todas as partes do jogo perguntam aqui, e o celular recebe tudo mais leve.
// Para testar no computador: ?celular (ou ?celular=fraco) no endereço.
const q = new URLSearchParams( location.search ), n = navigator, forca = q.get( 'celular' );

/** celular ou tablet: o dedo é o comando principal */
export const CELULAR = ! q.has( 'pc' ) && ( forca !== null || !! n.userAgentData?.mobile || /Android|iPhone|iPad|iPod/i.test( n.userAgent ) || ( /Mac/.test( n.platform ) && n.maxTouchPoints > 1 ) || matchMedia( '(pointer: coarse)' ).matches );
const fraco = forca === 'fraco' || ( CELULAR && ( ( n.deviceMemory ?? 8 ) <= 4 || ( /Android/i.test( n.userAgent ) && ( n.hardwareConcurrency ?? 8 ) <= 6 ) ) );

/** capricho de 0 a 1: 1 no computador, .5 no celular, .3 no celular simples. Vale para distância, partículas, pelo e sombra */
export const CAPRICHO = ! CELULAR ? 1 : fraco ? .3 : .5;
/** lado maior de uma textura, em pontos. 1024 já passa do que se vê numa tela de celular */
export const LADO = ! CELULAR ? 4096 : fraco ? 512 : 1024;
/** nitidez máxima da tela: quantos pontos desenhados por ponto da página */
export const NITIDEZ = Math.min( devicePixelRatio, ! CELULAR ? 1.5 : fraco ? 1 : 1.35 );

/** encolhe uma imagem já baixada. Devolve a mesma quando ela já cabe */
export async function encolheImagem( img, lado = LADO ) {

	const w = img?.width ?? 0, h = img?.height ?? 0, k = lado / Math.max( w, h ); if ( ! w || k >= 1 || img.data ) return img; const W = Math.max( 1, Math.round( w * k ) ), H = Math.max( 1, Math.round( h * k ) );
	try { const b = await createImageBitmap( img, { resizeWidth: W, resizeHeight: H, resizeQuality: 'medium', premultiplyAlpha: 'none', colorSpaceConversion: 'none' } ); if ( b.width === W ) { img.close?.(); return b; } b.close?.(); } catch { /* navegador sem esse recurso: vai pelo desenho */ }
	const c = document.createElement( 'canvas' ); c.width = W; c.height = H; c.getContext( '2d' ).drawImage( img, 0, 0, W, H ); img.close?.(); return c;

}

/** o mesmo, na hora e sem esperar, para imagem que acabou de chegar pelo TextureLoader (o envio para a placa é no quadro seguinte) */
export function encolheJa( t, lado = LADO ) {

	const i = t.image, k = lado / Math.max( i?.width ?? 0, i?.height ?? 0, 1 ); if ( ! CELULAR || k >= 1 ) return t;
	const c = document.createElement( 'canvas' ); c.width = Math.max( 1, Math.round( i.width * k ) ); c.height = Math.max( 1, Math.round( i.height * k ) ); const x = c.getContext( '2d' ); x.imageSmoothingQuality = 'high'; x.drawImage( i, 0, 0, c.width, c.height ); t.image = c; t.needsUpdate = true; return t;

}

/** encolhe todas as texturas de um modelo antes de irem para a placa de vídeo */
export async function encolhe( raiz, lado = LADO ) {

	if ( ! CELULAR ) return raiz; const fontes = new Map();
	raiz.traverse?.( o => { for ( const m of [ o.material ].flat() ) if ( m ) for ( const v of Object.values( m ) ) if ( v?.isTexture && v.source?.data ) fontes.set( v.source, v ); } );
	await Promise.all( [ ...fontes.keys() ].map( async s => { s.data = await encolheImagem( s.data, lado ); s.needsUpdate = true; } ) ); return raiz;

}

/** tremida curta na mão quando o aparelho tem (Android) */
export const vibra = ms => { if ( CELULAR ) try { n.vibrate?.( ms ); } catch { /* sem vibração */ } };
