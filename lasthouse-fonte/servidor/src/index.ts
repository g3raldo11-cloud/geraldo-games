import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import * as z from 'zod/v4';
import { validarPedido, promptChat, promptStef, lerMensagens, type PedidoChat, type PedidoStef } from '../../src/chat/prompt';

// Função de servidor do chat com IA do LAST HOUSE ONLINE (Cloudflare Worker).
// A chave da API fica só aqui, guardada como segredo do Worker (ANTHROPIC_API_KEY).
// O site manda só o contexto da live (hora, espectadores, últimas mensagens...) e o
// texto do pedido é montado aqui, então ninguém usa a chave para outra coisa.

interface Env {
  ANTHROPIC_API_KEY: string;
  ORIGENS?: string; // origens permitidas, separadas por vírgula ("*" libera todas)
}

const MODELO = 'claude-opus-5-6';
const MAX_CORPO = 16 * 1024;

const Mensagens = z.object({
  mensagens: z.array(z.object({ nick: z.string(), texto: z.string() })),
});
const Julgamento = z.object({ veredito: z.enum(['agradou', 'grosso', 'frio']) });

function cabecalhos(origem: string, env: Env): Record<string, string> | null {
  const permitidas = (env.ORIGENS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const ok = permitidas.includes('*') || permitidas.includes(origem);
  if (!ok) return null;
  return {
    'Access-Control-Allow-Origin': permitidas.includes('*') ? '*' : origem,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function json(corpo: unknown, status: number, cab: Record<string, string>): Response {
  return new Response(JSON.stringify(corpo), { status, headers: { ...cab, 'Content-Type': 'application/json; charset=utf-8' } });
}

async function pedirChat(cliente: Anthropic, p: PedidoChat): Promise<{ mensagens: { nick: string; texto: string }[] }> {
  const r = await cliente.beta.messages.parse({
    model: MODELO,
    max_tokens: 4000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low', format: betaZodOutputFormat(Mensagens) },
    messages: [{ role: 'user', content: promptChat(p) }],
  });
  // recusa, corte ou saída fora do formato: o site usa as respostas prontas
  if (r.stop_reason !== 'end_turn' || !r.parsed_output) return { mensagens: [] };
  return { mensagens: lerMensagens(r.parsed_output) };
}

async function julgarStef(cliente: Anthropic, p: PedidoStef): Promise<{ veredito: string | null }> {
  const r = await cliente.beta.messages.parse({
    model: MODELO,
    max_tokens: 2000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low', format: betaZodOutputFormat(Julgamento) },
    messages: [{ role: 'user', content: promptStef(p) }],
  });
  if (r.stop_reason !== 'end_turn' || !r.parsed_output) return { veredito: null };
  return { veredito: r.parsed_output.veredito };
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const origem = req.headers.get('Origin') ?? '';
    const cab = cabecalhos(origem, env);
    if (!cab) return new Response('origem não permitida', { status: 403 });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cab });
    if (req.method !== 'POST') return json({ erro: 'use POST' }, 405, cab);
    if (!env.ANTHROPIC_API_KEY) return json({ erro: 'sem chave' }, 503, cab);
    const texto = await req.text();
    if (texto.length > MAX_CORPO) return json({ erro: 'pedido grande demais' }, 413, cab);
    let bruto: unknown;
    try { bruto = JSON.parse(texto); } catch { return json({ erro: 'json inválido' }, 400, cab); }
    const pedido = validarPedido(bruto);
    if (!pedido) return json({ erro: 'pedido inválido' }, 400, cab);

    const cliente = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
    try {
      if (pedido.tipo === 'stef') return json(await julgarStef(cliente, pedido), 200, cab);
      return json(await pedirChat(cliente, pedido), 200, cab);
    } catch (e) {
      // o SDK já tenta de novo sozinho; aqui só repassa o tipo do erro
      if (e instanceof Anthropic.RateLimitError) return json({ erro: 'ocupado' }, 429, cab);
      if (e instanceof Anthropic.APIConnectionError) return json({ erro: 'sem conexão com a API' }, 502, cab);
      if (e instanceof Anthropic.APIError) return json({ erro: `erro da API (${e.status ?? '?'})` }, 502, cab);
      return json({ erro: 'resposta fora do formato' }, 502, cab);
    }
  },
} satisfies ExportedHandler<Env>;
