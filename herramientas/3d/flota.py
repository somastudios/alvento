"""Prenda flotando con brisa, para la página: ciclo de viento y la respuesta al girarla. uso: flota.py salida N 'pose'"""
import sys,pickle,numpy as np,time,tela
from posa import *
sal,N=sys.argv[1],int(sys.argv[2]); pose=eval('dict('+sys.argv[3]+')'); t0=time.time(); g,s,C,arm,e,U=posa(pose); reporta(s,g); print('vestida',round(time.time()-t0),flush=True)
base=arm(999,s); nc=sum(len(g.piezas[g.ix[n]].borde['cara']) for n in ('capuchaI','capuchaD')); fijo=base['fza']; ncap=int((fijo>0).sum())
# al soltarla con el viento, la capucha queda floja y los puños y la pretina se sostienen más: así la tela sigue amontonada
Z=g.pieza[base['tomado']]; ES=np.array([1. if g.nombres[k].startswith('capucha') else 5. if g.nombres[k].startswith('puno') else 3.5 for k in Z])
suelta=lambda q: dict(base,fza=np.minimum(fijo,fijo*q*np.where(q<.9,ES,1.))); x0=None
for k in range(50): s.cuadro(C,ns=26,fps=30.,amort=3.,comp=3.,pres=e['pres'],U0=U,**suelta(1-.93*min(1,k/20)))
rep=s.x.copy(); vel=np.linalg.norm(s.v,axis=1).mean(); print('reposo vel',vel.round(2),flush=True)
def corre(n,W0,W1,M,amort=1.6,q=.07):
    F=[]
    for k in range(n): s.cuadro(C,ns=26,fps=30.,amort=amort,comp=3.,pres=e['pres'],U0=W0(k),U1=W0(k+1),M=M,**suelta(q)); F.append(s.x.astype(np.float32).copy())
    return np.array(F)
M=tela.rafagas(9,105.,N/30,semilla=5,larga=(45.,150.),rapido=(1,4)); s.t=-50/30; b=lambda k: min(1,(k+51)/35)
A=corre(50,lambda k:np.r_[U+np.array([35.,70.,18.])*min(1,k/35),0.],None,M*np.array([1,1,1,.6,.6,.6,1,1])); K=16; s.t=0.
F=corre(N+K,lambda k:np.r_[U+np.array([35.,70.,18.])*(1+.5*np.sin(2*np.pi*k/N)),0.],None,M)
for i in range(K): c=(i+1)/(K+1); c=c*c*(3-2*c); F[i]=F[i]*c+F[N+i]*(1-c)
F=F[:N]; print('viento',round(time.time()-t0),flush=True); G={}
for w in (5.,-5.):
    s.pon(rep.copy()); s.t=0.; Z=np.zeros((0,8)); R=corre(34,lambda k:np.r_[U,w*min(1,k/8)],None,Z,2.2); G[w]=R[-10:].mean(0)
pickle.dump(dict(g=g,F=F,rep=rep.astype(np.float32),gira=G,pose=pose),open(f'sim/{sal}.pkl.n','wb')); import os; os.replace(f'sim/{sal}.pkl.n',f'sim/{sal}.pkl'); hoja(rep,g,sal); print('listo',sal,F.shape,'t',round(time.time()-t0),'mueve cm',np.abs(F-rep).max().round(1),'giro cm',np.abs(G[5.]-rep).max().round(1))
