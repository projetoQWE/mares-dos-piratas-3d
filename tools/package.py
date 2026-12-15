"""Empacota o projeto num .zip para baixar."""
import os, zipfile, sys
root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
out = sys.argv[1]
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for d, _, fs in os.walk(root):
        if '__pycache__' in d: continue
        for f in fs:
            p = os.path.join(d, f); rel = os.path.relpath(p, root)
            z.write(p, os.path.join('Mares_dos_Piratas_3D', rel))
print(out, os.path.getsize(out) // 1024, 'KB')
