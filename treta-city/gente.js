'use strict';
/* TRETA CITY: gente (B3NNY, cidadãos e policiais): esqueleto, poses, armas, tiro e o jeito de cada um agir */

/* ===== B3NNY: o mesmo boneco do Super Treta BR ===== */
const MD=(window.TRETA_MODELS||{}).chars||{};
function mGeo(d){
  const g=new THREE.BufferGeometry(),q=new Int16Array(b64u(d.p).buffer),P=new Float32Array(q.length);for(let i=0;i<q.length;i++)P[i]=q[i]/1e4;
  const ci=b64u(d.c),C=new Uint8Array(ci.length*3),ao=d.ao?b64u(d.ao):null;
  ci.forEach((k,i)=>{const h=d.pal[k];let r=h>>16,gg=h>>8&255,u=h&255;if(ao){const f=ao[i]/255;r*=Math.pow(f,.82);gg*=f;u*=Math.pow(f,1.22);}C[i*3]=r;C[i*3+1]=gg;C[i*3+2]=u;});
  g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(new Int8Array(b64u(d.n).buffer),3,true));
  g.setAttribute('color',new THREE.BufferAttribute(C,3,true));g.setIndex(new THREE.BufferAttribute(new Uint16Array(b64u(d.i).buffer),1));
  if(d.j){const j=b64u(d.j),w=b64u(d.w),n=w.length,SI=new Uint16Array(n*4),SW=new Float32Array(n*4);
    for(let i=0;i<n;i++){SI[i*4]=j[i*2];SI[i*4+1]=j[i*2+1];SW[i*4]=w[i]/255;SW[i*4+1]=1-w[i]/255;}
    g.setAttribute('skinIndex',new THREE.BufferAttribute(SI,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(SW,4));}
  if(d.st)g.setAttribute('st',new THREE.BufferAttribute(new Int16Array(b64u(d.st).buffer),2));
  if(d.ie){g.addGroup(0,d.ie,0);g.addGroup(d.ie,Infinity,1);}
  g.computeBoundingSphere();return g;
}
function skApply(J,k){J.hipY=k.hipY;J.hips.position.y=k.hipY;J.head.position.set(0,k.ny,k.nz||0);
  for(let i=0;i<2;i++){const s=i?-1:1;J.sh[i].position.set(s*k.sx,k.sy,k.sz||0);J.el[i].position.y=-k.ual;J.hp[i].position.set(s*k.hx,-.02,k.hz||0);J.kn[i].position.y=-k.tl;}}
function ossos(body){const B=q=>{const b=new THREE.Bone();q.add(b);return b;},hips=B(body),chest=B(hips),head=B(chest);
  const J={body,hips,chest,head,sh:[],el:[],hp:[],kn:[]};for(let i=0;i<2;i++){J.sh.push(B(chest));J.el.push(B(J.sh[i]));J.hp.push(B(hips));J.kn.push(B(J.hp[i]));}
  J.lista=[hips,chest,head,J.sh[0],J.el[0],J.sh[1],J.el[1],J.hp[0],J.kn[0],J.hp[1],J.kn[1]];return J;}
function montaB3nny(){
  const d=MD.benny,k=d.sk,root=new THREE.Group(),body=new THREE.Group();root.add(body);
  const mm=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:.04}),eye=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.25});
  let bm=mm;if(d.body.st){bm=mm.clone();bm.onBeforeCompile=s=>{s.vertexShader='attribute vec2 st;\nvarying vec2 vSt;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSt=st;');
    s.fragmentShader='varying vec2 vSt;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nif(vSt.y>50.){float sf=fract(vSt.x*.005);if(vSt.y>150.){if(sf>=.8)diffuseColor.rgb*=.45;}else if(sf>=.5)diffuseColor.rgb=vec3(.9);}');};bm.customProgramCacheKey=()=>'st';}
  const J=ossos(body);J.root=root;
  skApply(J,k);J.lista.forEach(b=>b.rotation.set(0,0,0));J.sh[0].rotation.z=k.aA;J.sh[1].rotation.z=-k.aA;J.hp[0].rotation.z=k.aL;J.hp[1].rotation.z=-k.aL;
  const m=new THREE.SkinnedMesh(mGeo(d.body),bm);m.frustumCulled=false;body.add(m);body.updateMatrixWorld(true);m.bind(new THREE.Skeleton(J.lista));
  J.lista.forEach(b=>b.rotation.set(0,0,0));
  const hm=new THREE.Mesh(mGeo(d.head),[mm,eye]);J.head.add(hm);
  J.m=m;J.mao=(k.fal||.27)+.035;return J;
}

/* ===== cidadãos e policiais (modelos do dono do jogo, com o mesmo esqueleto) ===== */
const NGEO={},NMAT={};
function npcGeo(c){const D=MeshoptDecoder,n=c.nv,pos=new Uint8Array(n*8),nrm=new Uint8Array(n*4),uv=new Uint8Array(n*4),sk=new Uint8Array(n*4),idx=new Uint8Array(c.ni*2);
  D.decodeVertexBuffer(pos,n,8,b64u(c.p));D.decodeVertexBuffer(nrm,n,4,b64u(c.n));D.decodeVertexBuffer(uv,n,4,b64u(c.u));D.decodeVertexBuffer(sk,n,4,b64u(c.s));D.decodeIndexBuffer(idx,c.ni,2,b64u(c.i));
  const q=new Int16Array(pos.buffer),P=new Float32Array(n*3),SI=new Uint16Array(n*4),SW=new Float32Array(n*4);
  for(let i=0;i<n;i++){P[i*3]=q[i*4]/1e4;P[i*3+1]=q[i*4+1]/1e4;P[i*3+2]=q[i*4+2]/1e4;SI[i*4]=sk[i*4];SI[i*4+1]=sk[i*4+1];SW[i*4]=sk[i*4+2]/255;SW[i*4+1]=1-SW[i*4];}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(nrm.buffer),4),3,0,true));
  g.setAttribute('uv',new THREE.BufferAttribute(new Uint16Array(uv.buffer),2,true));g.setAttribute('skinIndex',new THREE.BufferAttribute(SI,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(SW,4));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(idx.buffer),1));g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.9,0),2.1);return g;}
function montaNpc(c){
  const k=c.sk,root=new THREE.Group(),body=new THREE.Group();root.add(body);
  let mat=NMAT[c.t];if(!mat){const im=new Image(),t=new THREE.Texture(im);t.flipY=false;im.onload=()=>{t.needsUpdate=true;};im.src=window.NPCS.tex[c.t];mat=NMAT[c.t]=new THREE.MeshLambertMaterial({map:t});}
  const J=ossos(body);J.root=root;
  skApply(J,k);J.sh[0].rotation.z=k.aA;J.sh[1].rotation.z=-k.aA;J.hp[0].rotation.z=k.aL;J.hp[1].rotation.z=-k.aL;
  const g=NGEO[c.id]||(NGEO[c.id]=npcGeo(c));
  const m=new THREE.SkinnedMesh(g,mat);body.add(m);body.updateMatrixWorld(true);m.bind(new THREE.Skeleton(J.lista));
  J.lista.forEach(b=>b.rotation.set(0,0,0));J.m=m;J.mao=k.ual*1.12;return J;
}

/* ===== poses (as mesmas chaves do Super Treta BR, mais algumas da rua) ===== */
const KEYS=['y','cx','cy','cz','hx','hy','aLx','aLz','eL','aRx','aRz','eR','lLx','lLz','kL','lRx','lRz','kR','bx','by'];
const BASE={y:-.05,cx:.1,cy:.2,hy:-.15,aRx:-1,aRz:.15,eR:-2,aLx:-.8,aLz:.2,eL:-2.2,lRx:-.3,kR:.35,lLx:.25,kL:.3};
const P0={
  parado:{cx:.02,hx:.02,aLx:.05,aLz:.12,eL:-.2,aRx:.05,aRz:.12,eR:-.2,lLz:.03,kL:.04,lRz:.03,kR:.04},
  soco:{...BASE,cy:.55,hy:-.45,aRx:-1.57,aRz:.05,eR:-.06},
  socoL:{...BASE,cy:-.4,hy:.3,aLx:-1.57,aLz:.03,eL:-.06,aRx:-.8,eR:-2},
  chute:{...BASE,cx:-.3,lRx:-1.55,lRz:.05,kR:.1,lLx:.12,kL:.2,aRx:.2,aRz:.35,eR:-1,aLx:-.3,aLz:.4},
  facada:{...BASE,cy:.5,hy:-.4,aRx:-1.45,aRz:.1,eR:-.25},
  pulo:{y:0,cx:.12,lRx:-1.1,kR:1.6,lLx:-.3,kL:1.2,aRx:-1,aRz:.3,eR:-1.2,aLx:-.7,aLz:.3,eL:-1.4},
  queda:{cx:-.05,lRx:-.35,kR:.6,lLx:.2,kL:.5,aRx:-.4,aRz:.95,eR:-.4,aLx:-.4,aLz:.95,eL:-.4},
  flex:{y:-.03,cx:-.06,hx:-.18,aLx:-1.57,aLz:1.35,eL:-1.95,aRx:-1.57,aRz:1.35,eR:-1.95,lLx:.06,lRx:-.06,lLz:.2,lRz:.2,kL:.1,kR:.1},
  porte1:{cx:.03,aRx:-.5,aRz:.1,eR:-1.05,aLx:.05,aLz:.12,eL:-.2,lLz:.03,lRz:.03,kL:.04,kR:.04},
  porte2:{cx:.05,cy:.12,aRx:-.42,aRz:.2,eR:-1.15,aLx:-.85,aLz:-.32,eL:-1.15,lLz:.03,lRz:.03,kL:.04,kR:.04},
  mira1:{cy:.08,hy:-.08,aRx:-1.55,aRz:.04,eR:-.04,aLx:.05,aLz:.12,eL:-.2,lLz:.05,lRz:.05},
  mira2:{cy:.22,hy:-.2,aRx:-1.3,aRz:.3,eR:-.5,aLx:-1.42,aLz:-.42,eL:-.42,lLz:.05,lRz:.05},
  porteFaca:{cx:.03,aRx:-.45,aRz:.15,eR:-1.2,aLx:.05,aLz:.12,eL:-.2},
  sentado:{lLx:-1.45,lRx:-1.45,kL:1.4,kR:1.4,lLz:.06,lRz:.06,aLx:-.95,aRx:-.95,eL:-.55,eR:-.55,aLz:.08,aRz:.08},
  moto:{cx:.3,lLx:-1.05,lRx:-1.05,lLz:.28,lRz:.28,kL:1.25,kR:1.25,aLx:-1.15,aRx:-1.15,aLz:.32,aRz:.32,eL:-.3,eR:-.3},
  rendido:{hx:-.1,aLx:-.25,aLz:2.75,eL:-.35,aRx:-.25,aRz:2.75,eR:-.35,lLz:.05,lRz:.05},
  morto:{bx:-1.5708,hx:.25,aLx:-.15,aLz:1,eL:-.25,aRx:-.1,aRz:.8,eR:-.4,lLz:.16,lRz:.1,kL:.12,kR:.3},
  mortoF:{bx:1.5708,hx:-.3,aLx:-.3,aLz:.9,eL:-.4,aRx:-.25,aRz:1.1,eR:-.2,lLz:.12,lRz:.18,kL:.25,kR:.1},
};
const PA={};for(const k in P0)PA[k]=Float32Array.from(KEYS,n=>P0[k][n]||0);
function poseJ(J,p){J.hips.position.y=J.hipY+p[0];J.chest.rotation.set(p[1],p[2],p[3]);J.head.rotation.set(p[4],p[5],0);
  J.sh[0].rotation.set(p[6],0,p[7]);J.el[0].rotation.x=p[8];J.sh[1].rotation.set(p[9],0,-p[10]);J.el[1].rotation.x=p[11];
  J.hp[0].rotation.set(p[12],0,p[13]);J.kn[0].rotation.x=p[14];J.hp[1].rotation.set(p[15],0,-p[16]);J.kn[1].rotation.x=p[17];
  J.body.rotation.x=p[18];J.body.rotation.z=p[19];J.body.position.y=Math.abs(Math.sin(p[18]))*.15;}

/* ===== armas ===== */
const ARM={
  mao:{nome:'Soco',corpo:true,dano:12,alc:1.35,cad:.32},
  faca:{nome:'Faca',corpo:true,dano:40,alc:1.6,cad:.42,preco:100},
  pistola:{nome:'Pistola',dano:25,pente:12,cad:.26,alc:60,disp:.012,preco:250},
  carabina:{nome:'Carabina',dano:70,pente:5,cad:1,alc:90,disp:.004,preco:600,grande:true},
  escopeta:{nome:'Escopeta',dano:12,chumbo:8,pente:6,cad:.85,alc:28,disp:.075,preco:900,grande:true},
  sub:{nome:'Submetralhadora',dano:18,pente:30,cad:.085,alc:50,disp:.03,preco:1500,auto:true,grande:true},
  fuzil:{nome:'Fuzil',dano:22,pente:30,cad:.11,alc:80,disp:.018,preco:2200,auto:true,grande:true},
  sniper:{nome:'Sniper',dano:150,pente:5,cad:1.3,alc:160,disp:.001,preco:3000,grande:true,luneta:true},
};
const ORDEM=['mao','faca','pistola','carabina','escopeta','sub','fuzil','sniper'];
const AGEO={};let AMAT=null;
function geoCores(o){ // posição, normal, cor por vértice e índices (carros e armas)
  const n=o.nv,D=MeshoptDecoder,bi=o.b||2,pos=new Uint8Array(n*8),nrm=new Uint8Array(n*4),col=new Uint8Array(n*4),idx=new Uint8Array(o.ni*bi);
  D.decodeVertexBuffer(pos,n,8,b64u(o.p));D.decodeVertexBuffer(nrm,n,4,b64u(o.n));D.decodeVertexBuffer(col,n,4,b64u(o.c));D.decodeIndexBuffer(idx,o.ni,bi,b64u(o.i));
  const q=new Int16Array(pos.buffer),P=new Float32Array(n*3);for(let i=0;i<n;i++){P[i*3]=q[i*4]/1e4;P[i*3+1]=q[i*4+1]/1e4;P[i*3+2]=q[i*4+2]/1e4;}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));
  g.setAttribute('normal',new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(nrm.buffer),4),3,0,true));
  g.setAttribute('color',new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(col,4),3,0,true));
  g.setIndex(new THREE.BufferAttribute(bi===4?new Uint32Array(idx.buffer):new Uint16Array(idx.buffer),1));g.computeBoundingSphere();return g;}
function armaMesh(id){
  if(!AMAT)AMAT=new THREE.MeshLambertMaterial({vertexColors:true});
  if(!AGEO[id]){const a=window.ARMAS.list.find(q=>q.id===id);if(!a)return null;AGEO[id]=geoCores(a);ARM[id].boca=a.boca;}
  return new THREE.Mesh(AGEO[id],AMAT);
}
function poeArma(p){ // arma na mão direita (no osso do antebraço)
  const id=p.arma;if(p.armaVis===id)return;p.armaVis=id;
  if(p.armaM){p.armaM.parent.remove(p.armaM);p.armaM=null;}
  if(!id||id==='mao')return;
  const m=armaMesh(id);if(!m)return;m.position.set(0,-p.J.mao,id==='faca'?0:.02);m.rotation.x=PI/2;p.J.el[1].add(m);p.armaM=m;
}
const _v1=new THREE.Vector3(),_v2=new THREE.Vector3();
function bocaArma(p,out){ // ponta do cano no mundo
  if(p.armaM&&ARM[p.arma].boca){const b=ARM[p.arma].boca;p.J.root.updateMatrixWorld(true);return out.set(b[0],b[1],b[2]).applyMatrix4(p.armaM.matrixWorld);}
  return out.set(p.x+Math.sin(p.h)*.5,p.y+1.35,p.z+Math.cos(p.h)*.5);
}

/* ===== pessoa: o que todo mundo tem (jogador e NPC) ===== */
function novaPessoa(J,o){
  const p=Object.assign({J,x:0,y:0,z:0,h:0,vy:0,chao:true,spd:0,ph:Math.random()*6,pose:Float32Array.from(PA.parado),vida:100,vidaMax:100,morto:false,mT:0,
    atk:null,atkT:0,arma:'mao',armaVis:null,armaM:null,veic:null,alt:1.75,mira:false,rendido:false,vx:0,vz:0,voo:0},o);
  p.sombra=novaSombra(.95,.95,.45);scene.add(J.root);return p;
}
const OFFP=[[0,0],[.3,0],[-.3,0],[0,.3],[0,-.3],[.21,.21],[-.21,.21],[.21,-.21],[-.21,-.21]],OFF2=[[0,0],[.15,0],[-.15,0],[0,.15],[0,-.15]];
const cabe=(x,z,y,sobe)=>{for(const[dx,dz]of OFFP)if(alt(x+dx,z+dz)>y+sobe)return false;return !carroEm(x,z,y+sobe,.3);};
const chaoEm=(x,z)=>{let g=-99;for(const[dx,dz]of OFF2)g=Math.max(g,alt(x+dx,z+dz));return Math.max(g,carroTopo(x,z));};
function movePessoa(p,vx,vz,dt){
  const sobe=p.chao?.55:.3;let bateu=false;
  if(vx){const nx=p.x+vx*dt;if(cabe(nx,p.z,p.y,sobe))p.x=nx;else bateu=true;}
  if(vz){const nz=p.z+vz*dt;if(cabe(p.x,nz,p.y,sobe))p.z=nz;else bateu=true;}
  const g=chaoEm(p.x,p.z);p.pouso=0;
  if(p.chao){if(g<p.y-.6){p.chao=false;p.vy=0;}else p.y+=(g-p.y)*Math.min(1,dt*18);}
  if(!p.chao){p.vy-=24*dt;p.y+=p.vy*dt;if(p.y<=g){p.y=g;p.pouso=p.vy;p.vy=0;p.chao=true;p.voo=0;}}
  if(p.y<-30){p.y=g>-30?g:0;p.vy=0;}
  return bateu;
}
const TG=new Float32Array(KEYS.length);
function animaPessoa(p,dt){
  const tg=TG;let k=Math.min(1,dt*12);const A=ARM[p.arma]||ARM.mao,ar=A.corpo?0:A.grande?2:1;
  if(p.morto){tg.set(p.caiFrente?PA.mortoF:PA.morto);k=Math.min(1,dt*7);}
  else if(p.veic){tg.set(p.veic.def.tipo==='moto'?PA.moto:PA.sentado);k=Math.min(1,dt*14);}
  else if(p.sentado){tg.set(PA.sentado);k=Math.min(1,dt*8);}
  else if(p.rendido){tg.set(PA.rendido);k=Math.min(1,dt*8);}
  else if(!p.chao&&!p.voo){tg.set(p.vy>1?PA.pulo:PA.queda);}
  else if(p.voo){tg.set(PA.queda);tg[18]=-.6;}
  else if(p.atk){tg.set(PA[p.atk]);k=Math.min(1,dt*22);}
  else{
    tg.set(ar?(p.mira?(ar===2?PA.mira2:PA.mira1):(ar===2?PA.porte2:PA.porte1)):p.arma==='faca'?PA.porteFaca:PA.parado);
    if(p.spd>.25){const run=p.spd>3.6,Am=run?(p.spd>6.5?1.1:.95):(.32+p.spd*.08);p.ph+=dt*(run?p.spd*1.5:2.6+p.spd*1.3);const s=Math.sin(p.ph),c=Math.cos(p.ph),K2=run?1.45:.8;
      tg[12]=-s*Am;tg[15]=s*Am;tg[14]=.08+Math.max(0,c)*K2;tg[17]=.08+Math.max(0,-c)*K2;
      if(!ar&&p.arma!=='faca'){tg[6]=s*Am*.85;tg[9]=-s*Am*.85;tg[7]=tg[10]=.12;tg[8]=tg[11]=run?-1.35:-.3;}
      else if(ar===1&&!p.mira){tg[6]=s*Am*.7;tg[8]=run?-1.2:-.3;}
      tg[1]+=run?(p.spd>6.5?.34:.2):.05;tg[4]=-tg[1]*.6;tg[0]=-Math.abs(s)*(run?.07:.03);tg[2]+=s*(run?.1:.05);}
    else{const s=Math.sin(G.t*1.6+p.ph);tg[0]+=s*.008;if(!ar){tg[6]+=s*.03;tg[9]-=s*.03;}}
  }
  const P=p.pose;for(let i=0;i<P.length;i++)P[i]+=(tg[i]-P[i])*k;
  poseJ(p.J,P);
  if(!p.montado){p.J.root.position.set(p.x,p.y,p.z);p.J.root.rotation.y=p.h;}
  if(p.sombra){const vis=!p.veic&&p.J.root.visible;p.sombra.visible=vis;if(vis){p.sombra.position.set(p.x,piso(p.x,p.z)+.04,p.z);const s=p.morto?1.6:.95;p.sombra.scale.set(s,1,s);}}
}

/* ===== tiro: raio contra gente, carro e cenário ===== */
function raioPessoa(o,d,p){
  const hx=d.x,hz=d.z,h2=hx*hx+hz*hz;if(h2<1e-6)return null;
  const ts=((p.x-o.x)*hx+(p.z-o.z)*hz)/h2;if(ts<0)return null;
  const cx=o.x+hx*ts-p.x,cz=o.z+hz*ts-p.z,hd2=cx*cx+cz*cz,r=p.morto?.55:.34;if(hd2>r*r)return null;
  const t=ts-Math.sqrt(r*r-hd2)/Math.sqrt(h2),y=o.y+d.y*t;
  if(p.morto)return y>p.y-.1&&y<p.y+.45?t:null;
  return y>p.y+.05&&y<p.y+p.alt?t:null;
}
function raioCarro(o,d,v){
  const c=Math.cos(v.h),s=Math.sin(v.h),ox=o.x-v.x,oz=o.z-v.z,lx=ox*c-oz*s,lz=ox*s+oz*c,ly=o.y-v.y,dx=d.x*c-d.z*s,dz=d.x*s+d.z*c,dy=d.y,D=v.def;
  let t0=0,t1=1e9;
  for(const [p0,dd,a,b] of [[lx,dx,D.x0,D.x1],[ly,dy,.15,D.H*.95],[lz,dz,D.z0,D.z1]]){
    if(Math.abs(dd)<1e-8){if(p0<a||p0>b)return null;continue;}
    let ta=(a-p0)/dd,tb=(b-p0)/dd;if(ta>tb){const q=ta;ta=tb;tb=q;}t0=Math.max(t0,ta);t1=Math.min(t1,tb);if(t0>t1)return null;}
  return t0;
}
function todasPessoas(){const L=GENTE.filter(p=>!p.veic&&!p.morto);if(!PL.veic&&!PL.morto&&G.st==='jogo')L.push(PL);if(typeof pessoasRemotas==='function')L.push(...pessoasRemotas());return L;}
// dispara do ponto o na direção d; aplica o dano e devolve onde bateu
function disparo(quem,o,d,a,dano){
  const A=ARM[a];let t=raioMundo(o.x,o.y,o.z,d.x,d.y,d.z,A.alc),alvo=null,cab=false;
  for(const p of todasPessoas()){if(p===quem)continue;const tt=raioPessoa(o,d,p);if(tt!==null&&tt<t){t=tt;alvo=p;cab=o.y+d.y*tt>p.y+p.alt-.3;}}
  for(const v of VEIC){if(quem&&quem.veic===v)continue;const tt=raioCarro(o,d,v);if(tt!==null&&tt<t){t=tt;alvo=v;}}
  const x=o.x+d.x*t,y=o.y+d.y*t,z=o.z+d.z*t;
  if(alvo&&alvo.J){fx('sangue',x,y,z);ferePessoa(alvo,(dano||A.dano)*(cab?2:1),quem,'bala',d);}
  else if(alvo){fx('faisca',x,y,z);danoCarro(alvo,(dano||A.dano)*.35,quem);}
  else if(t<A.alc-.5)fx(Math.random()<.5?'faisca':'poeira',x,y,z);
  return {x,y,z,t,alvo};
}
// mira automática: o alvo mais perto dentro de um cone na frente
function alvoAuto(o,dirH,cone,alc,quem){
  let best=null,bs=1e9;const fx_=Math.sin(dirH),fz=Math.cos(dirH),cc=Math.cos(cone);
  const L=todasPessoas();
  for(const p of L){if(p===quem)continue;const dx=p.x-o.x,dz=p.z-o.z,d=Math.hypot(dx,dz);if(d>alc||d<.3)continue;const c=(dx*fx_+dz*fz)/d;if(c<cc)continue;
    if(!enxerga(o.x,o.y,o.z,p.x,p.y+1.2,p.z))continue;const s=d*(1.6-c)*(p.tipo==='pol'&&PROC.nivel>0?.5:1);if(s<bs){bs=s;best=p;}}
  return best;
}

/* ===== NPCs: cidadãos andando na calçada e policiais ===== */
const GENTE=[];
function criaNpc(cdef,x,z,tipo){
  const J=montaNpc(cdef),p=novaPessoa(J,{x,z,y:chaoEm(x,z),h:Math.random()*TAU,tipo,cdef,vida:tipo==='pol'?90:45,alt:cdef.h,est:'anda',tt:0,tr:0,ax:x,az:z,parado:0,vel:1.15+Math.random()*.4,cd:1+Math.random(),medo:0});
  if(tipo==='pol'){p.arma=PROC.nivel>=4&&Math.random()<.5?'fuzil':'pistola';poeArma(p);}
  animaPessoa(p,1);GENTE.push(p);return p;
}
function removeNpc(p){const i=GENTE.indexOf(p);if(i>=0)GENTE.splice(i,1);scene.remove(p.J.root);p.J.m.skeleton.dispose();scene.remove(p.sombra);p.sombra.material.dispose();if(p.veic&&p.veic.motoristaP===p)p.veic.motoristaP=null;}
const CIVS=()=>window.NPCS.chars.filter(c=>c.kind==='civ'),POLS=()=>window.NPCS.chars.filter(c=>c.kind==='pol');
let _civs=null,_pols=null;
function criaCidadao(x,z){_civs=_civs||CIVS();return criaNpc(escolhe(_civs),x,z,'civ');}
function criaPolicial(x,z){_pols=_pols||POLS();return criaNpc(escolhe(_pols),x,z,'pol');}
function caminhoLivre(x0,z0,x1,z1,y0,podeRua){
  const L=Math.hypot(x1-x0,z1-z0),n=Math.ceil(L/.5);let h=y0;
  for(let s=1;s<=n;s++){const x=lerp(x0,x1,s/n),z=lerp(z0,z1,s/n),f=altFora(x,z);if(f>50)return false;
    if(Math.abs(f-h)>.5)return false;h=f;
    if(!podeRua&&naPista(x,z))return false;}
  return true;
}
function escolheAlvo(p,podeRua){
  for(let k=0;k<9;k++){const a=p.h+(Math.random()-.5)*(k<5?1.7:TAU),L=5+Math.random()*16,tx=p.x+Math.sin(a)*L,tz=p.z+Math.cos(a)*L;
    if(caminhoLivre(p.x,p.z,tx,tz,p.y,podeRua||Math.random()<.08)){p.ax=tx;p.az=tz;return true;}}
  return false;
}
function vaiPara(p,tx,tz,vel,dt,giro=5){
  const dx=tx-p.x,dz=tz-p.z,d=Math.hypot(dx,dz);if(d<.05){p.spd=0;return false;}
  const a=angDif(p.h,Math.atan2(dx,dz));p.h+=clamp(a,-giro*dt,giro*dt);
  const v=Math.abs(a)>1.3?vel*.2:vel,vx=Math.sin(p.h)*v,vz=Math.cos(p.h)*v,x0=p.x,z0=p.z;
  const bateu=movePessoa(p,vx,vz,dt);p.spd=Math.hypot(p.x-x0,p.z-z0)/dt;return bateu;
}
function iaCiv(p,dt){
  p.tt-=dt;
  if(p.est==='foge'){
    p.tr-=dt;if(p.tt<=0){p.est='anda';escolheAlvo(p);}
    if(p.tr<=0){const a=Math.atan2(p.x-p.fx,p.z-p.fz)+(Math.random()-.5)*1.2;p.ax=p.x+Math.sin(a)*14;p.az=p.z+Math.cos(a)*14;p.tr=1+Math.random();}
    if(vaiPara(p,p.ax,p.az,4.4,dt,7)){p.parado+=dt;if(p.parado>.3){const a=p.h+(Math.random()<.5?1.6:-1.6);p.ax=p.x+Math.sin(a)*10;p.az=p.z+Math.cos(a)*10;p.parado=0;}}else p.parado=0;
    return;}
  if(p.est==='parado'){p.spd=0;if(p.tt<=0){p.est='anda';if(!escolheAlvo(p)){p.est='parado';p.tt=1.5+Math.random()*2;}}return;}
  if(Math.hypot(p.ax-p.x,p.az-p.z)<.8||p.parado>.6){p.parado=0;if(!escolheAlvo(p)){p.est='parado';p.tt=1+Math.random()*2.5;return;}if(Math.random()<.12){p.est='parado';p.tt=1+Math.random()*3;return;}}
  if(vaiPara(p,p.ax,p.az,p.vel,dt))p.parado+=dt;else p.parado=Math.max(0,p.parado-dt);
}
function alarme(x,z,r,quem){
  for(const p of GENTE){if(p.tipo!=='civ'||p.morto||p.veic)continue;const d=Math.hypot(p.x-x,p.z-z);if(d<r){p.est='foge';p.fx=x;p.fz=z;p.tt=7+Math.random()*6;p.tr=0;p.rendido=false;}}
}
/* ===== fluxo até o jogador (BFS em células de 1 m) pros policiais desviarem das paredes ===== */
const FLUN=120,FLUD=new Int16Array(FLUN*FLUN),FLUQ=new Int32Array(FLUN*FLUN),FLUH=new Float32Array(FLUN*FLUN);let FLU_X0=0,FLU_Z0=0;
function calculaFluxo(){
  const ax=PL.veic?PL.veic.x:PL.x,az=PL.veic?PL.veic.z:PL.z,N=FLUN;FLU_X0=Math.floor(ax)-N/2;FLU_Z0=Math.floor(az)-N/2;FLUD.fill(-1);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++)FLUH[j*N+i]=alt(FLU_X0+i+.5,FLU_Z0+j+.5);
  const s=(N/2)*N+N/2;FLUD[s]=0;FLUH[s]=Math.min(FLUH[s],(PL.veic?PL.veic.y:PL.y)+.3);let qa=0,qb=0;FLUQ[qb++]=s;
  while(qa<qb){const c=FLUQ[qa++],i=c%N,j=(c/N)|0,h=FLUH[c],dd=FLUD[c]+1;
    for(let k=0;k<8;k++){const ni=i+(k<3?-1:k>4?1:0),nj=j+(k===0||k===3||k===5?-1:k===2||k===4||k===7?1:0);if(ni<0||nj<0||ni>=N||nj>=N||(ni===i&&nj===j))continue;
      const n=nj*N+ni;if(FLUD[n]>=0)continue;const hn=FLUH[n];if(hn>50||h-hn>.6||hn-h>3)continue;
      if(ni!==i&&nj!==j){const a=FLUH[j*N+ni],b=FLUH[nj*N+i];if(a>h+.6||b>h+.6)continue;}
      FLUD[n]=dd;FLUQ[qb++]=n;}}
}
function passoFluxo(p){ // pra onde ir (centro da célula vizinha mais perto do jogador)
  const i=Math.floor(p.x)-FLU_X0,j=Math.floor(p.z)-FLU_Z0,N=FLUN;if(i<1||j<1||i>=N-1||j>=N-1)return null;
  const c=j*N+i;if(FLUD[c]<0)return null;let b=-1,bd=FLUD[c];
  for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){const n=c+dj*N+di,v=FLUD[n];if(v>=0&&v<bd){bd=v;b=n;}}
  if(b<0)return null;return [FLU_X0+(b%N)+.5,FLU_Z0+((b/N)|0)+.5,bd];
}
function iaPol(p,dt){
  p.cd-=dt;p.tt-=dt;
  const alvoV=PL.veic,ax=alvoV?alvoV.x:PL.x,az=alvoV?alvoV.z:PL.z,ay=alvoV?alvoV.y+.8:PL.y+1.2,d=Math.hypot(ax-p.x,az-p.z);
  if(PROC.nivel===0||PL.morto||G.preso){p.mira=false;p.rendido=false;
    if(Math.hypot(p.ax-p.x,p.az-p.z)<.8||p.parado>.6){p.parado=0;if(!escolheAlvo(p)){p.spd=0;return;}}
    if(vaiPara(p,p.ax,p.az,1.05,dt))p.parado+=dt;return;}
  // tem procurado: vai atrás
  const atira=PROC.nivel>=2,perto=atira?(p.arma==='fuzil'?14:10):1.05;
  let ve=false;if(d<38&&(p.vt=(p.vt||0)-dt)<=0){p.vt=.35;p.veJog=enxerga(p.x,p.y+1.55,p.z,ax,ay,az);}ve=p.veJog&&d<38;
  if(d>perto||!ve){p.mira=atira&&ve&&d<26;
    let tx=ax,tz=az;const f=d>2.5?passoFluxo(p):null;if(f){tx=f[0];tz=f[1];}
    const vel=p.mira?2.2:(PROC.nivel>=2?4.7:4);
    if(vaiPara(p,tx,tz,vel,dt,8)){p.parado+=dt;if(p.parado>1.2){const a=p.h+(Math.random()<.5?1.4:-1.4);movePessoa(p,Math.sin(a)*2,Math.cos(a)*2,dt*6);p.parado=0;}}else p.parado=0;
  }else{p.spd=0;p.mira=atira;const a=angDif(p.h,Math.atan2(ax-p.x,az-p.z));p.h+=clamp(a,-8*dt,8*dt);}
  if(atira&&ve&&d<30&&p.cd<=0&&Math.abs(angDif(p.h,Math.atan2(ax-p.x,az-p.z)))<.5){policiaAtira(p,d);p.cd=(p.arma==='fuzil'?.16:.9)+Math.random()*.6;if(p.arma==='fuzil'&&Math.random()<.25)p.cd=1.2;}
  // prender: com 1 estrela chega perto e algema
  if(!atira&&d<(alvoV?2.8:1.25)&&(alvoV?Math.abs(alvoV.v)<1:PL.spd<1.6)&&!PL.morto)PROC.prende+=dt*1.4;
}
const _o=new THREE.Vector3(),_d=new THREE.Vector3();
function policiaAtira(p,d){
  bocaArma(p,_o);const alvoV=PL.veic,ax=alvoV?alvoV.x:PL.x,az=alvoV?alvoV.z:PL.z,ay=alvoV?alvoV.y+.9:PL.y+1.1;
  const mov=alvoV?Math.abs(alvoV.v):PL.spd,ch=clamp(.72-d*.018-mov*.035,.12,.72)*(PL.mira?1:1.1);
  const acerta=Math.random()<ch,e=acerta?.15:.9+Math.random()*.9;
  _d.set(ax+(Math.random()-.5)*e-_o.x,ay+(Math.random()-.5)*e*.6-_o.y,az+(Math.random()-.5)*e-_o.z).normalize();
  fx('clarao',_o.x,_o.y,_o.z);SFX.tiro(p.arma,p.x,p.z);
  const A=ARM[p.arma],t=raioMundo(_o.x,_o.y,_o.z,_d.x,_d.y,_d.z,A.alc);let fim=t;
  if(acerta){const dd=Math.hypot(ax-_o.x,ay-_o.y,az-_o.z);if(t>=dd-.5){fim=dd;if(alvoV){danoCarro(alvoV,6,p);if(Math.random()<.35)danoJogador(4,p);}else danoJogador(p.arma==='fuzil'?8:7,p);}}
  else{const r=disparo(p,_o,_d,p.arma,8);fim=r.t;}
  rastro(_o.x,_o.y,_o.z,_o.x+_d.x*fim,_o.y+_d.y*fim,_o.z+_d.z*fim);
}
// alguém (ou o jogador) se machucou
function ferePessoa(p,dano,de,tipo,dir){
  if(p===PL){danoJogador(dano,de,dir);return;}
  if(p.remoto){if(de===PL&&typeof netFere==='function')netFere(p,dano,tipo);return;}   // outro jogador (online): a pancada vai pro jogo dele
  if(p.morto)return;p.vida-=dano;
  if(de===PL)crimeContra(p,p.vida<=0);
  if(p.vida<=0){morreNpc(p,de,dir);return;}
  if(p.tipo==='civ'){p.est='foge';p.fx=de?de.x:p.x;p.fz=de?de.z:p.z;p.tt=8+Math.random()*6;p.tr=0;p.rendido=false;}
}
function morreNpc(p,de,dir){
  p.morto=true;p.mT=0;p.spd=0;p.mira=false;p.rendido=false;
  if(dir){const a=Math.atan2(dir.x,dir.z);p.caiFrente=Math.cos(angDif(p.h,a))>0;}else p.caiFrente=Math.random()<.5;
  if(p.armaM){p.armaM.parent.remove(p.armaM);p.armaM=null;}
  soltaGrana(p.x,p.z,p.tipo==='pol'?sorte(20,80):sorte(10,60));
  if(p.tipo==='pol'&&Math.random()<.6)soltaArma(p.x+.6,p.z+.3,p.arma==='fuzil'&&Math.random()<.5?'fuzil':'pistola');
  alarme(p.x,p.z,22);
}
function separaGente(){
  const L=GENTE.slice();if(!PL.veic&&!PL.morto)L.push(PL);
  for(let i=0;i<L.length;i++){const a=L[i];if(a.morto||a.veic)continue;for(let j=i+1;j<L.length;j++){const b=L[j];if(b.morto||b.veic)continue;
    const dx=b.x-a.x,dz=b.z-a.z,d2=dx*dx+dz*dz;if(d2>.36||d2<1e-6||Math.abs(a.y-b.y)>1)continue;const d=Math.sqrt(d2),e=(.6-d)/2,ux=dx/d,uz=dz/d;
    if(cabe(a.x-ux*e,a.z-uz*e,a.y,.55)){a.x-=ux*e;a.z-=uz*e;}if(cabe(b.x+ux*e,b.z+uz*e,b.y,.55)){b.x+=ux*e;b.z+=uz*e;}}}
}
function iaGente(dt){
  for(let i=GENTE.length-1;i>=0;i--){const p=GENTE[i];
    if(p.morto){p.mT+=dt;animaPessoa(p,dt);continue;}
    if(p.veic)continue;
    if(p.voo){movePessoa(p,p.vx,p.vz,dt);p.vx*=.97;p.vz*=.97;if(p.chao)p.voo=0;}
    else if(p.fixo)p.spd=0;
    else if(p.ia)p.ia(p,dt);   // gente de missão (fujão, rival) tem cabeça própria
    else if(p.tipo==='pol')iaPol(p,dt);else iaCiv(p,dt);
    animaPessoa(p,dt);}
  separaGente();
}
