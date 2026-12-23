"""Patrones de costura en cm y su malla. Cada pieza es plana; las costuras son pares de vértices."""
import numpy as np, shapely
from shapely.geometry import Polygon, LineString
from scipy.spatial import Delaunay, cKDTree

def curva(p, n=40):
    """Catmull-Rom por los puntos dados; dos puntos son una recta."""
    p=np.array(p,float)
    if len(p)==2: return p
    q=np.vstack([2*p[0]-p[1],p,2*p[-1]-p[-2]]); s=[]
    for i in range(1,len(q)-2):
        a,b,c,d=q[i-1:i+3]
        t=np.linspace(0,1,n,endpoint=False)[:,None]
        s.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
    return np.vstack(s+[p[-1:]])
def largo(c): return np.linalg.norm(np.diff(c,axis=0),axis=1).sum()
def reparte(c, n):
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(c,axis=0),axis=1))]; t=np.linspace(0,s[-1],n+1)
    return np.c_[np.interp(t,s,c[:,0]),np.interp(t,s,c[:,1])]
esp=lambda c: np.array(c,float)*[-1,1]

class Pieza:
    def __init__(s, nombre, bordes, h, lineas=()):
        """bordes: [(nombre, curva, segmentos)] en orden; lineas: curvas interiores que la malla debe respetar."""
        s.nombre=nombre; s.borde={}; pts=[]; k=0
        for n,c,m in bordes:
            q=reparte(np.array(c,float),m); s.borde[n]=np.arange(k,k+m+1); pts.append(q[:-1]); k+=m
        for n in s.borde: s.borde[n]=s.borde[n]%k
        cont=np.vstack(pts); s.contorno=np.arange(k); poli=Polygon(cont); fijos=[cont]; s.linea={}
        for n,c in lineas:
            q=reparte(np.array(c,float),max(1,int(round(largo(np.array(c,float))/h)))); ids=[]
            for p in q:
                todo=np.vstack(fijos); d=np.linalg.norm(todo-p,axis=1); j=d.argmin()
                if d[j]<h*.42: ids.append(j)
                else: ids.append(len(todo)); fijos.append(p[None])
            s.linea[n]=np.array(ids)
        F=np.vstack(fijos)
        x0,y0,x1,y1=poli.bounds; gx,gy=[],[]
        for j,y in enumerate(np.arange(y0,y1,h*.866)):
            x=np.arange(x0+(h/2 if j%2 else 0),x1,h); gx.append(x); gy.append(np.full_like(x,y))
        G=np.c_[np.concatenate(gx),np.concatenate(gy)]; G=G[shapely.contains_xy(poli,G[:,0],G[:,1])]
        kd=cKDTree(F); G=G[kd.query(G)[0]>h*.62]
        for _ in range(12):   # relaja el interior para que los triángulos salgan parejos
            P=np.vstack([F,G]); T=Delaunay(P).simplices; c=P[T].mean(1); T=T[shapely.contains_xy(poli,c[:,0],c[:,1])]
            E=np.vstack([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); E=np.unique(np.sort(E,1),axis=0)
            S=np.zeros_like(P); m=np.zeros(len(P)); np.add.at(S,E[:,0],P[E[:,1]]); np.add.at(S,E[:,1],P[E[:,0]]); np.add.at(m,E[:,0],1); np.add.at(m,E[:,1],1)
            N=(S/np.maximum(m,1)[:,None])[len(F):]; N=G+.6*(N-G); ok=(kd.query(N)[0]>h*.55)&shapely.contains_xy(poli,N[:,0],N[:,1]); G=np.where(ok[:,None],N,G)
        P=np.vstack([F,G]); T=Delaunay(P).simplices; c=P[T].mean(1); T=T[shapely.contains_xy(poli,c[:,0],c[:,1])]
        a=np.cross(np.c_[P[T[:,1]]-P[T[:,0]],np.zeros(len(T))],np.c_[P[T[:,2]]-P[T[:,0]],np.zeros(len(T))])[:,2]
        T[a<0]=T[a<0][:,::-1]; T=T[np.abs(a)>h*h*.02]
        s.uv=P; s.tri=T

def hoodie(h=1.2, W=32.5, L=63.3):
    n=lambda c: max(2,int(round(largo(np.array(c,float))/h)))
    # cuerpo
    bajo=curva([(-32,0),(32,0)]); lado=curva([(32,0),(32.4,10),(W,30)]); sisa=curva([(W,30),(30.4,34.4),(29.6,42),(29.9,50),(31,57)])
    hom=curva([(31,57),(10.5,L)]); cF=curva([(10.5,L),(9.6,59),(6.2,55),(0,53.6)]); cE=curva([(10.5,L),(6.2,61.6),(0,61)])
    nb,nl,ns,nh,ncf,nce=n(bajo),n(lado),n(sisa),n(hom),n(cF),n(cE); nb+=nb%2
    # bolsa canguro, en coordenadas del frente
    bols=[(-14,25),(14,25),(21.5,6.5),(20.5,0),(-20.5,0),(-21.5,6.5)]
    med=nb//2
    def cuerpo(nom,cu,ncu,lin=()):
        return Pieza(nom,[('bajo',bajo,nb),('ladoI',lado,nl),('sisaI',sisa,ns),('hombroI',hom,nh),('cuelloI',cu,ncu),('cuelloD',esp(cu)[::-1],ncu),('hombroD',esp(hom)[::-1],nh),('sisaD',esp(sisa)[::-1],ns),('ladoD',esp(lado)[::-1],nl)],h,lin)
    F=cuerpo('frente',cF,ncf,[('bArriba',[bols[0],bols[1]]),('bI1',[bols[1],bols[2]]),('bI2',[bols[2],bols[3]]),('bD1',[bols[0],bols[5]]),('bD2',[bols[5],bols[4]])])
    B=cuerpo('espalda',cE,nce)
    # manga: la copa mide lo mismo que la sisa
    ls=largo(sisa); w=28.; 
    for _ in range(30):
        copa=curva([(w,50.5),(w*.72,52.6),(w*.36,55.2),(0,56.2)]); w*=ls*1.01/largo(copa)
    cos=curva([(15.6,0),(22.4,20),(w,50.5)]); nc=n(cos); npu=n([(-17,0),(17,0)])
    def manga(nom): return Pieza(nom,[('puno',[(-15.6,0),(15.6,0)],npu),('atras',cos,nc),('copaE',copa,ns),('copaF',esp(copa)[::-1],ns),('frente',esp(cos)[::-1],nc)],h)
    MI,MD=manga('mangaI'),manga('mangaD')
    hp=7.; np_=max(3,int(round(hp/h)))
    def puno(nom,m,a): return Pieza(nom,[('libre',[(-m,0),(m,0)],a),('b',[(m,0),(m,hp)],np_),('union',[(m,hp),(-m,hp)],a),('a',[(-m,hp),(-m,0)],np_)],h)
    PI,PD=puno('punoI',11.4,npu),puno('punoD',11.4,npu); RF,RE=puno('pretinaF',27.6,nb),puno('pretinaE',27.6,nb)
    # capucha: dos piezas espejo; la orilla del cuello recorre nuca, hombro, frente y un traslape
    lE,lF=largo(cE),largo(cF); tr=2.6; ntr=max(1,int(round(tr/h)))
    base=curva([(0,0),(lE*.55,-1.3),(lE,-1.7),(lE+lF*.5,-2.2),(lE+lF,-4.2),(lE+lF+tr,-5.4)],60); esc=(lE+lF+tr)/largo(base)
    base=base*[esc,1]; s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(base,axis=0),axis=1))]
    i1=np.abs(s-lE).argmin(); i2=np.abs(s-lE-lF).argmin(); x1,y1=base[-1]
    cara=curva([(x1,y1),(x1+2.,8),(x1+1.6,21),(x1-.4,33.8)]); cola=curva([(x1-.4,33.8),(x1-6.6,34.3),(17.5,35.9),(7,35.6),(-2.4,29.6),(-5.2,18),(-3.,6),(0,0)])
    ncar,ncol=n(cara),n(cola)
    def capa(nom): return Pieza(nom,[('nuca',base[:i1+1],nce),('frente',base[i1:i2+1],ncf),('traslape',base[i2:],ntr),('cara',cara,ncar),('cola',cola,ncol)],h)
    CI,CD=capa('capuchaI'),capa('capuchaD')
    # la bolsa copia la malla del frente para quedar cosida vértice con vértice
    poli=Polygon(bols).buffer(.02); den=shapely.intersects_xy(poli,F.uv[:,0],F.uv[:,1]); T=F.tri[den[F.tri].all(1)]; c=F.uv[T].mean(1); T=T[shapely.contains_xy(Polygon(bols),c[:,0],c[:,1])]
    usa=np.unique(T); mapa=-np.ones(len(F.uv),int); mapa[usa]=np.arange(len(usa))
    K=Pieza.__new__(Pieza); K.nombre='bolsa'; K.uv=F.uv[usa]; K.tri=mapa[T]; K.borde={}; K.linea={}; K.base=usa; K.bordeado=np.array(bols,float); K.esquinas=bols
    piezas=[F,B,MI,MD,PI,PD,RF,RE,CI,CD,K]
    cost=[('hombro','frente','hombroI','espalda','hombroI',1),('hombro','frente','hombroD','espalda','hombroD',1),('lado','frente','ladoI','espalda','ladoI',1),('lado','frente','ladoD','espalda','ladoD',1),
      ('sisa','frente','sisaI','mangaI','copaF',-1),('sisa','espalda','sisaI','mangaI','copaE',1),('sisa','frente','sisaD','mangaD','copaF',1),('sisa','espalda','sisaD','mangaD','copaE',-1),
      ('bajoManga','mangaI','atras','mangaI','frente',-1),('bajoManga','mangaD','atras','mangaD','frente',-1),
      ('puno','mangaI','puno','punoI','union',-1),('puno','mangaD','puno','punoD','union',-1),('cierre','punoI','a','punoI','b',-1),('cierre','punoD','a','punoD','b',-1),
      ('pretina','frente','bajo','pretinaF','union',-1),('pretina','espalda','bajo','pretinaE','union',-1),('cierre','pretinaF','b','pretinaE','b',1),('cierre','pretinaF','a','pretinaE','a',1),
      ('cuello','espalda','cuelloI','capuchaI','nuca',-1),('cuello','frente','cuelloI','capuchaI','frente',1),('cuello','espalda','cuelloD','capuchaD','nuca',1),('cuello','frente','cuelloD','capuchaD','frente',-1),
      ('cola','capuchaI','cola','capuchaD','cola',1)]
    ex=[]   # traslape: la punta de cada lado se cose del otro lado del frente
    cuI,cuD=F.borde['cuelloI'],F.borde['cuelloD']
    for k in range(1,ntr+1): ex.append(('traslape','capuchaI',CI.borde['traslape'][k],'frente',cuD[k])); ex.append(('traslape','capuchaD',CD.borde['traslape'][k],'frente',cuI[-1-k]))
    fijas=np.unique(np.r_[F.linea['bArriba'],F.linea['bI2'],F.linea['bD2'],np.flatnonzero(F.uv[:,1]<1e-6)]); 
    for j in fijas:
        if mapa[j]>=0: ex.append(('bolsa','bolsa',mapa[j],'frente',j))
    return arma(piezas,cost,ex,h)

def pants(h=1.3):
    """Dos piernas; cada una es delantero más trasero. Pierna ancha y recta, con pretina elástica."""
    n=lambda c: max(2,int(round(largo(np.array(c,float))/h)))
    def pieza(tiro,cad,alto,bajo):
        # x: 0 en la costura lateral, crece hacia la entrepierna. y: 0 en el bajo
        lat=curva([(0,0),(-.6,38),(-1.4,64),(-.4,80),(2.5,94)]); ent=curva([(cad+tiro,69),(cad+1.4,54),(bajo+1.2,28),(bajo,0)])
        tir=curva([(cad+.3,alto),(cad+.1,84),(cad+tiro*.3,74),(cad+tiro,69)]); cin=curva([(2.5,94),(cad+.3,alto)]); return lat,cin,tir,ent,[(bajo,0),(0,0)]
    d1,d2=pieza(5.5,24.5,93.4,24.5),pieza(9.5,25.5,97.,26.5); nom=('lateral','cintura','tiro','entrepierna','bajo'); m=[(n(a)+n(b)+1)//2 for a,b in zip(d1,d2)]
    def P2(nm,d,s):
        b=[(q,np.array(c,float)*[s,1],k) for q,c,k in zip(nom,d,m)]
        if s>0: b=[(q,c[::-1],k) for q,c,k in b[::-1]]
        return Pieza(nm,b,h)
    DI,DD,TI,TD=P2('delI',d1,-1),P2('delD',d1,1),P2('traI',d2,-1),P2('traD',d2,1); hp=4.6; np_=max(3,int(round(hp/h))); c=m[1]; A=17.6
    def cinta(q): return Pieza(q,[('unionD',[(-A,0),(0,0)],c),('unionI',[(0,0),(A,0)],c),('b',[(A,0),(A,hp)],np_),('libre',[(A,hp),(-A,hp)],2*c),('a',[(-A,hp),(-A,0)],np_)],h)
    CF,CE=cinta('cinturaF'),cinta('cinturaE'); cost=[]
    for l in 'ID': cost+=[('lateral','del'+l,'lateral','tra'+l,'lateral',1),('entrepierna','del'+l,'entrepierna','tra'+l,'entrepierna',1),('cintura','cinturaF','union'+l,'del'+l,'cintura',-1),('cintura','cinturaE','union'+l,'tra'+l,'cintura',-1)]
    cost+=[('tiro','delI','tiro','delD','tiro',-1),('tiro','traI','tiro','traD','tiro',-1),('cierre','cinturaF','a','cinturaE','a',1),('cierre','cinturaF','b','cinturaE','b',1)]
    return arma([DI,DD,TI,TD,CF,CE],cost,[],h)

class Prenda: pass
def arma(piezas,cost,ex,h):
    g=Prenda(); g.h=h; g.nombres=[p.nombre for p in piezas]; of=np.cumsum([0]+[len(p.uv) for p in piezas]); ix={p.nombre:i for i,p in enumerate(piezas)}
    g.uv=np.vstack([p.uv for p in piezas]); g.tri=np.vstack([p.tri+of[i] for i,p in enumerate(piezas)]); g.pieza=np.concatenate([np.full(len(p.uv),i) for i,p in enumerate(piezas)]); g.triPieza=np.concatenate([np.full(len(p.tri),i) for i,p in enumerate(piezas)])
    g.piezas=piezas; g.of=of; g.ix=ix; pares,tipo,segs=[],[],[]
    for t,a,ba,b,bb,s in cost:
        A=piezas[ix[a]].borde[ba]+of[ix[a]]; Bv=piezas[ix[b]].borde[bb]+of[ix[b]]; Bv=Bv[::s]; assert len(A)==len(Bv),(t,a,ba,b,bb,len(A),len(Bv))
        pares+=list(zip(A,Bv)); tipo+=[t]*len(A); segs+=[(A[k],A[k+1],Bv[k],Bv[k+1],t) for k in range(len(A)-1)]
    for t,a,i,b,j in ex: pares.append((i+of[ix[a]],j+of[ix[b]])); tipo.append(t)
    g.pares=np.array(pares,int).reshape(-1,2); g.tipo=np.array(tipo); g.segs=segs
    # grupo soldado de cada vértice
    r=np.arange(len(g.uv))
    def raiz(i):
        while r[i]!=i: r[i]=r[r[i]]; i=r[i]
        return i
    for a,b in pares: r[raiz(a)]=raiz(b)
    R=np.array([raiz(i) for i in range(len(r))]); _,g.grupo=np.unique(R,return_inverse=True)
    return g
if __name__=='__main__':
    import cv2, sys
    g=hoodie(1.2); print('vértices',len(g.uv),'triángulos',len(g.tri),'soldados',g.grupo.max()+1)
    im=np.full((1100,1500,3),255,np.uint8); x=10; y=10; alto=0
    for p in g.piezas:
        m=p.uv.min(0); q=(p.uv-m)*6; w,hh=q.max(0)
        if x+w>1490: x=10; y+=alto+14; alto=0
        q=q*[1,-1]+[x,y+hh]; 
        for t in p.tri: cv2.polylines(im,[np.round(q[t]*8).astype(int)],True,(150,150,150),1,cv2.LINE_AA,3)
        cv2.putText(im,p.nombre,(int(x),int(y+hh/2)),0,.6,(0,0,200),2); x+=int(w)+14; alto=max(alto,int(hh))
    cv2.imwrite('muestra/patron.png',im)
    q=g.uv[g.tri]; e=np.linalg.norm(q-np.roll(q,1,1),axis=2); print('lados cm',e.min().round(2),np.median(e).round(2),e.max().round(2))
