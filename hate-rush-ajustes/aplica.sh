# bash aplica.sh <pasta do jogo montado>: copia o celular.js e chama ele nas duas páginas, antes do jogo
set -e; D="${1:?pasta}"; A="$(cd "$(dirname "$0")" && pwd)"; cp "$A/celular.js" "$D/celular.js"
for p in index jogo; do grep -q 'celular.js' "$D/$p.html" || sed -i '0,/<title>/s#<title>#<script src="./celular.js"></script>\n\t<title>#' "$D/$p.html"; grep -c 'celular.js' "$D/$p.html"; done
