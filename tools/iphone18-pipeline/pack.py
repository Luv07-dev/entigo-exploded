import zlib,base64,json,numpy as np
def draw(b):
    c=zlib.compressobj(9,zlib.DEFLATED,-15);return c.compress(b)+c.flush()
def b64(b): return base64.b64encode(b).decode()
def pack_part(p,delay,offset,idx_layer):
    uvb=None
    P,N,I=p['mesh'];P=P.astype('f8')
    # drop degenerate tris
    a,b,c=P[I[:,0]],P[I[:,1]],P[I[:,2]];ar=np.linalg.norm(np.cross(b-a,c-a),axis=1);I=I[ar>1e-9]
    lo,hi=P.min(0),P.max(0);hi=np.maximum(hi,lo+1e-4)
    q=np.round((P-lo)/(hi-lo)*65535-32768).astype('<i2')
    Nn=N/ (np.linalg.norm(N,axis=1,keepdims=True)+1e-12);nq=np.round(Nn*127).astype('i1')
    i32=len(P)>65535
    ib=I.astype('<u4' if i32 else '<u2').ravel().tobytes()
    if p.get('uv') is not None:
        uvb=b64(draw(np.round(np.clip(p['uv'],0,1)*65535).astype('<u2').tobytes()))
    d=dict(name=p['name'],group=p['group'],layer=idx_layer,delay=round(delay,3),offset=[0,0,round(offset,3)],mat=p['mat'],
        nv=len(P),ni=len(I)*3,bb=[[round(float(x),4) for x in lo],[round(float(x),4) for x in hi]],i32=bool(i32),
        p=b64(draw(q.tobytes())),n=b64(draw(nq.tobytes())),i=b64(draw(ib)))
    if uvb:d['uv']=uvb
    return d
