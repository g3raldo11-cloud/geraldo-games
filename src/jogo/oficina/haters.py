# Corpos dos haters: gente comum do Microsoft Rocketbox (MIT) com a roupa original, 22 ossos, uma textura de 1024 e a mão já fechada.
# uso: python3 -I haters.py <pasta Assets/Avatars> <pasta temporária>   (precisa do módulo bpy só para abrir o .fbx)
import sys,os,glob; AQUI=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,AQUI);sys.path.append('/root/.local/lib/python3.13/site-packages')
import subprocess
from golpes import *
from PIL import Image
CORPOS=dict(m01='Adults/Male_Adult_01',m07='Adults/Male_Adult_07',m09='Adults/Male_Adult_09',m13='Adults/Male_Adult_13',f01='Adults/Female_Adult_01',f08='Adults/Female_Adult_08',f12='Adults/Female_Adult_12',m30='Professions/Delivery_Male_01')
BIP={'pelvis':'Pelvis','spine_01':'Spine','spine_02':'Spine1','spine_03':'Spine2','neck_01':'Neck','head':'Head'}
for l,L in (('l','L'),('r','R')):
    BIP.update({f'clavicle_{l}':f'{L} Clavicle',f'upperarm_{l}':f'{L} UpperArm',f'lowerarm_{l}':f'{L} Forearm',f'hand_{l}':f'{L} Hand',f'thigh_{l}':f'{L} Thigh',f'calf_{l}':f'{L} Calf',f'foot_{l}':f'{L} Foot',f'ball_{l}':f'{L} Toe0'})
    for d,k in (('thumb',0),('index',1),('middle',2),('ring',3),('pinky',4)):
        for j,s in ((1,''),(2,'1'),(3,'2')): BIP[f'{d}_0{j}_{l}']=f'{L} Finger{k}{s}'
PAI={'pelvis':'Root','spine_01':'pelvis','spine_02':'spine_01','spine_03':'spine_02','neck_01':'spine_03','head':'neck_01'}
for l in 'lr':
    PAI.update({f'clavicle_{l}':'spine_03',f'upperarm_{l}':f'clavicle_{l}',f'lowerarm_{l}':f'upperarm_{l}',f'hand_{l}':f'lowerarm_{l}',f'thigh_{l}':'pelvis',f'calf_{l}':f'thigh_{l}',f'foot_{l}':f'calf_{l}',f'ball_{l}':f'foot_{l}'})
    for d in ('thumb','index','middle','ring','pinky'): PAI.update({f'{d}_01_{l}':f'hand_{l}',f'{d}_02_{l}':f'{d}_01_{l}',f'{d}_03_{l}':f'{d}_02_{l}'})
NOMES=['Root']+OSSOS+DEDOS;SO=['Root']+OSSOS # a ordem dos 22 ossos que o jogo usa
def abre(arq):
    import bpy
    for o in list(bpy.data.objects): bpy.data.objects.remove(o,do_unlink=True)
    bpy.ops.import_scene.fbx(filepath=arq);a=[o for o in bpy.data.objects if o.type=='ARMATURE'][0];m=[o for o in bpy.data.objects if o.type=='MESH'][0];g=lambda v:np.stack([v[...,0],v[...,2],-v[...,1]],-1)
    MA=np.array(a.matrix_world);osso={b.name.replace('Bip01 ',''):g((MA@np.r_[np.array(b.head_local),1])[:3]) for b in a.data.bones};M=np.array(m.matrix_world);me=m.data;nv=len(me.vertices)
    V=np.empty(nv*3);me.vertices.foreach_get('co',V);V=g(V.reshape(-1,3)@M[:3,:3].T+M[:3,3]);me.calc_loop_triangles();T=np.empty(len(me.loop_triangles)*3,int);me.loop_triangles.foreach_get('loops',T);vi=np.empty(len(me.loops),int);me.loops.foreach_get('vertex_index',vi)
    U=np.empty(len(me.loops)*2);me.uv_layers[0].data.foreach_get('uv',U);U=U.reshape(-1,2);N=np.empty(len(me.loops)*3);me.corner_normals.foreach_get('vector',N);N=g(N.reshape(-1,3)@np.linalg.inv(M[:3,:3]));N=nr(N);mi=np.empty(len(me.loop_triangles),int);me.loop_triangles.foreach_get('material_index',mi)
    gn=[v.name.replace('Bip01 ','') for v in m.vertex_groups];W=np.zeros((nv,len(gn)))
    for v in me.vertices:
        for x in v.groups: W[v.index,x.group]=x.weight
    return dict(osso=osso,V=V,T=T.reshape(-1,3),vi=vi,U=U,N=N,mat=mi,mats=[x.name for x in me.materials],W=W,gn=gn)
def corpo_de(o):
    H=[np.zeros(3)]+[o['osso'][BIP[b]] for b in NOMES[1:]];return Corpo.de(NOMES,[-1]+[NOMES.index(PAI[b]) for b in NOMES[1:]],H)
def fecha_maos(o,c):
    """dobra os dedos na própria malha: no jogo a mão é um osso só"""
    V=o['V'].copy();gi={n:i for i,n in enumerate(o['gn'])};D=np.tile([0,0,0,1.],(1,c.n,1));
    for l in 'lr': c.fecha(D,l,(44,62,40))
    P=c.fk(D,c.H[None,c.I['pelvis']]);W=o['W'];S=W.sum(1,keepdims=True);nova=np.zeros_like(V);peso=np.zeros((len(V),1))
    for b in DEDOS:
        w=W[:,gi[BIP[b]]:gi[BIP[b]]+1]
        if w.max()>0: i=c.I[b];nova+=w*(P[0,i]+qv(D[0,i],V-c.H[i]));peso+=w
    k=peso/np.maximum(S,1e-9);return nova/np.maximum(S,1e-9)+V*(1-k)
def atlas(pasta,sai):
    f=lambda t:next(iter(glob.glob(f'{pasta}/Textures/*_{t}_color.tga')),None);A=Image.new('RGBA',(1024,1024),(0,0,0,255));cx={'body':(0,0,1024,560),'head':(0,560,620,464),'opacity':(620,560,404,464)}
    for t,(x,y,w,h) in cx.items():
        if f(t): im=Image.open(f(t)).convert('RGBA');im.putalpha(255) if t!='opacity' else None;A.paste(im.resize((w,h),Image.LANCZOS),(x,y))
    A.save(sai,'WEBP',quality=82,method=6);return {t:(x/1024,y/1024,w/1024,h/1024) for t,(x,y,w,h) in cx.items()}
def grava_corpo(o,c,cx,tex,arq):
    gi=o['gn'];Wn=np.zeros((len(o['V']),len(SO)));inv={v:k for k,v in BIP.items()}
    for i,n in enumerate(gi):
        b=inv.get(n,'head')
        while b not in SO: b=PAI[b]
        Wn[:,SO.index(b)]+=o['W'][:,i]
    olho=np.maximum(o['W'][:,gi.index('REye')],o['W'][:,gi.index('LEye')]);V=fecha_maos(o,c);tipo=[next(t for t in cx if t in m) for m in o['mats']];L=o['T'].reshape(-1);mt=np.repeat(o['mat'],3);vi=o['vi'][L];U=o['U'][L]%1.0;U[:,1]=1-U[:,1];B=np.array([cx[t] for t in tipo])[mt];U=B[:,:2]+np.clip(U,.002,.998)*B[:,2:]
    N=o['N'][L];pano=np.array([1. if t=='body' else 0. for t in tipo])[mt];chave=np.concatenate([vi[:,None],np.round(U*8192),np.round(N*24),mt[:,None]],1).astype(np.int64);_,i0,inv_=np.unique(chave,axis=0,return_index=True,return_inverse=True);inv_=inv_.reshape(-1)
    V=V[vi[i0]];N=N[i0];U=U[i0];W=Wn[vi[i0]];C=np.stack([olho[vi[i0]],pano[i0]],1);k=np.argsort(-W,1)[:,:4];w=np.take_along_axis(W,k,1);w/=np.maximum(w.sum(1,keepdims=True),1e-9);q=np.floor(w*255+.5).astype(int);q[:,0]+=255-q.sum(1);k=np.where(q>0,k,0)
    b=bytearray();j=dict(asset=dict(version='2.0',generator='hate-rush haters'),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(name='corpo',mesh=0,extras=dict(ossos=SO,pos=[[round(float(x),5) for x in c.H[c.I[n]]] for n in SO],altura=round(float(V[:,1].max()),3)))],meshes=[],accessors=[],bufferViews=[],materials=[dict(name='hater',alphaMode='MASK',alphaCutoff=.5,pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicFactor=0,roughnessFactor=.8))],textures=[dict(extensions=dict(EXT_texture_webp=dict(source=0)))],images=[],extensionsUsed=['EXT_texture_webp','KHR_mesh_quantization'],extensionsRequired=['EXT_texture_webp','KHR_mesh_quantization'])
    def ac(a,tipo,ct,norm=False,mm=False,alvo=34962):
        while len(b)%4: b.append(0)
        a=np.ascontiguousarray(a);d=a.tobytes();v=dict(buffer=0,byteOffset=len(b),byteLength=len(d),target=alvo)
        if alvo==34962: v['byteStride']=a.dtype.itemsize*a.shape[1]
        b.extend(d);j['bufferViews'].append(v);r=dict(bufferView=len(j['bufferViews'])-1,componentType=ct,count=len(a),type=tipo)
        if norm: r['normalized']=True
        if mm: r['min']=[float(x) for x in a.min(0)];r['max']=[float(x) for x in a.max(0)]
        j['accessors'].append(r);return len(j['accessors'])-1
    n4=np.zeros((len(N),4),np.int8);n4[:,:3]=np.clip(np.round(N*127),-127,127);A=dict(POSITION=ac(V.astype(np.float32),'VEC3',5126,mm=True),NORMAL=None,TEXCOORD_0=ac(U.astype(np.float32),'VEC2',5126),_OSSOS=ac(k.astype(np.uint8),'VEC4',5121),_PESOS=ac(q.astype(np.uint8),'VEC4',5121,True),_MARCA=ac(np.concatenate([np.round(C*255),np.zeros_like(C)],1).astype(np.uint8),'VEC4',5121,True))
    a=n4;A['NORMAL']=ac(a,'VEC3',5120,True);j['meshes']=[dict(name='corpo',primitives=[dict(attributes=A,indices=ac(inv_.astype(np.uint16)[:,None],'SCALAR',5123,alvo=34963),material=0)])]
    while len(b)%4: b.append(0)
    d=open(tex,'rb').read();j['bufferViews'].append(dict(buffer=0,byteOffset=len(b),byteLength=len(d)));b.extend(d);j['images']=[dict(name='roupa',mimeType='image/webp',bufferView=len(j['bufferViews'])-1)]
    while len(b)%4: b.append(0)
    j['buffers']=[dict(byteLength=len(b))];t=json.dumps(j,separators=(',',':')).encode();t+=b' '*(-len(t)%4);open(arq,'wb').write(struct.pack('<III',0x46546C67,2,28+len(t)+len(b))+struct.pack('<II',len(t),0x4E4F534A)+t+struct.pack('<II',len(b),0x004E4942)+bytes(b));print(os.path.basename(arq),len(V),'vértices',len(inv_)//3,'triângulos',len(open(arq,'rb').read())//1024,'KB altura',V[:,1].max().round(2))
MOVS={'parado':'Idle_No_Loop','fala':'Idle_TalkingPhone_Loop','andar':'Walk_Loop','zumbi':'Zombie_Walk_Fwd_Loop','danca':'Dance_Loop'}
LUTA='guarda correr disparar jab direto gancho tapa chute pesado moinho arremessa chama grito pulo noar pousa defesa dano1 dano2 voa cair levantar esquiva esquiva_tras aponta'.split()
def movimentos_hater(c,fonte):
    """todos os movimentos, guardados em giros no mundo: valem para qualquer corpo"""
    r={}
    for n,a in MOVS.items():
        a=('a|' if 'a|'+a+'|q' in fonte else 'b|')+a;m=c.veste(fonte,a);c.pernas(m['D'],m['t'],m['pes'])
        if n in ('andar','zumbi'):
            m['t'][:,[0,2]]-=m['t'][:,[0,2]].mean(0);v=[];p=m['pes']
            for l in 'lr': y=p[l][:,1];d=-np.gradient(p[l][:,2])*30;v+=list(d[(y<np.percentile(y,50))&(d>0)])
            m['vel']=float(np.percentile(v,60))
        else: m['t'][:,[0,2]]-=m['t'][:,[0,2]].mean(0)
        r[n]=m
    for n in LUTA: r[n]=faz(c,fonte,n);endireita(c,r[n])
    return r
def grava_movs(c,movs,arq):
    """formato próprio e curto: cabeçalho JSON, depois giros (int16) e bacia (float32)"""
    ix=[c.I[b] for b in SO[1:]];cab=dict(ossos=SO,perna=c.perna,bacia=c.bacia,clipes={});b=bytearray()
    for n,m in movs.items():
        F=len(m['t']);q=(continuo(m['D'][:,ix])*32767).round().astype('<i2').tobytes();t=(m['t']/c.perna).astype('<f4').tobytes();o=len(b);b+=q
        while len(b)%4: b.append(0)
        o2=len(b);b+=t;cab['clipes'][n]=dict(q=F,g=o,b=o2,**{k:round(float(m[k]),4) for k in ('arma','bate','fim','vel') if m.get(k) is not None})
    t=json.dumps(cab,separators=(',',':')).encode();t+=b' '*(-len(t)%4);open(arq,'wb').write(struct.pack('<I',len(t))+t+bytes(b));print(os.path.basename(arq),len(movs),'movimentos',(len(t)+len(b))//1024,'KB')
if __name__=='__main__':
    pasta,tmp=sys.argv[1:3];S=os.path.join(RAIZ,'public/assets/jogo/haters');os.makedirs(S,exist_ok=True);fonte=dict(np.load(os.path.join(AQUI,'fonte.npz')))
    for id,p in CORPOS.items():
        o=abre(f'{pasta}/{p}/Export/{os.path.basename(p)}.fbx');c=corpo_de(o);cx=atlas(f'{pasta}/{p}',f'{tmp}/{id}.webp');grava_corpo(o,c,cx,f'{tmp}/{id}.webp',f'{S}/{id}.glb')
        if id=='m09': grava_movs(c,movimentos_hater(c,fonte),f'{S}/movimentos.bin')
