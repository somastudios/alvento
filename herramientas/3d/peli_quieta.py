"""Prenda de pie con brisa: ciclo cerrado de N cuadros. uso: tipo salida N viento pose"""
import sys,pickle,numpy as np,time,tela
from vestir import *
tipo,sal,N,V=sys.argv[1],sys.argv[2],int(sys.argv[3]),float(sys.argv[4]); pose=eval('dict('+sys.argv[5]+')') if len(sys.argv)>5 else {}; o=dict(h=1.2,flex=105.,reclina=9.)
for k in o: o[k]=pose.pop(k,o[k])
g,x,m=nueva(tipo,**o); hood=tipo=='hoodie'; ini={} if hood else dict(abajo=True,piernas=13.,pasoI=0.,pasoD=0.,rodI=0.,rodD=0.)
if hood: ini=dict(torso=0.,lado=0.,inclina=0.)
else: pose['abajo']=True
s,_=viste(g,x,m,pose,105,28,C0k=ini,rep=105); reporta(s,g); C=tela.cuerpo(**pose); M=tela.rafagas(8,.6*V,N/30,semilla=9,larga=(50.,150.),rapido=(1,4)); F=[]; K=min(14,N//3)
for k in range(-60,N+K):
    a=min(1,(k+61)/40); z=lambda q: np.array([.75,.6,.08])*V*a*(1+.5*np.sin(2*np.pi*q/N)); s.t=k/30
    s.cuadro(C,U0=z(k),U1=z(k+1),M=M*np.array([1,1,1,a,a,a,1,1]),ns=28,fps=30.,amort=1.8,comp=3.)
    if k>=0: F.append(s.x.astype(np.float32).copy())
F=np.array(F)
for i in range(K): b=(i+1)/(K+1); b=b*b*(3-2*b); F[i]=F[i]*b+F[N+i]*(1-b)
reporta(s,g); pickle.dump(dict(g=g,F=F[:N]),open(f'sim/{sal}.pkl','wb')); print('listo',sal,F.shape)
