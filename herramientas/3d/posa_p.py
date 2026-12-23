"""Pants flotando: cuerpo invisible, bajos sujetos un poco arriba para que la tela se junte en el tobillo, y brisa. uso: posa_p.py salida 'pose' [N] — con N simula el ciclo de viento y el giro"""
import sys,pickle,numpy as np,time,tela,cv2,math
from vestir import *; import mira
def bajos(g,centros,sube=4.,A=8.9,B=7.6,frente=1.6,gira=12.,tuerce=0.,banda=3.3):
    """El ruedo de cada pierna: una banda casi redonda, más alta al frente, como cuando descansa en el tenis."""
    ids=[];P=[]
    for l,s,ce in (('I',1,centros[0]),('D',-1,centros[1])):
        for n,cara in (('del'+l,-1),('tra'+l,1)):
            k=g.ix[n]; q=g.piezas[k].uv; b=np.flatnonzero(q[:,1]<banda); u=np.abs(q[b,0]); w=np.abs(q[g.piezas[k].borde['bajo'],0]); t=np.clip((u-w.min())/np.ptp(w),0,1); v=q[b,1]   # 0: costura de afuera, 1: entrepierna
            f=t*np.pi*(1 if cara<0 else -1)+math.radians(tuerce); r=1+.012*v; p=np.stack([A*r*np.cos(f),-B*r*np.sin(f),3.+sube+v+(frente*np.sin(f)+.5*np.cos(2*f))*np.clip(1-v/14,0,1)],1); a=math.radians(gira); p[:,:2]=p[:,:2]@np.array([[math.cos(a),-math.sin(a)],[math.sin(a),math.cos(a)]]); p[:,0]=p[:,0]*s+ce[0]; p[:,1]+=ce[1]; ids.append(b+g.of[k]); P.append(p)
    return np.concatenate(ids),np.vstack(P)
EX=dict(fb=.03,sube=4.,A=8.9,B=7.6,frente=1.6,gira=12.,yb=.6,tuerce=0.,pres=0.,banda=3.3)
def arregla(pose):
    pose=dict(pose); o=dict(h=1.3,flex=14.,reclina=9.); e=dict(EX)
    for d in (o,e):
        for k in d: d[k]=pose.pop(k,d[k])
    pose['abajo']=True; return pose,o,e
def armador(g,e,pose,cose=18,sube=40):
    st={}; C=tela.cuerpo(**pose); ce=[]
    for r in (C[4],C[7]): k=(7.-r[2])/(r[6]-r[2]); ce.append(r[:3]+(r[4:7]-r[:3])*k+[0,e['yb'],0])   # el aro va centrado en el tobillo
    ids,P=bajos(g,ce,e['sube'],e['A'],e['B'],e['frente'],e['gira'],e['tuerce'],e['banda'])
    def f(k,s):
        if 'x0' not in st: st['x0']=s.x[ids].copy()
        t=min(1,max(0,(k-cose+2)/sube)); t=t*t*(3-2*t); A=st['x0']*(1-t)+P*t; return dict(tomado=ids,xt0=A,xt1=A,fza=np.full(len(ids),e['fb']*(.3+.7*t)))
    return f
def posa(pose,cuadros=110,ns=26):
    pose,o,e=arregla(pose); g,x,m=nueva('pants',**o); arm=armador(g,e,pose); ini=dict(abajo=True,piernas=13.,pasoI=0.,pasoD=0.,rodI=0.,rodD=0.)
    s,_=viste(g,x,m,pose,cuadros,ns,C0k=ini,rep=cuadros,arma=arm,pres=e['pres']); return g,s,tela.cuerpo(**pose),arm,e
def hoja(x,g,sal,vistas=((-26,-4),(0,0),(60,-4),(165,2))):
    cv2.imwrite(f'muestra/{sal}.png',np.hstack([mira.foto(x,g.tri,az=a_,el=q,esc=5.2,H=600,W=420,centro=(0,0,52)) for a_,q in vistas]))
if __name__=='__main__':
    t0=time.time(); sal=sys.argv[1]; pose=eval('dict('+sys.argv[2]+')'); g,s,C,arm,e=posa(pose); reporta(s,g)
    if len(sys.argv)<4: pickle.dump(dict(g=g,x=s.x,pose=pose),open(f'prueba/{sal}.pkl','wb')); hoja(s.x,g,sal); print('t',round(time.time()-t0)); sys.exit()
    N=int(sys.argv[3]); base=arm(999,s); su=lambda q: dict(base,fza=base['fza']*q); U=np.zeros(3)
    for k in range(40): s.cuadro(C,ns=26,fps=30.,amort=3.,comp=3.,pres=e['pres'],**su(1-.6*min(1,k/20)))
    rep=s.x.copy(); M=tela.rafagas(9,70.,N/30,semilla=11,larga=(45.,150.),rapido=(1,4)); K=16
    def corre(n,W0,M,amort=1.6):
        F=[]
        for k in range(n): s.cuadro(C,ns=26,fps=30.,amort=amort,comp=3.,pres=e['pres'],U0=W0(k),U1=W0(k+1),M=M,**su(.35)); F.append(s.x.astype(np.float32).copy())
        return np.array(F)
    V=np.array([40.,70.,6.]); s.t=-50/30; corre(50,lambda k:np.r_[V*min(1,k/35),0.],M*np.array([1,1,1,.6,.6,.6,1,1])); s.t=0.; F=corre(N+K,lambda k:np.r_[V*(1+.5*np.sin(2*np.pi*k/N)),0.],M)
    for i in range(K): c=(i+1)/(K+1); c=c*c*(3-2*c); F[i]=F[i]*c+F[N+i]*(1-c)
    F=F[:N]; G={}
    for w in (5.,-5.): s.pon(rep.copy()); s.t=0.; G[w]=corre(34,lambda k:np.r_[U,w*min(1,k/8)],np.zeros((0,8)),2.2)[-10:].mean(0)
    pickle.dump(dict(g=g,F=F,rep=rep.astype(np.float32),gira=G,pose=pose),open(f'sim/{sal}.pkl','wb')); print('listo',sal,F.shape,'t',round(time.time()-t0),'mueve cm',np.abs(F-rep).max().round(1),'giro cm',np.abs(G[5.]-rep).max().round(1))
