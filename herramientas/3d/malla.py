"""De la simulación a la malla de render: suaviza, da grosor y monta costuras, puntadas y relieve sobre la tela."""
import numpy as np, shapely, cv2, math
from shapely.geometry import Polygon, LineString, MultiPolygon
from shapely import affinity
from scipy.sparse import coo_matrix
from scipy.spatial import cKDTree, Delaunay
from patron import reparte, largo

def une(n,pares):
    r=np.arange(n)
    def raiz(i):
        while r[i]!=i: r[i]=r[r[i]]; i=r[i]
        return i
    for a,b in pares: r[raiz(a)]=raiz(b)
    return np.unique([raiz(i) for i in range(n)],return_inverse=True)[1]

def loop(T,n,filo=None):
    """Un nivel de subdivisión de Loop: matriz de posiciones y triángulos nuevos (en orden: 3 puntas y centro).
    Las aristas de filo se subdividen solas, sin que las jalen sus vecinas; devuelve también las nuevas."""
    H=np.vstack([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); K=np.sort(H,1); op=np.r_[T[:,2],T[:,0],T[:,1]]; E,inv,cnt=np.unique(K,axis=0,return_inverse=True,return_counts=True); inv=inv.ravel(); m=len(E)
    bor=cnt==1; f,c,v=[],[],[]; fi=np.zeros(m,bool)
    if filo is not None: fi=np.isin(E[:,0].astype(np.int64)*n+E[:,1],np.sort(filo,1)[:,0].astype(np.int64)*n+np.sort(filo,1)[:,1]); bor=bor|fi
    def pon(a,b,w): f.append(a); c.append(b); v.append(np.broadcast_to(w,a.shape).astype(float))
    ie=np.arange(m); pon(n+ie,E[:,0],np.where(bor,.5,.375)); pon(n+ie,E[:,1],np.where(bor,.5,.375)); q=~bor[inv]; pon(n+inv[q],op[q],.25/cnt[inv[q]])
    val=np.bincount(E.ravel(),minlength=n); bv=np.bincount(E[bor].ravel(),minlength=n); vv=np.maximum(val,3); be=(5/8-(3/8+np.cos(2*np.pi/vv)/4)**2)/vv
    li=bv==0; i=np.arange(n); b2=bv==2; esq=(bv!=0)&(bv!=2)
    pon(i[li],i[li],(1-val*be)[li]); pon(i[b2],i[b2],.75); pon(i[esq],i[esq],1.)
    for a,b in((0,1),(1,0)):
        q=li[E[:,a]]; pon(E[q,a],E[q,b],be[E[q,a]]); q=bor&b2[E[:,a]]; pon(E[q,a],E[q,b],.125)
    S=coo_matrix((np.concatenate(v),(np.concatenate(f),np.concatenate(c))),shape=(n+m,n)).tocsr()
    k=len(T); e0,e1,e2=n+inv[:k],n+inv[k:2*k],n+inv[2*k:]
    T2=np.vstack([np.c_[T[:,0],e0,e2],np.c_[e0,T[:,1],e1],np.c_[e2,e1,T[:,2]],np.c_[e0,e1,e2]])
    if filo is None: return S,T2
    q=np.flatnonzero(fi); return S,T2,np.vstack([np.c_[E[q,0],n+q],np.c_[n+q,E[q,1]]])
def parteuv(U):
    a,b,c=U[:,0],U[:,1],U[:,2]; x,y,z=(a+b)/2,(b+c)/2,(c+a)/2; s=lambda *q: np.stack(q,1); return np.vstack([s(a,x,z),s(x,b,y),s(z,y,c),s(x,y,z)])

class Fina:
    def __init__(s,g,niveles=1,grosor=None,filos=()):
        s.g=g; q=~np.isin(g.tipo,['traslape','bolsa']); gr=une(len(g.uv),g.pares[q]); N=gr.max()+1
        gros={'puno':.62,'pretina':.66,'capucha':.78,'cintura':.8}; gp=np.array([next((v for k,v in gros.items() if n.startswith(k)),.42) for n in g.nombres]) if grosor is None else grosor
        cn=np.bincount(gr,minlength=N); s.W=coo_matrix((1/cn[gr],(gr,np.arange(len(gr)))),shape=(N,len(gr))).tocsr(); t=np.bincount(gr,gp[g.pieza],minlength=N)/cn
        T=gr[g.tri]; U=g.uv[g.tri]; pz=g.triPieza; n=N; s.S=s.W
        fl=np.vstack([np.c_[i[:-1],i[1:]] for i in (gr[g.piezas[g.ix[p]].borde[b]+g.of[g.ix[p]]] for p,b in filos)]) if len(filos) else None
        for _ in range(niveles):
            if fl is None: A,T=loop(T,n)
            else: A,T,fl=loop(T,n,fl)
            U=parteuv(U); pz=np.tile(pz,4); s.S=A@s.S; t=A@t; n=A.shape[0]
        s.T,s.U,s.pz,s.t,s.n=T,U,pz,t,n
        H=np.vstack([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); K=np.sort(H,1); o,ix,cn=np.unique(K,axis=0,return_index=True,return_counts=True); s.B=H[ix[cn==1]]; bf=np.tile(np.arange(len(T)),3)[ix[cn==1]]
        bc=np.repeat(np.arange(3),len(T))[ix[cn==1]]; bu=np.stack([U[bf,bc],U[bf,(bc+1)%3]],1); s.bv,bi=np.unique(s.B,return_inverse=True); bi=bi.reshape(-1,2); nb=len(s.bv)
        # canto redondo: anillo exterior y medio
        a,b=s.B[:,0],s.B[:,1]; ra,rb=2*n+bi[:,0],2*n+bi[:,1]; canto=[(b,a,ra,rb),(rb,ra,n+a,n+b)]; Tc=[];Uc=[]
        for p,q_,r,w in canto: Tc+=[np.c_[p,q_,r],np.c_[p,r,w]]; Uc+=[np.stack([bu[:,1],bu[:,0],bu[:,0]],1),np.stack([bu[:,1],bu[:,0],bu[:,1]],1)]
        # Nota: r corresponde a q_ y w corresponde a p
        s.tri=np.vstack([T,T[:,::-1]+n]+Tc); s.uvs=np.vstack([U,U[:,::-1]]+Uc); s.pzs=np.concatenate([pz,pz]+[pz[bf]]*4); s.cara=np.concatenate([np.zeros(len(T),int),np.ones(len(T),int),np.zeros(4*len(s.B),int)])
        s.kd={}
    def base(s,x):
        P=s.S@x; q=P[s.T]; n=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]); N=np.zeros_like(P)
        for c in range(3): np.add.at(N,s.T[:,c],n)
        return P,N/(np.linalg.norm(N,axis=1)[:,None]+1e-12)
    def vertices(s,x):
        P,N=s.base(x); h=s.t[:,None]/2; a,b=s.B[:,0],s.B[:,1]; d=P[b]-P[a]; fu=np.cross(d,N[a]+N[b]); F=np.zeros_like(P); np.add.at(F,a,fu); np.add.at(F,b,fu); f=F[s.bv]; f/=np.linalg.norm(f,axis=1)[:,None]+1e-12
        s.P,s.N=P,N; return np.vstack([P+N*h,P-N*h,P[s.bv]+f*h[s.bv]])
    def ubica(s,pieza,uv):
        """Baricéntricas de puntos del patrón sobre la malla fina."""
        k=s.g.ix[pieza]
        if k not in s.kd: i=np.flatnonzero(s.pz==k); s.kd[k]=(i,cKDTree(s.U[i].mean(1)))
        i,kd=s.kd[k]; c=i[kd.query(uv,k=10)[1]]; q=s.U[c]; a,b,d=q[:,:,0],q[:,:,1],q[:,:,2]; p=uv[:,None]
        D=(b[...,0]-a[...,0])*(d[...,1]-a[...,1])-(d[...,0]-a[...,0])*(b[...,1]-a[...,1])
        w1=((p[...,0]-a[...,0])*(d[...,1]-a[...,1])-(d[...,0]-a[...,0])*(p[...,1]-a[...,1]))/D; w2=((b[...,0]-a[...,0])*(p[...,1]-a[...,1])-(p[...,0]-a[...,0])*(b[...,1]-a[...,1]))/D
        W=np.stack([1-w1-w2,w1,w2],-1); j=W.min(-1).argmax(1); r=np.arange(len(uv)); return s.T[c[r,j]],W[r,j]
    def monta(s,ub,h):
        """Posición de puntos ubicados, a altura h sobre la cara de afuera."""
        i,w=ub; return ((s.P[i]+s.N[i]*(s.t[i][...,None]/2+h[:,None,None]))*w[...,None]).sum(1)

def relieve(poli,alto,redondo,paso=.2):
    """Malla de una figura con volumen: (uv, h, triángulos)."""
    P,H,T=[],[],[]; of=0
    for q in (poli.geoms if hasattr(poli,'geoms') else [poli]):
        if q.area<.01: continue
        pts=[]; 
        for d in (0,redondo*.12,redondo*.35,redondo*.7,redondo*1.05):
            r=q.buffer(-d) if d else q
            for z in (r.geoms if hasattr(r,'geoms') else [r]):
                if z.is_empty or z.area<.002: continue
                for an in [z.exterior,*z.interiors]: c=np.array(an.coords); pts.append(reparte(c,max(6,int(largo(c)/(paso*(.7 if d<redondo else 1)))))[:-1])
        x0,y0,x1,y1=q.bounds; X,Y=np.meshgrid(np.arange(x0,x1,paso),np.arange(y0,y1,paso)); G=np.c_[X.ravel(),Y.ravel()]; G=G[shapely.contains_xy(q.buffer(-redondo*1.2),G[:,0],G[:,1])]; A=np.vstack(pts+[G]); A=A[np.unique(np.round(A/.012).astype(int),axis=0,return_index=True)[1]]
        t=Delaunay(A).simplices; c=A[t].mean(1); t=t[shapely.contains_xy(q.buffer(.004),c[:,0],c[:,1])]; e1,e2=A[t[:,1]]-A[t[:,0]],A[t[:,2]]-A[t[:,0]]; a=e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0]; t[a<0]=t[a<0][:,::-1]; t=t[abs(a)>1e-7]
        d=shapely.distance(q.boundary,shapely.points(A)); u=np.clip(d/redondo,0,1); P.append(A); H.append(alto*np.sqrt(1-(1-u)**2)); T.append(t+of); of+=len(A)
    return np.vstack(P),np.concatenate(H),np.vstack(T)

def puntadas(curva,sep=.36,largo_=.27,r=.042,alto=.05):
    """Hilera de puntadas sobre una curva del patrón: (uv, h, triángulos)."""
    L=largo(curva); n=max(1,int(L/sep)); c=reparte(curva,n*8); m=(c[4::8])[:n]; t=c[5::8][:n]-c[3::8][:n]; t/=np.linalg.norm(t,axis=1)[:,None]+1e-9; z=np.c_[-t[:,1],t[:,0]]
    s=np.array([-1,-.72,0,.72,1.]); an=np.array([.35,1,1.08,1,.35]); hs=np.array([-.35,.75,1,.75,-.35]); fi=np.linspace(0,2*np.pi,6,endpoint=False)
    U=m[:,None,None]+t[:,None,None]*(s[None,:,None,None]*largo_/2)+z[:,None,None]*((np.cos(fi)[None,None]*an[None,:,None]*r)[...,None]); H=np.broadcast_to((hs[:,None]*alto*.6+np.sin(fi)[None]*an[:,None]*r)[None],(n,5,6))
    I=np.arange(30).reshape(5,6); q=[]
    for i in range(4):
        for j in range(6): a,b,c_,d=I[i,j],I[i+1,j],I[i+1,(j+1)%6],I[i,(j+1)%6]; q+=[(a,b,c_),(a,c_,d)]
    q=np.array(q); T=(q[None]+np.arange(n)[:,None,None]*30).reshape(-1,3); return U.reshape(-1,2),H.reshape(-1).copy(),T

def paralela(c,d,poli):
    """Curva corrida d hacia adentro de la pieza."""
    l=LineString(c)
    for s in(1,-1):
        o=l.offset_curve(s*d)
        if o.is_empty: continue
        o=max(o.geoms,key=lambda q:q.length) if hasattr(o,'geoms') else o; m=o.interpolate(.5,normalized=True)
        if poli.contains(m): q=np.array(o.coords); return q if s>0 else q[::1]
    return None

def anillos_tubo(m,lados):
    """Triángulos de un tubo de m anillos."""
    I=np.arange(m*lados).reshape(m,lados); J=np.roll(I,-1,1); return np.vstack([np.c_[I[:-1].ravel(),J[:-1].ravel(),J[1:].ravel()],np.c_[I[:-1].ravel(),J[1:].ravel(),I[1:].ravel()]])
def tubo(C,i,r,lados=12):
    """Vértices de un tubo sobre la curva 3D C: anillo j en el punto i[j] con radio r[j]. El marco avanza sin torcerse."""
    t=np.gradient(C,axis=0); t/=np.linalg.norm(t,axis=1)[:,None]+1e-12; u=np.cross(t[0],[1.,0,0] if abs(t[0][0])<.9 else [0,1.,0]); A=[u/np.linalg.norm(u)]
    for q in t[1:]: u=A[-1]-q*(A[-1]@q); A.append(u/np.linalg.norm(u))
    A=np.array(A); B=np.cross(t,A); f=np.linspace(0,2*np.pi,lados,endpoint=False); return (C[i][:,None]+(np.cos(f)[None,:,None]*A[i][:,None]+np.sin(f)[None,:,None]*B[i][:,None])*np.asarray(r)[:,None,None]).reshape(-1,3)

def alisa(g,s=1.7,giro=3.4):
    """Matriz que corrige lo que la simulación deja feo en el pants: el pandeo de las costuras
    (un vértice a cada lado) y las abolladuras de la pretina. Se aplica a las posiciones de cada cuadro."""
    from scipy.sparse import identity, csr_matrix
    n=len(g.uv); gr=g.grupo; M=identity(n,format='csr'); miembros={}
    for v,k in enumerate(gr): miembros.setdefault(k,[]).append(v)
    def junta(ids): f=[(i,v,1/len(miembros[k])) for i,k in enumerate(ids) for v in miembros[k]]; a=np.array(f); return csr_matrix((a[:,2],(a[:,0].astype(int),a[:,1].astype(int))),shape=(len(ids),n))
    def suelta(ids,otros=()): f=[(v,i,1.) for i,k in enumerate(ids) for v in miembros[k]]+list(otros); a=np.array(f); return csr_matrix((a[:,2],(a[:,0].astype(int),a[:,1].astype(int))),shape=(n,len(ids)))
    for p,b in (('delI','tiro'),('traI','tiro'),('delI','lateral'),('delD','lateral'),('delI','entrepierna'),('delD','entrepierna')):
        k=g.ix[p]; ids=gr[g.piezas[k].borde[b]+g.of[k]]; m=len(ids); i=np.arange(m); sg=np.minimum(s,np.minimum(i,m-1-i)*.6+1e-3)[:,None]; S=np.exp(-((i[:,None]-i[None])/sg)**2/2); S/=S.sum(1,keepdims=True); M=M+suelta(ids)@csr_matrix(S-np.eye(m))@junta(ids)
    F,E=g.ix['cinturaF'],g.ix['cinturaE']; A=g.piezas[F].uv[:,0].max(); en=np.flatnonzero((g.pieza==F)|(g.pieza==E)); ids,q=np.unique(gr[en],return_index=True); q=en[q]; a=np.where(g.pieza[q]==F,g.uv[q,0]+A,3*A-g.uv[q,0]); y=g.uv[q,1]
    d=np.abs(a[:,None]-a[None]); d=np.minimum(d,4*A-d); S=np.exp(-(d/giro)**2/2-((y[:,None]-y[None])/.7)**2/2); S/=S.sum(1,keepdims=True); lugar={k:i for i,k in enumerate(ids)}; otros=[]
    for p in ('delI','delD','traI','traD'):   # la tela de abajo acompaña a la pretina y se desentiende a 7 cm
        k=g.ix[p]; o=g.of[k]; u=g.piezas[k].uv; e=g.piezas[k].borde['cintura']; D=np.linalg.norm(u[:,None]-u[e][None],axis=2); w=np.exp(-(D/1.6)**2/2)+1e-30; w/=w.sum(1,keepdims=True); f=np.clip(1-D.min(1)/7,0,1)**2
        for v in np.flatnonzero(f>0):
            if gr[v+o] in lugar: continue
            for j in np.flatnonzero(w[v]>.01): otros.append((v+o,lugar[gr[e[j]+o]],w[v,j]*f[v]))
    return (M+suelta(ids,otros)@csr_matrix(S-np.eye(len(ids)))@junta(ids)).tocsr()
