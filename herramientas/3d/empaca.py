"""Convierte cuadros con alfa en lo que usa la página.
video: empaca.py video carpeta salida ancho alto crf [desde hasta] [recorte=0.62]   → H.264 con el color arriba y la máscara abajo
serie: empaca.py serie carpeta[,carpeta2] salida ancho 0 [q=78 cada=1 recorte=0.62 caja=auto|x0,y0,x1,y1] → un solo archivo con todos los cuadros WebP, primero salteados y luego los de en medio
"""
import sys,cv2,numpy as np,glob,json,struct,subprocess,io,os
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
def lee(r,W,H,rec=None,caja=None,centro=.5):
    i=cv2.imread(r,-1).astype(np.float32)
    if 'camina_gris' in r: i[...,:3]=255*(i[...,:3]/255)**.70   # la luz de la caminata pega de lado: sin esto el gris jaspe se ve un paso más oscuro que en el giro y en la foto
    i[...,:3]*=i[...,3:]/255   # premultiplicado para reducir sin orillas sucias
    if caja: h,w=i.shape[:2]; i=i[round(caja[1]*h):round(caja[3]*h),round(caja[0]*w):round(caja[2]*w)]
    if PLUMA: i*=pluma(i)
    if rec: w=int(round(i.shape[0]*rec)); x=int(np.clip(round(i.shape[1]*centro-w/2),0,i.shape[1]-w)); i=i[:,x:x+w]
    if (i.shape[1],i.shape[0])!=(W,H): i=cv2.resize(i,(W,H),interpolation=cv2.INTER_AREA)
    return i
def pluma(i):
    """La sombra del piso se desvanece antes de llegar a la orilla del recorte; si se corta de golpe se ve un rectángulo. A la prenda no la toca."""
    h,w=i.shape[:2]; s=lambda t:(lambda a:a*a*(3-2*a))(np.clip(t,0,1)); x=(np.arange(w)+.5)/w; y=1-(np.arange(h)+.5)/h; m=s(np.minimum(x,1-x)/PLUMA)[None]*s(y/.045)[:,None]; tela=np.clip((i[...,3]-150)/50,0,1); return (m+(1-m)*tela)[...,None].astype(np.float32)
def orilla(i):
    """Alfa más alta en el borde del recorte, de 0 a 255. Arriba de 3 ya se nota el rectángulo."""
    a=i[...,3]; return int(max(a[0].max(),a[-1].max(),a[:,0].max(),a[:,-1].max()))
def relleno(i):
    """Color limpio también junto a la orilla transparente: así el códec no la mancha."""
    a=i[...,3]; c=i[...,:3]; s=c.copy(); w=a/255.; ac=c.copy(); aw=w.copy()
    for k in (3,9,27,81): b=cv2.GaussianBlur(ac,(0,0),k); m=cv2.GaussianBlur(aw,(0,0),k); f=(1-np.clip(w,0,1))[...,None]; s=np.where((w[...,None]<.999)&(m[...,None]>1e-4),c+f*np.minimum(255,b/np.maximum(m,1e-4)[...,None]),s) if k==3 else np.where((w[...,None]<1e-3)&(aw_prev[...,None]<=1e-4)&(m[...,None]>1e-4),np.minimum(255,b/np.maximum(m,1e-4)[...,None]),s); aw_prev=m if k==3 else np.maximum(aw_prev,m)
    return np.clip(s,0,255)
def webp(i,q):
    b=io.BytesIO(); Image.fromarray(np.dstack([relleno(i)[...,::-1],i[...,3:]]).clip(0,255).astype(np.uint8)).save(b,'WEBP',quality=q,method=6,alpha_quality=int(arg('qa',84))); return b.getvalue()
def arg(n,d=None): return next((q.split('=')[1] for q in sys.argv if q.startswith(n+'=')),d)
PLUMA=float(arg('pluma',0))
if __name__=='__main__':
    modo,car,sal=sys.argv[1:4]; W,H=int(sys.argv[4]),int(sys.argv[5]); rec=float(arg('recorte',0)) or None; fs=sum([sorted(glob.glob(f'{c}/[0-9]*.png')) for c in car.split(',')],[]); fs=fs[int(arg('desde',0)):int(arg('hasta',len(fs)))]
    if modo=='video':
        crf,fps=arg('crf','25'),arg('fps','30'); lado=arg('mascara')=='lado'; p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W*3//2}x{H}' if lado else f'{W}x{H*2}','-r',fps,'-i','-','-an','-c:v','libx264','-preset',arg('preset','veryslow'),'-crf',crf,'-pix_fmt','yuv420p','-profile:v','high','-level',arg('level','4.1'),'-g',arg('g','60'),'-keyint_min',arg('g','60'),'-sc_threshold','0','-bf',arg('bf','2'),'-x264-params','aq-mode=3:deblock=-1,-1','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-vf','scale=out_color_matrix=bt709:out_range=tv','-movflags','+faststart',sal],stdin=subprocess.PIPE)
        with ThreadPoolExecutor(3) as ex:
            # mascara=lado: la máscara va a la derecha y a la mitad, para que el cuadro quepa en el decodificador de cualquier teléfono (1080 × 1920)
            def junta(r):
                i=lee(r,W,H,rec); m=np.repeat(i[...,3:],3,2)
                if lado: q=np.zeros((H,W//2,3),np.float32); q[:H//2]=cv2.resize(m,(W//2,H//2),interpolation=cv2.INTER_AREA); return np.hstack([relleno(i),q]).astype(np.uint8)
                return np.vstack([relleno(i),m]).astype(np.uint8)
            for j in ex.map(junta,fs): p.stdin.write(j.tobytes())
        p.stdin.close(); p.wait()
    elif modo=='alta':   # las ocho vistas quietas, con el mismo recorte que el giro para que caigan exactamente encima
        ide=arg('id'); f=open(f'{sal}/giro-{ide}.bin','rb').read(); caja=json.loads(f[4:4+struct.unpack('<I',f[:4])[0]])['caja']; os.makedirs(f'{sal}/alta',exist_ok=True)
        def uno(k):
            i=cv2.imread(fs[k],-1); h0,w0=i.shape[:2]; w=round((caja[2]-caja[0])*w0); h=round((caja[3]-caja[1])*h0); s=min(1,int(arg('tope',1600))/h); r=f'{sal}/alta/{ide}-{k}.webp'; j=lee(fs[k],round(w*s),round(h*s),None,caja); open(r,'wb').write(webp(j,int(arg('q','80')))); return f'{round(w*s)}x{round(h*s)}',round(os.path.getsize(r)/1024),orilla(j)
        with ThreadPoolExecutor(3) as ex: R=list(ex.map(uno,range(len(fs))))
        i=cv2.imread(fs[0],-1); h0,w0=i.shape[:2]; r=(caja[3]-caja[1])*h0/((caja[2]-caja[0])*w0); a=int(arg('poster',760)); w=round(a/r); open(f'{sal}/giro-{ide}.webp','wb').write(webp(lee(fs[0],w,a,None,caja),82)); print(ide,R[0][0],[q[1] for q in R],'KB; alfa en la orilla',max(q[2] for q in R),'; tarjeta',f'{w}x{a}',round(os.path.getsize(f'{sal}/giro-{ide}.webp')/1024),'KB',flush=True); sys.exit()
    else:
        q=int(arg('q','78')); fs=fs[::int(arg('cada',1))]; caja=arg('caja'); h0,w0=cv2.imread(fs[0],-1).shape[:2]
        if caja=='auto':   # lo que ocupa la prenda en todos los cuadros
            m=np.zeros((h0,w0),bool)
            for r in fs: m|=cv2.imread(r,-1)[...,3]>5
            y,x=np.nonzero(m); g=4; caja=[max(0,x.min()-g)/w0,max(0,y.min()-g)/h0,min(w0,x.max()+g)/w0,min(h0,y.max()+g)/h0]
        elif caja: caja=[float(v) for v in caja.split(',')]
        if caja:
            r=(caja[3]-caja[1])*h0/((caja[2]-caja[0])*w0); W=W or min(round((caja[2]-caja[0])*w0),round(int(arg('alto',9999))/r)); W=W//2*2; H=round(W*r/2)*2   # ancho 0: el tamaño con el que se renderizó
        elif not H: H=round(W*h0/(w0 if not rec else h0*rec)/2)*2
        def uno(r): return webp(lee(r,W,H,rec,caja,float(arg('centro',.5))),q)
        with ThreadPoolExecutor(3) as ex: L=list(ex.map(uno,fs))
        n=len(L); o=[]
        for s in (8,4,2,1): o+=[k for k in range(0,n,s) if k not in o]
        cab=json.dumps(dict(w=W,h=H,n=n,o=o,t=[len(L[k]) for k in o],**(dict(caja=[round(v,5) for v in caja]) if caja else {})),separators=(',',':')).encode(); open(sal,'wb').write(struct.pack('<I',len(cab))+cab+b''.join(L[k] for k in o)); print('cuadros',n,f'{W}x{H}','media',round(sum(map(len,L))/n/1024,1),'KB')
        if arg('foto'): Image.open(io.BytesIO(L[int(arg('cual',0))])).save(arg('foto'),quality=int(arg('qf',84)),method=6)
    print(sal,round(os.path.getsize(sal)/1024),'KB',flush=True)
