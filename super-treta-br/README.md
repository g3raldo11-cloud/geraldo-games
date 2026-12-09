# Super Treta BR

Jogo de luta 3D rápido para o navegador, no clima de torneio noturno. Abra o `index.html` (precisa de internet para carregar o Three.js e as fontes) e jogue.

- **Lutadores e poderes** (Baixo + Especial solta o golpe extra de quem tem):
  - **B3NNY 44:** Rajada 44. ULT: vira o BENNET, monstro de músculos.
  - **Geraldo, o moggador:** Olhar de Mog (trava o adversário) e Chinelada. ULT: Mog Supremo (o adversário fica pequeno e mais fraco por 8 s).
  - **Stef, a ADM:** Mutar (adversário sem especial e sem ULT por 5 s) e Meia-Lua. ULT: Banir (martelo do ban).
  - **Cavalo:** Ligação Sem Parar (acerta várias vezes) e Rage Bait (devolve o golpe de quem cair na provocação). ULT: Rage Total.
  - **Neex:** Lag. ULT: Ping 999.
  - **Dollzita:** Sugestão de Jogo (arremessa cartuchos) e Pirueta. ULT: Maratona de Jogos.
  - **Davi Angel, o viewer do bem:** Doação (moedas) e pulo duplo. ULT: Viewer do Bem (se cura e faz chover doação).
  - **Omni Mark:** poder de viltrumita. Voa (pulo duplo), Investida Voadora e Decolagem. ULT: Queda Viltrumita (agarra, sobe até o céu e crava no chão).
  - **Souza, o cara forte:** Xingamento (balão que voa e machuca) e Pose Monstra (aguenta pancada sem recuar). ULT: Xingamento Supremo.
  - **RIP Duck, o clipador:** Clipar e Bicada. Se adapta: depois de 3 golpes do mesmo tipo, toma metade do dano deles. ULT: Pausar o Vídeo (só ele se mexe por 4 s).
  - **Joseph:** Rajada Dourada (o lutador dourado soca por ele) e Facas. ULT: ZA WARUDO (o tempo para, as facas cercam o adversário e caem juntas quando o tempo volta).
  - **Nexus, o pug fofinho:** Olhar Pidão (encanta: o adversário fica sem bater) e Barrigada. ULT: Fofura Extrema (5 s sem conseguir bater e chuva de coração).
- **Visual de torneio:** todos usam roupa de luta (faixas nas mãos, faixa na cintura com aba, caneleiras, braçadeiras, ombreira) e guarda alta, no estilo dos jogos de luta clássicos.
- **Acabamento dos bonecos:** punho fechado com dedos e nós dos dedos, dobras de pano nas calças e mangas compridas e sombra "pintada" nos cantos (axila, pescoço, dobras), gravada em cada vértice pelo script.
- **Chapa giratória (capoeira):** frente + chute faz todo mundo girar o corpo e acertar um chute pra trás que derruba. As poses vieram de uma animação de capoeira usada só como referência (nenhum modelo ou animação de fora vai junto com o jogo).
- **Modos:** jogo rápido, 1 jogador contra a CPU (3 dificuldades) e 2 jogadores no mesmo teclado. Celular com botões na tela e controle de videogame também funcionam.
- **Personalizar:** nomes, textos e atributos ficam na lista `ROSTER`; os golpes ficam em `SPEC` (especiais) e `ULT`.
- **Bonecos 3D:** cada personagem é uma malha humana só, com esqueleto, feita pelo script `blender/gerar_modelos.py`. Ele monta o corpo com formas suaves (campo de distância), gera a malha, limpa e simplifica no Blender e grava o `models.js` (deixe ele ao lado do `index.html`).
  Para mudar formas e cores, edite o dicionário `CH` no script e rode:
  `pip install bpy numpy scikit-image` e depois `python blender/gerar_modelos.py`
  (para testar só alguns sem apagar os outros, grave em outro arquivo: `TRETA_OUT=teste.js python blender/gerar_modelos.py -- stef cavalo`; o lutador dourado do Joseph é o `stand`; o BENNET usa a cabeça do `benny`, então gere os dois juntos). Sem o `models.js`, o jogo usa bonecos simples de reserva.
