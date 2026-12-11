# Treta City

Jogo 3D de mundo aberto para o navegador. O B3NNY 44 do Super Treta BR anda, corre, rouba carro, assalta loja e foge da polícia pelas ruas de **Perdizes**.

**Jogue no site:** https://g3raldo11-cloud.github.io/geraldo-games/treta-city/

Para jogar no computador sem o site, abra o `index.html` com todos os arquivos `.js` na mesma pasta. Precisa de internet para carregar o Three.js e a fonte.

## O que tem

- **Perdizes:** uma cidade inteira em 3D, com prédios de até 120 metros, uma avenida, a rua do meio, mais duas ruas e um anel de ruas em volta. Tem minimapa que gira com a câmera e o nome do bairro na entrada.
- **Cidadãos:** gente andando nas calçadas. Eles fogem de tiro, de briga e de carro em alta velocidade.
- **Polícia e estrelas de procurado (1 a 5):**
  - Briga ou tiro perto de policial, roubo de carro e assalto dão estrelas.
  - Com 1 estrela, o policial tenta te algemar. Com 2 ou mais, ele atira.
  - Com 2 estrelas vem a moto da polícia. Com 3 ou mais vêm as viaturas.
  - Some da vista da polícia e as estrelas caem, uma a cada 20 segundos.
- **Carros e moto:** carros estacionados e trânsito nas ruas. Dá pra roubar com o motorista dentro, que sai correndo. Os carros batem, pegam fogo e explodem. A moto da polícia fica do lado da delegacia.
- **Armas:** soco, faca, pistola, carabina, escopeta, submetralhadora, fuzil e sniper com luneta. Tem munição e recarga. As armas aparecem na mão do B3NNY.
- **Lojas pra assaltar:** Mercadinho, Padaria, Farmácia, Lotérica e Lanchonete.
  - Segure **E** no balcão por 3 segundos e o caixa levanta as mãos. O roubo rende de R$ 200 a R$ 600; com a mão vazia rende metade.
  - Depois do assalto a loja fecha por 3 minutos.
- **Loja de armas:** compra armas, munição (mais barata pra quem já tem a arma) e colete à prova de bala.
- **Oficina mecânica:** entre com o carro e aperte **E**. Por R$ 100 o carro é consertado e pintado de outra cor, e a polícia perde seu rastro.
- **Pronto-socorro e delegacia:**
  - Quem morre acorda no pronto-socorro e paga R$ 100.
  - Quem é preso sai da delegacia sem as armas e também paga R$ 100.
- **Itens no chão:** vida, colete, armas e dinheiro. Policiais e cidadãos derrubam dinheiro.
- **Salva sozinho:** o dinheiro e as armas ficam guardados neste navegador. Na pausa, COMEÇAR DO ZERO apaga tudo.

## Controles

**Computador:**

| Tecla | O que faz |
|---|---|
| WASD | andar |
| Shift | correr |
| Espaço | pular; no carro, freio de mão |
| Mouse | girar a câmera (clique na tela primeiro) |
| Clique | atirar ou socar |
| Botão direito | mirar por cima do ombro (a sniper dá zoom) |
| F | entrar e sair do carro |
| E | assaltar, comprar ou consertar |
| Q ou 1 a 8 | trocar de arma |
| R | recarregar |
| H | buzina |
| J, K, T | soco, chute e pose |
| Esc | pausa |

**Celular:**

- O lado esquerdo da tela anda e dirige. O lado direito gira a câmera.
- O botão **TIRO** mira sozinho em quem está mais perto.
- **CARRO**, **ARMA** e o botão de ação aparecem quando dá pra usar.

## Arquivos

- `index.html`: tela, HUD e menus.
- `base.js`: cena, mapa de colisão, ruas, efeitos, som e controles.
- `gente.js`: B3NNY, cidadãos, policiais, poses, armas e tiro.
- `veiculos.js`: carros, moto, física, trânsito e viaturas.
- `mundo.js`: jogador, lojas, oficina, polícia, HUD e o loop do jogo.
- Modelos convertidos para o navegador:
  - `cid_cidade.js` e `mapa.js`: a cidade e o mapa de colisão. Os carros e ônibus parados que vinham no modelo da cidade saíram, porque o jogo tem os seus.
  - `npcs.js`: cidadãos e policiais.
  - `carros.js`: carros e moto.
  - `armas.js`: armas.
  - `benny.js`: o B3NNY.
- `meshopt.js`: o descompactador dos modelos.

Os modelos são os que o dono do jogo mandou. Nenhum carro mostra o nome de uma marca de verdade.
