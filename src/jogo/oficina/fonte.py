# Junta os movimentos livres que servem de matéria-prima e guarda só o que o jogo usa em fonte.npz
# uso: python3 -I fonte.py ual1.glb ual2.glb   (Universal Animation Library 1 e 2, CC0, quaternius.com)
import sys,os; AQUI=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,AQUI)
from esqueleto import *
FPS=30
def mapa1():
    m={'pelvis':'DEF-hips','spine_01':'DEF-spine.001','spine_02':'DEF-spine.002','spine_03':'DEF-spine.003','neck_01':'DEF-neck','head':'DEF-head'}
    for l in 'lr':
        L=l.upper();m.update({f'clavicle_{l}':f'DEF-shoulder.{L}',f'upperarm_{l}':f'DEF-upper_arm.{L}',f'lowerarm_{l}':f'DEF-forearm.{L}',f'hand_{l}':f'DEF-hand.{L}',f'thigh_{l}':f'DEF-thigh.{L}',f'calf_{l}':f'DEF-shin.{L}',f'foot_{l}':f'DEF-foot.{L}',f'ball_{l}':f'DEF-toe.{L}'})
        for d in ('thumb','index','middle','ring','pinky'):
            for k in (1,2,3): m[f'{d}_0{k}_{l}']=f'DEF-{"thumb" if d=="thumb" else "f_"+d}.0{k}.{L}'
    return m
def mapa2(): return {**{b:b for b in OSSOS+DEDOS},'head':'Head'}
USA={1:'Crouch_Idle_Loop Dance_Loop Death01 Hit_Chest Hit_Head Idle_Loop Jog_Fwd_Loop Jump_Land Jump_Loop Jump_Start Punch_Cross Punch_Enter Punch_Jab Roll Spell_Simple_Enter Spell_Simple_Shoot Spell_Simple_Exit Sprint_Loop Sword_Attack Sword_Idle Walk_Loop Push_Loop'.split(),
     2:'Hit_Knockback LayToIdle Melee_Hook Melee_Hook_Rec NinjaJump_Idle_Loop NinjaJump_Land NinjaJump_Start OverhandThrow Shield_OneShot Slide_Start Slide_Loop Slide_Exit Sword_Block Sword_Regular_A Sword_Regular_A_Rec Sword_Regular_B Sword_Regular_B_Rec Sword_Regular_C Sword_Regular_Combo TreeChopping_Loop Zombie_Scratch Zombie_Idle_Loop Zombie_Walk_Fwd_Loop Idle_No_Loop Idle_TalkingPhone_Loop Yes'.split()}
def le(arq,mapa,clipes,pre,sai):
    g=Glb(arq);N=g.N;nome={x.get('name'):i for i,x in enumerate(N)};pele=g.j['skins'][0];ib=g.ac(pele['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
    rep={j:np.linalg.inv(ib[k]) for k,j in enumerate(pele['joints'])}
    ordem=[]
    def desce(i): ordem.append(i);[desce(c) for c in N[i].get('children',[])]
    for r in g.j['scenes'][0]['nodes']: desce(r)
    bs=[b for b in OSSOS+DEDOS if mapa.get(b) in nome];ix=[nome[mapa[b]] for b in bs]
    esc=np.linalg.norm(rep[ix[0]][:3,0]);R0=np.stack([dem(rep[i][:3,:3]/np.linalg.norm(rep[i][:3,:3],axis=0)) for i in ix]);P0=np.stack([rep[i][:3,3] for i in ix])
    print(pre,'escala',round(float(esc),4),'cabeca',P0[bs.index('head')].round(3),'mao_l',P0[bs.index('hand_l')].round(3),'pe_l',P0[bs.index('foot_l')].round(3),'ponta_l',P0[bs.index('ball_l')].round(3))
    sai[pre+'nomes']=np.array(bs);sai[pre+'P0']=P0.astype(np.float32)
    for c in clipes:
        m=g.movimento(c);dur=max(t[0][-1] for x in m.values() for t in x.values());F=int(round(dur*FPS))+1;t=np.arange(F)/FPS
        W={}
        for i in ordem:
            x=m.get(i,{});q=amostra(x['rotation'],t,True) if 'rotation' in x else np.tile(N[i].get('rotation',[0,0,0,1.]),(F,1));p=amostra(x['translation'],t,False) if 'translation' in x else np.tile(N[i].get('translation',[0,0,0.]),(F,1));s=np.array(N[i].get('scale',[1,1,1.]))
            pa=g.pai.get(i)
            if pa is None: W[i]=(q,p,s)
            else: Q,P,S=W[pa];W[i]=(qm(Q,q),P+qv(Q,p*S),S*s)
        D=np.stack([qm(W[i][0],qi(R0[k])) for k,i in enumerate(ix)],1);P=np.stack([W[i][1] for i in ix],1)
        sai[pre+c+'|q']=(continuo(D)*32767).round().astype(np.int16);sai[pre+c+'|p']=P[:,[bs.index(b) for b in ('pelvis','foot_l','foot_r','ball_l','ball_r','hand_l','hand_r')]].astype(np.float32)
    return sai
if __name__=='__main__':
    s={};le(sys.argv[1],mapa1(),USA[1],'a|',s);le(sys.argv[2],mapa2(),USA[2],'b|',s);np.savez_compressed(os.path.join(AQUI,'fonte.npz'),**s);print(os.path.getsize(os.path.join(AQUI,'fonte.npz'))/1e6,'MB',len([k for k in s if k.endswith('|q')]),'movimentos')
