'use strict';
/* TRETA CITY: o mundo (jogador, câmera, lojas, oficina, itens, polícia, HUD e o loop do jogo) */
if(TOQUE){document.body.classList.add('toque');
  $('tecl').innerHTML='<b>Lado esquerdo</b>: andar e dirigir · <b>lado direito</b>: girar a câmera · <b>TIRO</b> mira sozinho em quem tá mais perto · <b>CARRO</b> entra e sai · os outros botões aparecem quando dá pra usar';}
$('tecl2').innerHTML=$('tecl').innerHTML;

/* ===== jogador ===== */
const PL=novaPessoa(montaB3nny(),{tipo:'pl',alt:1.85,grana:0,colete:0,inv:{mao:{mun:0,res:0}},lado:0,cd:0,recT:0,atirando:0,golpeT:0,gatilho:false,buzT:0,montado:false});
const PROC={nivel:0,semVer:0,prende:0,visto:false,vT:0,pisca:0};
let FRUST=new THREE.Frustum();const _pm=new THREE.Matrix4(),_sph=new THREE.Sphere();
const naTela=(x,y,z,r)=>{_sph.center.set(x,y,z);_sph.radius=r;return FRUST.intersectsSphere(_sph);};
let tremorV=0;const tremor=v=>{tremorV=Math.max(tremorV,v);};
let INI={x:2,z:-13,h:-PI/2};
const LIMITE={civ:TOQUE?11:20,transito:TOQUE?3:6,parados:TOQUE?6:9};

function salva(){LS('tc_save',JSON.stringify({g:Math.round(PL.grana),inv:PL.inv,a:PL.arma,c:Math.round(PL.colete)}));}
function carregaSave(){try{const s=JSON.parse(LS('tc_save')||'null');if(s){PL.grana=s.g||0;PL.inv=s.inv&&s.inv.mao?s.inv:{mao:{mun:0,res:0}};PL.arma=PL.inv[s.a]?s.a:'mao';PL.colete=s.c||0;}}catch(e){}}

/* ===== lojas, oficina, pronto-socorro e delegacia ===== */
const LOJAS=[
  {id:'merc',nome:'MERCADINHO',tipo:'roubo',x:-9.75,z:-8.6,r:3.1416,cor:'#2f8f3a'},
  {id:'pad',nome:'PADARIA',tipo:'roubo',x:33.25,z:-35.4,r:0,cor:'#b8741f'},
  {id:'farm',nome:'FARMÁCIA',tipo:'roubo',x:64.9,z:59.75,r:-1.5708,cor:'#1f7ac2'},
  {id:'lot',nome:'LOTÉRICA',tipo:'roubo',x:-44.75,z:-35.9,r:0,cor:'#1c5fb0'},
  {id:'lanch',nome:'LANCHONETE',tipo:'roubo',x:-79.9,z:35.5,r:1.5708,cor:'#d8461f'},
  {id:'armas',nome:'LOJA DE ARMAS',tipo:'armas',x:70.25,z:-35.9,r:0,cor:'#2b2b2b'},
  {id:'ofic',nome:'OFICINA MECÂNICA',tipo:'oficina',x:-95.75,z:-8.6,r:3.1416,cor:'#e3b81c'},
  {id:'hosp',nome:'PRONTO-SOCORRO',tipo:'hospital',x:70.4,z:-145.25,r:-1.5708,cor:'#d81f2a'},
  {id:'deleg',nome:'DELEGACIA',tipo:'delegacia',x:69.4,z:144.75,r:-1.5708,cor:'#1d3f8f'},
];
const lojaMundo=(L,lx,lz)=>[L.x+lx*Math.cos(L.r)+lz*Math.sin(L.r),L.z-lx*Math.sin(L.r)+lz*Math.cos(L.r)];
function placaTex(txt,cor,fundo,w=512,h=96){return canvasTex(w,h,(x,W,H)=>{x.fillStyle=fundo;x.fillRect(0,0,W,H);x.strokeStyle=cor;x.lineWidth=8;x.strokeRect(4,4,W-8,H-8);
  x.fillStyle=cor;let f=70;x.font=`700 ${f}px Oswald,'Arial Narrow',Arial,sans-serif`;while(x.measureText(txt).width>W-40&&f>20){f-=4;x.font=`700 ${f}px Oswald,'Arial Narrow',Arial,sans-serif`;}
  x.textAlign='center';x.textBaseline='middle';x.fillText(txt,W/2,H/2+3);});}
const listraTex=c=>canvasTex(64,32,(x,W,H)=>{for(let i=0;i<8;i++){x.fillStyle=i%2?'#f4f1ea':c;x.fillRect(i*8,0,8,H);}});
const prateleiraTex=canvasTex(256,128,(x,W,H)=>{x.fillStyle='#6b4a2f';x.fillRect(0,0,W,H);const cs=['#d8302a','#f2c230','#2f8f3a','#1f7ac2','#f4f1ea','#e0592a','#7a3fa0'];
  for(let r=0;r<4;r++){x.fillStyle='#3d2a1a';x.fillRect(0,r*32+28,W,4);for(let i=0;i<20;i++){x.fillStyle=cs[(r*7+i*3)%cs.length];const w=6+(i*7%6);x.fillRect(4+i*12.5,r*32+8+(i%3),w,20-(i%3));}}});
const cruzTex=canvasTex(64,64,(x,W,H)=>{x.fillStyle='#fff';x.fillRect(0,0,W,H);x.fillStyle='#d81f2a';x.fillRect(24,8,16,48);x.fillRect(8,24,48,16);});
function caixa(w,h,d,mat,x,y,z,pai){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);pai.add(m);return m;}
function montaLoja(L){
  const g=new THREE.Group(),pts=[];let base=99;
  const W=L.tipo==='oficina'?7:4.6,D=L.tipo==='oficina'?7.4:3.6;
  for(let a=-W/2;a<=W/2;a+=.5)for(let b=-D/2;b<=D/2;b+=.5){const [x,z]=lojaMundo(L,a,b),i=cel(x,z);if(i>=0&&!BK[i])base=Math.min(base,FL[i]);}
  if(base>90)base=piso(L.x,L.z);L.y=base;
  g.position.set(L.x,base,L.z);g.rotation.y=L.r;
  const parede=vazado(new THREE.MeshLambertMaterial({color:0xe9e1cf})),teto=vazado(new THREE.MeshLambertMaterial({color:0x4a4a50})),corM=new THREE.MeshLambertMaterial({color:new THREE.Color(L.cor)});
  const placa=vazado(new THREE.MeshBasicMaterial({map:placaTex(L.nome,L.tipo==='oficina'?'#0d0c10':'#ffffff',L.tipo==='oficina'?'#e3b81c':L.cor)}));
  if(L.tipo==='oficina'){
    for(const [x,z] of [[-3.2,-3.4],[3.2,-3.4],[-3.2,3.4],[3.2,3.4]])caixa(.28,3.6,.28,teto,x,1.8,z,g);
    caixa(6.6,3.6,.22,parede,0,1.8,-3.55,g);caixa(7.2,.28,7.6,teto,0,3.7,0,g);
    const s=caixa(6,1,.16,placa,0,4.35,3.55,g);
    const pneu=new THREE.MeshLambertMaterial({color:0x202022});for(let i=0;i<4;i++){const t=new THREE.Mesh(new THREE.TorusGeometry(.32,.13,8,16),pneu);t.rotation.x=PI/2;t.position.set(-2.6,.13+i*.25,-2.7);g.add(t);}
    const tambor=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.9,14),new THREE.MeshLambertMaterial({color:0x2a5fa0}));tambor.position.set(-2.6,.45,-1.6);g.add(tambor);
    caixa(.9,.8,.45,new THREE.MeshLambertMaterial({color:0xc0201e}),2.5,.4,-3.1,g);
    const chao=new THREE.Mesh(new THREE.PlaneGeometry(6.4,6.8).rotateX(-PI/2),new THREE.MeshLambertMaterial({color:0x6a6862,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));chao.position.y=.03;g.add(chao);
    // chão da oficina liso (dá pra entrar com o carro) e as paredes, pneus e tambor no mapa de colisão
    for(let a=-3;a<=3;a+=.25)for(let b=-3.3;b<=6;b+=.25){const [wx,wz]=lojaMundo(L,a,b),i=cel(wx,wz);if(i>=0&&Math.abs(FL[i]-base)<1.5){BK[i]=0;FL[i]=base;}}
    for(const [x,z] of [[-3.2,-3.4],[3.2,-3.4],[-3.2,3.4],[3.2,3.4]]){const [wx,wz]=lojaMundo(L,x,z);carimba(wx,wz,L.r,.5,.5,4,base);}
    const [bx,bz]=lojaMundo(L,0,-3.55);carimba(bx,bz,L.r,6.8,.5,4,base);
    const [px_,pz_]=lojaMundo(L,-2.6,-2.2);carimba(px_,pz_,L.r,.9,2,1.2,base);
    const [tx_,tz_]=lojaMundo(L,2.5,-3.1);carimba(tx_,tz_,L.r,.9,.5,1,base);
    L.zona=[0,0,3,3.2];L.p=null;
    const [mx,mz]=lojaMundo(L,2.2,-2.2);L.func={x:mx,z:mz};
  }else{
    caixa(4.4,2.7,.15,parede,0,1.35,-1.6,g);caixa(.15,2.7,3.2,parede,-2.15,1.35,0,g);caixa(.15,2.7,3.2,parede,2.15,1.35,0,g);
    caixa(4.8,.2,3.9,teto,0,2.8,.1,g);
    const balc=caixa(4.1,1.02,.5,corM,0,.51,1.25,g);caixa(4.2,.06,.6,teto,0,1.05,1.25,g);
    const tol=caixa(4.7,.06,1.2,new THREE.MeshLambertMaterial({map:listraTex(L.cor)}),0,2.6,2.25,g);tol.rotation.x=.38;
    caixa(4.3,.8,.14,placa,0,3.32,1.6,g);
    if(L.tipo==='armas'){caixa(4,2.1,.06,new THREE.MeshLambertMaterial({color:0x2a2622}),0,1.45,-1.5,g);
      ['pistola','faca','sub','escopeta','fuzil','carabina','sniper'].forEach((id,i)=>{const m=armaMesh(id);if(!m)return;m.scale.setScalar(1.2);m.rotation.y=PI/2;m.position.set(i<2?-1.2+i*.9:0,i<2?2.2:.7+(i-2)*.33,-1.42);if(i>=2){m.position.x=.3;}g.add(m);});}
    else if(L.tipo==='hospital')caixa(.9,.9,.05,new THREE.MeshBasicMaterial({map:cruzTex}),0,1.8,-1.5,g);
    else if(L.tipo==='delegacia'){caixa(4,1.5,.06,new THREE.MeshLambertMaterial({color:0x1d3f8f}),0,1.5,-1.5,g);caixa(1.2,.7,.06,new THREE.MeshLambertMaterial({color:0xe9e1cf}),0,1.6,-1.45,g);}
    else caixa(4,1.8,.4,new THREE.MeshLambertMaterial({map:prateleiraTex}),0,1,-1.3,g);
    const [cx,cz]=lojaMundo(L,0,-.1);carimba(cx,cz,L.r,4.7,3.75,3,base);
    L.zona=[0,2.4,1.9,1.4];
    const [fx_,fz]=lojaMundo(L,0,.3);L.func={x:fx_,z:fz};
  }
  scene.add(g);L.g=g;L.estado='aberta';L.cool=0;L.prog=0;
  const [sx,sz]=lojaMundo(L,0,L.tipo==='oficina'?5:3.6);L.sai={x:sx,z:sz,h:L.r};
  if(['roubo','armas','oficina'].includes(L.tipo))poeFuncionario(L);
}
function poeFuncionario(L){
  const p=criaCidadao(L.func.x,L.func.z);p.fixo=true;p.loja=L;p.h=L.r;p.y=L.y;p.vida=40;L.p=p;
}
function naZona(L,x,z){const dx=x-L.x,dz=z-L.z,c=Math.cos(L.r),s=Math.sin(L.r),lx=dx*c-dz*s,lz=dx*s+dz*c,[zx,zz,hx,hz]=L.zona;return Math.abs(lx-zx)<hx&&Math.abs(lz-zz)<hz;}

/* ===== itens no chão ===== */
const ITENS=[];
const MAT_GRANA=new THREE.MeshLambertMaterial({color:0x3fae49}),MAT_VIDA=new THREE.MeshLambertMaterial({map:cruzTex}),MAT_COLETE=new THREE.MeshLambertMaterial({color:0x27406e});
const aneLGeo=new THREE.RingGeometry(.42,.6,24).rotateX(-PI/2);
function novoItem(tipo,x,z,o={}){
  const g=new THREE.Group();let m;
  if(tipo==='grana'){m=new THREE.Group();for(let i=0;i<3;i++)caixa(.32,.06,.16,MAT_GRANA,(i-1)*.05,i*.065,(i%2)*.04,m);}
  else if(tipo==='vida')m=new THREE.Mesh(new THREE.BoxGeometry(.4,.4,.4),MAT_VIDA);
  else if(tipo==='colete')m=new THREE.Mesh(new THREE.BoxGeometry(.45,.5,.18),MAT_COLETE);
  else{m=armaMesh(o.arma);m.scale.setScalar(o.arma==='pistola'||o.arma==='faca'?2.2:1.3);m.rotation.y=PI/2;}
  const cor={grana:0x5dff6a,vida:0xff4a4a,colete:0x4a8bff,arma:0xffd21f}[tipo];
  const an=new THREE.Mesh(aneLGeo,new THREE.MeshBasicMaterial({color:cor,transparent:true,opacity:.55,depthWrite:false,blending:THREE.AdditiveBlending}));an.position.y=.05;
  const piv=new THREE.Group();piv.add(m);g.add(piv,an);const y=chaoEm(x,z);g.position.set(x,y,z);scene.add(g);
  const it=Object.assign({tipo,x,y,z,g,piv,ativo:true,t:Math.random()*6},o);ITENS.push(it);return it;
}
function soltaGrana(x,z,v){if(chaoEm(x,z)>50)return;const it=novoItem('grana',x,z,{val:Math.round(v),some:40});}
function soltaArma(x,z,a){if(chaoEm(x,z)>50)return;novoItem('arma',x,z,{arma:a,mun:a==='fuzil'?30:12,some:40});}
function itensUpd(dt){
  for(let i=ITENS.length-1;i>=0;i--){const it=ITENS[i];it.t+=dt;
    if(!it.ativo){if(it.volta&&(it.volta-=dt)<=0){it.ativo=true;it.g.visible=true;}continue;}
    if(it.some&&(it.some-=dt)<=0){scene.remove(it.g);ITENS.splice(i,1);continue;}
    it.piv.rotation.y=it.t*2;it.piv.position.y=.55+Math.sin(it.t*2.6)*.1;
    if(PL.morto||PL.veic)continue;
    if(Math.abs(PL.x-it.x)<1.1&&Math.abs(PL.z-it.z)<1.1&&Math.abs(PL.y-it.y)<1.8)pega(it,i);}
}
function pega(it,i){
  if(it.tipo==='vida'){if(PL.vida>=100)return;PL.vida=Math.min(100,PL.vida+50);aviso('+ VIDA');}
  else if(it.tipo==='colete'){if(PL.colete>=100)return;PL.colete=100;aviso('COLETE À PROVA DE BALA');}
  else if(it.tipo==='grana'){PL.grana+=it.val;aviso('+ '+reais(it.val),1.4);SFX.grana();}
  else{const a=it.arma,A=ARM[a];if(!PL.inv[a]){PL.inv[a]={mun:A.pente||0,res:it.mun!==undefined?it.mun:(A.pente||0)*2};if(ARM[PL.arma].corpo)PL.arma=a;aviso('PEGOU: '+A.nome.toUpperCase());}
    else{PL.inv[a].res+=it.mun!==undefined?it.mun:(A.pente||0)*2;aviso('+ MUNIÇÃO ('+A.nome.toUpperCase()+')');}}
  if(it.tipo!=='grana')SFX.item();
  if(it.fixo){it.ativo=false;it.g.visible=false;it.volta=60;}else{scene.remove(it.g);ITENS.splice(i,1);}
}

/* ===== procurado: estrelas, polícia vendo, decaimento e prisão ===== */
function policialPerto(x,z,r){return GENTE.some(p=>p.tipo==='pol'&&!p.morto&&!p.fixo&&Math.hypot(p.x-x,p.z-z)<r)||VEIC.some(v=>v.policia&&v.ocupado&&Math.hypot(v.x-x,v.z-z)<r);}
function sobe(n,min){const a=PROC.nivel;PROC.nivel=clamp(Math.max(PROC.nivel+n,min||0),0,5);if(PROC.nivel>0)PROC.semVer=0;if(PROC.nivel>a){SFX.estrela();PROC.pisca=1.2;if(a===0)aviso('A POLÍCIA TÁ DE OLHO!',2);}}
function crime(tipo,x,z){
  if(x===undefined){x=PL.x;z=PL.z;}const cop=r=>policialPerto(x,z,r);
  if(tipo==='tiro'){if(cop(25))sobe(0,1);}
  else if(tipo==='ataque'){if(cop(35))sobe(0,1);}
  else if(tipo==='morte'){if(cop(50))sobe(1,1);else if(PROC.nivel===0&&Math.random()<.35)sobe(0,1);}
  else if(tipo==='ataquePol')sobe(0,2);
  else if(tipo==='mortePol')sobe(1,2);
  else if(tipo==='roubo')sobe(0,2);
  else if(tipo==='roubaCarro'){if(cop(40))sobe(0,1);}
  else if(tipo==='roubaViatura')sobe(0,1);
  else if(tipo==='explosao'){if(cop(50))sobe(1,1);}
}
function crimeContra(p,morreu){
  if(p.tipo==='pol')crime(morreu?'mortePol':'ataquePol',p.x,p.z);
  else{crime(morreu?'morte':'ataque',p.x,p.z);if(p.fixo&&p.loja&&morreu){p.loja.estado='fechada';p.loja.cool=150;}}
}
function procuradoUpd(dt){
  if(PROC.pisca>0)PROC.pisca-=dt;
  PROC.prende=Math.max(0,PROC.prende-dt*.6);
  if(PROC.prende>=1.6&&!PL.morto&&!G.preso)preso();
  if(PROC.nivel===0)return;
  if((PROC.vT-=dt)<=0){PROC.vT=.5;const ax=PL.veic?PL.veic.x:PL.x,az=PL.veic?PL.veic.z:PL.z,ay=(PL.veic?PL.veic.y:PL.y)+1.2;
    PROC.visto=GENTE.some(p=>p.tipo==='pol'&&!p.morto&&!p.fixo&&(Math.hypot(p.x-ax,p.z-az)<15||Math.hypot(p.x-ax,p.z-az)<45&&p.veJog))||
      VEIC.some(v=>v.policia&&v.ocupado&&Math.hypot(v.x-ax,v.z-az)<40&&(v.ia&&v.ia.ve));
    if(PROC.visto)PROC.semVer=0;else{PROC.semVer+=.5;if(PROC.semVer>=20){PROC.semVer=0;PROC.nivel--;if(PROC.nivel===0)aviso('A POLÍCIA PERDEU SEU RASTRO',2.5);}}}
}
function preso(){
  G.preso=true;PL.rendido=true;if(PL.veic)saiDoCarro(true);PL.spd=0;grande('PRESO!','A polícia te pegou');G.fim=3.2;G.fimTipo='preso';SFX.alarme();
}

/* ===== quem aparece na rua ===== */
function achaLivre(x,z,raio,podeRua){ // célula livre e plana perto de (x,z)
  for(let r=0;r<raio;r+=.5)for(let a=0;a<16;a++){const px=x+Math.cos(a/16*TAU)*r,pz=z+Math.sin(a/16*TAU)*r;let ok=true;const f=piso(px,pz);
    for(let dx=-1;dx<=1&&ok;dx+=.5)for(let dz=-1;dz<=1&&ok;dz+=.5){const i=cel(px+dx,pz+dz);if(i<0||BK[i]||Math.abs(FL[i]-f)>.3||(!podeRua&&naPista(px+dx,pz+dz)))ok=false;}
    if(ok)return {x:px,z:pz,y:f};}
  return {x,z,y:piso(x,z)};
}
let spT=0;
function spawners(dt){
  if((spT-=dt)>0)return;spT=.35;
  const px=PL.veic?PL.veic.x:PL.x,pz=PL.veic?PL.veic.z:PL.z,dP=(x,z)=>Math.hypot(x-px,z-pz);
  // tira quem ficou longe
  for(let i=GENTE.length-1;i>=0;i--){const p=GENTE[i];if(p.fixo)continue;const d=dP(p.x,p.z),vis=naTela(p.x,p.y+1,p.z,1.5);
    if(d>110||(d>80&&!vis)||(p.morto&&p.mT>25&&(!vis||d>40))||(p.tipo==='pol'&&PROC.nivel===0&&d>60&&!vis&&contaPol()>(TOQUE?1:2)))removeNpc(p);}
  // cidadãos
  const civs=GENTE.filter(p=>p.tipo==='civ'&&!p.fixo&&!p.morto).length;
  if(civs<LIMITE.civ&&CALC.length){for(let k=0;k<12;k++){const c=CALC[Math.random()*CALC.length|0],x=X0+(c%MW+.5)*CS,z=Z0+(((c/MW)|0)+.5)*CS,d=dP(x,z);
    if(d<26||d>72)continue;if(d<48&&naTela(x,FL[c]+1,z,1.5))continue;if(carroEm(x,z,FL[c]+.5,.5))continue;criaCidadao(x,z);break;}}
  // polícia a pé
  const quer=PROC.nivel?(TOQUE?[0,2,3,4,5,6]:[0,2,4,6,8,10])[PROC.nivel]:(TOQUE?1:2),tem=contaPol();
  if(tem<quer){for(let k=0;k<14;k++){const c=CALC[Math.random()*CALC.length|0],x=X0+(c%MW+.5)*CS,z=Z0+(((c/MW)|0)+.5)*CS,d=dP(x,z);
    if(d<(PROC.nivel?30:40)||d>(PROC.nivel?62:80))continue;if(naTela(x,FL[c]+1,z,1.5)&&d<50)continue;criaPolicial(x,z);break;}}
  // polícia de carro e de moto
  if(PROC.nivel>=2){const vs=VEIC.filter(v=>v.policia&&v.ocupado).length,qv=PROC.nivel>=4?3:PROC.nivel>=3?2:1;
    if(vs<qv&&(G.vtT=(G.vtT||0)-.35)<=0){G.vtT=7;novaViatura(vs===0);}}
  // trânsito
  const tr=VEIC.filter(v=>v.tipo==='transito').length;
  if(tr<LIMITE.transito&&(G.trT=(G.trT||0)-.35)<=0){G.trT=1.5;novoTransito();}
  // carro largado ou viatura parada longe: some
  for(let i=VEIC.length-1;i>=0;i--){const v=VEIC[i];if(v===PL.veic||v.fixo)continue;const d=dP(v.x,v.z);
    if((!v.ocupado||v.queimado)&&d>90&&!naTela(v.x,v.y+1,v.z,4))removeVeic(v);}
  // vaga vazia longe do jogador: aparece outro carro estacionado
  for(const g of VAGAS){if(g.v&&VEIC.includes(g.v)&&g.v.fixo)continue;if(dP(g.x,g.z)<70||naTela(g.x,g.y+1,g.z,4))continue;
    if(VEIC.some(o=>Math.hypot(o.x-g.x,o.z-g.z)<6))continue;g.v=estaciona(g);break;}
}
const VAGAS=[];
function estaciona(g){const v=montaVeiculo(g.id,g.id==='moto'?undefined:escolhe(CORES),g.id==='moto'?'viatura':'parado');v.x=g.x;v.z=g.z;v.h=g.h;v.y=g.y;v.fixo=true;alturaVeic(v,0,true);poeVeic(v);return v;}
const contaPol=()=>GENTE.filter(p=>p.tipo==='pol'&&!p.morto&&!p.fixo).length;

/* ===== o jogador a pé ===== */
const _vb=new THREE.Vector3(),_dc=new THREE.Vector3(),_ap=new THREE.Vector3(),_dd=new THREE.Vector3();
function proxCarro(){let best=null,bd=2.6;
  for(const v of VEIC){if(v.queimado||v.fogo>0||!v.g.visible)continue;const D=v.def,[lx,lz]=paraLocal(v,PL.x,PL.z),ex=Math.max(D.x0-lx,0,lx-D.x1),ez=Math.max(D.z0-lz,0,lz-D.z1),d=Math.hypot(ex,ez);
    if(d<bd&&Math.abs(PL.y-v.y)<1.6){bd=d;best=v;}}return best;}
function entraNoCarro(v){
  const D=v.def;
  if(v.ocupado){let [x,z]=paraMundo(v,D.x1+.7,.2);if(!cabe(x,z,v.y,.8))[x,z]=paraMundo(v,D.x0-.7,.2);
    if(v.policia){desembarca(v);crime('roubaViatura');}
    else{const p=criaCidadao(x,z);p.est='foge';p.fx=PL.x;p.fz=PL.z;p.tt=10;p.tr=0;crime('roubaCarro',v.x,v.z);}
    v.ocupado=false;}
  else if(v.tipo==='viatura'&&!v.roubada)crime('roubaViatura');
  v.roubada=true;v.fixo=false;v.ia=null;v.tipo=v.tipo==='transito'?'largado':v.tipo;PL.veic=v;PL.atk=null;PL.mira=false;mirando=false;
  if(v.moto||D.id==='conversivel'){PL.montado=true;v.g.add(PL.J.root);if(v.moto)PL.J.root.position.set(0,-.27,-.3);else PL.J.root.position.set(.4,-.62,-.35);PL.J.root.rotation.set(0,0,0);}
  else PL.J.root.visible=false;
  if(PL.armaM)PL.armaM.visible=false;
  SFX.porta();camMexeu=0;
}
function saiDoCarro(forca){
  const v=PL.veic;if(!v)return;const D=v.def;let x=v.x,z=v.z;
  for(const [lx,lz] of [[D.x1+.75,.2],[D.x0-.75,.2],[0,D.z0-1],[0,D.z1+1]]){const [wx,wz]=paraMundo(v,lx,lz);if(cabe(wx,wz,v.y,.8)&&!carroEmOutro(v,wx,wz,v.y+.5)){x=wx;z=wz;break;}}
  if(PL.montado){v.g.remove(PL.J.root);scene.add(PL.J.root);PL.montado=false;}
  PL.J.root.visible=true;if(PL.armaM)PL.armaM.visible=true;PL.veic=null;PL.x=x;PL.z=z;PL.y=chaoEm(x,z);PL.h=v.h;PL.chao=true;PL.vy=0;PL.spd=0;
  const sp=Math.abs(v.v);if(sp>7&&!forca){danoJogador(sp*1.3,null);PL.voo=1;PL.chao=false;PL.vy=3;PL.vx=Math.sin(v.h)*sp*.5;PL.vz=Math.cos(v.h)*sp*.5;}
  motorSom(0,false);SFX.porta();
}
function trocaArma(dir){const tem=ORDEM.filter(a=>PL.inv[a]);if(tem.length<2)return;let i=tem.indexOf(PL.arma);i=(i+dir+tem.length)%tem.length;PL.arma=tem[i];PL.recT=0;SFX.troca();}
function recarrega(){const A=ARM[PL.arma],I=PL.inv[PL.arma];if(A.corpo||!I||I.mun>=A.pente||I.res<=0||PL.recT>0)return;PL.recT=PL.arma==='sniper'?1.8:PL.arma==='escopeta'?1.5:1.15;SFX.recarga();}
function alvoDaCamera(){ // onde a mira (centro da tela) está apontando
  cam.getWorldDirection(_dc);const o=cam.position,t0=camD+.4;let t=raioMundo(o.x,o.y,o.z,_dc.x,_dc.y,_dc.z,170);
  for(const p of todasPessoas()){if(p===PL)continue;const tt=raioPessoa(o,_dc,p);if(tt!==null&&tt>t0&&tt<t)t=tt;}
  for(const v of VEIC){const tt=raioCarro(o,_dc,v);if(tt!==null&&tt>t0&&tt<t)t=tt;}
  return _ap.copy(o).addScaledVector(_dc,Math.max(t,t0+1));
}
function atiraJogador(){
  const A=ARM[PL.arma],I=PL.inv[PL.arma];
  if(I.mun<=0){if(I.res>0)recarrega();else{SFX.vazio();aviso('SEM MUNIÇÃO: COMPRE NA LOJA DE ARMAS',1.6);}return;}
  I.mun--;PL.atirando=.7;
  let alvo=null,ap=null;
  if(!TOQUE){ap=alvoDaCamera();if(!mirando)PL.h=Math.atan2(-Math.sin(camY),-Math.cos(camY));}  // PC: a bala vai pro centro da tela
  else{alvo=alvoAuto({x:PL.x,y:PL.y+1.4,z:PL.z},PL.spd<.3?Math.atan2(-Math.sin(camY),-Math.cos(camY)):PL.h,.75,A.alc*.8,PL);  // celular: mira sozinho
    if(alvo){PL.h=Math.atan2(alvo.x-PL.x,alvo.z-PL.z);ap=_ap.set(alvo.x,alvo.y+alvo.alt*.72,alvo.z);}}
  animaPessoa(PL,0);const o=bocaArma(PL,_vb);
  if(ap)_dd.copy(ap).sub(o).normalize();else _dd.set(Math.sin(PL.h),-.03,Math.cos(PL.h)).normalize();
  const n=A.chumbo||1,esp=A.disp*(mirando?.6:1.5);
  for(let k=0;k<n;k++){const d=_dc.set(_dd.x+(Math.random()-.5)*esp*2,_dd.y+(Math.random()-.5)*esp*2,_dd.z+(Math.random()-.5)*esp*2).normalize();const r=disparo(PL,o,d,PL.arma);
    rastro(o.x,o.y,o.z,r.x,r.y,r.z);}
  fx('clarao',o.x,o.y,o.z);SFX.tiro(PL.arma);alarme(PL.x,PL.z,38);crime('tiro');
  if(mirando){camP=clamp(camP-(A.grande?.012:.006)*(PL.arma==='sniper'?3:1),-.55,1.35);}tremor(PL.arma==='escopeta'||PL.arma==='sniper'?.12:.04);
  if(I.mun===0&&I.res>0)setTimeout(recarrega,250);
}
function golpe(){
  const chute=PL.atk==='chute',faca=PL.arma==='faca'&&!chute,alc=chute?1.7:faca?1.7:1.4,dano=chute?18:faca?40:12,fx_=Math.sin(PL.h),fz=Math.cos(PL.h);let acertou=false;
  for(const p of GENTE){if(p.morto||p.veic)continue;const dx=p.x-PL.x,dz=p.z-PL.z,d=Math.hypot(dx,dz);if(d>alc+.3||Math.abs(p.y-PL.y)>1.2)continue;if(d>.2&&(dx*fx_+dz*fz)/d<.45)continue;
    acertou=true;ferePessoa(p,dano,PL,'soco',{x:fx_,z:fz});if(!p.morto&&!p.fixo){movePessoa(p,fx_*6,fz*6,.08);}fx(faca?'sangue':'poeira',p.x,p.y+1.3,p.z);}
  for(const v of VEIC){const [lx,lz]=paraLocal(v,PL.x+fx_*1.1,PL.z+fz*1.1),D=v.def;if(lx>D.x0&&lx<D.x1&&lz>D.z0&&lz<D.z1){danoCarro(v,chute?3:1.5,PL);acertou=true;}}
  if(acertou){SFX.acerto();alarme(PL.x,PL.z,10);}
}
function passoJogador(dt){
  if(PL.morto){PL.mT+=dt;animaPessoa(PL,dt);return;}
  if(G.preso){PL.spd=0;animaPessoa(PL,dt);return;}
  if(PL.veic){dirige(dt);return;}
  const fx_=-Math.sin(camY),fz=-Math.cos(camY),rx=Math.cos(camY),rz=-Math.sin(camY);
  let ix=(K.has('KeyD')||K.has('ArrowRight')?1:0)-(K.has('KeyA')||K.has('ArrowLeft')?1:0),iy=(K.has('KeyW')||K.has('ArrowUp')?1:0)-(K.has('KeyS')||K.has('ArrowDown')?1:0);
  if(joy.id!==null){ix=joy.x;iy=-joy.y;}
  const mag=Math.min(1,Math.hypot(ix,iy)),A=ARM[PL.arma];
  mirando=!TOQUE&&IN.mira&&!A.corpo;PL.mira=mirando||(PL.atirando>0&&!A.corpo);
  const corre=(K.has('ShiftLeft')||K.has('ShiftRight')||corrida||joy.id!==null&&mag>.92)&&!mirando;
  let dx=fx_*iy+rx*ix,dz=fz*iy+rz*ix;const dl=Math.hypot(dx,dz);if(dl>1e-4){dx/=dl;dz/=dl;}
  const atacando=PL.atk&&PL.atkT>0;
  let alvo=mag<.08?0:(corre?7.4:3.1)*(joy.id!==null&&!corre?Math.max(.45,mag):1);
  if(PL.mira)alvo=Math.min(alvo,2.3);if(atacando)alvo*=.25;if(PL.atk==='flex')alvo=0;if(PL.recT>0)alvo=Math.min(alvo,3.1);
  PL.spdA=(PL.spdA||0)+(alvo-(PL.spdA||0))*Math.min(1,dt*(alvo>(PL.spdA||0)?7:10));
  const strafe=mirando||(PL.atirando>0&&!A.corpo);
  if(mirando||(!TOQUE&&PL.atirando>0&&!A.corpo)){PL.h+=angDif(PL.h,Math.atan2(fx_,fz))*Math.min(1,dt*20);}
  else if(mag>=.08&&!(PL.atirando>0&&!A.corpo)){const a=angDif(PL.h,Math.atan2(dx,dz));PL.h+=a*Math.min(1,dt*(PL.chao?11:5));}
  const mvx=strafe?dx*PL.spdA:Math.sin(PL.h)*PL.spdA,mvz=strafe?dz*PL.spdA:Math.cos(PL.h)*PL.spdA;
  if(IN.pulo>0&&PL.chao&&!atacando){PL.vy=7.2;PL.chao=false;IN.pulo=0;SFX.pulo();}
  if(PL.voo){movePessoa(PL,PL.vx,PL.vz,dt);PL.vx*=.97;PL.vz*=.97;}
  else{const x0=PL.x,z0=PL.z;movePessoa(PL,mvx,mvz,dt);PL.spd=Math.min(PL.spdA,Math.hypot(PL.x-x0,PL.z-z0)/dt+.01);}
  if(PL.pouso<-15){danoJogador((-PL.pouso-15)*5,null);SFX.cai();}else if(PL.pouso<-9)SFX.cai();
  // golpes e tiros
  PL.cd-=dt;if(PL.atirando>0)PL.atirando-=dt;
  if(PL.recT>0){PL.recT-=dt;if(PL.recT<=0){const I=PL.inv[PL.arma],n=Math.min(ARM[PL.arma].pente-I.mun,I.res);I.mun+=n;I.res-=n;}}
  if(!atacando&&PL.chao){
    const gat=IN.fogo&&!PL.gatilho;
    if(A.corpo&&(IN.soco>0||IN.fogo&&PL.cd<=0)){PL.atk=PL.arma==='faca'?'facada':(PL.lado?'socoL':'soco');PL.lado^=1;PL.atkT=.34;PL.cd=A.cad;PL.golpeT=.12;SFX.vento();}
    else if(!A.corpo&&IN.soco>0){PL.atk=PL.lado?'socoL':'soco';PL.lado^=1;PL.atkT=.34;PL.golpeT=.12;SFX.vento();}
    else if(IN.chute>0){PL.atk='chute';PL.atkT=.46;PL.golpeT=.2;SFX.vento();}
    else if(IN.flex>0){PL.atk='flex';PL.atkT=1.4;}
    else if(!A.corpo&&IN.fogo&&PL.cd<=0&&PL.recT<=0&&(A.auto||gat)){atiraJogador();PL.cd=A.cad;}
  }
  PL.gatilho=IN.fogo;
  if(PL.golpeT>0&&(PL.golpeT-=dt)<=0)golpe();
  if(PL.atkT>0&&(PL.atkT-=dt)<=0)PL.atk=null;
  if(IN.troca){trocaArma(1);IN.troca=0;}
  if(IN.slot>=0){const a=ORDEM[IN.slot];if(a&&PL.inv[a]&&a!==PL.arma){PL.arma=a;PL.recT=0;SFX.troca();}IN.slot=-1;}
  if(IN.recarga){recarrega();IN.recarga=0;}
  poeArma(PL);
  if(IN.carro>0){IN.carro=0;const v=proxCarro();if(v)entraNoCarro(v);}
  animaPessoa(PL,dt);
}
function dirige(dt){
  const v=PL.veic;
  let ac=(K.has('KeyW')||K.has('ArrowUp')?1:0)-(K.has('KeyS')||K.has('ArrowDown')?1:0),st=(K.has('KeyA')||K.has('ArrowLeft')?1:0)-(K.has('KeyD')||K.has('ArrowRight')?1:0);
  if(joy.id!==null){st=-joy.x;ac=Math.abs(joy.y)>.15?-joy.y:0;}
  fisicaVeic(v,dt,ac,st,IN.freio);
  PL.x=v.x;PL.z=v.z;PL.y=v.y;PL.h=v.h;PL.spd=0;
  if(PL.montado)animaPessoa(PL,dt);
  motorSom(Math.min(1,Math.abs(v.v)/v.P.vmax),true);
  if(IN.buzina&&(PL.buzT-=dt)<=0){SFX.buzina();PL.buzT=.38;for(const p of GENTE)if(p.tipo==='civ'&&!p.fixo&&Math.hypot(p.x-v.x,p.z-v.z)<10&&Math.random()<.5){p.est='foge';p.fx=v.x;p.fz=v.z;p.tt=3;p.tr=0;}}
  if(IN.carro>0){IN.carro=0;saiDoCarro(false);}
  if(v.queimado)saiDoCarro(true);
}
function danoJogador(d,de,dir){
  if(PL.morto||G.st!=='jogo'||G.preso)return;
  if(PL.colete>0){const a=Math.min(PL.colete,d*.7);PL.colete-=a;d-=a;}
  PL.vida-=d;flashDano=Math.min(1,flashDano+.25+d/60);
  if(PL.vida<=0)morreJogador();
}
let flashDano=0;
function morreJogador(){
  PL.vida=0;if(PL.veic)saiDoCarro(true);PL.morto=true;PL.mT=0;PL.caiFrente=Math.random()<.5;PL.atk=null;
  SFX.morte();grande('VOCÊ MORREU','Acordando no pronto-socorro...');G.fim=3.6;G.fimTipo='morte';
}
function renasce(){
  const L=LOJAS.find(l=>l.id===(G.fimTipo==='morte'?'hosp':'deleg')),s=calcadaPerto(L.sai.x,L.sai.z);
  Object.assign(PL,{x:s.x,z:s.z,y:s.y,h:L.sai.h,vy:0,chao:true,spd:0,spdA:0,vida:100,morto:false,rendido:false,atk:null,voo:0,mT:0});
  PL.pose.set(PA.parado);G.preso=false;PROC.nivel=0;PROC.prende=0;PROC.semVer=0;PL.grana=Math.max(0,PL.grana-100);
  if(G.fimTipo==='preso'){PL.inv={mao:{mun:0,res:0}};PL.arma='mao';poeArma(PL);aviso('SOLTO! A POLÍCIA FICOU COM SUAS ARMAS (-R$ 100)',4);}
  else aviso('VOCÊ SE SALVOU NO PRONTO-SOCORRO (-R$ 100)',4);
  for(const p of GENTE.slice())if(p.tipo==='pol'&&!p.fixo&&Math.hypot(p.x-PL.x,p.z-PL.z)<40)removeNpc(p);
  camY=PL.h+PI;$('grande').classList.remove('on');G.fim=0;salva();
}

/* ===== lojas: roubo, compra e conserto ===== */
let interacao=null;
function lojasUpd(dt){
  interacao=null;
  for(const L of LOJAS){
    if(L.cool>0){L.cool-=dt;if(L.cool<=0){L.estado='aberta';if(L.p&&L.p.morto){removeNpc(L.p);L.p=null;}if(!L.p)poeFuncionario(L);}}
    if(L.p&&!L.p.morto&&L.p.rendido&&(L.p.rT-=dt)<=0)L.p.rendido=false;
    if(PL.morto||G.preso)continue;
    if(L.tipo==='oficina'){if(PL.veic&&naZona(L,PL.veic.x,PL.veic.z))interacao={L,tipo:'oficina',txt:'CONSERTAR E PINTAR (R$ 100)',bt:'OFICINA'};continue;}
    if(PL.veic||!naZona(L,PL.x,PL.z))continue;
    if(L.tipo==='armas'&&L.p&&!L.p.morto)interacao={L,tipo:'armas',txt:'COMPRAR ARMAS',bt:'COMPRAR'};
    if(L.tipo==='roubo'){if(L.estado==='aberta'&&L.p&&!L.p.morto)interacao={L,tipo:'roubo',txt:'SEGURE PRA ROUBAR O CAIXA',bt:'ROUBAR'};
      else interacao={L,tipo:'fechada',txt:'JÁ ROUBARAM AQUI. VOLTE MAIS TARDE',bt:''};}
  }
  // roubo segurando E
  for(const L of LOJAS){if(L.tipo!=='roubo')continue;
    const roubando=interacao&&interacao.L===L&&interacao.tipo==='roubo'&&IN.acao;
    if(roubando){L.prog+=dt;PL.h+=angDif(PL.h,Math.atan2(L.x-PL.x,L.z-PL.z))*Math.min(1,dt*10);if(L.p){L.p.rendido=true;L.p.rT=4;}
      if(!L.alarmou){L.alarmou=true;SFX.alarme();}
      if(L.prog>=3){const val=Math.round(sorte(200,600)*(ARM[PL.arma].corpo?.5:1)/10)*10;PL.grana+=val;SFX.grana();grande('ROUBO!','+ '+reais(val),2.2);
        L.estado='fechada';L.cool=180;L.prog=0;L.alarmou=false;crime('roubo',L.x,L.z);alarme(L.x,L.z,25);salva();}}
    else{L.prog=Math.max(0,L.prog-dt*2);if(L.prog===0)L.alarmou=false;}}
  // um toque em E: comprar ou consertar
  const ap=IN.acao&&!G.eAntes;G.eAntes=IN.acao;
  if(ap&&interacao){
    if(interacao.tipo==='armas')abreLoja();
    else if(interacao.tipo==='oficina'){const v=PL.veic;if(PL.grana<100)aviso('PRECISA DE R$ 100 PRA OFICINA',2);
      else{PL.grana-=100;v.vida=v.moto?70:100;v.fogo=0;v.queimado=false;pintaVeic(v,escolhe(CORES.filter(c=>c!==v.cor)));const tinha=PROC.nivel>0;PROC.nivel=0;PROC.semVer=0;
        SFX.ferramenta();$('flash').classList.add('on');setTimeout(()=>$('flash').classList.remove('on'),450);
        grande('CARRO NOVINHO!',tinha?'Pintura nova: a polícia perdeu seu rastro':'Consertado e pintado',2.4);salva();}}}
}
// cardápio da loja de armas
const ITENS_LOJA=['faca','pistola','carabina','escopeta','sub','fuzil','sniper','colete'];
function abreLoja(){G.st='loja';K.clear();IN.fogo=IN.mira=IN.acao=false;if(document.pointerLockElement)document.exitPointerLock();montaMenuLoja();$('lojaM').classList.remove('esc');}
function fechaLoja(){$('lojaM').classList.add('esc');G.st='jogo';G.eAntes=true;}
function precoItem(id){if(id==='colete')return 300;const A=ARM[id];return PL.inv[id]&&!A.corpo?Math.round(A.preco*.2):A.preco;}
function montaMenuLoja(){
  const ul=$('lojaL');ul.innerHTML='';
  ITENS_LOJA.forEach((id,i)=>{const A=ARM[id],tem=id!=='colete'&&PL.inv[id],preco=precoItem(id),li=document.createElement('button');li.className='itemL';
    const nome=id==='colete'?'Colete à prova de bala':A.nome,det=id==='colete'?'Segura 100 de dano':tem?(A.corpo?'Você já tem':'Munição: +'+A.pente*3+' balas'):A.corpo?'Corpo a corpo':`Dano ${A.dano}${A.chumbo?' ×'+A.chumbo:''} · pente de ${A.pente}`;
    const bloq=(tem&&A.corpo)||(id==='colete'&&PL.colete>=100);
    li.innerHTML=`<span class="n">${i+1}</span><span class="t">${nome}<small>${det}</small></span><b>${bloq?'—':reais(preco)}</b>`;
    li.disabled=bloq||PL.grana<preco;li.onclick=()=>compraItem(i);ul.appendChild(li);});
  $('lojaG').textContent=reais(PL.grana);
}
function compraItem(i){
  const id=ITENS_LOJA[i];if(!id)return;const preco=precoItem(id),A=ARM[id];
  if(PL.grana<preco){SFX.vazio();return;}
  if(id==='colete'){if(PL.colete>=100)return;PL.colete=100;}
  else if(PL.inv[id]){if(A.corpo)return;PL.inv[id].res+=A.pente*3;}
  else{PL.inv[id]={mun:A.pente||0,res:(A.pente||0)*2};PL.arma=id;}
  PL.grana-=preco;SFX.grana();montaMenuLoja();salva();
}

/* ===== câmera ===== */
const _cd=new THREE.Vector3();let camExtra=0;
function braco(tx,ty,tz,p,dist){_cd.set(Math.sin(camY)*Math.cos(p),Math.sin(p),Math.cos(camY)*Math.cos(p));
  for(let s=.5;s<=dist;s+=.2)if(camBate(tx+_cd.x*s,ty+_cd.y*s,tz+_cd.z*s))return Math.max(.6,s-.35);return dist;}
function camUpd(dt){
  let tx,ty,tz,dist;
  if(PL.veic){const v=PL.veic;tx=v.x;ty=v.y+1.35;tz=v.z;
    if(camMexeu<=0){const ay=v.h+PI+(v.v<-2?PI:0);camY+=angDif(camY,ay)*Math.min(1,dt*(Math.abs(v.v)>1?2.4:.6));camP+=(.24-camP)*Math.min(1,dt*1.2);}
    dist=camDV+1.2+v.def.L*.45+Math.min(3.5,Math.abs(v.v)*.09);}
  else{tx=PL.x;ty=PL.y+1.55;tz=PL.z;dist=camDV;
    if(mirando){dist=PL.arma==='sniper'?.9:2.5;}
    else if(camMexeu<=0&&PL.spdA>1.5&&!PL.morto&&!(PL.atirando>0)){const a=angDif(camY,PL.h+PI);camY+=a*Math.min(1,dt*1.25);}}
  if(camMexeu>0)camMexeu-=dt;
  if(mirando){tx+=Math.cos(camY)*.62;tz-=Math.sin(camY)*.62;ty+=.08;}
  // parede ou árvore atrás: em vez de grudar a câmera nas costas, sobe ela por cima
  let pA=camP,livre=braco(tx,ty,tz,camP,dist);
  if(!mirando&&livre<dist*.6)for(const k of [.3,.6,.9]){const p2=Math.min(1.35,camP+k),l2=braco(tx,ty,tz,p2,dist);if(l2>livre+.8){livre=l2;pA=p2;}if(l2>=dist*.9)break;}
  if(mirando)camExtra=0;else camExtra+=((pA-camP)-camExtra)*Math.min(1,dt*(pA-camP>camExtra?4:1.5));
  livre=braco(tx,ty,tz,camP+camExtra,dist);
  camD+=(livre-camD)*Math.min(1,dt*(livre<camD?22:mirando?14:3.5));
  cam.position.set(tx+_cd.x*camD,ty+_cd.y*camD,tz+_cd.z*camD);
  if(tremorV>0){cam.position.x+=(Math.random()-.5)*tremorV*.5;cam.position.y+=(Math.random()-.5)*tremorV*.5;tremorV=Math.max(0,tremorV-dt*2.2);}
  cam.lookAt(tx,ty,tz);VISAO.uCam.value.copy(cam.position);VISAO.uAlvo.value.set(tx,ty-.25,tz);VISAO.uOn.value=1;
  const fov=mirando&&PL.arma==='sniper'?16:mirando?50:PL.veic?60+Math.min(10,Math.abs(PL.veic.v)*.3):60;
  if(Math.abs(cam.fov-fov)>.05){cam.fov+=(fov-cam.fov)*Math.min(1,dt*10);cam.updateProjectionMatrix();}
}

/* ===== HUD ===== */
let avT=0,baT=0,grT=0;
function aviso(t,s=2.5){const a=$('aviso');a.textContent=t;a.classList.add('on');avT=s;}
function grande(t,sub,s=0){$('grandeT').textContent=t;$('grandeS').textContent=sub||'';$('grande').classList.add('on');grT=s;}
const H={};const hset=(id,v,prop='textContent')=>{if(H[id]!==v){H[id]=v;$(id)[prop]=v;}};
function hudUpd(dt){
  if(avT>0&&(avT-=dt)<=0)$('aviso').classList.remove('on');
  if(baT>0&&(baT-=dt)<=0)$('bairro').classList.remove('on');
  if(grT>0&&(grT-=dt)<=0)$('grande').classList.remove('on');
  hset('grana',reais(PL.grana));
  const vb=$('bVida'),cb=$('bColete');vb.style.width=clamp(PL.vida,0,100)+'%';vb.classList.toggle('baixa',PL.vida<30);cb.style.width=clamp(PL.colete,0,100)+'%';
  const A=ARM[PL.arma],I=PL.inv[PL.arma];hset('armaNome',A.nome.toUpperCase());hset('mun',A.corpo?'':PL.recT>0?'RECARREGANDO':`${I.mun} | ${I.res}`);
  let est='';for(let i=0;i<5;i++)est+=`<i class="${i<PROC.nivel?'on':''}">★</i>`;hset('estrelas',est,'innerHTML');
  $('estrelas').classList.toggle('pisca',PROC.nivel>0&&(!PROC.visto||PROC.pisca>0));
  $('mira').classList.toggle('on',(mirando&&PL.arma!=='sniper')||(!TOQUE&&!PL.veic&&!A.corpo&&!mirando&&travado));
  $('mira').classList.toggle('fraca',!mirando);$('luneta').classList.toggle('on',mirando&&PL.arma==='sniper');
  // dica de ação
  let pr='';const tecla=TOQUE?'':'E: ';
  if(interacao&&!PL.morto){pr=interacao.tipo==='fechada'?interacao.txt:tecla+interacao.txt;}
  else if(!PL.veic&&!PL.morto&&!G.preso){const v=proxCarro();if(v)pr=(TOQUE?'':'F: ')+(v.ocupado?'ROUBAR O CARRO':v.moto?'SUBIR NA MOTO':'ENTRAR NO CARRO');}
  hset('prompt',pr);$('prompt').classList.toggle('on',!!pr);
  const L=interacao&&interacao.tipo==='roubo'?interacao.L:LOJAS.find(l=>l.prog>0);$('progresso').classList.toggle('on',!!(L&&L.prog>0));if(L)$('progresso').firstElementChild.style.width=clamp(L.prog/3*100,0,100)+'%';
  // velocímetro
  const v=PL.veic;$('velo').classList.toggle('on',!!v);
  if(v){hset('kmh',Math.round(Math.abs(v.v)*3.6)+'');hset('veicNome',v.def.nome.toUpperCase());$('bCarro').style.width=clamp(v.vida/(v.moto?70:100)*100,0,100)+'%';}
  if(flashDano>0){flashDano=Math.max(0,flashDano-dt*1.6);}$('dano').style.opacity=Math.min(.85,flashDano+(PL.vida<30&&!PL.morto?.25+Math.sin(G.t*6)*.1:0));
  // botões de toque
  if(TOQUE){hset('tPulo',v?'FREIO':'PULO');hset('tTiro',v?'BUZINA':A.corpo?(PL.arma==='faca'?'FACA':'SOCO'):'TIRO');
    const perto=v||(!PL.morto&&proxCarro());$('tCarro').style.display=perto?'':'none';hset('tCarro',v?'SAIR':'CARRO');
    $('tAcao').style.display=interacao&&interacao.bt?'':'none';hset('tAcao',interacao&&interacao.bt||'');
    $('tArma').style.display=v||Object.keys(PL.inv).length<2?'none':'';$('tCorre').style.display=v?'none':'';}
  minimapaUpd();
}
const mctx=$('mapa').getContext('2d');
function minimapaUpd(){
  const c=mctx,S=340,E=2.3,cx=PL.veic?PL.veic.x:PL.x,cz=PL.veic?PL.veic.z:PL.z;c.setTransform(1,0,0,1,0,0);c.fillStyle='#3d4a33';c.fillRect(0,0,S,S);
  c.save();c.translate(S/2,S/2);c.rotate(camY);c.save();c.scale(E,E);
  if(SAT){const k=1/SAT.ppm;c.save();c.scale(k,k);c.imageSmoothingEnabled=true;c.drawImage(SAT.c,(X0-cx)*SAT.ppm,(Z0-cz)*SAT.ppm);c.restore();}
  c.restore();
  const pt=(x,z,cor,r,borda)=>{c.beginPath();c.arc((x-cx)*E,(z-cz)*E,r,0,TAU);c.fillStyle=cor;c.fill();if(borda){c.strokeStyle=borda;c.lineWidth=2.5;c.stroke();}};
  const lim=S/2/E+10;
  for(const it of ITENS)if(it.ativo&&Math.abs(it.x-cx)<lim&&Math.abs(it.z-cz)<lim&&it.tipo!=='grana')pt(it.x,it.z,{vida:'#ff5050',colete:'#4a8bff',arma:'#ffd21f'}[it.tipo],5,'#0d0c10');
  for(const L of LOJAS){const cor={roubo:L.estado==='aberta'?'#5dff6a':'#7a7a7a',armas:'#ff3b3b',oficina:'#ffd21f',hospital:'#ffffff',delegacia:'#4a8bff'}[L.tipo];
    let x=(L.x-cx)*E,z=(L.z-cz)*E;const dd=Math.hypot(x,z),R_=S/2-16;if(dd>R_){x*=R_/dd;z*=R_/dd;}c.save();c.translate(x,z);c.rotate(-camY);
    c.fillStyle='#0d0c10';c.fillRect(-10,-10,20,20);c.fillStyle=cor;c.fillRect(-8,-8,16,16);c.fillStyle='#0d0c10';c.font='700 15px Oswald,Arial';c.textAlign='center';c.textBaseline='middle';
    c.fillText({roubo:'$',armas:'A',oficina:'O',hospital:'+',delegacia:'D'}[L.tipo],0,1);c.restore();}
  const pisca=(G.t*4|0)%2;
  for(const p of GENTE)if(p.tipo==='pol'&&!p.morto&&!p.fixo&&Math.abs(p.x-cx)<lim&&Math.abs(p.z-cz)<lim)pt(p.x,p.z,PROC.nivel?(pisca?'#ff3030':'#3070ff'):'#3070ff',5,'#fff');
  for(const v of VEIC)if(v.policia&&v.ocupado&&Math.abs(v.x-cx)<lim&&Math.abs(v.z-cz)<lim)pt(v.x,v.z,pisca?'#3070ff':'#ff3030',7,'#fff');
  c.rotate(-(PL.veic?PL.veic.h:PL.h));c.fillStyle='#ffd21f';c.strokeStyle='#0d0c10';c.lineWidth=2.5;c.beginPath();c.moveTo(0,13);c.lineTo(-8,-8);c.lineTo(0,-3);c.lineTo(8,-8);c.closePath();c.fill();c.stroke();
  c.restore();
  c.fillStyle='#ffd21f';c.font='700 24px Oswald,Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('N',S/2+Math.sin(camY)*148,S/2-Math.cos(camY)*148);
}

/* ===== o jogo ===== */
function passo(dt){
  G.t+=dt;
  passoJogador(dt);iaGente(dt);atualizaVeiculos(dt);
  if(!PL.veic)motorSom(0,false);
  lojasUpd(dt);itensUpd(dt);procuradoUpd(dt);spawners(dt);fxUpd(dt);
  if(PROC.nivel>0&&(G.flT=(G.flT||0)-dt)<=0){G.flT=.5;calculaFluxo();}   // caminho dos policiais até o jogador
  // sirene: mais alta com polícia de carro perto
  let sv=0;if(PROC.nivel>0)for(const v of VEIC){if(!v.policia||!v.ocupado)continue;sv=Math.max(sv,clamp(1-Math.hypot(v.x-PL.x,v.z-PL.z)/90,0,1));}sireneSom(sv);
  for(const k in IN)if(typeof IN[k]==='number'&&k!=='slot'&&IN[k]>0&&k!=='troca'&&k!=='recarga')IN[k]--;
  if(G.fim>0&&(G.fim-=dt)<=0)renasce();
  if((G.svT=(G.svT||0)-dt)<=0){G.svT=6;salva();}
}
function tituloUpd(dt){G.tt=(G.tt||0)+dt;const a=G.tt*.05;cam.position.set(20+Math.sin(a)*125,118,-20+Math.cos(a)*125);cam.lookAt(20,10,-20);}
let last=performance.now(),acc=0;
function frame(now){
  requestAnimationFrame(frame);let dt=Math.min(.1,(now-last)/1000);last=now;
  if(G.st==='jogo'){
    _pm.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);FRUST.setFromProjectionMatrix(_pm);
    acc+=dt;let n=0;while(acc>=1/60&&n<5){passo(1/60);acc-=1/60;n++;}if(n>=5)acc=0;camUpd(dt);hudUpd(dt);}
  else if(G.st==='titulo'||G.st==='carregando')tituloUpd(dt);
  sky.position.copy(cam.position);R.render(scene,cam);
}
function pausa(on){
  if(on&&G.st!=='jogo')return;G.st=on?'pausa':'jogo';$('pausa').classList.toggle('esc',!on);K.clear();IN.fogo=IN.mira=IN.acao=false;
  if(on){salva();motorSom(0,false);sireneSom(0);if(document.pointerLockElement)document.exitPointerLock();}
}
$('voltar').onclick=()=>pausa(false);$('menuB').onclick=()=>pausa(true);
$('gfx').onclick=()=>{CFG.leve=!CFG.leve;salvaCfg();gfx();};
$('som').onclick=()=>{CFG.som=!CFG.som;salvaCfg();$('som').textContent='SOM: '+(CFG.som?'LIGADO':'DESLIGADO');};
$('som').textContent='SOM: '+(CFG.som?'LIGADO':'DESLIGADO');
let zeraT=0;
$('zera').onclick=()=>{const b=$('zera');   // dois cliques pra confirmar (sem janela de confirmação)
  if(performance.now()-zeraT>3000){zeraT=performance.now();b.textContent='CERTEZA? CLIQUE DE NOVO';setTimeout(()=>{b.textContent='COMEÇAR DO ZERO';},3000);return;}
  zeraT=0;b.textContent='COMEÇAR DO ZERO';PL.grana=0;PL.inv={mao:{mun:0,res:0}};PL.arma='mao';PL.colete=0;poeArma(PL);salva();pausa(false);aviso('DINHEIRO E ARMAS ZERADOS',2.5);};
$('lojaX').onclick=fechaLoja;
addEventListener('visibilitychange',()=>{if(document.hidden&&G.st==='jogo')pausa(true);});
function comeca(){
  ac();$('titulo').classList.add('esc');$('hud').classList.remove('esc');G.st='jogo';
  Object.assign(PL,{x:INI.x,z:INI.z,y:INI.y,h:INI.h,vy:0,chao:true});camY=INI.h+PI;camP=.3;
  $('bairro').classList.add('on');baT=3.5;
  if(!TOQUE)aviso(semTrava?'Arraste o mouse pra girar a câmera':'Clique na tela pra controlar a câmera com o mouse',4);
}
$('jogar').onclick=comeca;

/* ===== montando o mundo ===== */
function montaMundo(){
  carregaSave();
  LOJAS.forEach(montaLoja);
  // calçadas (onde nasce gente)
  const L=[];for(let c=0;c<MW*MH;c+=1){if(!naCalcada(c))continue;const i=c%MW,j=(c/MW)|0;if(i<6||j<6||i>MW-7||j>MH-7)continue;
    const f=FL[c];if(Math.abs(FL[c+1]-f)>.25||Math.abs(FL[c-1]-f)>.25||Math.abs(FL[c+MW]-f)>.25||Math.abs(FL[c-MW]-f)>.25||BK[c+1]||BK[c-1]||BK[c+MW]||BK[c-MW])continue;L.push(c);}
  CALC=Int32Array.from(L);
  // começo: na calçada da avenida, olhando pro mercadinho
  const s=calcadaPerto(2,-13);INI={x:s.x,z:s.z,y:s.y,h:-PI/2};Object.assign(PL,INI);camY=INI.h+PI;
  // carros estacionados na beira da rua
  seed=1234;
  const ids=['seda','suv','cupe','turbo','conversivel','caspita','touro','flecha','seda','suv'];
  for(let k=0;k<900&&VAGAS.length<LIMITE.parados;k++){const g=SEGS[Math.floor(rnd()*SEGS.length)],t=rnd()*g.L,lado=rnd()<.5?1:-1,off=g.hw-1.25;   // na faixa de estacionar, junto do meio-fio
    const x=g.ax+g.dx*t-g.dz*off*lado,z=g.az+g.dz*t+g.dx*off*lado;
    if(Math.hypot(x-INI.x,z-INI.z)<8||LOJAS.some(l=>Math.hypot(l.x-x,l.z-z)<10)||VAGAS.some(v=>Math.hypot(v.x-x,v.z-z)<14))continue;
    const h=Math.atan2(g.dx,g.dz)+(lado>0?PI:0),f=piso(x,z);let ok=true;
    for(let a=-1.1;a<=1.1&&ok;a+=.5)for(let b=-2.5;b<=2.5&&ok;b+=.5){const wx=x+a*Math.cos(h)+b*Math.sin(h),wz=z-a*Math.sin(h)+b*Math.cos(h),i=cel(wx,wz);if(i<0||BK[i]||Math.abs(FL[i]-f)>.3)ok=false;}
    if(!ok)continue;
    const vg={id:ids[VAGAS.length%ids.length],x,z,h,y:f};VAGAS.push(vg);vg.v=estaciona(vg);}
  // a moto da polícia do lado da delegacia
  const D=LOJAS.find(l=>l.id==='deleg'),[mx,mz]=lojaMundo(D,3.6,3.4),ml=achaLivre(mx,mz,6),mv={id:'moto',x:ml.x,z:ml.z,h:D.r+PI/2,y:ml.y};VAGAS.push(mv);mv.v=estaciona(mv);
  // itens espalhados (sempre na calçada, pra dar pra pegar)
  const it=[['arma',-28,-13,{arma:'faca'}],['arma',38,-13,{arma:'pistola'}],['vida',66,-13],['colete',15,-36],['vida',-110,-36],['arma',66,-100,{arma:'escopeta'}],
    ['vida',42,60],['arma',120,93,{arma:'sub'}],['colete',-57,80],['arma',-150,-13,{arma:'carabina'}],['vida',-80,150],['grana',150,118,{val:150}],['vida',66,-160],['arma',42,140,{arma:'pistola'}]];
  for(const [tipo,x,z,o] of it){const s=calcadaPerto(x,z);novoItem(tipo,s.x,s.z,Object.assign({fixo:true},o||{}));}
}
function calcadaPerto(x,z){let b=-1,bd=1e9;for(const c of CALC){const cx=X0+(c%MW+.5)*CS,cz=Z0+(((c/MW)|0)+.5)*CS,d=(cx-x)**2+(cz-z)**2;if(d<bd){bd=d;b=c;}}
  return b<0?achaLivre(x,z,10):{x:X0+(b%MW+.5)*CS,z:Z0+(((b/MW)|0)+.5)*CS,y:FL[b]};}
async function inicia(){
  gfx();requestAnimationFrame(frame);
  const bar=$('barra').firstElementChild,msg=$('carr'),et=[['cid_cidade.js','a cidade',30],['npcs.js','os cidadãos e a polícia',30],['carros.js','os carros e a moto',18],['armas.js','as armas',4]];
  let feito=0;const tot=et.reduce((a,e)=>a+e[2],0)+7,prog=t=>{bar.style.width=(feito/tot*100)+'%';msg.textContent=t;};
  const carregaScript=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error(src));document.head.appendChild(s);});
  try{
    prog('Lendo o mapa...');await carregaMapa();await MeshoptDecoder.ready;calculaRuas();montaGrafo();feito+=3;
    for(const [src,nome,w] of et){prog('Carregando '+nome+'...');await carregaScript(src);feito+=w;
      if(src==='cid_cidade.js'){prog('Montando a cidade...');await montaCidade();fotoSatelite();montaEntorno();}}
    prog('Espalhando gente e carros...');
    if(document.fonts&&document.fonts.ready)await Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,2500))]);
    montaMundo();feito=tot;prog('');
    $('jogar').disabled=false;G.st='titulo';$('barra').style.visibility='hidden';
  }catch(e){console.error(e);msg.textContent='Não consegui carregar ('+(e&&e.message||e)+'). Recarregue a página.';}
}
inicia();
