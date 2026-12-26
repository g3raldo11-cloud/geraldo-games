import * as THREE from 'three';
import { GERADORES } from './sintese';
import Oficina from './oficina.worker?worker&inline';
import { NIVEL, baixar } from '../mundo/recursos';

// Motor de áudio: barramentos -> volume geral -> compressor limitador -> corte suave -> saída.
// O limitador garante que nenhum som (nem o susto "estourado") passe do teto seguro.
// A única exceção é o clipe do Rip Duck: a pedido do dono do jogo ele sai direto, sem limitador e no
// volume máximo. O volume da Configuração continua valendo para ele, e a tela de aviso conta isso.

export type Barramento = 'efeitos' | 'ambiente' | 'vozes' | 'musica';

export interface OpcoesSom {
  pos?: THREE.Vector3;
  volume?: number;
  loop?: boolean;
  taxa?: number;
  bus?: Barramento;
  atraso?: number;
  distRef?: number;
  filtro?: number; // passa-baixa (Hz), ex.: som atrás do vidro
  analisar?: boolean; // passa pelo analisador (boca do Pablo)
}

export interface Som {
  fonte: AudioBufferSourceNode;
  ganho: GainNode;
  panner: PannerNode | null;
  duracao: number;
  parar(fade?: number): void;
  mover(p: THREE.Vector3): void;
}

export const VOZES = ['p_abertura', 'p_remedio_hoje', 'p_fala_comigo', 'p_ta_vindo', 'p_nao_e_loucura', 'p_tao_vendo', 'p_olha_tela',
  'p_respira', 'p_apaguei', 'p_personagem', 'p_tomei', 'p_ja_tomei', 'p_solta', 'p_foi_embora', 'p_viram', 'p_amanheceu',
  'p_volta_cadeira', 'p_janela', 'p_canto', 'p_obrigado', 'p_quem_chegou', 'p_to_bem', 'p_travou',
  'b_olha', 'b_gostavam', 'b_descansa', 'b_cadeira', 'b_atuando', 'b_lembra', 'b_boa_noite',
  'p_conversa_fantasma', 'p_conversa_madrugada', 'p_conversa_comida', 'p_conversa_jogo', 'p_conversa_sono', 'p_conversa_bennet',
  'p_juro', 'p_nao_e_loucura2', 'p_caiu_live', 'p_voltou_live',
  'p_porta_pizza', 'p_corre', 'p_luz', 'p_em_casa', 'n_pizza', 'n_q1', 'n_q2', 'n_q3', 'n_q4', 'n_q5', 'n_q6', 'n_q7', 'n_q8', 'n_q9', 'n_q10',
  'n_bom', 'n_ruim', 'n_paz', 'n_raiva', 'n_voltei', 'n_achei',
  'p_respiracao', 'g_demorou', 'g_minha_vez', 'p_doutora_nao', 's_doutora', 's_abre', 's_amigos', 's_fica', 'p_nao_olha_stef',
  'p_banheiro', 'p_cavalo', 'p_nao_atende', 'p_robloxo', 'd_vamos', 'p_clipe', 'p_pc_explode',
  'p_atraso', 'p_adiantada', 'p_futuro', 'p_vazia',
  'p_gravacao', 'p_ja_fui', 'p_encerrar', 'b_sem_mim'] as const;

// o que o Pablo pode falar logo no começo da noite vem antes de o jogo abrir; as outras vozes, depois
const PRIMEIRAS: string[] = ['p_abertura', 'p_quem_chegou', 'p_remedio_hoje', 'p_ja_tomei', 'p_tomei', 'p_fala_comigo'];

// quem não mexeu no volume (80%) já ouve a saída direta no máximo; abaixo disso ela desce junto, até o mudo
const volumeDireto = (v: number): number => Math.min(1, v / 0.8);

export class MotorAudio {
  ctx!: AudioContext;
  mestre!: GainNode;
  private direto!: GainNode; // saída sem o limitador
  private bus = {} as Record<Barramento, GainNode>;
  private buffers = new Map<string, AudioBuffer>();
  private analisador!: AnalyserNode;
  private amostras = new Float32Array(512);
  iniciado = false;

  // Prepara tudo já na abertura da página; o som só sai depois do primeiro clique (continuar()).
  private preparo: Promise<void> | null = null;
  iniciar(volume: number): Promise<void> { return (this.preparo ??= this.preparar(volume)); }

  private async preparar(volume: number): Promise<void> {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AC({ latencyHint: 'interactive' });
    const c = this.ctx;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -9;
    comp.knee.value = 3;
    comp.ratio.value = 20;
    comp.attack.value = 0.002;
    comp.release.value = 0.18;
    const corte = c.createWaveShaper();
    const curva = new Float32Array(2049);
    for (let i = 0; i < curva.length; i++) {
      const x = (i / 1024) - 1;
      curva[i] = Math.tanh(x * 1.2) / Math.tanh(1.2) * 0.85; // teto em ~ -1,4 dBFS
    }
    corte.curve = curva;
    corte.oversample = '2x';
    this.mestre = c.createGain();
    this.mestre.gain.value = volume;
    this.mestre.connect(comp).connect(corte).connect(c.destination);
    this.direto = c.createGain();
    this.direto.gain.value = volumeDireto(volume);
    this.direto.connect(c.destination);
    const vols: Record<Barramento, number> = { efeitos: 0.9, ambiente: 0.55, vozes: 1.0, musica: 0.22 };
    for (const b of Object.keys(vols) as Barramento[]) {
      const g = c.createGain();
      g.gain.value = vols[b];
      g.connect(this.mestre);
      this.bus[b] = g;
    }
    this.analisador = c.createAnalyser();
    this.analisador.fftSize = 512;
    this.analisador.connect(this.bus.vozes);

    await Promise.all([this.sintetizar(c.sampleRate), ...PRIMEIRAS.map((v) => this.baixarVoz(v, NIVEL.abrir).catch((e: unknown) => console.warn('voz não carregou', v, e)))]);
    this.iniciado = true;
  }

  private async baixarVoz(v: string, nivel: number): Promise<void> {
    this.buffers.set(v, await this.ctx.decodeAudioData(await baixar(`voz/${v}.mp3`, nivel)));
  }

  // uma promessa por voz que falta
  outrasVozes(): Promise<void>[] { return VOZES.filter((v) => !PRIMEIRAS.includes(v)).map((v) => this.baixarVoz(v, NIVEL.vozes)); }

  private sintetizar(sr: number): Promise<void> {
    const falta = new Set(Object.keys(GERADORES));
    const guardar = (n: string, canais: Float32Array[]): void => {
      const buf = this.ctx.createBuffer(canais.length, canais[0].length, sr);
      canais.forEach((d, i) => buf.copyToChannel(d as Float32Array<ArrayBuffer>, i));
      this.buffers.set(n, buf);
      falta.delete(n);
    };
    return new Promise((pronto) => {
      let of: Worker | null = null;
      // navegador que não deixa abrir outra linha: faz aqui mesmo, um som por vez
      const aqui = async (): Promise<void> => {
        of?.terminate();
        for (const n of [...falta]) { guardar(n, GERADORES[n](sr)); await new Promise((r) => { window.setTimeout(r, 0); }); }
        pronto();
      };
      try { of = new Oficina(); } catch { void aqui(); return; }
      of.onerror = () => { of!.onerror = null; void aqui(); };
      of.onmessage = (e: MessageEvent<[string, Float32Array[]]>) => {
        guardar(...e.data);
        if (!falta.size) { of!.terminate(); pronto(); }
      };
      of.postMessage({ sr, nomes: [...falta] });
    });
  }

  set volume(v: number) {
    if (!this.mestre) return;
    this.mestre.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
    this.direto.gain.setTargetAtTime(volumeDireto(v), this.ctx.currentTime, 0.05);
  }

  duracao(nome: string): number { return this.buffers.get(nome)?.duration ?? 0; }

  tocar(nome: string, op: OpcoesSom = {}): Som | null {
    if (!this.iniciado) return null;
    const buf = this.buffers.get(nome);
    if (!buf) return null;
    const c = this.ctx;
    const fonte = c.createBufferSource();
    fonte.buffer = buf;
    fonte.loop = !!op.loop;
    fonte.playbackRate.value = op.taxa ?? 1;
    const ganho = c.createGain();
    ganho.gain.value = op.volume ?? 1;
    let no: AudioNode = fonte;
    if (op.filtro) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = op.filtro;
      no.connect(f);
      no = f;
    }
    no.connect(ganho);
    let panner: PannerNode | null = null;
    let saida: AudioNode = ganho;
    if (op.pos) {
      panner = c.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = op.distRef ?? 0.8;
      panner.rolloffFactor = 1.3;
      panner.maxDistance = 60;
      panner.positionX.value = op.pos.x;
      panner.positionY.value = op.pos.y;
      panner.positionZ.value = op.pos.z;
      ganho.connect(panner);
      saida = panner;
    }
    saida.connect(op.analisar ? this.analisador : this.bus[op.bus ?? 'efeitos']);
    const t0 = c.currentTime + (op.atraso ?? 0);
    fonte.start(t0);
    const som: Som = {
      fonte, ganho, panner, duracao: buf.duration / (op.taxa ?? 1),
      parar: (fade = 0.05) => {
        try {
          ganho.gain.setTargetAtTime(0, c.currentTime, Math.max(0.005, fade / 3));
          fonte.stop(c.currentTime + fade + 0.05);
        } catch { /* já parou */ }
      },
      mover: (p) => {
        if (!panner) return;
        panner.positionX.setTargetAtTime(p.x, c.currentTime, 0.03);
        panner.positionY.setTargetAtTime(p.y, c.currentTime, 0.03);
        panner.positionZ.setTargetAtTime(p.z, c.currentTime, 0.03);
      },
    };
    return som;
  }

  // nível da voz do Pablo (0..1), para mexer a boca dele na webcam
  nivelVoz(): number {
    if (!this.iniciado) return 0;
    this.analisador.getFloatTimeDomainData(this.amostras as Float32Array<ArrayBuffer>);
    let s = 0;
    for (let i = 0; i < this.amostras.length; i++) s += this.amostras[i] * this.amostras[i];
    return Math.min(1, Math.sqrt(s / this.amostras.length) * 6);
  }

  ouvinte(camera: THREE.Camera): void {
    if (!this.iniciado) return;
    const l = this.ctx.listener;
    const p = camera.getWorldPosition(new THREE.Vector3());
    const f = camera.getWorldDirection(new THREE.Vector3());
    const u = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion()));
    const t = this.ctx.currentTime;
    if (l.positionX) {
      l.positionX.setTargetAtTime(p.x, t, 0.01); l.positionY.setTargetAtTime(p.y, t, 0.01); l.positionZ.setTargetAtTime(p.z, t, 0.01);
      l.forwardX.setTargetAtTime(f.x, t, 0.01); l.forwardY.setTargetAtTime(f.y, t, 0.01); l.forwardZ.setTargetAtTime(f.z, t, 0.01);
      l.upX.setTargetAtTime(u.x, t, 0.01); l.upY.setTargetAtTime(u.y, t, 0.01); l.upZ.setTargetAtTime(u.z, t, 0.01);
    } else {
      (l as unknown as { setPosition(x: number, y: number, z: number): void }).setPosition(p.x, p.y, p.z);
      (l as unknown as { setOrientation(a: number, b: number, c: number, d: number, e: number, f: number): void }).setOrientation(f.x, f.y, f.z, u.x, u.y, u.z);
    }
  }

  volumeBus(b: Barramento, v: number, tempo = 0.3): void {
    if (!this.iniciado) return;
    this.bus[b].gain.setTargetAtTime(v, this.ctx.currentTime, tempo / 3);
  }

  // som de um <video>/<audio> passando pelo motor (com distorção opcional).
  // semLimite: vai direto para a caixa de som, sem o limitador do mestre. O corte reto em 0,98 é só o
  // máximo que uma placa de som toca (passando dele, o próprio Windows abaixa tudo).
  private midias = new Map<HTMLMediaElement, MediaElementAudioSourceNode>();
  conectarMidia(el: HTMLMediaElement, op: { distorcao?: number; volume?: number; bus?: Barramento; semLimite?: boolean } = {}): { desligar(): void } | null {
    if (!this.iniciado) return null;
    const c = this.ctx;
    let fonte = this.midias.get(el);
    if (!fonte) { fonte = c.createMediaElementSource(el); this.midias.set(el, fonte); }
    fonte.disconnect();
    let no: AudioNode = fonte;
    const k = op.distorcao ?? 0;
    if (k > 0) {
      const pre = c.createGain();
      pre.gain.value = 1 + k * 0.6;
      const ws = c.createWaveShaper();
      const curva = new Float32Array(2049);
      for (let i = 0; i < curva.length; i++) {
        const x = i / 1024 - 1;
        // dobra e corta: chiado de microfone estourado
        curva[i] = Math.tanh(x * (2 + k * 9)) * 0.9 + 0.1 * Math.sin(x * k * 7);
      }
      ws.curve = curva;
      ws.oversample = '4x';
      // tira o agudo cortante (protege o ouvido)
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 5200;
      const hp = c.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 90;
      no.connect(pre).connect(ws).connect(lp).connect(hp);
      no = hp;
    }
    const g = c.createGain();
    const volume = op.volume ?? 1;
    // meio segundo para subir: sem isso a caixa de som estala
    g.gain.setValueAtTime(0, c.currentTime);
    g.gain.linearRampToValueAtTime(volume, c.currentTime + 0.5);
    no.connect(g);
    if (op.semLimite) {
      const teto = c.createWaveShaper();
      teto.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.max(-0.98, Math.min(0.98, i / 1024 - 1)));
      g.connect(teto).connect(this.direto);
    } else g.connect(this.bus[op.bus ?? 'efeitos']);
    return {
      desligar: () => { try { fonte!.disconnect(); g.disconnect(); } catch { /* já desligado */ } },
    };
  }

  get rodandoAgora(): boolean { return this.iniciado && this.ctx.state === 'running'; }

  pausar(): void { if (this.iniciado && this.ctx.state === 'running') void this.ctx.suspend(); }
  // chamado dentro do clique (alguns navegadores só liberam o som assim)
  destravar(): void { if (this.ctx && this.ctx.state !== 'running') void this.ctx.resume(); }
  continuar(): void { if (this.iniciado && this.ctx.state !== 'running') void this.ctx.resume(); }
}
