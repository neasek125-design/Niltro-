"""The tread as graphics: ring paths for the loader / logo, a soft contact-shadow, a mask."""
import json, os
import numpy as np
from shoe import Shoe, grid, split, contour_chains
from PIL import Image, ImageDraw, ImageFilter
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
s = Shoe('interval')
uv, F = grid(np.linspace(0, 1, 420), np.linspace(0, 1, 90))
b, o = s.Bxy(uv[:, 0]), s.outB(uv[:, 0])
e = b + o * .02
sp = np.c_[np.clip(b[:, 0], .33, 2.42), np.interp(np.clip(b[:, 0], .33, 2.42), [.3, 1.2, 2, 2.45], [.02, .035, .02, -.02])]
w = uv[:, 1:]
xy = e * (1 - w) + sp * w
per = .118
D = s.print_field(xy[:, 0], xy[:, 1]) / per
rings = []
for k in range(-2, 16):
    a, G, f = split(xy, F, D.copy(), k + 1e-4)
    for ch in contour_chains(G, f, k + 1e-4):
        P = a[ch]
        d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        if d[-1] < .12: continue
        q = np.linspace(0, d[-1], max(6, int(d[-1] / .045)))
        P = np.c_[np.interp(q, d, P[:, 0]), np.interp(q, d, P[:, 1])]
        # heel at the bottom, toe up; 1 unit = 100
        X, Y = 60 + P[:, 1] * 100, 300 - P[:, 0] * 100
        rings.append((k, 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in zip(X, Y))))
out = s.Bxy(np.linspace(0, 1, 90)) + s.outB(np.linspace(0, 1, 90)) * .05
O = 'M' + 'L'.join(f'{60 + y * 100:.1f} {300 - x * 100:.1f}' for x, y in out) + 'Z'
json.dump(dict(rings=[r[1] for r in sorted(rings)], order=[int(r[0]) for r in sorted(rings)], outline=O), open(f'{R}/src/data/print.json', 'w'))
svg = lambda c: f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 310"><g fill="none" stroke="{c}" stroke-width="7.4" stroke-linecap="butt" stroke-linejoin="round">' + ''.join(f'<path d="{r[1]}"/>' for r in rings) + '</g></svg>'
open(f'{R}/public/print.svg', 'w').write(svg('#000'))
open(f'{R}/src/app/icon.svg', 'w').write(svg('#0f0e11').replace('viewBox="0 0 120 310"', 'viewBox="-95 0 310 310"'))
# contact shadow: 512x256, x along the shoe; R = tight, G = wide
def blur(r, grow=0):
    im = Image.new('L', (512, 256), 0)
    p = [((x - 1.4) * 128 + 256, y * 128 + 128) for x, y in out]
    ImageDraw.Draw(im).polygon(p, fill=255)
    return im.filter(ImageFilter.GaussianBlur(r))
Image.merge('RGB', (blur(7), blur(30), blur(16))).save(f'{R}/public/tex/shadow.png')
print(len(rings), os.path.getsize(f'{R}/src/data/print.json'))
