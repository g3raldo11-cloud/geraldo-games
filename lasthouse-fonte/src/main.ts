import * as THREE from 'three';
import { carregarOpcoes, salvarOpcoes, PRESETS, type Opcoes, type Qualidade } from './config';
import { Renderizador } from './render/renderizador';
import { gerenciador, definirAnisotropia, carregarGLB } from './mundo/recursos';
import { montarQuarto } from './mundo/quarto';
import { Luzes } from './mundo/luzes';
import { montarFora, enfeitarFloresta, alturaTerreno } from './mundo/fora';
import { montarCasa, zonaDe } from './mundo/casa';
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
import { Humano } from './personagens/humano';
import { Pablo } from './jogo/pablo';
import { Bennet } from './monstros/bennet';
import { Chat } from './chat/chat';
import { IA } from './chat/ia';
import { Voz } from './chat/voz';
import { ChatHud } from './ui/chatHud';
import { Computador } from './pc/computador';
import { Webcam } from './pc/webcam';
import { Jogador } from './jogo/jogador';
import { MotorAudio } from './audio/motor';
import { Hud, painel, el } from './ui/hud';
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
  el<HTMLInputElement>('op-legenda').checked = o.legendas;
  el<HTMLSelectElement>('op-qualidade').value = o.qualidade;
  el<HTMLInputElement>('op-volume').value = String(o.volume);
  el<HTMLInputElement>('op-sens').value = String(o.sensibilidade);
  el<HTMLInputElement>('op-teste').checked = o.modoTeste;
  el<HTMLInputElement>('op-chat').checked = o.chatNaTela;
  el('teste-ajuda').classList.toggle('escondido', !o.modoTeste);
}

async function principal(): Promise<void> {
  const opcoes = carregarOpcoes();
  const preset = PRESETS[opcoes.qualidade];
  definirAnisotropia(preset.anisotropia);
  const canvas = el<HTMLCanvasElement>('tela3d');
  const barra = el('carregando-barra');
  const textoCarga = el('carregando-texto');
  gerenciador.onProgress = (_url, feitos, total) => { barra.style.width = `${Math.round((feitos / Math.max(1, total)) * 100)}%`; };

  const cena = new THREE.Scene();
  cena.background = new THREE.Color(0x020306);
  cena.fog = new THREE.FogExp2(0x05070b, 0.05);
  const jogador = new Jogador(canvas);
  jogador.sensibilidade = opcoes.sensibilidade;
  const rend = new Renderizador(canvas, opcoes.qualidade, cena, jogador.camera);
  const ajustarCamera = (): void => { jogador.camera.aspect = rend.aspecto; jogador.camera.updateProjectionMatrix(); };
  ajustarCamera();
  window.addEventListener('redimensionou', ajustarCamera);

  textoCarga.textContent = 'montando o quarto...';
  const quarto = await montarQuarto(cena);
  const luzes = new Luzes(cena, preset, quarto.abajur.posLuz);
  luzes.ligarMateriaisAbajur(quarto.abajur.cupula, quarto.abajur.lampada);
  cena.environment = luzes.criarAmbiente(rend.renderer);
  const fora = montarFora(cena, preset.arvores);
  const poeira = new Poeira(cena, preset.poeira, quarto.abajur.posLuz);
  // o resto da casa (corredor, banheiro, sala, telhado) e a floresta da fuga
  textoCarga.textContent = 'abrindo a casa...';
  const mundo = jogador.mundo;
  mundo.chao = (x, z) => (zonaDe(x, z) === 'fora' ? Math.max(0, alturaTerreno(x, z)) : 0);
  mundo.circulos = fora.troncos;
  const casa = await montarCasa(cena, quarto, mundo);
  await enfeitarFloresta(fora, Math.round(preset.arvores * 1.6));
  const nav = new Navegacao(mundo, casa.portas);
  // lanterna do celular (tecla F)
  const lanterna = new THREE.SpotLight(0xfff1dc, 0, 18, 0.42, 0.45, 1.6);
  lanterna.position.set(0.12, -0.12, 0);
  lanterna.target.position.set(0.12, -0.2, -3);
  lanterna.castShadow = opcoes.qualidade === 'alto' || opcoes.qualidade === 'ultra';
  lanterna.shadow.mapSize.set(512, 512);
  lanterna.shadow.camera.near = 0.2;
  jogador.camera.add(lanterna, lanterna.target);
  cena.add(jogador.camera);

  textoCarga.textContent = 'chamando o Pablo...';
  const [hPablo, hBennet, hNeex, hGeraldo, hStef, gCavalo] = await Promise.all([
    Humano.carregar('personagens/pablo.glb', { camada: 1 }),
    Humano.carregar('personagens/bennet.glb', { camada: 0, rugosidadePele: 0.62 }),
    Humano.carregar('personagens/neex.glb', { camada: 0 }),
    Humano.carregar('personagens/geraldo.glb', { camada: 0 }),
    Humano.carregar('personagens/stef.glb', { camada: 0, tinge: new THREE.Color(0.93, 0.93, 0.96) }),
    carregarGLB('personagens/cavalo.glb'),
  ]);
  // olhos do Bennet: buracos pretos, sem brilho
  const olhoPreto = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.9, metalness: 0 });
  hBennet.raiz.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.name.startsWith('olhos')) (o as THREE.Mesh).material = olhoPreto; });
  cena.add(hPablo.raiz, hBennet.raiz, hNeex.raiz, hGeraldo.raiz, hStef.raiz);
  // a Stef sai de dentro da tela: o que fica atrás do vidro é cortado
  rend.renderer.localClippingEnabled = true;

  const audio = new MotorAudio();
  const pablo = new Pablo(hPablo);
  const bennet = new Bennet(hBennet, audio);
  const neex = new Neex(hNeex, audio);
  neex.adicionarLuz(cena);
  const geraldo = new Geraldo(hGeraldo, audio);
  geraldo.adicionarLuz(cena);
  mundo.circulos.push(geraldo.colisor);
  const stef = new Stef(hStef, audio);
  const cavalo = new Cavalo(gCavalo);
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

  const jogo = new Jogo({ rend, cena, quarto, luzes, fora, poeira, jogador, pablo, bennet, chat, pc, webcam, audio, hud, chatHud, voz, opcoes, casa, mundo, nav, neex, geraldo, stef, lanterna, cavalo, celular, qte, robloxo, dollzita, clipe, explosao });
  voz.aoFinal = (t) => { if (jogo.rodando && jogo.fim === 'nao') chat.jogadorEscreveu(t, true); };
  voz.aoMudar = () => { if (voz.estado === 'ouvindo') querMic = true; atualizarMic(); };
  // primeiro quadro (compila os shaders antes do jogador começar)
  textoCarga.textContent = 'ligando o PC...';
  pc.atualizar(0, 21 * 60 + 30);
  jogo.atualizar(0);
  webcam.render(rend.renderer, cena, 0, true);
  // o que começa escondido também precisa ter o shader pronto (senão trava quando aparece)
  cavalo.raiz.visible = true;
  cavalo.raiz.position.set(0, -40, 0);
  dollzita.raiz.visible = true;
  dollzita.raiz.position.set(2, -40, 0);
  explosao.raiz.visible = true;
  rend.renderer.compile(cena, jogador.camera);
  cavalo.raiz.visible = false;
  dollzita.raiz.visible = false;
  explosao.raiz.visible = false;
  // o mundo do ROBLOXO também (labirinto e boneca inclusos)
  robloxo.mostrarTudo();
  rend.renderer.compile(robloxo.cena, robloxo.camera);
  robloxo.reiniciar();
  rend.render(jogador.camera, 0);

  // ---------- telas ----------
  painel('carregando', false);
  preencherFormulario(opcoes);
  painel('inicio', true);
  el<HTMLSelectElement>('op-qualidade').addEventListener('change', (e) => {
    lerFormulario(opcoes);
    opcoes.qualidade = (e.target as HTMLSelectElement).value as Qualidade;
    salvarOpcoes(opcoes);
    textoCarga.textContent = 'trocando os gráficos...';
    painel('inicio', false);
    painel('carregando', true);
    window.setTimeout(() => location.reload(), 150);
  });
  el('op-teste').addEventListener('change', () => el('teste-ajuda').classList.toggle('escondido', !el<HTMLInputElement>('op-teste').checked));
  el('link-creditos').addEventListener('click', (e) => { e.preventDefault(); el('creditos-texto').innerHTML = CREDITOS; painel('creditos', true); });
  el('btn-fechar-creditos').addEventListener('click', () => painel('creditos', false));

  const travar = (): void => {
    const r = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
    if (r && typeof r.catch === 'function') r.catch(() => { /* o navegador pede um clique: o painel de pausa aparece */ });
  };
  let jogando = false;

  el('btn-comecar').addEventListener('click', async () => {
    lerFormulario(opcoes);
    salvarOpcoes(opcoes);
    hud.reduzirFlashes = opcoes.reduzirFlashes;
    hud.legendasLigadas = opcoes.legendas;
    chatHud.ligado = opcoes.chatNaTela;
    jogador.sensibilidade = opcoes.sensibilidade;
    travar();
    const botao = el<HTMLButtonElement>('btn-comecar');
    botao.disabled = true;
    botao.textContent = 'preparando o som...';
    await audio.iniciar(opcoes.volume);
    audio.volume = opcoes.volume;
    botao.disabled = false;
    botao.textContent = 'COMEÇAR A NOITE';
    painel('inicio', false);
    hud.mostrar(true);
    jogando = true;
    if (querMic && voz.estado === 'parado') voz.ligar();
    jogo.iniciarNoite();
  });

  const recomecar = (): void => {
    painel('derrota', false);
    painel('fim', false);
    painel('pausa', false);
    hud.mostrar(true);
    travar();
    audio.continuar();
    jogando = true;
    jogo.iniciarNoite();
  };
  el('btn-recomecar').addEventListener('click', recomecar);
  el('btn-de-novo').addEventListener('click', recomecar);
  el('btn-reiniciar').addEventListener('click', recomecar);
  el('btn-continuar').addEventListener('click', () => {
    painel('pausa', false);
    travar();
    audio.continuar();
  });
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
  const quadro = (agora?: number): void => {
    requestAnimationFrame(quadro);
    relogio.update(agora);
    const dt = Math.min(0.05, relogio.getDelta());
    if (teste.congelado) return;
    const pausado = !el('pausa').classList.contains('escondido');
    if (!pausado) {
      tempo += dt;
      jogo.atualizar(jogando ? dt : dt * 0.25);
      webcam.render(rend.renderer, cena, dt);
    }
    rend.render(jogador.camera, tempo);
  };
  quadro();
  // para testes automáticos
  (window as unknown as Record<string, unknown>).__lho = { teste, jogo, jogador, bennet, pablo, pc, chat, audio, hud, quarto, luzes, rend, cena, webcam, casa, mundo, neex, geraldo, stef, nav, fora, lanterna, cavalo, celular, qte, robloxo, dollzita, clipe, explosao };
}

principal().catch((e: unknown) => {
  console.error(e);
  el('carregando-texto').textContent = 'Não deu para carregar o jogo. Recarregue a página (F5). Detalhe: ' + String(e);
});
