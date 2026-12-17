// ============================================================
// O jogo em si: jogador, câmera, controles, combate, poderes,
// barcos, cavalo, transformações, HUD, painéis e minimapa.
// ============================================================
import * as THREE from 'three';
import { construirPersonagem, descartar, modeloPronto, modeloCarregado } from './personagem.js';
import { criarMundo } from './mundo/mundo.js';
import { alturaChao, resolverColisao, pisoEm, dentroDeObstaculo, zonaSegura, ilhaEm, ilhas, MUNDO, dadosDoca } from './mundo/terreno.js';
import { waveY } from './mundo/mar.js';
import { S, ouvir, salvar, fruta, arma, multDano, aparenciaEfetiva, poderQ, poderR, conquistar } from './nucleo.js';
import { JOGADOR } from '../config/progressao.js';
import { SKINS } from '../config/skins.js';
import { registrar, travado, podeMover, podeAtacar, fatorVel, atualizarEstados, atualizarVisualEstados, limparAuras, atingivel, encerrarEstados } from './combate/combate.js';
import { usarPoder, atualizarPoderes, limparPoderes, atualizarInvestida, aoAterrissar, acao } from './combate/poderes.js';
import { iniciarEfeitos, atualizarEfeitos, limparEfeitos, offsetTremor, fx } from './combate/efeitos.js';
import { equiparModelo, orientarArmas, atacar } from './combate/armas.js';
import { animar, giroAcao } from './animacao.js';
import { carregarTurma, turmaPronta, temTurma, construirTurma } from './turma.js';
import { atualizarInimigos, invocarAliados, limparInimigos, chefesVivos, listaNavios } from './inimigos.js';
import { transformar, acabarForma, atualizarForma } from './transformacoes.js';
import { alternarCavalo, desmontar, posicionarCavalo } from './cavalo.js';
import { iniciarHud, atualizarHud, toast, falar, telaMorte, limparHud, faixa, pausaVideo } from './ui/hud.js';
import { abrirPainel, fecharPainel } from './ui/paineis.js';
import { iniciarToque } from './toque.js';
import { iniciarQualidade, atualizarQualidade } from './qualidade.js';
import { iniciarPos, ajustarPos, ligarPos, desenharCena } from './pos.js';

const $ = (id) => document.getElementById(id);
const PI = Math.PI;
const V3 = THREE.Vector3;
const TEMPO_RENASCER = 3;
// canhão do barco (clique enquanto pilota)
// (teleguiado + mira com antecipação ajudam a acertar navios em movimento)
const CANHAO = { nome: 'Canhão', tipo: 'projetil', forma: 'bola', cor: '#3a3a3a', tam: 0.75, vel: 60, dano: 40, alcance: 95, explode: 3.2, teleguiado: 2.5, anim: 'lancar' };
const FALAS_PROVOCAR = ['Vem, vem!', 'É só isso?', 'GOAT!', '44!', 'Tá com medo?'];
// poderes da fruta: Z X C V F · câmera: P · voando, Ctrl ou G desce
const TECLAS = { KeyZ: 'z', KeyX: 'x', KeyC: 'c', KeyV: 'v', KeyF: 'f', KeyQ: 'q', KeyR: 'r', KeyT: 't', KeyH: 'h', KeyE: 'e', KeyP: 'p', KeyI: 'i', KeyK: 'k', KeyM: 'm' };

let criado = false;

// ---------- Criação (só na primeira vez) ----------
function criar() {
  criado = true;
  const canvas = $('jogo');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.5;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 6000);
  Object.assign(S, {
    canvas, renderer, cena, camera,
    teclas: new Set(), yaw: 0, pitch: -0.12, terceira: true,
    char: null, pausado: true, rodando: false, travado: false, painel: null, semTrava: false,
    ultimo: 0, tHud: 0, tMapa: 0, alvo: null, mapaBase: null,
    mira: { pos: new V3(), dir: new V3(0, 0, 1), alvo: null },
    recargas: {}, recargasMax: {}, atacando: false, joy: null, toque: false,
    stJog: { modo: 'chao', vel: 0, fase: 0 },
  });
  S.mundo = criarMundo(cena, camera, (t) => toast(t), renderer);
  S.mundo.ctx.abrirLoja = (tipo) => abrirPainel(tipo);
  // ganchos usados pelos poderes, inimigos, cavalo e transformações
  S.invocar = invocarAliados;
  S.transformar = transformar;
  S.desmontar = desmontar;
  S.falar = (e, txt) => falar(e, txt);
  S.toast = toast;
  S.faixa = faixa;           // nome da ULT grande na tela
  S.pausaVideo = pausaVideo; // "Pausar o Vídeo" do Rip Duck
  S.teleportar = teleportar; // mapa da tecla M (depois do código do teleporte)
  carregarTurma().catch(() => {}); // modelos da turma (chefes e skins) já começam a baixar
  iniciarEfeitos(cena, camera);

  // o jogador também é uma entidade de combate
  S.jog = registrar({
    tipo: 'jogador', time: 'jogador', nome: '', x: 0, y: 0, z: 0, vy: 0, rot: 0, vel: 0, fase: 0,
    noChao: true, nadando: false, afundando: false, barco: null, montado: false, cavalo: null, forma: null,
    raio: 0.45, altura: 1.8, vida: 100, vidaMax: 100, defesa: 0, tomPele: '#f1c27d', imuneEspada: false,
    mult: () => multDano(),
  });
  S.jog.aoMorrer = () => morrer();

  const toqueAtivo = iniciarToque({ olhar, pausar: () => pausar(true), abrir, camera: trocarCamera, interagir });
  iniciarHud(usarTecla);
  iniciarPos(renderer, cena, camera); // brilho (bloom) — o mundo já tem névoa
  iniciarQualidade(renderer, cena, toqueAtivo, (n) => { ligarPos(n.pos); ajustarPos(); });

  const ajustar = () => {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    ajustarPos();
  };
  window.addEventListener('resize', ajustar); ajustar();

  // teclado
  window.addEventListener('keydown', aoTeclar);
  window.addEventListener('keyup', (e) => S.teclas.delete(e.code));
  window.addEventListener('blur', () => { S.teclas.clear(); S.atacando = false; });

  // mouse: trava o cursor ao clicar; Esc solta e pausa
  canvas.addEventListener('click', () => { if (S.rodando && !S.pausado && !S.painel && !S.travado && !S.toque) travarMouse(); });
  document.addEventListener('pointerlockchange', () => {
    S.travado = document.pointerLockElement === canvas;
    if (!S.travado) S.atacando = false;
    if (!S.travado && S.rodando && !S.pausado && !S.painel && !S.toque) pausar(true);
  });
  document.addEventListener('pointerlockerror', () => { S.semTrava = true; });
  document.addEventListener('mousemove', (e) => { if (S.rodando && !S.pausado && !S.painel && S.travado) olhar(e.movementX, e.movementY); });
  // segurar o clique ataca; sem trava do mouse, arrastar também olha
  let arr = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (S.toque) return;
    arr = e.pointerId;
    if (e.button === 0 && S.rodando && !S.pausado && !S.painel && (S.travado || S.semTrava)) { S.atacando = true; atacarClique(); }
  });
  window.addEventListener('pointerup', (e) => { arr = null; if (e.button === 0 && !S.toque) S.atacando = false; });
  canvas.addEventListener('pointermove', (e) => { if (arr === e.pointerId && !S.travado && !S.pausado && !S.painel && !S.toque) olhar(e.movementX, e.movementY); });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  $('pausa-continuar').onclick = () => pausar(false);
  $('pausa-menu').onclick = () => sair();

  // mudanças vindas dos painéis e do progresso
  ouvir('equipou', (slot) => {
    if (slot === 'arma') equiparModelo(S.char, arma());
    else if (slot === 'veiculo') { if (S.save.equipado.veiculo !== 'cavalo') desmontar(); }
    else reconstruirPersonagem();
  });
  ouvir('fruta', () => { if (S.jog.forma) acabarForma(true); aplicarFruta(); for (const k of 'zxcvf') S.recargas[k] = 0; });
  ouvir('nivel', (n) => {
    const j = S.jog;
    j.vidaMax = JOGADOR.vidaMax(n); j.vida = j.vidaMax;
    fx.esfera(new V3(j.x, j.y + 1, j.z), 0.5, 3, '#ffd24a', 0.6, 0.7);
    fx.estrelas(new V3(j.x, j.y + 2, j.z), '#ffe14d', 14);
  });
  desenharMapaBase();
}

function olhar(dx, dy) {
  // alguns navegadores mandam um "pulo" enorme no movimento logo após travar
  // o mouse; ignorar evita a câmera girar sozinha
  if (Math.abs(dx) > 250 || Math.abs(dy) > 250) return;
  S.yaw -= dx * 0.0025;
  S.pitch = Math.max(-1.25, Math.min(1.2, S.pitch - dy * 0.0025));
}
function travarMouse() {
  try { S.canvas.requestPointerLock?.()?.catch?.(() => { S.semTrava = true; }); } catch { S.semTrava = true; }
}
function trocarCamera() {
  S.terceira = !S.terceira;
  toast(S.terceira ? 'Câmera: terceira pessoa' : 'Câmera: primeira pessoa');
}
function abrir(tipo) { if (S.jog.vivo) abrirPainel(tipo); }

// ---------- Teclado ----------
function aoTeclar(e) {
  if (!S.rodando) return;
  const campo = e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName);
  if (S.painel) {
    const mesmo = (e.code === 'KeyI' && S.painel === 'inventario') || (e.code === 'KeyK' && S.painel === 'conquistas') || (e.code === 'KeyM' && S.painel === 'mapa');
    if (e.code === 'Escape' || (!campo && mesmo)) { e.preventDefault(); fecharPainel(); }
    return;
  }
  if (campo) return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  S.teclas.add(e.code);
  if (S.pausado) return;
  if (e.code === 'Escape') { pausar(true); return; }
  if (e.code === 'Space') puloDuplo();
  const k = TECLAS[e.code];
  if (k) usarTecla(k, true);
}

// Omni Mark: um segundo pulo no ar (voo de viltrumita)
function puloDuplo() {
  const j = S.jog, sk = S.save.equipado.skin && SKINS[S.save.equipado.skin];
  if (!sk?.puloDuplo || !j.vivo || j.noChao || j.nadando || j.afundando || j.barco || j.montado || j.forma || j.pulou2) return;
  if (!podeMover(j) || estaVoando(j) || j.estados.pausa || j.estados.agarrado || j.queda) return;
  j.pulou2 = true; j.vy = Math.max(j.vy, 11.5);
  fx.anel(new V3(j.x, j.y + 0.2, j.z), 0.3, 2.4, '#ffd21f', 0.4);
  fx.fumaca(new V3(j.x, j.y + 0.3, j.z), '#ffffff', 5, 0.8, 0.6);
}

// tecla (ou botão de toque) k foi apertada (ou solta)
function usarTecla(k, apertou) {
  if (k === 'clique') { S.atacando = apertou && S.rodando && !S.pausado && !S.painel; if (S.atacando) atacarClique(); return; }
  if (!apertou || S.pausado || S.painel) return;
  switch (k) {
    case 'z': case 'x': case 'c': case 'v': case 'f': usarFruta('zxcvf'.indexOf(k)); break;
    case 'q': usarQ(); break;
    case 'r': usarR(); break;
    case 't': provocar(); break;
    case 'h': if (S.jog.vivo) alternarCavalo(); break;
    case 'e': interagir(); break;
    case 'p': trocarCamera(); break;
    case 'i': abrir('inventario'); break;
    case 'k': abrir('conquistas'); break;
    case 'm': abrir('mapa'); break;
  }
}

// ---------- Teleporte (código secreto + mapa da tecla M) ----------
// idIlha: chega no porto da ilha (na cidade, no ponto de partida)
function teleportar(x, z, idIlha) {
  const j = S.jog;
  if (!j.vivo) return false;
  if (travado(j) || j.queda || j.estados.agarrado) { toast('Agora não dá para se teleportar!'); return false; }
  const il = idIlha ? ilhas.find((i) => i.id === idIlha) : null;
  if (il?.id === 'cidade') { x = S.mundo.spawn.x; z = S.mundo.spawn.z; }
  else if (il) { const d = dadosDoca(il); x = il.x + d.ux * (d.r0 - 7); z = il.z + d.uz * (d.r0 - 7); }
  const L = Math.hypot(x, z), max = MUNDO.raio * 0.97; // dentro do mundo
  if (L > max) { x *= max / L; z *= max / L; }
  // no mar, quem comeu fruta afunda: vai para a terra mais perto
  if (alturaChao(x, z) < 0.4 && S.save.fruta) {
    let perto = ilhas[0], dm = Infinity;
    for (const i of ilhas) { const d = Math.hypot(x - i.x, z - i.z) - i.raio; if (d < dm) { dm = d; perto = i; } }
    const dx = perto.x - x, dz = perto.z - z, D = Math.hypot(dx, dz) || 1;
    for (let s = 0; s <= D; s += 1) {
      const px = x + (dx / D) * s, pz = z + (dz / D) * s;
      if (alturaChao(px, pz) > 0.8) { x = px + (dx / D) * 4; z = pz + (dz / D) * 4; break; }
    }
    toast('Lá é mar, e quem comeu fruta afunda: você foi para a terra mais perto.');
  }
  [x, z] = resolverColisao(x, z, 0.6); // nunca dentro de um prédio
  if (j.barco) { j.barco.piloto = false; j.barco = null; }
  if (j.montado) desmontar();
  fx.esfera(new V3(j.x, j.y + 1, j.z), 0.4, 2.6, '#b388ff', 0.45, 0.7);
  Object.assign(j, { x, z, vy: 0, kx: 0, ky: 0, kz: 0, investida: null, puloPoder: null, nadando: false, afundando: false, noChao: false });
  j.y = Math.max(alturaChao(x, z), 0) + 0.6;
  fx.esfera(new V3(x, j.y + 1, z), 0.4, 2.8, '#b388ff', 0.55, 0.75);
  fx.anel(new V3(x, j.y + 0.1, z), 0.5, 4.5, '#b388ff', 0.6);
  const aqui = ilhaEm(x, z);
  toast(`🌀 Teleportado${aqui ? ` para ${aqui.nome}` : ' para o mar aberto'}!`);
  return true;
}

// ---------- Pausa / saída ----------
function pausar(sim) {
  if (sim && S.painel) fecharPainel(false);
  S.pausado = sim;
  $('pausa').hidden = !sim;
  if (sim) { if (document.pointerLockElement) document.exitPointerLock(); S.teclas.clear(); S.atacando = false; S.joy = null; }
  else { S.ultimo = performance.now(); if (!S.toque) travarMouse(); }
}
function sair() {
  fecharPainel(false);
  const j = S.jog;
  if (j.forma) acabarForma(true);
  desmontar();
  if (j.barco) { j.barco.piloto = false; j.barco = null; }
  limparInimigos(); limparPoderes(); limparEfeitos(); limparAuras(j); limparHud();
  encerrarEstados(j);
  S.mundoPronto = false;
  salvar(true);
  S.rodando = false; S.pausado = true;
  $('pausa').hidden = true; $('hud').hidden = true; $('toque').hidden = true; S.canvas.hidden = true;
  if (document.pointerLockElement) document.exitPointerLock();
  if (S.aoSair) S.aoSair();
}

// ---------- Interação (tecla E) ----------
function interagir() {
  const j = S.jog;
  if (!j.vivo || S.pausado || S.painel) return;
  if (j.barco) { descerDoBarco(); return; }
  const a = S.alvo;
  if (!a) return;
  if (a.barco) subirNoBarco(a.barco);
  else if (a.acao) a.acao();
}
function subirNoBarco(b) {
  const j = S.jog;
  if (j.montado) desmontar();
  if (j.forma) acabarForma(true);
  delete j.estados.voo;
  Object.assign(j, { barco: b, nadando: false, afundando: false, vy: 0, investida: null, puloPoder: null });
  b.piloto = true;
  toast('W/S acelera e freia · A/D vira · Shift turbo · Clique dispara o canhão · E desce');
}
function descerDoBarco() {
  const j = S.jog, b = j.barco, sx = Math.sin(b.rot), cz = Math.cos(b.rot);
  const rx = -cz, rz = sx; // direita do barco
  let pos = null;
  for (const d of [3, 4.5, 6, 7.5]) {
    for (const lado of [1, -1]) {
      const x = b.x + rx * d * lado, z = b.z + rz * d * lado;
      if (alturaChao(x, z) > 0.5) { pos = [x, z]; break; }
    }
    if (pos) break;
  }
  if (!pos) pos = [b.x + rx * 3.2, b.z + rz * 3.2];
  b.piloto = false; j.barco = null;
  j.x = pos[0]; j.z = pos[1]; j.y = Math.max(alturaChao(j.x, j.z), -0.8) + 0.3; j.vy = 0;
}

// ---------- Personagem do jogador ----------
function reconstruirPersonagem() {
  const j = S.jog;
  if (j.estados.buff) { const b = j.estados.buff; delete j.estados.buff; b.aoFim?.(j); } // o Modo Bennet era do modelo antigo
  j.adapta = 0; j.clipes = 0;
  if (S.char) { equiparModelo(S.char, null); S.cena.remove(S.char.grupo); descartar(S.char.grupo); }
  const ap = aparenciaEfetiva();
  const sk = S.save.equipado.skin && SKINS[S.save.equipado.skin];
  if (sk?.turma && temTurma(sk.turma)) S.char = construirTurma(sk.turma, ap); // modelo 3D de verdade da turma
  else {
    S.char = construirPersonagem(ap);
    // a turma ainda está baixando: troca assim que chegar
    if (sk?.turma && !turmaPronta()) carregarTurma().then(() => { if (S.save.equipado.skin && SKINS[S.save.equipado.skin] === sk && S.char?.turma !== sk.turma) reconstruirPersonagem(); }, () => {});
  }
  S.char.grupo.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  S.cena.add(S.char.grupo);
  S.jog.char = S.char;
  S.jog.tomPele = ap.tomPele;
  S.jog.nome = S.save.aparencia.nome;
  equiparModelo(S.char, arma());
  // altura do quadril (para sentar na sela do cavalo)
  S.char.grupo.updateMatrixWorld(true);
  const v = new V3();
  const osso = S.char.ossos?.thighR || S.char.ossos?.pelvis;
  if (osso) { osso.getWorldPosition(v); S.char.quadril = v.y - S.char.grupo.position.y; } else S.char.quadril = 0.95;
}
function aplicarFruta() {
  const f = fruta();
  S.jog.imuneEspada = !!f?.passivo?.imuneEspada;
}
const alturaSentado = () => 1.84 - (S.char?.quadril || 0.95);
const estaVoando = (j = S.jog) => !!(j.estados.voo || j.forma?.voo);

// ---------- Ataques e poderes ----------
function podeAgir(j) {
  if (!j.vivo || travado(j) || S.pausado || S.painel) return false;
  if (j.nadando || j.afundando) { toast(j.afundando ? 'Na água do mar os poderes não funcionam!' : 'Não dá para atacar nadando.'); return false; }
  return true;
}
function atacarClique() {
  const j = S.jog;
  if (!j.vivo || (S.recargas.clique || 0) > 0 || !podeAtacar(j) || j.nadando || j.afundando || S.pausado || S.painel) return;
  let cd;
  if (j.barco) {
    usarPoder(CANHAO, j, miraCanhao(j), 'arma');
    fx.fumaca(new V3(j.x, j.y + 1.2, j.z).addScaledVector(S.mira.dir, 2), '#d8d8d8', 8, 1.4, 1);
    cd = 1.3;
  } else if (j.forma) {
    const p = j.forma.p.ataque;
    usarPoder(p, j, S.mira, 'fruta');
    cd = p.recarga || 0.6;
  } else cd = atacar(j, arma(), S.mira, multDano(), JOGADOR.danoSoco);
  S.recargas.clique = S.recargasMax.clique = cd;
}
// Canhão: se há um navio inimigo perto do centro da tela, mira onde ele
// vai estar quando a bala chegar (o navio anda rápido)
const _dc = new V3();
function miraCanhao(j) {
  if (S.mira.alvo?.tipo !== 'navio') {
    S.camera.getWorldDirection(_dc);
    const o = S.camera.position;
    let melhor = 0.3, n = null;
    for (const e of listaNavios) {
      if (!e.vivo || e.inativo) continue;
      const cx = e.x - o.x, cy = e.y + 2 - o.y, cz = e.z - o.z, d = Math.hypot(cx, cy, cz);
      if (d > 110) continue;
      const ang = Math.acos(Math.min(1, (cx * _dc.x + cy * _dc.y + cz * _dc.z) / d));
      if (ang < melhor) { melhor = ang; n = e; }
    }
    if (!n) return S.mira;
    return mirarNavio(j, n);
  }
  return mirarNavio(j, S.mira.alvo);
}
function mirarNavio(j, n) {
  const b = n.barco, o = new V3(j.x, j.y + j.altura * 0.62, j.z);
  const t = Math.hypot(n.x - j.x, n.z - j.z) / CANHAO.vel;
  const pos = new V3(n.x + Math.sin(b.rot) * b.v * t, n.y + 2.5, n.z + Math.cos(b.rot) * b.v * t);
  return { pos, dir: pos.clone().sub(o).normalize(), alvo: n };
}

function usarFruta(i) {
  const j = S.jog, f = fruta();
  if (!f) { toast('Você ainda não comeu nenhuma fruta. Compre uma no Vendedor de Frutas da cidade!'); return; }
  if (!podeAgir(j)) return;
  if (j.barco) { toast('Desça do barco para usar os poderes da fruta.'); return; }
  if (j.estados.semFruta) { toast('Seus poderes estão bloqueados!'); return; }
  if (j.estados.mudo) { toast('Você está MUTADO: sem poderes por alguns segundos!'); return; }
  if (j.estados.brinquedo) return;
  const k = 'zxcvf'[i], p = f.poderes[i];
  if (!p || (S.recargas[k] || 0) > 0) return;
  if (j.montado) desmontar();
  usarPoder(p, j, S.mira, 'fruta');
  S.recargas[k] = S.recargasMax[k] = p.recarga || 5;
}
function usarQ() {
  const j = S.jog, p = poderQ();
  if (!p) { toast(S.save.equipado.skin ? 'Esta skin não tem poder.' : 'Você não tem poder na tecla Q. Skins e o corpo meio gordo dão poderes!'); return; }
  if (!podeAgir(j) || (S.recargas.q || 0) > 0 || j.estados.brinquedo || j.queda) return;
  if (j.estados.mudo) { toast('Você está MUTADO: sem poderes por alguns segundos!'); return; }
  if (j.barco) { toast('Desça do barco para usar o poder.'); return; }
  if (j.montado) desmontar();
  usarPoder(p, j, S.mira, 'skin');
  S.recargas.q = S.recargasMax.q = p.recarga || 10;
}
// ULT da skin da turma (tecla R)
function usarR() {
  const j = S.jog, p = poderR();
  if (!p) { toast('A ULT (tecla R) é das skins da turma. Derrote os chefes das ilhas para ganhar a skin deles!'); return; }
  if (!podeAgir(j) || (S.recargas.r || 0) > 0 || j.estados.brinquedo || j.queda) return;
  if (j.estados.mudo) { toast('Você está MUTADO: sem poderes por alguns segundos!'); return; }
  if (j.barco) { toast('Desça do barco para usar a ULT.'); return; }
  if (j.forma) { toast('Saia da transformação para usar a ULT.'); return; }
  if (j.montado) desmontar();
  usarPoder(p, j, S.mira, 'skin');
  S.recargas.r = S.recargasMax.r = p.recarga || 30;
}
function provocar() {
  const sk = S.save.equipado.skin && SKINS[S.save.equipado.skin];
  if (!sk?.emote) { toast('Provocar (T) é exclusivo da skin b3nny44.'); return; }
  const j = S.jog;
  if (!j.vivo || travado(j) || j.barco || j.forma || (S.recargas.t || 0) > 0) return;
  acao(j, 'provocar', 2.2);
  falar(j, FALAS_PROVOCAR[(Math.random() * FALAS_PROVOCAR.length) | 0]);
  for (const e of S.entidades) if (e.time === 'inimigo' && e.vivo && !e.inativo && e.tipo !== 'navio' && Math.hypot(e.x - j.x, e.z - j.z) < 25) e.alvo = j;
  S.recargas.t = S.recargasMax.t = 3;
}

// ---------- Mira: o ponto no centro da tela (com ajuda para mirar) ----------
const _dir = new V3(), _peito = new V3();
function calcularMira() {
  const j = S.jog, cam = S.camera, o = cam.position;
  cam.getWorldDirection(_dir);
  // começa a procurar a partir do jogador (ignora o que está entre ele e a câmera)
  const tIni = S.terceira ? Math.max(0, (j.x - o.x) * _dir.x + (j.y + 1.5 - o.y) * _dir.y + (j.z - o.z) * _dir.z) : 0;
  let alvo = null, melhor = S.toque ? 0.13 : 0.075;
  for (const e of S.entidades) {
    if (!atingivel(e, 'jogador')) continue;
    const cx = e.x - o.x, cy = e.y + e.altura * 0.55 - o.y, cz = e.z - o.z;
    const d = Math.hypot(cx, cy, cz);
    if (d > 110 || d < tIni) continue;
    const ang = Math.acos(Math.min(1, (cx * _dir.x + cy * _dir.y + cz * _dir.z) / d)) - Math.atan2(e.raio + 0.3, d);
    if (ang < melhor) { melhor = ang; alvo = e; }
  }
  const m = S.mira;
  if (alvo) m.pos.set(alvo.x, alvo.y + alvo.altura * 0.55, alvo.z);
  else {
    let achou = false;
    for (let t = tIni + 1; t < 160; t += t < 30 ? 0.75 : 2) {
      const x = o.x + _dir.x * t, y = o.y + _dir.y * t, z = o.z + _dir.z * t;
      if (y < Math.max(alturaChao(x, z), -0.2)) { m.pos.set(x, y, z); achou = true; break; }
    }
    if (!achou) m.pos.copy(o).addScaledVector(_dir, 160);
  }
  m.alvo = alvo;
  _peito.set(j.x, j.y + j.altura * 0.62, j.z);
  m.dir.copy(m.pos).sub(_peito);
  if (m.dir.lengthSq() < 0.04) m.dir.copy(_dir);
  m.dir.normalize();
}

// ---------- Início / reinício ----------
export function iniciarJogo(save, aoSair, aoFalhar) {
  // o modelo do personagem (GLB) precisa ter chegado
  if (!modeloCarregado()) {
    modeloPronto.then(() => iniciarJogo(save, aoSair, aoFalhar),
      () => aoFalhar?.('Não deu para carregar o personagem. Recarregue a página.'));
    return;
  }
  S.save = save;
  if (!criado) criar();
  S.aoSair = aoSair;
  reconstruirPersonagem();
  const sp = S.mundo.spawn, j = S.jog;
  Object.assign(j, {
    x: sp.x, y: sp.y, z: sp.z, vy: 0, kx: 0, ky: 0, kz: 0, noChao: true, nadando: false, afundando: false,
    barco: null, vel: 0, investida: null, puloPoder: null, acao: null, vivo: true, estados: {},
    defesa: 0, raio: 0.45, altura: 1.8, tMorto: 0, ultimoDano: -99, adapta: 0, clipes: 0, queda: null, oculto: false, contra: null,
  });
  j.vidaMax = JOGADOR.vidaMax(save.nivel); j.vida = j.vidaMax;
  aplicarFruta();
  S.recargas = {}; S.recargasMax = {};
  S.yaw = Math.atan2(-sp.x, -sp.z); S.pitch = -0.12;
  S.canvas.hidden = false; $('hud').hidden = false; $('toque').hidden = !S.toque;
  telaMorte(null);
  S.rodando = true; S.pausado = true; S.painel = null; $('pausa').hidden = false;
  $('pausa-titulo').textContent = 'Pronto para zarpar?';
  $('pausa-continuar').textContent = '▶ Jogar';
  S.mundoPronto = true;
  S.ultimo = performance.now();
  requestAnimationFrame(quadro);
  window.__jogo = S; // facilita testes
}

// ---------- Loop principal ----------
function quadro(agora) {
  if (!S.rodando) return;
  requestAnimationFrame(quadro);
  const dt = Math.min(0.05, Math.max(0, (agora - S.ultimo) / 1000)); S.ultimo = agora;
  atualizarQualidade(agora);
  // dt = 0 acontece (quadros com o mesmo horário): não simula, só desenha
  const ativo = !S.pausado && !S.painel && dt > 0;
  const passo = ativo ? dt : 0;
  if (ativo) {
    S.t += dt;
    calcularMira();
    atualizarJogador(dt);
    atualizarForma(dt);
    atualizarInimigos(dt);
    atualizarPoderes(dt);
    atualizarVisualEstados(S.jog, dt, S.t);
  }
  for (const b of S.mundo.barcos) b.atualizar(passo, S.t, b.piloto && S.jog.barco === b ? entradaBarco() : null);
  S.mundo.atualizar(S.t, dt, S.jog);
  posicionarModelo(passo);
  posicionarCavalo(passo);
  posicionarCamera();
  if (ativo) atualizarEfeitos(dt);
  atualizarHud(passo);
  S.tHud -= dt; if (S.tHud <= 0) { S.tHud = 0.15; atualizarLocal(); }
  S.tMapa -= dt; if (S.tMapa <= 0) { S.tMapa = 0.1; desenharMapa(); }
  desenharCena(S.camera, dt);
}

const tecla = (...c) => c.some((k) => S.teclas.has(k));
function entradaBarco() {
  const jy = S.joy;
  return {
    frente: tecla('KeyW', 'ArrowUp') || (jy && jy.f > 0.35), tras: tecla('KeyS', 'ArrowDown') || (jy && jy.f < -0.35),
    esq: tecla('KeyA', 'ArrowLeft') || (jy && jy.r < -0.35), dir: tecla('KeyD', 'ArrowRight') || (jy && jy.r > 0.35),
    turbo: tecla('ShiftLeft', 'ShiftRight') || (jy && jy.corre),
  };
}

// ---------- Jogador: movimento, física, água e vida ----------
function atualizarJogador(dt) {
  const j = S.jog, t = S.t;
  const ritmo = j.naRoom ? 3 : 1; // dentro da ROOM as recargas andam 3x mais rápido
  for (const k in S.recargas) S.recargas[k] = Math.max(0, S.recargas[k] - dt * ritmo);
  atualizarEstados(j, dt);
  if (j.acao && !j.estados.pausa) { j.acao.t += dt; j.acao.k = j.acao.t / j.acao.dur; if (j.acao.k >= 1) j.acao = null; }

  if (!j.vivo) { // derrotado: espera e volta para a cidade
    j.tMorto += dt;
    telaMorte(TEMPO_RENASCER - j.tMorto);
    if (j.tMorto >= TEMPO_RENASCER) renascer();
    return;
  }
  if (j.barco) {
    const b = j.barco, a = b.assento;
    j.x = a.x; j.z = a.z; j.y = a.y; j.rot = b.rot; j.vel = Math.abs(b.v) * 0.1;
    j.noChao = true; j.kx = j.kz = j.ky = 0;
    if (S.atacando) atacarClique();
    return;
  }
  // vídeo pausado, agarrado ou fazendo a Queda Viltrumita: quem manda na posição é o poder
  if (j.estados.pausa || j.estados.agarrado || j.queda) { j.vel = 0; j.vy = 0; return; }
  // recupera a vida fora de combate
  if (t - j.ultimoDano > JOGADOR.regenDepoisDe && j.vida < j.vidaMax && !j.afundando) j.vida = Math.min(j.vidaMax, j.vida + j.vidaMax * JOGADOR.regen * dt);

  // direção pedida (teclado + joystick)
  let f = (tecla('KeyW', 'ArrowUp') ? 1 : 0) - (tecla('KeyS', 'ArrowDown') ? 1 : 0);
  let r = (tecla('KeyD', 'ArrowRight') ? 1 : 0) - (tecla('KeyA', 'ArrowLeft') ? 1 : 0);
  if (S.joy) { f += S.joy.f; r += S.joy.r; }
  const sy = Math.sin(S.yaw), cy = Math.cos(S.yaw);
  let dx = sy * f - cy * r, dz = cy * f + sy * r;
  const n = Math.hypot(dx, dz), m = Math.min(1, n);
  if (n > 0.05) { dx = (dx / n) * m; dz = (dz / n) * m; } else dx = dz = 0;

  const livre = podeMover(j) && !j.investida;
  const voando = estaVoando(j);
  const corre = tecla('ShiftLeft', 'ShiftRight') || !!S.joy?.corre;
  const buda = j.forma?.tipo === 'buda';
  let vel;
  if (j.montado) vel = corre ? 24 : 16;
  else if (voando) vel = corre ? 24 : 15;
  else if (j.afundando) vel = 1.6;
  else if (j.nadando) vel = corre ? 6 : 4.5;
  else vel = corre ? 12 : 7;
  if (buda) vel *= 1.3;
  vel *= fatorVel(j);
  if (!livre) dx = dz = 0;

  // posição horizontal
  j.voando = voando;
  const x0 = j.x, z0 = j.z;
  if (j.investida) atualizarInvestida(j, dt);
  let nx = j.x + dx * vel * dt + j.kx * dt, nz = j.z + dz * vel * dt + j.kz * dt;
  if (j.ky > 0) { j.vy = Math.max(j.vy, j.ky); j.ky = 0; j.noChao = false; }
  // paredes e objetos são sólidos; o que for baixo (até `passo`) dá para subir,
  // e voando ou pulando dá para passar por cima e pousar em telhados
  const passo = voando ? 0.3 : 0.6;
  [nx, nz] = resolverColisao(nx, nz, 0.45, j.y, passo);
  const lim = Math.hypot(nx, nz);
  if (lim > MUNDO.raio) { nx *= MUNDO.raio / lim; nz *= MUNDO.raio / lim; }
  const gyN = Math.max(alturaChao(nx, nz), pisoEm(nx, nz, j.y, passo));
  const degrau = voando ? 99 : j.afundando ? 2.6 : j.nadando ? 2.2 : buda ? 2.5 : j.montado ? 1.2 : 0.8;
  if (gyN - j.y > degrau && gyN > -0.3) { nx = j.x; nz = j.z; j.investida = null; }
  if (j.montado && gyN < -0.3) { nx = j.x; nz = j.z; } // o cavalo não entra no mar
  j.x = nx; j.z = nz;
  const moveu = Math.hypot(j.x - x0, j.z - z0);
  j.vel += (moveu / dt - j.vel) * 0.3;
  if (!Number.isFinite(j.vel)) j.vel = 0;
  if (m > 0.05 && livre && !j.acao) { // vira o corpo para onde anda
    const alvo = Math.atan2(dx, dz);
    let dif = alvo - j.rot; dif = Math.atan2(Math.sin(dif), Math.cos(dif));
    j.rot += dif * Math.min(1, dt * 14);
  }

  // altura: voo, terra firme ou mar
  if (j.noChao || j.nadando) j.pulou2 = false; // o pulo duplo volta quando pisa
  const gy = Math.max(alturaChao(j.x, j.z), pisoEm(j.x, j.z, j.y, passo)), agua = waveY(j.x, j.z, t);
  const pular = tecla('Space') && livre;
  if (voando) {
    const piso = Math.max(gy, agua + 0.3);
    const teto = j.estados.voo ? piso + (j.estados.voo.valor || 6) : piso + 90;
    let vy = 0;
    if (pular) vy += 9;
    if (tecla('ControlLeft', 'ControlRight', 'KeyG') && livre) vy -= 9;
    // anda para onde a câmera olha (com uma folga para voar reto)
    if (f > 0.3 && livre && Math.abs(S.pitch) > 0.22) vy += Math.sin(S.pitch - Math.sign(S.pitch) * 0.22) * vel * 1.2;
    j.y = Math.min(teto, Math.max(piso, j.y + vy * dt));
    j.vy = 0; j.noChao = j.y <= piso + 0.01; j.nadando = j.afundando = false;
    if (j.montado) desmontar();
  } else if (gy >= -0.3) { // terra firme (ou doca)
    if (pular && (j.noChao || j.nadando) && !(j.nadando && gy < j.y - 0.1)) { j.vy = j.montado ? 10 : 9; j.noChao = false; j.nadando = false; }
    j.vy -= 28 * dt; j.y += j.vy * dt;
    if (j.y <= gy) {
      const caiu = !j.noChao;
      j.y = gy; j.vy = 0; j.noChao = true; j.nadando = false; j.afundando = false;
      if (caiu) aoAterrissar(j);
    } else j.noChao = false;
  } else { // mar
    if (j.montado) desmontar();
    if (j.estados.andarAgua && j.y >= agua - 0.4) { // gelo sob os pés
      if (pular && j.noChao) { j.vy = 9; j.noChao = false; }
      j.vy -= 28 * dt; j.y += j.vy * dt;
      if (j.y <= agua) { const caiu = !j.noChao; j.y = agua; j.vy = 0; j.noChao = true; if (caiu) aoAterrissar(j); } else j.noChao = false;
      j.nadando = j.afundando = false;
      if (j.vel > 1 && Math.random() < dt * 20) fx.brilho(new V3(j.x, agua + 0.05, j.z), '#e8fbff', 1, { espalhar: 0.6, espalharY: 0.05, vida: 1.4, tam: [0.6, 0.3], alfa: 0.9 });
    } else if (!j.nadando && !j.afundando) { // caindo na água
      j.vy -= 28 * dt; j.y += j.vy * dt; j.noChao = false;
      if (j.y < agua) {
        j.vy = 0;
        aoAterrissar(j);
        fx.fumaca(new V3(j.x, agua + 0.2, j.z), '#ffffff', 10, 1.2, 0.8);
        if (S.save.fruta) comecarAfundar(); else j.nadando = true;
      }
    } else if (j.afundando) { // quem comeu fruta afunda e perde vida
      j.y += (Math.max(agua - 1.9, gy) - j.y) * Math.min(1, dt * 0.9);
      j.vida -= j.vidaMax * JOGADOR.perdaNoMar * dt; j.ultimoDano = t;
      if (Math.random() < dt * 6) fx.brilho(new V3(j.x, j.y + 1.6, j.z), '#dff6ff', 1, { espalhar: 0.3, vel: [0, 1.6, 0], vida: 0.8, tam: [0.25, 0.1], alfa: 0.8 });
      if (j.vida <= 0) { j.vida = 0; j.vivo = false; limparAuras(j); morrer(); }
    } else { // nadando
      j.y += (agua - 0.9 - j.y) * Math.min(1, dt * 6); j.vy = 0; j.noChao = false;
      if (S.save.fruta) comecarAfundar();
    }
  }
  if (S.atacando) atacarClique();
}

function comecarAfundar() {
  const j = S.jog;
  j.afundando = true; j.nadando = false; j.investida = null;
  conquistar('afogado');
}

// ---------- Derrota e volta para a cidade ----------
function morrer() {
  const j = S.jog;
  encerrarEstados(j);
  j.vivo = false; j.tMorto = 0; j.investida = null; j.acao = null; j.puloPoder = null; j.queda = null;
  S.atacando = false;
  if (j.forma) acabarForma(true);
  desmontar();
  if (j.barco) { j.barco.piloto = false; j.barco = null; }
  S.save.estat.mortes++; salvar();
  conquistar('derrota');
  telaMorte(TEMPO_RENASCER);
}
function renascer() {
  const j = S.jog, sp = S.mundo.spawn;
  encerrarEstados(j);
  Object.assign(j, {
    adapta: 0, clipes: 0, queda: null, oculto: false,
    x: sp.x, y: sp.y, z: sp.z, vy: 0, kx: 0, ky: 0, kz: 0, vivo: true, estados: {}, noChao: true,
    nadando: false, afundando: false, tMorto: 0, ultimoDano: -99, acao: null,
  });
  j.vida = j.vidaMax;
  limparAuras(j);
  S.char.grupo.rotation.set(0, j.rot, 0);
  telaMorte(null);
  fx.fumaca(new V3(j.x, j.y + 1, j.z), '#ffffff', 14, 1.6, 0.9);
  toast('Você voltou para a Cidade Portuária.');
}

// ---------- Modelo 3D do jogador ----------
function posicionarModelo(dt) {
  const j = S.jog, ch = S.char, g = ch.grupo, es = j.estados;
  let y = j.y;
  if (j.montado) y += alturaSentado() + Math.abs(Math.sin(j.faseCavalo || 0)) * 0.08 * Math.min(1, j.vel / 9);
  g.position.set(j.x, y, j.z);
  if ((es.lag || es.glitch) && Math.random() < 0.15) g.position.x += (Math.random() - 0.5) * 0.6; // lag: o corpo "pula"
  if (!j.vivo) { // caído de costas
    const k = Math.min(1, j.tMorto * 2.5);
    g.rotation.set(-k * PI * 0.46, j.rot, 0, 'YXZ');
    g.position.y += k * 0.14;
  } else g.rotation.set(0, j.rot + giroAcao(j.acao), 0, 'YXZ');
  // brinquedo/criança/mogado: menor; Rip Duck adaptado: maior
  const esc = (es.brinquedo ? 0.45 : es.crianca ? 0.65 : es.mini ? 0.7 : 1) * (1 + 0.12 * (j.adapta || 0));
  g.scale.setScalar(g.scale.x + (esc - g.scale.x) * Math.min(1, dt * 8));
  g.visible = S.terceira && !j.forma && !j.oculto;
  if (j.forma?.modelo) j.forma.modelo.visible = S.terceira;
  const st = S.stJog;
  st.modo = !j.vivo ? 'morto' : es.congelar || es.pausa ? 'congelado' : es.agarrado ? 'ar' : travado(j) ? 'parado' : j.barco ? 'barco'
    : j.montado ? 'cavalo' : j.afundando ? 'afundando' : j.nadando ? 'nado' : estaVoando(j) ? 'voo' : !j.noChao ? 'ar' : 'chao';
  st.vel = j.vel; st.arma = arma(); st.acao = es.congelar ? null : j.acao;
  st.pitch = Math.asin(Math.max(-1, Math.min(1, S.mira.dir.y)));
  animar(ch, st, S.t, dt);
  if (es.velho) ch.partes.tronco.rotation.x += 0.45;
  orientarArmas(ch, j.rot, st.acao, S.mira.dir);
  if (!es.pausa) ch.atualizar?.(dt, S.t, j.vel); // capa, chamas, brilho do Rage
}

// ---------- Câmera ----------
const _d = new V3(), _alvoCam = new V3(), _tmp = new V3(), _tremor = new V3();
function posicionarCamera() {
  const j = S.jog, cam = S.camera, f = j.forma;
  const cp = Math.cos(S.pitch);
  _d.set(Math.sin(S.yaw) * cp, Math.sin(S.pitch), Math.cos(S.yaw) * cp);
  const esc = f?.tipo === 'buda' ? f.escala : 1;
  if (S.terceira) {
    let alt = 1.55 * esc, dist = esc > 1 ? 4.2 * esc * 0.75 : 4.2;
    if (j.barco) { alt = 3; dist = 9 + j.barco.cfg.comp * 0.55; }
    else if (f?.tipo === 'dragao') { alt = 2.6; dist = 11; }
    else if (f?.tipo === 'fenix') { alt = 2.2; dist = 8; }
    else if (j.montado) { alt = 2.7; dist = 5.8; }
    _alvoCam.set(j.x, j.y + alt, j.z);
    // a câmera não entra em paredes: chega mais perto do personagem
    let livre = dist;
    for (let s = 0.6; s <= dist; s += 0.3) {
      if (dentroDeObstaculo(_alvoCam.x - _d.x * s, _alvoCam.y - _d.y * s, _alvoCam.z - _d.z * s, 0.7)) { livre = Math.max(0.6, s - 0.4); break; }
    }
    S.distCam = livre < (S.distCam ?? dist) ? livre : (S.distCam ?? dist) + (livre - (S.distCam ?? dist)) * 0.12;
    cam.position.copy(_alvoCam).addScaledVector(_d, -S.distCam);
    const gy = alturaChao(cam.position.x, cam.position.z);
    cam.position.y = Math.max(cam.position.y, gy + 0.7, waveY(cam.position.x, cam.position.z, S.t) + 0.6);
    cam.lookAt(_alvoCam);
  } else {
    cam.position.set(j.x, j.y + (j.nadando || j.afundando ? 0.9 : 1.7 * esc) + (j.montado ? alturaSentado() : 0), j.z);
    cam.lookAt(_tmp.copy(cam.position).add(_d));
  }
  cam.position.add(offsetTremor(_tremor));
}

// ---------- Local, aviso de interação e título da pausa ----------
function atualizarLocal() {
  const j = S.jog;
  const il = ilhaEm(j.x, j.z);
  let txt;
  if (zonaSegura(j.x, j.z)) txt = '🏙️ Cidade Portuária · <b>Zona segura</b>';
  else if (il) txt = `🏝️ ${il.nome} · <span class="lc-longo">Nível recomendado</span><span class="lc-curto">Nv.</span> ${il.nivel} · <b class="pvp">Zona de combate</b>`;
  else txt = '🌊 Mar aberto · <b class="pvp">Zona de combate</b>';
  const local = $('hud-local');
  if (local.dataset.t !== txt) { local.innerHTML = txt; local.dataset.t = txt; }
  let alvo = null, melhor = 1e9;
  if (!j.barco && j.vivo) {
    for (const i of S.mundo.ctx.interativos) {
      const d = Math.hypot(i.x - j.x, i.z - j.z);
      if (d < i.raio && d < melhor) { melhor = d; alvo = i; }
    }
  }
  S.alvo = alvo;
  const p = $('hud-prompt'), k = S.toque ? 'Tocar' : 'E';
  let html = '';
  if (j.barco) html = `<kbd>${k}</kbd> Descer do barco`;
  else if (alvo) html = `<kbd>${k}</kbd> ${alvo.barco ? 'Subir no barco' : alvo.texto}`;
  p.hidden = !html;
  if (html && p.dataset.t !== html) { p.innerHTML = html; p.dataset.t = html; }
  if ($('pausa-titulo').textContent === 'Pronto para zarpar?' && S.t > 0) {
    $('pausa-titulo').textContent = 'Jogo pausado';
    $('pausa-continuar').textContent = '▶ Continuar';
  }
}

// ---------- Minimapa ----------
const MAPA = 180, ESC = MAPA / (MUNDO.raio * 2.1);
const mx = (x) => MAPA / 2 + x * ESC, mz = (z) => MAPA / 2 + z * ESC;
function desenharMapaBase() {
  const c = document.createElement('canvas'); c.width = c.height = MAPA;
  const x = c.getContext('2d');
  x.fillStyle = '#1f6fa8'; x.fillRect(0, 0, MAPA, MAPA);
  x.strokeStyle = 'rgba(255,255,255,.25)'; x.beginPath(); x.arc(MAPA / 2, MAPA / 2, MUNDO.raio * ESC, 0, PI * 2); x.stroke();
  const cores = { cidade: '#f0dca0', perdizes: '#6fae58', corinthians: '#9a9a9a', cabare: '#8a3fb0', magma: '#d0501a', virtual: '#1aa8d8', viltrumita: '#9a8fa8', dokidoki: '#ff8fbd', princesas: '#8fd68a' };
  ilhas.forEach((il, i) => {
    x.fillStyle = cores[il.tema] || '#c8b070'; x.beginPath(); x.arc(mx(il.x), mz(il.z), il.raio * 0.9 * ESC, 0, PI * 2); x.fill();
    x.fillStyle = '#000'; x.font = 'bold 10px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(i === 0 ? '⚓' : String(i), mx(il.x), mz(il.z));
  });
  S.mapaBase = c;
}
function desenharMapa() {
  const cv = $('minimapa'), x = cv.getContext('2d'), j = S.jog;
  x.clearRect(0, 0, MAPA, MAPA); x.drawImage(S.mapaBase, 0, 0);
  // chefes vivos (coroa) e navios inimigos
  x.font = '10px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (const c of chefesVivos()) if (c.vivo) x.fillText('👑', mx(c.il.x) + c.il.raio * ESC * 0.75, mz(c.il.z) - c.il.raio * ESC * 0.75);
  for (const nv of listaNavios) {
    if (!nv.vivo || nv.inativo) continue;
    const pirata = nv.tipoNavio.bandeira === 'pirata';
    x.fillStyle = pirata ? '#111' : '#f4f4f4'; x.strokeStyle = pirata ? '#ff5050' : '#1e4fa8'; x.lineWidth = 1.5;
    x.beginPath(); x.arc(mx(nv.x), mz(nv.z), 3, 0, PI * 2); x.fill(); x.stroke();
  }
  // seta do jogador aponta para onde a câmera olha
  const ang = Math.atan2(Math.cos(S.yaw), Math.sin(S.yaw));
  x.save(); x.translate(mx(j.x), mz(j.z)); x.rotate(ang);
  x.fillStyle = '#ffe14d'; x.strokeStyle = '#000'; x.lineWidth = 1.5;
  x.beginPath(); x.moveTo(7, 0); x.lineTo(-5, -4.5); x.lineTo(-3, 0); x.lineTo(-5, 4.5); x.closePath(); x.fill(); x.stroke();
  x.restore();
}
