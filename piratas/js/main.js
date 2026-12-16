// ============================================================
// Controle principal: telas, menu, customização e escolha de modo.
// ============================================================
import { NOME_DO_JOGO } from '../config/jogo.js';
import {
  TONS_PELE, CORPOS, CABELOS, CORES_CABELO, ROSTOS,
  CORES_ROUPA, CORES_SAPATO, CHAPEUS,
} from '../config/personagem.js';
import { carregarSave, salvarSave } from './armazenamento.js';
import { iniciarFundo } from './fundo.js';
import { criarPrevia } from './previa.js';
import { iniciarJogo } from './jogo.js';

const save = carregarSave();
const ap = save.aparencia;

// ---------- Nome do jogo ----------
document.title = NOME_DO_JOGO;
document.querySelectorAll('[data-nome-jogo]').forEach((el) => { el.textContent = NOME_DO_JOGO; });

// ---------- Telas ----------
const telas = [...document.querySelectorAll('.tela')];
function irPara(id) {
  telas.forEach((t) => t.classList.toggle('ativa', t.id === 'tela-' + id));
  if (id === 'custom') { previa.iniciar(); previa.mostrar(ap); } else previa.parar();
  if (id === 'modo') {
    document.getElementById('nome-modo').textContent = ap.nome;
    document.getElementById('entrar-sala-box').hidden = true;
    document.getElementById('aviso-modo').hidden = true;
  }
}

let previa, fundo;
try {
  fundo = iniciarFundo(document.getElementById('fundo'));
  previa = criarPrevia(document.getElementById('previa'));
  window.__previa = previa;
} catch (e) {
  // Sem WebGL: o menu continua funcionando, só sem os gráficos 3D.
  console.error(e);
  previa = { iniciar() {}, parar() {}, mostrar() {}, focar() {} };
  fundo = { parar() {}, retomar() {} };
  document.body.classList.add('sem-webgl');
}

// ---------- Customização ----------
// Cada aba tem grupos de opções: 'cores' (bolinhas) ou 'lista' (botões).
const ABAS = [
  { id: 'corpo', nome: 'Corpo', foco: 'corpo', grupos: [
    { chave: 'tomPele', titulo: 'Tom de pele', tipo: 'cores', opcoes: TONS_PELE, livre: false },
    { chave: 'corpo', titulo: 'Tipo de corpo', tipo: 'lista',
      // o corpo bloqueado só aparece depois de resgatado no Codebreaker
      opcoes: () => CORPOS.filter((c) => !c.bloqueado || save.desbloqueios.corpos.includes(c.id)) },
  ]},
  { id: 'cabelo', nome: 'Cabelo', foco: 'rosto', grupos: [
    { chave: 'cabelo', titulo: 'Estilo', tipo: 'lista', opcoes: CABELOS },
    { chave: 'corCabelo', titulo: 'Cor do cabelo', tipo: 'cores', opcoes: CORES_CABELO, livre: true },
  ]},
  { id: 'rosto', nome: 'Rosto', foco: 'rosto', grupos: [
    { chave: 'rosto', titulo: 'Expressão', tipo: 'lista', opcoes: ROSTOS },
  ]},
  { id: 'roupas', nome: 'Roupas', foco: 'corpo', grupos: [
    { chave: 'corCamisa', titulo: 'Camisa', tipo: 'cores', opcoes: CORES_ROUPA, livre: true },
    { chave: 'corCalca', titulo: 'Calça', tipo: 'cores', opcoes: CORES_ROUPA, livre: true },
    { chave: 'corSapato', titulo: 'Sapato', tipo: 'cores', opcoes: CORES_SAPATO, livre: true },
  ]},
  { id: 'chapeu', nome: 'Chapéu', foco: 'rosto', grupos: [
    { chave: 'chapeu', titulo: 'Chapéu', tipo: 'lista', opcoes: CHAPEUS },
    { chave: 'corChapeu', titulo: 'Cor do chapéu', tipo: 'cores', opcoes: CORES_ROUPA, livre: true, nota: 'Não vale para o chapéu de palha' },
  ]},
];
let abaAtual = ABAS[0];

function mudou() {
  salvarSave(save);
  previa.mostrar(ap);
}

function desenharAbas() {
  const caixa = document.getElementById('abas');
  caixa.innerHTML = '';
  for (const aba of ABAS) {
    const b = document.createElement('button');
    b.className = 'aba' + (aba === abaAtual ? ' ativa' : '');
    b.textContent = aba.nome;
    b.setAttribute('role', 'tab');
    b.onclick = () => { abaAtual = aba; previa.focar(aba.foco); desenharAbas(); desenharOpcoes(); };
    caixa.appendChild(b);
  }
}

function desenharOpcoes() {
  const caixa = document.getElementById('opcoes-aba');
  caixa.innerHTML = '';
  for (const g of abaAtual.grupos) {
    const bloco = document.createElement('div');
    bloco.className = 'grupo';
    const t = document.createElement('h3');
    t.textContent = g.titulo;
    bloco.appendChild(t);
    const linha = document.createElement('div');
    linha.className = g.tipo === 'cores' ? 'cores' : 'lista';

    if (g.tipo === 'cores') {
      for (const cor of g.opcoes) {
        const b = document.createElement('button');
        b.className = 'bolinha' + (ap[g.chave].toLowerCase() === cor ? ' sel' : '');
        b.style.background = cor;
        b.setAttribute('aria-label', 'Cor ' + cor);
        b.onclick = () => { ap[g.chave] = cor; mudou(); desenharOpcoes(); };
        linha.appendChild(b);
      }
      if (g.livre) { // seletor de cor personalizada
        const rotulo = document.createElement('label');
        rotulo.className = 'bolinha livre' + (g.opcoes.includes(ap[g.chave]) ? '' : ' sel');
        rotulo.title = 'Cor personalizada';
        const inp = document.createElement('input');
        inp.type = 'color';
        inp.value = ap[g.chave];
        inp.oninput = () => { ap[g.chave] = inp.value; mudou(); };
        inp.onchange = () => desenharOpcoes();
        rotulo.appendChild(inp);
        linha.appendChild(rotulo);
      }
    } else {
      const opcoes = typeof g.opcoes === 'function' ? g.opcoes() : g.opcoes;
      for (const o of opcoes) {
        const b = document.createElement('button');
        b.className = 'opcao' + (ap[g.chave] === o.id ? ' sel' : '');
        b.textContent = o.nome;
        b.onclick = () => { ap[g.chave] = o.id; mudou(); desenharOpcoes(); };
        linha.appendChild(b);
      }
    }
    bloco.appendChild(linha);
    if (g.nota) {
      const n = document.createElement('p');
      n.className = 'nota';
      n.textContent = g.nota;
      bloco.appendChild(n);
    }
    caixa.appendChild(bloco);
  }
}

const campoNome = document.getElementById('campo-nome');
campoNome.value = ap.nome;
campoNome.addEventListener('input', () => {
  ap.nome = campoNome.value.replace(/[<>]/g, '').slice(0, 14);
  document.getElementById('erro-nome').hidden = true;
  salvarSave(save);
});

function aleatorio() {
  const sorteia = (l) => l[Math.floor(Math.random() * l.length)];
  const lista = (l) => sorteia(typeof l === 'function' ? l() : l).id;
  ap.tomPele = sorteia(TONS_PELE);
  ap.corpo = lista(ABAS[0].grupos[1].opcoes);
  ap.cabelo = lista(CABELOS);
  ap.corCabelo = sorteia(CORES_CABELO);
  ap.rosto = lista(ROSTOS);
  ap.corCamisa = sorteia(CORES_ROUPA);
  ap.corCalca = sorteia(CORES_ROUPA);
  ap.corSapato = sorteia(CORES_SAPATO);
  ap.chapeu = lista(CHAPEUS);
  ap.corChapeu = sorteia(CORES_ROUPA);
  mudou();
  desenharOpcoes();
}

// ---------- Sair ----------
function sair() {
  window.close(); // só funciona se a aba foi aberta por script
  setTimeout(() => irPara('obrigado'), 250);
}

// ---------- Escolha do modo (o modo online ainda não existe) ----------
const SEM_ONLINE = 'O modo online ainda não está disponível. Por enquanto, jogue sozinho!';
function aviso(texto) {
  const el = document.getElementById('aviso-modo');
  el.textContent = texto;
  el.hidden = false;
}

// ---------- Ações dos botões ----------
const acoes = {
  jogar: () => irPara('custom'),
  opcoes: () => irPara('opcoes'),
  sair,
  menu: () => irPara('menu'),
  custom: () => irPara('custom'),
  solo: () => {
    salvarSave(save);
    fundo.parar();
    document.getElementById('app').hidden = true;
    iniciarJogo(save, () => { // ao sair do jogo, volta para o menu
      fundo.retomar();
      document.getElementById('app').hidden = false;
      irPara('menu');
    }, (msg) => { // o personagem não carregou: fica na escolha do modo, com o aviso
      fundo.retomar();
      document.getElementById('app').hidden = false;
      aviso(msg);
    });
  },
  'criar-sala': () => aviso(SEM_ONLINE),
  'entrar-sala': () => {
    const box = document.getElementById('entrar-sala-box');
    box.hidden = !box.hidden;
    if (!box.hidden) document.getElementById('codigo-sala').focus();
  },
  'confirmar-entrar': () => {
    if (!document.getElementById('codigo-sala').value.trim()) return aviso('Digite o código da sala.');
    aviso(SEM_ONLINE);
  },
};
document.addEventListener('click', (e) => {
  const alvo = e.target.closest('[data-acao]');
  if (alvo && acoes[alvo.dataset.acao]) acoes[alvo.dataset.acao]();
});

document.getElementById('btn-aleatorio').onclick = aleatorio;
document.getElementById('btn-continuar').onclick = () => {
  ap.nome = ap.nome.trim();
  if (!ap.nome) {
    document.getElementById('erro-nome').hidden = false;
    campoNome.focus();
    return;
  }
  salvarSave(save);
  irPara('modo');
};

desenharAbas();
desenharOpcoes();
