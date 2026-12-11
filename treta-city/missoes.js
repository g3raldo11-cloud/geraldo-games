'use strict';
/* TRETA CITY: os corres do Bigode. O B3NNY é o aviãozinho: pega a encomenda num lugar e leva pra outro, contra o relógio.
   7 corres de história (cada um abre o próximo) e a ENTREGA RÁPIDA, que dá pra repetir quanto quiser.
   Tudo chega pelo celular: o Bigode manda mensagem e liga, o GPS mostra o caminho e o pagamento cai por PIX. */

const MIS={hist:0,entregas:0,ganho:0,gerente:false,ofereceu:-1,avisoT:14};   // vai pro save
let M=null;   // o corre em andamento
const missaoAtiva=()=>!!M;

// lugares fixos da cidade (os quarteirões especiais e as lojas do bairros.js não mudam de lugar)
const HIST=[
  {nome:'Primeiro corre',pago:300,
   intro:'Fechou, B3NNY. Pega a encomenda com o Magrelo na praça da Bela Vista e leva pro parque do Porto. Sem gracinha, que eu tô de olho.',
   fim:'Mandou bem, moleque. O PIX já caiu.',
   etapas:[{t:'pega',p:[-112,-297],nome:'Praça da Bela Vista',npc:'Magrelo',txt:'Pegue a encomenda com o Magrelo na praça da Bela Vista'},
           {t:'entrega',p:[-294,178],nome:'Parque do Porto',tempo:240,txt:'Leve a encomenda até o parque do Porto'}]},
  {nome:'Três endereços',pago:700,
   intro:'Hoje tem entrega tripla. Pega os pacotes com o Zóio no posto do Porto, deixei um carro lá pra você. São três clientes na Vila Nova, um atrás do outro, e o relógio tá correndo.',
   fim:'Três de três! Assim que eu gosto. PIX na conta.',
   etapas:[{t:'pega',p:[-392,38],nome:'Posto do Porto',npc:'Zóio',pacotes:3,carro:'seda',txt:'Pegue os pacotes no posto do Porto (tem um carro te esperando)'},
           {t:'entrega',p:[-196,392],nome:'Cliente 1 (Vila Nova)',tempo:210,txt:'Entregue o 1º pacote'},
           {t:'entrega',p:[101,392],nome:'Cliente 2 (Vila Nova)',txt:'Entregue o 2º pacote'},
           {t:'entrega',p:[193,297],nome:'Cliente 3 (Vila Nova)',txt:'Entregue o último pacote'}]},
  {nome:'O caloteiro',pago:600,dinheiro:true,
   intro:'Tem um tal de Careca que pegou mercadoria fiado e sumiu. Ele fica perto da lotérica da Bela Vista. Vai lá e traz meus R$ 600. Só um susto, hein: morto não paga ninguém.',
   fim:'Esse aí não esquece mais de pagar. Fica com os 600, é teu.',
   etapas:[{t:'caca',p:[101,-297],nome:'Lotérica da Bela Vista',txt:'Ache o Careca perto da lotérica da Bela Vista'}]},
  {nome:'Blitz',pago:1000,
   intro:'Esse é quente. Pega a encomenda com o Fumaça no estacionamento do Porto. A polícia tá de olho naquele lugar, vai ter que despistar. Depois leva pro parque dos Jardins.',
   fim:'Escapou da blitz! Você é liso, B3NNY. PIX na conta.',
   etapas:[{t:'pega',p:[-485,-81],nome:'Estacionamento do Porto',npc:'Fumaça',estrelas:2,txt:'Pegue a encomenda no estacionamento do Porto'},
           {t:'foge',tempo:180,txt:'A polícia te viu! Despiste a polícia'},
           {t:'entrega',p:[392,-81],nome:'Parque dos Jardins',tempo:240,txt:'Leve a encomenda pro parque dos Jardins'}]},
  {nome:'Carga pesada',pago:1500,
   intro:'Tem uma SUV carregada no Porto. Leva ela pra oficina dos Jardins, que o mecânico de lá é dos nossos. Se amassar muito, a carga estraga.',
   fim:'A carga chegou inteirinha. Respeito! PIX na conta.',
   etapas:[{t:'carro',car:'suv',p:[-294,-81],nome:'SUV no Porto',txt:'Pegue a SUV carregada no Porto'},
           {t:'leva',p:[392,297],nome:'Oficina dos Jardins',tempo:300,minVida:35,txt:'Leve a SUV até a oficina dos Jardins sem amassar'}]},
  {nome:'Guerra',pago:2500,arma:true,
   intro:'Os caras da outra quebrada tão querendo tomar nosso ponto nos galpões do Porto. Te mandei uma pistola, munição e um colete. Vai lá e expulsa eles.',
   fim:'O ponto é nosso de novo. Você virou lenda, B3NNY. PIX na conta.',
   etapas:[{t:'guerra',p:'galpoes',nome:'Galpões do Porto',txt:'Expulse os rivais dos galpões'}]},
  {nome:'Gerente',pago:5000,
   intro:'Chegou a hora, B3NNY. Me encontra na praça dos Jardins. Sem polícia na tua cola, hein.',
   fim:'Agora você é meu gerente: os corres pagam 50% a mais. E o Tufão na sua garagem é presente meu.',
   etapas:[{t:'encontro',p:[485,-485],nome:'Praça dos Jardins',npc:'Bigode',txt:'Encontre o Bigode na praça dos Jardins (sem polícia atrás)'}]},
];
const proximaHistoria=()=>HIST[MIS.hist]||null;
const fator=()=>MIS.gerente?1.5:1;
const corresTemNovo=()=>!M&&!!proximaHistoria()&&MIS.ofereceu===MIS.hist;

/* ===== peças: lugar na calçada, o contato, o carro do corre e a mochila ===== */
function lugarDe(p){
  if(p==='galpoes'){let b=null,bd=1e18;for(const q of QUART)if(q.tipo==='galpoes'){const d=(q.cx+400)**2+(q.cz+200)**2;if(d<bd){bd=d;b=q;}}
    p=b?[b.cx,b.cz]:[-392,-196];}
  const s=calcadaPerto(p[0],p[1]);return {x:s.x,z:s.z};
}
const dPL=(x,z)=>{const p=posJog();return Math.hypot(p.x-x,p.z-z);};
function poeContato(e,nome){
  const p=criaCidadao(e.x,e.z);p.fixo=true;p.missao=true;p.nomeM=nome;p.h=Math.atan2(PL.x-e.x,PL.z-e.z);M.npcs.push(p);return p;
}
function liberaNpc(p){if(!p||p.morto)return;p.fixo=false;p.missao=false;p.ia=null;p.rendido=false;p.est='parado';p.tt=1.5;p.mira=false;}
function carroNaRua(id,x,z){   // estaciona o carro do corre no meio-fio mais perto
  const r=pontoRua(x,z);if(!r)return null;const g=r.g,lado=((x-r.x)*-g.dz+(z-r.z)*g.dx)>0?1:-1,off=g.hw-1.3;
  for(const t of [0,7,-7,14,-14,21,-21,28]){
    const cx=r.x+g.dx*t-g.dz*off*lado,cz=r.z+g.dz*t+g.dx*off*lado;
    if(VEIC.some(o=>Math.hypot(o.x-cx,o.z-cz)<5))continue;
    const v=montaVeiculo(id,escolhe(CORES),'parado');v.x=cx;v.z=cz;v.h=Math.atan2(g.dx,g.dz)+(lado>0?PI:0);v.y=YR;v.fixo=true;v.missao=true;alturaVeic(v,0,true);poeVeic(v);
    M.carros.push(v);return v;}
  return null;
}
const MOCHILA=(()=>{const g=new THREE.Group(),m=new THREE.MeshLambertMaterial({color:0x2b2b33}),a=new THREE.MeshLambertMaterial({color:0xffd21f});
  caixa(.34,.42,.17,m,0,0,0,g);caixa(.26,.15,.05,m,0,-.08,-.105,g);caixa(.36,.035,.19,a,0,.12,0,g);caixa(.035,.4,.03,a,-.12,0,.1,g);caixa(.035,.4,.03,a,.12,0,.1,g);
  g.position.set(0,.36,-.2);g.visible=false;PL.J.chest.add(g);return g;})();
function mochila(on){MOCHILA.visible=!!on;}

/* ===== começar, andar de etapa, terminar ===== */
function comecaHistoria(){const h=proximaHistoria();if(h)inicia(h,'hist');}
function comecaEntrega(){
  if(M)return;const P=posJog();let a=-1,b=-1;
  for(let k=0;k<25&&a<0;k++)a=calcadaAleatoria(P.x,P.z,90,260);
  if(a<0)for(let k=0;k<25&&a<0;k++)a=calcadaAleatoria(P.x,P.z,40,400);
  if(a<0){aviso('SEM CORRE AGORA, TENTA DAQUI A POUCO',2.5);return;}
  const ax=PCX[a],az=PCZ[a];
  for(let k=0;k<40&&b<0;k++)b=calcadaAleatoria(ax,az,300,650);
  if(b<0)for(let k=0;k<40&&b<0;k++)b=calcadaAleatoria(ax,az,150,700);
  if(b<0){aviso('SEM CORRE AGORA, TENTA DAQUI A POUCO',2.5);return;}
  const bx=PCX[b],bz=PCZ[b],rota=rotaAte({x:ax,z:az},{x:bx,z:bz});let len=0;for(let i=1;i<rota.length;i++)len+=Math.hypot(rota[i][0]-rota[i-1][0],rota[i][1]-rota[i-1][1]);
  const pago=Math.round((150+Math.hypot(bx-ax,bz-az)*.8)*fator()/10)*10,ba=n=>{const s=bairroDe(...n);return s.charAt(0)+s.slice(1).toLowerCase();};
  inicia({nome:'Entrega rápida',pago,rapida:true,
    intro:escolhe(['Corre rápido: pega na '+ba([ax,az])+' e entrega na '+ba([bx,bz])+'. Paga '+reais(pago)+'.','Tem cliente esperando na '+ba([bx,bz])+'. A encomenda tá na '+ba([ax,az])+'. Voa!']),
    fim:escolhe(['Chegou certinho. PIX na conta.','Cliente feliz, Bigode feliz. PIX caiu.','É isso, aviãozinho! Tá pago.']),
    etapas:[{t:'pega',p:[ax,az],nome:'Coleta ('+ba([ax,az])+')',npc:'Contato',x9:true,txt:'Pegue a encomenda'},
            {t:'entrega',p:[bx,bz],nome:'Cliente ('+ba([bx,bz])+')',tempo:Math.round(len/8+40),txt:'Entregue a encomenda'}]},'rapida');
}
function inicia(def,tipo){
  if(M||PL.morto||G.preso||G.st!=='jogo')return;
  M={def,tipo,etapa:-1,t:null,npcs:[],carros:[],alvo:null,pacote:0,item:null,careca:null,rivais:[],carro:null,dica:''};
  for(const e of def.etapas){e.pessoa=null;if(e.p){const l=lugarDe(e.p);e.x=l.x;e.z=l.z;if(e.p==='galpoes'){const b=bairroDe(e.x,e.z);e.nome='Galpões ('+b.charAt(0)+b.slice(1).toLowerCase()+')';}}}
  mensagem('bigode',def.intro);MIS.ofereceu=-1;
  grande(def.nome.toUpperCase(),'Corre do Bigode · paga '+reais(Math.round(def.pago*(def.rapida?1:fator()))),2.6);SFX.estrela();
  if(def.arma){if(PL.inv.pistola)PL.inv.pistola.res+=36;else PL.inv.pistola={mun:ARM.pistola.pente,res:36};if(ARM[PL.arma].corpo)PL.arma='pistola';PL.colete=100;
    depois(1.5,()=>aviso('O BIGODE TE MANDOU UMA PISTOLA E UM COLETE',3));}
  proxEtapa();redesenha('corres','msg','conversa');
}
function proxEtapa(){
  if(!M)return;M.etapa++;const e=M.def.etapas[M.etapa];
  if(!e){completa();return;}
  if(e.tempo)M.t=e.tempo;
  M.alvo=e.x!==undefined?{x:e.x,z:e.z,nome:e.nome}:null;
  if(M.alvo)gpsPara(e.x,e.z,e.nome,true);else gpsTira();
  if(e.carro)carroNaRua(e.carro,e.x,e.z);
  if(e.t==='carro'){M.carro=carroNaRua(e.car,e.x,e.z);if(M.carro){M.alvo={x:M.carro.x,z:M.carro.z,nome:e.nome};gpsPara(M.carro.x,M.carro.z,e.nome,true);}}
  if(e.t==='caca')poeCareca(e);
  if(e.t==='guerra')poeRivais(e);
  if(M.etapa>0&&e.txt)aviso(e.txt.toUpperCase(),3);
}
function completa(){
  const d=M.def,v=d.dinheiro?d.pago:Math.round(d.pago*(d.rapida?1:fator()));
  if(!d.dinheiro)recebePix(v,'Bigode');
  MIS.ganho+=v;CEL.st.corres++;CEL.st.ganho+=v;if(d.rapida)MIS.entregas++;
  const era=M.tipo;limpa();
  grande('CORRE FEITO!',(d.dinheiro?'+ '+reais(v)+' na mão':'+ '+reais(v)+' no PIX')+(MIS.gerente&&!d.rapida?' (gerente: +50%)':''),3.5);SFX.grana();
  depois(1.2,()=>mensagem('bigode',d.fim));
  if(era==='hist'){
    MIS.hist++;
    if(d.nome==='Gerente'){MIS.gerente=true;PL.garagem={id:'tufao',cor:CORES[1]};if(CASA.car&&CASA.car!==PL.veic&&VEIC.includes(CASA.car))removeVeic(CASA.car);CASA.car=null;poeCarroCasa();
      depois(4,()=>notifica('🚗','GARAGEM','O Tufão do Bigode tá na sua garagem!','garagem'));postaBafo('Dizem que tem gerente novo na quebrada... 👀');}
    const h=proximaHistoria();
    if(h)depois(9,()=>{if(M)return;MIS.ofereceu=MIS.hist;mensagem('bigode','Tenho outro corre pra você: '+h.nome.toUpperCase()+'. Paga '+reais(Math.round(h.pago*fator()))+'. Responde aqui ou me liga.');});
    else depois(9,()=>mensagem('bigode','Agora é só entrega rápida, gerente. Me liga quando quiser trabalhar.'));
  }
  salva();
}
function falha(motivo){
  if(!M)return;const era=M.tipo;limpa();
  grande('CORRE FALHOU',motivo,3.2);if(CFG.som){bip(392,392,.18,'square',.07);bip(262,262,.35,'square',.07,.2);}
  depois(2.5,()=>mensagem('bigode',escolhe(['Vacilou, hein. Quando tiver pronto, me chama de novo.','Que papelão, B3NNY. Tenta de novo depois.','Assim não dá, moleque. Respira e tenta outra vez.'])));
  if(era==='hist')MIS.ofereceu=MIS.hist;
}
function desiste(){if(M)falha('Você desistiu do corre');}
function limpa(){
  mochila(false);if(GPS.alvo&&GPS.alvo.missao)gpsTira();
  for(const p of M.npcs)liberaNpc(p);
  for(const p of M.rivais)if(!p.morto){p.ia=null;p.missao=false;p.mira=false;p.semCrime=false;p.est='foge';p.fx=PL.x;p.fz=PL.z;p.tt=8;p.tr=0;}
  if(M.careca&&!M.careca.morto)liberaNpc(M.careca);
  for(const v of M.carros)v.missao=false;
  M=null;$('missao').classList.remove('on');redesenha('corres');
}

/* ===== quem aparece nos corres ===== */
function poeCareca(e){   // o caloteiro: espera na calçada, corre quando te vê e se rende quando leva um tapa
  const p=criaCidadao(e.x,e.z);Object.assign(p,{missao:true,vida:200,vidaMax:200,vAnt:200,ia:iaFujao,estM:'espera',nomeM:'Careca',tf:0,tr:0,fx:p.x,fz:p.z,parado:0});M.careca=p;
}
function iaFujao(p,dt){
  const P=posJog(),d=Math.hypot(P.x-p.x,P.z-p.z);
  if(p.vida<p.vAnt&&!p.morto){p.ia=iaRendido;p.rendido=true;p.spd=0;
    const it=novoItem('grana',p.x,p.z,{val:600});if(M){M.item=it;M.alvo={x:it.x,z:it.z,nome:'Os R$ 600'};gpsPara(it.x,it.z,'Os R$ 600',true);}
    aviso('O CARECA SE RENDEU! PEGUE O DINHEIRO',3);return;}
  p.vAnt=p.vida;p.rendido=false;
  if(p.estM==='espera'){p.spd=0;p.h+=Math.sin(G.t*.7)*dt*.4;if(d<20){p.estM='foge';aviso('O CARECA TE VIU! PEGA ELE!',2.5);if(CFG.som)bip(700,500,.15,'square',.06);}return;}
  p.tf+=dt;const vel=p.tf>22?4.3:5.7;p.tr-=dt;
  if(p.tr<=0){const a=Math.atan2(p.x-P.x,p.z-P.z)+(Math.random()-.5)*1.3;p.fx=p.x+Math.sin(a)*16;p.fz=p.z+Math.cos(a)*16;p.tr=.7+Math.random()*.7;}
  if(vaiPara(p,p.fx,p.fz,vel,dt,8)){p.parado+=dt;if(p.parado>.25){const a=p.h+(Math.random()<.5?1.7:-1.7);p.fx=p.x+Math.sin(a)*12;p.fz=p.z+Math.cos(a)*12;p.parado=0;p.tr=1;}}else p.parado=0;
}
function iaRendido(p){p.spd=0;p.rendido=true;p.h=Math.atan2(PL.x-p.x,PL.z-p.z);}
function poeRivais(e){   // 5 rivais armados na calçada dos galpões
  const usados=[];
  for(let k=0;k<30&&M.rivais.length<5;k++){
    const a=k*2.4,r=4+k*.9,s=calcadaPerto(e.x+Math.sin(a)*r,e.z+Math.cos(a)*r);
    if(usados.some(u=>Math.hypot(u.x-s.x,u.z-s.z)<2.6))continue;usados.push(s);
    const p=criaCidadao(s.x,s.z);Object.assign(p,{missao:true,semCrime:true,vida:60,vidaMax:60,ia:iaRival,alerta:false,cd:1.5+Math.random(),lado:Math.random()<.5?1:-1,dist:7+Math.random()*6,arma:'pistola'});
    p.h=Math.random()*TAU;poeArma(p);M.rivais.push(p);}
}
function alertaRivais(){if(!M)return;for(const r of M.rivais)if(!r.alerta){r.alerta=true;r.cd=.6+Math.random()*1.4;}}
function iaRival(p,dt){
  p.cd-=dt;p.rendido=false;
  const V=PL.veic,ax=V?V.x:PL.x,az=V?V.z:PL.z,ay=V?V.y+.8:PL.y+1.2,d=Math.hypot(ax-p.x,az-p.z);
  if(PL.morto||G.preso){p.mira=false;p.spd=0;return;}
  if(!p.alerta){p.spd=0;p.mira=false;p.h+=Math.sin(G.t*.8+p.ph)*dt*.5;if(d<26||p.vida<p.vidaMax)alertaRivais();return;}
  if((p.vt=(p.vt||0)-dt)<=0){p.vt=.3;p.ve=enxerga(p.x,p.y+1.55,p.z,ax,ay,az);}
  const alvoA=Math.atan2(ax-p.x,az-p.z);
  if(d>p.dist+3||!p.ve){p.mira=p.ve&&d<30;if(vaiPara(p,ax,az,p.mira?2.4:4.3,dt,8)){const a=p.h+p.lado*1.5;movePessoa(p,Math.sin(a)*2,Math.cos(a)*2,dt*4);}}
  else{p.mira=true;p.h+=clamp(angDif(p.h,alvoA),-8*dt,8*dt);if(Math.random()<dt*.5)p.lado*=-1;
    const x0=p.x,z0=p.z;movePessoa(p,Math.cos(p.h)*p.lado*1.5,-Math.sin(p.h)*p.lado*1.5,dt);p.spd=Math.hypot(p.x-x0,p.z-z0)/dt;}
  if(p.ve&&d<32&&p.cd<=0&&Math.abs(angDif(p.h,alvoA))<.5){policiaAtira(p,d);p.cd=1.5+Math.random()*1.1;}
}

/* ===== a cada passo ===== */
function chegou(x,z){
  const P=posJog(),d=Math.hypot(P.x-x,P.z-z);
  if(PL.veic){if(d<9){if(Math.abs(PL.veic.v)<4)return true;M.dica='PARE AQUI';}return false;}
  return d<2.8;
}
function missaoUpd(dt){
  if(!M){   // o primeiro contato do Bigode chega sozinho uns segundos depois de começar
    if(MIS.hist===0&&MIS.ofereceu!==0&&!PL.morto&&(MIS.avisoT-=dt)<=0){MIS.ofereceu=0;MIS.avisoT=1e9;
      mensagem('bigode','E aí, B3NNY. Aqui é o Bigode. Tô precisando de um aviãozinho e me falaram bem de você. Topa um corre? Responde aqui.');}
    return;}
  if(PL.morto||G.preso)return;
  M.dica='';
  if(M.t!==null){M.t-=dt;if(M.t<=0){falha('O tempo acabou');return;}}
  const e=M.def.etapas[M.etapa];if(!e)return;
  if(e.t==='pega'||e.t==='entrega'||e.t==='encontro'){
    const d=dPL(e.x,e.z);
    if(!e.pessoa&&d<110)e.pessoa=poeContato(e,e.npc||'Cliente');
    const p=e.pessoa;
    if(p){if(p.morto){falha(e.t==='encontro'?'Você apagou o Bigode?!':'Você apagou o contato');return;}if(d<25)p.h+=clamp(angDif(p.h,Math.atan2(PL.x-p.x,PL.z-p.z)),-4*dt,4*dt);}
    if(e.t==='encontro'&&PROC.nivel>0){if(d<60)M.dica='DESPISTE A POLÍCIA PRIMEIRO';return;}
    if(chegou(e.x,e.z)){
      if(e.t==='pega'){M.pacote=e.pacotes||1;mochila(true);SFX.item();aviso(M.pacote>1?'PEGOU '+M.pacote+' PACOTES':'PEGOU A ENCOMENDA',2);
        if(e.estrelas)depois(1.2,()=>{sobe(0,e.estrelas);aviso('SUJOU! A POLÍCIA TÁ VINDO',2.5);});
        else if(e.x9&&Math.random()<.2)depois(2,()=>{sobe(0,1);aviso('UM X9 TE DEDUROU PRA POLÍCIA!',2.5);});}
      else if(e.t==='entrega'){M.pacote=Math.max(0,M.pacote-1);if(!M.pacote)mochila(false);SFX.grana();aviso('ENTREGUE!',1.6);}
      else{SFX.item();}
      if(p)depois(2,()=>liberaNpc(p));
      proxEtapa();}
  }
  else if(e.t==='foge'){if(PROC.nivel===0){aviso('DESPISTOU A POLÍCIA!',2);proxEtapa();}}
  else if(e.t==='carro'){
    const v=M.carro;if(!v||!VEIC.includes(v)||v.queimado){falha('A SUV foi destruída');return;}
    if(PL.veic===v){proxEtapa();return;}M.alvo.x=v.x;M.alvo.z=v.z;
  }
  else if(e.t==='leva'){
    const v=M.carro;if(!v||!VEIC.includes(v)||v.queimado||v.vida<e.minVida){falha('A carga estragou: a SUV amassou demais');return;}
    if(PL.veic!==v){M.dica='VOLTE PRA SUV';if((M.gT=(M.gT||0)-dt)<=0){M.gT=1;gpsPara(v.x,v.z,'A SUV',true);}return;}
    if(GPS.alvo&&GPS.alvo.nome==='A SUV')gpsPara(e.x,e.z,e.nome,true);
    if(chegou(e.x,e.z)){SFX.ferramenta();proxEtapa();}
  }
  else if(e.t==='caca'){
    const p=M.careca;if(!p)return;
    if(M.item){if(!ITENS.includes(M.item))proxEtapa();return;}
    if(p.morto){falha('Morto não paga ninguém');return;}
    if((M.gT=(M.gT||0)-dt)<=0){M.gT=.5;M.alvo={x:p.x,z:p.z,nome:'Careca'};GPS.alvo={x:p.x,z:p.z,nome:'Careca',missao:true};}
    if(p.estM==='foge'&&dPL(p.x,p.z)>160){falha('O Careca fugiu');}
  }
  else if(e.t==='guerra'){
    const vivos=M.rivais.filter(p=>!p.morto);
    if(!vivos.length){aviso('O PONTO É NOSSO!',2.5);proxEtapa();return;}
    if(dPL(e.x,e.z)>220&&M.rivais.some(p=>p.alerta)){falha('Você fugiu da briga');return;}
    if(M.rivais.some(p=>p.alerta)&&GPS.alvo){gpsTira();}
  }
}
function missaoHud(){
  const el=$('missao');if(!M){return;}
  el.classList.add('on');const e=M.def.etapas[M.etapa]||{};
  let txt=e.txt||'';
  if(e.t==='guerra'){const n=M.rivais.filter(p=>!p.morto).length;txt=n+(n===1?' rival':' rivais')+' nos galpões';}
  if(e.t==='caca'&&M.item)txt='Pegue os R$ 600 do chão';
  if(e.t==='caca'&&M.careca&&M.careca.estM==='foge'&&!M.item)txt='Pegue o Careca! (um tapa ou tiro e ele se rende)';
  if(M.pacote>1)txt+=' · '+M.pacote+' pacotes';
  if(M.dica)txt=M.dica;
  const a=GPS.alvo&&M.alvo?dPL(GPS.alvo.x,GPS.alvo.z):-1;
  $('mNome').textContent=M.def.nome.toUpperCase();$('mObj').textContent=txt+(a>=0&&e.t!=='guerra'?' · '+kmTxt(a):'');
  const t=$('mTempo');if(M.t!==null){const s=Math.max(0,Math.ceil(M.t));t.textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');t.className=s<=20?'pouco':'';}else t.textContent='';
}

/* ===== o app Corres do celular ===== */
function corresHTML(){
  const h=proximaHistoria(),pg=v=>reais(Math.round(v*fator()));
  let s='';
  if(M){const e=M.def.etapas[M.etapa]||{};s+=`<div class="cGrupo"><small>CORRE AGORA</small><div class="cCorre on"><b>${M.def.nome.toUpperCase()}</b><span id="cObjM">${e.txt||''}</span><em id="cTempoM"></em></div>
    <div class="cLin">${M.alvo?'<button class="cBt" data-a="mGps">🗺️ VER NO MAPA</button>':''}<button class="cBt cVerm" data-a="mDesiste">DESISTIR</button></div></div>`;}
  else{
    s+=`<div class="cGrupo"><small>HISTÓRIA (${Math.min(MIS.hist,HIST.length)}/${HIST.length})</small>`;
    if(h)s+=`<div class="cCorre"><b>${h.nome.toUpperCase()}</b><span>${h.etapas.map(e=>e.nome).filter(Boolean).join(' → ')}</span><em>${h.dinheiro?reais(h.pago)+' em dinheiro':pg(h.pago)}</em></div>
      <button class="cBt cVerde" data-a="mHist">COMEÇAR O CORRE</button>`;
    else s+='<p class="cDica">Você fez todos os corres da história. Agora você é o gerente do Bigode!</p>';
    s+=`</div><div class="cGrupo"><small>ENTREGA RÁPIDA · dá pra repetir</small><p class="cDica">Pega numa calçada aqui perto e leva pra outro bairro antes do tempo acabar. Às vezes um X9 chama a polícia.</p>
      <button class="cBt" data-a="mEntrega">PEGAR UMA ENTREGA</button></div>`;}
  s+=`<div class="cStats">${[['🎒','Corres da história',Math.min(MIS.hist,HIST.length)+'/'+HIST.length],['📦','Entregas rápidas',MIS.entregas],['💸','Ganho total',reais(MIS.ganho)],['👑','Cargo',MIS.gerente?'Gerente':'Aviãozinho']]
    .map(([i,n,v])=>`<div class="cStat"><i>${i}</i><span>${n}</span><b>${v}</b></div>`).join('')}</div>`;
  return s;
}
function corresVivo(){const t=$('cTempoM');if(t&&M)t.textContent=M.t!==null?Math.max(0,Math.ceil(M.t))+' s':'';const o=$('cObjM');if(o&&M)o.textContent=$('mObj').textContent;}
const ACAO_CORRE={
  mHist:()=>{fechaCel(true);comecaHistoria();},
  mEntrega:()=>{fechaCel(true);comecaEntrega();},
  mDesiste:()=>{desiste();desenhaCel();},
  mGps:()=>{CEL.app=null;CEL.pilha=[];abreApp('mapa');},
};

EXTRAS.push({
  monta(s){const m=s.mis||{};MIS.hist=m.h||0;MIS.entregas=m.e||0;MIS.ganho=m.g||0;MIS.gerente=!!m.ger;MIS.ofereceu=m.o===undefined?-1:m.o;MIS.avisoT=14;},
  salva(s){s.mis={h:MIS.hist,e:MIS.entregas,g:MIS.ganho,ger:MIS.gerente?1:0,o:MIS.ofereceu};},
  upd:missaoUpd,
  hud:missaoHud,
  evento(t){
    if(t==='morreu'&&M)falha('Você apagou');
    else if(t==='preso'&&M)falha('A polícia te pegou com a encomenda');
  },
  zera(){if(M)limpa();MIS.hist=0;MIS.entregas=0;MIS.ganho=0;MIS.gerente=false;MIS.ofereceu=-1;MIS.avisoT=14;},
});
