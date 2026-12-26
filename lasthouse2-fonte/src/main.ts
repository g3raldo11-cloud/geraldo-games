import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { carregarOpcoes, salvarOpcoes, qualidadeAutomatica, rebaixarAutomatica, PRESETS, type Opcoes, type EscolhaQualidade } from './config';
import { Renderizador } from './render/renderizador';
import { NIVEL, abertura, abrirGLB, baixar, decodificar, definirAnisotropia, engrandecer, igualar, pegarGrandes, type Imagem, type TexturaGrande } from './mundo/recursos';
import { Cenario, comodoEm } from './mundo/cenario';
import { COMODOS, type Comodo } from './mundo/sondas';
import { Vultos, capsulasDe, type Corpo } from './mundo/vultos';
import { Chegadas } from './mundo/chegadas';
import { montarQuarto } from './mundo/quarto';
import { Luzes } from './mundo/luzes';
import { montarFora, alturaTerreno } from './mundo/fora';
import { montarCasa, zonaDe } from './mundo/casa';
import { Visao } from './mundo/visao';
import { Navegacao } from './jogo/navegacao';
import { Neex } from './monstros/neex';
import { Geraldo } from './monstros/geraldo';
import { Stef } from './monstros/stef';
import { Cavalo } from './monstros/cavalo';
import { DollzitaCabeca } from './monstros/dollzita';
import { Patinho } from './monstros/patinho';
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
import { Webcam, type Ritmo } from './pc/webcam';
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
<p><b>A casa:</b> planta, móveis e luz feitos para este jogo no Blender (a luz de cada lâmpada foi calculada antes, com o Cycles).</p>
<p><b>Objetos 3D prontos:</b> Poly Haven (polyhaven.com), licença CC0. <b>Texturas:</b> ambientCG (ambientcg.com) e Poly Haven, licença CC0.</p>
<p><b>Pablo:</b> feito no Blender com o MPFB / MakeHuman (recursos CC0).
Moletom: “elvs_hooded_sweat_jacket1”, de Elvaerwyn (comunidade MakeHuman, CC-BY).</p>
<p><b>Monstros:</b> Bennet (a partir do desenho do criador do jogo), Neex, Geraldo, Stef, Cavalo, Dollzita e Rip Duck foram esculpidos para este jogo.</p>
<p><b>Vozes:</b> geradas com o Piper TTS (voz pt_BR “faber”).</p>
<p><b>Clipe do Rip Duck:</b> vídeo enviado pelo criador do jogo.</p>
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
  if (sessionStorage.getItem('lho2_sem_aviso')) { sessionStorage.removeItem('lho2_sem_aviso'); painel('aviso-inicial', false); }
  el<HTMLSelectElement>('op-qualidade').addEventListener('change', (e) => {
    opcoes.qualidade = (e.target as HTMLSelectElement).value as EscolhaQualidade;
    guardar();
    sessionStorage.setItem('lho2_sem_aviso', '1');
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
const BYTES_ABRIR = 3_990_000;

const BRILHO_TELA = 1.35; // a tela do PC, com a exposição em 1

let menuAberto: Menu | null = null;

async function principal(): Promise<void> {
  const opcoes = carregarOpcoes();
  if (el<HTMLInputElement>('op-flash').checked) opcoes.reduzirFlashes = true; // marcou antes de o jogo chegar
  const menu = new Menu(opcoes.reduzirFlashes, opcoes.modo);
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

  // O jogo abre com o quarto (com as imagens e a luz em tamanho pequeno), as peças que mexem e o Pablo. As imagens
  // grandes, o resto da casa, o quintal, as vozes e os monstros chegam depois, com o menu já valendo. A barra
  // anda com esses primeiros arquivos (até 45%), a montagem dos shaders (até 95%) e os primeiros quadros.
  let texto = 'arrumando o quarto...', fracMontar = 0;
  const andar = (): void => menu.progresso(texto, 0.45 * Math.min(1, abertura.bytes / BYTES_ABRIR) + 0.5 * fracMontar);
  abertura.aoAndar = andar;
  // O Pablo vem na frente (até está no vite.config.ts): os shaders dele são os que mais demoram, e a placa os
  // monta enquanto o quarto baixa.
  const corpoPablo = baixar('personagens/pablo.glb', NIVEL.abrir);
  const daCasa = (n: string, nivel: number): Promise<ArrayBuffer> => baixar(`casa/${n}.bin`, nivel);
  const [camP, geoP, sondas] = ['cam_p', 'geo_pecas', 'sondas'].map((n) => daCasa(n, NIVEL.abrir));
  const [geoQ, luzP] = ['geo_quarto', 'luz_p'].map((n) => corpoPablo.then(() => daCasa(n, NIVEL.abrir)));
  void audio.iniciar(opcoes.volume);
  // o erro de cada um aparece no await lá embaixo
  for (const x of [camP, luzP, geoQ, geoP, sondas, corpoPablo]) x.catch(() => { /* tratado depois */ });

  const cena = new THREE.Scene();
  cena.background = new THREE.Color(0x020306);
  cena.fog = new THREE.FogExp2(0x05070b, 0.05);
  const jogador = new Jogador(canvas);
  jogador.sensibilidade = opcoes.sensibilidade;
  const rend = new Renderizador(canvas, qualidade, cena);
  rend.renderer.localClippingEnabled = true; // a Stef sai de dentro da tela: o que fica atrás do vidro é cortado
  const ajustarCamera = (): void => { jogador.camera.aspect = rend.aspecto; jogador.camera.updateProjectionMatrix(); };
  ajustarCamera();
  window.addEventListener('redimensionou', ajustarCamera);

  // a casa: texturas, luz calculada, sondas (a luz no ar, para quem anda por ela) e malhas
  const cen = new Cenario(rend.renderer, cena, preset.casa), vultos = new Vultos(cen);
  const preparo = new Preparo(rend, cena, jogador.camera);
  const hPablo = new Humano({ camada: 1, leve: true }), qPablo = vultos.entrar(hPablo.raiz, capsulasDe(hPablo));
  cena.add(hPablo.raiz);
  const cedo = (async () => {
    rend.adiantar();
    await preparo.pedir(cen.amostras()); // os shaders da casa não dependem de arquivo nenhum
    hPablo.receber(await abrirGLB(await corpoPablo));
    vultos.pintar(qPablo);
    igualar(hPablo.raiz);
    await preparo.pedir([hPablo.raiz]);
  })();
  cedo.catch(() => { /* tratado depois */ });
  await cen.texturas([await camP]);
  const doQuarto: Parameters<Cenario['luz']>[1] = [['quarto', 'quarto_a', 0, 3], ['quarto', 'quarto_b', 1, 3]];
  await cen.luz(await luzP, doQuarto);
  cen.abrirSondas(await sondas);
  await cen.malhas(await geoQ);
  const pecas = await cen.malhas(await geoP); // portas, cortinas, árvores e o chão lá fora
  const quarto = montarQuarto(cen), fora = montarFora(cen, pecas, preset.arvores), mundo = jogador.mundo;
  mundo.chao = (x, z) => (zonaDe(x, z) === 'fora' ? Math.max(0, alturaTerreno(x, z)) : 0);
  mundo.circulos = fora.troncos;
  const casa = montarCasa(cen, quarto, mundo), nav = new Navegacao(mundo, casa.portas);
  const poeira = new Poeira(cena, preset.poeira, quarto.abajur.posLuz);
  // lanterna do celular (tecla F)
  const lanterna = new THREE.SpotLight(0xfff1dc, 0, 18, 0.6, 0.86, 1.6);
  lanterna.position.set(0.12, -0.12, 0);
  lanterna.target.position.set(0.12, -0.2, -3);
  jogador.camera.add(lanterna, lanterna.target);
  cena.add(jogador.camera);
  const luzes = new Luzes(cena, cen, casa, lanterna);

  // os monstros já existem, sem corpo: ele entra quando chegar
  const hBennet = new Humano({ camada: 0 }), hNeex = new Humano({ camada: 0 }), hGeraldo = new Humano({ camada: 0 });
  const hStef = new Humano({ camada: 0, tinge: new THREE.Color(0.93, 0.93, 0.96) });
  cena.add(hBennet.raiz, hNeex.raiz, hGeraldo.raiz, hStef.raiz);

  const pablo = new Pablo(hPablo);
  const bennet = new Bennet(hBennet, audio);
  const neex = new Neex(hNeex, audio);
  neex.adicionarLuz(cena);
  const geraldo = new Geraldo(hGeraldo, audio);
  geraldo.adicionarLuz(cena);
  mundo.circulos.push(geraldo.colisor);
  const stef = new Stef(hStef, audio);
  cena.add(stef.luz);
  // a luz que cada um traz consigo entra na conta quando é das mais importantes
  for (const m of [bennet, neex, geraldo, stef]) luzes.registrar(m.luz, 4);
  const cavalo = new Cavalo(), patinho = new Patinho();
  cena.add(cavalo.raiz, patinho.raiz);
  const chat = new Chat();
  const webcam = new Webcam(preset, cen);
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
  // todos recebem a luz da casa e fazem sombra nela (o Pablo é sempre o primeiro)
  const qBennet = vultos.entrar(hBennet.raiz, capsulasDe(hBennet, 0.11, 0.9)), qNeex = vultos.entrar(hNeex.raiz, capsulasDe(hNeex));
  const qGeraldo = vultos.entrar(hGeraldo.raiz, capsulasDe(hGeraldo, 0.22, 1.1)), qStef = vultos.entrar(hStef.raiz, capsulasDe(hStef));
  const qCavalo = vultos.entrar(cavalo.raiz), qDollzita = vultos.entrar(dollzita.raiz), qPato = vultos.entrar(patinho.raiz);
  vultos.pintar(vultos.entrar(quarto.guardaRoupa.interior));
  quarto.guardaRoupa.interior.userData.esperar = true;
  const clipe = new TelaClipe(audio, 'clipe_ripduck');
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

  const visao = new Visao(cen, casa, fora);
  visao.aoMostrarTudo = () => cen.somarSondas(COMODOS);
  webcam.antes = (soMexe) => visao.enquadrar(webcam.camera, soMexe);
  webcam.tela = pc.uniforms;
  pablo.mouse = pc.uniforms.cursor.value;
  let abrirPorta: () => void = () => { /* trocada na linha de baixo */ };
  const chegadas = new Chegadas(new Promise<void>((r) => { abrirPorta = r; }));
  const jogo = new Jogo({ chegadas, rend, cena, quarto, luzes, fora, poeira, jogador, pablo, bennet, chat, pc, webcam, audio, hud, chatHud, voz, opcoes, casa, mundo, nav, neex, geraldo, stef, lanterna, visao, cavalo, celular, qte, robloxo, dollzita, clipe, explosao, vultos, patinho });
  jogo.modo = opcoes.modo;
  voz.aoFinal = (t) => { if (jogo.rodando && jogo.fim === 'nao') chat.jogadorEscreveu(t, true); };
  voz.aoMudar = () => { if (voz.estado === 'ouvindo') querMic = true; atualizarMic(); };
  let jogando = false;
  // ---------- preparo: tudo que trava acontece aqui, aos pedaços, com a barra andando ----------
  const olho = new THREE.Vector3();
  let tempo = 0;
  // Quanto a webcam filma neste quadro. Com a live atrasada ela não para enquanto ele está no quarto: quem volta os
  // olhos para a tela vê o que aconteceu enquanto não olhava.
  const ritmo = (onde: Comodo): Ritmo => {
    if (visao.vista('quarto') && pc.camAVista && webcam.naVista(jogador.camera)) return 'vista';
    if (onde !== 'quarto' || pc.desligado || webcam.atraso <= 0.05) return 'parada';
    return pc.camAVista ? 'oculta' : 'meia';
  };
  // um quadro: o reflexo do cômodo, a webcam e o olho do jogador
  const desenhar = (dt: number, tudo = false, filmar = tudo): void => {
    // as posições de tudo são calculadas uma vez só, e não de novo a cada imagem
    cena.updateMatrixWorld();
    cena.matrixWorldAutoUpdate = false;
    jogador.camera.getWorldPosition(olho);
    const onde = COMODOS[comodoEm(olho.x, olho.z)];
    cen.refletir(cena, onde, tudo);
    webcam.render(rend.renderer, cena, dt, filmar ? 'ja' : ritmo(onde));
    visao.enquadrar(jogador.camera);
    // a tela do PC não muda de brilho quando o olho se acostuma com o escuro
    if (!pc.desligado) pc.uniforms.brilho.value = (BRILHO_TELA * luzes.apagaoTela) / luzes.exposicao; // explodiu: a tela apaga e fica apagada
    rend.renderer.toneMappingExposure = luzes.exposicao;
    rend.render(jogador.camera, tempo);
    cena.matrixWorldAutoUpdate = true;
  };
  igualar(cena);
  pc.atualizar(0, 21 * 60 + 30);
  jogo.atualizar(0);
  texto = 'chamando o Pablo...';
  andar();
  await cedo;
  jogo.atualizar(0);
  texto = 'acendendo as luzes...';
  await preparo.essencial((f) => { fracMontar = f; andar(); });
  luzes.refazer();
  jogo.atualizar(0);
  await placaLivre(rend.renderer);
  menu.progresso('ligando o PC...', 0.98);
  desenhar(0, true);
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
  // as imagens grandes do quarto e as da casa: tudo o que vem depois delas na casa já entra no tamanho cheio
  const paredes = Promise.all([daCasa('cam_quarto', NIVEL.paredes), daCasa('cam_casa', NIVEL.paredes)]);
  chegadas.esperar('paredes', NIVEL.paredes, paredes, (b) => cen.texturas(b, descansar));
  if (preset.casa.luz > 768) chegadas.esperar('paredes', NIVEL.paredes, daCasa('luz_quarto', NIVEL.paredes), (b) => cen.luz(b, doQuarto, descansar)); // no gráfico baixo a pequena já basta
  grandes(() => NIVEL.paredes);
  const entrar = async (malhas: ArrayBuffer, mais: THREE.Object3D[] = []): Promise<void> => {
    const { fixas } = await cen.malhas(malhas);
    preparo.guardar(fixas);
    await preparo.lote([...fixas, ...mais], folga);
  };
  // corredor, banheiro e sala (a porta do quarto emperra até eles chegarem)
  chegadas.esperar('casa', NIVEL.casa, Promise.all([daCasa('geo_casa', NIVEL.casa), daCasa('luz_casa', NIVEL.casa), paredes]), async ([geo, luz]) => {
    await cen.luz(luz, [['casa', 'casa_a', 0, 3], ['casa', 'casa_b', 1, 3]], descansar);
    await entrar(geo);
  });
  chegadas.esperar('fora', NIVEL.fora, Promise.all([daCasa('geo_fora', NIVEL.fora), daCasa('luz_fora', NIVEL.fora), daCasa('cam_fora', NIVEL.fora), paredes]), async ([geo, luz, cam]) => {
    await cen.texturas([cam], descansar);
    await cen.luz(luz, [['fora', 'fora_a', 0, 3], ['fora', 'fora_b', 1, 3], ['chao', 'chao_a', 0, 3], ['chao', 'chao_b', 1, 3]], descansar);
    await entrar(geo, preparo.quintal());
  });
  // o sol só entra na última cena: a luz da manhã chega sem pressa
  chegadas.esperar('manha', NIVEL.manha, daCasa('luz_manha', NIVEL.manha), (b) => cen.luz(b, [['quarto', 'quarto_c', 2, 2], ['casa', 'casa_c', 2, 2]], descansar));
  for (const v of audio.outrasVozes()) chegadas.esperar('vozes', NIVEL.vozes, v, () => { /* já está guardada */ });
  const corpo = (quem: string, nivel: number, q: Corpo, dono: { receber(g: GLTF): void }): void => {
    chegadas.esperar(quem, nivel, baixar(`personagens/${quem}.glb`, nivel), async (g) => {
      dono.receber(g);
      vultos.pintar(q);
      igualar(q.raiz);
      await preparo.pecas([q.raiz], folga);
    }, abrirGLB);
  };
  corpo('bennet', NIVEL.bennet, qBennet, hBennet);
  corpo('ripduck', NIVEL.bennet, qPato, patinho);
  corpo('cavalo', NIVEL.bennet, qCavalo, cavalo);
  corpo('stef', NIVEL.stef, qStef, hStef);
  corpo('geraldo', NIVEL.geraldo, qGeraldo, hGeraldo);
  corpo('neex', NIVEL.neex, qNeex, hNeex);
  // a Dollzita são duas: a de dentro do ROBLOXO e a que sai do monitor
  chegadas.esperar('dollzita', NIVEL.stef, baixar('personagens/dollzita.glb', NIVEL.stef), async ([a, b]) => {
    robloxo.boneca.receber(a);
    igualar(robloxo.boneca.raiz);
    if (!pc.aberto('robloxo')) await robloxo.preparar(rend.renderer); // já aberto: os shaders dela saem no próprio jogo
    dollzita.receber(b);
    vultos.pintar(qDollzita);
    igualar(dollzita.raiz);
    await preparo.pecas([dollzita.raiz], folga);
  }, (b) => Promise.all([abrirGLB(b.slice(0)), abrirGLB(b)]));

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
  // "Recomeçar" e "Jogar de novo" ficam no modo da noite que acabou
  menu.aoJogar = (continuar, modo) => { if (modo) jogo.modo = opcoes.modo = modo; void comecar(continuar); };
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
  const teste = { congelado: false, passo: (n: number, dt: number): void => {
    for (let i = 0; i < n; i++) { tempo += dt; jogo.atualizar(dt); }
    desenhar(dt, true);
  }, quadro: (dt: number): void => { tempo += dt; jogo.atualizar(dt); desenhar(dt); } }; // "quadro": como no jogo, sem apressar a webcam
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
    desenhar(dt);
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
  (window as unknown as Record<string, unknown>).__lho = { teste, jogo, jogador, bennet, pablo, pc, chat, audio, hud, quarto, luzes, rend, cena, webcam, casa, mundo, neex, geraldo, stef, nav, fora, lanterna, cavalo, celular, qte, robloxo, dollzita, clipe, explosao, visao, menu, qualidade, preparo, chegadas, cen, vultos, patinho };
  menu.liberar();
  abrirPorta();
}

principal().catch((e: unknown) => {
  console.error(e);
  menuAberto?.erro('Não deu para carregar o jogo. Clique em "Novo jogo" para tentar de novo. Detalhe: ' + String(e));
});
