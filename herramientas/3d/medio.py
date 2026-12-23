"""La figura de medio camino entre el patrón tendido y la prenda cosida, pieza por pieza.
Cada triángulo gira la mitad de lo que tiene que girar y se estira la mitad; luego se busca la tela que mejor cumple con todos
(interpolación tan rígida como se pueda). Con esa figura en medio, la tela se enrolla y se dobla en vez de aplastarse."""
import numpy as np, scipy.sparse as sp
from scipy.sparse.linalg import factorized
from scipy.spatial.transform import Rotation as Ro
from collections import deque
def media(F,S,T):
    """F, S: vértices tendidos (y=0) y cosidos en el mismo marco. T: triángulos. Devuelve la figura de en medio."""
    u=F[:,[0,2]]; a,b,c=T.T; E=np.stack([u[b]-u[a],u[c]-u[a]],2); Ei=np.linalg.inv(E); A=np.abs(np.linalg.det(E))/2
    J=np.einsum('tij,tjk->tik',np.stack([S[b]-S[a],S[c]-S[a]],2),Ei); U,s,Vt=np.linalg.svd(J,full_matrices=False); R2=U@Vt; str_=np.einsum('tji,tj,tjk->tik',Vt,s,Vt)
    n=np.cross(R2[:,:,0],R2[:,:,1]); M=np.stack([R2[:,:,0],-n,R2[:,:,1]],2); q=Ro.from_matrix(M).as_quat(); q*=np.sign(q[:,3:]+1e-12)
    # el signo de cada giro sigue al de su vecino: así una vuelta de más de 180° no se toma por el lado corto
    ed={}; vec=[[] for _ in T]
    for t,tr in enumerate(T):
        for i in range(3):
            k=tuple(sorted((tr[i],tr[(i+1)%3])))
            if k in ed: vec[t].append(ed[k]); vec[ed[k]].append(t)
            else: ed[k]=t
    visto=np.zeros(len(T),bool)
    for r in np.argsort(-q[:,3]):
        if visto[r]: continue
        visto[r]=True; f=deque([r])
        while f:
            t=f.popleft()
            for v in vec[t]:
                if not visto[v]:
                    if q[t]@q[v]<0: q[v]=-q[v]
                    visto[v]=True; f.append(v)
    h=q+[0,0,0,1]; h/=np.linalg.norm(h,axis=1,keepdims=True); Rh=Ro.from_quat(h).as_matrix(); Jh=np.einsum('tij,tjk->tik',Rh[:,:,[0,2]],(np.eye(2)+str_)/2)
    nT,nV=len(T),len(F); G=np.zeros((nT,2,3)); G[:,:,1]=Ei[:,0,:]; G[:,:,2]=Ei[:,1,:]; G[:,:,0]=-G[:,:,1]-G[:,:,2]
    fi=np.repeat(np.arange(nT*2),3); co=np.repeat(T[:,None,:],2,1).ravel(); Gr=sp.csr_matrix((G.ravel(),(fi,co)),(nT*2,nV)); W=sp.diags(np.repeat(A,2)); K=(Gr.T@W@Gr+sp.eye(nV)*1e-7).tocsc(); X=np.stack([factorized(K)(Gr.T@(W@Jh[:,d,:].reshape(-1))) for d in range(3)],1)
    Y=(F+S)/2; X-=X.mean(0); R=Ro.align_vectors(Y-Y.mean(0),X)[0]; ang=np.degrees(2*np.arccos(np.clip(q[:,3],-1,1)))
    return R.apply(X)+Y.mean(0),ang
def curva(F,H,S,e): return F*(2*(e-.5)*(e-1))+H*(4*e*(1-e))+S*(2*e*(e-.5))
def estira(F,X,T):
    k=np.vstack([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); l=np.linalg.norm(F[k[:,0]]-F[k[:,1]],axis=1); return np.linalg.norm(X[k[:,0]]-X[k[:,1]],axis=1)/l
