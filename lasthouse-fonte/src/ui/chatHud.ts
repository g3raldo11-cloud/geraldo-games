import type { Chat, Msg } from '../chat/chat';

// O chat da live também na tela do jogo, com letra grande: dá para ler sem chegar perto do monitor.
// Tudo o que vem do chat entra como texto (textContent), nunca como HTML.

const MAX = 8;

export class ChatHud {
  private raiz = document.getElementById('chat-hud')!;
  private lista = document.getElementById('ch-lista')!;
  private espect = document.getElementById('ch-espect')!;
  private tend = document.getElementById('ch-tend')!;
  private vivo = document.getElementById('ch-vivo')!;
  private mic = document.getElementById('ch-mic')!;
  private parcial = document.getElementById('ch-parcial')!;
  private itens: { el: HTMLElement; t: number; id: number }[] = [];
  private tempo = 0;
  private ultimoEspect = 0;
  private tTend = 0;
  ligado = true;

  constructor(chat: Chat) {
    chat.ouvir((m) => this.adicionar(m));
  }

  private adicionar(m: Msg): void {
    const d = document.createElement('div');
    d.className = `ch-msg ${m.tipo}`;
    const n = document.createElement('b');
    n.textContent = `${m.nick}: `;
    n.style.color = m.tipo === 'pablo' ? '#ff7b70' : m.cor;
    const t = document.createElement('span');
    t.textContent = m.texto;
    d.append(n, t);
    this.lista.appendChild(d);
    this.itens.push({ el: d, t: this.tempo, id: m.id });
    while (this.itens.length > MAX) this.itens.shift()!.el.remove();
  }

  // a mensagem de quem foi expulso some da tela também
  riscar(id: number, texto: string): void {
    const i = this.itens.find((x) => x.id === id);
    if (!i) return;
    i.el.classList.add('removida');
    const s = i.el.querySelector('span');
    if (s) s.textContent = texto;
  }

  limpar(): void {
    for (const i of this.itens) i.el.remove();
    this.itens = [];
  }

  microfone(estado: '' | 'ouvindo' | 'parado' | 'indisponivel', parcial = ''): void {
    this.mic.textContent = estado === 'ouvindo' ? '🎤 ouvindo' : estado === 'parado' ? '🎤 M liga' : estado === 'indisponivel' ? '🎤 sem microfone' : '';
    this.mic.className = estado;
    this.parcial.textContent = parcial;
    this.parcial.classList.toggle('escondido', !parcial);
  }

  atualizar(dt: number, visivel: boolean, espectadores: number, aoVivo: boolean): void {
    this.tempo += dt;
    const mostrar = visivel && this.ligado;
    this.raiz.classList.toggle('escondido', !mostrar);
    if (!mostrar) return;
    this.vivo.textContent = aoVivo ? '● AO VIVO' : '○ OFFLINE';
    this.vivo.className = aoVivo ? 'vivo' : 'offline';
    const e = Math.max(0, Math.round(espectadores));
    this.espect.textContent = `👁 ${e}`;
    this.espect.classList.toggle('pouco', e < 40);
    this.tTend -= dt;
    if (this.tTend <= 0) {
      this.tTend = 2;
      const d = e - this.ultimoEspect;
      this.tend.textContent = d > 1 ? '▲' : d < -1 ? '▼' : '';
      this.tend.className = d > 1 ? 'sobe' : d < -1 ? 'desce' : '';
      this.ultimoEspect = e;
    }
    // mensagens antigas vão apagando devagar
    for (const i of this.itens) {
      const idade = this.tempo - i.t;
      i.el.style.opacity = String(idade < 20 ? 1 : Math.max(0.35, 1 - (idade - 20) / 30));
    }
  }
}
