import * as THREE from 'three';
import type { Chat, Msg } from '../chat/chat';
import { formatarHora, clamp } from '../util';
import type { Sobreposicao } from './minijogos';
import { JOGO_RECT } from './robloxo';

// O PC do Pablo: área de trabalho, o app da live (webcam + chat), a Lixeira com os vídeos
// apagados do canal antigo e as anotações da terapia. A tela é desenhada num canvas 2D e
// juntada com a imagem da webcam num shader (a webcam entra direto da GPU).

const W = 1280, H = 720;
// webcam menor e chat bem largo, com letra grande (o chat precisa ser lido de longe)
const CAM = { x: 16, y: 84, w: 720, h: 405 };
const CHAT = { x: 750, y: 84, w: 514, h: 584 };
const FONTE_CHAT = 22;
const LINHA_CHAT = 28;
const SEGURAR_F = 450; // ms de F apertado, no meio do texto, para sair do PC
const UI = '"Segoe UI", Roboto, Arial, sans-serif';

export type App = 'live' | 'lixeira' | 'notas' | 'robloxo' | 'clipes';

// CLIPES DA LIVE: a rede social dentro do PC (feed de clipes + conversa com o ripduck_clips)
export interface DadosClipes {
  conversa: { meu: boolean; texto: string }[];
  digitandoPato: boolean;
  pergunta: boolean; // "gostou?" esperando SIM ou NÃO
  novoClipe: boolean; // tem clipe novo para assistir
  aoAssistir(): void;
  aoResponder(sim: boolean): void;
  aoEnviar(texto: string): void;
}

const FEED = [
  { titulo: 'b3nny gritando às 3h da manhã', dur: '0:14', views: '12 mil' },
  { titulo: 'o chat descobriu a stef', dur: '0:31', views: '8,4 mil' },
  { titulo: 'b3nny falando sozinho (de novo)', dur: '0:22', views: '5,1 mil' },
  { titulo: 'o dia que a live caiu', dur: '0:09', views: '19 mil' },
];

// avatar do ripduck_clips: um patinho amarelo
function patinho(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.fillStyle = '#ffd43b';
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#f08c00';
  c.beginPath(); c.ellipse(x + r * 0.45, y + r * 0.18, r * 0.42, r * 0.2, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#1b1b1b';
  c.beginPath(); c.arc(x + r * 0.05, y - r * 0.22, r * 0.12, 0, Math.PI * 2); c.fill();
}
interface Botao { x: number; y: number; w: number; h: number; acao: () => void; dica?: string }

interface Arquivo { nome: string; tam: string; quando: string; texto: string; video: boolean }

const ARQUIVOS: Arquivo[] = [
  {
    nome: 'BENNET_ep03_PEGADINHA_DO_ENTREGADOR.mp4', tam: '312 MB', quando: 'apagado em 14/03', video: true,
    texto: 'Este arquivo foi apagado permanentemente.\n\nDescrição antiga:\n"pedi uma pizza e fiz o entregador responder 5 perguntas impossíveis pra receber. ele ficou 40 minutos no portão kkkk"\n\n2.104 comentários\n• coitado do cara\n• ele tava tremendo no final\n• melhor vídeo do canal',
  },
  {
    nome: 'BENNET_ep07_ESCONDE-ESCONDE_24H.mp4', tam: '1,2 GB', quando: 'apagado em 14/03', video: true,
    texto: 'Este arquivo foi apagado permanentemente.\n\nDescrição antiga:\n"mandei ele se esconder e falei que ia procurar. desliguei a câmera e fui dormir kkkkk"\n\n3.877 comentários\n• isso não teve graça\n• ele ficou lá até de manhã?\n• alguém foi procurar ele?',
  },
  {
    nome: 'BENNET_ep12_LENDO_DM_DA_FA.mp4', tam: '488 MB', quando: 'apagado em 14/03', video: true,
    texto: 'Este arquivo foi apagado permanentemente.\n\nDescrição antiga:\n"lendo em voz alta as mensagens da minha fã número 1 😂"\n\n1.590 comentários\n• ela tava assistindo\n• ela saiu do chat chorando\n• apaga isso',
  },
  {
    nome: 'BENNET_ep15_ABANDONEI_MINHA_DUPLA.mp4', tam: '702 MB', quando: 'apagado em 14/03', video: true,
    texto: 'Este arquivo foi apagado permanentemente.\n\nDescrição antiga:\n"saí da partida no meio e deixei minha dupla sozinha no labirinto. ela ficou chamando meu nome kkkk"\n\n998 comentários\n• cruel\n• ela ficou esperando até o servidor fechar',
  },
  {
    nome: 'clipes_salvos', tam: 'pasta', quando: 'apagada em 14/03', video: false,
    texto: 'Pasta vazia.\n\nHistórico:\n14/03 03:12 — 214 arquivos copiados por: ripduck_clips\n14/03 03:13 — pasta esvaziada',
  },
  {
    nome: 'carta_pra_mim.txt', tam: '1 KB', quando: 'apagado em 02/12', video: false,
    texto: 'Pablo,\n\nSe você está lendo isso de novo, é porque bateu a vontade de voltar.\n\nLembra por que você apagou tudo. O Bennet não era engraçado. Ele era cruel e dava views. No fim, você não sabia mais quando estava atuando.\n\nAgora o canal é B3NNY. Live todo dia, sem humilhar ninguém. Remédio no horário. Terça e sexta com a doutora Helena. Quando vier o medo, respira e conta até quatro.\n\nVocê não é ele. Você não é mais ele.\n\n— Pablo',
  },
];

const NOTAS = 'ANOTAÇÕES (combinado com a dra. Helena)\n\n• Quando eu vir alguma coisa: anotar a hora, o que eu vi e o que eu fiz.\n• Respiração 4-4-4: puxa o ar em 4, segura 4, solta em 4.\n• Remédio: 1 comprimido à noite, no horário. Não dobrar a dose.\n  Dúvida? Ligar pro dr. Marcos.\n• Eu não estou sozinho: o chat, a mãe (domingo), a dra. Helena (terça e sexta).\n\n19/12 — 23:40 — alguém na janela. respirei. passou.\n20/12 — 02:10 — um sorriso no canto do quarto. falei com o chat. passou.\n21/12 — 04:30 — a cadeira virou sozinha. tomei o remédio, olhei pra tela. passou.\n\nO tratamento está funcionando. Continua.';

function hexA(c: string, a: number): string {
  const n = parseInt(c.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

const SHADER_V = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const SHADER_F = /* glsl */ `
  uniform sampler2D tUI, tCam, tCursor, tJogo;
  uniform vec4 camRect, camLadrilho, jogoRect;
  uniform float jogoLigado;
  uniform vec2 cursor, resCam;
  uniform float brilho, tempo, falha, camLigada, camGanho, mostrarCursor, ruidoCam;
  varying vec2 vUv;
  float hash(vec2 p) { uvec2 q = uvec2(ivec2(floor(p * 8.0))); uint n = q.x * 1597334677u ^ q.y * 3812015801u; n = (n ^ (n >> 15)) * 2246822519u; n = (n ^ (n >> 13)) * 3266489917u; return float(n ^ (n >> 16)) / 4294967295.0; }
  vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
  void main() {
    vec2 uv = vUv;
    if (falha > 0.0) {
      float linha = floor(uv.y * 60.0 + floor(tempo * 20.0) * 13.0);
      if (hash(vec2(linha, floor(tempo * 25.0))) > 1.0 - falha * 0.4) uv.x += (hash(vec2(linha, 7.0)) - 0.5) * 0.12 * falha;
    }
    vec4 ui = texture2D(tUI, uv);
    vec3 cor = ui.rgb;
    vec2 c = (uv - camRect.xy) / (camRect.zw - camRect.xy);
    if (c.x >= 0.0 && c.x <= 1.0 && c.y >= 0.0 && c.y <= 1.0) {
      vec2 q = c;
      // as linhas tremem de leve, no mesmo ritmo da imagem; quando ela falha, saem do lugar
      q.x += (hash(vec2(floor(tempo * 30.0), floor(c.y * 40.0))) - 0.5) * (0.001 + 0.035 * falha);
      vec3 cam = texture2D(tCam, camLadrilho.xy + clamp(q, 0.0, 1.0) * camLadrilho.zw).rgb * camGanho;
      // a webcam mede a luz pelo rosto e levanta o escuro do fundo, como toda câmera barata
      cam = aces(cam);
      float l = dot(cam, vec3(0.299, 0.587, 0.114));
      cam = mix(vec3(l), cam, 0.82);
      cam = pow(cam, vec3(0.80)) * 0.96;
      float n = hash(floor(q * resCam) + floor(tempo * 30.0) * 17.0) - 0.5;
      cam += n * (0.02 + ruidoCam * 0.12) * (1.0 - l);
      cam *= camLigada;
      cor = mix(cam, ui.rgb, ui.a);
    }
    // janela do ROBLOXO: a cena 3D do jogo aparece por baixo da interface
    vec2 gj = (uv - jogoRect.xy) / (jogoRect.zw - jogoRect.xy);
    if (jogoLigado > 0.5 && gj.x >= 0.0 && gj.x <= 1.0 && gj.y >= 0.0 && gj.y <= 1.0) {
      vec3 jg = aces(texture2D(tJogo, gj).rgb * 1.15);
      cor = mix(jg, ui.rgb, ui.a);
    }
    if (mostrarCursor > 0.5) {
      vec2 d = (uv - cursor) * vec2(1280.0, -720.0) / 32.0;
      if (d.x >= 0.0 && d.x <= 1.0 && d.y >= 0.0 && d.y <= 1.0) {
        vec4 k = texture2D(tCursor, vec2(d.x, 1.0 - d.y));
        cor = mix(cor, k.rgb, k.a);
      }
    }
    // grade de pixels do LCD bem de perto
    float sub = 0.94 + 0.06 * sin(vUv.x * 1280.0 * 3.14159 * 2.0);
    cor *= sub * brilho;
    gl_FragColor = vec4(cor, 1.0);
  }
`;

export class Computador {
  canvas = document.createElement('canvas');
  private c: CanvasRenderingContext2D;
  textura: THREE.CanvasTexture;
  material: THREE.ShaderMaterial;
  cursor = new THREE.Vector2(W * 0.6, H * 0.45);
  private botoes: Botao[] = [];
  private janelas: App[] = ['live'];
  private arquivoAberto: Arquivo | null = null;
  private sujo = true;
  private tRedesenho = 0;
  private tempo = 0;
  minuto = 21 * 60 + 30;
  tituloLive = 'MADRUGADA ATÉ AS 6 | conversando com vcs 💬';
  atraso: number | null = null; // quantos segundos a live está atrás (ou na frente) do quarto
  rotuloLive: string | null = null; // troca o "AO VIVO" (ex.: "▶ GRAVAÇÃO")
  tituloAlerta = false;
  aoVivo = true;
  digitando = false;
  textoDigitado = '';
  private input: HTMLInputElement;
  corMedia = new THREE.Color(0.3, 0.33, 0.4);
  brilhoMedio = 0.3;
  private amostra = document.createElement('canvas');
  private tAmostra = 0;
  aoAbrir: ((oque: string) => void) | null = null;
  // escrevendo no chat o F é letra: segurar o F é que sai do PC (devolve true se saiu)
  aoSegurarF: (() => boolean) | null = null;
  private esperaF = 0;
  microfone: '' | 'ouvindo' | 'parado' = '';
  dicaAtual = '';
  // janela por cima de tudo (os minijogos da Stef): recebe os cliques e o mouse
  sobreposicao: Sobreposicao | null = null;
  // o jogo liga a seta do mouse só quando o jogador está usando o PC
  mostrarCursor = false;
  // ROBLOXO: textura da cena 3D, interface por cima e trava do botão de fechar
  private temJogo = false;
  jogoHud: ((c: CanvasRenderingContext2D) => void) | null = null;
  tituloJogo = 'ROBLOXO — Servidor: Baseplate (1/50)';
  podeFechar: ((app: App) => boolean) | null = null;
  // caixa de mensagem por cima de tudo (ex.: o jogo travou)
  dialogo: { titulo: string; texto: string } | null = null;
  // CLIPES DA LIVE
  clipes: DadosClipes | null = null;
  notificacao: { texto: string; acao: () => void } | null = null;
  private entrada: 'chat' | 'dm' = 'chat';
  private avisoClipes = '';
  // tela apagada (o PC explodiu); clarao = fogo/faísca iluminando o quarto
  desligado = false;
  clarao = 0;

  constructor(private chat: Chat, webcam: THREE.Texture, resCam: THREE.Vector2) {
    this.canvas.width = W;
    this.canvas.height = H;
    this.c = this.canvas.getContext('2d')!;
    this.textura = new THREE.CanvasTexture(this.canvas);
    this.textura.colorSpace = THREE.SRGBColorSpace;
    this.textura.minFilter = THREE.LinearMipmapLinearFilter;
    this.textura.anisotropy = 4;
    const cur = document.createElement('canvas');
    cur.width = cur.height = 32;
    const k = cur.getContext('2d')!;
    k.beginPath();
    k.moveTo(1, 1); k.lineTo(1, 23); k.lineTo(7, 17); k.lineTo(11, 27); k.lineTo(15, 25); k.lineTo(11, 16); k.lineTo(19, 16); k.closePath();
    k.fillStyle = '#fff'; k.fill(); k.lineWidth = 1.6; k.strokeStyle = '#000'; k.stroke();
    const tCursor = new THREE.CanvasTexture(cur);
    tCursor.colorSpace = THREE.SRGBColorSpace;
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tUI: { value: this.textura }, tCam: { value: webcam }, tCursor: { value: tCursor },
        camRect: { value: new THREE.Vector4(CAM.x / W, 1 - (CAM.y + CAM.h) / H, (CAM.x + CAM.w) / W, 1 - CAM.y / H) },
        cursor: { value: new THREE.Vector2() }, resCam: { value: resCam },
        brilho: { value: 1.35 }, tempo: { value: 0 }, falha: { value: 0 }, camLigada: { value: 1 }, camGanho: { value: 0.62 },
        mostrarCursor: { value: 0 }, ruidoCam: { value: 0 }, camLadrilho: { value: new THREE.Vector4(0, 0, 1, 1) },
        tJogo: { value: null }, jogoLigado: { value: 0 },
        jogoRect: { value: new THREE.Vector4(JOGO_RECT.x / W, 1 - (JOGO_RECT.y + JOGO_RECT.h) / H, (JOGO_RECT.x + JOGO_RECT.w) / W, 1 - JOGO_RECT.y / H) },
      },
      vertexShader: SHADER_V, fragmentShader: SHADER_F, toneMapped: false,
    });
    this.amostra.width = 16;
    this.amostra.height = 9;
    // campo de texto escondido (aceita acentos e teclados de celular)
    this.input = document.createElement('input');
    this.input.type = 'text';
    this.input.maxLength = 140;
    this.input.autocomplete = 'off';
    this.input.setAttribute('aria-label', 'Mensagem para o chat');
    Object.assign(this.input.style, { position: 'fixed', left: '-2000px', top: '0', opacity: '0' });
    document.body.appendChild(this.input);
    this.input.addEventListener('input', () => { this.textoDigitado = this.input.value; this.sujo = true; });
    this.input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      const ehF = /^f$/i.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey;
      if (ehF && e.repeat) { e.preventDefault(); return; } // segurando: não enche o texto de "f"
      window.clearTimeout(this.esperaF);
      if (e.key === 'Enter') { this.enviar(); }
      else if (e.key === 'Escape') { this.pararDeDigitar(); }
      else if (ehF) this.contarF();
    });
    this.input.addEventListener('keyup', (e) => {
      e.stopPropagation();
      if (/^f$/i.test(e.key)) window.clearTimeout(this.esperaF);
    });
    this.input.addEventListener('blur', () => { window.clearTimeout(this.esperaF); this.digitando = false; this.sujo = true; });
    chat.ouvir(() => { this.sujo = true; });
  }

  get uniforms(): Record<string, THREE.IUniform> { return this.material.uniforms; }

  definirJogo(textura: THREE.Texture): void {
    this.material.uniforms.tJogo.value = textura;
    this.temJogo = true;
  }

  aberto(app: App): boolean { return this.janelas.includes(app); }

  reiniciar(): void {
    this.janelas = ['live'];
    this.dialogo = null;
    this.notificacao = null;
    this.desligado = false;
    this.clarao = 0;
    this.entrada = 'chat';
    this.material.uniforms.brilho.value = 1.35;
    this.arquivoAberto = null;
    this.tituloLive = 'MADRUGADA ATÉ AS 6 | conversando com vcs 💬';
    this.tituloAlerta = false;
    this.aoVivo = true;
    this.pararDeDigitar();
    this.sujo = true;
  }

  focarChat(): void {
    if (this.sobreposicao || this.desligado) return; // jogando com a Stef: não dá para digitar no chat
    if (this.appAtivo === 'clipes' && this.clipes) { this.focarDM(); return; }
    this.entrada = 'chat';
    this.abrir('live');
    this.digitando = true;
    this.input.value = this.textoDigitado;
    this.input.focus({ preventScroll: true });
    this.sujo = true;
  }

  pararDeDigitar(): void {
    this.digitando = false;
    this.input.blur();
    this.sujo = true;
  }

  // o F ficou apertado: sai do PC e o texto volta a ser o de antes desse F
  private contarF(): void {
    const antes = this.input.value;
    this.esperaF = window.setTimeout(() => {
      if (!this.aoSegurarF?.()) return;
      this.input.value = antes;
      this.textoDigitado = antes;
      this.sujo = true;
    }, SEGURAR_F);
  }

  focarDM(): void {
    if (this.desligado) return;
    this.entrada = 'dm';
    this.digitando = true;
    this.input.value = this.textoDigitado;
    this.input.focus({ preventScroll: true });
    this.sujo = true;
  }

  private enviar(): void {
    const t = this.input.value.trim();
    if (t && this.entrada === 'dm') this.clipes?.aoEnviar(t);
    else if (t) this.chat.jogadorEscreveu(t);
    this.input.value = '';
    this.textoDigitado = '';
    this.sujo = true;
  }

  abrir(app: App): void {
    this.janelas = this.janelas.filter((j) => j !== app);
    this.janelas.push(app);
    if (app !== 'lixeira') this.arquivoAberto = null;
    if (app !== 'clipes' && this.entrada === 'dm') this.pararDeDigitar();
    if (app === 'clipes') this.avisoClipes = '';
    this.sujo = true;
    this.aoAbrir?.(app);
  }

  fechar(app: App, forcado = false): void {
    if (!forcado && this.podeFechar && !this.podeFechar(app)) { this.sujo = true; return; }
    this.janelas = this.janelas.filter((j) => j !== app);
    if (app === 'live') this.pararDeDigitar();
    this.sujo = true;
  }

  get appAtivo(): App | null { return this.janelas[this.janelas.length - 1] ?? null; }
  // a imagem da webcam aparece na tela? (o ROBLOXO e os CLIPES ocupam a tela inteira, por cima da live)
  get camAVista(): boolean {
    const i = this.janelas.indexOf('live');
    return !this.desligado && i >= 0 && !this.janelas.some((a, k) => k > i && (a === 'robloxo' || a === 'clipes'));
  }

  // ---------- entrada ----------
  moverCursor(dx: number, dy: number): void {
    this.sobreposicao?.mexeuMouse(dx, dy);
    this.cursor.x = clamp(this.cursor.x + dx, 0, W - 2);
    this.cursor.y = clamp(this.cursor.y + dy, 0, H - 2);
    this.atualizarDica();
  }

  posicionarCursorUV(u: number, v: number): void {
    this.cursor.set(clamp(u * W, 0, W - 2), clamp((1 - v) * H, 0, H - 2));
    this.atualizarDica();
  }

  private botaoSob(): Botao | null {
    for (let i = this.botoes.length - 1; i >= 0; i--) {
      const b = this.botoes[i];
      if (this.cursor.x >= b.x && this.cursor.x <= b.x + b.w && this.cursor.y >= b.y && this.cursor.y <= b.y + b.h) return b;
    }
    return null;
  }

  private atualizarDica(): void { this.dicaAtual = this.sobreposicao ? '' : this.botaoSob()?.dica ?? ''; }

  clicar(): void {
    if (this.desligado) return;
    if (this.sobreposicao) { this.sobreposicao.clicar(this.cursor.x, this.cursor.y); this.sujo = true; return; }
    const b = this.botaoSob();
    if (b) { b.acao(); this.sujo = true; }
    else if (this.digitando) this.pararDeDigitar();
  }

  // ---------- desenho ----------
  private botao(x: number, y: number, w: number, h: number, acao: () => void, dica?: string): void {
    this.botoes.push({ x, y, w, h, acao, dica });
  }

  // quebra o texto em linhas; "recuo" encurta só a primeira linha (espaço do nick no chat)
  private quebrar(texto: string, largura: number, recuo = 0): string[] {
    const c = this.c;
    const linhas: string[] = [];
    for (const par of texto.split('\n')) {
      const palavras = par.split(' ');
      let atual = '';
      for (const p of palavras) {
        const teste = atual ? atual + ' ' + p : p;
        const limite = linhas.length === 0 ? largura - recuo : largura;
        if (c.measureText(teste).width > limite && atual) { linhas.push(atual); atual = p; }
        else atual = teste;
      }
      linhas.push(atual);
    }
    return linhas;
  }

  private desenharDesktop(): void {
    const c = this.c;
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0b1426');
    g.addColorStop(0.6, '#101b30');
    g.addColorStop(1, '#05070c');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    // lua e pinheiros do papel de parede
    c.fillStyle = 'rgba(220,228,255,0.85)';
    c.beginPath(); c.arc(1010, 150, 42, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(160,180,230,0.08)';
    c.beginPath(); c.arc(1010, 150, 90, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#04060a';
    for (let i = 0; i < 26; i++) {
      const x = i * 52 - 10, h = 150 + ((i * 73) % 110);
      c.beginPath(); c.moveTo(x, H - 40); c.lineTo(x + 30, H - 40 - h); c.lineTo(x + 60, H - 40); c.fill();
    }
    c.fillStyle = 'rgba(255,255,255,0.06)';
    c.font = 'bold 120px "Courier New", monospace';
    c.fillText('B3NNY', 380, 420);
    // ícones
    const icones: [string, App, (x: number, y: number) => void][] = [
      ['B3NNY LIVE', 'live', (x, y) => {
        c.fillStyle = '#b3261e'; c.beginPath(); c.roundRect(x + 8, y + 4, 48, 40, 8); c.fill();
        c.fillStyle = '#fff'; c.beginPath(); c.arc(x + 32, y + 24, 9, 0, Math.PI * 2); c.fill();
      }],
      ['Lixeira', 'lixeira', (x, y) => {
        c.fillStyle = '#c9ced6'; c.fillRect(x + 16, y + 10, 32, 36); c.fillStyle = '#9aa1ab'; c.fillRect(x + 12, y + 4, 40, 6);
        c.fillStyle = '#7b828c'; for (let i = 0; i < 3; i++) c.fillRect(x + 22 + i * 8, y + 16, 3, 24);
        c.fillStyle = '#e7d9b0'; c.fillRect(x + 22, y, 14, 8);
      }],
      ['anotações.txt', 'notas', (x, y) => {
        c.fillStyle = '#f4f1e8'; c.fillRect(x + 14, y + 2, 36, 44); c.fillStyle = '#8b96a8';
        for (let i = 0; i < 5; i++) c.fillRect(x + 19, y + 10 + i * 7, 26, 2);
      }],
      ['CLIPES DA LIVE', 'clipes', (x, y) => {
        c.fillStyle = '#1b1b1b'; c.beginPath(); c.roundRect(x + 8, y + 4, 48, 40, 10); c.fill();
        c.fillStyle = '#ffd43b'; c.beginPath(); c.moveTo(x + 25, y + 13); c.lineTo(x + 43, y + 24); c.lineTo(x + 25, y + 35); c.closePath(); c.fill();
      }],
      ['ROBLOXO', 'robloxo', (x, y) => {
        c.save(); c.translate(x + 32, y + 24); c.rotate(-0.26);
        c.fillStyle = '#e8ecf2'; c.fillRect(-21, -21, 42, 42);
        c.fillStyle = '#d6332b'; c.fillRect(-15, -15, 30, 30);
        c.fillStyle = '#e8ecf2'; c.fillRect(-5, -5, 10, 10);
        c.restore();
      }],
    ];
    icones.forEach(([nome, app, desenha], i) => {
      const x = 22, y = 22 + i * 96;
      desenha(x, y);
      c.fillStyle = '#e8ecf2'; c.font = '13px "Segoe UI", Roboto, Arial, sans-serif';
      c.textAlign = 'center'; c.fillText(nome, x + 32, y + 66); c.textAlign = 'left';
      this.botao(x - 4, y - 4, 72, 80, () => this.abrir(app), `Abrir ${nome}`);
    });
  }

  private desenharBarra(): void {
    const c = this.c;
    c.fillStyle = 'rgba(12,14,18,0.96)';
    c.fillRect(0, H - 40, W, 40);
    c.fillStyle = '#6aa0ff';
    c.fillRect(14, H - 29, 8, 8); c.fillRect(24, H - 29, 8, 8); c.fillRect(14, H - 19, 8, 8); c.fillRect(24, H - 19, 8, 8);
    const apps: [App, string][] = [['live', '● LIVE'], ['lixeira', 'Lixeira'], ['notas', 'anotações'], ['robloxo', 'ROBLOXO'], ['clipes', 'CLIPES']];
    let x = 56;
    for (const [app, nome] of apps) {
      if (!this.janelas.includes(app)) continue;
      const ativo = this.appAtivo === app;
      c.fillStyle = ativo ? '#2a3140' : '#1a1e26';
      c.fillRect(x, H - 36, 120, 32);
      c.fillStyle = app === 'live' ? '#ff6b5e' : '#dfe3ea';
      c.font = '14px "Segoe UI", Roboto, Arial, sans-serif';
      c.fillText(nome, x + 12, H - 15);
      this.botao(x, H - 36, 120, 32, () => this.abrir(app));
      x += 126;
    }
    c.fillStyle = '#e6e9ef';
    c.font = '15px "Segoe UI", Roboto, Arial, sans-serif';
    c.textAlign = 'right';
    c.fillText(formatarHora(this.minuto), W - 16, H - 22);
    c.font = '11px "Segoe UI", Roboto, Arial, sans-serif';
    c.fillStyle = '#9aa3b2';
    c.fillText(this.minuto >= 24 * 60 ? '24/12' : '23/12', W - 16, H - 8);
    c.textAlign = 'left';
  }

  private moldura(x: number, y: number, w: number, h: number, titulo: string, app: App): void {
    const c = this.c;
    c.fillStyle = 'rgba(0,0,0,0.45)';
    c.fillRect(x + 6, y + 8, w, h);
    c.fillStyle = '#1b1f27';
    c.fillRect(x, y, w, h);
    c.fillStyle = '#232835';
    c.fillRect(x, y, w, 30);
    c.fillStyle = '#d8dde6';
    c.font = '13px "Segoe UI", Roboto, Arial, sans-serif';
    c.fillText(titulo, x + 12, y + 20);
    c.fillStyle = '#c0392b';
    c.fillRect(x + w - 44, y, 44, 30);
    c.strokeStyle = '#fff'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x + w - 28, y + 9); c.lineTo(x + w - 16, y + 21); c.moveTo(x + w - 16, y + 9); c.lineTo(x + w - 28, y + 21); c.stroke();
    this.botao(x, y, w, h, () => this.abrir(app));
    this.botao(x + w - 44, y, 44, 30, () => this.fechar(app), 'Fechar');
  }

  private desenharLive(): void {
    const c = this.c;
    this.moldura(0, 0, W, H - 40, 'B3NNY STUDIO — transmitindo', 'live');
    c.fillStyle = '#0f1116';
    c.fillRect(0, 30, W, H - 70);
    // cabeçalho
    const pisca = Math.floor(this.tempo * 2) % 2 === 0;
    c.fillStyle = this.rotuloLive ? '#1971c2' : this.aoVivo ? '#e03131' : '#495057';
    c.beginPath(); c.roundRect(16, 42, 104, 30, 6); c.fill();
    c.fillStyle = '#fff'; c.font = `bold ${this.rotuloLive ? 15 : 18}px ${UI}`;
    c.fillText(this.rotuloLive ?? (this.aoVivo ? (pisca ? '● AO VIVO' : '   AO VIVO') : 'OFFLINE'), 26, 63);
    c.font = this.tituloAlerta ? 'bold 21px "Courier New", monospace' : `19px ${UI}`;
    c.fillStyle = this.tituloAlerta ? '#ff4d4d' : '#eef1f6';
    c.fillText(this.tituloLive, 134, 64);
    c.textAlign = 'right';
    c.fillStyle = '#ff8787';
    c.font = `bold 21px ${UI}`;
    c.fillText(`👁 ${Math.round(this.chat.espectadores)}`, W - 178, 65);
    const dur = Math.max(0, this.minuto - (21 * 60 + 30));
    const hh = Math.floor(dur / 60), mm = Math.floor(dur % 60), ss = Math.floor((dur * 60) % 60);
    c.fillStyle = '#adb5bd';
    c.font = '17px "Courier New", monospace';
    c.fillText(`${hh}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`, W - 18, 64);
    c.textAlign = 'left';
    // área da webcam (transparente: a imagem real entra no shader)
    c.clearRect(CAM.x, CAM.y, CAM.w, CAM.h);
    c.strokeStyle = '#2b2f38'; c.lineWidth = 2;
    c.strokeRect(CAM.x - 1, CAM.y - 1, CAM.w + 2, CAM.h + 2);
    c.fillStyle = 'rgba(0,0,0,0.45)';
    c.fillRect(CAM.x + 10, CAM.y + 10, 128, 24);
    c.fillStyle = pisca ? '#ff3b30' : 'rgba(255,59,48,0.35)';
    c.beginPath(); c.arc(CAM.x + 22, CAM.y + 22, 5, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.font = '13px "Courier New", monospace';
    c.fillText('CAM 1  REC', CAM.x + 32, CAM.y + 27);
    // o atraso da live, que não para no zero
    if (this.atraso !== null && !this.rotuloLive) {
      const a = this.atraso, ruim = a < -0.05, txt = `ATRASO ${ruim ? '−' : ''}${Math.abs(a).toFixed(1).replace('.', ',')} s`;
      c.font = 'bold 15px "Courier New", monospace';
      const lw = c.measureText(txt).width + 20;
      c.fillStyle = ruim ? (Math.floor(this.tempo * 2.4) % 2 ? 'rgba(179,20,14,0.92)' : 'rgba(110,8,6,0.92)') : a < 0.6 ? 'rgba(150,104,8,0.8)' : 'rgba(0,0,0,0.5)';
      c.fillRect(CAM.x + CAM.w - 12 - lw, CAM.y + 10, lw, 26);
      c.fillStyle = '#fff';
      c.fillText(txt, CAM.x + CAM.w - 2 - lw, CAM.y + 28);
      c.font = '13px "Courier New", monospace';
    }
    c.fillStyle = 'rgba(255,255,255,0.75)';
    c.textAlign = 'right';
    const hc = this.minuto - (this.atraso ?? 0) * 0.5;
    c.fillText(`${hc >= 1440 ? 24 : 23}/12  ${formatarHora(hc)}`, CAM.x + CAM.w - 12, CAM.y + CAM.h - 12);
    c.textAlign = 'left';
    c.fillStyle = 'rgba(255,255,255,0.18)';
    c.font = 'bold 22px "Courier New", monospace';
    c.fillText('B3NNY', CAM.x + 14, CAM.y + CAM.h - 14);
    // info abaixo da câmera
    const iy = CAM.y + CAM.h + 16;
    c.fillStyle = '#b3261e';
    c.beginPath(); c.arc(CAM.x + 26, iy + 26, 24, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.font = 'bold 15px "Courier New", monospace'; c.fillText('B3', CAM.x + 14, iy + 31);
    c.fillStyle = '#eef1f6'; c.font = 'bold 17px "Segoe UI", Roboto, Arial, sans-serif';
    c.fillText('B3NNY', CAM.x + 62, iy + 20);
    c.fillStyle = '#9aa3b2'; c.font = '14px "Segoe UI", Roboto, Arial, sans-serif';
    c.fillText('2,3 mil seguidores  •  live todo dia 21:30 → 6:00  •  sem humilhar ninguém', CAM.x + 62, iy + 42);
    c.fillStyle = '#d0d5de';
    c.fillText('Meta da noite: ficar até as 6:00  ', CAM.x + 62, iy + 68);
    const prog = clamp((this.minuto - (21 * 60 + 30)) / (8.5 * 60), 0, 1);
    c.fillStyle = '#2b2f38'; c.fillRect(CAM.x + 290, iy + 59, 300, 10);
    c.fillStyle = '#e03131'; c.fillRect(CAM.x + 290, iy + 59, 300 * prog, 10);
    // chat
    c.fillStyle = '#151820';
    c.fillRect(CHAT.x, CHAT.y, CHAT.w, CHAT.h);
    c.fillStyle = '#20242e';
    c.fillRect(CHAT.x, CHAT.y, CHAT.w, 40);
    c.fillStyle = '#dfe3ea'; c.font = `bold 19px ${UI}`;
    c.fillText('CHAT DA LIVE', CHAT.x + 12, CHAT.y + 27);
    if (this.microfone) {
      c.fillStyle = this.microfone === 'ouvindo' ? '#ff6b5e' : '#8a919c';
      c.font = `bold 17px ${UI}`;
      c.textAlign = 'right';
      c.fillText(this.microfone === 'ouvindo' ? '🎤 ouvindo (M)' : '🎤 desligado (M)', CHAT.x + CHAT.w - 12, CHAT.y + 27);
      c.textAlign = 'left';
    }
    const entradaY = CHAT.y + CHAT.h - 54;
    this.desenharMensagens(CHAT.x + 12, CHAT.y + 48, CHAT.w - 24, entradaY - 8);
    // campo de digitar
    c.fillStyle = this.digitando ? '#262b36' : '#1d212a';
    c.fillRect(CHAT.x + 8, entradaY, CHAT.w - 100, 46);
    c.strokeStyle = this.digitando ? '#e03131' : '#343a46'; c.lineWidth = 2;
    c.strokeRect(CHAT.x + 8, entradaY, CHAT.w - 100, 46);
    c.font = `20px ${UI}`;
    c.save();
    c.beginPath(); c.rect(CHAT.x + 10, entradaY, CHAT.w - 106, 46); c.clip();
    if (this.textoDigitado || this.digitando) {
      c.fillStyle = '#fff';
      const t = this.textoDigitado + (this.digitando && Math.floor(this.tempo * 2.5) % 2 === 0 ? '|' : '');
      const larg = c.measureText(t).width;
      c.fillText(t, CHAT.x + 16 - Math.max(0, larg - (CHAT.w - 122)), entradaY + 30);
    } else {
      c.fillStyle = '#6c7380';
      c.fillText('Diga algo para o chat...', CHAT.x + 16, entradaY + 30);
    }
    c.restore();
    this.botao(CHAT.x + 8, entradaY, CHAT.w - 100, 46, () => this.focarChat(), 'Clique para escrever');
    c.fillStyle = '#b3261e';
    c.fillRect(CHAT.x + CHAT.w - 86, entradaY, 78, 46);
    c.fillStyle = '#fff'; c.font = `bold 18px ${UI}`;
    c.fillText('Enviar', CHAT.x + CHAT.w - 75, entradaY + 29);
    this.botao(CHAT.x + CHAT.w - 86, entradaY, 78, 46, () => { if (this.textoDigitado.trim()) { this.input.value = this.textoDigitado; this.enviar(); } else this.focarChat(); }, 'Enviar');
  }

  private desenharMensagens(x: number, yTopo: number, w: number, yBase: number): void {
    const c = this.c;
    const fN = `bold ${FONTE_CHAT}px ${UI}`;
    const fT = `${FONTE_CHAT}px ${UI}`;
    const lh = LINHA_CHAT;
    let y = yBase;
    const msgs: Msg[] = this.chat.msgs;
    c.save();
    c.beginPath(); c.rect(x - 6, yTopo, w + 12, yBase - yTopo); c.clip();
    for (let i = msgs.length - 1; i >= 0 && y > yTopo; i--) {
      const m = msgs[i];
      c.font = fN;
      const lp = c.measureText(m.nick + ': ').width;
      c.font = fT;
      const linhas = this.quebrar(m.texto, w - 6, lp + 4);
      const alt = linhas.length * lh + 6;
      y -= alt;
      if (m.tipo === 'pablo' || m.tipo === 'mod' || m.tipo === 'stef') {
        c.fillStyle = m.tipo === 'pablo' ? 'rgba(224,49,49,0.2)' : m.tipo === 'stef' ? 'rgba(240,240,255,0.1)' : 'rgba(32,201,151,0.15)';
        c.fillRect(x - 6, y - 2, w + 8, alt);
      }
      c.font = fT;
      c.fillStyle = m.tipo === 'mod' ? '#c3fae8' : m.tipo === 'stef' ? '#f1f3f5' : '#f1f3f5';
      linhas.forEach((l, k) => c.fillText(l, x + (k === 0 ? lp + 4 : 0), y + FONTE_CHAT - 1 + k * lh));
      c.font = fN;
      c.fillStyle = m.tipo === 'pablo' ? '#ff6b5e' : m.cor;
      c.fillText(m.nick + ':', x, y + FONTE_CHAT - 1);
      if (m.tipo === 'fixo') {
        c.fillStyle = hexA(m.cor, 0.6);
        c.fillRect(x - 6, y, 3, alt - 6);
      }
    }
    c.restore();
  }

  private desenharLixeira(): void {
    const c = this.c;
    const x = 160, y = 70, w = 960, h = 560;
    this.moldura(x, y, w, h, 'Lixeira — itens apagados', 'lixeira');
    c.fillStyle = '#f3f4f6';
    c.fillRect(x, y + 30, w, h - 30);
    c.fillStyle = '#5f6672'; c.font = '13px "Segoe UI", Roboto, Arial, sans-serif';
    c.fillText('Nome', x + 50, y + 54); c.fillText('Tamanho', x + 430, y + 54); c.fillText('Quando', x + 510, y + 54);
    ARQUIVOS.forEach((a, i) => {
      const ly = y + 66 + i * 40;
      const sel = this.arquivoAberto === a;
      c.fillStyle = sel ? '#dbe7ff' : i % 2 ? '#eceef2' : '#f3f4f6';
      c.fillRect(x + 8, ly, 590, 38);
      c.fillStyle = a.video ? '#b3261e' : a.tam === 'pasta' ? '#e0b44a' : '#8b96a8';
      c.fillRect(x + 18, ly + 9, 20, 20);
      c.fillStyle = '#20242c'; c.font = '13px "Segoe UI", Roboto, Arial, sans-serif';
      let nome = a.nome;
      while (c.measureText(nome).width > 370) nome = nome.slice(0, -2);
      if (nome !== a.nome) nome += '…';
      c.fillText(nome, x + 50, ly + 24);
      c.fillStyle = '#5f6672';
      c.fillText(a.tam, x + 430, ly + 24);
      c.fillText(a.quando, x + 510, ly + 24);
      this.botao(x + 8, ly, 590, 38, () => { this.arquivoAberto = a; this.aoAbrir?.('arquivo:' + i); }, 'Abrir');
    });
    // visualizador
    const vx = x + 610, vy = y + 40, vw = w - 620, vh = h - 50;
    c.fillStyle = '#ffffff';
    c.fillRect(vx, vy, vw, vh);
    c.strokeStyle = '#d0d4da'; c.lineWidth = 1; c.strokeRect(vx, vy, vw, vh);
    const a = this.arquivoAberto;
    if (!a) {
      c.fillStyle = '#8a919c'; c.font = '14px "Segoe UI", Roboto, Arial, sans-serif';
      c.fillText('Clique num item para ver os detalhes.', vx + 16, vy + 30);
      return;
    }
    let ty = vy + 20;
    if (a.video) {
      c.fillStyle = '#000';
      c.fillRect(vx + 12, vy + 12, vw - 24, 150);
      for (let i = 0; i < 40; i++) {
        c.fillStyle = `rgba(${120 + ((i * 53) % 120)},${(i * 31) % 80},${(i * 17) % 60},0.5)`;
        c.fillRect(vx + 12, vy + 12 + ((i * 37 + Math.floor(this.tempo * 20) * 11) % 150), vw - 24, 2);
      }
      c.fillStyle = '#ff6b5e'; c.font = 'bold 15px "Courier New", monospace';
      c.fillText('ARQUIVO CORROMPIDO', vx + 60, vy + 92);
      ty = vy + 186;
    }
    c.fillStyle = '#1f232b'; c.font = 'bold 13px "Segoe UI", Roboto, Arial, sans-serif';
    for (const l of this.quebrar(a.nome, vw - 28)) { c.fillText(l, vx + 14, ty); ty += 18; }
    ty += 6;
    c.font = '13px "Segoe UI", Roboto, Arial, sans-serif';
    c.fillStyle = '#353b45';
    for (const l of this.quebrar(a.texto, vw - 28)) { c.fillText(l, vx + 14, ty); ty += 18; if (ty > vy + vh - 10) break; }
  }

  private desenharNotas(): void {
    const c = this.c;
    const x = 250, y = 60, w = 780, h = 580;
    this.moldura(x, y, w, h, 'anotações.txt — Bloco de notas', 'notas');
    c.fillStyle = '#fbfaf6';
    c.fillRect(x, y + 30, w, h - 30);
    c.fillStyle = '#25282e';
    c.font = '15px "Courier New", monospace';
    let ty = y + 60;
    for (const l of this.quebrar(NOTAS, w - 40)) { c.fillText(l, x + 20, ty); ty += 21; }
  }

  private desenharRobloxo(): void {
    const c = this.c;
    const r = JOGO_RECT;
    this.moldura(0, 0, W, H - 40, this.tituloJogo, 'robloxo');
    if (this.appAtivo === 'robloxo' && this.temJogo) {
      // buraco transparente: o shader põe a cena 3D aqui
      c.clearRect(r.x, r.y, r.w, r.h);
      this.jogoHud?.(c);
    } else {
      c.fillStyle = '#20232b';
      c.fillRect(r.x, r.y, r.w, r.h);
      c.fillStyle = '#9aa3b2';
      c.font = 'bold 28px "Segoe UI", Roboto, Arial, sans-serif';
      c.textAlign = 'center';
      c.fillText('ROBLOXO (pausado)', r.x + r.w / 2, r.y + r.h / 2);
      c.textAlign = 'left';
    }
  }

  private desenharClipes(): void {
    const c = this.c;
    const d = this.clipes;
    this.moldura(0, 0, W, H - 40, 'CLIPES DA LIVE — os melhores momentos das lives', 'clipes');
    c.fillStyle = '#121214';
    c.fillRect(0, 30, W, H - 70);
    // ----- feed -----
    patinho(c, 40, 70, 16);
    c.fillStyle = '#ffd43b'; c.font = 'bold 26px "Segoe UI", Roboto, Arial, sans-serif';
    c.fillText('CLIPES DA LIVE', 66, 80);
    c.fillStyle = '#8f96a3'; c.font = '14px "Segoe UI", Roboto, Arial, sans-serif';
    c.fillText('postados por ripduck_clips', 290, 80);
    let y0 = 110;
    if (d?.novoClipe) {
      c.fillStyle = '#2b2410'; c.fillRect(16, y0, 604, 90);
      c.strokeStyle = '#ffd43b'; c.lineWidth = 3; c.strokeRect(16, y0, 604, 90);
      c.fillStyle = '#000'; c.fillRect(28, y0 + 10, 124, 70);
      c.fillStyle = '#ffd43b'; c.beginPath(); c.moveTo(78, y0 + 30); c.lineTo(102, y0 + 45); c.lineTo(78, y0 + 60); c.closePath(); c.fill();
      c.fillStyle = '#ffd43b'; c.font = 'bold 15px "Segoe UI", Roboto, Arial, sans-serif'; c.fillText('NOVO · SÓ PRA VOCÊ', 168, y0 + 28);
      c.fillStyle = '#fff'; c.font = 'bold 24px "Segoe UI", Roboto, Arial, sans-serif'; c.fillText('um clipe seu, b3nny 🦆', 168, y0 + 58);
      c.fillStyle = '#c9ced6'; c.font = '17px "Segoe UI", Roboto, Arial, sans-serif'; c.fillText('clique para assistir', 168, y0 + 81);
      this.botao(16, y0, 604, 90, () => d.aoAssistir(), 'Assistir o clipe');
      y0 += 104;
    }
    FEED.forEach((f, i) => {
      const x = 16 + (i % 2) * 308, y = y0 + Math.floor(i / 2) * 236;
      const g = c.createLinearGradient(x, y, x + 296, y + 166);
      g.addColorStop(0, ['#2c1b3a', '#14303a', '#3a2a14', '#1a1a2a'][i]); g.addColorStop(1, '#050507');
      c.fillStyle = g; c.fillRect(x, y, 296, 166);
      c.fillStyle = 'rgba(255,255,255,0.85)'; c.beginPath(); c.moveTo(x + 132, y + 60); c.lineTo(x + 168, y + 83); c.lineTo(x + 132, y + 106); c.closePath(); c.fill();
      c.fillStyle = 'rgba(0,0,0,0.7)'; c.fillRect(x + 244, y + 136, 46, 24);
      c.fillStyle = '#fff'; c.font = '15px "Segoe UI", Roboto, Arial, sans-serif'; c.fillText(f.dur, x + 251, y + 154);
      c.fillStyle = '#eef0f4'; c.font = 'bold 19px "Segoe UI", Roboto, Arial, sans-serif'; c.fillText(f.titulo, x + 2, y + 190);
      c.fillStyle = '#8f96a3'; c.font = '15px "Segoe UI", Roboto, Arial, sans-serif'; c.fillText(`ripduck_clips · ${f.views} views`, x + 2, y + 213);
      this.botao(x, y, 296, 220, () => { this.avisoClipes = 'Esse clipe foi removido pelo autor.'; this.sujo = true; }, 'Ver clipe');
    });
    if (this.avisoClipes) {
      c.fillStyle = 'rgba(0,0,0,0.85)'; c.fillRect(110, 596, 420, 44);
      c.fillStyle = '#ffb3b3'; c.font = '18px "Segoe UI", Roboto, Arial, sans-serif'; c.textAlign = 'center';
      c.fillText(this.avisoClipes, 320, 625); c.textAlign = 'left';
    }
    // ----- conversa com o ripduck_clips -----
    const dx = 636, dw = W - dx - 14, dy = 44, dh = H - 40 - 14 - dy;
    c.fillStyle = '#1c1d21'; c.fillRect(dx, dy, dw, dh);
    c.fillStyle = '#26272c'; c.fillRect(dx, dy, dw, 62);
    patinho(c, dx + 34, dy + 31, 21);
    c.fillStyle = '#fff'; c.font = 'bold 23px "Segoe UI", Roboto, Arial, sans-serif'; c.fillText('ripduck_clips', dx + 68, dy + 30);
    c.fillStyle = '#51cf66'; c.beginPath(); c.arc(dx + 74, dy + 47, 5, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#9aa3b2'; c.font = '16px "Segoe UI", Roboto, Arial, sans-serif'; c.fillText('online agora', dx + 86, dy + 53);
    const baseMsgs = dy + dh - 70 - (d?.pergunta ? 62 : 0);
    c.save();
    c.beginPath(); c.rect(dx, dy + 62, dw, baseMsgs - dy - 62); c.clip();
    let by = baseMsgs - 10;
    c.font = '23px "Segoe UI", Roboto, Arial, sans-serif';
    if (d?.digitandoPato) {
      c.fillStyle = '#2f3138'; c.beginPath(); c.roundRect(dx + 16, by - 36, 70, 34, 14); c.fill();
      c.fillStyle = '#cfd3da';
      for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(dx + 36 + k * 15, by - 19 + Math.sin(this.tempo * 8 + k) * 3, 4, 0, Math.PI * 2); c.fill(); }
      by -= 46;
    }
    const msgs = d ? [...d.conversa].reverse() : [];
    for (const m of msgs) {
      const linhas = this.quebrar(m.texto, dw * 0.7);
      const lw = Math.max(...linhas.map((l) => c.measureText(l).width)) + 32;
      const lh = linhas.length * 31 + 18;
      const x = m.meu ? dx + dw - 16 - lw : dx + 16;
      c.fillStyle = m.meu ? '#2f6fdf' : '#2f3138';
      c.beginPath(); c.roundRect(x, by - lh, lw, lh, 14); c.fill();
      c.fillStyle = '#fff';
      linhas.forEach((l, k) => c.fillText(l, x + 16, by - lh + 33 + k * 31));
      by -= lh + 10;
      if (by < dy + 70) break;
    }
    if (!msgs.length) {
      c.fillStyle = '#7d8592'; c.font = '20px "Segoe UI", Roboto, Arial, sans-serif'; c.textAlign = 'center';
      c.fillText('Mande uma mensagem para o ripduck_clips.', dx + dw / 2, dy + dh / 2); c.textAlign = 'left';
    }
    c.restore();
    if (d?.pergunta) {
      const py = dy + dh - 126;
      c.fillStyle = '#2b8a3e'; c.beginPath(); c.roundRect(dx + 16, py, dw / 2 - 24, 48, 12); c.fill();
      c.fillStyle = '#c92a2a'; c.beginPath(); c.roundRect(dx + dw / 2 + 8, py, dw / 2 - 24, 48, 12); c.fill();
      c.fillStyle = '#fff'; c.font = 'bold 24px "Segoe UI", Roboto, Arial, sans-serif'; c.textAlign = 'center';
      c.fillText('SIM, GOSTEI', dx + 16 + (dw / 2 - 24) / 2, py + 33);
      c.fillText('NÃO', dx + dw / 2 + 8 + (dw / 2 - 24) / 2, py + 33);
      c.textAlign = 'left';
      this.botao(dx + 16, py, dw / 2 - 24, 48, () => d.aoResponder(true), 'Responder SIM');
      this.botao(dx + dw / 2 + 8, py, dw / 2 - 24, 48, () => d.aoResponder(false), 'Responder NÃO');
    }
    // campo de texto
    const iy = dy + dh - 60;
    const ativo = this.digitando && this.entrada === 'dm';
    c.fillStyle = ativo ? '#2a2c33' : '#24262b';
    c.beginPath(); c.roundRect(dx + 14, iy, dw - 128, 44, 12); c.fill();
    if (ativo) { c.strokeStyle = '#ffd43b'; c.lineWidth = 2; c.stroke(); }
    c.font = '21px "Segoe UI", Roboto, Arial, sans-serif';
    c.fillStyle = ativo || this.textoDigitado ? '#fff' : '#7d8592';
    let txt = ativo ? this.textoDigitado + (Math.floor(this.tempo * 2) % 2 ? '|' : '') : 'Escreva para ripduck_clips... (clique ou Enter)';
    while (c.measureText(txt).width > dw - 160) txt = txt.slice(1);
    c.fillText(txt, dx + 28, iy + 30);
    this.botao(dx + 14, iy, dw - 128, 44, () => this.focarDM(), 'Escrever');
    c.fillStyle = '#ffd43b'; c.beginPath(); c.roundRect(dx + dw - 104, iy, 90, 44, 12); c.fill();
    c.fillStyle = '#1b1b1b'; c.font = 'bold 20px "Segoe UI", Roboto, Arial, sans-serif'; c.textAlign = 'center';
    c.fillText('Enviar', dx + dw - 59, iy + 30); c.textAlign = 'left';
    this.botao(dx + dw - 104, iy, 90, 44, () => { if (this.entrada === 'dm') this.enviar(); else this.focarDM(); }, 'Enviar');
  }

  private desenharNotificacao(): void {
    const n = this.notificacao;
    if (!n) return;
    const c = this.c;
    const w = 500, h = 100, x = W - w - 16, y = 16;
    c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(x + 6, y + 8, w, h);
    c.fillStyle = '#1c1d21'; c.fillRect(x, y, w, h);
    c.strokeStyle = '#ffd43b'; c.lineWidth = 3; c.strokeRect(x, y, w, h);
    patinho(c, x + 44, y + 50, 26);
    c.fillStyle = '#ffd43b'; c.font = 'bold 19px "Segoe UI", Roboto, Arial, sans-serif'; c.fillText('CLIPES DA LIVE', x + 84, y + 32);
    c.fillStyle = '#fff'; c.font = '18px "Segoe UI", Roboto, Arial, sans-serif';
    this.quebrar(n.texto, w - 104).slice(0, 2).forEach((l, k) => c.fillText(l, x + 84, y + 60 + k * 24));
    this.botao(x, y, w, h, () => { const a = n.acao; this.notificacao = null; a(); this.sujo = true; }, 'Abrir notificação');
  }

  private desenharDialogo(): void {
    const d = this.dialogo;
    if (!d) return;
    const c = this.c;
    const w = 520, h = 230, x = (W - w) / 2, y = (H - 40 - h) / 2;
    c.fillStyle = 'rgba(0,0,0,0.5)';
    c.fillRect(x + 8, y + 10, w, h);
    c.fillStyle = '#f3f4f6';
    c.fillRect(x, y, w, h);
    c.fillStyle = '#232835';
    c.fillRect(x, y, w, 30);
    c.fillStyle = '#d8dde6';
    c.font = '13px "Segoe UI", Roboto, Arial, sans-serif';
    c.fillText(d.titulo, x + 12, y + 20);
    c.fillStyle = '#c0392b';
    c.beginPath(); c.arc(x + 46, y + 84, 22, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.font = 'bold 30px "Segoe UI", Roboto, Arial, sans-serif'; c.textAlign = 'center';
    c.fillText('!', x + 46, y + 95); c.textAlign = 'left';
    c.fillStyle = '#20242c';
    c.font = '16px "Segoe UI", Roboto, Arial, sans-serif';
    let ty = y + 70;
    for (const l of this.quebrar(d.texto, w - 110)) { c.fillText(l, x + 86, ty); ty += 22; }
    const bx = x + w - 120, by = y + h - 52;
    c.fillStyle = '#2f6fdf';
    c.fillRect(bx, by, 100, 36);
    c.fillStyle = '#fff'; c.font = 'bold 15px "Segoe UI", Roboto, Arial, sans-serif'; c.textAlign = 'center';
    c.fillText('OK', bx + 50, by + 23); c.textAlign = 'left';
    this.botao(x, y, w, h, () => { /* a caixa bloqueia o que está atrás */ });
    this.botao(bx, by, 100, 36, () => { this.dialogo = null; this.sujo = true; }, 'OK');
  }

  private redesenhar(): void {
    this.botoes = [];
    this.desenharDesktop();
    for (const j of this.janelas) {
      if (j === 'live') this.desenharLive();
      else if (j === 'lixeira') this.desenharLixeira();
      else if (j === 'robloxo') this.desenharRobloxo();
      else if (j === 'clipes') this.desenharClipes();
      else this.desenharNotas();
    }
    this.desenharBarra();
    this.desenharNotificacao();
    this.desenharDialogo();
    if (this.sobreposicao) this.sobreposicao.desenhar(this.c);
    this.textura.needsUpdate = true;
    this.atualizarDica();
  }

  atualizar(dt: number, minuto: number): void {
    this.tempo += dt;
    const u = this.material.uniforms;
    u.tempo.value = this.tempo;
    u.cursor.value.set(this.cursor.x / W, 1 - this.cursor.y / H);
    u.mostrarCursor.value = this.mostrarCursor && !this.sobreposicao?.cursorProprio() ? 1 : 0;
    u.jogoLigado.value = this.temJogo && this.appAtivo === 'robloxo' ? 1 : 0;
    if (this.desligado) {
      u.brilho.value = Math.max(0, u.brilho.value - dt * 6);
      this.brilhoMedio = this.clarao;
      this.corMedia.setRGB(1, 0.42, 0.12);
      return;
    }
    if (Math.floor(minuto) !== Math.floor(this.minuto)) this.sujo = true;
    this.minuto = minuto;
    this.tRedesenho -= dt;
    if (this.tRedesenho <= 0 && (this.sujo || this.appAtivo === 'live' || this.appAtivo === 'robloxo' || (this.appAtivo === 'clipes' && (this.digitando || this.clipes?.digitandoPato)) || this.sobreposicao)) {
      this.tRedesenho = this.sobreposicao ? 1 / 30 : this.appAtivo === 'robloxo' ? 1 / 15 : this.appAtivo === 'live' ? 0.25 : 0.1;
      this.sujo = false;
      this.redesenhar();
    }
    this.tAmostra -= dt;
    if (this.tAmostra <= 0) {
      this.tAmostra = 0.3;
      const k = this.amostra.getContext('2d', { willReadFrequently: true })!;
      k.clearRect(0, 0, 16, 9);
      k.fillStyle = '#16181c';
      k.fillRect(0, 0, 16, 9);
      k.drawImage(this.canvas, 0, 0, 16, 9);
      const d = k.getImageData(0, 0, 16, 9).data;
      let r = 0, g = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
      const n = d.length / 4;
      const lin = (v: number) => Math.pow(v / n / 255, 2.2);
      const cr = lin(r), cg = lin(g), cb = lin(b);
      const lum = 0.2126 * cr + 0.7152 * cg + 0.0722 * cb;
      this.brilhoMedio = 0.22 + Math.min(1.4, lum * 2.6);
      const m = Math.max(cr, cg, cb, 1e-4);
      this.corMedia.setRGB(0.25 + 0.75 * cr / m, 0.25 + 0.75 * cg / m, 0.25 + 0.75 * cb / m);
    }
  }

  marcarSujo(): void { this.sujo = true; }
}
