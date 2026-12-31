# tira os dois amigos da luta: python3 sem_amigos.py <pasta da fonte>
import sys, re, pathlib
R = pathlib.Path(sys.argv[1])
def troca(arq, *pares):
    p = R / arq; s = p.read_text()
    for a, b in pares:
        n = s.count(a); assert n == 1, f'{arq}: achei {n} vezes: {a[:90]!r}'
        s = s.replace(a, b)
    p.write_text(s)
def corta(arq, ini, fim, novo=''):
    p = R / arq; s = p.read_text(); assert s.count(ini) == 1 and s.count(fim) == 1, (arq, s.count(ini), s.count(fim))
    i, j = s.index(ini), s.index(fim); assert i < j; p.write_text(s[:i] + novo + s[j:])

P = 'src/jogo/principal.js'
troca(P, ("import { Turma, DUPLAS } from './parceiros.js';\n", ''),
  ("M.turma = new Turma( M ); M.acao = a => { if ( a.startsWith( 'parceiro' ) ) M.turma.chama( + a.slice( - 1 ) - 1 ); }; ", ''),
  ('trocaDupla: () => turmaVem && chegaTurma(), ', ''),
  ("/** os amigos só chegam depois do tutorial, para não roubar a vez de quem está aprendendo */\nlet turmaVem = false; const juntaTurma = () => { if ( turmaVem || Q.has( 'so' ) ) return; turmaVem = true; chegaTurma(); };\n", ''),
  ('function missao( n ) { recomeca(); juntaTurma(); ', 'function missao( n ) { recomeca(); '), ('function livre() { recomeca(); juntaTurma(); ', 'function livre() { recomeca(); '))
corta(P, '// ───────────── parceiros: baixam', '// ───────────── roteiros: missão')

P = 'src/jogo/paineis.js'
troca(P, ("import { DUPLAS } from './parceiros.js';\n", ''), (" [ 'dupla', 'Parceiros' ],", ''), (" [ '← →', 'chamar os amigos' ],", ''), (" [ 'Q E', 'chamar os amigos' ],", ''), ('figurinhas, parceiros, opções', 'figurinhas, opções'))
corta(P, '\tdupla( f, id ) {', '\t/** no computador a luta fica limpa')

troca('src/jogo/figurinhas.js', ("\tdupla: { nome: 'Dupla Afiada', faz: 'Os parceiros voltam em 12 batidas', preco: 260 },\n", ''), ("\tget recarga() { return this.usadas.has( 'dupla' ) ? 12 : 16; }\n", ''))
# quem já tinha comprado a figurinha dos amigos recebe as moedas de volta
troca('src/jogo/progresso.js', ("catch { /* guardado estragado: começa do zero */ } }", "catch { /* guardado estragado: começa do zero */ } if ( d.figurinhas.dupla ) { d.moedas += 260; delete d.figurinhas.dupla; } d.usadas = d.usadas.filter( x => x !== 'dupla' ); }"))
troca('src/elenco/dados.js', ("'Cura 15% da vida de DAVI ANGEL e dos parceiros.'", "'Cura 15% da vida de DAVI ANGEL.'"), ("Levanta parceiros caídos, e cada golpe solta um raio de sol.", "A vida volta a cada batida, e cada golpe solta um raio de sol."))
troca('src/inimigos/dados.js', ("'Golpe pesado ou parceiro quebra o escudo'", "'Golpe pesado ou poder quebra o escudo'"))
print('amigos fora')
