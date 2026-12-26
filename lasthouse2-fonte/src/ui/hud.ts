// HUD: mira, dica, legendas, hora, status do remédio, avisos, flash e painel do modo teste.

const $ = (id: string): HTMLElement => document.getElementById(id)!;

export class Hud {
  private raiz = $('hud');
  private mira = $('mira');
  private dicaEl = $('dica');
  private legendaEl = $('legenda');
  private horaEl = $('hora-toast');
  private remedioEl = $('remedio-status');
  private avisoEl = $('aviso-toast');
  private testeEl = $('teste-info');
  private flashEl = $('flash');
  private legendaAte = 0;
  private horaAte = 0;
  private avisoAte = 0;
  private flashV = 0;
  legendasLigadas = true;
  reduzirFlashes = false;
  private tempo = 0;

  mostrar(v: boolean): void { this.raiz.classList.toggle('escondido', !v); }

  dica(texto: string | null, ativa = false): void {
    this.dicaEl.textContent = texto ?? '';
    this.mira.classList.toggle('ativa', ativa);
  }

  // sentado, no PC ou de pé: cada um põe os textos num canto que não tampa nada
  modo(m: string): void { this.raiz.dataset.modo = m; }

  // na hora do susto somem os textos todos: só fica o que está na frente dos olhos
  limparTela(v: boolean): void { this.raiz.classList.toggle('so-susto', v); }

  esconderMira(v: boolean): void { this.mira.classList.toggle('oculta', v); }

  legenda(quem: string, texto: string, duracao: number, classe = ''): void {
    if (!this.legendasLigadas) return;
    this.legendaEl.innerHTML = '';
    const q = document.createElement('span');
    q.className = `quem ${classe}`;
    q.textContent = `${quem}: `;
    const t = document.createElement('span');
    t.textContent = texto;
    this.legendaEl.append(q, t);
    this.legendaAte = this.tempo + Math.max(1.6, duracao + 0.4);
  }

  limparLegenda(): void { this.legendaEl.innerHTML = ''; this.legendaAte = 0; }

  hora(texto: string): void {
    this.horaEl.textContent = texto;
    this.horaEl.classList.add('visivel');
    this.horaAte = this.tempo + 3.5;
  }

  aviso(texto: string, duracao = 3): void {
    this.avisoEl.textContent = texto;
    this.avisoEl.classList.add('visivel');
    this.avisoAte = this.tempo + duracao;
  }

  // a hora cheia foi guardada (dá para continuar daqui)
  salvou(): void { this.aviso('Noite salva.', 2); }

  remedio(texto: string): void { this.remedioEl.textContent = texto; }

  teste(texto: string | null): void {
    this.testeEl.classList.toggle('escondido', texto === null);
    if (texto !== null) this.testeEl.textContent = texto;
  }

  // os dados da câmera que o Pablo leva na cabeça quando levanta (CAM 2)
  private camEl = $('cam2');
  private camTxt = '';
  camera(sim: boolean, minuto: number, t: number, luz: boolean): void {
    this.camEl.classList.toggle('escondido', !sim);
    if (!sim) return;
    const s = Math.floor(minuto * 60) % 86400, dois = (n: number): string => String(Math.floor(n)).padStart(2, '0');
    const txt = `${minuto >= 1440 ? '24' : '23'}/12  ${dois(s / 3600)}:${dois((s / 60) % 60)}:${dois(s % 60)}`;
    if (txt === this.camTxt) return;
    this.camTxt = txt;
    $('cam2-hora').textContent = txt;
    $('cam2-bat').style.width = `${Math.max(8, 100 - t / 11)}%`;
    $('cam2-luz').textContent = luz ? 'LUZ' : 'F: LIGAR A LUZ';
    this.camEl.classList.toggle('pisca', Math.floor(t * 1.4) % 2 === 0);
  }

  // linha de objetivo fixa no topo da tela
  objetivo(texto: string | null, perigo = false): void {
    const o = $('objetivo');
    o.classList.toggle('escondido', !texto);
    o.classList.toggle('perigo', perigo);
    if (texto && o.textContent !== texto) o.textContent = texto;
  }

  // barra vertical do lado direito (0..1); null esconde
  private barraValor = -1;
  barra(rotulo: string | null, valor = 0): void {
    const b = $('barra-lado');
    b.classList.toggle('escondido', rotulo === null);
    if (rotulo === null) { this.barraValor = -1; return; }
    $('bl-rotulo').textContent = rotulo;
    const v = Math.max(0, Math.min(1, valor));
    if (this.barraValor >= 0 && v - this.barraValor > 0.15) { b.classList.remove('tremendo'); void b.offsetWidth; b.classList.add('tremendo'); }
    this.barraValor = v;
    $('bl-cheio').style.height = `${Math.round(v * 100)}%`;
    $('bl-valor').textContent = `${Math.round(v * 100)}%`;
  }

  // caixa de respostas (opções 1, 2, 3); null esconde
  aoEscolher: ((i: number) => void) | null = null;
  dialogo(pergunta: string | null, opcoes: string[] = []): void {
    const d = $('dialogo');
    d.classList.toggle('escondido', pergunta === null);
    if (pergunta === null) return;
    $('dl-pergunta').textContent = pergunta;
    const lista = $('dl-opcoes');
    lista.innerHTML = '';
    opcoes.forEach((t, i) => {
      const li = document.createElement('li');
      const n = document.createElement('b');
      n.textContent = String(i + 1);
      li.append(n, document.createTextNode(t));
      li.addEventListener('click', () => this.aoEscolher?.(i));
      lista.append(li);
    });
    this.dialogoTempo(1);
  }

  dialogoTempo(frac: number): void { $('dl-tempo-cheio').style.width = `${Math.max(0, Math.min(1, frac)) * 100}%`; }

  // flash branco (susto). Com "reduzir flashes", vira um escurecimento rápido.
  flash(forca = 1): void { this.flashV = Math.max(this.flashV, forca); }

  atualizar(dt: number): void {
    this.tempo += dt;
    if (this.legendaAte && this.tempo > this.legendaAte) this.limparLegenda();
    if (this.horaAte && this.tempo > this.horaAte) { this.horaEl.classList.remove('visivel'); this.horaAte = 0; }
    if (this.avisoAte && this.tempo > this.avisoAte) { this.avisoEl.classList.remove('visivel'); this.avisoAte = 0; }
    this.flashV = Math.max(0, this.flashV - dt * 2.2);
    if (this.reduzirFlashes) {
      this.flashEl.style.background = '#000';
      this.flashEl.style.opacity = String(this.flashV * 0.5);
    } else {
      this.flashEl.style.background = '#fff';
      this.flashEl.style.opacity = String(this.flashV * 0.9);
    }
  }
}

export function painel(id: string, visivel: boolean): void {
  $(id).classList.toggle('escondido', !visivel);
}

export function el<T extends HTMLElement = HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}
