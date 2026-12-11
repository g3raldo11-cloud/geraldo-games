'use strict';
/* TRETA CITY: o mundo (jogador, câmera, lojas, oficina, itens, polícia, HUD e o loop do jogo) */
if(TOQUE){document.body.classList.add('toque');
  $('tecl').innerHTML='<b>Lado esquerdo</b>: andar e dirigir · <b>lado direito</b>: girar a câmera · <b>TIRO</b> mira sozinho em quem tá mais perto · <b>CARRO</b> entra e sai · os outros botões aparecem quando dá pra usar · empurre o controle até a borda (ou ligue <b>CORRER</b>) pra correr mais rápido · <b>📱</b> abre o celular (GPS, banco e os corres)';}
$('tecl2').innerHTML=$('tecl').innerHTML;

/* ===== jogador ===== */
const PL=novaPessoa(montaB3nny(),{tipo:'pl',alt:1.85,grana:0,banco:0,colete:0,inv:{mao:{mun:0,res:0}},lado:0,cd:0,recT:0,atirando:0,golpeT:0,gatilho:false,buzT:0,montado:false});
const PROC={nivel:0,semVer:0,prende:0,visto:false,vT:0,pisca:0};
let FRUST=new THREE.Frustum();const _pm=new THREE.Matrix4(),_sph=new THREE.Sphere();
const naTela=(x,y,z,r)=>{_sph.center.set(x,y,z);_sph.radius=r;return FRUST.intersectsSphere(_sph);};
let tremorV=0;const tremor=v=>{tremorV=Math.max(tremorV,v);};
let INI={x:2,z:-13,h:-PI/2};
const LIMITE={civ:TOQUE?11:20,transito:TOQUE?3:6,parados:TOQUE?6:9};

/* casa, celular e missões (casa.js, celular.js, missoes.js) se penduram aqui: cada um guarda e carrega o seu pedaço do save,
   anda a cada passo, oferece o que fazer com E, desenha no minimapa e ouve os eventos do jogo */
const EXTRAS=[];
function evento(tipo,d){for(const e of EXTRAS)if(e.evento)e.evento(tipo,d);}
const podePagar=v=>PL.grana+PL.banco>=v;
function paga(v,desc){const c=Math.min(PL.grana,v),b=v-c;PL.grana-=c;if(b>0){PL.banco-=b;evento('cartao',{v:b,desc});}}   // carteira primeiro, o resto no cartão (conta)
function salva(){const s={g:Math.round(PL.grana),b:Math.round(PL.banco),inv:PL.inv,a:PL.arma,c:Math.round(PL.colete)};
  for(const e of EXTRAS)if(e.salva)try{e.salva(s);}catch(err){console.error(err);}
  LS('tc_save',JSON.stringify(s));}
function carregaSave(){G.save={};try{const s=JSON.parse(LS('tc_save')||'null');if(s){G.save=s;PL.grana=s.g||0;PL.banco=s.b||0;PL.inv=s.inv&&s.inv.mao?s.inv:{mao:{mun:0,res:0}};PL.arma=PL.inv[s.a]?s.a:'mao';PL.colete=s.c||0;}}catch(e){}}

/* ===== lojas, oficina, pronto-socorro e delegacia ===== */
// nome, tipo e cor; o lugar (dentro de um prédio dos bairros) vem de LOJA_LUGAR (bairros.js)
const LOJAS_DEF={armas:['LOJA DE ARMAS','armas','#2b2b2b'],armas2:['LOJA DE ARMAS','armas','#2b2b2b'],merc:['MERCADINHO','roubo','#2f8f3a'],merc2:['SUPERMERCADO','roubo','#2f8f3a'],
  farm:['FARMÁCIA','roubo','#1f7ac2'],farm2:['DROGARIA','roubo','#1f7ac2'],pad:['PADARIA','roubo','#b8741f'],lot:['LOTÉRICA','roubo','#1c5fb0'],
  lanch:['LANCHONETE','roubo','#d8461f'],lanch2:['PASTELARIA','roubo','#d8461f'],posto1:['CONVENIÊNCIA','roubo','#d8302a'],posto2:['CONVENIÊNCIA','roubo','#d8302a'],
  ofic:['OFICINA MECÂNICA','oficina','#e3b81c'],ofic2:['FUNILARIA','oficina','#e3b81c'],hosp:['PRONTO-SOCORRO','hospital','#d81f2a'],deleg:['DELEGACIA','delegacia','#1d3f8f']};
const LOJAS=[];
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
  const g=new THREE.Group();g.position.set(L.x,L.y,L.z);g.rotation.y=L.r;scene.add(g);L.g=g;L.estado='aberta';L.cool=0;L.prog=0;L.p=null;
  const placa=(w,h,y,z,cor,fundo)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),vazado(new THREE.MeshBasicMaterial({map:placaTex(L.nome,cor,fundo)})));m.position.set(0,y,z);g.add(m);return m;};
  if(L.esp){   // pronto-socorro e delegacia: o prédio é dos bairros; aqui só a placa e a saída
    placa(13,2.2,L.tipo==='hospital'?7.8:6.8,-3.5+.08,'#ffffff',L.cor);
    const [sx,sz]=lojaMundo(L,0,1);L.sai={x:sx,z:sz,h:L.r};return;}
  const W=L.W,d2=L.D/2,of=L.tipo==='oficina',Hc=L.Hc;
  if(of)placa(Math.min(W*.8,12),1.5,Hc+1.25,d2-.25,'#0d0c10','#e3b81c');
  else{placa(W*.84,.92,3.95,d2+.03,'#ffffff',L.cor);
    const tol=caixa(W-.9,.06,1.25,new THREE.MeshLambertMaterial({map:listraTex(L.cor)}),0,3.18,d2+.58,g);tol.rotation.x=.36;}
  if(L.tipo==='armas'){   // armas na parede atrás do balcão
    [['pistola',-2.2,3],['faca',0,3],['sub',2.2,3],['escopeta',-1.4,2.3],['carabina',1.4,2.3],['fuzil',-1.4,1.6],['sniper',1.4,1.6]].forEach(([id,x,y])=>{const m=armaMesh(id);if(!m)return;
      m.scale.setScalar(1.25);m.rotation.y=PI/2;m.position.set(x,y,-d2+.5);g.add(m);});}
  if(of){L.zona=[0,0,3.6,4.4];const [mx,mz]=lojaMundo(L,-W/2+1.6,-d2+2.2);L.func={x:mx,z:mz};}
  else{L.zona=[0,-d2+3.4,3,1.1];const [fx_,fz]=lojaMundo(L,0,-d2+1.1);L.func={x:fx_,z:fz};}
  const [sx,sz]=lojaMundo(L,0,d2+2.2);L.sai={x:sx,z:sz,h:L.r};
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
function sobe(n,min){const a=PROC.nivel;PROC.nivel=clamp(Math.max(PROC.nivel+n,min||0),0,5);if(PROC.nivel>0)PROC.semVer=0;if(PROC.nivel>a){SFX.estrela();PROC.pisca=1.2;if(a===0)aviso('A POLÍCIA TÁ DE OLHO!',2);evento('estrela',PROC.nivel);}}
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
  if(p.semCrime)return;   // rival de corre: briga de quebrada, a polícia não conta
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
  G.preso=true;PL.rendido=true;if(PL.veic)saiDoCarro(true);PL.spd=0;grande('PRESO!','A polícia te pegou');G.fim=3.2;G.fimTipo='preso';SFX.alarme();evento('preso');
}

/* ===== quem aparece na rua ===== */
function achaLivre(x,z,raio,podeRua){ // célula livre e plana perto de (x,z)
  for(let r=0;r<raio;r+=.5)for(let a=0;a<16;a++){const px=x+Math.cos(a/16*TAU)*r,pz=z+Math.sin(a/16*TAU)*r;let ok=true;const f=piso(px,pz);
    for(let dx=-1;dx<=1&&ok;dx+=.5)for(let dz=-1;dz<=1&&ok;dz+=.5){const qx=px+dx,qz=pz+dz,h=alt(qx,qz);if(h>f+.3||Math.abs(piso(qx,qz)-f)>.3||(!podeRua&&naPista(qx,qz)))ok=false;}
    if(ok)return {x:px,z:pz,y:f};}
  return {x,z,y:piso(x,z)};
}
let spT=0;
function spawners(dt){
  if((spT-=dt)>0)return;spT=.35;
  const px=PL.veic?PL.veic.x:PL.x,pz=PL.veic?PL.veic.z:PL.z,dP=(x,z)=>Math.hypot(x-px,z-pz);
  // tira quem ficou longe
  for(let i=GENTE.length-1;i>=0;i--){const p=GENTE[i];if(p.fixo||p.missao)continue;const d=dP(p.x,p.z),vis=naTela(p.x,p.y+1,p.z,1.5);
    if(d>110||(d>80&&!vis)||(p.morto&&p.mT>25&&(!vis||d>40))||(p.tipo==='pol'&&PROC.nivel===0&&d>60&&!vis&&contaPol()>(TOQUE?1:2)))removeNpc(p);}
  // cidadãos
  const civs=GENTE.filter(p=>p.tipo==='civ'&&!p.fixo&&!p.morto).length;
  if(civs<LIMITE.civ){for(let k=0;k<12;k++){const n=calcadaAleatoria(px,pz,26,72);if(n<0)continue;const x=PCX[n],z=PCZ[n],y=PCY[n],d=dP(x,z);
    if(d<48&&naTela(x,y+1,z,1.5))continue;if(carroEm(x,z,y+.5,.5))continue;criaCidadao(x,z);break;}}
  // polícia a pé
  const quer=PROC.nivel?(TOQUE?[0,2,3,4,5,6]:[0,2,4,6,8,10])[PROC.nivel]:(TOQUE?1:2),tem=contaPol();
  if(tem<quer){for(let k=0;k<14;k++){const n=calcadaAleatoria(px,pz,PROC.nivel?30:40,PROC.nivel?62:80);if(n<0)continue;const x=PCX[n],z=PCZ[n],d=dP(x,z);
    if(naTela(x,PCY[n]+1,z,1.5)&&d<50)continue;criaPolicial(x,z);break;}}
  // polícia de carro e de moto
  if(PROC.nivel>=2){const vs=VEIC.filter(v=>v.policia&&v.ocupado).length,qv=PROC.nivel>=4?3:PROC.nivel>=3?2:1;
    if(vs<qv&&(G.vtT=(G.vtT||0)-.35)<=0){G.vtT=7;novaViatura(vs===0);}}
  // trânsito
  const tr=VEIC.filter(v=>v.tipo==='transito').length;
  if(tr<LIMITE.transito&&(G.trT=(G.trT||0)-.35)<=0){G.trT=1.5;novoTransito();}
  // carro largado ou viatura parada longe: some
  for(let i=VEIC.length-1;i>=0;i--){const v=VEIC[i];if(v===PL.veic||v.fixo||v.remoto||v.meu||v.missao)continue;const d=dP(v.x,v.z);
    if((!v.ocupado||v.queimado)&&d>90&&!naTela(v.x,v.y+1,v.z,4))removeVeic(v);}
  // carros estacionados: aparecem nas vagas entre 70 e 150 m (fora da tela) e somem bem longe
  let nPar=0;for(const v of VEIC)if(v.fixo)nPar++;
  for(const g of VAGAS){const d=dP(g.x,g.z);
    if(g.v){if(!VEIC.includes(g.v)||!g.v.fixo)g.v=null;else if(d>230&&!naTela(g.v.x,g.v.y+1,g.v.z,4)){removeVeic(g.v);g.v=null;nPar--;}continue;}
    if(nPar>=LIMITE.parados*2||d<70||d>150||naTela(g.x,g.y+1,g.z,4))continue;
    if(VEIC.some(o=>Math.abs(o.x-g.x)<6&&Math.abs(o.z-g.z)<6))continue;g.v=estaciona(g);nPar++;}
}
const VAGAS=[];
function estaciona(g){const pol=g.id==='moto'||g.pol,v=montaVeiculo(g.id,g.id==='moto'?undefined:g.pol?0xf2f2ee:escolhe(CORES),pol?'viatura':'parado');v.x=g.x;v.z=g.z;v.h=g.h;v.y=g.y;v.fixo=true;alturaVeic(v,0,true);poeVeic(v);return v;}
const contaPol=()=>GENTE.filter(p=>p.tipo==='pol'&&!p.morto&&!p.fixo).length;

/* ===== o jogador a pé ===== */
const _vb=new THREE.Vector3(),_dc=new THREE.Vector3(),_ap=new THREE.Vector3(),_dd=new THREE.Vector3();
function proxCarro(){let best=null,bd=2.6;
  for(const v of VEIC){if(v.queimado||v.fogo>0||!v.g.visible||v.remoto)continue;const D=v.def,[lx,lz]=paraLocal(v,PL.x,PL.z),ex=Math.max(D.x0-lx,0,lx-D.x1),ez=Math.max(D.z0-lz,0,lz-D.z1),d=Math.hypot(ex,ez);
    if(d<bd&&Math.abs(PL.y-v.y)<1.6){bd=d;best=v;}}return best;}
function entraNoCarro(v){
  evento('carro',v);const D=v.def;
  if(v.ocupado){let [x,z]=paraMundo(v,D.x1+.7,.2);if(!cabe(x,z,v.y,.8))[x,z]=paraMundo(v,D.x0-.7,.2);
    if(v.policia){desembarca(v);crime('roubaViatura');}
    else{const p=criaCidadao(x,z);p.est='foge';p.fx=PL.x;p.fz=PL.z;p.tt=10;p.tr=0;crime('roubaCarro',v.x,v.z);}
    v.ocupado=false;}
  else if(v.tipo==='viatura'&&!v.roubada)crime('roubaViatura');
  v.roubada=true;v.fixo=false;v.ia=null;v.tipo=v.tipo==='transito'?'largado':v.tipo;PL.veic=v;PL.atk=null;PL.mira=false;mirando=false;
  if(v.moto||D.id==='conversivel'){PL.montado=true;v.corpo.add(PL.J.root);if(v.moto)PL.J.root.position.set(0,-.27,-.3);else PL.J.root.position.set(.4,-.62,-.35);PL.J.root.rotation.set(0,0,0);}
  else PL.J.root.visible=false;
  if(PL.armaM)PL.armaM.visible=false;
  SFX.porta();camMexeu=0;
}
function saiDoCarro(forca){
  const v=PL.veic;if(!v)return;const D=v.def;let x=v.x,z=v.z;
  for(const [lx,lz] of [[D.x1+.75,.2],[D.x0-.75,.2],[0,D.z0-1],[0,D.z1+1]]){const [wx,wz]=paraMundo(v,lx,lz);if(cabe(wx,wz,v.y,.8)&&!carroEmOutro(v,wx,wz,v.y+.5)){x=wx;z=wz;break;}}
  if(PL.montado){PL.J.root.parent.remove(PL.J.root);scene.add(PL.J.root);PL.montado=false;}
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
  const fins=[];for(let k=0;k<n;k++){const d=_dc.set(_dd.x+(Math.random()-.5)*esp*2,_dd.y+(Math.random()-.5)*esp*2,_dd.z+(Math.random()-.5)*esp*2).normalize();const r=disparo(PL,o,d,PL.arma);
    rastro(o.x,o.y,o.z,r.x,r.y,r.z);fins.push([r.x,r.y,r.z]);}
  if(typeof netTiro==='function')netTiro(PL.arma,o,fins);
  fx('clarao',o.x,o.y,o.z);SFX.tiro(PL.arma);alarme(PL.x,PL.z,38);crime('tiro');
  if(mirando){camP=clamp(camP-(A.grande?.012:.006)*(PL.arma==='sniper'?3:1),-.55,1.35);}tremor(PL.arma==='escopeta'||PL.arma==='sniper'?.12:.04);
  if(I.mun===0&&I.res>0)setTimeout(recarrega,250);
}
function golpe(){
  const chute=PL.atk==='chute',faca=PL.arma==='faca'&&!chute,alc=chute?1.7:faca?1.7:1.4,dano=chute?18:faca?40:12,fx_=Math.sin(PL.h),fz=Math.cos(PL.h);let acertou=false;
  for(const p of (typeof pessoasRemotas==='function'?GENTE.concat(pessoasRemotas()):GENTE)){if(p.morto||p.veic)continue;const dx=p.x-PL.x,dz=p.z-PL.z,d=Math.hypot(dx,dz);if(d>alc+.3||Math.abs(p.y-PL.y)>1.2)continue;if(d>.2&&(dx*fx_+dz*fz)/d<.45)continue;
    acertou=true;ferePessoa(p,dano,PL,'soco',{x:fx_,z:fz});if(!p.morto&&!p.fixo&&!p.remoto){movePessoa(p,fx_*6,fz*6,.08);}fx(faca?'sangue':'poeira',p.x,p.y+1.3,p.z);}
  for(const v of VEIC){const [lx,lz]=paraLocal(v,PL.x+fx_*1.1,PL.z+fz*1.1),D=v.def;if(lx>D.x0&&lx<D.x1&&lz>D.z0&&lz<D.z1){danoCarro(v,chute?3:1.5,PL);acertou=true;}}
  if(acertou){SFX.acerto();alarme(PL.x,PL.z,10);}
}
function passoJogador(dt){
  if(PL.morto){PL.mT+=dt;animaPessoa(PL,dt);return;}
  if(G.preso){PL.spd=0;animaPessoa(PL,dt);return;}
  if(G.foto||PL.sentado){PL.spd=0;PL.spdA=0;animaPessoa(PL,dt);return;}
  if(PL.veic){dirige(dt);return;}
  const fx_=-Math.sin(camY),fz=-Math.cos(camY),rx=Math.cos(camY),rz=-Math.sin(camY);
  let ix=(K.has('KeyD')||K.has('ArrowRight')?1:0)-(K.has('KeyA')||K.has('ArrowLeft')?1:0),iy=(K.has('KeyW')||K.has('ArrowUp')?1:0)-(K.has('KeyS')||K.has('ArrowDown')?1:0);
  if(joy.id!==null){ix=joy.x;iy=-joy.y;}
  const mag=Math.min(1,Math.hypot(ix,iy)),A=ARM[PL.arma];
  mirando=!TOQUE&&IN.mira&&!A.corpo;PL.mira=mirando||(PL.atirando>0&&!A.corpo);
  // o B3NNY anda correndo; Shift, o botão CORRER ou o controle de toque na borda dão a corrida rápida; o controle de leve só anda
  const corre=(K.has('ShiftLeft')||K.has('ShiftRight')||corrida||joy.id!==null&&mag>.9)&&!mirando;
  let dx=fx_*iy+rx*ix,dz=fz*iy+rz*ix;const dl=Math.hypot(dx,dz);if(dl>1e-4){dx/=dl;dz/=dl;}
  const atacando=PL.atk&&PL.atkT>0;
  let alvo=mag<.08?0:corre?8:joy.id!==null&&mag<.55?1.3+mag*2.9:5.2;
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
  if(PL.chao&&!PL.voo&&PL.spd>3.6){const f=Math.floor(PL.ph/PI);if(f!==PL.pasF){PL.pasF=f;const r=PL.spd>6.5;chiado(.05,r?.1:.065,r?470:360,'lowpass');}}
}
function dirige(dt){
  const v=PL.veic;
  let ac=(K.has('KeyW')||K.has('ArrowUp')?1:0)-(K.has('KeyS')||K.has('ArrowDown')?1:0),st=(K.has('KeyA')||K.has('ArrowLeft')?1:0)-(K.has('KeyD')||K.has('ArrowRight')?1:0);
  if(joy.id!==null){st=-joy.x;ac=Math.abs(joy.y)>.15?-joy.y:0;}
  fisicaVeic(v,dt,ac,st,IN.freio);
  PL.x=v.x;PL.z=v.z;PL.y=v.y;PL.h=v.h;PL.spd=0;
  if(PL.montado)animaPessoa(PL,dt);
  const [mc,rpm]=somCarro(v,ac>0);PL.marcha=v.v<-.5?'R':mc;PL.rpm=rpm;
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
  SFX.morte();grande('VOCÊ MORREU','Acordando no pronto-socorro...');G.fim=3.6;G.fimTipo='morte';evento('morreu');
}
function renasce(){
  const L=LOJAS.find(l=>l.id===(G.fimTipo==='morte'?'hosp':'deleg')),s=calcadaPerto(L.sai.x,L.sai.z);
  Object.assign(PL,{x:s.x,z:s.z,y:s.y,h:L.sai.h,vy:0,chao:true,spd:0,spdA:0,vida:100,morto:false,rendido:false,atk:null,voo:0,mT:0});
  PL.pose.set(PA.parado);G.preso=false;PROC.nivel=0;PROC.prende=0;PROC.semVer=0;
  const foiPreso=G.fimTipo==='preso',perda=Math.round(PL.grana*(foiPreso?.5:.25));PL.grana-=perda;
  const taxa=Math.max(0,Math.min(100,PL.grana+PL.banco));paga(taxa,foiPreso?'Fiança':'Pronto-socorro');
  if(foiPreso){PL.inv={mao:{mun:0,res:0}};PL.arma='mao';poeArma(PL);aviso('SOLTO! LEVARAM SUAS ARMAS E '+reais(perda+taxa),4);}
  else aviso('PRONTO-SOCORRO: VOCÊ PERDEU '+reais(perda+taxa),4);
  evento('renasce',G.fimTipo);
  for(const p of GENTE.slice())if(p.tipo==='pol'&&!p.fixo&&Math.hypot(p.x-PL.x,p.z-PL.z)<40)removeNpc(p);
  camY=PL.h+PI;$('grande').classList.remove('on');G.fim=0;salva();
}

/* ===== lojas: roubo, compra e conserto ===== */
let interacao=null;
function lojasUpd(dt){
  interacao=null;const qx=PL.veic?PL.veic.x:PL.x,qz=PL.veic?PL.veic.z:PL.z;
  for(const L of LOJAS){if(L.esp)continue;const dl=Math.hypot(L.x-qx,L.z-qz);
    if(L.cool>0){L.cool-=dt;if(L.cool<=0){L.estado='aberta';if(L.p&&L.p.morto){removeNpc(L.p);L.p=null;}}}
    if(!L.p&&dl<140&&L.cool<=0&&['roubo','armas','oficina'].includes(L.tipo))poeFuncionario(L);
    else if(L.p&&dl>220&&!naTela(L.p.x,L.p.y+1,L.p.z,1.5)){removeNpc(L.p);L.p=null;}
    if(L.p&&!L.p.morto&&L.p.rendido&&(L.p.rT-=dt)<=0)L.p.rendido=false;
    if(PL.morto||G.preso)continue;
    if(L.tipo==='oficina'){if(PL.veic&&naZona(L,PL.veic.x,PL.veic.z))interacao={L,tipo:'oficina',txt:'CONSERTAR E PINTAR (R$ 100)',bt:'OFICINA'};continue;}
    if(PL.veic||!naZona(L,PL.x,PL.z))continue;
    if(L.tipo==='armas'&&L.p&&!L.p.morto)interacao={L,tipo:'armas',txt:'COMPRAR ARMAS',bt:'COMPRAR'};
    if(L.tipo==='roubo'){if(L.estado==='aberta'&&L.p&&!L.p.morto)interacao={L,tipo:'roubo',txt:'SEGURE PRA ROUBAR O CAIXA',bt:'ROUBAR'};
      else interacao={L,tipo:'fechada',txt:'JÁ ROUBARAM AQUI. VOLTE MAIS TARDE',bt:''};}
  }
  if(!interacao&&!PL.morto&&!G.preso)for(const e of EXTRAS){if(e.inter){const r=e.inter();if(r){interacao=Object.assign({tipo:'extra'},r);break;}}}
  // roubo segurando E
  for(const L of LOJAS){if(L.tipo!=='roubo'||(!L.prog&&!(interacao&&interacao.L===L)))continue;
    const roubando=interacao&&interacao.L===L&&interacao.tipo==='roubo'&&IN.acao;
    if(roubando){L.prog+=dt;PL.h+=angDif(PL.h,Math.atan2(L.x-PL.x,L.z-PL.z))*Math.min(1,dt*10);if(L.p){L.p.rendido=true;L.p.rT=4;}
      if(!L.alarmou){L.alarmou=true;SFX.alarme();}
      if(L.prog>=3){const val=Math.round(sorte(200,600)*(ARM[PL.arma].corpo?.5:1)/10)*10;PL.grana+=val;SFX.grana();grande('ROUBO!','+ '+reais(val),2.2);evento('roubo',L);
        L.estado='fechada';L.cool=180;L.prog=0;L.alarmou=false;crime('roubo',L.x,L.z);alarme(L.x,L.z,25);salva();}}
    else{L.prog=Math.max(0,L.prog-dt*2);if(L.prog===0)L.alarmou=false;}}
  // um toque em E: comprar ou consertar
  const ap=IN.acao&&!G.eAntes;G.eAntes=IN.acao;
  if(ap&&interacao){
    if(interacao.acao)interacao.acao();
    else if(interacao.tipo==='armas')abreLoja();
    else if(interacao.tipo==='oficina'){const v=PL.veic;if(!podePagar(100))aviso('PRECISA DE R$ 100 PRA OFICINA',2);
      else{paga(100,'Oficina');v.vida=v.moto?70:100;v.fogo=0;v.queimado=false;pintaVeic(v,escolhe(CORES.filter(c=>c!==v.cor)));const tinha=PROC.nivel>0;PROC.nivel=0;PROC.semVer=0;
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
    li.disabled=bloq||!podePagar(preco);li.onclick=()=>compraItem(i);ul.appendChild(li);});
  $('lojaG').textContent=reais(PL.grana)+(PL.banco>0?' + '+reais(PL.banco)+' no cartão':'');
}
function compraItem(i){
  const id=ITENS_LOJA[i];if(!id)return;const preco=precoItem(id),A=ARM[id];
  if(!podePagar(preco)){SFX.vazio();return;}
  if(id==='colete'){if(PL.colete>=100)return;PL.colete=100;}
  else if(PL.inv[id]){if(A.corpo)return;PL.inv[id].res+=A.pente*3;}
  else{PL.inv[id]={mun:A.pente||0,res:(A.pente||0)*2};PL.arma=id;}
  paga(preco,'Loja de armas');SFX.grana();montaMenuLoja();salva();
}

/* ===== câmera ===== */
const _cd=new THREE.Vector3();let camExtra=0;
function braco(tx,ty,tz,p,dist){_cd.set(Math.sin(camY)*Math.cos(p),Math.sin(p),Math.cos(camY)*Math.cos(p));
  for(let s=.5;s<=dist;s+=.2)if(camBate(tx+_cd.x*s,ty+_cd.y*s,tz+_cd.z*s))return Math.max(.6,s-.35);return dist;}
function camUpd(dt){
  if(G.foto&&typeof camFoto==='function'&&camFoto(dt))return;
  let tx,ty,tz,dist;
  if(PL.veic){const v=PL.veic;tx=v.x;ty=v.y+1.35;tz=v.z;
    if(camMexeu<=0){const ay=v.h+PI+(v.v<-2?PI:0);camY+=angDif(camY,ay)*Math.min(1,dt*(Math.abs(v.v)>1?3.5:.6));camP+=(.24-camP)*Math.min(1,dt*1.2);}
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
  const fov=mirando&&PL.arma==='sniper'?16:mirando?50:PL.veic?60+Math.min(50,Math.hypot(PL.veic.v,PL.veic.vl))*.16:PL.spd>6.5&&PL.chao?67:60;
  if(Math.abs(cam.fov-fov)>.05){cam.fov+=(fov-cam.fov)*Math.min(1,dt*10);cam.updateProjectionMatrix();}
}

/* ===== HUD ===== */
let avT=0,baT=0,grT=0;
function aviso(t,s=2.5){const a=$('aviso');a.textContent=t;a.classList.add('on');avT=s;}
function mostraBairro(b,s){G.bairro=b;$('bairroS').textContent=b;$('bairro').classList.add('on');baT=s;}   // PERDIZES grande, a região embaixo
function grande(t,sub,s=0){$('grandeT').textContent=t;$('grandeS').textContent=sub||'';$('grande').classList.add('on');grT=s;}
const H={};const hset=(id,v,prop='textContent')=>{if(H[id]!==v){H[id]=v;$(id)[prop]=v;}};
function hudUpd(dt){
  if(avT>0&&(avT-=dt)<=0)$('aviso').classList.remove('on');
  if(baT>0&&(baT-=dt)<=0)$('bairro').classList.remove('on');
  if(grT>0&&(grT-=dt)<=0)$('grande').classList.remove('on');
  hset('grana',reais(PL.grana));hset('banco',PL.banco?'CONTA '+reais(PL.banco):'');
  for(const e of EXTRAS)if(e.hud)e.hud(dt);
  if((G.bxT=(G.bxT||0)-dt)<=0){G.bxT=.5;const b=bairroDe(PL.veic?PL.veic.x:PL.x,PL.veic?PL.veic.z:PL.z);if(b!==G.bairro)mostraBairro(b,3);}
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
  if(v){hset('kmh',Math.round(Math.hypot(v.v,v.vl)*3.6)+'');hset('marcha',(PL.marcha||1)+'');$('rpm').style.width=Math.round((PL.rpm||0)*100)+'%';
    const dr=Math.abs(v.vl)>4&&Math.abs(v.v)>8;if(H.drift!==dr){H.drift=dr;$('drift').classList.toggle('on',dr);}hset('veicNome',v.def.nome.toUpperCase());$('bCarro').style.width=clamp(v.vida/(v.moto?70:100)*100,0,100)+'%';}
  if(flashDano>0){flashDano=Math.max(0,flashDano-dt*1.6);}$('dano').style.opacity=Math.min(.85,flashDano+(PL.vida<30&&!PL.morto?.25+Math.sin(G.t*6)*.1:0));
  // botões de toque
  if(TOQUE){hset('tPulo',v?'FREIO':'PULO');hset('tTiro',v?'BUZINA':A.corpo?(PL.arma==='faca'?'FACA':'SOCO'):'TIRO');
    const perto=v||(!PL.morto&&proxCarro());$('tCarro').style.display=perto?'':'none';hset('tCarro',v?'SAIR':'CARRO');
    $('tAcao').style.display=interacao&&interacao.bt?'':'none';hset('tAcao',interacao&&interacao.bt||'');
    $('tArma').style.display=v||Object.keys(PL.inv).length<2?'none':'';$('tCorre').style.display=v?'none':'';}
  minimapaUpd(dt);
}
const mctx=$('mapa').getContext('2d');
let mapaE=2.3;
function minimapaUpd(dt){
  const vv=PL.veic,ae=vv?clamp(2.3-Math.abs(vv.v)*.032,1.1,2.3):2.3;mapaE+=(ae-mapaE)*Math.min(1,dt*1.5);
  const c=mctx,S=340,E=mapaE,cx=vv?vv.x:PL.x,cz=vv?vv.z:PL.z;c.setTransform(1,0,0,1,0,0);c.fillStyle='#5b6b45';c.fillRect(0,0,S,S);
  c.save();c.translate(S/2,S/2);c.rotate(camY);c.save();c.scale(E,E);c.imageSmoothingEnabled=true;
  for(const F of [SATW,SAT])if(F){const k=1/F.ppm;c.save();c.scale(k,k);c.drawImage(F.c,(F.x0-cx)*F.ppm,(F.z0-cz)*F.ppm);c.restore();}
  c.restore();
  for(const e of EXTRAS)if(e.mapaFundo)e.mapaFundo(c,cx,cz,E,S);
  const pt=(x,z,cor,r,borda)=>{c.beginPath();c.arc((x-cx)*E,(z-cz)*E,r,0,TAU);c.fillStyle=cor;c.fill();if(borda){c.strokeStyle=borda;c.lineWidth=2.5;c.stroke();}};
  const lim=S/2/E+10;
  for(const it of ITENS)if(it.ativo&&Math.abs(it.x-cx)<lim&&Math.abs(it.z-cz)<lim&&it.tipo!=='grana')pt(it.x,it.z,{vida:'#ff5050',colete:'#4a8bff',arma:'#ffd21f'}[it.tipo],5,'#0d0c10');
  const perto={};for(const L of LOJAS){const d=Math.hypot(L.x-cx,L.z-cz);if(!perto[L.tipo]||d<perto[L.tipo].d)perto[L.tipo]={L,d};}
  for(const L of LOJAS){const cor={roubo:L.estado==='aberta'?'#5dff6a':'#7a7a7a',armas:'#ff3b3b',oficina:'#ffd21f',hospital:'#ffffff',delegacia:'#4a8bff'}[L.tipo];
    let x=(L.x-cx)*E,z=(L.z-cz)*E;const dd=Math.hypot(x,z),R_=S/2-16;if(dd>R_){if(perto[L.tipo].L!==L)continue;x*=R_/dd;z*=R_/dd;}c.save();c.translate(x,z);c.rotate(-camY);
    c.fillStyle='#0d0c10';c.fillRect(-10,-10,20,20);c.fillStyle=cor;c.fillRect(-8,-8,16,16);c.fillStyle='#0d0c10';c.font='700 15px Oswald,Arial';c.textAlign='center';c.textBaseline='middle';
    c.fillText({roubo:'$',armas:'A',oficina:'O',hospital:'+',delegacia:'D'}[L.tipo],0,1);c.restore();}
  const pisca=(G.t*4|0)%2;
  for(const p of GENTE)if(p.tipo==='pol'&&!p.morto&&!p.fixo&&Math.abs(p.x-cx)<lim&&Math.abs(p.z-cz)<lim)pt(p.x,p.z,PROC.nivel?(pisca?'#ff3030':'#3070ff'):'#3070ff',5,'#fff');
  for(const v of VEIC)if(v.policia&&v.ocupado&&Math.abs(v.x-cx)<lim&&Math.abs(v.z-cz)<lim)pt(v.x,v.z,pisca?'#3070ff':'#ff3030',7,'#fff');
  for(const e of EXTRAS)if(e.mapa)e.mapa(c,cx,cz,E,S);
  if(typeof mapaOnline==='function')mapaOnline(c,cx,cz,E,S);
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
  for(const e of EXTRAS)if(e.upd)e.upd(dt);
  if(PROC.nivel>0&&(G.flT=(G.flT||0)-dt)<=0){G.flT=.5;calculaFluxo();}   // caminho dos policiais até o jogador
  // sirene: mais alta com polícia de carro perto
  let sv=0;if(PROC.nivel>0)for(const v of VEIC){if(!v.policia||!v.ocupado)continue;sv=Math.max(sv,clamp(1-Math.hypot(v.x-PL.x,v.z-PL.z)/90,0,1));}sireneSom(sv);
  for(const k in IN)if(typeof IN[k]==='number'&&k!=='slot'&&IN[k]>0&&k!=='troca'&&k!=='recarga')IN[k]--;
  if(G.fim>0&&(G.fim-=dt)<=0)renasce();
  if((G.svT=(G.svT||0)-dt)<=0){G.svT=6;salva();}
}
function tituloUpd(dt){G.tt=(G.tt||0)+dt;const a=G.tt*.04;cam.position.set(Math.sin(a)*165,128,Math.cos(a)*165);cam.lookAt(0,12,0);}
let last=performance.now(),acc=0;
function frame(now){
  requestAnimationFrame(frame);let dt=Math.min(.1,(now-last)/1000);last=now;
  if(G.st==='jogo'){
    _pm.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);FRUST.setFromProjectionMatrix(_pm);
    acc+=dt;let n=0;while(acc>=1/60&&n<5){passo(1/60);acc-=1/60;n++;}if(n>=5)acc=0;camUpd(dt);hudUpd(dt);}
  else if(G.st==='titulo'||G.st==='carregando')tituloUpd(dt);
  if(typeof netFrame==='function')netFrame(dt);
  sky.position.copy(cam.position);bairrosVisiveis(false);R.render(scene,cam);
  if(G.posRender){const f=G.posRender;G.posRender=null;f();}
}
function pausa(on){
  if(on&&G.st!=='jogo')return;G.st=on?'pausa':'jogo';$('pausa').classList.toggle('esc',!on);K.clear();IN.fogo=IN.mira=IN.acao=false;
  if(on){salva();motorSom(0,false);sireneSom(0);if(document.pointerLockElement)document.exitPointerLock();}
  evento(on?'pausa':'volta');
}
$('voltar').onclick=()=>pausa(false);$('menuB').onclick=()=>pausa(true);
$('gfx').onclick=()=>{CFG.leve=!CFG.leve;salvaCfg();gfx();};
$('som').onclick=()=>{CFG.som=!CFG.som;salvaCfg();$('som').textContent='SOM: '+(CFG.som?'LIGADO':'DESLIGADO');};
$('som').textContent='SOM: '+(CFG.som?'LIGADO':'DESLIGADO');
let zeraT=0;
$('zera').onclick=()=>{const b=$('zera');   // dois cliques pra confirmar (sem janela de confirmação)
  if(performance.now()-zeraT>3000){zeraT=performance.now();b.textContent='CERTEZA? CLIQUE DE NOVO';setTimeout(()=>{b.textContent='COMEÇAR DO ZERO';},3000);return;}
  zeraT=0;b.textContent='COMEÇAR DO ZERO';PL.grana=0;PL.banco=0;PL.inv={mao:{mun:0,res:0}};PL.arma='mao';PL.colete=0;poeArma(PL);
  for(const e of EXTRAS)if(e.zera)e.zera();salva();pausa(false);aviso('DINHEIRO E ARMAS ZERADOS',2.5);};
$('lojaX').onclick=fechaLoja;
addEventListener('visibilitychange',()=>{if(document.hidden&&G.st==='jogo')pausa(true);});
function comeca(){
  ac();$('titulo').classList.add('esc');$('hud').classList.remove('esc');G.st='jogo';
  Object.assign(PL,{x:INI.x,z:INI.z,y:INI.y,h:INI.h,vy:0,chao:true});camY=INI.h+PI;camP=.3;
  mostraBairro(bairroDe(PL.x,PL.z),3.5);
  if(!TOQUE)aviso(semTrava?'Arraste o mouse pra girar a câmera':'Clique na tela pra controlar a câmera com o mouse',4);
  evento('comeca');
}
$('jogar').onclick=comeca;

/* ===== montando o mundo ===== */
function montaMundo(){
  carregaSave();
  for(const id in LOJAS_DEF){const P=LOJA_LUGAR[id];if(!P)continue;const [nome,tipo,cor]=LOJAS_DEF[id];LOJAS.push(Object.assign({y:YC},P,{id,nome,tipo,cor}));}
  LOJAS.forEach(montaLoja);
  // calçadas (onde nasce gente)
  montaCalcadas();
  // começo: na calçada da avenida
  const s=calcadaPerto(2,-13);INI={x:s.x,z:s.z,y:s.y,h:-PI/2};Object.assign(PL,INI);camY=INI.h+PI;
  // vagas: na beira das ruas do Centro e em volta dele, nos estacionamentos, miolos de quarteirão e na delegacia
  seed=1234;
  const ids=['seda','suv','cupe','turbo','conversivel','caspita','touro','flecha','seda','suv','faisca','tufao'].filter(id=>defVeic(id));
  const perto=SEGS.filter(g=>Math.max(Math.abs(g.ax),Math.abs(g.az),Math.abs(g.bx),Math.abs(g.bz))<420);
  for(let k=0;k<2500&&VAGAS.length<48;k++){const g=perto[Math.floor(rnd()*perto.length)],t=rnd()*g.L,lado=rnd()<.5?1:-1,off=g.hw-1.25;   // na faixa de estacionar, junto do meio-fio
    const x=g.ax+g.dx*t-g.dz*off*lado,z=g.az+g.dz*t+g.dx*off*lado;
    if(Math.hypot(x-INI.x,z-INI.z)<8||VAGAS.some(v=>Math.hypot(v.x-x,v.z-z)<14))continue;
    const h=Math.atan2(g.dx,g.dz)+(lado>0?PI:0);let ok=true;
    // a vaga inteira na pista e longe de esquina (do lado do meio-fio tem que ter calçada, não outra rua)
    for(let b=-8;b<=8&&ok;b+=1){const cx=x+g.dx*b,cz=z+g.dz*b;if(!naPista(cx,cz)||naPista(cx-g.dz*lado*2.6,cz+g.dx*lado*2.6))ok=false;}
    if(!ok)continue;VAGAS.push({id:ids[VAGAS.length%ids.length],x,z,h,y:YR});}
  for(const g of VAGAS_FORA)VAGAS.push(Object.assign({id:g.pol?escolhe(['seda','suv']):ids[Math.floor(rnd()*ids.length)]},g));
  // a moto da polícia do lado da delegacia
  const D=LOJAS.find(l=>l.id==='deleg');if(D){const [mx,mz]=lojaMundo(D,7,0),ml=achaLivre(mx,mz,8),mv={id:'moto',x:ml.x,z:ml.z,h:D.r+PI/2,y:ml.y};VAGAS.push(mv);}
  // os carros perto de onde o jogador começa já aparecem
  let n=0;for(const g of VAGAS){if(n>=LIMITE.parados*2)break;if(Math.hypot(g.x-INI.x,g.z-INI.z)<150){g.v=estaciona(g);n++;}}
  // itens espalhados (sempre na calçada, pra dar pra pegar)
  const it=[['arma',-28,-13,{arma:'faca'}],['arma',38,-13,{arma:'pistola'}],['vida',66,-13],['colete',15,-36],['vida',-110,-36],['arma',66,-100,{arma:'escopeta'}],
    ['vida',42,60],['arma',120,93,{arma:'sub'}],['colete',-57,80],['arma',-150,-13,{arma:'carabina'}],['vida',-80,150],['grana',150,118,{val:150}],['vida',66,-160],['arma',42,140,{arma:'pistola'}],
    ['vida',294,178],['arma',-294,178,{arma:'carabina'}],['colete',-7,392],['arma',392,-81,{arma:'escopeta'}],['vida',-112,-297],['grana',-392,38,{val:200}],
    ['arma',-485,-81,{arma:'sub'}],['vida',485,38],['colete',193,297],['arma',-196,392,{arma:'fuzil'}],['grana',101,-392,{val:250}],['vida',-392,-392]];
  for(const [tipo,x,z,o] of it){const s=calcadaPerto(x,z);novoItem(tipo,s.x,s.z,Object.assign({fixo:true},o||{}));}
  for(const e of EXTRAS)if(e.monta)try{e.monta(G.save||{});}catch(err){console.error(err);}
}
async function inicia(){
  gfx();requestAnimationFrame(frame);
  const bar=$('barra').firstElementChild,msg=$('carr'),et=[['npcs.js','os cidadãos e a polícia',30],['carros.js','os carros e a moto',18],['armas.js','as armas',4]];
  let feito=0;const tot=et.reduce((a,e)=>a+e[2],0)+20,prog=t=>{bar.style.width=(feito/tot*100)+'%';msg.textContent=t;};
  const respira=()=>new Promise(r=>setTimeout(r,30));   // deixa a tela mostrar o texto antes da conta pesada
  const carregaScript=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error(src));document.head.appendChild(s);});
  try{
    prog('Desenhando Perdizes...');await respira();await MeshoptDecoder.ready;planejaBairros();calculaRuas();montaGrafo();feito+=5;
    prog('Levantando os prédios...');await respira();montaBairros();fotoSatelite();feito+=15;
    for(const [src,nome,w] of et){prog('Carregando '+nome+'...');await carregaScript(src);feito+=w;}
    prog('Espalhando gente e carros...');
    await new Promise(r=>document.readyState==='loading'?document.addEventListener('DOMContentLoaded',r,{once:true}):r());   // casa.js, celular.js e missoes.js já rodaram
    if(document.fonts&&document.fonts.ready)await Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,2500))]);
    montaMundo();feito=tot;prog('');
    $('jogar').disabled=false;G.st='titulo';$('barra').style.visibility='hidden';if(typeof netPronto==='function')netPronto();
  }catch(e){console.error(e);msg.textContent='Não consegui carregar ('+(e&&e.message||e)+'). Recarregue a página.';}
}
inicia();
