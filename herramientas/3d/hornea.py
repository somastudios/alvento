"""Hornea la luz del estudio en cada punto de la tela, para varios ángulos de giro. uso: hornea.py web/h.pkl salida parte/partes"""
import sys,os,pickle,time,numpy as np,bpy,math,escena as E
from malla import Fina; from atlas import acomoda
ent,sal,parte=sys.argv[1],sys.argv[2],[int(q) for q in sys.argv[3].split('/')]; PC=float(os.environ.get('PC',4.)); MU=int(os.environ.get('MUESTRAS',40)); NA=int(os.environ.get("NA",12)); t0=time.time()
a=pickle.load(open(ent,'rb')); g,w,C=a['g'],a['w'],a['C']; lug,W,H=acomoda(g); L=np.array([lug[k] for k in range(len(g.piezas))]); f=Fina(g,1); V=f.vertices(C[w,0]); n=len(f.T); s=E.limpia(64,64,MU); s.cycles.use_denoising=False; s.cycles.use_adaptive_sampling=False; s.cycles.max_bounces=6; s.cycles.diffuse_bounces=5
def mat(nombre,px):
    m=bpy.data.materials.new(nombre); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); o=t.nodes.new('ShaderNodeOutputMaterial'); d=t.nodes.new('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value=(.40,.40,.40,1); t.links.new(d.outputs[0],o.inputs[0]); i=bpy.data.images.new(nombre,int(W*px),int(H*px),float_buffer=True,alpha=True); i.colorspace_settings.name='Non-Color'; q=t.nodes.new('ShaderNodeTexImage'); q.image=i; t.nodes.active=q; return m,i
at=(f.uvs+L[f.pzs][:,None])/[W,H]; mf,imf=mat('fuera',PC); md,imd=mat('dentro',PC/2)
fuera=E.objeto('fuera',V,f.tri[:n],{'atlas':at[:n]},[mf]); dentro=E.objeto('dentro',V,f.tri[n:2*n],{'atlas':at[n:2*n]},[md]); canto=E.objeto('canto',V,f.tri[2*n:],{'atlas':at[2*n:]},[mf])
luces=E.estudio(1.,tipo='suave'); eje=bpy.data.objects.new('eje',None); bpy.context.collection.objects.link(eje)
for l in luces: l.parent=eje
b=s.render.bake; b.margin=int(PC*1.2); b.margin_type='EXTEND'; b.use_clear=True
def hornea(o,im,pases):
    for q in bpy.context.selected_objects: q.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.bake(type='DIFFUSE',pass_filter=pases,margin=b.margin,use_clear=True); x=np.empty(im.size[0]*im.size[1]*4,np.float32); im.pixels.foreach_get(x); return x.reshape(im.size[1],im.size[0],4)[...,:3].mean(-1)
r={}
for k in range(parte[0],NA,parte[1]):
    eje.rotation_euler.z=-2*math.pi*k/NA; bpy.context.view_layer.update(); r[('f',k)]=hornea(fuera,imf,{'DIRECT','INDIRECT'}); r[('d',k)]=hornea(dentro,imd,{'DIRECT','INDIRECT'})
    if k%4==0: r[('fd',k)]=hornea(fuera,imf,{'DIRECT'}); r[('dd',k)]=hornea(dentro,imd,{'DIRECT'})
    print(k,round(time.time()-t0),flush=True)
pickle.dump(dict(r=r,W=W,H=H,PC=PC),open(f'{sal}.{parte[0]}','wb'))
