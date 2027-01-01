#!/usr/bin/env python3
"""Makes every sound of the game and the list js/data/sounds.js.

    python3 tools/make-sounds.py <folder with punch, crack, boom, god and zero as .wav or .mp3> [--wav <folder for loose files>] [only these names]

Needs numpy, scipy and ffmpeg. Five recordings are the raw material (a punch, a cracking bone, an explosion, an
exclamation and a stinger). They are cut, pitched, reversed, smeared and layered with sounds that are worked out here.
Nothing keeps the meaning of a voice: the exclamation only lives on as choir, horn and wind.
"""
import sys, os, json, subprocess, zlib
from multiprocessing import Pool
import numpy as np
from scipy import signal
from scipy.signal import fftconvolve

SR = 44100
PI2 = 2 * np.pi
R = np.random.default_rng(1)
SRC, OUT = {}, {}
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# ---------------------------------------------------------------- tools
def rd(f):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(p, np.float32).astype(float)
def T(s): return np.arange(int(s * SR)) / SR
def nz(s): return R.standard_normal(int(s * SR))
def _f(x, f, kind, o): return signal.sosfilt(signal.butter(o, f, kind, fs=SR, output='sos'), x)
def lp(x, f, o=2): return _f(x, min(f, 20000), 'low', o)
def hp(x, f, o=2): return _f(x, f, 'high', o)
def bp(x, a, b, o=2): return _f(x, [a, min(b, 20000)], 'band', o)
def res(x, f, q): b, a = signal.iirpeak(f, q, fs=SR); return signal.lfilter(b, a, x)
def dec(x, tau, a=0.0008): k = np.arange(len(x)) / SR; return x * np.exp(-k / tau) * np.minimum(1, k / a)
def nrm(x, p=1.0): return x * (p / (np.abs(x).max() + 1e-9))
def fade(x, a=0.002, b=0.01):
    x = x.copy(); n, m = max(1, int(a * SR)), max(1, int(b * SR)); x[:n] *= np.linspace(0, 1, n); x[-m:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, m)); return x
def mix(*l):
    n = max(int(at * SR) + len(x) for x, at, g in l); y = np.zeros(n)
    for x, at, g in l: i = int(at * SR); y[i:i + len(x)] += x * g
    return y
def out(x, part=0.2): n = max(2, int(len(x) * part)); x = x.copy(); x[-n:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, n)); return x
def rate(x, r): return signal.resample(np.pad(x, (64, 64)), max(8, int((len(x) + 128) / r)))[int(64 / r):-max(1, int(64 / r))]
def rev(x): return x[::-1].copy()
def drive(x, k): return np.tanh(x * k) / np.tanh(k)
def curve(pts, log=True):
    a = np.array(pts, float); return (lambda x: np.exp(np.interp(x, a[:, 0], np.log(np.maximum(a[:, 1], 1e-5))))) if log else (lambda x: np.interp(x, a[:, 0], a[:, 1]))
def sweep(s, f, shape=np.sin): k = np.arange(int(s * SR)) / (s * SR); return shape(PI2 * np.cumsum(f(k)) / SR)
def saw(p): return 2 * ((p / PI2) % 1) - 1
def thump(f0, f1, tau, bend=0.03, s=None):
    k = T(s or tau * 6); f = f1 + (f0 - f1) * np.exp(-k / bend); return out(np.sin(PI2 * np.cumsum(f) / SR) * np.exp(-k / tau) * np.minimum(1, k / 0.0015))
def air(s, f, bw, amp):  # noise in a band that moves: centre f, width bw in octaves, loudness amp; each a curve over 0..1
    f = f if callable(f) else curve(f); bw = bw if callable(bw) else (lambda x, b=bw: np.full_like(x, b)); amp = amp if callable(amp) else curve(amp, False)
    L, n, h = int(s * SR), 1024, 256; w = np.hanning(n); m = L // h + 5; x = R.standard_normal(m * h + n); k = np.clip((np.arange(m) * h + n / 2 - n) / L, 0, 1)
    fr = np.maximum(np.fft.rfftfreq(n, 1 / SR), 20); W = np.exp(-0.5 * (np.log2(fr[None, :] / f(k)[:, None]) / bw(k)[:, None]) ** 2); y = np.zeros(m * h + n)
    for i in range(m): y[i * h:i * h + n] += np.fft.irfft(np.fft.rfft(x[i * h:i * h + n] * w) * W[i]) * w
    y = y[n:n + L]; y = y / (np.sqrt((y ** 2).mean()) * 3 + 1e-9); return y * amp(np.arange(L) / L)
def modal(s, parts, hit=0.3, bright=4000):  # struck thing: parts = (Hz, loudness, seconds)
    k = T(s); y = np.zeros(len(k))
    for f, g, tau in parts:
        if f < 19000: y += g * np.sin(PI2 * f * k + R.uniform(0, PI2)) * np.exp(-k / tau)
    n = hp(nz(0.02), bright, 1); y = out(y); y[:min(len(y), len(n))] += (dec(n, 0.003) * hit)[:len(y)]; return y * np.minimum(1, k / 0.0004)
def bar(f0, tau, n=9, spread=1.0, tilt=0.55):  # partials of a struck steel bar, each doubled so it beats
    rat = [1, 1.47, 2.756, 3.37, 4.21, 5.404, 6.1, 7.3, 8.933, 10.4, 13.3][:n]; return [(f0 * q * (1 + d), (1 / (i + 1)) ** tilt * 0.5, tau / q ** 0.55) for i, q in enumerate(rat) for d in (-0.0016 * spread, 0.0018 * spread)]
def grains(s, dens, lo, hi, dur=(0.004, 0.018), amp=None, q=6, tone=0.0):  # many small bits falling; dens = curve of grains per second
    L = int(s * SR); y = np.zeros(L + 6000); k = 0.0; dens = dens if callable(dens) else curve(dens)
    while k < s:
        k += R.exponential(1 / max(0.5, float(dens(np.array(k / s))))); i = int(k * SR)
        if i >= L: break
        d = R.uniform(*dur); f = np.exp(R.uniform(np.log(lo), np.log(hi))); n = int(d * 5 * SR); t = np.arange(n) / SR; e = np.exp(-t / d); g = (R.uniform(0.15, 1) ** 2) * (amp(k / s) if amp else 1)
        b = tone * np.sin(PI2 * f * t + R.uniform(0, 6)) * e + (1 - tone) * res(R.standard_normal(n), f, q) * 3 * e; n = min(n, len(y) - i); y[i:i + n] += b[:n] * g
    return y[:L]
_ir = {}
def hall(x, s=1.2, wet=0.25, lo=180, hi=5200, pre=0.012, seed=5):
    key = (s, lo, hi, seed)
    if key not in _ir: r = np.random.default_rng(seed); k = T(s * 1.3); n = bp(r.standard_normal(len(k)), lo, hi, 1) * np.exp(-k / (s / 6.9)); n[:int(0.004 * SR)] *= 0.3; _ir[key] = n / np.sqrt((n ** 2).sum())
    w = fftconvolve(x, _ir[key]); return mix((x, 0, 1), (w, pre, wet))
def rb(x, tempo=1, semi=0, formant=False):  # longer or shorter, higher or lower, each on its own
    a = f'rubberband=tempo={tempo}:pitch={2 ** (semi / 12):.6f}:window=long:transients=smooth' + (':formant=preserved' if formant else '')
    p = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', a, '-f', 'f32le', '-'], input=x.astype(np.float32).tobytes(), capture_output=True, check=True).stdout
    return np.frombuffer(p, np.float32).astype(float)
def smear(x, s, win=0.2, a=0.0, b=1.0, seed=0):  # a moment of sound becomes an endless, even one; the end fits the beginning
    r = np.random.default_rng(seed); L = int(round(s * SR)); h = int(win * SR) // 4; h = next(q for d in range(h) for q in (h + d, h - d) if q > 0 and L % q == 0); n = 4 * h; w = np.hanning(n + 1)[:n]; y = np.zeros(L); m = L // h; X = np.pad(x, (n // 2, n))
    for i in range(m):
        k = i / m; k = 1 - abs(2 * k - 1); c = int((a + (b - a) * k) * (len(x) - 1)); S = np.abs(np.fft.rfft(X[c:c + n] * w)); g = np.fft.irfft(S * np.exp(1j * r.uniform(0, PI2, len(S)))) * w
        j = (i * h + np.arange(n)) % L; y[j] += g
    return nrm(y)
def ring(x, f, tilt=None):  # filters a loop without a seam: f = loudness by frequency
    X = np.fft.rfft(x); fr = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X * f(np.maximum(fr, 1)), len(x))
def body(fr, peaks, lo=60, hi=3600, o=2): g = 1 / (1 + (fr / hi) ** (2 * o)) / (1 + (lo / fr) ** 4); return g * (0.35 + sum(a * np.exp(-0.5 * (np.log2(fr / f) / w) ** 2) for f, a, w in peaks))

REG = {}
def snd(bank, *names, v=1.0, loop=False, note=None):
    def d(fn): REG[fn.__name__.strip('_')] = (bank, fn, v, loop, note); return fn
    return d

# ---------------------------------------------------------------- the raw material, cut
def prepare(folder):
    for n in ('punch', 'crack', 'boom', 'god', 'zero'):
        for e in ('.wav', '.mp3'):
            f = os.path.join(folder, n + e)
            if os.path.exists(f): SRC[n] = rd(f); break
    g = lambda n, a, b, i=0.002, o=0.02: nrm(fade(SRC[n][int(a * SR):int(b * SR)], i, o))
    SRC['P'] = g('punch', 0.155, 0.47, 0.003, 0.08); SRC['K'] = g('crack', 0.125, 0.44); SRC['K1'] = g('crack', 0.315, 0.43, 0.001); SRC['K2'] = g('crack', 0.195, 0.31, 0.001); SRC['B'] = g('boom', 0.035, 3.15, 0.001, 0.3); SRC['O'] = g('god', 0.03, 0.74, 0.01, 0.03); SRC['Z'] = g('zero', 0.85, 2.6, 0.004, 0.3)
def P(r=1.0): return rate(SRC['P'], r)
def K(r=1.0): return rate(SRC['K'], r)
def K1(r=1.0): return rate(SRC['K1'], r)
def K2(r=1.0): return rate(SRC['K2'], r)
def B(r=1.0, s=None, tau=None): x = rate(SRC['B'], r); x = x[:int(s * SR)] if s else x; x = dec(x, tau) if tau else x; return fade(x, 0.001, min(0.25, len(x) / SR * 0.3))
def Z(r=1.0): return rate(SRC['Z'], r)
def steady():  # the long vowel, held on one note (D4)
    if 'V' in SRC: return SRC['V']
    x = SRC['O']; n, h = 1764, 441; f0 = []
    for i in range(0, len(x) - n * 2, h):
        s = x[i:i + n * 2]; ac = np.correlate(s, s, 'full')[len(s) - 1:]; a, b = int(SR / 420), int(SR / 170); f0.append(SR / (a + np.argmax(ac[a:b])))
    f0 = np.array(f0); med = np.median(f0); f0 = np.where(np.abs(f0 / med - 1) > 0.25, med, f0); f0 = signal.medfilt(f0, 7); f0 = np.convolve(np.pad(f0, 4, 'edge'), np.ones(9) / 9, 'valid')
    c = np.interp(np.arange(len(x)), np.arange(len(f0)) * h + n, f0); pos = np.cumsum(c / 293.66); u = np.interp(np.arange(0, pos[-1]), pos, np.arange(len(x))); SRC['V'] = nrm(fade(np.interp(u, np.arange(len(x)), x), 0.01, 0.02)); return SRC['V']
def voice(semi, s=4.0, n=5, seed=0, form=1.0):  # many throats on one note, without a beginning or an end
    x = steady(); y = rb(x, 1, semi - 12 * np.log2(form), True) if semi or form != 1 else x; y = rate(y, form) if form != 1 else y; o = None
    for i in range(n):
        c = (i - (n - 1) / 2) / max(1, n - 1) * 0.011; q = smear(rate(y, 1 + c), s, 0.24 + 0.03 * i, 0.12, 0.85, seed * 31 + i); o = q if o is None else o + q
    return nrm(o)

# ---------------------------------------------------------------- bodies
def wet(n=7, lo=320, hi=1300, s=0.2):
    l = []; at = 0.0
    for i in range(n): d = R.uniform(0.012, 0.03); f = R.uniform(lo, hi); k = T(d * 3); l.append((np.sin(PI2 * np.cumsum(f * (1 + 0.9 * np.exp(-k / (d * 0.4)))) / SR) * np.exp(-k / d) * np.minimum(1, k / 0.002), at, R.uniform(0.4, 1) * np.exp(-at / 0.09))); at += R.uniform(0.006, 0.026)
    return mix(*l) * 0.5
def _hit(r, a): return mix((P(r), 0, 1), (thump(140 * r, 52, 0.07), 0, 0.75), (dec(bp(nz(0.05), 1500, 6500), 0.009), 0, 0.5 * a), (lp(K1(1.3), 2600), 0.002, 0.22 * a))
@snd('hits')
def hit1(): return _hit(1.0, 1)
@snd('hits')
def hit2(): return _hit(0.86, 0.7)
@snd('hits')
def hit3(): return _hit(1.14, 1.2)
@snd('hits')
def heavy1(): return drive(mix((P(0.68), 0, 1), (thump(112, 38, 0.16), 0, 1.0), (lp(B(0.9, 0.5, 0.12), 420), 0, 0.8), (K2(0.7), 0.006, 0.45), (bp(P(0.8), 260, 3600), 0, 1.3), (bp(B(1.2, 0.3, 0.05), 300, 3000), 0, 0.9)), 1.6)
@snd('hits')
def heavy2(): return drive(mix((P(0.58), 0, 1), (thump(96, 34, 0.2), 0, 1.1), (lp(B(0.75, 0.6, 0.14), 360), 0, 0.9), (K1(0.6), 0.01, 0.5), (bp(P(0.7), 240, 3200), 0, 1.3), (bp(B(1.0, 0.3, 0.06), 260, 2600), 0, 0.9)), 1.6)
def _cut(r, h): return mix((air(0.16, [(0, 5600 * r), (1, 1500 * r)], 0.7, lambda x: np.minimum(1, x / 0.03) * np.exp(-x * 4.5)), 0, 0.9), (wet(7, 300 * r, 1200 * r), 0.014, 0.75), (lp(P(1.35 * r), 1100), 0.004, 0.5 * h), (dec(hp(nz(0.03), 3500), 0.004), 0, 0.4))
@snd('hits')
def cut1(): return _cut(1, 1)
@snd('hits')
def cut2(): return _cut(0.82, 1.3)
@snd('hits')
def cut3(): return _cut(1.2, 0.8)
@snd('hits')
def stab1(): return mix((thump(190, 70, 0.045), 0, 0.9), (lp(P(1.25), 1500), 0, 0.6), (wet(5, 380, 1500), 0.01, 0.8), (dec(bp(nz(0.05), 2000, 8000), 0.008), 0, 0.5))
@snd('hits')
def stab2(): return mix((thump(165, 60, 0.055), 0, 0.9), (lp(P(1.05), 1300), 0, 0.6), (wet(8, 260, 1000), 0.008, 0.9), (dec(bp(nz(0.05), 1500, 7000), 0.01), 0, 0.45))
@snd('hits')
def crack1(): return hall(mix((K(1), 0, 1), (thump(120, 50, 0.06), 0.01, 0.5)), 0.4, 0.12)
@snd('hits')
def crack2(): return hall(mix((K(0.8), 0, 1), (K1(0.62), 0.05, 0.6), (thump(105, 45, 0.08), 0.01, 0.6)), 0.4, 0.12)
@snd('hits')
def crack3(): return hall(mix((K1(1.1), 0, 1), (K2(0.9), 0.055, 0.9), (thump(130, 55, 0.05), 0, 0.5)), 0.4, 0.12)
@snd('hits')
def sever(): return mix((_cut(0.7, 1.6), 0, 1), (K(0.75), 0.03, 0.85), (air(0.5, [(0, 3800), (1, 1200)], 0.9, lambda x: np.exp(-x * 4) * (0.6 + 0.4 * np.sin(x * 130) * np.sin(x * 57))), 0.05, 0.5), (wet(14, 220, 900), 0.08, 0.7))
@snd('hits')
def bite(): return mix((K2(0.8), 0, 0.9), (_cut(0.75, 1.4), 0.03, 0.9), (K1(0.7), 0.09, 0.8), (wet(10, 250, 900), 0.08, 0.6))
@snd('hits')
def fall1(): return mix((lp(P(0.6), 800), 0, 1), (thump(95, 44, 0.08), 0, 0.9), (air(0.2, [(0, 1100), (1, 500)], 1.1, lambda x: np.minimum(1, x / 0.08) * np.exp(-x * 5)), 0, 0.3))
@snd('hits')
def fall2(): return mix((lp(P(0.5), 620), 0, 1), (thump(84, 40, 0.1), 0, 0.9), (lp(P(0.72), 900), 0.07, 0.5), (air(0.26, [(0, 900), (1, 400)], 1.1, lambda x: np.minimum(1, x / 0.08) * np.exp(-x * 4)), 0, 0.3))
@snd('hits')
def spray(): return air(0.34, [(0, 3000), (1, 1400)], 0.9, lambda x: np.exp(-x * 5) * (0.5 + 0.5 * np.sin(x * 90) * np.sin(x * 41)))
@snd('hits')
def step1(): return mix((air(0.1, [(0, 1500), (1, 600)], 1.2, lambda x: np.minimum(1, x / 0.1) * np.exp(-x * 6)), 0, 0.6), (lp(P(0.95), 300), 0, 0.6))
@snd('hits')
def step2(): return mix((air(0.13, [(0, 2600), (0.5, 900), (1, 500)], 1.1, lambda x: np.minimum(1, x / 0.1) * np.exp(-x * 5)), 0, 0.6), (lp(P(0.85), 260), 0.004, 0.6))
@snd('hits')
def step3(): return mix((modal(0.09, [(260, 0.6, 0.016), (610, 0.4, 0.01), (1240, 0.25, 0.006)], 0.35), 0, 0.8), (lp(P(1.1), 420), 0, 0.6))
@snd('hits')
def stepwet(): return mix((air(0.2, [(0, 3600), (0.4, 1700), (1, 2600)], 0.8, lambda x: np.minimum(1, x / 0.06) * np.exp(-x * 5)), 0, 0.7), (grains(0.18, [(0, 160), (1, 40)], 1500, 5200, (0.002, 0.006), None, 8, 0.7), 0.01, 0.35), (lp(P(1.0), 360), 0, 0.5))
@snd('hits')
def clank(): return mix((modal(0.22, bar(980, 0.05, 7), 0.25), 0, 0.5), (modal(0.2, bar(1730, 0.03, 5), 0.2), 0.018, 0.3), (lp(P(1.0), 340), 0, 0.5))
@snd('hits')
def shake(): return grains(0.3, [(0, 90), (1, 20)], 1200, 5200, (0.002, 0.008), lambda k: 1 - k, 7, 0.3)
# hits on things that are not flesh
@snd('hits')
def tinhit(): return mix((modal(0.5, [(f, g, t) for f, g, t in [(196, 0.5, 0.12), (342, 0.5, 0.1), (611, 0.45, 0.09), (905, 0.4, 0.08), (1390, 0.35, 0.07), (2210, 0.25, 0.05), (3480, 0.2, 0.03)]], 0.5), 0, 0.8), (P(0.9), 0, 0.7), (thump(120, 60, 0.06), 0, 0.6))
@snd('hits')
def stonehit(): return mix((K1(0.55), 0, 0.8), (P(0.7), 0, 0.8), (thump(105, 50, 0.07), 0, 0.7), (grains(0.4, [(0, 130), (1, 12)], 700, 3600, (0.002, 0.009)), 0.01, 0.45))

# ---------------------------------------------------------------- arms
@snd('arms')
def swish1(): return air(0.22, [(0, 900), (0.45, 3900), (1, 1500)], 0.55, lambda x: np.sin(np.pi * np.clip(x, 0, 1) ** 0.8) ** 2.2)
@snd('arms')
def swish2(): return air(0.3, [(0, 480), (0.45, 2100), (1, 700)], 0.7, lambda x: np.sin(np.pi * x ** 0.85) ** 2)
@snd('arms')
def swish3(): return mix((air(0.44, [(0, 200), (0.5, 980), (1, 260)], 0.8, lambda x: np.sin(np.pi * x ** 0.9) ** 2), 0, 1), (air(0.44, [(0, 90), (0.5, 210), (1, 100)], 0.6, lambda x: np.sin(np.pi * x) ** 2), 0, 0.7))
@snd('arms')
def swishf(): return air(0.17, [(0, 420), (0.5, 1250), (1, 520)], 0.9, lambda x: np.sin(np.pi * x) ** 2)
def _clang(f, tau, lo=0): return hall(mix((modal(tau * 4, bar(f, tau), 0.8, 3000), 0, 1), (modal(tau * 3, bar(f * 1.31, tau * 0.7, 6), 0.3), 0.003, 0.5), (dec(hp(nz(0.05), 2500), 0.006), 0, 0.5), (thump(160, 80, 0.04), 0, lo)), 0.5, 0.1, 500, 9000)
@snd('arms')
def clang1(): return _clang(742, 0.2)
@snd('arms')
def clang2(): return _clang(1015, 0.16)
@snd('arms')
def clang3(): return _clang(1290, 0.14)
@snd('arms')
def clang4(): return _clang(566, 0.26, 0.5)
@snd('arms')
def clangbig(): return _clang(338, 0.5, 1.2)
@snd('arms')
def block1(): return mix((lp(P(0.9), 1500), 0, 0.9), (modal(0.25, [(188, 0.7, 0.05), (322, 0.6, 0.045), (498, 0.5, 0.03), (790, 0.3, 0.02)], 0.3, 1800), 0, 0.8), (modal(0.3, bar(890, 0.07, 6), 0.3), 0, 0.35))
@snd('arms')
def block2(): return mix((lp(P(0.78), 1200), 0, 0.9), (modal(0.25, [(156, 0.7, 0.06), (281, 0.6, 0.045), (430, 0.5, 0.03), (655, 0.3, 0.02)], 0.3, 1600), 0, 0.9), (modal(0.3, bar(700, 0.08, 6), 0.3), 0, 0.3))
@snd('arms')
def shing(): return hall(mix((air(0.5, [(0, 2600), (1, 8200)], 0.35, lambda x: np.sin(np.pi * x ** 0.6) ** 1.3), 0, 0.6), (modal(0.8, [(f, g, 0.22) for f, g in [(3120, 0.4), (4710, 0.35), (6240, 0.3), (7930, 0.22)]], 0) * np.minimum(1, T(0.8) / 0.12), 0, 0.5)), 0.7, 0.2, 900, 9000)
@snd('arms')
def slice():
    return hall(mix((air(0.34, [(0, 1400), (0.3, 5200), (1, 900)], 0.6, lambda x: np.minimum(1, x / 0.12) * np.exp(-x * 3.2)), 0, 1), (modal(0.6, bar(1880, 0.14, 6), 0.1), 0.03, 0.35), (thump(150, 42, 0.09), 0.03, 0.8)), 0.8, 0.2, 400, 8000)
def _string(f, s, damp, pick=0.3):  # a plucked string
    n = int(SR / f); d = R.standard_normal(n); d = d - np.roll(d, int(n * pick)); L = int(s * SR); y = np.zeros(L + n); y[:n] = d; a = 0.5 * damp
    for i in range(n, L, n): seg = y[i - n:i]; y[i:i + n] = a * (seg + np.roll(seg, 1))[: len(y[i:i + n])]
    return nrm(out(y[:L], 0.3))
@snd('arms')
def bow(): return mix((lp(_string(98, 0.3, 0.93), 2600), 0, 0.7), (lp(P(1.7), 2200), 0, 0.35), (air(0.16, [(0, 700), (0.6, 2600), (1, 1500)], 0.6, lambda x: np.sin(np.pi * x) ** 2), 0.01, 0.6))
@snd('arms')
def tock(): k = T(0.3); return mix((modal(0.12, [(430, 0.8, 0.02), (705, 0.6, 0.016), (1160, 0.4, 0.01)], 0.5, 2000), 0, 1), (lp(P(1.6), 1600), 0, 0.5), (np.sin(PI2 * 210 * k) * np.exp(-k / 0.06) * (0.5 + 0.5 * np.sin(PI2 * 36 * k)), 0.01, 0.25))
def _gun(click, br, bt, lo, lt, tl, tt, g=0.14, low=(300, 2600)):
    return drive(mix((dec(nz(0.06), click), 0, 1.1), (B(br, bt * 7, bt), 0, 1.0), (thump(lo, lo * 0.34, lt, 0.02), 0, 1.0), (bp(nz(tl), *low) * np.exp(-T(tl) / tt) * np.minimum(1, T(tl) / 0.012), 0.012, g)), 2.6)
@snd('arms')
def pistol(): return _gun(0.0035, 2.3, 0.045, 230, 0.03, 0.7, 0.14)
@snd('arms')
def revolver(): return _gun(0.005, 1.6, 0.085, 175, 0.05, 1.3, 0.3, 0.17)
@snd('arms')
def rifle(): return _gun(0.003, 1.9, 0.055, 205, 0.035, 1.2, 0.26, 0.15, (400, 3600))
@snd('arms')
def minigun(): return _gun(0.003, 2.5, 0.026, 190, 0.02, 0.3, 0.06, 0.1)
@snd('arms')
def shotgun(): return _gun(0.007, 1.2, 0.13, 135, 0.08, 1.3, 0.28, 0.2, (200, 2200))
@snd('arms')
def flint(): return mix((lp(_gun(0.006, 1.35, 0.1, 150, 0.06, 0.9, 0.2, 0.16, (250, 1800)), 5200), 0.03, 1), (air(0.5, [(0, 5200), (1, 2600)], 0.7, lambda x: np.exp(-x * 5)), 0, 0.35), (K1(1.7), 0, 0.3))
@snd('arms')
def cannon(): return hall(drive(mix((B(0.72, 2.2, 0.5), 0, 1), (thump(92, 29, 0.3, 0.05), 0, 1.3), (dec(nz(0.08), 0.01), 0, 0.7)), 2.2), 1.6, 0.16, 80, 2500)
@snd('arms')
def launcher(): return mix((thump(250, 62, 0.07, 0.03), 0, 1), (lp(nz(0.3), 700) * np.exp(-T(0.3) / 0.05), 0, 1.4), (modal(0.3, [(142, 0.7, 0.06), (286, 0.5, 0.05), (431, 0.3, 0.03)], 0.2), 0, 0.7), (air(0.6, [(0, 500), (1, 1400)], 0.9, lambda x: np.sin(np.pi * x ** 0.5) ** 2), 0.03, 0.5))
@snd('arms')
def rocket(): return mix((air(1.3, [(0, 260), (0.15, 900), (1, 420)], 1.1, lambda x: np.minimum(1, x / 0.05) * np.exp(-x * 2.3)), 0, 1), (lp(nz(1.3), 260) * np.exp(-T(1.3) / 0.45), 0, 1.6), (B(1.3, 0.6, 0.12), 0, 0.6), (grains(1.2, [(0, 120), (1, 30)], 300, 1800, (0.003, 0.01)), 0, 0.3))
def _ray(a, b, s, tau, ns=0.2): k = T(s); f = b + (a - b) * np.exp(-k / tau); p = PI2 * np.cumsum(f) / SR; return mix((bp(drive(saw(p) * 0.6 + np.sin(p * 0.5) * 0.8, 2.2), 180, 7500) * np.exp(-k / (s * 0.28)) * np.minimum(1, k / 0.001), 0, 1), (dec(bp(nz(0.08), 1500, 9000), 0.012), 0, ns * 2), (thump(210, 70, 0.03), 0, 0.6))
@snd('arms')
def laser(): return hall(_ray(2700, 240, 0.3, 0.055), 0.5, 0.14)
@snd('arms')
def plasma(): k = T(0.42); return hall(_ray(980, 120, 0.42, 0.09, 0.4) * (0.72 + 0.28 * np.sin(PI2 * 74 * np.pad(k, (0, max(0, len(_ray(980, 120, 0.42, 0.09)) - len(k))), 'edge')[:len(_ray(980, 120, 0.42, 0.09))])), 0.7, 0.16)
@snd('arms')
def saberon(): k = T(0.5); return bp(drive(saw(PI2 * 92 * k) + saw(PI2 * 92.7 * k) + 0.6 * np.sin(PI2 * 184 * k), 1.6), 70, 3200) * np.sin(np.pi * np.clip(k / 0.5, 0, 1) ** 0.75) ** 2 * (1 + 0.3 * np.sin(PI2 * 31 * k))
@snd('arms')
def saberhit(): return mix((_arc(0.28, 90), 0, 1), (_ray(1500, 300, 0.24, 0.05, 0.5), 0, 0.6), (P(0.9), 0, 0.5))
def _arc(s, hz, tau=None):  # electric arc: many tiny snaps
    L = int(s * SR); y = np.zeros(L); i = 0
    while i < L: n = min(220, L - i); y[i:i + n] += R.standard_normal(n) * np.exp(-np.arange(n) / SR / 0.0012) * R.uniform(0.3, 1); i += int(SR / hz * R.uniform(0.35, 1.6))
    return hp(y, 900, 1) * np.exp(-T(s)[:L] / (tau or s * 0.45)) + 0.25 * bp(drive(saw(PI2 * hz * T(s)[:L]), 3), 200, 4000) * np.exp(-T(s)[:L] / (tau or s * 0.4))
@snd('arms')
def zap1(): return mix((_arc(0.3, 130), 0, 1), (dec(nz(0.05), 0.004), 0, 0.9), (thump(260, 80, 0.03), 0, 0.5))
@snd('arms')
def zap2(): return mix((_arc(0.46, 95), 0, 1), (dec(nz(0.05), 0.006), 0, 0.9), (_arc(0.22, 180), 0.12, 0.8), (thump(220, 60, 0.04), 0, 0.5))
@snd('arms')
def ping(): k = T(0.4); return mix((np.sin(PI2 * np.cumsum(1500 + 2300 * np.exp(-k / 0.09)) / SR) * np.exp(-k / 0.08), 0.004, 0.5), (modal(0.2, bar(2400, 0.05, 5), 0.6), 0, 0.7), (dec(hp(nz(0.03), 3000), 0.004), 0, 0.6))
@snd('arms')
def chip(): return mix((K1(0.9), 0, 0.7), (grains(0.34, [(0, 180), (1, 15)], 900, 5200, (0.002, 0.008)), 0.004, 0.8), (thump(190, 80, 0.03), 0, 0.5))
@snd('arms')
def chains(): return mix(*[(modal(0.2, bar(R.uniform(1500, 3600), R.uniform(0.02, 0.05), 5), 0.3), i * 0.034 + R.uniform(0, 0.02), R.uniform(0.3, 1) * np.exp(-i / 11)) for i in range(20)])
@snd('arms')
def whip(): return hall(mix((air(0.24, [(0, 500), (1, 4200)], 0.5, lambda x: x ** 2.2), 0, 0.7), (dec(nz(0.05), 0.0035), 0.235, 1.3), (B(2.4, 0.3, 0.04), 0.235, 0.9)), 0.9, 0.2)
@snd('arms')
def thwip(): return mix((air(0.09, [(0, 5200), (1, 2400)], 0.6, lambda x: np.exp(-x * 3)), 0, 0.9), (air(0.16, [(0, 2000), (1, 6200)], 0.5, lambda x: np.sin(np.pi * x) ** 2), 0.06, 0.8), (sweep(0.1, curve([(0, 2600), (1, 620)])) * np.exp(-T(0.1) / 0.03), 0, 0.3))
@snd('arms')
def beep(): k = T(0.1); return np.sin(PI2 * 1480 * k) * np.exp(-k / 0.05) * np.minimum(1, k / 0.002) + 0.3 * np.sin(PI2 * 2960 * k) * np.exp(-k / 0.03)
@snd('arms', loop=True)
def beam():
    s = 2.0; k = T(s); y = 0.5 * saw(PI2 * 55 * k) + 0.5 * saw(PI2 * 55.5 * k) + 0.45 * saw(PI2 * 110 * k) + 0.3 * saw(PI2 * 165.5 * k); y = drive(y, 1.5) * (0.75 + 0.25 * np.sin(PI2 * 29 * k)); n = ring(R.standard_normal(len(k)), lambda f: 1 / (1 + (900 / f) ** 4) / (1 + (f / 6500) ** 4)); return ring(y, lambda f: 1 / (1 + (f / 2600) ** 3)) + 0.5 * n / n.std() * 0.33 * (0.7 + 0.3 * np.sin(PI2 * 43 * k))
@snd('arms', loop=True)
def flame():
    s = 3.0; n = int(s * SR); a = ring(R.standard_normal(n), lambda f: 1 / (1 + (70 / f) ** 4) / (1 + (f / 520) ** 2)); a /= a.std(); w = ring(R.standard_normal(n), lambda f: (f < 9) * 1.0); w = 0.7 + 0.3 * w / w.std(); g = grains(s, lambda x: np.full_like(x, 46.0), 700, 4200, (0.001, 0.006)); return a * w * 0.3 + g * 0.8

# ---------------------------------------------------------------- blasts and breaking things
@snd('blast')
def boom1(): return drive(mix((hp(SRC['B'], 24), 0, 1), (thump(74, 25, 0.55, 0.08), 0, 1.1), (grains(2.0, [(0, 20), (0.2, 90), (1, 6)], 400, 2600, (0.003, 0.014)), 0.25, 0.22)), 1.5)
@snd('blast')
def boom2(): return drive(mix((hp(B(0.78), 22), 0, 1), (thump(62, 22, 0.7, 0.1), 0, 1.2), (grains(2.4, [(0, 20), (0.25, 110), (1, 6)], 260, 2000, (0.004, 0.02)), 0.3, 0.25)), 1.6)
@snd('blast')
def boom3(): return drive(mix((B(1.3, 1.1, 0.26), 0, 1), (thump(98, 36, 0.2, 0.05), 0, 1), (grains(0.8, [(0, 60), (1, 8)], 600, 3600, (0.002, 0.01)), 0.08, 0.25)), 1.6)
@snd('blast')
def boomfar(): return mix((lp(B(0.55), 240, 3), 0, 1.5), (thump(52, 24, 0.8, 0.12), 0, 0.6))
@snd('blast')
def ki1(): return mix((B(1.5, 0.7, 0.13), 0, 0.9), (sweep(0.45, curve([(0, 820), (0.35, 160), (1, 70)])) * np.exp(-T(0.45) / 0.12), 0, 0.9), (air(0.5, [(0, 3200), (1, 400)], 0.9, lambda x: np.exp(-x * 5)), 0, 0.5))
@snd('blast')
def wave(): k = T(1.9); c = sum(saw(PI2 * f * k) for f in (55, 55.4, 82.4, 110.3, 164.8)); return drive(mix((B(0.85, 1.9, 0.6), 0, 0.9), (lp(drive(c, 1.2), 1500) * np.minimum(1, k / 0.02) * np.exp(-k / 0.7), 0, 0.5), (air(1.9, [(0, 4200), (0.3, 1800), (1, 260)], 1.0, lambda x: np.minimum(1, x / 0.02) * np.exp(-x * 3.2)), 0, 0.9), (thump(80, 27, 0.5, 0.08), 0, 1)), 1.4)
@snd('blast')
def thunder(): l = [(dec(hp(nz(0.07), 700), R.uniform(0.006, 0.018)), R.uniform(0, 0.28) * (i > 0), R.uniform(0.5, 1)) for i in range(13)]; k = T(3.6); return drive(mix((mix(*l), 0, 1), (B(0.55), 0.03, 1), (lp(nz(3.6), 150) * (0.5 + 0.5 * np.abs(np.sin(k * 5.1) * np.sin(k * 3.3 + 1))) * np.exp(-k / 1.1), 0.1, 1.6)), 1.5)
@snd('blast')
def slam(): return drive(mix((lp(P(0.42), 900), 0, 1), (lp(B(0.7, 0.9, 0.2), 520), 0, 1), (thump(76, 27, 0.28, 0.05), 0, 1.3), (grains(0.9, [(0, 120), (1, 8)], 300, 2200, (0.003, 0.014)), 0.02, 0.35)), 1.4)
@snd('blast')
def stomp(): return mix((thump(62, 25, 0.35, 0.06), 0, 1.3), (lp(B(0.5, 1.2, 0.25), 210), 0, 1.2), (lp(P(0.38), 420), 0, 0.7), (grains(0.7, [(0, 60), (1, 6)], 200, 1100, (0.004, 0.016)), 0.03, 0.25))
@snd('blast')
def stone1(): return mix((K(0.5), 0, 0.9), (lp(B(0.95, 0.6, 0.13), 1000), 0, 0.9), (thump(98, 42, 0.1), 0, 0.7), (grains(1.1, [(0, 150), (0.3, 60), (1, 7)], 420, 3200, (0.003, 0.014)), 0.02, 0.7))
@snd('blast')
def stone2(): return mix((K(0.4), 0, 0.9), (lp(B(0.8, 0.7, 0.16), 800), 0, 1), (thump(84, 36, 0.12), 0, 0.8), (grains(1.3, [(0, 130), (0.3, 50), (1, 6)], 300, 2500, (0.004, 0.018)), 0.03, 0.75))
@snd('blast')
def rubble(): return mix((lp(B(0.48, 2.6), 340) * np.minimum(1, T(2.6)[:len(B(0.48, 2.6))] / 0.06), 0, 1.3), (grains(2.6, [(0, 40), (0.16, 210), (0.5, 90), (1, 6)], 130, 1900, (0.005, 0.028)), 0, 0.9), (K(0.35), 0.06, 0.6), (thump(60, 28, 0.3), 0.12, 0.9))
@snd('blast')
def wood1(): return mix((bp(K(0.72), 220, 5200), 0, 1), (modal(0.3, [(176, 0.8, 0.05), (309, 0.7, 0.04), (468, 0.6, 0.032), (722, 0.45, 0.022), (1150, 0.3, 0.014)], 0.5, 1500), 0, 1), (grains(0.5, [(0, 110), (1, 8)], 500, 3600, (0.002, 0.009), None, 9, 0.4), 0.02, 0.5), (P(0.8), 0, 0.4))
@snd('blast')
def wood2(): return mix((bp(K(0.6), 200, 4200), 0, 1), (modal(0.3, [(142, 0.8, 0.06), (262, 0.7, 0.045), (415, 0.6, 0.035), (640, 0.45, 0.024)], 0.5, 1300), 0, 1), (bp(K1(0.85), 400, 5000), 0.11, 0.8), (grains(0.6, [(0, 90), (1, 8)], 400, 2900, (0.002, 0.01), None, 9, 0.4), 0.02, 0.5), (P(0.7), 0, 0.5))
def _glass(s, n, lo, hi, tau): return mix(*[(modal(0.5, [(f, 0.6, R.uniform(0.02, tau)), (f * 1.59, 0.35, R.uniform(0.01, tau * 0.6))], 0.15, 6000), R.exponential(s / 3.2) if i > 6 else R.uniform(0, 0.02), R.uniform(0.15, 1) ** 1.5) for i in range(n) for f in [np.exp(R.uniform(np.log(lo), np.log(hi)))]])
@snd('blast')
def glass(): return mix((dec(hp(nz(0.12), 3500), 0.02), 0, 0.9), (_glass(0.8, 54, 1900, 8800, 0.16), 0, 0.9), (K1(1.5), 0, 0.5))
@snd('blast')
def metal():
    p = [(np.exp(R.uniform(np.log(95), np.log(2600))), R.uniform(0.2, 1), R.uniform(0.06, 0.42)) for _ in range(34)]; return drive(mix((modal(1.3, p, 1.0, 1200), 0, 0.35), (B(1.1, 0.7, 0.13), 0, 0.8), (thump(110, 44, 0.12), 0, 0.9), (_glass(0.7, 24, 2200, 7600, 0.1), 0.03, 0.25), (grains(0.9, [(0, 90), (1, 6)], 700, 4600, (0.003, 0.014), None, 12, 0.5), 0.04, 0.4)), 1.5)
@snd('blast')
def tin(): return mix((modal(0.9, [(138, 0.8, 0.2), (211, 0.7, 0.18), (329, 0.6, 0.2), (478, 0.5, 0.16), (702, 0.4, 0.14), (1040, 0.35, 0.1), (1610, 0.3, 0.07)], 0.6, 1400), 0, 0.9), (P(0.8), 0, 0.6))
@snd('blast')
def fire(): return mix((air(1.1, [(0, 220), (0.25, 760), (1, 240)], 1.0, lambda x: np.minimum(1, x / 0.12) ** 1.5 * np.exp(-np.maximum(0, x - 0.12) * 4.2) * (0.8 + 0.2 * np.sin(x * 88) * np.sin(x * 37))), 0, 1), (lp(nz(1.1), 190) * np.minimum(1, T(1.1) / 0.1) * np.exp(-T(1.1) / 0.3), 0, 1.3), (grains(1.0, [(0, 20), (0.3, 90), (1, 20)], 800, 4200, (0.001, 0.006)), 0.05, 0.4))
@snd('blast')
def freeze(): return mix((_glass(0.5, 40, 2600, 9500, 0.07), 0, 0.7), (air(0.8, [(0, 2500), (1, 8500)], 0.6, lambda x: np.minimum(1, x / 0.1) * np.exp(-x * 3)), 0, 0.6), (rate(K(1.0), 1.5), 0.03, 0.5), (thump(300, 110, 0.05), 0, 0.5))
@snd('blast')
def shatter(): return mix((_glass(0.6, 44, 1500, 7000, 0.11), 0, 0.9), (K(0.85), 0, 0.8), (P(0.8), 0, 0.5), (dec(hp(nz(0.1), 2500), 0.02), 0, 0.7))
@snd('blast')
def steam(): return air(1.0, [(0, 3000), (0.2, 5200), (1, 3600)], 0.8, lambda x: np.minimum(1, x / 0.06) * np.exp(-x * 3.4))
@snd('blast')
def splash(): return mix((air(0.9, [(0, 700), (0.15, 2600), (1, 1100)], 1.0, lambda x: np.minimum(1, x / 0.05) * np.exp(-x * 4)), 0, 1), (grains(0.8, [(0, 60), (0.2, 140), (1, 20)], 420, 1900, (0.006, 0.016), None, 8, 0.9), 0.03, 0.5), (thump(140, 60, 0.07), 0, 0.5))
@snd('blast')
def sizzle(): return air(1.0, [(0, 4200), (1, 6500)], 0.7, lambda x: np.minimum(1, x / 0.04) * np.exp(-x * 2.6) * (0.55 + 0.45 * np.sin(x * 171) * np.sin(x * 73)))

# ---------------------------------------------------------------- powers
@snd('power')
def charge(): k = np.linspace(0, 1, int(1.15 * SR)); return fade(mix((rev(B(1.15, 1.1, 0.34)), 0, 0.8), (lp(saw(PI2 * np.cumsum(curve([(0, 82), (1, 330)])(k)) / SR), 1400) * k ** 1.6 * (0.7 + 0.3 * np.sin(PI2 * np.cumsum(curve([(0, 7), (1, 34)])(k)) / SR)), 0, 0.6), (air(1.15, [(0, 300), (1, 3600)], 0.6, lambda x: x ** 2), 0, 0.7)), 0.02, 0.03)
@snd('power')
def charge2(): k = np.linspace(0, 1, int(0.46 * SR)); return fade(mix((rev(B(1.8, 0.45, 0.14)), 0, 0.8), (np.sin(PI2 * np.cumsum(curve([(0, 180), (1, 720)])(k)) / SR) * k ** 1.5, 0, 0.5), (air(0.46, [(0, 500), (1, 4200)], 0.6, lambda x: x ** 2), 0, 0.7)), 0.01, 0.02)
@snd('power')
def blink(): return hall(mix((air(0.17, [(0, 700), (1, 3800)], 0.6, lambda x: x ** 2.4), 0, 0.9), (sweep(0.16, curve([(0, 620), (0.4, 150), (1, 90)])) * np.exp(-T(0.16) / 0.03), 0.165, 1.0), (dec(bp(nz(0.1), 600, 5000), 0.014), 0.165, 0.9)), 0.6, 0.2)
@snd('power')
def portal(): k = T(1.1); return mix((air(1.1, [(0, 420), (0.5, 1100), (1, 500)], 0.6, lambda x: np.sin(np.pi * x) * (0.6 + 0.4 * np.sin(x * 62 + 9 * x * x))), 0, 0.9), (np.sin(PI2 * 174 * k + 2.2 * np.sin(PI2 * 87.4 * k)) * np.sin(np.pi * np.clip(k / 1.1, 0, 1)) ** 1.5, 0, 0.35), (grains(1.0, [(0, 30), (1, 60)], 2500, 7000, (0.002, 0.008)), 0.03, 0.25))
@snd('power')
def heal(): c = [(293.7, 0.5), (440, 0.45), (587.3, 0.5), (880, 0.3), (1174.7, 0.22)]; return hall(mix(*[(np.sin(PI2 * f * T(1.0)) * np.minimum(1, T(1.0) / 0.03) * np.exp(-T(1.0) / 0.32), i * 0.055, g) for i, (f, g) in enumerate(c)], (rev(lp(K(0.8), 2400)), 0, 0.25), (air(0.9, [(0, 2600), (1, 7000)], 0.5, lambda x: np.sin(np.pi * x) ** 2), 0, 0.14)), 1.4, 0.35)
@snd('power')
def guard1(): k = T(0.55); return hall(mix((np.sin(PI2 * 318 * k) * np.exp(-k / 0.11) + 0.6 * np.sin(PI2 * 477 * k) * np.exp(-k / 0.08) + 0.4 * np.sin(PI2 * 846 * k) * np.exp(-k / 0.05), 0, 0.7), (lp(P(1.0), 1800), 0, 0.5), (air(0.4, [(0, 2800), (1, 900)], 0.6, lambda x: np.exp(-x * 6)), 0, 0.5)), 0.7, 0.2)
@snd('power')
def guard0(): return hall(mix((_glass(0.5, 26, 1100, 5200, 0.12), 0, 0.6), (sweep(0.5, curve([(0, 420), (1, 90)])) * np.exp(-T(0.5) / 0.16), 0, 0.7), (P(0.8), 0, 0.6)), 0.8, 0.2)
@snd('power')
def soul(): return hall(mix((bp(rev(Z(0.85)), 300, 5000), 0, 0.5), (air(1.4, [(0, 500), (0.5, 1500), (1, 700)], 0.5, lambda x: np.sin(np.pi * x) ** 1.5 * (0.7 + 0.3 * np.sin(x * 40))), 0, 0.6)), 1.6, 0.4)
@snd('power')
def raise_(): return hall(mix((rev(K(0.5)), 0, 0.9), (rev(K(0.7)), 0.5, 0.8), (bp(Z(0.5), 90, 2600), 0.25, 0.8), (lp(rev(B(0.7, 1.1, 0.3)), 420), 0, 0.9)), 1.6, 0.3)
@snd('power')
def bell(): f = 98.0; k = [(0.5, 0.8, 2.6), (1, 1, 2.0), (1.183, 0.75, 1.5), (1.506, 0.55, 1.2), (2, 0.8, 1.1), (2.514, 0.35, 0.7), (2.662, 0.3, 0.6), (3.011, 0.35, 0.5), (4.166, 0.25, 0.35), (5.433, 0.18, 0.22), (6.796, 0.12, 0.14)]; return hall(mix((modal(4.2, [(f * q * (1 + d), g * 0.5, t) for q, g, t in k for d in (-0.0009, 0.0011)], 0.5, 1800), 0, 1), (lp(P(0.7), 900), 0, 0.4)), 2.4, 0.3, 80, 4000)
@snd('power')
def gravity(): k = T(1.5); return drive(mix((sweep(1.5, curve([(0, 190), (0.5, 46), (1, 26)])) * np.minimum(1, k / 0.05) * np.exp(-k / 0.8), 0, 1.2), (lp(nz(1.5), 320) * (0.5 + 0.5 * np.sin(PI2 * np.cumsum(curve([(0, 22), (1, 6)])(k / 1.5)) / SR)) * np.exp(-k / 0.7), 0, 1.5), (lp(rev(B(1.0, 0.5, 0.16)), 900), 0, 0.35)), 1.3)
@snd('power')
def magnet(): k = T(1.0); y = sum(np.sin(PI2 * 110 * h * 1.003 ** h * k + R.uniform(0, 6)) / h ** 0.6 for h in (1, 2, 3, 4, 6, 7, 9, 11, 14)); return mix((y * np.sin(np.pi * np.clip(k, 0, 1)) ** 1.3 * (0.7 + 0.3 * np.sin(PI2 * 17 * k)), 0, 0.24), (mix(*[(modal(0.15, bar(R.uniform(1200, 3800), 0.03, 5), 0.2), R.uniform(0.1, 0.9), R.uniform(0.2, 0.7)) for _ in range(12)]), 0, 0.5), (lp(nz(1.0), 200) * np.sin(np.pi * k) ** 2, 0, 1.0))
@snd('power')
def grip(): k = T(0.95); return mix((np.sin(PI2 * 58 * k) * (0.6 + 0.4 * np.sin(PI2 * 11 * k)) * np.sin(np.pi * np.clip(k / 0.95, 0, 1)) ** 0.8, 0, 1.0), (air(0.95, [(0, 300), (0.4, 900), (1, 380)], 0.7, lambda x: np.sin(np.pi * x) ** 1.4), 0, 0.6), (bp(rev(Z(0.7))[:int(0.95 * SR)], 200, 1400), 0, 0.3))
@snd('power')
def static(): k = T(1.5); n = bp(nz(1.5), 900, 5600); g = np.repeat(R.choice([0.15, 0.5, 1, 1], int(1.5 * 60) + 1), SR // 60)[:len(k)]; g = np.pad(g, (0, len(k) - len(g)), 'edge'); return fade(n * lp(g, 200, 1) * 0.5 + 0.12 * np.sin(PI2 * 1040 * k) * g + 0.07 * drive(np.sin(PI2 * 60 * k), 3), 0.01, 0.2)
@snd('power')
def bats(): k = T(1.2); y = sum(bp(nz(1.2), 800 * q, 3200 * q, 1) * np.maximum(0, np.sin(PI2 * (14 + 3 * i) * k + i * 2)) ** 3 * np.sin(np.pi * np.clip(k / 1.2 + 0.05 * i, 0, 1)) for i, q in enumerate((0.7, 1.0, 1.25, 1.6))); return y
def _braam(semi, f, s, k0):  # the exclamation, far below any throat, doubled by low brass
    v = rb(steady(), 0.71 / s * 0.9, semi, False); v = lp(drive(nrm(v), 5), 1500); k = T(s); e = np.minimum(1, k / 0.05) * np.exp(-np.maximum(0, k - s * 0.35) / (s * 0.24)); br = np.zeros(len(k))
    for d in (-0.006, -0.002, 0.003, 0.007): p = PI2 * f * (1 + d) * k; br += sum(np.sin(p * h) * np.exp(-h * 0.2 / (0.3 + e)) for h in range(1, 22))
    n = min(len(v), len(k)); return hall(drive(mix((fade(v[:n], 0.03, 0.2) * e[:n], 0, k0), (nrm(br) * e, 0, 0.9), (np.sin(PI2 * f / 2 * k) * e, 0, 0.8)), 1.8), 2.0, 0.22, 60, 2600)
@snd('power')
def horn1(): return _braam(-17, 73.42, 1.7, 0.6)
@snd('power')
def horn2(): return mix((_braam(-24, 36.71 * 1.5, 3.0, 0.7), 0, 1), (lp(B(0.6, 2.4), 190), 0, 0.6))
@snd('power')
def stop(): return hall(mix((rev(lp(B(1.3, 0.6, 0.18), 3000)), 0, 0.6), (sweep(1.5, curve([(0, 520), (0.2, 90), (1, 30)])) * np.exp(-T(1.5) / 0.42), 0.55, 1.1), (lp(SRC['B'][:SR * 2], 260), 0.55, 0.9), (modal(0.1, [(2300, 0.6, 0.008), (3900, 0.4, 0.005)], 0.4, 5000), 1.15, 0.7), (modal(0.1, [(1900, 0.6, 0.008), (3300, 0.4, 0.005)], 0.4, 5000), 1.65, 0.6), (modal(0.1, [(2300, 0.6, 0.008), (3900, 0.4, 0.005)], 0.4, 5000), 2.15, 0.5)), 1.4, 0.25)
@snd('power')
def go(): return mix((rev(hall(lp(P(0.6), 2400), 0.9, 0.9))[-int(0.7 * SR):], 0, 0.9), (B(1.0, 0.9, 0.2), 0.68, 0.8), (thump(95, 38, 0.18), 0.68, 0.9))
@snd('power')
def tick(): return modal(0.12, [(2250, 0.7, 0.01), (3820, 0.5, 0.006), (1180, 0.3, 0.012)], 0.4, 5000)
@snd('power')
def rewind(): # time runs backwards: the stinger turned round and spun up like a tape
    x = rev(nrm(mix((Z(1.0), 0, 1), (Z(0.5)[:int(1.9 * SR)], 0, 0.6)))); n = int(1.5 * SR); u = np.cumsum(np.linspace(0.55, 1.75, n)); y = np.interp(u[u < len(x) - 1], np.arange(len(x)), x); k = np.arange(len(y)) / SR; return fade(mix((y * (0.7 + 0.3 * np.sin(PI2 * np.cumsum(np.linspace(8, 26, len(y))) / SR)), 0, 1), (rev(K(0.9)), 0.1, 0.5), (rev(B(1.2, 1.2, 0.4)), 0.1, 0.5), (air(1.3, [(0, 400), (1, 4200)], 0.5, lambda x: x ** 1.5), 0, 0.5)), 0.02, 0.02)
@snd('power')
def fallen(): return hall(mix((bp(Z(0.72), 70, 5200), 0, 1), (lp(Z(0.36), 1300), 0, 0.8), (thump(58, 29, 0.9, 0.1), 0, 0.8)), 2.6, 0.4, 90, 4200)
@snd('power')
def heart(): return mix((lp(P(0.42), 190), 0, 1.2), (thump(66, 40, 0.07), 0, 1), (lp(P(0.5), 210), 0.24, 0.8), (thump(74, 46, 0.05), 0.24, 0.7))
@snd('power')
def slowin(): return mix((air(1.1, [(0, 3200), (0.3, 700), (1, 130)], 0.8, lambda x: np.minimum(1, x / 0.05) * np.exp(-x * 2.6)), 0, 0.8), (sweep(1.1, curve([(0, 130), (1, 34)])) * np.exp(-T(1.1) / 0.5) * np.minimum(1, T(1.1) / 0.02), 0, 1.0))
@snd('power')
def slowout(): return fade(mix((air(0.55, [(0, 160), (1, 2600)], 0.8, lambda x: x ** 2), 0, 0.8), (sweep(0.55, curve([(0, 36), (1, 120)])) * (T(0.55) / 0.55) ** 1.5, 0, 0.9)), 0.02, 0.04)
@snd('power')
def ult(): v = mix((voice(-12, 2.0, 4, 1)[:int(1.9 * SR)], 0, 0.5), (voice(-5, 2.0, 4, 2)[:int(1.9 * SR)], 0, 0.38), (voice(-9, 2.0, 3, 3)[:int(1.9 * SR)], 0, 0.32)); k = np.arange(len(v)) / SR; v *= np.minimum(1, k / 0.03) * np.exp(-k / 0.55); return hall(mix((v, 0.03, 0.8), (thump(70, 26, 0.5, 0.08), 0, 1.3), (lp(B(0.6, 1.8), 300), 0, 0.9), (P(0.45), 0, 0.5)), 2.2, 0.35, 90, 5000)
@snd('power')
def snap(): return hall(mix((dec(nz(0.03), 0.0018), 0, 1), (modal(0.08, [(1720, 0.8, 0.008), (2630, 0.6, 0.006), (3900, 0.3, 0.004)], 0.5), 0, 1)), 2.4, 0.5, 300, 7000)
@snd('power')
def ash(): return mix((air(1.8, [(0, 2200), (1, 5400)], 0.9, lambda x: np.minimum(1, x / 0.1) * np.exp(-x * 2.4)), 0, 0.7), (grains(1.6, [(0, 160), (1, 20)], 1800, 7000, (0.001, 0.005)), 0, 0.5), (rev(lp(B(0.8, 0.5, 0.15), 500)), 0, 0.4))
@snd('power')
def cloak(): return hall(mix((air(0.7, [(0, 6200), (1, 1100)], 0.3, lambda x: np.sin(np.pi * x) ** 1.4), 0, 0.7), (sweep(0.7, curve([(0, 1900), (1, 260)])) * np.sin(np.pi * np.clip(T(0.7) / 0.7, 0, 1)) ** 2, 0, 0.2)), 0.8, 0.3)
@snd('power')
def uncloak(): return rev(hall(mix((air(0.6, [(0, 6200), (1, 1100)], 0.3, lambda x: np.sin(np.pi * x) ** 1.4), 0, 0.7), (sweep(0.6, curve([(0, 1900), (1, 260)])) * np.sin(np.pi * np.clip(T(0.6) / 0.6, 0, 1)) ** 2, 0, 0.2)), 0.5, 0.2))[int(0.25 * SR):]
@snd('power')
def jade(): k = T(0.75); return hall(mix(*[(np.sin(PI2 * f * k + 0.6 * np.sin(PI2 * f * 2.01 * k)) * np.sin(np.pi * np.clip(k / 0.75, 0, 1) ** 0.5) ** 2, 0, g) for f, g in ((146.8, 0.5), (293.7, 0.5), (440, 0.35), (587.3, 0.2))], (air(0.6, [(0, 900), (1, 4200)], 0.5, lambda x: np.sin(np.pi * x) ** 2), 0, 0.35), (thump(160, 60, 0.07), 0.05, 0.5)), 0.9, 0.25)
@snd('power')
def smoke(): return mix((lp(nz(0.9), 520) * np.minimum(1, T(0.9) / 0.01) * np.exp(-T(0.9) / 0.2), 0, 1.2), (air(0.9, [(0, 2600), (1, 900)], 0.9, lambda x: np.exp(-x * 4)), 0, 0.5), (lp(P(0.9), 1200), 0, 0.5))
@snd('power')
def storm(): k = T(2.2); return mix((air(2.2, [(0, 260), (0.4, 620), (1, 240)], 0.8, lambda x: np.sin(np.pi * np.clip(x * 1.02, 0, 1)) ** 0.8 * (0.7 + 0.3 * np.sin(x * 44))), 0, 1), (air(2.2, [(0, 900), (0.5, 2400), (1, 800)], 0.35, lambda x: np.sin(np.pi * x) ** 1.4 * (0.6 + 0.4 * np.sin(x * 61))), 0, 0.5), (lp(nz(2.2), 120) * np.sin(np.pi * np.clip(k / 2.2, 0, 1)), 0, 1.3))
@snd('power')
def hands(): return hall(mix((grains(0.8, [(0, 60), (1, 90)], 180, 900, (0.006, 0.02)), 0, 0.9), (rev(K(0.6)), 0, 0.7), (lp(nz(0.9), 260) * np.sin(np.pi * np.clip(T(0.9) / 0.9, 0, 1)), 0, 1.0)), 0.8, 0.2)
@snd('power')
def cloth(): return air(0.5, [(0, 600), (0.5, 1700), (1, 500)], 0.9, lambda x: np.sin(np.pi * x) ** 1.5 * (0.7 + 0.3 * np.sin(x * 75)))

# ---------------------------------------------------------------- buttons
@snd('hits')
def tap(): return mix((modal(0.07, [(920, 0.7, 0.012), (1580, 0.45, 0.008)], 0.15, 4000), 0, 0.8), (hp(K1(1.5), 1500)[:int(0.05 * SR)], 0, 0.25))
@snd('hits')
def no(): return mix((lp(P(0.9), 500), 0, 1), (lp(P(0.8), 420), 0.1, 0.9))
@snd('hits')
def start(): return hall(mix((_taiko(0.8), 0, 1), (shing(), 0.02, 0.42), (lp(B(0.7, 1.2, 0.25), 260), 0, 0.8)), 1.6, 0.25)

# ---------------------------------------------------------------- instruments
def _taiko(r, tau=0.24): return drive(mix((thump(118 * r, 62 * r, tau, 0.022), 0, 0.6), (modal(0.4, [(62 * r * q, g, tau * t) for q, g, t in ((1.59, 0.6, 0.5), (2.14, 0.55, 0.42), (2.65, 0.45, 0.34), (3.16, 0.36, 0.26), (4.06, 0.28, 0.17), (5.1, 0.2, 0.11))], 0.35, 1900), 0, 1.0), (lp(P(0.62 * r), 2600), 0, 0.95), (bp(nz(0.05), 900, 4200) * np.exp(-T(0.05) / 0.009), 0, 0.3)), 1.3)
@snd('score', note=38)
def taiko1(): return hall(_taiko(1.0), 1.3, 0.2, 70, 3200)
@snd('score', note=38)
def taiko2(): return hall(_taiko(1.55, 0.2), 1.1, 0.18, 90, 3600)
@snd('score', note=38)
def rim(): return hall(mix((hp(K1(1.25), 500), 0, 0.8), (modal(0.1, [(820, 0.6, 0.014), (1430, 0.4, 0.01)], 0.3), 0, 0.7)), 0.9, 0.2)
@snd('score', note=38)
def snare(): return hall(mix((bp(nz(0.35), 1400, 9000) * np.exp(-T(0.35) / 0.06), 0, 0.9), (modal(0.25, [(186, 0.8, 0.05), (331, 0.5, 0.035)], 0.3), 0, 0.9), (P(1.3), 0, 0.3)), 1.0, 0.2)
@snd('score', note=38)
def hat(): return bp(nz(0.09), 6000, 15000) * np.exp(-T(0.09) / 0.022)
@snd('score', note=38)
def kick(): return drive(mix((thump(165, 48, 0.13, 0.028), 0, 0.9), (dec(bp(nz(0.03), 1500, 6000), 0.003), 0, 0.6), (lp(P(0.8), 1400), 0, 0.6)), 1.6)
@snd('score', note=38)
def crash():
    k = T(3.0); y = sum(bp(nz(3.0), a, b, 1) * np.exp(-k / t) * g for a, b, t, g in ((300, 900, 0.5, 0.35), (900, 2500, 0.8, 0.5), (2500, 6000, 1.0, 0.7), (6000, 14000, 0.75, 0.6))); return mix((y, 0, 0.6), (modal(3.0, [(np.exp(R.uniform(np.log(420), np.log(9000))), R.uniform(0.1, 0.5), R.uniform(0.3, 1.1)) for _ in range(46)], 0.3), 0, 0.1), (lp(B(0.7, 1.4, 0.3), 220), 0, 0.8))
@snd('score', note=38)
def swell(): k = np.linspace(0, 1, int(2.2 * SR)); return fade(mix((air(2.2, [(0, 900), (1, 5200)], 0.9, lambda x: x ** 2.6), 0, 1), (rev(B(0.9, 2.0, 0.5)), 0.2, 0.5)), 0.05, 0.02)
@snd('score', note=26)
def boomlow(): return mix((thump(66, 36.7, 1.1, 0.06, 3.0), 0, 1.3), (lp(B(0.5, 2.4), 130), 0, 1), (lp(P(0.4), 300), 0, 0.5))
def _seat(f, s): return max(1, round(f * s)) / s  # a pitch that fits the loop exactly
def _strings(f, s=4.0, n=8, bright=3300, seed=0):
    r = np.random.default_rng(seed + int(f)); k = T(s); y = np.zeros(len(k))
    for i in range(n):
        ff = _seat(f * 2 ** (r.uniform(-9, 9) / 1200), s); vr = round(r.uniform(4.6, 6.2) * s) / s; dv = r.uniform(0.002, 0.0045) * min(1, f / 110); ph = PI2 * ff * k + dv * ff / vr * np.sin(PI2 * vr * k + r.uniform(0, 6)) + r.uniform(0, 6); y += saw(ph) * r.uniform(0.7, 1) * (1 + 0.15 * np.sin(PI2 * round(r.uniform(0.3, 1.2) * s) / s * k + r.uniform(0, 6)))
    z = r.standard_normal(len(k)); y = y / y.std() + 0.1 * z; return nrm(ring(y, lambda fr: body(fr, [(270, 0.9, 0.35), (480, 0.9, 0.3), (760, 0.6, 0.25), (1150, 0.5, 0.3), (2500, 0.5, 0.4)], f * 0.7, bright)))
def _long(f): return _strings(f)
@snd('score', loop=True, note=38)
def strD2(): return _long(73.42)
@snd('score', loop=True, note=45)
def strA2(): return _long(110.0)
@snd('score', loop=True, note=50)
def strD3(): return _long(146.83)
@snd('score', loop=True, note=57)
def strA3(): return _strings(220.0, bright=4200)
@snd('score', loop=True, note=62)
def strD4(): return _strings(293.66, bright=5200)
def _spic(f, seed): y = _strings(f, 1.0, 6, 4200, seed)[:int(0.5 * SR)]; k = T(0.5); e = np.minimum(1, k / 0.006) * (0.75 * np.exp(-k / 0.05) + 0.25 * np.exp(-k / 0.16)); return hall(mix((out(y * e), 0, 1), (dec(bp(nz(0.05), 900, 5200), 0.012), 0, 0.16)), 1.0, 0.14, 150, 4500)
@snd('score', note=38)
def spiD2(): return _spic(73.42, 1)
@snd('score', note=45)
def spiA2(): return _spic(110.0, 2)
@snd('score', note=50)
def spiD3(): return _spic(146.83, 3)
@snd('score', note=57)
def spiA3(): return _spic(220.0, 4)
@snd('score', note=62)
def spiD4(): return _spic(293.66, 5)
def _brass(f, s, env, bright, n=4):
    k = T(s); e = env(k / s); y = np.zeros(len(k))
    for i in range(n):
        ff = f * 2 ** (R.uniform(-7, 7) / 1200); sc = 2 ** (-0.35 / 12 * np.exp(-k / 0.05)); ph = PI2 * np.cumsum(ff * sc * (1 + 0.0022 * np.sin(PI2 * R.uniform(4.6, 5.4) * k + i) * np.minimum(1, k / 0.5))) / SR + R.uniform(0, 6)
        for h in range(1, int(min(34, 9000 / f))): y += np.sin(ph * h) * np.exp(-h * f / (260 + bright * e)) * (1 if h > 1 else 0.7)
    return hall(nrm(y) * e, 1.7, 0.22, 90, 4200)
def _bl(f): return _brass(f, 3.2, curve([(0, 0.001), (0.03, 0.55), (0.1, 0.42), (0.6, 0.8), (0.8, 0.7), (1, 0.001)], False), 1900)
def _bs(f): return _brass(f, 1.0, lambda x: np.minimum(1, x / 0.02) * np.exp(-x * 4.2), 2600)
@snd('score', note=38)
def braD2(): return _bl(73.42)
@snd('score', note=45)
def braA2(): return _bl(110.0)
@snd('score', note=50)
def braD3(): return _bl(146.83)
@snd('score', note=57)
def braA3(): return _bl(220.0)
@snd('score', note=38)
def stbD2(): return _bs(73.42)
@snd('score', note=50)
def stbD3(): return _bs(146.83)
@snd('score', loop=True, note=50)
def choD3(): return ring(voice(-12, 4.0, 6, 4, 0.94), lambda f: body(f, [(420, 0.5, 0.6), (900, 0.5, 0.6)], 90, 3800, 1))
@snd('score', loop=True, note=57)
def choA3(): return ring(voice(-5, 4.0, 6, 5, 0.98), lambda f: body(f, [(450, 0.5, 0.6), (1000, 0.5, 0.6)], 130, 4200, 1))
@snd('score', loop=True, note=62)
def choD4(): return ring(voice(0, 4.0, 6, 6), lambda f: body(f, [(500, 0.5, 0.6), (1100, 0.5, 0.6)], 170, 4600, 1))
@snd('score', loop=True, note=69)
def choA4(): return ring(voice(7, 4.0, 6, 7, 1.04), lambda f: body(f, [(600, 0.5, 0.6), (1200, 0.5, 0.6)], 260, 5000, 1))
@snd('score', loop=True, note=38)
def drone(): s = 6.0; a = smear(rate(SRC['Z'], 0.5), s, 0.5, 0.05, 0.6, 3); b = _strings(36.71, s, 6, 900, 9); n = min(len(a), len(b)); return nrm(ring(a[:n], lambda f: 1 / (1 + (f / 520) ** 2) / (1 + (45 / f) ** 2)) * 0.8 + b[:n] * 0.8)
@snd('score', note=50)
def bellD3(): f = 146.83; k = [(0.5, 0.7, 1.9), (1, 1, 1.5), (1.183, 0.5, 1.1), (1.506, 0.45, 0.9), (2, 0.8, 0.9), (2.514, 0.3, 0.5), (3.011, 0.35, 0.4), (4.166, 0.22, 0.25), (5.433, 0.14, 0.16)]; return hall(modal(3.4, [(f * q * (1 + d), g * 0.5, t) for q, g, t in k for d in (-0.0008, 0.001)], 0.3, 2400), 2.4, 0.3, 100, 5000)
def _piano(f, s, tau): # a soft, old piano
    k = T(s); y = np.zeros(len(k))
    for h in range(1, int(min(22, 6500 / f))): ff = f * h * np.sqrt(1 + 0.0004 * h * h); g = np.abs(np.sin(np.pi * h * 0.13)) / h ** 1.15 * np.exp(-h * f / 1900); y += g * (np.sin(PI2 * ff * k) * 0.7 * np.exp(-k * (1 + h * 0.28) / tau) + np.sin(PI2 * ff * 1.0007 * k + 1) * 0.35 * np.exp(-k * (1 + h * 0.12) / (tau * 2.4)))
    return hall(mix((out(nrm(y) * np.minimum(1, k / 0.004), 0.45), 0, 1), (lp(P(1.0), 480), 0, 0.12)), 2.2, 0.25, 120, 4200)
@snd('score', note=38)
def piaD2(): return _piano(73.42, 3.2, 1.3)
@snd('score', note=50)
def piaD3(): return _piano(146.83, 3.0, 1.1)
@snd('score', note=62)
def piaD4(): return _piano(293.66, 2.6, 0.85)
@snd('score', note=74)
def piaD5(): return _piano(587.33, 2.0, 0.6)
@snd('score', note=62)
def pluck(): return hall(mix((lp(_string(293.66, 1.7, 0.994, 0.12), 5200), 0, 1), (modal(0.06, [(1100, 0.4, 0.01)], 0.3), 0, 0.3)), 1.3, 0.2, 200, 6000)
@snd('score', note=50)
def pluck3(): return hall(mix((lp(_string(146.83, 2.0, 0.995, 0.12), 3800), 0, 1), (modal(0.06, [(700, 0.4, 0.012)], 0.3), 0, 0.3)), 1.3, 0.2, 150, 5000)
@snd('score', note=38)
def synD2(): # the pulse of the city
    k = T(0.55); f = 73.42; fc = 220 + 2300 * np.exp(-k / 0.07); y = np.zeros(len(k))
    for d in (-0.004, 0.004):
        for h in range(1, 60): w = h * f / fc; y += np.sin(PI2 * f * (1 + d) * h * k + h * d * 40) / h * (1 / np.sqrt(1 + w ** 8) + 1.1 * np.exp(-((np.log2(w)) / 0.18) ** 2))
    return drive(nrm(y) * np.minimum(1, k / 0.003) * np.exp(-k / 0.16) + 0.5 * np.sin(PI2 * f / 2 * k) * np.exp(-k / 0.2), 1.5)
def _organ(f, s=3.0):
    k = T(s); y = np.zeros(len(k)); r = np.random.default_rng(int(f))
    for q, g in ((0.5, 0.5), (1, 1), (2, 0.7), (3, 0.34), (4, 0.42), (6, 0.16), (8, 0.18)):
        for d in (0, 1): ff = _seat(f * q * (1 + 0.0012 * d * (1 if q != 1 else -1)), s); ph = r.uniform(0, 6); y += g * 0.6 * sum(np.sin(PI2 * ff * h * k + ph * h) / h ** 1.7 for h in range(1, 7) if ff * h < 9000)
    n = ring(r.standard_normal(len(k)), lambda fr: np.exp(-0.5 * (np.log2(fr / (f * 6)) / 0.7) ** 2)); return nrm(nrm(y) + 0.02 * n / n.std())
@snd('score', loop=True, note=38)
def orgD2(): return _organ(73.42)
@snd('score', loop=True, note=50)
def orgD3(): return _organ(146.83)
@snd('score', loop=True, note=62)
def orgD4(): return _organ(293.66)

# ---------------------------------------------------------------- loudness, files and the list
def loud(x):  # how loud it is to an ear, in the loudest 90 ms
    y = hp(x, 120, 1); y = y + 0.6 * hp(y, 1800, 1); n = int(0.09 * SR); y = np.pad(y ** 2, (0, n)); c = np.cumsum(y); return np.sqrt((c[n:] - c[:-n]).max() / n) + 1e-9
def level(x, target=0.2):
    x = x - x.mean(); x = x * (target / loud(x)); a = np.abs(x); t = 0.72; return np.where(a < t, x, np.sign(x) * (t + (0.97 - t) * np.tanh((a - t) / (0.97 - t))))
def one(name):
    global R; bank, fn, v, loop, note = REG[name]; R = np.random.default_rng(zlib.crc32(name.encode())); x = np.nan_to_num(fn())
    if loop: n = int(0.12 * SR); x = np.concatenate([x[-n:], x, x[:n]]); x = level(x * 1.0, 0.16); return name, x.astype(np.float32), [0.12, round((len(x) - n) / SR - 0, 5)]
    e = np.abs(x); m = e.max(); i = len(x) - np.argmax(e[::-1] > m * 0.0035); x = fade(x[:min(len(x), i + 200)], 0.0006, 0.03); return name, level(x).astype(np.float32), None
def init(f): prepare(f)
def wav(f, x): import wave; w = wave.open(f, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes()); w.close()
if __name__ == '__main__':
    a = sys.argv[1:]; loose = None
    if '--wav' in a: i = a.index('--wav'); loose = a[i + 1]; del a[i:i + 2]
    folder, only = a[0], a[1:]; names = [n for n in REG if not only or n in only]; order = sorted(names, key=lambda n: -len(n) - 50 * (REG[n][0] in ('score', 'power')))
    with Pool(4, init, (folder,)) as p: done = {n: (x, l) for n, x, l in p.imap_unordered(one, order)}
    if loose:
        os.makedirs(loose, exist_ok=True)
        for n in names: wav(os.path.join(loose, n + '.wav'), done[n][0])
    if only: sys.exit(0)
    out = os.path.join(HERE, 'assets', 'sound'); os.makedirs(out, exist_ok=True); lines = []
    for bank in dict.fromkeys(REG[n][0] for n in REG):
        mark = np.zeros(int(0.2 * SR)); k = np.arange(44); mark[2205:2249] = 0.9 * np.sin(PI2 * 4000 * k / SR) * np.hanning(44); parts = [mark]; at = len(mark); l = []
        for n in REG:
            if REG[n][0] != bank: continue
            x, lo = done[n]; s = at / SR; e = [round(s, 4), round(len(x) / SR, 4)] + ([round(s + lo[0], 5), round(s + lo[1], 5)] if lo else []); note = REG[n][4]; l.append(f"{n}: [{', '.join(map(str, e))}]" + ('' if note is None else f", {n}_: {note}")); gap = np.zeros(int(0.09 * SR)); parts += [x, gap]; at += len(x) + len(gap)
        y = np.concatenate(parts); f = os.path.join(out, bank); wav('/tmp/_bank.wav' if not loose else os.path.join(loose, '_' + bank + '.wav'), y); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/_bank.wav' if not loose else os.path.join(loose, '_' + bank + '.wav'), '-c:a', 'libmp3lame', '-b:a', '112k', f + '.mp3'], check=True); print(bank, round(at / SR, 1), 's', os.path.getsize(f + '.mp3') // 1024, 'KB')
        lines.append(f"  {bank}: {{ " + ', '.join(l) + ' },')
    open(os.path.join(HERE, 'js', 'data', 'sounds.js'), 'w').write("// Where each sound lies in the files of assets/sound: [start, length] in seconds, for endless ones also [loop from, loop to]. name_: the note it was made on.\n// Written by tools/make-sounds.py\n'use strict';\nglobalThis.DW.SOUNDS = {\n" + '\n'.join(lines) + '\n};\n')
