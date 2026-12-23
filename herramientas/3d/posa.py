"""Hoodie flotando como en la foto de producto: capucha y pretina armadas, aire adentro y viento suave. uso: posa.py salida 'pose' [h]"""
import sys,pickle,numpy as np,time,tela,cv2
from vestir import *; import capucha as Q, mira
EXTRA=dict(fz=.06,fr=.03,fp=.05,junta=8.5,cae=.3,pres=40.,V=0.,sube=.3,de_lado=.2,tuerce=0.)
def arregla(pose):
    pose=dict(pose); o=dict(h=1.5,flex=105.,reclina=20.); k_=dict(alto=1.,ancho=1.,atras=1.,desde=.1); r_=dict(frente=3.,lado_r=2.,gira=5.,z=78.5,A=23.6,B=10.6,banda=0.,fase=0.); e=dict(EXTRA)
    for d in (o,k_,r_,e):
        for k in d: d[k]=pose.pop(k,d[k])
    r_['lado']=r_.pop('lado_r'); return pose,o,k_,r_,e
def armador(g,k_,r_,e,pose,cose=18,sube=26):
    st={}
    def f(k,s):
        if 'x0' not in st:
            a,P,w=Q.aro(g,s.x,**k_); b,R=Q.ruedo(g,s.x,**r_); c,J=Q.punos(g,pose,e['junta'],e['cae'],tuerce=e['tuerce']); st['b']=(a,w,b,R,c,J); st['x0']=s.x[np.r_[a,b,c]].copy()
        a,w,b,R,c,J=st['b']; _,P,_=Q.aro(g,s.x,**k_); t=min(1,(k-cose+3)/sube); t=t*t*(3-2*t); z=min(1,max(0,(k-cose-8)/46)); z=z*z*(3-2*z); v=np.r_[np.full(len(a)+len(b),t),np.full(len(c),z)][:,None]; A=st['x0']*(1-v)+np.vstack([P,R,J])*v; q=np.r_[a,b,c]
        return dict(tomado=q,xt0=A,xt1=A,fza=np.r_[w*e['fz'],np.full(len(b),e['fr']),np.full(len(c),e['fp']*(z>0))])
    return f
def posa(pose,cuadros=110,ns=26):
    pose,o,k_,r_,e=arregla(pose); g,x,m=nueva('hoodie',**o); arm=armador(g,k_,r_,e,pose); U=np.array([e['de_lado'],1.,e['sube']])*e['V']
    s,_=viste(g,x,m,pose,cuadros,ns,C0k=dict(torso=0.,lado=0.,inclina=0.,abierta=0.,cabeza=.8),rep=cuadros,arma=arm,pres=e['pres'],aire=U); return g,s,tela.cuerpo(**pose),arm,e,U
def hoja(x,g,sal,vistas=((-26,-6),(0,2),(60,-4),(165,4))):
    im=np.hstack([mira.foto(x,g.tri,az=a_,el=q,esc=4.6,H=600,W=490,centro=(0,0,120)) for a_,q in vistas]); cv2.imwrite(f'muestra/{sal}.png',im)
if __name__=='__main__':
    t=time.time(); sal=sys.argv[1]; pose=eval('dict('+sys.argv[2]+')'); g,s,C,arm,e,U=posa(pose); reporta(s,g); print('t',round(time.time()-t)); pickle.dump(dict(g=g,x=s.x,pose=pose),open(f'prueba/{sal}.pkl','wb')); hoja(s.x,g,sal)
