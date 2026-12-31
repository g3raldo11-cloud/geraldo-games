# Ajustes do HATE RUSH deste site

A pasta `hate-rush/` é o jogo já montado. O código dele fica no branch `claude/ecstatic-gauss-rop9nj`, que não tem estes ajustes.
Antes de trocar o jogo por uma versão mais nova, aplique os três primeiros na cópia do código, monte, e passe o último na pasta montada:

```bash
python3 sem_amigos.py <pasta do código> && python3 monta_antes.py <pasta do código> && python3 hater_preso.py <pasta do código>
bash aplica.sh <pasta do jogo montado>
```

- `sem_amigos.py`: tira os dois amigos que chegavam depois do tutorial, e devolve as 260 moedas de quem comprou a figurinha deles.
- `monta_antes.py`: prepara o corpo do BENNET antes de ele aparecer, para a imagem não parar no especial do B3NNY.
- `hater_preso.py`: o hater não nasce mais do outro lado de uma mureta; se ficar preso, reaparece perto.
- `aplica.sh`: põe o `celular.js` nas duas páginas. Ele faz o jogo abrir em celular simples ou com navegador antigo, e reabrir mais leve se a página cair.

Os três primeiros param com um aviso se o trecho que eles trocam mudou.
