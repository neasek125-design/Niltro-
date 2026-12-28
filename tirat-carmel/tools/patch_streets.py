"""Corrections to data/city.json for streets checked one building at a time. Run after build_city.py and before build_shops.py; safe to repeat.
usage: python3 tools/patch_streets.py <game dir>
Each row: x, z (a point inside the mapped footprint), style, floors, 1 = plain light roof (no red tiles)."""
import sys, json, gzip, base64, struct
import numpy as np
from shapely.geometry import Polygon, Point
F = f'{sys.argv[1]}/data/city.json'; STY = ['house', 'shikun', 'tower', 'apart', 'industrial', 'office', 'public', 'mall', 'shed']
# Giora Yoseftal / Jerusalem. Winter shadow behind each footprint (Sentinel-2, 25 Dec): none along the strip between Yoseftal and HaSayfan
# and at the southern end, so those are ground-level houses; long shadows behind the slabs on the Jerusalem side (listings there: floor 3 of 4, floor 4).
LOW = [(-9, 827), (-12, 795), (8, 795), (9, 817), (14, 839), (3, 727), (5, 749), (7, 772), (-19, 758), (-22, 723), (-30, 681), (-33, 653), (-7, 658), (-14, 632), (-16, 608), (-37, 616),
       (93, 1002), (77, 1054), (69, 1037), (104, 941), (88, 941), (85, 918), (104, 918), (102, 898), (83, 903), (63, 895), (55, 945), (58, 992), (55, 1008), (47, 1053), (119, 919), (134, 914)]
FIX = [(x, z, 'house', 1, 1) for x, z in LOW] + [(80, 572, 'public', 1, 1), (72, 520, 'industrial', 1, 1)] + [(x, z, 'shikun', 4, 0) for x, z in [(-5, 546), (45, 596), (77, 545), (58, 668), (60, 720), (75, 769), (151, 646), (150, 583)]]
doc = json.load(open(F)); raw = gzip.decompress(base64.b64decode(doc['b64'])); n = struct.unpack('<I', raw[:4])[0]; C = json.loads(raw[4:4 + n]); body = raw[4 + n:]
o, c, t = C['arrays']['bpts']; P = np.frombuffer(body, t, c, o).reshape(-1, 2) / 10; k = 0; bl = []
for b in C['buildings']: r = b[2] if isinstance(b[2], list) else [b[2]]; bl.append(Polygon(P[k:k + r[0]])); k += sum(r)
low = set()
for x, z, s, f, plain in FIX:
    hit = [i for i, p in enumerate(bl) if abs(p.centroid.x - x) < 60 and p.contains(Point(x, z))]; assert len(hit) == 1, (x, z, hit); b = C['buildings'][hit[0]]; print(hit[0], STY[b[0]], b[1], '->', s, f); b[0], b[1] = STY.index(s), f
    if plain: low.add(hit[0])
C['plain'] = sorted(low); h = json.dumps(C, ensure_ascii=False, separators=(',', ':')).encode(); h += b' ' * (-(4 + len(h)) % 8)
doc['b64'] = base64.b64encode(gzip.compress(struct.pack('<I', len(h)) + h + body, 9, mtime=0)).decode(); json.dump(doc, open(F, 'w'), separators=(',', ':'))
