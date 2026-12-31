# bash aplica.sh <pasta do jogo montado> <pasta da fonte>: põe o celular.js e o cedo.js nas duas páginas, antes do jogo, e a luz pronta da praça em assets/luz
set -e; D="$(cd "${1:?pasta montada}" && pwd)"; F="$(cd "${2:?pasta da fonte}" && pwd)"; A="$(cd "$(dirname "$0")" && pwd)"; cp "$A/celular.js" "$D/celular.js"
mkdir -p "$D/assets/luz"; cp "$A"/luz/*.webp "$D/assets/luz/"
for p in index jogo; do grep -q 'celular.js' "$D/$p.html" || sed -i '0,/<title>/s#<title>#<script src="./celular.js"></script>\n\t<title>#' "$D/$p.html"; done
T="$(mktemp -d)"; (cd "$F" && node_modules/.bin/rolldown src/cedo.js -f iife -m -p browser -o "$T/cedo.js" >/dev/null); python3 "$A/cedo.py" "$D" "$T/cedo.js"; rm -f "$T/cedo.js"; rmdir "$T"
