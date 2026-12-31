// Abre as imagens da cidade fora da linha principal: devolve os pontos prontos para virar uma camada da pilha.
export async function abre( { url, lado, relevo } ) {

	const r = await fetch( url ); if ( ! r.ok ) throw Error( `não baixou ${url} (${r.status})` );
	const b = await createImageBitmap( await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' } ), L = relevo ? lado * 2 : lado;
	const q = typeof OffscreenCanvas === 'undefined' ? Object.assign( document.createElement( 'canvas' ), { width: L, height: L } ) : new OffscreenCanvas( L, L ), c = q.getContext( '2d', { willReadFrequently: true } );
	c.imageSmoothingQuality = 'high'; c.drawImage( b, 0, 0, L, L ); b.close(); const d = c.getImageData( 0, 0, L, L ).data; if ( ! relevo ) return new Uint8Array( d.buffer );
	// a folha cinza de quatro partes vira uma imagem só: normal x, normal y, aspereza e tinta (ou sombra)
	const o = new Uint8Array( lado * lado * 4 ); for ( let y = 0, k = 0; y < lado; y ++ ) for ( let x = 0; x < lado; x ++, k += 4 ) { const i = ( y * L + x ) * 4, j = ( ( y + lado ) * L + x ) * 4, m = lado * 4; o[ k ] = d[ i ]; o[ k + 1 ] = d[ i + m ]; o[ k + 2 ] = d[ j ]; o[ k + 3 ] = d[ j + m ]; }
	return o;

}
if ( typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope ) self.onmessage = async ( { data } ) => { try { const o = await abre( data ); self.postMessage( { id: data.id, o }, [ o.buffer ] ); } catch ( e ) { self.postMessage( { id: data.id, erro: String( e ) } ); } };
