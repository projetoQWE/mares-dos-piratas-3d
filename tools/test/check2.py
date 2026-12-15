"""Teste focado: esteira vista de cima, atracação e celular em retrato."""
import sys, subprocess, time, os
from playwright.sync_api import sync_playwright
root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8768', '--bind', '127.0.0.1'], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(.6); logs = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        for (w, h, tag, mobile) in [(1280, 720, 'pc', False), (390, 844, 'cel', True)]:
            ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, is_mobile=mobile, has_touch=mobile)
            pg = ctx.new_page()
            pg.on('console', lambda m: logs.append(m.type + ': ' + m.text) if m.type == 'error' and 'ERR_TUNNEL' not in m.text else None)
            pg.on('pageerror', lambda e: logs.append('PAGEERROR: ' + str(e)))
            pg.goto('http://127.0.0.1:8768/index.html'); pg.wait_for_function('window.__done', timeout=120000)
            def frames(n):
                f0 = pg.evaluate('window.__frames||0'); pg.wait_for_function(f'(window.__frames||0) >= {f0 + n}', timeout=240000)
            ev = pg.evaluate
            ev("localStorage.clear()")
            if tag == 'cel':
                frames(5); pg.screenshot(path=f'{out}/{tag}_titulo.png')
            ev("__game.startGame(null)"); frames(5)
            if tag == 'cel': pg.screenshot(path=f'{out}/{tag}_porto.png')
            ev("__game.undock()"); frames(8)
            ev("__game.G.state='sailing';Object.assign(__game.ship,{x:120,z:200,h:0.6,v:8});__game.ship.setSail(2);__game.ship.deploy=1;__game.wake.clear()")
            frames(45)
            if tag == 'pc':
                ev("__game.cam.pitch=0.9;__game.cam.dist=70"); frames(12)
                pg.screenshot(path=f'{out}/{tag}_esteira.png')
                print('pontos esteira', ev("__game.wake.pts.length"), 'v', ev("__game.ship.v.toFixed(2)"))
                ev("__game.cam.pitch=0.12;__game.cam.dist=34;__game.cam.yawOff=1.4"); frames(14)
                pg.screenshot(path=f'{out}/{tag}_lado.png')
                # atracação: chega devagar perto do berço
                ev("Object.assign(__game.ship,{x:-22,z:22,h:3.0,v:1.5});__game.ship.setSail(0);__game.ship.deploy=0;__game.cam.pitch=.3;__game.cam.dist=50;__game.cam.yawOff=0"); frames(6)
                print('botão atracar visível', ev("!document.getElementById('actBtn').hidden"))
                ev("__game.interact()"); frames(40)
                print('estado', ev("JSON.stringify({s:__game.G.state,x:__game.ship.x.toFixed(1),z:__game.ship.z.toFixed(1),painel:!document.getElementById('portPanel').hidden})"))
                pg.screenshot(path=f'{out}/{tag}_atracou.png')
                ev("__game.openMap()"); frames(3); pg.screenshot(path=f'{out}/{tag}_mapa.png')
            else:
                pg.screenshot(path=f'{out}/{tag}_navegando.png')
            ctx.close()
        b.close()
finally:
    srv.terminate()
    for l in logs[:30]: print(l)
