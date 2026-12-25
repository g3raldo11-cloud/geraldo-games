# LAST HOUSE ONLINE

Jogo de terror em primeira pessoa, no navegador. Uma live. Uma noite. Das 21:30 às 6:00.

Você é o Pablo (o streamer **B3NNY**). Ele faz live a madrugada inteira, conversando com o chat,
enquanto coisas estranhas aparecem pela casa. O chat vê tudo pela webcam e avisa, mas nem todo
mundo no chat fala a verdade.

> **Aviso:** o jogo tem sustos repentinos, luzes piscando, sons altos e distorcidos e fala de saúde
> mental (alucinações, tratamento com psicóloga e remédio). No jogo, o tratamento ajuda o Pablo.
> A primeira tela avisa sobre isso e já deixa **reduzir os flashes**; legendas e volume ficam em
> **Configuração**. O som passa por um limitador para não machucar o ouvido.
>
> Se você estiver passando por um momento difícil, converse com alguém: **CVV, ligue 188** (grátis, 24 horas) ou **cvv.org.br**.

## Onde jogar

- Site: agora tem o jogo refeito, que está em `lasthouse2-fonte`. Esta é a versão anterior; o `npm run build` daqui coloca ela de volta no lugar.
- No Claude: o artefato "LAST HOUSE ONLINE" (o chat com IA funciona sem configurar nada).

## Menu

- **Novo jogo**: começa a noite às 21:30.
- **Continuar**: volta para a última hora salva. O jogo salva sozinho a cada hora cheia, no navegador.
  Sem nada salvo, o botão fica apagado e não funciona.
- **Configuração**: gráficos, volume, legendas, flashes e modo teste.
- **Manual**: os controles e as dicas.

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
| F | sai do PC (escrevendo no chat, segure o F); fora do PC, lanterna do celular |
| Botão direito | aproxima a visão; no chat, para de escrever |
| Esc | pausa |

## O que acontece na noite

- **Bennet**: aparece na janela, no canto do quarto ou atrás da cadeira. O chat avisa onde.
- **Neex**: o entregador de pizza que bate na porta. Dá para acalmar ou fugir.
- **Geraldo**: esconde-esconde pela casa; ele se esconde dentro e atrás dos móveis.
- **Stef**: conversa no chat, faz perguntas e depois vem jogar minijogos no PC.
- **Cavalo**: a cabeça sai da privada; empurre de volta apertando as teclas certas, e não atenda a ligação dele.
- **Dollzita** (semissecreta): só aparece para quem abre o **ROBLOXO** no PC. Você tem 15 segundos para sair do labirinto.
- **Rip Duck** (secreto): mora no **CLIPES DA LIVE**, a rede social do PC. Converse com ele.

## Finais

São três: **normal**, **verdadeiro** e **secreto**. A tela final mostra quantos você já descobriu
(fica salvo no navegador).

## Modo teste

Marque **Modo teste** em **Configuração**:

- **1** Bennet · **2** Neex · **3** Geraldo · **4** Stef · **5** Cavalo · **6** Dollzita · **7** Rip Duck
- **Shift + número** pula direto para a parte perigosa
- **8** vai para as 6:00 (**Shift+8**: final verdadeiro)
- **T** adianta 30 minutos · **0** relógio 10× mais rápido

Uma hora do jogo dura 2 minutos de verdade.

## Chat com IA

O chat da live pode responder qualquer assunto usando o Claude, da Anthropic. Sem IA, o chat usa
mais de 300 respostas prontas.

- **No Claude:** não precisa configurar nada.
- **No site:** a chave da API fica numa função de servidor (Cloudflare Worker), nunca no código do site.
  Veja [servidor/README.md](servidor/README.md).

## Como rodar e gerar o site

Precisa do Node 20 ou mais novo.

```bash
cd lasthouse-fonte
npm install
npm run dev
```

O `npm run build` gera o site na pasta `../lasthouse`.

## Como o jogo carrega

O jogo abre com uns 3,5 MB: o código, a versão pequena de todas as texturas (`assets/mini.bin`), a mesa do PC,
o Pablo e as primeiras falas. O resto (móveis, texturas grandes, vozes e monstros) chega com o jogo já aberto,
na ordem em que a noite precisa, uma coisa por vez.

- Um monstro só entra em cena depois que o corpo dele chegou. Às 6:00 o relógio espera até 60 segundos por quem falta.
- Arquivo que falha é pedido de novo; se não existir, o jogo segue sem ele e avisa no console.
- A ordem é a do `NIVEL`, em `src/mundo/recursos.ts` (junto com a fila de downloads); `src/mundo/chegadas.ts` põe cada coisa em cena.
- **Mudou alguma imagem de `public/assets/texturas`?** Gere o `mini.bin` de novo (precisa do Python com Pillow):

```bash
python3 ferramentas/miniaturas.py
```

## Jogo em um arquivo só

```
npm run build
python3 ferramentas/arquivo_unico.py "LAST HOUSE ONLINE.html"
```

Junta tudo em um HTML de uns 45 MB, que abre direto do computador e sem internet. É o mesmo jogo do site, mas
não se atualiza sozinho, e o save e as configurações dele são separados dos do site.

## Créditos

- Móveis e objetos 3D: Poly Haven (CC0). Texturas: ambientCG (CC0).
- Personagens: Blender com MPFB / MakeHuman (CC0). Moletom do Pablo: "elvs_hooded_sweat_jacket1", de Elvaerwyn (CC-BY).
- Boca dos personagens: malha própria (`boca`, dentro de cada GLB) com cavidade, gengiva, dentes, língua e luz já calculada nos vértices; usa `texturas/boca_cor.webp` e `boca_nor.webp`. O Pablo não tem dentes de propósito.
- O Bennet foi modelado a partir do desenho do criador do jogo. A cabeça do Cavalo e o clipe do Rip Duck são arquivos do criador do jogo.
- ROBLOXO e Dollzita foram feitos para este jogo. O ROBLOXO é uma paródia inventada, sem marca nem som de nenhum jogo de verdade.
- Vozes: Piper TTS (voz pt_BR "faber"). Sons e música: sintetizados pelo próprio jogo.
- Feito com Three.js, TypeScript e Vite.
