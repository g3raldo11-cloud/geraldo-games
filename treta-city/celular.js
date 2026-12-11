'use strict';
/* TRETA CITY: o celular do B3NNY (tecla C ou o botão 📱). O jogo continua rolando com ele aberto, como na rua.
   Apps: Mapa (GPS com a rota pelas ruas), Banco (saldo, extrato, PIX, caixa 24h), Contatos (ligar), Mensagens, Corres (missões),
   Câmera (selfie, poses e filtros), Galeria, Bafo (a rede social de Perdizes), Corrida (táxi), Garagem (o Tonhão traz o carro
   e o Feirão vende), Raio-X (scanner de carro), Status, Rádio (música feita na hora) e Ajustes. */

const CEL={app:null,dados:{},pilha:[],msgs:{},lidas:{},fotos:[],posts:[],pid:0,novosB:0,seg:44,papel:0,toque:true,radio:1,fone:false,
  st:{pe:0,carro:0,roubados:0,assaltos:0,corres:0,ganho:0,presos:0,mortes:0,maxEst:0,fotos:0,tempo:0},
  mapa:{x:0,z:0,zoom:1.2,segue:true},lig:null,timers:[],notas:[],notaT:0,ultX:null,ultZ:null,filler:60,maeDia:0,vivoT:0,pizzaT:0};
const PAPEIS=['linear-gradient(160deg,#ffd21f 0%,#e2362b 100%)','linear-gradient(160deg,#1c5fb0 0%,#0d0c10 100%)','linear-gradient(160deg,#2f8f3a 0%,#0d0c10 100%)',
  'linear-gradient(160deg,#7a3fa0 0%,#e2362b 100%)','radial-gradient(circle at 30% 20%,#3a3a44 0%,#0d0c10 80%)'];
const APPS=[['mapa','Mapa','🗺️','#2f8f3a'],['banco','Banco','🏦','#1c5fb0'],['contatos','Contatos','📞','#3fae49'],['msg','Mensagens','💬','#2a9df4'],
  ['corres','Corres','🎒','#b8741f'],['camera','Câmera','📷','#4a4a52'],['galeria','Galeria','🖼️','#7a3fa0'],['bafo','Bafo','🔥','#e2362b'],
  ['corrida','Corrida','🚕','#c9930f'],['garagem','Garagem','🚗','#d8620f'],['raiox','Raio-X','🔍','#0d8f8f'],['status','Status','📊','#5a5f66'],
  ['radio','Rádio','📻','#c9184a'],['ajustes','Ajustes','⚙️','#3a3a42']];
// os números são de mentira (do jogo)
const CONTATOS=[
  {id:'bigode',nome:'Bigode',num:'(11) 9 0044-4444',av:'🥸',cor:'#5a3a1a',desc:'O patrão. Liga pra ele pra pegar um corre.'},
  {id:'mae',nome:'Mãe',num:'(11) 9 0101-2020',av:'👩',cor:'#c9184a'},
  {id:'tonhao',nome:'Tonhão Mecânico',num:'(11) 9 0033-2211',av:'🔧',cor:'#c9930f',desc:'Leva o carro da sua garagem até você (R$ 100).'},
  {id:'taxi',nome:'Táxi Perdizes',num:'(11) 9 0070-1010',av:'🚕',cor:'#d8a21c',desc:'Corrida rápida pra qualquer lugar.'},
  {id:'pizza',nome:'Pizzaria do Giga',num:'(11) 9 0050-5050',av:'🍕',cor:'#d8461f',desc:'Calabresa em 30 segundos. Enche a vida.'},
  {id:'policia',nome:'Polícia',num:'190',av:'🚓',cor:'#1d3f8f'},
  {id:'edilaine',nome:'Edilaine',num:'(11) 9 0081-2020',av:'💅',cor:'#7a3fa0'},
  {id:'pedrin',nome:'Pedrin',num:'(11) 9 0062-3030',av:'🧢',cor:'#2f8f3a'},
  {id:'souza',nome:'Souza',num:'(11) 9 0047-4040',av:'💪',cor:'#b3121b'},
  {id:'geraldo',nome:'Geraldo',num:'(11) 9 0090-5050',av:'🍔',cor:'#d8620f'},
];
const contato=id=>CONTATOS.find(c=>c.id===id)||CONTATOS[0];
const posJog=()=>PL.veic?{x:PL.veic.x,z:PL.veic.z}:{x:PL.x,z:PL.z};
const kmTxt=m=>m<1000?Math.round(m)+' m':(m/1000).toFixed(1).replace('.',',')+' km';
const numTxt=n=>n<1000?String(Math.round(n)):n<1e6?(n/1000).toFixed(1).replace('.',',').replace(',0','')+' mil':(n/1e6).toFixed(1).replace('.',',')+' mi';
function depois(seg,fn){CEL.timers.push({t:seg,fn});}   // cronômetro em tempo de jogo (para na pausa)

/* ===== abrir, fechar e navegar ===== */
function abreCel(app,dados){
  if(G.st!=='jogo'||PL.morto||G.preso)return;
  if(G.foto)fechaFoto();
  G.cel=true;K.clear();IN.fogo=IN.mira=IN.acao=false;if(document.pointerLockElement)document.exitPointerLock();
  $('cel').classList.remove('esc');document.body.classList.add('celOn');bip(1046,1046,.05,'sine',.05);
  CEL.pilha=[];CEL.app=null;if(app)abreApp(app,dados);else desenhaCel();
}
function fechaCel(trava){
  if(CEL.lig)desliga(true);
  G.cel=false;$('cel').classList.add('esc');document.body.classList.remove('celOn');CEL.app=null;CEL.pilha=[];
  if(trava&&!TOQUE&&!semTrava&&G.st==='jogo'){try{const p=cvEl.requestPointerLock();if(p&&p.catch)p.catch(()=>{});}catch(e){}}
}
function alternaCel(trava){if(G.cel)fechaCel(trava);else abreCel();}
function abreApp(id,dados){if(CEL.app)CEL.pilha.push([CEL.app,CEL.dados]);CEL.app=id;CEL.dados=dados||{};if(id==='bafo')CEL.novosB=0;desenhaCel();}
function celVolta(){if(CEL.lig){desliga();return;}if(CEL.pilha.length){const [a,d]=CEL.pilha.pop();CEL.app=a;CEL.dados=d;desenhaCel();}else if(CEL.app){CEL.app=null;desenhaCel();}else fechaCel(true);}
function desenhaCel(){
  const t=$('celTela'),f=CEL.app?TELAS[CEL.app]:telaHome;t.innerHTML=f(CEL.dados)||'';t.scrollTop=0;
  t.className=CEL.app?'app-'+CEL.app:'home';$('celHora').textContent=horaTxt();
  if(CEL.app==='mapa')ligaMapaCel();
  if(CEL.app==='conversa'){const c=t.querySelector('.cConv');if(c)t.scrollTop=t.scrollHeight;}
}
const redesenha=(...apps)=>{if(G.cel&&(!apps.length||apps.includes(CEL.app)))desenhaCel();};
const topo=(tit,cor)=>`<div class="cTopo" style="background:${cor}"><button class="cVolta" data-a="volta" aria-label="Voltar">‹</button><b>${tit}</b></div>`;

/* ===== notificação (aparece em cima da tela e no botão do celular) ===== */
function notifica(ic,tit,txt,app,dados){
  CEL.notas.push({ic,tit,txt,app,dados});
  if(CEL.toque&&CFG.som){bip(1318,1318,.07,'sine',.07);bip(1760,1760,.12,'sine',.06,.09);}
}
function notaUpd(dt){
  const n=$('celNota');
  if(CEL.notaT>0){CEL.notaT-=dt;if(CEL.notaT<=0)n.classList.remove('on');return;}
  if(!CEL.notas.length)return;const a=CEL.notas.shift();
  n.innerHTML=`<i>${a.ic}</i><span><b>${a.tit}</b>${a.txt}</span>`;n.dataset.app=a.app||'';n._dados=a.dados||{};n.classList.add('on');CEL.notaT=CEL.notas.length>1?2.2:a.txt.length>60?5:3.8;
}
$('celNota').addEventListener('click',()=>{const n=$('celNota');n.classList.remove('on');CEL.notaT=0;if(n.dataset.app)abreCel(n.dataset.app,n._dados);else abreCel();});

/* ===== mensagens ===== */
function mensagem(id,t,eu){
  const L=CEL.msgs[id]||(CEL.msgs[id]=[]);L.push({t,h:horaTxt(),eu:!!eu});if(L.length>30)L.splice(0,L.length-30);
  if(eu){CEL.lidas[id]=L.length;}else{const c=contato(id);if(G.cel&&CEL.app==='conversa'&&CEL.dados.id===id)CEL.lidas[id]=L.length;else notifica(c.av,c.nome,t,'conversa',{id});}
  redesenha('msg','conversa');
}
const naoLidasDe=id=>Math.max(0,(CEL.msgs[id]||[]).length-(CEL.lidas[id]||0));
const naoLidas=()=>Object.keys(CEL.msgs).reduce((a,id)=>a+naoLidasDe(id),0);

/* ===== GPS: destino (do mapa ou do corre) e a rota pelas ruas ===== */
const GPS={alvo:null,rota:null,rT:0};
function gpsPara(x,z,nome,missao){GPS.alvo={x,z,nome:nome||'Destino',missao:!!missao};GPS.rT=0;GPS.rota=null;}
function gpsTira(){GPS.alvo=null;GPS.rota=null;}
function rotaAte(p,a){
  const n0=noPerto(p.x,p.z),n1=noPerto(a.x,a.z);if(n0===n1)return [[p.x,p.z],[a.x,a.z]];
  const r=rotaNos(n0,n1);if(!r)return [[p.x,p.z],[a.x,a.z]];
  const N=i=>NOS[r[i]],d=(q,x,z)=>Math.hypot(q.x-x,q.z-z);
  if(r.length>2&&d(N(1),p.x,p.z)<d(N(0),N(1).x,N(1).z))r.shift();   // não volta pro cruzamento de trás
  if(r.length>2&&d(N(r.length-2),a.x,a.z)<d(N(r.length-1),N(r.length-2).x,N(r.length-2).z))r.pop();
  const pts=[[p.x,p.z]];for(const n of r)pts.push([NOS[n].x,NOS[n].z]);pts.push([a.x,a.z]);return pts;
}
function gpsUpd(dt){
  if(!GPS.alvo)return;const p=posJog(),d=Math.hypot(p.x-GPS.alvo.x,p.z-GPS.alvo.z);
  if(!GPS.alvo.missao&&d<(PL.veic?16:8)){aviso('VOCÊ CHEGOU: '+GPS.alvo.nome.toUpperCase(),2.5);SFX.item();gpsTira();return;}
  if((GPS.rT-=dt)<=0){GPS.rT=1;GPS.rota=d<28?[[p.x,p.z],[GPS.alvo.x,GPS.alvo.z]]:rotaAte(p,GPS.alvo);}
}
// a coluna de luz no lugar do destino (amarela no corre, roxa no destino do mapa)
const MARCA=(()=>{const m=new THREE.MeshBasicMaterial({color:0xffd21f,transparent:true,opacity:.26,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide});
  const g=new THREE.Group(),cil=new THREE.Mesh(new THREE.CylinderGeometry(.85,.85,30,20,1,true),m);cil.position.y=15;
  const an=new THREE.Mesh(new THREE.RingGeometry(1.05,1.45,32).rotateX(-PI/2),new THREE.MeshBasicMaterial({color:0xffd21f,transparent:true,opacity:.7,depthWrite:false,side:THREE.DoubleSide}));an.position.y=.07;
  g.add(cil,an);g.visible=false;scene.add(g);return {g,m,an};})();
function marcaUpd(){
  const a=GPS.alvo;MARCA.g.visible=!!a;if(!a)return;
  const cor=a.missao?0xffd21f:0xd34cff;MARCA.m.color.setHex(cor);MARCA.an.material.color.setHex(cor);
  MARCA.g.position.set(a.x,chaoEm(a.x,a.z),a.z);MARCA.m.opacity=.2+Math.sin(G.t*4)*.07;const s=1+Math.sin(G.t*3)*.08;MARCA.an.scale.set(s,1,s);
}
const maisPerto=(L,x,z)=>{let b=null,bd=1e18;for(const o of L){const d=(o.x-x)**2+(o.z-z)**2;if(d<bd){bd=d;b=o;}}return b;};
function destinos(){
  const p=posJog(),L=[];
  if(CASA.L){const c=portaCasa();L.push({ic:'🏠',nome:'Casa',x:c.x,z:c.z});}
  if(typeof M!=='undefined'&&M&&M.alvo)L.push({ic:'🎒',nome:'Corre: '+M.alvo.nome,x:M.alvo.x,z:M.alvo.z,missao:true});
  const loja=(filtro,ic,nome)=>{const l=maisPerto(LOJAS.filter(filtro),p.x,p.z);if(l&&l.sai)L.push({ic,nome,x:l.sai.x,z:l.sai.z});};
  loja(l=>l.tipo==='armas','🔫','Loja de armas');loja(l=>l.tipo==='oficina','🔧','Oficina');
  const a=maisPerto(ATMS,p.x,p.z);if(a)L.push({ic:'🏧',nome:'Caixa 24h',x:a.ix,z:a.iz});
  loja(l=>/^merc/.test(l.id),'🛒','Mercado');loja(l=>/^lanch/.test(l.id),'🍔','Lanchonete');loja(l=>/^posto/.test(l.id),'⛽','Posto');
  loja(l=>l.tipo==='hospital','🏥','Pronto-socorro');loja(l=>l.tipo==='delegacia','🚓','Delegacia');
  L.push({ic:'🏙️',nome:'Centro',x:2,z:-13});
  return L;
}

/* ===== tela inicial ===== */
function telaHome(){
  const badge=id=>{const n=id==='msg'?naoLidas():id==='bafo'?CEL.novosB:id==='corres'&&typeof corresTemNovo==='function'&&corresTemNovo()?'!':0;return n?`<em>${n}</em>`:'';};
  return `<div class="cHome" style="background:${PAPEIS[CEL.papel]||PAPEIS[0]}"><div class="cRel">${horaTxt()}<small>Dia ${diaJogo()} · ${bairroDe(PL.x,PL.z)}</small></div>
  <div class="cGrade">${APPS.map(([id,nome,ic,cor])=>`<button class="cApp" data-a="app" data-v="${id}"><i style="background:${cor}">${ic}${badge(id)}</i><span>${nome}</span></button>`).join('')}</div></div>`;
}
const TELAS={};

/* ===== Mapa ===== */
TELAS.mapa=()=>`${topo('MAPA','#2f8f3a')}<div class="cMapa"><canvas id="cMapaC" width="560" height="520" aria-label="Mapa de Perdizes: toque pra marcar destino"></canvas>
  <div class="cMapaBt"><button data-a="zoom" data-v="1" aria-label="Aproximar">+</button><button data-a="zoom" data-v="-1" aria-label="Afastar">−</button><button data-a="centra" aria-label="Centralizar">◎</button></div></div>
  <p class="cDica">${GPS.alvo?'Indo pra: <b>'+GPS.alvo.nome+'</b>':'Toque no mapa pra marcar um destino.'}</p>
  ${GPS.alvo?'<button class="cBt cVerm" data-a="gpsTira">TIRAR DESTINO</button>':''}
  <div class="cLista">${destinos().map((d,i)=>{const p=posJog();return `<button class="cItem" data-a="gps" data-v="${i}"><i>${d.ic}</i><span>${d.nome}<small>${kmTxt(Math.hypot(d.x-p.x,d.z-p.z))}</small></span></button>`;}).join('')}</div>`;
function ligaMapaCel(){
  const cv=$('cMapaC');if(!cv)return;CEL.mapa.segue=true;let arr=null;
  const pos=e=>{const r=cv.getBoundingClientRect();return [(e.clientX-r.left)*cv.width/r.width,(e.clientY-r.top)*cv.height/r.height];};
  cv.addEventListener('pointerdown',e=>{e.preventDefault();cv.setPointerCapture(e.pointerId);arr={p:pos(e),mov:0};});
  cv.addEventListener('pointermove',e=>{if(!arr)return;const p=pos(e),dx=p[0]-arr.p[0],dy=p[1]-arr.p[1];arr.mov+=Math.abs(dx)+Math.abs(dy);arr.p=p;
    if(arr.mov>12){CEL.mapa.segue=false;CEL.mapa.x-=dx/CEL.mapa.zoom;CEL.mapa.z-=dy/CEL.mapa.zoom;}});
  cv.addEventListener('pointerup',e=>{if(!arr)return;const p=pos(e),m=CEL.mapa;if(arr.mov<=12){const x=m.x+(p[0]-cv.width/2)/m.zoom,z=m.z+(p[1]-cv.height/2)/m.zoom;
    if(Math.max(Math.abs(x),Math.abs(z))<WM-5){gpsPara(x,z,'Destino marcado');SFX.item();desenhaCel();}}arr=null;});
  cv.addEventListener('wheel',e=>{e.preventDefault();CEL.mapa.zoom=clamp(CEL.mapa.zoom*(e.deltaY<0?1.25:.8),.3,4);},{passive:false});
}
function desenhaMapaCel(){
  const cv=$('cMapaC');if(!cv)return;const c=cv.getContext('2d'),W=cv.width,H=cv.height,m=CEL.mapa,p=posJog(),k=m.zoom;
  if(m.segue){m.x=p.x;m.z=p.z;}
  c.setTransform(1,0,0,1,0,0);c.fillStyle='#46573a';c.fillRect(0,0,W,H);
  c.setTransform(k,0,0,k,W/2-m.x*k,H/2-m.z*k);c.imageSmoothingEnabled=true;
  for(const F of [SATW,SAT])if(F)c.drawImage(F.c,F.x0,F.z0,F.c.width/F.ppm,F.c.height/F.ppm);
  if(GPS.rota){c.lineJoin='round';c.lineCap='round';c.beginPath();GPS.rota.forEach(([x,z],i)=>i?c.lineTo(x,z):c.moveTo(x,z));
    c.strokeStyle='#0d0c10';c.lineWidth=9/k;c.stroke();c.strokeStyle=GPS.alvo&&GPS.alvo.missao?'#ffd21f':'#d34cff';c.lineWidth=5.5/k;c.stroke();}
  c.setTransform(1,0,0,1,0,0);
  const ic=(x,z,cor,txt,t=11)=>{const px=W/2+(x-m.x)*k,pz=H/2+(z-m.z)*k;if(px<-20||pz<-20||px>W+20||pz>H+20)return;c.fillStyle='#0d0c10';c.fillRect(px-t,pz-t,t*2,t*2);c.fillStyle=cor;c.fillRect(px-t+2,pz-t+2,t*2-4,t*2-4);
    c.fillStyle='#0d0c10';c.font=`700 ${Math.round(t*1.4)}px Oswald,Arial`;c.textAlign='center';c.textBaseline='middle';c.fillText(txt,px,pz+1);};
  for(const L of LOJAS)ic(L.x,L.z,{roubo:'#5dff6a',armas:'#ff3b3b',oficina:'#ffd21f',hospital:'#ffffff',delegacia:'#4a8bff'}[L.tipo],{roubo:'$',armas:'A',oficina:'O',hospital:'+',delegacia:'D'}[L.tipo],9);
  if(k>.9)for(const A of ATMS)ic(A.x,A.z,'#5dc8ff','$',7);
  if(CASA.L)ic(CASA.L.x,CASA.L.z,'#ffd21f','⌂',12);
  if(GPS.alvo)ic(GPS.alvo.x,GPS.alvo.z,GPS.alvo.missao?'#ffd21f':'#d34cff',GPS.alvo.missao?'!':'X',12);
  // o B3NNY (seta)
  const px=W/2+(p.x-m.x)*k,pz=H/2+(p.z-m.z)*k,h=PL.veic?PL.veic.h:PL.h;c.save();c.translate(px,pz);c.rotate(-h+PI);
  c.fillStyle='#ffd21f';c.strokeStyle='#0d0c10';c.lineWidth=3;c.beginPath();c.moveTo(0,-16);c.lineTo(-11,11);c.lineTo(0,5);c.lineTo(11,11);c.closePath();c.fill();c.stroke();c.restore();
  c.fillStyle='#ffd21f';c.font='700 22px Oswald,Arial';c.textAlign='center';c.textBaseline='top';c.fillText('N',W/2,8);
}

/* ===== Banco ===== */
const noCaixa=()=>caixaPerto(PL.x,PL.z,3)||(CASA.L&&emCasa());
TELAS.banco=d=>{const cx=d.caixa&&noCaixa();
  return `${topo('BANCO PERDIZES','#1c5fb0')}<div class="cSaldo"><small>SALDO NA CONTA</small><b>${reais(PL.banco)}</b><span>Na carteira: ${reais(PL.grana)}</span></div>
  ${cx?`<div class="cGrupo"><small>${emCasa()?'COMPUTADOR DE CASA':'CAIXA 24H'}</small>
    <div class="cLin">${[100,500].map(v=>`<button class="cBt" data-a="dep" data-v="${v}" ${PL.grana<1?'disabled':''}>DEPOSITAR ${reais(v)}</button>`).join('')}<button class="cBt" data-a="dep" data-v="tudo" ${PL.grana<1?'disabled':''}>DEPOSITAR TUDO</button></div>
    <div class="cLin">${[100,500].map(v=>`<button class="cBt" data-a="saq" data-v="${v}" ${PL.banco<1?'disabled':''}>SACAR ${reais(v)}</button>`).join('')}<button class="cBt" data-a="saq" data-v="tudo" ${PL.banco<1?'disabled':''}>SACAR TUDO</button></div></div>`
  :`<p class="cDica">Depositar e sacar: num caixa 24h (quadradinho azul no mapa) ou no computador da sua casa. Dinheiro na conta não se perde quando você morre ou é preso, e as lojas aceitam cartão.</p>`}
  <div class="cLin"><button class="cBt" data-a="app" data-v="pix">💠 FAZER PIX</button></div>
  <div class="cGrupo"><small>EXTRATO</small>${BANCO.ext.length?BANCO.ext.map(e=>`<div class="cExt"><span>${e.d}<small>${e.h}</small></span><b class="${e.v<0?'neg':''}">${e.v<0?'−':'+'} ${reais(Math.abs(e.v))}</b></div>`).join(''):'<p class="cDica">Nada ainda.</p>'}</div>`;};
TELAS.pix=()=>`${topo('PIX','#1c5fb0')}<p class="cDica">Saldo: <b>${reais(PL.banco)}</b>. Escolha pra quem e quanto.</p>
  <div class="cLista">${CONTATOS.filter(c=>c.id!=='policia').map(c=>`<div class="cItem"><i style="background:${c.cor}">${c.av}</i><span>${c.nome}</span>${[20,100].map(v=>`<button class="cMini" data-a="pix" data-v="${c.id}|${v}" ${PL.banco<v?'disabled':''}>${reais(v)}</button>`).join('')}</div>`).join('')}</div>`;
const RESP_PIX={bigode:'Tá me pagando pra quê, maluco? 😂 Guarda isso.',mae:'Ai filho, não precisava! Vou comprar um bolo ❤️',tonhao:'Valeu, B3NNY! Próxima entrega é por minha conta 🔧',
  taxi:'Obrigado pela gorjeta! 🚕',pizza:'Valeu pela gorjeta! A próxima vai com borda recheada 🍕',edilaine:'Ahhh obrigada!! Vou fazer a unha 💅',pedrin:'Valeu mano!! Vou comprar uma bola nova ⚽',
  souza:'Valeu! Vai pra whey 💪',geraldo:'Opa! Já virou pastel 🥟'};

/* ===== Contatos e ligações ===== */
TELAS.contatos=()=>`${topo('CONTATOS','#3fae49')}<div class="cLista">${CONTATOS.map(c=>`<button class="cItem" data-a="contato" data-v="${c.id}"><i style="background:${c.cor}">${c.av}</i><span>${c.nome}<small>${c.num}</small></span></button>`).join('')}</div>`;
TELAS.contato=d=>{const c=contato(d.id);return `${topo(c.nome,c.cor)}<div class="cPerfil"><i style="background:${c.cor}">${c.av}</i><b>${c.nome}</b><span>${c.num}</span></div>
  <div class="cLin"><button class="cBt cVerde" data-a="liga" data-v="${c.id}">📞 LIGAR</button><button class="cBt" data-a="conversa" data-v="${c.id}">💬 MENSAGENS</button></div>${c.desc?`<p class="cDica">${c.desc}</p>`:''}`;};
TELAS.ligacao=d=>{const c=contato(d.id),L=CEL.lig;return `<div class="cLig" style="background:linear-gradient(180deg,${c.cor} 0%,#0d0c10 75%)"><i>${c.av}</i><b>${c.nome}</b><span>${L&&L.at?'em ligação':'chamando...'}</span>
  <div class="cFalas">${(L?L.falas:[]).map(f=>`<p class="${f.eu?'eu':''}">${f.t}</p>`).join('')}</div>
  <div class="cOps">${L&&L.at&&!L.fim?L.ops.map((o,i)=>`<button class="cBt" data-a="op" data-v="${i}">${o.t}</button>`).join(''):''}</div>
  <button class="cDesliga" data-a="desliga" aria-label="Desligar">✆</button></div>`;};
function liga(id){
  CEL.lig={id,at:false,falas:[],ops:[],fim:false};abreApp('ligacao',{id});
  if(CFG.som)for(let i=0;i<2;i++){bip(440,440,.35,'sine',.05,i*.7);bip(480,480,.35,'sine',.05,i*.7);}
  depois(1.3,()=>{const L=CEL.lig;if(!L||L.id!==id)return;L.at=true;(ROTEIRO[id]||ROTEIRO.amigo)(L,id);redesenha('ligacao');});
}
function fala(L,t){L.falas.push({t});}
function fimLig(L,seg=2.2){L.fim=true;L.ops=[];depois(seg,()=>{if(CEL.lig===L)desliga();});}
function desliga(silencio){const L=CEL.lig;CEL.lig=null;if(!silencio&&G.cel&&CEL.app==='ligacao')celVolta();}
const op=(t,f)=>({t,f});
const ROTEIRO={
  bigode(L){
    if(typeof missaoAtiva!=='function'){fala(L,'Alô?');fimLig(L);return;}
    if(missaoAtiva()){fala(L,'Tá no meio do corre, B3NNY! Foco no serviço.');L.ops=[op('Tá bom',()=>fimLig(L,1))];return;}
    const h=proximaHistoria();
    if(h){fala(L,'Fala, B3NNY. Tenho um corre pra você: '+h.nome.toUpperCase()+'. Paga '+reais(h.pago)+'. Topa?');
      L.ops=[op('Bora!',()=>{fala(L,'Fechou. Te mandei tudo por mensagem e marquei no GPS.');fimLig(L);depois(2.4,()=>comecaHistoria());}),op('Agora não',()=>{fala(L,'Tranquilo. Quando quiser, me liga.');fimLig(L);})];}
    else{fala(L,'Corre grande agora não tem. Mas tem entrega rápida, quer?');
      L.ops=[op('Quero',()=>{fala(L,'Então anota aí. Te mando o endereço.');fimLig(L);depois(2.4,()=>comecaEntrega());}),op('Hoje não',()=>{fala(L,'Suave.');fimLig(L);})];}
  },
  mae(L){
    fala(L,escolhe(['Oi meu filho! Tá se alimentando direito?','Filho! Volta cedo hoje, viu? A rua tá perigosa.','Oi amor da mãe! Arrumou um emprego decente?','Alô? Filho? Tô vendo novela, fala rápido.']));
    if(diaJogo()>CEL.maeDia){CEL.maeDia=diaJogo();fala(L,'Te mandei um PIX pro lanche, viu? ❤️');depois(1.5,()=>recebePix(50,'Mãe'));}
    L.ops=[op('Te amo, mãe ❤️',()=>{fala(L,'Também te amo! Se cuida, viu?');fimLig(L);}),op('Tchau, mãe',()=>{fala(L,'Tchau, juízo!');fimLig(L);})];
  },
  tonhao(L){
    fala(L,'Oficina do Tonhão, fala!');
    if(!PL.garagem){fala(L,'Ô B3NNY, você nem tem carro na garagem! Para qualquer carro dentro da garagem da sua casa que ele vira seu.');fimLig(L,3.5);return;}
    fala(L,'Quer que eu leve seu '+nomeCarro(PL.garagem.id)+' aí? Cobro R$ 100.');
    L.ops=[op('Traz aqui!',()=>{const r=entregaCarro();fala(L,r||'Pronto! Deixei na rua do seu lado, é só pegar.');fimLig(L,r?2.5:2);}),op('Deixa quieto',()=>{fala(L,'Falou!');fimLig(L);})];
  },
  taxi(L){fala(L,'Táxi Perdizes, boa tarde! Pra onde vai?');L.ops=[op('Abrir o app da corrida',()=>{desliga(true);CEL.app=null;CEL.pilha=[];abreApp('corrida');}),op('Nada não',()=>fimLig(L,1))];},
  pizza(L){
    fala(L,'Pizzaria do Giga! Calabresa grande por R$ 45, chega em 30 segundos ou é de graça!');
    L.ops=[op('Manda uma! (R$ 45)',()=>{if(!podePagar(45)){fala(L,'Sem dinheiro não dá, né, meu querido.');fimLig(L);return;}
      paga(45,'Pizzaria do Giga');CEL.pizzaT=30;fala(L,'Já tá saindo! O motoboy te acha onde você tiver.');fimLig(L);}),op('Só olhando',()=>{fala(L,'Então tchau!');fimLig(L);})];
  },
  policia(L){
    fala(L,'190, Polícia Militar. Qual a sua emergência?');
    if(PROC.nivel>0)L.ops=[op('Quero me entregar',()=>{fala(L,'Fica parado onde você tá e coloca as mãos na cabeça.');fimLig(L,1.5);depois(2.5,()=>{if(!PL.morto&&!G.preso&&PROC.nivel>0){fechaCel();preso();}});}),
      op('Foi engano',()=>{fala(L,'Sei...');fimLig(L);})];
    else L.ops=[op('Passar trote',()=>{fala(L,'Engraçadinho... Rastreamos a ligação. Tô mandando uma viatura.');fimLig(L);depois(2,()=>{sobe(0,1);});}),op('Foi engano',()=>{fala(L,'Então desliga, que essa linha é pra emergência!');fimLig(L);})];
  },
  amigo(L,id){
    const F={edilaine:['Oi B3NNY! Tô no salão, depois te ligo 💅','Ô B3NNY, cadê os 50 conto que você me deve?','Vem pro clube hoje? Vai ter treta!'],
      pedrin:['Fala B3NNY! Bora jogar bola no parque?','Mano, roubaram minha bike de novo 😭','Tô sem crédito, me liga de volta... ah, você ligou. Fala!'],
      souza:['QUE FOI?! Tô treinando!','B3NNY, se alguém mexer contigo me chama que eu resolvo 💪','Empresta 20 conto aí, depois eu te pago... um dia.'],
      geraldo:['Tô comendo, fala rápido.','Bora no pastel? Eu pago... mentira, você paga.','Viu o jogo ontem? Que vergonha.']}[id]||['Alô?'];
    fala(L,escolhe(F));L.ops=[op('Valeu, falou!',()=>{fala(L,'Falou!');fimLig(L);})];
  },
};

/* ===== Mensagens ===== */
TELAS.msg=()=>{const ids=Object.keys(CEL.msgs).filter(id=>CEL.msgs[id].length).sort((a,b)=>CEL.msgs[b].length&&CEL.msgs[a].length?0:0);
  return `${topo('MENSAGENS','#2a9df4')}<div class="cLista">${ids.length?ids.map(id=>{const c=contato(id),m=CEL.msgs[id],u=m[m.length-1],n=naoLidasDe(id);
    return `<button class="cItem" data-a="conversa" data-v="${id}"><i style="background:${c.cor}">${c.av}</i><span>${c.nome}<small>${u.eu?'Você: ':''}${u.t}</small></span>${n?`<em>${n}</em>`:''}</button>`;}).join(''):'<p class="cDica">Nenhuma mensagem ainda.</p>'}</div>`;};
TELAS.conversa=d=>{const c=contato(d.id),L=CEL.msgs[d.id]||[];CEL.lidas[d.id]=L.length;const rs=respostas(d.id);
  return `${topo(c.nome,c.cor)}<div class="cConv">${L.map(m=>`<p class="${m.eu?'eu':''}">${m.t}<small>${m.h}</small></p>`).join('')||'<p class="cDica">Sem mensagens.</p>'}</div>
  <div class="cResp">${rs.map((r,i)=>`<button class="cBt" data-a="resp" data-v="${d.id}|${i}">${r.t}</button>`).join('')}</div>
  <div class="cLin"><button class="cBt cVerde" data-a="liga" data-v="${c.id}">📞 LIGAR</button></div>`;};
function respostas(id){
  if(id==='bigode'&&typeof proximaHistoria==='function'&&!missaoAtiva()){const h=proximaHistoria();
    if(h&&MIS.ofereceu===MIS.hist)return [op('Bora! Manda o corre',()=>{mensagem('bigode','Bora! Manda o corre',true);depois(1.2,()=>comecaHistoria());}),op('Depois',()=>{mensagem('bigode','Depois eu pego',true);depois(2,()=>mensagem('bigode','Suave. Tô esperando.'));})];}
  if(id==='mae')return [op('Te amo ❤️',()=>{mensagem('mae','Te amo ❤️',true);depois(2.5,()=>mensagem('mae',escolhe(['Também te amo, filho! ❤️','Ai que lindo! Vem jantar domingo','Tá precisando de dinheiro né? kkkk'])));})];
  return [op('👍',()=>mensagem(id,'👍',true))];
}

/* ===== Bafo: a rede social de Perdizes ===== */
const AUTORES=[['@tia_do_zap','👵'],['@perdizes_news','📰'],['@motoboy44','🛵'],['@vizinha_fofoca','🙊'],['@pastel_da_feira','🥟'],['@jovem_gamer','🎮'],['@seu_ze_da_banca','🗞️'],['@marombeiro_da_serra','🏋️'],['@guarda_da_esquina','🦺']];
const FILLER=['Pastel da feira hoje tá absurdo 🥟','Trânsito parado na Via Expressa DE NOVO','Alguém viu meu gato? Laranja, atende por Bolacha 🐈','Bom dia, Perdizes ☀️ hoje vai ser treta',
  'Quem mais tá sem dormir? 🥱','O Pedrin quebrou a vidraça do vizinho de novo ⚽','Promoção na lotérica, hoje é dia de sorte 🍀','Vendo bike quase nova. Não aceito pergunta.',
  'Choveu 5 minutos e a rua alagou kkkk','Fila do pronto-socorro tá de 3 horas 😩','Teve baile ontem e eu não fui convidado 😤','Proibido estacionar na frente da minha garagem!!! (ninguém respeita)',
  'Os carros nessa cidade andam tudo de lado, não é possível 🚗💨','Viram o cara de amarelo andando pela cidade? Mó estiloso'];
function postaBafo(txt,autor,foto,eu){
  const [a,av]=autor||escolhe(AUTORES);
  const p={id:++CEL.pid,autor:a,av,txt,foto:foto||null,t:G.t,likes:eu?0:Math.round(Math.random()*30),alvo:eu?Math.round(CEL.seg*(.15+Math.random()*.4)+10+Math.random()*25):0,curti:false,eu:!!eu};
  CEL.posts.unshift(p);if(CEL.posts.length>40)CEL.posts.length=40;if(!eu)CEL.novosB++;redesenha('bafo');return p;
}
const tempoAtras=t=>{const s=G.t-t;return s<60?'agora':s<3600?Math.floor(s/60)+' min':Math.floor(s/3600)+' h';};
TELAS.bafo=()=>`${topo('BAFO','#e2362b')}<div class="cBafoTopo"><i>😎</i><b>@b3nny44</b><span>${numTxt(CEL.seg)} seguidores</span></div>
  <div class="cFeed">${CEL.posts.map(p=>`<div class="cPost${p.eu?' meu':''}"><div class="cPostT"><i>${p.av}</i><b>${p.autor}</b><small>${tempoAtras(p.t)}</small></div>${p.foto?`<img src="${p.foto}" alt="Foto postada">`:''}<p>${p.txt}</p>
  <button class="cCurte${p.curti?' on':''}" data-a="curte" data-v="${p.id}">♥ ${numTxt(p.likes)}</button></div>`).join('')||'<p class="cDica">Nada no feed ainda.</p>'}</div>`;

/* ===== Câmera (modo foto) e Galeria ===== */
const FOTO={selfie:false,filtro:0,pose:0,ocup:false};
const FILTROS=[['NORMAL',''],['P&B','grayscale(1) contrast(1.15)'],['SÉPIA','sepia(.85) contrast(1.05)'],['VIVO','saturate(1.7) contrast(1.1)'],['NOITE','brightness(.78) contrast(1.3) saturate(.6) hue-rotate(185deg)']];
const POSES=[['NORMAL',null],['MÚSCULO','flex'],['MÃOS PRO ALTO','rendido'],['VOADORA','chute'],['SOCO','soco']];
function abreFoto(){
  if(PL.veic){aviso('SAIA DO CARRO PRA TIRAR FOTO',2);return;}
  if(PL.sentado)levanta();fechaCel(false);G.foto=true;FOTO.selfie=false;FOTO.pose=0;PL.atk=null;
  $('foto').classList.remove('esc');document.body.classList.add('fotoOn');fotoUI();
}
function fechaFoto(){G.foto=false;$('foto').classList.add('esc');document.body.classList.remove('fotoOn');PL.atk=null;PL.atkT=0;$('cv').style.filter='';}
function fotoUI(){$('fFiltro').textContent='FILTRO: '+FILTROS[FOTO.filtro][0];$('fPose').textContent='POSE: '+POSES[FOTO.pose][0];$('fSelfie').classList.toggle('on',FOTO.selfie);
  $('cv').style.filter=FILTROS[FOTO.filtro][1];PL.atk=POSES[FOTO.pose][1];PL.atkT=99;}
function camFoto(dt){
  if(!FOTO.selfie)return false;
  const fx=Math.sin(PL.h),fz=Math.cos(PL.h),hy=PL.y+1.62;
  cam.position.set(PL.x+fx*1.25-fz*.28,hy+.12,PL.z+fz*1.25+fx*.28);cam.lookAt(PL.x,hy-.12,PL.z);
  VISAO.uCam.value.copy(cam.position);VISAO.uAlvo.value.set(PL.x,hy-.4,PL.z);VISAO.uOn.value=1;
  if(Math.abs(cam.fov-58)>.05){cam.fov=58;cam.updateProjectionMatrix();}
  return true;
}
function filtraPixels(x,W,H,f){
  if(!f)return;const im=x.getImageData(0,0,W,H),d=im.data;
  for(let i=0;i<d.length;i+=4){let r=d[i],g=d[i+1],b=d[i+2];const y=.299*r+.587*g+.114*b;
    if(f===1){const v=(y-128)*1.15+128;r=g=b=v;}
    else if(f===2){r=y*1.07+30;g=y*.92+18;b=y*.72;}
    else if(f===3){r=y+(r-y)*1.7;g=y+(g-y)*1.7;b=y+(b-y)*1.7;r=(r-128)*1.1+128;g=(g-128)*1.1+128;b=(b-128)*1.1+128;}
    else{const v=y*.62;r=v*.7;g=v*.95+6;b=v*1.35+16;}
    d[i]=clamp(r,0,255);d[i+1]=clamp(g,0,255);d[i+2]=clamp(b,0,255);}
  x.putImageData(im,0,0);
}
function tiraFoto(){
  if(FOTO.ocup)return;FOTO.ocup=true;
  G.posRender=()=>{FOTO.ocup=false;try{
    const src=R.domElement,W=480,H=270,cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d'),sw=src.width,sh=src.height,r=W/H;
    let cw=sw,ch=sw/r;if(ch>sh){ch=sh;cw=sh*r;}x.drawImage(src,(sw-cw)/2,(sh-ch)/2,cw,ch,0,0,W,H);filtraPixels(x,W,H,FOTO.filtro);
    x.font='700 15px Oswald,Arial';x.textAlign='right';x.fillStyle='rgba(13,12,16,.6)';x.fillText('TRETA CITY · '+horaTxt(),W-9,H-9);x.fillStyle='#ffd21f';x.fillText('TRETA CITY · '+horaTxt(),W-10,H-10);
    CEL.fotos.unshift({u:cv.toDataURL('image/jpeg',.8),h:'Dia '+diaJogo()+' · '+horaTxt()});if(CEL.fotos.length>10)CEL.fotos.length=10;CEL.st.fotos++;salvaFotos();
    $('flash').classList.add('on');setTimeout(()=>$('flash').classList.remove('on'),90);if(CFG.som){chiado(.05,.25,4000,'highpass');chiado(.06,.18,2500,'bandpass',.07);}
    aviso('FOTO SALVA NA GALERIA',1.6);}catch(e){console.error(e);aviso('NÃO DEU PRA TIRAR A FOTO',2);}};
}
function salvaFotos(){for(let n=CEL.fotos.length;n>=0;n--){if(LS('tc_fotos',JSON.stringify(CEL.fotos.slice(0,n)))!==null||n===0)break;}}
function teclaFoto(c,e){
  if(c==='Escape'||c==='KeyC'||c==='KeyP')fechaFoto();
  else if(c==='Space'||c==='Enter'){e.preventDefault();tiraFoto();}
  else if(c==='KeyF'){FOTO.filtro=(FOTO.filtro+1)%FILTROS.length;fotoUI();}
  else if(c==='KeyV'){FOTO.selfie=!FOTO.selfie;fotoUI();}
  else if(c==='KeyQ'||c==='Tab'){e.preventDefault();FOTO.pose=(FOTO.pose+1)%POSES.length;fotoUI();}
}
{ // modo foto: arrastar gira a câmera, a roda aproxima
  const f=$('foto');let a=null;
  f.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;a={x:e.clientX,y:e.clientY};f.setPointerCapture(e.pointerId);});
  f.addEventListener('pointermove',e=>{if(!a||FOTO.selfie)return;camY-=(e.clientX-a.x)*.006;camP=clamp(camP+(e.clientY-a.y)*.004,-.4,1.3);a={x:e.clientX,y:e.clientY};camMexeu=2.2;});
  f.addEventListener('pointerup',()=>{a=null;});
  f.addEventListener('wheel',e=>{camDV=clamp(camDV+Math.sign(e.deltaY)*.6,2.2,13);},{passive:true});
  $('fTira').onclick=tiraFoto;$('fSai').onclick=fechaFoto;
  $('fSelfie').onclick=()=>{FOTO.selfie=!FOTO.selfie;fotoUI();};
  $('fFiltro').onclick=()=>{FOTO.filtro=(FOTO.filtro+1)%FILTROS.length;fotoUI();};
  $('fPose').onclick=()=>{FOTO.pose=(FOTO.pose+1)%POSES.length;fotoUI();};
}
TELAS.galeria=()=>`${topo('GALERIA','#7a3fa0')}${CEL.fotos.length?`<div class="cFotos">${CEL.fotos.map((f,i)=>`<button data-a="foto" data-v="${i}"><img src="${f.u}" alt="Foto ${i+1}"></button>`).join('')}</div>`:'<p class="cDica">Nenhuma foto. Abra a Câmera pra tirar.</p>'}
  <button class="cBt" data-a="app" data-v="camera">📷 ABRIR A CÂMERA</button>`;
TELAS.foto=d=>{const f=CEL.fotos[d.i];if(!f)return TELAS.galeria();return `${topo('FOTO','#7a3fa0')}<img class="cFotoG" src="${f.u}" alt="Foto"><p class="cDica">${f.h}</p>
  <div class="cLin"><button class="cBt" data-a="posta" data-v="${d.i}">🔥 POSTAR NO BAFO</button><a class="cBt" download="treta-city-${d.i+1}.jpg" href="${f.u}">⬇ BAIXAR</a></div>
  <button class="cBt cVerm" data-a="apagaFoto" data-v="${d.i}">APAGAR</button>`;};

/* ===== Corrida (táxi) ===== */
const precoCorrida=d=>{const p=posJog();return Math.round((12+Math.hypot(d.x-p.x,d.z-p.z)*.05)/5)*5;};
const destinosCorrida=()=>destinos().concat(GPS.alvo&&!GPS.alvo.missao?[{ic:'📍',nome:'Destino marcado',x:GPS.alvo.x,z:GPS.alvo.z}]:[]);
TELAS.corrida=()=>{const p=posJog();return `${topo('CORRIDA','#c9930f')}<p class="cDica">Um motorista te leva em segundos e cobra no cartão.${PROC.nivel?' <b>Com a polícia atrás ninguém aceita corrida.</b>':''}${PL.veic?' <b>Saia do carro primeiro.</b>':''}</p>
  <div class="cLista">${destinosCorrida().map((d,i)=>{const dd=Math.hypot(d.x-p.x,d.z-p.z);return `<button class="cItem" data-a="corrida" data-v="${i}" ${PROC.nivel||PL.veic||dd<40?'disabled':''}><i>${d.ic}</i><span>${d.nome}<small>${kmTxt(dd)}</small></span><b>${reais(precoCorrida(d))}</b></button>`;}).join('')}</div>`;};
function pedeCorrida(i){
  const d=destinosCorrida()[i];if(!d)return;const preco=precoCorrida(d);
  if(PL.veic||PROC.nivel)return;if(!podePagar(preco)){aviso('SEM DINHEIRO PRA CORRIDA',2);return;}
  fechaCel(true);aviso('🚕 MOTORISTA CHEGANDO...',2.5);
  depois(2.5,()=>{if(PL.veic||PROC.nivel||PL.morto||G.preso){aviso('CORRIDA CANCELADA',2);return;}
    transicao(()=>{const s=calcadaPerto(d.x,d.z);Object.assign(PL,{x:s.x,z:s.z,y:s.y,vy:0,chao:true,spd:0,spdA:0});paga(preco,'Corrida: '+d.nome);
      aviso('CORRIDA: '+d.nome.toUpperCase()+' ('+reais(preco)+')',3);evento('corrida',d);},'🚕 INDO PRA '+d.nome.toUpperCase()+'...',2.2);});
}

/* ===== Garagem e Feirão ===== */
const FEIRAO=[{id:'seda',nome:'Sedã',preco:4000},{id:'suv',nome:'SUV',preco:6500},{id:'cupe',nome:'Cupê',preco:8000},{id:'conversivel',nome:'Conversível',preco:11000},
  {id:'turbo',nome:'Esportivo',preco:16000},{id:'faisca',nome:'Faísca (drift)',preco:24000},{id:'tufao',nome:'Tufão GT',preco:32000},
  {id:'flecha',nome:'Flecha',preco:45000},{id:'touro',nome:'Touro',preco:52000},{id:'caspita',nome:'Cometa',preco:60000}];
const feirao=()=>FEIRAO.filter(f=>defVeic(f.id));
const nomeCarro=id=>{const f=FEIRAO.find(f=>f.id===id);if(f)return f.nome;const d=defVeic(id);return d?d.nome:id;};
const corCss=c=>c===null||c===undefined?'linear-gradient(135deg,#888,#333)':'#'+c.toString(16).padStart(6,'0');
const barra=(nome,v)=>`<div class="cBarra"><small>${nome}</small><i><b style="width:${clamp(v,0,1)*100}%"></b></i></div>`;
const fichaCarro=id=>{const D=defVeic(id),P=DIRIGE[D.tipo]||DIRIGE.seda;return barra('VELOCIDADE',P.top/66)+barra('ACELERAÇÃO',P.acc/20)+barra('CURVA',(P.steer-2)/1.1)+barra('PESO',P.massa/2200);};
TELAS.garagem=()=>{const g=PL.garagem;
  return `${topo('GARAGEM','#d8620f')}<div class="cGrupo"><small>SEU CARRO</small>${g?`<div class="cCarro"><i style="background:${corCss(g.cor)}"></i><b>${nomeCarro(g.id)}</b></div>
    <div class="cLin"><button class="cBt" data-a="traz">🔧 TONHÃO TRAZ AQUI (R$ 100)</button><button class="cBt" data-a="gpsCasa">🏠 GPS PRA CASA</button></div>`
    :'<p class="cDica">Nenhum carro ainda. Pare qualquer carro dentro da garagem da sua casa (Vila Nova) que ele vira seu, ou compre um no Feirão.</p>'}</div>
  <div class="cGrupo"><small>FEIRÃO DE PERDIZES · paga no cartão, entrega na garagem</small><div class="cLista">${feirao().map((f,i)=>`<button class="cItem" data-a="carroVer" data-v="${i}"><i>🚗</i><span>${f.nome}<small>${Math.round((DIRIGE[defVeic(f.id).tipo]||DIRIGE.seda).top*3.6)} km/h</small></span><b>${reais(f.preco)}</b></button>`).join('')}</div></div>`;};
TELAS.carroVer=d=>{const f=feirao()[d.i];if(!f)return '';const cor=d.cor===undefined?CORES[3]:d.cor;
  return `${topo(f.nome.toUpperCase(),'#d8620f')}<div class="cCarro grande"><i style="background:${corCss(cor)}"></i><b>${f.nome}</b><span>${reais(f.preco)}</span></div>${fichaCarro(f.id)}
  <div class="cGrupo"><small>COR</small><div class="cCores">${CORES.map(c=>`<button data-a="corCarro" data-v="${c}" style="background:${corCss(c)}" class="${c===cor?'on':''}" aria-label="Cor"></button>`).join('')}</div></div>
  <button class="cBt cVerde" data-a="compra" data-v="${d.i}" ${podePagar(f.preco)?'':'disabled'}>${podePagar(f.preco)?'COMPRAR POR '+reais(f.preco):'DINHEIRO NÃO DÁ ('+reais(PL.grana+PL.banco)+')'}</button>`;};
function compraCarro(i,cor){
  const f=feirao()[i];if(!f||!podePagar(f.preco))return;
  paga(f.preco,'Feirão: '+f.nome);PL.garagem={id:f.id,cor};
  if(CASA.car&&CASA.car!==PL.veic&&VEIC.includes(CASA.car))removeVeic(CASA.car);CASA.car=null;if(CASA.car!==PL.veic)poeCarroCasa();
  SFX.grana();notifica('🚗','FEIRÃO DE PERDIZES','Seu '+f.nome+' já tá na garagem da sua casa!','garagem');salva();
}

/* ===== Raio-X (scanner de carro) ===== */
function carroMirado(){
  if(PL.veic)return PL.veic;const p=posJog(),f=new THREE.Vector3();cam.getWorldDirection(f);const fl=Math.hypot(f.x,f.z)||1;
  let b=null,bs=-1;for(const v of VEIC){if(v.queimado||!v.g.visible)continue;const dx=v.x-p.x,dz=v.z-p.z,d=Math.hypot(dx,dz);if(d>25||d<.5)continue;
    const c=(dx*f.x+dz*f.z)/(d*fl);if(c<.8)continue;const s=c-d/60;if(s>bs){bs=s;b=v;}}
  return b;
}
const valorCarro=v=>{const f=FEIRAO.find(f=>f.id===v.def.id);return Math.round((f?f.preco:5000)*.35*clamp(v.vida/100,.1,1)/10)*10;};
function raioHTML(){
  const v=carroMirado();if(!v)return '<div class="cRaioV">🔍<br>Nenhum carro na mira</div>';
  const pol=v.policia||v.tipo==='viatura';
  return `<div class="cRaioC"><b>${nomeCarro(v.def.id)}</b><span class="cTag">${pol?'🚓 VIATURA (tem rastreador)':v.meu?'⭐ SEU CARRO':v===PL.veic?'🚗 VOCÊ TÁ NELE':v.ocupado?'👤 COM MOTORISTA':'🅿️ ESTACIONADO'}</span>
  ${fichaCarro(v.def.id)}<div class="cExt"><span>Valor no desmanche</span><b>${pol?'—':reais(valorCarro(v))}</b></div>
  <div class="cExt"><span>Velocidade máxima</span><b>${Math.round(v.P.top*3.6)} km/h</b></div><div class="cExt"><span>Lataria</span><b>${Math.max(0,Math.round(v.vida/(v.moto?70:100)*100))}%</b></div></div>`;
}
TELAS.raiox=()=>`${topo('RAIO-X','#0d8f8f')}<p class="cDica">Aponte a câmera pra um carro (até 25 m) e veja tudo dele antes de roubar.</p><div id="cRaio">${raioHTML()}</div>`;

/* ===== Status ===== */
const tempoTxt=s=>{const h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h?h+' h '+m+' min':m+' min';};
TELAS.status=()=>{const s=CEL.st;return `${topo('STATUS','#5a5f66')}<div class="cStats">${[
  ['🚶','Andou a pé',kmTxt(s.pe)],['🚗','Dirigiu',kmTxt(s.carro)],['🔑','Carros roubados',s.roubados],['💰','Lojas assaltadas',s.assaltos],
  ['🎒','Corres feitos',s.corres],['💸','Ganho nos corres',reais(s.ganho)],['⭐','Mais estrelas',s.maxEst],['🚓','Vezes preso',s.presos],
  ['🏥','Vezes no hospital',s.mortes],['📸','Fotos tiradas',s.fotos],['🔥','Seguidores no Bafo',numTxt(CEL.seg)],['⏱️','Tempo de jogo',tempoTxt(s.tempo)]
  ].map(([i,n,v])=>`<div class="cStat"><i>${i}</i><span>${n}</span><b>${v}</b></div>`).join('')}</div>`;};

/* ===== Rádio: música feita na hora (sem arquivo), toca no carro (ou a pé com o fone) ===== */
const RAD={on:0,g:null,prox:0,passo:0,iv:null,ruido:null};
const hz=n=>440*Math.pow(2,(n-69)/12);
function rOsc(t,tipo,f0,f1,dur,vol,lp){const a=AC,o=a.createOscillator(),g=a.createGain();o.type=tipo;o.frequency.setValueAtTime(f0,t);if(f1!==f0)o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur*.85);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  let n=o;if(lp){const fl=a.createBiquadFilter();fl.type='lowpass';fl.frequency.value=lp;o.connect(fl);n=fl;}n.connect(g).connect(RAD.g);o.start(t);o.stop(t+dur+.03);}
function rRuido(t,dur,vol,tipo,f,q=1){const a=AC,s=a.createBufferSource(),fl=a.createBiquadFilter(),g=a.createGain();s.buffer=RAD.ruido;fl.type=tipo;fl.frequency.value=f;fl.Q.value=q;
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(fl).connect(g).connect(RAD.g);s.start(t,Math.random()*.6);s.stop(t+dur+.03);}
const bumbo=(t,v=1)=>rOsc(t,'sine',155,42,.34,.9*v),caixaR=(t,v=1)=>{rRuido(t,.17,.5*v,'highpass',1600);rOsc(t,'triangle',230,160,.09,.28*v);},
  palma=(t,v=1)=>{for(let i=0;i<3;i++)rRuido(t+i*.011,.1,.42*v,'bandpass',1250,1.3);},chimbal=(t,v=1,ab)=>rRuido(t,ab?.2:.045,.2*v,'highpass',7600),
  atabaque=(t,f,v=1)=>rOsc(t,'sine',f*1.35,f,.19,.5*v),grave=(t,f,dur,v=1)=>rOsc(t,'sine',f*1.03,f*.97,dur,.7*v),nota=(t,f,dur,tipo='square',v=.1,lp=2400)=>rOsc(t,tipo,f,f,dur,v,lp);
function funk(p,t,s){const b=p%16,bar=(p>>4)%4;
  if(b===0||b===3||b===6||b===10){bumbo(t);grave(t,hz([33,33,31,36][bar]),s*2.2,.55);}
  if(b===4||b===12)palma(t);if(b===2||b===7||b===9||b===13||b===15)atabaque(t,b%2?175:235,.7);
  if(b%2===0)chimbal(t,b%4===0?.5:.9);
  if((bar===1||bar===3)&&[8,10,11,14].includes(b))nota(t,hz([69,72,74,72][[8,10,11,14].indexOf(b)]),s*1.6,'square',.06,1700);}
function lofi(p,t,s){const b=p%16,bar=(p>>4)%4,sw=b%2?s*.22:0;
  if(b===0||b===10)bumbo(t,.65);if(b===4||b===12)caixaR(t,.4);if(b%2===0||Math.random()<.25)chimbal(t+sw,.3);
  if(b===0){const ac=[[57,60,64,67],[50,53,57,60],[55,59,62,65],[48,52,55,59]][bar];for(const n of ac)nota(t,hz(n),s*15,'triangle',.04,950);grave(t,hz(ac[0]-12),s*8,.45);}
  if(b===8)grave(t,hz([57,50,55,48][bar]-12),s*6,.35);
  if(Math.random()<.16)nota(t+sw,hz([69,72,74,76,79][Math.random()*5|0]),s*2,'sine',.045,3200);if(Math.random()<.07)rRuido(t,.02,.06,'highpass',3000);}
function trap(p,t,s){const b=p%16,bar=(p>>4)%4;
  if(b===0||b===11||(bar%2&&b===6))bumbo(t,.85);if(b===8)palma(t,1.1);
  if(bar===3&&b>=12){chimbal(t,.6);chimbal(t+s/2,.45);}else if(b%2===0||bar===1)chimbal(t,b%4===0?.7:.45);
  if(b===0||b===11)grave(t,hz([31,31,34,29][bar]),s*5,.85);
  if(bar<2&&[0,3,6,10,12].includes(b))nota(t,hz([75,78,82,78,75][[0,3,6,10,12].indexOf(b)]),s*1.3,'sine',.07,5000);}
const ESTACOES=[null,{nome:'BAILE 44 FM',ic:'🔊',desc:'Funk de Perdizes, 24 horas',bpm:130,f:funk},{nome:'LO-FI PERDIZES',ic:'🌙',desc:'Pra dirigir de boa',bpm:76,f:lofi},{nome:'TRAP DA SERRA',ic:'💎',desc:'Grave lá embaixo',bpm:140,f:trap}];
function radioLiga(i){
  const a=ac();if(!a||!ESTACOES[i])return;radioDesliga();RAD.on=i;
  if(!RAD.g){RAD.g=a.createGain();RAD.g.gain.value=0;RAD.g.connect(MASTER);}
  if(!RAD.ruido){const bu=a.createBuffer(1,a.sampleRate,a.sampleRate),d=bu.getChannelData(0);for(let k=0;k<d.length;k++)d[k]=Math.random()*2-1;RAD.ruido=bu;}
  RAD.g.gain.cancelScheduledValues(a.currentTime);RAD.g.gain.setTargetAtTime(PL.veic?.42:.26,a.currentTime,.3);
  RAD.prox=a.currentTime+.1;RAD.passo=0;RAD.iv=setInterval(agendaRadio,40);
}
function radioDesliga(){if(RAD.iv){clearInterval(RAD.iv);RAD.iv=null;}if(RAD.g&&AC){RAD.g.gain.cancelScheduledValues(AC.currentTime);RAD.g.gain.setTargetAtTime(0,AC.currentTime,.06);}RAD.on=0;}
function agendaRadio(){const a=AC,E=ESTACOES[RAD.on];if(!a||!E)return;const s=60/E.bpm/4;if(RAD.prox<a.currentTime-.5)RAD.prox=a.currentTime+.05;
  while(RAD.prox<a.currentTime+.18){try{E.f(RAD.passo,RAD.prox,s);}catch(e){}RAD.prox+=s;RAD.passo++;}}
function radioUpd(){
  const quer=G.st==='jogo'&&CFG.som&&!PL.morto&&!G.trans&&(PL.veic||CEL.fone)?CEL.radio:0;
  if(quer!==RAD.on){if(quer){radioLiga(quer);if(PL.veic)aviso('📻 '+ESTACOES[quer].nome,2);}else radioDesliga();}
  else if(RAD.on&&RAD.g&&AC){const v=PL.veic?.42:.26;if(Math.abs(RAD.g.gain.value-v)>.05)RAD.g.gain.setTargetAtTime(v,AC.currentTime,.3);}
}
TELAS.radio=()=>`${topo('RÁDIO','#c9184a')}<p class="cDica">Toca quando você tá num carro${CEL.fone?' e também a pé (fone ligado)':''}.</p>
  <div class="cLista">${ESTACOES.map((e,i)=>`<button class="cItem${CEL.radio===i?' on':''}" data-a="radio" data-v="${i}"><i>${e?e.ic:'🔇'}</i><span>${e?e.nome:'DESLIGADO'}<small>${e?e.desc:'Silêncio'}</small></span>${CEL.radio===i?'<b>▶</b>':''}</button>`).join('')}</div>
  <button class="cBt" data-a="fone">${CEL.fone?'🎧 FONE LIGADO (TOCA A PÉ)':'🎧 LIGAR O FONE (TOCAR A PÉ)'}</button>`;

/* ===== Ajustes ===== */
TELAS.ajustes=()=>`${topo('AJUSTES','#3a3a42')}<div class="cGrupo"><small>PAPEL DE PAREDE</small><div class="cPapeis">${PAPEIS.map((p,i)=>`<button data-a="papel" data-v="${i}" style="background:${p}" class="${CEL.papel===i?'on':''}" aria-label="Papel de parede ${i+1}"></button>`).join('')}</div></div>
  <button class="cBt" data-a="toque">${CEL.toque?'🔔 SOM DE NOTIFICAÇÃO: LIGADO':'🔕 SOM DE NOTIFICAÇÃO: DESLIGADO'}</button>
  <button class="cBt cVerm" data-a="apagaTudo" ${CEL.fotos.length?'':'disabled'}>APAGAR TODAS AS FOTOS</button>
  <p class="cDica">TretaFone 44 · feito em Perdizes.<br>${TOQUE?'Botão 📱 abre e fecha.':'Tecla C abre e fecha · Backspace volta · Esc fecha.'}</p>`;
TELAS.corres=()=>topo('CORRES','#b8741f')+(typeof corresHTML==='function'?corresHTML():'');
TELAS.camera=()=>{depois(0,abreFoto);return '';};

/* ===== botões das telas ===== */
const ACAO={
  app:v=>{if(v==='camera'){abreFoto();return;}abreApp(v);},
  volta:()=>celVolta(),
  zoom:v=>{CEL.mapa.zoom=clamp(CEL.mapa.zoom*(v>0?1.5:1/1.5),.3,4);},
  centra:()=>{CEL.mapa.segue=true;},
  gps:v=>{const d=destinos()[+v];if(!d)return;if(d.missao){CEL.mapa.segue=true;return;}gpsPara(d.x,d.z,d.nome);SFX.item();desenhaCel();},
  gpsTira:()=>{if(GPS.alvo&&GPS.alvo.missao&&typeof M!=='undefined'&&M)return;gpsTira();desenhaCel();},
  dep:v=>{if(!noCaixa())return;deposita(v==='tudo'?PL.grana:+v);desenhaCel();},
  saq:v=>{if(!noCaixa())return;saca(v==='tudo'?PL.banco:+v);desenhaCel();},
  pix:v=>{const [id,val]=v.split('|'),c=contato(id);if(!mandaPix(+val,c.nome))return;notifica('💠','PIX ENVIADO',reais(+val)+' pra '+c.nome);desenhaCel();
    if(RESP_PIX[id])depois(3,()=>mensagem(id,RESP_PIX[id]));},
  contato:v=>abreApp('contato',{id:v}),
  liga:v=>liga(v),
  op:v=>{const L=CEL.lig;if(!L||L.fim)return;const o=L.ops[+v];if(!o)return;L.falas.push({t:o.t,eu:true});L.ops=[];o.f();redesenha('ligacao');},
  desliga:()=>desliga(),
  conversa:v=>abreApp('conversa',{id:v}),
  resp:v=>{const [id,i]=v.split('|'),r=respostas(id)[+i];if(r)r.f();},
  curte:v=>{const p=CEL.posts.find(p=>p.id===+v);if(!p)return;p.curti=!p.curti;p.likes+=p.curti?1:-1;redesenha('bafo');},
  foto:v=>abreApp('foto',{i:+v}),
  posta:v=>{const f=CEL.fotos[+v];if(!f)return;postaBafo(escolhe(['Rolê em Perdizes 📸','Mais um dia na quebrada 😎','Quem é o mais estiloso de Perdizes?','Sextou! 🔥','Bom dia pra quem é de Perdizes ☀️','Treta City não dorme']),['@b3nny44','😎'],f.u,true);
    CEL.app=null;CEL.pilha=[];abreApp('bafo');},
  apagaFoto:v=>{CEL.fotos.splice(+v,1);salvaFotos();celVolta();},
  apagaTudo:()=>{CEL.fotos=[];salvaFotos();desenhaCel();},
  corrida:v=>pedeCorrida(+v),
  traz:()=>{const r=entregaCarro();if(r)aviso(r.toUpperCase(),2.5);else{fechaCel(true);aviso('O TONHÃO DEIXOU SEU CARRO NA RUA AQUI DO LADO',3);}},
  gpsCasa:()=>{const c=portaCasa();gpsPara(c.x,c.z,'Casa');SFX.item();aviso('GPS: CASA',1.5);},
  carroVer:v=>abreApp('carroVer',{i:+v}),
  corCarro:v=>{CEL.dados.cor=+v;desenhaCel();},
  compra:v=>{const cor=CEL.dados.cor===undefined?CORES[3]:CEL.dados.cor;compraCarro(+v,cor);CEL.app=null;CEL.pilha=[];abreApp('garagem');},
  radio:v=>{CEL.radio=+v;RAD.on=-1;radioUpd();desenhaCel();salva();},
  fone:()=>{CEL.fone=!CEL.fone;radioUpd();desenhaCel();},
  papel:v=>{CEL.papel=+v;desenhaCel();salva();},
  toque:()=>{CEL.toque=!CEL.toque;desenhaCel();},
};
$('celTela').addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b||b.disabled)return;const f=ACAO[b.dataset.a]||(typeof ACAO_CORRE!=='undefined'&&ACAO_CORRE[b.dataset.a]);if(f){if(CFG.som)bip(900,900,.025,'sine',.035);f(b.dataset.v,b);}});
$('celVolta').onclick=()=>celVolta();$('celHome').onclick=()=>{if(CEL.lig)desliga(true);CEL.app=null;CEL.pilha=[];desenhaCel();};$('celFecha').onclick=()=>fechaCel(true);
$('celB').addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();ac();alternaCel(false);});

/* ===== o celular a cada passo e no HUD ===== */
function celUpd(dt){
  for(let i=CEL.timers.length-1;i>=0;i--){const T=CEL.timers[i];if((T.t-=dt)<=0){CEL.timers.splice(i,1);try{T.fn();}catch(e){console.error(e);}}}
  gpsUpd(dt);radioUpd();
  const s=CEL.st;s.tempo+=dt;const p=posJog();
  if(CEL.ultX!==null&&!PL.morto){const d=Math.hypot(p.x-CEL.ultX,p.z-CEL.ultZ);if(d<5){if(PL.veic)s.carro+=d;else s.pe+=d;}}CEL.ultX=p.x;CEL.ultZ=p.z;
  if(PROC.nivel>s.maxEst)s.maxEst=PROC.nivel;
  if(CEL.pizzaT>0&&(CEL.pizzaT-=dt)<=0){if(!PL.morto){PL.vida=100;aviso('🍕 A PIZZA CHEGOU! VIDA CHEIA',3);notifica('🍕','PIZZARIA DO GIGA','Sua calabresa chegou. Bom apetite!');}}
  // o feed anda sozinho; as curtidas dos seus posts sobem
  if((CEL.filler-=dt)<=0){CEL.filler=80+Math.random()*80;postaBafo(escolhe(FILLER));}
  for(const q of CEL.posts)if(q.eu&&q.likes<q.alvo&&Math.random()<dt*1.2){const n=1+Math.floor(Math.random()*3);q.likes=Math.min(q.alvo,q.likes+n);CEL.seg+=Math.random()<.35?1:0;
    if(q.likes===q.alvo&&q.alvo>60)notifica('🔥','BAFO','Seu post bombou: '+q.likes+' curtidas!','bafo');}
  // dia novo: a mãe manda bom dia
  if(diaJogo()>(CEL.diaVisto||1)){CEL.diaVisto=diaJogo();depois(4,()=>mensagem('mae',escolhe(['Bom dia, filho! ☀️ Se cuida aí na rua.','Bom dia! Tomou café? ☕','Bom dia meu amor! Não esquece de me ligar.'])));}
}
function celHud(dt){
  notaUpd(dt);marcaUpd();
  const n=naoLidas();if(CEL.badge!==n){CEL.badge=n;const b=$('celBadge');b.textContent=n||'';b.style.display=n?'':'none';}
  if(!G.cel)return;
  if((CEL.vivoT-=dt)<=0){CEL.vivoT=1;$('celHora').textContent=horaTxt();
    if(CEL.app==='raiox'){const r=$('cRaio');if(r)r.innerHTML=raioHTML();CEL.vivoT=.35;}
    else if(CEL.app==='corres'&&typeof corresVivo==='function')corresVivo();
    else if(!CEL.app){const r=document.querySelector('.cRel');if(r)r.firstChild.textContent=horaTxt();}}
  if(CEL.app==='mapa')desenhaMapaCel();
}
EXTRAS.push({
  monta(s){const c=s.cel||{};
    CEL.seg=c.seg||44;CEL.papel=c.papel||0;CEL.radio=c.radio===undefined?1:c.radio;CEL.maeDia=c.maeDia||0;CEL.diaVisto=diaJogo();
    if(c.st)Object.assign(CEL.st,c.st);if(c.msgs)CEL.msgs=c.msgs;if(c.lidas)CEL.lidas=c.lidas;
    try{const f=JSON.parse(LS('tc_fotos')||'[]');if(Array.isArray(f))CEL.fotos=f;}catch(e){}
    postaBafo('Bem-vindos a Perdizes! Cidade que não dorme 🌃',['@perdizes_news','📰']);CEL.novosB=0;
  },
  salva(s){const m={};for(const id in CEL.msgs)m[id]=CEL.msgs[id].slice(-15);const l={};for(const id in m)l[id]=Math.min(CEL.lidas[id]||0,m[id].length)-Math.max(0,(CEL.msgs[id].length-m[id].length)-0);
    for(const id in l)l[id]=Math.max(0,Math.min(m[id].length,(CEL.lidas[id]||0)-(CEL.msgs[id].length-m[id].length)));
    s.cel={seg:CEL.seg,papel:CEL.papel,radio:CEL.radio,maeDia:CEL.maeDia,st:CEL.st,msgs:m,lidas:l};},
  upd:celUpd,
  hud:celHud,
  mapaFundo(c,cx,cz,E,S){
    if(!GPS.rota)return;c.save();c.lineJoin='round';c.lineCap='round';c.beginPath();
    GPS.rota.forEach(([x,z],i)=>{const px=(x-cx)*E,pz=(z-cz)*E;i?c.lineTo(px,pz):c.moveTo(px,pz);});
    c.strokeStyle='#0d0c10';c.lineWidth=12;c.stroke();c.strokeStyle=GPS.alvo&&GPS.alvo.missao?'#ffd21f':'#d34cff';c.lineWidth=7;c.stroke();c.restore();
  },
  mapa(c,cx,cz,E,S){if(GPS.alvo)iconeMapa(c,GPS.alvo.x,GPS.alvo.z,cx,cz,E,S,GPS.alvo.missao?'#ffd21f':'#d34cff',GPS.alvo.missao?'!':'X',true,11);},
  evento(t,d){
    const bai=()=>bairroDe(PL.x,PL.z).toLowerCase().replace(/^\w/,ch=>ch.toUpperCase());
    if(t==='carro'){if(!d.meu&&(d.ocupado||!d.roubada))CEL.st.roubados++;}
    else if(t==='roubo'){CEL.st.assaltos++;CEL.seg+=3;postaBafo(escolhe(['Acabaram de assaltar a '+d.nome.toLowerCase()+' aqui na '+bai()+'! 😱','Gente, roubaram a '+d.nome.toLowerCase()+' de novo. Cadê a polícia?','Assalto na '+d.nome.toLowerCase()+' agora. Foi um cara de amarelo!']));}
    else if(t==='estrela'){if(d>=3&&!CEL.postouPerseg){CEL.postouPerseg=true;CEL.seg+=5;postaBafo(escolhe(['Perseguição AGORA na '+bai()+'! Polícia pra todo lado 🚓🚓','Tão caçando um maluco de amarelo aqui na '+bai()+' kkkk']));}}
    else if(t==='explosao'){if(Math.random()<.5)postaBafo(escolhe(['Carro explodiu do nada na '+bai()+' 💥','Ouvi um estrondo aqui perto, alguém sabe o que foi? 💥']));}
    else if(t==='preso'){CEL.st.presos++;CEL.postouPerseg=false;postaBafo(escolhe(['A polícia pegou o maluco de amarelo! 👮','Prenderam um cara aqui na '+bai()+', mó barraco']));if(G.cel)fechaCel();if(G.foto)fechaFoto();}
    else if(t==='morreu'){CEL.st.mortes++;CEL.postouPerseg=false;if(Math.random()<.6)postaBafo('Tem um cara de amarelo estirado no chão na '+bai()+' 😵');if(G.cel)fechaCel();if(G.foto)fechaFoto();}
    else if(t==='renasce'){CEL.postouPerseg=false;}
    else if(t==='pausa'){radioDesliga();if(G.foto)fechaFoto();}
  },
  zera(){CEL.st={pe:0,carro:0,roubados:0,assaltos:0,corres:0,ganho:0,presos:0,mortes:0,maxEst:0,fotos:0,tempo:0};CEL.msgs={};CEL.lidas={};CEL.seg=44;},
});
