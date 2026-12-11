# Treta City

Jogo 3D de mundo aberto para o navegador. O B3NNY 44 do Super Treta BR anda, corre, rouba carro, assalta loja e foge da polícia pelas ruas de **Perdizes**, uma cidade grande. Dá pra jogar sozinho ou online com até 4 pessoas.

**Jogue no site:** https://g3raldo11-cloud.github.io/geraldo-games/treta-city/

Para jogar no computador sem o site, abra o `index.html` com todos os arquivos `.js` na mesma pasta. Precisa de internet para carregar o Three.js e a fonte (e para o online).

## O que tem

- **Perdizes, uma cidade grande (uns 1,4 km de lado):**
  - O **Centro** de Perdizes é o modelo 3D da cidade que o dono do jogo mandou: prédios de até 120 metros, uma avenida, a rua do meio, mais duas ruas e um anel de ruas em volta.
  - Em volta do Centro ficam as outras regiões de Perdizes: **Bela Vista** (torres), **Vila Nova** (casas), **Porto** (galpões e contêineres) e **Jardins**, com praças, parques, campo de futebol, postos de gasolina e estacionamentos.
  - A **Via Expressa** dá a volta em tudo, e depois dela vem a **Serra**.
  - As ruas das regiões continuam as ruas do Centro, e o trânsito passa por todas.
  - O minimapa gira com a câmera e se afasta quando o carro corre. Quando você muda de região aparece **PERDIZES** grande, com o nome da região embaixo.
- **Cidadãos:** gente andando nas calçadas. Eles fogem de tiro, de briga e de carro em alta velocidade.
- **Polícia e estrelas de procurado (1 a 5):**
  - Briga ou tiro perto de policial, roubo de carro e assalto dão estrelas.
  - Com 1 estrela, o policial tenta te algemar. Com 2 ou mais, ele atira.
  - Com 2 estrelas vem a moto da polícia. Com 3 ou mais vêm as viaturas.
  - Some da vista da polícia e as estrelas caem, uma a cada 20 segundos.
- **Carros e moto:** carros estacionados e trânsito nas ruas. Dá pra roubar com o motorista dentro, que sai correndo. A moto da polícia fica do lado da delegacia.
  - **Física de verdade:** o carro desliza de lado e derrapa quando você acelera na curva ou puxa o freio de mão (Espaço). O pneu canta e deixa marca no chão.
  - **Marchas:** o motor sobe e desce de giro, e o velocímetro mostra a marcha e o conta-giros.
  - **Batidas:** o carro bate na parede e volta, e roda se bater de quina. Carro contra carro empurra e gira o outro (o mais pesado empurra mais). Batida forte estraga o carro, que pega fogo e explode.
  - **Carros novos:** o **Faísca**, feito pra derrapar, e o **Tufão**, o mais rápido. Os dois têm adesivos e podem ser pintados de outra cor na oficina.
  - O trânsito anda mais devagar no Centro, mais rápido nas outras regiões e bem rápido na Via Expressa. A polícia freia antes da curva pra não passar reto.
- **Armas:** soco, faca, pistola, carabina, escopeta, submetralhadora, fuzil e sniper com luneta. Tem munição e recarga. As armas aparecem na mão do B3NNY.
- **Lojas de verdade:** as lojas ficam no térreo dos prédios em volta do Centro, com vitrine, letreiro, toldo, prateleiras e balcão. Você entra pela porta.
- **Lojas pra assaltar:** Mercadinho, Supermercado, Farmácia, Drogaria, Padaria, Lotérica, Lanchonete, Pastelaria e as Conveniências dos postos.
  - Segure **E** no balcão por 3 segundos e o caixa levanta as mãos. O roubo rende de R$ 200 a R$ 600; com a mão vazia rende metade.
  - Depois do assalto a loja fecha por 3 minutos.
- **Lojas de armas (duas):** compra armas, munição (mais barata pra quem já tem a arma) e colete à prova de bala. As armas ficam na parede atrás do balcão.
- **Oficina mecânica e funilaria:** entre com o carro e aperte **E**. Por R$ 100 o carro é consertado e pintado de outra cor, e a polícia perde seu rastro.
- **Pronto-socorro e delegacia:**
  - Quem morre acorda no pronto-socorro e paga R$ 100.
  - Quem é preso sai da delegacia sem as armas e também paga R$ 100.
- **Itens no chão:** vida, colete, armas e dinheiro. Policiais e cidadãos derrubam dinheiro.
- **Salva sozinho:** o dinheiro e as armas ficam guardados neste navegador. Na pausa, COMEÇAR DO ZERO apaga tudo.

## Online (até 4 jogadores)

1. Na tela de começo (ou na pausa), clique em **ONLINE** e escreva seu nome.
2. Um jogador clica em **CRIAR SALA**. Aparece um código de 5 letras e o botão **COPIAR LINK**.
3. Os outros digitam o código e clicam em **ENTRAR**, ou só abrem o link.
4. Clique em **JOGAR** e pronto: todo mundo na mesma cidade.

O que aparece pros outros:

- Você andando, correndo, pulando, com a arma na mão, e o seu carro (com a cor dele).
- Seu nome em cima da cabeça, com a barra de vida e as estrelas de procurado.
- Os tiros, com barulho e rastro da bala.

Dá pra brigar com os outros: soco, tiro e atropelamento tiram vida, e tiro no carro estraga o carro. Quem derruba outro jogador ganha R$ 50. Os carros dos jogadores batem de verdade entre si. Os outros jogadores aparecem no minimapa.

Cada um tem a sua cidade: os cidadãos, o trânsito e a polícia são só seus. Quem criou a sala segura a conexão: se ele sair, a sala fecha. O online usa o PeerJS (a ligação é direta entre os navegadores).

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
- `bairros.js`: as regiões de Perdizes em volta do Centro (quarteirões, prédios, casas, lojas por dentro, ruas, calçadas e a colisão deles).
- `gente.js`: B3NNY, cidadãos, policiais, poses, armas e tiro.
- `veiculos.js`: carros, moto, física (derrapagem, batidas, marcas de pneu), trânsito e viaturas.
- `mundo.js`: jogador, lojas, oficina, polícia, HUD e o loop do jogo.
- `online.js`: o modo online (sala, jogadores de fora, tiros e pancadas entre jogadores).
- Modelos convertidos para o navegador:
  - `cid_cidade.js` e `mapa.js`: o Centro de Perdizes (o modelo da cidade) e o mapa de colisão dele. Os carros e ônibus parados que vinham no modelo da cidade saíram, porque o jogo tem os seus.
  - `npcs.js`: cidadãos e policiais.
  - `carros.js`: carros e moto (o Faísca e o Tufão vêm com textura).
  - `armas.js`: armas.
  - `benny.js`: o B3NNY.
- `meshopt.js`: o descompactador dos modelos.

Os modelos são os que o dono do jogo mandou. Nenhum carro mostra o nome de uma marca de verdade.
