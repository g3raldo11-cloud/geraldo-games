# Super Treta BR

Jogo de luta 3D rápido para o navegador, no clima de torneio noturno. Abra o `index.html` (precisa de internet para carregar o Three.js e as fontes) e jogue.

**Jogue no site (com online):** https://g3raldo11-cloud.github.io/geraldo-games/

- **Lutadores e poderes** (Baixo + Especial solta o golpe extra de quem tem):
  - **B3NNY 44:** Rajada 44. ULT: vira o BENNET, monstro de músculos.
  - **Geraldo, o moggador:** Olhar de Mog (trava o adversário) e Chinelada. ULT: Mog Supremo (o adversário fica pequeno e mais fraco por 8 s).
  - **Stef, a ADM:** Mutar (adversário sem especial e sem ULT por 5 s) e Meia-Lua. ULT: Banir (martelo do ban).
  - **Cavalo:** Ligação Sem Parar (acerta várias vezes) e Rage Bait (devolve o golpe de quem cair na provocação). ULT: Rage Total.
  - **Neex:** Lag. ULT: Ping 999.
  - **Dollzita:** Sugestão de Jogo (arremessa cartuchos) e Pirueta. ULT: Labirinto (joga um jogo no adversário: ele fica preso num labirinto e tem 10 segundos pra chegar na SAÍDA; se não conseguir, perde metade da vida, e se tiver menos que isso, cai).
  - **Davi Angel, o viewer do bem:** Doação (moedas) e pulo duplo. ULT: Viewer do Bem (se cura e faz chover doação).
  - **Omni Mark:** poder de viltrumita. Voa (pulo duplo), Investida Voadora e Decolagem. ULT: Queda Viltrumita (agarra, sobe até o céu e crava no chão).
  - **Souza, o cara forte:** Xingamento (balão com palavrão de verdade que voa e machuca: CARALHO!, PORRA!, SEU MERDA!...) e Pose Monstra (aguenta pancada sem recuar). ULT: Xingamento Supremo. Quem não quiser palavrão desliga na CONFIGURAÇÃO (aí aparece #@$%!).
  - **RIP Duck, o clipador:** Clipar e Bicada. Se adapta: a cada 3 clipes que acertam, a roda gira e ele fica maior e mais forte (até 3 vezes). ULT: Pausar o Vídeo (só ele se mexe por 4 s).
  - **Joseph** (com a skin do DIO, e o lutador dourado é o Za Warudo): Rajada Dourada (o lutador dourado soca por ele) e Facas. ULT: ZA WARUDO (o tempo para, as facas cercam o adversário e caem juntas quando o tempo volta).
  - **Nexus, o pug fofinho:** Olhar Pidão (encanta: o adversário fica sem bater) e Barrigada. ULT: Fofura Extrema (por 6 s ninguém consegue bater nele, o adversário fica encantado e chove coração).
  - **BENNET PRIME (secreto):** o Bennet vermelho, com força, velocidade e vida no máximo. Não tem especial nem combo, mas cada soco que acerta tira 25% da vida (se o outro defender, não tira). ULT: Madrugar (o despertador toca, o adversário cai no sono e vem uma cutscene do Prime batendo nele até acabar com a barra de vida). Para liberar: na escolha de lutador, digite `BENNET` (no celular, toque 5 vezes no título). Fica liberado nesse navegador.
- **Segredos (códigos):** no meio da luta, digite a palavra no teclado (no celular: aperte a pausa e escreva no campo CÓDIGO). Só vale com o lutador certo; no online vale nos dois aparelhos.
  - `edilaine` com o **Cavalo:** abre um portal, o Cavalo entra e sai a **Edilaine Santos**, que fica até o fim da partida. Sou Linda (balão que encanta), Baixo + Especial: Sou Gostosa (onda rosa que derruba). ULT: Cavalo, Meu Amor (o Cavalo sai de um portal e atropela o adversário). Tem 5 combos próprios.
  - `pedrin` com o **B3NNY:** até o fim da partida, a cada 3 socos do B3NNY o Pedrin pula de um portal e arremessa uma logo quadrada no adversário. (O P do código abre a pausa, mas ela fecha sozinha quando o código termina.)
  - `souza` com o **RIP Duck:** o Souza sai de um portal e faz uma chuva de xingamentos (uma vez por round).
  - `doki` com o **Geraldo:** cutscene das 4 meninas do clube caindo de um portal e descendo a mão no adversário (uma vez por round).
- **Combos:** cada lutador tem 5 combos diferentes, feitos apertando soco (S) e chute (C) na ordem, rapidinho (por exemplo S S C). Cada combo termina num golpe próprio com nome e efeito (gancho que joga pro alto, teletransporte do Neex, mute da Stef, clipe do pato, dourado do Joseph...). A lista aparece na escolha de lutador e na pausa, e a CPU também usa.
- **Visual de torneio:** todos usam roupa de luta (faixas nas mãos, faixa na cintura com aba, caneleiras, braçadeiras, ombreira) e guarda alta, no estilo dos jogos de luta clássicos.
- **Acabamento dos bonecos:** punho fechado com dedos e nós dos dedos, dobras de pano nas calças e mangas compridas e sombra "pintada" nos cantos (axila, pescoço, dobras), gravada em cada vértice pelo script.
- **Corpo novo (anatomia):** os bonecos humanos ganharam músculos de verdade (peitoral, ombro em 3 partes, bíceps, tríceps, antebraço, abdômen em gomos, oblíquos, dorsal, escápula, coxa e panturrilha em duas cabeças). As proporções vieram de um modelo 3D usado só como molde: nenhuma malha nem rosto dele vai junto com o jogo. Os gordinhos, a Dollzita, o pato e o pug continuam no estilo deles.
- **Voz do B3NNY:** falas curtas do próprio B3NNY tocam na escolha, na entrada, na ULT, no fim de combo, no ZA WARUDO do adversário, na vitória e na derrota. Ficam no `vozes.js` (deixe ao lado do `index.html`); sem ele o jogo funciona normal, só que sem as falas.
- **Chapa giratória (capoeira):** frente + chute faz todo mundo girar o corpo e acertar um chute pra trás que derruba. As poses vieram de uma animação de capoeira usada só como referência (nenhum modelo ou animação de fora vai junto com o jogo).
- **Modos:** jogo rápido, 1 jogador contra a CPU (3 dificuldades) e ONLINE contra outra pessoa. Celular com botões na tela e controle de videogame também funcionam.
- **Configuração** (botão embaixo do ONLINE): nick, dificuldade da CPU, som ligado ou desligado, volume da música, dos efeitos e das vozes, gráficos (Alto, Médio ou Leve, para celular fraco), tremer a tela, clarão nos golpes e palavrões do Souza. Fica salvo no aparelho.
- **Online:** no menu, clique em ONLINE.
  - **Nick:** antes de jogar, coloque seu nick (até 12 letras ou números). Ele aparece embaixo do nome do lutador, na escolha e no fim da luta. Fica salvo para a próxima vez.
  - **CRIAR SALA** mostra um código de 5 letras (e um link) para mandar a um amigo; ele clica em ONLINE, digita o código e aperta ENTRAR (ou só abre o link).
  - Cada um joga no seu aparelho. Revanche e trocar de lutador funcionam direto; se alguém sair, o outro é avisado.
  - Por dentro: o servidor gratuito do PeerJS (`0.peerjs.com`) só apresenta os dois; depois os aparelhos conversam direto (WebRTC), então cada um pode ver o endereço de internet (IP) do outro. Os dois jogos rodam iguaizinhos e só trocam os botões apertados, com um atraso pequeno que se ajusta à distância. Só joga junto quem tem a mesma versão do jogo (se mudar o código, os dois precisam recarregar a página).
  - O online precisa do jogo aberto por um site (como o GitHub Pages, abaixo) ou pelo arquivo do jogo no computador. Dentro do Claude ele é bloqueado.
- **Deixar no ar pelo GitHub Pages:** no GitHub, abra o repositório, vá em Settings → Pages, em "Branch" escolha o branch do jogo e a pasta `/ (root)` e clique em Save. Depois de 1 ou 2 minutos o jogo fica em `https://<seu-usuário>.github.io/<nome-do-repositório>/super-treta-br/`.
- **Personalizar:** nomes, textos e atributos ficam na lista `ROSTER`; os golpes ficam em `SPEC` (especiais), `ULT` e `CB` (combos).
- **Bonecos 3D:** cada personagem é uma malha humana só, com esqueleto, feita pelo script `blender/gerar_modelos.py`. Ele monta o corpo com formas suaves (campo de distância), gera a malha, limpa e simplifica no Blender e grava o `models.js` (deixe ele ao lado do `index.html`).
  Os modelos com textura ficam em outros três arquivos, também ao lado do `index.html`: `dio.js` (skin do DIO no Joseph e o Za Warudo), `clube.js` (as 4 meninas do segredo `doki`) e `novos.js` (Geraldo, Souza, Cavalo, Nexus, Rip Duck, Omni Mark e a roda do Mahoraga). Sem eles, cada um volta ao boneco antigo.
  Modelos 3D das meninas do clube, da skin do DIO e do Za Warudo: enviados pelo dono do jogo (arquivos USDZ) e convertidos para o esqueleto do jogo.
  Modelos 3D do Geraldo (homem gordo), Souza (homem musculoso), Cavalo, Nexus (pug), Rip Duck (pato), Omni Mark e da roda do Mahoraga (em cima da cabeça do Rip Duck, gira a cada clipe): também enviados pelo dono do jogo e convertidos. O pug e o cavalo eram de quatro patas e foram colocados em pé; o pug ficou menor que os outros lutadores.
  Para mudar formas e cores, edite o dicionário `CH` no script e rode:
  `pip install bpy numpy scikit-image` e depois `python blender/gerar_modelos.py`
  (para testar só alguns sem apagar os outros, grave em outro arquivo: `TRETA_OUT=teste.js python blender/gerar_modelos.py -- stef cavalo`; o lutador dourado de reserva do Joseph é o `stand`; o BENNET usa a cabeça do `benny`, então gere os dois juntos). Sem o `models.js`, o jogo usa bonecos simples de reserva.
