import type { MotorAudio } from '../audio/motor';
import { arquivo } from '../config';

// Tela cheia do CLIPES DA LIVE: o clipe que o ripduck_clips mandou, em loop por 1 minuto,
// com o som estourado (distorcido) e no volume máximo, sem limitador: é para ser muito alto mesmo.

export class TelaClipe {
  private raiz = document.createElement('div');
  private video = document.createElement('video');
  private tempo = document.createElement('div');
  private ligacao: { desligar(): void } | null = null;
  ativo = false;
  private restante = 0;

  // nome: sem extensão (tem .webm e .mp4; o navegador escolhe o que consegue tocar)
  constructor(private audio: MotorAudio, nome: string) {
    this.raiz.className = 'clipe-tela escondido';
    for (const [ext, tipo] of [['webm', 'video/webm; codecs="vp9, opus"'], ['mp4', 'video/mp4']]) {
      const s = document.createElement('source');
      s.src = arquivo(`${nome}.${ext}`);
      s.type = tipo;
      this.video.appendChild(s);
    }
    this.video.loop = true;
    this.video.preload = 'none'; // só baixa quando o ripduck_clips promete o clipe
    this.video.playsInline = true;
    const topo = document.createElement('div');
    topo.className = 'clipe-topo';
    topo.innerHTML = '<span class="clipe-logo">▶ CLIPES DA LIVE</span><span class="clipe-de">clipe de <b>ripduck_clips</b> 🦆</span>';
    this.tempo.className = 'clipe-tempo';
    topo.appendChild(this.tempo);
    const ruido = document.createElement('div');
    ruido.className = 'clipe-ruido';
    this.raiz.append(this.video, ruido, topo);
    document.getElementById('hud')!.appendChild(this.raiz);
  }

  // começa a baixar o vídeo (chamado quando ele promete mandar o clipe)
  preparar(): void {
    if (this.video.preload !== 'auto') { this.video.preload = 'auto'; this.video.load(); }
  }

  abrir(segundos: number): void {
    this.preparar();
    this.ativo = true;
    this.restante = segundos;
    this.raiz.classList.remove('escondido');
    this.video.currentTime = 0;
    this.ligacao = this.audio.conectarMidia(this.video, { distorcao: 1, volume: 2, semLimite: true });
    this.video.muted = !this.ligacao; // sem o motor de áudio o volume da Configuração não valeria: fica mudo
    void this.video.play().catch(() => { /* sem permissão para tocar: a imagem fica parada */ });
    this.atualizarTempo();
  }

  fechar(): void {
    this.ativo = false;
    this.video.pause();
    this.ligacao?.desligar();
    this.ligacao = null;
    this.raiz.classList.add('escondido');
  }

  // devolve true quando o minuto acabou
  atualizar(dt: number): boolean {
    if (!this.ativo) return false;
    // pausa junto com o jogo (o áudio do jogo é suspenso na pausa)
    if (!this.audio.rodandoAgora) { if (!this.video.paused) this.video.pause(); return false; }
    if (this.video.paused) void this.video.play().catch(() => { /* idem */ });
    this.restante -= dt;
    this.atualizarTempo();
    return this.restante <= 0;
  }

  private atualizarTempo(): void {
    const s = Math.max(0, Math.ceil(this.restante));
    this.tempo.textContent = `0:${String(s).padStart(2, '0')}`;
  }
}
