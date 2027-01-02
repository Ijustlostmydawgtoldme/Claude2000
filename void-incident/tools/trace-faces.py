# Traces the two faces out of the owner's pictures into smooth vector outlines (js/data/faces.js).
# Usage: python trace-faces.py <trollge.png> <trollface.png>     needs pillow, numpy, scikit-image
import sys, json, os
import numpy as np
from PIL import Image, ImageFilter
from skimage import measure
ge, face = sys.argv[1:3]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'js', 'data', 'faces.js')

def grey(path):
    a = Image.open(path).convert('RGBA'); bg = Image.new('RGBA', a.size, (255, 255, 255, 255)); bg.alpha_composite(a); return bg.convert('L')

def soften(p, sig):
    """periodic gaussian smoothing along a closed contour (rounds off the pixel stairs)"""
    n = len(p); r = int(sig * 3) + 1
    if n < 2 * r + 2: return p
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sig) ** 2); k /= k.sum(); q = np.concatenate([p[-r:], p, p[:r]])
    return np.stack([np.convolve(q[:, i], k, 'valid') for i in range(2)], 1)

def trace(img, k, tol, cx, cy, width, min_len=0, level=0.5, blur=0.42, smooth=0):
    """img: greyscale; k: enlargement; result: closed outlines around (cx,cy), scaled so the face is 200 wide"""
    w, h = img.size; big = img.resize((w * k, h * k), Image.LANCZOS).filter(ImageFilter.GaussianBlur(k * blur))
    a = np.pad(np.asarray(big, float) / 255, 2, constant_values=1); s = 200 / width; out = []
    for c in measure.find_contours(a, level):
        if smooth and np.allclose(c[0], c[-1]): c = soften(c[:-1], smooth * k); c = np.concatenate([c, c[:1]])
        c = measure.approximate_polygon(c, tol * k)
        if len(c) < 4: continue
        p = np.stack([((c[:, 1] - 2) / k - cx) * s, ((c[:, 0] - 2) / k - cy) * s], 1)[:-1]
        x, y = p[:, 0], p[:, 1]; area = 0.5 * np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y)
        if abs(area) < min_len: continue
        out.append((abs(area), [round(float(v), 1) for v in p.reshape(-1)]))
    out.sort(key=lambda t: -t[0]); return [o[1] for o in out]

# Trollface: everything below the chin line is body, paint it away
f = grey(face); px = f.load()
for y in range(300, f.size[1]):
    for x in range(f.size[0]):
        # chin outline, lower edge (read off the enlarged picture)
        edge = 331 if x < 455 else 331 - (x - 455) * 0.28 if x < 500 else 318.5 - (x - 500) * 0.33
        if y > edge: px[x, y] = 255
tf = trace(f.crop((315, 15, 725, 345)), 4, 0.42, 517 - 315, 180 - 15, 375, 0.6)

# ---- Trollge, in the picture's own pixels. Centre and width of the face: ----
CX, CY, WID = 36 + 61.5, 30 + 61, 110.5; S = 200 / WID
g = grey(ge); gx = g.load()
# rough chin line, read off the picture: everything below it is body, paint it away
chin = [(56, 104), (61, 112), (72, 122.6), (81, 128.5), (86, 130), (91, 134.2), (97, 138), (106, 142.6), (122, 144.5), (131, 142.2), (136, 133), (140, 120)]
for x in range(g.width):
    lim = np.interp(x + 0.5, [q[0] for q in chin], [q[1] for q in chin]) + 1.4
    for y in range(100, g.height):
        if y + 0.5 > lim: gx[x, y] = 255
# 1. outline of the head: the outermost dark pixel in every direction
ang = np.linspace(0, 2 * np.pi, 240, endpoint=False); rad = []
big = np.asarray(g.resize((g.width * 6, g.height * 6), Image.LANCZOS), float) / 255
for t in ang:
    best = np.nan
    for r in np.arange(75, 30, -0.1):
        x, y = CX + np.cos(t) * r, CY + np.sin(t) * r; X, Y = int(x * 6 + 2.5), int(y * 6 + 2.5)
        if 0 <= X < big.shape[1] and 0 <= Y < big.shape[0] and big[Y, X] < 0.72: best = r; break
    rad.append(best)
rad = np.array(rad); ok = ~np.isnan(rad); rad = np.interp(ang, ang[ok], rad[ok], period=2 * np.pi)
med = np.array([np.median(np.take(rad, range(i - 3, i + 4), mode='wrap')) for i in range(len(rad))]); rad = np.where(np.abs(rad - med) > 1.2, med, rad)
k = np.array([1, 2, 3, 2, 1]) / 9; rad = np.convolve(np.concatenate([rad[-2:], rad, rad[:2]]), k, 'valid')
head = [round(float(v), 1) for t, r in zip(ang, rad) for v in (np.cos(t) * r * S, np.sin(t) * r * S)]
# 2. the big black shapes: shadow side, nose, eye, mouth
c = g.crop((36, 30, 162, 152))
ink = trace(c, 8, 0.05, 61.5, 61, 110.5, 3, smooth=0.3)
# 3. the small dashes on the light side: everything a little dark that is not in 2 and not the outline
m = np.asarray(c, float) / 255; dark = (1 - m); H, W = m.shape; yy, xx = np.mgrid[0:H, 0:W]
blob = np.asarray(Image.fromarray(((m < 0.5) * 255).astype('uint8')).filter(ImageFilter.MaxFilter(3)), float) > 0
lab = measure.label(m < 0.5); keep = np.zeros_like(blob)
for q in measure.regionprops(lab):
    if q.area > 40: keep[lab == q.label] = True
keep = np.asarray(Image.fromarray((keep * 255).astype('uint8')).filter(ImageFilter.MaxFilter(5))) > 0
th = np.arctan2(yy + 0.5 - 61, xx + 0.5 - 61.5) % (2 * np.pi); rr = np.hypot(yy + 0.5 - 61, xx + 0.5 - 61.5); edge = np.interp(th, ang, rad, period=2 * np.pi)
lab = measure.label(m < 0.88, connectivity=2); dash = []
for q in measure.regionprops(lab, intensity_image=dark):
    ys, xs = q.coords[:, 0], q.coords[:, 1]; w = dark[ys, xs]
    if keep[ys, xs].mean() > 0.3 or (edge[ys, xs] - rr[ys, xs]).min() < 2.4 or w.sum() < 0.35: continue
    x0, x1, y = float(xs.min()), float(xs.max() + 1), float((ys * w).sum() / w.sum() + 0.5); slope = 0.0 if len(xs) < 3 or np.ptp(xs) == 0 else float(np.polyfit(xs, ys, 1, w=w)[0]); slope = max(-0.5, min(0.5, slope)); mid = (x0 + x1) / 2; half = max(0.35, (x1 - x0) / 2 - 0.45)
    dash.append([round((mid - half - 61.5) * S, 1), round((y - half * slope - 61) * S, 1), round((mid + half - 61.5) * S, 1), round((y + half * slope - 61) * S, 1), round(float(min(2.6, max(0.7, w.sum() / (2 * half + 0.9) * S))), 1)])
open(OUT, 'w').write('// Generated by tools/trace-faces.py from the owner\'s two pictures. Closed outlines, faces are 200 units wide, centre at 0,0.\n// trollge: head outline, black shapes, and the small dashes (x0, y0, x1, y1, thickness)\n(window.VI = window.VI || {}).faces = ' + json.dumps({'troll': tf, 'trollge': {'head': head, 'ink': ink, 'dash': dash}}, separators=(',', ':')) + ';\n')
print('troll', len(tf), sum(len(c) // 2 for c in tf), '| trollge head', len(head) // 2, 'ink', [len(c) // 2 for c in ink], 'dashes', len(dash), '|', os.path.getsize(OUT), 'bytes')
