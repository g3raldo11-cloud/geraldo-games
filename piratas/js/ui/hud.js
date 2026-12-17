// ============================================================
// HUD do jogo: vida, XP, nível, Berries, estados, barra do chefe,
// poderes com recarga, avisos, conquistas, falas dos personagens
// e a tela de derrota.
// ============================================================
import * as THREE from 'three';
import { S, ouvir, fruta, arma, poderQ, poderR } from '../nucleo.js';
import { JOGADOR } from '../../config/progressao.js';
import { SKINS } from '../../config/skins.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => Math.round(n).toLocaleString('pt-BR');

// ícone e nome de cada estado (efeitos bons e ruins)
const ESTADOS = {
  lento: ['🐌', 'Lento', 0], congelar: ['🧊', 'Congelado', 0], paralisar: ['⚡', 'Paralisado', 0],
  preso: ['🕸️', 'Preso', 0], brinquedo: ['🧸', 'Brinquedo', 0], crianca: ['👶', 'Criança', 0],
  velho: ['👴', 'Velho', 0], ban: ['🔨', 'Banido', 0], desarmado: ['✋', 'Desarmado', 0],
  semFruta: ['🚫', 'Sem poderes', 0], queimar: ['🔥', 'Queimando', 0], veneno: ['☠️', 'Envenenado', 0],
  regen: ['💚', 'Regenerando', 1], invencivel: ['🛡️', 'Invencível', 1], barreira: ['🔷', 'Barreira', 1],
  reflexo: ['🪞', 'Reflexo', 1], intangivel: ['👻', 'Intangível', 1], voo: ['🕊️', 'Voando', 1],
  andarAgua: ['❄️', 'Anda na água', 1],
  // poderes da turma
  mudo: ['🔇', 'Mutado (sem poderes)', 0], mini: ['🤏', 'Mogado (pequenininho)', 0], lag: ['📶', 'Lag', 0],
  pausa: ['⏸️', 'Pausado', 0], agarrado: ['✊', 'Agarrado', 0],
  buff: ['💪', 'ULT ativa', 1], armadura: ['🛡️', 'Sem recuar', 1],
};
// ícone de cada tipo de poder (barra de poderes)
const ICONE_TIPO = {
  projetil: '🔮', soco: '👊', cone: '🌬️', area: '💥', zona: '🌀', feixe: '⚡', chuva: '☄️', investida: '💨',
  teleporte: '✨', pulo: '🦘', estado: '🛡️', invocar: '👥', puxar: '🧲', trocar: '🔄', transformar: '🐉',
  buff: '💪', lag: '📶', pausa: '⏸️', queda: '☄️', contra: '😤',
};

let el = null;           // elementos do HUD
let aoUsar = null;       // toque nos botões de poder (celular)
let assinatura = '';     // para só remontar a barra de poderes quando mudar
let slots = {};
let tLento = 0;
const baloes = [];
const filaPopup = [];
let tPopup = 0;
let tFaixa = 0;          // nome da ULT na tela
let pausaV = null;       // "Pausar o Vídeo" do Rip Duck

export function iniciarHud(usar) {
  aoUsar = usar;
  el = {
    nome: $('hj-nome'), nivel: $('hj-nivel'), vida: $('hj-vida'), vidaTxt: $('hj-vida-txt'),
    xp: $('hj-xp'), xpTxt: $('hj-xp-txt'), berries: $('hj-berries'), estados: $('hj-estados'),
    chefe: $('hud-chefe'), chefeNome: $('hc-nome'), chefeVida: $('hc-vida'), chefeTxt: $('hc-vida-txt'),
    poderes: $('hud-poderes'), afundando: $('hud-afundando'), popup: $('hud-conquista'),
    morte: $('hud-morte'), contagem: $('hm-contagem'), mira: $('mira'), baloes: $('hud-baloes'),
    faixa: $('hud-faixa'), pausa: $('hud-pausa'), pausaBarra: $('hp-barra'), lag: $('hud-lag'),
  };
  ouvir('conquista', (c) => popup(`<span class="pop-ic">${c.icone}</span> 🏆 Conquista desbloqueada: <b>${c.nome}</b>`));
  ouvir('nivel', (n) => popup(`<span class="pop-ic">⭐</span> Subiu para o <b>nível ${n}</b>! Mais vida e mais dano.`));
  // derrotou um chefe da turma: ganhou a skin dele
  ouvir('skinNova', (sk) => popup(`<span class="pop-ic">🎭</span> Nova skin: <b>${esc(sk.nome)}</b>!${sk.poder ? ` Q: ${esc(sk.poder.nome)}` : ''}${sk.ult ? ` · R: ${esc(sk.ult.nome)}` : ''}. Equipe no Inventário (I).`, 5));
  // celular: os botões da barra de poderes são tocáveis
  el.poderes.addEventListener('pointerdown', (e) => {
    const s = e.target.closest('.slot');
    if (!s || !S.toque) return;
    e.preventDefault();
    s.setPointerCapture?.(e.pointerId);
    aoUsar?.(s.dataset.k, true);
  });
  const soltar = (e) => { const s = e.target.closest('.slot'); if (s && S.toque) aoUsar?.(s.dataset.k, false); };
  el.poderes.addEventListener('pointerup', soltar);
  el.poderes.addEventListener('pointercancel', soltar);
}

// ---------- Mensagens rápidas ----------
export function toast(txt, dur = 3200) {
  const t = $('hud-toast');
  t.textContent = txt; t.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { t.hidden = true; }, dur);
}

function popup(html, dur = 3.6) { filaPopup.push({ html, dur }); if (filaPopup.length > 6) filaPopup.shift(); }
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ---------- Nome da ULT grande na tela ----------
export function faixa(nome, cor = '#ffd21f', quem = null) {
  if (!el?.faixa) return;
  const dono = quem && quem !== S.jog ? quem.nome : '';
  el.faixa.innerHTML = '<small></small><b></b>';
  el.faixa.querySelector('small').textContent = dono ? `${dono} usou a ULT` : 'ULT';
  el.faixa.querySelector('b').textContent = nome;
  el.faixa.style.setProperty('--cor', cor);
  el.faixa.classList.toggle('inimigo', !!dono);
  el.faixa.hidden = false;
  setStyle(el.faixa, 'opacity', '1');
  el.faixa.style.animation = 'none'; void el.faixa.offsetWidth; el.faixa.style.animation = '';
  tFaixa = 1.8; // no tempo do jogo (some devagar no fim)
}

// ---------- "Pausar o Vídeo" (Rip Duck): a tela fica cinza e pausada ----------
export function pausaVideo(dur, quem = null) {
  if (!el?.pausa) return;
  pausaV = { t: 0, dur: Math.max(0.5, dur) };
  el.pausa.hidden = false;
  el.pausa.classList.toggle('meu', quem === S.jog);
  S.canvas?.classList.add('video-pausado');
}
function fimPausaVideo() {
  pausaV = null;
  if (el?.pausa) el.pausa.hidden = true;
  S.canvas?.classList.remove('video-pausado');
}

// ---------- Falas (balões sobre a cabeça) ----------
export function falar(e, txt, dur = 2.6) {
  if (!el) return;
  const antigo = baloes.find((b) => b.e === e);
  if (antigo) { antigo.el.remove(); baloes.splice(baloes.indexOf(antigo), 1); }
  const b = document.createElement('div');
  b.className = 'balao'; b.textContent = txt;
  el.baloes.appendChild(b);
  baloes.push({ el: b, e, t: 0, dur });
}

// ---------- Tela de derrota ----------
export function telaMorte(seg) {
  if (seg === null) { el.morte.hidden = true; return; }
  el.morte.hidden = false;
  el.contagem.textContent = `Voltando para a cidade em ${Math.max(1, Math.ceil(seg))}...`;
}

// ---------- Barra de poderes ----------
function listaSlots() {
  const j = S.jog, out = [];
  const a = arma();
  let c;
  if (j.barco) c = { nome: 'Canhão', icone: '💣' };
  else if (j.forma) c = { nome: 'Ataque da forma', icone: '✨' };
  else c = a ? { nome: a.nome, icone: a.icone } : { nome: 'Socos', icone: '👊' };
  out.push({ k: 'clique', tecla: S.toque ? '' : 'Clique', ...c });
  const fr = fruta();
  if (fr) fr.poderes.forEach((p, i) => out.push({ k: 'zxcvf'[i], tecla: 'ZXCVF'[i], nome: p.nome, icone: p.icone || ICONE_TIPO[p.tipo] || '✨', cor: fr.cor }));
  const q = poderQ();
  if (q) out.push({ k: 'q', tecla: 'Q', nome: q.nome, icone: ICONE_TIPO[q.tipo] || '⭐', cor: q.cor });
  const r = poderR(); // ULT da skin da turma
  if (r) out.push({ k: 'r', tecla: 'R', nome: r.nome, icone: '🌟', cor: r.cor, ult: true });
  const sk = S.save.equipado.skin && SKINS[S.save.equipado.skin];
  if (sk?.emote) out.push({ k: 't', tecla: 'T', nome: 'Provocar', icone: '😏' });
  if (S.save.equipado.veiculo === 'cavalo' && S.save.itens.veiculos.includes('cavalo')) out.push({ k: 'h', tecla: 'H', nome: j.montado ? 'Guardar' : 'Cavalo', icone: '🐎' });
  if (S.save.desbloqueios?.teleporte) out.push({ k: 'm', tecla: 'M', nome: 'Teleporte', icone: '🌀' });
  return out;
}

function montarSlots(lista) {
  el.poderes.innerHTML = '';
  slots = {};
  for (const s of lista) {
    const d = document.createElement('div');
    d.className = s.ult ? 'slot ult' : 'slot'; d.dataset.k = s.k; d.title = s.ult ? `ULT: ${s.nome}` : s.nome;
    if (s.cor) d.style.setProperty('--cor', s.cor);
    d.innerHTML = `${s.tecla ? `<kbd>${s.tecla}</kbd>` : ''}<span class="ic">${s.icone}</span><span class="nm"></span><div class="cd"></div><span class="cdt"></span>`;
    d.querySelector('.nm').textContent = s.nome;
    el.poderes.appendChild(d);
    slots[s.k] = { d, cd: d.querySelector('.cd'), txt: d.querySelector('.cdt'), resta: -1, bloq: null };
  }
}

// ---------- Atualização (todo quadro) ----------
const _p = new THREE.Vector3();
export function atualizarHud(dt) {
  const j = S.jog, sv = S.save;
  // vida, XP, nível e Berries
  const fv = Math.max(0, j.vida / j.vidaMax);
  setTxt(el.nome, sv.aparencia.nome || 'Pirata');
  setTxt(el.nivel, `Nv. ${sv.nivel}`);
  setStyle(el.vida, 'transform', `scaleX(${fv.toFixed(3)})`);
  setTxt(el.vidaTxt, `${fmt(Math.ceil(j.vida))} / ${fmt(j.vidaMax)}`);
  const precisa = JOGADOR.xpParaSubir(sv.nivel);
  const maximo = sv.nivel >= JOGADOR.nivelMax;
  setStyle(el.xp, 'transform', `scaleX(${maximo ? 1 : Math.min(1, sv.xp / precisa).toFixed(3)})`);
  setTxt(el.xpTxt, maximo ? 'Nível máximo!' : `XP ${fmt(sv.xp)} / ${fmt(precisa)}`);
  setTxt(el.berries, `฿ ${fmt(sv.berries)}`);
  el.vida.parentElement.classList.toggle('baixa', fv < 0.3);

  // estados e barra de poderes (4x por segundo basta)
  tLento -= dt;
  if (tLento <= 0) {
    tLento = 0.25;
    let html = '';
    for (const [k, v] of Object.entries(j.estados)) {
      const info = ESTADOS[k];
      if (!info || !(v.t > 0)) continue;
      const nome = k === 'buff' && v.nome ? esc(v.nome) : info[1];
      html += `<span class="estado ${info[2] ? 'bom' : 'ruim'}" title="${nome}">${info[0]} ${Math.ceil(v.t)}s</span>`;
    }
    if (j.forma) html += `<span class="estado bom">✨ ${Math.ceil(j.forma.t)}s</span>`;
    setHtml(el.estados, html);
    const lista = listaSlots();
    const ass = lista.map((s) => s.k + s.nome + s.icone).join('|');
    if (ass !== assinatura) { assinatura = ass; montarSlots(lista); }
  }
  // recargas
  const semFruta = !!j.estados.semFruta, mudo = !!j.estados.mudo;
  for (const k in slots) {
    const s = slots[k];
    const resta = S.recargas[k] || 0, max = S.recargasMax[k] || 1;
    if (Math.abs(resta - s.resta) > 0.04 || (resta === 0 && s.resta !== 0)) {
      if (resta === 0 && s.resta > 0.3) { s.d.classList.remove('pronto'); void s.d.offsetWidth; s.d.classList.add('pronto'); }
      s.resta = resta;
      s.cd.style.height = `${Math.min(100, (resta / max) * 100)}%`;
      s.txt.textContent = resta > 0.3 && max > 0.9 ? (resta < 10 ? resta.toFixed(1) : Math.ceil(resta)) : '';
    }
    const bloq = ('zxcvf'.includes(k) && semFruta) || ('zxcvfqr'.includes(k) && mudo) || (k === 'h' && !!j.barco);
    if (bloq !== s.bloq) { s.bloq = bloq; s.d.classList.toggle('bloq', bloq); }
  }
  // chefe
  const c = S.chefeHud;
  el.chefe.hidden = !c;
  if (c) {
    setTxt(el.chefeNome, `👑 ${c.nome} · Nv. ${c.nivel}`);
    setStyle(el.chefeVida, 'transform', `scaleX(${Math.max(0, c.vida / c.vidaMax).toFixed(3)})`);
    setTxt(el.chefeTxt, `${fmt(Math.max(0, c.vida))} / ${fmt(c.vidaMax)}`);
  }
  el.afundando.hidden = !(j.afundando && j.vivo);
  el.mira.classList.toggle('alvo', !!S.mira?.alvo);
  // conquistas, nível e skins novas (um aviso por vez)
  if (tPopup > 0) { tPopup -= dt; if (tPopup <= 0) el.popup.hidden = true; }
  else if (filaPopup.length) { const pp = filaPopup.shift(); el.popup.innerHTML = pp.html; el.popup.hidden = false; el.popup.style.animation = 'none'; void el.popup.offsetWidth; el.popup.style.animation = ''; tPopup = pp.dur; }
  // ULT, vídeo pausado e lag
  if (tFaixa > 0) {
    tFaixa -= dt;
    setStyle(el.faixa, 'opacity', Math.min(1, Math.max(0, tFaixa / 0.35)).toFixed(2));
    if (tFaixa <= 0) el.faixa.hidden = true;
  }
  if (pausaV) {
    pausaV.t += dt;
    setStyle(el.pausaBarra, 'transform', `scaleX(${Math.max(0, 1 - pausaV.t / pausaV.dur).toFixed(3)})`);
    if (pausaV.t >= pausaV.dur) fimPausaVideo();
  }
  if (el.lag) el.lag.hidden = !(j.vivo && (j.estados.lag || j.estados.glitch));
  // balões de fala seguem quem fala
  const w = window.innerWidth, h = window.innerHeight;
  for (let i = baloes.length - 1; i >= 0; i--) {
    const b = baloes[i];
    b.t += dt;
    if (b.t >= b.dur || !b.e.vivo || b.e.inativo) { b.el.remove(); baloes.splice(i, 1); continue; }
    const esc = b.e.grupo ? b.e.grupo.scale.y : 1;
    _p.set(b.e.x, b.e.y + (b.e.tipo === 'jogador' ? b.e.altura : b.e.altura * (esc / (b.e.escala || 1))) + 0.9, b.e.z).project(S.camera);
    if (_p.z > 1) { b.el.style.opacity = 0; continue; }
    const k = b.t / b.dur;
    b.el.style.opacity = k > 0.85 ? (1 - k) / 0.15 : 1;
    b.el.style.transform = `translate(${((_p.x + 1) / 2 * w).toFixed(1)}px, ${((1 - _p.y) / 2 * h).toFixed(1)}px) translate(-50%, -100%) scale(${Math.min(1, b.t * 8)})`;
  }
}

export function limparHud() {
  for (const b of baloes) b.el.remove();
  baloes.length = 0; filaPopup.length = 0; tPopup = 0;
  if (el) { el.popup.hidden = true; el.morte.hidden = true; el.afundando.hidden = true; el.chefe.hidden = true; if (el.faixa) el.faixa.hidden = true; if (el.lag) el.lag.hidden = true; }
  tFaixa = 0; fimPausaVideo();
  assinatura = '';
}

// só mexe no DOM quando o valor muda (o HUD é atualizado todo quadro)
function setTxt(e, v) { if (e._t !== v) { e._t = v; e.textContent = v; } }
function setHtml(e, v) { if (e._h !== v) { e._h = v; e.innerHTML = v; } }
function setStyle(e, prop, v) { const k = '_s' + prop; if (e[k] !== v) { e[k] = v; e.style[prop] = v; } }
