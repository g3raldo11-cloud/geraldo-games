# LAST HOUSE ONLINE

O LAST HOUSE ONLINE refeito do zero: casa nova, monstros novos, luz nova. Uma live. Uma noite. Das 21:30 às 6:00.

Você é o Pablo (o streamer **B3NNY**). Ele faz live a madrugada inteira enquanto coisas estranhas aparecem pela casa.
O chat vê tudo pela webcam e avisa, mas nem todo mundo no chat fala a verdade.

> **Aviso:** o jogo tem sustos repentinos, luzes piscando, sons altos e distorcidos e fala de saúde
> mental (alucinações, tratamento com psicóloga e remédio). No jogo, o tratamento ajuda o Pablo.
> A primeira tela avisa sobre isso e já deixa **reduzir os flashes**. O som passa por um limitador,
> menos num trecho: a música do clipe do Rip Duck toca **no volume máximo, sem limitador**. Comece com o volume do computador baixo.
>
> Se você estiver passando por um momento difícil, converse com alguém: **CVV, ligue 188** (grátis, 24 horas) ou **cvv.org.br**.

Joga no navegador, num computador com teclado e mouse: **https://g3raldo11-cloud.github.io/geraldo-games/lasthouse/**

Ela também vira um arquivo HTML só, que abre com dois cliques e sem internet. A versão anterior do jogo está em `lasthouse-fonte`.

## Controles

| Tecla | O que faz |
|---|---|
| Mouse | olha |
| Clique | interage (portas, interruptores, objetos, telas do PC) |
| WASD | anda (de pé) |
| Shift | corre |
| E | vira a cadeira para o PC |
| Q | toma o remédio (está na mesa do PC) |
| Enter (no PC) | escreve no chat |
| M | liga o microfone |
| F | sai do PC (escrevendo no chat, segure o F); de pé, liga e desliga a luz da câmera |
| Botão direito | aproxima a visão; no chat, para de escrever |
| Esc | pausa |

## A novidade: o atraso da live

Toda live tem um atraso. Esta começa com 3 segundos. Durante a madrugada ele diminui, chega a zero e fica
**negativo**: a webcam passa a mostrar o que **ainda vai acontecer**. Quem olha para ela vê o monstro antes de ele chegar.

## O que acontece na noite

- **Bennet**: aparece na janela, no canto do quarto ou atrás da cadeira. O chat avisa onde.
- **Neex**: o entregador de pizza que bate na porta. Dá para acalmar ou fugir pela mata.
- **Geraldo**: esconde-esconde pela casa. Se o tempo acaba, quem acha é ele.
- **Stef**: conversa no chat, faz perguntas e depois vem jogar minijogos no PC.
- **Cavalo**: a cabeça sai da privada; empurre de volta apertando as teclas certas (3 no Fácil, 5 no Médio, 11 no Difícil), e não atenda a ligação dele.
- **Dollzita** (semissecreta): só aparece para quem abre o **ROBLOXO** no PC. São 15 segundos para sair do labirinto.
- **Rip Duck** (secreto): mora no **CLIPES DA LIVE**. Converse com ele. O patinho da mesa é dele.

Entre uma visita e outra tem os **sustos à toa**: a luz pisca e o Bennet aparece, a cara dele vem do nada, ou a casa mexe
sozinha. No caminho do banheiro ele sempre aparece. Nenhum deles mata.

**Novo jogo** pergunta o modo: **Fácil**, **Médio** ou **Difícil**. Muda a quantidade e o tempo das teclas do cavalo e a pressa do Bennet.

São três finais: **normal**, **verdadeiro** e **secreto**.

## Modo teste

Marque **Modo teste** em **Configuração**:

- **1** Bennet · **2** Neex · **3** Geraldo · **4** Stef · **5** Cavalo · **6** Dollzita · **7** Rip Duck · **9** sustos à toa
- **Shift + número** pula direto para a parte perigosa
- **8** vai para as 6:00 (**Shift+8**: final verdadeiro)
- **T** adianta 30 minutos · **0** relógio 10× mais rápido

Uma hora do jogo dura 2 minutos de verdade.

## Como rodar, publicar e gerar o arquivo

Precisa do Node 20 ou mais novo e do Python 3.

```bash
cd lasthouse2-fonte
npm install
npm run dev
```

A versão do site é a pasta `lasthouse`, na raiz do repositório:

```bash
SAIDA=../lasthouse npm run build
```

O arquivo que abre sem internet:

```bash
SAIDA=/tmp/lho2 npm run build
python3 ferramentas/arquivo_unico.py /tmp/lho2 "LAST HOUSE ONLINE.html"
```

## Como foi feito

- **Casa** (`ferramentas/casa`): modelada no Blender. A luz de cada lâmpada, da tela, da lua e do sol é calculada antes
  e guardada em canais separados (`public/assets/casa/luz_*.bin`); o jogo só soma os canais. Por isso não há luz nem
  sombra calculada na hora, e o jogo fica leve. `src/mundo/fontes.ts` diz o que é cada canal.
- **Abrir depressa**: pela internet o jogo abre com uns 4 MB (o quarto, com imagens pequenas, e o Pablo). As imagens
  grandes, o resto da casa, o quintal, as vozes e os monstros chegam com o jogo já aberto (`NIVEL` em
  `src/mundo/recursos.ts`). Quem mexer na casa roda `ferramentas/casa/reparte.py` depois do `empacota.py`.
- **Monstros** (`ferramentas/escultura`): esculpidos por programa (formas, detalhe, pintura e esqueleto) e montados em GLB.
- **Imagem**: tudo é visto por uma câmera. Sentado, a tela é a da live; de pé, é a CAM 2, na cabeça do Pablo.
- **Eventos** em `src/eventos`, noite e finais em `src/jogo`, chat em `src/chat`.
- `casa.html` abre só a casa, para conferir a luz (`npm run dev` e `/casa.html`).

## Créditos

- Casa e móveis feitos para este jogo; parte dos objetos vem do Poly Haven (CC0) e as texturas são do Poly Haven e do ambientCG (CC0).
- Pablo: Blender com MPFB / MakeHuman (CC0). Moletom: "elvs_hooded_sweat_jacket1", de Elvaerwyn (CC-BY).
- Monstros esculpidos para este jogo, a partir das ideias do criador dele. O clipe do Rip Duck é um arquivo do criador.
- ROBLOXO e Dollzita foram feitos para este jogo. O ROBLOXO é uma paródia inventada, sem marca nem som de nenhum jogo de verdade.
- Vozes: Piper TTS (voz pt_BR "faber"). Sons e música: sintetizados pelo próprio jogo.
- Feito com Three.js, TypeScript e Vite.
