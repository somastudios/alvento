"""Renderiza una película por cuadros. uso: peliculas.py nombre parte/partes [paso] ; se puede cortar y seguir."""
import sys,os,pickle,time,math,numpy as np,escena as E,cv2
from malla import puntadas
nom,parte=sys.argv[1],[int(q) for q in sys.argv[2].split('/')]; paso=int(sys.argv[3]) if len(sys.argv)>3 else 1; ESC=float(os.environ.get('ESC',1)); SAL=os.environ.get('SAL','cuadros')
abre=lambda f: pickle.load(open(f'sim/{f}.pkl','rb')); ez=lambda a:(lambda a:a*a*(3-2*a))(min(1,max(0,a))); mz=lambda a,b,t:a+(b-a)*t; mv=lambda a,b,t:tuple(mz(x,y,t) for x,y in zip(a,b))
def cam_orbita(az,D,z,foco,el=0.,x=0.,y=0.): a,e=math.radians(az),math.radians(el); return (x-math.sin(a)*D*math.cos(e),y-math.cos(a)*D*math.cos(e),z+D*math.sin(e)),(x,y,z),foco
def en(F,k): i=int(k); f=k-i; return F[i].astype(float) if f<1e-6 else F[i].astype(float)*(1-f)+F[min(i+1,len(F)-1)].astype(float)*f
class Peli: w,h,m,n,suelo=900,1200,32,1,None; tipo='lado'; luz=.72; sombra=True
def camina(P,tinta):
    P.w,P.h,P.n,P.suelo,P.luz=900,1200,105,0,.95 if tinta=='negro' else .52; a,b=abre('camina_h'),abre('camina_p'); H=E.Ropa(a['g'],tinta,niveles=1); L=E.Ropa(b['g'],tinta,'pants',niveles=1)
    def pose(k): H.pose(a['F'][k].astype(float)); L.pose(b['F'][k].astype(float))
    P.pose=pose; P.ropa=[H,L]; P.cam=lambda k: cam_orbita(-27+3.5*math.sin(2*math.pi*k/105),560,90,94,1.5)
def quieta(P,tinta,cual,niveles=1):
    """Vuelta completa de una prenda, 72 vistas con la misma cámara para poder encimar hoodie y pants."""
    P.w,P.h,P.n,P.suelo,P.luz,P.m=760,1140,72,0,.95 if tinta=='negro' else .52,26; P.sombra=cual=='pants'; a=abre('quieta_h' if cual=='hoodie' else 'quieta_p'); F=a['F'][:36]; F=np.concatenate([F,F[:1]]); R=E.Ropa(a['g'],tinta,cual,niveles=niveles)
    P.pose=lambda k:R.pose(en(F,k/2)); P.ropa=[R]; P.cam=lambda k: cam_orbita(k*5.,560,90,94,1.5); P.sigue=True
def foto(P,tinta,cual):
    """Ocho tomas en alta, cada 45 grados, para cuando la prenda se queda quieta. La primera es la de la tarjeta."""
    quieta(P,tinta,cual,2); p,c,K=P.pose,P.cam,[(68+9*i)%72 for i in range(8)]; P.n=8; P.pose=lambda k:p(K[k]); P.cam=lambda k:c(K[k])
def sopla(P,tinta):
    P.w,P.h,P.n,P.suelo,P.luz=900,1080,96,20,.95 if tinta=='negro' else .52; a=abre('sopla'); H=E.Ropa(a['g'],tinta,niveles=1); P.pose=lambda k:H.pose(en(a['F'],k)); P.ropa=[H]; P.cam=lambda k: cam_orbita(-14,470,118,104,2)
def lente(D,alto,P): return 36*D/(alto*P.w/P.h)      # cuánto alto (cm) cubre el cuadro
PLANO={'capuchaI':(-24,80,.16),'capuchaD':(24,80,.19),'frente':(-34.5,18,.08),'espalda':(34.5,18,0.),'mangaI':(31,-47,.27),'mangaD':(-31,-47,.24),'punoI':(60,66,.36),'punoD':(-60,66,.33),'pretinaF':(-30,-87,.40),'pretinaE':(30,-87,.42),'bolsa':(-34.5,1,.44)}
def desarma(g,x0,T,az0,zc=112.):
    """Las piezas como patrón tendido en el aire (T=0) hasta su lugar alrededor del cuerpo (T=1)."""
    from scipy.spatial.transform import Rotation as Ro, Slerp
    r=np.random.default_rng(11); x=np.zeros_like(x0); G=Ro.from_euler('z',-az0,degrees=True)
    for k,p in enumerate(g.piezas):
        i=slice(g.of[k],g.of[k+1]); u=p.uv; q=u[g.tri[g.triPieza==k]-g.of[k]]; s=np.sign(((q[:,1,0]-q[:,0,0])*(q[:,2,1]-q[:,0,1])-(q[:,1,1]-q[:,0,1])*(q[:,2,0]-q[:,0,0])).sum()); m=(u.min(0)+u.max(0))/2; L=np.c_[s*(u[:,0]-m[0]),np.zeros(len(u)),u[:,1]-m[1]]
        X,Z,de=PLANO[p.nombre]; c0=G.apply([X,-22 if p.nombre=='bolsa' else r.uniform(-9,6),Z])+[0,0,zc]; pm=x0[i].mean(0); lm=L.mean(0); R1=Ro.align_vectors(x0[i]-pm,L-lm)[0]; til=r.uniform(-1,1,3)*[7,9,5]; R0=G*Ro.from_euler('xyz',til+np.array([5*math.sin(3*T+k),6*math.cos(2.4*T+k*2),0]),degrees=True)
        e=min(1,max(0,(T-de*.62)/(1-.44*.62))); e=e*e*e*(e*(6*e-15)+10); loc=(1-e)*(L-lm)+e*R1.inv().apply(x0[i]-pm); loc[:,1]+=(1-e)*(1.5*np.sin(u[:,0]*.085+k*1.7+4*T)+1.2*np.sin(u[:,1]*.07-k+3*T)); R=Slerp([0,1],Ro.concatenate([R0,R1]))(e); c=c0*(1-e)+pm*e; d=c0-[0,0,zc]; c=c+d/(np.linalg.norm(d)+1e-6)*22*math.sin(math.pi*e)
        x[i]=R.apply(loc)+c
    return x
def cosido(P,tinta):
    """Del patrón extendido al hoodie cosido: 72 cuadros que mueve el dedo. Termina donde empieza la vuelta."""
    import copy; E.D.ARRUGA=.42; P.w,P.h,P.n,P.suelo,P.luz,P.mundo=1500,1200,72,None,1.05 if tinta=='negro' else .55,.035; P.tipo='noche'; P.sombra=False; a=abre('cose'); g,Hh=a['g'],a['H']; Fq=abre('quieta_h')['F']; g2=copy.copy(g); g2.pares=np.zeros((0,2),int); g2.tipo=np.zeros(0,'U9'); S=E.Ropa(g2,tinta,niveles=1); W=E.Ropa(g,tinta,niveles=1); P.ropa=[W]; AZ=-22.
    def pose(k):
        T=k/71; q=0. if T<.46 else (30*ez((T-.46)/.24) if T<.70 else 30+82*(((T-.70)/.30)**.8)); suelta=q<28.5
        x=desarma(g,Hh[0].astype(float),T/.46,AZ) if T<.46 else en(Hh,q)
        if T>.84: b=ez((T-.84)/.16); x=x*(1-b)+Fq[int(k-72)%36].astype(float)*b
        for R,v in ((S,suelta),(W,not suelta)):
            for o in R.objetos(): o.hide_render=not v
        (S if suelta else W).pose(x)
    def cam(k): T=k/71; g_=T*T*(3-2*T); w=ez((T-.12)/.80); D=mz(620,430,g_); b=math.sin(math.pi*min(1,T/.44))**2; return cam_orbita(AZ-360*(1-w),D,mz(117,126,g_)+4*b,lente(D,mz(234,150,ez(T/.9))+22*b,P),mz(2,3,g_)+9*math.sin(math.pi*w))   # b abre el cuadro mientras vuelan las piezas
    P.pose=pose; P.cam=cam; P.sigue=True
def espalda(P,tinta):
    """Del frente a la espalda y hasta tocar el relieve, con la luz barriendo las letras."""
    E.D.ARRUGA=.42; P.w,P.h,P.n,P.suelo,P.luz,P.mundo=1500,1200,56,None,1.05 if tinta=='negro' else .55,.035; P.tipo='noche'; P.sombra=False; a=abre('quieta_h'); N=len(a['F']); H=E.Ropa(a['g'],tinta,niveles=2); P.ropa=[H]
    P.pose=lambda k:H.pose(a['F'][k%N].astype(float))
    def cam(k): t=(k+1)/56; g=ez(t/.66); c=ez((t-.40)/.60); D=mz(430,300,c); return cam_orbita(-22+210*g-16*c,D,mz(126,119.5,c),lente(D,mz(150,74,c),P),mz(3,-5,c),x=mz(0,-3,c))
    P.cam=cam; P.sigue=True; P.barre=lambda k: mz(-20,150,ez((k/55-.36)/.60))
def tubo(C,r,lados=10):
    """Tubo a lo largo de una curva 3D: (vértices, triángulos, uv en cm)."""
    n=len(C); t_=np.gradient(C,axis=0); t_/=np.linalg.norm(t_,axis=1)[:,None]; up=np.array([0,.02,1.]); a=np.cross(t_,up); a/=np.linalg.norm(a,axis=1)[:,None]; b=np.cross(a,t_); f=np.linspace(0,2*np.pi,lados,endpoint=False); r=np.broadcast_to(r,(n,)); V=C[:,None]+(np.cos(f)[None,:,None]*a[:,None]+np.sin(f)[None,:,None]*b[:,None])*r[:,None,None]
    I=np.arange(n*lados).reshape(n,lados); J=np.roll(I,-1,1); T=np.vstack([np.c_[I[:-1].ravel(),J[:-1].ravel(),J[1:].ravel()],np.c_[I[:-1].ravel(),J[1:].ravel(),I[1:].ravel()]]); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]; U=np.stack(np.broadcast_arrays(s[:,None],f[None]*r[:,None]),-1).reshape(-1,2); return V.reshape(-1,3),T,U[T]
def caja(a,b):
    a,b=np.array(a,float),np.array(b,float); V=np.array([[x,y,z] for x in (0,1) for y in (0,1) for z in (0,1)])*(b-a)+a; Q=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]; return V,np.array([t for q in Q for t in ((q[0],q[1],q[2]),(q[0],q[2],q[3]))])
def tendedero(P,tinta):
    """Hoodie en el mecate: cada cuadro es más viento; truena una pinza, truena la otra y se va."""
    P.w,P.h,P.n,P.suelo,P.luz,P.sombra=1500,1080,86,None,.95 if tinta=='negro' else .52,False; a=abre('tiende'); g,F=a['g'],a['F']; H=E.Ropa(g,tinta,niveles=1); P.ropa=[H]; A,B,L=a['A'],a['B'],a['L']
    hom=np.array([q[0] for q,t in zip(g.pares,g.tipo) if t=='hombro']+[q[1] for q,t in zip(g.pares,g.tipo) if t=='hombro']); ids=[hom[np.argsort(abs(F[0][hom,0]-s*11.))[:2]] for s in (-1,1)]; sal=(B,A); rest=[F[0][i].mean(0).astype(float)+[0,0,1.2] for i in ids]
    madera=E.liso('madera',(.42,.26,.13),.62,.25,.0,(1,1,1),.05,1.6,(.25,3.,1),.35); metal=E.liso('metal',(.55,.55,.56),.35,.6); mec=E.liso('mecate',(.50,.43,.32),.8,.15,.3,(1,.95,.85),.12,1.5,(1.4,6.,1),.35)
    pz=[]
    for s in (0,1):
        W=[caja((-.55,-1.05,-3.9),(.55,-.25,3.1)),caja((-.55,.25,-3.9),(.55,1.05,3.1)),caja((-.75,-1.2,.15),(.75,1.2,.65))]; V=np.vstack([w[0] for w in W]); T=np.vstack([w[1]+8*i for i,w in enumerate(W)]); o=E.objeto(f'pinza{s}',V,T,{'cm':V[T][...,[0,2]]*[1,1]},[madera,metal],np.r_[np.zeros(24,int),np.ones(12,int)],suave=False); pz.append((o,V))
    q=np.linspace(-1,1,161); cu=o_c=None; V0,T0,U0=tubo(np.c_[q*520,q*0,q*0+L],.34); cu=E.objeto('mecate',V0,T0,{'cm':U0},[mec])
    from scipy.spatial.transform import Rotation as Ro
    def pose(k):
        H.pose(en(F,k)); pt=[]
        for s in (0,1):
            u=(k-sal[s])/30.
            if u<=0: p=en(F,min(k,sal[s]-1))[ids[s]].mean(0)+[0,0,1.2]; R=Ro.from_euler('xyz',[min(1,k/A)*-28,math.sin(k*.8+s)*4*min(1,k/A),0],degrees=True); c=p
            else:   # la pinza salta y el mecate se queda vibrando
                p0=en(F,sal[s]-1)[ids[s]].mean(0)+[0,0,1.2]; z=math.exp(-5.5*u)*math.cos(34*u+s); p=np.array([(-13,13)[s],0,L+4.])+(p0-[(-13,13)[s],0,L+4.])*z; c=p0+np.array([(-60,90)[s],210,330])*u+np.array([0,0,-490])*u*u; R=Ro.from_euler('xyz',[-28-900*u,500*u,300*u],degrees=True)
            pt.append(p); o,V=pz[s]; E.mueve(o,R.apply(V)+c)
        x=q*520; za=np.interp(x,[-520,pt[0][0],pt[1][0],520],[L+26,pt[0][2],pt[1][2],L+26]); ya=np.interp(x,[-520,pt[0][0],pt[1][0],520],[0,pt[0][1],pt[1][1],0]); f=min(1,k/A); vib=np.sin(x*.045+k*1.1)*.9*f*np.minimum(1,np.abs(np.abs(x)-13)/60); E.mueve(cu,tubo(np.c_[x,ya+vib,za-np.where(np.abs(x)>14,(1-((np.abs(x)-14)/506*2-1)**2)*4,0)],.34)[0])
    P.pose=pose; P.cam=lambda k: cam_orbita(-34,620,L-36,lente(620,150,P),-2.,x=-33,y=-6); P.movil=lambda k: k>=14
def bandera(P,_=None):
    """Bandera clara para imprimirle un nombre; guarda la malla proyectada de cada cuadro."""
    import json,gzip; from malla import Fina; from bpy_extras.object_utils import world_to_camera_view; from mathutils import Vector
    P.w,P.h,P.suelo,P.luz,P.sombra=1400,900,None,float(os.environ.get('LUZ','1.6')),False; P.tipo='bandera'; a=abre('bandera'); g,F=a['g'],a['F']; P.n=len(F); f=Fina(g,1,grosor=np.array([.42])); m=E.felpa('bandera','hueso',None,micro=1.1); V=f.vertices(np.c_[g.uv,np.zeros(len(g.uv))]); o=E.objeto('bandera',V,f.tri,{'cm':f.uvs,'atlas':f.uvs*0},[m]); hilos=[]
    for c in ([(0,1.1),(a['A'],1.1)],[(0,a['B']-1.1),(a['A'],a['B']-1.1)],[(a['A']-1.1,0),(a['A']-1.1,a['B'])],[(a['A']-1.8,0),(a['A']-1.8,a['B'])]): u,h,T=puntadas(np.array(c,float),.7,.5,.07,.08); hilos.append((E.objeto('h',np.zeros((len(u),3)),T,{'cm':u[T]},[E.liso('hb',(.50,.47,.42),.6,.3)]),f.ubica('manta',u),h))
    z=np.linspace(-90,82,60); Va,Ta,Ua=tubo(np.c_[z*0-2.2,z*0,z],1.7,20); E.objeto('asta',Va,Ta,{'cm':Ua},[E.liso('asta',(.30,.31,.33),.32,.6)]); th=np.linspace(0,np.pi,14); bo=np.c_[2.6*np.sin(th)]*1.; Vb,Tb,Ub=tubo(np.c_[th*0-2.2,th*0,84.5-2.6*np.cos(th)],np.maximum(2.6*np.sin(th),.02),20); E.objeto('bola',Vb,Tb,{'cm':Ub},[E.liso('bola',(.30,.31,.33),.25,.7)])
    def pose(k):
        E.mueve(o,f.vertices(en(F,k)))
        for q,ub,h in hilos: E.mueve(q,f.monta(ub,h))
    P.pose=pose; P.ropa=[]; P.cam=lambda k: cam_orbita(-9,560,33,lente(560,122,P),1.5,x=74); nx,ny=48,24; X,Y=np.meshgrid(np.linspace(.4,a['A']-.4,nx+1),np.linspace(.4,a['B']-.4,ny+1)); ub=f.ubica('manta',np.c_[X.ravel(),Y.ravel()])
    def malla(cam):   # x, y (0..1) y profundidad en la vista de la cámara
        s=E.bpy.context.scene; r=[]
        for k in range(P.n): f.vertices(en(F,k)); c=np.array([world_to_camera_view(s,cam,Vector(q)) for q in f.monta(ub,np.full(X.size,.02))]); r.append(np.rint(np.c_[c[:,0]*6000+1500,(1-c[:,1])*6000+1500,(c[:,2]-420)*20]).clip(0,65535).astype(np.uint16))
        r=np.array(r); d=np.diff(r.astype(np.int32),axis=0,prepend=0).astype(np.uint16); os.makedirs('web',exist_ok=True); b=d.transpose(2,0,1).tobytes(); b=bytes(np.frombuffer(b,np.uint8)[0::2])+bytes(np.frombuffer(b,np.uint8)[1::2]); open('web/bandera.malla','wb').write(gzip.compress(b,9)); print('malla',r.shape,round(os.path.getsize('web/bandera.malla')/1024),'KB')
    P.alListo=malla
def manta_(P,modo):
    """Intro: felpa negra con el wordmark inflándose letra por letra; después alguien la arranca."""
    import detalles as D, shapely; from malla import Fina; from scipy.spatial import cKDTree; from scipy.sparse import diags
    P.w,P.h,P.sombra=(1280,720,False) if modo=='h' else (720,1440,False); a=abre('manta_'+modo); g=a['g']; F=a['F']; an=172. if modo=='h' else 170.
    f=Fina(g,1,grosor=np.array([.5])); m=E.felpa('manta','negro',None,micro=1.3,trama=1.); V=f.vertices(np.c_[g.uv,np.zeros(len(g.uv))]); o=E.objeto('manta',V,f.tri,{'cm':f.uvs,'atlas':f.uvs*0},[m])
    n=60; q=np.linspace(-1500,1500,n+1); X,Y=np.meshgrid(q,q); I=np.arange((n+1)**2).reshape(n+1,n+1); A_,B_,C_,D_1=I[:-1,:-1].ravel(),I[:-1,1:].ravel(),I[1:,1:].ravel(),I[1:,:-1].ravel(); Tp=np.vstack([np.c_[A_,B_,C_],np.c_[A_,C_,D_1]]); Vp=np.c_[X.ravel(),Y.ravel(),np.full(X.size,-2.5)]; piso=E.objeto('piso',Vp,Tp,{'cm':Vp[Tp][...,:2],'atlas':np.zeros((len(Tp),3,2))},[m])
    fo,U,h,T,bo=D.inflada(an); ub=f.ubica('manta',U); L=E.objeto('letras',np.zeros((len(U),3)),T,{'cm':U[T]/6.},[E.liso('letras',(.046,.052,.062),.25,.62,.0,(1,1,1),.040,.36,(1.3,.8,1),.16)]); print('letras',len(U),len(T),'alto',round(h.max(),2),flush=True)
    # el estampado no deja que la tela se arrugue debajo: ahí la tela sigue una versión alisada de sí misma
    uv=g.uv; d=shapely.distance(fo,shapely.points(uv)); w=1-np.clip((d-1.5)/9,0,1); w=(w*w*(3-2*w))[:,None]; M=cKDTree(uv).sparse_distance_matrix(cKDTree(uv),22.,output_type='coo_matrix').tocsr(); M.data=np.exp(-M.data**2/(2*8.5**2)); M=M+diags(np.ones(len(uv))); M=diags(1/np.asarray(M.sum(1)).ravel())@M
    x=(U[:,0]+an/2)/an; P.ropa=[]; filo=1-np.exp(-bo/.10)
    def forma(k):
        y=en(F,min(k,len(F)-1.01)); y=y*(1-w)+(M@y)*w; c=f.vertices(y); u=np.clip((k-4-x*21)/13,0,1); s_=1+2.9*(u-1)**3+1.9*(u-1)**2; return c,f.monta(ub,h*np.maximum(s_,0)+filo*(.07+.12*np.minimum(u*4,1))-.02)
    def pose(k):
        for ob,v in zip((o,L),forma(k)): E.mueve(ob,v)
        piso.hide_render=k>=50
    P.pose=pose; P.movil=lambda k: k>=56; lar=214. if modo=='h' else 194.; D_=430.; foco=36*D_/lar if modo=='h' else 36*D_/(lar*P.h/P.w)
    e0,a0,z0,ca,cb=(40,-26,.36,(-52,0,1),(36,4,1)) if modo=='h' else (56,-22,.50,(-34,-2,1),(26,4,1))
    def cam(k):
        t=ez((k-12)/32); s=ez(k/26); z=mz(z0,1.,t)*(1-.018*math.sin(min(max(0,k-44)/9,1.5))); d=D_*z; e=math.radians(min(mz(e0,90,t),89.95)); a_=math.radians(mz(a0,0,t)); c=mv(mv(ca,cb,s),(0,0,0),t); return (c[0]+math.sin(a_)*d*math.cos(e),c[1]-math.cos(a_)*d*math.cos(e),c[2]+d*math.sin(e)),c,foco
    P.cam=cam; P.tipo='rasante'; P.n=78; P.m=24; P.mundo=.12
def captura(k):
    """Las posiciones de todo lo que se mueve en el instante k, sin tocar la escena."""
    r={}; real=E.mueve; E.mueve=lambda o,V: r.__setitem__(o,np.array(V,np.float32)); P.pose(k); E.mueve=real; return r
P=Peli()
s=E.limpia(int(Peli.w),int(Peli.h),Peli.m)
d={'camina':lambda q:camina(P,q[0]),'giro':lambda q:quieta(P,q[1],q[0]),'foto':lambda q:foto(P,q[1],q[0]),'sopla':lambda q:sopla(P,q[0]),'espalda':lambda q:espalda(P,q[0]),'cosido':lambda q:cosido(P,q[0]),'tendedero':lambda q:tendedero(P,q[0]),'bandera':lambda q:bandera(P),'manta':lambda q:manta_(P,q[0])}; q=nom.split('_'); d[q[0]](q[1:])
W,H=int(P.w*ESC/2)*2,int(P.h*ESC/2)*2; s.render.resolution_x,s.render.resolution_y=W,H; s.cycles.samples=int(os.environ.get('MUESTRAS',P.m))
p0,p1,f=P.cam(0); cam=E.camara(p0,p1,f); luces=E.estudio(P.luz,tipo=P.tipo) if P.tipo!='rasante' else []
if P.tipo=='rasante':
    k=1e4*float(os.environ.get('LUZ',1)); luces=[E.luz((-330,60,92),(0,0,0),30,430*k,(1,.965,.92),210,'filo'),E.luz((150,330,150),(0,0,0),240,42*k,(.86,.92,1),40,'contra'),E.luz((0,-60,420),(0,0,0),260,7*k,(1,1,1),260,'aire')]
E.bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value=getattr(P,'mundo',.35)
base=[(np.array(l.location),l) for l in luces]; os.makedirs(f'{SAL}/{nom}',exist_ok=True); from mathutils import Vector
E.bpy.context.view_layer.update()
if hasattr(P,'alListo') and parte[0]==0 and paso==1: P.alListo(cam)
idx=list(range(0,P.n,paso)); idx=idx[parte[0]::parte[1]]; t0=time.time(); hechos=0
for k in idx:
    r=f'{SAL}/{nom}/{k:04d}.png'
    if os.path.exists(r): continue
    P.pose(k); p,c,f=P.cam(k); cam.location=p; cam.data.lens=f
    if P.tipo=='rasante' and abs(p[0])+abs(p[1]-c[1])<2.: cam.rotation_euler=(0,0,0)
    else: E.mira(cam,c)
    if getattr(P,'sigue',False):   # el estudio gira con la cámara: es la prenda la que da la vuelta
        a=math.atan2(-(p[0]-c[0]),-(p[1]-c[1])); b=math.radians(P.barre(k)) if hasattr(P,'barre') else 0.
        for i,(l0,l) in enumerate(base): g=-a+(b if i==0 else 0); l.location=(l0[0]*math.cos(g)-l0[1]*math.sin(g),l0[0]*math.sin(g)+l0[1]*math.cos(g),l0[2]); E.mira(l,(0,0,115))
    if P.tipo=='rasante': g=math.radians(mz(-38,22,ez(k/54))); l0,l=base[0]; l.location=(l0[0]*math.cos(g)-l0[1]*math.sin(g),l0[0]*math.sin(g)+l0[1]*math.cos(g),l0[2]); E.mira(l,(0,0,0))
    par=None
    if hasattr(P,'movil') and P.movil(k): A=captura(k); B=captura(min(k+1,P.n-1.01) if nom.startswith('tende') else k+1); par=[(o,A[o],B[o]) for o in A]
    if par:   # obturador abierto: cada punto viaja en línea recta entre dos instantes y Blender integra el camino
        s.render.use_motion_blur=True; s.render.motion_blur_shutter=.62; s.render.motion_blur_position='START'
        for ob,va,vb in par: E.viaja(ob,va,vb)
        s.frame_set(1)
    tmp=f'{SAL}/{nom}/_{k:04d}.png'; nb=P.borra(k) if hasattr(P,'borra') else 1; s.cycles.samples=max(8,int(int(os.environ.get('MUESTRAS',P.m))*(1.7 if par else 1))//(1 if nb==1 else 3)); suma=0
    for i in range(nb):   # obturador abierto: varios instantes del mismo cuadro, promediados
        if i: P.pose(min(k+i*.13,P.n-1.01))
        E.dispara(tmp); j=cv2.imread(tmp,-1).astype(np.float32); j[...,:3]*=j[...,3:]/255; suma=suma+j/nb
    if par and suma[...,3].min()<254:
        s0=suma[...,3]; bor=cv2.GaussianBlur(((s0>3)&(s0<252)).astype(np.float32),(0,0),9*ESC); q=np.clip(bor*4,0,1)[...,None]; suma=suma*(1-q)+cv2.GaussianBlur(suma,(0,0),4.5*ESC)*q
    im=np.dstack([suma[...,:3]*255/np.maximum(suma[...,3:],1e-3),suma[...,3]]).clip(0,255); im=(im+.5).astype(np.uint8) if nb>1 or par else cv2.imread(tmp,-1)
    if P.sombra and P.suelo is not None:
        bpy_up=None; sh=np.clip(E.sombra_piso(P.ropa,cam,P.suelo,W,H)*.55,0,1)*255; a=im[...,3].astype(np.float32); col=np.array([30,40,52],np.float32); at=a+sh*(1-a/255); rgb=(im[...,:3].astype(np.float32)*a[...,None]+col*(sh*(1-a/255))[...,None])/np.maximum(at,1e-3)[...,None]; im=np.dstack([np.clip(rgb+.5,0,255),np.clip(at+.5,0,255)]).astype(np.uint8)
    cv2.imwrite(r,im,[cv2.IMWRITE_PNG_COMPRESSION,3]); os.unlink(tmp); hechos+=1
    if hechos%5==1: print(nom,k,round((time.time()-t0)/hechos,1),'s por cuadro',flush=True)
print('fin',nom,parte,hechos,round(time.time()-t0),'s',flush=True)
