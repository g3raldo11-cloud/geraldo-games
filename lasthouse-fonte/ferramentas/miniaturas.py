# Junta uma versão pequena de cada textura num arquivo só (public/assets/mini.bin).
# O jogo abre com elas e troca pelas grandes conforme chegam. Rode de novo se mudar algo em texturas/:
#   python3 ferramentas/miniaturas.py      (precisa do Pillow)
# Formato: u32 com o tamanho do índice, índice em JSON {caminho: [início, tamanho]}, depois os WebP.
import io, json, os, struct
from PIL import Image

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'assets')
LADO = {'cor': 256, 'nor': 128, 'orm': 128}

indice, dados = {}, b''
for nome in sorted(os.listdir(os.path.join(RAIZ, 'texturas'))):
    if not nome.endswith('.webp'):
        continue
    im = Image.open(os.path.join(RAIZ, 'texturas', nome)).convert('RGB')
    lado = LADO.get(nome[:-5].rsplit('_', 1)[-1], 256)
    k = lado / max(im.size)
    im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
    b = io.BytesIO()
    im.save(b, 'WEBP', quality=72, method=6)
    indice['texturas/' + nome] = [len(dados), b.tell()]
    dados += b.getvalue()
cab = json.dumps(indice, separators=(',', ':')).encode()
with open(os.path.join(RAIZ, 'mini.bin'), 'wb') as f:
    f.write(struct.pack('<I', len(cab)) + cab + dados)
print(len(indice), 'texturas,', (4 + len(cab) + len(dados)) // 1024, 'KB')
