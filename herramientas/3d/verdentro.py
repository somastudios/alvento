"""¿El pants atraviesa el hoodie? cuenta puntos del pants que quedan por fuera de la tela del hoodie, por cuadro. uso: verdentro.py hoodie.pkl pants.pkl"""
import sys,pickle,numpy as np
from scipy.spatial import cKDTree
a,b=[pickle.load(open(f,'rb')) for f in sys.argv[1:3]]; g=a['g']; Fh,Fp=a.get('F'),b.get('F'); n=min(len(Fh),len(Fp)); T=g.tri; r=[]
for k in range(0,n,max(1,n//21)):
    x=Fh[k].astype(float); q=x[T]; N=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]); N/=np.linalg.norm(N,axis=1)[:,None]+1e-9; c=q.mean(1); tr=np.isin(g.triPieza,[g.ix[z] for z in ('frente','espalda','pretinaF','pretinaE')]); t=cKDTree(c[tr]); p=Fp[k].astype(float); lib=np.concatenate([g.piezas[g.ix[z]].borde['libre']+g.of[g.ix[z]] for z in ('pretinaF','pretinaE')]); zb=x[lib]
    d2,j=cKDTree(zb[:,:2]).query(p[:,:2]); m=(p[:,2]>zb[j,2]+.8); d,i=t.query(p[m]); s=((p[m]-c[tr][i])*N[tr][i]).sum(1); r.append((int((s>.1).sum()),int(m.sum()),round(float(s.max()),1)))
print('afuera / revisados / máx cm',r)
