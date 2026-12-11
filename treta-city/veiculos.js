'use strict';
/* TRETA CITY: carros e moto (montagem, física, trânsito e viaturas da polícia) */
const VEIC=[],VGEO={};
const MAT_CORPO=new THREE.MeshLambertMaterial({vertexColors:true});
const MAT_VIDRO=new THREE.MeshPhongMaterial({color:0x1c2a33,transparent:true,opacity:.62,shininess:90,specular:0x99aabb,depthWrite:false});
const MAT_PNEU=new THREE.MeshLambertMaterial({color:0x1b1b1d});
const MAT_QUEIMADO=new THREE.MeshLambertMaterial({color:0x221f1d});
const CORES=[0xe9e9e6,0x15161a,0x9aa1a8,0xb3121b,0x1d3f8f,0xe3b81c,0x2d6b3c,0x5a5f66,0x7a1f3d,0xd8620f,0x3fa1c9,0xc9c2b0];
const DIRIGE={ // aceleração, velocidade máxima (m/s), freio, giro do volante, ré
  esporte:{acel:8,vmax:31,freio:16,giro:.56,re:8,massa:1300},
  seda:{acel:6.5,vmax:27,freio:14,giro:.56,re:7,massa:1450},
  suv:{acel:6.2,vmax:27,freio:13,giro:.5,re:7,massa:2100},
  super:{acel:10,vmax:37,freio:18,giro:.52,re:8,massa:1350},
  moto:{acel:9,vmax:32,freio:15,giro:.62,re:2.5,massa:320},
};
const defVeic=id=>window.CARROS.list.find(c=>c.id===id);
function montaVeiculo(id,cor,tipo){
  const def=defVeic(id),geo=VGEO[id]||(VGEO[id]=Object.fromEntries(def.grupos.map(g=>[g.g,geoCores(g)])));
  const g=new THREE.Group(),corpo=new THREE.Group();g.add(corpo);g.rotation.order='YXZ';
  const pint=new THREE.MeshPhongMaterial({color:cor===undefined?new THREE.Color(def.cor[0],def.cor[1],def.cor[2]):cor,shininess:70,specular:0x555555});
  const ms=[];
  if(geo.corpo){const m=new THREE.Mesh(geo.corpo,MAT_CORPO);corpo.add(m);ms.push(m);}
  if(geo.pintura){const m=new THREE.Mesh(geo.pintura,pint);corpo.add(m);ms.push(m);}
  if(geo.vidro){const m=new THREE.Mesh(geo.vidro,MAT_VIDRO);m.renderOrder=1;corpo.add(m);}
  const rodas=[];
  def.rodas.forEach((r,i)=>{const gg=geo['roda'+i];if(!gg)return;const piv=new THREE.Group();piv.position.set(r.x,r.y,r.z);const m=new THREE.Mesh(gg,MAT_CORPO);piv.add(m);ms.push(m);
    if(def.pneu){const t=new THREE.Mesh(new THREE.TorusGeometry(r.r-.075,.075,8,22),MAT_PNEU);t.rotation.y=PI/2;m.add(t);}
    corpo.add(piv);rodas.push({piv,m,r:r.r,frente:def.tipo==='moto'?i===0:r.z>0});});
  const D=def,P=DIRIGE[D.tipo]||DIRIGE.seda,moto=D.tipo==='moto';
  const eixo=moto?Math.abs(D.rodas[0].z-D.rodas[1].z):Math.abs(D.rodas[0].z-D.rodas[2].z);
  const v={def,P,g,corpo,rodas,pint,ms,x:0,y:0,z:0,h:0,v:0,vl:0,vol:0,vy:0,pitch:0,roll:0,vida:moto?70:100,tipo:tipo||'parado',moto,eixo:Math.max(1.1,eixo),
    sombra:novaSombra(D.W*1.2,D.L*1.08,.55),ia:null,ocupado:false,luzes:null,fogo:0,queimado:false,preso:0,tQ:0,giroR:0};
  if(tipo==='viatura'&&!moto){const barra=new THREE.Group(),a=new THREE.Mesh(new THREE.BoxGeometry(.5,.12,.22),new THREE.MeshBasicMaterial({color:0xff2222})),b=new THREE.Mesh(new THREE.BoxGeometry(.5,.12,.22),new THREE.MeshBasicMaterial({color:0x2255ff}));
    a.position.x=.27;b.position.x=-.27;barra.add(a,b);barra.position.set(0,D.H+.02,-.3);corpo.add(barra);v.luzes=[a,b];}
  if(moto&&tipo==='viatura'){const a=new THREE.Mesh(new THREE.BoxGeometry(.09,.09,.09),new THREE.MeshBasicMaterial({color:0xff2222})),b=a.clone();b.material=new THREE.MeshBasicMaterial({color:0x2255ff});
    a.position.set(.16,1.12,.95);b.position.set(-.16,1.12,.95);corpo.add(a,b);v.luzes=[a,b];}
  scene.add(g);VEIC.push(v);return v;
}
function removeVeic(v){const i=VEIC.indexOf(v);if(i>=0)VEIC.splice(i,1);scene.remove(v.g);scene.remove(v.sombra);v.sombra.material.dispose();v.pint.dispose();}
function pintaVeic(v,cor){v.pint.color.setHex(cor);v.cor=cor;}
function poeVeic(v){v.g.position.set(v.x,v.y,v.z);v.g.rotation.set(v.pitch,v.h,v.roll);
  v.sombra.position.set(v.x,v.y+.05,v.z);v.sombra.rotation.y=v.h;}

/* ===== física (bicicleta de fliperama) ===== */
const PV=[[.95,1],[-.95,1],[.95,-1],[-.95,-1],[1,0],[-1,0],[0,1],[0,-1],[1,.5],[-1,.5],[1,-.5],[-1,-.5]];
function cabeVeic(v,x,z,h){const D=v.def,c=Math.cos(h),s=Math.sin(h),hw=(D.x1-D.x0)/2*.9,hl=(D.z1-D.z0)/2*.95,cx=(D.x1+D.x0)/2,cz=(D.z1+D.z0)/2,lim=v.y+.62;
  for(const [a,b] of PV){const lx=cx+a*hw,lz=cz+b*hl;if(alt(x+lx*c+lz*s,z-lx*s+lz*c)>lim)return false;}return true;}
const paraLocal=(v,x,z)=>{const dx=x-v.x,dz=z-v.z,c=Math.cos(v.h),s=Math.sin(v.h);return [dx*c-dz*s,dx*s+dz*c];};
const paraMundo=(v,lx,lz)=>{const c=Math.cos(v.h),s=Math.sin(v.h);return [v.x+lx*c+lz*s,v.z-lx*s+lz*c];};
function alturaVeic(v,dt,primeira){
  const D=v.def,W=[];for(const r of D.rodas){const [wx,wz]=paraMundo(v,r.x,r.z);W.push(Math.min(alt(wx,wz),v.y+.7));}
  let hf,hr,hl=0,hrr=0;if(v.moto){hf=W[0];hr=W[1];}else{hf=(W[0]+W[1])/2;hr=(W[2]+W[3])/2;hl=(W[0]+W[2])/2;hrr=(W[1]+W[3])/2;}
  const gy=Math.max((hf+hr)/2,Math.min(hf,hr));
  if(primeira){v.y=gy;}
  else if(gy>=v.y-.08){v.y+=(gy-v.y)*Math.min(1,dt*14);v.vy=0;}
  else{v.vy-=22*dt;v.y+=v.vy*dt;if(v.y<=gy){if(v.vy<-8)SFX.bate(.4);v.y=gy;v.vy=0;}}
  const pt=-Math.atan2(hf-hr,v.eixo),rl=v.moto?-Math.atan(clamp(v.v*v.giroR/9.8,-.9,.9)):Math.atan2(hl-hrr,Math.max(1,D.W*.8));
  v.pitch+=(clamp(pt,-.5,.5)-v.pitch)*Math.min(1,dt*(primeira?99:8));v.roll+=(clamp(rl,-.6,.6)-v.roll)*Math.min(1,dt*(primeira?99:6));
}
function fisicaVeic(v,dt,ac,st,fm){
  const P=v.P;if(v.queimado||v.fogo>0){ac=0;}
  const mx=P.giro/(1+Math.abs(v.v)/15);v.vol+=(st*mx-v.vol)*Math.min(1,dt*7);
  if(ac>0){if(v.v<-.4)v.v+=P.freio*ac*dt;else v.v+=P.acel*ac*Math.max(0,1-Math.max(0,v.v)/P.vmax)*dt;}
  else if(ac<0){if(v.v>.4)v.v-=P.freio*-ac*dt;else v.v=Math.max(-P.re,v.v+P.acel*.7*ac*dt);}
  else v.v-=Math.sign(v.v)*Math.min(Math.abs(v.v),(1+Math.abs(v.v)*.05)*dt);
  if(fm)v.v-=Math.sign(v.v)*Math.min(Math.abs(v.v),(v.ia?14:8)*dt);
  const yaw=v.v*Math.tan(v.vol)/v.eixo,h0=v.h;v.giroR=yaw;v.h+=yaw*dt;
  v.vl+=v.v*yaw*(fm?.28:.06)*dt;v.vl*=Math.exp(-(fm?1.6:8)*dt);
  if(!cabeVeic(v,v.x,v.z,v.h)){v.h=h0;}
  const fx=Math.sin(v.h),fz=Math.cos(v.h),vx=fx*v.v-fz*v.vl,vz=fz*v.v+fx*v.vl,nx=v.x+vx*dt,nz=v.z+vz*dt;
  if(cabeVeic(v,nx,nz,v.h)){v.x=nx;v.z=nz;}
  else{const imp=Math.hypot(v.v,v.vl);
    if(cabeVeic(v,nx,v.z,v.h)){v.x=nx;v.v*=.82;}else if(cabeVeic(v,v.x,nz,v.h)){v.z=nz;v.v*=.82;}else{v.v=-v.v*.25;}
    v.vl*=.3;
    if(imp>5){danoCarro(v,(imp-5)*2.2,v===PL.veic?PL:null);SFX.bate(clamp(imp/22,.15,1)*(v===PL.veic?1:volDist(v.x,v.z)));if(v===PL.veic)tremor(clamp(imp/25,.1,.6));}}
  alturaVeic(v,dt,false);
  for(const r of v.rodas){r.m.rotation.x+=v.v*dt/r.r;if(r.frente)r.piv.rotation.y=v.vol;}
}
// batida entre carros (cada carro vira 3 círculos; a moto, 2)
const _cA=[[0,0,0],[0,0,0],[0,0,0]],_cB=[[0,0,0],[0,0,0],[0,0,0]];
function circulos(v,out){const D=v.def,r=(D.x1-D.x0)/2*.95,hl=(D.z1-D.z0)/2,cz=(D.z1+D.z0)/2,cx=(D.x1+D.x0)/2,n=v.moto?2:3;
  for(let k=0;k<n;k++){const lz=cz+(n===3?(k-1)*(hl-r):(k?-1:1)*(hl-r)*.8),[wx,wz]=paraMundo(v,cx,lz);out[k][0]=wx;out[k][1]=wz;out[k][2]=r;}return n;}
function colisaoVeiculos(){
  for(let i=0;i<VEIC.length;i++){const a=VEIC[i];for(let j=i+1;j<VEIC.length;j++){const b=VEIC[j];
    if(Math.abs(a.x-b.x)>6||Math.abs(a.z-b.z)>6||Math.abs(a.y-b.y)>2)continue;
    const na=circulos(a,_cA),nb=circulos(b,_cB);
    for(let p=0;p<na;p++)for(let q=0;q<nb;q++){const A=_cA[p],B=_cB[q],dx=B[0]-A[0],dz=B[1]-A[1],d=Math.hypot(dx,dz),m=A[2]+B[2];if(d>=m||d<1e-4)continue;
      const nx=dx/d,nz=dz/d,pen=m-d,ma=a.P.massa,mb=b.P.massa,ka=mb/(ma+mb),kb=ma/(ma+mb);
      if(cabeVeic(a,a.x-nx*pen*ka,a.z-nz*pen*ka,a.h)){a.x-=nx*pen*ka;a.z-=nz*pen*ka;}
      if(cabeVeic(b,b.x+nx*pen*kb,b.z+nz*pen*kb,b.h)){b.x+=nx*pen*kb;b.z+=nz*pen*kb;}
      const fa=[Math.sin(a.h),Math.cos(a.h)],fb=[Math.sin(b.h),Math.cos(b.h)];
      let vax=fa[0]*a.v-fa[1]*a.vl,vaz=fa[1]*a.v+fa[0]*a.vl,vbx=fb[0]*b.v-fb[1]*b.vl,vbz=fb[1]*b.v+fb[0]*b.vl;
      const rel=(vbx-vax)*nx+(vbz-vaz)*nz;if(rel>=0)continue;
      const jj=-1.25*rel/(1/ma+1/mb);vax-=jj/ma*nx;vaz-=jj/ma*nz;vbx+=jj/mb*nx;vbz+=jj/mb*nz;
      a.v=vax*fa[0]+vaz*fa[1];a.vl=-vax*fa[1]+vaz*fa[0];b.v=vbx*fb[0]+vbz*fb[1];b.vl=-vbx*fb[1]+vbz*fb[0];
      const imp=-rel;if(imp>4){const quem=a===PL.veic||b===PL.veic?PL:null;danoCarro(a,(imp-4)*2.5,quem);danoCarro(b,(imp-4)*2.5,quem);
        const vol=(a===PL.veic||b===PL.veic)?1:volDist(a.x,a.z);SFX.bate(clamp(imp/20,.15,1)*vol);if(quem)tremor(clamp(imp/22,.1,.5));
        if(b.ia&&b.ia.modo==='transito')b.ia.bravo=3;if(a.ia&&a.ia.modo==='transito')a.ia.bravo=3;}
      break;}}}
}
// gente na frente do carro
function carroEm(x,z,y,r){for(const v of VEIC){if(Math.abs(v.x-x)>6||Math.abs(v.z-z)>6)continue;const D=v.def;if(y>v.y+D.H*.9||y<v.y-1.5)continue;
  const [lx,lz]=paraLocal(v,x,z);if(lx>D.x0-r&&lx<D.x1+r&&lz>D.z0-r&&lz<D.z1+r)return true;}return false;}
function carroTopo(x,z){let t=-99;for(const v of VEIC){if(Math.abs(v.x-x)>6||Math.abs(v.z-z)>6||v.moto)continue;const D=v.def,[lx,lz]=paraLocal(v,x,z);
  if(lx>D.x0+.15&&lx<D.x1-.15&&lz>D.z0+.3&&lz<D.z1-.3)t=Math.max(t,v.y+D.H*.92);}return t;}
function atropela(v){
  const sp=Math.abs(v.v),D=v.def;
  const lista=GENTE.slice();if(!PL.veic&&!PL.morto)lista.push(PL);
  for(const p of lista){if(p.veic||Math.abs(p.x-v.x)>6||Math.abs(p.z-v.z)>6||p.y>v.y+1.3||p.y<v.y-1.5)continue;
    const [lx,lz]=paraLocal(v,p.x,p.z),m=.28;
    // vai bater: o cidadão pula pro lado
    if(sp>5&&p.tipo==='civ'&&!p.morto&&p.est!=='foge'&&lx>D.x0-1.2&&lx<D.x1+1.2&&(v.v>0?lz>D.z1&&lz<D.z1+7:lz<D.z0&&lz>D.z0-7)){p.est='foge';p.fx=v.x;p.fz=v.z;p.tt=4;p.tr=0;}
    if(lx<D.x0-m||lx>D.x1+m||lz<D.z0-m||lz>D.z1+m)continue;
    if(sp>2.6&&!p.morto&&!p.voo){
      const fx=Math.sin(v.h),fz=Math.cos(v.h),dano=sp*4.6,quem=v===PL.veic?PL:null;
      p.voo=1;p.chao=false;p.vy=2.5+sp*.22;const lado=lx>(D.x0+D.x1)/2?1:-1;p.vx=fx*v.v*.75-fz*lado*1.5;p.vz=fz*v.v*.75+fx*lado*1.5;
      if(p===PL){if(v!==PL.veic){danoJogador(dano*.5,null);}}else{p.est='foge';ferePessoa(p,dano,quem,'carro',{x:fx,z:fz});}
      SFX.acerto();if(v===PL.veic||p===PL)tremor(.15);v.v*=.92;
    }else if(!p.voo){ // devagar: empurra pra fora
      const lado=lx>(D.x0+D.x1)/2?1:-1,ex=lado>0?D.x1+m+.02-lx:D.x0-m-.02-lx,[wx,wz]=paraMundo(v,lx+ex,lz);
      if(cabe(wx,wz,p.y,.55)&&!carroEmOutro(v,wx,wz,p.y)){p.x=wx;p.z=wz;}else{const ez=lz>(D.z0+D.z1)/2?D.z1+m+.02-lz:D.z0-m-.02-lz,[w2,z2]=paraMundo(v,lx,lz+ez);if(cabe(w2,z2,p.y,.55)){p.x=w2;p.z=z2;}}
    }}
}
function carroEmOutro(v0,x,z,y){for(const v of VEIC){if(v===v0)continue;const D=v.def,[lx,lz]=paraLocal(v,x,z);if(lx>D.x0-.3&&lx<D.x1+.3&&lz>D.z0-.3&&lz<D.z1+.3&&y<v.y+D.H)return true;}return false;}
// tiro, batida e fogo
function danoCarro(v,d,de){
  if(v.queimado||d<=0)return;v.vida-=d;if(de===PL)v.ultimo=PL;
  if(v.vida<=0&&v.fogo<=0){v.fogo=4.5;if(v===PL.veic)aviso('O CARRO VAI EXPLODIR! SAI DAÍ!',3);}
}
function explode(v){
  v.queimado=true;v.fogo=0;v.v=0;v.vl=0;
  for(let i=0;i<4;i++)fx('explosao',v.x+(Math.random()-.5)*2,v.y+.8+Math.random(),v.z+(Math.random()-.5)*2);
  for(let i=0;i<5;i++)fx('fumacaPreta',v.x,v.y+1.4,v.z);
  SFX.explosao(v.x,v.z);if(Math.hypot(v.x-PL.x,v.z-PL.z)<30)tremor(.7);
  v.ms.forEach(m=>{m.material=MAT_QUEIMADO;});if(v.luzes)v.luzes.forEach(l=>l.visible=false);
  const lista=GENTE.slice();if(!PL.morto)lista.push(PL);
  for(const p of lista){if(p.veic&&p.veic!==v)continue;const d=Math.hypot(p.x-v.x,p.z-v.z);if(d>7)continue;const k=1-d/7;
    if(p===PL&&PL.veic===v){saiDoCarro(true);danoJogador(999,null);continue;}
    if(!p.morto){p.voo=1;p.chao=false;p.vy=4+k*4;const a=Math.atan2(p.x-v.x,p.z-v.z);p.vx=Math.sin(a)*k*9;p.vz=Math.cos(a)*k*9;}
    ferePessoa(p,130*k,v.ultimo||null,'explosao',{x:p.x-v.x,z:p.z-v.z});}
  for(const o of VEIC){if(o===v)continue;const d=Math.hypot(o.x-v.x,o.z-v.z);if(d<8)danoCarro(o,60*(1-d/8),v.ultimo||null);}
  if(v.ocupado){v.ocupado=false;}
  if(v.ultimo===PL)crime('explosao',v.x,v.z);
  v.ia=null;v.tQ=0;
}
function efeitosVeic(v,dt){
  if(v.queimado){v.tQ+=dt;if(Math.random()<dt*(v.tQ<12?5:1.2))fx('fumacaPreta',v.x+(Math.random()-.5),v.y+1.2,v.z+(Math.random()-.5));return;}
  if(v.fogo>0){v.fogo-=dt;if(Math.random()<dt*14)fx('fogo',v.x+(Math.random()-.5)*1.4,v.y+.9,v.z+(Math.random()-.5)*2);if(Math.random()<dt*5)fx('fumacaPreta',v.x,v.y+1.4,v.z);if(v.fogo<=0)explode(v);return;}
  if(v.vida<35&&Math.random()<dt*(v.vida<18?9:4)){const D=v.def,[wx,wz]=paraMundo(v,0,D.z1*.75);fx('fumaca',wx,v.y+D.H*.7,wz);}
  if(v.luzes){const lig=(v.ocupado&&v.policia)||v===PL.veic,on=(G.t*6|0)%2;v.luzes[0].visible=!lig||on===0;v.luzes[1].visible=!lig||on===1;}
}

/* ===== trânsito e polícia de carro ===== */
function rotaFaixa(nos,lado){ // pontos da rota, deslocados pra faixa da direita
  const R=[];for(let i=0;i<nos.length;i++){const a=NOS[nos[Math.max(0,i-1)]],b=NOS[nos[Math.min(nos.length-1,i+1)]],dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz)||1,n=NOS[nos[i]];
    R.push([n.x-dz/L*lado,n.z+dx/L*lado]);}return R;}
function alvoRota(v,I,look){
  const R=I.rota;
  while(I.i<R.length-1){const a=R[I.i-1],b=R[I.i],dx=b[0]-a[0],dz=b[1]-a[1],t=((v.x-a[0])*dx+(v.z-a[1])*dz)/(dx*dx+dz*dz+1e-6);if(t>=1||Math.hypot(b[0]-v.x,b[1]-v.z)<3)I.i++;else break;}
  let px=v.x,pz=v.z,rest=look,i=I.i;
  while(i<R.length){const b=R[i],d=Math.hypot(b[0]-px,b[1]-pz);if(d>=rest)return [px+(b[0]-px)/d*rest,pz+(b[1]-pz)/d*rest,i];rest-=d;px=b[0];pz=b[1];i++;}
  return [px,pz,R.length];
}
function obstaculoFrente(v,dist){ // distância até algo na frente (carro, gente)
  const D=v.def,dir=v.v>=-.2?1:-1;let best=dist;
  const testa=(x,z,r,y)=>{if(Math.abs(y-v.y)>2)return;const [lx,lz]=paraLocal(v,x,z);if(Math.abs(lx)>D.W/2+r+.2)return;const f=dir>0?lz-D.z1:D.z0-lz;if(f>-.5&&f-r<best)best=Math.max(0,f-r);};
  for(const o of VEIC){if(o===v||Math.abs(o.x-v.x)>dist+6||Math.abs(o.z-v.z)>dist+6)continue;testa(o.x,o.z,o.def.W/2,o.y);}
  for(const p of GENTE){if(p.veic||Math.abs(p.x-v.x)>dist+5||Math.abs(p.z-v.z)>dist+5)continue;testa(p.x,p.z,.4,p.y);}
  if(!PL.veic&&!PL.morto)testa(PL.x,PL.z,.4,PL.y);
  return best;
}
function poeNaRota(v,rota){const a=rota[0],b=rota[1];v.x=a[0];v.z=a[1];v.h=Math.atan2(b[0]-a[0],b[1]-a[1]);v.v=0;v.vl=0;alturaVeic(v,0,true);}
function novaRotaTransito(v,de,ant){   // rota até uma ponta de rua ou um ponto longe; evita voltar por onde veio (ant)
  const n0=NOS[de],alvos=NOS.map((n,i)=>i).filter(i=>i!==de&&(NOS[i].borda||Math.hypot(NOS[i].x-n0.x,NOS[i].z-n0.z)>110));let r0=null;
  for(let k=0;k<8&&alvos.length;k++){const r=rotaNos(de,escolhe(alvos));if(!r||r.length<3)continue;if(ant===undefined||r[1]!==ant)return r;r0=r0||r;}
  return r0;
}
function iaVeic(v,dt){
  const I=v.ia;I.t=(I.t||0)+dt;
  if(I.modo==='transito'){
    if(I.bravo>0)I.bravo-=dt;
    // longe do jogador e fora da tela: volta pra perto dele
    if((I.lonT=(I.lonT||0)-dt)<=0){I.lonT=1;const px=PL.veic?PL.veic.x:PL.x,pz=PL.veic?PL.veic.z:PL.z;if(Math.hypot(v.x-px,v.z-pz)>190&&!naTela(v.x,v.y+1,v.z,4)){respawnTransito(v);return;}}
    let [tx,tz,ii]=alvoRota(v,I,5+Math.abs(v.v)*.55);
    // chegando no fim da rota: emenda outra a partir do último ponto (cidade sem rua sem saída)
    if(I.nos&&ii>=I.rota.length-1&&(I.extT=(I.extT||0)-dt)<=0){I.extT=1;const n=I.nos.length,r=novaRotaTransito(v,I.nos[n-1],I.nos[n-2]);
      if(r){const corta=Math.max(0,I.i-2),nos=I.nos.slice(corta).concat(r.slice(1));I.nos=nos;I.rota=rotaFaixa(nos,FAIXA);I.i-=corta;I.extT=0;[tx,tz,ii]=alvoRota(v,I,5+Math.abs(v.v)*.55);}}
    const st=clamp(angDif(v.h,Math.atan2(tx-v.x,tz-v.z))*2,-1,1);
    let va=9.5;const [fx2,fz2]=alvoRota(v,{rota:I.rota,i:I.i},16);const curva=Math.abs(angDif(v.h,Math.atan2(fx2-v.x,fz2-v.z)));va*=clamp(1.15-curva*.9,.35,1);
    const ob=obstaculoFrente(v,5+Math.abs(v.v)*1.5);if(ob<99)va=Math.min(va,Math.max(0,(ob-2.2)*1.3));
    const fim=ii>=I.rota.length&&Math.hypot(I.rota[I.rota.length-1][0]-v.x,I.rota[I.rota.length-1][1]-v.z)<7;
    if(fim){va=0;if(!naTela(v.x,v.y+1,v.z,4)||Math.hypot(v.x-PL.x,v.z-PL.z)>60){respawnTransito(v);return;}}
    if(va<.5&&ob<6&&!fim){I.parado=(I.parado||0)+dt;if(I.parado>2.5&&Math.random()<dt*.6&&Math.hypot(v.x-PL.x,v.z-PL.z)<30)SFX.buzina();}else I.parado=0;
    if(I.re>0){I.re-=dt;fisicaVeic(v,dt,-.7,-st,false);return;}
    if(va>3&&Math.abs(v.v)<.4){I.preso=(I.preso||0)+dt;if(I.preso>2.5){I.re=1.4;I.preso=0;I.travou=(I.travou||0)+1;if(I.travou>3&&!naTela(v.x,v.y+1,v.z,4)){respawnTransito(v);return;}}}else I.preso=0;
    fisicaVeic(v,dt,clamp((va-v.v)*.5,-1,1),st,va<.3&&Math.abs(v.v)<1.5);
    return;}
  if(I.modo==='persegue'){
    const alvoV=PL.veic,ax=alvoV?alvoV.x:PL.x,az=alvoV?alvoV.z:PL.z,d=Math.hypot(ax-v.x,az-v.z);
    if(PROC.nivel===0||PL.morto){I.modo='para';return;}
    if((I.vt=(I.vt||0)-dt)<=0){I.vt=.4;I.ve=d<40&&enxerga(v.x,v.y+1.2,v.z,ax,(alvoV?alvoV.y:PL.y)+1,az);}
    let tx,tz;
    if(I.ve&&d<36){tx=ax+(alvoV?Math.sin(alvoV.h)*alvoV.v*.4:0);tz=az+(alvoV?Math.cos(alvoV.h)*alvoV.v*.4:0);}
    else{if((I.rt=(I.rt||0)-dt)<=0||!I.rota){I.rt=2;const r=rotaNos(noPerto(v.x,v.z),noPerto(ax,az));if(r&&r.length>1){I.rota=rotaFaixa(r,0);I.rota.unshift([v.x,v.z]);I.i=1;}}
      if(I.rota){const a=alvoRota(v,I,6+Math.abs(v.v)*.5);tx=a[0];tz=a[1];if(a[2]>=I.rota.length){tx=ax;tz=az;}}else{tx=ax;tz=az;}}
    const st=clamp(angDif(v.h,Math.atan2(tx-v.x,tz-v.z))*2.2,-1,1);
    let va=v.moto?20:22;if(d<28)va=Math.min(va,Math.max(2,d-6));
    const ob=obstaculoFrente(v,4+Math.abs(v.v)*1.2);if(ob<99&&!(alvoV&&d<9))va=Math.min(va,Math.max(0,(ob-1.5)*1.6));
    if(I.re>0){I.re-=dt;fisicaVeic(v,dt,-.8,-st,false);}
    else{if(va>3&&Math.abs(v.v)<.5){I.preso=(I.preso||0)+dt;if(I.preso>2){I.re=1.2;I.preso=0;I.travou=(I.travou||0)+1;}}else I.preso=0;
      fisicaVeic(v,dt,clamp((va-v.v)*.4,-1,1),st,false);}
    if((d<(v.moto?11:13)&&Math.abs(v.v)<4)||I.travou>4||(d<20&&I.t>40))desembarca(v);
    return;}
  // parado (polícia já desceu ou acabou a perseguição)
  fisicaVeic(v,dt,0,0,true);
}
function desembarca(v){
  const n=v.moto?1:2,D=v.def;v.ia={modo:'para'};v.ocupado=false;
  for(let k=0;k<n;k++){const lado=k?-1:1;let [x,z]=paraMundo(v,lado>0?D.x1+.7:D.x0-.7,.3);if(!cabe(x,z,v.y,.8)){[x,z]=paraMundo(v,0,D.z0-1);}
    const p=criaPolicial(x,z);p.y=chaoEm(x,z);}
  SFX.porta();
}
function respawnTransito(v){
  // nasce numa ponta de rua longe do jogador e fora da tela
  const px=PL.veic?PL.veic.x:PL.x,pz=PL.veic?PL.veic.z:PL.z;
  const cand=NOS.map((n,i)=>i).filter(i=>{const n=NOS[i],d=Math.hypot(n.x-px,n.z-pz);return d>55&&d<150&&!naTela(n.x,1,n.z,6);});
  for(let k=0;k<8&&cand.length;k++){const de=escolhe(cand),r=novaRotaTransito(v,de);if(!r)continue;const rota=rotaFaixa(r,FAIXA);
    // não nasce em cima de outro carro
    if(VEIC.some(o=>o!==v&&Math.hypot(o.x-rota[0][0],o.z-rota[0][1])<7))continue;
    v.ia={modo:'transito',rota,nos:r,i:1};v.ocupado=true;poeNaRota(v,rota);v.vida=v.moto?70:100;return true;}
  v.g.visible=false;v.ia={modo:'espera'};return false;
}
function novoTransito(){
  const ids=['seda','suv','cupe','conversivel','turbo','seda','suv','caspita','touro','flecha'];
  const v=montaVeiculo(escolhe(ids),escolhe(CORES),'transito');
  if(!respawnTransito(v)){removeVeic(v);return null;}return v;
}
function novaViatura(moto){
  const px=PL.veic?PL.veic.x:PL.x,pz=PL.veic?PL.veic.z:PL.z;
  const cand=NOS.map((n,i)=>i).filter(i=>{const n=NOS[i],d=Math.hypot(n.x-px,n.z-pz);return d>50&&d<130&&!naTela(n.x,1,n.z,6);});
  if(!cand.length)return null;
  const de=escolhe(cand),r=rotaNos(de,noPerto(px,pz));if(!r||r.length<2)return null;
  const rota=rotaFaixa(r,0);if(VEIC.some(o=>Math.hypot(o.x-rota[0][0],o.z-rota[0][1])<7))return null;
  const v=montaVeiculo(moto?'moto':escolhe(['seda','suv']),moto?undefined:0xf2f2ee,'viatura');
  v.ia={modo:'persegue',rota,i:1};v.ocupado=true;v.policia=true;poeNaRota(v,rota);v.v=8;return v;
}
function atualizaVeiculos(dt){
  for(let i=VEIC.length-1;i>=0;i--){const v=VEIC[i];
    if(v.ia&&v.ia.modo==='espera'){if((v.ia.t=(v.ia.t||0)+dt)>2){v.ia.t=0;if(respawnTransito(v))v.g.visible=true;}continue;}
    if(v===PL.veic){}
    else if(v.ia&&v.ocupado&&!v.queimado)iaVeic(v,dt);
    else if(Math.abs(v.v)>.01||Math.abs(v.vl)>.01||v.vy!==0)fisicaVeic(v,dt,0,0,true);
    efeitosVeic(v,dt);if(Math.abs(v.v)>.5)atropela(v);
    poeVeic(v);}
  colisaoVeiculos();
}
