from read import *
import kit
J,B=load('in/source/apple_iphone_18_pro_max_burgundy.glb')
YC=81.67
def mesh(i):
    p=J['meshes'][i]['primitives'][0]
    P=acc(J,B,p['attributes']['POSITION']).astype('f8')*1000
    N=acc(J,B,p['attributes']['NORMAL']).astype('f8')
    I=acc(J,B,p['indices']).astype('i8').ravel().reshape(-1,3)
    return P.astype('f4'),N.astype('f4'),I.astype('i4')
def smat(i):
    p=J['meshes'][i]['primitives'][0];m=J['materials'][p['material']];pb=m['pbrMetallicRoughness']
    return dict(c=[round(x,4) for x in pb['baseColorFactor'][:3]],m=pb.get('metallicFactor',0),r=pb.get('roughnessFactor',1),a=round(pb['baseColorFactor'][3],3),name=m['name'])
if __name__=='__main__':
    for i,m in enumerate(J['meshes']):
        P,N,I=mesh(i);print(i,m['name'],'boundary',kit.boundary_count(P,I),'tris',len(I),smat(i)['name'])
