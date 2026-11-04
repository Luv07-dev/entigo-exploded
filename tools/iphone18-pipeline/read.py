import json,struct,numpy as np,sys
def load(p):
    b=open(p,'rb').read()
    jl,_=struct.unpack('<II',b[12:20]); j=json.loads(b[20:20+jl]); o=20+jl
    bl,_=struct.unpack('<II',b[o:o+8]); bin_=b[o+8:o+8+bl]
    return j,bin_
def acc(j,bin_,i):
    a=j['accessors'][i]; bv=j['bufferViews'][a['bufferView']]
    ct={5126:'f4',5123:'u2',5125:'u4',5121:'u1',5120:'i1',5122:'i2'}[a['componentType']]
    n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
    off=bv.get('byteOffset',0)+a.get('byteOffset',0)
    st=bv.get('byteStride')
    isz=np.dtype(ct).itemsize*n
    if st and st!=isz:
        arr=np.frombuffer(bin_,dtype='u1',count=st*a['count'],offset=off).reshape(a['count'],st)[:,:isz].copy().view(ct).reshape(a['count'],n)
    else:
        arr=np.frombuffer(bin_,dtype=ct,count=a['count']*n,offset=off).reshape(a['count'],n)
    return arr
if __name__=='__main__':
    j,b=load('in/source/apple_iphone_18_pro_max_burgundy.glb')
    print(len(b), j.keys())
    print('meshes',len(j['meshes']),'nodes',len(j['nodes']),'mats',len(j['materials']))
    for i,m in enumerate(j['materials']): print(i,m.get('name'),m.get('pbrMetallicRoughness',{}).get('baseColorFactor'),m.get('pbrMetallicRoughness',{}).get('metallicFactor'),m.get('pbrMetallicRoughness',{}).get('roughnessFactor'), 'tex' if 'baseColorTexture' in m.get('pbrMetallicRoughness',{}) else '')
    def walk(n,d=0):
        nd=j['nodes'][n]
        print(' '*d,n,nd.get('name'),'mesh' if 'mesh' in nd else '', {k:nd[k] for k in ('translation','rotation','scale','matrix') if k in nd})
        for c in nd.get('children',[]): walk(c,d+1)
    for r in j['scenes'][0]['nodes']: walk(r)
    for i,m in enumerate(j['meshes']):
        for p in m['primitives']:
            print('mesh',i,m.get('name'),'mat',p.get('material'),'verts',j['accessors'][p['attributes']['POSITION']]['count'],'idx',j['accessors'][p['indices']]['count'] if 'indices' in p else None)
