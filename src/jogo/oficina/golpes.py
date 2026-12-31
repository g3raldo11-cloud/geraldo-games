#!/usr/bin/env python3
# Refaz os movimentos de luta de um personagem a partir do arquivo dele:   python3 src/jogo/oficina/golpes.py b3nny
# sem nome: refaz os 13. Lê public/assets/elenco/<id>.glb (esqueleto e a pegada da arma no movimento "parado") e grava public/assets/jogo/golpes/<id>.glb
import sys,os,json,struct; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from movimentos import *
# luta: 4 leves, pesado, Pancada no Ritmo. arma: mãos que seguram algo. presos: braços que ficam na pose de "parado". leva: braço que carrega a arma na corrida (0 a 1)
PUNHOS=dict(luta='jab direto gancho upper pesado pancada')
QUEM=dict(
    stef=dict(luta='corta1 corta2 chute corta1 lenha corta3',arma='r',leva={'r':.85}),
    geraldo=dict(luta='jab direto cotovelo upper pesado pancada'),
    ripduck=dict(luta='corta1 corta2 giro tapa lenha corta3',arma='r',leva={'r':.5}),
    nexus=dict(luta='jab chute direto! giro arremessa pancada',arma='r',leva={'r':.9}),
    dollzita=dict(luta='chute joelhada giro chute! giro! pancada',arma='rl',presos='rl',leva={'r':1.,'l':1.}),
    souza=dict(luta='jab grito upper! direto! grito pancada',arma='r',leva={'r':.7}),
    joseph=dict(luta='aponta estala aponta! chama poder pancada'),
    neex=dict(luta='corta2 corta1 chute tapa lenha corta3',arma='r',leva={'r':.3}),
    cavalo=dict(luta='corta1 tapa! giro corta2 lenha corta3',arma='r',leva={'r':.6}),
    daviangel=dict(luta='corta1 estoca corta2 giro lenha corta3',arma='r',leva={'r':.8}),
    omnimark=dict(luta='direto jab upper giro pesado pancada'),
    b3nny=dict(luta='moinho escorrega tapa! cabecada pesado pancada'),
    bennet=dict(luta='arranha gancho upper pesado! pesado pancada'))
COMUNS='guarda correr disparar pulo noar pousa mergulho esquiva esquiva_tras rolar defesa defendeu dano1 dano2 voa cair levantar poder chama pisa grito'.split()
LEVES='leve1 leve2 leve3 leve4 pesado pancada'.split()

def parado(c):
    m=c.glb.movimento('parado');q=np.tile([0,0,0,1.],(c.n,1))
    for k,i in enumerate(c.nos):
        r=m.get(i,{}).get('rotation')
        if r: q[k]=nr(r[1][0].astype(float))
    return q
def veste_maos(c,m,q0,ficha):
    """dedos: na mão da arma, a pegada que já existe; nas outras, punho ou mão solta"""
    D=m['D'];F=len(D);fe=m.get('fe')
    for l in 'lr':
        ih=c.I[f'hand_{l}'];r=c.ramo(f'hand_{l}')[1:]
        if l in ficha.get('arma',''):
            for i in sorted(r): D[:,i]=qm(D[:,c.pai[i]],q0[i])
            continue
        E=D.copy();c.fecha(E,l);S=D.copy();c.fecha(S,l,(16,22,14),polegar=False);k=fe[l] if fe else np.full(F,.8)
        for i in r: D[:,i]=slerp(S[:,i],E[:,i],k)
def prende(c,m,q0,l,peso):
    """segura o braço na pose de carregar a arma, em relação ao peito"""
    D=m['D'];F=len(D);Q=np.tile(q0,(F,1,1));L=c.local(D)
    for b in ('clavicle','upperarm','lowerarm','hand'): i=c.I[f'{b}_{l}'];L[:,i]=slerp(L[:,i],Q[:,i],np.full(F,peso))
    N=c.mundo(L)
    for i in c.ramo(f'clavicle_{l}'): D[:,i]=N[:,i]
def endireita(c,m):
    """a cabeça olha para onde o corpo luta, sem perder o balanço do golpe"""
    D=m['D'];i,j=c.I['head'],c.I['neck_01'];f=qv(D[:,i],Z);y=np.arctan2(f[:,0],f[:,2]);y=np.clip(y,-1.2,1.2)
    D[:,i]=qm(eixo(Y,-np.degrees(y*.75)),D[:,i]);D[:,j]=qm(eixo(Y,-np.degrees(y*.35)),D[:,j])
def grava(c,movs,arq):
    b=bytearray();j=dict(asset=dict(version='2.0',generator='hate-rush golpes'),scene=0,scenes=[dict(nodes=[0])],nodes=[],accessors=[],bufferViews=[],animations=[],extensionsUsed=['KHR_mesh_quantization'])
    for i,n in enumerate(c.nomes):
        x=dict(name=n);f=c.filhos[i]
        if f: x['children']=f
        if i and c.pai[i]>=0: x['translation']=[round(float(v),5) for v in c.H[i]-c.H[c.pai[i]]]
        j['nodes'].append(x)
    def ac(a,tipo,ct,norm=False,mm=False):
        while len(b)%4: b.append(0)
        o=len(b);d=a.tobytes();b.extend(d);j['bufferViews'].append(dict(buffer=0,byteOffset=o,byteLength=len(d)));r=dict(bufferView=len(j['bufferViews'])-1,componentType=ct,count=len(a),type=tipo)
        if norm: r['normalized']=True
        if mm: r['min']=[float(a.min())];r['max']=[float(a.max())]
        j['accessors'].append(r);return len(j['accessors'])-1
    um=ac(np.zeros(1,np.float32),'SCALAR',5126,mm=True)
    for nome,m in movs.items():
        q=continuo(c.local(m['D']));F=len(q);tm=ac((np.arange(F)/FPS).astype(np.float32),'SCALAR',5126,mm=True);an=dict(name=nome,samplers=[],channels=[],extras={k:round(float(m[k]),4) for k in ('arma','bate','fim','vel') if m.get(k) is not None})
        for i,n in enumerate(c.nomes):
            if c.pai[i]<0: continue
            a=q[:,i];par=np.abs(a-a[:1]).max()<3e-4;a=np.clip(np.round((a[:1] if par else a)*32767),-32767,32767).astype(np.int16)
            an['samplers'].append(dict(input=um if par else tm,output=ac(a,'VEC4',5122,True),interpolation='LINEAR'));an['channels'].append(dict(sampler=len(an['samplers'])-1,target=dict(node=i,path='rotation')))
        an['samplers'].append(dict(input=tm,output=ac((m['t']-c.H[c.pai[c.I['pelvis']]]).astype(np.float32),'VEC3',5126),interpolation='LINEAR'));an['channels'].append(dict(sampler=len(an['samplers'])-1,target=dict(node=c.I['pelvis'],path='translation')));j['animations'].append(an)
    while len(b)%4: b.append(0)
    j['buffers']=[dict(byteLength=len(b))];t=json.dumps(j,separators=(',',':')).encode();t+=b' '*(-len(t)%4);os.makedirs(os.path.dirname(arq),exist_ok=True);open(arq,'wb').write(struct.pack('<III',0x46546C67,2,28+len(t)+len(b))+struct.pack('<II',len(t),0x4E4F534A)+t+struct.pack('<II',len(b),0x004E4942)+bytes(b));return 28+len(t)+len(b)
def monta(id,fonte=None,so=None):
    fonte=np.load(os.path.join(AQUI,'fonte.npz')) if fonte is None else fonte;c=Corpo(os.path.join(RAIZ,f'public/assets/elenco/{id}.glb'));f=QUEM[id];q0=parado(c);L=dict(zip(LEVES,f['luta'].split()));movs={}
    for nome in COMUNS+LEVES:
        if so and nome not in so: continue
        m=faz(c,fonte,L.get(nome,nome));endireita(c,m)
        if nome in ('correr','disparar','pulo','noar','pousa','rolar','esquiva','esquiva_tras','guarda','dano1','dano2'):
            for l,p in f.get('leva',{}).items(): prende(c,m,q0,l,p if nome!='rolar' else p*.6)
        elif f.get('presos') and nome not in ('voa','cair','levantar'):
            for l in f['presos']: prende(c,m,q0,l,1.)
        veste_maos(c,m,q0,f);movs[nome]=m
    return c,movs
if __name__=='__main__':
    fonte=dict(np.load(os.path.join(AQUI,'fonte.npz')))
    for id in sys.argv[1:] or list(QUEM):
        c,movs=monta(id,fonte);n=grava(c,movs,os.path.join(RAIZ,f'public/assets/jogo/golpes/{id}.glb'));print(id,len(movs),'movimentos',n//1024,'KB','corrida',round(movs['correr']['vel'],2),round(movs['disparar']['vel'],2))
