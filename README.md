# NOME DO JOGO

Jogo 3D de navegador (multiplayer online) inspirado em aventuras de piratas: frutas com poderes, espadas, uma cidade e o mar para explorar. Tudo em português.

Site estático (sem build): HTML + JavaScript em módulos + Three.js (copiado em `lib/`).

## Estado atual
- ✅ Etapa 1 — Menu principal + customização do personagem
- ✅ Etapa 2 — Mundo 3D (cidade, mar, 8 ilhas, barcos), movimento e câmera

## Como testar localmente
```bash
python3 -m http.server 8000   # depois abra http://localhost:8000
```

## Onde editar
- `config/jogo.js` — nome do jogo
- `config/personagem.js` — opções da customização
- `config/ilhas.js` — ilhas (posição, nível recomendado, chefe)
- `js/personagem.js` — construtor do personagem 3D
- `js/mundo/` — terreno, mar, cidade, temas das ilhas, barcos
- `js/jogo.js` — jogador, câmera, HUD e minimapa
