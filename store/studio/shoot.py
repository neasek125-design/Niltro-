"""Catalogue photography. usage: shoot.py OUT product[,product] threads"""
import sys
from scene import *
out, prods, th = sys.argv[1], sys.argv[2].split(','), int(sys.argv[3])
D = json.load(open(os.path.join(HERE, '../src/data/colorways.json')))['colorways']
os.makedirs(out, exist_ok=True)
for p in prods:
    shoe = D[p]['shoe']
    reset(); studio(strength=.45)
    r, o = make(shoe, 1.15); paint(shoe, o, fill_palette(D[p]['pal']))
    hi = shoe == 'apogee'
    c = (1.40, 0, .86 if hi else .66)
    d, lens = (14.5, 118) if hi else (12.5, 118)
    at = lambda az, el: (c[0] + d * math.sin(az) * math.cos(el), d * math.cos(az) * math.cos(el), c[2] + d * math.sin(el))
    rad = math.radians
    for name, az, el in (('quarter', 34, 17), ('side', 0, 3)):
        camera(at(rad(az), rad(el)), c, lens); shot(f'{out}/{p}-{name}.png', 1200, 900, 56, True, th)
    for i in range(16):
        f = f'{out}/{p}-spin{i:02d}.png'
        camera(at(rad(34 + i * 22.5), rad(12)), c, lens * .97); shot(f, 640, 480, 20, True, th)
    print('DONE', p, flush=True)
