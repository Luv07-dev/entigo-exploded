import numpy as np
# ---------- mesh helpers: mesh = (P float32 Nx3, N float32 Nx3, I int32 Mx3) ----------
def merge(ms):
    Ps,Ns,Is=[],[],[];o=0
    for P,N,I in ms:
        Ps.append(P);Ns.append(N);Is.append(I+o);o+=len(P)
    return np.vstack(Ps).astype('f4'),np.vstack(Ns).astype('f4'),np.vstack(Is).astype('i4')
def xf(m,rot=0.0,t=(0,0,0)):
    P,N,I=m;c,s=np.cos(np.radians(rot)),np.sin(np.radians(rot))
    R=np.array([[c,-s,0],[s,c,0],[0,0,1]])
    return (P@R.T+np.array(t)).astype('f4'),(N@R.T).astype('f4'),I
def outline_normals(o):
    prev=np.roll(o,1,0);nxt=np.roll(o,-1,0)
    t=nxt-prev;n=np.stack([t[:,1],-t[:,0]],1);return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-12)
def rrect_outline(cx,cy,w,h,r,seg=6):
    r=max(1e-3,min(r,w/2-1e-3,h/2-1e-3));pts=[]
    for sx,sy,a0 in [(1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)]:
        ccx=cx+sx*(w/2-r);ccy=cy+sy*(h/2-r)
        for k in range(seg+1):
            a=np.radians(a0+90*k/seg);pts.append((ccx+r*np.cos(a),ccy+r*np.sin(a)))
    return np.array(pts)
def circle_outline(cx,cy,r,seg=32):
    a=np.linspace(0,2*np.pi,seg,endpoint=False);return np.stack([cx+r*np.cos(a),cy+r*np.sin(a)],1)
def prism(o,z0,z1,bevel=0.1):
    """convex outline extruded z0..z1 with chamfer bevel; centroid fan caps"""
    n2=outline_normals(o);c=o.mean(0);k=len(o);b=min(bevel,(z1-z0)/2.2)
    Ps,Ns,Is=[],[],[]
    def add(P,N,I=None):
        Ps.append(P);Ns.append(N)
    def vtx(inset,z,nz,nxy):
        p=o-n2*inset;P=np.c_[p,np.full(k,z)]
        N=np.c_[n2*nxy,np.full(k,nz)];N/=np.linalg.norm(N,axis=1,keepdims=True)
        return P,N
    tris=[];base=0;allP=[];allN=[]
    def push(P,N):
        nonlocal base
        allP.append(P);allN.append(N);s=base;base+=len(P);return s
    # caps
    sT=push(np.array([[c[0],c[1],z1]]),np.array([[0,0,1.0]]))
    P,N=vtx(b,z1,1,0);rT=push(P,N)
    for i in range(k):tris.append([sT,rT+i,rT+(i+1)%k])
    sB=push(np.array([[c[0],c[1],z0]]),np.array([[0,0,-1.0]]))
    P,N=vtx(b,z0,-1,0);rB=push(P,N)
    for i in range(k):tris.append([sB,rB+(i+1)%k,rB+i])
    bands=[(b,z1,0.7071,0.7071,0,z1-b),(0,z1-b,1,0,0,z0+b),(0,z0+b,0.7071,-0.7071,b,z0)] if b>0 else [(0,z1,1,0,0,z0)]
    for (ia,za,nxy,nz,ib,zb) in bands:
        P,N=vtx(ia,za,nz,nxy);a=push(P,N);P,N=vtx(ib,zb,nz,nxy);bb=push(P,N)
        for i in range(k):
            j=(i+1)%k;tris+= [[a+i,a+j,bb+j],[a+i,bb+j,bb+i]]
    return np.vstack(allP).astype('f4'),np.vstack(allN).astype('f4'),np.array(tris,'i4')
def box(cx,cy,w,h,z0,z1,r=0.3,bevel=0.1,rot=0.0):
    m=prism(rrect_outline(0,0,w,h,r,4),z0,z1,bevel);return xf(m,rot,(cx,cy,0))
def rrect(cx,cy,w,h,r,z0,z1,bevel=0.12,seg=8):
    return prism(rrect_outline(cx,cy,w,h,r,seg),z0,z1,bevel)
def cyl(cx,cy,r,z0,z1,seg=28,bevel=0.08):
    return prism(circle_outline(cx,cy,r,seg),z0,z1,bevel)
def annulus(cx,cy,ri,ro,z0,z1,seg=72):
    a=np.linspace(0,2*np.pi,seg,endpoint=False);ca,sa=np.cos(a),np.sin(a)
    allP,allN,tris=[],[],[];base=0
    def ring(r,z,nx,nz):
        nonlocal base
        P=np.c_[cx+r*ca,cy+r*sa,np.full(seg,z)];N=np.c_[nx*ca,nx*sa,np.full(seg,nz)]
        allP.append(P);allN.append(N);s=base;base+=seg;return s
    def band(a0,a1):
        for i in range(seg):
            j=(i+1)%seg;tris.extend([[a0+i,a0+j,a1+j],[a0+i,a1+j,a1+i]])
    t0=ring(ri,z1,0,1);t1=ring(ro,z1,0,1);band(t0,t1)
    b0=ring(ri,z0,0,-1);b1=ring(ro,z0,0,-1);band(b1,b0)
    o0=ring(ro,z1,1,0);o1=ring(ro,z0,1,0);band(o1,o0)
    i0=ring(ri,z1,-1,0);i1=ring(ri,z0,-1,0);band(i0,i1)
    return np.vstack(allP).astype('f4'),np.vstack(allN).astype('f4'),np.array(tris,'i4')
# ---------- scan helpers ----------
def weld(P,tol=1e-3):
    q=np.round(P/tol).astype(np.int64);_,first,inv=np.unique(q,axis=0,return_index=True,return_inverse=True);return first,inv.ravel()
def boundary_count(P,I):
    first,inv=weld(P);T=inv[I];T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]
    e=np.vstack([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]);e.sort(1);u,c=np.unique(e,axis=0,return_counts=True);return int((c==1).sum())
def thicken(P,N,I,t):
    """close an open surface by offsetting inward by t (along -normal) and stitching boundary edges"""
    first,inv=weld(P);W=P[first].astype('f8');T=inv[I]
    ok=(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2]);T=T[ok];Iok=I[ok]
    fn=np.cross(W[T[:,1]]-W[T[:,0]],W[T[:,2]]-W[T[:,0]])
    nt=(N[Iok[:,0]]+N[Iok[:,1]]+N[Iok[:,2]]).astype('f8')
    sgn=np.sign((fn*nt).sum(1));sgn[sgn==0]=1
    if sgn.sum()<0: T=T[:,[0,2,1]];fn=-fn
    wn=np.zeros_like(W)
    for k in range(3): np.add.at(wn,T[:,k],fn*(sgn.sum()>=0 or True)*1.0)
    wn/=np.linalg.norm(wn,axis=1,keepdims=True)+1e-12
    # make sure wn agrees with provided normals on average
    Nw=np.zeros_like(W);np.add.at(Nw,inv,N.astype('f8'))
    flip=np.sign((wn*Nw).sum(1));flip[flip==0]=1;wn*=flip[:,None]
    Wi=W-wn*t
    nW=len(W)
    outer=(P.astype('f4'),N.astype('f4'),I.astype('i4'))
    inner=(Wi.astype('f4'),(-wn).astype('f4'),T[:,[0,2,1]].astype('i4'))
    # boundary walls
    e=np.vstack([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]);M=nW+1
    code=e[:,0]*M+e[:,1];rev=e[:,1]*M+e[:,0];bd=e[~np.isin(code,rev)]
    wp,wnrm,wt=[],[],[];base=0
    if len(bd):
        u,v=bd[:,0],bd[:,1];ev=W[v]-W[u];nn=(wn[u]+wn[v]);nn/=np.linalg.norm(nn,axis=1,keepdims=True)+1e-12
        wallN=np.cross(ev,nn);wallN/=np.linalg.norm(wallN,axis=1,keepdims=True)+1e-12
        k=len(bd)
        Pq=np.stack([W[u],W[v],Wi[v],Wi[u]],1).reshape(-1,3);Nq=np.repeat(wallN,4,0)
        idx=np.arange(k)*4;Tq=np.concatenate([np.stack([idx,idx+1,idx+2],1),np.stack([idx,idx+2,idx+3],1)])
        wall=(Pq.astype('f4'),Nq.astype('f4'),Tq.astype('i4'))
        return merge([outer,inner,wall])
    return merge([outer,inner])
def bbox(P): return P.min(0),P.max(0)

def rrect_ring(cx,cy,wo,ho,ro,wi,hi,ri,z0,z1,seg=8):
    oo=rrect_outline(cx,cy,wo,ho,ro,seg);ii=rrect_outline(cx,cy,wi,hi,ri,seg);n=len(oo)
    no=outline_normals(oo);ni=outline_normals(ii);allP,allN,tris=[],[],[];base=0
    def ring(o,z,nxy,nz):
        nonlocal base
        P=np.c_[o,np.full(n,z)];N=np.c_[nxy,np.full(n,nz)] if np.ndim(nxy)>0 else np.c_[np.zeros((n,2)),np.full(n,nz)]
        allP.append(P);allN.append(N);s=base;base+=n;return s
    def band(a,b,flip=False):
        for i in range(n):
            j=(i+1)%n
            tris.extend([[a+i,a+j,b+j],[a+i,b+j,b+i]] if not flip else [[a+i,b+j,a+j],[a+i,b+i,b+j]])
    t0=ring(ii,z1,0,1);t1=ring(oo,z1,0,1);band(t0,t1)
    b0=ring(ii,z0,0,-1);b1=ring(oo,z0,0,-1);band(b1,b0)
    o0=ring(oo,z1,no,0);o1=ring(oo,z0,no,0);band(o1,o0)
    i0=ring(ii,z1,-ni,0);i1=ring(ii,z0,-ni,0);band(i0,i1)
    return np.vstack(allP).astype('f4'),np.vstack(allN).astype('f4'),np.array(tris,'i4')
