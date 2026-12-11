'use strict';
/* TRETA CITY: Perdizes inteira, feita na conta. O Centro é o modelo da cidade que o usuário mandou, redesenhado por cima
   (centro.js: os prédios dele no mesmo lugar e com a mesma altura). Em volta, as ruas continuam numa grade, com quarteirões de prédios,
   torres, casas com muro, galpões, praças, postos, estacionamentos, o pronto-socorro, a delegacia e as lojas de verdade.
   A colisão daqui é feita na conta (caixas por quarteirão), sem grade de células: o mundo fica grande sem gastar memória. */

/* ===== traçado ===== */
const YR=.16,YC=.41,CW=4,WM=700,HWY=620;   // altura da rua e da calçada (iguais às da City), largura da calçada, borda do mundo, via expressa
// linhas das ruas: [meio da rua, meia largura da pista]; as que passam pelo Centro são as ruas do modelo
const LX=[[-620,10],[-530,7],[-440,7],[-345,7],[-240.75,9.25],[-154.5,7],[-68.25,9.25],[54,8.5],[147.6,7],[241.25,8.75],[345,7],[440,7],[530,7],[620,10]];
const LZ=[[-620,10],[-530,7],[-440,7],[-345,7],[-247.25,9.25],[-136,7],[-24.5,8.5],[105.25,12.75],[247.25,9.25],[345,7],[440,7],[530,7],[620,10]];
const NX=LX.length,NZ=LZ.length;
const TLX=new Int8Array(2*WM+3),TLZ=new Int8Array(2*WM+3);
for(let v=-WM-1;v<=WM+1;v++){let i=-1;while(i+1<NX&&LX[i+1][0]<=v)i++;TLX[v+WM+1]=i;let k=-1;while(k+1<NZ&&LZ[k+1][0]<=v)k++;TLZ[v+WM+1]=k;}
function linha(T,L,N,v){let i=T[clamp(Math.floor(v),-WM-1,WM+1)+WM+1];while(i+1<N&&L[i+1][0]<=v)i++;while(i>=0&&L[i][0]>v)i--;return i;}
// algumas linhas não atravessam o Centro inteiro: aqui, os pedaços onde elas existem (entre os meios das ruas que cruzam)
const PEDACO_X={'-154.5':[[-1e9,-247.25],[247.25,1e9]],'-68.25':[[-1e9,-247.25],[-24.5,1e9]],'147.6':[[-1e9,-247.25],[247.25,1e9]]};
const PEDACO_Z={'-136':[[-1e9,-240.75],[241.25,1e9]],'105.25':[[-1e9,-240.75],[54,1e9]]};
const EXX=LX.map(([p])=>PEDACO_X[String(p)]||null),EXZ=LZ.map(([p])=>PEDACO_Z[String(p)]||null);
const temPedaco=(I,v)=>{if(!I)return true;for(const [a,b] of I)if(v>=a-.01&&v<=b+.01)return true;return false;};
const exX=(i,z)=>temPedaco(EXX[i],z),exZ=(k,x)=>temPedaco(EXZ[k],x);   // a linha i (ou k) existe nesse ponto?
const CX0=-250,CX1=250,CZ0=-256.5,CZ1=256.5;   // o Centro (onde ficava o modelo)
const dentroCity=(x,z)=>x>=CX0&&x<CX1&&z>=CZ0&&z<CZ1;

/* ===== o que tem em cada ponto fora da City: 0 pista, 1 calçada, 2 quarteirão, 3 gramado depois da via, 4 fora do mundo ===== */
let QI=0,QK=0;
const HE=HWY+10;   // beira de fora da via expressa
function tipoFora(x,z){
  if(x<-WM||x>WM||z<-WM||z>WM)return 4;
  const i=linha(TLX,LX,NX,x),k=linha(TLZ,LZ,NZ,z);QI=i;QK=k;
  const ax=Math.abs(x),az=Math.abs(z);if(ax>HE||az>HE)return Math.max(ax,az)<HE+CW?1:3;
  let dx=1e9,dz=1e9;   // distância até a beira da pista mais perto (só das ruas que existem aqui)
  for(let a=i;a>=0;a--)if(exX(a,z)){dx=x-LX[a][0]-LX[a][1];break;}
  for(let a=i+1;a<NX;a++)if(exX(a,z)){const d=LX[a][0]-LX[a][1]-x;if(d<dx)dx=d;break;}
  for(let a=k;a>=0;a--)if(exZ(a,x)){dz=z-LZ[a][0]-LZ[a][1];break;}
  for(let a=k+1;a<NZ;a++)if(exZ(a,x)){const d=LZ[a][0]-LZ[a][1]-z;if(d<dz)dz=d;break;}
  if(dx<0||dz<0)return 0;
  if(dx<CW||dz<CW)return 1;
  return i<0||k<0||i>=NX-1||k>=NZ-1?3:2;
}
// cada célula (entre os meios das ruas) guarda as caixas que bloqueiam [x0,z0,x1,z1,topo] e as salas (lojas por dentro) [x0,z0,x1,z1,teto,topo]
const BQ=[];for(let j=0;j<(NX+1)*(NZ+1);j++)BQ.push({b:[],s:[]});
const celQ=(i,k)=>(k+1)*(NX+1)+(i+1);
const qPonto=(x,z)=>BQ[celQ(linha(TLX,LX,NX,x),linha(TLZ,LZ,NZ,z))];
// a caixa entra em todas as células que ela pega (no Centro um prédio pode passar por cima de uma linha que não é rua ali)
function celsCaixa(x0,z0,x1,z1){const i0=linha(TLX,LX,NX,x0),i1=linha(TLX,LX,NX,x1),k0=linha(TLZ,LZ,NZ,z0),k1=linha(TLZ,LZ,NZ,z1),r=[];
  for(let k=k0;k<=k1;k++)for(let i=i0;i<=i1;i++)r.push(BQ[celQ(i,k)]);return r;}
function bloqueia(x0,z0,x1,z1,topo){const a=Math.min(x0,x1),b=Math.min(z0,z1),c=Math.max(x0,x1),d=Math.max(z0,z1);for(const q of celsCaixa(a,b,c,d))q.b.push(a,b,c,d,topo);}
function salaFora(x0,z0,x1,z1,teto,topo){const a=Math.min(x0,x1),b=Math.min(z0,z1),c=Math.max(x0,x1),d=Math.max(z0,z1);for(const q of celsCaixa(a,b,c,d))q.s.push(a,b,c,d,teto,topo);}
function altFora(x,z){
  const t=tipoFora(x,z);if(t===4)return 99;if(t===0)return YR;
  const b=BQ[celQ(QI,QK)].b;let h=YC;for(let j=0;j<b.length;j+=5)if(b[j+4]>h&&x>=b[j]&&x<=b[j+2]&&z>=b[j+1]&&z<=b[j+3])h=b[j+4];
  return h;
}
const pisoFora=(x,z)=>tipoFora(x,z)===0?YR:YC;
function bateFora(x,y,z,m){   // câmera (m=.3) e tiro (m=0)
  const t=tipoFora(x,z);if(t===4)return true;if(y<(t===0?YR:YC)+m)return true;if(t===0)return false;
  const q=BQ[celQ(QI,QK)],b=q.b,s=q.s;
  for(let j=0;j<b.length;j+=5)if(y<b[j+4]+m&&x>=b[j]&&x<=b[j+2]&&z>=b[j+1]&&z<=b[j+3])return true;
  for(let j=0;j<s.length;j+=6)if(y>s[j+4]-m&&y<s[j+5]+m&&x>=s[j]&&x<=s[j+2]&&z>=s[j+1]&&z<=s[j+3])return true;
  return false;
}
const bloqFora=(x,z)=>altFora(x,z)>YC+.05;

/* ===== nomes dos lugares: a cidade toda é Perdizes; isto é a região, que aparece embaixo do nome ===== */
function bairroDe(x,z){
  if(dentroCity(x,z))return 'CENTRO';   // o modelo da cidade que veio do usuário
  const ax=Math.abs(x),az=Math.abs(z);
  if(ax>HWY-12&&ax<HWY+12||az>HWY-12&&az<HWY+12)return 'VIA EXPRESSA';
  if(ax>HWY||az>HWY)return 'SERRA';
  return az-256.5>ax-250?(z<0?'BELA VISTA':'VILA NOVA'):(x<0?'PORTO':'JARDINS');
}

/* ===== planta dos bairros (tudo sorteado com semente fixa: a cidade é sempre a mesma) ===== */
let sb=4242;const rb=()=>(sb=(sb*16807)%2147483647)/2147483647,rr=(a,b)=>a+rb()*(b-a),pk=a=>a[Math.floor(rb()*a.length)];
const QUART=[],LOJA_LUGAR={},CALCF=[],VAGAS_FORA=[],ARVS=[],POSTES=[];
// lojas nos quarteirões em volta da City (de frente pra ela) e mais umas longe: ponto dentro do lote, lado do lote, posição no lado, frente, fundo, andares em cima
const RESERVA=[
  {id:'armas',p:[294,-81],lado:'O',t:.5,W:13,D:14,and:2},
  {id:'merc',p:[294,38],lado:'O',t:.28,W:14,D:16,and:3},
  {id:'farm',p:[294,38],lado:'O',t:.74,W:10,D:12,and:3},
  {id:'pad',p:[-7,-297],lado:'S',t:.32,W:10,D:12,and:4},
  {id:'lot',p:[101,-297],lado:'S',t:.5,W:9,D:11,and:4},
  {id:'lanch',p:[-294,38],lado:'L',t:.5,W:11,D:12,and:2},
  {id:'ofic',p:[-294,-81],lado:'L',t:.5,W:16,D:16,and:0},
  {id:'armas2',p:[-392,-392],lado:'L',t:.5,W:13,D:14,and:1},
  {id:'merc2',p:[101,392],lado:'N',t:.5,W:14,D:16,and:1},
  {id:'ofic2',p:[392,297],lado:'N',t:.4,W:16,D:16,and:0},
  {id:'lanch2',p:[-196,392],lado:'N',t:.5,W:11,D:12,and:1},
  {id:'farm2',p:[294,-297],lado:'O',t:.5,W:10,D:12,and:5},
  {id:'casa',p:[-112,392],lado:'S',t:.5,W:20,D:17,and:0},   // a casa do B3NNY (Vila Nova), de frente pra rua de baixo
];
const ESPECIAL=[[193,-297,'hospital'],[-7,297,'delegacia'],[-112,-297,'praca'],[-7,392,'parque'],[-294,178,'parque'],[392,-81,'parque'],
  [-392,38,'posto'],[294,178,'posto'],[-485,-81,'estac'],[485,38,'estac'],[193,297,'estac'],[-485,485,'parque'],[485,-485,'praca']];
const PAL={
  jan:['#e3d8c6','#cdb99c','#b9c6cb','#e6ddcf','#aab4ba','#c9ab8e','#d9c9aa','#a3aca6','#d3c6b8','#b8a28b','#e8c9a0','#c3cfd6'],
  vid:['#8fb4cc','#86aabb','#9fbaa9','#aaaab8','#b8a488','#7896ad','#a6c1d1'],
  casa:['#f2d8a7','#eab9a0','#d2e2c4','#bcd4e6','#f1e7d3','#e9c9d9','#f6c77c','#dbe4a8','#fafafa','#e8aa80','#cfe3e0'],
  galp:['#9eabb3','#bab3a4','#8399ab','#ad705a','#cbc5b7','#75856f','#b9b9b9'],
};
const hex=s=>[parseInt(s.slice(1,3),16)/255,parseInt(s.slice(3,5),16)/255,parseInt(s.slice(5,7),16)/255];
function loteDe(i,k){return {x0:LX[i][0]+LX[i][1]+CW,x1:LX[i+1][0]-LX[i+1][1]-CW,z0:LZ[k][0]+LZ[k][1]+CW,z1:LZ[k+1][0]-LZ[k+1][1]-CW};}
const naCity=(i,k)=>LX[i][0]>=-241&&LX[i+1][0]<=242&&LZ[k][0]>=-248&&LZ[k+1][0]<=248;
function direcao(cx,cz){const ox=Math.abs(cx)-250,oz=Math.abs(cz)-256.5;return oz>ox?(cz<0?'N':'S'):(cx<0?'O':'L');}
function poePredio(q,b){q.predios.push(b);if(!b.semColisao)bloqueia(b.x0,b.z0,b.x1,b.z1,YC+b.h);}
// retângulo encostado num lado do lote: de a até b ao longo do lado, com fundo d (e recuo r da calçada)
function retLado(L,lado,a,b,d,r=0){
  if(lado==='N')return {x0:a,x1:b,z0:L.z0+r,z1:L.z0+r+d};
  if(lado==='S')return {x0:a,x1:b,z0:L.z1-r-d,z1:L.z1-r};
  if(lado==='O')return {x0:L.x0+r,x1:L.x0+r+d,z0:a,z1:b};
  return {x0:L.x1-r-d,x1:L.x1-r,z0:a,z1:b};
}
const ROT={N:PI,S:0,O:-PI/2,L:PI/2};   // a loja olha pra fora do lote (pra rua)
// prédios em fila num lado do lote, deixando o lugar das lojas reservadas
function fileira(q,lado,a0,a1,o){
  const L=q.lot,res=q.res.filter(r=>r.lado===lado).map(r=>{const c=clamp(a0+r.t*(a1-a0),a0+r.W/2+1,a1-r.W/2-1);return [c-r.W/2,c+r.W/2,r];}).sort((u,v)=>u[0]-v[0]);
  let a=a0;const livres=[];
  for(const [s0,s1,r] of res){livres.push([a,s0-.5]);a=s1+.5;
    const c=(s0+s1)/2,rt=retLado(L,lado,s0,s1,r.D);
    LOJA_LUGAR[r.id]={x:(rt.x0+rt.x1)/2,z:(rt.z0+rt.z1)/2,r:ROT[lado],W:r.W,D:r.D,and:r.and,cor:hex(pk(PAL.jan)),q,lado,c};}
  livres.push([a,a1]);
  for(const [b0,b1] of livres){let x=b0;
    while(x<b1-4.5){
      let w=rr(o.w0,o.w1);if(x+w>b1-(o.w0*.6))w=b1-x;if(w<4.5)break;
      if(o.beco&&rb()<o.beco&&b1-x>18){x+=rr(4.5,6.5);q.becos=(q.becos||0)+1;continue;}   // beco: entrada pro miolo do quarteirão
      const d=Math.min(o.prof,rr(o.d0,o.d1)),r=retLado(L,lado,x,x+w,d,o.recuo||0);
      const b=Object.assign(r,{h:o.h(),tipo:o.tipo,cor:hex(pk(PAL[o.pal||o.tipo])),terreo:o.terreo?rb()<o.terreo:false,telhado:o.telhado||'plano',lado});
      poePredio(q,b);
      if(o.muro){const m=retLado(L,lado,x+.3,x+w-.3,.25,0),gap=lado==='N'||lado==='S'?[(r.x0+r.x1)/2-1.6,(r.x0+r.x1)/2+1.6]:[(r.z0+r.z1)/2-1.6,(r.z0+r.z1)/2+1.6];
        // muro na frente com o portão aberto no meio
        if(lado==='N'||lado==='S'){q.muros.push({x0:m.x0,x1:gap[0],z0:m.z0,z1:m.z1,cor:b.cor},{x0:gap[1],x1:m.x1,z0:m.z0,z1:m.z1,cor:b.cor});}
        else{q.muros.push({x0:m.x0,x1:m.x1,z0:m.z0,z1:gap[0],cor:b.cor},{x0:m.x0,x1:m.x1,z0:gap[1],z1:m.z1,cor:b.cor});}}
      x+=w+(o.gap?rr(o.gap[0],o.gap[1]):0);
    }}
}
function perimetro(q,o){
  const L=q.lot,d=o.prof;
  fileira(q,'N',L.x0,L.x1,o);fileira(q,'S',L.x0,L.x1,o);
  fileira(q,'O',L.z0+d+(o.gap?1:0),L.z1-d-(o.gap?1:0),o);fileira(q,'L',L.z0+d+(o.gap?1:0),L.z1-d-(o.gap?1:0),o);
  q.miolo={x0:L.x0+d,x1:L.x1-d,z0:L.z0+d,z1:L.z1-d};
}
function torres(q){
  const L=q.lot,W=L.x1-L.x0,D=L.z1-L.z0,nx=W>74?2:1,nz=D>74?2:1;
  for(let a=0;a<nx;a++)for(let c=0;c<nz;c++){
    const px0=L.x0+W*a/nx,px1=L.x0+W*(a+1)/nx,pz0=L.z0+D*c/nz,pz1=L.z0+D*(c+1)/nz;
    if(rb()<.18){q.arvLote.push(...Array.from({length:4},()=>[rr(px0+4,px1-4),rr(pz0+4,pz1-4)]));continue;}   // pracinha no lugar da torre
    const ins=rr(3,7),w=Math.max(16,px1-px0-2*ins),d=Math.max(16,pz1-pz0-2*ins),cx=(px0+px1)/2+rr(-2,2),cz=(pz0+pz1)/2+rr(-2,2);
    const h=rr(32,q.anel===1?118:80),vid=rb()<.6,cor=hex(pk(vid?PAL.vid:PAL.jan));
    if(rb()<.4){   // embasamento de 2 andares com lojinhas e a torre em cima
      poePredio(q,{x0:px0+1.5,x1:px1-1.5,z0:pz0+1.5,z1:pz1-1.5,h:9,tipo:'jan',cor:hex(pk(PAL.jan)),terreo:true,telhado:'plano'});
      const t={x0:cx-w/2*.8,x1:cx+w/2*.8,z0:cz-d/2*.8,z1:cz+d/2*.8,y0:9,h,tipo:vid?'vid':'jan',cor,telhado:'plano'};q.predios.push(t);bloqueiaPrimeiro(t.x0,t.z0,t.x1,t.z1,YC+h);
    }else{
      const hm=Math.round(h/3.2)*3.2;
      if(hm>70&&rb()<.6){const t={x0:cx-w*.32,x1:cx+w*.32,z0:cz-d*.32,z1:cz+d*.32,y0:hm,h:hm+rr(8,22),tipo:vid?'vid':'jan',cor,telhado:'plano'};q.predios.push(t);bloqueiaPrimeiro(t.x0,t.z0,t.x1,t.z1,YC+t.h);}
      poePredio(q,{x0:cx-w/2,x1:cx+w/2,z0:cz-d/2,z1:cz+d/2,h:hm,tipo:vid?'vid':'jan',cor,terreo:!vid&&rb()<.5,telhado:'plano'});
    }}
  q.chao='concreto';
}
function bloqueiaPrimeiro(x0,z0,x1,z1,topo){for(const q of celsCaixa(x0,z0,x1,z1))q.b.unshift(x0,z0,x1,z1,topo);}   // caixa mais alta por dentro de outra: vem antes
function galpoes(q){
  const L=q.lot,W=L.x1-L.x0,D=L.z1-L.z0,ao=W>=D,n=(ao?W:D)>70?2:1;
  for(let a=0;a<n;a++){
    const s0=(ao?L.x0:L.z0)+(ao?W:D)*a/n,s1=(ao?L.x0:L.z0)+(ao?W:D)*(a+1)/n,ins=rr(5,9),ins2=rr(6,12);
    const r=ao?{x0:s0+ins,x1:s1-ins,z0:L.z0+ins2,z1:L.z1-ins2*.6}:{x0:L.x0+ins2,x1:L.x1-ins2*.6,z0:s0+ins,z1:s1-ins};
    poePredio(q,Object.assign(r,{h:rr(8,13),tipo:'galp',cor:hex(pk(PAL.galp)),telhado:'galpao'}));
  }
  // contêineres no pátio
  const cc=['#b8342a','#2a5fa0','#2f8040','#d8822a','#8a8a86','#6a3fa0'];
  for(let t=0,n=0;t<40&&n<6;t++){const along=rb()<.5,w=along?6.1:2.5,d=along?2.5:6.1,x=rr(L.x0+1,L.x1-w-1),z=rr(L.z0+1,L.z1-d-1);
    if(q.predios.some(b=>x<b.x1+1&&x+w>b.x0-1&&z<b.z1+1&&z+d>b.z0-1)||q.conts.some(b=>x<b.x1+.5&&x+w>b.x0-.5&&z<b.z1+.5&&z+d>b.z0-.5))continue;
    const h=rb()<.35?5.2:2.6,c={x0:x,x1:x+w,z0:z,z1:z+d,h,cor:hex(pk(cc))};q.conts.push(c);bloqueia(c.x0,c.z0,c.x1,c.z1,YC+h);n++;}
  q.chao=rb()<.5?'concreto':'terra';
}
function parque(q,tipo){
  const L=q.lot,cx=(L.x0+L.x1)/2,cz=(L.z0+L.z1)/2;q.chao='grama';
  q.caminhos.push({x0:cx-2,x1:cx+2,z0:L.z0,z1:L.z1},{x0:L.x0,x1:L.x1,z0:cz-2,z1:cz+2});
  if(tipo==='praca'){q.chao='concreto';q.fonte={x:cx,z:cz,r:5};bloqueia(cx-5,cz-5,cx+5,cz+5,YC+.9);}
  else if(L.x1-L.x0>60&&L.z1-L.z0>40){   // campinho de futebol
    const fw=Math.min(44,L.x1-L.x0-16),fd=Math.min(28,L.z1-L.z0-16),fx=L.x0+8+fw/2,fz=cz;q.campo={x0:fx-fw/2,x1:fx+fw/2,z0:fz-fd/2,z1:fz+fd/2};
    q.caminhos.length=0;q.caminhos.push({x0:L.x1-18,x1:L.x1-14,z0:L.z0,z1:L.z1});
    for(const s of [-1,1])for(const t of [-1,1]){const gx=fx+s*fw/2,gz=fz+t*3.6;bloqueia(gx-.12,gz-.12,gx+.12,gz+.12,YC+2.4);}
  }
  const n=Math.round((L.x1-L.x0)*(L.z1-L.z0)/170);
  for(let t=0,k=0;t<n*4&&k<n;t++){const x=rr(L.x0+2,L.x1-2),z=rr(L.z0+2,L.z1-2);
    if(q.caminhos.some(c=>x>c.x0-1.5&&x<c.x1+1.5&&z>c.z0-1.5&&z<c.z1+1.5)||q.campo&&x>q.campo.x0-3&&x<q.campo.x1+3&&z>q.campo.z0-3&&z<q.campo.z1+3||q.fonte&&Math.hypot(x-q.fonte.x,z-q.fonte.z)<9)continue;
    q.arvLote.push([x,z]);k++;}
}
function posto(q,id){
  const L=q.lot,W=L.x1-L.x0,D=L.z1-L.z0;q.chao='concreto';
  // de frente pra rua mais perto da City
  const lado=Math.abs(q.cx)-250>Math.abs(q.cz)-256.5?(q.cx<0?'L':'O'):(q.cz<0?'S':'N');
  const al=lado==='N'||lado==='S',c=al?(L.x0+L.x1)/2:(L.z0+L.z1)/2;
  // cobertura das bombas perto da rua, a lojinha de conveniência atrás
  const cob=retLado(L,lado,c-12,c+12,15,3);q.cobertura=cob;
  for(const [u,v] of [[.15,.2],[.85,.2],[.15,.8],[.85,.8]]){const x=lerp(cob.x0,cob.x1,u),z=lerp(cob.z0,cob.z1,v);bloqueia(x-.35,z-.35,x+.35,z+.35,YC+5.6);q.pilares.push([x,z]);}
  for(const u of [.35,.65]){const x=al?lerp(cob.x0,cob.x1,u):(cob.x0+cob.x1)/2,z=al?(cob.z0+cob.z1)/2:lerp(cob.z0,cob.z1,u),hx=al?.7:2.6,hz=al?2.6:.7;
    bloqueia(x-hx,z-hz,x+hx,z+hz,YC+1.5);q.bombas.push({x0:x-hx,x1:x+hx,z0:z-hz,z1:z+hz});}
  const lj=retLado(L,lado,c-6,c+6,12,25);
  LOJA_LUGAR[id]={x:(lj.x0+lj.x1)/2,z:(lj.z0+lj.z1)/2,r:ROT[lado],W:12,D:12,and:0,cor:hex('#f2efe6'),q,lado,c};
  q.totem=retLado(L,lado,c+15,c+16.2,.5,.6);bloqueia(q.totem.x0,q.totem.z0,q.totem.x1,q.totem.z1,YC+7);
}
function estacionamento(q){
  const L=q.lot;q.chao='asfalto';const al=(L.x1-L.x0)>=(L.z1-L.z0);
  // fileiras de vagas de 5 m com corredor de 7 m
  for(let s=(al?L.z0:L.x0)+3;s+5<=(al?L.z1:L.x1)-3;s+=12){
    for(let t=(al?L.x0:L.z0)+4;t+2.5<=(al?L.x1:L.z1)-4;t+=2.6){
      const x=al?t+1.25:s+2.5,z=al?s+2.5:t+1.25;q.vagas.push({x,z,h:al?0:PI/2});}
    q.faixas.push(al?{x0:L.x0+4,x1:L.x1-4,z0:s,z1:s+5,al}:{x0:s,x1:s+5,z0:L.z0+4,z1:L.z1-4,al});}
  for(const v of q.vagas)if(rb()<.22)VAGAS_FORA.push({x:v.x,z:v.z,h:v.h+(rb()<.5?PI:0),y:YC});
  q.postesLote=[[(L.x0+L.x1)/2,(L.z0+L.z1)/2]];
}
function hospital(q){
  const L=q.lot,c=(L.x0+L.x1)/2,W=Math.min(46,L.x1-L.x0-8),r=retLado(L,'S',c-W/2,c+W/2,26,8);
  poePredio(q,Object.assign(r,{h:19.2,tipo:'jan',cor:hex('#f2f2ee'),terreo:false,telhado:'plano',lado:'S'}));
  q.chao='concreto';q.esp={tipo:'hospital',x:c,z:r.z1,fx:0,fz:1,W};
  for(const s of [-1,1])bloqueia(c+s*8.5-.2,r.z1+6.5,c+s*8.5+.2,r.z1+6.9,YC+4.4);
  LOJA_LUGAR.hosp={x:c,z:r.z1+3.5,r:0,esp:true};
  for(let x=L.x0+5;x<L.x1-5;x+=3)if(Math.abs(x-c)>W/2+3)VAGAS_FORA.push({x,z:L.z0+6,h:PI,y:YC});
}
function delegacia(q){
  const L=q.lot,c=(L.x0+L.x1)/2,W=Math.min(36,L.x1-L.x0-10),r=retLado(L,'N',c-W/2,c+W/2,22,10);
  poePredio(q,Object.assign(r,{h:12.8,tipo:'jan',cor:hex('#c9d2dc'),terreo:false,telhado:'plano',lado:'N'}));
  q.chao='concreto';q.esp={tipo:'delegacia',x:c,z:r.z0,fx:0,fz:-1,W};
  for(const s of [-1,0,1])bloqueia(c+s*3-.08,r.z0-8,c+s*3+.08,r.z0-7.88,YC+9);
  LOJA_LUGAR.deleg={x:c,z:r.z0-3.5,r:PI,esp:true};
  for(let x=L.x0+6;x<L.x1-6;x+=3.2)VAGAS_FORA.push({x,z:L.z1-5,h:0,y:YC,pol:true});
}
function planejaBairros(){
  QUART.length=0;
  for(let k=0;k<NZ-1;k++)for(let i=0;i<NX-1;i++){
    if(naCity(i,k))continue;
    const lot=loteDe(i,k),cx=(lot.x0+lot.x1)/2,cz=(lot.z0+lot.z1)/2,dir=direcao(cx,cz),d=Math.max(Math.abs(cx)-250,Math.abs(cz)-256.5),anel=d<110?1:d<300?2:3;
    const q={i,k,lot,cx,cz,dir,anel,predios:[],muros:[],conts:[],arvLote:[],caminhos:[],vagas:[],faixas:[],pilares:[],bombas:[],res:[],chao:'concreto',postesLote:[]};
    q.res=RESERVA.filter(r=>r.p[0]>lot.x0&&r.p[0]<lot.x1&&r.p[1]>lot.z0&&r.p[1]<lot.z1);
    const es=ESPECIAL.find(e=>e[0]>lot.x0&&e[0]<lot.x1&&e[1]>lot.z0&&e[1]<lot.z1);
    let tipo=es?es[2]:null;
    if(!tipo){
      if(q.res.length)tipo=q.res.some(r=>r.id==='casa')?'casas':dir==='S'?'predios_baixos':'predios';
      else if(dir==='N')tipo=anel===1?pk(['torres','torres','predios']):anel===2?pk(['torres','predios','predios']):pk(['predios','casas','galpoes']);
      else if(dir==='L')tipo=anel<3?pk(['predios','predios','torres']):pk(['predios','galpoes','casas']);
      else if(dir==='S')tipo=anel===1?pk(['casas','predios_baixos']):pk(['casas','casas','casas','predios_baixos']);
      else tipo=anel===1?pk(['predios','galpoes']):pk(['galpoes','galpoes','casas','predios_baixos']);
    }
    q.tipo=tipo;
    const alto=()=>Math.round(rr(4,q.anel===1?12:8))*3.2+1.3,baixo=()=>Math.round(rr(2,5))*3.2+1.3;
    if(tipo==='predios')perimetro(q,{w0:12,w1:24,d0:15,d1:19,prof:19,h:alto,tipo:'jan',terreo:dir==='L'||dir==='N'?.85:.4,beco:.12,gap:[0,0]});
    else if(tipo==='predios_baixos')perimetro(q,{w0:11,w1:18,d0:13,d1:17,prof:17,h:baixo,tipo:'jan',terreo:.5,beco:.15,gap:[0,1.5]});
    else if(tipo==='casas'){perimetro(q,{w0:9,w1:13,d0:10,d1:13,prof:17,recuo:3.5,h:()=>rb()<.55?5.6:8.4,tipo:'casa',telhado:'duas',gap:[1.4,3],muro:true});q.chao='grama';}
    else if(tipo==='torres')torres(q);
    else if(tipo==='galpoes')galpoes(q);
    else if(tipo==='parque'||tipo==='praca')parque(q,tipo);
    else if(tipo==='posto')posto(q,'posto'+(q.cx<0?1:2));
    else if(tipo==='estac')estacionamento(q);
    else if(tipo==='hospital')hospital(q);
    else if(tipo==='delegacia')delegacia(q);
    if(q.miolo&&tipo!=='casas'){q.chao=rb()<.55?'asfalto':'concreto';if(q.chao==='asfalto'&&q.becos){const m=q.miolo;
      for(let x=m.x0+4;x<m.x1-4;x+=2.6)if(rb()<.08)VAGAS_FORA.push({x:x+1.3,z:m.z0+3,h:PI*(rb()<.5?0:1),y:YC});}}
    if(q.miolo&&tipo==='casas')for(let t=0;t<6;t++)q.arvLote.push([rr(q.miolo.x0+2,q.miolo.x1-2),rr(q.miolo.z0+2,q.miolo.z1-2)]);
    for(const m of q.muros)bloqueia(m.x0,m.z0,m.x1,m.z1,YC+1.8);
    QUART.push(q);
  }
  // o Centro: os prédios do modelo da cidade do usuário, redesenhados (centro.js), nos 6 lotes entre as ruas dele
  const LC={NO:[-227.5,41.5,-234,-37],NE:[66.5,228.5,-234,-37],SO:[-227.5,-81.5,-12,234],SM:[-55,41.5,-12,234],SE:[66.5,228.5,-12,88.5],SE2:[66.5,228.5,122,234]};
  for(const id in LC){const [x0,x1,z0,z1]=LC[id],D=(window.CENTRO||{})[id]||[];
    const q={i:-1,k:-1,lot:{x0,x1,z0,z1},cx:(x0+x1)/2,cz:(z0+z1)/2,dir:'C',anel:0,tipo:'centro',predios:[],muros:[],conts:[],arvLote:[],caminhos:[],vagas:[],faixas:[],pilares:[],bombas:[],res:[],chao:'concreto',postesLote:[]};
    for(let j=0;j+7<D.length;j+=8){const bx0=D[j],bz0=D[j+1],bx1=D[j+2],bz1=D[j+3],h=Math.max(3.2,D[j+4]),r=D[j+5],e=D[j+6],c=D[j+7];
      const teto=[(c>>16&255)/255,(c>>8&255)/255,(c&255)/255],vid=h>34&&rb()<.55,base=hex(pk(vid?PAL.vid:PAL.jan));
      const cor=base.map((v,n)=>v*.72+Math.min(1,teto[n]*1.2+.15)*.28);   // um pouco da cor do modelo na parede
      const naRua=bx0-x0<1.5||x1-bx1<1.5||bz0-z0<1.5||z1-bz1<1.5;
      const b={x0:bx0,z0:bz0,x1:bx1,z1:bz1,h,tipo:vid?'vid':'jan',cor,teto,terreo:naRua&&h>=7.5&&rb()<.65,telhado:'plano'};
      if(r>0)b.duas={h:Math.min(r,Math.min(bx1-bx0,bz1-bz0)*.45),ax:e===1};
      poePredio(q,b);if(b.duas)bloqueia(bx0,bz0,bx1,bz1,YC+h+b.duas.h*.6);}
    // árvores nas praças do Centro (onde sobra espaço entre os prédios)
    for(let t=0,n=0;t<500&&n<14;t++){const x=rr(x0+3,x1-3),z=rr(z0+3,z1-3);
      if(q.predios.some(b=>x>b.x0-4&&x<b.x1+4&&z>b.z0-4&&z<b.z1+4)||q.arvLote.some(([ax,az])=>Math.hypot(ax-x,az-z)<10))continue;q.arvLote.push([x,z]);n++;}
    QUART.push(q);}
  // calçada: postes, árvores e os pontos onde a gente anda
  const arvRua=q=>q.dir==='S'||q.tipo==='casas'||q.tipo==='parque'||q.tipo==='praca'||q.lot.z0<105.25+12.75+5&&q.lot.z0>105.25;   // avenida arborizada
  for(const q of QUART){const L=q.lot,lados=[['N',L.x0,L.x1,L.z0-CW+.7,1],['S',L.x0,L.x1,L.z1+CW-.7,-1],['O',L.z0,L.z1,L.x0-CW+.7,1],['L',L.z0,L.z1,L.x1+CW-.7,-1]];
    for(const [lado,a0,a1,p,s] of lados){const hz=lado==='N'||lado==='S',ponto=(a,o)=>hz?[a,p+s*o]:[p+s*o,a];
      for(let a=a0+6;a<a1-4;a+=30){const [x,z]=ponto(a,0);POSTES.push([x,z,hz?(s>0?PI:0):(s>0?-PI/2:PI/2)]);bloqueia(x-.15,z-.15,x+.15,z+.15,YC+7);}
      if(arvRua(q))for(let a=a0+20;a<a1-6;a+=15){const [x,z]=ponto(a,.5);ARVS.push([x,z,rr(2.2,3.2)]);bloqueia(x-.25,z-.25,x+.25,z+.25,YC+3);}
      for(let a=a0-CW+1;a<a1+CW-1;a+=2.5){const [x,z]=ponto(a,1.6);CALCF.push(x,z);}}
    for(const [x,z] of q.arvLote){ARVS.push([x,z,rr(2.4,4)]);bloqueia(x-.3,z-.3,x+.3,z+.3,YC+3);}
    for(const [x,z] of q.postesLote){POSTES.push([x,z,0]);bloqueia(x-.15,z-.15,x+.15,z+.15,YC+7);}
  }
  // depois da via expressa: gramado com árvores até a serra
  for(let t=0;t<900;t++){const s=rb()*4|0,a=rr(-WM+5,WM-5),o=rr(HWY+10+CW+3,WM-3),x=s<2?a:(s===2?-o:o),z=s<2?(s?o:-o):a;
    ARVS.push([x,z,rr(2.5,4.5)]);bloqueia(x-.3,z-.3,x+.3,z+.3,YC+3);}
  ruasFora();
}

/* ===== ruas: trechos (pra desenhar), cruzamentos e o grafo do trânsito. Toda linha vai de uma via expressa à outra,
   menos as que não passam pelo Centro inteiro (PEDACO_X/Z): essas param no cruzamento ===== */
const TRECHOS=[],CRUZ=[];
function ruasFora(){
  TRECHOS.length=0;CRUZ.length=0;
  const faz=(L,O,vert)=>{   // L: linhas deste eixo, O: linhas do outro
    const exL=vert?exX:exZ,exO=vert?exZ:exX;
    L.forEach(([p,hw],li)=>{
      const nos=[];O.forEach(([q,hq],oi)=>{if(exO(oi,p)&&exL(li,q))nos.push({p:q,hw:hq});});
      let P=[],parte=0;
      const fecha=()=>{if(P.length>1){const k='rua'+(vert?'x':'z')+li+'_'+parte++;RUAS[k]=P;MEIA[k]=hw-.8;}P=[];};
      for(let n=0;n<nos.length;n++){const A=nos[n];
        if(vert)CRUZ.push({x:p,z:A.p,hx:hw,hz:A.hw});
        if(n===nos.length-1)break;
        const B=nos[n+1];
        if(!exL(li,(A.p+B.p)/2)){fecha();continue;}   // a rua não passa aqui (miolo do Centro)
        TRECHOS.push({vert,p,hw,a:A.p+A.hw,b:B.p-B.hw,fa:true,fb:true});
        if(!P.length)P.push(vert?[p,A.p]:[A.p,p]);
        const s=Math.max(1,Math.round((B.p-A.p)/25));for(let t=1;t<=s;t++){const v=A.p+(B.p-A.p)*t/s;P.push(vert?[p,v]:[v,p]);}
      }
      fecha();
    });
  };
  faz(LX,LZ,true);faz(LZ,LX,false);
}

/* ===== texturas desenhadas na hora ===== */
const TX={};
function texturas(){
  const q=CFG.leve?.5:1,an=CFG.leve?2:Math.min(8,R.capabilities.getMaxAnisotropy());
  const T=(nome,w,h,f,aniso)=>{const t=canvasTex(Math.round(w*q),Math.round(h*q),(x,W,H)=>{x.save();x.scale(q,q);f(x,w,h);x.restore();});if(aniso)t.anisotropy=an;TX[nome]=t;};
  let s=99;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  const ruido=(x,w,h,n,cores,t0=1,t1=3)=>{for(let i=0;i<n;i++){x.fillStyle=cores[i%cores.length];const t=t0+r()*(t1-t0);x.fillRect(r()*w,r()*h,t,t);}};
  // janelas (4 vãos x 4 andares): parede branca (o prédio dá a cor), vidro escuro
  T('jan',512,512,(x,w,h)=>{x.fillStyle='#f6f3ec';x.fillRect(0,0,w,h);ruido(x,w,h,2500,['rgba(0,0,0,.05)','rgba(255,255,255,.4)']);
    for(let a=0;a<4;a++)for(let b=0;b<4;b++){const X=a*128,Y=b*128;x.fillStyle='rgba(0,0,0,.09)';x.fillRect(X,Y+118,128,10);
      x.fillStyle='#d9d5cc';x.fillRect(X+18,Y+22,92,82);const g=x.createLinearGradient(0,Y+26,0,Y+100);g.addColorStop(0,'#6f879a');g.addColorStop(1,'#26323e');x.fillStyle=g;x.fillRect(X+22,Y+26,84,74);
      const v=r();if(v<.25){x.fillStyle='rgba(225,205,160,.85)';x.fillRect(X+22,Y+26,84,30+r()*30);}else if(v<.4){x.fillStyle='rgba(200,200,190,.7)';for(let l=0;l<9;l++)x.fillRect(X+22,Y+28+l*8,84,4);}
      x.fillStyle='#e4e0d8';x.fillRect(X+64,Y+26,3,74);x.fillStyle='#c9c4ba';x.fillRect(X+14,Y+102,100,6);if(r()<.2){x.fillStyle='#b9bcbd';x.fillRect(X+80,Y+106,26,14);}}},true);
  T('vid',512,512,(x,w,h)=>{for(let a=0;a<8;a++)for(let b=0;b<4;b++){const X=a*64,Y=b*128,g=x.createLinearGradient(0,Y,0,Y+128),k=.85+r()*.3;
      g.addColorStop(0,`rgb(${180*k|0},${206*k|0},${222*k|0})`);g.addColorStop(.55,`rgb(${92*k|0},${122*k|0},${146*k|0})`);g.addColorStop(1,`rgb(${58*k|0},${78*k|0},${96*k|0})`);x.fillStyle=g;x.fillRect(X,Y,64,128);}
    x.fillStyle='#2e3a46';for(let b=0;b<4;b++)x.fillRect(0,b*128+112,w,16);x.fillStyle='#d6dde2';for(let a=0;a<=8;a++)x.fillRect(a*64-2,0,4,h);},true);
  // térreo com lojinhas (4 vãos de 4 m x 4,5 m)
  T('terreo',512,128,(x,w,h)=>{x.fillStyle='#f3efe6';x.fillRect(0,0,w,h);const cs=['#d8302a','#f2c230','#2f8f3a','#1f7ac2','#e0592a','#7a3fa0','#1c9b8f','#c2185b'];
    for(let a=0;a<4;a++){const X=a*128;x.fillStyle=cs[(r()*cs.length)|0];x.fillRect(X+6,4,116,22);x.fillStyle='rgba(255,255,255,.85)';for(let l=0;l<5;l++)x.fillRect(X+20+l*18,11,10,8);
      const g=x.createLinearGradient(0,32,0,124);g.addColorStop(0,'#5d7383');g.addColorStop(1,'#1d262e');x.fillStyle=g;x.fillRect(X+10,32,108,92);
      x.fillStyle='rgba(240,220,170,.35)';x.fillRect(X+14,70,100,20);x.fillStyle='#bdb8ae';x.fillRect(X+10,30,108,4);
      if(a%2===0){x.fillStyle='#2b2f33';x.fillRect(X+44,54,40,70);x.fillStyle='#8a8f93';x.fillRect(X+62,58,4,62);}}},true);
  T('casa',256,256,(x,w,h)=>{x.fillStyle='#f7f4ee';x.fillRect(0,0,w,h);ruido(x,w,h,1200,['rgba(0,0,0,.05)','rgba(255,255,255,.5)']);
    for(let a=0;a<2;a++)for(let b=0;b<2;b++){const X=a*128,Y=b*128;x.fillStyle='#6b4a2f';x.fillRect(X+26,Y+30,76,62);x.fillStyle='#38464f';x.fillRect(X+34,Y+36,60,52);
      x.fillStyle='#e9e4da';x.fillRect(X+63,Y+36,3,52);x.fillRect(X+34,Y+60,60,3);x.fillStyle='#d0c9bc';x.fillRect(X+22,Y+92,84,6);}},true);
  T('galp',256,256,(x,w,h)=>{x.fillStyle='#e9e9e6';x.fillRect(0,0,w,h);for(let i=0;i<32;i++){x.fillStyle=i%2?'#cfcfcb':'#f4f4f1';x.fillRect(i*8,0,4,h);}
    x.fillStyle='#a9a7a2';x.fillRect(0,h-38,w,38);x.fillStyle='rgba(0,0,0,.25)';x.fillRect(0,h-40,w,3);x.fillStyle='rgba(120,150,170,.6)';x.fillRect(0,16,w,10);},true);
  T('telhado',256,256,(x,w,h)=>{x.fillStyle='#9c9a95';x.fillRect(0,0,w,h);ruido(x,w,h,5000,['#85837e','#b0aea8','#77756f','#a6a39c'],1,2);},false);
  T('telha',256,256,(x,w,h)=>{for(let j=0;j<16;j++){x.fillStyle=j%2?'#a24f33':'#b9603f';x.fillRect(0,j*16,w,16);for(let i=0;i<16;i++){x.fillStyle='rgba(0,0,0,.18)';x.fillRect(i*16+(j%2?8:0),j*16,2,16);}}
    ruido(x,w,h,900,['rgba(0,0,0,.08)','rgba(255,220,180,.1)']);},false);
  // rua: atravessa no u (0..1 = de uma beira à outra), 12 m no v
  T('rua',256,512,(x,w,h)=>{x.fillStyle='#4d4d51';x.fillRect(0,0,w,h);ruido(x,w,h,6000,['#444448','#57575b','#3f3f43','#5f5f62'],1,3);
    x.fillStyle='#ecebe6';x.fillRect(7,0,4,h);x.fillRect(w-11,0,4,h);x.fillRect(62,0,4,h/2);x.fillRect(w-66,0,4,h/2);
    x.fillStyle='#e8c13a';x.fillRect(w/2-6,0,4,h);x.fillRect(w/2+2,0,4,h);},true);
  T('asfalto',256,256,(x,w,h)=>{x.fillStyle='#4d4d51';x.fillRect(0,0,w,h);ruido(x,w,h,4500,['#444448','#57575b','#3f3f43','#5f5f62'],1,3);
    x.strokeStyle='rgba(30,30,32,.5)';x.lineWidth=1.5;x.beginPath();x.moveTo(20,40);x.lineTo(60,70);x.lineTo(70,120);x.stroke();},true);
  T('faixa',128,64,(x,w,h)=>{x.fillStyle='#4d4d51';x.fillRect(0,0,w,h);ruido(x,w,h,600,['#444448','#57575b'],1,3);x.fillStyle='#efeee9';x.fillRect(16,0,64,h);},true);
  T('vaga',256,128,(x,w,h)=>{x.fillStyle='#505054';x.fillRect(0,0,w,h);ruido(x,w,h,2000,['#46464a','#5a5a5e'],1,3);x.fillStyle='#ecebe6';for(let i=0;i<4;i++)x.fillRect(i*64,0,4,h);},true);
  T('calcada',256,256,(x,w,h)=>{x.fillStyle='#b1ada5';x.fillRect(0,0,w,h);ruido(x,w,h,3000,['#a7a39b','#bcb8b0','#9e9a92'],1,2);
    x.fillStyle='rgba(90,88,84,.45)';for(let i=0;i<=4;i++){x.fillRect(i*64-1,0,2,h);x.fillRect(0,i*64-1,w,2);}},true);
  T('concreto',256,256,(x,w,h)=>{x.fillStyle='#bab6ad';x.fillRect(0,0,w,h);ruido(x,w,h,2500,['#afaba2','#c4c0b8','#a6a29a'],1,2);
    x.fillStyle='rgba(100,98,94,.35)';for(let i=0;i<=2;i++){x.fillRect(i*128-1,0,2,h);x.fillRect(0,i*128-1,w,2);}},true);
  T('grama',256,256,(x,w,h)=>{x.fillStyle='#6f8a46';x.fillRect(0,0,w,h);ruido(x,w,h,6000,['#617c3c','#7f9a52','#58732f','#8aa45c'],1,3);},true);
  T('terra',256,256,(x,w,h)=>{x.fillStyle='#9c8a6a';x.fillRect(0,0,w,h);ruido(x,w,h,5000,['#8e7c5d','#ab9a79','#7f6f52'],1,3);},true);
  T('reboco',256,256,(x,w,h)=>{x.fillStyle='#f4f2ec';x.fillRect(0,0,w,h);ruido(x,w,h,2500,['rgba(0,0,0,.045)','rgba(255,255,255,.5)','rgba(0,0,0,.025)'],1,3);},true);
  T('piso',256,256,(x,w,h)=>{for(let i=0;i<4;i++)for(let j=0;j<4;j++){x.fillStyle=(i+j)%2?'#d9d4c8':'#ece8de';x.fillRect(i*64,j*64,64,64);}x.fillStyle='rgba(120,110,95,.35)';
    for(let i=0;i<=4;i++){x.fillRect(i*64-1,0,2,h);x.fillRect(0,i*64-1,w,2);}ruido(x,w,h,900,['rgba(0,0,0,.04)','rgba(255,255,255,.3)']);},true);
  T('prat',256,128,(x,w,h)=>{x.fillStyle='#e9e6df';x.fillRect(0,0,w,h);const cs=['#d8302a','#f2c230','#2f8f3a','#1f7ac2','#f4f1ea','#e0592a','#7a3fa0','#c2185b','#1c9b8f'];
    for(let r=0;r<4;r++){x.fillStyle='#9a978f';x.fillRect(0,r*32+28,w,4);for(let i=0;i<20;i++){x.fillStyle=cs[(r*7+i*3+(r*i)%5)%cs.length];const ww=7+(i*7%5);x.fillRect(3+i*12.6,r*32+8+(i%3),ww,20-(i%3));}}},false);
  T('campo',256,256,(x,w,h)=>{x.fillStyle='#5f8f3c';x.fillRect(0,0,w,h);for(let i=0;i<8;i++){x.fillStyle=i%2?'rgba(255,255,255,.05)':'rgba(0,0,0,.05)';x.fillRect(i*32,0,32,h);}
    ruido(x,w,h,2500,['#578636','#6b9a46'],1,2);x.strokeStyle='#f2f2ee';x.lineWidth=4;x.strokeRect(4,4,w-8,h-8);x.beginPath();x.moveTo(w/2,4);x.lineTo(w/2,h-4);x.stroke();
    x.beginPath();x.arc(w/2,h/2,28,0,TAU);x.stroke();x.strokeRect(4,h/2-50,36,100);x.strokeRect(w-40,h/2-50,36,100);},false);
}
function matB(nome,o={}){return vazado(new THREE.MeshLambertMaterial(Object.assign({map:TX[nome]||null,vertexColors:true,color:new THREE.Color(.8,.8,.8)},o)));}   // um pouco mais escuro, como a City, pro sol não estourar

/* ===== montador de malhas: junta tudo por pedaço de 280 m e material (poucos desenhos por quadro) ===== */
const CINZA=[1,1,1],CHK=280,NCK=Math.ceil(2*WM/CHK),PEDACOS=[];
let LOTE={};
function bf(x,z,mat){const c=clamp(Math.floor((x+WM)/CHK),0,NCK-1)+clamp(Math.floor((z+WM)/CHK),0,NCK-1)*NCK,k=c+'|'+mat;return LOTE[k]||(LOTE[k]={c,mat,p:[],n:[],u:[],k:[],i:[]});}
// retângulo: canto o, lados u e v (o normal sai de u x v); uv de (u0,v0) a (u1,v1); cor
function face(B,ox,oy,oz,ux,uy,uz,vx,vy,vz,u0,v0,u1,v1,c){
  const s=B.p.length/3;let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const L=Math.hypot(nx,ny,nz)||1;nx/=L;ny/=L;nz/=L;
  B.p.push(ox,oy,oz,ox+ux,oy+uy,oz+uz,ox+ux+vx,oy+uy+vy,oz+uz+vz,ox+vx,oy+vy,oz+vz);
  for(let q=0;q<4;q++){B.n.push(nx,ny,nz);B.k.push(c[0],c[1],c[2]);}
  B.u.push(u0,v0,u1,v0,u1,v1,u0,v1);B.i.push(s,s+1,s+2,s,s+2,s+3);}
function tri(B,a,b,c2,uv,c){const s=B.p.length/3,ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c2[0]-a[0],vy=c2[1]-a[1],vz=c2[2]-a[2];
  let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const L=Math.hypot(nx,ny,nz)||1;
  B.p.push(...a,...b,...c2);for(let q=0;q<3;q++){B.n.push(nx/L,ny/L,nz/L);B.k.push(c[0],c[1],c[2]);}B.u.push(...uv);B.i.push(s,s+1,s+2);}
// caixa: paredes com uv em metros/tu (largura) e metros/tv (altura); lados: 1 +z, 2 -z, 4 +x, 8 -x, 16 topo
function caixaB(mat,x0,x1,y0,y1,z0,z1,tu,tv,c,lados=31,matTopo,tt=8,ct){
  const B=bf((x0+x1)/2,(z0+z1)/2,mat),W=x1-x0,D=z1-z0,H=y1-y0,v1=H/tv;
  if(lados&1)face(B,x0,y0,z1,W,0,0,0,H,0,0,0,W/tu,v1,c);
  if(lados&2)face(B,x1,y0,z0,-W,0,0,0,H,0,0,0,W/tu,v1,c);
  if(lados&4)face(B,x1,y0,z1,0,0,-D,0,H,0,0,0,D/tu,v1,c);
  if(lados&8)face(B,x0,y0,z0,0,0,D,0,H,0,0,0,D/tu,v1,c);
  if(lados&16){const T=bf((x0+x1)/2,(z0+z1)/2,matTopo||mat);face(T,x0,y1,z1,W,0,0,0,0,-D,x0/tt,-z1/tt,x1/tt,-z0/tt,ct||c);}
}
// chão plano (topo) com uv no mundo
function chaoB(mat,x0,x1,z0,z1,y,tt,c=CINZA){if(x1-x0<.01||z1-z0<.01)return;
  if(x1-x0>CHK||z1-z0>CHK){const nx=Math.ceil((x1-x0)/CHK),nz=Math.ceil((z1-z0)/CHK);for(let a=0;a<nx;a++)for(let b=0;b<nz;b++)chaoB(mat,lerp(x0,x1,a/nx),lerp(x0,x1,(a+1)/nx),lerp(z0,z1,b/nz),lerp(z0,z1,(b+1)/nz),y,tt,c);return;}const B=bf((x0+x1)/2,(z0+z1)/2,mat);face(B,x0,y,z1,x1-x0,0,0,0,0,-(z1-z0),x0/tt,-z1/tt,x1/tt,-z0/tt,c);}
function montaRuas(){
  for(const t of TRECHOS){const {vert,p,hw}=t;
    const seg=(a,b,mat,u1,tv)=>{if(b-a<.01)return;const B=bf(vert?p:(a+b)/2,vert?(a+b)/2:p,mat);
      if(vert)face(B,p+hw,YR,a,-2*hw,0,0,0,0,b-a,0,a/tv,u1,b/tv,CINZA);else face(B,a,YR,p-hw,0,0,2*hw,b-a,0,0,0,a/tv,u1,b/tv,CINZA);};
    let a=t.a,b=t.b;
    if(t.fa){seg(a,a+4,'faixa',2*hw/1.6,4.0001);a+=4;}if(t.fb){seg(b-4,b,'faixa',2*hw/1.6,4.0001);b-=4;}
    seg(a,b,'rua',1,12);}
  for(const c of CRUZ)chaoB('asfalto',c.x-c.hx,c.x+c.hx,c.z-c.hz,c.z+c.hz,YR,8);
}
// as faixas de pedestre usam u pra repetir as listras: no 'seg' acima o u vai de 0 a u1 atravessando a rua
// calçadas (laje de 0,25 m com meio-fio) e o chão de dentro do quarteirão
function laje(x0,x1,z0,z1,matDentro,pad,tt=6){
  // borda: calçada de CW em volta; dentro: o chão do lote
  chaoB('calcada',x0,x1,z0,z0+pad,YC,4);chaoB('calcada',x0,x1,z1-pad,z1,YC,4);chaoB('calcada',x0,x0+pad,z0+pad,z1-pad,YC,4);chaoB('calcada',x1-pad,x1,z0+pad,z1-pad,YC,4);
  if(matDentro)chaoB(matDentro,x0+pad,x1-pad,z0+pad,z1-pad,YC,tt);
  const c=[.92,.91,.88];caixaB('calcada',x0,x1,YR-.02,YC,z0,z1,4,1,c,15);
}
function montaLajes(){
  for(const q of QUART){const L=q.lot,m={grama:'grama',concreto:'concreto',asfalto:'asfalto',terra:'terra'}[q.chao]||'concreto';
    laje(L.x0-CW,L.x1+CW,L.z0-CW,L.z1+CW,m,CW,m==='grama'?6:8);
    for(const c of q.caminhos)chaoB('concreto',Math.max(c.x0,L.x0),Math.min(c.x1,L.x1),Math.max(c.z0,L.z0),Math.min(c.z1,L.z1),YC+.02,8);
    for(const f of q.faixas){const B=bf((f.x0+f.x1)/2,(f.z0+f.z1)/2,'vaga');if(f.al)face(B,f.x0,YC+.02,f.z1,f.x1-f.x0,0,0,0,0,-(f.z1-f.z0),0,0,(f.x1-f.x0)/10.4,1,CINZA);
      else face(B,f.x1,YC+.02,f.z1,0,0,-(f.z1-f.z0),-(f.x1-f.x0),0,0,0,0,(f.z1-f.z0)/10.4,1,CINZA);}
    if(q.campo){const c=q.campo,B=bf((c.x0+c.x1)/2,(c.z0+c.z1)/2,'campo');face(B,c.x0,YC+.03,c.z1,c.x1-c.x0,0,0,0,0,-(c.z1-c.z0),0,0,1,1,CINZA);
      const tr=[.95,.95,.95];for(const s of [-1,1]){const gx=s<0?c.x0:c.x1;caixaB('metal',gx-.08,gx+.08,YC,YC+2.4,(c.z0+c.z1)/2-3.7,(c.z0+c.z1)/2-3.5,1,1,tr);caixaB('metal',gx-.08,gx+.08,YC,YC+2.4,(c.z0+c.z1)/2+3.5,(c.z0+c.z1)/2+3.7,1,1,tr);
        caixaB('metal',gx-.08,gx+.08,YC+2.3,YC+2.45,(c.z0+c.z1)/2-3.7,(c.z0+c.z1)/2+3.7,1,1,tr);}}
    if(q.fonte){const f=q.fonte,cz=[.85,.84,.8];caixaB('concreto',f.x-5,f.x+5,YC,YC+.9,f.z-5,f.z+5,4,1,cz,31,'concreto',8,cz);
      const B=bf(f.x,f.z,'agua');face(B,f.x-4.4,YC+.92,f.z+4.4,8.8,0,0,0,0,-8.8,0,0,1,1,CINZA);caixaB('concreto',f.x-.6,f.x+.6,YC+.9,YC+2.6,f.z-.6,f.z+.6,2,2,cz);}
  }
  // depois da via expressa: calçada encostada nela e gramado até a serra
  const e=HE,f=HE+CW,cm=[.92,.91,.88];
  chaoB('calcada',-f,f,-f,-e,YC,4);chaoB('calcada',-f,f,e,f,YC,4);chaoB('calcada',-f,-e,-e,e,YC,4);chaoB('calcada',e,f,-e,e,YC,4);
  chaoB('grama',-WM,WM,-WM,-f,YC,6);chaoB('grama',-WM,WM,f,WM,YC,6);chaoB('grama',-WM,-f,-f,f,YC,6);chaoB('grama',f,WM,-f,f,YC,6);
  for(let a=-e;a<e-1;a+=2*e/6){const b=a+2*e/6;caixaB('calcada',a,b,YR-.02,YC,-f,-e,4,1,cm,1);caixaB('calcada',a,b,YR-.02,YC,e,f,4,1,cm,2);caixaB('calcada',-f,-e,YR-.02,YC,a,b,4,1,cm,4);caixaB('calcada',e,f,YR-.02,YC,a,b,4,1,cm,8);}
}
function montaPredios(){
  for(const q of QUART){
    for(const b of q.predios){const y0=YC+(b.y0||0),y1=YC+b.h,tt=8,cr=b.cor,ct=[cr[0]*.8+.12,cr[1]*.8+.12,cr[2]*.8+.12];
      if(b.tipo==='casa'){
        const ex=y1-2.2;caixaB('casa',b.x0,b.x1,y0,ex,b.z0,b.z1,8,6,cr,15);
        telhado2(b.x0,b.x1,b.z0,b.z1,ex,2.2,b.x1-b.x0>=b.z1-b.z0,cr);
        porta(b,y0);continue;}
      if(b.tipo==='galp'){caixaB('galp',b.x0,b.x1,y0,y1-1.4,b.z0,b.z1,8,8,cr,15);telhado2(b.x0,b.x1,b.z0,b.z1,y1-1.4,1.4,b.x1-b.x0>=b.z1-b.z0,[.72,.74,.75],'telhado');
        portao(b,y0);continue;}
      const tu=b.tipo==='vid'?16:14,tv=b.tipo==='vid'?16:12.8;let ya=y0;
      if(b.terreo){caixaB('terreo',b.x0,b.x1,y0,y0+4.5,b.z0,b.z1,16,4.5,[cr[0]*.35+.65,cr[1]*.35+.65,cr[2]*.35+.65],15);ya=y0+4.5;
        caixaB('telhado',b.x0-.05,b.x1+.05,ya-.05,ya+.3,b.z0-.05,b.z1+.05,4,4,[.85,.84,.82],15);}
      caixaB(b.tipo,b.x0,b.x1,ya,y1,b.z0,b.z1,tu,tv,cr,b.duas?15:31,'telhado',tt,b.teto||ct);
      if(b.duas){telhado2(b.x0,b.x1,b.z0,b.z1,y1,b.duas.h,b.duas.ax,cr);continue;}   // telhado de telha, como o do modelo
      // coisas no teto: casa de máquinas, caixa d'água, ar-condicionado
      const W=b.x1-b.x0,D=b.z1-b.z0;
      if(W>8&&D>8){const n=1+(rb()*3|0);for(let t=0;t<n;t++){const w=rr(2,Math.min(6,W/3)),d=rr(2,Math.min(6,D/3)),x=rr(b.x0+1,b.x1-1-w),z=rr(b.z0+1,b.z1-1-d),h=rr(1.2,3.2);
        caixaB('telhado',x,x+w,y1,y1+h,z,z+d,4,4,[.78,.78,.76],31,'telhado',4,[.7,.7,.68]);}}
      caixaB('telhado',b.x0,b.x1,y1,y1+.6,b.z0,b.z0+.3,4,4,ct,31);caixaB('telhado',b.x0,b.x1,y1,y1+.6,b.z1-.3,b.z1,4,4,ct,31);   // mureta
      caixaB('telhado',b.x0,b.x0+.3,y1,y1+.6,b.z0,b.z1,4,4,ct,31);caixaB('telhado',b.x1-.3,b.x1,y1,y1+.6,b.z0,b.z1,4,4,ct,31);
    }
    for(const m of q.muros)caixaB('telhado',m.x0,m.x1,YC,YC+1.8,m.z0,m.z1,3,3,[m.cor[0]*.9,m.cor[1]*.9,m.cor[2]*.9],31,'telhado',3,[.8,.8,.78]);
    for(const c of q.conts){const al=c.x1-c.x0>c.z1-c.z0;for(let y=0;y<c.h-.1;y+=2.6)caixaB('galp',c.x0,c.x1,YC+y,YC+y+2.6,c.z0,c.z1,al?3:2.5,3,c.cor);}
    if(q.cobertura){const c=q.cobertura;caixaB('telhado',c.x0,c.x1,YC+5.2,YC+6,c.z0,c.z1,4,1,[.92,.2,.16],31,'telhado',4,[.95,.95,.95]);
      for(const [x,z] of q.pilares)caixaB('telhado',x-.35,x+.35,YC,YC+5.2,z-.35,z+.35,1,4,[.9,.9,.88]);
      for(const b of q.bombas)caixaB('telhado',b.x0,b.x1,YC,YC+1.5,b.z0,b.z1,2,2,[.88,.2,.15],31,'telhado',2,[.3,.3,.3]);
      const t=q.totem;caixaB('telhado',t.x0,t.x1,YC,YC+7,t.z0,t.z1,1,2,[.95,.25,.18]);}
    if(q.esp)fachadaEspecial(q);
  }
}
function porta(b,y0){const c=[.42,.29,.2];const m=(lado,cx,cz)=>{const B=bf(cx,cz,'metal');
  if(lado==='S')face(B,cx-.5,y0,b.z1+.02,1,0,0,0,2.2,0,0,0,1,1,c);else if(lado==='N')face(B,cx+.5,y0,b.z0-.02,-1,0,0,0,2.2,0,0,0,1,1,c);
  else if(lado==='L')face(B,b.x1+.02,y0,cz+.5,0,0,-1,0,2.2,0,0,0,1,1,c);else face(B,b.x0-.02,y0,cz-.5,0,0,1,0,2.2,0,0,0,1,1,c);};
  m(b.lado,(b.x0+b.x1)/2,(b.z0+b.z1)/2);}
function portao(b,y0){const c=[.3,.33,.36],cx=(b.x0+b.x1)/2,cz=(b.z0+b.z1)/2,B=bf(cx,cz,'metal');
  if(b.x1-b.x0>=b.z1-b.z0){face(B,cx-3,y0,b.z1+.02,6,0,0,0,5,0,0,0,1,1,c);face(B,cx+3,y0,b.z0-.02,-6,0,0,0,5,0,0,0,1,1,c);}
  else{face(B,b.x1+.02,y0,cz+3,0,0,-6,0,5,0,0,0,1,1,c);face(B,b.x0-.02,y0,cz-3,0,0,6,0,5,0,0,0,1,1,c);}}
// telhado de duas águas: cumeeira ao longo de x (ax) ou de z; o beiral passa da parede (o) na mesma inclinação
function telhado2(x0,x1,z0,z1,y,h,ax,cor,mat='telha'){
  const o=.45,cc=mat==='telha'?CINZA:cor,B=bf((x0+x1)/2,(z0+z1)/2,mat),G=bf((x0+x1)/2,(z0+z1)/2,mat==='telha'?'casa':'galp'),gu=mat==='telha'?[.03,.3,.06,.3,.045,.35]:null;
  if(ax){const zm=(z0+z1)/2,hd=(z1-z0)/2,H=h+h*o/hd,ye=y+h-H,L=Math.hypot(hd+o,H),W=x1-x0+2*o;
    face(B,x0-o,ye,z1+o,W,0,0,0,H,-(hd+o),0,0,W/4,L/4,cc);face(B,x1+o,ye,z0-o,-W,0,0,0,H,hd+o,0,0,W/4,L/4,cc);
    const uv=gu||[0,0,(z1-z0)/8,0,(z1-z0)/16,h/8];tri(G,[x0,y,z0],[x0,y,z1],[x0,y+h,zm],uv,cor);tri(G,[x1,y,z1],[x1,y,z0],[x1,y+h,zm],uv,cor);}
  else{const xm=(x0+x1)/2,hd=(x1-x0)/2,H=h+h*o/hd,ye=y+h-H,L=Math.hypot(hd+o,H),D=z1-z0+2*o;
    face(B,x1+o,ye,z1+o,0,0,-D,-(hd+o),H,0,0,0,D/4,L/4,cc);face(B,x0-o,ye,z0-o,0,0,D,hd+o,H,0,0,0,D/4,L/4,cc);
    const uv=gu||[0,0,(x1-x0)/8,0,(x1-x0)/16,h/8];tri(G,[x1,y,z0],[x0,y,z0],[xm,y+h,z0],uv,cor);tri(G,[x0,y,z1],[x1,y,z1],[xm,y+h,z1],uv,cor);}
}
function fachadaEspecial(q){
  const e=q.esp,b=q.predios[0],y0=YC;
  if(e.tipo==='hospital'){   // marquise da entrada, faixa vermelha
    caixaB('telhado',e.x-9,e.x+9,y0+4.4,y0+5,b.z1,b.z1+7,4,1,[.95,.95,.95],31,'telhado',4,[.9,.9,.9]);
    for(const s of [-1,1])caixaB('telhado',e.x+s*8.5-.2,e.x+s*8.5+.2,y0,y0+4.4,b.z1+6.5,b.z1+6.9,1,4,[.9,.9,.9]);
    caixaB('telhado',b.x0-.05,b.x1+.05,y0+5.2,y0+6.2,b.z1,b.z1+.05,4,1,[.85,.12,.15],1);
    const vm=[.86,.1,.13];caixaB('metal',e.x-2.4,e.x+2.4,y0+12.1,y0+13.7,b.z1,b.z1+.25,1,1,vm);caixaB('metal',e.x-.8,e.x+.8,y0+10.5,y0+15.3,b.z1,b.z1+.25,1,1,vm);
  }else{   // delegacia: faixa azul e mastros
    caixaB('telhado',b.x0-.05,b.x1+.05,y0+4.2,y0+5.2,b.z0-.05,b.z0,4,1,[.12,.25,.6],2);
    caixaB('telhado',e.x-6,e.x+6,y0+3.6,y0+4.1,b.z0-5,b.z0,4,1,[.9,.9,.9],31,'telhado',4,[.9,.9,.9]);
    for(const s of [-1,0,1]){const x=e.x+s*3;caixaB('metal',x-.06,x+.06,y0,y0+9,b.z0-8,b.z0-7.88,1,1,[.85,.85,.85]);}
  }
}
/* ===== lojas de verdade: dá pra entrar (paredes, vitrine, balcão, prateleiras; em cima, os andares do prédio) ===== */
const MAPA_LADO=[[1,2,4,8],[4,8,2,1],[2,1,8,4],[8,4,1,2]];   // face local (+z,-z,+x,-x) vira qual face no mundo, pra cada quarto de volta
const lojaPt=(L,lx,lz)=>[L.x+lx*Math.cos(L.r)+lz*Math.sin(L.r),L.z-lx*Math.sin(L.r)+lz*Math.cos(L.r)];
function retL(L,a0,a1,b0,b1){const [ax,az]=lojaPt(L,a0,b0),[bx,bz]=lojaPt(L,a1,b1);return [Math.min(ax,bx),Math.max(ax,bx),Math.min(az,bz),Math.max(az,bz)];}
function cxL(L,mat,a0,a1,y0,y1,b0,b1,tu,tv,c,lados=31,mt,tt,ct){const M=MAPA_LADO[L.q],[x0,x1,z0,z1]=retL(L,a0,a1,b0,b1);
  let l=lados&16;for(let i=0;i<4;i++)if(lados&(1<<i))l|=M[i];caixaB(mat,x0,x1,L.y+y0,L.y+y1,z0,z1,tu,tv,c,l,mt,tt,ct);}
function blL(L,a0,a1,b0,b1,topo){const [x0,x1,z0,z1]=retL(L,a0,a1,b0,b1);bloqueia(x0,z0,x1,z1,L.y+topo);}
function tetoB(mat,x0,x1,z0,z1,y,c){const B=bf((x0+x1)/2,(z0+z1)/2,mat);face(B,x0,y,z0,x1-x0,0,0,0,0,z1-z0,0,0,(x1-x0)/4,(z1-z0)/4,c);}
function montaLojasPredio(){
  for(const id in LOJA_LUGAR){const L=LOJA_LUGAR[id];if(L.esp)continue;
    L.id=id;L.y=YC;L.q=((Math.round(L.r/(PI/2))%4)+4)%4;
    if(id==='casa'){casaPredio(L);continue;}
    const k=id.replace(/\d+$/,''),of=k==='ofic',W=L.W,D=L.D,T=.3,Hc=of?5.4:4.5,w2=W/2,d2=D/2,pt=of?4.5:1.2,hp=of?4.6:2.7;
    const cr=L.cor,cin=[.95,.94,.92],cE=[cr[0]*.92+.05,cr[1]*.92+.05,cr[2]*.92+.05],Ht=Hc+.4+L.and*3.2;L.Hc=Hc;L.Ht=Ht;
    // laje do teto, andares de cima e o forro por dentro
    cxL(L,'telhado',-w2,w2,Hc,Hc+.4,-d2,d2,4,1,[.86,.85,.83],31,'telhado',8,[.8,.8,.78]);
    if(L.and>0){cxL(L,'jan',-w2,w2,Hc+.4,Ht,-d2,d2,14,12.8,cr,31,'telhado',8,[.8,.8,.78]);
      const m=[.78,.78,.76];cxL(L,'telhado',-w2,w2,Ht,Ht+.6,-d2,-d2+.3,4,4,m);cxL(L,'telhado',-w2,w2,Ht,Ht+.6,d2-.3,d2,4,4,m);cxL(L,'telhado',-w2,-w2+.3,Ht,Ht+.6,-d2,d2,4,4,m);cxL(L,'telhado',w2-.3,w2,Ht,Ht+.6,-d2,d2,4,4,m);}
    {const [x0,x1,z0,z1]=retL(L,-w2+T,w2-T,-d2+T,d2-T);tetoB('reboco',x0,x1,z0,z1,L.y+Hc-.002,[1.3,1.3,1.26]);
      chaoB(of?'concreto':'piso',x0,x1,z0,z1,L.y+.015,of?8:4,of?[.7,.7,.7]:[.86,.84,.8]);}
    {const [x0,x1,z0,z1]=retL(L,-w2,w2,-d2,d2);salaFora(x0,z0,x1,z1,L.y+Hc-.05,L.y+Ht+.6);}   // teto: câmera e tiro param nele
    // paredes: fundo e lados (fora com a cor do prédio, dentro claro)
    cxL(L,'reboco',-w2,w2,0,Hc,-d2,-d2+T,4,4,cE,2|4|8);cxL(L,'reboco',-w2+T,w2-T,0,Hc,-d2,-d2+T,4,4,cin,1);
    cxL(L,'reboco',-w2,-w2+T,0,Hc,-d2+T,d2,4,4,cE,8|1);cxL(L,'reboco',-w2,-w2+T,0,Hc,-d2+T,d2-T,4,4,cin,4);
    cxL(L,'reboco',w2-T,w2,0,Hc,-d2+T,d2,4,4,cE,4|1);cxL(L,'reboco',w2-T,w2,0,Hc,-d2+T,d2-T,4,4,cin,8);
    blL(L,-w2,w2,-d2,-d2+T,Ht);blL(L,-w2,-w2+T,-d2+T,d2,Ht);blL(L,w2-T,w2,-d2+T,d2,Ht);
    // frente: vitrine dos dois lados da porta (a oficina tem o portão grande)
    for(const s of [-1,1]){const a0=s<0?-w2+T:pt,a1=s<0?-pt:w2-T;if(a1-a0<.05)continue;const jamb=s<0?4:8;
      if(of){cxL(L,'reboco',a0,a1,0,Hc,d2-T,d2,4,4,cE,1|jamb);cxL(L,'reboco',a0,a1,0,Hc,d2-T,d2,4,4,cin,2);}
      else{cxL(L,'reboco',a0,a1,0,.55,d2-T,d2,4,4,cE,1|16|jamb);cxL(L,'reboco',a0,a1,0,.55,d2-T,d2,4,4,cin,2);
        cxL(L,'vitrine',a0,a1,.55,3.3,d2-.18,d2-.12,4,4,CINZA,1|2);cxL(L,'metal',a0,a1,3.3,3.4,d2-T,d2,1,1,[.25,.27,.3],1|2|16|jamb);
        const ed=s<0?a1:a0;cxL(L,'metal',ed-.05,ed+.05,.55,3.3,d2-T,d2,1,1,[.25,.27,.3],1|2);
        for(let a=a0+2.2;a<a1-.8;a+=2.2)cxL(L,'metal',a-.04,a+.04,.55,3.3,d2-.2,d2-.1,1,1,[.25,.27,.3],1|2);
        cxL(L,'reboco',a0,a1,3.4,Hc,d2-T,d2,4,4,cE,1|jamb);cxL(L,'reboco',a0,a1,3.4,Hc,d2-T,d2,4,4,cin,2);}
      blL(L,a0,a1,d2-T,d2,Ht);}
    cxL(L,'reboco',-pt,pt,hp,Hc,d2-T,d2,4,4,cE,1);cxL(L,'reboco',-pt,pt,hp,Hc,d2-T,d2,4,4,cin,2);
    {const m=[.25,.27,.3];cxL(L,'metal',-pt,pt,hp-.08,hp,d2-T,d2,1,1,m,1|2);}
    // luz do teto
    for(let b=-d2+2;b<d2-1.5;b+=3.2)for(const a of (W>11?[-W/4,W/4]:[0]))cxL(L,'luz',a-.9,a+.9,Hc-.05,Hc-.003,b,b+.5,1,1,CINZA,1|2|4|8);
    lojaMoveis(L,k,W,D,T);
  }
}
// o que tem dentro de cada loja (com colisão)
function lojaMoveis(L,k,W,D,T){
  const w2=W/2,d2=D/2,mad=[.55,.38,.24],mt=[.3,.32,.35],br=[.94,.93,.9];
  const mov=(mat,a0,a1,y0,y1,b0,b1,c,tu=1,tv=1,bloq=true)=>{cxL(L,mat,a0,a1,y0,y1,b0,b1,tu,tv,c);if(bloq)blL(L,a0,a1,b0,b1,y1);};
  if(k==='ofic'){
    for(const s of [-1,1]){mov('metal',s*2.1-.15,s*2.1+.15,0,3.6,-3.5,-3.2,[.85,.6,.1]);mov('metal',s*2.1-.15,s*2.1+.15,0,3.6,2.6,2.9,[.85,.6,.1]);}   // elevador
    mov('metal',-w2+T,-w2+T+.6,0,2.2,-d2+T+1,-d2+T+6,[.7,.15,.12]);mov('metal',-w2+T,-w2+T+.08,1,3,-d2+T+6.5,-d2+T+11,[.22,.22,.24]);   // armário e painel de ferramentas
    for(let i=0;i<4;i++)mov('metal',w2-T-1.6,w2-T-.6,0,.26*(i+1),-d2+T+.6,-d2+T+1.6,[.12,.12,.13],1,1,i===3);   // pneus
    mov('metal',w2-T-1.1,w2-T-.3,0,.95,-d2+T+2.2,-d2+T+3,[.17,.37,.63]);mov('metal',w2-T-1.1,w2-T-.3,0,.95,-d2+T+3.2,-d2+T+4,[.75,.2,.15]);   // tambores
    mov('metal',-w2+T,w2-T,0,1,-d2+T,-d2+T+.7,[.45,.47,.5]);return;}   // bancada no fundo
  // balcão com o caixa
  const bz0=-d2+1.8,bz1=-d2+2.6,ba=Math.min(3,w2-1.2);
  if(k==='lot'){mov('metal',-ba,ba,0,1.05,bz0,bz1,[.15,.35,.65]);cxL(L,'vitrine',-ba,ba,1.05,2.3,bz0+.35,bz0+.45,4,4,CINZA,1|2);blL(L,-ba,ba,bz0,bz1,2.3);}
  else if(k==='pad'){mov('metal',-ba,ba,0,.55,bz0,bz1,[.6,.42,.25]);cxL(L,'vitrine',-ba,ba,.55,1.3,bz0,bz1,4,4,CINZA);blL(L,-ba,ba,bz0,bz1,1.3);
    mov('prat',-w2+T,w2-T,0,2.4,-d2+T,-d2+T+.6,[.95,.8,.55],2.2,1.2);}
  else{mov('metal',-ba,ba,0,1.05,bz0,bz1,k==='armas'?[.18,.18,.2]:[.82,.8,.76]);cxL(L,'metal',-ba-.05,ba+.05,1.05,1.1,bz0-.05,bz1+.05,1,1,mt);}
  if(k==='armas'){   // parede de armas atrás do balcão e vitrines dos lados
    cxL(L,'metal',-w2+T+.5,w2-T-.5,.9,3.4,-d2+T,-d2+T+.06,1,1,[.17,.15,.13]);
    for(const s of [-1,1]){const a0=s<0?-w2+T:w2-T-.9,a1=a0+.9;mov('metal',a0,a1,0,.6,-d2+4,d2-2.2,[.18,.18,.2]);cxL(L,'vitrine',a0,a1,.6,1.1,-d2+4,d2-2.2,4,4,CINZA);blL(L,a0,a1,-d2+4,d2-2.2,1.1);}
    return;}
  if(k==='lanch'){   // chapa no fundo, mesinhas com banquinho
    mov('metal',-w2+T,w2-T,0,1,-d2+T,-d2+T+.7,[.6,.6,.62]);cxL(L,'metal',-1.5,1.5,1,1.6,-d2+T,-d2+T+.6,1,1,[.3,.3,.32]);
    for(const [a,b] of [[-w2+2,-.5],[w2-2,-.5],[-w2+2,2.6],[w2-2,2.6]]){mov('metal',a-.55,a+.55,0,.76,b-.55,b+.55,[.85,.2,.15]);
      for(const s of [-1,1])mov('metal',a-.2,a+.2,0,.46,b+s*1-.2,b+s*1+.2,[.25,.25,.27],1,1,false);}
    return;}
  if(k!=='lot'&&k!=='pad')cxL(L,'prat',-w2+T+.3,w2-T-.3,.2,2.4,-d2+T,-d2+T+.5,2.2,1.2,k==='farm'?[.92,.96,1]:br);   // prateleira atrás do caixa
  // gôndolas no meio e prateleira nas paredes
  const z0=-d2+4.4,z1=d2-2.6;
  if(z1-z0>1.5)for(const s of [-1,1]){const a=s*(W/4+.2);mov('prat',a-.45,a+.45,0,1.9,z0,z1,k==='farm'?[.92,.96,1]:br,2.2,1.2);}
  if(k==='merc'||k==='posto'){for(const s of [-1,1]){const a0=s<0?-w2+T:w2-T-.6;mov('prat',a0,a0+.6,0,2.2,-d2+3.2,d2-1.6,br,2.2,1.2);}
    mov('metal',-ba-2.6,-ba-.6,0,2.2,-d2+T,-d2+T+.8,[.75,.85,.92]);}   // geladeira
}

/* ===== a casa do B3NNY: sala com cozinha, quarto, garagem coberta do lado e quintal com muro baixo (dá pra entrar) =====
   tudo no sistema da casa: x ao longo da rua, z pra fora (+z é a frente). L.pts: os lugares que o casa.js usa */
function casaPredio(L){
  const T=.25,Hc=3.2,cE=[.95,.78,.34],cin=[.97,.95,.9],mad=[.5,.34,.21],esc=[.14,.14,.16],so=[.62,.14,.12];
  const hx0=-3.6,hx1=10,hz0=-8.5,hz1=2.5,pd=[2.4,4],gx0=-10;   // corpo da casa, a porta e a garagem (de gx0 até hx0)
  const mov=(mat,a0,a1,y0,y1,b0,b1,c,bloq=true)=>{cxL(L,mat,a0,a1,y0,y1,b0,b1,1,1,c);if(bloq)blL(L,a0,a1,b0,b1,y1);};
  // parede ao longo de x (fora: 1 = +z, 2 = -z) e ao longo de z (fora: 4 = +x, 8 = -x): amarela por fora, clara por dentro
  const parX=(a0,a1,y0,y1,b0,b1,fora)=>{cxL(L,'reboco',a0,a1,y0,y1,b0,b1,4,4,cE,fora|4|8|16);cxL(L,'reboco',a0,a1,y0,y1,b0,b1,4,4,cin,fora===1?2:1);};
  const parZ=(a0,a1,y0,y1,b0,b1,fora)=>{cxL(L,'reboco',a0,a1,y0,y1,b0,b1,4,4,cE,fora|1|2|16);cxL(L,'reboco',a0,a1,y0,y1,b0,b1,4,4,cin,fora===4?8:4);};
  // chão, forro e a sala (a câmera e o tiro param no teto)
  {const [x0,x1,z0,z1]=retL(L,hx0+T,hx1-T,hz0+T,hz1-T);chaoB('piso',x0,x1,z0,z1,L.y+.015,3,[.8,.7,.56]);tetoB('reboco',x0,x1,z0,z1,L.y+Hc-.002,[1.3,1.3,1.26]);}
  {const [x0,x1,z0,z1]=retL(L,hx0,hx1,hz0,hz1);salaFora(x0,z0,x1,z1,L.y+Hc-.05,L.y+Hc+2.5);}
  // paredes de fora: fundo, lados e a frente com a porta e duas janelas
  parX(hx0,hx1,0,Hc,hz0,hz0+T,2);blL(L,hx0,hx1,hz0,hz0+T,Hc+.3);
  parZ(hx0,hx0+T,0,Hc,hz0+T,hz1,8);blL(L,hx0,hx0+T,hz0,hz1,Hc+.3);
  parZ(hx1-T,hx1,0,Hc,hz0+T,hz1,4);blL(L,hx1-T,hx1,hz0,hz1,Hc+.3);
  const fz0=hz1-T,fz1=hz1;
  const solido=(a0,a1)=>{parX(a0,a1,0,Hc,fz0,fz1,1);blL(L,a0,a1,fz0,fz1,Hc+.3);};
  const janela=(a0,a1)=>{parX(a0,a1,0,1,fz0,fz1,1);parX(a0,a1,2.3,Hc,fz0,fz1,1);cxL(L,'vitrine',a0,a1,1,2.3,fz0+.1,fz1-.1,4,4,CINZA,1|2);
    cxL(L,'metal',a0-.08,a1+.08,.94,1.02,fz1-.05,fz1+.12,1,1,[.92,.92,.9],1|4|8|16);blL(L,a0,a1,fz0,fz1,Hc+.3);};
  solido(hx0+T,-2.4);janela(-2.4,.4);solido(.4,pd[0]);parX(pd[0],pd[1],2.45,Hc,fz0,fz1,1);solido(pd[1],5.4);janela(5.4,8.6);solido(8.6,hx1-T);
  cxL(L,'metal',pd[0],pd[1],2.37,2.45,fz0,fz1,1,1,[.25,.2,.15],1|2|16);
  // parede entre a sala e o quarto, com a passagem
  const iz0=-3.6,iz1=-3.35,pi=[1,2.4];
  for(const [a0,a1] of [[hx0+T,pi[0]],[pi[1],hx1-T]]){cxL(L,'reboco',a0,a1,0,Hc,iz0,iz1,4,4,cin,1|2|4|8);blL(L,a0,a1,iz0,iz1,Hc);}
  cxL(L,'reboco',pi[0],pi[1],2.4,Hc,iz0,iz1,4,4,cin,1|2);
  // laje e telhado de telha
  cxL(L,'telhado',hx0-.3,hx1+.3,Hc,Hc+.25,hz0-.3,hz1+.3,4,1,[.9,.9,.88],31,'telhado',8,[.8,.8,.78]);
  {const [x0,x1,z0,z1]=retL(L,hx0,hx1,hz0,hz1);telhado2(x0,x1,z0,z1,L.y+Hc+.25,2.1,L.q%2===0,[.98,.83,.38]);}
  // garagem coberta do lado: chão de concreto até a calçada, muro do vizinho, fundo e a cobertura
  {const [x0,x1,z0,z1]=retL(L,gx0,hx0,-8.5,8.5);chaoB('concreto',x0,x1,z0,z1,L.y+.012,5,[.72,.72,.7]);}
  cxL(L,'reboco',gx0,gx0+.2,0,2.9,-8.5,hz1,4,4,cE);blL(L,gx0,gx0+.2,-8.5,hz1,2.9);
  cxL(L,'reboco',gx0+.2,hx0,0,2.9,-8.5,-8.3,4,4,cE);blL(L,gx0+.2,hx0,-8.5,-8.3,2.9);
  cxL(L,'telhado',gx0-.1,hx0,2.9,3.1,-8.6,hz1+.4,4,1,[.85,.85,.83],31,'telhado',4,[.55,.57,.6]);
  {const [x0,x1,z0,z1]=retL(L,gx0,hx0,-8.6,hz1+.4);salaFora(x0,z0,x1,z1,L.y+2.9,L.y+3.1);}
  // quintal: caminho até a porta, muro baixo com o portão aberto e o muro do vizinho
  {const [x0,x1,z0,z1]=retL(L,pd[0],pd[1],hz1,8.5);chaoB('concreto',x0,x1,z0,z1,L.y+.012,4,[.8,.78,.74]);}
  for(const [a0,a1] of [[hx0,pd[0]-.3],[pd[1]+.3,10]]){cxL(L,'reboco',a0,a1,0,1.1,8.2,8.5,4,4,cE);blL(L,a0,a1,8.2,8.5,1.1);}
  cxL(L,'reboco',9.8,10,0,1.1,hz1,8.2,4,4,cE);blL(L,9.8,10,hz1,8.2,1.1);
  // cozinha: balcão com tampo escuro, geladeira, mesa com dois banquinhos
  mov('metal',hx0+T,hx0+T+.62,0,.9,-3.35,.5,[.94,.93,.9]);cxL(L,'metal',hx0+T,hx0+T+.66,.9,.95,-3.35,.5,1,1,[.22,.22,.24]);
  cxL(L,'metal',hx0+T+.1,hx0+T+.5,.95,.97,-2.6,-1.9,1,1,[.6,.62,.66]);   // pia
  mov('metal',hx0+T,hx0+T+.75,0,1.85,.9,1.75,[.93,.94,.96]);
  mov('metal',-1.4,-.2,0,.76,-1.9,-.7,mad);
  for(const b of [-2.35,-.25])mov('metal',-1,-.6,0,.46,b-.2,b+.2,esc);
  // sala: sofá virado pra TV, tapete amarelo, rack com a TV (a tela acesa é do casa.js)
  mov('metal',5,5.3,0,.95,-2.6,.8,so);mov('metal',5.3,5.95,0,.45,-2.6,.8,so);
  mov('metal',5.3,5.95,0,.66,-2.6,-2.35,so);mov('metal',5.3,5.95,0,.66,.55,.8,so);
  cxL(L,'metal',6.2,8.8,.02,.035,-2.2,.4,1,1,[.86,.7,.16]);
  mov('metal',hx1-T-.5,hx1-T,0,.5,-1.95,.15,mad);
  cxL(L,'metal',hx1-T-.12,hx1-T-.04,.72,1.78,-1.85,.05,1,1,esc);blL(L,hx1-T-.12,hx1-T,-1.85,.05,1.78);
  // quarto: cama de casal com coberta amarela, guarda-roupa, escrivaninha com o computador e a cadeira
  mov('metal',6.9,8.7,0,.42,hz0+T,hz0+T+2.15,mad);mov('metal',6.95,8.65,.42,.62,hz0+T+.05,hz0+T+2.1,[.93,.93,.96]);
  cxL(L,'metal',7.05,8.55,.62,.72,hz0+T+.1,hz0+T+.55,1,1,[.98,.98,.98]);cxL(L,'metal',6.93,8.67,.6,.68,hz0+T+.75,hz0+T+2.12,1,1,[.95,.78,.16]);
  mov('metal',6.9,8.7,0,1.1,hz0+T,hz0+T+.12,mad);
  mov('metal',hx0+T,hx0+T+.65,0,2.3,-7.9,-5.3,mad);cxL(L,'metal',hx0+T+.65,hx0+T+.67,.1,2.2,-6.62,-6.58,1,1,[.3,.2,.12]);
  mov('metal',1.2,3,0,.76,hz0+T,hz0+T+.65,mad);
  cxL(L,'metal',1.75,2.45,.8,1.25,hz0+T+.08,hz0+T+.14,1,1,esc);cxL(L,'metal',2.05,2.15,.76,.8,hz0+T+.1,hz0+T+.2,1,1,esc);
  mov('metal',1.85,2.35,0,.48,-7.25,-6.75,[.2,.2,.22]);
  // luz no teto da sala e do quarto
  for(const [a,b] of [[3,-.4],[4.5,-6]])cxL(L,'luz',a-.6,a+.6,Hc-.05,Hc-.003,b-.6,b+.6,1,1,CINZA,1|2|4|8);
  L.pts={cama:[7.8,-5.65],geladeira:[-2.15,1.3],pc:[2.1,-6.35],sofa:[5.65,-.9],tv:[hx1-T-.125,-.9],monitor:[2.1,hz0+T+.145],vaga:[-6.8,-2.4],porta:[3.2,hz1+1.4],
    placa:[3.2,hz1+.02],garagem:[gx0,hx0,-8.5,8.5],casa:[hx0,hx1,hz0,hz1],Hc};
}

// postes e árvores (árvore: copa redonda de verdade, tronco)
const ICO=(()=>{const g=new THREE.IcosahedronGeometry(1,1),p=g.attributes.position;const P=[];for(let i=0;i<p.count;i++)P.push(p.getX(i),p.getY(i),p.getZ(i));return P;})();
function montaPostesArvores(){
  const pc=[.42,.44,.46];
  for(const [x,z,r] of POSTES){caixaB('metal',x-.1,x+.1,YC,YC+7,z-.1,z+.1,1,1,pc);
    const fx=Math.sin(r),fz=Math.cos(r),ax=x+fx*1.6,az=z+fz*1.6;caixaB('metal',Math.min(x,ax)-.06,Math.max(x,ax)+.06,YC+6.8,YC+6.95,Math.min(z,az)-.06,Math.max(z,az)+.06,1,1,pc);
    caixaB('metal',ax-.25,ax+.25,YC+6.6,YC+6.85,az-.25,az+.25,1,1,[.95,.93,.8]);}
  let s=7;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  for(const [x,z,R_] of ARVS){caixaB('metal',x-.14,x+.14,YC,YC+R_*.95,z-.14,z+.14,1,1,[.36,.27,.19]);
    const B=bf(x,z,'copa'),o=B.p.length/3,h=.24+r()*.08,c=new THREE.Color().setHSL(h,.38+r()*.12,.25+r()*.09),k=[c.r,c.g,c.b];
    for(let i=0;i<ICO.length;i+=3){const vx=ICO[i],vy=ICO[i+1],vz=ICO[i+2],j=.85+(((Math.round(vx*97+vy*193+vz*389)%13)+13)%13)/40;B.p.push(x+vx*R_*j,YC+R_*1.75+vy*R_*1.05*j,z+vz*R_*j);B.n.push(vx,vy,vz);B.u.push(0,0);B.k.push(k[0]*(.85+vy*.15),k[1]*(.85+vy*.15),k[2]*(.85+vy*.15));}
    for(let i=0;i<ICO.length/3;i+=3)B.i.push(o+i,o+i+1,o+i+2);}
}
// serra em volta do mundo (só pra ver, longe)
function montaSerra(){
  const N=56,S=2400/N,pos=[],cor=[],idx=[];let s=3;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  const ru=[];for(let i=0;i<=N;i++){ru.push([]);for(let j=0;j<=N;j++)ru[i].push(r());}
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){const x=-1200+i*S,z=-1200+j*S,d=Math.max(Math.abs(x),Math.abs(z));
    let h=d<WM-40?-.6:d<WM?lerp(-.6,YC-.05,(d-(WM-40))/40):YC-.05+Math.pow((d-WM)/500,1.4)*140*(.55+ru[i][j]*.7);
    pos.push(x,h,z);const g=clamp(h/140,0,1);cor.push(.42-g*.12+ru[i][j]*.05,.52-g*.12,.3-g*.05);}
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const a=j*(N+1)+i,b=a+1,c=a+N+1,d=c+1;idx.push(a,c,b,b,c,d);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(cor,3));g.setIndex(idx);g.computeVertexNormals();
  const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true}));m.matrixAutoUpdate=false;scene.add(m);SERRA=m;
}
let SERRA=null,BAIRROS_G=null;
function montaBairros(){
  texturas();LOTE={};
  montaRuas();montaLajes();montaPredios();montaLojasPredio();montaPostesArvores();
  const MAT={};for(const n of ['rua','asfalto','faixa','vaga','calcada','concreto','grama','terra','campo','jan','vid','terreo','casa','galp','telhado','telha'])MAT[n]=matB(n);
  for(const n of ['reboco','piso','prat'])MAT[n]=matB(n);
  MAT.metal=matB(null);MAT.copa=matB(null);MAT.agua=vazado(new THREE.MeshLambertMaterial({color:0x4f86a6}));
  MAT.vitrine=new THREE.MeshLambertMaterial({color:0xa9cddd,transparent:true,opacity:.3,depthWrite:false,vertexColors:true});MAT.luz=new THREE.MeshBasicMaterial({color:0xfffbea,vertexColors:true});
  const grp=new THREE.Group();BAIRROS_G=grp;
  for(let c=0;c<NCK*NCK;c++){const g=new THREE.Group(),cx=-WM+(c%NCK+.5)*CHK,cz=-WM+((c/NCK|0)+.5)*CHK;g.userData={cx,cz,r:CHK*.75+130};PEDACOS.push(g);grp.add(g);}
  for(const k in LOTE){const B=LOTE[k];if(!B.i.length)continue;const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(B.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(B.n,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(B.u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(B.k,3));
    g.setIndex(B.p.length/3>65535?new THREE.Uint32BufferAttribute(B.i,1):new THREE.Uint16BufferAttribute(B.i,1));g.computeBoundingSphere();
    const m=new THREE.Mesh(g,MAT[B.mat]);m.matrixAutoUpdate=false;PEDACOS[B.c].add(m);}
  LOTE={};scene.add(grp);montaSerra();
}
// pedaços longe da câmera não são desenhados
const _esf=new THREE.Sphere(),_frB=new THREE.Frustum(),_mB=new THREE.Matrix4();
function bairrosVisiveis(todos){
  if(!PEDACOS.length)return;cam.updateMatrixWorld();_mB.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);_frB.setFromProjectionMatrix(_mB);
  const lim=scene.fog.far+CHK;
  for(const g of PEDACOS){const u=g.userData;if(todos){g.visible=true;continue;}
    _esf.center.set(u.cx,30,u.cz);_esf.radius=u.r;g.visible=Math.hypot(u.cx-cam.position.x,u.cz-cam.position.z)<lim&&_frB.intersectsSphere(_esf);}
}

/* ===== pontos de calçada em baldes de 32 m: pra gente nascer perto e achar a calçada mais perto ===== */
const PB=32,NPB=Math.ceil(2*WM/PB);let PCX=null,PCZ=null,PCY=null,PBK=null;
function montaCalcadas(){
  const xs=[],zs=[],ys=[];
  for(let j=0;j<CALCF.length;j+=2){const x=CALCF[j],z=CALCF[j+1];if(bloqFora(x,z))continue;xs.push(x);zs.push(z);ys.push(YC);}
  PCX=Float32Array.from(xs);PCZ=Float32Array.from(zs);PCY=Float32Array.from(ys);
  const tmp=Array.from({length:NPB*NPB},()=>[]);
  for(let n=0;n<PCX.length;n++){const b=clamp(Math.floor((PCX[n]+WM)/PB),0,NPB-1)+clamp(Math.floor((PCZ[n]+WM)/PB),0,NPB-1)*NPB;tmp[b].push(n);}
  PBK=tmp.map(a=>Int32Array.from(a));
}
function calcadaAleatoria(px,pz,d0,d1){   // índice de um ponto de calçada entre d0 e d1 do jogador (ou -1)
  for(let t=0;t<10;t++){const a=Math.random()*TAU,d=d0+Math.random()*(d1-d0),x=px+Math.cos(a)*d,z=pz+Math.sin(a)*d;
    const bi=Math.floor((x+WM)/PB),bj=Math.floor((z+WM)/PB);if(bi<0||bj<0||bi>=NPB||bj>=NPB)continue;
    const L=PBK[bi+bj*NPB];if(!L.length)continue;const n=L[Math.random()*L.length|0],dd=Math.hypot(PCX[n]-px,PCZ[n]-pz);if(dd>=d0&&dd<=d1)return n;}
  return -1;
}
function calcadaPerto(x,z){
  const bi=clamp(Math.floor((x+WM)/PB),0,NPB-1),bj=clamp(Math.floor((z+WM)/PB),0,NPB-1);let best=-1,bd=1e18;
  for(let r=0;r<NPB;r++){
    for(let j=bj-r;j<=bj+r;j++)for(let i=bi-r;i<=bi+r;i++){if(i<0||j<0||i>=NPB||j>=NPB||Math.max(Math.abs(i-bi),Math.abs(j-bj))!==r)continue;
      for(const n of PBK[i+j*NPB]){const d=(PCX[n]-x)**2+(PCZ[n]-z)**2;if(d<bd){bd=d;best=n;}}}
    if(best>=0&&Math.sqrt(bd)<r*PB)break;}
  return best<0?{x,z,y:piso(x,z)}:{x:PCX[best],z:PCZ[best],y:PCY[best]};
}
