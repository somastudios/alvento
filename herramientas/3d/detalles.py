"""Costuras, resortes y estampados de cada prenda, dibujados en coordenadas del patrón."""
import numpy as np, cv2, math
from shapely.geometry import Polygon, LineString
from shapely import affinity
from malla import paralela, puntadas, relieve, largo, reparte
import logo
PX=22; LADO=186; ARRUGA=.28
def acomoda(g):
    """Lugar de cada pieza en la textura, en cm."""
    x=y=1.; alto=0; r={}
    for k in sorted(range(len(g.piezas)),key=lambda k:-np.ptp(g.piezas[k].uv[:,1])):
        p=g.piezas[k]; m=p.uv.min(0); w,h=np.ptp(p.uv,axis=0)
        if x+w+2>LADO: x=1.; y+=alto+2; alto=0
        r[k]=np.array([x,y])-m; x+=w+2; alto=max(alto,h)
    assert y+alto<LADO,(y+alto); return r
def bordes(p): return {n:p.uv[i] for n,i in p.borde.items()}
COS={'hombroI','hombroD','ladoI','ladoD','sisaI','sisaD','copaE','copaF','atras','cola','cuelloI','cuelloD','nuca','frente','lateral','entrepierna','tiro'}
def textura(g,lugar):
    """Alturas (cm): surco de costura, fruncido y resorte. Segundo canal: máscara de resorte. Tercero: qué tan cerca hay costura."""
    n=LADO*PX; H=np.zeros((n,n),np.float32); R=np.zeros((n,n),np.uint8); C=np.zeros((n,n),np.float32); rng=np.random.default_rng(3)
    ru=lambda e: cv2.resize(rng.normal(size=(int(LADO/e)+2,)*2).astype(np.float32),(n,n),interpolation=cv2.INTER_CUBIC)
    f1,f2=ru(.9),ru(2.2)
    # arrugas de uso: dobleces suaves, largos y en desorden
    def pliegues(e,est,sem):
        r=np.random.default_rng(sem); a=r.normal(size=(int(LADO/e)+3,int(LADO/(e*est))+3)).astype(np.float32); a=cv2.resize(a,(n,n),interpolation=cv2.INTER_CUBIC); d1,d2=ru(9.)*22,ru(7.)*22; X,Y=np.meshgrid(np.arange(n,dtype=np.float32),np.arange(n,dtype=np.float32)); return cv2.remap(a,X+d1*1.6,Y+d2*1.6,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
    ar=(1-2*np.abs(np.tanh(pliegues(3.2,2.6,5)*.9)))*.075+pliegues(6.5,1.7,6)*.15+pliegues(1.7,2.2,7)*.02
    ar=ar*ARRUGA
    for k,p in enumerate(g.piezas):
        q=np.round((p.uv[p.contorno] if hasattr(p,'contorno') else np.array(Polygon(p.uv).convex_hull.exterior.coords))+lugar[k]).astype(int) if False else None
        cont=(p.uv[p.contorno] if hasattr(p,'contorno') else p.bordeado)+lugar[k]; x0,y0=np.maximum(np.floor((cont.min(0)-1)*PX).astype(int),0); x1,y1=np.minimum(np.ceil((cont.max(0)+1)*PX).astype(int),n); s=np.s_[y0:y1,x0:x1]
        m=np.zeros((y1-y0,x1-x0),np.uint8); cv2.fillPoly(m,[np.round((cont*PX-[x0,y0])*16).astype(int)],1,shift=4)
        l=np.full(m.shape,255,np.uint8); hay=False
        for nb,c in bordes(p).items():
            if nb in COS or (nb in('bajo','puno') and not p.nombre.startswith(('del','tra'))) or (nb=='union'): cv2.polylines(l,[np.round(((c+lugar[k])*PX-[x0,y0])*16).astype(int)],False,0,1,shift=4); hay=True
        d=cv2.distanceTransform(l,cv2.DIST_L2,5)/PX if hay else np.full(m.shape,9.,np.float32)
        rib=p.nombre.startswith(('puno','pretina')); cin=p.nombre.startswith('cintura')
        h=-.13*np.exp(-(d/.09)**2)+(.045*np.clip((1.05-d)/.12,0,1)*np.clip(d/.12,0,1) if not rib else 0)+.055*f1[s]*np.exp(-d/.9)+.03*f2[s]*np.exp(-d/2.)
        if rib or cin:
            X=(np.arange(x0,x1)/PX-lugar[k][0])[None]; per=.38 if rib else 1.; w=np.cos(2*np.pi*X/per)
            h=h+(.030*np.sign(w)*np.abs(w)**.7 if rib else .05*f1[s]); R[s][m>0]=1 if rib else 2
        if not rib: h=h+ar[s]*(.55 if p.nombre.startswith('capucha') else 1.)
        H[s]=np.where(m>0,h,H[s]); C[s]=np.where(m>0,np.exp(-d/.5),C[s])
    return H,R,C
HILERAS=(.32,1.72,3.12)
def textura_pants(g,lugar):
    """La del pants: además de las costuras, una pretina de resorte con tres canales fruncidos y la tela recogida donde se une."""
    H,R,C=textura(g,lugar); rng=np.random.default_rng(9)
    for k,p in enumerate(g.piezas):
        c=p.uv[p.contorno]; o=lugar[k]; x0,y0=np.maximum(np.floor((c.min(0)+o-1)*PX).astype(int),0); x1,y1=np.ceil((c.max(0)+o+1)*PX).astype(int); s=np.s_[y0:y1,x0:x1]; ny,nx=y1-y0,x1-x0
        fr=lambda ex,ey: cv2.resize(rng.normal(size=(int(ny/PX/ey)+2,int(nx/PX/ex)+2)).astype(np.float32),(nx,ny),interpolation=cv2.INTER_CUBIC); m=np.zeros((ny,nx),np.uint8); cv2.fillPoly(m,[np.round(((c+o)*PX-[x0,y0])*16).astype(int)],1,shift=4)
        if p.nombre.startswith('cintura'):
            Y=(np.arange(y0,y1)/PX-o[1])[:,None]; d=np.abs(Y-np.array(HILERAS)[None]).min(1)[:,None]; q=np.clip(d/.5,0,1); q=q*q*(3-2*q); h=.085*np.tanh(1.2*fr(.36,1.5))*(.3+.7*q)+.09*q-.045
        else:
            l=np.full(m.shape,255,np.uint8); cv2.polylines(l,[np.round(((bordes(p)['cintura']+o)*PX-[x0,y0])*16).astype(int)],False,0,1,shift=4); d=cv2.distanceTransform(l,cv2.DIST_L2,5)/PX; h=H[s]+.10*np.tanh(1.1*fr(.62,5.))*np.exp(-d/2.4)-.12*np.exp(-(d/.1)**2)
        H[s]=np.where(m>0,h,H[s])
    return H,R,C
def hiladas(g):
    """Todas las hileras de puntadas: (pieza, curva)."""
    r=[]
    for p in g.piezas:
        b=bordes(p); cont=p.uv[p.contorno] if hasattr(p,'contorno') else p.bordeado; po=Polygon(cont).buffer(.01)
        for n,c in b.items():
            ds=()
            if n in COS and not p.nombre.startswith('capucha'): ds=(.28,) if n in('atras','ladoI','ladoD','entrepierna','lateral') else (.26,.82)
            if n in('bajo','puno'): ds=(.26,.82) if not p.nombre.startswith(('del','tra')) else (2.3,2.75)
            if p.nombre.startswith('capucha'): ds={'cola':(.28,.8),'cara':(2.2,2.7),'nuca':(.3,),'frente':(.3,)}.get(n,())
            for d in ds:
                q=paralela(c,d,po)
                if q is not None and largo(q)>1: r.append((p.nombre,q))
        if p.nombre.startswith('cintura'): A=p.uv[:,0].max()-.05; r+=[(p.nombre,np.array([(-A,y),(A,y)])) for y in HILERAS]
        if p.nombre=='bolsa':
            e=np.array(p.esquinas)
            for i,j,ds in ((0,1,(.3,.95)),(1,2,(.3,2.1)),(5,0,(.3,2.1)),(2,3,(.3,.95)),(4,5,(.3,.95))):
                for d in ds:
                    q=paralela(np.array([e[i],e[j]]),d,Polygon(e))
                    if q is not None: r.append((p.nombre,q))
    return r
def contornos(g):
    """Costuras claras de los pants: bolsa y curva de la pierna."""
    from patron import curva
    r=[]
    for l,s in (('I',-1),('D',1)):
        for p,c in (('del',[(9.2,93.4),(7.6,88),(3.8,81),(-.35,76.5)]),('del',[(9.,.1),(7.6,5.5),(3.6,11.5),(-.15,15)]),('tra',[(-.95,48),(4.6,43.5),(9.8,34),(12.,20),(12.,.1)])): r.append((p+l,curva(c)*[s,1]))
    return r
def cinta(c,ancho=.46,alto=.085,paso=.28,seg=5):
    """Tira cosida en relieve que sigue una curva del patrón."""
    n=max(2,int(largo(c)/paso)); q=reparte(c,n); t=np.gradient(q,axis=0); t/=np.linalg.norm(t,axis=1)[:,None]; z=np.c_[-t[:,1],t[:,0]]; a=np.linspace(-1,1,seg); U=q[:,None]+z[:,None]*(a[None,:,None]*ancho/2); H=np.broadcast_to(alto*np.sqrt(np.clip(1-a**2,0,1))-.01,(n+1,seg)); I=np.arange((n+1)*seg).reshape(n+1,seg); T=[]
    for i in range(seg-1): A,B,C,D=I[:-1,i],I[1:,i],I[1:,i+1],I[:-1,i+1]; T+=[np.c_[A,B,C],np.c_[A,C,D]]
    return U.reshape(-1,2),H.reshape(-1).copy(),np.vstack(T)
def cordon(c,r=.3,paso=.35,lados=8,alza=.05):
    n=max(2,int(largo(c)/paso)); q=reparte(c,n); t=np.gradient(q,axis=0); t/=np.linalg.norm(t,axis=1)[:,None]; z=np.c_[-t[:,1],t[:,0]]; f=np.linspace(0,2*np.pi,lados,endpoint=False); k=np.ones(n+1); U=q[:,None]+z[:,None]*((np.cos(f)*r)[None,:,None]*k[:,None,None]); H=(np.sin(f)*r+r+alza)[None]*np.ones((n+1,1)); I=np.arange((n+1)*lados).reshape(n+1,lados); T=[]
    for i in range(lados): j=(i+1)%lados; A,B,C,D=I[:-1,i],I[1:,i],I[1:,j],I[:-1,j]; T+=[np.c_[A,B,C],np.c_[A,C,D]]
    return U.reshape(-1,2),H.reshape(-1).copy(),np.vstack(T)
def junta(l):
    P,H,T,K=[],[],[],[]; of=0
    for k,(u,h,t) in l: P.append(u); H.append(h); T.append(t+of); K.append(np.full(len(u),k)); of+=len(u)
    return np.vstack(P),np.concatenate(H),np.vstack(T),np.concatenate(K)
def arma_contornos(g): return junta([(g.ix[p],cinta(np.asarray(c))) for p,c in contornos(g)])
def arma_cordones(g):
    from patron import curva
    l=[]
    for q,s in (('I',1),('D',-1)): l.append((g.ix['cinturaF'],cordon(curva([(3.3*s,2.1),(3.35*s,.1)])))); l.append((g.ix['del'+q],cordon(curva([(-s*(24.8-3.4),93.3),(-s*(24.8-3.8),84),(-s*(24.8-3.5),74),(-s*(24.8-4.),66)]))))
    return junta(l)
def arma_hilos(g):
    P,H,T,K=[],[],[],[]; of=0
    for n,c in hiladas(g):
        u,h,t=puntadas(np.asarray(c)); P.append(u); H.append(h); T.append(t+of); K.append(np.full(len(u),g.ix[n])); of+=len(u)
    return np.vstack(P),np.concatenate(H),np.vstack(T),np.concatenate(K)
def estampa(ancho=48.5,alto=.3,redondo=.4,centro=(0,33.5),paso=.2,espejo=True):
    f=logo.forma(); x0,y0,x1,y1=f.bounds; e=ancho/(x1-x0); s=-1 if espejo else 1; f=affinity.affine_transform(f,[s*e,0,0,-e,centro[0]-s*e*(x0+x1)/2,centro[1]+e*(y0+y1)/2]); return f,relieve(f,alto,redondo,paso)
def emblema(ancho=8.2,centro=(11.5,43.),alto=.085):
    """El del pecho, con caras biseladas: sube de la orilla hacia el centro de cada brazo."""
    import shapely; f=logo.emblema(); f=affinity.affine_transform(f,[ancho/2,0,0,ancho/2,*centro]); P,_,T=relieve(f,alto,.30,.07); d=shapely.distance(f.boundary,shapely.points(P)); return f,(P,alto*(d/.33)**.75,T)
def bordado(ancho=9.,centro=(-10.3,73.2),alto=.08):
    """La firma del muslo. El trazo se engorda un poco: con hilo no se pueden bordar líneas de un pelo."""
    f=logo.firma(); x0,y0,x1,y1=f.bounds; e=ancho/(x1-x0); f=affinity.affine_transform(f,[e,0,0,-e,centro[0]-e*(x0+x1)/2,centro[1]+e*(y0+y1)/2]).buffer(.045); return f,relieve(f,alto,.07,.07)
OJAL=(3.3,2.42)
def ruta_cordon(g):
    """Por dónde pasa cada cordón: sale de su ojal en la pretina, brinca la costura y cuelga al frente. [(pieza, uv, altura)]"""
    from patron import curva
    r=[]
    for q,s,fin in (('I',1,73.),('D',-1,72.1)):
        a=reparte(curva([(OJAL[0]*s,OJAL[1]),(3.33*s,1.4),(3.36*s,.12)]),7); b=reparte(curva([(-s*21.42,93.2),(-s*21.15,86),(-s*21.3,79),(-s*20.95,fin)]),58); h=np.full(len(a)+len(b),.44); h[:4]=(-.22,.12,.38,.46); r.append((np.r_[np.full(len(a),g.ix['cinturaF']),np.full(len(b),g.ix['del'+q])],np.vstack([a,b]),h))
    return r
def ojales(R=.5,r=.105,n=30,m=10):
    """Dos aros de metal y su hueco: ((uv, h, triángulos) de los aros, lo mismo de los huecos)."""
    a=np.linspace(0,2*np.pi,n,endpoint=False); f=np.linspace(0,2*np.pi,m,endpoint=False); I=np.arange(n*m).reshape(n,m); J=np.roll(I,-1,0); K=np.roll(I,-1,1); L=np.roll(J,-1,1); T=np.vstack([np.c_[I.ravel(),J.ravel(),L.ravel()],np.c_[I.ravel(),L.ravel(),K.ravel()]]); A,B=[],[]
    for s in (1,-1):
        c=np.array([OJAL[0]*s,OJAL[1]]); d=np.c_[np.cos(a),np.sin(a)]; A.append((c+(d[:,None]*(R+r*np.cos(f))[None,:,None]).reshape(-1,2),np.tile(.06+r*np.sin(f),n),T)); B.append((np.vstack([c[None],c+d*R]),np.full(n+1,.03),np.array([(0,i+1,(i+1)%n+1) for i in range(n)])))
    une=lambda l:(np.vstack([q[0] for q in l]),np.concatenate([q[1] for q in l]),np.vstack([q[2]+i*len(l[0][0]) for i,q in enumerate(l)])); return une(A),une(B)

def inflada(ancho,centro=(0,0),paso=.8,gordo=.6,anillos=(0,.05,.16,.36,.7,1.2,1.9,2.8)):
    """El wordmark inflado como globo: resuelve la membrana sobre la malla, así no quedan crestas al centro de cada trazo."""
    import shapely; from scipy.spatial import Delaunay; from scipy.sparse import coo_matrix; from scipy.sparse.linalg import spsolve
    f=logo.forma(); x0,y0,x1,y1=f.bounds; e=ancho/(x1-x0); f=affinity.affine_transform(f,[e,0,0,-e,centro[0]-e*(x0+x1)/2,centro[1]+e*(y0+y1)/2]); P,H,T,B=[],[],[],[]; of=0
    for q in (f.geoms if hasattr(f,'geoms') else [f]):
        if q.area<.5: continue
        pts=[]
        for j,d in enumerate(anillos):
            r=q.buffer(-d) if d else q
            for z in (r.geoms if hasattr(r,'geoms') else [r]):
                if z.is_empty or z.area<.01: continue
                for an in [z.exterior,*z.interiors]: c=np.array(an.coords); pts.append(reparte(c,max(8,int(largo(c)/(.34 if j<4 else .6))))[:-1])
        x0,y0,x1,y1=q.bounds; X,Y=np.meshgrid(np.arange(x0,x1,paso),np.arange(y0,y1,paso)); G=np.c_[X.ravel()+(np.arange(X.size)//X.shape[1]%2)*paso/2,Y.ravel()]; G=G[shapely.contains_xy(q.buffer(-anillos[-1]-.35),G[:,0],G[:,1])]; A=np.vstack(pts+[G]); A=A[np.unique(np.round(A/.02).astype(int),axis=0,return_index=True)[1]]
        t=Delaunay(A).simplices; c=A[t].mean(1); t=t[shapely.contains_xy(q.buffer(.004),c[:,0],c[:,1])]; e1,e2=A[t[:,1]]-A[t[:,0]],A[t[:,2]]-A[t[:,0]]; a=e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0]; t[a<0]=t[a<0][:,::-1]; bien=abs(a)>1e-6; t=t[bien]; a=abs(a[bien])/2
        d=shapely.distance(q.boundary,shapely.points(A)); n=len(A); g=np.stack([A[t[:,2]]-A[t[:,1]],A[t[:,0]]-A[t[:,2]],A[t[:,1]]-A[t[:,0]]],1); K=np.einsum('nik,njk->nij',g,g)/(4*a[:,None,None]); I=np.repeat(t[:,:,None],3,2); J=np.repeat(t[:,None,:],3,1)
        S=coo_matrix((K.ravel(),(I.ravel(),J.ravel())),shape=(n,n)).tocsr(); m=np.bincount(t.ravel(),np.repeat(a/3,3),minlength=n); li=(d>1e-3)&(m>0); y=np.zeros(n); y[li]=spsolve(S[li][:,li].tocsc(),m[li]); P.append(A); H.append(gordo*np.sqrt(np.maximum(2*y,0))); T.append(t+of); B.append(d); of+=n
    return f,np.vstack(P),np.concatenate(H),np.vstack(T),np.concatenate(B)
