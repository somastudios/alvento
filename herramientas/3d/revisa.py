"""Mide lo que se ve raro en una película, sin confiar en el ojo.
uso: revisa.py carpeta [ciclo] → cuadros dañados, tirones (un cambio mucho mayor que sus vecinos), cierre del ciclo,
ruido que parpadea en la orilla y manchas negras sueltas dentro de la tela.
"""
import sys,glob,cv2,numpy as np
from concurrent.futures import ThreadPoolExecutor
def lee(f):
    i=cv2.imread(f,-1)
    if i is None or i.ndim<3: return None
    i=i.astype(np.float32); i[...,:3]*=i[...,3:]/255; return cv2.resize(i,(i.shape[1]//3,i.shape[0]//3),interpolation=cv2.INTER_AREA)
def mide(car,ciclo=False):
    fs=sorted(glob.glob(f'{car}/[0-9]*.png'))
    with ThreadPoolExecutor(2) as ex: L=list(ex.map(lee,fs))
    r=dict(cuadros=len(fs),dañados=sum(q is None for q in L)); L=[q for q in L if q is not None]
    if len(L)<4: return r
    d=np.array([np.abs(a-b).mean() for a,b in zip(L,L[1:])]); v=np.array([np.median(d[max(0,i-3):i+4]) for i in range(len(d))]); t=d/np.maximum(v,1e-3); r['tirón más grande']=round(float(t.max()),2); r['en el cuadro']=int(t.argmax())+1
    if ciclo: r['cierre del ciclo']=round(float(np.abs(L[-1]-L[0]).mean()/np.median(np.r_[d[-3:],d[:3]])),2)   # contra los cuadros de junto, no contra toda la película
    # parpadeo: la orilla que va y viene (cambia a un lado y regresa) entre tres cuadros seguidos
    p=[]
    for a,b,c in zip(L,L[1:],L[2:]): x=b[...,3]-a[...,3]; y=c[...,3]-b[...,3]; o=(np.abs(x)>24)&(np.abs(y)>24)&(np.sign(x)!=np.sign(y)); e=cv2.morphologyEx((b[...,3]>128).astype(np.uint8),cv2.MORPH_GRADIENT,np.ones((3,3),np.uint8)); p.append(o.sum()/max(1,e.sum()))
    r['orilla que parpadea %']=round(100*float(np.mean(p)),2)
    # manchas: puntos casi negros y chicos rodeados de tela más clara
    m=[]
    for q in L: g=q[...,:3].max(2); c=cv2.morphologyEx(g,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8)); m.append(((c-g>26)&(q[...,3]>250)).mean()*1e4)
    r['manchas por 10 mil']=round(float(np.max(m)),2); return r
if __name__=='__main__': print(sys.argv[1],mide(sys.argv[1],'ciclo' in sys.argv))
