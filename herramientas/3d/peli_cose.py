"""El cosido: guarda la historia completa desde piezas sueltas hasta la prenda puesta, con la misma pose que la vuelta."""
import pickle,numpy as np,tela
from vestir import *
g,x,m=nueva('hoodie',h=1.2,flex=105.,reclina=9.); pose=dict(cabeza=1.,cadera=5.,brazo=20.,brazoD=24.,codo=16.,codoD=30.,frenteI=2.,frenteD=4.,torso=5.)
s,H=viste(g,x,m,pose,112,28,cose=30,baja=(36,78),guarda=True,rep=28,C0k=dict(torso=0.)); reporta(s,g); pickle.dump(dict(g=g,H=H),open('sim/cose.pkl','wb')); print('listo',H.shape)
