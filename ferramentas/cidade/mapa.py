# Lê o OpenStreetMap do Centro da Perdizes e o relevo de verdade e escreve o mapa que o gerador usa:
# ruas, quadras, calçadas, lotes, praças, postes e árvores. Metros, x leste, z sul, y para cima.
# Uso: python3 -I mapa.py map.osm relevo.npz saida.json [pasta das bibliotecas shapely e numpy] [desenho.png]
import sys, json, math, random
if len( sys.argv ) > 4 and sys.argv[ 4 ] != '-': sys.path.append( sys.argv[ 4 ] )
import xml.etree.ElementTree as ET
import numpy as np
from shapely.geometry import Polygon, LineString, Point, MultiPolygon, box
from shapely.ops import unary_union, split, substring, linemerge
from shapely import affinity, set_precision

LAT, LON = -19.3522, -47.2944
KX, KY = 105068.48, 110696.30
R = random.Random( 38170 )

# ---------- OpenStreetMap ----------
raiz = ET.parse( sys.argv[ 1 ] ).getroot()
NOS = { n.get( 'id' ): ( ( float( n.get( 'lon' ) ) - LON ) * KX, - ( float( n.get( 'lat' ) ) - LAT ) * KY ) for n in raiz.iter( 'node' ) }
VIAS = []
for w in raiz.iter( 'way' ):
	t = { a.get( 'k' ): a.get( 'v' ) for a in w.iter( 'tag' ) }
	p = [ NOS[ a.get( 'ref' ) ] for a in w.iter( 'nd' ) if a.get( 'ref' ) in NOS ]
	if len( p ) > 1: VIAS.append( ( w.get( 'id' ), p, t ) )

# Centro com o corredor da avenida até o trevo da entrada
X0, X1, Z0, Z1 = -720, 400, -424, 350
REGIAO = box( X0, Z0, X1, Z1 )

# ---------- relevo ----------
d = np.load( sys.argv[ 2 ] )
M = d[ 'M' ].astype( float ); tx0, ty0, ZT = int( d[ 'x0' ] ), int( d[ 'y0' ] ), int( d[ 'Z' ] )
MPP = 40075016.686 * math.cos( math.radians( LAT ) ) / 2 ** ZT / 256
def borra( a, s ):
	n = int( s * 3 ); k = np.exp( - np.arange( - n, n + 1 ) ** 2 / ( 2 * s * s ) ); k /= k.sum()
	for e in ( 0, 1 ):
		b = np.pad( a, [ ( n, n ) if i == e else ( 0, 0 ) for i in ( 0, 1 ) ], mode = 'edge' )
		a = np.apply_along_axis( lambda l: np.convolve( l, k, 'valid' ), e, b )
	return a
S = borra( M, 50 / MPP )
def _px( x, z ):
	lon = LON + x / KX; lat = LAT - z / KY; n = 2 ** ZT
	return ( ( lon + 180 ) / 360 * n - tx0 ) * 256 - .5, ( ( 1 - math.asinh( math.tan( math.radians( lat ) ) ) / math.pi ) / 2 * n - ty0 ) * 256 - .5
def alto( x, z ):
	a, b = _px( x, z ); a = min( max( a, 0 ), M.shape[ 1 ] - 2.001 ); b = min( max( b, 0 ), M.shape[ 0 ] - 2.001 )
	i, j = int( a ), int( b ); u, v = a - i, b - j
	return ( S[ j, i ] * ( 1 - u ) + S[ j, i + 1 ] * u ) * ( 1 - v ) + ( S[ j + 1, i ] * ( 1 - u ) + S[ j + 1, i + 1 ] * u ) * v
ZERO = alto( 104, 24 )
PASSO = 8
GX0, GZ0 = -800, -440
GN, GM = 156, 107
GRADE = [ [ round( alto( GX0 + i * PASSO, GZ0 + j * PASSO ) - ZERO, 3 ) for i in range( GN ) ] for j in range( GM ) ]
def h( x, z ):
	a = min( max( ( x - GX0 ) / PASSO, 0 ), GN - 1.001 ); b = min( max( ( z - GZ0 ) / PASSO, 0 ), GM - 1.001 )
	i, j = int( a ), int( b ); u, v = a - i, b - j
	return ( GRADE[ j ][ i ] * ( 1 - u ) + GRADE[ j ][ i + 1 ] * u ) * ( 1 - v ) + ( GRADE[ j + 1 ][ i ] * ( 1 - u ) + GRADE[ j + 1 ][ i + 1 ] * u ) * v

# ---------- ruas ----------
MEIA = { 'primary': 4.6, 'tertiary': 4.6, 'residential': 3.75, 'unclassified': 3.6, 'service': 2.8, 'secondary': 4.6 }
ruas = []
for i, p, t in VIAS:
	c = t.get( 'highway' )
	if c not in MEIA: continue
	n = t.get( 'name', '' )
	m = MEIA[ c ]
	if n.startswith( 'Avenida Gercino' ): m = 4.15
	if n.startswith( 'Avenida Agripino' ): m = 3.7
	if n.startswith( 'Avenida Jer' ): m = 3.7
	if t.get( 'junction' ) == 'roundabout' or ( p[ 0 ] == p[ -1 ] and c in ( 'tertiary', 'primary' ) and len( p ) > 8 ): m = 4.7
	l = LineString( p )
	if not l.intersects( REGIAO.buffer( 30 ) ): continue
	ruas.append( dict( id = i, nome = n, classe = c, meia = m, pontos = p, linha = l, mao = t.get( 'oneway' ) == 'yes', ponte = t.get( 'bridge' ) == 'yes' ) )

pista = unary_union( [ r[ 'linha' ].buffer( r[ 'meia' ], quad_segs = 6 ) for r in ruas ] )
# meio-fio com curva nas esquinas: arredonda os cantos das quadras
quadras0 = REGIAO.difference( pista )
quadras0 = [ q for q in ( quadras0.geoms if quadras0.geom_type == 'MultiPolygon' else [ quadras0 ] ) if q.area > 12 ]

def lado( p ):  # largura média (área / meio perímetro)
	return 2 * p.area / p.length

canal = [ LineString( p ) for i, p, t in VIAS if t.get( 'waterway' ) ]
areas_osm = []
for i, p, t in VIAS:
	if len( p ) > 3 and p[ 0 ] == p[ -1 ]:
		for k in ( 'leisure', 'natural', 'landuse', 'building', 'amenity' ):
			if k in t:
				g = Polygon( p ).buffer( 0 )
				if g.intersects( REGIAO ): areas_osm.append( ( i, k, t[ k ], t.get( 'name', '' ), g ) )
				break

def acha( i ): return next( a[ 4 ] for a in areas_osm if a[ 0 ] == i )
PRACA = acha( '371921294' ); VARGAS = acha( '371921288' ); IGREJA = acha( '765732664' ); LARGO = acha( '765732665' ); BANCO = acha( '910303637' )
RESERVA = acha( '754566533' ); BOSQUE = acha( '754566534' ); CEMITERIO = acha( '371824745' ); CAMPO = acha( '341667638' ); TERMINAL = acha( '765726616' )
CASAS = [ a for a in areas_osm if a[ 1 ] == 'building' and a[ 0 ] not in ( '765732664', '910303637', '765726616' ) ]

quadras = []
for q in quadras0:
	l = lado( q )
	if l < 9 or q.area < 420:
		r = max( .35, min( 2.2, l * .42 ) ); g = q.buffer( - r ).buffer( r, quad_segs = 6 ); tipo = 'canteiro'
	else:
		g = q.buffer( - 4 ).buffer( 4, quad_segs = 5 ); tipo = 'quadra'
	if g.is_empty: continue
	for g in ( g.geoms if g.geom_type == 'MultiPolygon' else [ g ] ):
		if g.area < 10: continue
		t = tipo; c = g.representative_point()
		if tipo == 'quadra':
			if PRACA.intersection( g ).area > .5 * PRACA.area: t = 'praca'
			elif VARGAS.intersection( g ).area > .5 * VARGAS.area: t = 'vargas'
			elif IGREJA.intersection( g ).area > .5 * IGREJA.area: t = 'igreja'
		if any( k.intersects( g ) and k.intersection( g ).length > 25 for k in canal ) and lado( g ) < 26 and 230 < c.x < 420: t = 'canal'
		if -700 < c.x < -610 and 90 < c.y < 190: t = 'trevo'
		quadras.append( dict( tipo = t, g = g, bruta = q ) )
quadras.sort( key = lambda q: ( q[ 'g' ].centroid.x - 100 ) ** 2 + ( q[ 'g' ].centroid.y - 10 ) ** 2 )

# ---------- frente de cada lado da quadra: qual rua passa ali ----------
def importancia( n, x, z ):
	if n.startswith( 'Avenida Gercino' ): return 10 if -330 < x < 300 else 7
	if n.startswith( 'Rua João Luciano' ): return 8 if -260 < z < 160 else 5
	if n.startswith( 'Rua Nossa Senhora' ): return 7 if x > -90 else 3
	if n.startswith( 'Rua Augusto Luis' ): return 7 if -250 < z < 150 else 4
	if n.startswith( 'Rua Euclides' ): return 6 if -240 < z < 130 else 3
	if n.startswith( 'Avenida' ): return 5
	if n.startswith( 'Rua Romeu' ): return 6
	return 3
def rua_perto( x, z, lim = 16 ):
	p = Point( x, z ); m = None
	for r in ruas:
		k = r[ 'linha' ].distance( p ) - r[ 'meia' ]
		if k < lim and ( m is None or k < m[ 0 ] ) : m = ( k, r )
	return m[ 1 ] if m else None

def cantos( p, ang = 14 ):
	"""lados retos do polígono: junta segmentos quase alinhados"""
	c = list( p.exterior.coords )[ : -1 ]
	if Polygon( c ).exterior.is_ccw: c = c[ : : -1 ]
	n = len( c ); K = []
	for i in range( n ):
		a, b, d = c[ i - 1 ], c[ i ], c[ ( i + 1 ) % n ]
		u = math.atan2( b[ 1 ] - a[ 1 ], b[ 0 ] - a[ 0 ] ); v = math.atan2( d[ 1 ] - b[ 1 ], d[ 0 ] - b[ 0 ] )
		w = ( v - u + math.pi ) % ( 2 * math.pi ) - math.pi
		if abs( math.degrees( w ) ) > ang: K.append( i )
	if len( K ) < 3: return [ c ]
	L = []
	for a, b in zip( K, K[ 1 : ] + K[ : 1 ] ):
		s = [ c[ a ] ]; i = a
		while i != b: i = ( i + 1 ) % n; s.append( c[ i ] )
		L.append( s )
	return L

def pol( g ): return [ [ round( x, 2 ), round( z, 2 ) ] for x, z in list( g.exterior.coords )[ : -1 ] ]
def partes( g, minimo = 1 ):
	if g.is_empty: return []
	return [ a for a in ( g.geoms if hasattr( g, 'geoms' ) else [ g ] ) if a.geom_type == 'Polygon' and a.area > minimo ]

# ---------- marcos com lugar próprio (o que não tem dado certo está "a confirmar" no FALTA.md) ----------
def ret( cx, cz, rumo, larg, fundo ):
	"""retângulo com o meio da frente em cx,cz; rumo = para onde a frente olha (graus: 0 = sul, 90 = leste)"""
	a = math.radians( rumo ); f = ( math.sin( a ), math.cos( a ) ); d = ( f[ 1 ], - f[ 0 ] )
	return Polygon( [ ( cx - d[ 0 ] * larg / 2, cz - d[ 1 ] * larg / 2 ), ( cx + d[ 0 ] * larg / 2, cz + d[ 1 ] * larg / 2 ), ( cx + d[ 0 ] * larg / 2 - f[ 0 ] * fundo, cz + d[ 1 ] * larg / 2 - f[ 1 ] * fundo ), ( cx - d[ 0 ] * larg / 2 - f[ 0 ] * fundo, cz - d[ 1 ] * larg / 2 - f[ 1 ] * fundo ) ] )
MARCOS = [
	dict( id = 'banco', nome = 'Banco Pé de Meia', g = Polygon( [ ( 157.5, -7.5 ), ( 198, -13.5 ), ( 202, 15 ), ( 161, 24 ) ] ) ),
	dict( id = 'prefeitura', nome = 'Prefeitura de Perdizes', g = ret( 263, -58.5, -8, 40, 36 ) ),
	dict( id = 'forum', nome = 'Fórum de Perdizes', g = ret( -186, 9.5, -8.6, 34, 34 ) ),
	dict( id = 'camara', nome = 'Câmara Municipal', g = ret( -89.5, -322, 99.7, 26, 30 ) ),
	dict( id = 'museu', nome = 'Museu Arqueológico', g = ret( -46, 103.4, 190, 24, 26 ) ),
]

# ---------- lotes ----------
lotes = []; miolos = []; calcadas = []
for iq, q in enumerate( quadras ):
	g = q[ 'g' ]; c = g.centroid
	if q[ 'tipo' ] in ( 'canteiro', 'praca', 'vargas', 'trevo', 'canal' ): continue
	larg = 2.3
	perto = [ rua_perto( *g.exterior.interpolate( k, normalized = True ).coords[ 0 ] ) for k in np.linspace( 0, 1, 24, endpoint = False ) ]
	reta = q[ 'bruta' ].buffer( - larg, join_style = 2, mitre_limit = 3 ).buffer( 0 )
	# calçada mais larga na avenida
	av = unary_union( [ r[ 'linha' ].buffer( r[ 'meia' ] + 3.1 ) for r in ruas if r[ 'nome' ].startswith( 'Avenida Gercino' ) ] )
	reta = reta.difference( av )
	for dentro in partes( reta, 60 ):
		dentro = dentro.simplify( .35 )
		q.setdefault( 'dentro', [] ).append( dentro )
		livre = dentro
		for _, k, v, nome, a in areas_osm:
			if k in ( 'leisure', 'natural', 'landuse' ) and a.area > 300: livre = livre.difference( a.buffer( 1.5 ) )
		livre = livre.difference( IGREJA.buffer( 5, join_style = 2 ) )
		for m in MARCOS:
			if m[ 'g' ].intersects( livre ): livre = livre.difference( m[ 'g' ].buffer( .02 ) )
		lados = []
		for s in cantos( dentro ):
			l = LineString( s )
			if l.length < 7: continue
			m = l.interpolate( .5, normalized = True ); r = rua_perto( m.x, m.y, 9 )
			if not r: continue
			lados.append( ( importancia( r[ 'nome' ], m.x, m.y ) + l.length * .002, l, r ) )
		lados.sort( key = lambda a: - a[ 0 ] )
		menor = min( ( a[ 1 ].length for a in lados ), default = 0 )
		rr = dentro.minimum_rotated_rectangle; e = list( rr.exterior.coords ) if rr.geom_type == 'Polygon' else []
		fundo = min( math.dist( e[ 0 ], e[ 1 ] ), math.dist( e[ 1 ], e[ 2 ] ) ) if e else 40
		prof = 29 if fundo > 70 else max( 10, min( 29, fundo / 2 ) )
		usado = Polygon()
		for imp, l, r in lados:
			# faixa para dentro
			faixa = l.buffer( - prof, single_sided = True, join_style = 2 )
			if faixa.intersection( dentro ).area < .4 * faixa.area: faixa = l.buffer( prof, single_sided = True, join_style = 2 )
			faixa = faixa.intersection( livre ).difference( usado )
			if faixa.is_empty: continue
			t = 0; n = l.length
			com = imp >= 6.9
			while t < n - .5:
				w = R.uniform( 7.5, 12.5 ) if com else R.uniform( 9.5, 13.5 )
				if not com and R.random() < .07: w = R.uniform( 17, 23 )
				if n - t - w < 6.5: w = n - t
				a = l.interpolate( t ); b = l.interpolate( min( n, t + w ) )
				dx, dz = b.x - a.x, b.y - a.y; k = math.hypot( dx, dz ) or 1; dx /= k; dz /= k
				nx, nz = - dz, dx
				if not dentro.contains( Point( ( a.x + b.x ) / 2 + nx * 1.5, ( a.y + b.y ) / 2 + nz * 1.5 ) ): nx, nz = - nx, - nz
				corte = Polygon( [ ( a.x - nx, a.y - nz ), ( b.x - nx, b.y - nz ), ( b.x + nx * ( prof + 9 ), b.y + nz * ( prof + 9 ) ), ( a.x + nx * ( prof + 9 ), a.y + nz * ( prof + 9 ) ) ] )
				for f in partes( faixa.intersection( corte ), 28 ):
					f = f.simplify( .15 )
					# a frente tem que encostar na rua
					fr = f.boundary.intersection( l.buffer( .25 ) ).length
					if fr < 4.2: miolos.append( ( iq, f ) ); continue
					lotes.append( dict( quadra = iq, g = f, a = ( a.x, a.y ), b = ( b.x, b.y ), n = ( nx, nz ), rua = r[ 'nome' ], imp = imp, com = com ) )
				t += w
			usado = usado.union( faixa )
		for m in partes( livre.difference( usado.buffer( .03 ) ), 25 ): miolos.append( ( iq, m ) )

# esquina: o lote encosta em outro lado da quadra
for L in lotes:
	borda = unary_union( [ d.boundary for d in quadras[ L[ 'quadra' ] ][ 'dentro' ] ] )
	c = L[ 'g' ].boundary.intersection( borda.buffer( .2 ) )
	d = ( L[ 'b' ][ 0 ] - L[ 'a' ][ 0 ], L[ 'b' ][ 1 ] - L[ 'a' ][ 1 ] ); k = math.hypot( *d ); d = ( d[ 0 ] / k, d[ 1 ] / k )
	L[ 'esq' ] = 0
	cs = list( L[ 'g' ].exterior.coords )
	for p, s in zip( cs, cs[ 1 : ] ):
		e = ( s[ 0 ] - p[ 0 ], s[ 1 ] - p[ 1 ] ); q = math.hypot( *e )
		if q < 5 or abs( ( e[ 0 ] * d[ 0 ] + e[ 1 ] * d[ 1 ] ) / q ) > .5: continue
		m = Point( ( p[ 0 ] + s[ 0 ] ) / 2, ( p[ 1 ] + s[ 1 ] ) / 2 )
		if borda.distance( m ) < .3:
			L[ 'esq' ] = -1 if math.dist( L[ 'a' ], ( m.x, m.y ) ) < math.dist( L[ 'b' ], ( m.x, m.y ) ) else 1

# ---------- postes, luminárias e fios ----------
postes = []; fios = []
def livre_poste( x, z ):
	return all( ( p[ 'x' ] - x ) ** 2 + ( p[ 'z' ] - z ) ** 2 > 14 ** 2 for p in postes )
feitas = {}
for r in ruas:
	if r[ 'classe' ] in ( 'service', 'primary' ) or r[ 'ponte' ]: continue
	feitas.setdefault( r[ 'nome' ], [] ).append( r )
for nome, rs in feitas.items():
	if not nome: continue
	dupla = nome.startswith( ( 'Avenida Gercino', 'Avenida Agripino', 'Avenida Jer' ) )
	for r in rs:
		l = r[ 'linha' ].intersection( REGIAO )
		for s in ( l.geoms if hasattr( l, 'geoms' ) else [ l ] ):
			if s.geom_type != 'LineString' or s.length < 24 or r[ 'pontos' ][ 0 ] == r[ 'pontos' ][ -1 ]: continue
			n = max( 1, round( s.length / 34 ) ); ant = None
			for k in range( n + 1 ):
				t = min( s.length - 7, max( 7, s.length * k / n ) )
				p = s.interpolate( t ); q = s.interpolate( min( s.length, t + .5 ) ); q0 = s.interpolate( max( 0, t - .5 ) )
				dx, dz = q.x - q0.x, q.y - q0.y; k2 = math.hypot( dx, dz ); dx /= k2; dz /= k2
				# lado da calçada: de fora na avenida; sempre o mesmo lado nas outras
				sgn = 1
				if dupla:
					irmas = [ o[ 'linha' ] for o in rs if o is not r and o[ 'linha' ].distance( p ) < 24 ]
					m = min( irmas, key = lambda o: o.distance( p ) ).interpolate( min( irmas, key = lambda o: o.distance( p ) ).project( p ) ) if irmas else None
					if m is not None and ( m.x - p.x ) * - dz + ( m.y - p.y ) * dx > 0: sgn = -1
				elif abs( dx ) > abs( dz ): sgn = 1 if dx > 0 else -1
				else: sgn = 1 if dz > 0 else -1
				x, z = p.x - dz * sgn * ( r[ 'meia' ] + .55 ), p.y + dx * sgn * ( r[ 'meia' ] + .55 )
				if pista.distance( Point( x, z ) ) < .25 or not REGIAO.contains( Point( x, z ) ): ant = None; continue
				if any( m[ 'g' ].buffer( 1 ).contains( Point( x, z ) ) for m in MARCOS ): ant = None; continue
				j = next( ( i for i, o in enumerate( postes ) if ( o[ 'x' ] - x ) ** 2 + ( o[ 'z' ] - z ) ** 2 < 11 ** 2 ), None )
				if j is None:
					postes.append( dict( x = round( x, 2 ), z = round( z, 2 ), rumo = round( math.atan2( dz * sgn, - dx * sgn ), 4 ), rua = nome, trafo = R.random() < .09, dx = round( dx, 3 ), dz = round( dz, 3 ) ) ); j = len( postes ) - 1
				if ant is not None and ant != j: fios.append( ( ant, j ) )
				ant = j
fios = sorted( set( tuple( sorted( f ) ) for f in fios ) )

# ---------- faixas de pedestre e de retenção: nas bocas das ruas do miolo ----------
faixas = []
cruz = {}
for r in ruas:
	for p in r[ 'pontos' ]: cruz.setdefault( ( round( p[ 0 ], 1 ), round( p[ 1 ], 1 ) ), [] ).append( r )

print( 'quadras', len( quadras ), { t: sum( q[ 'tipo' ] == t for q in quadras ) for t in set( q[ 'tipo' ] for q in quadras ) }, 'lotes', len( lotes ), 'comércio', sum( L[ 'com' ] for L in lotes ), 'miolos', len( miolos ), 'postes', len( postes ), 'fios', len( fios ) )

json.dump( dict(
	origem = dict( lat = LAT, lon = LON ), regiao = [ X0, Z0, X1, Z1 ],
	relevo = dict( x0 = GX0, z0 = GZ0, passo = PASSO, n = GN, m = GM, h = [ round( v * 100 ) for l in GRADE for v in l ] ),
	ruas = [ dict( id = r[ 'id' ], nome = r[ 'nome' ], classe = r[ 'classe' ], largura = round( r[ 'meia' ] * 2, 2 ), mao = r[ 'mao' ], ponte = r[ 'ponte' ], pontos = [ [ round( x, 2 ), round( z, 2 ) ] for x, z in r[ 'pontos' ] ] ) for r in ruas ],
	pista = [ dict( fora = pol( a ), furos = [ [ [ round( x, 2 ), round( z, 2 ) ] for x, z in list( f.coords )[ : -1 ] ] for f in a.interiors ] ) for a in partes( REGIAO.difference( unary_union( [ q[ 'g' ] for q in quadras ] ) ) ) ],
	quadras = [ dict( tipo = q[ 'tipo' ], g = pol( q[ 'g' ] ), dentro = [ pol( a ) for a in q.get( 'dentro', [] ) ] ) for q in quadras ],
	lotes = [ dict( quadra = L[ 'quadra' ], g = pol( L[ 'g' ] ), a = [ round( v, 3 ) for v in L[ 'a' ] ], b = [ round( v, 3 ) for v in L[ 'b' ] ], n = [ round( v, 4 ) for v in L[ 'n' ] ], rua = L[ 'rua' ], imp = round( L[ 'imp' ], 2 ), com = L[ 'com' ], esq = L[ 'esq' ] ) for L in lotes ],
	miolos = [ dict( quadra = i, g = pol( m ) ) for i, m in miolos ],
	postes = postes, fios = fios,
	marcos = [ dict( id = m[ 'id' ], nome = m[ 'nome' ], g = pol( m[ 'g' ] ) ) for m in MARCOS ],
	areas = [ dict( id = i, tipo = k, valor = v, nome = n, g = pol( a.intersection( REGIAO ) ) ) for i, k, v, n, a in areas_osm if a.intersection( REGIAO ).geom_type == 'Polygon' ],
	canal = [ [ [ round( x, 2 ), round( z, 2 ) ] for x, z in l.coords ] for l in canal if l.intersects( REGIAO ) ],
), open( sys.argv[ 3 ], 'w' ), ensure_ascii = False )

# ---------- desenho para conferir ----------
if len( sys.argv ) > 5:
	from PIL import Image, ImageDraw
	px = 1.7; im = Image.new( 'RGB', ( int( ( X1 - X0 ) * px ), int( ( Z1 - Z0 ) * px ) ), ( 90, 90, 95 ) ); D = ImageDraw.Draw( im )
	T = lambda p: ( ( p[ 0 ] - X0 ) * px, ( p[ 1 ] - Z0 ) * px )
	C = dict( quadra = ( 205, 200, 190 ), canteiro = ( 120, 190, 110 ), praca = ( 150, 210, 120 ), vargas = ( 150, 210, 120 ), igreja = ( 230, 210, 160 ), canal = ( 120, 170, 220 ), trevo = ( 90, 200, 90 ) )
	for q in quadras:
		D.polygon( [ T( p ) for p in q[ 'g' ].exterior.coords ], fill = C[ q[ 'tipo' ] ], outline = ( 60, 60, 60 ) )
	for i, k, v, n, a in areas_osm:
		if k in ( 'leisure', 'natural', 'landuse' ): D.polygon( [ T( p ) for p in a.exterior.coords ], fill = ( 140, 200, 130 ) )
	for i, m in miolos: D.polygon( [ T( p ) for p in m.exterior.coords ], fill = ( 175, 150, 120 ) )
	for L in lotes:
		f = ( 250, 190, 120 ) if L[ 'com' ] else ( 240, 230, 215 )
		if L[ 'esq' ]: f = tuple( int( v * .86 ) for v in f )
		D.polygon( [ T( p ) for p in L[ 'g' ].exterior.coords ], fill = f, outline = ( 110, 80, 60 ) ); D.line( [ T( L[ 'a' ] ), T( L[ 'b' ] ) ], fill = ( 200, 40, 40 ), width = 2 )
	for m in MARCOS: D.polygon( [ T( p ) for p in m[ 'g' ].exterior.coords ], fill = ( 220, 120, 220 ), outline = ( 0, 0, 0 ) )
	for a, b in fios: D.line( [ T( ( postes[ a ][ 'x' ], postes[ a ][ 'z' ] ) ), T( ( postes[ b ][ 'x' ], postes[ b ][ 'z' ] ) ) ], fill = ( 60, 60, 200 ) )
	for p in postes: x, z = T( ( p[ 'x' ], p[ 'z' ] ) ); D.ellipse( [ x - 2, z - 2, x + 2, z + 2 ], fill = ( 0, 0, 220 ) )
	im.save( sys.argv[ 5 ] ); print( im.size )
