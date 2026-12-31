# HATE RUSH Perdizes

Jogo de luta e ritmo no navegador, passado em Perdizes, Minas Gerais. Os golpes acertam mais forte quando caem na batida da música, e a cidade inteira pulsa junto.

Já dá para jogar:

- **Escolher** entre os 12 personagens em 3D, com ficha, poderes e luz de três horários
- **Aprender** no tutorial, que aparece logo depois da escolha
- **Lutar** nas ruas de Perdizes, feitas com o mapa de verdade da cidade
- **Jogar a missão 1**, Monumento das perdizes, sozinho ou com dois amigos do elenco

Ainda falta: a história da abertura e as missões 2 a 30.

## Abrir no computador

Precisa do [Node.js](https://nodejs.org) 20.19 ou mais novo.

```
npm install
npm run dev
```

O navegador abre sozinho. Funciona melhor no Chrome, no Edge ou no Safari atuais, que têm WebGPU. Sem WebGPU o jogo usa WebGL2.

Para gerar a versão de colocar na internet: `npm run build`. Ela sai na pasta `dist` e roda em qualquer hospedagem de site, até dentro de uma subpasta.

## Celular

O jogo percebe que é celular e troca sozinho para corpos, texturas e efeitos mais leves, com botões na tela. Na tela de personagens, em cima do Jogar, dá para escolher os gráficos: Batata, Baixo, Médio, Alto ou Ultra. O indicado para o aparelho já vem marcado. Jogue com o aparelho deitado. Para ficar em tela cheia no iPhone, abra no Safari, toque em Compartilhar e em Adicionar à Tela de Início. No Android, toque em Instalar aplicativo no menu do Chrome.

## Controles da luta

| O que fazer | Teclado e mouse | Controle | Celular |
|---|---|---|---|
| Andar | W A S D | direcional esquerdo | direcional na tela |
| Olhar | mouse | direcional direito | arraste do lado direito |
| Golpe leve | clique | X | LEVE |
| Golpe pesado | botão direito | Y | PESADO |
| Pular | Espaço | A | PULO |
| Esquivar | Shift | B | ESQUIVA |
| Defender | F | LB | DEFESA |
| Poderes | 1 a 5 | RB + A, B, X, Y, LB | botões dos poderes |
| Especial, com o HYPE cheio | R | L3 + R3 | botão do especial |
| Chamar os amigos | Q e E | direcional para os lados | botões com o rosto deles |
| Pausar | Esc | Start | botão de pausa |

A pausa mostra todos os comandos e deixa refazer o tutorial.

## Controles da tela de personagens

| O que fazer | Computador | Celular |
|---|---|---|
| Escolher personagem | clique na grade ou setas | toque na grade |
| Girar | arraste | arraste |
| Chegar perto | roda do mouse ou duplo clique | pinça |
| Ver cada poder | 1 a 5 e R | toque no poder |
| Virar BENNET ou Gigachad | R ou o botão do cartaz | botão do cartaz |

## Onde fica cada coisa

- `index.html` e `src/elenco`: a tela de personagens, os corpos e os materiais. Nomes, status, poderes e falas ficam em `dados.js`
- `jogo.html` e `src/jogo`: luta, ritmo, música, câmera, missão, tutorial e tela de jogo
- `src/cidade`: Perdizes montada a partir do OpenStreetMap
- `src/poderes`: os poderes de cada personagem
- `src/inimigos`: os haters e os chefes
- `public/assets`: modelos, texturas e sons
- `public/licencas.txt` e `public/licencas`: licenças de tudo o que foi usado

Os rostos são inventados. Nenhum personagem copia uma pessoa real.
