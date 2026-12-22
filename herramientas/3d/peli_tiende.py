"""Tendedero: hoodie colgado con dos pinzas; el viento sube de calma a huracán, truena una pinza, luego la otra y se va."""
import pickle,numpy as np,tela,time
from vestir import *
N=108; g,x,m=nueva('hoodie',h=1.2,flex=95.,reclina=30.); pose=dict(cabeza=0.,cadera=0.,brazo=24.,brazoD=24.,codo=6.,codoD=6.,frenteI=0.,frenteD=0.)
s,_=viste(g,x,m,pose,96,28,rep=96); reporta(s,g); CI=tela.cuerpo(**pose); X=13.5; ZL=float(s.x[:,2].max())
# pinzas: puntos de la costura del hombro
hom=np.array([a for (a,b),t in zip(g.pares,g.tipo) if t=='hombro']+[b for (a,b),t in zip(g.pares,g.tipo) if t=='hombro']); P=[]
for q in (-X,X): c=hom[np.argsort(abs(s.x[hom,0]-q))[:2]]; p=s.x[c].mean(0); P.append((np.flatnonzero(np.linalg.norm(s.x-p,axis=1)<2.6),p))
L=147.; print('pinzas',[len(q[0]) for q in P],[q[1].round(1) for q in P])
def mete(k):   # el cuerpo se adelgaza hasta desaparecer mientras cuelga
    C=CI.copy(); a=min(1,max(0,k/34)); C[:,[3,7]]*=1-.93*a; return C
A,B=66,71; F=[]; M=tela.rafagas(11,1.,3.6,semilla=21,larga=(38.,140.),rapido=(3,11)); t0=time.time()
def U(k): a=max(0,min(1,k/A))**1.25; return np.array([.16,1.,.10])*(60+1500*a)
pr=95
for k in range(-pr,N):
    tom=[];x0=[];x1=[]
    for (ids,p),(sd,sal) in zip(P,((-1,B),(1,A))):
        if k>=sal: continue
        # la cuerda cede y vibra con el viento
        def en(k): a=min(1,max(0,(k+pr)/30)); f=max(0,min(1,k/A)); jala=np.array([sd*(X-sd*p[0])*a*0,(p[1]*-1)*a+f*7*np.sin(k*.9+sd),(L-p[2])*a+f*(3*np.sin(k*1.3+sd*.7)+4)]); return jala
        q=s.x[ids] if False else None
        base=ref[sd] if k>-pr else s.x[ids].copy()
        if k==-pr: ref={**(ref if 'ref' in globals() else {}),sd:base}
        c=base.mean(0); enc=lambda v: (base-c)*np.array([.8,.45,.8])+c+v
        tom.append(ids); x0.append(enc(en(k)) if k>-pr else base); x1.append(enc(en(k+1)))
    u0,u1=U(k),U(k+1); f=np.linalg.norm(u0)*(.34 if k>0 else .1)+(6 if k<0 else 0)
    kw=dict(tomado=np.concatenate(tom).astype(np.int64),xt0=np.vstack(x0),xt1=np.vstack(x1)) if tom else {}
    C0,C1=(mete(k+pr),mete(k+1+pr)) if k<-45 else (np.zeros((0,9)),np.zeros((0,9)))
    s.t=k/30; s.cuadro(C0,C1,U0=u0 if k>=0 else u0*0,U1=u1 if k>=0 else u1*0,M=M*np.array([1,1,1,f,f,f,1,1]),ns=36,fps=30.,amort=3. if k<-20 else 1.1,comp=3.,vmax=2300.,**kw)
    if k>=0: F.append(s.x.astype(np.float32).copy())
    if k%24==0: print(k,round(time.time()-t0),'s vel',np.linalg.norm(s.v,axis=1).mean().round(1),'centro',s.x.mean(0).round(0),flush=True)
F=np.array(F); reporta(s,g); pickle.dump(dict(g=g,F=F,L=L,X=[q[1][0] for q in P],A=A,B=B),open('sim/tiende.pkl','wb')); print('listo')
