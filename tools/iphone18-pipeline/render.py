import sys,json
from playwright.sync_api import sync_playwright
def render(shots,model='out/model.js',w=1400,h=1000):
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files'])
        pg=b.new_page(viewport={'width':w,'height':h});
        errs=[];pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None);pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.goto(f'file:///home/claude/viewer.html?m={model}&w={w}&h={h}')
        pg.wait_for_function('window.ready===true',timeout=120000)
        for name,view in shots:
            pg.evaluate('v=>window.setView(v)',view);pg.wait_for_timeout(200)
            pg.locator('canvas').screenshot(path=f'out/{name}.png')
        b.close()
        if errs:print('ERR',errs[:5])
