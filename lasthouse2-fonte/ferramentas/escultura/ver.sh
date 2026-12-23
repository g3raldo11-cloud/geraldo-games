#!/bin/bash
# compila uma escultura e junta as três prévias numa imagem: ver.sh bennet cabeca [barro]
set -e
cd "$(dirname "$0")"
SAI="${SAIDA:-/tmp/claude-0/s/794498892558/scratchpad/r2/prev}"
mkdir -p "$SAI"
g++ -O3 -march=native -ffast-math -fopenmp -std=c++20 -DESTAMPAS="\"$PWD/estampas\"" -o "$SAI/$1" "$1.cpp"
"$SAI/$1" previa "$SAI" "$2" $3
convert "$SAI/$2"0.ppm "$SAI/$2"1.ppm "$SAI/$2"2.ppm +append -quality 90 "$SAI/$1_$2.jpg"
echo "$SAI/$1_$2.jpg"
