# Treta City

Jogo 3D de mundo aberto para o navegador. O B3NNY 44 do Super Treta BR anda, corre, rouba carro, assalta loja e foge da polícia pelas ruas de **Perdizes**, uma cidade grande. Dá pra jogar sozinho ou online com até 4 pessoas.

**Jogue no site:** https://g3raldo11-cloud.github.io/geraldo-games/treta-city/

Para jogar no computador sem o site, abra o `index.html` com todos os arquivos `.js` na mesma pasta. Precisa de internet para carregar o Three.js e a fonte (e para o online).

## O que tem

- **Perdizes, uma cidade grande (uns 1,4 km de lado):**
  - O **Centro** de Perdizes foi redesenhado por cima do modelo 3D da cidade que o dono do jogo mandou, como um desenho em cima de outro: os prédios (de até 120 metros), a avenida, a rua do meio e o anel de ruas ficam no mesmo lugar do modelo, mas feitos de novo, sem os defeitos dele.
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
  - Quem morre acorda no pronto-socorro, perde 25% do dinheiro da carteira e paga até R$ 100.
  - Quem é preso sai da delegacia sem as armas, perde metade do dinheiro da carteira e paga até R$ 100 de fiança. O dinheiro da conta do banco não se perde.
- **Itens no chão:** vida, colete, armas e dinheiro. Policiais e cidadãos derrubam dinheiro.
- **Salva sozinho:** o dinheiro da carteira e da conta, as armas, o carro da garagem, as mensagens e os corres feitos ficam guardados neste navegador. Na pausa, COMEÇAR DO ZERO apaga tudo.

## A casa do B3NNY

A casa amarela fica na Vila Nova (a placa **B3NNY 44** está na frente). No minimapa ela é a casinha amarela.

- **Cama:** dorme 8 horas, enche a vida e salva o jogo. Depois de dormir uma vez, o jogo começa na porta da casa.
- **Geladeira:** come alguma coisa e enche a vida.
- **Computador:** abre o banco (depositar e sacar).
- **Sofá:** senta e liga a TV. O jornal da **TV PERDIZES** passa as manchetes do que você aprontou na cidade.
- **Garagem:** pare qualquer carro dentro dela e ele vira seu. Ele fica salvo, volta pra casa sozinho quando você larga longe e, se explodir, o seguro deixa outro igual na garagem um minuto depois. Viatura não dá pra guardar.

## O celular (TretaFone)

Aperte **C** (ou o botão 📱). O jogo continua rolando com o celular aberto. **Backspace** volta, **Esc** fecha. Quando chega mensagem, aparece um aviso em cima da tela.

| App | O que faz |
|---|---|
| Mapa | GPS: toque no mapa pra marcar um destino, ou escolha um lugar da lista. A rota aparece no minimapa e uma coluna de luz marca o lugar. |
| Banco | Saldo, extrato e PIX pros contatos. Depositar e sacar só num **caixa 24h** (tem na frente de várias lojas) ou no computador de casa. Dinheiro na conta não se perde, e as lojas cobram no cartão o que faltar na carteira. |
| Contatos | Os números do Bigode, da Mãe (manda um PIX por dia), do Tonhão Mecânico (traz seu carro por R$ 100), do Táxi, da Pizzaria do Giga (enche a vida), da Polícia (dá pra se entregar ou passar trote) e dos amigos. |
| Mensagens | As conversas. Dá pra responder. |
| Corres | Os corres do Bigode, o que fazer agora e o tempo que falta. |
| Câmera | Modo foto: selfie, poses e filtros. A foto vai pra Galeria. |
| Galeria | As fotos. Dá pra postar no Bafo ou baixar. |
| Bafo | A rede social de Perdizes. O povo posta sobre os seus assaltos e perseguições, e seus posts ganham curtidas e seguidores. |
| Corrida | Táxi: um motorista te leva pra qualquer lugar da lista (não aceita corrida com a polícia atrás). |
| Garagem | Seu carro e o **Feirão de Perdizes**, onde você compra carro novo com a cor que quiser. Ele vai pra garagem de casa. |
| Raio-X | Aponte pra um carro e veja o nome, a velocidade, a lataria e quanto ele vale. |
| Status | Quanto você andou e dirigiu, carros roubados, assaltos, corres, prisões e mais. |
| Rádio | Três rádios com música feita na hora: BAILE 44 FM (funk), LO-FI PERDIZES e TRAP DA SERRA. Toca no carro, ou a pé com o fone. |
| Ajustes | Papel de parede, som de notificação e apagar fotos. |

## Os corres do Bigode

O Bigode manda mensagem uns segundos depois de começar: ele precisa de um aviãozinho. Responda a mensagem, ligue pra ele ou abra o app **Corres**. O B3NNY pega a encomenda (aparece uma mochila nas costas dele) e leva até o cliente. O GPS mostra o caminho, o tempo aparece embaixo do dinheiro e o pagamento cai por PIX.

1. **Primeiro corre:** pega com o Magrelo na praça da Bela Vista e leva pro parque do Porto.
2. **Três endereços:** três pacotes, três clientes na Vila Nova, um tempo só. Tem um carro esperando no posto.
3. **O caloteiro:** o Careca deve R$ 600. Quando te vê, ele corre. Um tapa ou um tiro e ele se rende e larga o dinheiro. Se ele morrer, o corre falha.
4. **Blitz:** a polícia chega quando você pega a encomenda. Despiste antes de entregar.
5. **Carga pesada:** leve uma SUV carregada até a oficina dos Jardins sem amassar.
6. **Guerra:** o Bigode te manda pistola e colete pra expulsar 5 rivais dos galpões.
7. **Gerente:** encontre o Bigode sem polícia atrás. Você vira gerente (os corres pagam 50% a mais) e ganha o Tufão na garagem.

Depois tem a **entrega rápida**, que dá pra repetir quanto quiser: pega numa calçada perto e leva pra outro bairro antes do tempo acabar. Às vezes um X9 chama a polícia. Morrer, ser preso ou deixar o tempo acabar faz o corre falhar; é só pegar de novo.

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
| WASD | correr (o B3NNY já anda correndo) |
| Shift | correr mais rápido |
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
| C | celular |
| Esc | pausa |

**Celular:**

- O lado esquerdo da tela anda e dirige. O lado direito gira a câmera.
- Empurre o controle de leve pra andar, até a metade pra correr e até a borda pra correr mais rápido. O botão **CORRER** liga a corrida rápida sem precisar ir até a borda.
- O botão **TIRO** mira sozinho em quem está mais perto.
- **CARRO**, **ARMA** e o botão de ação aparecem quando dá pra usar.
- O botão **📱** abre o celular.

**Modo foto (app Câmera):** arraste pra girar, roda do mouse pra aproximar, **Espaço** tira a foto, **F** troca o filtro, **V** vira selfie, **Q** troca a pose e **Esc** sai.

## Arquivos

- `index.html`: tela, HUD e menus.
- `base.js`: cena, mapa de colisão, ruas, efeitos, som e controles.
- `centro.js`: o Centro de Perdizes redesenhado por cima do modelo da cidade (prédios, ruas e a colisão deles).
- `bairros.js`: as regiões de Perdizes em volta do Centro (quarteirões, prédios, casas, lojas por dentro, a casa do B3NNY, ruas, calçadas e a colisão deles).
- `gente.js`: B3NNY, cidadãos, policiais, poses, armas e tiro.
- `veiculos.js`: carros, moto, física (derrapagem, batidas, marcas de pneu), trânsito e viaturas.
- `mundo.js`: jogador, lojas, oficina, polícia, HUD e o loop do jogo.
- `casa.js`: a casa do B3NNY por dentro (cama, geladeira, computador, sofá com TV, garagem), o banco, os caixas 24h e o relógio do jogo.
- `celular.js`: o celular e todos os apps (GPS, banco, contatos, mensagens, câmera, Bafo, corrida, garagem, Raio-X, status, rádio).
- `missoes.js`: os corres do Bigode e a entrega rápida.
- `online.js`: o modo online (sala, jogadores de fora, tiros e pancadas entre jogadores).
- Modelos convertidos para o navegador:
  - `npcs.js`: cidadãos e policiais.
  - `carros.js`: carros e moto (o Faísca e o Tufão vêm com textura).
  - `armas.js`: armas.
  - `benny.js`: o B3NNY.
- `meshopt.js`: o descompactador dos modelos.

Os modelos são os que o dono do jogo mandou. Nenhum carro mostra o nome de uma marca de verdade.
