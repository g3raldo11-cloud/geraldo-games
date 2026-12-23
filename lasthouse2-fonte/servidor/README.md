# Chat com IA do LAST HOUSE ONLINE: função de servidor

O chat da live pode responder qualquer assunto usando o Claude, da Anthropic.

- **Jogando no Claude (artefato):** não precisa de nada. O jogo pede ao Claude de quem está jogando, que autoriza na primeira mensagem.
- **Jogando no site (GitHub Pages):** o site não pode guardar a chave da API, porque qualquer um veria. A chave fica nesta função de servidor (um Cloudflare Worker), e o site só manda o contexto da live.
- **Sem a função e sem o Claude:** o chat usa as mais de 300 respostas prontas.

O texto do pedido é montado aqui (`../src/chat/prompt.ts`, o mesmo arquivo que o site usa). A função recusa pedidos de sites fora da lista `ORIGENS`, encurta tudo o que chega e só devolve mensagens curtas do chat. Assim ninguém usa a sua chave para outra coisa.

## Modelo

A função usa o **Claude Opus 5.6** (`claude-opus-5-6`), com esforço baixo (`effort: "low"`), que é rápido o bastante para um chat. Esse modelo exige a retenção de dados de 30 dias da organização. A troca automática de modelo em caso de recusa (`fallbacks: "default"`) está ligada.

## Como publicar

Você precisa do Node 20 ou mais novo, de uma conta grátis na Cloudflare e de uma chave da API da Anthropic (console.anthropic.com → API Keys).

```bash
cd lasthouse-fonte/servidor
npm install
npx wrangler login
npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler deploy
```

O comando `secret put` pede a chave e a guarda como segredo do Worker. Ela nunca vai para o código nem para o site.

O `deploy` mostra o endereço da função, algo como `https://lasthouse-chat-ia.SUA-CONTA.workers.dev`.

## Ligar no site

1. Coloque o endereço em `lasthouse-fonte/public/ia.json`:

   ```json
   { "url": "https://lasthouse-chat-ia.SUA-CONTA.workers.dev" }
   ```

2. Gere o site de novo (`npm run build` na pasta `lasthouse-fonte`) e publique.

Para testar antes, abra o jogo com `?ia=` e o endereço no fim da URL, por exemplo
`https://g3raldo11-cloud.github.io/geraldo-games/lasthouse/?ia=https://lasthouse-chat-ia.SUA-CONTA.workers.dev`.

Se o site estiver em outro endereço, acrescente-o em `ORIGENS`, no `wrangler.toml`, e publique de novo.

## Testar no computador

Crie um arquivo `.dev.vars` (não vai para o Git) com:

```
ANTHROPIC_API_KEY=sua-chave
```

Depois rode `npm run dev` e abra o jogo com `?ia=http://localhost:8787`.

## O que a função recebe

`POST` com JSON:

- `{"tipo":"chat", "hora", "espectadores", "evento", "historico":[{nick,texto}], "fala", "quem", "stef", "aliadoRipDuck"}` → `{"mensagens":[{nick,texto}]}`
- `{"tipo":"stef", "pergunta", "resposta"}` → `{"veredito":"agradou" | "grosso" | "frio"}`

Se der erro ou demorar, o jogo continua com as respostas prontas.
