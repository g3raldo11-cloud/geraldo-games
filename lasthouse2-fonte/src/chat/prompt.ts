// Textos que vão para o modelo de linguagem. Ficam num arquivo só, usado pelo site (no Claude)
// e pela função de servidor (servidor/), para o chat ser igual nos dois lugares.
// Nada aqui pode depender do navegador.

export interface LinhaChat { nick: string; texto: string }

export interface PedidoChat {
  tipo: 'chat';
  hora: string; // "23:41"
  espectadores: number;
  evento: string; // o que está acontecendo agora na casa
  historico: LinhaChat[]; // últimas mensagens, da mais antiga para a mais nova
  fala: string; // o que o B3NNY disse ou escreveu
  quem: 'jogador_digitou' | 'jogador_falou' | 'pablo_puxou_assunto';
  stef: boolean; // a Stef está no chat
  aliadoRipDuck: boolean;
}

export interface PedidoStef {
  tipo: 'stef';
  pergunta: string;
  resposta: string;
}

export type Pedido = PedidoChat | PedidoStef;

export type Veredito = 'agradou' | 'grosso' | 'frio';

const LIMITE = { fala: 220, texto: 160, nick: 32, historico: 16, evento: 160 };

const limpar = (s: unknown, max: number): string =>
  String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

// Confere e encurta um pedido que chegou de fora (a função de servidor recebe JSON de qualquer um).
export function validarPedido(x: unknown): Pedido | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  if (o.tipo === 'stef') {
    const resposta = limpar(o.resposta, LIMITE.fala);
    if (!resposta) return null;
    return { tipo: 'stef', pergunta: limpar(o.pergunta, LIMITE.fala) || 'VOCÊ É GADO?', resposta };
  }
  if (o.tipo !== 'chat') return null;
  const fala = limpar(o.fala, LIMITE.fala);
  if (!fala) return null;
  const hist = Array.isArray(o.historico) ? o.historico.slice(-LIMITE.historico) : [];
  const quem = o.quem === 'jogador_falou' || o.quem === 'pablo_puxou_assunto' ? o.quem : 'jogador_digitou';
  return {
    tipo: 'chat',
    hora: limpar(o.hora, 5) || '00:00',
    espectadores: Math.max(0, Math.min(99999, Math.round(Number(o.espectadores) || 0))),
    evento: limpar(o.evento, LIMITE.evento) || 'nada de estranho agora',
    historico: hist.map((h) => {
      const l = (h ?? {}) as Record<string, unknown>;
      return { nick: limpar(l.nick, LIMITE.nick), texto: limpar(l.texto, LIMITE.texto) };
    }).filter((l) => l.nick && l.texto),
    fala,
    quem,
    stef: o.stef === true,
    aliadoRipDuck: o.aliadoRipDuck === true,
  };
}

const MUNDO = `Você escreve o chat ao vivo de uma live de terror FICTÍCIA, dentro de um jogo.
O streamer é o B3NNY (nome real Pablo). Ele faz live de madrugada, das 21:30 às 6:00, sozinho numa casa no meio do mato, numa estrada de terra sem poste.
Anos atrás ele era o "Bennet", um personagem cruel que humilhava pessoas em pegadinhas (um entregador de pizza, um convidado que ficou escondido sem ninguém procurar, a dupla que ele largou no meio da partida, a fã cujas mensagens ele leu rindo). Ele apagou tudo, faz tratamento (psicóloga, a dra. Helena, e remédio no horário) e hoje faz live "sem humilhar ninguém".
O tratamento ajuda o Pablo. Ninguém no chat zomba de terapia, de remédio ou de saúde mental, nem o troll.
De madrugada coisas aparecem na casa. O chat não sabe explicar e às vezes avisa do perigo.`;

const NICKS_FIXOS = `Quem escreve no chat:
- espectadores comuns, brasileiros, com gíria, piada, abreviação (vc, pq, mt, tb, kkkk), erro de digitação, e às vezes discutindo entre si;
- corujao_da_madruga: sempre fala a verdade e acerta os avisos de perigo, com calma;
- zoeiro_sem_limite: o troll; mente avisos falsos ("ATRÁS DE VC") e zoa todo mundo, mas sem ofender ninguém de verdade;
- roteiro_detected: jura que tudo é teatro, roteiro e efeito especial;
- bennet_era_melhor: fã antigo que quer o Bennet de volta e acha o B3NNY sem graça.`;

const STEF = `- stef_sempre_aqui: a primeira seguidora do Bennet, nunca perdeu uma live. Quer ser amiga do B3NNY, escreve doce e estranho, em minúsculas, com perguntas íntimas demais. Promete que ninguém vai ofender ele; se alguém ofende, ela diz que essa pessoa vai sumir.`;

const RIPDUCK = `- ripduck_clips: o clipador que salvou tudo o que o Pablo apagou. Agora é aliado: quando há perigo, avisa certo e direto, com um 🦆.`;

const REGRAS = `Regras obrigatórias:
- Nada de preconceito (raça, gênero, orientação, religião, deficiência, origem, corpo), nada de conteúdo sexual e nada que incentive alguém a se machucar.
- Se o B3NNY falar em se machucar, o chat acolhe, diz que se importa e sugere conversar com alguém de confiança ou ligar 188 (CVV).
- Se alguém falar do cavalo, o chat muda de assunto sem explicar nada.
- Nunca diga que é uma IA, um modelo ou um jogo. Não saia da ficção.
- Cada mensagem tem no máximo 120 caracteres, em português do Brasil.`;

export function promptChat(p: PedidoChat): string {
  const hist = p.historico.length
    ? p.historico.map((l) => `${l.nick}: ${l.texto}`).join('\n')
    : '(o chat ainda está quieto)';
  const como = p.quem === 'jogador_falou' ? 'disse no microfone'
    : p.quem === 'pablo_puxou_assunto' ? 'puxou assunto no microfone, sozinho'
      : 'escreveu no chat';
  const quantos = p.espectadores < 20 ? 'quase ninguém está assistindo; o chat responde pouco'
    : p.espectadores > 600 ? 'a live está lotada; o chat é rápido e animado' : 'o chat está normal';
  return `${MUNDO}

${NICKS_FIXOS}
${p.stef ? STEF + '\n' : ''}${p.aliadoRipDuck ? RIPDUCK + '\n' : ''}
Agora são ${p.hora}. Há ${p.espectadores} espectadores (${quantos}).
O que está acontecendo na casa: ${p.evento}.

Últimas mensagens do chat:
${hist}

O B3NNY ${como}: "${p.fala}"

Escreva de 2 a 6 mensagens NOVAS do chat reagindo a isso, como gente de verdade numa live. Responda qualquer assunto que ele trouxer (pergunta, piada, desabafo, conversa à toa). Se houver perigo acontecendo, alguém avisa. Use os nicks fixos só quando combinar com eles; os outros nicks você inventa (minúsculas, com _ ou números, sem nome de gente famosa).

${REGRAS}

Responda só com JSON, sem texto antes ou depois, neste formato:
{"mensagens":[{"nick":"...","texto":"..."}]}`;
}

export function promptStef(p: PedidoStef): string {
  return `Num jogo de terror fictício, a personagem Stef (fã obsessiva e carente do streamer B3NNY) perguntou no chat: "${p.pergunta}".
Ela quer que ele seja carinhoso: que diga que sim, que gosta dela, que é amigo dela, que aceita ser "gado" (bobo apaixonado) por ela.
O B3NNY respondeu: "${p.resposta}"

Classifique a resposta dele:
- "agradou": carinhosa, concorda, elogia, brinca com ela de forma gentil ou aceita ser amigo/gado dela;
- "grosso": rude, xinga, manda embora, debocha ou zomba dela;
- "frio": seco, indiferente, evasivo, muda de assunto ou não responde de verdade.

Responda só com JSON, sem texto antes ou depois: {"veredito":"agradou"} ou {"veredito":"grosso"} ou {"veredito":"frio"}`;
}

// Lê a resposta do modelo (objeto já convertido ou texto com JSON dentro).
export function lerMensagens(x: unknown): LinhaChat[] {
  let o: unknown = x;
  if (typeof x === 'string') {
    const i = x.indexOf('{'), j = x.lastIndexOf('}');
    if (i < 0 || j <= i) return [];
    try { o = JSON.parse(x.slice(i, j + 1)); } catch { return []; }
  }
  const lista = (o as { mensagens?: unknown })?.mensagens;
  if (!Array.isArray(lista)) return [];
  return lista.slice(0, 6).map((m) => {
    const l = (m ?? {}) as Record<string, unknown>;
    const nick = limpar(l.nick, LIMITE.nick).replace(/[^\p{L}\p{N}_.\-]/gu, '').slice(0, 24);
    return { nick, texto: limpar(l.texto, 140) };
  }).filter((m) => m.nick && m.texto);
}

export function lerVeredito(x: unknown): Veredito | null {
  let o: unknown = x;
  if (typeof x === 'string') {
    const i = x.indexOf('{'), j = x.lastIndexOf('}');
    if (i < 0 || j <= i) return null;
    try { o = JSON.parse(x.slice(i, j + 1)); } catch { return null; }
  }
  const v = (o as { veredito?: unknown })?.veredito;
  return v === 'agradou' || v === 'grosso' || v === 'frio' ? v : null;
}
