import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { carregarOpcoes, salvarOpcoes, qualidadeAutomatica, rebaixarAutomatica, PRESETS, type Opcoes, type EscolhaQualidade } from './config';
import { Renderizador } from './render/renderizador';
import { NIVEL, abertura, abrirGLB, abrirMiniaturas, baixar, decodificar, definirAnisotropia, engrandecer, igualar, pegarGrandes, type Encomenda, type Imagem, type TexturaGrande } from './mundo/recursos';
import { Chegadas } from './mundo/chegadas';
import { montarQuarto } from './mundo/quarto';
import { Luzes } from './mundo/luzes';
import { montarFora, enfeitarFloresta, alturaTerreno } from './mundo/fora';
import { montarCasa, zonaDe, type Zona } from './mundo/casa';
import { Visao } from './mundo/visao';
import { Navegacao } from './jogo/navegacao';
import { Neex } from './monstros/neex';
import { Geraldo } from './monstros/geraldo';
import { Stef } from './monstros/stef';
import { Cavalo } from './monstros/cavalo';
import { DollzitaCabeca } from './monstros/dollzita';
import { Robloxo } from './pc/robloxo';
import { TelaClipe } from './ui/clipe';
import { ExplosaoPC } from './mundo/explosao';
import { Celular, Qte } from './ui/celular';
import { Poeira } from './mundo/poeira';
import { Humano, definirPele } from './personagens/humano';
import { Pablo } from './jogo/pablo';
import { Bennet } from './monstros/bennet';
import { Chat } from './chat/chat';
import { IA } from './chat/ia';
import { Voz } from './chat/voz';
import { ChatHud } from './ui/chatHud';
import { Computador } from './pc/computador';
import { Webcam } from './pc/webcam';
import { Jogador } from './jogo/jogador';
import { MotorAudio, type Som } from './audio/motor';
import { Hud, painel, el } from './ui/hud';
import { Menu } from './ui/menu';
import { Preparo, placaLivre } from './render/preparo';
import { Jogo } from './jogo/jogo';

// LAST HOUSE ONLINE — a casa, o PC, a live, o chat (com IA e microfone) e os monstros.

const CREDITOS = `
<p><b>LAST HOUSE ONLINE</b> — jogo original de terror.</p>
<p><b>Chat com IA:</b> Claude, da Anthropic (no Claude, pede ao Claude de quem joga; no site, por uma função de servidor). Sem IA, o chat usa respostas prontas.</p>
<p><b>Móveis e objetos 3D:</b> Poly Haven (polyhaven.com), licença CC0.</p>
<p><b>Texturas:</b> ambientCG (ambientcg.com), licença CC0.</p>
<p><b>Personagens:</b> feitos no Blender com o MPFB / MakeHuman (recursos CC0).
Moletom do Pablo: “elvs_hooded_sweat_jacket1”, de Elvaerwyn (comunidade MakeHuman, CC-BY).
O Bennet foi modelado a partir do desenho do criador do jogo.</p>
<p><b>Vozes:</b> geradas com o Piper TTS (voz pt_BR “faber”).</p>
<p><b>Cabeça do Cavalo e clipe do Rip Duck:</b> arquivos enviados pelo criador do jogo (a cabeça foi cortada e ajustada no Blender).</p>
<p><b>ROBLOXO e Dollzita:</b> feitos para este jogo. O ROBLOXO é uma paródia inventada, sem marca nem som de nenhum jogo de verdade.</p>
<p><b>Sons e música:</b> sintetizados pelo próprio jogo.</p>
<p><b>Feito com</b> Three.js, TypeScript e Vite.</p>
<p>Se você estiver passando por um momento difícil, converse com alguém: <b>CVV — ligue 188</b> (grátis, 24 horas) ou <b>cvv.org.br</b>.</p>`;

function lerFormulario(o: Opcoes): void {
  o.reduzirFlashes = el<HTMLInputElement>('op-flash').checked;
  o.legendas = el<HTMLInputElement>('op-legenda').checked;
  o.volume = Number(el<HTMLInputElement>('op-volume').value);
  o.sensibilidade = Number(el<HTMLInputElement>('op-sens').value);
  o.modoTeste = el<HTMLInputElement>('op-teste').checked;
  o.chatNaTela = el<HTMLInputElement>('op-chat').checked;
}

function preencherFormulario(o: Opcoes): void {
  el<HTMLInputElement>('op-flash').checked = o.reduzirFlashes;
  el<HTMLInputElement>('op-flash2').checked = o.reduzirFlashes;
  el<HTMLInputElement>('op-legenda').checked = o.legendas;
  el<HTMLSelectElement>('op-qualidade').value = o.qualidade;
  el<HTMLInputElement>('op-volume').value = String(o.volume);
  el<HTMLInputElement>('op-sens').value = String(o.sensibilidade);
  el<HTMLInputElement>('op-teste').checked = o.modoTeste;
  el<HTMLInputElement>('op-chat').checked = o.chatNaTela;
  el('teste-ajuda').classList.toggle('escondido', !o.modoTeste);
}

// som baixinho do menu: só depois do primeiro clique (o navegador não deixa antes)
let somDoMenu: Som[] = [];
function pararSomDoMenu(): void { for (const x of somDoMenu) x.parar(0.6); somDoMenu = []; }

// aviso inicial, configuração, manual e créditos: funcionam desde o primeiro instante, com o jogo ainda carregando
function ligarTelas(opcoes: Opcoes, menu: Menu, audio: MotorAudio): void {
  const flash = el<HTMLInputElement>('op-flash'), flash2 = el<HTMLInputElement>('op-flash2');
  const guardar = (): void => { lerFormulario(opcoes); salvarOpcoes(opcoes); };
  for (const [de, para] of [[flash, flash2], [flash2, flash]]) de.addEventListener('change', () => { para.checked = de.checked; menu.definirCalmo(de.checked); guardar(); });
  for (const id of ['op-legenda', 'op-chat', 'op-volume', 'op-sens', 'op-teste']) el(id).addEventListener('change', guardar);
  el('op-teste').addEventListener('change', () => el('teste-ajuda').classList.toggle('escondido', !el<HTMLInputElement>('op-teste').checked));
  el('op-volume').addEventListener('input', () => { if (audio.iniciado) audio.volume = Number(el<HTMLInputElement>('op-volume').value); });

  const entrar = (): void => {
    painel('aviso-inicial', false);
    audio.destravar();
    void audio.iniciar(opcoes.volume).then(() => {
      if (el('menu').classList.contains('escondido') || somDoMenu.length) return;
      audio.continuar();
      for (const x of [audio.tocar('chiado', { loop: true, volume: 0.1, bus: 'ambiente' }), audio.tocar('drone', { loop: true, volume: 0.35, bus: 'ambiente' })]) if (x) somDoMenu.push(x);
    });
  };
  // o botão já funciona sozinho no HTML; se clicaram antes de o jogo chegar, segue daqui
  if (el('aviso-inicial').classList.contains('escondido')) entrar();
  else { el('btn-entendi').addEventListener('click', entrar); el('btn-entendi').focus(); }
  // trocou os gráficos: a página recarrega direto no menu
  if (sessionStorage.getItem('lho_sem_aviso')) { sessionStorage.removeItem('lho_sem_aviso'); painel('aviso-inicial', false); }
  el<HTMLSelectElement>('op-qualidade').addEventListener('change', (e) => {
    opcoes.qualidade = (e.target as HTMLSelectElement).value as EscolhaQualidade;
    guardar();
    sessionStorage.setItem('lho_sem_aviso', '1');
    location.reload();
  });
  const folha = (abre: string, id: string, fecha: string): void => {
    el(abre).addEventListener('click', (e) => { e.preventDefault(); if (id === 'creditos') el('creditos-texto').innerHTML = CREDITOS; painel(id, true); el(fecha).focus({ preventScroll: true }); });
    el(fecha).addEventListener('click', () => { painel(id, false); el(abre).focus(); });
  };
  folha('mi-config', 'config', 'btn-fechar-config');
  folha('mi-manual', 'manual', 'btn-fechar-manual');
  folha('link-creditos', 'creditos', 'btn-fechar-creditos');
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || el('menu').classList.contains('escondido')) return;
    for (const id of ['config', 'manual', 'creditos']) painel(id, false);
  });
}

// quanto pesa o que o jogo baixa antes de abrir (para a barra)
const BYTES_ABRIR = 3_430_000;
// texturas que não aparecem no quarto
const SO_NA_CASA = /Tiles|WoodSiding|Ground|Leaves|Bark/;

let menuAberto: Menu | null = null;

async function principal(): Promise<void> {
  const opcoes = carregarOpcoes();
  if (el<HTMLInputElement>('op-flash').checked) opcoes.reduzirFlashes = true; // marcou antes de o jogo chegar
  const menu = new Menu(opcoes.reduzirFlashes);
  menuAberto = menu;
  preencherFormulario(opcoes);
  const auto = opcoes.qualidade === 'auto';
  const qualidade = opcoes.qualidade === 'auto' ? qualidadeAutomatica() : opcoes.qualidade;
  const preset = PRESETS[qualidade];
  definirAnisotropia(preset.anisotropia);
  definirPele(preset.peleCompleta);
  const canvas = el<HTMLCanvasElement>('tela3d');
  const audio = new MotorAudio();
  ligarTelas(opcoes, menu, audio);

  // O jogo abre com o mínimo: a versão pequena de todas as texturas, a mesa do PC e o Pablo (uns 3 MB).
  // O resto chega depois, com o menu já valendo. A barra anda com esses arquivos (até 45%), a montagem
  // dos shaders (até 95%) e os primeiros quadros.
  let texto = 'arrumando o quarto...', fracMontar = 0;
  const andar = (): void => menu.progresso(texto, 0.45 * Math.min(1, abertura.bytes / BYTES_ABRIR) + 0.5 * fracMontar);
  abertura.aoAndar = andar;
  const miniaturas = abrirMiniaturas(baixar('mini.bin', NIVEL.abrir));
  const reflexos = baixar('ambiente.bin', NIVEL.abrir);
  const corpoPablo = baixar('personagens/pablo.glb', NIVEL.abrir);
  void audio.iniciar(opcoes.volume);
  // o erro de cada um aparece no await lá embaixo
  for (const x of [miniaturas, reflexos, corpoPablo]) x.catch(() => { /* tratado depois */ });

  const cena = new THREE.Scene();
  cena.background = new THREE.Color(0x020306);
  cena.fog = new THREE.FogExp2(0x05070b, 0.05);
  const jogador = new Jogador(canvas);
  jogador.sensibilidade = opcoes.sensibilidade;
  const rend = new Renderizador(canvas, qualidade, cena);
  const ajustarCamera = (): void => { jogador.camera.aspect = rend.aspecto; jogador.camera.updateProjectionMatrix(); };
  ajustarCamera();
  window.addEventListener('redimensionou', ajustarCamera);

  // a casa inteira é montada na hora, com as texturas pequenas; os móveis entram conforme chegam
  await miniaturas.catch((e: unknown) => console.warn('sem as imagens pequenas: começa com cores lisas', e));
  const quarto = montarQuarto(cena);
  // se um enfeite da mesa não vier, o jogo abre sem ele
  const naMesa = Promise.all(quarto.encomendas.filter((e) => e.nivel === NIVEL.abrir).map(async (e) => {
    try { return { e, g: await abrirGLB(await baixar(e.arquivo, e.nivel)) }; } catch (x) { console.warn('não chegou:', x); return null; }
  }));
  const luzes = new Luzes(cena, preset, quarto.abajur.posLuz);
  luzes.ligarMateriaisAbajur(quarto.abajur.cupula, quarto.abajur.lampada);
  const fora = montarFora(cena, preset.arvores);
  const poeira = new Poeira(cena, preset.poeira, quarto.abajur.posLuz);
  // o resto da casa (corredor, banheiro, sala, telhado) e a floresta da fuga
  const mundo = jogador.mundo;
  mundo.chao = (x, z) => (zonaDe(x, z) === 'fora' ? Math.max(0, alturaTerreno(x, z)) : 0);
  mundo.circulos = fora.troncos;
  const casa = montarCasa(cena, quarto, mundo);
  const encomendas = [...quarto.encomendas.filter((e) => e.nivel !== NIVEL.abrir), ...casa.encomendas, ...enfeitarFloresta(fora, Math.round(preset.arvores * 1.6))];
  const nav = new Navegacao(mundo, casa.portas);
  cena.environment = await luzes.criarAmbiente(rend.renderer, reflexos);
  // lanterna do celular (tecla F)
  const lanterna = new THREE.SpotLight(0xfff1dc, 0, 18, 0.42, 0.45, 1.6);
  lanterna.position.set(0.12, -0.12, 0);
  lanterna.target.position.set(0.12, -0.2, -3);
  lanterna.castShadow = preset.sombra >= 2048;
  lanterna.shadow.mapSize.set(512, 512);
  lanterna.shadow.camera.near = 0.2;
  jogador.camera.add(lanterna, lanterna.target);
  cena.add(jogador.camera);

  if (lanterna.castShadow) luzes.agendar(lanterna, 0.05, 0.05);

  // os personagens já existem, sem corpo: o do Pablo entra antes de abrir e o dos monstros, quando chegar
  const hPablo = new Humano({ camada: 1, leve: true });
  const hBennet = new Humano({ camada: 0, rugosidadePele: 0.62 });
  const hNeex = new Humano({ camada: 0 }), hGeraldo = new Humano({ camada: 0 });
  const hStef = new Humano({ camada: 0, tinge: new THREE.Color(0.93, 0.93, 0.96) });
  cena.add(hPablo.raiz, hBennet.raiz, hNeex.raiz, hGeraldo.raiz, hStef.raiz);
  // a Stef sai de dentro da tela: o que fica atrás do vidro é cortado
  rend.renderer.localClippingEnabled = true;

  const pablo = new Pablo(hPablo);
  const bennet = new Bennet(hBennet, audio);
  const neex = new Neex(hNeex, audio);
  neex.adicionarLuz(cena);
  const geraldo = new Geraldo(hGeraldo, audio);
  geraldo.adicionarLuz(cena);
  // lâmpadas da casa e luzes dos monstros: dividem os poucos pontos de luz de verdade
  for (const l of casa.luzes) luzes.registrar(l.luz, l.nome as Zona);
  luzes.registrar(casa.varanda, 'fora');
  for (const m of [bennet, neex, geraldo]) luzes.registrar(m.luz, null, 4);
  mundo.circulos.push(geraldo.colisor);
  const stef = new Stef(hStef, audio);
  const cavalo = new Cavalo();
  cena.add(cavalo.raiz);
  const chat = new Chat();
  const webcam = new Webcam(preset);
  const pc = new Computador(chat, webcam.rt.texture, new THREE.Vector2(preset.webcamW, preset.webcamH));
  quarto.tela.material = pc.material;
  quarto.tela.layers.set(2); // a webcam não vê a própria tela
  const hud = new Hud();
  const chatHud = new ChatHud(chat);
  const celular = new Celular();
  const qte = new Qte();
  const robloxo = new Robloxo();
  const dollzita = new DollzitaCabeca();
  cena.add(dollzita.raiz);
  const clipe = new TelaClipe(audio, `${import.meta.env.BASE_URL}assets/clipe_ripduck`);
  const explosao = new ExplosaoPC();
  cena.add(explosao.raiz);
  chatHud.ligado = opcoes.chatNaTela;
  // chat com IA e microfone
  const ia = new IA();
  chat.ia = ia;
  const iaStatus = el('ia-status');
  ia.aoMudar = () => { iaStatus.textContent = ia.descricao(); };
  ia.iniciar();
  ia.aoMudar();
  const voz = new Voz();
  const micStatus = el('mic-status');
  const btnMic = el<HTMLButtonElement>('btn-mic');
  let querMic = false;
  const atualizarMic = (): void => {
    const e = voz.estado;
    pc.microfone = e === 'ouvindo' ? 'ouvindo' : e === 'parado' && querMic ? 'parado' : '';
    pc.marcarSujo();
    chatHud.microfone(e === 'ouvindo' ? 'ouvindo' : e === 'parado' && querMic ? 'parado' : '', voz.parcial);
    micStatus.textContent = e === 'indisponivel' ? voz.motivo : e === 'negado' ? voz.motivo : e === 'ouvindo' ? 'ouvindo' : querMic ? 'pronto (tecla M liga e desliga)' : 'desligado';
    btnMic.classList.toggle('escondido', e === 'indisponivel' || e === 'negado');
    btnMic.textContent = querMic ? 'Desligar microfone' : 'Ativar microfone';
  };
  voz.aoMudar = atualizarMic;
  btnMic.addEventListener('click', () => {
    // o clique libera o microfone antes da noite; durante a noite, M liga e desliga
    querMic = !querMic;
    if (querMic) voz.ligar(); else voz.desligar();
    atualizarMic();
  });
  atualizarMic();
  hud.reduzirFlashes = opcoes.reduzirFlashes;
  hud.legendasLigadas = opcoes.legendas;

  const visao = new Visao(quarto, casa, fora);
  let abrirPorta: () => void = () => { /* trocada na linha de baixo */ };
  const chegadas = new Chegadas(new Promise<void>((r) => { abrirPorta = r; }));
  const jogo = new Jogo({ chegadas, rend, cena, quarto, luzes, fora, poeira, jogador, pablo, bennet, chat, pc, webcam, audio, hud, chatHud, voz, opcoes, casa, mundo, nav, neex, geraldo, stef, lanterna, visao, cavalo, celular, qte, robloxo, dollzita, clipe, explosao });
  voz.aoFinal = (t) => { if (jogo.rodando && jogo.fim === 'nao') chat.jogadorEscreveu(t, true); };
  voz.aoMudar = () => { if (voz.estado === 'ouvindo') querMic = true; atualizarMic(); };
  let jogando = false;
  // ---------- preparo: tudo que trava acontece aqui, aos pedaços, com a barra andando ----------
  const preparo = new Preparo(rend, cena, jogador.camera);
  igualar(cena);
  pc.atualizar(0, 21 * 60 + 30);
  jogo.atualizar(0);
  visao.atualizar('quarto', false);
  texto = 'chamando o Pablo...';
  andar();
  await preparo.adiantar(); // a placa já vai montando os shaders do quarto enquanto os últimos arquivos chegam
  hPablo.receber(await abrirGLB(await corpoPablo));
  igualar(hPablo.raiz);
  for (const x of await naMesa) for (const o of x?.e.montar(x.g) ?? []) { igualar(o); visao.adicionar(o); }
  jogo.atualizar(0);
  texto = 'acendendo as luzes...';
  await preparo.essencial((f) => { fracMontar = f; andar(); });
  luzes.refazerSombras();
  jogo.atualizar(0);
  webcam.render(rend.renderer, cena, 0, true);
  await placaLivre(rend.renderer);
  menu.progresso('ligando o PC...', 0.98);
  rend.render(jogador.camera, 0);
  await placaLivre(rend.renderer);
  menu.progresso('pronto', 1);
  abertura.aoAndar = () => { /* daqui em diante a barra é do que chega depois */ };

  // ---------- o que chega com o jogo já aberto, uma coisa por vez ----------
  const folga = (): number => (jogando ? 60 : 0);
  const ja = Promise.resolve();
  chegadas.aoAndar = (f) => menu.chegando(f);
  chegadas.esperar('brilho', NIVEL.paredes, ja, () => preparo.brilho());
  for (const l of preparo.lotes()) chegadas.esperar('resto', NIVEL.resto, ja, () => preparo.lote(l, folga));
  chegadas.esperar('robloxo', NIVEL.resto, ja, () => { if (!pc.aberto('robloxo')) return robloxo.preparar(rend.renderer); }); // já aberto: já montou os shaders
  const descansar = async (): Promise<void> => { const ms = folga(); if (ms) await new Promise((r) => { window.setTimeout(r, ms); }); };
  // texturas grandes: as três imagens de cada material (cor, relevo e brilho) entram juntas
  const grandes = (nivel: (caminho: string) => number): void => {
    const conjuntos = new Map<string, TexturaGrande[]>();
    for (const g of pegarGrandes()) {
      const k = g.caminho.replace(/_[a-z]+\.webp$/, '');
      conjuntos.set(k, [...(conjuntos.get(k) ?? []), g]);
    }
    for (const [k, c] of conjuntos) {
      const n = nivel(k);
      const vem = Promise.all(c.map((g) => baixar(g.caminho, n).catch((e: unknown) => { console.warn('fica a imagem pequena:', e); return null; })));
      chegadas.esperar('imagens', n, vem, async (is: (Imagem | null)[]) => {
        is.forEach((i, k) => { if (i) engrandecer(c[k], i, rend.renderer); });
        await descansar();
      }, (ds) => Promise.all(ds.map((d) => d && decodificar(d))));
    }
  };
  grandes((c) => (SO_NA_CASA.test(c) ? NIVEL.fora : NIVEL.paredes));
  // móveis: o mesmo arquivo pode ir para mais de um lugar
  const porArquivo = new Map<string, Encomenda[]>();
  for (const e of encomendas) porArquivo.set(e.arquivo, [...(porArquivo.get(e.arquivo) ?? []), e]);
  for (const [arquivo, es] of porArquivo) {
    chegadas.esperar(es[0].grupo, es[0].nivel, baixar(arquivo, es[0].nivel), async (g) => {
      for (const e of es) {
        const pecas = e.montar(g);
        for (const o of pecas) { o.visible = false; igualar(o); }
        await preparo.pecas(pecas, folga);
        if (e.pronta) e.pronta(); else for (const o of pecas) { visao.adicionar(o); o.visible = true; }
      }
    }, abrirGLB);
  }
  for (const v of audio.outrasVozes()) chegadas.esperar('vozes', NIVEL.vozes, v, () => { /* já está guardada */ });
  const corpo = (quem: string, nivel: number, raiz: THREE.Object3D, dono: { receber(g: GLTF): void }): void => {
    chegadas.esperar(quem, nivel, baixar(`personagens/${quem}.glb`, nivel), async (g) => {
      dono.receber(g);
      igualar(raiz);
      await preparo.pecas([raiz], folga);
      grandes(() => nivel);
    }, abrirGLB);
  };
  corpo('bennet', NIVEL.bennet, hBennet.raiz, hBennet);
  corpo('cavalo', NIVEL.bennet, cavalo.raiz, cavalo);
  corpo('stef', NIVEL.stef, hStef.raiz, hStef);
  corpo('geraldo', NIVEL.geraldo, hGeraldo.raiz, hGeraldo);
  corpo('neex', NIVEL.neex, hNeex.raiz, hNeex);

  // ---------- jogar ----------
  const travar = (): void => {
    const r = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
    if (r && typeof r.catch === 'function') r.catch(() => { /* o navegador pede um clique: o painel de pausa aparece */ });
  };

  const comecar = async (continuar: boolean): Promise<void> => {
    lerFormulario(opcoes);
    salvarOpcoes(opcoes);
    hud.reduzirFlashes = opcoes.reduzirFlashes;
    hud.legendasLigadas = opcoes.legendas;
    chatHud.ligado = opcoes.chatNaTela;
    jogador.sensibilidade = opcoes.sensibilidade;
    travar();
    audio.destravar();
    for (const id of ['derrota', 'fim', 'pausa']) painel(id, false);
    el('menu-carga').style.visibility = audio.iniciado ? 'hidden' : 'visible';
    if (!audio.iniciado) menu.aviso('preparando o som...');
    await audio.iniciar(opcoes.volume);
    pararSomDoMenu();
    audio.continuar();
    audio.volume = opcoes.volume;
    menu.mostrar(false);
    hud.mostrar(true);
    jogando = true;
    if (querMic && voz.estado === 'parado') voz.ligar();
    if (continuar) jogo.continuarNoite(); else jogo.iniciarNoite();
  };
  menu.aoJogar = (continuar) => void comecar(continuar);
  el('btn-recomecar').addEventListener('click', () => void comecar(false));
  el('btn-de-novo').addEventListener('click', () => void comecar(false));
  el('btn-reiniciar').addEventListener('click', () => void comecar(false));
  el('btn-continuar-hora').addEventListener('click', () => void comecar(true));
  el('btn-continuar').addEventListener('click', () => {
    painel('pausa', false);
    travar();
    audio.continuar();
  });
  for (const b of document.querySelectorAll('.btn-menu')) {
    b.addEventListener('click', () => {
      jogando = false;
      jogo.parar();
      audio.pausar();
      for (const id of ['derrota', 'fim', 'pausa']) painel(id, false);
      hud.mostrar(false);
      menu.mostrar(true);
    });
  }
  // clicar na tela durante o jogo (sem o mouse preso) prende de novo
  canvas.addEventListener('click', () => { if (jogando && jogo.rodando && !document.pointerLockElement) { painel('pausa', false); travar(); audio.continuar(); } });

  document.addEventListener('pointerlockchange', () => {
    const preso = document.pointerLockElement === canvas;
    if (preso) { painel('pausa', false); return; }
    // soltou o mouse (Esc): pausa, a não ser que seja o fim da noite
    if (jogando && jogo.rodando && jogo.fim === 'nao' && !pc.digitando) {
      painel('pausa', true);
      audio.pausar();
    }
  });

  // ---------- laço ----------
  const relogio = new THREE.Timer();
  let tempo = 0;
  const teste = { congelado: false, passo: (n: number, dt: number): void => {
    for (let i = 0; i < n; i++) { tempo += dt; jogo.atualizar(dt); webcam.render(rend.renderer, cena, dt, i === n - 1); }
    rend.render(jogador.camera, tempo);
  } };
  let rebaixou = false;
  const quadro = (agora?: number): void => {
    requestAnimationFrame(quadro);
    relogio.update(agora);
    const real = relogio.getDelta();
    // no menu e na pausa a placa de vídeo descansa
    if (teste.congelado || !jogando || !el('pausa').classList.contains('escondido')) return;
    const dt = Math.min(0.05, real);
    tempo += dt;
    jogo.atualizar(dt);
    webcam.render(rend.renderer, cena, dt, false, jogador.camera);
    rend.render(jogador.camera, tempo);
    rend.medir(real, chegadas.ocupado);
    if (rend.lento && !rebaixou) {
      // nem na menor resolução deu: tira o brilho, filma menos e, no automático, abre mais leve da próxima vez
      rebaixou = true;
      rend.bloom = null;
      webcam.desacelerar();
      if (auto) rebaixarAutomatica(qualidade);
    }
  };
  quadro();
  // para testes automáticos
  (window as unknown as Record<string, unknown>).__lho = { teste, jogo, jogador, bennet, pablo, pc, chat, audio, hud, quarto, luzes, rend, cena, webcam, casa, mundo, neex, geraldo, stef, nav, fora, lanterna, cavalo, celular, qte, robloxo, dollzita, clipe, explosao, visao, menu, qualidade, preparo, chegadas };
  menu.liberar();
  abrirPorta();
}

principal().catch((e: unknown) => {
  console.error(e);
  menuAberto?.erro('Não deu para carregar o jogo. Clique em "Novo jogo" para tentar de novo. Detalhe: ' + String(e));
});
