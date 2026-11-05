import sys,json,subprocess,zlib,base64,numpy as np
sys.path.insert(0,'/home/claude/au');sys.path.insert(0,'/home/claude/kb')
F='/mnt/user-data/attachments/3fb05892-0bb4-5489-a829-944ecc6489bb/fcf8509f-neww.js'
js=subprocess.run(['node','-e',"const fs=require('fs');global.window={};eval(fs.readFileSync(process.argv[1],'utf8'));console.log(JSON.stringify(window.EntigoMice['iphone-18-pro-max-burgundy']))",F],capture_output=True,text=True,check=True).stdout
o=json.loads(js)
def dec(b,dt): return np.frombuffer(zlib.decompress(base64.b64decode(b),-15),dt)
def load():
    out=[]
    for q in o['parts']:
        Q=dec(q['p'],np.int16).reshape(-1,3).astype(float)
        N=dec(q['n'],np.int8).reshape(-1,3).astype(float)/127.0
        I=dec(q['i'],np.uint32 if q['i32'] else np.uint16).astype(np.int64).reshape(-1,3)
        assert len(Q)==q['nv'] and len(I)*3==q['ni'],q['name']
        lo=np.array(q['bb'][0]);hi=np.array(q['bb'][1])
        P=lo+(Q+32768.0)/65535.0*(hi-lo)
        N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
        out.append(dict(q=q,P=P,N=N,I=I))
    return out
if __name__=='__main__':
    ps=load()
    allp=np.concatenate([p['P'] for p in ps]);print('bbox',allp.min(0).round(2),allp.max(0).round(2))
    for p in ps:
        q=p['q'];print(q['name'][:46].ljust(46),p['P'].min(0).round(1),p['P'].max(0).round(1),q['offset'],q['delay'],q['mat'])
