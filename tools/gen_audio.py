"""Gera os sons originais do Mares dos Piratas 3D por síntese (numpy).

Rodar:  python3 tools/gen_audio.py
Todos os arquivos são WAV mono 22050 Hz, 16 bits. Os loops têm as pontas
cruzadas para emendar sem estalo.
"""
import os
import wave
import numpy as np

SR = 22050
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'audio')
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)


def write(name, x, peak=.85):
    x = np.asarray(x, float)
    x = x / (np.abs(x).max() + 1e-9) * peak
    with wave.open(os.path.join(OUT, name), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype('<i2').tobytes())


def t(sec):
    return np.arange(int(sec * SR)) / SR


def onepole(x, a):
    """passa-baixa simples (a perto de 1 = mais grave)"""
    y = np.empty_like(x); acc = 0.0
    for i in range(len(x)):
        acc = a * acc + (1 - a) * x[i]; y[i] = acc
    return y


def lowpass(x, fc):
    a = np.exp(-2 * np.pi * fc / SR)
    return onepole(x, a)


def bandpass(x, lo, hi):
    return lowpass(x, hi) - lowpass(x, lo)


def loopify(x, fade=.6):
    """cruza o fim com o começo para o loop não estalar"""
    n = int(fade * SR)
    head, body, tail = x[:n], x[n:-n], x[-n:]
    w = np.linspace(0, 1, n)
    return np.concatenate([tail * (1 - w) + head * w, body])


def env(n, a, d):
    e = np.ones(n); na = int(a * SR); nd = int(d * SR)
    e[:na] = np.linspace(0, 1, na)
    e[-nd:] = np.linspace(1, 0, nd) ** 2
    return e


# ---------------------------------------------------------------- mar aberto (loop 10 s)
T = t(11.2)
brown = np.cumsum(rng.normal(0, 1, len(T))); brown -= lowpass(brown, .5)
swell = .55 + .45 * np.sin(2 * np.pi * T / 5.6) ** 2 * (.6 + .4 * np.sin(2 * np.pi * T / 11.2 + 1))
hiss = bandpass(rng.normal(0, 1, len(T)), 500, 2600) * (swell ** 3) * .35
sea = lowpass(brown, 700) * swell + hiss
write('mar_loop.wav', loopify(sea), .7)

# ---------------------------------------------------------------- vento (loop 8 s)
T = t(8.6)
gust = .5 + .5 * np.sin(2 * np.pi * T / 4.3) * np.sin(2 * np.pi * T / 8.6 + .7)
w = bandpass(rng.normal(0, 1, len(T)), 250, 1400) * (.4 + .6 * gust)
whistle = np.sin(2 * np.pi * np.cumsum(620 + 90 * gust) / SR) * .05 * gust ** 2
write('vento_loop.wav', loopify(w + whistle), .6)

# ---------------------------------------------------------------- zumbido do Navio Fantasma (loop 6 s)
T = t(6.6)
hum = (np.sin(2 * np.pi * 55 * T) + .6 * np.sin(2 * np.pi * 55.7 * T) + .4 * np.sin(2 * np.pi * 110.4 * T)
       + .25 * np.sin(2 * np.pi * 164.8 * T + np.sin(2 * np.pi * .3 * T) * 2))
choir = bandpass(rng.normal(0, 1, len(T)), 300, 900) * (.5 + .5 * np.sin(2 * np.pi * T / 3.3)) * .4
write('fantasma_loop.wav', loopify(hum * .5 + choir), .5)

# ---------------------------------------------------------------- porto (loop 9 s): murmúrio, água no cais, cordas
T = t(9.6)
lap = np.zeros(len(T))
for k in range(14):
    s = int(rng.uniform(0, len(T) - SR)); n = int(rng.uniform(.25, .5) * SR)
    lap[s:s + n] += bandpass(rng.normal(0, 1, n), 200, 1200) * np.hanning(n) * rng.uniform(.4, 1)
murm = bandpass(rng.normal(0, 1, len(T)), 150, 500) * .25
write('porto_loop.wav', loopify(lap + murm), .55)

# ---------------------------------------------------------------- rangidos de madeira
for idx, (f0, dur) in enumerate([(180, .9), (130, 1.1), (240, .7)]):
    T = t(dur)
    f = f0 * (1 + .25 * np.sin(2 * np.pi * 2.3 * T) + .1 * rng.normal(0, 1, len(T)).cumsum() / SR)
    ph = np.cumsum(f) / SR
    stick = (np.sin(2 * np.pi * 37 * T) > .2).astype(float) * .5 + .5      # atrito em pulsos
    saw = (ph % 1) * 2 - 1
    x = bandpass(saw * stick, 120, 1800) * env(len(T), .08, .35)
    write(f'rangido_{idx + 1}.wav', x, .5)

# ---------------------------------------------------------------- velas batendo
T = t(.9)
x = np.zeros(len(T))
for k, s in enumerate([0, .12, .26, .41]):
    n = int(.16 * SR); i = int(s * SR)
    x[i:i + n] += bandpass(rng.normal(0, 1, n), 120, 2500) * np.exp(-np.linspace(0, 6, n)) * (1 - k * .18)
write('velas.wav', x, .7)

# ---------------------------------------------------------------- sino do porto
T = t(3.2)
partials = [(1, 1), (2.01, .55), (2.74, .4), (3.76, .25), (5.4, .15), (.5, .35)]
x = sum(a * np.sin(2 * np.pi * 392 * r * T) * np.exp(-T * (1.1 + r * .6)) for r, a in partials)
write('sino.wav', x * env(len(T), .003, .4), .7)

# ---------------------------------------------------------------- descoberta (acorde com brilho)
T = t(2.2)
x = np.zeros(len(T))
for k, f in enumerate([392, 494, 587, 784]):
    s = int(k * .11 * SR); tt = T[:len(T) - s]
    x[s:] += (np.sin(2 * np.pi * f * tt) + .3 * np.sin(2 * np.pi * f * 2 * tt)) * np.exp(-tt * 1.6)
shimmer = bandpass(rng.normal(0, 1, len(T)), 3000, 7000) * np.exp(-T * 3) * .15
write('descoberta.wav', x + shimmer, .6)

# ---------------------------------------------------------------- interface
T = t(.09)
write('ui_clique.wav', np.sin(2 * np.pi * (900 - 2500 * T) * T) * np.exp(-T * 45), .5)
T = t(.35)
write('ui_abrir.wav', (np.sin(2 * np.pi * (300 + 600 * T) * T) + .4 * bandpass(rng.normal(0, 1, len(T)), 800, 3000)) * np.exp(-T * 9), .5)

# ---------------------------------------------------------------- âncora / atracar (corrente)
T = t(1.6)
x = np.zeros(len(T))
for k in range(22):
    i = int((k * .06 + rng.uniform(0, .02)) * SR); n = int(.05 * SR)
    if i + n < len(x):
        tt = np.arange(n) / SR
        x[i:i + n] += np.sin(2 * np.pi * rng.uniform(1800, 3200) * tt) * np.exp(-tt * 90) * (1 - k / 26)
x += bandpass(rng.normal(0, 1, len(T)), 80, 400) * np.exp(-((T - 1.3) ** 2) / .02) * .6   # tchibum
write('ancora.wav', x, .6)

print(sorted(os.listdir(OUT)))
