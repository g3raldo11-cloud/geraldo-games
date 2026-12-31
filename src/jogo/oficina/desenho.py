# Movimentos desenhados por poses-chave: o corpo inteiro é descrito por alvos (bacia, peito, cabeça, pés, mãos) e a conta de braço e perna resolve o resto.
# Medidas em pernas (bacia e pés) e em braços (mãos), para caber em qualquer corpo. Giros em graus: (lado, frente, tomba); lado + = vira para a esquerda dele, frente + = inclina para a frente, tomba + = cai para a direita dele.
from corpo import *
from scipy.interpolate import PchipInterpolator
FPS=30
GUARDA=dict(
    bacia=(0,-.085,-.01),bg=(-28,4,0),peito=(-34,10,0),cab=(-4,4,0),
    pe_l=(.10,0,.27),pg_l=(8,0,0),pe_r=(-.17,.035,-.27),pg_r=(-46,20,0),jo_l=(.18,.1,1),jo_r=(-.62,.1,.8),
    ma_l=(-.10,-.06,.52),de_l=(-.30,.72,.62),pa_l=(-.72,-.10,-.50),co_l=(.55,-1.,.10),
    ma_r=(-.22,-.05,.36),de_r=(-.30,.80,.50),pa_r=(-.75,-.05,-.55),co_r=(.75,-1.,.05),
    ow_l=(0,0,0),ow_r=(0,0,0),fe_l=1.,fe_r=1.)
LARG=dict(fe_l=1,fe_r=1)
ANTES=dict(bacia=.030,bg=.022,peito=.010,cab=-.012,ma_l=-.012,ma_r=-.012,de_l=-.020,de_r=-.020,pa_l=-.020,pa_r=-.020) # a bacia puxa o golpe, a mão chega por último

def giro3(v): v=np.asarray(v,float);return qm(qm(eixo(Y,v[...,0]),eixo(X,v[...,1])),eixo(Z,v[...,2]))
def curvas(chaves,dur,base=None,antes=ANTES):
    """chaves: [(tempo, {canal: valor}, ...)] -> canais por quadro, sem passar do ponto entre uma pose e outra"""
    B={**GUARDA,**(base or {})};F=int(round(dur*FPS))+1;t=np.arange(F)/FPS;S={}
    for c,v0 in B.items():
        T=[];V=[]
        for k in chaves:
            if c in k[1]: T.append(k[0]);V.append(np.atleast_1d(np.asarray(k[1][c],float)))
        if not T or T[0]>1e-6: T.insert(0,0.);V.insert(0,np.atleast_1d(np.asarray(v0,float)))
        V=np.stack(V);T=np.array(T)
        if len(T)==1: S[c]=np.repeat(V,F,0);continue
        S[c]=PchipInterpolator(T,V,axis=0,extrapolate=False)(np.clip(t+antes.get(c,0),T[0],T[-1]))
    return S,F
def atua(c,S,F,larg=1.):
    """canais -> giros no mundo (D) e posição da bacia"""
    n=c.n;D=np.tile([0,0,0,1.],(F,n,1));L=c.perna;I=c.I;t=np.zeros((F,3));qb=giro3(S['bg']);qp=giro3(S['peito']);qc=giro3(S['cab'])
    alto=c.bacia-(c.h('foot_l')[1]) ;t[:]=S['bacia']*L;t[:,1]+=c.bacia-L*.012
    def poe(b,q):
        for i in c.ramo(b): D[:,i]=q
    poe('pelvis',qb)
    for b,k in (('spine_01',.34),('spine_02',.67),('spine_03',1.)): poe(b,slerp(qb,qp,np.full(F,k)))
    poe('neck_01',slerp(qp,qc,np.full(F,.5)));poe('head',qc)
    for l,sg in (('l',1),('r',-1)):
        ow=S[f'ow_{l}'];c.gira(D,f'clavicle_{l}',qm(qp,qm(giro3(np.stack([ow[:,0]*-sg,ow[:,1]*0,ow[:,2]*sg],1)),qi(qp)))) # ombro: (avança, -, sobe)
    alvos={};polo={}
    for l,sg in (('l',1),('r',-1)):
        pe=S[f'pe_{l}'];pg=S[f'pg_{l}'];a=pe*L;a[:,1]+=c.h(f'foot_{l}')[1];qpe=giro3(np.stack([pg[:,0],pg[:,1]*0,pg[:,2]],1));fr=np.clip(pg[:,1],0,None);tr=np.clip(pg[:,1],None,0)
        # calcanhar sobe: o pé gira em volta da ponta; ponta sobe: gira em volta do calcanhar
        ponta=c.h(f'ball_{l}')-c.h(f'foot_{l}');ponta=ponta*[1,1,1];q2=qm(qpe,eixo(X,pg[:,1]));noar=np.clip(pe[:,1]/.12,0,1)[:,None]
        a=a+(qv(qpe,ponta)-qv(q2,ponta))*(fr>0)[:,None]*(1-noar);alvos[l]=a;polo[l]=qv(qb*0+[0,0,0,1.],S[f'jo_{l}'])
        D[:,I[f'foot_{l}']]=q2;D[:,I[f'ball_{l}']]=slerp(qpe,q2,noar[:,0])
        S[f'_pe_{l}']=(D[:,I[f'foot_{l}']].copy(),D[:,I[f'ball_{l}']].copy())
    c.pernas(D,t,alvos,polo)
    for l in 'lr': D[:,I[f'foot_{l}']],D[:,I[f'ball_{l}']]=S[f'_pe_{l}']
    P=c.fk(D,t)
    for l,sg in (('l',1),('r',-1)):
        lado=np.array([sg,1,1.]);om=P[:,I[f'upperarm_{l}']];alvo=om+qv(qp,S[f'ma_{l}']*lado*[larg,1,1]*c.braco)
        c.braco_ate(D,t,l,alvo,qv(qp,S[f'co_{l}']*lado),qv(qp,S[f'de_{l}']*lado),qv(qp,S[f'pa_{l}']*lado))
    return dict(D=D,t=t,fe={l:S[f'fe_{l}'][:,0] for l in 'lr'},pes=alvos)
def desenha_mov(c,chaves,dur,base=None,larg=1.):
    S,F=curvas(chaves,dur,base);return atua(c,S,F,larg)
