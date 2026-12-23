"""La orilla de la capucha se arma como en una foto de producto: con un alambre suave que la abre hacia los lados."""
import numpy as np, math
from patron import curva, reparte, largo
def orillas(g):
    """Vértices de la cara de cada lado, del cruce del cuello hacia arriba."""
    return [g.piezas[g.ix[n]].borde['cara']+g.of[g.ix[n]] for n in ('capuchaI','capuchaD')]
# Del cruce hacia arriba, lado izquierdo, medido desde el punto más bajo del cuello: x afuera, y atrás, z arriba.
ALAMBRE=[(-2.4,-.3,.2),(4.4,.2,4.4),(10.2,2.2,9.6),(11.8,5.6,14.0),(10.0,9.8,18.4),(5.6,12.7,21.0),(0,13.4,21.5)]
def curva3(P,n=60):
    P=np.array(P,float); a=curva(P[:,:2],n); b=curva(np.c_[P[:,2],P[:,2]],n); return np.c_[a,b[:,:1]]
def aro(g,x,alto=1.,ancho=1.,atras=1.,desde=.10):
    """Dónde debe quedar cada vértice de la orilla. Regresa (ids, posiciones, fuerza relativa)."""
    F=g.ix['frente']; cu=np.r_[g.piezas[F].borde['cuelloI'],g.piezas[F].borde['cuelloD']]+g.of[F]; b=cu[np.argmin(abs(g.uv[cu,0]))]; o=x[b]; C=curva3(ALAMBRE)*[ancho,atras,alto]; ids=[];P=[];w=[]
    for ls,s in zip(orillas(g),(1,-1)):
        q=g.uv[ls]; l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]; t=l/l[-1]; m=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]; m/=m[-1]; p=np.stack([np.interp(t,m,C[:,k]) for k in range(3)],1)*[s,1,1]+o
        k=t>desde; ids.append(ls[k]); P.append(p[k]); w.append(np.clip((t[k]-desde)/.12,.15,1)*(1+1.5*np.clip((t[k]-.6)/.4,0,1)))
    return np.concatenate(ids),np.vstack(P),np.concatenate(w)
def tronco(p,torso=0.,lado=0.,inclina=0.,dx=0.,dz=0.,**_):
    """Lleva puntos con el tronco: la misma deformación que usa tela.cuerpo."""
    R=math.radians; q=np.array(p,float); z=q[...,2]-88; k=np.clip(z/45,0,1); a=R(torso)*k; x,y=q[...,0].copy(),q[...,1].copy(); q[...,0]=x*np.cos(a)-y*np.sin(a); q[...,1]=x*np.sin(a)+y*np.cos(a); z=np.maximum(z,0)
    q[...,0]+=np.sin(R(lado))*z+dx; q[...,1]-=np.sin(R(inclina))*z; q[...,2]-=(1-np.cos(R(inclina)))*z; q[...,2]+=dz; return q
def ruedo(g,x,A=23.6,B=10.6,frente=3.,lado=2.,gira=5.,z=78.5,y=.5,fase=0.,banda=0.):
    """La pretina, inclinada: el frente sube, un lado baja y todo gira un poco respecto a los hombros. banda: también sujeta su orilla de arriba, a esos cm, para que la tela del cuerpo se junte encima."""
    ids=[];P=[]; a=math.radians(gira); N=np.array([lado/A,frente/B,1.]); N/=np.linalg.norm(N)
    for n,s in (('pretinaF',-1),('pretinaE',1)):
        k=g.ix[n]
        for nb,sube,ab in (('libre',0.,0.),)+((('union',banda,.5),) if banda else ()):
            b=g.piezas[k].borde[nb]; u=g.uv[b+g.of[k],0]/27.6; f=(1-u)*np.pi/2*s if s>0 else -(1-u)*np.pi/2
            p=np.stack([(A+ab)*np.sign(np.cos(f))*abs(np.cos(f))**.86,y+(B+ab)*np.sign(np.sin(f))*abs(np.sin(f))**.86,z-frente*np.sin(f)-lado*np.cos(f)+.9*np.cos(2*f+fase)],1)+N*sube; p[:,:2]=p[:,:2]@np.array([[math.cos(a),math.sin(a)],[-math.sin(a),math.cos(a)]]); ids.append(b+g.of[k]); P.append(p)
    return np.concatenate(ids),np.vstack(P)
def punos(g,pose,junta=8.5,cae=.3,rx=4.1,ry=3.1,tuerce=0.):
    """Las dos orillas de cada puño, recorridas hacia el codo: la manga sobra y se junta arriba, como en la foto."""
    R=math.radians; ids=[];P=[]; un=lambda v: v/np.linalg.norm(v)
    for l,s in (('I',1),('D',-1)):
        b_=pose.get('brazo',26.) if l=='I' else pose.get('brazoD',pose.get('brazo',26.)); f=pose.get('frente'+l,4.); cd=pose.get('codo',12.) if l=='I' else pose.get('codoD',pose.get('codo',12.))
        S=np.array([18.,0,136.5]); d=un(np.array([math.sin(R(b_))*math.cos(R(f)),-math.sin(R(f)),-math.cos(R(b_))*math.cos(R(f))])); bb=max(b_-cd*.5,0); ff=f+cd; e=un(np.array([math.sin(R(bb))*math.cos(R(ff)),-math.sin(R(ff)),-math.cos(R(bb))*math.cos(R(ff))]))
        c=S+d*30+e*(46.7-junta); v=un(e*(1-cae)+np.array([.12,0,-1.])*cae); at=un(np.array([0,1.,0])-v[1]*v); up=np.cross(v,at); k=g.ix['puno'+l]; p=g.piezas[k]
        for nb,atras in (('libre',0.),('union',6.4)):
            i=p.borde[nb]; t=p.uv[i,0]/11.4*np.pi*.985+math.radians(tuerce)*(1 if l=='I' else .8); q=c-v*atras+(np.cos(t)*rx)[:,None]*up+(np.sin(t)*ry)[:,None]*at; ids.append(i+g.of[k]); P.append(q*[s,1,1])
    return np.concatenate(ids),np.vstack(P)
