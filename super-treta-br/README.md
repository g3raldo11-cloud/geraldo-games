# Super Treta BR

Jogo de luta 3D rápido para o navegador. Abra o `index.html` (precisa de internet para carregar o Three.js) e jogue.

- **Lutadores:** B3NNY 44 (vira o BENNET na ULT), Geraldo, Stef, Cavalo, Neex, Doolzita e Davi Angel.
- **Modos:** jogo rápido, 1 jogador contra a CPU (3 dificuldades) e 2 jogadores no mesmo teclado. Celular com botões na tela e controle de videogame também funcionam.
- **Personalizar:** as cores, nomes e atributos de cada lutador ficam na lista `ROSTER`, no começo do script.
- **Bonecos 3D:** feitos no Blender pelo script `blender/gerar_modelos.py`, que grava o `models.js` (deixe ele ao lado do `index.html`). Para mudar formas e cores dos bonecos, edite o script e rode `blender -b -P blender/gerar_modelos.py` (ou `python blender/gerar_modelos.py` com o módulo `bpy` instalado). Sem o `models.js`, o jogo usa bonecos simples de reserva.
