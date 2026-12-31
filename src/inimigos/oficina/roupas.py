# Roupas dos haters e dos chefes: pinta a textura de cada tipo em cima dos corpos que já existem (public/assets/jogo/haters),
# pela posição de cada ponto no corpo. O canal alfa guarda onde a roupa acende. Saída: public/assets/inimigos/<tipo>.webp
# uso: python3 roupas.py <fonte .ttf bem grossa> [tipos…]
import sys,os,io,json,struct
sys.path.append('/root/.local/lib/python3.13/site-packages')
import numpy as np,cv2
from PIL import Image,ImageDraw,ImageFont
from scipy import ndimage as nd
AQUI=os.path.dirname(os.path.abspath(__file__));RAIZ=os.path.abspath(os.path.join(AQUI,'../../..'));N=1024
OSSOS='Root pelvis spine_01 spine_02 spine_03 neck_01 head clavicle_l upperarm_l lowerarm_l hand_l thigh_l calf_l foot_l ball_l clavicle_r upperarm_r lowerarm_r hand_r thigh_r calf_r foot_r ball_r'.split()
def le(arq):
    b=open(arq,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);d=b[20+n+8:];CT={5120:np.int8,5121:np.uint8,5123:np.uint16,5126:np.float32};TN={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
    def ac(i):
        a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];t=np.dtype(CT[a['componentType']]);k=TN[a['type']];o=v.get('byteOffset',0)+a.get('byteOffset',0);s=v.get('byteStride',0) or t.itemsize*k
        raw=np.frombuffer(d,np.uint8,s*(a['count']-1)+t.itemsize*k,o);return np.lib.stride_tricks.as_strided(raw,(a['count'],t.itemsize*k),(s,1)).copy().view(t).reshape(-1,k)
    p=j['meshes'][0]['primitives'][0];r={k:ac(v) for k,v in p['attributes'].items()};r['T']=ac(p['indices']).reshape(-1,3);v=j['bufferViews'][j['images'][0]['bufferView']];r['img']=d[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']];r['H']={n:np.array(x) for n,x in zip(j['nodes'][0]['extras']['ossos'],j['nodes'][0]['extras']['pos'])};return r
suave=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def ruido(P,f,s=0):
    q=P*f;i=np.floor(q).astype(np.int64);u=q-i;u=u*u*(3-2*u);r=0
    for a in (0,1):
        for b in (0,1):
            for c in (0,1):
                h=(i[...,0]+a)*374761393+(i[...,1]+b)*668265263+(i[...,2]+c)*2147483647+s*1274126177;h=(h^(h>>13))*1274126177;h=((h^(h>>16))&0xffff)/65535.
                r=r+h*(u[...,0] if a else 1-u[...,0])*(u[...,1] if b else 1-u[...,1])*(u[...,2] if c else 1-u[...,2])
    return r
MAPAS={}
class Corpo:
    """o desenho aberto do corpo: para cada ponto da textura, onde ele fica no corpo em repouso"""
    def __init__(s,id):
        g=le(f'{RAIZ}/public/assets/jogo/haters/{id}.glb');s.H=g['H'];im=np.array(Image.open(io.BytesIO(g['img'])).convert('RGBA').resize((N,N))).astype(np.float32)/255;s.base=im
        P,U,J,W,T=g['POSITION'],g['TEXCOORD_0'],g['_OSSOS'],g['_PESOS']/255.,g['T'].astype(int);NN=g['NORMAL'][:,:3]/127.;t=np.zeros((N,N),np.float32);uv=U[T]*N
        for i in range(len(T)): cv2.fillConvexPoly(t,np.round(uv[i]-.5).astype(np.int32),i+1)
        s.dentro=t>0;ix=nd.distance_transform_edt(t==0,return_distances=False,return_indices=True);t=t[ix[0],ix[1]].astype(int)-1;y,x=np.mgrid[0:N,0:N]+.5;a,b,c=(uv[t][:,:,k] for k in range(3));v0,v1=b-a,c-a;v2=np.stack([x,y],-1)-a;d=v0[...,0]*v1[...,1]-v1[...,0]*v0[...,1];d=np.where(np.abs(d)<1e-6,1e-6,d)
        u=np.clip((v2[...,0]*v1[...,1]-v1[...,0]*v2[...,1])/d,0,1);v=np.clip((v0[...,0]*v2[...,1]-v2[...,0]*v0[...,1])/d,0,1);k=np.maximum(1,u+v);u/=k;v/=k;B=np.stack([1-u-v,u,v],-1);mist=lambda A:sum(A[T[:,i]][t]*B[...,i:i+1] for i in range(3))
        s.P=mist(P);s.N=mist(NN);O=np.zeros((len(P),23),np.float32);np.add.at(O,(np.arange(len(P))[:,None],J),W);G=lambda *n:mist(sum(O[:,[OSSOS.index(x)]] for x in n))[...,0]
        s.tronco=G('pelvis','spine_01','spine_02','spine_03','clavicle_l','clavicle_r');s.sup=G('upperarm_l','upperarm_r');s.ante=G('lowerarm_l','lowerarm_r');s.mao=G('hand_l','hand_r');s.coxa=G('thigh_l','thigh_r');s.canela=G('calf_l','calf_r');s.pe=G('foot_l','foot_r','ball_l','ball_r');s.pescoco=G('neck_01');s.cabeca=G('head')
        yy,xx=np.mgrid[0:N,0:N];s.pano=yy<560;s.rosto=(yy>=560)&(xx<620);s.fios=(yy>=560)&(xx>=620)
        hsv=cv2.cvtColor(im[...,:3],cv2.COLOR_RGB2HSV);h=hsv[...,0];s.pele=((h>7)&(h<33)&(hsv[...,1]>.22)&(hsv[...,1]<.72)&(hsv[...,2]>.38)).astype(np.float32);s.pele=cv2.GaussianBlur(cv2.morphologyEx(s.pele,cv2.MORPH_OPEN,np.ones((3,3))),(0,0),1.2)
        L=im[...,:3]@np.array([.3,.6,.1],np.float32);M=(s.dentro&s.pano).astype(np.float32);bl=lambda q:cv2.GaussianBlur(L*M,(0,0),q)/np.maximum(cv2.GaussianBlur(M,(0,0),q),1e-3);s.L=L;s.det=np.clip((L+.02)/(bl(26)+.02),.35,1.9);s.lado=np.sign(s.P[...,0])
        s.frente=suave(.05,.35,s.N[...,2]);s.costas=suave(.05,.35,-s.N[...,2])
class Roupa:
    def __init__(s,id):
        c=s.c=MAPAS.get(id) or MAPAS.setdefault(id,Corpo(id));s.cor=c.base[...,:3].copy();s.luz=np.zeros((N,N),np.float32);s.id=id
    def tinge(s,m,cor,k=.8,suja=.10,trama=True):
        """pano novo com as dobras do pano velho"""
        c=s.c;m=(m*c.pano)[...,None];d=c.det**k;n=1+suja*(ruido(c.P,7,3)-.5)*2+suja*.7*(ruido(c.P,31,5)-.5)*2;t=1+(.05*(ruido(c.P,420,9)-.5)*2 if trama else 0);q=np.array(cor,np.float32)[None,None]*(d*n*t)[...,None];s.cor=s.cor*(1-m)+q*m;return s
    def pinta(s,m,cor,luz=0):
        m=np.clip(m,0,1)*s.c.pano;a=m[...,None];d=np.clip(s.c.det,.6,1.4)[...,None]**.6;s.cor=s.cor*(1-a)+np.array(cor,np.float32)*d*a;s.luz=s.luz*(1-m)+luz*m;return s
    def acende(s,m,v=1): s.luz=np.maximum(s.luz,np.clip(m,0,1)*v);return s
    def cinza(s,m,k=1.): m=(m*k)[...,None];s.cor=s.cor*(1-m)+(s.cor@np.array([.3,.6,.1],np.float32))[...,None]*m;return s
    def estampa(s,im,cx,cy,larg,frente=True,luz=0,m=None,cor=None):
        c=s.c;a=np.asarray(im.convert('RGBA')).astype(np.float32)/255;h,w=a.shape[:2];alt=larg*h/w;x=(c.P[...,0]-cx)*(1 if frente else -1);u=(x/larg+.5)*w;v=(.5-(c.P[...,1]-cy)/alt)*h;q=cv2.remap(a,u.astype(np.float32),v.astype(np.float32),cv2.INTER_AREA if larg<.2 else cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=0)
        k=q[...,3]*(c.frente if frente else c.costas)*c.pano*(c.tronco>.5 if m is None else m);rgb=q[...,:3] if cor is None else np.broadcast_to(np.array(cor,np.float32),q[...,:3].shape);d=np.clip(c.det,.6,1.4)[...,None]**.7;s.cor=s.cor*(1-k[...,None])+rgb*d*k[...,None];s.luz=s.luz*(1-k)+luz*k;return s
    def salva(s,nome,tam=768,q=80):
        c=s.c;a=c.base[...,3].copy();a=np.where(c.pano|c.rosto,1-.42*np.clip(s.luz,0,1),a);im=np.dstack([np.clip(s.cor,0,1),a]);im=Image.fromarray((im*255+.5).astype(np.uint8),'RGBA')
        rgb=im.convert('RGB').resize((tam,tam),Image.LANCZOS);al=im.getchannel('A').resize((tam,tam),Image.LANCZOS);rgb.putalpha(al);arq=f'{RAIZ}/public/assets/inimigos/{nome}.webp';rgb.save(arq,'WEBP',quality=q,method=6,exact=True,alpha_quality=70);print(nome,s.id,os.path.getsize(arq)//1024,'KB')
FONTE=None
def texto(t,tam=200,cor='#fff',contorno=0,cc='#000',esp=1.0,giro=0):
    f=ImageFont.truetype(FONTE,tam);L=t.split('\n');w=max(f.getbbox(x)[2] for x in L)+2*contorno+20;h=int(tam*esp*len(L)*.98)+2*contorno+20;im=Image.new('RGBA',(w,h),(0,0,0,0));d=ImageDraw.Draw(im)
    for i,x in enumerate(L): b=f.getbbox(x);d.text(((w-b[2])/2,contorno+i*tam*esp-b[1]*.55),x,font=f,fill=cor,stroke_width=contorno,stroke_fill=cc)
    return im.rotate(giro,expand=True,resample=Image.BICUBIC) if giro else im
def tela(w,h): im=Image.new('RGBA',(w*3,h*3),(0,0,0,0));return im,ImageDraw.Draw(im)
def pronto(im): return im.resize((im.width//3,im.height//3),Image.LANCZOS)
def partes(c):
    """regiões mais usadas, já com a borda macia"""
    P=c.P;y=P[...,1];perna=np.clip(c.coxa+c.canela+c.tronco*(y<.93),0,1);return dict(y=y,x=P[...,0],z=P[...,2],perna=perna*(c.pe<.5),camisa=np.clip(c.tronco*(y>=.93)+c.sup+c.pescoco*(y<1.50),0,1),braco=c.ante,mao=c.mao,pe=(c.pe>.5)*1.,sapato=((c.pe>.35)|(y<.11))*1.)
def linha(v,c,l,m=.35): return suave(l,l*(1-m),np.abs(v-c))
# ───────────── cada tipo
def anonimo(id,nome):
    r=Roupa(id);c=r.c;p=partes(c);r.tinge(p['perna'],(.25,.265,.29),.8).tinge(np.maximum(p['camisa'],p['braco']),(.55,.57,.60),.9).tinge(p['sapato'],(.72,.73,.75),.8).tinge(p['mao'],(.62,.62,.63),.5,.04,False)
    y,z=p['y'],p['z'];r.pinta(linha(y,.955,.022)*(c.tronco>.5),(.40,.415,.44));a=np.hypot(np.abs(p['x'])-.52,y-1.115);r.pinta((a<.032)*p['braco'],(.40,.415,.44))
    im,d=tela(300,300);d.ellipse((60,30,840,810),outline='#c9ccd2',width=46);d.ellipse((330,190,570,430),fill='#c9ccd2');d.pieslice((220,440,680,900),180,360,fill='#c9ccd2');r.estampa(pronto(im),0,1.28,.22,cor=(.80,.815,.84),luz=.25)
    r.estampa(texto('usuário_0001',120),0,1.335,.33,False,cor=(.33,.345,.37));r.cinza(np.ones((N,N)));r.salva(nome,640)
def teclado(id,nome):
    r=Roupa(id);c=r.c;p=partes(c);y,x,z=p['y'],p['x'],p['z'];az=(.05,.115,.30);nu=1-c.pele;r.tinge(p['camisa']*nu,az,.7).tinge(p['perna']*np.where(y>.46,1,nu),(.055,.06,.085),.8).tinge(p['sapato'],(.82,.86,.92),.7)
    lado=linha(z,-.02,.030)*(np.abs(x)>.10);r.pinta(lado*c.tronco*(y>.93),(.25,.62,1),.95).pinta(linha(z,.0,.024)*c.coxa*(np.abs(x)>.15),(.25,.62,1),.95).pinta(linha(y,1.255,.012)*c.sup*nu,(.25,.62,1),.9);r.pinta(suave(1.36,1.42,y)*c.tronco*suave(.09,.16,np.abs(x)),(.85,.90,.97))
    im,d=tela(420,280)
    for t,a,b in (('W',1,0),('A',0,1),('S',1,1),('D',2,1)): X,Y=30+a*405,24+b*405;d.rounded_rectangle((X,Y,X+375,Y+375),70,fill='#e9f2ff');d.rounded_rectangle((X+34,Y+22,X+341,Y+315),54,fill='#0b1a3a');f=ImageFont.truetype(FONTE,230);q=f.getbbox(t);d.text((X+187-q[2]/2,Y+40),t,font=f,fill='#7cc4ff')
    r.estampa(pronto(im),0,1.24,.25,luz=.55);r.estampa(texto('AFK',300),0,1.33,.26,False,cor=(.75,.88,1),luz=.5);r.salva(nome)
def fake(id,nome):
    r=Roupa(id);c=r.c;p=partes(c);y,x,z=p['y'],p['x'],p['z'];nu=1-c.pele*(c.tronco<.5);A=suave(-.004,.004,x);br,ci=(.86,.89,.90),(.03,.36,.42);tudo=np.maximum(np.maximum(p['camisa'],p['braco']*nu),p['perna']);r.tinge(tudo*A,br,.8,.07).tinge(tudo*(1-A),ci,.8);r.tinge(p['sapato']*A,ci,.7).tinge(p['sapato']*(1-A),br,.7)
    r.pinta(linha(x,0,.007)*np.maximum(c.tronco,0)*(y>.86),(.35,1,.98),.9);r.pinta(linha(y,.965,.020)*(c.tronco>.5),(.05,.07,.08))
    r.estampa(texto('100%\nORIGINAL',210,esp=.9),0,1.31,.31,False,cor=(.02,.05,.06));im,d=tela(330,200);d.rounded_rectangle((20,20,970,580),60,fill='#ffe14a');d.ellipse((60,240,150,330),fill='#0d3a40');f=ImageFont.truetype(FONTE,230);d.text((190,130),'R$ 1,99',font=f,fill='#0d2a30');im=pronto(im).rotate(-9,expand=True,resample=Image.BICUBIC);r.estampa(im,.085,1.20,.15);r.salva(nome)
def invejoso(id,nome):
    r=Roupa(id);c=r.c;p=partes(c);y,x,z=p['y'],p['x'],p['z'];vd=(.045,.20,.085);nu=1-c.pele*(c.tronco<.5)*(c.pescoco<.3);r.tinge(np.maximum(p['camisa'],p['braco'])*nu,vd,.8).tinge(p['perna'],(.035,.055,.045),.7).tinge(p['perna']*(y>.55)*(1-c.pele),(.10,.16,.12),.9).tinge(p['sapato'],(.75,.85,.76),.7)
    im,d=tela(560,560)
    rng=np.random.default_rng(4)
    for i in range(3):
        for k in range(4): # estampa de olho em toda parte
            X,Y=140+k*430+(i%2)*200,220+i*470;w=150+rng.random()*30;d.ellipse((X-w,Y-w*.62,X+w,Y+w*.62),fill='#dff7e4');d.ellipse((X-72,Y-72,X+72,Y+72),fill='#1fbf5a');d.ellipse((X-34,Y-34,X+34,Y+34),fill='#03140a')
    e=pronto(im);r.estampa(e,0,1.22,.40,luz=.4);r.estampa(texto('QUERO\nIGUAL',240,esp=.92),0,1.30,.30,False,cor=(.55,1,.65),luz=.55);r.pinta(linha(y,1.12,.010)*c.sup+linha(np.abs(x)-.47,0,.012)*p['braco'],(.35,1,.5),.8);r.salva(nome)
def caloteiro(id,nome):
    r=Roupa(id);c=r.c;p=partes(c);y,x,z=p['y'],p['x'],p['z'];hsv=cv2.cvtColor(np.clip(r.cor,0,1),cv2.COLOR_RGB2HSV);v=np.maximum(p['camisa'],p['braco'])*c.pano*(1-c.pele*(c.ante+c.mao>.4));h=hsv.copy();h[...,0]=76;h[...,1]=np.clip(hsv[...,1]*.92,0,.9);h[...,2]=np.clip(hsv[...,2]*1.05,0,1);q=cv2.cvtColor(h,cv2.COLOR_HSV2RGB);r.cor=r.cor*(1-v[...,None])+q*v[...,None]
    r.tinge(p['perna']*(1-c.pele),(.14,.13,.115),.9,.2);bol=suave(.072,.066,np.maximum(np.abs(np.abs(x)-.15)*1.1,np.abs(y-.80)))*suave(-.05,.03,z)*(c.coxa+c.tronco>.5);r.pinta(bol,(.92,.92,.86));r.pinta(linha(np.abs(np.abs(x)-.15),.06,.004)*(np.abs(y-.80)<.06)*bol,(.5,.5,.45))
    ros=c.rosto*(c.cabeca+c.pescoco>.4)*suave(1.668,1.655,y+np.abs(x)*.30)*suave(1.44,1.47,y)*suave(-.02,.03,z);pt=(np.hypot(((x*34)%1)-.5,((y*34)%1)-.5)<.24)*1.;b=ros[...,None];cor=np.array((.33,.46,.05),np.float32)*(1-pt[...,None])+np.array((.93,.97,.80),np.float32)*pt[...,None];r.cor=r.cor*(1-b)+cor*b*(.75+.5*ruido(c.P,28,2))[...,None]
    r.estampa(texto('DEPOIS\nEU PAGO',230,esp=.92,giro=5),-.0,1.22,.27,cor=(.95,1,.75),luz=.35);r.salva(nome)
def troll(id,nome):
    r=Roupa(id);c=r.c;p=partes(c);y,x,z=p['y'],p['x'],p['z'];am,ro=(.86,.62,.03),(.25,.07,.42);A=suave(-.004,.004,x);nu=1-c.pele*(c.ante+c.mao>.4);t=np.maximum(p['camisa'],p['braco']*nu);ang=np.arctan2(x,z+.0)*.16;q=((np.floor((ang+y)*7.5)+np.floor((ang-y)*7.5))%2)
    r.tinge(t,am,.85).tinge(t*q*(c.tronco>.45),ro,.85).tinge(np.maximum(c.sup,c.ante*nu)*(1-A),ro,.85).tinge(p['perna']*A,ro,.85).tinge(p['perna']*(1-A),am,.85).tinge(p['sapato']*A,am,.8).tinge(p['sapato']*(1-A),ro,.8);r.pinta(linha(y,.95,.026)*(c.tronco>.5),(.05,.03,.06));im,d=tela(200,120);d.rounded_rectangle((30,30,570,330),50,fill='#ffd21f');d.rounded_rectangle((100,90,500,270),30,fill='#2a0f3f');r.estampa(pronto(im),0,.95,.085,luz=.3)
    r.estampa(texto('É SÓ\nZOEIRA',250,esp=.92,giro=-6),0,1.29,.33,False,cor=(1,.98,.9),luz=.35);r.pinta(((np.abs(((y*9)%1)-.5)<.05)&(c.tronco>.5)&(np.abs(x)<.012)&(z>0)&(y>1.0))*1.,(1,.95,.5),.8);r.salva(nome)
def toxico(id,nome):
    r=Roupa(id);c=r.c;p=partes(c);y,x,z=p['y'],p['x'],p['z'];la,pr=(.78,.27,.03),(.035,.035,.04);tudo=np.maximum(np.maximum(p['camisa'],p['braco']),p['perna']);r.tinge(tudo,la,.75,.16).tinge(p['mao'],pr,.5).tinge((y<.34)*np.maximum(c.canela,c.pe),pr,.6);d=np.abs(x);r.tinge(suave(.47,.485,d)*(p['braco']>.3),pr,.5)
    zeb=lambda f:suave(.42,.5,np.abs(((f*11)%1)-.5)*2);fx=linha(y,1.02,.040,.1)*(c.tronco>.5)+linha(y,.60,.035,.1)*(c.coxa>.4);an=np.arctan2(z,x)*.12;r.pinta(fx,(.03,.03,.03)).pinta(fx*zeb(an+y),(1,.80,.05),.45);r.pinta((linha(x,0,.006)*(c.tronco>.5)*(z>0)*(y>1.06)),(.02,.02,.02))
    im,dw=tela(300,280);dw.polygon([(450,30),(870,790),(30,790)],fill='#ffcf0d');dw.polygon([(450,150),(770,735),(130,735)],fill='#141008');dw.ellipse((380,560,520,690),fill='#ffcf0d');dw.polygon([(395,300),(505,300),(480,530),(420,530)],fill='#ffcf0d');r.estampa(pronto(im),0,1.25,.19,luz=.55);r.estampa(texto('TÓXICO',240),0,1.34,.33,False,cor=(.04,.03,.02))
    s=suave(.52,.75,ruido(c.P,9,8)*.7+ruido(c.P,25,3)*.3)*tudo;r.pinta(s*.55,(.30,.13,.02));gt=suave(.72,.80,ruido(c.P*np.array([1,.35,1]),22,12))*tudo*(y<1.2);r.pinta(gt,(.55,.95,.08),.7);r.salva(nome)
def hacker(id,nome):
    r=Roupa(id);c=r.c;p=partes(c);y,x,z=p['y'],p['x'],p['z'];pr=(.032,.032,.040);tudo=np.maximum(np.maximum(p['camisa'],p['braco']),np.maximum(p['perna'],p['mao']));r.tinge(tudo,pr,.9,.2).tinge(p['sapato'],(.05,.05,.06),.8)
    col=np.floor((np.arctan2(x-np.sign(x)*.12*(c.coxa+c.canela>.4),z+.02)*.16+x*.3)*62);lin=np.floor(y*52);h=((col*7919+lin*104729+(col*lin)%13*31)%97)/97;v=((col*331)%17)/17;dig=(h>.52)*(np.abs(((y*52)%1)-.5)<.34)*(((lin*.045+v)%1)>.42);m=tudo*(c.mao<.5)*dig*((col%2)==0);r.pinta(m*.95,(1,.36,.06),.9)
    r.cor=np.where((c.rosto&(c.cabeca+c.pescoco>.3))[...,None],r.cor*.16,r.cor);r.estampa(texto('404',300),0,1.24,.24,cor=(1,.45,.12),luz=1);r.estampa(texto('SENHA\n123456',220,esp=.92),0,1.31,.30,False,cor=(1,.42,.1),luz=.9);r.salva(nome)
def cancelador(id,nome):
    r=Roupa(id);c=r.c;p=partes(c);y,x,z=p['y'],p['x'],p['z'];nu=1-c.pele*(c.ante+c.mao>.4);t=np.maximum(p['camisa'],p['braco']*nu);r.tinge(t,(.83,.80,.78),.85,.06).tinge(p['perna'],(.09,.03,.035),.8).tinge(p['sapato'],(.06,.02,.02),.8);g=suave(.10,.03,np.abs(x))*suave(1.02,1.10,y)*c.frente*(c.tronco>.5);r.tinge(g,(.06,.03,.035),.7);r.pinta(linha(x,0,.028+.012*0)*(y<1.44)*(y>1.02)*c.frente*(c.tronco>.5),(.75,.03,.05),.3)
    rng=np.random.default_rng(3)
    for i in range(15): # carimbos por toda a roupa
        f=i%2==0;im,d=tela(420,150);d.rounded_rectangle((20,20,1240,430),50,outline='#c4060f',width=34);fo=ImageFont.truetype(FONTE,200);b=fo.getbbox('CANCELADO');d.text((630-b[2]/2,110),'CANCELADO',font=fo,fill='#c4060f');im=pronto(im);a=np.asarray(im).astype(np.float32);k=(rng.random((38,105))>.16).astype(np.float32);a[...,3]*=np.clip(cv2.resize(k,(a.shape[1],a.shape[0]),interpolation=cv2.INTER_LINEAR)*1.3,0,1);im=Image.fromarray(a.astype(np.uint8)).rotate(rng.uniform(-38,38),expand=True,resample=Image.BICUBIC)
        r.estampa(im,rng.uniform(-.17,.17),rng.uniform(1.0,1.42),rng.uniform(.13,.21),f,.35)
    r.salva(nome)
def supremo(id,nome):
    r=Roupa(id);c=r.c;p=partes(c);y,x,z=p['y'],p['x'],p['z'];nu=1-c.pele*(c.mao>.5);t=np.maximum(p['camisa'],p['braco']*nu);r.tinge(t,(.045,.02,.026),.9,.15).tinge(p['perna'],(.05,.025,.03),.9,.15).tinge(p['sapato'],(.04,.02,.022),.8);ou=(.78,.56,.16)
    q=c.P*np.array([1,.8,1]);v1=np.abs(ruido(q,9,1)-.5);v2=np.abs(ruido(q,17,6)-.5);tr=np.maximum(suave(.026,.008,v1),suave(.018,.006,v2)*.8)*suave(.35,.6,ruido(c.P,4,4));r.pinta(tr*np.maximum(t,p['perna']),(1,.05,.05),1);r.pinta(linha(np.abs(x),.075,.010)*c.frente*(c.tronco>.5)*(y<1.42),ou).pinta(linha(y,.965,.024)*(c.tronco>.5),ou).pinta(linha(np.abs(x),.485,.014)*(p['braco']>.4),ou).pinta(linha(y,.36,.014)*(c.canela>.4),ou)
    im,d=tela(300,300);d.polygon([(90,700),(60,230),(270,430),(450,120),(630,430),(840,230),(810,700)],fill='#ffd257');d.rectangle((90,740,810,810),fill='#ffd257');r.estampa(pronto(im),0,1.27,.17,luz=.8);r.estampa(texto('SUPREMO',240),0,1.33,.34,False,cor=(1,.78,.3),luz=.7);r.salva(nome)
# ───────────── chefes
def avatar(px=200): # a figura de quem não tem foto
    im,d=tela(px,px);k=px*3/900;d.ellipse((20*k,20*k,880*k,880*k),fill='#9aa1ac',outline='#f2f4f7',width=int(44*k));d.ellipse((310*k,190*k,590*k,470*k),fill='#f2f4f7');d.pieslice((190*k,500*k,710*k,1000*k),180,360,fill='#f2f4f7');return pronto(im)
def sr_print(id,nome): # terno cheio de prints colados e marca de recorte acesa
    r=Roupa(id);c=r.c;p=partes(c);y,x,z=p['y'],p['x'],p['z'];nu=1-c.pele*(c.mao>.5);t=np.maximum(p['camisa'],p['braco']*nu);r.tinge(t,(.050,.062,.100),.9,.14).tinge(p['perna'],(.036,.042,.066),.9).tinge(p['sapato'],(.025,.027,.036),.7).tinge(p['mao'],(.05,.06,.09),.6,.05,False)
    rng=np.random.default_rng(11)
    for i in range(26): # retângulos de print, cada um torto de um jeito
        f=i%2==0;im,d=tela(150,190);a=tuple(int(v) for v in rng.integers(40,200,3));d.rectangle((0,0,449,569),fill='#e9e6dd');d.rectangle((30,30,420,430),fill=a);d.ellipse((165,90,285,210),fill='#fff');d.rounded_rectangle((110,225,340,430),60,fill='#fff');d.rectangle((60,470,300,500),fill='#8a8a90');im=pronto(im).rotate(rng.uniform(-30,30),expand=True,resample=Image.BICUBIC)
        if i<18: r.estampa(im,rng.uniform(-.19,.19),rng.uniform(.98,1.42),rng.uniform(.060,.095),f,.12)
        else: s=1 if i%4<2 else -1;r.estampa(im,s*rng.uniform(.08,.16),rng.uniform(.35,.85),rng.uniform(.055,.080),f,.12,m=(c.coxa+c.canela>.5))
    im,d=tela(300,300)
    for sx,sy in ((0,0),(1,0),(0,1),(1,1)):
        X,Y=60+sx*780,60+sy*780;d.line((X,Y,X+(200 if sx==0 else -200),Y),fill='#fff',width=54);d.line((X,Y,X,Y+(200 if sy==0 else -200)),fill='#fff',width=54)
    d.ellipse((400,400,500,500),fill='#fff')
    for f in (True,False): r.estampa(pronto(im),0,1.24,.30,f,cor=(.25,.72,1),luz=1)
    r.pinta(linha(np.abs(x),.150,.006)*(c.coxa+c.canela>.4)*(np.abs(z)<.05),(.25,.72,1),.9);r.salva(nome,1024)
def flood(id,nome): # agasalho preto com as barras do som em volta do corpo
    r=Roupa(id);c=r.c;p=partes(c);y,x,z=p['y'],p['x'],p['z'];tudo=np.maximum(np.maximum(p['camisa'],p['braco']),np.maximum(p['perna'],p['mao']*0));r.tinge(tudo,(.030,.030,.042),.9,.15).tinge(p['sapato'],(.80,.82,.86),.7);ve,ro=np.array((.10,1,.42)),np.array((1,.10,.62))
    col=np.floor(np.arctan2(x,z)*.17/.026);h=((col*37)%11)/11;alt=.10+.26*h;seg=(np.abs(((y*46)%1)-.5)<.32)*(np.abs(((np.arctan2(x,z)*.17/.026)%1)-.5)<.36);b=(c.tronco>.5)*(y>1.0)*(y<1.0+alt)*seg;k=suave(1.05,1.30,y)[...,None];r.pinta(b,(0,0,0));cor=ve*(1-k)+ro*k;a=(b*c.pano)[...,None];r.cor=r.cor*(1-a)+cor*a;r.luz=np.maximum(r.luz,b*c.pano)
    lado=np.abs(np.arctan2(z,np.abs(x)-.10))<.22;r.pinta(lado*(c.coxa+c.canela>.4)*(np.abs(((y*20)%1)-.5)<.36),ro,.95);q=np.abs(x);r.pinta((linha(q,.40,.012)+linha(q,.45,.012)+linha(q,.50,.012))*(p['braco']+c.sup>.4),ve,.95);r.pinta(linha(y,.965,.022)*(c.tronco>.5),(.55,.57,.62))
    r.estampa(texto('DJ FLOOD',240),0,1.42,.32,False,cor=(.10,1,.42),luz=1);r.salva(nome,1024)
def multiconta(id,nome): # corpo feito de contas sem foto, costuradas umas nas outras
    r=Roupa(id);c=r.c;p=partes(c);y,x,z=p['y'],p['x'],p['z'];membro=(c.coxa+c.canela+c.sup+c.ante+c.mao>.5);u=np.where(membro,np.arctan2(x-np.sign(x)*np.where(c.coxa+c.canela>.5,.11,.42),z)*.07+x*.4,np.arctan2(x,z)*.16);T=.074;l=np.floor(y/T);U=u/T+.5*(l%2);a,b=U-np.floor(U)-.5,y/T-l-.5;h=((np.floor(U)*7919+l*104729)%23)/23
    tudo=np.ones((N,N),np.float32);r.tinge(tudo,(.10,.105,.12),.8,.15);bg=(np.hypot(a,b)<.44)*1.;fig=((np.hypot(a,b-.12)<.145)|((np.hypot(a,b+.34)<.27)&(b<-.07)&(np.hypot(a,b)<.40)))*1.;tom=(.42+.30*h)[...,None]*np.array([1,1.03,1.10]);k=(bg*c.pano)[...,None];d=np.clip(c.det,.6,1.4)[...,None]**.6;r.cor=r.cor*(1-k)+tom*d*k;r.luz=np.maximum(r.luz,(h>.82)*bg*.5);r.pinta(fig,(.92,.93,.96),0);r.pinta(fig*(h>.82),(1,.42,.10),1)
    r.cor=np.where((c.rosto&(c.cabeca+c.pescoco>.3))[...,None],(r.cor@np.array([.3,.6,.1],np.float32))[...,None]*.42,r.cor);r.salva(nome,1024)
def geral(id,nome): # farda vermelha com dourado, luva branca e bota
    r=Roupa(id);c=r.c;p=partes(c);y,x,z=p['y'],p['x'],p['z'];q=np.abs(x);t=np.maximum(p['camisa'],p['braco']);ou=(.86,.62,.18);r.tinge(t,(.36,.018,.030),.85,.12).tinge(p['perna'],(.060,.050,.066),.85).tinge(np.maximum(p['sapato'],(c.canela>.4)*suave(.44,.42,y)),(.022,.018,.020),.7,.05,False).tinge(p['mao'],(.88,.87,.84),.6,.04,False)
    tr=c.tronco>.5;lado=np.abs(np.arctan2(z,q-.11))<.16;r.pinta(lado*(c.coxa+c.canela>.4)*(y>.44),(.62,.03,.04)).pinta(linha(y,.435,.012)*(c.canela>.4),ou);r.pinta(linha(q,.085,.006)*tr*c.frente*(y>.99)*(y<1.44),ou).pinta(linha(y,.975,.030)*tr,(.03,.025,.025)).pinta((np.hypot(x,(y-.975))<.030)*tr*c.frente,ou,.2)
    for i in range(6): r.pinta((np.hypot(q-.058,y-(1.04+i*.066))<.012)*tr*c.frente,(1,.80,.34),.25)
    fa=linha(y-1.22,x*1.15,.040)*tr;r.pinta(fa,(.93,.90,.86)).pinta(linha(y-1.22,x*1.15,.013)*tr,(.75,.02,.04),.4);r.pinta(linha(q,.565,.010)*(p['braco']>.4)+linha(q,.540,.008)*(p['braco']>.4)+linha(q,.520,.006)*(p['braco']>.4),ou)
    im,d=tela(420,150);d.rounded_rectangle((20,20,1240,430),50,outline='#ffd9cf',width=34);fo=ImageFont.truetype(FONTE,200);b=fo.getbbox('CANCELADO');d.text((630-b[2]/2,110),'CANCELADO',font=fo,fill='#ffd9cf');r.estampa(pronto(im).rotate(12,expand=True,resample=Image.BICUBIC),0,1.27,.34,False,.7);r.salva(nome,1024)
TIPOS=dict(anonimo=('m09',anonimo),anonima=('f08',anonimo),teclado=('m01',teclado),fake=('m07',fake),invejoso=('f12',invejoso),caloteiro=('m30',caloteiro),troll=('m13',troll),toxico=('f01',toxico),hacker=('m09',hacker),cancelador=('m07',cancelador),supremo=('m13',supremo),
    print=('m07',sr_print),flood=('m09',flood),multiconta=('m09',multiconta),geral=('m30',geral))
if __name__=='__main__':
    FONTE=sys.argv[1];os.makedirs(f'{RAIZ}/public/assets/inimigos',exist_ok=True)
    for n in sys.argv[2:] or TIPOS: TIPOS[n][1](TIPOS[n][0],n)
