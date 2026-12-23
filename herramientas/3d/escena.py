"""Escena de Blender: materiales de felpa, luces de estudio y cámara. Se usa desde los guiones de cada película."""
import bpy, numpy as np, math, os, pickle, time
from malla import Fina, tubo, anillos_tubo, alisa
import detalles as D
AQUI=os.path.dirname(os.path.abspath(__file__))
def limpia(w=960,h=1200,muestras=48,hilos=0,transp=True):
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.device='CPU'; c.samples=muestras; c.use_adaptive_sampling=True; c.adaptive_threshold=.03; c.adaptive_min_samples=6
    c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.denoising_prefilter='FAST'; c.denoising_input_passes='RGB_ALBEDO_NORMAL'; c.max_bounces=5; c.diffuse_bounces=3; c.glossy_bounces=2; c.transmission_bounces=0; c.volume_bounces=0; c.caustics_reflective=False; c.caustics_refractive=False; c.sample_clamp_indirect=3; c.use_fast_gi=False
    r=s.render; r.resolution_x=w; r.resolution_y=h; r.film_transparent=transp; r.use_persistent_data=True; hilos=int(os.environ.get('HILOS',hilos)); r.threads_mode='FIXED' if hilos else 'AUTO'; r.threads=hilos or 4; r.image_settings.file_format='PNG'; r.image_settings.color_mode='RGBA' if transp else 'RGB'; r.image_settings.compression=15
    s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast' if 'AgX - Medium High Contrast' in [i.identifier for i in s.view_settings.bl_rna.properties['look'].enum_items] else 'None'; w_=bpy.data.worlds.new('m'); s.world=w_; w_.use_nodes=True; b=w_.node_tree.nodes['Background']; b.inputs[0].default_value=(.8,.76,.72,1); b.inputs[1].default_value=.35
    return s
class N:
    """Ayuda mínima para armar nodos."""
    def __init__(s,nombre): s.m=bpy.data.materials.new(nombre); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear(); s.sal=s.n('ShaderNodeOutputMaterial')
    def n(s,tipo,**k):
        q=s.t.nodes.new(tipo)
        for a,v in k.items():
            if a.startswith('i_'): pass
            else: setattr(q,a,v)
        return q
    def l(s,a,b): s.t.links.new(a,b)
    def mate(s,op,a,b=None,c=None):
        q=s.n('ShaderNodeMath',operation=op)
        for i,v in enumerate((a,b,c)):
            if v is None: continue
            if isinstance(v,(int,float)): q.inputs[i].default_value=v
            else: s.l(v,q.inputs[i])
        return q.outputs[0]
    def mezcla(s,f,a,b):
        q=s.n('ShaderNodeMix',data_type='RGBA')
        for i,v in ((0,f),(6,a),(7,b)):
            if isinstance(v,(int,float)): q.inputs[i].default_value=v
            elif isinstance(v,tuple): q.inputs[i].default_value=(*v,1)
            else: s.l(v,q.inputs[i])
        return q.outputs[2]
TINTAS={'hueso':dict(base=(.62,.555,.47),claro=(.86,.79,.69),brillo=(1,.98,.94),vello=.10,jaspe=.55,hilo=(.5,.47,.42),estampa=(.05,.05,.05),pelo=.0),
        'negro':dict(base=(.0062,.0074,.0112),claro=(.0150,.0178,.0255),brillo=(.42,.50,.66),vello=.20,jaspe=.55,hilo=(.012,.014,.020),estampa=(.052,.061,.076),pelo=.0),
        'gris':dict(base=(.235,.236,.238),claro=(.62,.62,.615),brillo=(.95,.95,.95),vello=.08,jaspe=1.,hilo=(.26,.26,.26),estampa=(.215,.217,.236),pelo=.0)}
def felpa(nombre,tinta,img=None,adentro=False,rib=False,uvcm=1.,micro=1.,trama=0.):
    """Punto de felpa: fibra jaspeada, vello que atrapa luz de lado, y el relieve de costuras de la textura."""
    q=N(nombre); t=TINTAS[tinta]; uv=q.n('ShaderNodeUVMap',uv_map='cm').outputs[0]; bs=q.n('ShaderNodeBsdfPrincipled'); q.l(bs.outputs[0],q.sal.inputs[0])
    def ruido(e,det,rug,estira=None):
        v=uv
        if estira: m=q.n('ShaderNodeMapping'); m.inputs['Scale'].default_value=estira; q.l(uv,m.inputs[0]); v=m.outputs[0]
        z=q.n('ShaderNodeTexNoise'); z.inputs['Scale'].default_value=e; z.inputs['Detail'].default_value=det; z.inputs['Roughness'].default_value=rug; q.l(v,z.inputs['Vector']); return z.outputs[0]
    fib=ruido(3.6,3,.72,(.36,1.,1.)); fin=ruido(10.,2,.7,(.42,1.,1.)); nube=ruido(.09,2,.5)
    f=q.mate('ADD',q.mate('MULTIPLY',fib,.62),q.mate('MULTIPLY',fin,.38)); r=q.n('ShaderNodeMapRange'); r.inputs[1].default_value=.33; r.inputs[2].default_value=.67; q.l(f,r.inputs[0]); 
    col=q.mezcla(q.mate('MULTIPLY',r.outputs[0],t['jaspe']),t['base'],t['claro'])
    if adentro: col=q.mezcla(.35,col,tuple(min(1,1.5*x) for x in t['base']))
    q.l(col,bs.inputs['Base Color']); bs.inputs['Roughness'].default_value=.92; bs.inputs['Specular IOR Level'].default_value=.18
    bs.inputs['Sheen Weight'].default_value=t['vello']*(1.3 if adentro else 1); bs.inputs['Sheen Roughness'].default_value=.42; bs.inputs['Sheen Tint'].default_value=(*t['brillo'],1)
    alt=q.mate('ADD',q.mate('MULTIPLY',q.mate('SUBTRACT',f,.5),.075*micro),q.mate('MULTIPLY',q.mate('SUBTRACT',nube,.5),.0))
    if trama: alt=q.mate('ADD',alt,q.mate('ADD',q.mate('MULTIPLY',q.mate('SUBTRACT',ruido(.16,3,.55,(1.,.7,1.)),.5),.62*trama),q.mate('MULTIPLY',q.mate('SUBTRACT',ruido(.75,2,.5,(.6,1.,1.)),.5),.10*trama)))
    if img is not None and not adentro:
        a=q.n('ShaderNodeUVMap',uv_map='atlas').outputs[0]; im=q.n('ShaderNodeTexImage'); im.image=img; im.interpolation='Cubic'; im.extension='EXTEND'; q.l(a,im.inputs[0]); sp=q.n('ShaderNodeSeparateColor'); q.l(im.outputs[0],sp.inputs[0])
        h=q.mate('MULTIPLY',q.mate('SUBTRACT',sp.outputs[0],.5),.5); alt=q.mate('ADD',alt,h)
    b=q.n('ShaderNodeBump'); b.inputs['Strength'].default_value=1.; b.inputs['Distance'].default_value=1.; q.l(alt,b.inputs['Height']); q.l(b.outputs[0],bs.inputs['Normal'])
    return q.m
def liso(nombre,color,rug=.6,spec=.3,vello=0.,brillo=(1,1,1),ruido=0.,esc=8.,estira=None,var=0.,metal=0.):
    q=N(nombre); bs=q.n('ShaderNodeBsdfPrincipled'); bs.inputs['Metallic'].default_value=metal; q.l(bs.outputs[0],q.sal.inputs[0]); bs.inputs['Base Color'].default_value=(*color,1); bs.inputs['Roughness'].default_value=rug; bs.inputs['Specular IOR Level'].default_value=spec; bs.inputs['Sheen Weight'].default_value=vello; bs.inputs['Sheen Tint'].default_value=(*brillo,1)
    if ruido:
        uv=q.n('ShaderNodeUVMap',uv_map='cm').outputs[0]; 
        if estira: mp=q.n('ShaderNodeMapping'); mp.inputs['Scale'].default_value=estira; mp.inputs['Rotation'].default_value=(0,0,.35); q.l(uv,mp.inputs[0]); uv=mp.outputs[0]
        z=q.n('ShaderNodeTexNoise'); z.inputs['Scale'].default_value=esc; z.inputs['Detail'].default_value=3; q.l(uv,z.inputs['Vector'])
        if var: q.l(q.mezcla(q.mate('MULTIPLY',z.outputs[0],1.),tuple(x*(1-var) for x in color),tuple(min(1,x*(1+var)) for x in color)),bs.inputs['Base Color'])
        b=q.n('ShaderNodeBump'); b.inputs['Distance'].default_value=1.; b.inputs['Strength'].default_value=1.; q.l(q.mate('MULTIPLY',z.outputs[0],ruido),b.inputs['Height']); q.l(b.outputs[0],bs.inputs['Normal'])
    return q.m
def objeto(nombre,V,T,uvs=None,mats=(),mi=None,suave=True):
    m=bpy.data.meshes.new(nombre); m.vertices.add(len(V)); m.vertices.foreach_set('co',np.asarray(V,np.float32).ravel()); m.loops.add(len(T)*3); m.loops.foreach_set('vertex_index',np.asarray(T,np.int32).ravel()); m.polygons.add(len(T)); m.polygons.foreach_set('loop_start',np.arange(0,len(T)*3,3,dtype=np.int32))
    if mi is not None: m.polygons.foreach_set('material_index',np.asarray(mi,np.int32))
    m.polygons.foreach_set('use_smooth',np.full(len(T),suave))
    for n,u in (uvs or {}).items(): l=m.uv_layers.new(name=n); l.data.foreach_set('uv',np.asarray(u,np.float32).ravel())
    for q in mats: m.materials.append(q)
    m.update(); m.validate(); o=bpy.data.objects.new(nombre,m); bpy.context.collection.objects.link(o); return o
def mueve(o,V): o.data.vertices.foreach_set('co',np.asarray(V,np.float32).ravel()); o.data.update()
def viaja(o,A,B):
    """La malla va de A (cuadro 1) a B (cuadro 2); sirve para el desenfoque de movimiento."""
    if not o.data.shape_keys:
        bpy.context.preferences.edit.keyframe_new_interpolation_type='LINEAR'; o.shape_key_add(name='a'); k=o.shape_key_add(name='b')
        k.value=0; k.keyframe_insert('value',frame=1); k.value=1; k.keyframe_insert('value',frame=2); o.cycles.use_deform_motion=True; o.cycles.motion_steps=1
    K=o.data.shape_keys.key_blocks; K[0].data.foreach_set('co',np.asarray(A,np.float32).ravel()); K[1].data.foreach_set('co',np.asarray(B,np.float32).ravel()); mueve(o,A)
_tex={}
FILOS=[(p,b) for p in ('delI','delD','traI','traD') for b in ('tiro','lateral','entrepierna')]
def imagen(g,clave):
    import hashlib,inspect; dibuja=D.textura_pants if clave=='pants' else D.textura; f=f'{AQUI}/tex_{clave}_{hashlib.md5(np.round(g.uv,2).tobytes()+(inspect.getsource(D.textura)+(inspect.getsource(dibuja)+str(D.HILERAS) if clave=="pants" else "")).encode()+str(D.ARRUGA).encode()).hexdigest()[:8]}.png'
    if clave not in _tex:
        import cv2; lug=D.acomoda(g)
        if not os.path.exists(f): H,R,C=dibuja(g,lug); im=np.dstack([np.clip(C,0,1)*65535,(R>0)*65535.,np.clip(H/.5+.5,0,1)*65535]).astype(np.uint16); tmp=f'{f}.{os.getpid()}.png'; cv2.imwrite(tmp,im); os.replace(tmp,f)
        i=bpy.data.images.load(f); i.colorspace_settings.name='Non-Color'; _tex[clave]=(i,lug)
    return _tex[clave]
class Ropa:
    """Una prenda lista para renderizar: tela, hilos y estampados que siguen a la simulación."""
    def __init__(s,g,tinta='negro',clave='hoodie',niveles=1,hilos=True,espalda=True,pecho=True,micro=1.):
        s.g=g; s.f=Fina(g,niveles,filos=FILOS if clave=='pants' else ()); im,lug=imagen(g,clave); f=s.f; s.obs={}; L=np.array([lug[k] for k in range(len(g.piezas))]); cm=f.uvs; at=(cm+L[f.pzs][:,None])/D.LADO; at[...,1]=1-at[...,1]
        cmg=cm+L[f.pzs][:,None]*1.; s.mats=[felpa(tinta+'_fuera',tinta,im,micro=micro),felpa(tinta+'_dentro',tinta,None,adentro=True,micro=micro)]
        dobles=np.array([n.startswith(('capucha','puno','pretina','cintura')) for n in g.nombres]); mi=np.where((f.cara==1)&~dobles[f.pzs],1,0)
        s.tela=objeto('tela_'+tinta,np.zeros((2*f.n+len(f.bv),3)),f.tri,{'cm':cmg,'atlas':at},s.mats,mi); s.extra=[]; s.cordones=[]; s.M=alisa(g) if clave=='pants' else None
        t=TINTAS[tinta]; x0=np.zeros((len(g.uv),3)); f.vertices(np.c_[g.uv,np.zeros(len(g.uv))])
        def lugar(pie,uv):
            if isinstance(pie,str): return f.ubica(pie,uv)
            i_=np.zeros((len(uv),3),int); w_=np.zeros((len(uv),3))
            for k in np.unique(pie): m=pie==k; a,b=f.ubica(g.nombres[k],uv[m]); i_[m]=a; w_[m]=b
            return i_,w_
        def pon(nom,pie,uv,h,T,mat):
            ub=lugar(pie,uv); o=objeto(nom+tinta,np.zeros((len(uv),3)),T,{'cm':uv[T]},[mat]); s.extra.append((o,ub,h.copy(),h)); s.obs[nom]=len(s.extra)-1
        if hilos: P,H,T,K=D.arma_hilos(g); pon('hilo',K,P,H,T,liso('hilo_'+tinta,t['hilo'],.55,.35,.3,t['brillo']))
        if clave=='pants':
            cl=(.165,.168,.176) if tinta=='negro' else (.72,.72,.71)
            P,H,T,K=D.arma_contornos(g); pon('contorno',K,P,H,T,liso('contorno_'+tinta,cl,.6,.3,.3,(1,1,1),.05,5.))
            mt=liso('metal_'+tinta,(.30,.30,.32) if tinta=='negro' else (.55,.55,.56),.30,.5,metal=1.); mc=liso('cordon_'+tinta,(.16,.165,.175) if tinta=='negro' else (.42,.42,.42),.7,.3,.4,(1,1,1),.05,5.,(1.,2.2,1.)); aro,hueco=D.ojales(); pon('ojal','cinturaF',*aro,mt); pon('hueco','cinturaF',*hueco,liso('hueco',(.002,.002,.002),.9,.1))
            for K,U,h in D.ruta_cordon(g):   # el cordón y su punta de metal comparten la misma curva
                n=len(U); d=np.arange(n)[:,None]-np.arange(n)[None]; G=np.exp(-(d/np.minimum(2.6,np.arange(n)*.8+.05)[:,None])**2/2); G/=G.sum(1,keepdims=True); a=n-6; l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(U,axis=0),axis=1)*np.where(np.diff(K)==0,1,0))]; partes=[]
                for nom,i,r,m in (('cordon',np.arange(a+1),np.full(a+1,.29),mc),('punta',np.r_[a,np.arange(a,n),n-1],np.r_[.05,np.full(n-a,.335),.02],mt)): ld=12; uv=np.stack(np.broadcast_arrays(np.linspace(0,2*np.pi,ld,endpoint=False)[None]*.3,l[i][:,None]),-1).reshape(-1,2); T=anillos_tubo(len(i),ld); partes.append((objeto(nom+tinta,np.zeros((len(i)*ld,3)),T,{'cm':uv[T]},[m]),i,r))
                s.cordones.append((lugar(K,U),h,G,partes))
            _,(P,H,T)=D.bordado(); pon('bordado','delI',P,H,T,liso('bordado_'+tinta,(.05,.052,.06) if tinta=='negro' else (.10,.10,.105),.5,.4,.2,(1,1,1),.03,9.,(4.,.6,1.)))
        if clave=='hoodie':
            if espalda:
                ng=tinta=='negro'; _,(P,H,T)=D.estampa(alto=.12,redondo=.14) if ng else D.estampa()   # vinil arrugado en negro, puff en gris
                pon('estampa','espalda',P,H,T,liso('estampa_'+tinta,t['estampa'],.36 if ng else .42,.5,.0,t['brillo'],.20 if ng else .06,.42 if ng else .4,(1.5,.7,1) if ng else None,.28 if ng else .06))
            if pecho: _,(P,H,T)=D.emblema(); pon('emblema','frente',P,H,T,liso('emblema_'+tinta,tuple(min(1,x*3.2+.03) for x in t['base']) if tinta=='negro' else t['estampa'],.36,.5))
    def pose(s,x):
        if s.M is not None: x=s.M@x
        mueve(s.tela,s.f.vertices(x))
        for o,ub,h,_ in s.extra: mueve(o,s.f.monta(ub,h))
        for ub,h,G,partes in s.cordones:
            C=G@s.f.monta(ub,h)
            for o,i,r in partes: mueve(o,tubo(C,i,r))
    def objetos(s): return [s.tela]+[e[0] for e in s.extra]+[q[0] for c in s.cordones for q in c[3]]
def mira(o,p):
    from mathutils import Vector
    o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def camara(pos,hacia,foco=70,ancho=36.,dof=None,fst=4.):
    c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); bpy.context.collection.objects.link(o); o.location=pos; mira(o,hacia); c.lens=foco; c.sensor_width=ancho; c.clip_start=.1; c.clip_end=1e5; bpy.context.scene.camera=o
    if dof: c.dof.use_dof=True; c.dof.focus_distance=dof; c.dof.aperture_fstop=fst
    return o
def luz(pos,hacia,tam,watts,color=(1,1,1),tamy=None,nombre='l'):
    l=bpy.data.lights.new(nombre,'AREA'); l.shape='RECTANGLE'; l.size=tam; l.size_y=tamy or tam; l.energy=watts; l.color=color; o=bpy.data.objects.new(nombre,l); bpy.context.collection.objects.link(o); o.location=pos; mira(o,hacia); o.visible_camera=False; return o
def estudio(fuerza=1.,sombra=False,suelo=52.,tipo='lado'):
    """Luz de producto: ventana grande y rasante a la izquierda, contraluz fuerte y poco relleno, para que se lean los pliegues."""
    k=1e4*fuerza
    if tipo=='lado': L=[luz((-300,-120,240),(0,0,112),150,330*k,(1,.965,.92),260,'principal'),luz((260,150,210),(0,0,120),60,190*k,(.92,.96,1),260,'contra'),luz((-120,260,260),(0,0,130),120,120*k,(1,.97,.93),80,'pelo'),luz((120,-420,70),(0,0,105),300,26*k,(1,.95,.9),200,'relleno')]
    elif tipo=='suave': L=[luz((-330,-230,270),(0,0,112),230,330*k,(1,.985,.965),260,'principal'),luz((330,-260,150),(0,0,112),260,26*k,(.95,.97,1),260,'relleno'),luz((230,250,250),(0,0,125),130,130*k,(.95,.97,1),220,'contra'),luz((-150,240,280),(0,0,130),160,90*k,(1,.98,.95),140,'pelo')]
    elif tipo=='noche': L=[luz((-330,-70,235),(0,0,112),110,430*k,(1,.985,.965),240,'principal'),luz((270,170,205),(0,0,120),50,300*k,(.86,.93,1),280,'contra'),luz((-150,270,250),(0,0,130),110,150*k,(1,.97,.93),80,'pelo'),luz((140,-420,60),(0,0,105),300,9*k,(.95,.97,1),200,'relleno')]
    elif tipo=='bandera': L=[luz((-190,-85,165),(95,0,36),46,390*k,(1,.972,.94),200,'principal'),luz((330,120,140),(100,0,40),60,120*k,(.94,.97,1),220,'contra'),luz((90,-460,40),(75,0,37),320,15*k,(1,.98,.96),260,'relleno')]
    elif tipo=='alto': L=[luz((-90,-120,400),(0,0,112),200,360*k,(1,.965,.92),200,'principal'),luz((280,120,170),(0,0,120),60,170*k,(.92,.96,1),260,'contra'),luz((-280,120,170),(0,0,120),60,170*k,(1,.97,.93),260,'contra2'),luz((0,-420,60),(0,0,105),300,30*k,(1,.95,.9),200,'relleno')]
    if sombra:
        import bmesh; me=bpy.data.meshes.new('piso'); bm=bmesh.new(); bmesh.ops.create_grid(bm,x_segments=1,y_segments=1,size=1200); bm.to_mesh(me); o=bpy.data.objects.new('piso',me); bpy.context.collection.objects.link(o); o.location.z=suelo; o.is_shadow_catcher=True; me.materials.append(liso('piso',(.7,.64,.57),.9,.1))
    return L
def dispara(ruta): bpy.context.scene.render.filepath=ruta; bpy.ops.render.render(write_still=True)
def sombra_piso(r,cam,suelo,w,h,sigma=9.,alto=95.,esc=1.):
    """Sombra suave en el piso: la silueta vista desde arriba, más difusa mientras más lejos está del suelo."""
    import cv2; P=r if isinstance(r,np.ndarray) else np.vstack([q.f.P for q in (r if isinstance(r,(list,tuple)) else [r])]); n=400; e=1.1; X=np.clip(((P[:,0]+n*e/2)/e).astype(int),0,n-1); Y=np.clip(((P[:,1]+n*e/2)/e).astype(int),0,n-1); m=np.zeros((n,n),np.float32)
    for z0,z1,s in ((0,12,.7),(12,40,1.),(40,90,1.7),(90,400,2.6)):
        q=(P[:,2]-suelo>=z0)&(P[:,2]-suelo<z1); b=np.zeros((n,n),np.uint8); b[Y[q],X[q]]=1; b=cv2.morphologyEx(b,cv2.MORPH_CLOSE,np.ones((7,7),np.uint8)).astype(np.float32); m=1-(1-m)*(1-cv2.GaussianBlur(b,(0,0),sigma*s/e)*(1 if s<2 else .55))
    from mathutils import Vector; M=np.array(cam.matrix_world.inverted()); f=cam.data.lens/cam.data.sensor_width*max(w,h)
    px=[]; mu=[]
    for a,b in ((0,0),(n,0),(n,n),(0,n)):
        c=M@np.array([a*e-n*e/2,b*e-n*e/2,suelo,1]); px.append([w/2+f*c[0]/max(-c[2],1),h/2-f*c[1]/max(-c[2],1)]); mu.append([a,b])
    Hm=cv2.getPerspectiveTransform(np.float32(mu),np.float32(px)); return cv2.warpPerspective(m,Hm,(w,h),flags=cv2.INTER_LINEAR)*esc
def compon(ruta,sal,fondo,sombra=None,fuerza=.55,color=(70,52,38)):
    """Pone el cuadro sobre un color exacto, con su sombra en el piso."""
    import cv2; im=cv2.imread(ruta,-1); im=im.astype(np.float32)/(65535. if im.dtype==np.uint16 else 255.); a=im[...,3:]; c=np.ones_like(im[...,:3])*np.array(fondo[::-1],np.float32)/255
    if sombra is not None: k=np.clip(sombra*fuerza,0,1)[...,None]; c=c*(1-k)+np.array(color[::-1],np.float32)/255*k
    cv2.imwrite(sal,np.clip((im[...,:3]*a+c*(1-a))*255+.5,0,255).astype(np.uint8))
