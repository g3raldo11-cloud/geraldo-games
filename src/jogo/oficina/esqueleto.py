# Contas de giro e leitura de arquivos GLB para os movimentos do jogo. Eixos do jogo: y para cima, frente +z, esquerda +x. Giros em xyzw.
import json,struct
import numpy as np

def nr(v): v=np.asarray(v,float);return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def qm(a,b):
    a,b=np.broadcast_arrays(a,b);x,y,z,w=np.moveaxis(a,-1,0);X,Y,Z,W=np.moveaxis(b,-1,0)
    return np.stack([w*X+x*W+y*Z-z*Y,w*Y-x*Z+y*W+z*X,w*Z+x*Y-y*X+z*W,w*W-x*X-y*Y-z*Z],-1)
def qi(q): return np.asarray(q)*np.array([-1.,-1,-1,1])
def qv(q,v):
    q=np.asarray(q,float);v=np.asarray(v,float);u=q[...,:3];t=2*np.cross(u,v);return v+q[...,3:]*t+np.cross(u,t)
def eixo(ax,g):
    """giro de g graus em volta de ax"""
    a=np.radians(np.asarray(g,float))/2;ax=nr(ax);return np.concatenate([ax*np.sin(a)[...,None],np.cos(a)[...,None]],-1) if np.ndim(a) else np.r_[ax*np.sin(a),np.cos(a)]
def entre(a,b):
    """menor giro que leva a direção a até b"""
    a,b=np.broadcast_arrays(nr(a),nr(b));c=np.cross(a,b);w=1+(a*b).sum(-1,keepdims=True);q=np.concatenate([c,w],-1)
    ruim=w[...,0]<1e-6
    if np.any(ruim): p=nr(np.cross(a,[0.3,1,0.2]));q=np.where(ruim[...,None],np.concatenate([p,np.zeros_like(w)],-1),q)
    return nr(q)
def slerp(a,b,t):
    t=np.asarray(t,float)[...,None] if np.ndim(t) else t;d=(a*b).sum(-1,keepdims=True);b=np.where(d<0,-b,b);d=np.abs(d);th=np.arccos(np.clip(d,-1,1));s=np.sin(th)
    k=s<1e-4;s=np.where(k,1,s);return nr(np.where(k,a*(1-t)+b*t,(np.sin((1-t)*th)*a+np.sin(t*th)*b)/s))
def base(f,u):
    """giro que leva +z para f e +y para perto de u"""
    f=nr(f);u=np.asarray(u,float);x=nr(np.cross(u,f));y=np.cross(f,x);return dem(np.stack([x,y,f],-1))
def dem(M):
    M=np.asarray(M,float);sh=M.shape[:-2];M=M.reshape(-1,3,3);t=np.trace(M,axis1=1,axis2=2);c=np.stack([M[:,0,0],M[:,1,1],M[:,2,2],t],1);k=c.argmax(1);q=np.empty((len(M),4))
    for i,(m,j) in enumerate(zip(M,k)):
        if j==3: s=2*np.sqrt(1+t[i]);q[i]=[(m[2,1]-m[1,2])/s,(m[0,2]-m[2,0])/s,(m[1,0]-m[0,1])/s,s/4]
        else:
            a=j;b=(a+1)%3;d=(a+2)%3;s=2*np.sqrt(max(1e-12,1+m[a,a]-m[b,b]-m[d,d]));q[i,a]=s/4;q[i,b]=(m[b,a]+m[a,b])/s;q[i,d]=(m[d,a]+m[a,d])/s;q[i,3]=(m[d,b]-m[b,d])/s
    return nr(q).reshape(sh+(4,))
def continuo(q):
    q=np.array(q,float)
    for k in range(1,len(q)): s=np.sign((q[k]*q[k-1]).sum(-1,keepdims=True));s[s==0]=1;q[k]*=s
    return q

class Glb:
    """lê um .glb: nós, pele e movimentos (também quando está comprimido só com quantização)"""
    def __init__(s,arq):
        b=open(arq,'rb').read();n=struct.unpack('<I',b[12:16])[0];s.j=json.loads(b[20:20+n]);s.bin=b[28+n:];s.N=s.j['nodes'];s.pai={c:i for i,x in enumerate(s.N) for c in x.get('children',[])}
    def ac(s,i):
        a=s.j['accessors'][i];v=s.j['bufferViews'][a['bufferView']];T={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}[a['componentType']];c={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
        o=v.get('byteOffset',0)+a.get('byteOffset',0);l=c*np.dtype(T).itemsize;p=v.get('byteStride') or l;n=a['count'];r=np.frombuffer(s.bin,np.uint8,(n-1)*p+l,o)
        r=np.lib.stride_tricks.as_strided(r,(n,l),(p,1)).copy().view(T).reshape(n,c)
        if a.get('normalized'): r=np.maximum(r.astype(float)/np.iinfo(T).max,-1)
        return r.astype(float) if T==np.float32 else r
    def movimento(s,nome):
        """nó -> {rotation|translation: (tempos, valores)}"""
        a=next(a for a in s.j['animations'] if a['name']==nome);r={}
        for c in a['channels']: k=a['samplers'][c['sampler']];r.setdefault(c['target']['node'],{})[c['target']['path']]=(s.ac(k['input'])[:,0],s.ac(k['output']),k.get('interpolation','LINEAR'))
        return r
    def nomes(s): return [a['name'] for a in s.j.get('animations',[])]

def amostra(tr,t,giro):
    T,V,modo=tr
    if modo=='CUBICSPLINE': V=V.reshape(len(T),3,-1)[:,1]
    i=np.clip(np.searchsorted(T,t,side='right')-1,0,max(0,len(T)-2))
    if len(T)<2: return np.repeat(V[:1],len(t),0)
    k=np.clip((t-T[i])/np.maximum(T[i+1]-T[i],1e-9),0,1)
    if modo=='STEP': k=np.zeros_like(k)
    return slerp(V[i],V[i+1],k) if giro else V[i]*(1-k[:,None])+V[i+1]*k[:,None]

OSSOS='pelvis spine_01 spine_02 spine_03 neck_01 head'.split()+[f'{b}_{l}' for l in 'lr' for b in 'clavicle upperarm lowerarm hand thigh calf foot ball'.split()]
DEDOS=[f'{d}_0{k}_{l}' for l in 'lr' for d in 'thumb index middle ring pinky'.split() for k in (1,2,3)]
