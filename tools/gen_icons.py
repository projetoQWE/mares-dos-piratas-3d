"""Gera os ícones do app (Navio Fantasma) em vários tamanhos. Rodar: python3 tools/gen_icons.py"""
import os
from PIL import Image, ImageDraw, ImageFilter
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'icons'); os.makedirs(OUT, exist_ok=True)
S = 1024

def ship(img, safe):
    d = ImageDraw.Draw(img); c = S / 2; k = safe
    sx = lambda v: c + (v - .5) * S * k
    sy = lambda v: c + (v - .5) * S * k
    # lua e brilho
    glow = Image.new('RGBA', (S, S), (0, 0, 0, 0)); g = ImageDraw.Draw(glow)
    g.ellipse([sx(.5) - S * .34 * k, sy(.42) - S * .34 * k, sx(.5) + S * .34 * k, sy(.42) + S * .34 * k], fill=(93, 255, 173, 90))
    img.alpha_composite(glow.filter(ImageFilter.GaussianBlur(S * .06)))
    d = ImageDraw.Draw(img)
    # mar
    for i, y in enumerate([.74, .8, .86]):
        pts = [(sx(x / 40), sy(y) + ((-1) ** (x % 2)) * S * .008 * k) for x in range(0, 41)]
        d.line(pts, fill=(140, 230, 215, 200 - i * 50), width=int(S * .018 * k))
    # casco
    d.polygon([(sx(.16), sy(.6)), (sx(.86), sy(.58)), (sx(.76), sy(.73)), (sx(.26), sy(.74))], fill=(20, 24, 26, 255))
    d.polygon([(sx(.16), sy(.6)), (sx(.3), sy(.53)), (sx(.3), sy(.61))], fill=(20, 24, 26, 255))
    d.line([(sx(.2), sy(.64)), (sx(.82), sy(.62))], fill=(70, 255, 160, 255), width=int(S * .012 * k))
    for x in (.24, .29):
        d.rectangle([sx(x), sy(.56), sx(x + .025), sy(.58)], fill=(110, 255, 180, 255))
    # mastros
    for x, top in [(.36, .16), (.55, .1), (.72, .2)]:
        d.line([(sx(x), sy(.6)), (sx(x), sy(top))], fill=(30, 26, 22, 255), width=int(S * .016 * k))
    # velas
    def sail(x, y0, w, h):
        d.polygon([(sx(x - w / 2), sy(y0)), (sx(x + w / 2), sy(y0)), (sx(x + w / 2 - .015), sy(y0 + h)), (sx(x - w / 2 + .015), sy(y0 + h))], fill=(80, 230, 150, 255))
        d.line([(sx(x - w / 2 - .02), sy(y0)), (sx(x + w / 2 + .02), sy(y0))], fill=(30, 26, 22, 255), width=int(S * .012 * k))
    for x, y0, w, h in [(.36, .22, .2, .12), (.36, .37, .24, .16), (.55, .14, .2, .12), (.55, .29, .26, .14), (.55, .45, .28, .1), (.72, .26, .17, .11), (.72, .4, .2, .13)]:
        sail(x, y0, w, h)
    # bandeira
    d.polygon([(sx(.55), sy(.1)), (sx(.66), sy(.12)), (sx(.55), sy(.14))], fill=(12, 14, 14, 255))
    d.ellipse([sx(.585), sy(.112), sx(.605), sy(.128)], fill=(93, 255, 173, 255))

def make(bg_full, safe):
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    bg = Image.new('RGBA', (S, S), (0, 0, 0, 0)); b = ImageDraw.Draw(bg)
    for i in range(S):
        t = i / S; col = (int(14 + 20 * t), int(40 + 30 * t), int(56 + 20 * t), 255)
        b.line([(0, i), (S, i)], fill=col)
    if bg_full:
        img = bg
    else:
        m = Image.new('L', (S, S), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * .22), fill=255)
        img.paste(bg, (0, 0), m)
    ship(img, safe)
    return img

normal = make(False, .9)
mask = make(True, .72)          # versão "maskable": desenho dentro da área segura
for n in (48, 72, 96, 144, 192, 512):
    normal.resize((n, n), Image.LANCZOS).save(os.path.join(OUT, f'icone-{n}.png'))
mask.resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, 'icone-maskable-512.png'))
mask.resize((192, 192), Image.LANCZOS).save(os.path.join(OUT, 'icone-maskable-192.png'))
mask.convert('RGB').resize((180, 180), Image.LANCZOS).save(os.path.join(OUT, 'apple-touch-icon.png'))
normal.save(os.path.join(OUT, 'icone.ico'), sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
normal.resize((256, 256), Image.LANCZOS).save('/tmp/claude-0/s/399742034916/scratchpad/icone_prev.png')
print(sorted(os.listdir(OUT)))
