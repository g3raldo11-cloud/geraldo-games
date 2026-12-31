# o corpo do BENNET e os amigos que ainda vão aparecer ficam prontos antes, por fora: python3 monta_antes.py <pasta da fonte>
import sys, pathlib
R = pathlib.Path(sys.argv[1])
def troca(arq, *pares):
    p = R / arq; s = p.read_text()
    for a, b in pares:
        n = s.count(a); assert n == 1, f'{arq}: achei {n} vezes: {a[:90]!r}'
        s = s.replace(a, b)
    p.write_text(s)
troca('src/jogo/imagem.js', ("\tdesenha() { this.linha.render(); }\n", """\tdesenha() { this.linha.render(); }
	/** deixa pronto o que ainda vai aparecer, sem parar a luta. Tem que ser no alvo da passada: em outro, a placa de vídeo monta tudo de novo na hora em que a coisa aparece */
	prepara( coisa ) {

		const r = this.r, p = this.passe, alvo = r.getRenderTarget(), mrt = r.getMRT(), via = coisa.visible, fora = []; coisa.visible = true; coisa.traverse( o => { if ( o.frustumCulled ) { o.frustumCulled = false; fora.push( o ); } } );
		try { r.setRenderTarget( p.renderTarget ); r.setMRT( p.getMRT() ); return r.compileAsync( coisa, p.camera, p.scene ); } finally { r.setRenderTarget( alvo ); r.setMRT( mrt ); coisa.visible = via; for ( const o of fora ) o.frustumCulled = true; }

	}
"""))
# o B3NNY vira BENNET no especial, que é o último passo do tutorial
troca('src/jogo/principal.js', ("avisa( 'fim', .1 )( 1 ); quadro( 1 / 60 );", "avisa( 'fim', .1 )( 1 ); quadro( 1 / 60 ); for ( const x of Object.values( M.poderes.r?.trazidos ?? {} ) ) imagem.prepara( x.grupo ).catch( e => console.warn( 'corpo não ficou pronto antes:', e ) );"))
print('corpo de reserva pronto antes')
