import sys,json;sys.path.insert(0,'/home/claude')
import numpy as np
from scipy.spatial import cKDTree
import build,interior,scan,emit,render
from kit import *
YC=scan.YC
parts=[dict(p) for p in build.PARTS]+[dict(p) for p in interior.P]
# ---- material fixes from real-life reference (lens coatings are dark blue/violet glass) ----
def setmat(name,**kw):
    for p in parts:
        if p['name']==name: p['mat'].update(kw)
setmat('Front camera lens',c=[0.0022,0.0036,0.0154],m=0.0,r=0.07)
setmat('Main camera lens (48 MP)',c=[0.048,0.058,0.112],m=0.0,r=0.08)
setmat('Ultra Wide camera lens (48 MP)',c=[0.028,0.025,0.039],m=0.0,r=0.08)
setmat('Telephoto camera lens (48 MP)',c=[0.026,0.024,0.037],m=0.0,r=0.08)
setmat('Back glass (frosted)',a=1.0)
setmat('Display window glass',c=[0,0,0],a=0.04,r=0.03,k=1.0,eg=2.5,bm=1)
setmat('Front cover glass bezel (Ceramic Shield 2)',c=[0.0015,0.0015,0.002],r=0.05,k=1.0,eg=2.5)
setmat('Face ID sensor window',c=[0.002,0.002,0.003],k=0.2)
setmat('Camera plateau black glass',k=0.08,dz=[[24.65,67.38,6.7],[24.7,48.13,6.7],[6.5,57.73,6.7]])
setmat('Camera plateau glass',holes=[[24.65,67.38,5.9],[24.7,48.13,5.9],[6.5,57.73,5.9]],dz=[[24.65,67.38,6.7],[24.7,48.13,6.7],[6.5,57.73,6.7]])
setmat('Flash LED',c=[0.45,0.40,0.28],k=0.5)
setmat('Flash reflector',k=0.3)
setmat('Flash window glass',k=0.5)
setmat('Lens housing rings',c=[0.003,0.003,0.004],r=0.35,k=0.3)
setmat('Main lens outer coating',c=[0,0,0],a=0.5,r=0.05,k=0.6,coat=0.6)
for _n,_t in (('Main camera lens (48 MP)','lens1'),('Ultra Wide camera lens (48 MP)','lens2'),('Telephoto camera lens (48 MP)','lens3')):
    setmat(_n,c=[0.0,0.0,0.0],r=0.06,k=0.6,coat=0.6,tex=_t,ts=1.0)
setmat('Front camera lens housing',c=[0.002,0.002,0.003],r=0.04,k=1.0,eg=2.5)
setmat('Front camera lens',c=[0,0,0],r=0.06,k=0.7,coat=0.5,tex='lensF',ts=1.3)
setmat('Face ID sensor window',c=[0.002,0.002,0.003],r=0.04,k=1.0,eg=2.5)
setmat('LiDAR / IR window',c=[0.004,0.004,0.006],k=0.25)
setmat('Front camera window',a=0.02,k=0.2,eg=2.5,bm=1)
setmat('Flash window glass',c=[0.05,0.052,0.056],a=0.45,r=0.05)
# ---- screen texture: scan wallpaper + black Dynamic Island pill baked in ----
import io,base64
from PIL import Image,ImageDraw
def make_screen_tex():
    im=Image.open('/home/claude/in/textures/iPhone_18_Pro_Screen_Burgundy.jpg_9.jpeg').convert('RGB');W,H=im.size
    X0,SWm,Y0,SHm=-36.515,73.03,2.391,158.487
    px=lambda x:(x-X0)/SWm*W;py=lambda y:(1-(y-Y0)/SHm)*H
    SS=4;mk=Image.new('L',(W*SS//4,H*SS//4),0);dm=ImageDraw.Draw(mk);q=SS/4
    dm.rounded_rectangle([px(-8.2)*q,py(159.1)*q,px(8.1)*q,py(151.8)*q],radius=(py(151.8)-py(159.1))*q/2,fill=255)
    mk=mk.resize((W,H),Image.LANCZOS);im=Image.composite(Image.new('RGB',(W,H),(0,0,0)),im,mk)
    im=im.resize((384,768),Image.LANCZOS);b=io.BytesIO();im.save(b,'JPEG',quality=84);return 'data:image/jpeg;base64,'+base64.b64encode(b.getvalue()).decode()
def _dataurl(path):
    return 'data:image/jpeg;base64,'+base64.b64encode(open(path,'rb').read()).decode()
TEXTURES={'lens1':_dataurl('/home/claude/in/textures/iPhone_18_Pro_Lens_01.jpg_3.jpeg'),'lens2':_dataurl('/home/claude/in/textures/iPhone_18_Pro_Lens_02.jpg_7.jpeg'),'lens3':_dataurl('/home/claude/in/textures/iPhone_18_Pro_Lens_03.jpg_8.jpeg'),'lensF':_dataurl('/home/claude/in/textures/CameraFront_BC.jpg_0.jpeg')}
LENSUV={'Main camera lens (48 MP)':7,'Ultra Wide camera lens (48 MP)':25,'Telephoto camera lens (48 MP)':26,'Front camera lens':0}
for p in parts:
    if p['name'] in LENSUV:
        i=LENSUV[p['name']];pr=scan.J['meshes'][i]['primitives'][0];uv0=scan.acc(scan.J,scan.B,pr['attributes']['TEXCOORD_0']).astype('f8')
        nv=len(p['mesh'][0]);u=np.zeros((nv,2));u[:len(uv0)]=uv0;p['uv']=u
_INT={q['name'] for q in interior.P}
for p in parts:
    if p['name'] in _INT and p['name'] not in('OLED emissive layer (active area)',):
        p['mat']=dict(p['mat']);p['mat'].setdefault('k',0.6);p['mat']['amb']=0.55
# ---- keep a copy of original (un-centred) exterior surfaces for leak check ----
ext_pts=np.vstack([scan.mesh(i)[0] for i in (32,2,4,6,28,8,12)])
# ---- flat glass: force exact flat normals on the display window so it reflects like real flat glass ----
for p in parts:
    if p['name']=='Display window glass':
        P_,N_,I_=p['mesh'];N2=N_.copy();top=P_[:,2]>4.30;N2[top]=[0,0,1.0];bot=(P_[:,2]<3.6)&(P_[:,2]>3.4);N2[bot]=[0,0,-1.0];p['mesh']=(P_,N2,I_)
# ---- centre y ----
for p in parts:
    P_,N_,I_=p['mesh'];P_=P_.copy();P_[:,1]-=YC;p['mesh']=(P_,N_,I_)
for p in parts:
    if p['name']=='OLED emissive layer (active area)':
        P_=p['mesh'][0];p['uv']=np.stack([(P_[:,0]+36.515)/73.03,1-((P_[:,1]+YC)-2.391)/158.487],1)
# ---------- fit-check ----------
def sd_rr(x,y,cx,cy,hw,hh,r):
    qx=np.abs(x-cx)-(hw-r);qy=np.abs(y-cy)-(hh-r);return np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0)-r
def sd_ext(x,y,z,cx,cy,hw,hh,r,z0,z1):
    d2=sd_rr(x,y,cx,cy,hw,hh,r);dz=np.abs(z-(z0+z1)/2)-(z1-z0)/2
    return np.minimum(np.maximum(d2,dz),0)+np.hypot(np.maximum(d2,0),np.maximum(dz,0))
def env_depth(V):
    x,y,z=V[:,0],V[:,1]+YC,V[:,2]
    d=[sd_ext(x,y,z,0,YC,39.48,81.67,12.4,-4.375,4.322),
       sd_ext(x,y,z,0,138.95,36.15,21.6,8,-7.18,-4.0),
       sd_ext(x,y,z,15.6,139.4,17.3,17.9,6,-9.2,-7.1)]
    return -np.min(d,axis=0)
tree=cKDTree(ext_pts)
from scipy.ndimage import distance_transform_edt
RES=0.3;gx=np.arange(-40.5,40.5,RES);gy=np.arange(-83,83,RES);gz=np.arange(-10,5.5,RES)
def _vox():
    X,Y,Z=np.meshgrid(gx,gy,gz,indexing='ij');V=np.stack([X.ravel(),Y.ravel(),Z.ravel()],1)
    x,y,z=V[:,0],V[:,1]+YC,V[:,2]
    d=np.min([sd_ext(x,y,z,0,YC,39.48,81.67,12.4,-4.375,4.322),sd_ext(x,y,z,0,138.95,36.15,21.6,8,-7.18,-4.0),sd_ext(x,y,z,15.6,139.4,17.3,17.9,6,-9.2,-7.1)],axis=0)
    inside=(d<0).reshape(X.shape);return distance_transform_edt(inside)*RES
CLEAR=_vox()
def env_depth(V):
    ix=np.clip(np.round((V[:,0]-gx[0])/RES).astype(int),0,len(gx)-1);iy=np.clip(np.round((V[:,1]-gy[0])/RES).astype(int),0,len(gy)-1);iz=np.clip(np.round((V[:,2]-gz[0])/RES).astype(int),0,len(gz)-1)
    return CLEAR[ix,iy,iz]
EXC={'Flexible OLED substrate (polyimide + TFT backplane)':0.8,'OLED emissive layer (active area)':0.8,'Display perimeter seal gasket (waterproof adhesive)':0.8,'Touch sensor + polarizer film':0.8,'Optically clear adhesive (OCA)':0.8,'Copper EMI shielding foil':0.8,'Graphite heat-spreader sheet':0.8,'Ambient light + proximity sensor':0.8,'Display touch controller IC':0.8,'OLED display panel':0.8,'Display flex cable + driver IC':0.8,'Wireless charging coil (Qi2 windings)':0.9,'Qi2 magnet array':0.9,'Ferrite shielding sheet':0.9,'LiDAR scanner module':0.9,'Flash LED module':0.9,'Rear microphone module':0.9}
def leak_check(verbose=True):
    bad=[];worst={}
    INT={q['name'] for q in interior.P}
    for p in parts:
        if p['name'] not in INT:continue
        V=p['mesh'][0].astype('f8').copy();V[:,1]+=YC
        Vc=V.copy();Vc[:,1]-=YC
        dep=env_depth(Vc);nn,_=tree.query(V);cl=np.minimum(dep,nn)
        th=EXC.get(p['name'],1.25);m=cl.min()
        worst[p['name']]=round(float(m),2)
        if m<th-0.02:bad.append((p['name'],round(float(m),2),th))
    return bad,worst
if __name__=='__main__':
    bad,worst=leak_check()
    print('LEAK CHECK (min clearance mm):')
    for k,v in sorted(worst.items(),key=lambda kv:kv[1])[:14]:print(f'  {v:5.2f}  {k}')
    print('VIOLATIONS:',bad)
    # overlaps (AABB, interior only)
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    def comps(m):
        P_,N_,I_=m;n=len(P_);g=coo_matrix((np.ones(len(I_)*2),(np.r_[I_[:,0],I_[:,1]],np.r_[I_[:,1],I_[:,2]])),shape=(n,n))
        k,lab=connected_components(g,directed=False);out=[]
        for c in range(k):
            v=P_[lab==c];out.append((v.min(0),v.max(0)))
        return out
    ins=[(p['name'],comps(p['mesh'])) for p in parts if p['name'] in [q['name'] for q in interior.P]]
    ov=[]
    for i in range(len(ins)):
        for j in range(i+1,len(ins)):
            hit=None
            for al,ah in ins[i][1]:
                for bl,bh in ins[j][1]:
                    d=np.minimum(ah,bh)-np.maximum(al,bl)
                    if (d>0.02).all():hit=np.round(d,2).tolist()
            if hit:ov.append((ins[i][0],ins[j][0],hit))
    print('AABB OVERLAPS:',len(ov))
    for o in ov:print('  ',o)
