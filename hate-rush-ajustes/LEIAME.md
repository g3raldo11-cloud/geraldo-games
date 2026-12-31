# Ajustes do HATE RUSH deste site

A pasta `hate-rush/` é o jogo já montado. O código dele fica no branch `claude/ecstatic-gauss-rop9nj`, que não tem estes ajustes.
Antes de trocar o jogo por uma versão mais nova, aplique os quatro primeiros na cópia do código, monte, e passe o último na pasta montada:

```bash
for x in sem_amigos monta_antes hater_preso carrega_rapido; do python3 $x.py <pasta do código> || break; done
bash aplica.sh <pasta do jogo montado> <pasta do código>
```

- `sem_amigos.py`: tira os dois amigos que chegavam depois do tutorial, e devolve as 260 moedas de quem comprou a figurinha deles.
- `monta_antes.py`: prepara o corpo do BENNET antes de ele aparecer, para a imagem não parar no especial do B3NNY.
- `hater_preso.py`: o hater não nasce mais do outro lado de uma mureta; se ficar preso, reaparece perto.
- `carrega_rapido.py`: faz o jogo abrir mais rápido (veja abaixo).
- `aplica.sh`: põe nas duas páginas o `celular.js` (abre em celular simples ou com navegador antigo, e reabre mais leve se a página cair) e o `cedo.js` (baixa tudo de uma vez), e copia a luz pronta de `luz/`.

Os quatro primeiros param com um aviso se o trecho que eles trocam mudou.

## O que faz o jogo abrir rápido

- **Tudo é baixado ao mesmo tempo.** O `cedo.js` roda antes do jogo e já pede os arquivos da página.
- **O menu adianta a luta.** Enquanto a pessoa escolhe, os arquivos da luta vão chegando. Com internet fraca ou economia de dados ligada, isso não acontece.
- **O que já veio fica no aparelho.** Cada arquivo tem uma marca feita do conteúdo (`cedo.py`). Atualizar o jogo só faz baixar de novo o que mudou.
- **A placa de vídeo prepara os efeitos em paralelo**, num quadro de ensaio que não aparece.
- **A luta abre com a rua leve.** No computador, as texturas grandes entram com o jogo já rodando.
- **A luz da praça já vem calculada** em `luz/`. Se a praça do menu mudar, faça de novo com `node assa_luz.mjs <endereço> <pasta de saída>`, numa montagem de teste que tenha `window.__menu`. Sem esses arquivos o jogo calcula na hora, como antes.
