"""Bandera de felpa clara para ponerle un nombre: ciclo cerrado de 90 cuadros."""
import pickle,numpy as np,tela,time
from patron import Pieza,arma
h=1.9; A,B=150.,74.; n=lambda L:int(round(L/h)); p=Pieza('manta',[('a',[(0,0),(A,0)],n(A)),('b',[(A,0),(A,B)],n(B)),('c',[(A,B),(0,B)],n(A)),('d',[(0,B),(0,0)],n(B))],h); g=arma([p],[],[],h); N,K=96,26
s=tela.Tela(g,densidad=np.array([.034]),flexion=np.array([190.]),estira=np.array([1.2e-6])); s.vecinos(h*.86); x=np.c_[g.uv[:,0]*.985,np.sin(g.uv[:,0]/26)*5*np.minimum(1,g.uv[:,0]/40),g.uv[:,1]]; s.pon(x)
asta=np.flatnonzero(g.uv[:,0]<1e-6); X=x[asta]; M=tela.rafagas(9,1.,N/30,semilla=14,larga=(70.,190.),rapido=(2,6)); F=[]; t0=time.time()
for k in range(-110,N+K):
    a=min(1,(k+111)/40); V=np.array([1.,.10,.16])*900*a; f=125*a; s.t=k/30
    s.cuadro(np.zeros((0,9)),U0=V,U1=V,M=M*np.array([1,1,1,f,f,f,1,1]),ns=34,fps=30.,amort=1.0,comp=2.5,vmax=2200.,tomado=asta.astype(np.int64),xt0=X,xt1=X)
    if k>=0: F.append(s.x.astype(np.float32).copy())
F=np.array(F)
for i in range(K): b=(i+1)/(K+1); b=b*b*(3-2*b); F[i]=F[i]*b+F[N+i]*(1-b)
d=np.linalg.norm(np.diff(F[:N],axis=0),axis=2).mean(1); print('paso',d.mean().round(2),d.max().round(2),'cierre',np.linalg.norm(F[N-1]-F[0],axis=1).mean().round(2),'extensión',np.ptp(F[:N],axis=(0,1)).round(0),round(time.time()-t0),'s'); pickle.dump(dict(g=g,F=F[:N],A=A,B=B),open('sim/bandera.pkl','wb'))
