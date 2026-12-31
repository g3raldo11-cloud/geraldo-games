# python3 cedo.py <pasta montada> <cedo montado>: marca cada arquivo pelo conteúdo, junta com o cedo.js e chama ele nas duas páginas, antes do jogo
import hashlib, json, pathlib, re, sys
D = pathlib.Path(sys.argv[1]); A = D / 'assets'; codigo = pathlib.Path(sys.argv[2]).read_text()
PASTAS = ['ceu', 'cidade', 'elenco', 'inimigos', 'jogo', 'luz', 'mod', 'poderes', 'tex']  # tudo o que o jogo pede por fetch; tela/ é da página
marcas = {f.relative_to(A).as_posix(): hashlib.sha256(f.read_bytes()).hexdigest()[:10] for p in PASTAS for f in sorted((A / p).rglob('*')) if f.is_file()}
s = 'self.__marcas=' + json.dumps(marcas, separators=(',', ':')) + ';' + codigo
nome = 'cedo-' + hashlib.sha256(s.encode()).hexdigest()[:8] + '.js'
for velho in A.glob('cedo-*.js'): velho.unlink()
(A / nome).write_text(s)
for pag, qual in (('index', 'menu'), ('jogo', 'luta')):
    p = D / f'{pag}.html'; h = re.sub(r'\n[^\n]*<!--cedo-->[^\n]*', '', p.read_text()); l = [f'<script src="./assets/{nome}" data-pagina="{qual}"></script>']
    for css in re.findall(r'href="\./assets/([^"]+\.css)"', h):  # a letra do título vem junto com o resto, em vez de esperar o estilo
        l += [f'<link rel="preload" as="font" type="font/woff2" crossorigin href="./assets/{x}">' for x in re.findall(r'archivo-latin-wdth-normal-[\w-]+\.woff2', (A / css).read_text())]
    if qual == 'luta':  # as partes que a luta sempre usa
        js = (A / re.search(r'src="\./assets/(jogo-[\w-]+\.js)"', h)[1]).read_text(); l += [f'<link rel="modulepreload" crossorigin href="./assets/{x}">' for x in dict.fromkeys(re.findall(r'\b((?:cidade|inimigos|poderes)-[\w-]{8}\.js)', js))]
    assert h.count('<title>') == 1; p.write_text(h.replace('\n\t<title>', ''.join(f'\n\t{x}<!--cedo-->' for x in l) + '\n\t<title>')); print(pag, len(l), 'linhas antes do jogo')
print(nome, round((A / nome).stat().st_size / 1e3), 'KB,', len(marcas), 'arquivos marcados')
