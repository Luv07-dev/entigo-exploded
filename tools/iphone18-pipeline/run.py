import sys;sys.path.insert(0,'/home/claude')
import numpy as np,json
import final,emit,render
parts=final.parts
GAP=10.0
FRONT=['CORE','CHIPS','VC','FMOD','DREAR','OLED','FILM','GLASS']
BACK=['BCHIPS','FERR','BMOD','BGLASS']
CHIPN=('A20 Pro','NAND','C2 5G','Apple N1','RF transceiver','Power management','Audio codec','NFC','Board-to-board','Logic board screws')
def key_of(p):
    n,L=p['name'],p['layer']
    if L=='F4':return 'GLASS'
    if L=='F3C':return 'FILM'
    if L=='F3B':return 'OLED'
    if L=='F3':return 'DREAR'
    if L=='F2':return 'FMOD'
    if n.startswith('Vapor chamber'):return 'VC'
    if n.startswith(('RF front-end','Power amplifier','Antenna switch')):return 'BCHIPS'
    if n.startswith('Ferrite'):return 'FERR'
    if L=='F1':return 'CHIPS' if n.startswith(CHIPN) else 'CORE'
    if L=='B1':return 'BMOD'
    if L=='B2':return 'BGLASS'
    if n.startswith(('Flash','LiDAR / IR','Rear microphone')) and L=='F0':return 'BGLASS'   # windows in the plateau
    return 'FRAME'
for p in parts:p['key']=key_of(p)
def zr(k,back):
    zs=np.vstack([[q['mesh'][0][:,2].min(),q['mesh'][0][:,2].max()] for q in parts if q['key']==k])
    lo,hi=zs[:,0].min(),zs[:,1].max();return (-hi,-lo) if back else (lo,hi)
dz={'FRAME':0.0};prev=None
for k in FRONT:
    lo,hi=zr(k,False);dz[k]=(4.322-lo+GAP) if prev is None else dz[prev[0]]+prev[1]-lo+GAP;prev=(k,hi)
prev=None
for k in BACK:
    lo,hi=zr(k,True);dz[k]=-((7.18-lo+GAP) if prev is None else (-dz[prev[0]])+prev[1]-lo+GAP);prev=(k,hi)
# lateral fan-out (dx,dy) so small parts never hide behind each other
LAT={'Camera Control button':(30,0),'Camera Control polished trim':(26,0),'Camera Control sensor flex':(22,0),
 'Pentalobe screws':(0,-28),'USB-C receptacle shell':(0,-34),'USB-C opening trim':(0,-30),'USB-C tongue':(0,-38),'USB-C contact pins':(0,-42),
 'Bottom speaker grille':(0,-20),'Speaker slot polished trim':(0,-24),'Side microphone port':(-26,0),
 'Loudspeaker module':(-18,-12),'Taptic Engine (linear actuator)':(18,-12),'USB-C charging port flex':(0,-16),'Bottom microphone':(14,-14),
 'Earpiece speaker module':(0,14),'TrueDepth module (Face ID dot projector, flood illuminator, IR camera)':(-14,6),'Front camera module (selfie)':(14,6),'Ambient light + proximity sensor':(22,10),
 'Display flex cable + driver IC':(0,-10),'Display touch controller IC':(12,-10),
 'LiDAR scanner module':(-22,0),'Flash LED module':(-22,0),'Rear microphone module':(-22,0),
 'Flash window glass':(-12,0),'Flash housing':(-12,0),'Flash LED':(-12,0),'Flash reflector':(-12,0),'LiDAR / IR window':(-12,0),'Rear microphone':(-12,0),
 'Battery flex + connector tab':(0,10),'Battery label (regulatory markings)':(0,0)}
LNUM={'GLASS':0,'FILM':1,'OLED':2,'DREAR':3,'FMOD':4,'VC':5,'CHIPS':6,'CORE':7,'FRAME':8,'BGLASS':0,'BMOD':1,'FERR':2,'BCHIPS':3}
order=FRONT+BACK
for p in parts:
    k=p['key'];dx,dy=LAT.get(p['name'],(0,0))
    p['offv']=[float(dx),float(dy),float(dz[k])];p['delay']=0.045*(FRONT.index(k)+1 if k in FRONT else BACK.index(k)+1 if k in BACK else 0);p['layer']=LNUM[k]
print({k:round(float(v),1) for k,v in dz.items()})
allP=np.vstack([p['mesh'][0] for p in parts]);lo,hi=allP.min(0),allP.max(0)
meta=dict(size_mm=[round(float(x),2) for x in (hi-lo)],gap=GAP,explodeAxis='z (+ lateral fan-out of small parts)',defaultView=dict(yaw=-28,pitch=14,zoom=1.0),textures=final.TEXTURES,
  explodeLayers={k:LNUM[k] for k in LNUM})
# emit with vector offsets
import pack
out=[]
for p in parts:
    d=pack.pack_part(p,p['delay'],0,p['layer']);d['offset']=[round(x,2) for x in p['offv']];d['key']=p['key'];out.append(d)
model=dict(id='iphone-18-pro-max-burgundy',name='Apple iPhone 18 Pro Max (Burgundy)',parts=out,**meta)
js='(function(){window.EntigoMice=window.EntigoMice||{};window.EntigoMice["iphone-18-pro-max-burgundy"]='+json.dumps(model,separators=(',',':'))+';})();\n'
open('/home/claude/out/model.js','w').write(js);print('model.js bytes',len(js),'parts',len(parts))
json.dump([dict(name=p['name'],group=p['group'],key=p['key'],offset=p['offv']) for p in parts],open('/home/claude/out/parts.json','w'),indent=1)
if len(sys.argv)>1 and sys.argv[1]=='render':
    HB=['Back glass','Apple logo','Camera plateau','Lens housing','Main lens','Main camera','Ultra Wide','Telephoto','LiDAR','Rear micro','Flash']
    render.render([('x_cam',dict(yaw=205,pitch=22,dist=110,target=[12,58,-8])),('x_island',dict(yaw=8,pitch=4,dist=110,target=[0,75,4])),
      ('x_exp',dict(yaw=52,pitch=22,dist=1250,explode=1.0,target=[0,0,6],)),('x_exp_side',dict(yaw=88,pitch=8,dist=1250,explode=1.0,target=[0,0,6])),
      ('x_inside',dict(yaw=190,pitch=18,dist=400,hide=['shell','glass'],hideNames=['Camera plateau']))],w=1600,h=1100)
