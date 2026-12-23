// Microfone: o que o jogador fala vira mensagem do B3NNY para o chat.
// Usa o reconhecimento de voz do próprio navegador (Chrome e Edge; o Firefox não tem).
// Liga só com clique ou tecla (M). Se não der, o chat continua por texto.

export type EstadoMic = 'indisponivel' | 'parado' | 'ouvindo' | 'negado';

interface ResultadoVoz { isFinal: boolean; 0: { transcript: string } }
interface EventoVoz { resultIndex: number; results: ArrayLike<ResultadoVoz> }
interface Reconhecedor {
  lang: string; continuous: boolean; interimResults: boolean; maxAlternatives: number;
  start(): void; stop(): void; abort(): void;
  onresult: ((e: EventoVoz) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}
type Construtor = new () => Reconhecedor;

export class Voz {
  estado: EstadoMic;
  parcial = '';
  motivo = '';
  aoFinal: ((texto: string) => void) | null = null;
  aoMudar: (() => void) | null = null;
  private rec: Reconhecedor | null = null;
  private querOuvir = false;
  private reinicios = 0;
  private ultimoInicio = 0;
  private Ctor: Construtor | null;

  constructor() {
    const w = window as unknown as { SpeechRecognition?: Construtor; webkitSpeechRecognition?: Construtor };
    this.Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
    this.estado = this.Ctor ? 'parado' : 'indisponivel';
    if (!this.Ctor) this.motivo = 'este navegador não reconhece voz (use Chrome ou Edge)';
  }

  get disponivel(): boolean { return this.estado !== 'indisponivel' && this.estado !== 'negado'; }

  private mudar(e: EstadoMic): void {
    if (this.estado === e) return;
    this.estado = e;
    this.aoMudar?.();
  }

  // chamar só a partir de um clique ou tecla
  ligar(): void {
    if (!this.Ctor || this.estado === 'negado') return;
    this.querOuvir = true;
    this.reinicios = 0;
    this.comecar();
  }

  desligar(): void {
    this.querOuvir = false;
    this.parcial = '';
    try { this.rec?.stop(); } catch { /* já parou */ }
    if (this.estado === 'ouvindo') this.mudar('parado');
    this.aoMudar?.();
  }

  alternar(): void {
    if (this.estado === 'ouvindo' || this.querOuvir) this.desligar();
    else this.ligar();
  }

  private comecar(): void {
    if (!this.Ctor) return;
    if (!this.rec) {
      const r = new this.Ctor();
      r.lang = 'pt-BR';
      r.continuous = true;
      r.interimResults = true;
      r.maxAlternatives = 1;
      r.onstart = () => { this.ultimoInicio = performance.now(); this.mudar('ouvindo'); };
      r.onresult = (e) => {
        let parcial = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i];
          const t = res[0].transcript.trim();
          if (!t) continue;
          if (res.isFinal) { this.parcial = ''; this.aoFinal?.(t); }
          else parcial += (parcial ? ' ' : '') + t;
        }
        this.parcial = parcial;
        this.aoMudar?.();
      };
      r.onerror = (e) => {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
          this.querOuvir = false;
          this.motivo = 'o microfone não foi liberado aqui. Dá para escrever no chat.';
          this.mudar('negado');
        } else if (e.error === 'audio-capture') {
          this.querOuvir = false;
          this.motivo = 'nenhum microfone encontrado. Dá para escrever no chat.';
          this.mudar('negado');
        }
        // no-speech, aborted, network: o onend decide se volta a ouvir
      };
      r.onend = () => {
        this.parcial = '';
        if (this.querOuvir && this.estado !== 'negado') {
          // o navegador para sozinho depois de um silêncio: volta a ouvir, sem ficar em loop
          const rapido = performance.now() - this.ultimoInicio < 1500;
          this.reinicios = rapido ? this.reinicios + 1 : 0;
          if (this.reinicios < 5) { window.setTimeout(() => { if (this.querOuvir) this.iniciarRec(); }, rapido ? 800 : 150); return; }
          this.querOuvir = false;
        }
        if (this.estado === 'ouvindo') this.mudar('parado');
        this.aoMudar?.();
      };
      this.rec = r;
    }
    this.iniciarRec();
  }

  private iniciarRec(): void {
    try { this.rec?.start(); } catch { /* já estava ouvindo */ }
  }
}
