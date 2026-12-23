"""Mide la curva de color que usa Blender (AgX, contraste medio alto) y la ajusta con un polinomio para el sombreador."""
import bpy,numpy as np,escena as E,cv2,os
s=E.limpia(64,64,1); n=2048; x=np.linspace(-13,3.5,n); v=2.**x; im=bpy.data.images.new('r',n,2,float_buffer=True); im.colorspace_settings.name='Linear Rec.709'; p=np.ones((2,n,4),np.float32); p[...,:3]=v[None,:,None]; im.pixels.foreach_set(p.ravel()); im.update()
s.render.image_settings.file_format='PNG'; s.render.image_settings.color_depth='16'; s.render.image_settings.color_mode='RGB'; f=os.path.abspath('cuadros/_agx.png'); im.save_render(f,scene=s); y=cv2.imread(f,-1)[0].astype(float)[:,1]/65535.; print('look',s.view_settings.look)
for a in (-10,-8,-6,-5,-4,-3,-2.47,-2,-1,0,1,2,3): i=np.abs(x-a).argmin(); print(a,round(v[i],4),round(y[i]*255,1),end=' | ')
t=np.clip((x+12)/15,0,1); m=(x>-12)&(x<3); best=None
for g in range(5,10): c=np.polynomial.polynomial.polyfit(t[m],y[m],g); e=np.abs(np.polynomial.polynomial.polyval(t[m],c)-y[m]).max()*255; print('\ngrado',g,'error máx',round(e,2),end='')
c=np.polynomial.polynomial.polyfit(t[m],y[m],8); print('\n',np.round(c,5).tolist()); np.save('agx.npy',np.c_[x,y])
