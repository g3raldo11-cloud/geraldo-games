import * as THREE from 'three';
import type { Jogo } from './jogo';
import { POSE_EM_PE, aplicarPose, type Humano } from '../personagens/humano';
import { FIM_MIN, JANELA, SALA, SEG_POR_MIN, CANTO_BENNET } from '../config';
import { suave } from '../util';
import type { TipoAviso } from '../monstros/bennet';

// O ATRASO DA LIVE. O que o chat vê chega sempre uns segundos depois. Nesta noite o atraso vai encolhendo:
// três segundos até a meia-noite, zero perto das 2:00 e, depois das 3:00, menos que zero. Aí a webcam mostra o
// que ainda não aconteceu: quem vai aparecer já está na imagem, com o quarto ainda vazio.

type Quem = 'bennet' | 'neex' | 'stef' | 'cavalo';
const DUROU = 2.6; // quanto tempo a visita do futuro fica na imagem

export class AtrasoLive {
  valor = 3;
  tipoBennet: TipoAviso | null = null; // onde o Bennet já apareceu na live: ele vem para lá
  private previa: { quem: Quem; t: number } | null = null;
  private vistos = new Set<string>();
  private corpo: Humano | null = null;
  private nPrevias = 0;
  private olhadaEm = 0; // quando o Pablo da live vai olhar para trás
  private rangeEm = -1;
  private vazia = -1;
  private feitos = new Set<string>();

  constructor(private j: Jogo) {}

  reiniciar(): void {
    this.esconder();
    this.valor = 3;
    this.tipoBennet = null;
    this.previa = null;
    this.vistos.clear();
    this.feitos.clear();
    this.nPrevias = 0;
    this.olhadaEm = this.j.rnd.entre(27 * 60 + 5, 27 * 60 + 25);
    this.rangeEm = -1;
    this.fimDaCadeiraVazia();
    this.j.p.pablo.viraNaLive = 0;
    this.j.p.webcam.recomecar();
  }

  private noMinuto(m: number): number {
    return 3 * (1 - suave(24 * 60, 26 * 60 - 8, m)) - 6 * suave(27 * 60 - 10, 29 * 60, m);
  }

  private uma(id: string, sim: boolean, f: () => void): void { if (sim && !this.feitos.has(id)) { this.feitos.add(id); f(); } }

  // a imagem da live está mostrando o que ainda vai acontecer, ou a cadeira vazia?
  get mostrando(): boolean { return this.previa !== null || this.vazia >= 0; }

  // no começo do quadro: quem só existe na imagem da live sai do quarto antes de o jogo mexer nele
  esconder(): void {
    if (!this.corpo) return;
    this.corpo.raiz.visible = false;
    this.corpo.definirCamada(0);
    this.corpo = null;
    this.j.p.bennet.luz.intensity = 0;
  }

  // no fim do quadro, com todo mundo já no lugar
  atualizar(dt: number, vale: boolean): void {
    const { j } = this, { pc, webcam, chat, pablo } = j.p, m = j.minuto, r = j.rnd;
    this.valor = this.noMinuto(m);
    webcam.atraso = vale ? Math.max(0, this.valor) : 0;
    pc.atraso = vale && pc.aoVivo ? this.valor : null;
    pablo.viraNaLive = Math.max(0, pablo.viraNaLive - dt);
    if (!vale) { this.previa = null; this.fimDaCadeiraVazia(); return; }
    const calmo = !j.ocupado;
    // ---------- o chat e o Pablo vão percebendo ----------
    this.uma('conta', m > 21 * 60 + 52, () => { chat.postar(chat.qualquerNick(), 'sua live tá com 3 segundos de atraso, normal né', 'normal', 0.5); });
    this.uma('caindo', m > 25 * 60 && calmo, () => { chat.postar(chat.qualquerNick(), 'gente o atraso da live tá diminuindo sozinho??', 'normal', 0.5); chat.fixo('certo', 'atraso não diminui assim. repara no número em cima da câmera.', 5); });
    this.uma('zero', this.valor < 0.04 && calmo, () => { j.falar('p_atraso'); chat.postar(chat.qualquerNick(), 'atraso 0,0. isso nem existe', 'normal', 4); });
    this.uma('menos', this.valor < -0.5 && calmo, () => { j.falar('p_adiantada'); chat.postar(chat.qualquerNick(), 'b3nny vc mexeu a mão na live e SÓ DEPOIS mexeu de verdade', 'normal', 5); chat.fixo('certo', 'a câmera tá na frente do tempo. olha pra ela: ela avisa.', 8); });
    // ---------- 3:33: na imagem não tem ninguém na cadeira ----------
    this.uma('vazia', m >= 27 * 60 + 33 && calmo, () => { this.vazia = 0; for (const t of ['cadê vc??', 'b3nny??? a cadeira tá vazia', 'ele saiu? eu não vi ele sair']) chat.postar(chat.qualquerNick(), t, 'normal', r.entre(0.6, 3)); });
    if (this.vazia >= 0) {
      this.vazia += dt;
      pablo.h.raiz.visible = false;
      pc.uniforms.ruidoCam.value = 0.8;
      if (this.vazia > 1.2) this.uma('fala_vazia', true, () => j.falar('p_vazia', true));
      if (this.vazia > 6) { this.fimDaCadeiraVazia(); pc.uniforms.falha.value = 0.6; this.j.p.audio.tocar('estatica', { volume: 0.35 }); chat.postar(chat.qualquerNick(), 'ah voltou. que susto', 'normal', 1.5); }
    }
    // ---------- o Pablo da live olha para trás; segundos depois, alguma coisa range atrás do de verdade ----------
    if (this.valor < -1 && m >= this.olhadaEm && calmo && this.vazia < 0 && j.p.jogador.modo !== 'em_pe') {
      this.olhadaEm = m + r.entre(38, 60);
      pablo.viraNaLive = 2.4;
      this.rangeEm = j.t - this.valor;
      chat.postar(chat.qualquerNick(), r.um(['pq vc olhou pra trás?', 'o que tem aí atrás b3nny', 'vc ouviu alguma coisa?']), 'normal', 1.4);
    }
    if (this.rangeEm > 0 && j.t >= this.rangeEm) {
      this.rangeEm = -1;
      j.p.audio.tocar('rangido', { pos: new THREE.Vector3(CANTO_BENNET.x, 0.3, CANTO_BENNET.z), volume: 0.9, taxa: 0.62 });
    }
    // ---------- quem está para chegar ----------
    if (this.valor < -0.6 && calmo) for (const [quem, em] of this.chegando()) {
      const chave = `${quem}${Math.round(em / 5)}`, falta = em - j.t;
      if (this.previa || falta > -this.valor || falta < 0.4 || this.vistos.has(chave) || !j.chegou(quem)) continue;
      this.vistos.add(chave);
      this.previa = { quem, t: 0 };
      this.nPrevias++;
      if (quem === 'bennet') this.tipoBennet = r.chance(0.5) ? 'janela' : 'canto';
      pc.uniforms.falha.value = 0.5;
      j.p.audio.tocar('estatica', { volume: 0.22, taxa: 1.3 });
      const certo = this.nPrevias === 1 ? 'APARECEU NA LIVE. ainda não chegou. se prepara.' : r.um(['a live mostrou de novo. ele vem agora.', 'viu na câmera? é o que vai acontecer.', 'olha a cam. você tem uns segundos.']);
      chat.fixo('certo', certo, 1);
      chat.postar(chat.qualquerNick(), r.um(['QUEM É ESSE NA CAM', 'tem alguém na imagem e não tem no quarto??', 'meu deus atrás de vc', 'sumiu. vcs viram???']), 'normal', r.entre(0.4, 1.6));
    }
    const pv = this.previa;
    if (pv) {
      pv.t += dt;
      if (pv.t > DUROU || j.ocupado) { this.previa = null; pc.uniforms.falha.value = 0.4; if (this.nPrevias === 1) j.falar('p_futuro', false, 1.2); } else this.mostrar(pv.quem);
    }
  }

  private fimDaCadeiraVazia(): void { if (this.vazia >= 0) { this.vazia = -1; this.j.p.pc.uniforms.ruidoCam.value = 0; } this.j.p.pablo.h.raiz.visible = true; }

  // quem já tem hora marcada: [quem, segundo da noite]
  private chegando(): [Quem, number][] {
    const { j } = this, l: [Quem, number][] = [];
    if (j.minuto < FIM_MIN - 8) l.push(['bennet', j.proximoBennet]);
    for (const ev of j.eventos) { const m = ev.previsao?.(); if (m != null) l.push([ev.nome as Quem, j.t + (m - j.minuto) * SEG_POR_MIN]); }
    return l;
  }

  private mostrar(quem: Quem): void {
    const { bennet, neex, stef, cavalo, webcam } = this.j.p;
    if (quem === 'bennet') {
      if (this.tipoBennet === 'janela') bennet.mostrarJanela(); else bennet.mostrarCanto();
      bennet.olharPara(webcam.camera.position);
      bennet.atualizar(0, this.j.tempoTotal);
      bennet.fase = 'ausente';
      this.corpo = bennet.h;
    } else {
      // os outros ficam do lado de fora da janela, olhando para a câmera
      const h = quem === 'neex' ? neex.h : quem === 'stef' ? stef.h : cavalo.h, x = (JANELA.x0 + JANELA.x1) / 2, z = SALA.z1 + 0.5;
      h.raiz.position.set(x, quem === 'cavalo' ? 0.72 : 0, z);
      h.raiz.rotation.set(0, Math.atan2(webcam.camera.position.x - x, webcam.camera.position.z - z), 0);
      h.raiz.scale.setScalar(1);
      h.resetarPose();
      if (quem !== 'cavalo') { aplicarPose(h, POSE_EM_PE); h.olharPara(webcam.camera.position, 0.8); }
      h.raiz.visible = true;
      this.corpo = h;
    }
    this.corpo.definirCamada(1); // só a webcam enxerga
  }
}
