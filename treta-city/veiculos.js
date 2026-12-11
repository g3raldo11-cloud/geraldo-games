'use strict';
/* TRETA CITY: carros e moto (montagem, física no estilo do NIGHTMARE Club, batidas, trânsito e viaturas da polícia) */
const VEIC=[],VGEO={},VTEX={};
const MAT_CORPO=new THREE.MeshLambertMaterial({vertexColors:true});
const MAT_VIDRO=new THREE.MeshPhongMaterial({color:0x1c2a33,transparent:true,opacity:.62,shininess:90,specular:0x99aabb,depthWrite:false});
const MAT_PNEU=new THREE.MeshLambertMaterial({color:0x1b1b1d});
const MAT_QUEIMADO=new THREE.MeshLambertMaterial({color:0x221f1d});
const CORES=[0xe9e9e6,0x15161a,0x9aa1a8,0xb3121b,0x1d3f8f,0xe3b81c,0x2d6b3c,0x5a5f66,0x7a1f3d,0xd8620f,0x3fa1c9,0xc9c2b0];
// acel. (m/s²), máxima (m/s), volante, aderência, aderência acelerando na curva (é aí que derrapa), ré, massa, som do motor (base e subida)
const DIRIGE={
  esporte:{acc:15,top:50,steer:2.7,grip:7.6,dg:3.1,re:9,massa:1300,sb:34,sm:75},
  seda:{acc:11,top:42,steer:2.5,grip:7.2,dg:3.6,re:8,massa:1450,sb:30,sm:62},
  suv:{acc:10,top:40,steer:2.3,grip:6.6,dg:3.4,re:8,massa:2100,sb:26,sm:58},
  super:{acc:19,top:62,steer:2.6,grip:8.2,dg:3.1,re:9,massa:1350,sb:32,sm:88},
  drift:{acc:15,top:52,steer:3,grip:7,dg:2.7,re:9,massa:1250,sb:44,sm:70},     // Faísca
  gt:{acc:20,top:66,steer:2.5,grip:7.8,dg:3,re:9,massa:1400,sb:30,sm:85},      // Tufão
  moto:{acc:16,top:50,steer:2.9,grip:9,dg:5,re:3,massa:320,sb:52,sm:110},
};
const defVeic=id=>window.CARROS.list.find(c=>c.id===id);
// carro com textura (Faísca e Tufão): uv no lugar da cor por vértice
function geoTex(o){
  const n=o.nv,D=MeshoptDecoder,bi=o.b||2,pos=new Uint8Array(n*8),nrm=new Uint8Array(n*4),uv=new Uint8Array(n*4),idx=new Uint8Array(o.ni*bi);
  D.decodeVertexBuffer(pos,n,8,b64u(o.p));D.decodeVertexBuffer(nrm,n,4,b64u(o.n));D.decodeVertexBuffer(uv,n,4,b64u(o.u));D.decodeIndexBuffer(idx,o.ni,bi,b64u(o.i));
  const q=new Int16Array(pos.buffer),P=new Float32Array(n*3);for(let i=0;i<n;i++){P[i*3]=q[i*4]/1e4;P[i*3+1]=q[i*4+1]/1e4;P[i*3+2]=q[i*4+2]/1e4;}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));
  g.setAttribute('normal',new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(nrm.buffer),4),3,0,true));
  g.setAttribute('uv',new THREE.BufferAttribute(new Uint16Array(uv.buffer),2,true));
  g.setIndex(new THREE.BufferAttribute(bi===4?new Uint32Array(idx.buffer):new Uint16Array(idx.buffer),1));g.computeBoundingSphere();return g;}
// pintura do carro de textura: troca a cor da lataria (a cor-chave da textura) pela tinta, mantendo o claro e escuro
function matTex(def){
  let t=VTEX[def.id];if(!t){const im=new Image();t=VTEX[def.id]=new THREE.Texture(im);t.flipY=false;t.anisotropy=4;im.onload=()=>{t.needsUpdate=true;};im.src=def.tex;}
  const U={uKey:{value:new THREE.Color(def.cor[0],def.cor[1],def.cor[2])},uPaint:{value:new THREE.Color(1,1,1)},uOn:{value:0}};
  const m=new THREE.MeshPhongMaterial({map:t,shininess:70,specular:0x444444});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);s.fragmentShader='uniform vec3 uKey,uPaint;uniform float uOn;\n'+s.fragmentShader.replace('#include <map_fragment>',
    `#ifdef USE_MAP
      vec4 tc=texture2D(map,vUv);
      if(uOn>.5){float lk=dot(uKey,vec3(.299,.587,.114))+.03,lt=dot(tc.rgb,vec3(.299,.587,.114));
        tc.rgb=mix(uPaint*clamp(lt/lk,0.,1.5),tc.rgb,smoothstep(.13,.26,distance(tc.rgb,uKey)));}
      diffuseColor*=tc;
    #endif`);};
  m.customProgramCacheKey=()=>'pintaTex';m.userData.U=U;return m;
}
function montaVeiculo(id,cor,tipo){
  const def=defVeic(id),geo=VGEO[id]||(VGEO[id]=Object.fromEntries(def.grupos.map(g=>[g.g,g.u?geoTex(g):geoCores(g)])));
  const g=new THREE.Group(),corpo=new THREE.Group();g.add(corpo);g.rotation.order='YXZ';
  const tex=!!geo.textura,pint=tex?matTex(def):new THREE.MeshPhongMaterial({color:cor===undefined?new THREE.Color(def.cor[0],def.cor[1],def.cor[2]):cor,shininess:70,specular:0x555555});
  const ms=[];
  if(geo.corpo){const m=new THREE.Mesh(geo.corpo,MAT_CORPO);corpo.add(m);ms.push(m);}
  if(geo.pintura){const m=new THREE.Mesh(geo.pintura,pint);corpo.add(m);ms.push(m);}
  if(geo.textura){const m=new THREE.Mesh(geo.textura,pint);corpo.add(m);ms.push(m);}
  if(geo.vidro){const m=new THREE.Mesh(geo.vidro,MAT_VIDRO);m.renderOrder=1;corpo.add(m);}
  const rodas=[];
  def.rodas.forEach((r,i)=>{const gg=geo['roda'+i];if(!gg)return;const piv=new THREE.Group();piv.position.set(r.x,r.y,r.z);const m=new THREE.Mesh(gg,MAT_CORPO);piv.add(m);ms.push(m);
    if(def.pneu){const t=new THREE.Mesh(new THREE.TorusGeometry(r.r-.075,.075,8,22),MAT_PNEU);t.rotation.y=PI/2;m.add(t);}
    g.add(piv);rodas.push({piv,m,r:r.r,x:r.x,z:r.z,frente:def.tipo==='moto'?i===0:r.z>0});});   // rodas no carro (a carroceria balança por cima)
  const D=def,P=DIRIGE[D.tipo]||DIRIGE.seda,moto=D.tipo==='moto';
  const eixo=moto?Math.abs(D.rodas[0].z-D.rodas[1].z):Math.abs(D.rodas[0].z-D.rodas[2].z);
  const v={def,P,g,corpo,rodas,pint,tex,ms,cor,x:0,y:0,z:0,h:0,v:0,vl:0,vol:0,vy:0,wy:0,pitch:0,roll:0,vida:moto?70:100,tipo:tipo||'parado',moto,eixo:Math.max(1.1,eixo),
    sombra:novaSombra(D.W*1.2,D.L*1.08,.55),ia:null,ocupado:false,luzes:null,fogo:0,queimado:false,preso:0,tQ:0,giroR:0,af:0,sO:0,sV:0,bP:0,bR:0,mk:null,I:(D.L*D.L+D.W*D.W)/12*P.massa};
  if(tex&&cor!==undefined)pintaVeic(v,cor);
  if(tipo==='viatura'&&!moto){const barra=new THREE.Group(),a=new THREE.Mesh(new THREE.BoxGeometry(.5,.12,.22),new THREE.MeshBasicMaterial({color:0xff2222})),b=new THREE.Mesh(new THREE.BoxGeometry(.5,.12,.22),new THREE.MeshBasicMaterial({color:0x2255ff}));
    a.position.x=.27;b.position.x=-.27;barra.add(a,b);barra.position.set(0,D.H+.02,-.3);corpo.add(barra);v.luzes=[a,b];}
  if(moto&&tipo==='viatura'){const a=new THREE.Mesh(new THREE.BoxGeometry(.09,.09,.09),new THREE.MeshBasicMaterial({color:0xff2222})),b=a.clone();b.material=new THREE.MeshBasicMaterial({color:0x2255ff});
    a.position.set(.16,1.12,.95);b.position.set(-.16,1.12,.95);corpo.add(a,b);v.luzes=[a,b];}
  scene.add(g);VEIC.push(v);return v;
}
function removeVeic(v){const i=VEIC.indexOf(v);if(i>=0)VEIC.splice(i,1);scene.remove(v.g);scene.remove(v.sombra);v.sombra.material.dispose();v.pint.dispose();}
function pintaVeic(v,cor){if(v.tex){const U=v.pint.userData.U;U.uPaint.value.setHex(cor);U.uOn.value=1;}else v.pint.color.setHex(cor);v.cor=cor;}
function poeVeic(v){v.g.position.set(v.x,v.y,v.z);v.g.rotation.set(v.pitch,v.h,v.roll);
  v.corpo.rotation.set(v.bP,0,v.bR);v.corpo.position.y=v.sO;
  v.sombra.position.set(v.x,v.y+.05,v.z);v.sombra.rotation.y=v.h;}

/* ===== física: o carro tem velocidade de verdade (pra frente e de lado) e derrapa quando a roda de trás perde aderência ===== */
const PV=[[.95,1],[-.95,1],[.95,-1],[-.95,-1],[1,0],[-1,0],[0,1],[0,-1],[1,.5],[-1,.5],[1,-.5],[-1,-.5]];
const _pb=[0,0,0,0];
// pra que lado se sai da parede num ponto (as paredes do mapa são retas em x e z); parede fina: sai pro lado do centro do carro
function saidaParede(x,z,lim,ox,oz){for(const d of [.25,.6,1.2]){const px=alt(x+d,z)<=lim,mx=alt(x-d,z)<=lim,pz=alt(x,z+d)<=lim,mz=alt(x,z-d)<=lim;
  const a=px&&mx?-Math.sign(ox):px?1:mx?-1:0,b=pz&&mz?-Math.sign(oz):pz?1:mz?-1:0;if(a||b)return [a,b];}return [0,0];}
function pontosBate(v,x,z,h,out){   // pontos do contorno do carro que entram em parede; out: soma de onde estão (em relação ao centro) e soma das saídas
  const D=v.def,c=Math.cos(h),s=Math.sin(h),hw=(D.x1-D.x0)/2*.9,hl=(D.z1-D.z0)/2*.95,cx=(D.x1+D.x0)/2,cz=(D.z1+D.z0)/2,lim=v.y+.62;let n=0,sx=0,sz=0,nx=0,nz=0;
  for(const [a,b] of PV){const lx=cx+a*hw,lz=cz+b*hl,ox=lx*c+lz*s,oz=-lx*s+lz*c;if(alt(x+ox,z+oz)>lim){n++;sx+=ox;sz+=oz;if(out){const e=saidaParede(x+ox,z+oz,lim,ox,oz);nx+=e[0];nz+=e[1];}}}
  if(out){out[0]=sx;out[1]=sz;out[2]=nx;out[3]=nz;}return n;}
const cabeVeic=(v,x,z,h)=>pontosBate(v,x,z,h,null)===0;
const paraLocal=(v,x,z)=>{const dx=x-v.x,dz=z-v.z,c=Math.cos(v.h),s=Math.sin(v.h);return [dx*c-dz*s,dx*s+dz*c];};
const paraMundo=(v,lx,lz)=>{const c=Math.cos(v.h),s=Math.sin(v.h);return [v.x+lx*c+lz*s,v.z-lx*s+lz*c];};
function alturaVeic(v,dt,primeira){
  const D=v.def,W=[];for(const r of D.rodas){const [wx,wz]=paraMundo(v,r.x,r.z);W.push(Math.min(alt(wx,wz),v.y+.7));}
  let hf,hr,hl=0,hrr=0;if(v.moto){hf=W[0];hr=W[1];}else{hf=(W[0]+W[1])/2;hr=(W[2]+W[3])/2;hl=(W[0]+W[2])/2;hrr=(W[1]+W[3])/2;}
  const gy=Math.max((hf+hr)/2,Math.min(hf,hr));
  if(primeira){v.y=gy;}
  else if(gy>=v.y-.08){if(gy>v.y+.12)v.sV=Math.min(v.sV,-(gy-v.y)*2.5);v.y+=(gy-v.y)*Math.min(1,dt*14);v.vy=0;}   // subiu o meio-fio: a suspensão sente
  else{v.vy-=24*dt;v.y+=v.vy*dt;if(v.y<=gy){if(v.vy<-8)SFX.bate(.4);v.sV+=Math.max(v.vy,-8)*.15;v.y=gy;v.vy=0;}}
  const pt=-Math.atan2(hf-hr,v.eixo),rl=v.moto?-Math.atan(clamp(v.v*v.giroR/9.8,-.9,.9)):Math.atan2(hl-hrr,Math.max(1,D.W*.8));
  v.pitch+=(clamp(pt,-.5,.5)-v.pitch)*Math.min(1,dt*(primeira?99:8));v.roll+=(clamp(rl,-.6,.6)-v.roll)*Math.min(1,dt*(primeira?99:6));
}
// ac: acelerador (+) ou freio/ré (−), st: volante (+ esquerda), fm: freio de mão (true) ou carro parado com as rodas travadas (2)
function fisicaVeic(v,dt,ac,st,fm){
  const P=v.P,trav=fm===2;if(trav)fm=false;if(v.queimado||v.fogo>0)ac=Math.min(ac,0);
  v.vol+=(clamp(st,-1,1)-v.vol)*Math.min(1,dt*8);
  let fx=Math.sin(v.h),fz=Math.cos(v.h);
  let wx=fx*v.v+fz*v.vl,wz=fz*v.v-fx*v.vl;            // velocidade no mundo (vl: de lado, pra esquerda do carro)
  const sp=Math.hypot(wx,wz),v0=v.v;
  // virar: rápido em baixa, mais calmo em alta; com freio de mão gira mais
  const rate=v.vol*P.steer/(1+sp/20)*Math.min(1,sp/5)*(v.v<-.3?-1:1)*(fm?1.6:1);v.giroR=rate;
  const h0=v.h;v.h+=(rate+v.wy)*dt;v.wy*=Math.exp(-3.5*dt);
  if(!cabeVeic(v,v.x,v.z,v.h)&&cabeVeic(v,v.x,v.z,h0)){v.h=h0;v.wy=0;}
  fx=Math.sin(v.h);fz=Math.cos(v.h);
  let vf=wx*fx+wz*fz,vl=wx*fz-wz*fx;
  const gas=ac>0?ac:0,fr=ac<0?-ac:0;
  if(gas>0)vf+=(vf<0?30:P.acc*(1-Math.min(Math.max(vf,0)/P.top,1)))*gas*dt;
  else if(fr>0){if(vf>.5)vf-=22*fr*dt;else vf=Math.max(-P.re,vf-9*fr*dt);}
  else vf-=Math.sign(vf)*Math.min(Math.abs(vf),2*dt);
  vf-=Math.sign(vf)*Math.min(Math.abs(vf),(.5+vf*vf*.0015)*dt);   // ar e rolamento
  if(fm)vf-=vf*.6*dt;
  if(trav)vf-=Math.sign(vf)*Math.min(Math.abs(vf),9*dt);
  let grip=trav?5:fm?1.2:P.grip;if(gas>.5&&vf>14&&Math.abs(v.vol)>.55)grip=P.dg;if(Math.abs(vl)>9)grip*=.6;
  vl*=Math.exp(-grip*dt);
  v.v=vf;v.vl=vl;v.af=dt>0?(vf-v0)/dt:0;
  wx=fx*vf+fz*vl;wz=fz*vf-fx*vl;
  // andar e bater na parede: empurrão (com giro) no ponto que bateu
  const nx=v.x+wx*dt,nz=v.z+wz*dt,n=pontosBate(v,nx,nz,v.h,_pb);
  if(n===0){v.x=nx;v.z=nz;}
  else{let Nx=_pb[2],Nz=_pb[3],L=Math.hypot(Nx,Nz);if(L<1e-3){Nx=-_pb[0];Nz=-_pb[1];L=Math.hypot(Nx,Nz);}if(L<1e-3){Nx=-wx;Nz=-wz;L=Math.hypot(Nx,Nz)||1;}Nx/=L;Nz/=L;
    const rx=_pb[0]/n,rz=_pb[1]/n,om=v.giroR+v.wy,pvx=wx+om*rz,pvz=wz-om*rx,vn=pvx*Nx+pvz*Nz;
    if(vn<0){const k=Nx*rz-Nz*rx,J=-1.3*vn/(1/P.massa+k*k/v.I);wx+=J/P.massa*Nx;wz+=J/P.massa*Nz;v.wy+=J*k/v.I*.6;
      const tx=-Nz,tz=Nx,vt=(wx+om*rz)*tx+(wz-om*rx)*tz,dvt=Math.sign(vt)*Math.min(Math.abs(vt),.3*J/P.massa);wx-=tx*dvt;wz-=tz*dvt;
      const imp=-vn;if(imp>5){danoCarro(v,(imp-5)*2.2,v===PL.veic?PL:null);SFX.bate(clamp(imp/22,.15,1)*(v===PL.veic?1:volDist(v.x,v.z)));if(v===PL.veic)tremor(clamp(imp/25,.1,.6));v.sV-=imp*.05;}}
    // sai de dentro da parede pelo lado do empurrão
    if(cabeVeic(v,v.x+wx*dt,v.z+wz*dt,v.h)){v.x+=wx*dt;v.z+=wz*dt;}
    else if(!cabeVeic(v,v.x,v.z,v.h)){for(let s=.1;s<=1.2;s+=.1)if(cabeVeic(v,v.x+Nx*s,v.z+Nz*s,v.h)){v.x+=Nx*s;v.z+=Nz*s;break;}}
    v.v=wx*fx+wz*fz;v.vl=wx*fz-wz*fx;}
  alturaVeic(v,dt,false);
  // carroceria: mola, empina na arrancada, abaixa a frente na freada, inclina na curva
  v.sV+=(-110*v.sO-11*v.sV)*dt;v.sO+=v.sV*dt;
  const yr=v.giroR*Math.hypot(v.v,v.vl);
  v.bP+=(-clamp(v.af*.004,-.09,.09)-v.bP)*Math.min(1,dt*6);v.bR+=((v.moto?0:clamp(yr*.0035*(1+Math.abs(v.vl)*.05),-.1,.1))-v.bR)*Math.min(1,dt*6);
  for(const r of v.rodas){r.m.rotation.x+=v.v*dt/r.r;if(r.frente)r.piv.rotation.y=v.vol*(v.moto?.35:.45);}
  marcasPneu(v,dt);
}
// marcas de pneu no chão quando derrapa ou trava
const MARCAS=(()=>{const n=500,g=new THREE.PlaneGeometry(.24,1).rotateX(-PI/2),m=new THREE.InstancedMesh(g,new THREE.MeshBasicMaterial({color:0x151517,transparent:true,opacity:.55,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-8}),n);
  m.frustumCulled=false;m.renderOrder=1;const M=new THREE.Matrix4();M.makeScale(0,0,0);for(let i=0;i<n;i++)m.setMatrixAt(i,M);scene.add(m);return {m,n,i:0};})();
const _mq=new THREE.Quaternion(),_mv=new THREE.Vector3(),_ms=new THREE.Vector3(1,1,1),_mm=new THREE.Matrix4(),_my=new THREE.Vector3(0,1,0);
function marcasPneu(v,dt){   // cada marca liga o ponto anterior da roda ao ponto atual (fica uma faixa contínua)
  const sp=Math.hypot(v.v,v.vl),freando=v===PL.veic&&IN.freio&&sp>6;
  if((!(Math.abs(v.vl)>3&&sp>8)&&!freando)||Math.abs(v.x-cam.position.x)>90||Math.abs(v.z-cam.position.z)>90){v.mk=null;return;}
  const D=v.def,rs=v.moto?[D.rodas[1]]:[D.rodas[2],D.rodas[3]];
  if(!v.mk){v.mk=rs.map(r=>paraMundo(v,r.x,r.z));return;}
  const p0=paraMundo(v,rs[0].x,rs[0].z);if(Math.hypot(p0[0]-v.mk[0][0],p0[1]-v.mk[0][1])<.6)return;
  rs.forEach((r,k)=>{const [x,z]=paraMundo(v,r.x,r.z),[a,b]=v.mk[k],dx=x-a,dz=z-b,L=Math.hypot(dx,dz);
    if(L<4){const mx=(x+a)/2,mz=(z+b)/2;_mq.setFromAxisAngle(_my,Math.atan2(dx,dz));_mv.set(mx,piso(mx,mz)+.03,mz);_ms.set(1,1,L+.06);_mm.compose(_mv,_mq,_ms);
      MARCAS.m.setMatrixAt(MARCAS.i,_mm);MARCAS.i=(MARCAS.i+1)%MARCAS.n;}
    v.mk[k]=[x,z];});
  MARCAS.m.instanceMatrix.needsUpdate=true;
}
// som do motor (duas ondas, com marchas) e o pneu cantando
const MARCH_HI=[12,22,32,42,54,68],MARCH_LO=[0,12,22,32,42,54];
function marchaRpm(v,gas){const a=Math.abs(v.v);let g=0;while(g<MARCH_HI.length-1&&a>=MARCH_HI[g])g++;return [g+1,clamp((a-MARCH_LO[g])/(MARCH_HI[g]-MARCH_LO[g]),0,1)*.85+(gas?.15:.05)];}
function somCarro(v,gas){const [g,rpm]=marchaRpm(v,gas),sp=Math.hypot(v.v,v.vl),sq=sp>5?Math.min(.08,Math.max(0,Math.abs(v.vl)-1.5)*.012):0;
  motorSom(rpm,true,v.P.sb+g*3,v.P.sm,gas?1:0,sq,800+sp*10);return [g,rpm];}

/* ===== batida entre carros: caixas giradas (separação por eixos), empurrão com giro no ponto da batida ===== */
const _A={},_B={};
function caixaCarro(v,o){const D=v.def,c=Math.cos(v.h),s=Math.sin(v.h),cx=(D.x1+D.x0)/2,cz=(D.z1+D.z0)/2;
  o.cx=v.x+cx*c+cz*s;o.cz=v.z-cx*s+cz*c;o.ux=c;o.uz=-s;o.wx=s;o.wz=c;o.hx=(D.x1-D.x0)/2*.94;o.hz=(D.z1-D.z0)/2*.97;return o;}
function cantos(o){const r=[];for(const a of [-1,1])for(const b of [-1,1])r.push([o.cx+o.ux*o.hx*a+o.wx*o.hz*b,o.cz+o.uz*o.hx*a+o.wz*o.hz*b]);return r;}
function colisaoVeiculos(){
  for(let i=0;i<VEIC.length;i++){const a=VEIC[i];if(!a.g.visible)continue;for(let j=i+1;j<VEIC.length;j++){const b=VEIC[j];if(!b.g.visible)continue;
    if(Math.abs(a.x-b.x)>7||Math.abs(a.z-b.z)>7||Math.abs(a.y-b.y)>2)continue;
    const A=caixaCarro(a,_A),B=caixaCarro(b,_B),dx=B.cx-A.cx,dz=B.cz-A.cz;let best=1e9,nx=0,nz=0,deA=true;
    for(const [ex,ez,doA] of [[A.ux,A.uz,true],[A.wx,A.wz,true],[B.ux,B.uz,false],[B.wx,B.wz,false]]){
      const rA=A.hx*Math.abs(A.ux*ex+A.uz*ez)+A.hz*Math.abs(A.wx*ex+A.wz*ez),rB=B.hx*Math.abs(B.ux*ex+B.uz*ez)+B.hz*Math.abs(B.wx*ex+B.wz*ez),d=dx*ex+dz*ez,ov=rA+rB-Math.abs(d);
      if(ov<=0){best=-1;break;}if(ov<best){best=ov;const sg=d<0?-1:1;nx=ex*sg;nz=ez*sg;deA=doA;}}
    if(best<=0)continue;
    // ponto da batida: a quina do outro carro que mais entrou
    let px,pz;{const C=cantos(deA?B:A);let m=1e9;for(const [cx,cz] of C){const t=(cx*nx+cz*nz)*(deA?1:-1);if(t<m){m=t;px=cx;pz=cz;}}}
    if(a.remoto&&b.remoto)continue;
    const ma=a.remoto?1e7:a.P.massa,mb=b.remoto?1e7:b.P.massa,ka=mb/(ma+mb),kb=ma/(ma+mb);
    // separa (quem não cabe não sai do lugar)
    const okA=!a.remoto&&cabeVeic(a,a.x-nx*best*ka,a.z-nz*best*ka,a.h),okB=!b.remoto&&cabeVeic(b,b.x+nx*best*kb,b.z+nz*best*kb,b.h);
    if(okA&&okB){a.x-=nx*best*ka;a.z-=nz*best*ka;b.x+=nx*best*kb;b.z+=nz*best*kb;}
    else if(okB){b.x+=nx*best;b.z+=nz*best;}else if(okA){a.x-=nx*best;a.z-=nz*best;}
    // empurrão no ponto da batida
    const fa=[Math.sin(a.h),Math.cos(a.h)],fb=[Math.sin(b.h),Math.cos(b.h)];
    let vax=fa[0]*a.v+fa[1]*a.vl,vaz=fa[1]*a.v-fa[0]*a.vl,vbx=fb[0]*b.v+fb[1]*b.vl,vbz=fb[1]*b.v-fb[0]*b.vl;
    const rax=px-a.x,raz=pz-a.z,rbx=px-b.x,rbz=pz-b.z,oa=a.giroR+a.wy,ob=b.giroR+b.wy;
    const rel=((vbx+ob*rbz)-(vax+oa*raz))*nx+((vbz-ob*rbx)-(vaz-oa*rax))*nz;if(rel>=0)continue;
    const kA=nx*raz-nz*rax,kB=nx*rbz-nz*rbx,iA=a.remoto?0:1/a.I,iB=b.remoto?0:1/b.I,J=-1.25*rel/(1/ma+1/mb+kA*kA*iA+kB*kB*iB);
    vax-=J/ma*nx;vaz-=J/ma*nz;vbx+=J/mb*nx;vbz+=J/mb*nz;a.wy-=J*kA*iA*.7;b.wy+=J*kB*iB*.7;
    if(!a.remoto){a.v=vax*fa[0]+vaz*fa[1];a.vl=vax*fa[1]-vaz*fa[0];}if(!b.remoto){b.v=vbx*fb[0]+vbz*fb[1];b.vl=vbx*fb[1]-vbz*fb[0];}
    const imp=-rel;a.sV-=imp*.04;b.sV-=imp*.04;
    if(imp>4){const quem=a===PL.veic||b===PL.veic?PL:null;if(!a.remoto)danoCarro(a,(imp-4)*2.5,quem);if(!b.remoto)danoCarro(b,(imp-4)*2.5,quem);
      const vol=(a===PL.veic||b===PL.veic)?1:volDist(a.x,a.z);SFX.bate(clamp(imp/20,.15,1)*vol);if(quem)tremor(clamp(imp/22,.1,.5));
      if(imp>7)fx('faisca',px,Math.max(a.y,b.y)+.6,pz);
      if(b.ia&&b.ia.modo==='transito')b.ia.bravo=3;if(a.ia&&a.ia.modo==='transito')a.ia.bravo=3;}}}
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
      if(p===PL){if(v!==PL.veic){if(v.remoto&&typeof netQuemBateu==='function')netQuemBateu(v);danoJogador(dano*.5,null);}}else{p.est='foge';ferePessoa(p,dano,quem,'carro',{x:fx,z:fz});}
      SFX.acerto();if(v===PL.veic||p===PL)tremor(.15);v.v*=.92;
    }else if(!p.voo){ // devagar: empurra pra fora
      const lado=lx>(D.x0+D.x1)/2?1:-1,ex=lado>0?D.x1+m+.02-lx:D.x0-m-.02-lx,[wx,wz]=paraMundo(v,lx+ex,lz);
      if(cabe(wx,wz,p.y,.55)&&!carroEmOutro(v,wx,wz,p.y)){p.x=wx;p.z=wz;}else{const ez=lz>(D.z0+D.z1)/2?D.z1+m+.02-lz:D.z0-m-.02-lz,[w2,z2]=paraMundo(v,lx,lz+ez);if(cabe(w2,z2,p.y,.55)){p.x=w2;p.z=z2;}}
    }}
}
function carroEmOutro(v0,x,z,y){for(const v of VEIC){if(v===v0)continue;const D=v.def,[lx,lz]=paraLocal(v,x,z);if(lx>D.x0-.3&&lx<D.x1+.3&&lz>D.z0-.3&&lz<D.z1+.3&&y<v.y+D.H)return true;}return false;}
// tiro, batida e fogo
function danoCarro(v,d,de){
  if(v.remoto){if(de===PL&&typeof netDanoCarro==='function')netDanoCarro(v,d);return;}   // carro de outro jogador: quem cuida é o jogo dele
  if(v.queimado||d<=0)return;v.vida-=d;if(de===PL)v.ultimo=PL;
  if(v.vida<=0&&v.fogo<=0){v.fogo=4.5;if(v===PL.veic)aviso('O CARRO VAI EXPLODIR! SAI DAÍ!',3);}
}
function explode(v){
  if(typeof evento==='function')evento('explosao',v);
  v.queimado=true;v.fogo=0;v.v=0;v.vl=0;v.wy=0;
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
  // fumaça do pneu derrapando
  if(Math.abs(v.vl)>5&&Math.abs(v.v)>6&&Math.random()<dt*10&&Math.abs(v.x-cam.position.x)<60&&Math.abs(v.z-cam.position.z)<60){const D=v.def,[wx,wz]=paraMundo(v,(Math.random()<.5?D.x0:D.x1)*.8,D.z0*.7);fx('poeira',wx,v.y+.3,wz);}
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
  for(const o of VEIC){if(o===v||!o.g.visible||Math.abs(o.x-v.x)>dist+6||Math.abs(o.z-v.z)>dist+6)continue;testa(o.x,o.z,o.def.W/2,o.y);}
  for(const p of GENTE){if(p.veic||Math.abs(p.x-v.x)>dist+5||Math.abs(p.z-v.z)>dist+5)continue;testa(p.x,p.z,.4,p.y);}
  if(!PL.veic&&!PL.morto)testa(PL.x,PL.z,.4,PL.y);
  if(typeof REMOTOS!=='undefined')for(const r of REMOTOS.values())if(r.vis&&r.s&&!r.car&&!r.p.morto)testa(r.p.x,r.p.z,.4,r.p.y);
  return best;
}
// limite de velocidade: City devagar, bairros um pouco mais, via expressa rápido
const limiteVel=(x,z)=>dentroCity(x,z)?9.5:Math.max(Math.abs(x),Math.abs(z))>HWY-14?18:12.5;
function poeNaRota(v,rota){const a=rota[0],b=rota[1];v.x=a[0];v.z=a[1];v.h=Math.atan2(b[0]-a[0],b[1]-a[1]);v.v=0;v.vl=0;v.wy=0;alturaVeic(v,0,true);}
function novaRotaTransito(v,de,ant){   // rota até uma ponta de rua ou um ponto longe; evita voltar por onde veio (ant)
  const n0=NOS[de],alvos=[];for(let i=0;i<NOS.length;i++){if(i===de)continue;const d=Math.hypot(NOS[i].x-n0.x,NOS[i].z-n0.z);if(NOS[i].borda||(d>110&&d<420))alvos.push(i);}let r0=null;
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
    // chegando no fim da rota: emenda outra a partir do último ponto
    if(I.nos&&ii>=I.rota.length-1&&(I.extT=(I.extT||0)-dt)<=0){I.extT=1;const n=I.nos.length,r=novaRotaTransito(v,I.nos[n-1],I.nos[n-2]);
      if(r){const corta=Math.max(0,I.i-2),nos=I.nos.slice(corta).concat(r.slice(1));I.nos=nos;I.rota=rotaFaixa(nos,FAIXA);I.i-=corta;I.extT=0;[tx,tz,ii]=alvoRota(v,I,5+Math.abs(v.v)*.55);}}
    const st=clamp(angDif(v.h,Math.atan2(tx-v.x,tz-v.z))*2,-1,1);
    let va=limiteVel(v.x,v.z)*(I.pressa||1);const [fx2,fz2]=alvoRota(v,{rota:I.rota,i:I.i},10+Math.abs(v.v)*.9);const curva=Math.abs(angDif(v.h,Math.atan2(fx2-v.x,fz2-v.z)));va*=clamp(1.15-curva*.95,.3,1);
    const ob=obstaculoFrente(v,5+Math.abs(v.v)*1.5);if(ob<99)va=Math.min(va,Math.max(0,(ob-2.2)*1.3));
    const fim=ii>=I.rota.length&&Math.hypot(I.rota[I.rota.length-1][0]-v.x,I.rota[I.rota.length-1][1]-v.z)<7;
    if(fim){va=0;if(!naTela(v.x,v.y+1,v.z,4)||Math.hypot(v.x-PL.x,v.z-PL.z)>60){respawnTransito(v);return;}}
    if(va<.5&&ob<6&&!fim){I.parado=(I.parado||0)+dt;if(I.parado>2.5&&Math.random()<dt*.6&&Math.hypot(v.x-PL.x,v.z-PL.z)<30)SFX.buzina();}else I.parado=0;
    if(I.re>0){I.re-=dt;fisicaVeic(v,dt,-.7,-st,false);return;}
    if(va>3&&Math.abs(v.v)<.4){I.preso=(I.preso||0)+dt;if(I.preso>2.5){I.re=1.4;I.preso=0;I.travou=(I.travou||0)+1;if(I.travou>3&&!naTela(v.x,v.y+1,v.z,4)){respawnTransito(v);return;}}}else I.preso=0;
    let ac=clamp((va-v.v)*.35,-1,1);if(ac<0&&v.v<.6)ac=0;
    fisicaVeic(v,dt,ac,st,va<.3&&Math.abs(v.v)<1.5?2:false);
    return;}
  if(I.modo==='persegue'){
    const alvoV=PL.veic,ax=alvoV?alvoV.x:PL.x,az=alvoV?alvoV.z:PL.z,d=Math.hypot(ax-v.x,az-v.z);
    if(PROC.nivel===0||PL.morto){I.modo='para';return;}
    if((I.vt=(I.vt||0)-dt)<=0){I.vt=.4;I.ve=d<45&&enxerga(v.x,v.y+1.2,v.z,ax,(alvoV?alvoV.y:PL.y)+1,az);}
    let tx,tz,naRota=false;
    if(I.ve&&d<40){tx=ax+(alvoV?Math.sin(alvoV.h)*alvoV.v*.4:0);tz=az+(alvoV?Math.cos(alvoV.h)*alvoV.v*.4:0);}
    else{if((I.rt=(I.rt||0)-dt)<=0||!I.rota){I.rt=2;const r=rotaNos(noPerto(v.x,v.z),noPerto(ax,az));if(r&&r.length>1){I.rota=rotaFaixa(r,0);I.rota.unshift([v.x,v.z]);I.i=1;}}
      if(I.rota){const a=alvoRota(v,I,6+Math.abs(v.v)*.5);tx=a[0];tz=a[1];naRota=a[2]<I.rota.length;if(!naRota){tx=ax;tz=az;}}else{tx=ax;tz=az;}}
    const st=clamp(angDif(v.h,Math.atan2(tx-v.x,tz-v.z))*2.2,-1,1);
    let va=(v.moto?18:20)+PROC.nivel*3;if(d<28)va=Math.min(va,Math.max(2,d-6));
    // freia antes da curva (senão a viatura passa reto)
    if(naRota){const [fx2,fz2]=alvoRota(v,{rota:I.rota,i:I.i},12+Math.abs(v.v)*1.1);const curva=Math.abs(angDif(v.h,Math.atan2(fx2-v.x,fz2-v.z)));va*=clamp(1.2-curva*1.1,.3,1);}
    else va*=clamp(1.2-Math.abs(angDif(v.h,Math.atan2(tx-v.x,tz-v.z)))*.8,.35,1);
    const ob=obstaculoFrente(v,4+Math.abs(v.v)*1.2);if(ob<99&&!(alvoV&&d<9))va=Math.min(va,Math.max(0,(ob-1.5)*1.6));
    if(I.re>0){I.re-=dt;fisicaVeic(v,dt,-.8,-st,false);}
    else{if(va>3&&Math.abs(v.v)<.5){I.preso=(I.preso||0)+dt;if(I.preso>2){I.re=1.2;I.preso=0;I.travou=(I.travou||0)+1;}}else I.preso=0;
      let ac=clamp((va-v.v)*.4,-1,1);if(ac<0&&v.v<.6)ac=0;fisicaVeic(v,dt,ac,st,va<.3&&Math.abs(v.v)<1.5?2:false);}
    if((d<(v.moto?11:13)&&Math.abs(v.v)<4)||I.travou>4||(d<20&&I.t>40))desembarca(v);
    return;}
  // parado (polícia já desceu ou acabou a perseguição)
  fisicaVeic(v,dt,0,0,2);
}
function desembarca(v){
  const n=v.moto?1:2,D=v.def;v.ia={modo:'para'};v.ocupado=false;
  for(let k=0;k<n;k++){const lado=k?-1:1;let [x,z]=paraMundo(v,lado>0?D.x1+.7:D.x0-.7,.3);if(!cabe(x,z,v.y,.8)){[x,z]=paraMundo(v,0,D.z0-1);}
    const p=criaPolicial(x,z);p.y=chaoEm(x,z);}
  SFX.porta();
}
function respawnTransito(v){
  // nasce num ponto de rua longe do jogador e fora da tela
  const px=PL.veic?PL.veic.x:PL.x,pz=PL.veic?PL.veic.z:PL.z;
  const cand=[];for(let i=0;i<NOS.length;i++){const n=NOS[i],d=Math.hypot(n.x-px,n.z-pz);if(d>55&&d<150&&!naTela(n.x,1,n.z,6))cand.push(i);}
  for(let k=0;k<8&&cand.length;k++){const de=escolhe(cand),r=novaRotaTransito(v,de);if(!r)continue;const rota=rotaFaixa(r,FAIXA);
    // não nasce em cima de outro carro
    if(VEIC.some(o=>o!==v&&Math.hypot(o.x-rota[0][0],o.z-rota[0][1])<7))continue;
    v.ia={modo:'transito',rota,nos:r,i:1,pressa:.85+Math.random()*.3};v.ocupado=true;poeNaRota(v,rota);v.vida=v.moto?70:100;return true;}
  v.g.visible=false;v.ia={modo:'espera'};return false;
}
function novoTransito(){
  const ids=['seda','suv','cupe','conversivel','turbo','seda','suv','caspita','touro','flecha','faisca','tufao','seda'].filter(id=>defVeic(id));
  const v=montaVeiculo(escolhe(ids),escolhe(CORES),'transito');
  if(!respawnTransito(v)){removeVeic(v);return null;}return v;
}
function novaViatura(moto){
  const px=PL.veic?PL.veic.x:PL.x,pz=PL.veic?PL.veic.z:PL.z;
  const cand=[];for(let i=0;i<NOS.length;i++){const n=NOS[i],d=Math.hypot(n.x-px,n.z-pz);if(d>50&&d<130&&!naTela(n.x,1,n.z,6))cand.push(i);}
  if(!cand.length)return null;
  const de=escolhe(cand),r=rotaNos(de,noPerto(px,pz));if(!r||r.length<2)return null;
  const rota=rotaFaixa(r,0);if(VEIC.some(o=>Math.hypot(o.x-rota[0][0],o.z-rota[0][1])<7))return null;
  const v=montaVeiculo(moto?'moto':escolhe(['seda','suv']),moto?undefined:0xf2f2ee,'viatura');
  v.ia={modo:'persegue',rota,i:1};v.ocupado=true;v.policia=true;poeNaRota(v,rota);v.v=8;return v;
}
function atualizaVeiculos(dt){
  for(let i=VEIC.length-1;i>=0;i--){const v=VEIC[i];
    if(v.ia&&v.ia.modo==='espera'){if((v.ia.t=(v.ia.t||0)+dt)>2){v.ia.t=0;if(respawnTransito(v))v.g.visible=true;}continue;}
    if(v===PL.veic||v.remoto){}
    else if(v.ia&&v.ocupado&&!v.queimado)iaVeic(v,dt);
    else if(Math.abs(v.v)>.01||Math.abs(v.vl)>.01||Math.abs(v.wy)>.01||v.vy!==0||Math.abs(v.sV)>.01||Math.abs(v.sO)>.004||Math.abs(v.bP)>.002||Math.abs(v.bR)>.002)fisicaVeic(v,dt,0,0,2);
    efeitosVeic(v,dt);if(Math.abs(v.v)>.5)atropela(v);
    poeVeic(v);}
  colisaoVeiculos();
}
