import * as THREE from 'three';
import type { Jogo } from './jogo';
import { painel, el } from '../ui/hud';
import { suave, formatarHora } from '../util';
import { CADEIRA_POS, MESA_X, SALA } from '../config';
import { caixaPizza } from '../mundo/casa';

// Os três finais de LAST HOUSE ONLINE.
// NORMAL (6:00): mais tarde, com uma caixa de pizza na mesa, o Pablo assiste à gravação sozinho.
//   Na gravação o Bennet está atrás dele (só a webcam vê) e a última linha do chat é "welcome home, bennet".
// VERDADEIRO (Neex acalmado E Dollzita vencida): o Bennet aparece no canto; o Pablo encara e diz
//   "eu já fui você. não sou mais." O Bennet some, o sol nasce e ele encerra a live.
// SECRETO: o PC explode e a live cai (ripduck_clips). A cena é do evento; aqui só o registro.

export type IdFinal = 'normal' | 'verdadeiro' | 'secreto';
const CHAVE = 'lho_finais_v1';
const NOMES: Record<IdFinal, string> = { normal: 'Normal', verdadeiro: 'Verdadeiro', secreto: 'Secreto' };
const ORDEM: IdFinal[] = ['normal', 'verdadeiro', 'secreto'];

export function finaisVistos(): IdFinal[] {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is IdFinal => ORDEM.includes(x as IdFinal)) : [];
  } catch { return []; }
}

export function registrarFinal(id: IdFinal): void {
  const v = new Set(finaisVistos());
  v.add(id);
  try { localStorage.setItem(CHAVE, JSON.stringify([...v])); } catch { /* sem armazenamento */ }
}

export function resumoFinais(): string {
  const v = finaisVistos();
  const itens = ORDEM.map((f) => (v.includes(f) ? `<b>✔ ${NOMES[f]}</b>` : '<span class="final-oculto">???</span>')).join(' · ');
  return `<div class="finais">Finais descobertos: <b>${v.length} de 3</b><br>${itens}</div>`;
}

// a mesma caixa que o Neex entrega (mesma pizzaria), em cima da mesa do PC
function criarPizza(): THREE.Group {
  const grupo = caixaPizza();
  grupo.position.set(MESA_X + 0.77, 0.787, SALA.z0 + 0.62);
  grupo.rotation.y = 0.22;
  grupo.visible = false;
  return grupo;
}

export class CenaFinal {
  tipo: IdFinal = 'normal';
  ativa = false;
  private t = 0;
  private feitos = new Set<string>();
  private olhando = 0;
  private tEncarou = -1;
  private tSumiu = -1;
  pizza = criarPizza();
  private readonly vTmp = new THREE.Vector3();
  private readonly vTmp2 = new THREE.Vector3();

  constructor(private jogo: Jogo) {}

  private uma(id: string, quando: boolean, f: () => void): void {
    if (quando && !this.feitos.has(id)) { this.feitos.add(id); f(); }
  }

  comecar(tipo: 'normal' | 'verdadeiro'): void {
    const j = this.jogo;
    const { chat, hud } = j.p;
    this.tipo = tipo;
    this.ativa = true;
    this.t = 0;
    this.feitos.clear();
    this.olhando = 0;
    this.tEncarou = -1;
    this.tSumiu = -1;
    hud.hora('06:00');
    chat.tensao = 'calmo';
    if (tipo === 'normal') {
      j.falar('p_amanheceu', true, 2.5);
      chat.grupo('amanheceu', 8, 0.5, 10);
      chat.fixo('certo', 'acabou. vc conseguiu. vai descansar.', 3);
      chat.fixo('fa', '...amanhã ele volta', 7);
    } else {
      chat.postar(chat.qualquerNick(), '6:00!!!', 'normal', 0.6);
      chat.postar(chat.qualquerNick(), 'pera', 'normal', 2.2);
      chat.fixo('certo', 'b3nny. o canto. olha o canto.', 3);
    }
  }

  // Pablo de volta à cadeira, olhando o PC (para a cena da gravação)
  private sentarNoPC(): void {
    const { jogador } = this.jogo.p;
    if (jogador.modo === 'pc') return;
    if (jogador.modo === 'cinematica' || jogador.modo === 'em_pe') jogador.colocarEmPe(CADEIRA_POS.x, CADEIRA_POS.z + 0.5, 0, false);
    if (jogador.modo === 'em_pe') jogador.sentar();
    jogador.cadeiraYaw = 0;
    jogador.entrarNoPC();
  }

  atualizar(dt: number): void {
    if (!this.ativa) return;
    this.t += dt;
    if (this.tipo === 'normal') this.normal(dt);
    else this.verdadeiro(dt);
  }

  // ---------- NORMAL ----------
  private normal(dt: number): void {
    const j = this.jogo;
    const { luzes, pc, chat, rend, hud, bennet, webcam } = j.p;
    const t = this.t;
    const u = rend.u;
    luzes.amanhecer = suave(0, 9, t);
    this.uma('fim_live', t > 6.5, () => {
      pc.aoVivo = false;
      pc.tituloLive = 'TRANSMISSÃO ENCERRADA — obrigado por ficarem até as 6 ❤';
      pc.marcarSujo();
      chat.caiu = true; // a live acabou: o chat para de andar
    });
    // escurece: "mais tarde, naquela manhã"
    if (t > 8.5 && t < 12) u.escuro.value = suave(8.5, 9.6, t) * (1 - suave(10.8, 12, t));
    this.uma('mais_tarde', t > 9.7, () => {
      hud.aviso('Mais tarde, naquela manhã.', 3.2);
      this.pizza.visible = true;
      this.sentarNoPC();
      pc.abrir('live');
      pc.rotuloLive = '▶ GRAVAÇÃO';
      pc.tituloLive = 'live de ontem (21:30 → 6:00)';
      pc.marcarSujo();
      // na gravação ele está atrás do Pablo. Só a webcam vê (e a sombra dele no quarto).
      bennet.mostrarNaGravacao();
      bennet.h.definirCamada(1);
      webcam.render(rend.renderer, j.p.cena, 0, true);
    });
    this.uma('gravacao', t > 12.5, () => j.falar('p_gravacao', true, 0));
    this.uma('replay', t > 14, () => {
      const linhas: [string, number][] = [['boa noite b3nny', 0], ['que live', 1.6], ['olha atrás dele', 3.4], ['ATRÁS DELE', 4.6], ['vcs tão vendo isso?', 6], ['ele não tá sozinho', 7.6]];
      for (const [txt, at] of linhas) chat.postar(chat.qualquerNick(), txt, 'normal', at);
    });
    this.uma('welcome', t > 23.5, () => chat.postar('B3NNY', 'welcome home, bennet', 'fixo', 0, '#ff4d4d'));
    this.uma('sussurro', t > 26, () => { const s = bennet.sussurrar(); void s; });
    if (t > 29) u.escuro.value = suave(29, 31, t);
    this.uma('painel', t > 32, () => this.mostrarPainel('FINAL NORMAL',
      'Você aguentou a noite inteira. Mais tarde, com uma caixa de pizza na mesa, o Pablo assistiu à gravação sozinho. A última mensagem do chat foi: “welcome home, bennet”.',
      'Existe um final verdadeiro: acalme o Neex e vença a Dollzita na mesma noite.'));
    void dt;
  }

  // ---------- VERDADEIRO ----------
  private verdadeiro(dt: number): void {
    const j = this.jogo;
    const { luzes, pc, chat, rend, hud, bennet, jogador, audio } = j.p;
    const t = this.t;
    const u = rend.u;
    // o sol só nasce depois que ele some
    luzes.amanhecer = this.tSumiu < 0 ? Math.min(luzes.amanhecer, 0.08) : suave(this.tSumiu, this.tSumiu + 8, t) ;
    this.uma('aparece', t > 1.2, () => {
      bennet.mostrarCanto();
      bennet.realcar(1.3); // dá para ver o sorriso no escuro
      bennet.comecarRespiracao(0.55);
      bennet.comecarDrone();
      luzes.piscarAbajur = 1.2;
      if (jogador.modo === 'pc') jogador.sairDoPC();
      jogador.cadeiraTravada = false;
      hud.aviso('Vire a cadeira e encare o Bennet.', 6);
    });
    this.uma('fala_bennet', t > 3.2, () => j.voz('b_sem_mim', bennet.bocaMundo(this.vTmp), 1));
    // encarar: olhar para o rosto/peito dele por 2,2 s (ou acontece sozinho depois de 32 s)
    if (this.feitos.has('aparece') && this.tEncarou < 0) {
      const cam = jogador.camera;
      const frente = cam.getWorldDirection(this.vTmp);
      bennet.h.posOsso('head', this.vTmp2);
      this.vTmp2.y -= 0.35; // ele é muito alto: mira entre o rosto e o peito
      const dir = this.vTmp2.sub(cam.position).normalize();
      const ang = Math.acos(Math.min(1, Math.max(-1, frente.dot(dir))));
      if (ang < 0.42) this.olhando += dt; else this.olhando = Math.max(0, this.olhando - dt * 0.5);
      if ((this.olhando > 2.2 && t > 4.5) || t > 32) {
        this.tEncarou = t;
        j.falar('p_ja_fui', true, 0);
        bennet.pararRespiracao(2);
      }
    }
    if (this.tEncarou > 0) {
      const te = t - this.tEncarou;
      // piscada escura e ele não está mais lá
      if (te > 3.2 && te < 4.2) u.escuro.value = suave(3.2, 3.45, te) * (1 - suave(3.75, 4.2, te));
      this.uma('some', te > 3.5, () => {
        bennet.sumir();
        this.tSumiu = t;
        audio.volumeBus('ambiente', 0.55, 3);
        chat.postar(chat.qualquerNick(), 'ele sumiu??', 'normal', 1.2);
        chat.fixo('certo', 'ele foi embora. de verdade.', 2.6);
        chat.postar(chat.qualquerNick(), 'orgulho de vc b3nny ❤', 'normal', 4);
      });
      this.uma('sol', te > 6, () => j.falar('p_amanheceu', true, 0));
      this.uma('encerrar', te > 11, () => {
        j.falar('p_encerrar', true, 0);
        chat.postar(chat.qualquerNick(), 'boa noite b3nny ❤', 'normal', 2);
        chat.postar(chat.qualquerNick(), 'descansa', 'normal', 3);
        chat.postar(chat.qualquerNick(), 'até amanhã', 'normal', 4.2);
      });
      this.uma('fim_live', te > 16, () => {
        pc.aoVivo = false;
        pc.tituloLive = 'TRANSMISSÃO ENCERRADA — boa noite ❤';
        pc.marcarSujo();
        chat.caiu = true;
      });
      if (te > 18) u.escuro.value = suave(18, 20.5, te);
      this.uma('painel', te > 21.5, () => this.mostrarPainel('FINAL VERDADEIRO',
        'Você acalmou o Neex, venceu a Dollzita e encarou o Bennet. “Eu já fui você. Não sou mais.” O Pablo encerrou a live e foi dormir com o sol nascendo.',
        'Se você estiver passando por um momento difícil, converse com alguém: CVV, ligue 188 (grátis, 24 horas) ou cvv.org.br.'));
    }
  }

  mostrarPainel(titulo: string, texto: string, dica: string): void {
    const j = this.jogo;
    const id: IdFinal = titulo.includes('VERDADEIRO') ? 'verdadeiro' : titulo.includes('SECRETO') ? 'secreto' : 'normal';
    registrarFinal(id);
    el('fim-titulo').textContent = titulo;
    el('fim-texto').textContent = `${formatarHora(j.minuto)}. ${texto}`;
    el('fim-stats').innerHTML = `${j.estatisticas()}${resumoFinais()}${dica ? `<p class="fim-dica">${dica}</p>` : ''}`;
    this.ativa = false;
    j.rodando = false;
    document.exitPointerLock();
    painel('fim', true);
  }

  reiniciar(): void {
    const { bennet, pc } = this.jogo.p;
    this.ativa = false;
    this.t = 0;
    this.feitos.clear();
    this.pizza.visible = false;
    bennet.h.definirCamada(0);
    pc.rotuloLive = null;
  }
}
