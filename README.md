# HATE RUSH Perdizes

Jogo de luta e ritmo no navegador, passado em Perdizes, Minas Gerais. Por enquanto está pronta a **tela de personagens**: os 12 em 3D, com ficha, poderes, luz de três horários e as transformações do B3NNY e do GERALDO.

## Abrir no computador

Precisa do [Node.js](https://nodejs.org) 20.19 ou mais novo.

```
npm install
npm run dev
```

O navegador abre sozinho. Funciona melhor no Chrome, no Edge ou no Safari atuais, que têm WebGPU. Sem WebGPU a tela usa WebGL2.

Para gerar a versão de colocar na internet: `npm run build`. Ela sai na pasta `dist` e roda em qualquer hospedagem de site, até dentro de uma subpasta.

## Controles

| O que fazer | Computador | Celular |
|---|---|---|
| Escolher personagem | clique na grade ou setas | toque na grade |
| Girar | arraste | arraste |
| Chegar perto | roda do mouse ou duplo clique | pinça |
| Ver cada poder | 1 a 5 e R | toque no poder |
| Virar BENNET ou Gigachad | R ou o botão do cartaz | botão do cartaz |

## Onde fica cada coisa

- `src/elenco/dados.js`: nomes, funções, status, poderes, falas e cores de cada personagem
- `src/elenco/principal.js`: a tela, a câmera e as transformações
- `src/elenco/personagem.js`, `materiais.js`, `equipa.js`, `armas.js`: corpo, pele, cabelo, tecido e armas
- `src/elenco/cenario.js`: a praça e as três horas do dia
- `public/assets/elenco`: os modelos 3D
- `public/licencas.txt`: licenças de tudo o que foi usado

Os rostos são inventados. Nenhum personagem copia uma pessoa real.
