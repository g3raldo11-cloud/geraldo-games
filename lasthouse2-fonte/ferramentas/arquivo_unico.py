# Junta o jogo pronto num arquivo HTML só, que abre direto do computador e sem internet:
#   SAIDA=/tmp/lho2 npm run build && python3 ferramentas/arquivo_unico.py /tmp/lho2 destino.html
# Cada arquivo vai em base64 dentro de um <script type="text/plain">, e um remendo pequeno faz o fetch do
# jogo ler dali. O jogo não sabe a diferença.
import base64, os, re, sys

FONTE, DESTINO = sys.argv[1], sys.argv[2]
FORA = re.compile(r'(^index\.html$|\.js$|\.css$|^assets/menu/|\.mp4$)')  # vão de outro jeito; o clipe vai só em webm

REMENDO = '''<script>
// Arquivo único: tudo o que o jogo pediria à internet já está nesta página, em base64.
(function () {
  function achar(u) { return typeof u === 'string' && u.slice(0, 2) === './' ? document.getElementById('arq:' + u.slice(2).split('?')[0]) : null; }
  function abrir(e) {
    var t = e.textContent;
    if (Uint8Array.fromBase64) return Uint8Array.fromBase64(t);
    var s = atob(t), b = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b;
  }
  var buscar = window.fetch.bind(window);
  window.fetch = function (u, o) {
    var e = achar(u);
    return e ? new Promise(function (r) { r(new Response(abrir(e))); }) : buscar(u, o);
  };
  var src = Object.getOwnPropertyDescriptor(HTMLSourceElement.prototype, 'src');
  Object.defineProperty(HTMLSourceElement.prototype, 'src', { configurable: true, enumerable: true, get: src.get, set: function (u) {
    var e = achar(u);
    src.set.call(this, e ? URL.createObjectURL(new Blob([abrir(e)], { type: 'video/webm' })) : u);
  } });
})();
</script>'''


def ler(nome, modo='rb'):
    with open(os.path.join(FONTE, nome), modo, **({} if 'b' in modo else {'encoding': 'utf-8'})) as f:
        return f.read()


def b64(nome):
    return base64.b64encode(ler(nome)).decode()


def trocar(texto, padrao, novo):
    r, n = re.subn(padrao, lambda m: novo(m), texto, flags=re.S)
    assert n, 'não achei ' + padrao
    return r


pagina = ler('index.html', 'r')
codigo = []
# o aviso de "página velha" é do site; aqui não há o que baixar de novo
pagina = trocar(pagina, r'<script>\s*// Página antiga.*?</script>', lambda m: REMENDO)
pagina = trocar(pagina, r'\s*<link rel="preload"[^>]*>', lambda m: '')
pagina = trocar(pagina, r'<link rel="stylesheet"[^>]*href="\./([^"]+)"[^>]*>', lambda m: '<style>\n' + ler(m[1], 'r') + '</style>')
pagina = trocar(pagina, r'\s*<script type="module"[^>]*src="\./([^"]+)"[^>]*></script>', lambda m: codigo.append(ler(m[1], 'r')) or '')
pagina = trocar(pagina, r'src="\./(assets/menu/[^"]+\.webp)"', lambda m: f'src="data:image/webp;base64,{b64(m[1])}"')
assert len(codigo) == 1 and '<!--' not in codigo[0], 'o código mudou de forma'

arquivos = sorted(os.path.relpath(os.path.join(d, f), FONTE).replace(os.sep, '/') for d, _, fs in os.walk(FONTE) for f in fs)
dentro = [a for a in arquivos if not FORA.search(a)]
dados = '\n'.join(f'<script type="text/plain" id="arq:{a}">{b64(a)}</script>' for a in dentro)
fim = pagina.rindex('</body>')
pagina = pagina[:fim] + dados + '\n<script type="module">\n' + codigo[0].replace('</script', '<\\/script') + '\n</script>\n' + pagina[fim:]
with open(DESTINO, 'w', encoding='utf-8', newline='\n') as f:
    f.write(pagina)
print(f'{DESTINO}: {len(dentro)} arquivos dentro, {os.path.getsize(DESTINO) / 1e6:.1f} MB')
