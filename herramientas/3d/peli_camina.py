"""Caminata contra el viento: simula hoodie o pants y deja un ciclo perfecto de 105 cuadros a 30 por segundo."""
import sys,pickle,numpy as np,time,tela
from vestir import *
tipo=sys.argv[1]; V=float(sys.argv[2]); sal=sys.argv[3]; N=105; P=35/30; prueba=len(sys.argv)>4
hood=tipo=='hoodie'; g,x,m=nueva(tipo,h=1.6 if prueba else 1.2,flex=100.); p0={k:v for k,v in tela.camina(0.,P).items()}
quita=() if hood else ('frenteI','frenteD','codo','codoD','brazo','brazoD','torso','lado','inclina','cabeza','cadera')
pose=lambda t: {**{k:v for k,v in tela.camina(t,P).items() if k not in quita},**({} if hood else dict(abajo=True))}
ini={} if hood else dict(abajo=True,piernas=13.,pasoI=0.,pasoD=0.,rodI=0.,rodD=0.,dx=0.,dz=0.)
if hood: ini=dict(torso=0.,lado=0.,dx=0.,dz=0.,inclina=0.)
s,_=viste(g,x,m,pose(0.),95,26,C0k=ini,rep=95); reporta(s,g)
M=tela.rafagas(9,.42*V,N/30,semilla=4,larga=(45.,150.),rapido=(3,9)); t0=time.time(); pre=70; F=[]
for k in range(-pre,N+14):
    a=min(1,(k+pre+1)/40); z=lambda q: np.array([.22,1.,.05])*V*a*(1+.35*np.sin(2*np.pi*q/N))
    s.t=k/30; s.cuadro(tela.cuerpo(**pose(k/30)),tela.cuerpo(**pose((k+1)/30)),U0=z(k),U1=z(k+1),M=M*np.array([1,1,1,a,a,a,1,1]),ns=26,fps=30.,amort=1.4,comp=3.,rho=.0012)
    if k>=0: F.append(s.x.astype(np.float32).copy())
F=np.array(F); 
for i in range(14): b=(i+1)/15; b=b*b*(3-2*b); F[i]=F[i]*b+F[N+i]*(1-b)
print('cuadros',len(F[:N]),round(time.time()-t0,1),'s; salto de cierre',np.linalg.norm(F[N-1]-F[0],axis=1).mean().round(3),'contra paso normal',np.linalg.norm(F[50]-F[51],axis=1).mean().round(3)); reporta(s,g)
pickle.dump(dict(g=g,F=F[:N]),open(sal+'.pkl','wb'))
