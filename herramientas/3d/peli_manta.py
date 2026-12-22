"""Intro: una manta de felpa cubre la pantalla, el nombre empuja desde abajo y alguien la arranca."""
import sys,pickle,numpy as np,time,cv2,manta,logo
from patron import Pieza,arma
from shapely import affinity
modo=sys.argv[1]; h=float(sys.argv[2]); sal=sys.argv[3]; A,B=(330.,230.) if modo=='h' else (232.,460.); ANCHO=172. if modo=='h' else 168.
n=lambda L:int(round(L/h)); p=Pieza('manta',[('a',[(-A/2,-B/2),(A/2,-B/2)],n(A)),('b',[(A/2,-B/2),(A/2,B/2)],n(B)),('c',[(A/2,B/2),(-A/2,B/2)],n(A)),('d',[(-A/2,B/2),(-A/2,-B/2)],n(B))],h); g=arma([p],[],[],h); print('vértices',len(g.uv),flush=True)
# relieves: dunas suaves y el nombre
px=2.; W,H_=int((A+80)*px),int((B+80)*px); hx,hy=-(A+80)/2,-(B+80)/2; r=np.random.default_rng(8)
def ru(e): return cv2.resize(r.normal(size=(int(H_/px/e)+3,int(W/px/e)+3)).astype(np.float32),(W,H_),interpolation=cv2.INTER_CUBIC)
dunas=ru(70.)*4.6+ru(36.)*1.5; dunas-=dunas.min(); f=logo.forma_manta(); x0,y0,x1,y1=f.bounds; e=ANCHO/(x1-x0); f=affinity.affine_transform(f,[e,0,0,-e,-e*(x0+x1)/2,e*(y0+y1)/2]).buffer(-.5)
im=np.zeros((H_,W),np.uint8)
for q in (f.geoms if hasattr(f,'geoms') else [f]):
    cv2.fillPoly(im,[np.round((np.array(q.exterior.coords)-[hx,hy])*px*16).astype(int)],255,shift=4)
    for z in q.interiors: cv2.fillPoly(im,[np.round((np.array(z.coords)-[hx,hy])*px*16).astype(int)],0,shift=4)
d=cv2.distanceTransform(im,cv2.DIST_L2,5)/px; s_=np.clip(d/2.1,0,1); letras=cv2.GaussianBlur((s_*s_*(3-2*s_)*8.2).astype(np.float32),(0,0),.9)
HF=(dunas.astype(float),letras.astype(float),hx,hy,px)
s=manta.Tela(g,densidad=np.array([.036]),flexion=np.array([85.]),estira=np.array([1.2e-6])); s.vecinos(h*.86); s.fr=s.fr*.55
z=dunas[np.clip(((g.uv[:,1]-hy)*px).astype(int),0,H_-1),np.clip(((g.uv[:,0]-hx)*px).astype(int),0,W-1)]; r2=np.random.default_rng(5); s.pon(np.c_[g.uv*[.966,.972],z+1.5+r2.normal(size=len(z))*.25]); F=[]; t0=time.time(); C=np.zeros((0,9)); fps=30.
SUBE,JALA,N=12,56,int(sys.argv[4]) if len(sys.argv)>4 else 92; ez=lambda a:a*a*(3-2*a)
cen=np.array([A*.13,B*.43]); mano=np.flatnonzero(np.linalg.norm(g.uv-cen,axis=1)<9.); of=None; M=manta.rafagas(8,1.,3.,semilla=3,larga=(50.,170.),rapido=(3,9))
def peso(k): a=ez(np.clip((k-4)/36,0,1)); b=np.clip((k-JALA)/4,0,1); return np.array([(1-a*.62)*(1-b),0.])
def lleva(k): u=max(0,k-JALA)/30.; return np.array([40.*u+60*u*u, 150.*u+(560. if modo=='h' else 860.)*u*u, 260.*u*np.exp(-u*1.0)])
for k in range(-26,N):
    j=k>=JALA; kw={}
    if j:
        if of is None: of=s.x[mano].copy(); cc=of.mean(0)
        enc=lambda k: 1-.55*np.clip((k-JALA)/7,0,1); kw=dict(tomado=mano.astype(np.int64),xt0=cc+(of-cc)*enc(k)+lleva(k),xt1=cc+(of-cc)*enc(k+1)+lleva(k+1))
    V=np.array([90.,520.,260.])*np.clip((k-JALA+3)/10,0,1); fu=np.linalg.norm(V)*.5+18
    s.t=k/30; s.cuadro(C,U0=V,U1=V,M=M*np.array([1,1,1,fu,fu,fu,1,1]),ns=30 if not j else 44,fps=fps,amort=3.5 if k<SUBE else (2.2 if not j else .5),comp=2.5,dcu=.3,vmax=2600.,choca=k%1==0 and j,pres=0. if j else (-25. if k<0 else -70.),HF=HF,w0=peso(k),w1=peso(k+1),**kw)
    if k>=0: F.append(s.x.astype(np.float32).copy())
    if k%20==0: print(k,round(time.time()-t0,1),'s vel',np.linalg.norm(s.v,axis=1).mean().round(1),flush=True)
pickle.dump(dict(g=g,F=np.array(F),A=A,B=B),open(f'sim/{sal}.pkl','wb')); print('listo')
