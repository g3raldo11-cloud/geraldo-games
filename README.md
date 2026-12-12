# NOME DO JOGO

Jogo 3D de navegador inspirado em aventuras de piratas: frutas com poderes, espadas, uma cidade, ilhas com chefes e o mar para explorar. Tudo em português. Por enquanto só no modo **jogar sozinho** (o online ficou para depois).

Site estático (sem build): HTML + JavaScript em módulos + Three.js (copiado em `lib/`).

## Estado atual
- ✅ Etapa 1 — Menu principal + customização do personagem
- ✅ Etapa 2 — Mundo 3D (cidade, mar, 8 ilhas, barcos), movimento e câmera
- ⏭️ Etapa 3 — Multiplayer online (pulada por enquanto)
- ✅ Etapa 4 — Codebreaker, conquistas, inventário, skins, acessórios, cavalo e salvamento
- ✅ Etapa 5 — Loja de frutas: 33 frutas com 3 poderes cada (Z, X, C); quem come fruta afunda no mar
- ✅ Etapa 6 — Loja de armas (6 armas) e combate
- ✅ Etapa 7 — Inimigos nas ilhas, piratas e marinheiros, navios inimigos e os 8 chefes
- ✅ Etapa 8 — Controles de toque (celular) e qualidade automática

## Controles
| Tecla | O que faz |
|---|---|
| W A S D | andar (Shift corre) |
| Espaço | pular · voando: subir (Ctrl desce) |
| Mouse | olhar e mirar |
| Clique | atacar (segure para continuar) · no barco: canhão |
| Z X C | poderes da fruta |
| Q | poder da skin ou do corpo |
| T | provocar (skin b3nny44) |
| E | falar, lojas e barcos |
| H | chamar ou guardar o cavalo |
| I / K | inventário / conquistas |
| V | câmera (1ª/3ª pessoa) |
| Esc | pausa (e lista de controles) |

No celular aparecem um joystick (metade esquerda da tela), arrastar para olhar (metade direita), botão de pular e os botões de poder. Para testar os controles de toque no computador, abra o jogo com `?toque=1` no endereço.

## Progresso e salvamento
Tudo é salvo sozinho no navegador (`localStorage`): customização, Berries, nível e XP, fruta, códigos resgatados, conquistas, itens e o que está equipado. Inimigos dão Berries e XP; o nível aumenta a vida e o dano. Fora de combate a vida se recupera sozinha. Ao ser derrotado, você volta para a Cidade Portuária (zona segura).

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
- `ferramentas/artefato/` — usado só ao publicar o jogo como artefato do Claude: `lib/` busca na CDN (jsdelivr) o mesmo three.js 0.187.0 de `lib/`, e `js/arquivos.js` tem o endereço de cada modelo 3D (.glb), que vai como asset do artefato. Se o jogo passar a importar outro addon do three.js, crie o arquivo correspondente em `ferramentas/artefato/lib/`; se trocar um .glb, envie de novo e atualize o endereço
- `js/arquivos.js` — endereço dos modelos 3D (no site, a pasta `assets/`)
- `js/mundo/` — terreno, mar, cidade, temas das ilhas, barcos
- `js/jogo.js` — jogador, câmera, controles, combate e minimapa
- `config/progressao.js` — nível, XP, vida, dano e recompensas (equilíbrio do jogo)
- `config/frutas.js` — as 33 frutas e seus poderes (os tipos de poder estão explicados no topo do arquivo)
- `config/armas.js` — loja de armas
- `config/skins.js` — skins, acessórios, veículos e poderes da tecla Q
- `config/conquistas.js` — conquistas
- `config/inimigos.js` — inimigos de cada ilha, piratas, marinheiros e os 8 chefes
- `config/codigos.js` — códigos do Codebreaker (só os hashes)
- `js/combate/` — regras de dano e efeitos, poderes, armas e efeitos visuais
- `js/inimigos.js` — inteligência dos inimigos, chefes, navios e aliados invocados
- `js/ui/` — HUD e painéis (lojas, Codebreaker, inventário, conquistas)
- `js/toque.js` e `js/qualidade.js` — controles de toque e ajuste automático de qualidade

## Códigos do Codebreaker
Os códigos **não** ficam escritos no site: o jogo guarda só o hash SHA-256 de cada um, em `config/codigos.js`. O hash é feito do código em minúsculas, sem espaços nas pontas e com espaços repetidos trocados por um só (então tanto faz digitar maiúsculas ou minúsculas).

Para criar um código novo, gere o hash e acrescente uma linha em `config/codigos.js`:
```bash
python3 -c "import hashlib,sys; t=' '.join(sys.argv[1].lower().split()); print(hashlib.sha256(t.encode()).hexdigest())" "Meu Código Novo"
```
O prêmio pode ser uma skin, um acessório, um veículo ou um corpo (veja os comentários no arquivo), e cada código pode liberar uma conquista.

## Realismo (atualização da Etapa 2)
- `assets/barcos/*.glb`: 4 navios reais (convertidos dos USDZ enviados), configurados em `config/barcos.js` (pirata, pinnace, médio, grande — cada um com velocidade e giro próprios). A textura de madeira com tábuas e faixas de metal do barco pirata tinha marca d'água de banco de imagens e foi trocada por uma desenhada, com o mesmo layout.
- Mar com shader próprio, céu físico (Sky), sombras, névoa, relevo nas ilhas e fachadas de prédios com janelas.

## Personagem (modelo feito no Blender)
- O corpo é o modelo moldável enviado (`Pers.blend`), convertido para `assets/personagem/personagem.glb`: rig simplificado (sem IK) e malha suavizada.
- Tipos de corpo por formas moldáveis (morph targets): **forte** é o modelo original; **normal**, **magro**, **gordo** e **feminino** são variações dele. As medidas de cada tipo ficam em `CORPOS`, no conversor.
- A camisa (manga curta ou longa) e as luvas são pintadas no corpo por máscaras, então as cores continuam personalizáveis; as skins também usam isso para estampas (como o "44"). Calça e botas vêm do modelo.
- Olhos, nariz, boca, orelhas, cabelo e chapéus são montados em `js/personagem.js`, presos ao osso da cabeça e ajustados ao formato dela.
- Depois de editar o `.blend`, gere o GLB de novo:
  ```bash
  pip install bpy
  python ferramentas/converter_personagem.py -- Pers.blend assets/personagem/personagem.glb
  ```
