import sys,os,json,numpy as np
sys.path.insert(0,'/home/claude/i18b');sys.path.insert(0,'/home/claude/au');sys.path.insert(0,'/home/claude/kb')
import dec18c as _d
from dec18c import load,o
import zlib,base64
from kbt import M,mat
from finish import finish
GM={'shell':'frame','glass':'glass','display':'display','board':'board','power':'power','camera':'camera','speaker':'sound','usb':'ports','flash':'camera','buttons':'controls'}
def grp(n,g):
    if g=='power':
        if re_(n,'Battery'): return 'battery'
        if re_(n,'Ferrite|Qi2|Wireless'): return 'wireless charging'
        if re_(n,'Vapor'): return 'thermal'
    if g=='speaker' and re_(n,'Taptic|Loudspeaker|Earpiece|microphone|grille|trim'): return 'sound'
    return GM[g]
import re
def re_(n,p): return re.search(p,n,re.I) is not None
YS,ZS=81.7,1.75
def lin(c): return [float(x) for x in c]
def parts():
    out=[]
    for p in load():
        q=p['q'];n=q['name'];m=q['mat']
        P=np.c_[-p['P'][:,0],p['P'][:,1]+YS,-p['P'][:,2]-ZS]
        N=np.c_[-p['N'][:,0],p['N'][:,1],-p['N'][:,2]]
        a=float(m.get('a',1.0));mm=float(m['m']);r=float(m['r']);c=lin(m['c'])
        cc=float(m.get('k',0.0));e=(0,0,0);es=0
        if 'k' not in m and (q['group']=='glass' or 'window' in n.lower() or 'coating' in n.lower() or 'lens' in n.lower()):
            cc=1.0 if a<1.0 else 0.35
        if n.startswith('Back glass'): cc=0.3;c=[x*1.6 for x in c]
        if 'Camera plateau glass' in n: c=[0.01,0.012,0.03];a=0.12;r=0.03;cc=1.0
        if re_(n,'camera lens \\(|Main lens outer coating'): cc=1.0
        if re_(n,'Flash LED$'): e=(1.0,0.85,0.45);es=0.2
        off=(-q['offset'][0],q['offset'][1],-q['offset'][2]*float(os.environ.get('ZE',1.4)))
        tex=None
        if m.get('tex'):
            raw=zlib.decompress(base64.b64decode(q['uv']),-15);uv=np.frombuffer(raw,np.uint16).reshape(-1,2)/65535.0
            P0=p['P'];cu=np.linalg.lstsq(np.c_[P0[:,0],np.ones(len(P0))],uv[:,0],rcond=None)[0];cv=np.linalg.lstsq(np.c_[P0[:,1],np.ones(len(P0))],uv[:,1],rcond=None)[0]
            tex=dict(k=m['tex'],a=[float(cu[1]/cu[0]),float(YS-cv[1]/cv[0]),float(-cu[0]),float(cv[0])])
        out.append(dict(tex=tex,n=n,g=grp(n,q['group']),mat=mat(c,mm,r,cc,e,es,a),mesh=M(P,N,p['I']),off=off,dl=float(q['delay'])))
    return out
if __name__=='__main__':
    pd=parts();print(len(pd))
    json.dump([[d['n'],d['g'],[round(float(v),2) for v in d['off']]] for d in pd],open('/tmp/i18c_meta.json','w'))
    allp=np.concatenate([d['mesh'].P for d in pd]);print(allp.min(0).round(1),allp.max(0).round(1))
    sz=allp.max(0)-allp.min(0)
    finish('iphone18',pd,[round(78.97,2),round(163.36,2),round(float(sz[2]),1)],[-0.85,0.22],'/home/claude/au/web/out_i18c.js',extra_meta=dict(textures=o['textures']),fit=int(os.environ.get('FIT',480)),target=[0,81.7,0])
