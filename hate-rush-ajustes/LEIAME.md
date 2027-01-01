# Ajustes do HATE RUSH deste site

A pasta `hate-rush/` é o jogo já montado. O código dele fica no branch `claude/ecstatic-gauss-rop9nj`, que não tem estes ajustes.
Antes de trocar o jogo por uma versão mais nova, aplique os quatro programas e o remendo na cópia do código, nesta ordem, monte, e passe o último na pasta montada:

```bash
for x in sem_amigos monta_antes hater_preso carrega_rapido; do python3 $x.py <pasta do código> || break; done
patch -p1 -d <pasta do código> < troca_na_hora.patch
bash aplica.sh <pasta do jogo montado> <pasta do código>
```

- `sem_amigos.py`: tira os dois amigos que chegavam depois do tutorial, e devolve as 260 moedas de quem comprou a figurinha deles.
- `monta_antes.py`: prepara o corpo do BENNET antes de ele aparecer, para a imagem não parar no especial do B3NNY.
- `hater_preso.py`: o hater não nasce mais do outro lado de uma mureta; se ficar preso, reaparece perto.
- `carrega_rapido.py`: faz o jogo abrir mais rápido (veja abaixo).
- `troca_na_hora.patch`: deixa o elenco inteiro instalado no menu, e o clique só troca quem está na praça (veja abaixo). Também conserta a capa do OMNIMARK, que na luta ficava esticada até o céu.
- `aplica.sh`: põe nas duas páginas o `celular.js` (abre em celular simples ou com navegador antigo, e reabre mais leve se a página cair) e o `cedo.js` (baixa tudo de uma vez), e copia a luz pronta de `luz/`.

Os quatro programas param com um aviso se o trecho que eles trocam mudou. O `patch` avisa quais pedaços não entraram.

## O que faz o jogo abrir rápido

- **Tudo é baixado ao mesmo tempo.** O `cedo.js` roda antes do jogo e já pede os arquivos da página.
- **O menu adianta a luta.** Enquanto a pessoa escolhe, os arquivos da luta vão chegando. Com internet fraca ou economia de dados ligada, isso não acontece.
- **O que já veio fica no aparelho.** Cada arquivo tem uma marca feita do conteúdo (`cedo.py`). Atualizar o jogo só faz baixar de novo o que mudou.
- **A placa de vídeo prepara os efeitos em paralelo**, num quadro de ensaio que não aparece.
- **A luta abre com a rua leve.** No computador, as texturas grandes entram com o jogo já rodando.
- **A luz da praça já vem calculada** em `luz/`. Se a praça do menu mudar, faça de novo com `node assa_luz.mjs <endereço> <pasta de saída>`, numa montagem de teste que tenha `window.__menu`. Sem esses arquivos o jogo calcula na hora, como antes.

## O que faz a troca de personagem ser na hora

- **Todos ficam instalados.** O menu abre com um personagem, e os outros chegam em segundo plano (uns 30 MB), com o corpo leve e pinturas pequenas. Clicar só troca quem aparece.
- **A instalação cabe no tempo livre de cada quadro.** Montar o corpo, mandar as pinturas para a placa e preparar os efeitos é dividido em pedaços (`ensaio.js`). Quem foi chamado passa na frente dos outros.
- **Os personagens dividem as receitas de material.** Trocar uma pintura não refaz o efeito (`materiais.js`).
- **Quem está na praça fica nítido logo depois de entrar.** As pinturas grandes vêm uma de cada vez e saem da memória quando ele sai (`nitido.js`). No ALTO e no ULTRA do computador, a malha cheia também.
- **Aparelho fraco não carrega todos.** Com internet contada, 2 GB de memória ou menos, ou depois de uma queda da página, cada um só é buscado quando é chamado.
- **O `motor.js` muda alguns trechos do three.js na montagem.** Se a versão do three mudar e um trecho não for achado, a montagem para com um aviso.
