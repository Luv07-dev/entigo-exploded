import json,pack
def emit(parts,path,extra=None):
    out=[pack.pack_part(p,p.get('delay',0),p.get('off',0),p['layer']) for p in parts]
    model=dict(id='iphone-18-pro-max-burgundy',name='Apple iPhone 18 Pro Max (Burgundy)',parts=out)
    if extra:model.update(extra)
    js='(function(){window.EntigoMice=window.EntigoMice||{};window.EntigoMice["iphone-18-pro-max-burgundy"]='+json.dumps(model,separators=(',',':'))+';})();\n'
    open(path,'w').write(js);return len(js)
