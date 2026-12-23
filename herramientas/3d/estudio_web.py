"""La curva de color y la luz del estudio en números, para el sombreador de la página."""
import numpy as np,json,re,ast
x,y=np.load('agx.npy').T; n=128; t=(np.arange(n)+.5)/n; c=np.interp(t*15-12,x,y); curva=''.join(f'{int(round(v*255)):02x}' for v in np.clip(c,0,1))
# las cuatro luces de escena.estudio(tipo='suave'), vistas desde el centro de la prenda
L=[((-330,-230,270),(0,0,112),230,260,330e4,(1,.985,.965)),((330,-260,150),(0,0,112),260,260,26e4,(.95,.97,1)),((230,250,250),(0,0,125),130,220,130e4,(.95,.97,1)),((-150,240,280),(0,0,130),160,140,90e4,(1,.98,.95))]
rng=np.random.default_rng(1); d=rng.normal(size=(4000,3)); d/=np.linalg.norm(d,axis=1,keepdims=True); E=np.full(len(d),.35*(.8+.76+.72)/3); c0=np.array([0,0,112.])
for p,h,a,b,w,col in L:
    p=np.array(p,float); f=np.array(h,float)-p; f/=np.linalg.norm(f); u=np.cross(f,[0,0,1.]); u/=np.linalg.norm(u); v=np.cross(u,f); s=(np.arange(12)+.5)/12-.5; S=p+(s[:,None,None]*a*u+s[None,:,None]*b*v).reshape(-1,3); r=c0-S; D=np.linalg.norm(r,axis=1); r/=D[:,None]; k=w/(np.pi*a*b)*np.clip(r@f,0,None)/D**2*(a*b/144)/np.pi*np.mean(col); E+=(np.clip(-(d@r.T),0,None)*k).sum(1)
X,Y,Z=d.T; B=np.c_[np.ones(len(d)),Y,Z,X,X*Y,Y*Z,3*Z*Z-1,X*Z,X*X-Y*Y]; q,*_=np.linalg.lstsq(B,E,rcond=None); print('luz libre',E.min().round(3),E.max().round(3),'error',np.abs(B@q-E).mean().round(3)); 
json.dump(dict(curva=curva,luz=[round(float(v),4) for v in q]),open('../../fuente/tienda/estudio.json','w'),separators=(',',':')); print([round(float(v),3) for v in q])
