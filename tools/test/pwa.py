"""Testa a versão app: celular deitado, service worker e abertura sem internet."""
import sys, subprocess, time, os
from playwright.sync_api import sync_playwright
root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8769', '--bind', '127.0.0.1'], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(.6); logs = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        ctx = b.new_context(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True, device_scale_factor=1)
        pg = ctx.new_page()
        pg.on('console', lambda m: logs.append(m.type + ': ' + m.text) if m.type == 'error' and 'ERR_TUNNEL' not in m.text else None)
        pg.on('pageerror', lambda e: logs.append('PAGEERROR: ' + str(e)))
        pg.goto('http://127.0.0.1:8769/index.html'); pg.wait_for_function('window.__done', timeout=120000)
        pg.wait_for_function('navigator.serviceWorker.controller || navigator.serviceWorker.ready.then(r=>!!r.active)', timeout=60000)
        print('service worker ativo:', pg.evaluate('navigator.serviceWorker.ready.then(r=>!!r.active)'))
        print('arquivos no cache:', pg.evaluate("caches.keys().then(async ks=>{let n=0;for(const k of ks){n+=(await (await caches.open(k)).keys()).length}return ks.join(',')+' / '+n})"))
        def frames(n):
            f0 = pg.evaluate('window.__frames||0'); pg.wait_for_function(f'(window.__frames||0) >= {f0 + n}', timeout=240000)
        frames(4); pg.screenshot(path=f'{out}/cel_deitado_titulo.png')
        pg.evaluate("localStorage.clear();__game.startGame(null)"); frames(4); pg.screenshot(path=f'{out}/cel_deitado_porto.png')
        pg.evaluate("__game.undock()"); frames(4)
        pg.evaluate("__game.G.state='sailing';__game.ship.setSail(2);__game.ship.deploy=1;__game.ship.v=8"); frames(20)
        pg.screenshot(path=f'{out}/cel_deitado_mar.png')
        # sem internet: recarrega com a rede desligada
        ctx.set_offline(True)
        pg.reload(); pg.wait_for_function('window.__done', timeout=120000)
        print('abriu sem internet:', pg.evaluate('window.__done'))
        frames(3); pg.screenshot(path=f'{out}/cel_offline.png')
        b.close()
finally:
    srv.terminate()
    for l in logs[:20]: print(l)
