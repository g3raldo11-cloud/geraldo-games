// ============================================================
// Painéis que abrem por cima do jogo (o jogo fica pausado):
// Codebreaker, Loja de Frutas, Loja de Armas, Inventário (I),
// Conquistas (K) e Mapa (M, com teleporte depois do código).
// ============================================================
import { S, emitir, salvar, gastarBerries, ganharBerries, conquistar, fruta as frutaAtual } from '../nucleo.js';
import { ilhas, MUNDO } from '../mundo/terreno.js';
import { FRUTAS, RARIDADES } from '../../config/frutas.js';
import { ARMAS } from '../../config/armas.js';
import { SKINS, ACESSORIOS, VEICULOS, PODER_CORPO } from '../../config/skins.js';
import { CONQUISTAS } from '../../config/conquistas.js';
import { CODIGOS, normalizarCodigo } from '../../config/codigos.js';
import { CORPOS } from '../../config/personagem.js';
import { sha256 } from '../hash.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => Math.round(n).toLocaleString('pt-BR');
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const TITULOS = {
  codebreaker: '🔐 Codebreaker',
  frutas: '🍇 Loja de Frutas',
  armas: '⚒️ Loja de Armas',
  inventario: '🎒 Inventário',
  conquistas: '🏆 Conquistas',
  mapa: '🗺️ Mapa',
};
const ABAS_INV = [['skins', 'Skins'], ['acessorios', 'Acessórios'], ['armas', 'Armas'], ['veiculo', 'Veículo'], ['fruta', 'Fruta']];

let abaInv = 'skins';
let confirmarFruta = null;  // id da fruta esperando confirmação de troca
let msgLoja = '';
let iniciado = false;

function iniciar() {
  iniciado = true;
  $('pj-fechar').onclick = () => fecharPainel();
  $('painel-jogo').addEventListener('pointerdown', (e) => { if (e.target.id === 'painel-jogo') fecharPainel(); });
  $('pj-corpo').addEventListener('click', aoClicar);
  $('pj-corpo').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'cb-campo') resgatar(); });
}

export function abrirPainel(tipo) {
  if (!S.rodando || S.pausado || !S.jog?.vivo) return;
  if (!iniciado) iniciar();
  S.painel = tipo;
  confirmarFruta = null; msgLoja = '';
  S.teclas.clear(); S.atacando = false; S.joy = null;
  if (document.pointerLockElement) document.exitPointerLock();
  $('painel-jogo').hidden = false;
  desenhar();
  if (tipo === 'codebreaker' && !S.toque) setTimeout(() => $('cb-campo')?.focus(), 40);
}

export function fecharPainel(travar = true) {
  if (!S.painel) return;
  S.painel = null;
  $('painel-jogo').hidden = true;
  S.ultimo = performance.now();
  if (travar && !S.toque && S.rodando && !S.pausado) {
    try { S.canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* sem trava do mouse */ }
  }
}

function desenhar() {
  $('pj-titulo').textContent = TITULOS[S.painel] || '';
  const corpo = $('pj-corpo');
  const rolagem = corpo.scrollTop;
  corpo.innerHTML = ({ codebreaker: htmlCodebreaker, frutas: htmlFrutas, armas: htmlArmas, inventario: htmlInventario, conquistas: htmlConquistas, mapa: htmlMapa }[S.painel] || (() => ''))();
  corpo.scrollTop = rolagem;
  if (S.painel === 'mapa') desenharMapaGrande();
}

// ---------- Codebreaker ----------
function htmlCodebreaker() {
  return `
    <p class="pj-sub">Tem um código? Digite aqui e ganhe skins, acessórios e outros prêmios.</p>
    <div class="cb-linha">
      <input id="cb-campo" type="text" maxlength="40" placeholder="Digite o código" autocomplete="off" spellcheck="false" aria-label="Código">
      <button class="btn pequeno destaque" id="cb-resgatar" data-acao-p="resgatar">RESGATAR</button>
    </div>
    <p id="cb-msg" class="cb-msg" hidden></p>
    <p id="cb-dica" class="pj-nota" hidden></p>
    <p class="pj-nota">Códigos resgatados: <b id="cb-total">${S.save.codigos.length}</b> · Os prêmios ficam no Inventário (tecla I).</p>`;
}

function mensagemCb(txt, tipo, dica = '') {
  if (S.painel !== 'codebreaker') return;
  const m = $('cb-msg');
  m.textContent = txt; m.className = 'cb-msg ' + tipo; m.hidden = false;
  const d = $('cb-dica');
  d.textContent = dica; d.hidden = !dica;
}

let resgatando = false;
async function resgatar() {
  if (resgatando) return;
  const campo = $('cb-campo');
  if (!campo) return;
  const norm = normalizarCodigo(campo.value);
  if (!norm) { mensagemCb('Digite um código.', 'aviso'); return; }
  resgatando = true;
  let hash;
  try { hash = await sha256(norm); } finally { resgatando = false; }
  const c = CODIGOS.find((x) => x.hash === hash);
  if (!c) { mensagemCb('Código inválido', 'erro'); return; }
  const jaUsou = S.save.codigos.includes(hash);
  if (jaUsou && !c.repetivel) { mensagemCb('Você já resgatou esse código', 'aviso'); return; }
  if (!jaUsou) S.save.codigos.push(hash);
  const { nome, dica } = darPremio(c.premio);
  salvar(true);
  if (c.conquista) conquistar(c.conquista);
  emitir('premio', c.premio);
  if (S.painel === 'codebreaker') { campo.value = ''; $('cb-total').textContent = S.save.codigos.length; }
  mensagemCb(`Código resgatado! Você ganhou: ${nome}`, 'ok', dica);
}

function darPremio(p) {
  const it = S.save.itens;
  const add = (lista, id) => { if (!lista.includes(id)) lista.push(id); };
  switch (p.tipo) {
    case 'skin': add(it.skins, p.id); return { nome: `Skin ${SKINS[p.id]?.nome || p.id}`, dica: 'Equipe no Inventário (tecla I).' };
    case 'acessorio': add(it.acessorios, p.id); return { nome: ACESSORIOS[p.id]?.nome || p.id, dica: 'Equipe no Inventário (tecla I).' };
    case 'veiculo': add(it.veiculos, p.id); return { nome: VEICULOS[p.id]?.nome || p.id, dica: 'Equipe no Inventário (tecla I) e aperte H para chamar.' };
    case 'corpo': {
      add(S.save.desbloqueios.corpos, p.id);
      const nome = CORPOS.find((c) => c.id === p.id)?.nome || p.id;
      const poder = PODER_CORPO[p.id];
      return { nome: `Corpo ${nome.toLowerCase()}`, dica: `Escolha esse corpo na customização (menu inicial)${poder ? ` para usar a ${poder.nome} na tecla Q` : ''}.` };
    }
    case 'berries': ganharBerries(p.valor); return { nome: `฿ ${fmt(p.valor)}`, dica: 'Esse código dá para usar de novo quando quiser.' };
    case 'teleporte': S.save.desbloqueios.teleporte = true; return { nome: 'Teleporte', dica: 'Aperte M para abrir o mapa e clique onde quiser ir.' };
  }
  return { nome: '???', dica: '' };
}

// ---------- Mapa (tecla M) e teleporte ----------
const CORES_ILHA = { cidade: '#f0dca0', perdizes: '#6fae58', corinthians: '#9a9a9a', cabare: '#8a3fb0', magma: '#d0501a', virtual: '#1aa8d8', viltrumita: '#9a8fa8', dokidoki: '#ff8fbd', princesas: '#8fd68a' };
const LADO_MAPA = MUNDO.raio * 2.1; // metros que o mapa mostra de um lado ao outro
const temTeleporte = () => !!S.save.desbloqueios.teleporte;

function htmlMapa() {
  const tp = temTeleporte();
  let h = `<p class="pj-sub">${tp
    ? '🌀 <b>Teleporte liberado!</b> Clique em qualquer lugar do mapa, ou numa ilha da lista, para ir até lá.'
    : 'O mundo inteiro: a Cidade Portuária e as 8 ilhas. Dizem que um código secreto do Codebreaker deixa você se teleportar clicando no mapa...'}</p>`;
  h += `<div class="tp-wrap"><canvas id="tp-mapa" width="640" height="640"${tp ? ' class="tp-ativo"' : ''}></canvas></div>`;
  if (tp) h += `<div class="tp-lista">${ilhas.map((il) => `<button class="btn pequeno" data-tp="${il.id}">${il.id === 'cidade' ? '⚓' : '🏝️'} ${esc(il.nome)}${il.nivel ? ` · Nv. ${il.nivel}` : ''}</button>`).join('')}</div>`;
  return h;
}

function desenharMapaGrande() {
  const cv = $('tp-mapa');
  if (!cv) return;
  const x = cv.getContext('2d'), T = cv.width, E = T / LADO_MAPA, P = (v) => T / 2 + v * E;
  const mar = x.createRadialGradient(T / 2, T / 2, T * 0.05, T / 2, T / 2, T * 0.7);
  mar.addColorStop(0, '#2b8acb'); mar.addColorStop(1, '#123f66');
  x.fillStyle = mar; x.fillRect(0, 0, T, T);
  x.strokeStyle = 'rgba(255,255,255,.28)'; x.lineWidth = 1.5; x.setLineDash([8, 8]);
  x.beginPath(); x.arc(T / 2, T / 2, MUNDO.raio * E, 0, Math.PI * 2); x.stroke(); x.setLineDash([]);
  for (const il of ilhas) {
    x.fillStyle = 'rgba(255,255,255,.18)'; x.beginPath(); x.arc(P(il.x), P(il.z), il.raio * E * 1.12, 0, Math.PI * 2); x.fill(); // espuma
    x.fillStyle = '#e6d199'; x.beginPath(); x.arc(P(il.x), P(il.z), il.raio * E * 0.98, 0, Math.PI * 2); x.fill();   // praia
    x.fillStyle = CORES_ILHA[il.tema] || '#c8b070'; x.beginPath(); x.arc(P(il.x), P(il.z), il.raio * E * 0.82, 0, Math.PI * 2); x.fill();
  }
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  for (const il of ilhas) {
    const nome = il.id === 'cidade' ? `⚓ ${il.nome}` : il.nome;
    x.font = 'bold 14px sans-serif'; x.lineWidth = 4; x.strokeStyle = 'rgba(0,0,0,.7)'; x.fillStyle = '#fff';
    x.strokeText(nome, P(il.x), P(il.z) - 7); x.fillText(nome, P(il.x), P(il.z) - 7);
    if (il.nivel) { x.font = 'bold 11px sans-serif'; x.fillStyle = '#ffe14d'; x.strokeText(`Nv. ${il.nivel}`, P(il.x), P(il.z) + 9); x.fillText(`Nv. ${il.nivel}`, P(il.x), P(il.z) + 9); }
  }
  // você (a seta aponta para onde a câmera olha)
  const j = S.jog, ang = Math.atan2(Math.cos(S.yaw), Math.sin(S.yaw));
  x.save(); x.translate(P(j.x), P(j.z)); x.rotate(ang);
  x.fillStyle = '#ffe14d'; x.strokeStyle = '#000'; x.lineWidth = 2;
  x.beginPath(); x.moveTo(12, 0); x.lineTo(-8, -8); x.lineTo(-4, 0); x.lineTo(-8, 8); x.closePath(); x.fill(); x.stroke();
  x.restore();
}

// teleporta e fecha o mapa (idIlha: chega no porto da ilha)
function irPara(x, z, idIlha) {
  if (!temTeleporte()) return;
  if (S.teleportar?.(x, z, idIlha)) fecharPainel();
}

// ---------- Loja de frutas ----------
function htmlFrutas() {
  const atual = frutaAtual(), sv = S.save;
  let h = `<div class="pj-topo"><span>Seus Berries: <b>฿ ${fmt(sv.berries)}</b></span><span>Sua fruta: <b>${atual ? esc(atual.nome) : 'nenhuma'}</b></span></div>
    <p class="pj-aviso">⚠️ Só dá para ter <b>1 fruta</b> por vez, e quem come fruta <b>não sabe mais nadar</b>. Cada fruta tem <b>5 poderes</b>, nas teclas <kbd>Z</kbd> <kbd>X</kbd> <kbd>C</kbd> <kbd>V</kbd> <kbd>F</kbd>.</p>`;
  if (msgLoja) h += `<p class="pj-msg">${esc(msgLoja)}</p>`;
  for (const [rar, info] of Object.entries(RARIDADES)) {
    const lista = FRUTAS.filter((f) => f.raridade === rar);
    if (!lista.length) continue;
    h += `<h3 class="raridade" style="color:${info.cor}">${info.nome}s</h3><div class="grade">`;
    for (const f of lista) {
      let acao;
      if (atual?.id === f.id) acao = '<span class="tag-ok">✔ Sua fruta</span>';
      else if (confirmarFruta === f.id) acao = `<p class="confirma">Trocar <b>${esc(atual.nome)}</b> por esta? Você perde a fruta atual.</p>
          <button class="btn pequeno destaque" data-fruta="${f.id}" data-confirmado="1">Sim, trocar</button>
          <button class="btn pequeno" data-cancelar="1">Cancelar</button>`;
      else if (sv.berries >= f.preco) acao = `<button class="btn pequeno destaque" data-fruta="${f.id}">Comprar e comer · ฿ ${fmt(f.preco)}</button>`;
      else acao = `<button class="btn pequeno" disabled>฿ ${fmt(f.preco)} · faltam ฿ ${fmt(f.preco - sv.berries)}</button>`;
      h += `<div class="carta" style="--cor:${f.cor}">
        <div class="carta-topo"><span class="bola"></span><div><b>${esc(f.nome)}</b><small>${esc(f.apelido)} · <span style="color:${info.cor};font-weight:800">${info.nome}</span></small></div></div>
        <p>${esc(f.desc)}</p>
        <ul>${f.poderes.map((p, i) => `<li><kbd>${'ZXCVF'[i]}</kbd> ${esc(p.nome)} <small>(${p.recarga}s)</small></li>`).join('')}</ul>
        <div class="carta-acao">${acao}</div>
      </div>`;
    }
    h += '</div>';
  }
  return h;
}

function comprarFruta(id, confirmado) {
  const f = FRUTAS.find((x) => x.id === id), atual = frutaAtual();
  if (!f || atual?.id === id || S.save.berries < f.preco) return;
  if (atual && !confirmado) { confirmarFruta = id; desenhar(); return; }
  if (!gastarBerries(f.preco)) return;
  S.save.fruta = id;
  salvar(true);
  confirmarFruta = null;
  msgLoja = `Você comeu a ${f.nome}! Use Z, X e C. Cuidado: agora você não sabe nadar.`;
  conquistar('fruta');
  if (f.raridade === 'mitica') conquistar('mitica');
  emitir('fruta', f);
  desenhar();
}

// ---------- Loja de armas ----------
function htmlArmas() {
  const sv = S.save;
  let h = `<div class="pj-topo"><span>Seus Berries: <b>฿ ${fmt(sv.berries)}</b></span><span>Equipada: <b>${esc(ARMAS.find((a) => a.id === sv.equipado.arma)?.nome || 'Punhos')}</b></span></div>
    <p class="pj-aviso">Ataque com o <b>clique</b> do mouse. Espadas acertam quem está na sua frente; armas de fogo acertam de longe, onde a mira aponta.</p>`;
  if (msgLoja) h += `<p class="pj-msg">${esc(msgLoja)}</p>`;
  h += '<div class="grade">';
  for (const a of ARMAS) {
    const tem = sv.itens.armas.includes(a.id), eq = sv.equipado.arma === a.id;
    let acao;
    if (eq) acao = `<span class="tag-ok">✔ Equipada</span><button class="btn pequeno" data-equipar="arma" data-id="">Guardar</button>`;
    else if (tem) acao = `<button class="btn pequeno destaque" data-equipar="arma" data-id="${a.id}">Equipar</button>`;
    else if (sv.berries >= a.preco) acao = `<button class="btn pequeno destaque" data-arma="${a.id}">Comprar · ฿ ${fmt(a.preco)}</button>`;
    else acao = `<button class="btn pequeno" disabled>฿ ${fmt(a.preco)} · faltam ฿ ${fmt(a.preco - sv.berries)}</button>`;
    h += `<div class="carta" style="--cor:${a.tipo === 'arma' ? '#5d6d7e' : '#b8782f'}">
      <div class="carta-topo"><span class="icone-grande">${a.icone}</span><div><b>${esc(a.nome)}</b><small>${a.tipo === 'arma' ? 'Arma de fogo' : 'Espada'}</small></div></div>
      <p>${esc(a.desc)}</p>
      <ul><li>💥 Dano ${a.dano}</li><li>⏱️ 1 ataque a cada ${String(a.cadencia).replace('.', ',')} s</li><li>📏 Alcance ${String(a.alcance).replace('.', ',')} m</li></ul>
      <div class="carta-acao">${acao}</div>
    </div>`;
  }
  return h + '</div>';
}

function comprarArma(id) {
  const a = ARMAS.find((x) => x.id === id), sv = S.save;
  if (!a || sv.itens.armas.includes(id)) return;
  if (!gastarBerries(a.preco)) return;
  sv.itens.armas.push(id);
  msgLoja = `Você comprou: ${a.nome}! Clique para atacar.`;
  conquistar('arma');
  if (ARMAS.every((x) => sv.itens.armas.includes(x.id))) conquistar('arsenal');
  equipar('arma', id);
}

// ---------- Inventário ----------
function htmlInventario() {
  let h = `<div class="abas inv-abas">${ABAS_INV.map(([id, nome]) => `<button class="aba${id === abaInv ? ' ativa' : ''}" data-aba="${id}">${nome}</button>`).join('')}</div><div class="inv-corpo">`;
  const sv = S.save, eq = sv.equipado;
  const item = (icone, nome, info, ativo, botao) => `<div class="item${ativo ? ' equipado' : ''}"><div class="item-icone">${icone}</div><div class="item-info"><b>${nome}</b>${info}</div><div class="item-acao">${botao}</div></div>`;
  const botao = (slot, id, ativo, txtSim = 'Equipar', txtNao = 'Tirar') => ativo
    ? `<span class="tag-ok">✔ Em uso</span>${id !== '' ? `<button class="btn pequeno" data-equipar="${slot}" data-id="">${txtNao}</button>` : ''}`
    : `<button class="btn pequeno destaque" data-equipar="${slot}" data-id="${id}">${txtSim}</button>`;
  if (abaInv === 'skins') {
    h += '<div class="lista-itens">';
    h += item('🧑', 'Visual próprio', '<small>O pirata que você criou na customização.</small>', !eq.skin, botao('skin', '', !eq.skin, 'Usar'));
    for (const id of sv.itens.skins) {
      const s = SKINS[id];
      if (!s) continue;
      const poderes = [
        s.poder ? `⭐ ${s.ult ? 'Especial' : 'Poder'} (Q): <b>${esc(s.poder.nome)}</b>` : '',
        s.ult ? `🌟 ULT (R): <b>${esc(s.ult.nome)}</b>` : '',
        s.puloDuplo ? '🦸 Pulo duplo' : '',
        s.emote ? '😏 Provocar (T)' : '',
      ].filter(Boolean).join(' · ');
      const info = `<small>${esc(s.desc)}</small><small>${poderes || 'Sem poder'}</small>`;
      h += item(s.chefe ? '👑' : '🎭', esc(s.nome), info, eq.skin === id, botao('skin', id, eq.skin === id)); // 👑 = veio de um chefe
    }
    h += '</div>';
    if (!sv.itens.skins.length) h += '<p class="vazio">Você ainda não tem skins. Derrote o <b>chefe de cada ilha</b> para ganhar a skin dele (com especial no Q e ULT no R), ou resgate códigos no <b>Codebreaker</b> da Cidade Portuária!</p>';
    else {
      const faltam = Object.entries(SKINS).filter(([id, k]) => k.chefe && !sv.itens.skins.includes(id)).length;
      if (faltam) h += `<p class="vazio">Faltam ${faltam} skins da turma: derrote os chefes das outras ilhas para ganhar!</p>`;
    }
  } else if (abaInv === 'acessorios') {
    if (!sv.itens.acessorios.length) h += '<p class="vazio">Nenhum acessório ainda. Alguns códigos do <b>Codebreaker</b> dão acessórios!</p>';
    else {
      h += '<div class="lista-itens">';
      for (const id of sv.itens.acessorios) {
        const a = ACESSORIOS[id];
        if (!a) continue;
        const ativo = eq[a.slot] === id;
        h += item(id === 'pato' ? '🦆' : '🎒', esc(a.nome), `<small>${esc(a.desc)}</small><small>Fica ${a.slot === 'ombro' ? 'no ombro' : 'nas costas'}${a.slot === 'costas' ? ' (no lugar da capa)' : ''}.</small>`, ativo, botao(a.slot, id, ativo));
      }
      h += '</div>';
    }
  } else if (abaInv === 'armas') {
    h += '<div class="lista-itens">';
    h += item('👊', 'Punhos', `<small>Socos rápidos (dano ${9}).</small>`, !eq.arma, botao('arma', '', !eq.arma, 'Usar'));
    for (const id of sv.itens.armas) {
      const a = ARMAS.find((x) => x.id === id);
      if (a) h += item(a.icone, esc(a.nome), `<small>Dano ${a.dano} · alcance ${String(a.alcance).replace('.', ',')} m</small>`, eq.arma === id, botao('arma', id, eq.arma === id, 'Equipar', 'Guardar'));
    }
    h += '</div>';
    if (!sv.itens.armas.length) h += '<p class="vazio">Compre armas com o <b>Ferreiro</b> da Cidade Portuária.</p>';
  } else if (abaInv === 'veiculo') {
    if (!sv.itens.veiculos.length) h += '<p class="vazio">Nenhum veículo ainda. Quem sabe um código no <b>Codebreaker</b>...</p>';
    else {
      h += '<div class="lista-itens">';
      for (const id of sv.itens.veiculos) {
        const v = VEICULOS[id];
        if (v) h += item('🐎', esc(v.nome), `<small>${esc(v.desc)}</small>`, eq.veiculo === id, botao('veiculo', id, eq.veiculo === id, 'Equipar', 'Guardar'));
      }
      h += '</div>';
    }
  } else { // fruta
    const f = frutaAtual();
    if (!f) h += '<p class="vazio">Você ainda não comeu nenhuma fruta. Compre uma com o <b>Vendedor de Frutas</b> da Cidade Portuária.</p>';
    else {
      const r = RARIDADES[f.raridade];
      h += `<div class="carta fruta-inv" style="--cor:${f.cor}">
        <div class="carta-topo"><span class="bola"></span><div><b>${esc(f.nome)}</b><small>${esc(f.apelido)} · <span style="color:${r.cor};font-weight:800">${r.nome}</span></small></div></div>
        <p>${esc(f.desc)}</p>
        <ul>${f.poderes.map((p, i) => `<li><kbd>${'ZXCVF'[i]}</kbd> <b>${esc(p.nome)}</b> <small>(recarga ${p.recarga}s)</small></li>`).join('')}</ul>
        ${f.passivo?.imuneEspada ? '<p>🛡️ Passivo: imune a dano de espada.</p>' : ''}
        <p class="pj-nota">🫧 Lembre-se: quem come fruta afunda no mar.</p>
      </div>`;
    }
  }
  return h + '</div>';
}

function equipar(slot, id) {
  S.save.equipado[slot] = id || null;
  salvar(true);
  emitir('equipou', slot);
  desenhar();
}

// ---------- Conquistas ----------
function htmlConquistas() {
  const tem = S.save.conquistas;
  const total = CONQUISTAS.length, n = CONQUISTAS.filter((c) => tem.includes(c.id)).length;
  let h = `<div class="pj-topo"><span>🏆 <b>${n}</b> de <b>${total}</b> conquistas</span><span class="barra-conq"><span style="width:${(n / total) * 100}%"></span></span></div><div class="grade-conq">`;
  for (const c of CONQUISTAS) {
    const ok = tem.includes(c.id);
    const nome = ok || !c.secreta ? esc(c.nome) : 'Conquista secreta';
    const desc = ok || !c.secreta ? esc(c.desc) : 'Resgate códigos no Codebreaker para descobrir.';
    h += `<div class="conq${ok ? '' : ' bloq'}"><span class="ic">${ok || !c.secreta ? c.icone : '❔'}</span><div><b>${nome}</b><small>${desc}</small></div></div>`;
  }
  return h + '</div>';
}

// ---------- Cliques dentro dos painéis ----------
function aoClicar(e) {
  // clique no mapa: vai para aquele ponto
  if (e.target.id === 'tp-mapa' && S.painel === 'mapa') {
    const r = e.target.getBoundingClientRect();
    irPara(((e.clientX - r.left) / r.width - 0.5) * LADO_MAPA, ((e.clientY - r.top) / r.height - 0.5) * LADO_MAPA);
    return;
  }
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  const d = b.dataset;
  if (d.acaoP === 'resgatar') resgatar();
  else if (d.fruta) comprarFruta(d.fruta, !!d.confirmado);
  else if (d.cancelar) { confirmarFruta = null; desenhar(); }
  else if (d.arma) comprarArma(d.arma);
  else if (d.equipar) equipar(d.equipar, d.id);
  else if (d.aba) { abaInv = d.aba; desenhar(); }
  else if (d.tp) { const il = ilhas.find((i) => i.id === d.tp); if (il) irPara(il.x, il.z, il.id); }
}
