# praca-leve.py : texturas da praça em 512 pontos, para o celular. Escreve em public/assets/tex/p e public/assets/mod/p
import glob, os
from PIL import Image
R = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', 'public', 'assets' ); total = 0
for base in ( 'tex', 'mod' ):
	raiz = os.path.join( R, base )
	for f in sorted( glob.glob( raiz + '/**/*.webp', recursive=True ) ):
		rel = os.path.relpath( f, raiz )
		if rel.startswith( 'p' + os.sep ): continue
		i = Image.open( f ); i = i.convert( 'RGBA' if i.mode in ( 'RGBA', 'LA', 'P' ) else 'RGB' ); k = 512 / max( i.size )
		if k < 1: i = i.resize( ( max( 1, round( i.width * k ) ), max( 1, round( i.height * k ) ) ), Image.LANCZOS )
		o = os.path.join( raiz, 'p', rel ); os.makedirs( os.path.dirname( o ), exist_ok=True ); i.save( o, quality=78, method=6, exact=True ); total += os.path.getsize( o )
print( 'texturas pequenas da praça:', total // 1024, 'KB' )
