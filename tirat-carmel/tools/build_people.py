"""Builds data/people.json + assets/skin_*.webp: clothed, skinned human bodies from the CC0 MakeHuman base mesh
(distributed by the MPFB2 data shipped with the `anny` package). argv: mpfb2 data dir, tirat-carmel dir."""
import sys, json, gzip, base64, struct, numpy as np
from scipy import sparse, ndimage as nd
from PIL import Image
D, OUT = sys.argv[1], sys.argv[2]
V, T, F, FT, GN = [], [], [], [], []; g = ''
for l in open(f'{D}/3dobjs/base.obj'):
    p = l.split()
    if not p: continue
    if p[0] == 'v': V.append([float(x) for x in p[1:4]])
    elif p[0] == 'vt': T.append([float(x) for x in p[1:3]])
    elif p[0] in 'go': g = p[1]
    elif p[0] == 'f': q = [[int(y) if y else 0 for y in x.split('/')[:2]] for x in p[1:]]; F.append([x[0] - 1 for x in q]); FT.append([x[1] - 1 for x in q]); GN.append(g)
V = np.array(V); T = np.array(T); GN = np.array(GN); F = np.array([f if len(f) == 4 else f + [f[-1]] for f in F]); FT = np.array([f if len(f) == 4 else f + [f[-1]] for f in FT])
def tgt(n):
    d = np.zeros_like(V)
    for l in gzip.open(f'{D}/targets/{n}.target.gz', 'rt'):
        p = l.split()
        if len(p) == 4 and p[0].isdigit(): d[int(p[0])] = [float(x) for x in p[1:]]
    return d
rig = json.load(open(f'{D}/rigs/standard/rig.game_engine.json')); wj = json.load(open(f'{D}/rigs/standard/weights.game_engine.json'))['weights']
BN = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head'] + [b + s for s in ('_l', '_r') for b in ('clavicle', 'upperarm', 'lowerarm', 'hand', 'fing', 'fing2', 'thigh', 'calf', 'foot', 'ball')]
def mp(b):
    s = b[-2:]
    if b == 'Root': return 'pelvis'
    if b.split('_')[0] in ('index', 'middle', 'ring', 'pinky'): return ('fing' if '_01' in b else 'fing2') + s
    return 'hand' + s if b.startswith('thumb') else b
Wt = np.zeros((len(V), len(BN)))
for b, w in wj.items():
    for i, x in w: Wt[i, BN.index(mp(b))] += x
PAR = {'pelvis': None}
for b, r in rig.items():
    m = mp(b); q = mp(r['parent']) if r['parent'] else None
    if m != q and m not in PAR and b != 'Root': PAR[m] = q if m != 'pelvis' else None
def lap(f, n):
    e = np.concatenate([f[:, [i, (i + 1) % 4]] for i in range(4)]); e = np.concatenate([e, e[:, ::-1]]); A = sparse.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)).tocsr(); A.data[:] = 1
    d = np.asarray(A.sum(1)).ravel(); return sparse.diags(1 / np.maximum(d, 1)) @ A, d > 0
def tidy(v, f, n=14):
    """straighten the zigzag border of a cut-out garment by smoothing along its edge loops"""
    e = np.concatenate([f[:, [i, (i + 1) % 4]] for i in range(4)]); e = e[e[:, 0] != e[:, 1]]; k = np.sort(e, 1); u, c = np.unique(k, axis=0, return_counts=True); b = u[c == 1]
    A = sparse.coo_matrix((np.ones(len(b) * 2), (np.r_[b[:, 0], b[:, 1]], np.r_[b[:, 1], b[:, 0]])), (len(v), len(v))).tocsr(); d = np.asarray(A.sum(1)).ravel(); m = d > 0; A = sparse.diags(1 / np.maximum(d, 1)) @ A; v = v.copy()
    for _ in range(n): v[m] = (v * .4 + (A @ v) * .6)[m]
    return v
def normals(v, f):
    n = np.zeros_like(v); a = np.cross(v[f[:, 2]] - v[f[:, 0]], v[f[:, 3]] - v[f[:, 1]]) + np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]) * 1e-6
    for i in range(4): np.add.at(n, f[:, i], a)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
isb, ist = GN == 'body', GN == 'helper-tights'
blob = bytearray(); arrs = {}; people = []
def put(n, a):
    while len(blob) % 4: blob.append(0)
    arrs[n] = [len(blob), int(a.size), a.dtype.name]; blob.extend(a.tobytes())
SPEC = [dict(sex='male', age='young', mus=.55, wgt=0, eth='caucasian', hair='short'), dict(sex='male', age='old', mus=0, wgt=.6, eth='caucasian', hair='short'), dict(sex='female', age='young', mus=.1, wgt=-.25, eth='caucasian', hair='long'), dict(sex='female', age='old', mus=0, wgt=.55, eth='caucasian', hair='bob')]
for si, s in enumerate(SPEC):
    u = lambda m, w: tgt(f"macrodetails/universal-{s['sex']}-{s['age']}-{m}muscle-{w}weight")
    v = V + tgt(f"macrodetails/{s['eth']}-{s['sex']}-{s['age']}"); base = u('average', 'average'); v = v + base
    if s['mus']: v += s['mus'] * (u('max', 'average') - base)
    if s['wgt']: v += abs(s['wgt']) * (u('average', 'max' if s['wgt'] > 0 else 'min') - base)
    v = v * .1; h = 1.79 if s['sex'] == 'male' else 1.66
    vb = v[np.unique(F[isb])]; y0, y1 = vb[:, 1].min(), vb[:, 1].max(); k = h / (y1 - y0); v = (v - [0, y0, 0]) * k
    J = {}
    for b, r in rig.items():
        m = mp(b)
        if b != 'Root' and (m not in J or b.startswith('middle')): J[m] = v[r['head']['vertex_indices'] if 'vertex_indices' in r['head'] else range(int(1e9))].mean(0) if 'vertex_indices' in r['head'] else None
    grp = json.load(open(f'{D}/mesh_metadata/basemesh_vertex_groups.json'))
    for b, r in rig.items():
        if r['head'].get('strategy') == 'CUBE' and (J.get(mp(b)) is None or b.startswith('middle')) and b != 'Root':
            cn = r['head'].get('cube_name') or r['head'].get('cube'); a, z = grp[cn][0]; J[mp(b)] = v[a:z + 1].mean(0)
    ankle, knee, hip, neck, wrist, elbow, sho = [J[x] for x in ('foot_l', 'calf_l', 'thigh_l', 'neck_01', 'hand_l', 'lowerarm_l', 'upperarm_l')]
    out = dict(p=[], n=[], uv=[], r=[], w=[], f=[]); base_i = 0
    def emit(vv, f, ft, reg, w, nn=None, uvs=None):
        """un-index uv seams, append"""
        global base_i
        nn = normals(vv, f) if nn is None else nn
        key = f.astype(np.int64) * 100000 + ft; uq, inv = np.unique(key, return_inverse=True); inv = inv.reshape(f.shape); vi, ti = uq // 100000, uq % 100000
        out['p'].append(vv[vi]); out['n'].append(nn[vi]); out['uv'].append((T[ti] if uvs is None else uvs[vi])); out['r'].append(np.broadcast_to(reg, len(vi)) if np.ndim(reg) == 0 else reg[vi]); out['w'].append(w[vi])
        tr = np.concatenate([inv[:, [0, 1, 2]], inv[:, [0, 2, 3]]]); tr = tr[(tr[:, 0] != tr[:, 1]) & (tr[:, 1] != tr[:, 2]) & (tr[:, 0] != tr[:, 2])]; out['f'].append(tr + base_i); base_i += len(vi)
    base_i = 0
    # --- garments from the tights helper
    ft_, tt_ = F[ist], FT[ist]; P, has = lap(ft_, len(v)); nt = normals(v, ft_); c = v.copy()
    waist = hip[1] + .085 * h / 1.79; fem = s['sex'] == 'female'
    leg = (v[:, 1] < waist + .02) & has; top = has & ~leg
    armx = np.abs(v[:, 0]) > abs(sho[0]) * 1.02
    sm = v.copy()
    for _ in range(14): sm[has] = (sm * .4 + (P @ sm) * .6)[has]
    fy = v[:, 1] / h
    lo = np.clip((knee[1] - v[:, 1]) / (knee[1] - ankle[1]), 0, 1)
    pant = sm + nt * (.011 + (.016 if not fem else .004) * lo)[:, None]
    belly = np.exp(-((v[:, 1] - (waist + .06)) / .13) ** 2)
    shirt = sm + nt * (.017 + .012 * belly * (not fem) + .004 * armx)[:, None]
    fy_ = ft_[:, 0]; cent = v[ft_].mean(1)
    mp_ = (cent[:, 1] < waist + .035) & (cent[:, 1] > ankle[1] + .012); emit(tidy(pant, ft_[mp_]), ft_[mp_], tt_[mp_], 2, Wt)
    hem = waist - (.055 if not fem else .03)
    shirt[:, 1] = np.where((v[:, 1] < hem + .03) & ~armx, np.maximum(shirt[:, 1], hem - .02), shirt[:, 1])
    ms = (cent[:, 1] > hem) & (cent[:, 1] < neck[1] + .028)
    # keep arms down to the wrist
    along = (np.abs(cent[:, 0]) - abs(sho[0])) / (abs(wrist[0]) - abs(sho[0])); ms &= along < .985
    emit(tidy(shirt, ft_[ms]), ft_[ms], tt_[ms], 1, Wt)
    # --- skin: head, neck, hands
    fb, tb = F[isb], FT[isb]; cb = v[fb].mean(1); nb = normals(v, fb)
    al = (np.abs(cb[:, 0]) - abs(sho[0])) / (abs(wrist[0]) - abs(sho[0])); mk = (cb[:, 1] > neck[1] - .03) & (np.abs(cb[:, 0]) < .082 + 1.5 * np.clip(cb[:, 1] - neck[1] - .06, 0, 1)) | (al > .9) & (np.abs(cb[:, 0]) > .3)
    emit(v, fb[mk], tb[mk], 0, Wt, nb)
    # --- shoes: a lofted trainer around each foot
    st = np.array([[0, .020, .052, .3], [.03, .030, .078, .25], [.12, .034, .092, .1], [.26, .034, .094, 0], [.36, .034, .088, 0], [.48, .038, .068, 0], [.62, .044, .056, 0], [.76, .046, .050, 0], [.88, .041, .044, .1], [.96, .029, .034, .25], [1, .014, .022, .4]]); ns_, na = 26, 18
    for sd, q in (('_l', 1), ('_r', -1)):
        an_, ba = J['foot' + sd], J['ball' + sd]; dr = np.array([ba[0] - an_[0], 0, ba[2] - an_[2]]); dr /= np.linalg.norm(dr); rt = np.array([dr[2], 0, -dr[0]]); LN = .165 * h; o0 = np.array([an_[0], 0, an_[2]]) - dr * LN * .24; gv, gw, gr_ = [], [], []
        for t in np.linspace(0, 1, ns_) ** 1.0:
            w_, H_, _ = [np.interp(t, st[:, 0], st[:, c]) for c in (1, 2, 3)]; fw = np.zeros(len(BN)); b_ = np.clip((t - .62) / .16, 0, 1); fw[BN.index('ball' + sd)] = b_; fw[BN.index('foot' + sd)] = 1 - b_; lift = .012 * max(0, (t - .8) / .2) ** 2
            for k_ in range(na):
                a_ = k_ / na * 2 * np.pi; cx, sy = np.cos(a_), np.sin(a_); x_ = w_ * np.sign(cx) * abs(cx) ** (.55 if sy < 0 else .85) * h / 1.79 * 1.08; y_ = .020 + (H_ - .020) * sy if sy > 0 else .020 + .036 * sy * min(1, abs(sy) + .5)
                gv.append(o0 + dr * LN * t + rt * x_ + [0, max(-.012, y_) + lift, 0]); gw.append(fw); gr_.append(4 if y_ < .008 else 3)
        gv, gw, gr_ = np.array(gv), np.array(gw), np.array(gr_); fq = [[a * na + b, a * na + (b + 1) % na, (a + 1) * na + (b + 1) % na, (a + 1) * na + b] for a in range(ns_ - 1) for b in range(na)]
        for a, rv in ((0, 1), (ns_ - 1, 0)): fq += [([a * na, a * na + b, a * na + b + 1, a * na + b + 1] if not rv else [a * na, a * na + b + 1, a * na + b, a * na + b]) for b in range(1, na - 1)]
        fq = np.array(fq); nn = normals(gv, fq); fq = fq if ((gv - gv.mean(0)) * nn).sum() > 0 else fq[:, ::-1]; emit(gv, fq, np.zeros_like(fq), gr_, gw, None, np.zeros((len(gv), 2)))
    # --- eyes
    for e in ('l', 'r'):
        me = GN == f'helper-{e}-eye'; fe, te = F[me], FT[me]; ev = v[np.unique(fe)]; ec = ev.mean(0); er = (ev.max(0) - ev.min(0)).max() / 2
        q = (v - ec) / er; uv = np.c_[.0625 + q[:, 0] * .058, -.0625 + q[:, 1] * .058]; uv[q[:, 2] < 0] = [.115, -.115]; emit(v, fe, te, 6, Wt, None, uv)
    # --- hair
    hd = J['head']; top_y = v[np.unique(fb)][:, 1].max(); eyeY = ec[1]; ctr = np.array([0, eyeY + .035, hd[2] + .025 if False else (v[np.unique(fb[cb[:, 1] > eyeY])][:, 2].mean())])
    hv = v - ctr; front = hv[:, 2]; yy = v[:, 1] - eyeY
    line = np.where(front > .045, .053, np.where(front > -.005, .053 - (.045 - front) * 1.6, -.055 if s['hair'] == 'short' else -.075))  # hair line, front to nape
    d = yy - line; ear = (np.abs(v[:, 0]) > .066) & (yy < .02) & (front > -.03) & (front < .03)
    fh = fb[(d[fb].min(1) > -.004) & (cb[:, 1] > eyeY - .1) & ~ear[fb].any(1)]; th_ = tb[(d[fb].min(1) > -.004) & (cb[:, 1] > eyeY - .1) & ~ear[fb].any(1)]
    nsh = 10; L_ = {'short': .0115, 'long': .013, 'bob': .015}[s['hair']]
    fade = np.clip(d / .05, 0, 1); 
    for i in range(nsh):
        t = i / (nsh - 1); o = v + nb * (.0015 + L_ * t * (.3 + .7 * fade) * np.clip((yy + .09) / .1, .3, 1))[:, None]; o[:, 1] += t * .004; o[:, 2] -= t * .006 * (front > 0)
        emit(o, fh, th_, 7 + np.clip(t * .8 + .95 * (1 - np.clip((d - .001) / .016, 0, 1)), 0, .99), Wt, nb)
    if s['hair'] != 'short':                                           # long hair: a hanging curtain behind the head
        n1, n2 = 30, 14; ln = .30 if s['hair'] == 'long' else .13; a = np.linspace(-1.95, 1.95, n1); gr, uvg, wg = [], [], []
        for q in range(3):
            for j in range(n2):
                t = j / (n2 - 1)
                for an in a:
                    tk = min(1, t * 4) ** .5; rx, rz = .052 + .027 * tk + .005 * q + .012 * t, .062 + .032 * tk + .005 * q + .006 * t; sw = .006 * np.sin(an * 9 + q * 2 + t * 5)
                    gr.append([np.sin(an) * (rx + sw), ctr[1] + .07 - (ln + .07 + .02 * np.sin(an * 7 + q)) * t, ctr[2] - np.cos(an) * (rz + sw) - .012]); w_ = np.zeros(len(BN)); b_ = np.clip(t * 1.25 - .25, 0, 1) * .75; w_[BN.index('head')] = 1 - b_; w_[BN.index('spine_03')] = b_; wg.append(w_)
        gr = np.array(gr); wg = np.array(wg); fg = []
        for q in range(3):
            for j in range(n2 - 1):
                for i in range(n1 - 1): o_ = q * n1 * n2 + j * n1 + i; fg.append([o_, o_ + 1, o_ + n1 + 1, o_ + n1])
        fg = np.array(fg); nn = gr - [0, 0, ctr[2] - .012]; nn[:, 1] = .15; nn /= np.linalg.norm(nn, axis=1, keepdims=True)
        uvw = np.c_[np.tile(np.linspace(0, 6, n1), n2 * 3), np.repeat(np.tile(np.linspace(0, 1, n2), 3), n1)]
        emit(gr, fg, np.zeros_like(fg), 8.5, wg, nn, uvw * [.12, .3])
    p, n, uv, r, w, f = [np.concatenate(out[x]) for x in ('p', 'n', 'uv', 'r', 'w', 'f')]
    o4 = np.argsort(-w, 1)[:, :4]; w4 = np.take_along_axis(w, o4, 1); w4 /= w4.sum(1, keepdims=True) + 1e-9; w4 = np.round(w4 * 255).astype(int); w4[:, 0] += 255 - w4.sum(1)
    put(f'p{si}', np.round(p * 10000).astype('int16').reshape(-1)); put(f'n{si}', np.round(n * 127).astype('int8').reshape(-1)); put(f'u{si}', np.round(uv * 16000).astype('int16').reshape(-1)); put(f'r{si}', np.round(r * 20).astype('uint8')); put(f'j{si}', o4.astype('uint8').reshape(-1)); put(f'w{si}', w4.astype('uint8').reshape(-1)); put(f'f{si}', f.astype('uint32' if len(p) > 65535 else 'uint16').reshape(-1))
    people.append(dict(bones=[[b, BN.index(PAR[b]) if PAR[b] else -1, [round(float(x), 4) for x in J[b]]] for b in BN], sex=s['sex'], h=h, tris=len(f), verts=len(p))); print(si, len(p), len(f), {b: np.round(J[b], 2).tolist() for b in ('pelvis', 'head', 'hand_l', 'foot_l')})
    # --- skin texture painted in UV space from the 3-D position of each texel
    if si in (0, 2):
        N = 1024; pos = np.zeros((N, N, 3)); cov = np.zeros((N, N), bool)
        for a, b_ in zip(fb, tb):
            for tri in ([0, 1, 2], [0, 2, 3]):
                q = T[b_[tri]] * [N, -N] + [0, N]; mn = np.floor(q.min(0)).astype(int) - 1; mx = np.ceil(q.max(0)).astype(int) + 2; mn = mn.clip(0, N - 1); mx = mx.clip(1, N)
                xx, yy_ = np.meshgrid(np.arange(mn[0], mx[0]) + .5, np.arange(mn[1], mx[1]) + .5); e1, e2 = q[1] - q[0], q[2] - q[0]; dt = e1[0] * e2[1] - e1[1] * e2[0]
                if abs(dt) < 1e-9: continue
                px_, py_ = xx - q[0, 0], yy_ - q[0, 1]; l1 = (px_ * e2[1] - py_ * e2[0]) / dt; l2 = (e1[0] * py_ - e1[1] * px_) / dt; ok = (l1 > -.15) & (l2 > -.15) & (l1 + l2 < 1.15)
                if ok.any(): vv = v[a[tri]]; iy, ix = yy_[ok].astype(int), xx[ok].astype(int); pos[iy, ix] = vv[0] + l1[ok][:, None] * (vv[1] - vv[0]) + l2[ok][:, None] * (vv[2] - vv[0]); cov[iy, ix] = True
        rg = np.random.default_rng(1); nz = sum(nd.gaussian_filter(rg.normal(size=(N, N)), q) * q * 1.8 for q in (.7, 3, 12)); x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]
        col = np.array([205, 158, 130.]) * (1 + .028 * nz[..., None]); ax = np.abs(x); ex = abs(ec[0])
        def mixc(m, c): global col; col = col * (1 - m[..., None]) + np.array(c) * m[..., None]
        fz = np.clip((z - ctr[2] - .03) / .04, 0, 1); ell = lambda cx, cy, rx, ry: np.exp(-(((ax - cx) / rx) ** 2 + ((y - cy) / ry) ** 2))
        mixc(.30 * ell(.036, ec[1] - .04, .024, .02) * fz, [205, 110, 95]); mixc(.35 * ell(0, ec[1] - .042, .017, .013) * fz, [200, 105, 90]); mixc(.30 * ell(ex, ec[1] - .004, .02, .012) * fz, [150, 95, 85])
        lm = np.array(Image.open(f'{D}/textures/mpfb_lips.jpg').convert('L').resize((N, N))) / 255.; mixc(np.clip(lm, 0, 1) * (.55 if si == 0 else .85), [176, 92, 86] if si == 0 else [178, 66, 72])
        bx_ = (ax - ex) / .021; by = (y - (ec[1] + .0215 - .004 * np.clip(bx_, -1, 1.3) ** 2 + .002 * bx_)) / (.0042 if si == 0 else .003); brow = np.exp(-by ** 2) * (np.abs(bx_ - .05) < 1.12) * np.clip(1.6 + rg.normal(size=(N, N)) * .55, 0, 1.2); mixc(np.clip(brow, 0, .9) * fz, [52, 38, 30])
        if si == 0: jaw = np.clip((ec[1] - .052 - y) / .02, 0, 1) * np.clip((y - (ec[1] - .135)) / .02, 0, 1) * np.clip((z - ctr[2] + .02) / .04, 0, 1) * (1 - np.clip(lm * 2, 0, 1)); mixc(jaw * np.clip(.34 + .22 * rg.normal(size=(N, N)), 0, .75), [70, 56, 50])
        ix = nd.distance_transform_edt(~cov, return_indices=True)[1]; col = col[ix[0], ix[1]]
        tx = np.zeros((N + 128, N, 3)); tx[:N] = col; yy_, xx = np.mgrid[0:128, 0:128]; rr = np.hypot(xx - 63.5, yy_ - 63.5) / 59; an = np.arctan2(yy_ - 63.5, xx - 63.5); eye = np.full((128, 128, 3), [226, 220, 214.]); ir = rr < .47; eye[ir] = (np.array([92, 62, 38]) * (.75 + .35 * np.sin(an * 37 + 3 * np.sin(an * 11))[..., None] * .5 + .5 * rr[..., None]))[ir]; eye[(rr > .41) & ir] *= .5; eye[rr < .19] = 8; eye[np.hypot(xx - 74, yy_ - 50) < 4] = 250; tx[N:, :128] = eye
        Image.fromarray(tx.clip(0, 255).astype('uint8')).save(f'{OUT}/assets/skin_{s["sex"]}.webp', quality=88)
hj = json.dumps(dict(people=people, arrays=arrs)).encode(); hj += b' ' * (-len(hj) % 4); raw = gzip.compress(struct.pack('<I', len(hj)) + hj + bytes(blob), 9); json.dump({'b64': base64.b64encode(raw).decode()}, open(f'{OUT}/data/people.json', 'w')); print('KB', len(raw) >> 10)
