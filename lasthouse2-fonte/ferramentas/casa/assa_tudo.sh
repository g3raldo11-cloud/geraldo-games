#!/bin/bash
# assa_tudo.sh <blender> <pasta das peças> <pasta das luzes> <trabalhos...>
B="$1"; W="$2"; L="$3"; shift 3; E="$(cd "$(dirname "$0")" && pwd)"
for t in "$@"; do "$B" -b --python "$E/assa.py" -- "$W" "$L/$t.json" 2>&1 | grep "assada\|limpa\|Error\|Traceback\|virada\|line " | grep -v mpfb > "$L/fim_$t.txt"; done
echo pronto > "$L/fim_tudo.txt"
