"""Teste de jogo automático: abre o jogo no Chromium sem tela, executa um roteiro e salva capturas.
uso: python3 tools/test/play.py pasta_saida [roteiro]
roteiros: title | sail | island | all
"""
import sys, subprocess, time, os, json
from playwright.sync_api import sync_playwright
root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
scen = sys.argv[2] if len(sys.argv) > 2 else 'all'
W = int(os.environ.get('W', 1280)); H = int(os.environ.get('H', 720))
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8766', '--bind', '127.0.0.1'], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(.6)
logs = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'])
        pg = b.new_page(viewport={'width': W, 'height': H})
        pg.on('console', lambda m: logs.append(m.type + ': ' + m.text) if m.type in ('error', 'warning') and 'GPU stall' not in m.text else None)
        pg.on('pageerror', lambda e: logs.append('PAGEERROR: ' + str(e)))
        t0 = time.time()
        pg.goto('http://127.0.0.1:8766/index.html')
        pg.wait_for_function('window.__done', timeout=120000)
        print('carregou em %.1fs' % (time.time() - t0), pg.evaluate('window.__done'))
        def frames(n):
            f0 = pg.evaluate('window.__frames||0'); t = time.time()
            pg.wait_for_function(f'(window.__frames||0) >= {f0 + n}', timeout=180000)
            return n / (time.time() - t)
        def shot(name):
            pg.screenshot(path=os.path.join(out, name + '.png')); print('captura', name)
        def ev(js): return pg.evaluate(js)
        fps = frames(20); print('qps no título (software): %.1f' % fps)
        if scen in ('title', 'all'):
            shot('01_titulo')
        if scen in ('sail', 'all', 'island'):
            ev("localStorage.clear()")
            pg.click('#bNew'); frames(30); shot('02_porto_atracado')
            pg.click('#portSail'); frames(10)
            # simula 4 s de jogo por passo usando tempo real lento: avança o tempo do jogo manualmente
            ev("__game.changeSail(1)")
            frames(60); shot('03_zarpando')
            print('estado', ev("JSON.stringify({s:__game.G.state,v:__game.ship.v.toFixed(2),x:__game.ship.x.toFixed(1),z:__game.ship.z.toFixed(1),dep:__game.ship.deploy.toFixed(2)})"))
        if scen in ('island', 'all'):
            # teleporta para perto da ilha das palmeiras para conferir terreno e praia
            ev("Object.assign(__game.ship,{x:-260,z:420,h:-2.3,v:6});__game.cam.tgt=[-260,8,420];__game.cam.yaw=-2.3+Math.PI")
            frames(40); shot('04_ilha_palmeiras')
            print('estado', ev("JSON.stringify({found:__game.G.found,obj:document.getElementById('objTxt').textContent})"))
            ev("Object.assign(__game.ship,{x:330,z:300,h:2.2,v:5});__game.cam.tgt=[330,8,300]")
            frames(40); shot('05_rochedo')
            ev("__game.openMap()"); frames(5); shot('06_mapa'); ev("__game.closeAll()")
            ev("Object.assign(__game.ship,{x:-22,z:22,h:3.0,v:1.5});__game.ship.setSail(0);__game.ship.deploy=0;__game.cam.tgt=[-22,8,22];__game.cam.yaw=0")
            frames(20); shot('07_volta_porto')
            ev("__game.interact()"); frames(90); shot('08_atracado_fim')
            print('estado', ev("JSON.stringify({s:__game.G.state,ret:__game.G.returned,obj:document.getElementById('objTxt').textContent})"))
        b.close()
finally:
    srv.terminate()
    for l in logs[:40]: print(l)
