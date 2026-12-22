"""Simulador de tela por posiciones (XPBD, muchos pasos chicos). Todo en cm, g y s."""
import numpy as np, math
from numba import njit
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra

# ── Cuerpo invisible: cápsulas cónicas unidas suavemente ────────────────────
def cuerpo(brazo=26., codo=12., piernas=5., brazoD=None, frenteI=4., frenteD=4., pasoI=0., pasoD=0., rodI=4., rodD=4., cabeza=0., aire=1., codoD=None, cadera=0., torso=0., lado=0., inclina=0., dx=0., dz=0., abajo=False, cruza=0.):
    """Forma de relleno. cabeza 0: horma baja de foto de producto. cabeza 1: persona con la capucha puesta.
    Ángulos en grados. brazo: apertura desde la vertical. frente: brazo hacia adelante. paso: muslo hacia adelante.
    abajo: solo cadera y piernas, a la medida de los pants."""
    R=math.radians; C=[]; q=aire
    def c(a,ra,b,rb,sy=1.): C.append([*a,ra,*b,rb,sy])
    if not abajo:
        c((0,0,81+cadera),24.2*q,(0,0,93+cadera),21.4*q,2.); c((0,0,101),19.6*q,(0,-.6,124),20.8*q,1.76)
        c((0,.6,143.5),6.8,(17,0,137.),6.8); c((0,.6,143.5),6.8,(-17,0,137.),6.8)
        k=cabeza; m=lambda a,b: a*(1-k)+b*k
        c((0,1.2,143),7.4,(0,m(1.8,.4),150),m(8.2,7.2),1.18)
        c((0,m(5.5,.4),m(151.,159.5)),m(9.4,9.6),(0,m(7.5,-.8),m(156.,166.)),m(10.2,10.2),m(1.,.88))
        for s,b_,f,cd in ((1,brazo,frenteI,codo),(-1,brazo if brazoD is None else brazoD,frenteD,codo if codoD is None else codoD)):
            S=np.array([18.*s,0,136.5]); d=np.array([s*math.sin(R(b_))*math.cos(R(f)),-math.sin(R(f)),-math.cos(R(b_))*math.cos(R(f))]); d/=np.linalg.norm(d)
            k_=S+d*30; bb=max(b_-cd*.5,0)-cruza; ff=f+cd; e=np.array([s*math.sin(R(bb))*math.cos(R(ff)),-math.sin(R(ff)),-math.cos(R(bb))*math.cos(R(ff))]); e/=np.linalg.norm(e); m_=k_+e*24
            c(S,6.8*q,k_,6.3*q); c(k_,6.*q,m_,4.); c(m_,3.95,m_+e*7,3.7); c(m_+e*7,3.,m_+e*18,2.7)
        T0=len(C)
        for s,p in ((1,pasoI),(-1,pasoD)):   # los muslos empujan la pretina
            H=np.array([9.8*s,0,87.]); d=np.array([s*math.sin(R(piernas)),-math.sin(R(p)),-math.cos(R(p))]); d/=np.linalg.norm(d); c(H,10.6,H+d*26,9.6)
        C=np.array(C,float)
        for j in (0,4):   # el tronco gira y se inclina sobre la cintura
            z=C[:,j+2]-88; k=np.clip(z/45,0,1); a=R(torso)*k; x,y=C[:,j].copy(),C[:,j+1].copy(); C[:,j]=x*np.cos(a)-y*np.sin(a); C[:,j+1]=x*np.sin(a)+y*np.cos(a)
            z=np.maximum(z,0); C[:,j]+=np.sin(R(lado))*z; C[:,j+1]-=np.sin(R(inclina))*z; C[:,j+2]-=(1-np.cos(R(inclina)))*z
    else:
        c((0,.6,84),16.2*q,(0,.4,91),15.4*q,1.36); c((0,.4,92),14.6*q,(0,.2,102),14.*q,1.42)
        for s,p,r in ((1,pasoI,rodI),(-1,pasoD,rodD)):
            H=np.array([9.6*s,0,86.]); a=R(piernas); d=np.array([s*math.sin(a),-math.sin(R(p)),-math.cos(R(p))*math.cos(a)]); d/=np.linalg.norm(d); k_=H+d*41; z=p-r; e=np.array([s*math.sin(a)*.6,-math.sin(R(z)),-math.cos(R(z))]); e/=np.linalg.norm(e)
            c(H,9.4*q,k_,7.4*q); c(k_,7.2*q,k_+e*39,5.6*q); c(k_+e*39,5.4*q,k_+e*52,5.*q)
        C=np.array(C,float)
    C[:,0]+=dx; C[:,4]+=dx; C[:,2]+=dz; C[:,6]+=dz
    return C
def camina(t,P=35/30,**k):
    """Pose de la caminata en el segundo t; se repite cada P segundos."""
    f=2*math.pi*t/P; s=math.sin; w=lambda x:(x+math.pi)%(2*math.pi)-math.pi; rod=lambda f: 7+50*math.exp(-w(f+.62)**2/(2*.62**2))+9*math.exp(-w(f-2.2)**2/(2*.4**2)); g=lambda f:3+25*s(f)
    r=dict(pasoI=g(f),pasoD=g(f+math.pi),rodI=rod(f),rodD=rod(f+math.pi),frenteI=1-21*s(f),frenteD=1+21*s(f),codo=24-12*s(f),codoD=24+12*s(f),brazo=19.,brazoD=19.,torso=6*s(f),lado=1.2*math.cos(f),dx=-1.5*math.cos(f),dz=1.7*math.cos(2*f),inclina=5.,cabeza=1.,cadera=4.,piernas=3.); r.update(k); return r

@njit(fastmath=True,cache=True)
def dist(px,py,pz,C,K,lim):
    D=1e9; gx=gy=0.; gz=1.; cm=0; tm=0.; dm_=1e9
    for c in range(C.shape[0]):
        sy=C[c,8]; ax,ay,az,ra=C[c,0],C[c,1]*sy,C[c,2],C[c,3]; bx,by,bz,rb=C[c,4]-ax,C[c,5]*sy-ay,C[c,6]-az,C[c,7]
        qx,qy,qz=px-ax,py*sy-ay,pz-az; t=(qx*bx+qy*by+qz*bz)/(bx*bx+by*by+bz*bz+1e-9); t=min(1.,max(0.,t))
        qx-=t*bx; qy-=t*by; qz-=t*bz; l=math.sqrt(qx*qx+qy*qy+qz*qz)+1e-9; d=l-(ra+(rb-ra)*t)
        if d<dm_: dm_=d; cm=c; tm=t
        if d>lim: continue
        x,y,z=qx/l,qy/l*sy,qz/l; m=math.sqrt(x*x+y*y+z*z); d/=m; x/=m; y/=m; z/=m
        if D>1e8: D=d; gx,gy,gz=x,y,z
        else:
            h=min(1.,max(0.,.5+.5*(D-d)/K)); D=D*(1-h)+d*h-K*h*(1-h); gx=gx*(1-h)+x*h; gy=gy*(1-h)+y*h; gz=gz*(1-h)+z*h
    m=math.sqrt(gx*gx+gy*gy+gz*gz)+1e-9
    return D,gx/m,gy/m,gz/m,cm,tm

@njit(fastmath=True,cache=True)
def aire(x,y,z,t,U,M):
    """Viento con ráfagas sin divergencia; M: modos [kx,ky,kz,ax,ay,az,w,fase]."""
    u,v,w=U[0],U[1],U[2]
    for i in range(M.shape[0]):
        c=math.cos(M[i,0]*x+M[i,1]*y+M[i,2]*z-M[i,6]*t+M[i,7]); u+=M[i,3]*c; v+=M[i,4]*c; w+=M[i,5]*c
    return u,v,w

@njit(fastmath=True,cache=True)
def lados(x,w,E,L,A,dt2,rev,comp):
    n=E.shape[0]
    for q in range(n):
        k=n-1-q if rev else q; i,j=E[k,0],E[k,1]; dx=x[i,0]-x[j,0]; dy=x[i,1]-x[j,1]; dz=x[i,2]-x[j,2]; l=math.sqrt(dx*dx+dy*dy+dz*dz)+1e-9; c=l-L[k]; a=A[k]/dt2
        if c<0: a=a*comp
        s=-c/(w[i]+w[j]+a)/l; a=w[i]*s; b=w[j]*s
        x[i,0]+=a*dx; x[i,1]+=a*dy; x[i,2]+=a*dz; x[j,0]-=b*dx; x[j,1]-=b*dy; x[j,2]-=b*dz

@njit(fastmath=True,cache=True)
def dobleces(x,w,B,A,th0,dt2,rev):
    n=B.shape[0]
    for q in range(n):
        k=n-1-q if rev else q; a,b,c,d=B[k,0],B[k,1],B[k,2],B[k,3]   # a,b: puntas; c,d: lado compartido
        ex,ey,ez=x[d,0]-x[c,0],x[d,1]-x[c,1],x[d,2]-x[c,2]; e=math.sqrt(ex*ex+ey*ey+ez*ez)+1e-9
        ux,uy,uz=x[a,0]-x[c,0],x[a,1]-x[c,1],x[a,2]-x[c,2]; vx,vy,vz=x[a,0]-x[d,0],x[a,1]-x[d,1],x[a,2]-x[d,2]
        n1x,n1y,n1z=uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx
        px,py,pz=x[b,0]-x[d,0],x[b,1]-x[d,1],x[b,2]-x[d,2]; qx,qy,qz=x[b,0]-x[c,0],x[b,1]-x[c,1],x[b,2]-x[c,2]
        n2x,n2y,n2z=py*qz-pz*qy,pz*qx-px*qz,px*qy-py*qx
        m1=n1x*n1x+n1y*n1y+n1z*n1z; m2=n2x*n2x+n2y*n2y+n2z*n2z
        if m1<1e-8 or m2<1e-8: continue
        co=(n1x*n2x+n1y*n2y+n1z*n2z); se=((n1y*n2z-n1z*n2y)*ex+(n1z*n2x-n1x*n2z)*ey+(n1x*n2y-n1y*n2x)*ez)/e
        th=math.atan2(se,co)-th0[k]
        if th>math.pi: th-=2*math.pi
        elif th<-math.pi: th+=2*math.pi
        if abs(th)<1e-5: continue
        i1,i2=1/m1,1/m2; g1,g2=e*i1,e*i2
        s3a=(vx*ex+vy*ey+vz*ez)/e*i1; s3b=(px*ex+py*ey+pz*ez)/e*i2; s4a=-(ux*ex+uy*ey+uz*ez)/e*i1; s4b=-(qx*ex+qy*ey+qz*ez)/e*i2
        g3x,g3y,g3z=s3a*n1x+s3b*n2x,s3a*n1y+s3b*n2y,s3a*n1z+s3b*n2z; g4x,g4y,g4z=s4a*n1x+s4b*n2x,s4a*n1y+s4b*n2y,s4a*n1z+s4b*n2z
        W=w[a]*g1*g1*m1+w[b]*g2*g2*m2+w[c]*(g3x*g3x+g3y*g3y+g3z*g3z)+w[d]*(g4x*g4x+g4y*g4y+g4z*g4z)
        s=th/(W+A[k]/dt2)     # el gradiente de estas fórmulas apunta a -theta
        t=w[a]*s*g1; x[a,0]+=t*n1x; x[a,1]+=t*n1y; x[a,2]+=t*n1z
        t=w[b]*s*g2; x[b,0]+=t*n2x; x[b,1]+=t*n2y; x[b,2]+=t*n2z
        t=w[c]*s; x[c,0]+=t*g3x; x[c,1]+=t*g3y; x[c,2]+=t*g3z
        t=w[d]*s; x[d,0]+=t*g4x; x[d,1]+=t*g4y; x[d,2]+=t*g4z

@njit(fastmath=True,cache=True)
def consigo(x,xp,w,gr,ip,ix,dm,ini,sig,mu):
    """Choque de la tela consigo misma: bolitas de diámetro dm con vecinos naturales excluidos."""
    n=x.shape[0]; H=ini.shape[0]; ini[:]=-1; dm2=dm*dm; inv=1/dm
    for i in range(n):
        h=(int(math.floor(x[i,0]*inv))*73856093 ^ int(math.floor(x[i,1]*inv))*19349663 ^ int(math.floor(x[i,2]*inv))*83492791)&(H-1); sig[i]=ini[h]; ini[h]=i
    for i in range(n):
        a,b,c=int(math.floor(x[i,0]*inv)),int(math.floor(x[i,1]*inv)),int(math.floor(x[i,2]*inv))
        for da in range(-1,2):
            for db in range(-1,2):
                for dc in range(-1,2):
                    j=ini[((a+da)*73856093 ^ (b+db)*19349663 ^ (c+dc)*83492791)&(H-1)]
                    while j>=0:
                        if j<i and gr[j]!=gr[i]:
                            dx=x[i,0]-x[j,0]; dy=x[i,1]-x[j,1]; dz=x[i,2]-x[j,2]; l2=dx*dx+dy*dy+dz*dz
                            if l2<dm2 and l2>1e-10:
                                g=gr[j]; lo,hi=ip[gr[i]],ip[gr[i]+1]; ok=True
                                while lo<hi:
                                    m=(lo+hi)>>1
                                    if ix[m]==g: ok=False; break
                                    if ix[m]<g: lo=m+1
                                    else: hi=m
                                if ok:
                                    l=math.sqrt(l2); s=(dm-l)/l/(w[i]+w[j]); p,q=w[i]*s,w[j]*s
                                    x[i,0]+=p*dx; x[i,1]+=p*dy; x[i,2]+=p*dz; x[j,0]-=q*dx; x[j,1]-=q*dy; x[j,2]-=q*dz
                                    # rozan: se frena la velocidad relativa
                                    rx=(x[i,0]-xp[i,0]-x[j,0]+xp[j,0])*mu; ry=(x[i,1]-xp[i,1]-x[j,1]+xp[j,1])*mu; rz=(x[i,2]-xp[i,2]-x[j,2]+xp[j,2])*mu; f=w[i]/(w[i]+w[j])
                                    x[i,0]-=rx*f; x[i,1]-=ry*f; x[i,2]-=rz*f; x[j,0]+=rx*(1-f); x[j,1]+=ry*(1-f); x[j,2]+=rz*(1-f)
                        j=sig[j]

@njit(fastmath=True,cache=True)
def avanza(x,v,w,T,E,L,AE,B,AB,th0,S,LS,AS,cap,sep,gr,ip,ix,C0,C1,U0,U1,M,t,dt,ns,grav,rho,dm,dcu,roce,amort,comp,pres,vmax,tomado,xt0,xt1,HA,HB,hx,hy,hs,w0,w1):
    n=x.shape[0]; xp=np.empty_like(x); f=np.empty_like(x); ini=np.empty(1<<15,np.int64); sig=np.empty(n,np.int64); dt2=dt*dt; nor=np.zeros_like(x); C=C0.copy(); Ca=C0.copy(); U=U0.copy()
    for s in range(ns):
        a=(s+1)/ns; Ca[:]=C; C[:]=C0*(1-a)+C1*a; U[:]=U0*(1-a)+U1*a
        f[:]=0; nor[:]=0
        for k in range(T.shape[0]):
            i,j,l=T[k,0],T[k,1],T[k,2]; ax,ay,az=x[j,0]-x[i,0],x[j,1]-x[i,1],x[j,2]-x[i,2]; bx,by,bz=x[l,0]-x[i,0],x[l,1]-x[i,1],x[l,2]-x[i,2]
            nx,ny,nz=ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx; m=math.sqrt(nx*nx+ny*ny+nz*nz)+1e-12
            u,vv,ww=aire((x[i,0]+x[j,0]+x[l,0])/3,(x[i,1]+x[j,1]+x[l,1])/3,(x[i,2]+x[j,2]+x[l,2])/3,t,U,M)
            u-=(v[i,0]+v[j,0]+v[l,0])/3; vv-=(v[i,1]+v[j,1]+v[l,1])/3; ww-=(v[i,2]+v[j,2]+v[l,2])/3
            vn=(u*nx+vv*ny+ww*nz)/m; vm=math.sqrt(u*u+vv*vv+ww*ww); q=.5*rho*m*.5/3
            pn=q*1.6*abs(vn)*vn/m+pres*m*.5/3/m; pt=q*.12*vm
            fx,fy,fz=pn*nx+pt*u,pn*ny+pt*vv,pn*nz+pt*ww
            for o in (i,j,l): f[o,0]+=fx; f[o,1]+=fy; f[o,2]+=fz; nor[o,0]+=nx; nor[o,1]+=ny; nor[o,2]+=nz
        for i in range(n):
            for c in range(3):
                a_=f[i,c]*w[i]+(-grav if c==2 else 0.); v[i,c]+=dt*a_; xp[i,c]=x[i,c]; x[i,c]+=dt*v[i,c]
        rev=False
        lados(x,w,E,L,AE,dt2,rev,comp); dobleces(x,w,B,AB,th0,dt2,rev)
        for k in range(S.shape[0]):
            i,j=S[k,0],S[k,1]; dx=x[i,0]-x[j,0]; dy=x[i,1]-x[j,1]; dz=x[i,2]-x[j,2]; l=math.sqrt(dx*dx+dy*dy+dz*dz)+1e-9
            if l>LS[k]:
                q=(l-LS[k])/l/(w[i]+w[j]+AS[k]/dt2); x[i,0]-=w[i]*q*dx; x[i,1]-=w[i]*q*dy; x[i,2]-=w[i]*q*dz; x[j,0]+=w[j]*q*dx; x[j,1]+=w[j]*q*dy; x[j,2]+=w[j]*q*dz
        for k in range(cap.shape[0]):   # la bolsa va por fuera del frente
            i,j=cap[k,0],cap[k,1]; m=math.sqrt(nor[j,0]**2+nor[j,1]**2+nor[j,2]**2)+1e-12; nx,ny,nz=nor[j,0]/m,nor[j,1]/m,nor[j,2]/m
            d=(x[i,0]-x[j,0])*nx+(x[i,1]-x[j,1])*ny+(x[i,2]-x[j,2])*nz
            if d<sep:
                q=(sep-d)/(w[i]+w[j]); x[i,0]+=w[i]*q*nx; x[i,1]+=w[i]*q*ny; x[i,2]+=w[i]*q*nz; x[j,0]-=w[j]*q*nx; x[j,1]-=w[j]*q*ny; x[j,2]-=w[j]*q*nz
        if dm>0: consigo(x,xp,w,gr,ip,ix,dm,ini,sig,.12)
        if C.shape[0]>0:
            for i in range(n):
                d,nx,ny,nz,ci,tt=dist(x[i,0],x[i,1],x[i,2],C,3.,6.)
                if d<dcu:
                    q=dcu-d; x[i,0]+=q*nx; x[i,1]+=q*ny; x[i,2]+=q*nz
                    dx=x[i,0]-xp[i,0]-(C[ci,0]-Ca[ci,0])*(1-tt)-(C[ci,4]-Ca[ci,4])*tt; dy=x[i,1]-xp[i,1]-(C[ci,1]-Ca[ci,1])*(1-tt)-(C[ci,5]-Ca[ci,5])*tt; dz=x[i,2]-xp[i,2]-(C[ci,2]-Ca[ci,2])*(1-tt)-(C[ci,6]-Ca[ci,6])*tt; h=dx*nx+dy*ny+dz*nz; dx-=h*nx; dy-=h*ny; dz-=h*nz; l=math.sqrt(dx*dx+dy*dy+dz*dz)+1e-12; r=min(1.,roce[i]*q/l)
                    x[i,0]-=r*dx; x[i,1]-=r*dy; x[i,2]-=r*dz
        if HA.shape[0]>1:   # relieve debajo de la manta
            pa=w0[0]*(1-a)+w1[0]*a; pb=w0[1]*(1-a)+w1[1]*a
            for i in range(n):
                fx=(x[i,0]-hx)*hs; fy=(x[i,1]-hy)*hs; ix_,iy_=int(fx),int(fy)
                if ix_<1 or iy_<1 or ix_>HA.shape[1]-3 or iy_>HA.shape[0]-3: continue
                u,q=fx-ix_,fy-iy_; h=0.; gx=0.; gy=0.
                for (hf_,pe) in ((HA,pa),(HB,pb)):
                    f00,f10,f01,f11=hf_[iy_,ix_],hf_[iy_,ix_+1],hf_[iy_+1,ix_],hf_[iy_+1,ix_+1]; h+=pe*((f00*(1-u)+f10*u)*(1-q)+(f01*(1-u)+f11*u)*q); gx+=pe*((f10-f00)*(1-q)+(f11-f01)*q)*hs; gy+=pe*((f01-f00)*(1-u)+(f11-f10)*u)*hs
                m=1/math.sqrt(1+gx*gx+gy*gy); d=(x[i,2]-h)*m
                if d<dcu:
                    z=dcu-d; nx,ny,nz=-gx*m,-gy*m,m; x[i,0]+=z*nx; x[i,1]+=z*ny; x[i,2]+=z*nz
                    dx,dy,dz=x[i,0]-xp[i,0],x[i,1]-xp[i,1],x[i,2]-xp[i,2]; g_=dx*nx+dy*ny+dz*nz; dx-=g_*nx; dy-=g_*ny; dz-=g_*nz; l=math.sqrt(dx*dx+dy*dy+dz*dz)+1e-12; r=min(1.,roce[i]*z/l); x[i,0]-=r*dx; x[i,1]-=r*dy; x[i,2]-=r*dz
        for k in range(tomado.shape[0]):
            i=tomado[k]
            for c in range(3): x[i,c]=xt0[k,c]*(1-a)+xt1[k,c]*a
        z=math.exp(-amort*dt)
        for i in range(n):
            m=0.
            for c in range(3): v[i,c]=(x[i,c]-xp[i,c])/dt*z; m+=v[i,c]**2
            if m>vmax*vmax:
                m=vmax/math.sqrt(m)
                for c in range(3): v[i,c]*=m
        t+=dt
    return t

def rafagas(n=7, fuerza=120., periodo=4., semilla=1, larga=(28.,90.), rapido=(2,9)):
    """Modos que se repiten exactamente cada `periodo` segundos, para poder cerrar el ciclo."""
    r=np.random.default_rng(semilla); M=[]
    for _ in range(n):
        k=r.normal(size=3); k/=np.linalg.norm(k); L=r.uniform(*larga); a=np.cross(k,r.normal(size=3)); a/=np.linalg.norm(a)
        M.append([*(k*2*np.pi/L),*(a*fuerza*(L/larga[1])**.4),2*np.pi*r.integers(*rapido)/periodo,r.uniform(0,2*np.pi)])
    return np.array(M)

class Tela:
    """Junta una prenda (patron.Prenda) con sus materiales y corre la simulación."""
    def __init__(s,g,densidad=None,flexion=None,estira=None,semilla=0):
        s.g=g; uv=g.uv; T=g.tri; n=len(uv); s.n=n
        np_=len(g.piezas); de=np.full(np_,.04) if densidad is None else densidad; kb=np.full(np_,500.) if flexion is None else flexion; ke=np.full(np_,2e-6) if estira is None else estira
        q=uv[T]; A=np.abs((q[:,1,0]-q[:,0,0])*(q[:,2,1]-q[:,0,1])-(q[:,1,1]-q[:,0,1])*(q[:,2,0]-q[:,0,0]))/2; s.area=A
        m=np.zeros(n); 
        for c in range(3): np.add.at(m,T[:,c],A*de[g.triPieza]/3)
        s.m=m; s.w=1/m
        H=np.vstack([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); O=np.r_[T[:,2],T[:,0],T[:,1]]; F=np.tile(np.arange(len(T)),3); K=np.sort(H,1); o=np.lexsort((K[:,1],K[:,0])); K,O,F=K[o],O[o],F[o]
        nue=np.r_[True,(K[1:]!=K[:-1]).any(1)]; s.E=K[nue]; r=np.random.default_rng(semilla); s.E=s.E[r.permutation(len(s.E))]
        s.L=np.linalg.norm(uv[s.E[:,0]]-uv[s.E[:,1]],axis=1); s.AE=ke[g.pieza[s.E[:,0]]]
        i=np.flatnonzero(~nue); B=np.c_[O[i-1],O[i],K[i]]; e2=((uv[B[:,2]]-uv[B[:,3]])**2).sum(1); AB=(A[F[i-1]]+A[F[i]]); rig=2*kb[g.pieza[B[:,0]]]*3*e2/AB
        # las costuras también se doblan, y cuestan más trabajo
        dic={}; 
        for a,o_,f in zip(map(tuple,K),O,F): dic.setdefault(a,(o_,f))
        Bs,rs=[],[]
        for a0,a1,b0,b1,t in g.segs:
            ka,kb_=tuple(sorted((a0,a1))),tuple(sorted((b0,b1)))
            if ka in dic and kb_ in dic:
                oa,fa=dic[ka]; ob,fb=dic[kb_]; l2=((uv[a0]-uv[a1])**2).sum(); Bs.append((oa,ob,a0,a1)); rs.append(2*max(kb[g.pieza[a0]],kb[g.pieza[b0]])*2.2*3*l2/(A[fa]+A[fb]))
        s.B=np.vstack([B,np.array(Bs)]) if Bs else B; rig=np.r_[rig,rs]; p=r.permutation(len(s.B)); s.B=s.B[p]; s.AB=1/rig[p]; s.th0=np.zeros(len(s.B))
        s.S=g.pares.copy(); s.LS=np.zeros(len(s.S)); s.AS=np.zeros(len(s.S))
        s.cap=np.zeros((0,2),np.int64)
        if 'bolsa' in g.ix:
            k=g.ix['bolsa']; b=g.piezas[k].base; c=np.c_[np.arange(len(b))+g.of[k],b+g.of[g.ix['frente']]]; ya=set(map(tuple,np.sort(g.pares,1))); s.cap=np.array([p for p in c if tuple(sorted(p)) not in ya],np.int64)
        s.gr=g.grupo.astype(np.int64); s.fr=np.array([2.2 if q.startswith('capucha') else 8. if q.startswith('cintura') else 1. for q in g.nombres])[g.pieza]
    def vecinos(s,dm):
        """Pares que por patrón ya están cerca: no chocan entre sí."""
        gr=s.gr; N=gr.max()+1; a,b=gr[s.E[:,0]],gr[s.E[:,1]]; W=coo_matrix((np.r_[s.L,s.L],(np.r_[a,b],np.r_[b,a])),shape=(N,N)).tocsr(); W.data=np.minimum(W.data,3.)
        filas=[]; 
        for k in range(0,N,1500):
            D=dijkstra(W,indices=np.arange(k,min(N,k+1500)),limit=dm*1.75); r,c=np.nonzero(np.isfinite(D)); filas.append((r+k,c))
        r=np.concatenate([f[0] for f in filas]); c=np.concatenate([f[1] for f in filas])
        if len(s.cap):   # la bolsa y el frente ya tienen su propia regla
            g=s.g; k=g.ix['bolsa']; bo=np.unique(gr[g.pieza==k]); xy={gr[i]:g.uv[i] for i in np.flatnonzero(g.pieza==k)}; fr=np.flatnonzero(g.pieza==g.ix['frente']); from scipy.spatial import cKDTree
            kd=cKDTree(g.uv[fr]); ex=[(q,gr[fr[j]]) for q,p in xy.items() for j in kd.query_ball_point(p,dm*3)]; ex=np.array(ex); r=np.r_[r,ex[:,0],ex[:,1]]; c=np.r_[c,ex[:,1],ex[:,0]]
        k=np.unique(r.astype(np.int64)*N+c); r,c=k//N,k%N; s.ip=np.searchsorted(r,np.arange(N+1)).astype(np.int64); s.ix=c.astype(np.int64); s.dm=dm
    def pon(s,x): s.x=x.astype(float).copy(); s.v=np.zeros_like(s.x); s.t=0.
    def cuadro(s,C0,C1=None,U0=(0,0,0),U1=None,M=None,ns=30,fps=24.,grav=981.,rho=.0012,dcu=.35,roce=.45,amort=.6,comp=6.,pres=0.,vmax=900.,choca=True,sep=.45,tomado=None,xt0=None,xt1=None,HF=None,w0=(0,0),w1=(0,0)):
        C1=C0 if C1 is None else C1; U1=U0 if U1 is None else U1; M=np.zeros((0,8)) if M is None else M; z=np.zeros((0,3)); tomado=np.zeros(0,np.int64) if tomado is None else tomado
        s.t=avanza(s.x,s.v,s.w,s.g.tri.astype(np.int64),s.E.astype(np.int64),s.L,s.AE,s.B.astype(np.int64),s.AB,s.th0,s.S.astype(np.int64),s.LS,s.AS,s.cap,sep,s.gr,s.ip,s.ix,C0,C1,np.array(U0,float),np.array(U1,float),M,s.t,1/fps/ns,ns,grav,rho,s.dm if choca else 0.,dcu,s.fr*roce,amort,comp,pres,vmax,tomado,z if xt0 is None else xt0,z if xt1 is None else xt1,*(HF if HF is not None else (np.zeros((1,1)),np.zeros((1,1)),0.,0.,1.)),np.array(w0,float),np.array(w1,float))
    def soldado(s,x=None):
        x=s.x if x is None else x; N=s.gr.max()+1; y=np.zeros((N,3)); np.add.at(y,s.gr,x*s.m[:,None]); m=np.zeros(N); np.add.at(m,s.gr,s.m); return y/m[:,None]
