"""Acomoda las piezas del patrón en un rectángulo lo más chico posible (en cm)."""
import numpy as np
def acomoda(g,hueco=2.6,orilla=1.4):
    t=[(k,np.ptp(p.uv[:,0])+hueco,np.ptp(p.uv[:,1])+hueco) for k,p in enumerate(g.piezas)]; mejor=None
    for orden in (lambda q:(-q[2],-q[1]),lambda q:(-q[1]*q[2],0),lambda q:(-q[1],-q[2]),lambda q:(-max(q[1],q[2]),0)):
        for W in np.arange(max(q[1] for q in t)+1,230,2.5):
            sky=[(0.,0.,W)]; pos={}; ok=True   # horizonte: (x, y, ancho)
            for k,w,h in sorted(t,key=orden):
                op=None
                for i in range(len(sky)):
                    x=sky[i][0]
                    if x+w>W+1e-6: continue
                    y=max(s[1] for s in sky if s[0]<x+w-1e-6 and s[0]+s[2]>x+1e-6)
                    if op is None or y+h<op[0]-1e-6: op=(y+h,x,y)
                if op is None: ok=False; break
                _,x,y=op; pos[k]=(x,y); n=[]
                for s in sky:
                    a,b=s[0],s[0]+s[2]
                    if b<=x+1e-6 or a>=x+w-1e-6: n.append(s); continue
                    if a<x: n.append((a,s[1],x-a))
                    if b>x+w: n.append((x+w,s[1],b-x-w))
                n.append((x,y+h,w)); sky=sorted(n)
            if ok:
                H=max(s[1] for s in sky)
                if mejor is None or W*H<mejor[0]: mejor=(W*H,W,H,pos)
    _,W,H,pos=mejor; W+=orilla; H+=orilla
    return {k:np.array(pos[k])+orilla-g.piezas[k].uv.min(0) for k in pos},float(np.ceil(W)),float(np.ceil(H))
if __name__=='__main__':
    from patron import hoodie,pants
    for f in (hoodie,pants): g=f(1.9); l,W,H=acomoda(g); print(f.__name__,W,H,'uso',round(sum(np.ptp(p.uv[:,0])*np.ptp(p.uv[:,1]) for p in g.piezas)/W/H,2))
