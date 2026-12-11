'use strict';
/* TRETA CITY: modo ONLINE. Até 4 jogadores na mesma cidade.
   Cada um roda a sua cidade (gente, trânsito e polícia são de cada um); o jogo troca só os jogadores:
   onde estão, a pé ou de carro, tiros, porrada e batidas. PeerJS + WebRTC: quem cria a sala é o centro e repassa tudo. */
const NET={on:false,host:false,peer:null,conn:null,conns:new Map(),me:0,sala:'',nick:'',ids:2,lista:[],tick:0,antes:null,mortoAntes:false,ult:null,ctrl:0,pend:null};
const REMOTOS=new Map();   // id → jogador de fora (boneco, carro e plaquinha com o nome)
const NCH='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',SALA_ID=c=>'tretacity-'+c,MAXJ=4;
const COR_J=['#ffd21f','#5dc8ff','#ff6ad5','#7dff6a','#ff9a3d'];
const tcv=()=>'tc1|'+(window.CARROS?CARROS.list.length:0)+'|'+(window.NPCS?NPCS.chars.length:0)+'|'+Object.keys(ARM).length;   // só joga junto quem tem o mesmo jogo
const nickOk=n=>(String(n||'').replace(/[^\p{L}\p{N} _\-.!?]/gu,'').replace(/\s+/g,' ').trim().slice(0,14))||'B3NNY';
const num=(v,lo,hi,d=0)=>{v=+v;return Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):d;};
const r2=v=>Math.round(v*100)/100,r3=v=>Math.round(v*1000)/1000;
const netS=t=>{$('netS').textContent=t;};
const hist=h=>{try{history.replaceState(null,'',h);}catch(e){}};   // dentro de um quadro o navegador pode recusar
const EMQUADRO=(()=>{try{return window.self!==window.top;}catch(e){return true;}})();
const nomeDe=id=>id===NET.me?NET.nick:((NET.lista.find(j=>j.id===id)||{}).n||'Alguém');

/* ===== conexão ===== */
function netLib(){return new Promise((ok,no)=>{if(window.Peer)return ok();const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js';
  s.onload=()=>window.Peer?ok():no('lib');s.onerror=()=>no('lib');document.head.appendChild(s);});}
function mkPeer(id){   // abre um "número" no servidor gratuito do PeerJS (null = número aleatório)
  return new Promise((ok,no)=>{let p,done=0;const o=window.TC_PEER||{debug:0};   // TC_PEER: outro servidor de PeerJS (pra testar)
    try{p=id?new Peer(id,o):new Peer(o);}catch(e){no('net');return;}
    const t=setTimeout(()=>{if(done)return;done=1;no('tempo');try{p.destroy();}catch(e){}},12000);
    p.on('open',()=>{if(done)return;done=1;clearTimeout(t);ok(p);});
    p.on('error',e=>{const k=e&&e.type||'net';if(!done){done=1;clearTimeout(t);no(k);try{p.destroy();}catch(_){}}else if(p._erro)p._erro(k);});});}
const ERROS={lib:'Não consegui carregar o online (sem internet?).',tempo:'Demorou demais pra conectar. Tente de novo.',vazio:'Não achei essa sala. Confira o código.',
  cheia:'Essa sala já tem 4 jogadores.',versao:'Vocês estão com versões diferentes do jogo: os dois precisam recarregar a página.',
  'unavailable-id':'Não consegui abrir a sala. Tente de novo.','browser-incompatible':'Este navegador não tem o online (WebRTC).',net:'Sem conexão com o servidor do online.'};
function netErro(k){NET.ctrl++;fechaTudo();netS((ERROS[k]||ERROS.net)+(EMQUADRO&&k!=='vazio'&&k!=='cheia'&&k!=='versao'?' Aqui dentro o online pode estar bloqueado: abra o jogo no site.':''));painel();}
function envia1(c,o){if(c&&c.open)try{c.send(o);}catch(e){}}
function enviaTodos(o){if(NET.host){o.de=NET.me;for(const c of NET.conns.values())envia1(c,o);}else envia1(NET.conn,o);}
function novoCodigo(){let s='';for(let i=0;i<5;i++)s+=NCH[Math.random()*NCH.length|0];return s;}
async function criaSala(){
  if(NET.on||NET.pend)return;NET.nick=nickOk($('netNick').value);LS('tc_nick',NET.nick);const ctrl=++NET.ctrl;NET.pend='cria';painel();
  netS('Abrindo a sala...');
  try{await netLib();}catch(e){if(ctrl===NET.ctrl)netErro('lib');return;}
  for(let k=0;k<4;k++){const code=novoCodigo();let p;
    try{p=await mkPeer(SALA_ID(code));}catch(e){if(ctrl!==NET.ctrl)return;if(e==='unavailable-id')continue;netErro(e);return;}
    if(ctrl!==NET.ctrl){try{p.destroy();}catch(e){}return;}
    hospeda(p,code);return;}
  netErro('unavailable-id');
}
function hospeda(p,code){
  Object.assign(NET,{on:true,host:true,peer:p,sala:code,me:1,ids:2,pend:null,lista:[{id:1,n:NET.nick}]});
  p.on('connection',c=>{
    const t=setTimeout(()=>{if(!c._id)try{c.close();}catch(e){}},10000);
    c.on('data',d=>{if(!d||typeof d!=='object'||NET.peer!==p)return;
      if(!c._id){if(d.t!=='hi')return;clearTimeout(t);
        if(d.v!==tcv()){envia1(c,{t:'versao'});setTimeout(()=>{try{c.close();}catch(e){}},600);return;}
        if(NET.conns.size>=MAXJ-1){envia1(c,{t:'cheia'});setTimeout(()=>{try{c.close();}catch(e){}},600);return;}
        c._id=NET.ids++;c._n=nickOk(d.n);NET.conns.set(c._id,c);NET.lista.push({id:c._id,n:c._n});
        envia1(c,{t:'wel',id:c._id,sala:code});enviaTodos({t:'pl',lista:NET.lista});aviso(c._n.toUpperCase()+' ENTROU NA SALA',3);painel();return;}
      if(d.t==='pl'||d.t==='wel')return;
      d.de=c._id;   // o centro carimba quem mandou (ninguém se passa por outro)
      recebe(d);
      if(d.para){const o=NET.conns.get(d.para|0);if(o&&d.para!==c._id)envia1(o,d);}   // recado pra um só (pancada)
      else for(const [id,o] of NET.conns)if(id!==c._id)envia1(o,d);});
    const sai=()=>{clearTimeout(t);if(!c._id||!NET.conns.has(c._id))return;NET.conns.delete(c._id);NET.lista=NET.lista.filter(j=>j.id!==c._id);
      tiraRemoto(c._id);enviaTodos({t:'pl',lista:NET.lista});aviso(c._n.toUpperCase()+' SAIU DA SALA',3);painel();};
    c.on('close',sai);c.on('error',sai);});
  p.on('disconnected',()=>{if(NET.peer===p)try{p.reconnect();}catch(e){}});   // volta pro servidor pra mais gente poder entrar
  p._erro=k=>{if(k==='network'||k==='server-error'||k==='socket-error')netS('Sem servidor agora: quem já entrou continua jogando.');};
  netS('Sala aberta! Passe o código ou o link pros amigos.');painel();if(location.hash!=='#sala-'+code)hist('#sala-'+code);
}
async function entraSala(){
  if(NET.on||NET.pend)return;const code=($('netCod').value||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  if(code.length!==5){netS('O código tem 5 letras e números.');return;}
  NET.nick=nickOk($('netNick').value);LS('tc_nick',NET.nick);const ctrl=++NET.ctrl;NET.pend='entra';painel();netS('Procurando a sala '+code+'...');
  try{await netLib();}catch(e){if(ctrl===NET.ctrl)netErro('lib');return;}
  let p;try{p=await mkPeer(null);}catch(e){if(ctrl===NET.ctrl)netErro(e);return;}
  if(ctrl!==NET.ctrl){try{p.destroy();}catch(e){}return;}
  NET.peer=p;let c=null,ok=false;
  const t=setTimeout(()=>{if(!ok&&ctrl===NET.ctrl)netErro('tempo');},14000);
  p._erro=k=>{if(!ok&&ctrl===NET.ctrl){clearTimeout(t);netErro(k==='peer-unavailable'?'vazio':k);}};
  try{c=p.connect(SALA_ID(code),{reliable:true,serialization:'json'});}catch(e){clearTimeout(t);netErro('net');return;}
  c.on('open',()=>envia1(c,{t:'hi',v:tcv(),n:NET.nick}));
  c.on('data',d=>{if(!d||typeof d!=='object'||ctrl!==NET.ctrl)return;
    if(!ok){if(d.t==='wel'){ok=true;clearTimeout(t);Object.assign(NET,{on:true,host:false,conn:c,me:num(d.id,1,99,0)|0,sala:code,pend:null});
        netS('Você entrou na sala '+code+'!');if(location.hash!=='#sala-'+code)hist('#sala-'+code);painel();}
      else if(d.t==='cheia'||d.t==='versao'){clearTimeout(t);netErro(d.t);}
      return;}
    recebe(d);});
  c.on('close',()=>{if(ok&&ctrl===NET.ctrl){NET.ctrl++;fechaTudo();netS('A sala fechou (quem criou saiu).');aviso('A SALA FECHOU',3);painel();}});
  c.on('error',()=>{});
}
function fechaTudo(){
  for(const c of NET.conns.values())try{c.close();}catch(e){}
  try{NET.conn&&NET.conn.close();}catch(e){}try{NET.peer&&NET.peer.destroy();}catch(e){}
  Object.assign(NET,{on:false,host:false,peer:null,conn:null,me:0,sala:'',pend:null,lista:[]});NET.conns.clear();
  for(const id of [...REMOTOS.keys()])tiraRemoto(id);
  if(/^#sala-/.test(location.hash))hist(location.pathname+location.search);
}
function saiSala(){NET.ctrl++;fechaTudo();netS('Você saiu da sala.');painel();}

/* ===== o que chega ===== */
function recebe(d){
  const de=d.de|0;
  if(d.t==='pl'&&!NET.host){if(Array.isArray(d.lista)){const ant=new Set(NET.lista.map(j=>j.id));
      NET.lista=d.lista.slice(0,MAXJ).map(j=>({id:num(j.id,1,99,0)|0,n:nickOk(j.n)}));
      for(const j of NET.lista)if(!ant.has(j.id)&&ant.size&&j.id!==NET.me)aviso(j.n.toUpperCase()+' ENTROU NA SALA',3);
      for(const id of [...REMOTOS.keys()])if(!NET.lista.some(j=>j.id===id)){aviso(nomeDe(id).toUpperCase()+' SAIU DA SALA',3);tiraRemoto(id);}
      for(const [id,r] of REMOTOS){const j=NET.lista.find(j=>j.id===id);if(j&&j.n!==r.n){r.n=j.n;r.tagV='';}}painel();}return;}
  if(!de||de===NET.me)return;
  if(d.t==='s')estadoRemoto(de,d);
  else if(d.t==='tiro')tiroRemoto(de,d);
  else if(d.t==='hit'&&d.para===NET.me){if(PL.morto||G.st==='titulo')return;const dano=num(d.dano,0,200);NET.ult={id:de,t:performance.now()};
    danoJogador(dano,null);SFX.acerto();if(d.tipo==='soco'){tremor(.12);}}
  else if(d.t==='hitCarro'&&d.para===NET.me){if(PL.veic){NET.ult={id:de,t:performance.now()};danoCarro(PL.veic,num(d.dano,0,200),null);}}
  else if(d.t==='morreu'){const por=d.por|0;
    aviso(por===NET.me?'VOCÊ DERRUBOU '+nomeDe(de).toUpperCase()+'!':por?nomeDe(por).toUpperCase()+' DERRUBOU '+nomeDe(de).toUpperCase():nomeDe(de).toUpperCase()+' SE DEU MAL',3);
    if(por===NET.me){PL.grana+=50;SFX.grana();}}
}
function novoRemoto(id){
  const p=novaPessoa(montaB3nny(),{tipo:'rem',alt:1.85,remoto:true,rid:id,montado:false});
  const cv=document.createElement('canvas');cv.width=256;cv.height=96;const tex=new THREE.CanvasTexture(cv);
  const tag=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,depthTest:false,transparent:true}));tag.scale.set(2.2,.825,1);tag.renderOrder=20;scene.add(tag);
  const r={id,n:nomeDe(id),p,car:null,tag,cv,tex,tagV:'',s:null,t:0,vx:0,vz:0,vis:true,cor:COR_J[(id-1)%COR_J.length]};
  REMOTOS.set(id,r);return r;
}
function tiraRemoto(id){const r=REMOTOS.get(id);if(!r)return;REMOTOS.delete(id);
  largaCarro(r);const p=r.p;if(p.armaM){p.armaM.parent&&p.armaM.parent.remove(p.armaM);}
  if(p.J.root.parent)p.J.root.parent.remove(p.J.root);p.J.m.skeleton.dispose();p.J.m.geometry.dispose();scene.remove(p.sombra);p.sombra.material.dispose();
  scene.remove(r.tag);r.tag.material.dispose();r.tex.dispose();}
function largaCarro(r){const v=r.car;if(!v)return;r.car=null;const p=r.p;
  if(p.montado){if(p.J.root.parent)p.J.root.parent.remove(p.J.root);scene.add(p.J.root);p.montado=false;}
  p.J.root.visible=true;p.veic=null;
  // o carro fica parado na sua cidade (vira um carro largado qualquer)
  if(VEIC.includes(v)){v.remoto=false;v.dono=0;v.tipo='largado';v.ocupado=false;v.ia=null;r.ultCarro=v;}}
function poeNoCarro(r,d){
  const p=r.p,id=String(d.c);if(!defVeic(id))return;
  if(r.car&&r.car.def.id===id)return;largaCarro(r);
  let v=r.ultCarro&&VEIC.includes(r.ultCarro)&&r.ultCarro.def.id===id&&!r.ultCarro.queimado&&r.ultCarro!==PL.veic&&Math.hypot(r.ultCarro.x-d.x,r.ultCarro.z-d.z)<8?r.ultCarro:null;
  if(!v){const co=num(d.co,-1,0xffffff,-1);v=montaVeiculo(id,co<0?undefined:co,d.po?'viatura':'remoto');v.x=num(d.x,-800,800);v.z=num(d.z,-800,800);v.h=num(d.h,-99,99);alturaVeic(v,0,true);}
  v.tipo='remoto';v.remoto=true;v.dono=r.id;v.ocupado=true;v.ia=null;v.fixo=false;r.car=v;p.veic=v;
  if(v.moto||id==='conversivel'){p.montado=true;v.corpo.add(p.J.root);if(v.moto)p.J.root.position.set(0,-.27,-.3);else p.J.root.position.set(.4,-.62,-.35);p.J.root.rotation.set(0,0,0);}
  else p.J.root.visible=false;
  if(p.armaM)p.armaM.visible=false;
}
function estadoRemoto(id,d){
  let r=REMOTOS.get(id);if(!r){if(!NET.lista.some(j=>j.id===id)&&!NET.host)return;r=novoRemoto(id);}
  const now=performance.now(),s={x:num(d.x,-800,800),y:num(d.y,-50,300),z:num(d.z,-800,800),h:num(d.h,-99,99),sp:num(d.sp,0,15),a:ARM[d.a]?d.a:'mao',
    mi:!!d.mi,at:typeof d.at==='string'&&PA[d.at]?d.at:null,mo:!!d.mo,cf:!!d.cf,ch:!!d.ch,vy:num(d.vy,-60,60),vi:num(d.vi,0,100,100),w:num(d.w,0,5)|0,
    c:typeof d.c==='string'&&defVeic(d.c)?d.c:null,co:d.co,po:!!d.po,v:num(d.v,-80,80),vl:num(d.vl,-80,80),st:num(d.st,-1,1),gr:num(d.gr,-9,9),q:num(d.q,0,2)|0,vd:num(d.vd,0,100,100)};
  if(r.s&&!r.s.c&&!s.c){const dt=(now-r.t)/1000;if(dt>.02&&dt<1){r.vx=clamp((s.x-r.s.x)/dt,-12,12);r.vz=clamp((s.z-r.s.z)/dt,-12,12);}}else{r.vx=r.vz=0;}
  const primeiro=!r.s;r.s=s;r.t=now;
  if(s.c)poeNoCarro(r,Object.assign({},d,s));else if(r.car)largaCarro(r);
  if(primeiro){const p=r.p;p.x=s.x;p.y=s.y;p.z=s.z;p.h=s.h;}
}
function tiroRemoto(id,d){
  const o=Array.isArray(d.o)?{x:num(d.o[0],-800,800),y:num(d.o[1],-50,300),z:num(d.o[2],-800,800)}:null;if(!o)return;
  const a=ARM[d.a]?d.a:'pistola';
  if(Array.isArray(d.e))for(const e of d.e.slice(0,12))if(Array.isArray(e))rastro(o.x,o.y,o.z,num(e[0],-800,800),num(e[1],-50,300),num(e[2],-800,800));
  fx('clarao',o.x,o.y,o.z);SFX.tiro(a,o.x,o.z);alarme(o.x,o.z,38);
}

/* ===== o que eu mando (12 vezes por segundo) ===== */
function meuEstado(){
  const v=PL.veic,s={t:'s',x:r2(PL.x),y:r2(PL.y),z:r2(PL.z),h:r3(PL.h),sp:r2(PL.spd||0),a:PL.arma,mi:PL.mira?1:0,at:PL.atk||0,mo:PL.morto?1:0,cf:PL.caiFrente?1:0,
    ch:PL.chao?1:0,vy:r2(PL.vy||0),vi:Math.round(clamp(PL.vida,0,100)),w:PROC.nivel|0};
  if(v)Object.assign(s,{c:v.def.id,co:v.cor===undefined?-1:v.cor,po:v.luzes?1:0,x:r2(v.x),y:r2(v.y),z:r2(v.z),h:r3(v.h),v:r2(v.v),vl:r2(v.vl),st:r2(v.vol),gr:r2(v.giroR+v.wy),
    q:v.queimado?2:v.fogo>0?1:0,vd:Math.round(clamp(v.vida,0,100))});
  return s;
}
setInterval(()=>{if(!NET.on||G.st==='titulo'||G.st==='carregando')return;enviaTodos(meuEstado());},83);
// tiros, porrada e batida em quem é de fora (chamados pelo jogo)
function netTiro(a,o,fins){if(!NET.on)return;enviaTodos({t:'tiro',a,o:[r2(o.x),r2(o.y),r2(o.z)],e:fins.slice(0,12).map(e=>[r2(e[0]),r2(e[1]),r2(e[2])])});}
function netFere(p,dano,tipo){if(!NET.on||!p.remoto)return;const m={t:'hit',para:p.rid,dano:Math.round(dano),tipo};if(NET.host){m.de=NET.me;envia1(NET.conns.get(p.rid),m);}else envia1(NET.conn,m);
  fx('sangue',p.x,p.y+1.3,p.z);}
function netDanoCarro(v,dano){if(!NET.on||!v.remoto)return;const m={t:'hitCarro',para:v.dono,dano:Math.round(dano*10)/10};if(NET.host){m.de=NET.me;envia1(NET.conns.get(v.dono),m);}else envia1(NET.conn,m);}
function netQuemBateu(v){if(v&&v.dono)NET.ult={id:v.dono,t:performance.now()};}
const pessoasRemotas=()=>{const L=[];for(const r of REMOTOS.values())if(r.vis&&r.s&&!r.p.veic&&!r.p.morto)L.push(r.p);return L;};

/* ===== todo quadro: os jogadores de fora andam suaves (entre um recado e outro) ===== */
const _tv=new THREE.Vector3();
function netFrame(dt){
  if(!NET.on&&!REMOTOS.size)return;
  const now=performance.now();
  // morri: conta pra todo mundo (e quem me pegou)
  if(NET.on&&PL.morto&&!NET.mortoAntes){const u=NET.ult&&now-NET.ult.t<5000?NET.ult.id:0;enviaTodos({t:'morreu',por:u});aviso(u?nomeDe(u).toUpperCase()+' TE DERRUBOU':'VOCÊ SE DEU MAL',3);}
  NET.mortoAntes=PL.morto;
  const k=Math.min(1,dt*10);
  for(const r of REMOTOS.values()){
    const s=r.s,p=r.p;if(!s)continue;const idade=(now-r.t)/1000;
    const vis=idade<3;if(vis!==r.vis){r.vis=vis;p.J.root.visible=vis&&!(r.car&&!p.montado);r.tag.visible=vis;p.sombra.visible=vis;if(r.car)r.car.g.visible=vis;}
    if(!vis)continue;
    const a=Math.min(.25,idade);
    if(r.car){const v=r.car,fx_=Math.sin(s.h),fz=Math.cos(s.h),wx=fx_*s.v+fz*s.vl,wz=fz*s.v-fx_*s.vl,tx=s.x+wx*a,tz=s.z+wz*a,th=s.h+s.gr*a;
      if(Math.hypot(tx-v.x,tz-v.z)>15){v.x=tx;v.z=tz;v.h=th;}else{v.x+=(tx-v.x)*k;v.z+=(tz-v.z)*k;v.h+=angDif(v.h,th)*k;}
      v.v=s.v;v.vl=s.vl;v.vol+=(s.st-v.vol)*k;v.giroR=s.gr;v.vida=s.vd;alturaVeic(v,dt,false);
      for(const w of v.rodas){w.m.rotation.x+=v.v*dt/w.r;if(w.frente)w.piv.rotation.y=v.vol*(v.moto?.35:.45);}
      if(s.q===2&&!v.queimado)explode(v);else if(s.q===1&&!(v.fogo>0)&&!v.queimado)v.fogo=99;
      poeVeic(v);p.x=v.x;p.y=v.y;p.z=v.z;p.h=v.h;}
    else{const tx=s.x+r.vx*a,tz=s.z+r.vz*a;
      if(Math.hypot(tx-p.x,tz-p.z)>12){p.x=tx;p.z=tz;p.y=s.y;}else{p.x+=(tx-p.x)*k;p.z+=(tz-p.z)*k;p.y+=(s.y-p.y)*k;}
      p.h+=angDif(p.h,s.h)*k;}
    p.spd=r.car?0:s.sp;p.mira=s.mi;p.atk=s.at;p.chao=s.ch;p.vy=s.vy;p.voo=0;p.caiFrente=s.cf;p.vida=s.vi;
    if(s.mo&&!p.morto){p.morto=true;p.mT=0;}else if(!s.mo&&p.morto)p.morto=false;
    if(p.arma!==s.a){p.arma=s.a;poeArma(p);}if(p.armaM)p.armaM.visible=!r.car;
    animaPessoa(p,dt);
    // plaquinha: nome, vida e estrelas
    const tv=r.n+'|'+Math.round(s.vi/5)+'|'+s.w+'|'+(s.mo?1:0);if(tv!==r.tagV){r.tagV=tv;desenhaTag(r,s);}
    const ty=r.car?r.car.y+r.car.def.H+.8:p.y+(p.morto?.9:2.25);r.tag.position.set(p.x,ty,p.z);
    const dc=_tv.set(p.x,ty,p.z).distanceTo(cam.position);r.tag.visible=dc<160;const e=clamp(dc/14,1,2.6);r.tag.scale.set(2.2*e,.825*e,1);}
  if(NET.on&&(NET.hT=(NET.hT||0)-dt)<=0){NET.hT=.5;hudNet();}
}
function desenhaTag(r,s){
  const g=r.cv.getContext('2d');g.clearRect(0,0,256,96);g.font='700 34px Oswald,Arial Narrow,Arial';g.textAlign='center';g.textBaseline='middle';
  g.lineJoin='round';g.lineWidth=7;g.strokeStyle='#0d0c10';g.strokeText(r.n,128,30);g.fillStyle=s.mo?'#9a958a':r.cor;g.fillText(r.n,128,30);
  g.fillStyle='#0d0c10';g.fillRect(62,56,132,13);g.fillStyle=s.vi>35?'#4fd65a':'#e2362b';g.fillRect(64,58,128*s.vi/100,9);
  if(s.w>0){g.font='700 22px Arial';g.fillStyle='#ffd21f';g.strokeStyle='#0d0c10';g.lineWidth=4;const t='★'.repeat(s.w);g.strokeText(t,128,84);g.fillText(t,128,84);}
  r.tex.needsUpdate=true;
}
// pontinhos dos outros jogadores no minimapa (na borda quando estão longe)
function mapaOnline(c,cx,cz,E,S){
  for(const r of REMOTOS.values()){if(!r.vis||!r.s)continue;let x=(r.p.x-cx)*E,z=(r.p.z-cz)*E;const dd=Math.hypot(x,z),R_=S/2-14;if(dd>R_){x*=R_/dd;z*=R_/dd;}
    c.beginPath();c.arc(x,z,8,0,TAU);c.fillStyle=r.cor;c.fill();c.strokeStyle='#0d0c10';c.lineWidth=3;c.stroke();}
}
function hudNet(){const b=$('netBadge');if(!NET.on){b.classList.remove('on');return;}b.classList.add('on');
  const t='ONLINE · SALA '+NET.sala+' · '+NET.lista.length+'/'+MAXJ;if(b.textContent!==t)b.textContent=t;}

/* ===== painel ===== */
function painel(){
  const on=NET.on,pend=!!NET.pend;
  $('netNick').disabled=on||pend;$('netCria').disabled=on||pend;$('netEntra').disabled=on||pend;$('netCod').disabled=on||pend;
  $('netSai').classList.toggle('esc',!on&&!pend);$('netSai').textContent=pend&&!on?'CANCELAR':'SAIR DA SALA';
  $('netSala').classList.toggle('esc',!on);if(on){$('netCodV').textContent=NET.sala;}
  const L=$('netLista');L.textContent='';if(on)for(const j of NET.lista){const d=document.createElement('div');d.className='netJ';d.style.color=j.id===NET.me?COR_J[(j.id-1)%COR_J.length]:(REMOTOS.get(j.id)||{}).cor||COR_J[(j.id-1)%COR_J.length];
    d.textContent=j.n+(j.id===NET.me?' (você)':'')+(j.id===1?' · criou a sala':'');L.appendChild(d);}
  $('netOk').textContent=NET.antes==='titulo'?'JOGAR':'VOLTAR AO JOGO';hudNet();
}
function abreOnline(){
  if(G.st!=='titulo'&&G.st!=='pausa')return;NET.antes=G.st;G.st='online';
  $('onlineM').classList.remove('esc');if(!$('netNick').value)$('netNick').value=LS('tc_nick')||'';$('netSite').classList.toggle('esc',!EMQUADRO);painel();
}
function fechaOnline(jogar){
  if(G.st!=='online')return;$('onlineM').classList.add('esc');const a=NET.antes||'pausa';NET.antes=null;G.st=a;
  if(jogar){if(a==='titulo')comeca();else pausa(false);}
}
$('onlineB').onclick=abreOnline;$('onlineP').onclick=abreOnline;
$('netCria').onclick=criaSala;$('netEntra').onclick=entraSala;$('netOk').onclick=()=>fechaOnline(true);$('netFecha').onclick=()=>fechaOnline(false);
$('netSai').onclick=()=>{if(NET.pend&&!NET.on){NET.ctrl++;fechaTudo();netS('Cancelado.');painel();}else saiSala();};
$('netCopia').onclick=()=>{const l=location.origin+location.pathname+'#sala-'+NET.sala;
  const ok=()=>netS('Link copiado! Mande pros amigos: '+l),falha=()=>netS('Copie o link: '+l);
  try{navigator.clipboard.writeText(l).then(ok,falha);}catch(e){falha();}};
$('netCod').addEventListener('keydown',e=>{if(e.key==='Enter')entraSala();});
addEventListener('keydown',e=>{if(e.key==='Escape'&&G.st==='online')fechaOnline(false);});
// link de convite (#sala-XXXXX): quando o jogo terminar de carregar, já abre o painel com o código
function netPronto(){$('onlineB').disabled=false;const m=/^#sala-([A-Z0-9]{5})$/i.exec(location.hash);if(m){$('netCod').value=m[1].toUpperCase();abreOnline();netS('Convite pra sala '+m[1].toUpperCase()+': escolha seu nome e clique em ENTRAR.');}}
addEventListener('beforeunload',()=>{try{NET.peer&&NET.peer.destroy();}catch(e){}});
