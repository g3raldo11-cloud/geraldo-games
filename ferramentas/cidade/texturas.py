# Monta a pilha de materiais da cidade: para cada camada, uma imagem de cor e uma folha cinza 2x2 com
# relevo x, relevo y, aspereza e máscara da tinta (ou sombra das frestas). Caquinho, pedra portuguesa,
# azulejo e ladrilho são desenhados aqui; o resto vem de texturas CC0 do Poly Haven.
# Uso: python3 -I texturas.py camadas.json saida pasta-das-texturas [outra pasta...] [--so id,id]
import sys, json, os, math
sys.path += [ '/root/.local/lib/python3.13/site-packages' ]
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter

T = 1024
so = None; args = sys.argv[ 1: ]
if '--so' in args: k = args.index( '--so' ); so = args[ k + 1 ].split( ',' ); args = args[ : k ]
camadas = json.load( open( args[ 0 ] ) ); saida = args[ 1 ]; pastas = args[ 2: ]
os.makedirs( saida, exist_ok = True )
lin = lambda c: np.where( c <= .04045, c / 12.92, ( ( c + .055 ) / 1.055 ) ** 2.4 )
srgb = lambda c: np.where( c <= .0031308, c * 12.92, 1.055 * np.clip( c, 1e-9, None ) ** ( 1 / 2.4 ) - .055 )
def abre( p, tam = T ):
	return np.asarray( Image.open( p ).convert( 'RGB' ).resize( ( tam, tam ), Image.LANCZOS ) ).astype( np.float32 ) / 255
def suave( a, b, x ): t = np.clip( ( x - a ) / ( b - a ), 0, 1 ); return t * t * ( 3 - 2 * t )
def relevo( h, forca ):
	"""altura (periódica) -> normal x,y em 0..1, padrão OpenGL (y para cima da imagem)"""
	dx = ( np.roll( h, -1, 1 ) - np.roll( h, 1, 1 ) ) * forca; dy = ( np.roll( h, -1, 0 ) - np.roll( h, 1, 0 ) ) * forca
	n = np.sqrt( dx * dx + dy * dy + 1 ); return - dx / n * .5 + .5, dy / n * .5 + .5
def ruido( s, semente, oitavas = 4 ):
	r = np.random.default_rng( semente ); a = np.zeros( ( T, T ), np.float32 ); p = 1; t = 0
	for o in range( oitavas ):
		b = gaussian_filter( r.standard_normal( ( T, T ) ).astype( np.float32 ), s / 2 ** o, mode = 'wrap' ); b /= b.std() + 1e-9; a += b * p; t += p * p; p *= .55
	return a / math.sqrt( t )

def grava( id, cor, nx, ny, asp, m, media ):
	Image.fromarray( ( np.clip( srgb( np.clip( cor, 0, 1 ) ), 0, 1 ) * 255 + .5 ).astype( np.uint8 ) ).save( f'{saida}/{id}_c.webp', quality = 84, method = 6 )
	f = np.zeros( ( T * 2, T * 2 ), np.float32 ); f[ : T, : T ] = nx; f[ : T, T : ] = ny; f[ T :, : T ] = asp; f[ T :, T : ] = m
	g = Image.fromarray( ( np.clip( f, 0, 1 ) * 255 + .5 ).astype( np.uint8 ) )
	Image.merge( 'RGB', ( g, g, g ) ).save( f'{saida}/{id}_r.webp', quality = 82, method = 6 )
	kb = [ os.path.getsize( f'{saida}/{id}_{k}.webp' ) // 1024 for k in 'cr' ]
	print( f'{id:12s} cor média', [ round( float( v ), 3 ) for v in media ], 'aspereza', round( float( asp.mean() ), 2 ), 'KB', kb, flush = True )
	return [ round( float( v ), 4 ) for v in media ]

# ---------- pedaços irregulares (pontos soltos com repetição) ----------
def cacos( n, semente, folga = .5, grade = True ):
	r = np.random.default_rng( semente )
	if grade:
		g = ( np.stack( np.meshgrid( np.arange( n ), np.arange( n ) ), -1 ).reshape( -1, 2 ) + .5 + r.uniform( - folga, folga, ( n * n, 2 ) ) ) / n
	else: g = r.random( ( n * n, 2 ) )
	g %= 1; t = cKDTree( g, boxsize = 1 )
	y, x = np.mgrid[ 0 : T, 0 : T ]; p = np.stack( [ ( x + .5 ) / T, ( y + .5 ) / T ], -1 ).reshape( -1, 2 )
	d, i = t.query( p, k = 3 )
	a, b = g[ i[ :, 0 ] ], g[ i[ :, 1 ] ]
	def volta( v ): return ( v + .5 ) % 1 - .5
	ab = volta( b - a ); m = volta( p - a )  # distância até a divisa entre os dois mais próximos
	e = np.abs( ( ( ab * .5 - m ) * ab ).sum( 1 ) / np.maximum( np.linalg.norm( ab, axis = 1 ), 1e-6 ) )
	c = g[ i[ :, 2 ] ]; ac = volta( c - a ); e = np.minimum( e, np.abs( ( ( ac * .5 - m ) * ac ).sum( 1 ) / np.maximum( np.linalg.norm( ac, axis = 1 ), 1e-6 ) ) )
	return e.reshape( T, T ), i[ :, 0 ].reshape( T, T ), g, r

def caquinho():
	e, i, g, r = cacos( 21, 7, .62 ); n = len( g ); e = e * 1.6  # metros
	j = suave( .0018, .0042, e )
	base = np.array( [ [ .40, .085, .045 ], [ .33, .065, .036 ], [ .47, .125, .06 ], [ .62, .36, .10 ], [ .035, .03, .03 ], [ .58, .52, .42 ] ] )
	q = r.choice( 6, n, p = [ .42, .26, .15, .09, .05, .03 ] ); cor = base[ q ] * r.uniform( .78, 1.18, ( n, 1 ) )
	s = ruido( 26, 3 )[ ..., None ]; f = ruido( 3, 5, 3 )[ ..., None ]
	cor = cor[ i ] * ( 1 + s * .05 + f * .035 ); rej = np.array( [ .30, .265, .22 ] ) * ( 1 + s * .10 + f * .06 )
	cor = rej * ( 1 - j[ ..., None ] ) + cor * j[ ..., None ]
	h = suave( .001, .006, e ) * .010 + r.uniform( -.0012, .0012, n )[ i ] * j; nx, ny = relevo( gaussian_filter( h, .8, mode = 'wrap' ), 640 * .55 )
	tx, ty = r.normal( 0, .018, n )[ i ] * j, r.normal( 0, .018, n )[ i ] * j
	return cor, nx + tx, ny + ty, ( .92 - j * .56 + f[ ..., 0 ] * .03 + suave( .6, 2, s[ ..., 0 ] ) * .2 ), .35 + .65 * j

def portuguesa():
	"""pedra portuguesa: pegadas de perdiz em pedra preta sobre pedra clara, com faixa de ondas"""
	n = 64; e, i, g, r = cacos( n, 11, .27 ); e = e * 3.2; j = suave( .0022, .0055, e ); N = n * n
	P = Image.new( 'L', ( 1024, 1024 ), 0 ); from PIL import ImageDraw; D = ImageDraw.Draw( P )
	def pe( cx, cz, a, k ):
		for d, c in ( ( -.62, .92 ), ( 0, 1.12 ), ( .62, .92 ), ( math.pi, .5 ) ):
			u = a + d
			for q in range( 40 ):
				t = q / 39 * c * k; x, y = cx + math.sin( u ) * t, cz - math.cos( u ) * t; w = 15 * ( 1 - .45 * q / 39 )
				for ox in ( -1024, 0, 1024 ):
					for oy in ( -1024, 0, 1024 ): D.ellipse( [ x + ox - w, y + oy - w, x + ox + w, y + oy + w ], fill = 255 )
	pe( 250, 300, .35, 150 ); pe( 520, 170, .35, 150 ); pe( 640, 720, -2.75, 150 ); pe( 900, 880, -2.75, 150 ); pe( 150, 790, 1.9, 118 ); pe( 860, 420, -1.2, 118 )
	im = np.asarray( P ).astype( float ) / 255
	preta = im[ np.clip( ( g[ :, 1 ] * 1024 ).astype( int ), 0, 1023 ), np.clip( ( g[ :, 0 ] * 1024 ).astype( int ), 0, 1023 ) ] > .5
	preta ^= r.random( N ) < .006
	cor = np.where( preta[ :, None ], np.array( [ .040, .041, .046 ] ) * r.uniform( .7, 1.6, ( N, 1 ) ), np.array( [ .56, .53, .47 ] ) * r.uniform( .72, 1.14, ( N, 1 ) ) * ( 1 + r.normal( 0, .03, ( N, 3 ) ) ) )
	s = ruido( 40, 13 )[ ..., None ]; f = ruido( 2.2, 15, 3 )[ ..., None ]
	cor = cor[ i ] * ( 1 + f * .06 + s * .05 ); rej = np.array( [ .23, .175, .125 ] ) * ( 1 + s * .16 + f * .1 ); cor = rej * ( 1 - j[ ..., None ] ) + cor * j[ ..., None ]
	h = suave( 0, .014, e ) * .012 + r.uniform( -.0022, .0022, N )[ i ] * j + f[ ..., 0 ] * .0004; nx, ny = relevo( gaussian_filter( h, .7, mode = 'wrap' ), 320 * .6 )
	return cor, nx + r.normal( 0, .02, N )[ i ] * j, ny + r.normal( 0, .02, N )[ i ] * j, .9 - j * .38 + f[ ..., 0 ] * .04, .3 + .7 * j

def azulejo():
	"""azulejo de fachada: a tinta da loja pinta o desenho, o fundo fica branco"""
	n = 8; y, x = np.mgrid[ 0 : T, 0 : T ]; u = ( x + .5 ) / T * n; v = ( y + .5 ) / T * n; iu, iv = np.floor( u ).astype( int ) % n, np.floor( v ).astype( int ) % n
	a, b = u % 1 - .5, v % 1 - .5; d = np.minimum( .5 - np.abs( a ), .5 - np.abs( b ) ) * .15
	r = np.random.default_rng( 5 ); j = suave( .0009, .0022, d ); k = suave( .012, -.012, 0 * a )
	q = np.hypot( np.abs( a ) - .5, np.abs( b ) - .5 ); c = np.hypot( a, b ); los = np.abs( a ) + np.abs( b )
	fio = .008; faz = lambda x, e: suave( e + fio, e - fio, x )
	m = np.maximum.reduce( [ faz( np.abs( q - .40 ), .045 ), faz( los, .20 ) - faz( los, .115 ), faz( c, .055 ), faz( q, .12 ) ] )
	m = np.clip( m, 0, 1 ) * j
	t = r.uniform( .93, 1.04, ( n, n ) )[ iv, iu ]; s = ruido( 30, 8 ); f = ruido( 2, 9, 2 )
	branco = np.array( [ .74, .73, .69 ] )[ None, None ] * t[ ..., None ] * ( 1 + s[ ..., None ] * .02 ); desenho = np.full( ( T, T, 3 ), .5 ) * t[ ..., None ] * ( 1 + s[ ..., None ] * .06 )
	rej = np.array( [ .34, .31, .27 ] ) * ( 1 + s[ ..., None ] * .14 ); cor = branco * ( 1 - m[ ..., None ] ) + desenho * m[ ..., None ]; cor = rej * ( 1 - j[ ..., None ] ) + cor * j[ ..., None ]
	h = suave( 0, .004, d ) * .0022; nx, ny = relevo( gaussian_filter( h, .8, mode = 'wrap' ), 853 * .8 )
	return cor, nx + r.normal( 0, .010, ( n, n ) )[ iv, iu ] * j, ny + r.normal( 0, .010, ( n, n ) )[ iv, iu ] * j, .8 - j * .66 + np.abs( s ) * .03, m

def ladrilho():
	"""ladrilho de calçada com frisos, do tipo que muda de direção a cada peça"""
	n = 8; y, x = np.mgrid[ 0 : T, 0 : T ]; u = ( x + .5 ) / T * n; v = ( y + .5 ) / T * n; iu, iv = np.floor( u ).astype( int ) % n, np.floor( v ).astype( int ) % n
	a, b = u % 1, v % 1; d = np.minimum( np.minimum( a, 1 - a ), np.minimum( b, 1 - b ) ) * .2; j = suave( .0014, .0035, d )
	k = np.where( ( iu + iv ) % 2 == 0, a, b ); fr = np.abs( ( k * 6 ) % 1 - .5 ) * 2; friso = suave( .22, .42, fr )
	r = np.random.default_rng( 21 ); t = r.uniform( .82, 1.12, ( n, n ) )[ iv, iu ]; s = ruido( 34, 22 ); f = ruido( 1.6, 23, 3 )
	cor = np.array( [ .30, .275, .245 ] )[ None, None ] * ( t * ( 1 + s * .10 + f * .07 ) * ( .62 + .38 * friso ) )[ ..., None ]
	rej = np.array( [ .15, .12, .095 ] ) * ( 1 + s[ ..., None ] * .15 ); cor = rej * ( 1 - j[ ..., None ] ) + cor * j[ ..., None ]
	h = j * .004 + friso * .0032 * j + f * .00025; nx, ny = relevo( gaussian_filter( h, .8, mode = 'wrap' ), 640 * .8 )
	return cor, nx + r.normal( 0, .012, ( n, n ) )[ iv, iu ], ny + r.normal( 0, .012, ( n, n ) )[ iv, iu ], .88 - friso * .14 + f * .03, .45 + .55 * j * ( .5 + .5 * friso )

FEITAS = dict( caquinho = caquinho, portuguesa = portuguesa, azulejo = azulejo, ladrilho = ladrilho )

medias = {}
arq = f'{saida}/medias.json'
if so and os.path.exists( arq ): medias = json.load( open( arq ) )
for c in camadas:
	i = c[ 'id' ]
	if so and i not in so: continue
	if i in FEITAS:
		cor, nx, ny, asp, m = FEITAS[ i ](); cor = np.broadcast_to( cor, ( T, T, 3 ) ).astype( np.float32 )
		if c.get( 'mascara' ): medias[ i ] = grava( i, cor, nx, ny, asp, m, [ .5 ] * 3 )
		else: md = cor.reshape( -1, 3 ).mean( 0 ); medias[ i ] = grava( i, cor / md * .5, nx, ny, asp, m, md )
		continue
	p = next( q + '/' + c[ 'de' ] for q in pastas if os.path.exists( q + '/' + c[ 'de' ] + '/cor.jpg' ) )
	cor = lin( abre( p + '/cor.jpg' ) ); n = abre( p + '/normal.jpg' ); arm = abre( p + '/arm.jpg' ); nx, ny, asp, ao = n[ ..., 0 ], n[ ..., 1 ], arm[ ..., 1 ], arm[ ..., 0 ]
	lum = cor @ np.array( [ .2126, .7152, .0722 ], np.float32 )
	if i in ( 'madeira', ):  # tábuas em pé
		cor = np.rot90( cor ).copy(); lum = np.rot90( lum ).copy(); nx, ny = np.rot90( 1 - ny ).copy(), np.rot90( nx ).copy(); asp = np.rot90( asp ).copy(); ao = np.rot90( ao ).copy()
	if c.get( 'mascara' ):
		R, G, B = cor[ ..., 0 ], cor[ ..., 1 ], cor[ ..., 2 ]
		if i == 'gasto': m = suave( .02, .30, ( B - R ) / ( lum + .02 ) ) * .55 + .45
		elif i == 'descascado': m = suave( .30, .52, lum )
		elif i == 'tijolo': m = suave( .95, .42, ( R - B ) / ( lum + .02 ) ) * suave( .10, .24, lum )
		elif i == 'madeira': m = suave( -.05, .22, ( B - R ) / ( lum + .02 ) ) * suave( .015, .05, lum )
		elif i == 'metal': m = suave( .02, .25, ( G - R ) / ( lum + .02 ) )
		m = gaussian_filter( m, .6, mode = 'wrap' )
		md = ( lum * m ).sum() / m.sum(); pin = ( lum / md * .5 )[ ..., None ] * np.ones( 3, np.float32 )
		if i == 'descascado': pin = .5 + ( pin - .5 ) * .8
		cor = cor * ( 1 - m[ ..., None ] ) + pin * m[ ..., None ]; medias[ i ] = grava( i, cor, nx, ny, asp, m, [ .5 ] * 3 )
	else:
		if i == 'reboco': cor = lum[ ..., None ] * np.ones( 3, np.float32 )
		if i == 'casca':  # tira o musgo
			cor = cor * .35 + lum[ ..., None ] * np.array( [ 1.16, .98, .80 ] ) * .65
		md = cor.reshape( -1, 3 ).mean( 0 ); fora = cor / md * .5
		medias[ i ] = grava( i, fora, nx, ny, asp, ao, md )
json.dump( medias, open( arq, 'w' ) )
print( 'total MB', round( sum( os.path.getsize( f'{saida}/{f}' ) for f in os.listdir( saida ) ) / 1e6, 1 ) )
