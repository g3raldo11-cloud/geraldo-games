import { BASE } from '../config';
import { filtrar } from './filtro';
import { promptChat, promptStef, lerMensagens, lerVeredito, type PedidoChat, type PedidoStef, type LinhaChat, type Veredito } from './prompt';

// Chat com IA. Três caminhos, nesta ordem:
// 1) rodando como artefato do Claude: pede ao Claude da própria pessoa (capacidade "sample");
// 2) uma função de servidor (servidor/), com a chave da API guardada lá: URL em ?ia= ou public/ia.json;
// 3) sem nada disso (ou sem internet): o chat usa as respostas prontas.
// Um pedido por vez; se der erro ou demorar, o chat segue com as respostas prontas.

type Amostra = ((entrada: string, op?: Record<string, unknown>) => Promise<{ text: string }>) & {
  json: (entrada: string, op?: Record<string, unknown>) => Promise<unknown>;
};
interface ErroAmostra { code?: string; message?: string }

export type EstadoIA = 'procurando' | 'artefato' | 'servidor' | 'sem_ia' | 'recusada';

const TEMPO_MAX = 20000;

export class IA {
  estado: EstadoIA = 'procurando';
  private amostra: Amostra | null = null;
  private url = '';
  private ocupada = false;
  private esperarAte = 0;
  private falhas = 0;
  funcionou = false; // já respondeu pelo menos uma vez
  aoMudar: (() => void) | null = null;

  iniciar(): void {
    const q = new URLSearchParams(location.search).get('ia');
    // ?ia=https://... (ou http://localhost para testar a função de servidor no computador)
    if (q && /^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1)[:/])/.test(q)) this.usarServidor(q);
    else {
      fetch(`${BASE}ia.json`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((j: { url?: unknown } | null) => {
          const u = j?.url;
          if (typeof u === 'string' && /^https:\/\//.test(u)) this.usarServidor(u);
        })
        .catch(() => { /* sem arquivo: tudo bem */ });
    }
    // o Claude entrega a capacidade um pouco depois (nunca na primeira execução do script)
    let tentativas = 0;
    const procurar = (): void => {
      const cl = (window as unknown as { claude?: { use?: (n: string) => Promise<unknown> } }).claude;
      if (cl && typeof cl.use === 'function') {
        cl.use('sample').then((s) => {
          if (s && typeof s === 'function') { this.amostra = s as Amostra; this.estado = 'artefato'; this.aoMudar?.(); }
        }).catch(() => { /* sem Claude */ });
        return;
      }
      if (++tentativas < 20) window.setTimeout(procurar, 500);
    };
    procurar();
    window.setTimeout(() => { if (this.estado === 'procurando') { this.estado = 'sem_ia'; this.aoMudar?.(); } }, 12000);
  }

  private usarServidor(u: string): void {
    this.url = u;
    if (this.estado !== 'artefato') { this.estado = 'servidor'; this.aoMudar?.(); }
  }

  get disponivel(): boolean { return this.estado === 'artefato' || this.estado === 'servidor'; }
  get livre(): boolean { return this.disponivel && !this.ocupada && Date.now() >= this.esperarAte; }

  descricao(): string {
    switch (this.estado) {
      case 'artefato': return this.funcionou ? 'ligado (Claude)' : 'pronto (Claude): pede permissão na primeira mensagem';
      case 'servidor': return 'ligado (servidor)';
      case 'recusada': return 'sem permissão: usando respostas prontas';
      case 'procurando': return 'procurando...';
      default: return 'desligado: usando respostas prontas';
    }
  }

  private falhou(espera: number): void {
    this.falhas++;
    this.esperarAte = Date.now() + Math.min(120000, espera * this.falhas);
  }

  private async perguntar(texto: string, pedido: PedidoChat | PedidoStef): Promise<unknown> {
    if (this.estado === 'artefato' && this.amostra) {
      const ctl = new AbortController();
      const t = window.setTimeout(() => ctl.abort(), TEMPO_MAX);
      try {
        return await this.amostra.json(texto, { modelTier: 'default', cache: false, signal: ctl.signal });
      } catch (e) {
        const code = (e as ErroAmostra)?.code;
        if (code === 'not_granted') { this.amostra = null; this.estado = this.url ? 'servidor' : 'recusada'; this.aoMudar?.(); }
        else if (code === 'rate_limited') this.falhou(60000);
        else this.falhou(8000);
        return null;
      } finally { window.clearTimeout(t); }
    }
    if (this.estado === 'servidor' && this.url) {
      const ctl = new AbortController();
      const t = window.setTimeout(() => ctl.abort(), TEMPO_MAX);
      try {
        const r = await fetch(this.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pedido), signal: ctl.signal });
        if (r.status === 429) { this.falhou(30000); return null; }
        if (!r.ok) { this.falhou(10000); return null; }
        return await r.json();
      } catch {
        this.falhou(10000);
        return null;
      } finally { window.clearTimeout(t); }
    }
    return null;
  }

  // Mensagens novas do chat (já filtradas). null = use as respostas prontas.
  async chat(p: PedidoChat): Promise<LinhaChat[] | null> {
    if (!this.livre) return null;
    this.ocupada = true;
    try {
      const r = await this.perguntar(promptChat(p), p);
      const msgs = lerMensagens(r).filter((m) => filtrar(m.texto) === 'ok' && filtrar(m.nick) === 'ok');
      if (!msgs.length) return null;
      this.funcionou = true;
      this.falhas = 0;
      this.aoMudar?.();
      return msgs;
    } finally { this.ocupada = false; }
  }

  // A Stef julga a resposta do "VOCÊ É GADO?". null = sem IA (o jogo decide sozinho).
  async julgarStef(p: PedidoStef): Promise<Veredito | null> {
    if (!this.disponivel) return null;
    // este pedido importa mais: espera a vez por até 8 s
    for (let i = 0; i < 16 && this.ocupada; i++) await new Promise((r) => window.setTimeout(r, 500));
    if (this.ocupada) return null;
    this.ocupada = true;
    try {
      const r = await this.perguntar(promptStef(p), p);
      const v = lerVeredito(r);
      if (v) { this.funcionou = true; this.falhas = 0; }
      return v;
    } finally { this.ocupada = false; }
  }
}

// Sem IA: decide pelo jeito da resposta (palavras carinhosas x grosseria x secura).
export function julgarSemIA(resposta: string): Veredito {
  const t = resposta.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/\b(idiota|chata|louca|doida|maluca|sai|some|vaza|cala|ridicul|feia|esquisita|nojent|bizarr|bloque|bani|otaria|lixo|psicopata|surtada)\w*/.test(t)) return 'grosso';
  const nega = /\b(nao|nunca|jamais|nem|n)\b/.test(t);
  if (!nega && /(\bsim\b|\bsou\b|claro|com certeza|\baham\b|\buhum\b|\bgado\b|te amo|\bamo\b|gosto|adoro|amiga|amigos|linda|fofa|querida|obrigad|s2|<3|❤)/.test(t)) return 'agradou';
  return 'frio';
}
