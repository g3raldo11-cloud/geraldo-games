# Um corpo do jogo: esqueleto lido do próprio arquivo do personagem, adaptação dos movimentos livres e braços e pernas por alvo (IK)
from esqueleto import *
import os
AQUI=os.path.dirname(os.path.abspath(__file__));RAIZ=os.path.normpath(os.path.join(AQUI,'../../..'))
X,Y,Z=np.eye(3)
SEG={'upperarm':'lowerarm','lowerarm':'hand','hand':'middle_01','thigh':'calf','calf':'foot','foot':'ball','clavicle':'upperarm'}

class Corpo:
    def __init__(s,arq,no=0):
        g=s.glb=Glb(arq);cena=g.j['scenes'][0]['nodes'][no];dentro=set()
        def desce(i): dentro.add(i);[desce(c) for c in g.N[i].get('children',[])]
        desce(cena);s.extra=g.N[cena].get('extras',{});J=[i for i in g.j['skins'][no]['joints'] if i in dentro];s.nos=J;s.nomes=[g.N[i]['name'] for i in J];s.I={n:k for k,n in enumerate(s.nomes)};s.pai=[J.index(g.pai[i]) if g.pai.get(i) in J else -1 for i in J]
        P=np.zeros((len(J),3))
        for k,i in enumerate(J): P[k]=np.array(g.N[i].get('translation',[0,0,0.]))+(P[s.pai[k]] if s.pai[k]>=0 else 0)
        s.H=P;s.medidas()
    def medidas(s):
        P=s.H;s.n=len(P);s.I={n:k for k,n in enumerate(s.nomes)};h=lambda b:P[s.I[b]];s.h=h;d=lambda a,b:np.linalg.norm(h(a)-h(b))
        s.perna=d('thigh_l','calf_l')+d('calf_l','foot_l');s.braco=d('upperarm_l','lowerarm_l')+d('lowerarm_l','hand_l');s.bacia=h('pelvis')[1];s.alt=h('head')[1]
        s.filhos=[[c for c in range(s.n) if s.pai[c]==k] for k in range(s.n)]
        # eixos de repouso: direção do osso e um lado de referência (dobra do cotovelo e do joelho, lado do polegar)
        s.B={};s.refs()
    @classmethod
    def de(cls,nomes,pai,H):
        """corpo a partir de listas, sem arquivo"""
        s=cls.__new__(cls);s.glb=None;s.extra={};s.nomes=list(nomes);s.pai=list(pai);s.H=np.asarray(H,float);s.nos=list(range(len(nomes)));s.medidas();return s
    def refs(s):
        for l,sg in (('l',1),('r',-1)):
            h=s.h;u=h(f'lowerarm_{l}')-h(f'upperarm_{l}');v=h(f'hand_{l}')-h(f'lowerarm_{l}');dob=np.cross(u,v);dob=nr(dob) if np.linalg.norm(nr(u)-nr(v))>.12 else -Y*sg # braço reto no repouso: o cotovelo dobra para a frente
            f=nr(h(f'middle_01_{l}')-h(f'hand_{l}'));p=h(f'index_01_{l}')-h(f'pinky_01_{l}');p=nr(p-f*(p@f));pal=np.cross(f,p)*(-sg) # palma: para onde a mão agarra
            s.B[f'hand_{l}']=(f,pal,p);s.B[f'dobra_{l}']=dob
    def dedo(s,l): return s.B[f'hand_{l}']

    # ───────────── ida e volta entre giro no mundo (D) e giro local
    def fk(s,D,t):
        """D: F×n×4 giros no mundo; t: F×3 posição da bacia -> posições F×n×3"""
        F=len(D);P=np.zeros((F,s.n,3))
        for i in range(s.n):
            p=s.pai[i]
            if p<0: continue
            P[:,i]=t if s.nomes[i]=='pelvis' else P[:,p]+qv(D[:,p],s.H[i]-s.H[p])
        return P
    def local(s,D): return np.stack([D[:,i] if s.pai[i]<0 else qm(qi(D[:,s.pai[i]]),D[:,i]) for i in range(s.n)],1)
    def mundo(s,q):
        D=np.empty_like(q)
        for i in range(s.n): D[:,i]=q[:,i] if s.pai[i]<0 else qm(D[:,s.pai[i]],q[:,i])
        return D
    def ramo(s,b):
        r=[];f=[s.I[b]]
        while f: i=f.pop();r.append(i);f+=s.filhos[i]
        return r
    def gira(s,D,b,q):
        """gira o osso b e tudo o que pende dele, no mundo"""
        for i in s.ramo(b): D[:,i]=qm(q,D[:,i])

    # ───────────── adaptação de um movimento livre
    def veste(s,fonte,nome,ini=0,fim=None):
        pre=nome[:2];bs=fonte[pre+'nomes'].tolist();P0=fonte[pre+'P0'].astype(float);q=fonte[nome+'|q'][ini:fim].astype(float)/32767;q=nr(q);p=fonte[nome+'|p'][ini:fim].astype(float);F=len(q);D=np.tile([0,0,0,1.],(F,s.n,1));o=lambda b:P0[bs.index(b)]
        for i,b in enumerate(s.nomes):
            if b not in bs: 
                if s.pai[i]>=0: D[:,i]=D[:,s.pai[i]]
                continue
            A=np.array([0,0,0,1.]);r=b[:-2] if b[-2:] in ('_l','_r') else b;l=b[-1];sg=1 if l=='l' else -1
            if r in ('upperarm','lowerarm'):
                c=f'{SEG[r]}_{l}';dt=s.h(c)-s.H[i];ds=o(c)-o(b);dob=s.B[f'dobra_{l}'];A=entre(dt,ds) if dob is None else qm(base(ds,Y*sg),qi(base(dt,dob*-1))) # na pose de braço aberto a dobra do cotovelo é em volta da vertical
            elif r=='hand':
                f,pal,_=s.B[b];fs=nr(o(f'middle_01_{l}')-o(b));ps=o(f'index_01_{l}')-o(f'pinky_01_{l}');ps=nr(ps-fs*(ps@fs));A=qm(base(fs,np.cross(fs,ps)*-sg),qi(base(f,pal)))
            elif r in SEG:
                c=f'{SEG[r]}_{l}';dt=s.h(c)-s.H[i];ds=o(c)-o(b)
                if r=='foot': dt=dt*[1,0,1];ds=ds*[1,0,1]
                A=entre(dt,ds)
            elif r=='ball': A=entre((s.h(b)-s.h(f'foot_{l}'))*[1,0,1],(o(b)-o(f'foot_{l}'))*[1,0,1])
            D[:,i]=qm(q[:,bs.index(b)],A)
        # posições pela proporção das pernas
        ls=np.linalg.norm(o('thigh_l')-o('calf_l'))+np.linalg.norm(o('calf_l')-o('foot_l'));e=s.perna/ls;s.e=e
        t=np.empty((F,3));t[:]=p[:,0]*e;t[:,1]=(p[:,0,1]-o('foot_l')[1])*e+s.h('foot_l')[1]+(s.bacia-s.h('thigh_l')[1])-(o('pelvis')[1]-o('thigh_l')[1])*e
        pes={}
        for k,l,sg in ((1,'l',1),(2,'r',-1)): a=p[:,k]*e;a[:,0]+=sg*(abs(s.h('thigh_l')[0])-abs(o('thigh_l')[0])*e);a[:,1]=(p[:,k,1]-o('foot_l')[1])*e+s.h('foot_l')[1];pes[l]=a
        return dict(D=D,t=t,pes=pes)

    # ───────────── membros por alvo
    def ik(s,D,P,a,b,c,alvo,polo,dob=None,torce=None):
        """dobra a cadeia a-b-c para c chegar no alvo; polo: para onde aponta a dobra (vetor no mundo)"""
        ia,ib,ic=s.I[a],s.I[b],s.I[c];l1=np.linalg.norm(s.H[ib]-s.H[ia]);l2=np.linalg.norm(s.H[ic]-s.H[ib]);o=P[:,ia];d=alvo-o;n=np.linalg.norm(d,axis=1,keepdims=True);m=np.clip(n,abs(l1-l2)*1.02,(l1+l2)*.9985);d=d/np.maximum(n,1e-9)
        po=np.asarray(polo,float)*np.ones_like(d);po=nr(po-d*(po*d).sum(1,keepdims=True));ca=np.clip((l1*l1+m*m-l2*l2)/(2*l1*m),-1,1);k=o+d*l1*ca+po*l1*np.sqrt(1-ca*ca);f=o+d*m
        Da=qm(entre(qv(D[:,ia],s.H[ib]-s.H[ia]),k-o),D[:,ia]);Db=qm(entre(qv(D[:,ib],s.H[ic]-s.H[ib]),f-k),D[:,ib])
        if dob is not None: # mantém a dobra no plano certo, sem torcer a malha
            x=nr(k-o);y=nr(f-k);pl=np.cross(x,y);w=np.linalg.norm(pl,axis=1,keepdims=True);ok=np.clip((w-.03)/.12,0,1);pl=nr(pl)
            for i_,(Dx,ax) in enumerate(((Da,x),(Db,y))):
                v=qv(Dx,dob);v=nr(v-ax*(v*ax).sum(1,keepdims=True));an=np.arctan2((np.cross(v,pl)*ax).sum(1),(v*pl).sum(1))*ok[:,0];g=np.concatenate([ax*np.sin(an/2)[:,None],np.cos(an/2)[:,None]],1)
                if i_==0: Da=qm(g,Da)
                else: Db=qm(g,Db)
        D[:,ia]=Da;D[:,ib]=Db;return k,f
    def pernas(s,D,t,alvos,polo=None,pontas=True):
        for l,sg in (('l',1),('r',-1)):
            if l not in alvos: continue
            P=s.fk(D,t);j=P[:,s.I[f'calf_{l}']]-P[:,s.I[f'thigh_{l}']];pe=qv(D[:,s.I[f'foot_{l}']],Z);po=(polo or {}).get(l);po=j*.0+pe*[1,0,1]*.8+np.array([sg*.12,.1,.25])+j*.35 if po is None else po
            s.ik(D,P,f'thigh_{l}',f'calf_{l}',f'foot_{l}',alvos[l],po,dob=X)
    def braco_ate(s,D,t,l,alvo,polo,dedos=None,palma=None,torce=.55):
        """leva o pulso até o alvo; dedos e palma: direções no mundo"""
        P=s.fk(D,t);b=s.B[f'dobra_{l}'];k,f=s.ik(D,P,f'upperarm_{l}',f'lowerarm_{l}',f'hand_{l}',alvo,polo,dob=b);ih=s.I[f'hand_{l}'];ib=s.I[f'lowerarm_{l}'];antes=D[:,ih].copy()
        if dedos is not None:
            f0,p0,_=s.B[f'hand_{l}'];Dh=qm(base(np.asarray(dedos,float)*np.ones_like(alvo),np.asarray(palma,float)*np.ones_like(alvo)),qi(base(f0,p0)))
            # parte da torção do pulso vai para o antebraço
            ax=nr(f-k);v0=nr(np.cross(s.B[f'hand_{l}'][2],s.H[ih]-s.H[ib]));vb=qv(D[:,ib],v0);vb=nr(vb-ax*(vb*ax).sum(1,keepdims=True));vh=qv(Dh,v0);vh=vh-ax*(vh*ax).sum(1,keepdims=True);nn=np.linalg.norm(vh,axis=1);vh=nr(vh);tw=np.arctan2((np.cross(vb,vh)*ax).sum(1),(vb*vh).sum(1))*np.clip((nn-.1)/.2,0,1);tw=np.unwrap(tw)*torce;D[:,ib]=qm(np.concatenate([ax*np.sin(tw/2)[:,None],np.cos(tw/2)[:,None]],1),D[:,ib]);D[:,ih]=Dh
        for i in s.ramo(f'hand_{l}')[1:]: D[:,i]=qm(qm(D[:,ih],qi(antes)),D[:,i])
    # ───────────── dedos
    def fecha(s,D,l,curva=(66,88,54),polegar=True,abre=0.):
        """fecha a mão em punho (curva em graus por junta)"""
        f,pal,p=s.B[f'hand_{l}'];ih=s.I[f'hand_{l}'];Dh=D[:,ih]
        for j,dn in enumerate(('index','middle','ring','pinky')):
            fd=nr(s.h(f'{dn}_02_{l}')-s.h(f'{dn}_01_{l}'));ax=nr(np.cross(fd,pal));g=np.array([0,0,0,1.]);c=curva[j] if np.ndim(curva)>1 else curva
            for k in (1,2,3): g=qm(eixo(ax,c[k-1]),g);D[:,s.I[f'{dn}_0{k}_{l}']]=qm(Dh,g)
        if polegar: # polegar por cima do indicador e do médio
            g=np.array([0,0,0,1.]);J=[s.h(f'thumb_0{k}_{l}') for k in (1,2,3)];ds=[nr(J[1]-J[0]),nr(J[2]-J[1]),nr(J[2]-J[1])];al=[nr(f*.62+pal*.62+p*.40),nr(f*.42+pal*.62-p*.62),nr(f*.10+pal*.42-p*.90)]
            for k in (1,2,3): g=qm(entre(qv(g,ds[k-1]),al[k-1]),g);D[:,s.I[f'thumb_0{k}_{l}']]=qm(Dh,g)
