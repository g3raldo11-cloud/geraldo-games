// ============================================================
// Núcleo: estado compartilhado do jogo (S), eventos e progresso
// do jogador (Berries, XP, nível, conquistas, salvamento).
// Todos os módulos do jogo importam daqui.
// ============================================================
import { salvarSave } from './armazenamento.js';
import { JOGADOR } from '../config/progressao.js';
import { CONQUISTAS } from '../config/conquistas.js';
import { SKINS, PODER_CORPO } from '../config/skins.js';
import { APARENCIA_PADRAO } from '../config/personagem.js';
import { FRUTAS } from '../config/frutas.js';
import { ARMAS } from '../config/armas.js';

// Estado do jogo. jogo.js preenche os campos na criação.
export const S = {
  save: null,          // o save do jogador (mesmo objeto usado no menu)
  entidades: [],       // tudo que pode levar dano (jogador, inimigos, aliados, navios)
  t: 0,                // tempo de jogo (segundos, para quando pausa)
};

// ---------- Eventos simples ----------
const ouvintes = {};
export function ouvir(nome, f) { (ouvintes[nome] ||= []).push(f); }
export function emitir(nome, dado) { for (const f of ouvintes[nome] || []) f(dado); }

// ---------- Salvamento (agrupa várias mudanças seguidas) ----------
let tSalvar = null;
export function salvar(agora = false) {
  clearTimeout(tSalvar);
  if (agora) salvarSave(S.save);
  else tSalvar = setTimeout(() => salvarSave(S.save), 400);
}

// ---------- Consultas ----------
export const fruta = () => FRUTAS.find((f) => f.id === S.save.fruta) || null;
export const arma = () => ARMAS.find((a) => a.id === S.save.equipado.arma) || null;
export const multDano = () => JOGADOR.multDano(S.save.nivel);
export const temConquista = (id) => S.save.conquistas.includes(id);

// Aparência usada no jogo: a skin equipada (se houver) ou a customização,
// mais os acessórios equipados.
export function aparenciaEfetiva(save = S.save) {
  const sk = save.equipado.skin && SKINS[save.equipado.skin];
  const ap = sk ? { ...APARENCIA_PADRAO, ...sk.aparencia, nome: save.aparencia.nome } : { ...save.aparencia };
  if (save.equipado.ombro) ap.ombro = save.equipado.ombro;
  if (save.equipado.costas) { ap.costas = save.equipado.costas; delete ap.capa; } // a mochila no lugar da capa
  return ap;
}

// Poder da tecla Q: da skin equipada ou do corpo (meio gordo → Barrigada)
export function poderQ() {
  const sk = S.save.equipado.skin && SKINS[S.save.equipado.skin];
  if (sk) return (sk.poderBuff && S.jog?.estados?.buff && S.jog.estados.buff.fonte !== 'fruta' ? sk.poderBuff : sk.poder) || null; // no Modo Bennet o Q vira o gancho (buff de fruta não conta)
  return PODER_CORPO[S.save.aparencia.corpo] || null;
}
// ULT da tecla R (só as skins da turma têm)
export function poderR() {
  const sk = S.save.equipado.skin && SKINS[S.save.equipado.skin];
  return sk?.ult || null;
}

// ---------- Berries ----------
export function ganharBerries(n) {
  S.save.berries = Math.max(0, Math.round(S.save.berries + n));
  if (S.save.berries >= 100000) conquistar('rico');
  emitir('berries', S.save.berries); salvar();
}
export function gastarBerries(n) {
  if (S.save.berries < n) return false;
  S.save.berries -= n; emitir('berries', S.save.berries); salvar(true);
  return true;
}

// ---------- XP e nível ----------
export function ganharXP(n) {
  const sv = S.save;
  if (sv.nivel >= JOGADOR.nivelMax) return;
  sv.xp += Math.round(n);
  let subiu = false;
  while (sv.nivel < JOGADOR.nivelMax && sv.xp >= JOGADOR.xpParaSubir(sv.nivel)) {
    sv.xp -= JOGADOR.xpParaSubir(sv.nivel); sv.nivel++; subiu = true;
  }
  if (subiu) {
    if (sv.nivel >= 10) conquistar('nivel10');
    if (sv.nivel >= 25) conquistar('nivel25');
    if (sv.nivel >= 50) conquistar('nivel50');
    emitir('nivel', sv.nivel);
  }
  emitir('xp', sv.xp); salvar();
}

// ---------- Conquistas ----------
export function conquistar(id) {
  if (!S.save || S.save.conquistas.includes(id)) return false;
  const c = CONQUISTAS.find((k) => k.id === id);
  if (!c) return false;
  S.save.conquistas.push(id); salvar(true);
  emitir('conquista', c);
  return true;
}
