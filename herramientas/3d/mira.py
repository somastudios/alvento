"""Visor rápido por software para revisar la forma sin renderizar."""
import numpy as np, cv2, math
from numba import njit
@njit(cache=True)
def ras(P,T,C,W,H):
    z=np.full((H,W),1e9); im=np.full((H,W,3),232.)
    for k in range(T.shape[0]):
        a,b,c=P[T[k,0]],P[T[k,1]],P[T[k,2]]; x0=max(0,int(min(a[0],b[0],c[0]))); x1=min(W-1,int(max(a[0],b[0],c[0]))+1); y0=max(0,int(min(a[1],b[1],c[1]))); y1=min(H-1,int(max(a[1],b[1],c[1]))+1)
        d=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
        if abs(d)<1e-9: continue
        for y in range(y0,y1+1):
            for x in range(x0,x1+1):
                u=((b[0]-x)*(c[1]-y)-(c[0]-x)*(b[1]-y))/d; v=((c[0]-x)*(a[1]-y)-(a[0]-x)*(c[1]-y))/d; w=1-u-v
                if u>=-1e-6 and v>=-1e-6 and w>=-1e-6:
                    q=u*a[2]+v*b[2]+w*c[2]
                    if q<z[y,x]:
                        z[y,x]=q
                        for i in range(3): im[y,x,i]=u*C[T[k,0],i]+v*C[T[k,1],i]+w*C[T[k,2],i]
    return im
def normales(x,T):
    q=x[T]; n=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]); N=np.zeros_like(x)
    for c in range(3): np.add.at(N,T[:,c],n)
    return N/(np.linalg.norm(N,axis=1)[:,None]+1e-12)
def foto(x,T,az=0,el=4,W=420,H=520,centro=(0,0,118),esc=3.7,color=(150,150,158),cu=None):
    a,e=math.radians(az),math.radians(el); f=np.array([-math.sin(a)*math.cos(e),math.cos(a)*math.cos(e),-math.sin(e)]); r=np.array([math.cos(a),math.sin(a),0]); u=np.cross(r,f)
    N=normales(x,T); frente=(N@f)[:,None]; N=np.where(frente>0,-N,N); L=np.array([-.45,-.55,.7]); L=r*L[0]-f*.62+u*.6; L/=np.linalg.norm(L)
    s=np.clip(N@L,0,1)*.8+.2; C=np.outer(s,np.array(color,float)); C[frente[:,0]>.0]*=.55
    p=x-np.array(centro,float); P=np.c_[W/2+p@r*esc,H/2-p@u*esc,p@f]
    return ras(P,T.astype(np.int64),C,W,H).astype(np.uint8)
