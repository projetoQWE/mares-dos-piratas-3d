"""Gera as texturas originais do Mares dos Piratas 3D.

Tudo aqui é desenhado por código (numpy + Pillow), com posições de remendos,
rasgos e emblemas escolhidas à mão. Rodar:  python3 tools/gen_textures.py
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'textures')
os.makedirs(OUT, exist_ok=True)


# ---------------------------------------------------------------- ruído
def vnoise(n, cx, cy, seed):
    """Ruído de valor periódico (tileable) com cx x cy células."""
    r = np.random.default_rng(seed).random((cy, cx))
    xs = np.arange(n) * cx / n
    ys = np.arange(n) * cy / n
    x0 = np.floor(xs).astype(int); fx = xs - x0; x1 = (x0 + 1) % cx; x0 %= cx
    y0 = np.floor(ys).astype(int); fy = ys - y0; y1 = (y0 + 1) % cy; y0 %= cy
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy)
    a = r[np.ix_(y0, x0)]; b = r[np.ix_(y0, x1)]
    c = r[np.ix_(y1, x0)]; d = r[np.ix_(y1, x1)]
    FX = fx[None, :]; FY = fy[:, None]
    return a + (b - a) * FX + (c - a) * FY + (a - b - c + d) * FX * FY


def fbm(n, cx, cy, seed, oct=4, gain=.5):
    v = np.zeros((n, n)); amp = 1; tot = 0
    for o in range(oct):
        v += vnoise(n, cx * 2 ** o, cy * 2 ** o, seed + o * 31) * amp
        tot += amp; amp *= gain
    return v / tot


def save(arr, name):
    arr = np.clip(arr, 0, 255).astype(np.uint8)
    Image.fromarray(arr).save(os.path.join(OUT, name), optimize=True)


def rgb(base, shade):
    """base (3,) * shade (n,n) -> (n,n,3)"""
    return np.asarray(base, float)[None, None, :] * shade[:, :, None]


# ---------------------------------------------------------------- madeira
def planks(n, rows, base, seed, butt=2, moss=None, seam=.45):
    rng = np.random.default_rng(seed)
    grain = fbm(n, 2, 24, seed, 4)                       # veios esticados no sentido u
    fine = fbm(n, 8, 64, seed + 7, 3)
    shade = .78 + .32 * grain + .12 * (fine - .5)
    ph = n // rows
    out = rgb(base, shade)
    for r in range(rows):
        y0 = r * ph
        tone = rng.uniform(.82, 1.12)
        out[y0:y0 + ph] *= tone
        out[y0:y0 + 2] *= seam                            # junta escura entre tábuas
        out[y0 + 2:y0 + 3] *= 1.08                        # borda gasta clara
        for k in range(butt):                             # emendas de topo desencontradas
            x = int((rng.random() + k) / butt * n) % n
            out[y0:y0 + ph, x:x + 2] *= seam + .1
            for yy in (y0 + ph // 3, y0 + 2 * ph // 3):  # pregos
                out[yy:yy + 2, (x + 5) % n:(x + 7) % n] *= .55
    if moss is not None:
        mask = np.clip((np.linspace(0, 1, n)[:, None] - .62) * 3.2, 0, 1) * (fbm(n, 6, 6, seed + 3) > .48)
        out = out * (1 - mask[:, :, None] * .55) + np.asarray(moss)[None, None, :] * mask[:, :, None] * .55
    return out


save(planks(512, 16, (60, 55, 50), 11, moss=(38, 70, 52)), 'hull_ghost.png')
save(planks(512, 12, (78, 70, 60), 12, butt=3), 'deck_ghost.png')
save(planks(512, 10, (136, 92, 56), 13, butt=3), 'wood_warm.png')
save(planks(256, 8, (96, 66, 42), 14, butt=1, seam=.3), 'crate.png')

# ---------------------------------------------------------------- ferro
n = 256
f = fbm(n, 8, 8, 21, 5)
rust = (fbm(n, 4, 4, 22, 4) > .55).astype(float) * fbm(n, 16, 16, 23, 3)
iron = rgb((58, 60, 62), .7 + .5 * f)
iron = iron * (1 - rust[:, :, None] * .6) + np.array([110, 62, 34])[None, None, :] * rust[:, :, None] * .6
save(iron, 'iron.png')

# ---------------------------------------------------------------- velas
def sail(n, base, seed, tears, patches, alpha_edge=True):
    weave = vnoise(n, 128, 128, seed) * .5 + vnoise(n, 96, 160, seed + 1) * .5
    big = fbm(n, 3, 3, seed + 2, 4)
    shade = .82 + .18 * big + .08 * (weave - .5)
    img = rgb(base, shade)
    cols = 6                                               # panos verticais costurados
    for c in range(1, cols):
        x = c * n // cols
        img[:, x - 1:x + 1] *= .72
        img[::6, x + 3:x + 4] *= .8                         # pontos da costura
    img[n - 10:n - 6, :] *= .7                              # bainha
    img[4:8, :] *= .75
    a = np.full((n, n), 255.0)
    im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(im)
    for (x, y, w, h, tone) in patches:                      # remendos escolhidos à mão
        col = tuple(int(v * tone) for v in base)
        d.rectangle([x * n, y * n, (x + w) * n, (y + h) * n], fill=col)
        for t in range(0, int(w * n), 5):
            d.point((x * n + t, y * n + 2), fill=(20, 30, 24)); d.point((x * n + t, (y + h) * n - 2), fill=(20, 30, 24))
    img = np.asarray(im).astype(float) * (.92 + .16 * fbm(n, 6, 6, seed + 9, 3))[:, :, None]
    am = Image.fromarray(a.astype(np.uint8))
    da = ImageDraw.Draw(am)
    rng = np.random.default_rng(seed + 5)
    for (cx, cy, r) in tears:                               # rasgos escolhidos à mão
        pts = []
        for k in range(14):
            ang = k / 14 * 6.283
            rr = r * n * rng.uniform(.45, 1.15)
            pts.append((cx * n + np.cos(ang) * rr, cy * n + np.sin(ang) * rr * 1.5))
        da.polygon(pts, fill=0)
    if alpha_edge:                                          # barra inferior esfarrapada
        for x in range(0, n, 3):
            depth = int(abs(np.sin(x * .09) * 9 + np.sin(x * .023) * 7 + rng.uniform(0, 6)))
            da.line([(x, n - 1), (x, n - 1 - depth)], fill=0, width=3)
    a = np.asarray(am.filter(ImageFilter.GaussianBlur(.8))).astype(float)
    burn = np.asarray(Image.fromarray((a < 250).astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(7))).astype(float) / 255
    img *= (1 - burn[:, :, None] * .45)                     # bordas queimadas nos rasgos
    out = np.dstack([np.clip(img, 0, 255), a])
    Image.fromarray(out.astype(np.uint8), 'RGBA').save(os.path.join(OUT, 'sail_' + name_sail + '.png'), optimize=True)


name_sail = 'ghost'
sail(512, (70, 190, 130), 31,
     tears=[(.22, .30, .045), (.71, .58, .06), (.44, .78, .035), (.83, .18, .03)],
     patches=[(.08, .52, .14, .12, .78), (.58, .22, .10, .14, .82), (.30, .08, .12, .08, .86)])
name_sail = 'canvas'
sail(256, (226, 214, 188), 41, tears=[], patches=[(.1, .4, .2, .15, .9)], alpha_edge=False)


# ---------------------------------------------------------------- bandeiras
def flag_ghost():
    S = 1024
    im = Image.new('RGBA', (S, S // 2 * 1), (14, 16, 16, 255))
    d = ImageDraw.Draw(im)
    g = (90, 255, 160, 255)
    cx, cy = S * .5, S * .21
    for a, b in [((-1, -1), (1, 1)), ((-1, 1), (1, -1))]:      # ossos cruzados
        x0, y0 = cx + a[0] * 230, cy + 95 + a[1] * 110
        x1, y1 = cx + b[0] * 230, cy + 95 + b[1] * 110
        d.line([(x0, y0), (x1, y1)], fill=g, width=46)
        for (x, y) in [(x0, y0), (x1, y1)]:
            d.ellipse([x - 34, y - 34, x + 34, y + 34], fill=g)
    d.ellipse([cx - 120, cy - 150, cx + 120, cy + 80], fill=g)   # caveira
    d.rounded_rectangle([cx - 80, cy + 40, cx + 80, cy + 120], 18, fill=g)
    for ex in (-52, 52):
        d.ellipse([cx + ex - 38, cy - 50, cx + ex + 38, cy + 22], fill=(14, 16, 16, 255))
    d.polygon([(cx, cy + 20), (cx - 18, cy + 55), (cx + 18, cy + 55)], fill=(14, 16, 16, 255))
    for tx in range(-60, 61, 30):
        d.line([(cx + tx, cy + 82), (cx + tx, cy + 118)], fill=(14, 16, 16, 255), width=8)
    im = im.resize((512, 256), Image.LANCZOS)
    a = np.asarray(im).astype(float)
    a[:, :, :3] *= (.8 + .3 * fbm(512, 16, 16, 51, 3)[:256, :])[:, :, None]   # tecido gasto
    # borda esfarrapada no lado solto (direita)
    al = Image.new('L', (512, 256), 255); da = ImageDraw.Draw(al)
    rng = np.random.default_rng(52)
    for y in range(0, 256, 4):
        dep = int(abs(np.sin(y * .11) * 22 + rng.uniform(0, 18)))
        da.line([(511, y), (511 - dep, y)], fill=0, width=4)
    a[:, :, 3] = np.asarray(al)
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA').save(os.path.join(OUT, 'flag_ghost.png'), optimize=True)


def flag_port():
    S = 1024
    im = Image.new('RGBA', (S, S // 2), (22, 92, 112, 255))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, S, 60], fill=(226, 196, 120, 255)); d.rectangle([0, S // 2 - 60, S, S // 2], fill=(226, 196, 120, 255))
    cx, cy = S // 2, S // 4
    for k in range(3):                                        # ondas
        y = cy + 70 + k * 46
        pts = [(x, y + np.sin(x / 60) * 14) for x in range(180, 845, 8)]
        d.line(pts, fill=(236, 240, 232, 255), width=16)
    d.rectangle([cx - 30, cy - 120, cx + 30, cy + 30], fill=(236, 240, 232, 255))    # farol
    d.polygon([(cx - 50, cy - 120), (cx + 50, cy - 120), (cx, cy - 170)], fill=(196, 64, 52, 255))
    d.ellipse([cx - 22, cy - 105, cx + 22, cy - 61], fill=(255, 214, 110, 255))
    im.resize((512, 256), Image.LANCZOS).save(os.path.join(OUT, 'flag_port.png'), optimize=True)


flag_ghost(); flag_port()

# ---------------------------------------------------------------- terreno
n = 256
f1 = fbm(n, 8, 8, 61, 5); f2 = vnoise(n, 64, 64, 62)
save(rgb((214, 192, 146), .86 + .16 * f1 + .07 * (f2 - .5)), 'sand.png')
f1 = fbm(n, 8, 8, 71, 5); f2 = fbm(n, 32, 32, 72, 3)
g = rgb((70, 118, 52), .75 + .35 * f1) * (.9 + .2 * f2)[:, :, None]
g[..., 0] += (f2 > .62) * 18; g[..., 1] += (f2 > .62) * 20                  # tufos claros
save(g, 'grass.png')
f1 = fbm(n, 4, 4, 81, 6); f2 = fbm(n, 16, 16, 82, 3)
cr = (np.abs(fbm(n, 6, 6, 83, 4) - .5) < .012).astype(float)                # rachaduras
r = rgb((112, 106, 98), .7 + .45 * f1) * (.9 + .2 * f2)[:, :, None] * (1 - cr[:, :, None] * .22)
save(r, 'rock.png')

# telhas
n = 256; img = np.zeros((n, n, 3))
base = fbm(n, 8, 8, 91, 4)
for row in range(8):
    y0 = row * 32
    for col in range(8):
        x0 = col * 32 + (16 if row % 2 else 0)
        tone = np.random.default_rng(row * 9 + col).uniform(.8, 1.1)
        yy, xx = np.mgrid[0:32, 0:32]
        bulge = 1 - ((xx - 16) / 16.0) ** 2
        sh = (.6 + .4 * bulge) * (1 - yy / 32 * .35) * tone
        xs = (np.arange(32) + x0) % n
        img[y0:y0 + 32][:, xs] = np.array([168, 78, 52])[None, None, :] * sh[:, :, None]
img *= (.85 + .3 * base)[:, :, None]
save(img, 'roof_tiles.png')

# pedra do cais
n = 256; img = np.zeros((n, n, 3)); rng = np.random.default_rng(101)
fb = fbm(n, 8, 8, 102, 5)
for row in range(6):
    h = n // 6; y0 = row * h; x = -(rng.integers(0, 40) if row % 2 else 0)
    while x < n:
        w = int(rng.integers(50, 90)); tone = rng.uniform(.75, 1.1)
        for xx in range(max(x, 0), min(x + w, n)):
            img[y0:y0 + h, xx] = np.array([150, 144, 130]) * tone
        img[y0:y0 + h, max(x, 0):max(x, 0) + 3] *= .45
        x += w
    img[y0:y0 + 3] *= .45
img *= (.7 + .45 * fb)[:, :, None]
save(img, 'stone_wall.png')

# reboco caiado com madeira
n = 256; f1 = fbm(n, 6, 6, 111, 5)
img = rgb((222, 214, 196), .85 + .18 * f1)
img[:, :10] = np.array([86, 58, 38]); img[:, -10:] = np.array([86, 58, 38])
img[:10, :] = np.array([86, 58, 38]); img[n // 2 - 5:n // 2 + 5, :] = np.array([86, 58, 38])
img *= (.85 + .2 * fbm(n, 16, 16, 112, 3))[:, :, None]
save(img, 'plaster.png')

# casca de palmeira
n = 128; f1 = fbm(n, 2, 16, 121, 4)
img = rgb((112, 84, 58), .7 + .4 * f1)
for y in range(0, n, 16):
    img[y:y + 3] *= .5; img[y + 3:y + 5] *= 1.15
save(img, 'palm_bark.png')

# folha de palmeira (alfa)
S = 512
im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
d.line([(S * .5, S - 4), (S * .5, 6)], fill=(70, 96, 40, 255), width=10)
for k in range(28):
    t = k / 28; y = S - 10 - t * (S - 30)
    L = S * .46 * np.sin(np.pi * min(1, t * 1.05 + .05)) * (1 - t * .3)
    for s in (-1, 1):
        x1 = S * .5 + s * L; y1 = y - L * .35
        d.polygon([(S * .5, y), (x1, y1), (x1 - s * 6, y1 + 10), (S * .5, y + 12)], fill=(60 + k, 128 + k, 46, 255))
im = im.filter(ImageFilter.GaussianBlur(.6)).resize((256, 256), Image.LANCZOS)
im.save(os.path.join(OUT, 'palm_frond.png'), optimize=True)

# ---------------------------------------------------------------- partículas
S = 64; yy, xx = np.mgrid[0:S, 0:S]; rr = np.hypot(xx - 31.5, yy - 31.5) / 32
a = np.clip(1 - rr, 0, 1) ** 1.6 * 255
Image.fromarray(np.dstack([np.full((S, S), 255)] * 3 + [a]).astype(np.uint8), 'RGBA').save(os.path.join(OUT, 'particle_soft.png'))
S = 128; yy, xx = np.mgrid[0:S, 0:S]; rr = np.hypot(xx - 63.5, yy - 63.5) / 64
nz = fbm(S, 6, 6, 131, 4)
a = np.clip((1 - rr) * 1.4 - (1 - nz) * .7, 0, 1) * 255
Image.fromarray(np.dstack([np.full((S, S), 255)] * 3 + [a]).astype(np.uint8), 'RGBA').save(os.path.join(OUT, 'smoke.png'))

# ---------------------------------------------------------------- ruído do oceano (normal + espuma)
N = 256
H = fbm(N, 8, 8, 1, 3, .5); F = fbm(N, 8, 8, 21, 3); A = fbm(N, 8, 8, 41, 3)
gx = np.roll(H, -1, 1) - np.roll(H, 1, 1); gy = np.roll(H, -1, 0) - np.roll(H, 1, 0)
m = max(np.abs(gx).max(), np.abs(gy).max())
o = np.dstack([(-gx / m * .5 + .5) * 255, (-gy / m * .5 + .5) * 255, F * 255, A * 255])
Image.fromarray(np.clip(o, 0, 255).astype(np.uint8), 'RGBA').save(os.path.join(OUT, 'ocean_noise.png'))

print('texturas:', sorted(os.listdir(OUT)))
