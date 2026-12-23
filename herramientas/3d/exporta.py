"""Pasa una prenda simulada a la malla ligera de la página: menos vértices, los modos de viento y el giro.
uso: exporta.py hoodie|pants sim.pkl salida [cuadro base]"""
import sys,pickle,numpy as np,json,gzip,struct
from patron import hoodie,pants
from malla import Fina,loop,une,alisa
from vestir import coloca,coloca_pants,orienta
from scipy.sparse import identity,vstack as sv,coo_matrix
from scipy.sparse.linalg import lsqr,spsolve
def lejos(tipo,sim,H=1.9,modos=5,cuadro=None):
    a=pickle.load(open(sim,'rb')); g=a['g']; F=np.asarray(a['F'],float); med=F.mean(0); base=np.asarray(a['rep'] if cuadro is None and 'rep' in a else F[cuadro or 0],float)
    X=(F-med).reshape(len(F),-1); u,s,v=np.linalg.svd(X,full_matrices=False); print(tipo,'energía',np.round(np.cumsum(s**2)/np.sum(s**2),3)[:8]); D=[v[i].reshape(-1,3)*s[i]/np.sqrt(len(F)/2) for i in range(modos)]; coef=(u[:,:modos]*np.sqrt(len(F)/2))
    if 'gira' in a: p,q=np.asarray(a['gira'][5.],float),np.asarray(a['gira'][-5.],float); D+=[(p-q)/2,(p+q)/2-np.asarray(a['rep'],float)]
    if tipo=='pants': M=alisa(g); base=M@base; D=[M@d for d in D]
    f=Fina(g,1); gc=(hoodie if tipo=='hoodie' else pants)(H); orienta(gc,coloca(gc,reclina=20.) if tipo=='hoodie' else coloca_pants(gc)); q=~np.isin(gc.tipo,['traslape','bolsa']); w=une(len(gc.uv),gc.pares[q]); N=w.max()+1
    # la malla de control se ajusta para que su superficie suavizada caiga justo sobre la simulada
    T=w[gc.tri]; A,T2=loop(T,N); U=gc.uv[gc.tri]; from malla import parteuv; U2=parteuv(U); pz=np.tile(gc.triPieza,4); n2=A.shape[0]
    P=[f.S@base]+[f.S@d for d in D]; Y=np.zeros((n2,3*len(P))); c=np.zeros(n2)
    for k in range(len(gc.piezas)):
        m=pz==k; vi=T2[m].ravel(); uv=U2[m].reshape(-1,2); vu,ix=np.unique(vi,return_index=True); ii,ww=f.ubica(gc.nombres[k],uv[ix]); ww=np.clip(ww,0,1); ww/=ww.sum(1,keepdims=True)
        for j,p in enumerate(P): Y[vu,3*j:3*j+3]+=(p[ii]*ww[...,None]).sum(1)
        c[vu]+=1
    Y/=c[:,None]; AtA=(A.T@A+1e-3*identity(N)).tocsc(); C0=np.zeros((N,Y.shape[1])); cn=np.zeros(N)
    C=spsolve(AtA,A.T@Y); err=np.linalg.norm(A@C[:,:3]-Y[:,:3],axis=1); print(tipo,'control',N,'uv',len(gc.uv),'tri',len(gc.tri),'| subdividida',n2,'| error cm medio',err.mean().round(3),'máx',err.max().round(2))
    # cordones, puntas y ojales: su línea central, pegada a la tela y con los mismos modos
    tub=[]
    if tipo=='pants':
        import detalles as Dt; f.vertices(base)
        def lugar(K,U):
            i_=np.zeros((len(U),3),int); w_=np.zeros((len(U),3))
            for k in np.unique(K): m=K==k; i,b=f.ubica(g.nombres[k],U[m]); i_[m]=i; w_[m]=b
            return i_,w_
        def linea(K,U,h,G=None):
            ub=lugar(K,U); R=[]
            for d in [None]+D: f.vertices(base if d is None else base+d); q=f.monta(ub,h); R.append(q if G is None else G@q)
            f.vertices(base); return np.stack([R[0]]+[r-R[0] for r in R[1:]],1)
        for K,U,h in Dt.ruta_cordon(g):
            n=len(U); d=np.arange(n)[:,None]-np.arange(n)[None]; G=np.exp(-(d/np.minimum(2.6,np.arange(n)*.8+.05)[:,None])**2/2); G/=G.sum(1,keepdims=True); L=linea(K,U,h,G); a_=n-6; i=np.r_[0,1,2,3,np.arange(5,a_,2),a_]; tub.append(dict(L=L[i],K=K[i],U=U[i],r=np.full(len(i),.27),m=3,c=0)); i=np.r_[a_,np.arange(a_,n),n-1]; tub.append(dict(L=L[i],K=K[i],U=U[i],r=np.r_[.05,np.full(n-a_,.325),.02],m=4,c=0))
        for s_ in (1,-1): an=np.linspace(0,2*np.pi,18,endpoint=False); U=np.array([Dt.OJAL[0]*s_,Dt.OJAL[1]])+.5*np.c_[np.cos(an),np.sin(an)]; K=np.full(18,g.ix['cinturaF']); tub.append(dict(L=linea(K,U,np.full(18,.07)),K=K,U=U,r=np.full(18,.11),m=4,c=1))
    a['tub']=tub
    return gc,w,C.reshape(N,len(P),3),coef,a
if __name__=='__main__':
    tipo,sim,sal=sys.argv[1:4]; gc,w,C,coef,a=lejos(tipo,sim,cuadro=int(sys.argv[4]) if len(sys.argv)>4 else None); pickle.dump(dict(g=gc,w=w,C=C,coef=coef,tub=a['tub']),open(sal,'wb')); print('modos cm',np.abs(C[:,1:]).max((0,2)).round(1))
