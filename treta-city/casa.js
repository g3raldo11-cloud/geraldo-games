'use strict';
/* TRETA CITY: a casa do B3NNY (cama que salva o jogo, geladeira, computador com o banco, sofá com TV, garagem com o carro dele),
   o banco (carteira e conta, extrato, PIX, caixas 24h pela cidade), o relógio do jogo e a tela preta das passagens de tempo.
   A planta da casa é do bairros.js (casaPredio); aqui fica o que acontece nela. */

/* ===== relógio: 1 segundo de jogo = 1 minuto em Perdizes ===== */
const RELOGIO={min:8*60+30};
const horaTxt=(m=RELOGIO.min)=>{const h=Math.floor(m/60)%24,mm=Math.floor(m%60);return String(h).padStart(2,'0')+':'+String(mm).padStart(2,'0');};
const diaJogo=()=>Math.floor(RELOGIO.min/1440)+1;

/* ===== tela preta (dormir, corrida de táxi): escurece, faz a coisa no meio e clareia ===== */
function transicao(meio,txt,dur=1.4){
  const p=$('preto');p.textContent=txt||'';p.classList.add('on');G.trans=true;
  setTimeout(()=>{try{meio();}catch(e){console.error(e);}setTimeout(()=>{p.classList.remove('on');G.trans=false;},dur*450);},dur*550);
}

/* ===== banco: PL.grana é a carteira (perde um pedaço quando morre ou é preso), PL.banco é a conta (fica segura) ===== */
const BANCO={ext:[]};   // extrato: {v, d (o que foi), h (quando)}
function extrato(v,d){BANCO.ext.unshift({v:Math.round(v),d,h:'Dia '+diaJogo()+' · '+horaTxt()});if(BANCO.ext.length>30)BANCO.ext.length=30;}
function deposita(v){v=Math.floor(Math.min(v,PL.grana));if(v<=0)return false;PL.grana-=v;PL.banco+=v;extrato(v,'Depósito');SFX.grana();salva();return true;}
function saca(v){v=Math.floor(Math.min(v,PL.banco));if(v<=0)return false;PL.banco-=v;PL.grana+=v;extrato(-v,'Saque');SFX.grana();salva();return true;}
function recebePix(v,de){v=Math.round(v);PL.banco+=v;extrato(v,'PIX de '+de);if(typeof notifica==='function')notifica('🏦','BANCO PERDIZES','Você recebeu um PIX de '+reais(v)+' de '+de,'banco');SFX.grana();salva();}
function mandaPix(v,para){v=Math.round(v);if(v<=0||PL.banco<v)return false;PL.banco-=v;extrato(-v,'PIX pra '+para);SFX.grana();salva();return true;}

// caixas 24h: na frente de algumas lojas, encostados na fachada, do lado da porta
const ATMS=[];
const MAT_ATM=new THREE.MeshLambertMaterial({color:0x2a5f9e}),MAT_ATM_T=new THREE.MeshBasicMaterial({color:0x8fd8ff});
function montaCaixas(){
  let placa=null;
  for(const id of ['lot','pad','merc','merc2','farm','farm2','lanch','lanch2','posto1','posto2']){
    const L=LOJAS.find(l=>l.id===id);if(!L||!L.W)continue;
    const d2=L.D/2,lx=L.W/2-.75,[x,z]=lojaMundo(L,lx,d2+.35),[ix,iz]=lojaMundo(L,lx,d2+1.3);
    const g=new THREE.Group();g.position.set(x,L.y,z);g.rotation.y=L.r;scene.add(g);
    caixa(.75,1.65,.6,MAT_ATM,0,.825,0,g);
    const tela=new THREE.Mesh(new THREE.PlaneGeometry(.46,.32),MAT_ATM_T);tela.position.set(0,1.3,.302);g.add(tela);
    placa=placa||new THREE.MeshBasicMaterial({map:placaTex('CAIXA 24H','#ffffff','#1c5fb0',256,64)});
    const pl=new THREE.Mesh(new THREE.PlaneGeometry(.75,.19),placa);pl.position.set(0,1.56,.302);g.add(pl);
    const [ax,az]=lojaMundo(L,lx-.375,d2+.05),[bx,bz]=lojaMundo(L,lx+.375,d2+.65);bloqueia(Math.min(ax,bx),Math.min(az,bz),Math.max(ax,bx),Math.max(az,bz),L.y+1.65);
    ATMS.push({x,z,ix,iz,L});}
}
const caixaPerto=(x,z,r=1.4)=>ATMS.some(A=>Math.hypot(x-A.ix,z-A.iz)<r);

/* ===== a casa ===== */
const CASA={L:null,car:null,guardaT:0,seguroT:0,checaT:0,tvOn:false,tvT:0,tvCtx:null,tvTex:null,tvMat:null,dormiu:false,manchetes:['Bom dia, Perdizes!']};
const locCasa=(x,z)=>{const L=CASA.L,dx=x-L.x,dz=z-L.z,c=Math.cos(L.r),s=Math.sin(L.r);return [dx*c-dz*s,dx*s+dz*c];};
const ptCasa=(lx,lz)=>lojaPt(CASA.L,lx,lz);
const dentroRet=(lx,lz,R,m=0)=>lx>R[0]-m&&lx<R[1]+m&&lz>R[2]-m&&lz<R[3]+m;
function emCasa(x=PL.x,z=PL.z){if(!CASA.L)return false;const [lx,lz]=locCasa(x,z);return dentroRet(lx,lz,CASA.L.pts.casa);}
function montaCasa(){
  const L=LOJA_LUGAR.casa;if(!L||!L.pts)return;CASA.L=L;const P=L.pts;
  // tela da TV: um canvas que desenha o jornal quando liga
  const cv=document.createElement('canvas');cv.width=256;cv.height=144;CASA.tvCtx=cv.getContext('2d');CASA.tvTex=new THREE.CanvasTexture(cv);
  CASA.tvMat=new THREE.MeshBasicMaterial({color:0x0c0c10});
  const tv=new THREE.Mesh(new THREE.PlaneGeometry(1.84,1),CASA.tvMat),[tx,tz]=ptCasa(P.tv[0]-.012,P.tv[1]);tv.position.set(tx,L.y+1.25,tz);tv.rotation.y=L.r-PI/2;scene.add(tv);
  // tela do computador e a placa na frente da casa
  const mon=new THREE.Mesh(new THREE.PlaneGeometry(.62,.38),new THREE.MeshBasicMaterial({map:canvasTex(128,80,(x,W,H)=>{const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'#1c5fb0');g.addColorStop(1,'#0d2a55');
    x.fillStyle=g;x.fillRect(0,0,W,H);x.fillStyle='#ffd21f';x.font='700 18px Oswald,Arial';x.textAlign='center';x.fillText('BANCO',W/2,34);x.fillStyle='#fff';x.font='600 13px Oswald,Arial';x.fillText('PERDIZES',W/2,54);})}));
  const [mx,mz]=ptCasa(P.monitor[0],P.monitor[1]);mon.position.set(mx,L.y+1.025,mz);mon.rotation.y=L.r;scene.add(mon);
  const pl=new THREE.Mesh(new THREE.PlaneGeometry(1.45,.34),new THREE.MeshBasicMaterial({map:placaTex('B3NNY 44','#0d0c10','#ffd21f',384,96)})),[px,pz]=ptCasa(P.placa[0],P.placa[1]+.01);
  pl.position.set(px,L.y+2.84,pz);pl.rotation.y=L.r;scene.add(pl);
}
function comecaEmCasa(){   // quem já dormiu em casa começa o jogo na porta dela
  if(!CASA.L)return;const [x,z]=ptCasa(CASA.L.pts.porta[0],CASA.L.pts.porta[1]);INI={x,z,y:YC,h:CASA.L.r};Object.assign(PL,INI);camY=INI.h+PI;
}
function portaCasa(){const [x,z]=ptCasa(CASA.L.pts.porta[0],CASA.L.pts.porta[1]);return {x,z};}

// cama: dorme 8 horas, vida cheia, salva
function dorme(){
  if(PROC.nivel>0){aviso('NÃO DÁ PRA DORMIR COM A POLÍCIA ATRÁS',2.5);return;}
  if(typeof missaoAtiva==='function'&&missaoAtiva()){aviso('TERMINE O CORRE ANTES DE DORMIR',2.5);return;}
  transicao(()=>{RELOGIO.min+=8*60;PL.vida=100;CASA.dormiu=true;evento('dormiu');salva();grande('JOGO SALVO','Dormiu 8 horas: vida cheia. Agora o jogo começa aqui.',3);},'💤 DORMINDO...',2.4);
}
function come(){
  if(PL.vida>=100){aviso('TÁ DE BARRIGA CHEIA',1.8);return;}
  PL.vida=100;SFX.item();aviso(escolhe(['COMEU UM PÃO COM MORTADELA: VIDA CHEIA','ESQUENTOU O ARROZ COM FEIJÃO: VIDA CHEIA','TOMOU UM AÇAÍ: VIDA CHEIA']),2.5);
}
// sofá: senta virado pra TV e liga; qualquer tecla de andar levanta
function senta(){
  const P=CASA.L.pts,[x,z]=ptCasa(P.sofa[0],P.sofa[1]);Object.assign(PL,{x,z,h:CASA.L.r+PI/2,sentado:true,spd:0,spdA:0,atk:null});PL.y=YC-.4;
  CASA.tvOn=true;CASA.tvT=0;CASA.tvMat.map=CASA.tvTex;CASA.tvMat.color.set(0xffffff);CASA.tvMat.needsUpdate=true;
  aviso(TOQUE?'MEXA O CONTROLE PRA LEVANTAR':'WASD PRA LEVANTAR',2.5);
}
function levanta(){PL.sentado=false;const P=CASA.L.pts,[x,z]=ptCasa(P.sofa[0]+.95,P.sofa[1]);PL.x=x;PL.z=z;PL.y=chaoEm(x,z);PL.chao=true;
  CASA.tvOn=false;CASA.tvMat.map=null;CASA.tvMat.color.set(0x0c0c10);CASA.tvMat.needsUpdate=true;}
function desenhaTv(dt){   // jornal da TV PERDIZES com as manchetes do que aconteceu na cidade
  const x=CASA.tvCtx,W=256,H=144;CASA.tvT+=dt;const t=CASA.tvT;
  const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,'#16306b');g.addColorStop(1,'#0a1430');x.fillStyle=g;x.fillRect(0,0,W,H);
  for(let i=0;i<6;i++){x.fillStyle=`hsla(${(t*40+i*60)%360},70%,55%,.25)`;x.beginPath();x.arc(W/2+Math.sin(t*.7+i)*80,60+Math.cos(t*.9+i*2)*25,18+i*3,0,TAU);x.fill();}
  x.fillStyle='#ffd21f';x.fillRect(0,0,W,22);x.fillStyle='#0d0c10';x.font='700 15px Oswald,Arial';x.textAlign='left';x.textBaseline='middle';x.fillText('TV PERDIZES · AO VIVO',8,12);
  x.fillStyle=(t*2|0)%2?'#e2362b':'#7a1010';x.beginPath();x.arc(W-14,11,5,0,TAU);x.fill();
  x.fillStyle='rgba(13,12,16,.85)';x.fillRect(0,H-30,W,30);x.fillStyle='#fff';x.font='600 16px Oswald,Arial';
  const txt=CASA.manchetes.join('   ◆   '),w=x.measureText(txt).width+80,o=W-(t*45)%(w+W);x.fillText(txt,o,H-15);
  x.fillStyle='#e2362b';x.fillRect(0,H-30,52,30);x.fillStyle='#fff';x.font='700 13px Oswald,Arial';x.fillText('URGENTE',4,H-15);
  CASA.tvTex.needsUpdate=true;
}
function manchete(t){CASA.manchetes.unshift(t);if(CASA.manchetes.length>5)CASA.manchetes.length=5;}

/* ===== o carro da garagem: qualquer carro que parar na garagem vira dele; fica salvo e volta pra casa ===== */
function poeCarroCasa(){
  if(!PL.garagem||!CASA.L||!defVeic(PL.garagem.id))return null;
  if(CASA.car&&VEIC.includes(CASA.car)&&CASA.car!==PL.veic)removeVeic(CASA.car);
  const [x,z]=ptCasa(CASA.L.pts.vaga[0],CASA.L.pts.vaga[1]),cor=PL.garagem.cor===null||PL.garagem.cor===undefined?undefined:PL.garagem.cor;
  const v=montaVeiculo(PL.garagem.id,cor,'parado');v.x=x;v.z=z;v.h=CASA.L.r;v.y=YC;v.fixo=true;v.meu=true;alturaVeic(v,0,true);poeVeic(v);CASA.car=v;return v;
}
function naGaragem(v){if(!CASA.L)return false;const [lx,lz]=locCasa(v.x,v.z),R=CASA.L.pts.garagem;return lx>R[0]&&lx<R[1]&&lz>R[2]&&lz<R[3]-3.5;}
function guardaCarro(v){
  if(v.policia||v.tipo==='viatura'){if(CASA.recusou!==v){CASA.recusou=v;aviso('VIATURA NÃO DÁ PRA GUARDAR: TEM RASTREADOR',2.5);}return;}
  if(CASA.car&&CASA.car!==v&&VEIC.includes(CASA.car))removeVeic(CASA.car);
  PL.garagem={id:v.def.id,cor:v.cor===undefined?null:v.cor};v.meu=true;CASA.car=v;
  grande('CARRO GUARDADO','Agora ele é seu: fica na garagem e volta pra casa sozinho',2.6);SFX.item();evento('guardou',v);salva();
}
// o Tonhão (mecânico) leva o carro da garagem até a rua mais perto do jogador
function entregaCarro(){
  if(!PL.garagem)return 'Você não tem carro na garagem.';
  if(PL.veic)return 'Você já tá num carro.';
  if(!podePagar(100))return 'Precisa de R$ 100.';
  const px=PL.x,pz=PL.z,r=pontoRua(px,pz);if(!r||r.d>40)return 'Não tem rua aqui perto.';
  const g=r.g,lado=((px-r.x)*-g.dz+(pz-r.z)*g.dx)>0?1:-1,off=g.hw-1.3;
  for(const t of [0,6,-6,12,-12,18,-18]){
    const x=r.x+g.dx*t-g.dz*off*lado,z=r.z+g.dz*t+g.dx*off*lado;
    if(VEIC.some(o=>o!==CASA.car&&Math.hypot(o.x-x,o.z-z)<5))continue;
    if(CASA.car&&VEIC.includes(CASA.car))removeVeic(CASA.car);
    const cor=PL.garagem.cor===null||PL.garagem.cor===undefined?undefined:PL.garagem.cor,v=montaVeiculo(PL.garagem.id,cor,'parado');
    v.x=x;v.z=z;v.h=Math.atan2(g.dx,g.dz)+(lado>0?PI:0);v.y=YR;v.meu=true;alturaVeic(v,0,true);poeVeic(v);CASA.car=v;
    paga(100,'Tonhão (entrega do carro)');SFX.porta();salva();return '';}
  return 'A rua tá cheia de carro. Tenta em outro lugar.';
}
function casaUpd(dt){
  RELOGIO.min+=dt;
  if(!CASA.L)return;
  if(PL.sentado){const anda=K.has('KeyW')||K.has('KeyA')||K.has('KeyS')||K.has('KeyD')||K.has('ArrowUp')||K.has('ArrowDown')||K.has('ArrowLeft')||K.has('ArrowRight')||joy.id!==null&&Math.hypot(joy.x,joy.y)>.3||IN.pulo>0||PL.morto;
    if(anda)levanta();}
  if(CASA.tvOn){if((CASA.tvA=(CASA.tvA||0)-dt)<=0){CASA.tvA=.12;desenhaTv(.12);}}
  // guardar: parar um carro dentro da garagem
  const v=PL.veic;
  if(v&&v!==CASA.car&&!v.missao&&!v.remoto&&naGaragem(v)&&Math.abs(v.v)<1){CASA.guardaT+=dt;if(CASA.guardaT>1.1){CASA.guardaT=-99;guardaCarro(v);}}else if(!v||!naGaragem(v))CASA.guardaT=0;
  if((CASA.checaT-=dt)>0)return;CASA.checaT=1;
  const c=CASA.car,dCasa=Math.hypot(PL.x-CASA.L.x,PL.z-CASA.L.z);
  if(c&&!VEIC.includes(c))CASA.car=null;
  // carro queimado: o seguro deixa outro igual na garagem um minuto depois
  if(c&&c.queimado&&c!==PL.veic){if(!CASA.seguroT){CASA.seguroT=60;if(typeof notifica==='function')notifica('🛡️','SEGURO','Seu carro foi destruído. Em 1 minuto tem outro igual na sua garagem.','garagem');}}
  if(CASA.seguroT>0&&(CASA.seguroT-=1)<=0){CASA.seguroT=0;if(CASA.car&&CASA.car!==PL.veic&&VEIC.includes(CASA.car))removeVeic(CASA.car);CASA.car=null;}
  if(!CASA.car&&PL.garagem&&!CASA.seguroT&&dCasa>70)poeCarroCasa();
  // largado longe: o guincho leva de volta pra casa
  if(c&&!c.queimado&&c!==PL.veic&&!naGaragem(c)&&Math.hypot(c.x-PL.x,c.z-PL.z)>260&&!naTela(c.x,c.y+1,c.z,4)&&dCasa>70)poeCarroCasa();
}
function interCasa(){
  if(PL.veic||PL.sentado)return null;
  if(CASA.L){const [lx,lz]=locCasa(PL.x,PL.z),P=CASA.L.pts;
    if(dentroRet(lx,lz,P.casa)){const perto=(p,r)=>Math.hypot(lx-p[0],lz-p[1])<r;
      if(perto(P.cama,1.5))return {txt:'DORMIR (SALVA O JOGO)',bt:'DORMIR',acao:dorme};
      if(perto(P.geladeira,1.1))return {txt:'COMER ALGUMA COISA',bt:'COMER',acao:come};
      if(perto(P.pc,1.1))return {txt:'COMPUTADOR: BANCO',bt:'BANCO',acao:()=>abreCel('banco',{caixa:true})};
      if(perto([P.sofa[0]+.9,P.sofa[1]],1.3))return {txt:'SENTAR E VER TV',bt:'SENTAR',acao:senta};}}
  if(caixaPerto(PL.x,PL.z))return {txt:'CAIXA 24H: DEPOSITAR E SACAR',bt:'CAIXA',acao:()=>abreCel('banco',{caixa:true})};
  return null;
}
// ícone no minimapa (mesmo jeito das lojas); prende=true: fica na beira quando tá longe
function iconeMapa(c,x,z,cx,cz,E,S,cor,txt,prende,tam=10){
  let px=(x-cx)*E,pz=(z-cz)*E;const d=Math.hypot(px,pz),R_=S/2-16;
  if(d>R_){if(!prende)return;px*=R_/d;pz*=R_/d;}
  c.save();c.translate(px,pz);c.rotate(-camY);c.fillStyle='#0d0c10';c.fillRect(-tam,-tam,tam*2,tam*2);c.fillStyle=cor;c.fillRect(-tam+2,-tam+2,tam*2-4,tam*2-4);c.fillStyle='#0d0c10';
  if(txt==='casa'){c.beginPath();c.moveTo(0,-tam+3);c.lineTo(tam-3,-1);c.lineTo(tam-5,-1);c.lineTo(tam-5,tam-4);c.lineTo(-tam+5,tam-4);c.lineTo(-tam+5,-1);c.lineTo(-tam+3,-1);c.closePath();c.fill();
    c.fillStyle=cor;c.fillRect(-2,2,4,tam-6);}
  else{c.font=`700 ${Math.round(tam*1.5)}px Oswald,Arial`;c.textAlign='center';c.textBaseline='middle';c.fillText(txt,0,1);}
  c.restore();
}
EXTRAS.push({
  monta(s){
    RELOGIO.min=typeof s.rel==='number'?s.rel:RELOGIO.min;BANCO.ext=Array.isArray(s.ext)?s.ext:[];PL.garagem=s.gar&&defVeic(s.gar.id)?s.gar:null;CASA.dormiu=!!s.casa;
    montaCasa();montaCaixas();if(PL.garagem)poeCarroCasa();if(CASA.dormiu)comecaEmCasa();
  },
  salva(s){s.rel=Math.round(RELOGIO.min);s.ext=BANCO.ext;s.gar=PL.garagem||null;s.casa=CASA.dormiu?1:0;},
  upd:casaUpd,
  inter:interCasa,
  mapa(c,cx,cz,E,S){
    if(CASA.L)iconeMapa(c,CASA.L.x,CASA.L.z,cx,cz,E,S,'#ffd21f','casa',true,11);
    for(const A of ATMS)iconeMapa(c,A.x,A.z,cx,cz,E,S,'#5dc8ff','$',false,7);
  },
  evento(t,d){
    if(t==='cartao')extrato(-d.v,d.desc||'Cartão de débito');
    else if(t==='roubo')manchete('Assalto na '+d.nome.toLowerCase()+' da '+bairroDe(d.x,d.z).toLowerCase());
    else if(t==='estrela'&&d>=3)manchete('Perseguição policial na '+bairroDe(PL.x,PL.z).toLowerCase());
    else if(t==='explosao')manchete('Carro explode na '+bairroDe(d.x,d.z).toLowerCase());
    else if(t==='preso')manchete('Polícia prende suspeito de amarelo');
    else if(t==='pausa'&&PL.sentado)levanta();
  },
  zera(){BANCO.ext=[];PL.garagem=null;if(CASA.car&&CASA.car!==PL.veic&&VEIC.includes(CASA.car))removeVeic(CASA.car);CASA.car=null;CASA.dormiu=false;},
});
