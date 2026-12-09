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
- **Modos:** jogo rápido, 1 jogador contra a CPU (3 dificuldades) e 2 jogadores no mesmo teclado. Celular com botões na tela e controle de videogame também funcionam.
- **Personalizar:** nomes, textos e atributos ficam na lista `ROSTER`; os golpes ficam em `SPEC` (especiais) e `ULT`.
- **Bonecos 3D:** cada personagem é uma malha humana só, com esqueleto, feita pelo script `blender/gerar_modelos.py`. Ele monta o corpo com formas suaves (campo de distância), gera a malha, limpa e simplifica no Blender e grava o `models.js` (deixe ele ao lado do `index.html`).
  Para mudar formas e cores, edite o dicionário `CH` no script e rode:
  `pip install bpy numpy scikit-image` e depois `python blender/gerar_modelos.py`
  (para gerar só alguns: `python blender/gerar_modelos.py -- stef cavalo`; o BENNET usa a cabeça do `benny`, então gere os dois juntos). Sem o `models.js`, o jogo usa bonecos simples de reserva.
