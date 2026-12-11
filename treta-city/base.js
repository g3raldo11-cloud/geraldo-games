'use strict';
/* TRETA CITY: base do jogo (cena, mapa de colisão, ruas, cidade, efeitos, som e controles) */

/* ===== utilidades ===== */
const $=id=>document.getElementById(id),PI=Math.PI,TAU=PI*2;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t;
const angDif=(a,b)=>{const d=b-a;return Math.atan2(Math.sin(d),Math.cos(d));};
const TOQUE=matchMedia('(pointer:coarse)').matches&&!matchMedia('(pointer:fine)').matches;
const LS=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v);}catch(e){return null;}};
const CFG=Object.assign({leve:TOQUE,som:true},JSON.parse(LS('tc_cfg')||'{}'));
const salvaCfg=()=>LS('tc_cfg',JSON.stringify(CFG));
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const sorte=(a,b)=>a+Math.random()*(b-a),escolhe=a=>a[Math.random()*a.length|0];
const b64u=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u;};
const reais=n=>'R$ '+Math.round(n).toLocaleString('pt-BR');
const G={st:'carregando',t:0};let mirando=false;

/* ===== cena ===== */
const R=new THREE.WebGLRenderer({antialias:!CFG.leve,powerPreference:'high-performance'});
$('cv').appendChild(R.domElement);
const scene=new THREE.Scene(),HORIZ=new THREE.Color(0xd3e2ec);
scene.fog=new THREE.Fog(HORIZ,90,330);scene.background=HORIZ;
const cam=new THREE.PerspectiveCamera(60,1,.15,600);
const resize=()=>{R.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();};
addEventListener('resize',resize);
const sky=new THREE.Mesh(new THREE.SphereGeometry(1,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
  uniforms:{a:{value:new THREE.Color(0x3f82d1)},b:{value:HORIZ},c:{value:new THREE.Color(0xf2d8ae)}},
  vertexShader:'varying vec3 vp;void main(){vp=normalize(position);vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}',
  fragmentShader:'uniform vec3 a,b,c;varying vec3 vp;void main(){float h=vp.y;vec3 col=h>0.?mix(b,a,pow(clamp(h*1.6,0.,1.),.7)):b;col=mix(col,c,pow(clamp(1.-abs(h*5.),0.,1.),3.)*.35);gl_FragColor=vec4(col,1.);}'}));
sky.renderOrder=-1;sky.frustumCulled=false;scene.add(sky);
scene.add(new THREE.HemisphereLight(0xe6f1ff,0x7a6a58,.85));
const sun=new THREE.DirectionalLight(0xfff0d4,.85);sun.position.set(.55,1,.35);scene.add(sun);
function gfx(){const f=CFG.leve?230:330;scene.fog.near=f*.3;scene.fog.far=f;cam.far=f+40;cam.updateProjectionMatrix();sky.scale.setScalar(f*.95);
  R.setPixelRatio(Math.min(devicePixelRatio||1,CFG.leve?1.25:2));resize();$('gfx').textContent='GRÁFICOS: '+(CFG.leve?'LEVE':'ALTO');}

/* ===== mapa de colisão: células de 0,5 m com chão, parede e topo (feito na conversão) ===== */
const MP=window.MAPA,MW=MP.w,MH=MP.h,X0=MP.x0,Z0=MP.z0,CS=MP.cs,X1=X0+MW*CS,Z1=Z0+MH*CS;
let FL,BK,HB,TP,DRUA,SEGI;
async function imgDados(src){
  let im=null;
  try{if(window.createImageBitmap){const bl=await (await fetch(src)).blob();im=await createImageBitmap(bl,{colorSpaceConversion:'none',premultiplyAlpha:'none'});}}catch(e){im=null;}
  if(!im)im=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src;});
  const c=document.createElement('canvas');c.width=MW;c.height=MH;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0);return x.getImageData(0,0,MW,MH).data;
}
async function carregaMapa(){
  const [A,B]=await Promise.all([imgDados(MP.a),imgDados(MP.b)]),N=MW*MH;
  FL=new Float32Array(N);BK=new Uint8Array(N);HB=new Float32Array(N);TP=new Float32Array(N);
  for(let i=0,j=0;i<N;i++,j+=4){FL[i]=((A[j]<<8|A[j+1])-32768)/10;BK[i]=A[j+2]>127?1:0;HB[i]=((B[j]<<8|B[j+1])-32768)/10;TP[i]=FL[i]+B[j+2]/4;}
}
const cel=(x,z)=>{const ix=Math.floor((x-X0)/CS),iz=Math.floor((z-Z0)/CS);return ix<0||iz<0||ix>=MW||iz>=MH?-1:iz*MW+ix;};
const alt=(x,z)=>{const i=cel(x,z);return i<0?99:BK[i]?HB[i]:FL[i];};        // onde dá pra pisar (fora do mapa = parede)
const piso=(x,z)=>{const i=cel(x,z);return i<0?0:FL[i];};                       // o chão, ignorando paredes
const camBate=(x,y,z)=>{const i=cel(x,z);return i>=0&&(y<FL[i]+.3||BK[i]&&y<TP[i]+.3);};
// tiro e visão: anda pelo raio até bater no cenário
function raioMundo(ox,oy,oz,dx,dy,dz,max){
  for(let t=.15;t<max;t+=.2){const x=ox+dx*t,y=oy+dy*t,z=oz+dz*t,i=cel(x,z);if(i<0)return t;if(y<FL[i]||BK[i]&&y<TP[i])return t;}return max;}
function enxerga(ax,ay,az,bx,by,bz){const dx=bx-ax,dy=by-ay,dz=bz-az,L=Math.hypot(dx,dy,dz);if(L<.5)return true;return raioMundo(ax,ay,az,dx/L,dy/L,dz/L,L)>=L-.4;}

/* ===== ruas de Perdizes (linha do meio de cada rua, ajustada no mapa) ===== */
const RUAS={
av:[[-5.6,147],[-5.5,140.9],[-5.6,134.8],[-5.9,128.7],[-5.6,122.7],[-5.1,119.2],[-3.5,113.4],[-1.9,107.6],[-0.3,101.8],[1.1,96.7],[2.6,90.9],[4.3,85],[5.8,80],[8.3,74.5],[10.6,69],[12.6,63.3],[14.3,57.4],[15.7,51.6],[17.1,45.8],[18.3,40.3],[19.7,34.5],[21.3,28.7],[23.2,23.1],[25.6,17.5],[28,12],[30.1,6.4],[32.1,0.5],[33.3,-5.5],[34.5,-11.4],[35.7,-17.3],[37.2,-21.8],[39.6,-27.3],[41.9,-32.8],[44.1,-38.4],[45.9,-44.1],[47.4,-50],[48.7,-55.9],[49.4,-59.7],[50.5,-65.7],[52.2,-71.4],[54.2,-77.1],[56.4,-82.7],[58.4,-88.4],[60.3,-94.2],[61.5,-99.1],[63.2,-104.9],[64.8,-110.6],[66.2,-116.5],[67,-122.5],[67.4,-128.6],[68.3,-134.6],[69.8,-140],[72.1,-145.5],[72.7,-146.8]],
oeste:[[23.2,23.1],[17.2,20.7],[12.2,19.9],[6.2,18.6],[0.4,17],[-5.3,15.3],[-11,13.4],[-16.4,11.6],[-22,9.7],[-27.7,7.8],[-33.4,6],[-39.1,4],[-44.4,2],[-50,-0.3],[-55.6,-2.5],[-61.3,-4.5],[-67,-6.2],[-72.4,-7.8],[-78.1,-9.9],[-83.6,-12.4],[-89.1,-15],[-94.7,-17.3],[-100,-19.4],[-105.8,-21.2],[-111.1,-22.7]],
sul:[[-5.1,119.2],[-7.1,118.1],[-12.8,116.2],[-18.5,114.3],[-22.8,112.9],[-28.6,111.3],[-34.4,109.7],[-40.1,108.1],[-45.9,106.3],[-49.8,105.1],[-55.6,103.5],[-61.4,102],[-67.2,100.7],[-73.1,99.4],[-79,98.2],[-82.9,97.2],[-88.7,95.6],[-94.4,93.9],[-100.2,92.3],[-106,90.8],[-111.8,89.3]],
leste:[[47.4,-50],[57.3,-49.2],[63.3,-49],[69.3,-48.7],[75.2,-48.2],[80,-47.6],[86,-46.9],[92,-46.2],[98,-45.6],[104,-45.2],[110,-45],[112,-45]]};
const JUNC={oeste:22,sul:5,leste:35};   // ponto da avenida onde cada rua começa
const MEIA={av:4,oeste:3.5,sul:3.5,leste:3.5};  // meia largura da pista
const SEGS=[];
// grafo das ruas: cada ponto é um nó (o começo das ruas secundárias é o mesmo nó da avenida)
const NOS=[],LIG=[];
function montaGrafo(){
  const id={};
  for(const k of ['av','oeste','sul','leste']){const P=RUAS[k];id[k]=[];
    P.forEach((p,i)=>{if(k!=='av'&&i===0){id[k].push(id.av[JUNC[k]]);return;}id[k].push(NOS.length);NOS.push({x:p[0],z:p[1],k,borda:false});LIG.push([]);});
    for(let i=0;i<P.length-1;i++){const a=id[k][i],b=id[k][i+1];LIG[a].push(b);LIG[b].push(a);}}
  for(let n=0;n<NOS.length;n++)if(LIG[n].length===1)NOS[n].borda=true;   // fim de rua na beira do mapa
}
function rotaNos(de,ate){ // Dijkstra no grafo pequeno das ruas
  const N=NOS.length,d=new Float32Array(N).fill(1e9),pr=new Int16Array(N).fill(-1),ok=new Uint8Array(N);d[de]=0;
  for(;;){let u=-1,m=1e9;for(let i=0;i<N;i++)if(!ok[i]&&d[i]<m){m=d[i];u=i;}if(u<0||u===ate)break;ok[u]=1;
    for(const v of LIG[u]){const w=d[u]+Math.hypot(NOS[u].x-NOS[v].x,NOS[u].z-NOS[v].z);if(w<d[v]){d[v]=w;pr[v]=u;}}}
  if(d[ate]>=1e9)return null;const r=[];for(let u=ate;u>=0;u=pr[u])r.push(u);return r.reverse();
}
function noPerto(x,z){let b=0,bd=1e9;for(let i=0;i<NOS.length;i++){const d=(NOS[i].x-x)**2+(NOS[i].z-z)**2;if(d<bd){bd=d;b=i;}}return b;}
function calculaRuas(){
  const N=MW*MH;DRUA=new Float32Array(N).fill(99);SEGI=new Int16Array(N).fill(-1);
  for(const k in RUAS)for(const p of RUAS[k]){const hs=[];for(let dz=-3;dz<=3;dz+=.5)for(let dx=-3;dx<=3;dx+=.5){const i=cel(p[0]+dx,p[1]+dz);if(i>=0&&!BK[i])hs.push(FL[i]);}hs.sort((a,b)=>a-b);p[2]=hs.length?hs[hs.length>>1]:0;}
  for(const k in RUAS){const P=RUAS[k];for(let s=0;s<P.length-1;s++){const a=P[s],b=P[s+1],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);SEGS.push({k,ax:a[0],az:a[1],bx:b[0],bz:b[1],ha:a[2],hb:b[2],dx:dx/L,dz:dz/L,L,hw:MEIA[k]});}}
  const M=16;
  SEGS.forEach((g,si)=>{
    const i0=Math.max(0,Math.floor((Math.min(g.ax,g.bx)-M-X0)/CS)),i1=Math.min(MW-1,Math.floor((Math.max(g.ax,g.bx)+M-X0)/CS));
    const j0=Math.max(0,Math.floor((Math.min(g.az,g.bz)-M-Z0)/CS)),j1=Math.min(MH-1,Math.floor((Math.max(g.az,g.bz)+M-Z0)/CS));
    for(let j=j0;j<=j1;j++){const z=Z0+(j+.5)*CS;for(let i=i0;i<=i1;i++){const x=X0+(i+.5)*CS,t=clamp((x-g.ax)*g.dx+(z-g.az)*g.dz,0,g.L),d=Math.hypot(x-g.ax-g.dx*t,z-g.az-g.dz*t),c=j*MW+i;
      if(d<DRUA[c]){DRUA[c]=d;SEGI[c]=si;}}}});
  // asfalta a pista: tira do caminho os carros "fantasmas" da foto 3D e as copas que descem até o chão
  for(let c=0;c<N;c++){const si=SEGI[c];if(si<0)continue;const g=SEGS[si];if(DRUA[c]>g.hw)continue;
    const x=X0+(c%MW+.5)*CS,z=Z0+(((c/MW)|0)+.5)*CS,h=lerp(g.ha,g.hb,clamp(((x-g.ax)*g.dx+(z-g.az)*g.dz)/g.L,0,1));
    if(BK[c]){if(Math.abs(FL[c]-h)<1.5){BK[c]=0;FL[c]=h;}}else if(Math.abs(FL[c]-h)>.3)FL[c]=h;}
}
const naPista=(x,z)=>{const i=cel(x,z);return i>=0&&SEGI[i]>=0&&DRUA[i]<SEGS[SEGI[i]].hw;};
const naCalcada=c=>!BK[c]&&SEGI[c]>=0&&DRUA[c]>SEGS[SEGI[c]].hw+.4&&DRUA[c]<SEGS[SEGI[c]].hw+7;
// ponto mais perto em qualquer rua
function pontoRua(x,z){let b=null,bd=1e9;for(const g of SEGS){const t=clamp((x-g.ax)*g.dx+(z-g.az)*g.dz,0,g.L),px=g.ax+g.dx*t,pz=g.az+g.dz*t,d=(x-px)**2+(z-pz)**2;if(d<bd){bd=d;b={x:px,z:pz,g,d:Math.sqrt(d)};}}return b;}
// marca uma área (caixa girada) como parede no mapa de colisão (lojas, oficina)
function carimba(cx,cz,rot,w,d,altura,base){
  const c=Math.cos(rot),s=Math.sin(rot),r=Math.hypot(w,d)/2+.5;
  for(let z=cz-r;z<=cz+r;z+=CS/2)for(let x=cx-r;x<=cx+r;x+=CS/2){const dx=x-cx,dz=z-cz,lx=dx*c-dz*s,lz=dx*s+dz*c;if(Math.abs(lx)>w/2||Math.abs(lz)>d/2)continue;
    const i=cel(x,z);if(i<0)continue;BK[i]=1;HB[i]=base+altura;TP[i]=base+altura;}
}

/* ===== o que fica entre a câmera e o jogador some (copa de árvore, marquise, telhado) ===== */
const VISAO={uCam:{value:new THREE.Vector3()},uAlvo:{value:new THREE.Vector3()},uOn:{value:0}};
function vazado(mat){
  mat.onBeforeCompile=s=>{Object.assign(s.uniforms,VISAO);
    s.vertexShader='varying vec3 vMw;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvMw=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader='uniform vec3 uCam,uAlvo;uniform float uOn;varying vec3 vMw;\n'+s.fragmentShader.replace('void main() {',
      'void main() {\nif(uOn>.5){vec3 ab=uAlvo-uCam;float t=clamp(dot(vMw-uCam,ab)/max(dot(ab,ab),1e-4),0.,1.);if(t<.88&&distance(vMw,uCam+ab*t)<mix(1.9,.45,t))discard;}');};
  mat.customProgramCacheKey=()=>'vazado';return mat;}

/* ===== a cidade (foto 3D, sem luz própria) ===== */
let CIDG=null;
function cidadeGeo(p){
  const D=MeshoptDecoder,pos=new Uint8Array(p.nv*8),nrm=new Uint8Array(p.nv*4),uv=new Uint8Array(p.nv*4),idx=new Uint8Array(p.ni*p.is);
  D.decodeVertexBuffer(pos,p.nv,8,b64u(p.p));D.decodeVertexBuffer(nrm,p.nv,4,b64u(p.n));D.decodeVertexBuffer(uv,p.nv,4,b64u(p.u));D.decodeIndexBuffer(idx,p.ni,p.is,b64u(p.i));
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int16Array(pos.buffer),4),3,0,false));
  g.setAttribute('normal',new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(nrm.buffer),4),3,0,true));
  g.setAttribute('uv',new THREE.BufferAttribute(new Int16Array(uv.buffer),2,true));
  g.setIndex(new THREE.BufferAttribute(p.is===4?new Uint32Array(idx.buffer):new Uint16Array(idx.buffer),1));
  g.computeBoundingSphere();return g;
}
function montaCidade(){
  const D=window.CIDADE.perdizes,grp=new THREE.Group(),s=D.sc,off=D.lo.map(v=>v+32768*s),an=Math.min(8,R.capabilities.getMaxAnisotropy());
  const prom=[],tx=D.tex.map(src=>{const im=new Image(),t=new THREE.Texture(im);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=CFG.leve?2:an;
    prom.push(new Promise(ok=>{im.onload=()=>{t.needsUpdate=true;ok();};im.onerror=ok;}));im.src=src;return t;});
  for(const p of D.parts){
    const o={side:THREE.DoubleSide};
    if(p.t>=0){const t=tx[p.t];if(p.uvf!==1){const t2=t.clone();t2.repeat.set(p.uvf,p.uvf);o.map=t2;}else o.map=t;}else o.color=new THREE.Color(p.col[0],p.col[1],p.col[2]);
    if(p.cut)o.alphaTest=.5;
    const m=new THREE.Mesh(cidadeGeo(p),vazado(new THREE.MeshBasicMaterial(o)));
    m.scale.setScalar(s);m.position.set(off[0],off[1],off[2]);m.matrixAutoUpdate=false;m.updateMatrix();grp.add(m);
  }
  scene.add(grp);CIDG=grp;delete window.CIDADE.perdizes;
  return Promise.all(prom);
}
// em volta do pedaço da cidade: chão que acompanha a borda e árvores, pra não aparecer o "fim do mundo"
function montaEntorno(){
  const pts=[],passo=2.5;
  const borda=(x,z)=>{const i=cel(x,z);return i>=0?FL[i]:0;};
  for(let x=X0;x<X1;x+=passo)pts.push([x,Z0+.1]);for(let z=Z0;z<Z1;z+=passo)pts.push([X1-.1,z]);
  for(let x=X1;x>X0;x-=passo)pts.push([x,Z1-.1]);for(let z=Z1;z>Z0;z-=passo)pts.push([X0+.1,z]);
  const hs=pts.map(p=>borda(p[0],p[1])),med=hs.slice().sort((a,b)=>a-b)[hs.length>>1];
  const cx=(X0+X1)/2,cz=(Z0+Z1)/2,AN=[0,10,45,500],pos=[],uv=[],idx=[],n=pts.length;
  for(let a=0;a<AN.length;a++)for(let i=0;i<n;i++){const [x,z]=pts[i],dx=x-cx,dz=z-cz,L=Math.hypot(dx,dz),k=AN[a];
    const px=x+(Math.abs(dx/(X1-X0))>Math.abs(dz/(Z1-Z0))?Math.sign(dx)*k:dx/L*k*.3),pz=z+(Math.abs(dz/(Z1-Z0))>=Math.abs(dx/(X1-X0))?Math.sign(dz)*k:dz/L*k*.3);
    const h=a<2?hs[i]-.06:a===2?lerp(hs[i],med,.7)-.3:med-.5;pos.push(px,h,pz);uv.push(px/8,pz/8);}
  for(let a=0;a<AN.length-1;a++)for(let i=0;i<n;i++){const j=(i+1)%n,A=a*n+i,B=a*n+j,C=(a+1)*n+i,D=(a+1)*n+j;idx.push(A,C,B,B,C,D);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  const tex=canvasTex(128,128,(x,w,h)=>{x.fillStyle='#6f7d4a';x.fillRect(0,0,w,h);for(let i=0;i<2200;i++){const v=rnd();x.fillStyle=v<.5?'rgba(40,55,25,.25)':'rgba(150,160,100,.2)';x.fillRect(rnd()*w,rnd()*h,1+rnd()*3,1+rnd()*3);}});
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:2,polygonOffsetUnits:4}));m.matrixAutoUpdate=false;scene.add(m);
  // árvores em duas fileiras do lado de fora
  const tr=[];seed=99;
  for(const fila of [4,11])for(let i=0;i<n;i+=2){const [x,z]=pts[i],dx=x-cx,dz=z-cz,ox=Math.abs(dx/(X1-X0))>Math.abs(dz/(Z1-Z0))?Math.sign(dx):0,oz=ox?0:Math.sign(dz);
    tr.push([x+ox*(fila+rnd()*4),hs[i]-.1,z+oz*(fila+rnd()*4),4+rnd()*3.5]);}
  const cg=new THREE.IcosahedronGeometry(1,1),tg=new THREE.CylinderGeometry(.18,.25,1,6);tg.translate(0,.5,0);
  const cm=new THREE.InstancedMesh(cg,new THREE.MeshLambertMaterial({color:0xffffff}),tr.length),tm=new THREE.InstancedMesh(tg,new THREE.MeshLambertMaterial({color:0x5b4632}),tr.length);
  const M4=new THREE.Matrix4(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),S=new THREE.Vector3(),C=new THREE.Color();
  tr.forEach((t,i)=>{const r=t[3];M4.compose(V.set(t[0],t[1]+r*1.15,t[2]),Q,S.set(r,r*1.05,r));cm.setMatrixAt(i,M4);C.setHSL(.24+rnd()*.08,.35+rnd()*.15,.24+rnd()*.1);cm.setColorAt(i,C);
    M4.compose(V.set(t[0],t[1],t[2]),Q,S.set(1,r*.9,1));tm.setMatrixAt(i,M4);});
  scene.add(cm,tm);
}
function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;}
// foto de cima da cidade inteira (vira o minimapa)
let SAT=null;
function fotoSatelite(){
  const ppm=CFG.leve?2:4,w=Math.round(MW*CS*ppm),h=Math.round(MH*CS*ppm),rt=new THREE.WebGLRenderTarget(w,h);
  const oc=new THREE.OrthographicCamera(-MW*CS/2,MW*CS/2,MH*CS/2,-MH*CS/2,1,400);
  oc.position.set((X0+X1)/2,200,(Z0+Z1)/2);oc.up.set(0,0,-1);oc.lookAt((X0+X1)/2,0,(Z0+Z1)/2);
  const fog=scene.fog,vis=[];scene.fog=null;scene.children.forEach(o=>{if(o!==CIDG&&o.visible){vis.push(o);o.visible=false;}});
  R.setRenderTarget(rt);R.render(scene,oc);R.setRenderTarget(null);
  const px=new Uint8Array(w*h*4);R.readRenderTargetPixels(rt,0,0,w,h,px);
  scene.fog=fog;vis.forEach(o=>o.visible=true);rt.dispose();
  const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d'),im=x.createImageData(w,h);
  for(let j=0;j<h;j++)im.data.set(px.subarray((h-1-j)*w*4,(h-j)*w*4),j*w*4);
  x.putImageData(im,0,0);SAT={c,ppm};
}

/* ===== sombra redonda embaixo de gente e carro ===== */
const sombraTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,4,32,32,31);
  g.addColorStop(0,'rgba(0,0,0,.85)');g.addColorStop(.55,'rgba(0,0,0,.5)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);})();
const sombraGeo=new THREE.PlaneGeometry(1,1).rotateX(-PI/2);
function novaSombra(w,l,op=.5){const m=new THREE.Mesh(sombraGeo,new THREE.MeshBasicMaterial({map:sombraTex,transparent:true,depthWrite:false,opacity:op,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-6}));
  m.scale.set(w,1,l);m.renderOrder=2;scene.add(m);return m;}

/* ===== efeitos: fumaça, fogo, clarão do tiro, sangue, faísca e o rastro da bala ===== */
const fxTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,1,32,32,31);
  g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.4,'rgba(255,255,255,.6)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);})();
const PART=[];let partI=0;
const FXD={
  fumaca:{c:0x6b6b6b,d:1.6,s0:.6,s1:2.6,a:.55,add:false,vy:1.2,esp:.5},
  fumacaPreta:{c:0x222222,d:2.2,s0:.8,s1:3.4,a:.6,add:false,vy:1.6,esp:.4},
  fogo:{c:0xff7a1a,d:.55,s0:.9,s1:.3,a:.9,add:true,vy:2.2,esp:.5},
  clarao:{c:0xffd27a,d:.06,s0:.45,s1:.55,a:1,add:true,vy:0,esp:0},
  sangue:{c:0x8a0d0d,d:.35,s0:.2,s1:.55,a:.85,add:false,vy:-.5,esp:.6},
  faisca:{c:0xd8c8a0,d:.25,s0:.12,s1:.4,a:.8,add:false,vy:.4,esp:.6},
  explosao:{c:0xffa040,d:.7,s0:2,s1:6,a:1,add:true,vy:1,esp:1.5},
  poeira:{c:0xb9ab92,d:.8,s0:.4,s1:1.4,a:.4,add:false,vy:.3,esp:.8},
};
function fx(tipo,x,y,z){
  const D=FXD[tipo];let p=PART[partI];
  if(!p){const mat=new THREE.SpriteMaterial({map:fxTex,transparent:true,depthWrite:false,fog:true});const s=new THREE.Sprite(mat);s.renderOrder=3;scene.add(s);p=PART[partI]={s,t:0,d:0,v:new THREE.Vector3()};}
  partI=(partI+1)%(CFG.leve?60:110);
  const m=p.s.material;m.color.setHex(D.c);m.blending=D.add?THREE.AdditiveBlending:THREE.NormalBlending;
  p.s.position.set(x,y,z);p.v.set((Math.random()-.5)*D.esp,D.vy*(.6+Math.random()*.6),(Math.random()-.5)*D.esp);p.t=0;p.d=D.d*(.8+Math.random()*.4);p.D=D;p.s.visible=true;
  p.s.scale.setScalar(D.s0);m.opacity=D.a;m.rotation=Math.random()*TAU;
}
const RAST=[];let rastI=0;
const rastGeo=new THREE.BoxGeometry(.025,.025,1).translate(0,0,.5);
function rastro(ax,ay,az,bx,by,bz,cor=0xffe8a0){
  let r=RAST[rastI];if(!r){r={m:new THREE.Mesh(rastGeo,new THREE.MeshBasicMaterial({color:cor,transparent:true,opacity:.85,depthWrite:false})),t:0};r.m.renderOrder=3;scene.add(r.m);RAST[rastI]=r;}
  rastI=(rastI+1)%20;r.m.material.color.setHex(cor);r.m.position.set(ax,ay,az);r.m.lookAt(bx,by,bz);r.m.scale.set(1,1,Math.hypot(bx-ax,by-ay,bz-az));r.t=.07;r.m.visible=true;r.m.material.opacity=.85;
}
function fxUpd(dt){
  for(const p of PART){if(!p||!p.s.visible)continue;p.t+=dt;const k=p.t/p.d;if(k>=1){p.s.visible=false;continue;}
    p.s.position.addScaledVector(p.v,dt);p.s.scale.setScalar(lerp(p.D.s0,p.D.s1,k));p.s.material.opacity=p.D.a*(1-k)*(k<.1&&!p.D.add?k*10:1);}
  for(const r of RAST){if(!r||!r.m.visible)continue;r.t-=dt;if(r.t<=0)r.m.visible=false;else r.m.material.opacity=r.t/.07*.85;}
}

/* ===== som (feito na hora, sem arquivo) ===== */
let AC=null,MASTER=null,RUIDO=null;
const ac=()=>{if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)();MASTER=AC.createGain();MASTER.gain.value=.75;MASTER.connect(AC.destination);}catch(e){}}if(AC&&AC.state==='suspended')AC.resume();return AC;};
function bip(f0,f1,d,tipo='sine',vol=.18,atraso=0){if(!CFG.som)return;const a=ac();if(!a)return;const t=a.currentTime+atraso,o=a.createOscillator(),g=a.createGain();o.type=tipo;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+d);
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(MASTER);o.start(t);o.stop(t+d+.02);}
function chiado(d,vol=.2,f=900,tipo='bandpass',atraso=0){if(!CFG.som||vol<.004)return;const a=ac();if(!a)return;
  if(!RUIDO){const n=a.sampleRate*3|0;RUIDO=a.createBuffer(1,n,a.sampleRate);const c=RUIDO.getChannelData(0);for(let i=0;i<n;i++)c[i]=Math.random()*2-1;}
  const t=a.currentTime+atraso,s=a.createBufferSource(),q=a.createBiquadFilter(),g=a.createGain();s.buffer=RUIDO;q.type=tipo;q.frequency.value=f;
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(q).connect(g).connect(MASTER);s.start(t,Math.random()*1.5);s.stop(t+d+.05);}
const volDist=(x,z)=>{const d=Math.hypot(x-cam.position.x,z-cam.position.z);return clamp(1-d/110,0,1)**1.5;};
const SOM_TIRO={
  pistola:v=>{chiado(.16,.5*v,1900,'lowpass');bip(190,60,.09,'square',.12*v);},
  sub:v=>{chiado(.09,.38*v,2400,'lowpass');bip(230,80,.05,'square',.09*v);},
  fuzil:v=>{chiado(.15,.5*v,2800,'lowpass');bip(170,50,.07,'square',.11*v);},
  carabina:v=>{chiado(.28,.6*v,1500,'lowpass');bip(120,40,.13,'square',.13*v);},
  escopeta:v=>{chiado(.38,.75*v,950,'lowpass');bip(95,35,.2,'square',.16*v);},
  sniper:v=>{chiado(.55,.8*v,1300,'lowpass');bip(85,30,.28,'square',.17*v);},
};
const SFX={
  tiro:(a,x,z)=>{const v=x===undefined?1:volDist(x,z);if(v>0)(SOM_TIRO[a]||SOM_TIRO.pistola)(v);},
  soco:()=>chiado(.12,.3,600),chute:()=>chiado(.18,.32,420),vento:()=>chiado(.1,.12,3200,'highpass'),
  acerto:()=>chiado(.08,.22,350),pulo:()=>bip(260,520,.16,'triangle',.12),cai:()=>chiado(.1,.18,220),
  vazio:()=>bip(1400,1300,.03,'square',.06),recarga:()=>{bip(700,500,.05,'square',.07);bip(900,1200,.05,'square',.07,.25);},
  troca:()=>bip(500,700,.05,'triangle',.08),
  grana:()=>{bip(1568,1568,.08,'square',.07);bip(2093,2093,.25,'square',.07,.08);chiado(.15,.08,5000,'highpass',.05);},
  item:()=>{bip(880,880,.06,'square',.07);bip(1320,1320,.16,'square',.07,.06);},
  porta:()=>{chiado(.08,.18,700);bip(150,90,.1,'triangle',.1,.08);},
  bate:v=>{chiado(.3,.5*v,300,'lowpass');chiado(.2,.25*v,2500,'highpass');},
  buzina:()=>{bip(415,415,.35,'square',.07);bip(523,523,.35,'square',.06);},
  explosao:(x,z)=>{const v=volDist(x,z);chiado(1.4,.9*v,180,'lowpass');chiado(.6,.5*v,800,'lowpass');bip(70,25,.9,'sine',.4*v);},
  estrela:()=>{bip(660,660,.08,'square',.06);bip(990,990,.12,'square',.06,.09);},
  ferramenta:()=>{for(let i=0;i<5;i++)chiado(.07,.15,2600+i*300,'bandpass',i*.14);bip(300,600,.2,'triangle',.08,.75);},
  alarme:()=>{for(let i=0;i<4;i++)bip(950,950,.12,'square',.05,i*.25);},
  morte:()=>{bip(300,70,.9,'sawtooth',.12);},
};
// motor (contínuo) e sirene
const MOTOR={o:null,g:null,f:null},SIR={o:null,g:null};
function motorSom(rpm,on){const a=AC;if(!a)return;
  if(!MOTOR.o){MOTOR.o=a.createOscillator();MOTOR.o.type='sawtooth';MOTOR.f=a.createBiquadFilter();MOTOR.f.type='lowpass';MOTOR.g=a.createGain();MOTOR.g.gain.value=0;MOTOR.o.connect(MOTOR.f).connect(MOTOR.g).connect(MASTER);MOTOR.o.start();}
  const t=a.currentTime;MOTOR.o.frequency.setTargetAtTime(34+rpm*95,t,.06);MOTOR.f.frequency.setTargetAtTime(260+rpm*800,t,.06);MOTOR.g.gain.setTargetAtTime(on&&CFG.som?.05+rpm*.05:0,t,.1);}
function sireneSom(vol){const a=AC;if(!a)return;
  if(!SIR.o){SIR.o=a.createOscillator();SIR.o.type='triangle';SIR.o.frequency.value=800;const l=a.createOscillator(),lg=a.createGain();l.frequency.value=.9;lg.gain.value=320;l.connect(lg).connect(SIR.o.frequency);l.start();
    SIR.g=a.createGain();SIR.g.gain.value=0;SIR.o.connect(SIR.g).connect(MASTER);SIR.o.start();}
  SIR.g.gain.setTargetAtTime(CFG.som?vol*.045:0,a.currentTime,.25);}

/* ===== controles ===== */
const K=new Set(),IN={fogo:false,mira:false,pulo:0,soco:0,chute:0,flex:0,carro:0,acao:false,troca:0,recarga:0,buzina:false,freio:false,slot:-1};
let camY=PI,camP=.3,camD=5.2,camDV=5.2,camMexeu=0,travado=false,semTrava=false;
const joy={id:null,x0:0,y0:0,x:0,y:0},look={id:null,x:0,y:0};
addEventListener('keydown',e=>{
  if(e.target.tagName==='INPUT')return;const c=e.code;
  if(c==='Escape'||c==='KeyP'){if(G.st==='jogo')pausa(true);else if(G.st==='pausa')pausa(false);else if(G.st==='loja')fechaLoja();return;}
  if(G.st==='loja'){const n=parseInt(e.key,10);if(n>=1&&n<=9)compraItem(n-1);return;}
  if(G.st!=='jogo')return;
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab'].includes(c))e.preventDefault();
  if(e.repeat)return;K.add(c);
  if(c==='Space'){IN.pulo=8;IN.freio=true;}
  if(c==='KeyF'||c==='Enter')IN.carro=8;
  if(c==='KeyE')IN.acao=true;
  if(c==='KeyQ'||c==='Tab')IN.troca=1;
  if(c==='KeyR')IN.recarga=1;
  if(c==='KeyJ')IN.soco=8;if(c==='KeyK')IN.chute=8;if(c==='KeyT')IN.flex=8;
  if(c==='KeyH')IN.buzina=true;
  if(/^Digit[1-8]$/.test(c))IN.slot=+c.slice(5)-1;
});
addEventListener('keyup',e=>{K.delete(e.code);if(e.code==='KeyE')IN.acao=false;if(e.code==='KeyH')IN.buzina=false;if(e.code==='Space')IN.freio=false;});
addEventListener('blur',()=>{K.clear();IN.fogo=IN.mira=IN.acao=IN.buzina=IN.freio=false;});
const cvEl=R.domElement;let arr=null;
cvEl.addEventListener('mousedown',e=>{if(G.st!=='jogo'||TOQUE)return;ac();
  if(!travado&&!semTrava){try{const p=cvEl.requestPointerLock();if(p&&p.catch)p.catch(()=>{semTrava=true;});}catch(err){semTrava=true;}
    setTimeout(()=>{if(!travado)semTrava=true;},800);if(!semTrava)return;}   // sem trava do mouse: arrasta pra girar
  if(e.button===0)IN.fogo=true;if(e.button===2)IN.mira=true;arr={x:e.clientX,y:e.clientY};});
addEventListener('mouseup',e=>{if(e.button===0)IN.fogo=false;if(e.button===2)IN.mira=false;arr=null;});
addEventListener('mousemove',e=>{if(G.st!=='jogo'||TOQUE)return;let dx,dy;
  if(travado){dx=e.movementX;dy=e.movementY;}else if(arr&&e.buttons){dx=(e.clientX-arr.x)*1.8;dy=(e.clientY-arr.y)*1.8;arr.x=e.clientX;arr.y=e.clientY;}else return;
  const s=.0024*(mirando?(PL.arma==='sniper'?.25:.55):1);camY-=dx*s;camP=clamp(camP+dy*s,-.55,1.35);camMexeu=2.2;});
document.addEventListener('pointerlockchange',()=>{const t=document.pointerLockElement===cvEl;if(travado&&!t&&G.st==='jogo')pausa(true);travado=t;});
document.addEventListener('pointerlockerror',()=>{semTrava=true;});
cvEl.addEventListener('wheel',e=>{camDV=clamp(camDV+Math.sign(e.deltaY)*.7,3,13);},{passive:true});
cvEl.addEventListener('contextmenu',e=>e.preventDefault());
// toque: lado esquerdo anda (ou dirige), lado direito gira a câmera
const stickEl=$('stick'),knob=stickEl.firstElementChild;
addEventListener('touchstart',e=>{if(G.st!=='jogo')return;ac();for(const t of e.changedTouches){if(t.target.closest&&t.target.closest('.tb,#menuB'))continue;
  if(t.clientX<innerWidth*.42&&joy.id===null){joy.id=t.identifier;joy.x0=t.clientX;joy.y0=t.clientY;joy.x=joy.y=0;stickEl.style.display='block';stickEl.style.left=t.clientX+'px';stickEl.style.top=t.clientY+'px';knob.style.transform='';}
  else if(look.id===null){look.id=t.identifier;look.x=t.clientX;look.y=t.clientY;}}},{passive:true});
addEventListener('touchmove',e=>{for(const t of e.changedTouches){
  if(t.identifier===joy.id){let dx=t.clientX-joy.x0,dy=t.clientY-joy.y0;const L=Math.hypot(dx,dy),M=55;if(L>M){dx*=M/L;dy*=M/L;}joy.x=dx/M;joy.y=dy/M;knob.style.transform=`translate(${dx}px,${dy}px)`;}
  else if(t.identifier===look.id){camY-=(t.clientX-look.x)*.0075;camP=clamp(camP+(t.clientY-look.y)*.005,-.4,1.3);look.x=t.clientX;look.y=t.clientY;camMexeu=2.2;}}},{passive:true});
const fimToque=e=>{for(const t of e.changedTouches){if(t.identifier===joy.id){joy.id=null;joy.x=joy.y=0;stickEl.style.display='none';}if(t.identifier===look.id)look.id=null;}};
addEventListener('touchend',fimToque,{passive:true});addEventListener('touchcancel',fimToque,{passive:true});
function botaoToque(id,desce,sobe){const b=$(id);
  b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();ac();b.classList.add('on');desce(b);});
  const fim=()=>{if(!b.classList.contains('on'))return;b.classList.remove('on');sobe&&sobe(b);};
  b.addEventListener('pointerup',fim);b.addEventListener('pointercancel',fim);b.addEventListener('pointerleave',fim);}
let corrida=false;
botaoToque('tPulo',()=>{IN.pulo=8;IN.freio=true;},()=>{IN.freio=false;});
botaoToque('tTiro',()=>{if(PL.veic)IN.buzina=true;else{IN.fogo=true;IN.soco=PL.arma?0:8;}},()=>{IN.fogo=false;IN.buzina=false;});
botaoToque('tArma',()=>{IN.troca=1;});
botaoToque('tCarro',()=>{IN.carro=8;});
botaoToque('tAcao',()=>{IN.acao=true;},()=>{IN.acao=false;});
botaoToque('tCorre',b=>{corrida=!corrida;},b=>{b.classList.toggle('lig',corrida);});
