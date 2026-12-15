"""Gera o sw.js (service worker) com a lista de todos os arquivos do jogo e uma versão baseada no conteúdo.
Rodar sempre que mudar algum arquivo do jogo:  python3 tools/build_sw.py"""
import os, hashlib, json
root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
files = ['./', 'index.html', 'manifest.json']
for d in ('css', 'js', 'data', 'assets'):
    for dp, _, fs in os.walk(os.path.join(root, d)):
        for f in sorted(fs):
            files.append(os.path.relpath(os.path.join(dp, f), root).replace(os.sep, '/'))
h = hashlib.sha1()
for f in files[1:]:
    with open(os.path.join(root, f), 'rb') as fh: h.update(fh.read())
ver = h.hexdigest()[:10]
tpl = open(os.path.join(root, 'tools', 'sw_template.js'), encoding='utf-8').read()
out = tpl.replace('__VERSAO__', ver).replace('__ARQUIVOS__', json.dumps(files, indent=1))
open(os.path.join(root, 'sw.js'), 'w', encoding='utf-8').write(out)
print('sw.js versão', ver, '-', len(files), 'arquivos')
