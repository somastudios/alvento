"""Caminata contra el viento con la prenda armada como en la ficha: capucha abierta, pretina y puños que juntan la tela.
Deja un ciclo perfecto de 105 cuadros a 30 por segundo. uso: peli_anda.py hoodie|pants viento salida ['pose'] [h]"""
import sys,pickle,numpy as np,time,math,tela,capucha as Q
from vestir import *; from posa_p import bajos
tipo,V,sal=sys.argv[1],float(sys.argv[2]),sys.argv[3]; N=105; Pe=35/30; hood=tipo=='hoodie'
e=dict(h=1.25 if hood else 1.3,flex=9. if hood else 11.,reclina=20. if hood else 9., ancho=1.05,alto=1.,atras=1.,desde=.1, frente=2.6,lado_r=1.6,gira=-6.,z=86.5,A=24.6,B=13.,banda=6.4, junta=11.,cae=.12,tuerce=40., fz=.02,fr=.014,fp=.03, sube=2.6,Ap=8.3,Bp=8.1,fb=.02,brazo=23.,giro=.5)
if len(sys.argv)>4: e.update(eval('dict('+sys.argv[4]+')'))
if len(sys.argv)>5: e['h']=float(sys.argv[5])
g,x,m=nueva(tipo,h=e['h'],flex=e['flex'],reclina=e['reclina']); cicl={k:v for k,v in tela.camina(0.,Pe).items()}
def pose(t):
    r=tela.camina(t,Pe)
    if hood: r.update(cabeza=.8,abierta=1.,brazos=.62,brazo=e['brazo'],brazoD=e['brazo']); return r
    return {**{k:v for k,v in r.items() if k in ('pasoI','pasoD','rodI','rodD','dx','dz','piernas')},'abajo':True}
def yaw(P,o,a): c,s=math.cos(a),math.sin(a); q=P-o; return np.c_[q[:,0]*c-q[:,1]*s,q[:,0]*s+q[:,1]*c,q[:,2]]+o
def anclas(s,t):
    """Dónde van la orilla de la capucha, la pretina y los puños (o el ruedo de cada pierna) en el segundo t."""
    p=pose(t)
    if hood:
        F=g.ix['frente']; cu=np.r_[g.piezas[F].borde['cuelloI'],g.piezas[F].borde['cuelloD']]+g.of[F]; o=s.x[cu[np.argmin(abs(g.uv[cu,0]))]]; to=p['torso']
        a,A,w=Q.aro(g,s.x,e['alto'],e['ancho'],e['atras'],e['desde']); A=yaw(A,o,math.radians(to))
        b,B=Q.ruedo(g,s.x,A=e['A'],B=e['B'],frente=e['frente'],lado=e['lado_r'],gira=e['gira']-e['giro']*to,z=e['z'],banda=e['banda']); B=B+[p['dx'],0,p['dz']]
        c,C=Q.punos(g,p,e['junta'],e['cae'],tuerce=e['tuerce']); C=Q.tronco(C,**{k:p[k] for k in ('torso','lado','inclina','dx','dz')})
        return np.r_[a,b,c],np.vstack([A,B,C]),np.r_[w*e['fz'],np.full(len(b),e['fr']),np.full(len(c),e['fp'])]
    C=tela.cuerpo(**p); ce=[]; gi=[]
    for r in (C[4],C[7]): d=r[4:7]-r[:3]; d=d/np.linalg.norm(d); ce.append(r[:3]+d*4.); gi.append(d)
    ids,P=bajos(g,[np.array([0,.6,0]),np.array([0,.6,0])],0.,e['Ap'],e['Bp'],1.7,12.,6.); W=np.full(len(ids),e['fb']); O=np.zeros_like(P); lado=np.isin(g.pieza[ids],[g.ix['delI'],g.ix['traI']])
    for m_,c,v,s_ in ((lado,ce[0],gi[0],1),(~lado,ce[1],gi[1],-1)):   # el aro del ruedo se inclina con la espinilla
        up=-v; at=np.array([0,1.,0]); at=at-(at@up)*up; at/=np.linalg.norm(at); la=np.cross(at,up); q=P[m_]; O[m_]=c+q[:,:1]*la+q[:,1:2]*at+(q[:,2:]-3.+e['sube'])*up
    return ids,O,W
st={}
def arma(k,s,cose=18,sube=30):
    i,P,w=anclas(s,0.)
    if 'x0' not in st: st['x0']=s.x[i].copy()
    t=min(1,(k-cose+3)/sube); t=t*t*(3-2*t); z=min(1,max(0,(k-cose-8)/46)); z=z*z*(3-2*z); q=np.where(np.array([g.nombres[j].startswith('puno') for j in g.pieza[i]]),z,t)[:,None]; A=st['x0']*(1-q)+P*q; return dict(tomado=i,xt0=A,xt1=A,fza=w*2.5*(.2+.8*q[:,0]))
ini=dict(torso=0.,lado=0.,dx=0.,dz=0.,inclina=0.,abierta=0.,cabeza=.8) if hood else dict(abajo=True,piernas=13.,pasoI=0.,pasoD=0.,rodI=0.,rodD=0.,dx=0.,dz=0.)
t0=time.time(); s,_=viste(g,x,m,pose(0.),104,26,C0k=ini,rep=104,arma=arma); reporta(s,g); print('vestida',round(time.time()-t0),flush=True)
M=tela.rafagas(9,.42*V,N/30,semilla=4,larga=(45.,150.),rapido=(3,9)); pre=70; F=[]; EST=[]; i,a0,w=anclas(s,-pre/30)
for k in range(-pre,N+14):
    a=min(1,(k+pre+1)/40); z=lambda q: np.array([.22,1.,.05])*V*a*(1+.35*np.sin(2*np.pi*q/N)); _,a1,_=anclas(s,(k+1)/30); s.t=k/30
    s.cuadro(tela.cuerpo(**pose(k/30)),tela.cuerpo(**pose((k+1)/30)),U0=z(k),U1=z(k+1),M=M*np.array([1,1,1,a,a,a,1,1]),ns=26,fps=30.,amort=1.4,comp=3.,tomado=i,xt0=a0,xt1=a1,fza=w); a0=a1
    es=np.linalg.norm(s.x[s.E[:,0]]-s.x[s.E[:,1]],axis=1)/s.L; EST.append((round(float(es.max()),1),int((es>1.6).sum())))
    if k>=0: F.append(s.x.astype(np.float32).copy())
F=np.array(F)
for j in range(14): b=(j+1)/15; b=b*b*(3-2*b); F[j]=F[j]*b+F[N+j]*(1-b)
print('cuadros',N,round(time.time()-t0),'s; cierre',np.linalg.norm(F[N-1]-F[0],axis=1).mean().round(3),'contra paso normal',np.linalg.norm(F[50]-F[51],axis=1).mean().round(3)); reporta(s,g); print('estira máx y aristas pasadas, cada 7 cuadros',EST[::7])
pickle.dump(dict(g=g,F=F[:N]),open(sal+'.pkl.n','wb')); import os; os.replace(sal+'.pkl.n',sal+'.pkl')
