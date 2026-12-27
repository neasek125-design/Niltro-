"""Builds data/city.json + ground textures from open data.
Inputs (dir given as argv[1]): Overture Maps 2026-12-16 parquet extracts, Sentinel-2 L2A bands
(2026-12-25 and 2026-08-24) and Copernicus GLO-30 heights packed in ras.npz.
World axes: x = east, z = south, metres, origin = city centre."""
import sys, json, gzip, base64, math, struct, collections, hashlib
import numpy as np, shapely, shapely.ops as so, pyarrow.parquet as pq, mapbox_earcut as ear
from shapely import affinity
from shapely.geometry import Polygon, LineString, Point, box, MultiPolygon
from shapely.strtree import STRtree
from scipy import ndimage as nd
from pyproj import Transformer
from PIL import Image
SRC, OUT = sys.argv[1], sys.argv[2]
LON0, LAT0 = 34.9695, 32.7605
KX, KZ = 111320 * math.cos(math.radians(LAT0)), 110900
X0, Z0, CELL, NX, NZ, CH = -2925, -2775, 15, 400, 350, 25
rng = np.random.default_rng(7)
def L(t): return pq.read_table(f'{SRC}/{t}.parquet').to_pylist()
def G(b):
    g = shapely.from_wkb(b)
    return shapely.transform(g, lambda c: np.c_[(c[:, 0] - LON0) * KX, -(c[:, 1] - LAT0) * KZ])
def nm(r): return (r.get('names') or {}).get('primary') if r.get('names') else None
def polys(g):
    if g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    return [p for q in getattr(g, 'geoms', []) for p in polys(q)]
WORLD = box(X0, Z0, X0 + NX * CELL, Z0 + NZ * CELL)

# ---------------------------------------------------------------- terrain
ras = np.load(f'{SRC}/ras.npz')
dem = np.concatenate([ras['dem034'], ras['dem035']], 1)
gx, gz = np.meshgrid(X0 + np.arange(NX + 1) * CELL, Z0 + np.arange(NZ + 1) * CELL)
def demS(a, x, z):
    c = (x / KX + LON0 - 34.938) * 3600 - .5; r = (32.786 - (LAT0 - z / KZ)) * 3600 - .5
    return nd.map_coordinates(a, [r, c], order=3, mode='nearest')
city_poly = so.unary_union([G(r['geometry']).buffer(25) for r in L('land_use') if r['subtype'] in ('residential', 'education', 'military', 'developed', 'construction')])
opened = nd.gaussian_filter(nd.grey_opening(nd.median_filter(dem, 3), 4), 1.3)
hills = nd.gaussian_filter(dem, .55)
shapely.prepare(city_poly)
m = shapely.contains_xy(city_poly, gx, gz).astype(float); m = nd.gaussian_filter(m, 3)
H = demS(opened, gx, gz) * m + demS(hills, gx, gz) * (1 - m)
sea = so.unary_union([G(r['geometry']) for r in L('water') if r['subtype'] in ('ocean',)]).intersection(WORLD.buffer(50))
shapely.prepare(sea)
insea = shapely.contains_xy(sea, gx, gz)
din = nd.distance_transform_edt(insea) * CELL; dout = nd.distance_transform_edt(~insea) * CELL
H = np.where(insea, np.maximum(-9, -.035 * din - .2), np.minimum(H, .25 + dout * .045 + np.maximum(0, dout - 90) * .2))
H = np.where(insea, H, np.maximum(H, .3)).astype('float32')
print('height', H.min(), H.max(), 'sea', insea.mean())

# ---------------------------------------------------------------- roads
W = dict(motorway=10, trunk=9.6, primary=8.4, secondary=8.2, tertiary=7.6, residential=6.6, unclassified=6.6, living_street=5.6, service=4.4, unknown=4.0, pedestrian=4.5, footway=1.9, path=1.3, track=2.8, steps=2, cycleway=2)
SIDE = dict(primary=2.6, secondary=2.6, tertiary=2.6, residential=2.1, unclassified=1.9, living_street=1.8)
CLS = list(W)
asph, walk, dirt, pave_lines, center, lane, edgey, edges, rail, streets = [], [], [], [], [], [], [], [], [], []
segs = L('segment')
for s in segs:
    g = G(s['geometry'])
    if g.geom_type != 'LineString': continue
    flags = {v for f in (s['road_flags'] or []) for v in f['values']}
    if s['subtype'] == 'rail': rail.append(g); continue
    c = s['class']
    if s['subtype'] != 'road' or 'is_tunnel' in flags or c not in W: continue
    oneway = any((a.get('access_type') == 'denied' and (a.get('when') or {}).get('heading') == 'backward') for a in (s['access_restrictions'] or []))
    w = W[c]
    if oneway and c in ('tertiary', 'secondary', 'primary'): w = 6.2
    if oneway and c == 'residential': w = 5.4
    poly = g.buffer(w / 2, cap_style='round', quad_segs=5)
    if c in ('path', 'track'): dirt.append(poly)
    elif c in ('footway', 'pedestrian', 'steps', 'cycleway'): walk.append(poly); pave_lines.append(g)
    else:
        asph.append(poly)
        if c in SIDE: walk.append(g.buffer(w / 2 + SIDE[c], quad_segs=5))
        if c in ('tertiary', 'secondary', 'primary') and not oneway: center.append(g)
        if c in ('trunk', 'motorway') : lane.append(g); edgey.append((g, w))
        elif oneway and c in ('secondary', 'primary') and g.length > 40: lane.append(g)
        if nm(s): streets.append((nm(s), g, c))
        # graph edges between connectors
        ats = sorted([(k['at'], k['connector_id']) for k in s['connectors']])
        for (a, ia), (b, ib) in zip(ats, ats[1:]):
            q = so.substring(g, a, b, normalized=True)
            if q.length > 1 and c not in ('service', 'unknown'): edges.append((ia, ib, q.simplify(.25), c, oneway, w))
for r in L('infrastructure'):
    if r['class'] == 'parking':
        g = G(r['geometry'])
        if g.geom_type in ('Polygon', 'MultiPolygon'): asph.append(g)
A = so.unary_union(asph).buffer(.8).buffer(-.8).simplify(.06).intersection(WORLD)
B0 = [(r, G(r['geometry'])) for r in L('building') if not r['is_underground']]

# ---------------------------------------------------------------- buildings
tr = Transformer.from_crs(4326, 32636, always_xy=True)
TX, TY = ras['tr'][2], ras['tr'][5]
dec, summ = ras['dec'], ras['summer']
def px(x, z):
    e, n = tr.transform(np.asarray(x) / KX + LON0, LAT0 - np.asarray(z) / KZ)
    return (TY - n) / 10 - .5, (e - TX) / 10 - .5
def samp(a, x, z, o=1):
    r, c = px(x, z); return nd.map_coordinates(a, [r, c], order=o, mode='nearest')
dark = dec[0] * .3 + dec[1] * .4 + dec[2] * .3
sdx, sdz = -math.sin(math.radians(20)), -math.cos(math.radians(20))       # shadow heading on 25 Dec, ~10:30
lu = [(r, G(r['geometry'])) for r in L('land_use')]
def zone(*k): return so.unary_union([g for r, g in lu if r['class'] in k or r['subtype'] in k])
Zind, Zcon, Zmil, Zsch = zone('industrial', 'commercial', 'retail'), zone('construction'), zone('military'), zone('education')
for z in (Zind, Zcon, Zmil, Zsch): shapely.prepare(z)
shapely.prepare(A)
bl, val = [], []
for r, g0 in B0:
    for g in polys(g0):
        if not WORLD.contains(g): continue
        g = g.simplify(.35); g = g if g.is_valid else g.buffer(0)
        if A.intersects(g): g = g.difference(A.buffer(.3))
        for p in polys(g):
            a = p.area
            if a < 14: continue
            p = shapely.geometry.polygon.orient(Polygon(p.exterior, [h for h in p.interiors if Polygon(h).area > 12]))
            mr = p.minimum_rotated_rectangle; c = np.array(mr.exterior.coords); e1, e2 = np.linalg.norm(c[1] - c[0]), np.linalg.norm(c[2] - c[1])
            lo, sh = max(e1, e2), min(e1, e2); fill = a / mr.area; ct = p.centroid; x, z = ct.x, ct.y
            # shadow length behind the building
            t = np.arange(0, 80, 5.); ext = max(q[0] * sdx + q[1] * sdz for q in p.exterior.coords) - (x * sdx + z * sdz)
            v = samp(dec[3], x + sdx * (ext + t), z + sdz * (ext + t))
            d_ = v < 1400                                                      # NIR; calibrated on buildings with mapped floors (r = 0.82)
            fe = .78 * float((d_ & (np.cumsum(~d_) < 4)).sum()) * 5 * .6 / 3.05 + 2.95
            n = nm(r); cls = r['class']; fl = r['num_floors']; st = None
            intown = -760 < x < 700 and -1330 < z < 1230
            pt = Point(x, z); denia = x > 830 and z < 100
            if cls in ('school', 'kindergarten') or Zsch.contains(pt): st, f = 'public', 1 if a < 250 else 2 if a < 1500 else 3
            elif cls in ('office',): st, f = 'office', 6
            elif Zind.contains(pt) or cls in ('industrial', 'commercial', 'retail') or a > 1900: st, f = 'industrial', 1 if a < 200 else 2 if a < 2500 else 3
            elif Zmil.contains(pt) or r['subtype'] in ('civic', 'religious', 'medical', 'agricultural'): st, f = 'public', 1 if a < 260 else 2
            elif a < 42: st, f = 'shed', 1
            elif x < -760: st, f = 'house', 1 if a < 180 else 2
            elif denia: st, f = ('house', 2 if a < 260 else 3) if a < 420 else ('apart', 4 if a < 700 else 5)
            elif a < 175 or (a < 260 and fill > .5 and x > 250): st, f = 'house', 1 if a < 95 else 2
            elif x > 560: st, f = 'apart', 5
            elif x < -110 and 240 < a < 1100 and lo / sh < 2.2 and fe > 7: st, f = 'tower', int(np.clip(round(fe * 1.12), 8, 22))
            elif x < -110 and 240 < a < 1100 and lo / sh < 2.2: st, f = 'apart', int(np.clip(round(fe), 4, 7))
            else: st, f = 'shikun', int(np.clip(round(fe), 3, 5)) if a > 230 else 3
            if st == 'shikun' and fe > 9.5 and lo / sh < 2: st, f = 'tower', int(np.clip(round(fe), 9, 14))
            if n and ('לב העיר' in n): st, f = 'mall', 3
            if fl:
                val.append((fl, round(fe, 1)))
                f = fl
                if st in ('shikun', 'house', 'apart') and fl >= 7: st = 'tower'
                if st == 'tower' and fl < 7: st = 'apart'
            if n in ('SAMMY', 'אצטדיון סמי עופר'): st, f = 'public', 6
            bl.append(dict(p=p, f=int(f), s=st, n=n, x=x, z=z, a=a, r=lo / sh, fill=fill))
v = np.array(val); print('floor check n', len(v), 'corr', np.corrcoef(v.T)[0, 1].round(2), v[::9].tolist())
print(len(bl), collections.Counter(b['s'] for b in bl), 'towers', collections.Counter(b['f'] for b in bl if b['s'] == 'tower'))
BU = so.unary_union([b['p'] for b in bl])

# ---------------------------------------------------------------- surface layers
S = so.unary_union(walk).difference(A).difference(BU.buffer(.05)).intersection(WORLD)
S = so.unary_union([p for p in polys(S.buffer(-.15).buffer(.15)) if p.area > 1.2]).simplify(.05)
D = so.unary_union(dirt).difference(A.union(S)).intersection(WORLD)
pitch = so.unary_union([G(r['geometry']) for r in L('land_use') if r['class'] in ('pitch', 'stadium') and G(r['geometry']).geom_type == 'Polygon' and G(r['geometry']).area < 9000]).difference(A.union(S).union(BU))
nodes = collections.Counter()
for ia, ib, *_ in edges: nodes[ia] += 1; nodes[ib] += 1
npos = {}
for ia, ib, q, *_ in edges: npos[ia] = q.coords[0]; npos[ib] = q.coords[-1]
junction = so.unary_union([Point(p).buffer(9) for k, p in npos.items() if nodes[k] > 2])
def dashes(g, on, off, w):
    out = []; d = off / 2
    while d + on < g.length: out.append(so.substring(g, d, d + on).buffer(w / 2, cap_style='flat')); d += on + off
    return out
white, yellow, cross = [], [], []
cl = so.linemerge(center); jp = shapely.prepared.prep(junction)
for g in getattr(cl, 'geoms', [cl]):
    for d in dashes(g, 3, 3.5, .13):
        if not jp.intersects(d): white.append(d)
for g in lane: white += [d for d in dashes(g, 3, 6, .14)]
for g, w in edgey:
    for s_ in (w / 2 - .45, -(w / 2 - .45)):
        o = g.offset_curve(s_)
        if not o.is_empty: (white).append(o.buffer(.08, cap_style='flat'))
# crosswalks: mapped crossings + approaches to roundabouts/junctions on main roads
rl = [(q, w) for _, _, q, c, _, w in edges if c not in ('trunk', 'motorway')]; rt = STRtree([q for q, _ in rl]); used = []
def zebra(pt):
    i = rt.nearest(pt); q, w = rl[i]
    if q.distance(pt) > 6 or q.length < 6: return
    d = q.project(pt); p = np.array(q.interpolate(d).coords[0]); t = np.array(q.interpolate(min(d + 1, q.length)).coords[0]) - np.array(q.interpolate(max(d - 1, 0)).coords[0])
    t /= np.linalg.norm(t) + 1e-9; nrm = np.array([-t[1], t[0]])
    if any(np.hypot(*(p - u)) < 9 for u in used): return
    used.append(p)
    k = -w / 2 + .35
    while k < w / 2 - .3:
        a = p + nrm * k; b = p + nrm * (k + .5)
        cross.append(Polygon([a - t * 1.7, a + t * 1.7, b + t * 1.7, b - t * 1.7])); k += 1.0
for r in L('infrastructure'):
    if r['class'] == 'crossing': zebra(G(r['geometry']).centroid)
for ia, ib, q, c, ow, w in edges:
    if c in ('tertiary', 'secondary') and q.length > 45:
        for k, d in ((ia, 13), (ib, q.length - 13)):
            if nodes[k] > 2: zebra(q.interpolate(d))
print('crosswalks', len(used))
M = so.unary_union(white + cross).intersection(A)

# ---------------------------------------------------------------- drape: cut every layer along the terrain triangles
def tris(g):
    """polygon -> (verts, idx) cut at terrain cells, grouped by chunk"""
    out = {}
    g = [p for p in polys(g) if p.area > .02]; t = STRtree(g)
    for cz in range(NZ // CH):
        for cx in range(NX // CH):
            bx = box(X0 + cx * CH * CELL, Z0 + cz * CH * CELL, X0 + (cx + 1) * CH * CELL, Z0 + (cz + 1) * CH * CELL)
            hit = t.query(bx, 'intersects')
            if not len(hit): continue
            loc = polys(so.unary_union([g[i].intersection(bx) for i in hit]))
            cells = []
            for iz in range(CH):
                for ix in range(CH):
                    x, z = bx.bounds[0] + ix * CELL, bx.bounds[1] + iz * CELL
                    cells += [Polygon([(x, z), (x + CELL, z), (x, z + CELL)]), Polygon([(x + CELL, z + CELL), (x, z + CELL), (x + CELL, z)])]
            cells = np.array(cells); lt = STRtree(loc); qi, pi = lt.query(cells, 'intersects')
            parts = shapely.intersection(cells[qi], np.array(loc)[pi])
            V, I = [], []; base = 0; ox, oz = bx.bounds[:2]
            for prt in parts:
                for p in polys(prt):
                    if p.area < .004: continue
                    rings = [np.array(p.exterior.coords)[:-1]] + [np.array(h.coords)[:-1] for h in p.interiors]
                    vv = np.concatenate(rings); e = ear.triangulate_float64(vv, np.cumsum([len(q) for q in rings]).astype('uint32')).reshape(-1, 3)
                    if not len(e): continue
                    a, b, c = vv[e[:, 0]], vv[e[:, 1]], vv[e[:, 2]]; cr = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])
                    e = np.where((cr > 0)[:, None], e[:, ::-1], e)
                    V.append(vv); I.append(e + base); base += len(vv)
            if V: out[cz * (NX // CH) + cx] = (np.round((np.concatenate(V) - [ox, oz]) * 100).clip(0, 65535).astype('uint16'), np.concatenate(I))
    return out
blob = bytearray(); head = {}
def put(name, arr):
    while len(blob) % 4: blob.append(0)
    head[name] = [len(blob), int(arr.size), arr.dtype.name]; blob.extend(arr.tobytes())
put('height', np.round(H * 50).astype('int16'))
layers = {}
for name, g in (('asphalt', A), ('sidewalk', S), ('mark', M), ('dirt', D), ('pitch', pitch)):
    t = tris(g); layers[name] = {}
    n = 0
    for k, (vv, ii) in t.items():
        put(f'{name}{k}v', vv.reshape(-1)); put(f'{name}{k}i', ii.reshape(-1).astype('uint16' if len(vv) < 65536 else 'uint32')); layers[name][k] = 1; n += len(ii)
    print(name, 'tris', n, len(blob) // 1024, 'KB', flush=True)

# curbs = asphalt edge that touches a sidewalk
curb = A.boundary.intersection(S.buffer(.25)); curb = so.linemerge([g for g in getattr(curb, 'geoms', [curb]) if g.geom_type == 'LineString' and g.length > .3])
pts, cnt = [], []
for g in getattr(curb, 'geoms', [curb]):
    g = g.simplify(.08)
    if g.length < .8: continue
    g = g.segmentize(5); c = np.array(g.coords)
    mid = g.interpolate(.5, normalized=True); q = g.interpolate(min(g.length * .5 + .2, g.length)); d = np.array([q.x - mid.x, q.y - mid.y]); n = np.array([-d[1], d[0]]) / (np.hypot(*d) + 1e-9) * .4
    if A.contains(Point(mid.x + n[0], mid.y + n[1])): c = c[::-1]          # keep the road on the right-hand side
    pts.append(c); cnt.append(len(c))
put('curbP', np.round(np.concatenate(pts) * 10).astype('int16')); put('curbN', np.array(cnt, 'uint16')); print('curb pts', sum(cnt))

# roundabout / median islands
isl = []
for p in polys(A):
    for h in p.interiors:
        q = Polygon(h); a = q.area
        if 6 < a < 900 and 4 * math.pi * a / q.length ** 2 > .72 and not BU.intersects(q): c = q.centroid; isl.append([round(c.x, 1), round(c.y, 1), round(math.sqrt(a / math.pi), 1)])
print('islands', len(isl))

# ---------------------------------------------------------------- surface mask (1 m) for footsteps / grounding
from rasterio.features import rasterize
from rasterio.transform import Affine
MX, MZ, MW, MH = -1500, -1800, 3000, 3300
at = Affine(1, 0, MX, 0, 1, MZ)
def ra(g, v): return [(p, v) for p in polys(g)]
mask = rasterize(ra(D, 4) + ra(pitch, 5) + ra(S, 2) + ra(A, 1) + ra(BU, 3), (MH, MW), transform=at, dtype='uint8')
put('mask', mask.reshape(-1))

# ---------------------------------------------------------------- shops: ground floors near mapped businesses
SHOP = {'restaurant': 0, 'cafe': 1, 'coffee': 1, 'bakery': 2, 'pastry': 2, 'dessert': 2, 'barber': 3, 'hair': 3, 'beauty': 4, 'nail': 4, 'grocery': 5, 'supermarket': 5, 'produce': 6, 'pharmacy': 7, 'bank': 8, 'pizza': 9, 'fast_food': 10, 'middle_eastern': 10, 'sandwich': 10, 'food': 10, 'clothing': 11, 'shoe': 11, 'phone': 12, 'flower': 13, 'gym': 14, 'fitness': 14, 'pet': 15, 'real_estate': 16, 'furniture': 17, 'hardware': 17, 'automotive': 18, 'ice_cream': 19, 'toy': 20, 'jewel': 21, 'shop': 11, 'store': 5}
bt = STRtree([b['p'] for b in bl]); nshop = 0
for r in L('place'):
    k = str((r.get('taxonomy') or {}).get('primary') or r.get('basic_category')); t = next((v for q, v in SHOP.items() if q in k), None)
    if t is None or r['confidence'] < .4: continue
    p = G(r['geometry']); i = bt.nearest(p); b = bl[i]
    if b['p'].distance(p) < 14 and b['s'] not in ('house', 'shed') and len(b.setdefault('shop', [])) < 12: b['shop'].append(t); nshop += 1
print('shops', nshop)
STY = ['house', 'shikun', 'tower', 'apart', 'industrial', 'office', 'public', 'mall', 'shed']
bj, bp = [], []; off = 0
for b in bl:
    rings = [np.array(b['p'].exterior.coords)[:-1]] + [np.array(h.coords)[:-1] for h in b['p'].interiors]
    e = [len(q) for q in rings]; v = np.concatenate(rings); bp.append(v); bj.append([STY.index(b['s']), b['f'], e if len(e) > 1 else e[0], b.get('shop', 0)]); off += len(v)
put('bpts', np.round(np.concatenate(bp) * 10).astype('int16'))

# ---------------------------------------------------------------- vegetation from summer NDVI (evergreen canopy)
nds = (summ[3] - summ[2]) / (summ[3] + summ[2] + 1); ndw = (dec[3] - dec[2]) / (dec[3] + dec[2] + 1)
print('ndvi pct', np.percentile(nds, [5, 25, 50, 75, 95]).round(2), np.percentile(ndw, [5, 25, 50, 75, 95]).round(2))
tc = nd.gaussian_filter(nds, .6)
blocked = so.unary_union([A.buffer(1.2), S.buffer(.3), BU.buffer(1.6), D.buffer(.4), pitch.buffer(2)]); shapely.prepare(blocked)
greenhouse = zone('farmland'); veg = []
step = 6.5; xs = np.arange(-1650, 2600, step); zs = np.arange(-2300, 2100, step); xx, zz = np.meshgrid(xs, zs)
xx = xx + rng.uniform(-.48, .48, xx.shape) * step; zz = zz + rng.uniform(-.48, .48, zz.shape) * step
nv = samp(tc, xx, zz); town = shapely.contains_xy(city_poly, xx, zz)
gh = np.clip((xx + 1700) / CELL * 0, 0, 0)
pr = np.where(town, np.clip((nv - .17) / .30, 0, .95) * .62, np.clip((nv - .20) / .25, 0, 1) * .55)
farm = (~town) & (xx < -120 + zz * .25)                                   # coastal fields: keep them open
pr = np.where(farm, np.where(nv > .5, .10, 0.004), pr); pr = np.where(~town & (xx > 1700), pr * .6, pr)
ok = (rng.random(xx.shape) < pr) & ~shapely.contains_xy(blocked, xx, zz)
hx, hz, hv, ht = xx[ok], zz[ok], nv[ok], town[ok]
for x, z, n, t in zip(hx, hz, hv, ht):
    u = rng.random()
    if t: k = 0 if u < .40 else 1 if u < .55 else 2 if u < .70 else 3 if u < .80 else 4 if u < .88 else 5   # broadleaf, olive, cypress, pine, palm, shrub
    else: k = (3 if u < .40 else 5 if u < .75 else 1 if u < .87 else 0) if n > .33 else (5 if u < .82 else 1 if u < .92 else 3)
    veg.append((x, z, k, rng.uniform(.72, 1.25)))
shapely.prepare(BU); shapely.prepare(A)
# street trees in the sidewalks + palms along the boulevards
for ia, ib, q, c, ow, w in edges:
    if c not in SIDE or q.length < 18: continue
    d = rng.uniform(4, 9); 
    while d < q.length - 5:
        p = np.array(q.interpolate(d).coords[0]); t = np.array(q.interpolate(d + .5).coords[0]) - p; t /= np.hypot(*t) + 1e-9
        for sg in (1, -1):
            if rng.random() < (.62 if c != 'residential' else .4):
                o = p + np.array([-t[1], t[0]]) * sg * (w / 2 + (.85 if c != 'residential' else .6)); P = Point(o)
                if not A.contains(P) and not shapely.dwithin(BU, P, 1.4) and -1000 < o[0] < 900: veg.append((o[0], o[1], 4 if c in ('tertiary', 'secondary') and hash((ia[:6])) % 3 == 0 else 0, rng.uniform(.6, .85)))
        d += rng.uniform(9, 15)
va = np.array(veg); print('veg', len(va), collections.Counter(va[:, 2].astype(int)))
put('veg', np.c_[np.round(va[:, 0] * 10), np.round(va[:, 1] * 10), va[:, 2] * 1000 + np.round(va[:, 3] * 100)].astype('int16').reshape(-1))

# ---------------------------------------------------------------- street furniture
TOWN = box(-1000, -1560, 820, 1330); SA = S.buffer(.05); shapely.prepare(SA)
def side_ok(o, r): return A.contains(o) is False and not shapely.dwithin(BU, o, r)
outer = S.boundary.difference(A.buffer(.45)).difference(BU.buffer(.8)).difference(so.unary_union([g.buffer(2.2) for g in pave_lines])).intersection(TOWN)
outer = so.linemerge([g for g in getattr(outer, 'geoms', [outer]) if g.geom_type == 'LineString'])
wp, wn, wt = [], [], []
for g in getattr(outer, 'geoms', [outer]):
    g = g.simplify(.12); d = rng.uniform(0, 2)
    while d < g.length - 3:
        ln = min(rng.uniform(7, 20), g.length - d)
        if ln > 2.5 and rng.random() < .74:
            q = so.substring(g, d, d + ln).segmentize(4); c = np.array(q.coords); m_ = q.interpolate(.5, normalized=True); west = m_.x < -110
            t = rng.choice([0, 1, 2, 3], p=[.1, .2, .55, .15] if west else [.38, .24, .26, .12]); wp.append(c); wn.append(len(c)); wt.append(int(t))
        d += ln + rng.uniform(1.6, 4)
put('wallP', np.round(np.concatenate(wp) * 10).astype('int16')); put('wallN', np.array(wn, 'uint16')); put('wallT', np.array(wt, 'uint8')); print('walls', len(wn), sum(wn))
isl_u = so.unary_union([Point(i[0], i[1]).buffer(i[2] + 9) for i in isl]); shapely.prepare(isl_u); shapely.prepare(junction)
crossU = so.unary_union([Point(*u).buffer(5) for u in used]); shapely.prepare(crossU)
lamps, parked = [], []
for ia, ib, q, c, ow, w in edges:
    if q.length < 14: continue
    main = c in ('tertiary', 'secondary', 'primary', 'trunk'); stepL = 27 if main else 34; d = rng.uniform(6, 14); sg = 1
    while d < q.length - 4:
        p = np.array(q.interpolate(d).coords[0]); t = np.array(q.interpolate(d + .5).coords[0]) - p; t /= np.hypot(*t) + 1e-9; o = p + np.array([-t[1], t[0]]) * sg * (w / 2 + .45)
        if -1500 < o[0] < 1900 and not A.contains(Point(o)): lamps.append([o[0], o[1], math.atan2(p[1] - o[1], p[0] - o[0]), main])
        d += stepL; sg = -sg
    if c not in ('residential', 'living_street', 'unclassified', 'tertiary') or ow or q.length < 26 or not TOWN.intersects(q): continue
    sg = 1 if rng.random() < .5 else -1; d = 9; dens = .55 if c != 'tertiary' else .18
    while d < q.length - 9:
        if rng.random() < dens:
            p = np.array(q.interpolate(d).coords[0]); t = np.array(q.interpolate(d + .5).coords[0]) - p; t /= np.hypot(*t) + 1e-9; o = p + np.array([-t[1], t[0]]) * sg * (w / 2 - .98); P = Point(o)
            if A.contains(P.buffer(.7)) and not junction.contains(P) and not isl_u.contains(P) and not crossU.contains(P): parked.append([o[0], o[1], math.atan2(t[1], t[0]) + (math.pi if sg < 0 else 0) + rng.normal() * .02])
        d += 5.7
for r in L('infrastructure'):
    if r['class'] != 'parking': continue
    for g in polys(G(r['geometry'])):
        if g.area < 90 or not TOWN.contains(g.centroid): continue
        c = np.array(g.minimum_rotated_rectangle.exterior.coords); e = c[1] - c[0], c[2] - c[1]; e = sorted(e, key=np.hypot.reduce if False else (lambda v: -np.hypot(*v))); u, v_ = [k / np.hypot(*k) for k in e]; lu_, lv = np.hypot(*e[0]), np.hypot(*e[1]); o0 = c.mean(0) if False else c[:4].mean(0); core = g.buffer(-1.2)
        for row in np.arange(-lv / 2 + 3, lv / 2 - 2, 8.2):
            for k in np.arange(-lu_ / 2 + 2, lu_ / 2 - 1.5, 2.6):
                o = o0 + u * k + v_ * row; P = Point(o)
                if rng.random() < .6 and core.contains(P) and not shapely.dwithin(BU, P, 2.6): parked.append([o[0], o[1], math.atan2(v_[1], v_[0]) + (math.pi if rng.random() < .5 else 0)])
print('lamps', len(lamps), 'parked', len(parked))
put('lamps', np.array([[l[0] * 10, l[1] * 10, l[2] * 1000, l[3]] for l in lamps]).round().astype('int16').reshape(-1)); put('parked', np.array([[l[0] * 10, l[1] * 10, (((l[2] + math.pi) % (2 * math.pi)) - math.pi) * 1000] for l in parked]).round().astype('int16').reshape(-1))
# street-name signs at named junctions
sn = {}
stree = STRtree([g for _, g, _ in streets])
signs = []
for k, p in npos.items():
    if nodes[k] < 3 or not TOWN.contains(Point(p)): continue
    P = Point(p); nn_ = []
    for i in stree.query(P.buffer(1.5), 'intersects'):
        n = streets[i][0]
        if any('\u0590' < ch < '\u05ff' for ch in n) and n not in [a[0] for a in nn_]:
            g = streets[i][1]; dd = g.project(P); a, b = np.array(g.interpolate(max(0, dd - 4)).coords[0]), np.array(g.interpolate(min(g.length, dd + 4)).coords[0]); nn_.append([n, round(math.atan2(b[1] - a[1], b[0] - a[0]), 2)])
    if not nn_: continue
    spot = shapely.ops.nearest_points(S.intersection(P.buffer(14)).buffer(-.35), P)[0] if not S.intersection(P.buffer(14)).buffer(-.35).is_empty else None
    if spot is None or any(math.hypot(spot.x - s_[0], spot.y - s_[1]) < 24 for s_ in signs): continue
    signs.append([round(spot.x, 1), round(spot.y, 1), nn_[:2]])
print('signs', len(signs))
def orient(c):
    q, w = rl[rt.nearest(Point(c))]; n_ = q.interpolate(q.project(Point(c))); d = math.hypot(n_.x - c[0], n_.y - c[1]) + 1e-6; k = (w / 2 + 1.35) / d
    return [round(n_.x + (c[0] - n_.x) * k, 1), round(n_.y + (c[1] - n_.y) * k, 1), round(math.atan2(n_.y - c[1], n_.x - c[0]), 2)]

# ---------------------------------------------------------------- road graph
ids = {}; ej = []; ep = []
for ia, ib, q, c, ow, w in edges:
    a, b = ids.setdefault(ia, len(ids)), ids.setdefault(ib, len(ids)); cc = np.array(q.coords); ej.append([a, b, len(cc), CLS.index(c), int(ow), w]); ep.append(cc)
put('epts', np.round(np.concatenate(ep) * 10).astype('int16'))
st = {}
for n, g, c in streets: st.setdefault(n, []).append(g)
names = []
for n, gs in st.items():
    if not any('\u0590' < ch < '\u05ff' for ch in n): continue
    m_ = so.linemerge(gs) if len(gs) > 1 else gs[0]
    names.append([n, [[round(v) for p in g.simplify(3).coords for v in p] for g in getattr(m_, 'geoms', [m_])]])
rl_ = so.linemerge(rail); rails = [[round(v, 1) for p in g.simplify(.5).coords for v in p] for g in getattr(rl_, 'geoms', [rl_])]
def cen(r): c = G(r['geometry']).centroid; return [round(c.x, 1), round(c.y, 1)]
inf = L('infrastructure'); pts_ = dict(bus=[orient(c) for c in (cen(r) for r in inf if r['class'] == 'bus_stop') if TOWN.contains(Point(c))], tower=[cen(r) for r in inf if r['class'] == 'power_tower'], pole=[cen(r) for r in inf if r['class'] == 'power_pole'], signal=[orient(c) for c in (cen(r) for r in inf if r['class'] == 'traffic_signals')], bench=[cen(r) for r in inf if r['class'] == 'bench'])
poi = {}
for t in ('building', 'land_use', 'land', 'water', 'place'):
    for r in L(t):
        if nm(r): poi.setdefault(nm(r), []).append(cen(r))
json.dump({k: v for k, v in poi.items()}, open(f'{SRC}/poi.json', 'w'), ensure_ascii=False)
con = [[[round(v, 1) for v in p] for p in g.exterior.coords] for g in polys(Zcon) if g.area > 1500]
play = [cen(r) for r in L('land_use') if r['class'] == 'playground']
meta = dict(x0=X0, z0=Z0, cell=CELL, nx=NX, nz=NZ, ch=CH, layers={k: [int(i) for i in v] for k, v in layers.items()}, mask=[MX, MZ, MW, MH], islands=isl, buildings=bj, edges=ej, classes=CLS, names=names, rails=rails, pts=pts_, construction=con, play=play, signs=signs, arrays=head)
hj = json.dumps(meta, ensure_ascii=False, separators=(',', ':')).encode(); hj += b' ' * (-len(hj) % 4)
raw = struct.pack('<I', len(hj)) + hj + bytes(blob); json.dump({'b64': base64.b64encode(gzip.compress(raw, 9)).decode()}, open(f'{OUT}/city.json', 'w'))
print('raw', len(raw) >> 10, 'gz KB', len(gzip.compress(raw, 9)) >> 10)

# ---------------------------------------------------------------- ground colour (Dec 2026) + material weights
tw, th = 1600, 1400
ux, uz = np.meshgrid(X0 + (np.arange(tw) + .5) * NX * CELL / tw, Z0 + (np.arange(th) + .5) * NZ * CELL / th)
rgb = np.stack([samp(dec[i], ux, uz, 3) for i in (2, 1, 0)], -1)
rgb = np.clip((rgb - [250, 330, 420]) / 2700, 0, 1) ** (1 / 1.9)
Image.fromarray((rgb * 255).astype('uint8')).save(f'{OUT}/ground_dec2026.jpg', quality=88)
nw = samp(ndw, ux, uz); ns = samp(nds, ux, uz); br = samp(dark, ux, uz); hh = nd.map_coordinates(H, [(uz - Z0) / CELL, (ux - X0) / CELL], order=1)
gyy, gxx = np.gradient(nd.gaussian_filter(H, .7), CELL); sl = nd.map_coordinates(np.hypot(gxx, gyy), [(uz - Z0) / CELL, (ux - X0) / CELL], order=1)
grass = np.clip((nw - .22) / .3, 0, 1); rock = np.clip((sl - .13) / .2, 0, 1) * np.clip(1.15 - ns * 1.6, .1, 1)
do = nd.map_coordinates(dout, [(uz - Z0) / CELL, (ux - X0) / CELL], order=1); sand = np.clip((75 - do) / 35, 0, 1)
Image.fromarray((np.stack([grass, rock, sand], -1) * 255).astype('uint8')).save(f'{OUT}/ground_mix.png', optimize=True)
