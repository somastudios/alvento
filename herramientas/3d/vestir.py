"""Pone las piezas alrededor del cuerpo, las cose y deja caer la prenda."""
import numpy as np, sys, time, pickle, math
from patron import hoodie, pants, largo
import tela
def coloca(g, fi=60., reclina=0.):
    x=np.zeros((len(g.uv),3)); z0=149.5-63.3
    for k,p in enumerate(g.piezas):
        i=slice(g.of[k],g.of[k+1]); u,v=p.uv.T; n=p.nombre
        if n=='frente': q=np.c_[u,np.full_like(u,-16),z0+v]
        elif n=='bolsa': q=np.c_[u,np.full_like(u,-17),z0+v]
        elif n=='espalda': q=np.c_[u,np.full_like(u,17),z0+v]
        elif n.startswith('pretina'): q=np.c_[u*32/27.6,np.full_like(u,-16 if n[-1]=='F' else 17),z0-1-(7-v)]
        elif n.startswith('capucha'): R=math.radians(reclina); y_,z_=15-u,v; q=np.c_[np.full_like(u,15.),10+(y_-10)*math.cos(R)+z_*math.sin(R),z0+61.5+z_*math.cos(R)-(y_-10)*math.sin(R)]; q=q*[1 if n[-1]=='I' else -1,1,1]
        else:
            f=math.radians(fi); d=np.array([math.sin(f),0,-math.cos(f)]); up=np.array([math.cos(f),0,math.sin(f)]); at=np.array([0,1.,0]); P=np.array([18.,0,136.5])+d*13.5
            if n.startswith('manga'):
                c=p.uv[p.borde['atras']]; hw=np.interp(v,c[:,1],c[:,0]); s=56.2-v; r=hw/np.pi
            else: hw=np.full_like(v,11.4); s=56.2+1+(7-v); r=np.full_like(v,5.)
            th=u/hw*np.pi*.985; q=P+s[:,None]*d+r[:,None]*(np.cos(th)[:,None]*up+np.sin(th)[:,None]*at)
            if n[-1]=='D': q=q*[-1,1,1]
        x[i]=q
    return x
def coloca_pants(g):
    x=np.zeros((len(g.uv),3))
    for k,p in enumerate(g.piezas):
        i=slice(g.of[k],g.of[k+1]); u,v=p.uv.T; n=p.nombre
        if n.startswith('cintura'): q=np.c_[u*1.25,np.full_like(u,-14 if n[-1]=='F' else 14),97.5+v]
        else: s=1 if n[-1]=='I' else -1; ab=np.clip((80-v)/80,0,1); q=np.c_[u+s*((24.8 if n[0]=='d' else 25.8)+ab*13),np.full_like(u,-14 if n[0]=='d' else 14),v+3]
        x[i]=q
    return x
def orienta(g,x):
    """Todas las caras miran hacia afuera."""
    for k,p in enumerate(g.piezas):
        m=g.triPieza==k; T=g.tri[m]; q=x[T]; n=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]); c=q.mean(1); nom=p.nombre
        if nom in('frente','bolsa','pretinaF','delI','delD','cinturaF'): s=-n[:,1].sum()
        elif nom in('espalda','pretinaE','traI','traD','cinturaE'): s=n[:,1].sum()
        elif nom.startswith('capucha'): s=n[:,0].sum()*(1 if nom[-1]=='I' else -1)
        else: s=(n*(c-c.mean(0))).sum()
        if s<0: g.tri[m]=T[:,::-1]
def materiales(g):
    n=g.nombres; doble=np.array([q.startswith(('puno','pretina','capucha','cintura')) for q in n]); rib=np.array([q.startswith(('puno','pretina','cintura')) for q in n])
    return dict(densidad=np.where(doble,.075,.04),flexion=np.where(rib,900.,np.where(doble,2200.,560.)),estira=np.where(rib,3e-5,1.5e-6))
def viste(g,x0,mat,final,cuadros=120,ns=30,cose=18,baja=(26,70),brazo0=60.,verbose=True,guarda=False,amort_fin=2.2,comp=3.,dm=None,rep=30,C0k=None,arma=None,pres=0.,aire=None):
    """Cose la prenda con los brazos abiertos y rectos, y después lleva el cuerpo a la pose final."""
    s=tela.Tela(g,**mat); s.vecinos(dm or g.h*.86); s.pon(x0); D0=np.linalg.norm(x0[s.S[:,0]]-x0[s.S[:,1]],axis=1); hist=[s.x.copy()]; t0=time.time()
    ini=dict(brazo=brazo0,brazoD=brazo0,codo=0.,codoD=0.,frenteI=0.,frenteD=0.,**(C0k or {})); final=dict(final); final.setdefault('brazoD',final.get('brazo',26.)); final.setdefault('codoD',final.get('codo',12.))
    def C(k):
        a=min(1,max(0,(k-baja[0])/(baja[1]-baja[0]))); a=a*a*(3-2*a); r={}
        for q in set(ini)|set(final): r[q]=final.get(q,ini.get(q)) if q=='abajo' else ini.get(q,final.get(q))*(1-a)+final.get(q,ini.get(q))*a
        return tela.cuerpo(**r)
    for k in range(cuadros):
        s.LS=D0*max(0,1-(k+1)/cose)**1.3; gr=981*min(1,max(0,(k-cose+4)/14))
        aj={} if arma is None or k<cose-2 else arma(k,s); u=min(1,max(0,(k-cose-6)/30))
        s.cuadro(C(k),C(k+1),ns=ns,grav=gr,pres=pres*u,U0=(0,0,0) if aire is None else np.array(aire)*u,**aj,amort=6 if k<cose+4 else (1.2 if k<cuadros-24 else amort_fin),choca=k>cose-8,vmax=500,comp=comp)
        if guarda: hist.append(s.x.copy())
        if verbose and k%rep==rep-1: print(k+1,'t',round(time.time()-t0,1),'vel',np.linalg.norm(s.v,axis=1).mean().round(1),'costura',np.linalg.norm(s.x[s.S[:,0]]-s.x[s.S[:,1]],axis=1).max().round(2),'estira',(np.linalg.norm(s.x[s.E[:,0]]-s.x[s.E[:,1]],axis=1)/s.L).max().round(2),flush=True)
    return s,np.array(hist,np.float32)
RIG={'puno':700.,'pretina':700.,'capucha':900.,'cintura':700.}
def nueva(tipo,h=1.3,flex=130.,reclina=9.):
    g=hoodie(h) if tipo=='hoodie' else pants(h); x=coloca(g,reclina=reclina) if tipo=='hoodie' else coloca_pants(g); orienta(g,x); m=materiales(g); m['flexion']=np.array([next((v for k,v in RIG.items() if q.startswith(k)),flex) for q in g.nombres]); return g,x,m
def reporta(s,g):
    e=np.linalg.norm(s.x[s.E[:,0]]-s.x[s.E[:,1]],axis=1)/s.L; d=np.linalg.norm(s.x[s.S[:,0]]-s.x[s.S[:,1]],axis=1)
    for k in np.argsort(-e)[:3]: a,b=s.E[k]; print('  estira',g.nombres[g.pieza[a]],g.uv[a].round(1),e[k].round(2),s.x[a].round(0))
    for k in np.argsort(-d)[:2]: a,b=s.S[k]; print('  costura',g.tipo[k],g.nombres[g.pieza[a]],g.uv[a].round(1),d[k].round(2),s.x[a].round(0))
if __name__=='__main__':
    tipo,sal,N,ns=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]); o=dict(h=1.3,flex=130.,reclina=9.); pose=eval('dict('+sys.argv[5]+')')
    for k in o: o[k]=pose.pop(k,o[k])
    g,x,m=nueva(tipo,**o); ini=dict(abajo=True,piernas=13.,pasoI=0.,pasoD=0.,rodI=0.,rodD=0.) if tipo!='hoodie' else {}
    if tipo!='hoodie': pose=dict(abajo=True,**pose)
    s,hist=viste(g,x,m,pose,N,ns,guarda=True,C0k=ini); pickle.dump(dict(g=g,hist=hist[::4],x=s.x,v=s.v,mat=m),open(f'{sal}.pkl','wb')); reporta(s,g)
