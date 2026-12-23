"""PNG renders -> web-sized WebP. usage: publish.py RAW"""
import sys, os, glob
import numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
raw = sys.argv[1]; dst = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/shots')
def grade(im):
    """a touch less exposure and more depth, so the photographs sit with the live shoe"""
    a = np.asarray(im).astype('f'); c = a[..., :3] / 255
    c = c ** 1.16 * .985; l = (c @ np.array([.3, .59, .11], 'f'))[..., None]; c = np.clip(l + (c - l) * 1.12, 0, 1)
    a[..., :3] = c * 255
    return Image.fromarray(a.astype('uint8'), im.mode)
def retouch(n, im):
    if n == 'ed-tar': return im.crop((40, 0, 1040, 1250))
    if n == 'ed-pair': return im.crop((100, 60, 1300, 960))
    if n == 'ed-gap':  # a displacement seam shows as a hairline on the lower midsole: close it from its neighbours
        a = np.asarray(im.convert('RGB')).astype('f').copy()
        for y in range(642, 757):
            r = a[y, 1156:1200]; x = int(r.sum(1).argmin())
            lo, hi = max(0, x - 7), min(43, x + 7)
            if y > 744 and hi > 40: continue
            k = np.linspace(0, 1, hi - lo)[:, None]; r[lo:hi] = r[lo] * (1 - k) + r[hi] * k
        return Image.fromarray(a.astype('uint8'))
    return im
def one(f):
    n = os.path.basename(f)[:-4]; o = f'{dst}/{n}.webp'
    if 'spin' in n: return
    im = retouch(n, Image.open(f)); im = im if n.startswith('ed-') else grade(im); im.save(o, quality=86 if im.mode == 'RGB' else 84, method=5, alpha_quality=90)
def strip(slug):
    fs = [f'{raw}/{slug}-spin{i:02d}.png' for i in range(16)]
    if not all(map(os.path.exists, fs)): return print('incomplete', slug)
    W = Image.new('RGBA', (2560, 1920))
    for i, f in enumerate(fs): W.paste(Image.open(f), ((i % 4) * 640, (i // 4) * 480))
    grade(W).save(f'{dst}/{slug}-spin.webp', quality=76, method=4, alpha_quality=80)
fs = sorted(glob.glob(f'{raw}/*.png'))
with ThreadPoolExecutor(4) as e:
    list(e.map(one, fs)); list(e.map(strip, sorted({os.path.basename(f).rsplit('-', 1)[0] for f in fs if 'spin' in f})))
