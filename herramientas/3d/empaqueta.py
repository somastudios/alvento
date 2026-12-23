"""Arma los archivos de la página: malla, viento, costuras, luz horneada y estampados. uso: empaqueta.py hoodie|pants web/h.pkl horno/h destino"""
import sys,pickle,json,gzip,glob,os,numpy as np,cv2,math
from PIL import Image
import detalles as D, shapely
from atlas import acomoda
from malla import largo
def tapamuescas(g,nom):
    """La bolsa sale recortada de la malla del frente: donde faltó un triángulo, la orilla quedó mordida."""
    k=g.ix[nom]
    for _ in range(4):
        T=g.tri[g.triPieza==k]; U=g.uv; p,q=U[T[:,1]]-U[T[:,0]],U[T[:,2]]-U[T[:,0]]; s=np.sign((p[:,0]*q[:,1]-p[:,1]*q[:,0]).sum()); n={}
        for x in T:
            for i,j in ((0,1),(1,2),(2,0)): n[(x[i],x[j])]=1
        sig={i:j for i,j in n if (j,i) not in n}; mas=[]
        for i,j in sig.items():
            o=sig[j]; u,v=U[j]-U[i],U[o]-U[j]; c=(u[0]*v[1]-u[1]*v[0])*s
            if c<-.05*np.hypot(*u)*np.hypot(*v) and np.hypot(*(U[o]-U[i]))<4.5: mas.append((i,o,j)); break
        if not mas: break
        g.tri=np.vstack([g.tri,mas]); g.triPieza=np.r_[g.triPieza,[k]*len(mas)]; print(nom,'muesca tapada en',U[mas[0][2]].round(1))
tipo,ent,hor,dest=sys.argv[1:5]; a=pickle.load(open(ent,'rb')); g,w,C,coef=a['g'],a['w'],a['C'],a['coef']; (tapamuescas(g,'bolsa') if tipo=='hoodie' else None); lug,W,H=acomoda(g); L=np.array([lug[k] for k in range(len(g.piezas))])
MODOS=[0,1,2,3]+([5,6] if C.shape[1]>6 else []); N=len(C); cab=dict(tipo=tipo,W=W,H=H,n=N,nu=len(g.uv),nt=len(g.tri),nm=len(MODOS)); blo=[]
def zz(x): x=np.asarray(x).astype(np.int64); return np.where(x<0,-2*x-1,2*x)
def mete(nom,x,bits,delta=True):
    """Diferencias entre vecinos, con los bytes altos y bajos por separado: así gzip las aprieta mucho más."""
    x=np.asarray(x).astype(np.int64).reshape(len(x),-1); d=np.diff(x,axis=0,prepend=0) if delta else x; m=1<<(bits-1); assert abs(x).max()<m,(nom,abs(x).max()); d=(d+m)%(2*m)-m; q=zz(d); c=q.T.ravel(); b=c.astype(np.uint8).tobytes() if bits==8 else (c&255).astype(np.uint8).tobytes()+(c>>8).astype(np.uint8).tobytes(); cab.setdefault('b',[]).append([nom,bits,x.shape[0],x.shape[1],int(delta)]); blo.append(b)
P=C[:,0]; cen=(P.min(0)+P.max(0))/2; q=q0=.0025; cab['cen']=cen.round(3).tolist(); cab['q']=q; cab['uq']=150; mete('p',np.rint((P-cen)/q),16)
mo=C[:,1:][:,MODOS]; esc=np.abs(mo).max((0,2))/127; cab['me']=[round(float(e),6) for e in esc]; mete('m',np.rint(mo/esc[None,:,None]).reshape(N,-1),8,False)
uv=g.uv+L[g.pieza]; mete('u',np.rint(uv*150),16); mete('w',w,16); T=g.tri[np.lexsort((g.tri.min(1),g.triPieza))]; T=np.array([np.roll(t,-t.argmin()) for t in T]); mete('t',np.c_[T[:,0],T[:,1]-T[:,0],T[:,2]-T[:,0]]*1,16)
if tipo=='hoodie':   # para el armado: de la pieza tendida (orientada hacia quien mira) a su lugar en la prenda
    from scipy.spatial.transform import Rotation as Ro
    from medio import media,curva,estira
    x0=P[w]; cab['ar']=[]; HM=np.zeros((len(g.uv),3)); marco={}
    for k,pz in enumerate(g.piezas):
        i=slice(g.of[k],g.of[k+1]); u=pz.uv; t_=g.tri[g.triPieza==k]-g.of[k]; q3=u[t_]; s=np.sign(((q3[:,1,0]-q3[:,0,0])*(q3[:,2,1]-q3[:,0,1])-(q3[:,1,1]-q3[:,0,1])*(q3[:,2,0]-q3[:,0,0])).sum()); m_=(u.min(0)+u.max(0))/2
        if pz.nombre=='bolsa': m_,pm,lm,R1,HF=marco['frente']; Lq=np.c_[s*(u[:,0]-m_[0]),np.zeros(len(u)),u[:,1]-m_[1]]; HM[i]=HF[pz.base]   # la bolsa viaja pegada al frente
        else:
            Lq=np.c_[s*(u[:,0]-m_[0]),np.zeros(len(u)),u[:,1]-m_[1]]; pm=x0[i].mean(0); lm=Lq.mean(0); R1=Ro.align_vectors(x0[i]-pm,Lq-lm)[0]; Sq=R1.inv().apply(x0[i]-pm); HM[i],an_=media(Lq-lm,Sq,t_); marco[pz.nombre]=(m_,pm,lm,R1,HM[i])
            print(pz.nombre.ljust(10),'giro máx',round(float(an_.max())),'estirón con y sin figura media',[(round(float(np.percentile(estira(Lq,curva(Lq-lm,HM[i],Sq,e),t_),1)),2),round(float(np.percentile(estira(Lq,(Lq-lm)*(1-e)+Sq*e,t_),1)),2)) for e in (.25,.5,.75)])
        cab['ar'].append([round(float(v),4) for v in (s*(m_[0]+lug[k][0])+lm[0],m_[1]+lug[k][1]+lm[2],s,*pm,*R1.as_quat())])
    cab['qh']=.02; mete('h',np.rint(HM/.02),16)
gros={'puno':.62,'pretina':.66,'capucha':.78,'cintura':.8}; cab['pz']=[[n,int(g.of[i]),int(g.of[i+1]),next((v for k,v in gros.items() if n.startswith(k)),.42),1 if n.startswith(('puno','pretina')) else 2 if n.startswith('cintura') else 0]+[round(float(v),3) for v in lug[i]] for i,n in enumerate(g.nombres)]
co=coef[:,:4]; ec=np.abs(co).max(); cab['ce']=round(float(ec/127),6); cab['nc']=len(co); mete('c',np.rint(co/ec*127),8)
# costuras: 0 surco, 1 hilera de puntadas, 2 vivo claro, 3 orilla de la bolsa
def simple(c,t=.02):
    l=shapely.simplify(shapely.LineString(c),t); return np.array(l.coords)
cur=[]
for k,p in enumerate(g.piezas):
    for nb,c in D.bordes(p).items():
        if nb in D.COS or (nb in('bajo','puno') and not p.nombre.startswith(('del','tra'))) or nb=='union': cur.append((0,k,np.asarray(c)))
    if p.nombre=='bolsa': e=np.array(p.esquinas,float); cur+=[(3,k,np.array([e[i],e[j]])) for i,j in ((0,1),(1,2),(5,0))]
for n,c in D.hiladas(g): cur.append((1,g.ix[n],np.asarray(c)))
if tipo=='pants':
    for n,c in D.contornos(g): cur.append((2,g.ix[n],np.asarray(c)))
for q in a.get('tub',[]):
    if q['m']==3: [cur.append((5,int(k),q['U'][q['K']==k])) for k in np.unique(q['K'])]
    if q['c']: c_=q['U'].mean(0); cur.append((4,int(q['K'][0]),np.array([c_-[.46,0],c_+[.46,0]])))
pts=[];cab['cu']=[]
for t,k,c in cur: s=simple(c)+lug[k]; cab['cu'].append([t,len(s)]); pts.append(s)
# abajo de la bolsa el frente no se ve: su orilla en el frente no lleva surco
mete('k',np.rint(np.vstack(pts)*150),16)
if a.get('tub'):   # línea central de cordones, puntas y ojales
    cab['tu']=[[len(q['r']),q['m'],q['c'],[round(float(v)*(1.22 if q['m']==3 else 1.),3) for v in q['r']]] for q in a['tub']]; Lc=np.concatenate([q['L'] for q in a['tub']]); sel=[0]+[1+m for m in MODOS]; Lc=Lc[:,sel]; Lc[:,0]-=cen; mete('l',np.rint(Lc/q0).reshape(len(Lc),-1),16); mete('v',np.rint(np.concatenate([q['U']+L[q['K']] for q in a['tub']])*150),16)
# estampados como distancia a la orilla
def sdf(f,x0,y0,x1,y1,px,rango):
    nx,ny=int((x1-x0)*px),int((y1-y0)*px); X,Y=np.meshgrid(x0+(np.arange(nx)+.5)/px,y0+(np.arange(ny)+.5)/px); q=shapely.points(X.ravel(),Y.ravel()); shapely.prepare(f); den=shapely.contains(f,q); d=shapely.distance(f.boundary,q); d=np.where(den,d,-d).reshape(ny,nx); return np.clip(d/rango*127+128,0,255).astype(np.uint8)
ma=[];hojas=[]
def marca(nom,f,pieza,px,rango,m=.6):
    x0,y0,x1,y1=f.bounds; x0-=m;y0-=m;x1+=m;y1+=m; i=sdf(f,x0,y0,x1,y1,px,rango); k=g.ix[pieza]; hojas.append(i); ma.append([nom,round(x0+lug[k][0],3),round(y0+lug[k][1],3),round(x1+lug[k][0],3),round(y1+lug[k][1],3),rango,0,0,i.shape[1],i.shape[0]])
if tipo=='hoodie': marca('estampa',D.estampa()[0],'espalda',18,.42); marca('emblema',D.emblema()[0],'frente',40,.36,.4)
else: marca('bordado',D.bordado()[0],'delI',46,.12,.4)
AW=max(i.shape[1] for i in hojas); y=0
for m_,i in zip(ma,hojas): m_[6],m_[7]=0,y; y+=i.shape[0]+4
A=np.zeros((y,AW),np.uint8)
for m_,i in zip(ma,hojas): A[m_[7]:m_[7]+i.shape[0],:i.shape[1]]=i
cab['ma']=ma; cab['mw']=[AW,y]; Image.fromarray(A).save(f'{dest}/{tipo}-marca.webp',lossless=False,quality=88,method=6)
# luz: serie de Fourier en el ángulo de giro
r={}; 
for f in glob.glob(hor+'.[0-9]'): z=pickle.load(open(f,'rb')); r.update(z['r']); PC=z['PC']; assert (z['W'],z['H'])==(W,H),'atlas distinto'
NA=len([1 for k in r if k[0]=='f']); an=np.arange(NA)*2*np.pi/NA; M=4
def serie(c,m_):
    E=np.stack([r[(c,k)] for k in range(NA)]); hay=(E.max(0)>0)
    def suave(I,s): b=cv2.GaussianBlur(np.where(hay,I,0).astype(np.float32),(0,0),s); n=cv2.GaussianBlur(hay.astype(np.float32),(0,0),s); return np.where(n>1e-3,b/np.maximum(n,1e-3),0)
    a0=suave(E.mean(0),.8); R=[a0]
    for m in range(1,m_+1): R+=[suave((E*np.cos(m*an)[:,None,None]).mean(0)*2,1.),suave((E*np.sin(m*an)[:,None,None]).mean(0)*2,1.)]
    d=np.stack([r[(c+'d',k)] for k in range(0,NA,4)]).mean(0); t=np.stack([r[(c,k)] for k in range(0,NA,4)]).mean(0); R.append(suave(d,1.)/np.maximum(suave(t,1.),1e-6)); rec=R[0]+sum(R[2*m-1]*np.cos(m*an[1])+R[2*m]*np.sin(m*an[1]) for m in range(1,m_+1)); e=np.abs(rec-suave(E[1],.8))[hay]/np.percentile(E[:,hay],90); print(c,'fuera de serie, error p50/p95',np.percentile(e,[50,95]).round(4)); return R,hay
Rf,hf=serie('f',M); Rd,hd=serie('d',2)
if tipo=='hoodie':   # debajo de la bolsa el frente quedó a oscuras; en el armado se ve antes de que llegue la bolsa
    sc=Rf[0].shape[1]/W; Ms=np.zeros(Rf[0].shape,np.uint8); cv2.fillPoly(Ms,[np.rint((np.array(g.piezas[g.ix['bolsa']].esquinas,float)+lug[g.ix['frente']])*sc).astype(np.int32)],1); d_=cv2.distanceTransform(Ms,cv2.DIST_L2,5)/sc; f_=cv2.distanceTransform(1-Ms,cv2.DIST_L2,5)/sc; val=((f_>1.)&hf).astype(np.float32); print('luz bajo la bolsa',round(float(np.median(Rf[0][(d_>2)])/np.median(Rf[0][(f_>1)&(f_<4)&hf])),3))
    k_=np.clip((d_-.5)/.7,0,1)
    for q in Rf: b=cv2.GaussianBlur(np.where(val>0,q,0).astype(np.float32),(0,0),4*sc); n=cv2.GaussianBlur(val,(0,0),4*sc); q[:]=q*(1-k_)+(b/np.maximum(n,1e-6))*k_
_=0; mx=float(np.percentile(Rf[0][hf],99.5)); TW,TH=int(W*1.25)*2,int(H*1.25)*2; cab['em']=round(mx*1.25,5)
def rell(I,hay):   # las orillas se extienden para que el filtro no jale el vacío
    I=I.astype(np.float32).copy(); h_=hay.astype(np.float32); k=np.ones((3,3),np.float32)
    for _ in range(10): b=cv2.filter2D(I*h_,-1,k); n=cv2.filter2D(h_,-1,k); nue=(h_==0)&(n>0); I[nue]=(b/np.maximum(n,1e-6))[nue]; h_[nue]=1
    I[h_==0]=np.median(I[hay]); return I
def ficha(I,hay,w_,h_,f): return np.clip(f(cv2.resize(rell(I,hay),(w_,h_),interpolation=cv2.INTER_AREA)),0,1)*255
def lote(R,hay,w_,h_):
    a0=np.maximum(R[0],1e-6); s=[ficha(R[0],hay,w_,h_,lambda v:np.sqrt(np.clip(v/mx/1.25,0,1)))]
    T=[q/a0 for q in R[1:-1]]; e=[round(max(.25,float(np.percentile(np.abs(q[hay]),99.7))),3) for q in T]   # cada término usa toda la escala: menos escalones
    s+=[ficha(q,hay,w_,h_,lambda v,k=k:v/(2*k)+.5) for q,k in zip(T,e)]; s.append(ficha(R[-1],hay,w_,h_,lambda v:v)); return s,e
A,cab['le']=lote(Rf,hf,TW,TH); B,cab['ld']=lote(Rd,hd,TW//2,TH//2); G=np.full((TH*3,TW*4),128,np.uint8)
for i,t in enumerate(A): y,x=divmod(i,4); G[y*TH:(y+1)*TH,x*TW:(x+1)*TW]=np.rint(t)
for i,t in enumerate(B): x=2*TW+(i%4)*(TW//2); y=2*TH+(i//4)*(TH//2); G[y:y+TH//2,x:x+TW//2]=np.rint(t)
cab['lz']=[TW,TH]; Image.fromarray(G).save(f'{dest}/{tipo}-luz.webp',quality=86,method=6); print('luz',G.shape,'máx',round(mx,4))
c=json.dumps(cab,separators=(',',':')).encode(); c+=b' '*(-len(c)%4); z=gzip.compress(len(c).to_bytes(4,'little')+c+b''.join(blo),9,mtime=0); open(f'{dest}/{tipo}.malla','wb').write(z)
for f in (f'{tipo}.malla',f'{tipo}-luz.webp',f'{tipo}-marca.webp'): print(f,round(os.path.getsize(f'{dest}/{f}')/1024,1),'KB',end='  ')
print()
