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
- `js/personagem.js` — personagem 3D (carrega o modelo, monta rosto, cabelo e chapéus, faz a pose)
- `ferramentas/converter_personagem.py` — converte o modelo do Blender para o jogo
- `js/mundo/` — terreno, mar, cidade, temas das ilhas, barcos
- `js/jogo.js` — jogador, câmera, HUD e minimapa

## Realismo (atualização da Etapa 2)
- `assets/barcos/*.glb`: 4 navios reais (convertidos dos USDZ enviados), configurados em `config/barcos.js` (pirata, pinnace, médio, grande — cada um com velocidade e giro próprios).
- Mar com shader próprio, céu físico (Sky), sombras, névoa, relevo nas ilhas e fachadas de prédios com janelas.

## Personagem (modelo feito no Blender)
- O corpo é o modelo moldável enviado (`Pers.blend`), convertido para `assets/personagem/personagem.glb`: rig simplificado (sem IK) e malha suavizada.
- Tipos de corpo por formas moldáveis (morph targets): **forte** é o modelo original; **normal**, **magro** e **gordo** são variações dele. As medidas de cada tipo ficam em `CORPOS`, no conversor.
- A camisa é pintada no tronco por uma máscara, então a cor dela continua personalizável. Calça e botas vêm do modelo.
- Olhos, nariz, boca, orelhas, cabelo e chapéus são montados em `js/personagem.js`, presos ao osso da cabeça e ajustados ao formato dela.
- Depois de editar o `.blend`, gere o GLB de novo:
  ```bash
  pip install bpy
  python ferramentas/converter_personagem.py -- Pers.blend assets/personagem/personagem.glb
  ```
