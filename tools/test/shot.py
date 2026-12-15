"""Abre uma página do projeto no Chromium sem tela (WebGL por software) e salva uma captura.
uso: python3 tools/test/shot.py URL_RELATIVA saida.png [largura altura] [espera_ms]"""
import sys, subprocess, time, os
from playwright.sync_api import sync_playwright
root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
url, out = sys.argv[1], sys.argv[2]
w = int(sys.argv[3]) if len(sys.argv) > 3 else 1280
h = int(sys.argv[4]) if len(sys.argv) > 4 else 720
wait = int(sys.argv[5]) if len(sys.argv) > 5 else 0
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8765', '--bind', '127.0.0.1'], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(.6)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = b.new_page(viewport={'width': w, 'height': h})
        logs = []
        pg.on('console', lambda m: logs.append(m.type + ': ' + m.text))
        pg.on('pageerror', lambda e: logs.append('PAGEERROR: ' + str(e)))
        pg.goto('http://127.0.0.1:8765/' + url)
        try:
            pg.wait_for_function('window.__done', timeout=90000)
        except Exception as e:
            logs.append('timeout esperando __done')
        if wait: pg.wait_for_timeout(wait)
        print('done:', pg.evaluate('window.__done'))
        pg.screenshot(path=out)
        for l in logs[:40]: print(l)
        b.close()
finally:
    srv.terminate()
