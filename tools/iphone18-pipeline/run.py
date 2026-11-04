import sys;sys.path.insert(0,'/home/claude')
import numpy as np,json
import final,emit,render
parts=final.parts
# ---------- explode layers (outermost -> innermost), 5 mm gaps ----------
GAP=5.0
LNUM={'F4':0,'B2':0,'F3C':1,'B1':1,'F3B':2,'F3':3,'F2':4,'F1':5,'F0':6}
def ext(layer,back=False):
    zs=np.vstack([np.array([p['mesh'][0][:,2].min(),p['mesh'][0][:,2].max()]) for p in parts if p['layer']==layer])
    lo,hi=zs[:,0].min(),zs[:,1].max();return (-hi,-lo) if back else (lo,hi)
off={'F0':0.0}
front_top=4.322;back_top=7.18   # frame extent along +z / -z
f1=ext('F1');f2=ext('F2');f3=ext('F3');f3b=ext('F3B');f3c=ext('F3C');f4=ext('F4')
off['F1']=float(front_top-f1[0]+GAP)
off['F2']=off['F1']+f1[1]-f2[0]+GAP
off['F3']=off['F2']+f2[1]-f3[0]+GAP
off['F3B']=off['F3']+f3[1]-f3b[0]+GAP
off['F3C']=off['F3B']+f3b[1]-f3c[0]+GAP
off['F4']=off['F3C']+f3c[1]-f4[0]+GAP
b1=ext('B1',True);b2=ext('B2',True)
off['B1']=-(back_top-b1[0]+GAP)
off['B2']=off['B1']-(b1[1]-b2[0]+GAP)
off={k:float(v) for k,v in off.items()};print({k:round(v,2) for k,v in off.items()})
RANK={'F0':0,'F1':1,'F2':2,'F3':3,'F3B':4,'F3C':5,'F4':6,'B1':1,'B2':2}
for p in parts:
    L=p['layer'];p['off']=float(off[L]);p['delay']=0.05*RANK[L];p['layer']=LNUM[L]
allP=np.vstack([p['mesh'][0] for p in parts]);lo,hi=allP.min(0),allP.max(0)
meta=dict(size_mm=[round(float(x),2) for x in (hi-lo)],gap=GAP,explodeAxis='z',defaultView=dict(yaw=-28,pitch=14,zoom=1.0),
  explodeLayers={'cover glass / back glass':0,'touch film + OCA / camera & coil modules':1,'OLED layers + gasket':2,'display rear (graphite, copper, flex)':3,'front sensor modules':4,'core (battery, logic board, speakers)':5,'unibody frame':6},textures=final.TEXTURES)
n=emit.emit(parts,'/home/claude/out/model.js',meta);print('model.js bytes',n,'parts',len(parts))
json.dump([dict(name=p['name'],group=p['group'],layer=p['layer'],off=round(p['off'],2)) for p in parts],open('/home/claude/out/parts.json','w'),indent=1)
if len(sys.argv)>1 and sys.argv[1]=='render':
    render.render([
     ('s_front',dict(yaw=18,pitch=10,dist=330)),
     ('s_back',dict(yaw=198,pitch=10,dist=330)),
     ('s_cam',dict(yaw=205,pitch=22,dist=120,target=[12,58,-8])),
     ('s_open_back',dict(yaw=190,pitch=18,dist=330,hide=['shell','glass'],hideNames=['Camera plateau'])),
     ('s_open_front',dict(yaw=-20,pitch=18,dist=330,hide=['shell','glass','display'],hideNames=['Front camera lens','Face ID sensor','Earpiece grille'])),
     ('s_explode',dict(yaw=62,pitch=16,dist=760,explode=1.0,target=[0,0,0])),
    ])
