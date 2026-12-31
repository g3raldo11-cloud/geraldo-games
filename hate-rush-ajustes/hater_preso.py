# o hater não nasce mais do outro lado de um muro baixo, e quem fica preso reaparece perto: python3 hater_preso.py <pasta da fonte>
import sys, pathlib
R = pathlib.Path(sys.argv[1])
def troca(arq, *pares):
    p = R / arq; s = p.read_text()
    for a, b in pares:
        n = s.count(a); assert n == 1, f'{arq}: achei {n} vezes: {a[:90]!r}'
        s = s.replace(a, b)
    p.write_text(s)
troca('src/jogo/mundo.js',
  ("const J = this.jogador, C = this.cidade; w.set( J.pos.x, J.pos.y + 1, J.pos.z ); for ( let t = 0; t < 16; t ++ ) {", "const J = this.jogador, C = this.cidade; let reserva = null; w.set( J.pos.x, J.pos.y + 1, J.pos.z ); for ( let t = 0; t < 16; t ++ ) {"),
  ("Math.abs( C.chao( saida.x, saida.z, J.pos.y + 1.5 ) - J.pos.y ) < 1.4 ) break; }", "Math.abs( C.chao( saida.x, saida.z, J.pos.y + 1.5 ) - J.pos.y ) < 1.4 ) { if ( this.reta( saida, J.pos ) ) { reserva = null; break; } reserva ??= saida.clone(); } }"),
  ("\t\tsaida.y = C.chao( saida.x, saida.z, J.pos.y + 1.5 ); return saida;\n\n\t}\n", "\t\tif ( reserva ) saida.copy( reserva ); saida.y = C.chao( saida.x, saida.z, J.pos.y + 1.5 ); return saida;\n\n\t}\n\t/** dá para ir andando de um ponto ao outro em linha reta? Banco, mureta e degrau alto contam como parede */\n\treta( de, ate ) { const C = this.cidade, n = Math.ceil( Math.hypot( ate.x - de.x, ate.z - de.z ) / .4 ), p = new THREE.Vector3(); let y = C.chao( de.x, de.z, ate.y + 1.5 ); for ( let i = 1; i < n; i ++ ) { const k = i / n; p.set( de.x + ( ate.x - de.x ) * k, y, de.z + ( ate.z - de.z ) * k ); if ( C.empurra( p, .3, 1.7 ) ) return false; y = C.chao( p.x, p.z, y + .5 ); } return Math.abs( y - ate.y ) < 1; }\n"))
troca('src/inimigos/hater.js',
  ("q *= this.T.rapido ?? 1; const lado = ", "q *= this.T.rapido ?? 1;\n\t\tif ( ! ( q > 0 ) || this.chefe || ! this.bateu || Math.abs( D - ( this.parouD ?? - 9 ) ) > .3 ) { this.parouD = D; this.parouEm = M.t; } else if ( M.t - this.parouEm > 2.2 ) { this.parouEm = M.t; M.fx.pixels( this.pos, 1.7, this.cor, 20 ); this.pos.copy( M.ponto( Math.max( 4, Math.min( 6, fica ) ) ) ); M.fx.pixels( this.pos, 1.7, this.cor, 24 ); M.som( 'quebra', { pos: this.pos, volume: .4, tom: 6 } ); return; } // preso atrás de um banco ou de uma mureta: reaparece perto\n\t\tconst lado = "))
print('hater preso resolvido')
