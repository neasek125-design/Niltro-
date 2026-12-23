"""NEITHER - parametric sneaker generator (units: 1 = 100 mm, x heel->toe, y lateral, z up).

The upper is one lofted surface between two closed loops (feather line and opening).
Every panel is that same surface, trimmed by a signed-distance field and thickened,
which is why the parts nest perfectly and can be pulled apart in the exploded view.
"""
import numpy as np
from scipy.interpolate import CubicSpline, RegularGridInterpolator, PchipInterpolator

ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
nrm = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)

# ------------------------------------------------------------------ silhouettes
BASE = dict(
    stack=[(-.2, .50), (.3, .50), (1.1, .43), (2.1, .33), (2.8, .27), (3.2, .27)],
    ground_heel=.10, ground_toe=.21, gap=.105, gap_end=1.62, split=.40, tail=.13, flare=.075,
    hts=[.80, .70, .55, .50, .60, .70, .58, .47, .41, .39, .38], bulk=1.0, collar=0.0,
    lug=.045, lug_period=.112, panels='runner', rows=6, bow=True, strap=False, rim=.05, sculpt='sweep', plate=True)
VARIANTS = {
    'interval': {},
    'idle': dict(stack=[(-.2, .36), (.3, .36), (1.1, .33), (2.1, .285), (2.8, .245), (3.2, .24)], ground_heel=.04, ground_toe=.12,
                 gap=.045, gap_end=1.25, split=.36, tail=.0, flare=.035, hts=[.72, .66, .55, .52, .62, .68, .57, .46, .39, .36, .35],
                 lug=.022, lug_period=.085, panels='court', rows=7, rim=.07, sculpt='cup', plate=False, bulk=1.06),
    'apogee': dict(stack=[(-.2, .44), (.3, .44), (1.1, .39), (2.1, .32), (2.8, .24), (3.2, .23)], ground_heel=.07, ground_toe=.16,
                   gap=.085, gap_end=1.5, split=.38, tail=.06, flare=.05, hts=[1.30, 1.24, 1.12, 1.10, 1.16, 1.06, .74, .50, .42, .39, .38],
                   panels='high', rows=8, strap=True, sculpt='sweep', bulk=1.05, collar=1.0),
    'scree': dict(stack=[(-.2, .56), (.3, .56), (1.1, .50), (2.1, .40), (2.8, .285), (3.2, .27)], ground_heel=.15, ground_toe=.27,
                  gap=.12, gap_end=1.7, split=.42, tail=.20, flare=.11, lug=.085, lip=.066, lug_period=.165, panels='trail', rows=6,
                  sculpt='rib', bulk=1.05, bow=False),
}

# feather line (x, y) and opening (x, y) at matching stations, heel -> lateral -> toe
BL = [(.05, .0), (.115, .20), (.34, .315), (.75, .335), (1.2, .355), (1.68, .455), (2.08, .495), (2.42, .445), (2.68, .30), (2.82, .13), (2.865, -.05)]
BM = [(2.83, -.20), (2.70, -.335), (2.45, -.43), (2.1, -.455), (1.7, -.40), (1.22, -.285), (.75, -.275), (.34, -.275), (.115, -.185)]
TL = [(.12, .0), (.19, .135), (.42, .215), (.78, .225), (1.12, .195), (1.38, .165), (1.68, .145), (1.88, .118), (1.985, .075), (2.02, .03), (2.03, -.015)]
TM = [(2.02, -.055), (1.985, -.098), (1.88, -.138), (1.68, -.16), (1.38, -.17), (1.12, -.19), (.78, -.21), (.42, -.205), (.19, -.13)]
#        a1    b1    a2    b2     bezier handles: bottom out/up, top out/up
HL = [(.075, .26, -.02, -.24), (.075, .25, -.01, -.23), (.06, .22, .01, -.17), (.045, .20, .03, -.14), (.045, .19, .07, -.13), (.06, .17, .13, -.10),
      (.06, .17, .20, -.035), (.055, .19, .27, .00), (.05, .22, .36, .00), (.05, .25, .42, .00), (.05, .26, .45, .00)]
HM = [(.05, .25, .42, .0), (.05, .22, .36, .0), (.05, .18, .27, .0), (.05, .15, .20, -.035), (.035, .16, .13, -.10), (.02, .19, .07, -.13),
      (.03, .20, .03, -.14), (.055, .22, .01, -.17), (.07, .25, -.01, -.23)]


def split(uv, F, f, L):
    """Insert the iso-line f=L into a triangle mesh. uv: (n,k) attributes, f: (n,)"""
    s = f - L
    s = np.where(np.abs(s) < 1e-7, 0, s)
    sg = np.sign(s)
    t = sg[F]
    cross = (t.max(1) > 0) & (t.min(1) < 0)
    keep, C = F[~cross], F[cross]
    if len(C) == 0:
        return uv, F, f
    cache, nuv, nf, out = {}, [uv], [f], [keep]
    new_u, new_f = [], []
    n0 = len(uv)

    def mid(a, b):
        k = (a, b) if a < b else (b, a)
        if k not in cache:
            w = s[a] / (s[a] - s[b])
            cache[k] = n0 + len(new_u)
            new_u.append(uv[a] * (1 - w) + uv[b] * w)
            new_f.append(L)
        return cache[k]
    T = []
    for tri in C.tolist():
        q = [sg[i] for i in tri]
        if 0 in q:
            k = q.index(0)
            a, b, c = tri[k], tri[(k + 1) % 3], tri[(k + 2) % 3]
            m = mid(b, c)
            T += [(a, b, m), (a, m, c)]
        else:
            k = next(i for i in range(3) if q[i] != q[(i + 1) % 3] and q[i] != q[(i + 2) % 3])
            a, b, c = tri[k], tri[(k + 1) % 3], tri[(k + 2) % 3]
            m, n = mid(a, b), mid(a, c)
            T += [(a, m, n), (m, b, c), (m, c, n)]
    return np.vstack([uv, np.array(new_u)]), np.vstack([keep, np.array(T, int)]), np.concatenate([f, np.array(new_f)])


def grid(us, vs):
    U, V = np.meshgrid(us, vs, indexing='ij')
    n, m = U.shape
    i = np.arange(n * m).reshape(n, m)
    a, b, c, d = i[:-1, :-1].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(), i[:-1, 1:].ravel()
    return np.c_[U.ravel(), V.ravel()], np.vstack([np.c_[a, b, c], np.c_[a, c, d]])


def contour_chains(F, f, L):
    on = np.abs(f - L) < 1e-9
    adj = {}
    for tri in F[(on[F].sum(1) == 2)].tolist():
        a, b = [i for i in tri if on[i]]
        adj.setdefault(a, set()).add(b)
        adj.setdefault(b, set()).add(a)
    chains, seen = [], set()
    for start in sorted(adj, key=lambda k: len(adj[k])):
        if start in seen:
            continue
        ch, cur = [start], start
        seen.add(start)
        while True:
            nx = [k for k in adj[cur] if k not in seen]
            if not nx:
                break
            cur = nx[0]
            seen.add(cur)
            ch.append(cur)
        if len(ch) > 5:
            chains.append(ch)
    return chains


def sweep(P, w, h, up, k=10, taper=0.0, closed=False):
    """ribbon tube along points P with reference up-vectors"""
    P = np.asarray(P, float)
    T = nrm(np.gradient(P, axis=0))
    up = np.broadcast_to(np.asarray(up, float), P.shape)
    S = nrm(np.cross(up, T))
    N = nrm(np.cross(T, S))
    a = np.linspace(0, 2 * np.pi, k, endpoint=False)
    ca, sa = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .6, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .6
    w, h = np.broadcast_to(w, len(P)), np.broadcast_to(h, len(P))
    V = P[:, None] + S[:, None] * (ca * 1)[None, :, None] * w[:, None, None] + N[:, None] * sa[None, :, None] * h[:, None, None]
    n = len(P)
    i = np.arange(n * k).reshape(n, k)
    j = np.roll(i, -1, 1)
    F = np.vstack([np.c_[i[:-1].ravel(), j[:-1].ravel(), j[1:].ravel()], np.c_[i[:-1].ravel(), j[1:].ravel(), i[1:].ravel()]])
    V = V.reshape(-1, 3)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    uv = np.c_[np.repeat(L, k), np.tile(np.abs(np.linspace(-1, 1, k)) * w.mean() * 2, n)]
    c0, c1 = len(V), len(V) + 1
    V = np.vstack([V, P[0], P[-1]])
    uv = np.vstack([uv, uv[0], uv[-1]])
    F = np.vstack([F, np.c_[np.full(k, c0), j[0], i[0]], np.c_[np.full(k, c1), i[-1], j[-1]]])
    return V, F, uv


def spl(P, n):
    P = np.asarray(P, float)
    t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1) ** .7)]
    return CubicSpline(t, P)(np.linspace(0, t[-1], n))


class Shoe:
    def __init__(s, name='interval', q=1.0):
        s.p = {**BASE, **VARIANTS[name]}
        s.name, s.q, s.parts = name, q, {}
        p = s.p
        s.stack = PchipInterpolator(*zip(*p['stack']))
        s.zb = lambda x: p['ground_toe'] * ss(1.75, 3.0, x) ** 1.35 * 1.25 + p['ground_heel'] * (1 - ss(-.12, .62, x)) ** 1.6
        s.zf = lambda x: s.zb(x) + s.stack(x)
        s.last()

    def add(s, name, V, F, uv, zone=None):
        s.parts.setdefault(name, []).append((np.asarray(V), np.asarray(F), np.asarray(uv), zone or name))

    # ---------------------------------------------------------------- the last
    def last(s):
        p = s.p
        B, T, H = np.array(BL + BM), np.array(TL + TM), np.array(HL + HM)
        B[:, 1] *= p['bulk']
        hts = np.array(p['hts'] + p['hts'][-2:0:-1])
        uk = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.vstack([B, B[:1]]), axis=0), axis=1))]
        uk /= uk[-1]
        per = lambda a: CubicSpline(uk, np.vstack([a, a[:1]]), bc_type='periodic')
        s.uk = uk
        if p['collar']:                              # high-top: carry the opening up around the ankle
            T = T.copy()
            hi = np.r_[[1, 1, 1, 1, .9, .55, .1], np.zeros(7), [.1, .55, .9, 1, 1, 1]]
            T[:, 0] += hi * np.r_[[.0, .0, .02, .02, -.04, -.10], np.zeros(9), [-.10, -.04, .02, .02, .0]]
            T[:, 1] *= 1 + .12 * hi
        zf = s.zf(B[:, 0])
        Tz = s.zf(T[:, 0]) + hts
        nu, nv = 720, 110
        u = np.linspace(-.1, 1.1, nu)
        b, t, h = per(B)(u % 1), per(np.c_[T, Tz])(u % 1), per(H)(u % 1)
        s.Bxy, s.Txyz = per(B), per(np.c_[T, Tz])
        db, dt = per(B)(u % 1, 1), per(T)(u % 1, 1)
        s.outB = lambda uu: nrm(np.c_[-per(B)(uu % 1, 1)[:, 1], per(B)(uu % 1, 1)[:, 0]])
        ob, ot = nrm(np.c_[-db[:, 1], db[:, 0]]), nrm(np.c_[-dt[:, 1], dt[:, 0]])
        P0 = np.c_[b, s.zf(b[:, 0]) - .05]
        P3 = t
        hs = np.clip((P3[:, 2] - P0[:, 2]) / .62, .9, 2.2)
        P1 = P0 + np.c_[ob * h[:, :1] * .62, h[:, 1] * 1.12 * np.sqrt(hs)]
        P2 = P3 + np.c_[ot * h[:, 2:3], h[:, 3] * hs]
        v = np.linspace(0, 1, nv)[None, :, None]
        S = P0[:, None] * (1 - v) ** 3 + 3 * P1[:, None] * v * (1 - v) ** 2 + 3 * P2[:, None] * v * v * (1 - v) + P3[:, None] * v ** 3
        s.gu, s.gv = u, v.ravel()

        def frame(S):
            Su, Sv = np.gradient(S, u, axis=0), np.gradient(S, s.gv, axis=1)
            return Su, Sv, nrm(np.cross(Su, Sv))
        Su, Sv, N = frame(S)
        if N[int(nu * .3), 40, 1] < 0:
            N = -N
        s.flip = N[int(nu * .3), 40] @ np.cross(Su, Sv)[int(nu * .3), 40] < 0
        seg = np.linalg.norm(np.diff(S, axis=1), axis=2)
        db_ = np.concatenate([np.zeros((nu, 1)), np.cumsum(seg, 1)], 1)
        dt_ = db_[:, -1:] - db_
        # padded collar, vamp creases, flex
        X, Y, Z = S[..., 0], S[..., 1], S[..., 2]
        coll = 1 - ss(.95, 1.25, X)
        puff = .034 * coll * np.exp(-((dt_ - .10) / .085) ** 2)
        crease = (.0055 * np.sin((X - 1.9 + .25 * np.abs(Y)) * 46) * np.exp(-((X - 2.12) / .16) ** 2) * ss(.12, .3, db_))
        rng = np.random.default_rng(3)
        nz = sum(np.sin(X * a + Y * b_ + Z * c + d) for a, b_, c, d in rng.normal(0, 9, (7, 4))) * .0011
        S = S + N * (puff + crease + nz)[..., None]
        Su, Sv, N2 = frame(S)
        N = N2 * np.sign(np.sum(N2 * N, -1, keepdims=True))
        s.G = dict(S=S, N=N, db=db_, dt=dt_, X=S[..., 0], Y=S[..., 1], Z=S[..., 2])
        s.G['h'] = s.G['Z'] - s.zf(s.G['X'])
        s.metric = (np.sum(Su * Su, -1), np.sum(Su * Sv, -1), np.sum(Sv * Sv, -1))
        ul = np.linalg.norm(np.diff(S[:, 40], axis=0), axis=1).sum() / (u[-1] - u[0])
        s.ulen = ul
        def interp(a):
            g = RegularGridInterpolator((u, s.gv), a, bounds_error=False, fill_value=None)
            return lambda q: g(np.c_[(np.asarray(q)[:, 0] + .05) % 1 - .05, np.clip(np.asarray(q)[:, 1], 0, 1)])
        s.I = interp
        s.iS, s.iN, s.idb = s.I(S), s.I(N), s.I(db_)
        s.halfway = uk[10]

    def sdf(s, f):
        fu, fv = np.gradient(f, s.gu, axis=0), np.gradient(f, s.gv, axis=1)
        E, Fm, Gm = s.metric
        det = np.maximum(E * Gm - Fm * Fm, 1e-9)
        g2 = (Gm * fu * fu - 2 * Fm * fu * fv + E * fv * fv) / det
        return f / np.sqrt(np.maximum(g2, .05))

    def surf(s, uv, off):
        return s.iS(uv) + s.iN(uv) * np.asarray(off)[:, None]

    def puv(s, uv):                                  # physical UVs, 1 unit = 100 mm
        return np.c_[uv[:, 0] * s.ulen, s.idb(uv)]

    # ---------------------------------------------------------------- panels
    def panel(s, name, f, t=.02, o0=0.0, r=.022, stitch=(.034,), u0=None, res=(230, 44), norm=True, back=True, zone=None, st_zone='stitch', vr=(0, 1)):
        if norm:
            f = s.sdf(f)
        # put the parametric seam where the panel is absent (toe panels -> seam at heel; heel panels -> seam at toe)
        a, b = (0., 1.) if u0 is None else u0
        uv, F = grid(np.linspace(a, b, int(res[0] * s.q)), np.linspace(*vr, int(res[1] * s.q)))
        fv = s.I(f)(uv)
        for L in [0, r * .12, r * .4, r] + list(stitch):
            uv, F, fv = split(uv, F, fv, L)
        F = F[(fv[F].min(1) >= -1e-9)]
        for L in stitch:
            s.stitch(uv, F, fv, L, o0 + t, st_zone, name)
        k = np.clip(fv / r, 0, 1)
        off = o0 + t * np.sqrt(np.maximum(1 - (1 - k) ** 2, 0)) - .002 * (k <= 0)
        used, inv = np.unique(F, return_inverse=True)
        uv, off, F = uv[used], off[used], inv.reshape(-1, 3)
        V = s.surf(uv, off)
        if s.flip:
            F = F[:, ::-1]
        s.add(name, V, F, s.puv(uv), zone)
        if back:
            s.add(name, s.surf(uv, np.full(len(uv), o0 - .003)), F[:, ::-1], s.puv(uv), zone)
        return f

    def stitch(s, uv, F, f, L, off, zone, part, pitch=.034, ln=.0235, rad=.0052):
        for ch in contour_chains(F, f, L):
            P, N = s.surf(uv[ch], np.full(len(ch), off + .001)), s.iN(uv[ch])
            d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
            if d[-1] < .15:
                continue
            n = int(d[-1] / pitch)
            c = (np.arange(n) + .5) * pitch
            at = lambda q, A: np.stack([np.interp(q, d, A[:, i]) for i in range(3)], 1)
            A, Bp, M, Nn = at(c - ln / 2, P), at(c + ln / 2, P), at(c, P), nrm(at(c, N))
            sd = nrm(np.cross(Nn, Bp - A))
            # diamond-section stitch: 2 end points + 4 middle, cheap and convincing at any distance
            tw = sd * rad * .55
            Q = np.stack([A - Nn * rad - tw, A * .7 + M * .3 + Nn * rad * .55 + sd * rad - tw * .5, A * .7 + M * .3 + Nn * rad * .55 - sd * rad - tw * .5,
                          Bp * .7 + M * .3 + Nn * rad * .55 + sd * rad + tw * .5, Bp * .7 + M * .3 + Nn * rad * .55 - sd * rad + tw * .5, Bp - Nn * rad + tw, M + Nn * rad * 1.15], 1)
            fc = np.array([(0, 1, 2), (1, 6, 2), (1, 3, 6), (2, 6, 4), (3, 4, 6), (3, 5, 4), (0, 3, 1), (0, 5, 3), (0, 2, 4), (0, 4, 5)])
            FF = (fc[None] + np.arange(n)[:, None, None] * 7).reshape(-1, 3)
            s.add(part, Q.reshape(-1, 3), FF, np.zeros((n * 7, 2)), zone)

    # ---------------------------------------------------------------- soles
    def loft(s, name, zlo, zhi, dlo, dhi, r=.03, sculpt=None, n=(260, 26), cup=0., inset=0., zone=None, capn=5, lat=None):
        u = np.linspace(0, 1, int(n[0] * s.q))
        out, base = s.outB(u), s.Bxy(u)
        t = (1 - np.cos(np.linspace(0, np.pi, int(n[1] * max(s.q, .8))))) / 2
        xy0 = base
        rows, uvs = [], []
        H = zhi(xy0[:, 0]) - zlo(xy0[:, 0])
        per = np.r_[0, np.cumsum(np.linalg.norm(np.diff(base, axis=0), axis=1))]
        for tt in t:
            de = np.minimum(tt, 1 - tt) * H
            rr = np.minimum(r, H * .5)
            ins = rr * (1 - np.sqrt(np.maximum(1 - (1 - np.clip(de / rr, 0, 1)) ** 2, 0)))
            d = dlo(xy0[:, 0]) * (1 - tt) + dhi(xy0[:, 0]) * tt - ins - inset
            if sculpt:
                d = d + sculpt(u, tt, xy0[:, 0], H) * np.clip(de / rr, 0, 1)
            q = xy0 + out * d[:, None]
            z = zlo(q[:, 0]) * (1 - tt) + zhi(q[:, 0]) * tt
            rows.append(np.c_[q, z])
            uvs.append(np.c_[per, z])
        spine = np.c_[np.clip(base[:, 0], .33, 2.42), np.interp(np.clip(base[:, 0], .33, 2.42), [.3, 1.2, 2.0, 2.45], [.02, .035, .02, -.02])]

        def cap(edge, zfn, dz):
            res = []
            for k in (np.linspace(0, 1, capn + 1)[1:]) ** .8:
                q = edge[:, :2] * (1 - k) + spine * k
                res.append(np.c_[q, zfn(q[:, 0]) + dz])
            return res
        bot = cap(rows[0], zlo, 0)[::-1]
        if cup:
            e = rows[-1]
            q = e[:, :2] - out * .035
            i1, i2 = np.c_[q, zhi(q[:, 0]) - .004], np.c_[q - out * .012, zhi(q[:, 0]) - cup]
            top = [i1, i2] + cap(i2, zhi, -cup)
        else:
            top = cap(rows[-1], zhi, 0)
        allr = bot + rows + top
        R = np.stack(allr, 1)
        nn, m = R.shape[:2]
        UV = np.stack([np.c_[a[:, 0], a[:, 1]] for a in bot] + uvs + [np.c_[a[:, 0], a[:, 1]] for a in top], 1)
        _, F = grid(np.arange(nn), np.arange(m))
        # orientation: outward
        V = R.reshape(-1, 3)
        mid = len(bot) + len(rows) // 2
        i = (nn // 4) * m + mid
        nml = np.cross(V[i + m] - V[i], V[i + 1] - V[i])
        if nml[1] < 0:
            F = F[:, ::-1]
        s.add(name, V, F, UV.reshape(-1, 2), zone)
        return rows

    def print_field(s, x, y):
        """fingerprint phase: two whorls (heel, ball) flowing into one another"""
        wob = .035 * np.sin(3.1 * x + 1.3) + .03 * np.sin(5.3 * y + 2.1 * x) + .012 * np.sin(11 * x - 7 * y)
        d1 = np.sqrt(((x - 2.02) * .80) ** 2 + ((y - .03) * 1.32) ** 2 + .0006)
        d2 = np.sqrt(((x - .52) * .86) ** 2 + ((y + .0) * 1.28) ** 2 + .0006)
        k = .16
        d = -k * np.log(np.exp(-d1 / k) + np.exp(-d2 / k))
        return d + wob

    def tread(s):
        p = s.p
        us, ws = np.linspace(0, 1, int(520 * s.q ** 1.35)), np.linspace(0, 1, int(70 * s.q ** 1.25))
        uv, F = grid(us, ws)
        base, out = s.Bxy(uv[:, 0]), s.outB(uv[:, 0])
        edge = base + out * (p['flare'] * .5 - .015)
        edge[:, 0] -= p['tail'] * .55 * (1 - ss(.0, .5, base[:, 0]))
        sp = np.c_[np.clip(base[:, 0], .33, 2.42), np.interp(np.clip(base[:, 0], .33, 2.42), [.3, 1.2, 2.0, 2.45], [.02, .035, .02, -.02])]
        w = uv[:, 1:2]
        xy = edge * (1 - w) + sp * w
        x, y = xy.T
        per = p['lug_period']
        D = s.print_field(x, y) / per
        tri = np.abs((D % 1) - .5) * 2                # 0..1 triangle wave
        f = (tri - .36) * per * .5
        f = np.minimum(f, w[:, 0] * .5 + .001)
        if p['panels'] == 'trail':
            f = np.minimum(f, (np.abs(((y * 1.0 + .35 * np.abs(x - 1.3)) / .30) % 1 - .5) * 2 - .16) * .15)
        for xc, sl in ((1.62, .22), (1.84, .18), (2.06, .10), (2.28, 0)):       # flex grooves
            f = np.minimum(f, np.abs(x - xc + sl * y * y * 2) - .016)
        attr = np.c_[xy, w]
        r = .014
        for L in (0, .004, r):
            attr, F, f = split(attr, F, f, L)
        F = F[f[F].min(1) >= -1e-9]
        used, inv = np.unique(F, return_inverse=True)
        attr, f, F = attr[used], f[used], inv.reshape(-1, 3)
        k = np.clip(f / r, 0, 1)
        z = s.zb(attr[:, 0]) + p['lug'] - (p['lug'] + .004) * np.sqrt(np.maximum(1 - (1 - k) ** 2, 0)) + .004
        V = np.c_[attr[:, :2], z]
        n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
        F = np.where((n[:, 2:] > 0), F[:, ::-1], F)
        s.add('outsole', V, F, attr[:, :2], 'outsole')

    def soles(s):
        p = s.p
        g = lambda x: p['gap'] * (1 - ss(.75, p['gap_end'], x)) + .006
        lug = p['lug']
        zm = lambda x: s.zb(x) + lug + (s.stack(x) - lug) * p['split']
        tail = lambda x, k: p['tail'] * k * (1 - ss(-.05, .55, x))
        fl = p['flare']
        kind = p['sculpt']
        lat = lambda u: np.where(u < s.halfway, 1., .75)

        def sc_low(u, t, x, H):
            if kind == 'cup':
                return -.008 * np.exp(-((t - .55) / .05) ** 2)
            if kind == 'rib':
                return .018 * np.cos(x * 34 + t * 2.0) * ss(.0, .3, t) * (1 - ss(.8, 1, t))
            return -.016 * (.5 + .5 * np.cos(u * 420)) * (1 - ss(.55, 1.15, x)) * np.sin(np.pi * t) ** 1.5

        def sc_up(u, t, x, H):
            if kind == 'cup':
                return -.010 * np.exp(-((t - .74) / .028) ** 2) - .006 * np.exp(-((t - .2) / .03) ** 2)
            c1 = .22 + .55 * ss(.2, 2.5, x)
            c2 = .80 - .52 * ss(.5, 2.3, x)
            v = -.026 * np.exp(-((t - c1) / .075) ** 2) * ss(.1, .5, x) * (1 - ss(2.0, 2.6, x))
            v += -.020 * np.exp(-((t - c2) / .055) ** 2) * ss(.4, .9, x) * (1 - ss(1.9, 2.4, x))
            v += .022 * np.exp(-((t - .5) / .3) ** 2) * (1 - ss(.2, .9, x))
            if kind == 'rib':
                v += .012 * np.cos(x * 30 - t * 5) * ss(1.5, 1.9, x)
            return v
        s.loft('outsole', lambda x: s.zb(x) + lug * .72, lambda x: s.zb(x) + lug + .022,
               lambda x: fl * .55 + tail(x, .62), lambda x: fl * .6 + tail(x, .72), r=.012, n=(220, 6), zone='outsole')
        s.tread()
        s.loft('midsole_low', lambda x: s.zb(x) + lug + .015, zm, lambda x: fl * .62 + tail(x, .75), lambda x: fl * .95 + tail(x, 1.0),
               r=.04, sculpt=sc_low, n=(330, 20), zone='midsole2')
        s.loft('midsole_up', lambda x: zm(x) + g(x), lambda x: s.zf(x) + p['rim'] + .035 * (1 - ss(.0, .7, x)) + .012 * ss(2.45, 2.8, x),
               lambda x: fl * .95 + tail(x, .85) * .8, lambda x: p.get('lip', .046) + 0 * x + tail(x, .12), r=.038, sculpt=sc_up, n=(260, 32), cup=.09, zone='midsole')
        if p['plate']:
            s.loft('plate', lambda x: zm(x) + g(x) * .5 - .012, lambda x: zm(x) + g(x) * .5 + .010,
                   lambda x: fl * .4 + tail(x, 1.45), lambda x: fl * .4 + tail(x, 1.45), r=.01, n=(220, 5), zone='plate',
                   inset=0.0)
        else:
            s.loft('plate', lambda x: zm(x) - .005, lambda x: zm(x) + g(x) + .005, lambda x: fl * .2 - .004 * 0 + tail(x, .5), lambda x: fl * .2 + 0 * x, r=.01, n=(220, 5), zone='plate')

    # ---------------------------------------------------------------- upper
    def upper(s):
        G, p = s.G, s.p
        X, Y, h, dt, db = G['X'], G['Y'], G['h'], G['dt'], G['db']
        kind = p['panels']
        uv, F = grid(np.linspace(0, 1, int(230 * s.q)), np.linspace(0, 1, int(46 * s.q)))
        if s.flip:
            F = F[:, ::-1]
        s.add('upper', s.surf(uv, np.zeros(len(uv))), F, s.puv(uv), 'upper')
        fb = F[:, ::-1]
        toe_u, heel_u = (0., 1.), (s.halfway - 1, s.halfway)
        blade = lambda x0, h0, x1, h1, w0, w1, bend=0.: (lambda tt, dd: (w0 + (w1 - w0) * np.clip(tt, 0, 1)) - np.abs(dd + bend * np.sin(np.pi * np.clip(tt, 0, 1))))(
            ((X - x0) * (x1 - x0) + (h - h0) * (h1 - h0)) / ((x1 - x0) ** 2 + (h1 - h0) ** 2),
            ((X - x0) * (h1 - h0) - (h - h0) * (x1 - x0)) / np.hypot(x1 - x0, h1 - h0))
        throat = lambda w, x0: np.minimum(w - dt, X - x0)
        if kind == 'runner':
            toe = np.where(X > 1.2, .0 + .36 * ss(1.35, 2.72, X), 0) - h
            s.panel('overlay', np.minimum(toe, X - 1.38), t=.016, zone='overlay')
            fing = sum(np.exp(-((X - xc - .22 * (h - .3)) / .052) ** 2) for xc in (1.40, 1.66))
            s.panel('eyestay', throat(.115 + .20 * np.clip(fing, 0, 1), 1.10 + .25 * (dt - .06)), t=.019, o0=.004)
            s.panel('counter', np.minimum(.60 - .75 * np.clip(h, 0, 1) ** 1.6 - X, .50 - h), t=.034, u0=heel_u, r=.034, stitch=())
            m = np.minimum(blade(.62, -.10, 1.22, .66, .115, .050, .05), dt - .10)
            m = np.minimum(m, np.abs(blade(.62, -.10, 1.22, .66, 0, 0, .05) * 0 + (h - .235 - .10 * (X - .9))) - .013)
            s.panel('mark', m, t=.015, o0=.003, u0=heel_u, stitch=(), r=.014)
        elif kind == 'court':
            toe = np.minimum(X - (2.36 - .55 * np.abs(Y) ** 1.2), 9)
            s.panel('overlay', np.maximum(np.where(X > 1.8, .10 - h, -9), np.minimum(toe - .02, .30 - h)), t=.015, zone='overlay', stitch=(.03, .052))
            s.panel('eyestay', np.maximum(throat(.155, 1.06 + .3 * (dt - .06)), np.minimum(.055 + dt * 0 - np.abs(dt - .055) * .9, 1.25 - X)), t=.017, o0=.002, stitch=(.03, .05), u0=toe_u)
            s.panel('counter', np.minimum(.56 + .10 * np.sin(h * 7) - X, .40 - h), t=.017, u0=heel_u, r=.02, stitch=(.03, .052))
            m = np.minimum(blade(.86, -.10, 1.18, .60, .105, .085), dt - .16)
            m = np.minimum(m, np.abs(h - .24 - .06 * (X - 1.0)) - .012)
            s.panel('mark', m, t=.013, o0=.0, u0=heel_u, stitch=(.022,), r=.014)
        elif kind == 'high':
            toe = np.where(X > 1.2, .07 + .27 * ss(1.75, 2.70, X), 0) - h
            s.panel('overlay', np.minimum(toe, X - 1.30), t=.017, zone='overlay', stitch=(.03, .052))
            s.panel('eyestay', throat(.13 + .05 * ss(.7, 1.1, h), .93 + .22 * (dt - .06) + .15 * (h > .8)), t=.018, o0=.004, stitch=(.03,))
            s.panel('counter', np.minimum(.66 - .42 * np.clip(h, 0, 2) ** 1.4 - X, .72 - h), t=.024, u0=heel_u, r=.026, stitch=(.034, .056))
            m = np.minimum(blade(.70, -.10, 1.20, .78, .12, .07, .04), dt - .16)
            m = np.minimum(m, np.abs(h - .30 - .10 * (X - .9)) - .013)
            s.panel('mark', m, t=.015, o0=.003, u0=heel_u, stitch=(.024,), r=.014)
        elif kind == 'trail':
            w = .14 + .05 * np.sin(X * 5 + 1.0) + .22 * ss(1.95, 2.72, X)
            s.panel('overlay', w - h, t=.030, zone='overlay', u0=heel_u, r=.032, stitch=())
            fing = sum(np.exp(-((X - xc - .30 * (h - .3)) / .045) ** 2) for xc in (1.30, 1.52, 1.74))
            s.panel('eyestay', throat(.10 + .34 * np.clip(fing, 0, 1), 1.12 + .2 * (dt - .06)), t=.017, o0=.004, stitch=(.028,))
            s.panel('counter', np.minimum(.50 - .55 * np.clip(h, 0, 1) ** 1.5 - X, .62 - h), t=.040, o0=.006, u0=heel_u, r=.036, stitch=())
            m = np.minimum(blade(.66, -.10, 1.10, .62, .10, .055, .05), np.minimum(dt - .12, h - .20))
            m = np.minimum(m, np.abs(h - .30 - .10 * (X - .9)) - .012)
            s.panel('mark', m, t=.014, o0=.003, u0=heel_u, stitch=(), r=.014)

        # perforations on the toe box (leather models): dark punched discs
        if kind in ('court', 'high'):
            pts = []
            for i, x in enumerate(np.arange(2.10, 2.44 if kind == 'court' else 2.36, .062)):
                for y in np.arange(-.21, .22, .062) + (i % 2) * .031:
                    if abs(y + .01) < .24 - .25 * abs(x - 2.22):
                        pts.append((x, y))
            fine = np.stack([X.ravel(), Y.ravel()], 1)
            mask = (dt.ravel() > .05) & (h.ravel() > .18) & (X.ravel() > 2.0)
            from scipy.spatial import cKDTree
            uu, vv = np.meshgrid(s.gu, s.gv, indexing='ij')
            UVg = np.c_[uu.ravel(), vv.ravel()][mask]
            _, idx = cKDTree(fine[mask]).query(pts)
            c, n = s.iS(UVg[idx]), s.iN(UVg[idx])
            a = np.linspace(0, 2 * np.pi, 10, endpoint=False)
            tx = nrm(np.cross(n, [0, 1, 0]))
            ty = np.cross(n, tx)
            V = c[:, None] + n[:, None] * .0022 + (tx[:, None] * np.cos(a)[None, :, None] + ty[:, None] * np.sin(a)[None, :, None]) * .0095
            F = np.array([(0, i, i + 1) for i in range(1, 9)])
            s.add('upper', V.reshape(-1, 3), (F[None] + np.arange(len(V))[:, None, None] * 10).reshape(-1, 3), np.zeros((len(V) * 10, 2)), 'perf')

    def lining(s):
        p = s.p
        us = np.linspace(0, 1, int(230 * s.q))
        n_roll, n_in = 9, 18
        S1, N1 = s.iS(np.c_[us, np.ones_like(us)]), s.iN(np.c_[us, np.ones_like(us)])
        Tn = nrm(S1 - s.iS(np.c_[us, np.full_like(us, .96)]))
        x = S1[:, 0]
        thick = .035 + .075 * (1 - ss(.9, 1.3, x)) + .02 * p['collar'] * (1 - ss(.8, 1.2, x))
        rows, d = [], 0
        for a in np.linspace(0, np.pi, n_roll):
            c = S1 - N1 * (thick / 2)[:, None]
            rows.append(c + N1 * (np.cos(a) * thick / 2)[:, None] + Tn * (np.sin(a) * thick * .62)[:, None])
        for v in np.linspace(.96, .05, n_in):
            pad = thick * (.55 + .45 * ss(.45, .9, v)) if True else thick
            q = np.c_[us, np.full_like(us, v)]
            rows.append(s.iS(q) - s.iN(q) * pad[:, None])
        R = np.stack(rows, 1)
        seg = np.concatenate([np.zeros((len(us), 1)), np.cumsum(np.linalg.norm(np.diff(R, axis=1), axis=2), 1)], 1)
        UV = np.stack([np.repeat(us[:, None] * s.ulen, R.shape[1], 1), seg], -1)
        _, F = grid(np.arange(R.shape[0]), np.arange(R.shape[1]))
        if s.flip:
            F = F[:, ::-1]
        s.add('lining', R.reshape(-1, 3), F, UV.reshape(-1, 2), 'lining')
        # insole
        e = s.Bxy(us) - s.outB(us) * .05
        sp = np.c_[np.clip(e[:, 0], .33, 2.42), np.full(len(us), .02)]
        rr = []
        for k, dz in ((-.02, -.05), (0, .0), (.06, .02), (.25, .02), (.5, .012), (.75, .008), (1, .006)):
            q = e * (1 - k) + sp * k
            rr.append(np.c_[q, s.zf(q[:, 0]) - .012 + dz])
        R = np.stack(rr, 1)
        _, F = grid(np.arange(R.shape[0]), np.arange(R.shape[1]))
        n = np.cross(R[1, 3] - R[0, 3], R[0, 4] - R[0, 3])
        if n[2] < 0:
            F = F[:, ::-1]
        V = R.reshape(-1, 3)
        s.add('insole', V, F, V[:, :2], 'insole')
        s.add('insole', V - [0, 0, .035], F[:, ::-1], V[:, :2], 'insole')

    def throat_mid(s, x):
        """tongue centre and edge heights at a given x along the opening"""
        u = np.linspace(0, 1, 1200)
        T = s.Txyz(u)
        L, M = u < s.halfway, u >= s.halfway
        o = np.argsort(T[L, 0])
        o2 = np.argsort(T[M, 0])
        l = np.stack([np.interp(x, T[L, 0][o], T[L, i][o]) for i in range(3)], -1)
        m = np.stack([np.interp(x, T[M, 0][o2], T[M, i][o2]) for i in range(3)], -1)
        return l, m

    def tongue(s):
        p = s.p
        hi = p['collar']
        xt = 1.22 - .10 * hi
        xs = np.array([2.16, 2.0, 1.8, 1.6, 1.4, xt])
        l, m = s.throat_mid(np.minimum(xs, 2.02))
        c = (l + m) / 2
        c[:, 0] = xs
        c[:, 2] += np.array([-.045, -.022, .012, .022, .03, .035])
        d = nrm(c[-1] - c[-2])
        lift = .10
        top = [c[-1] + d * .14 + [0, 0, .03], c[-1] + d * .26 + [-.01, 0, .075 + .02]] if not hi else [c[-1] + d * .16 + [.0, 0, .02], c[-1] + d * .30 + [.04, 0, .03]]
        C = np.vstack([c, top])
        n = int(60 * s.q)
        cl = spl(C, n)
        k = np.linspace(0, 1, n)
        hw = np.interp(k, [0, .2, .55, .8, 1], [.10, .15, .20, .245, .25])
        T = nrm(np.gradient(cl, axis=0))
        side = np.array([0, 1., 0])
        Nn = nrm(np.cross(np.broadcast_to(side, T.shape), T))
        Nn *= np.sign(Nn[:, 2:3])
        mm = 28
        a = np.linspace(0, 2 * np.pi, mm + 1)
        rows = []
        th = .030 + .018 * ss(.55, .9, k)
        # rounded top end
        endk = np.sqrt(np.clip(1 - np.clip((k - .93) / .07, 0, 1) ** 2, 0.0, 1))
        for ang in a:
            w = np.sign(np.cos(ang)) * abs(np.cos(ang)) ** .55
            q = np.sin(ang)
            q = np.sign(q) * abs(q) ** .5
            arch = -.095 * w * w - .02 * w ** 6
            ch = .010 * np.cos(k * 60) * (abs(w) < .8) * ss(.6, .75, k) * (q > 0) * 0
            rows.append(cl + side * (w * hw * (.86 + .14 * endk))[:, None] + Nn * (arch * (hw / .2) + q * th * np.maximum(endk, .02) + ch)[:, None])
        R = np.stack(rows, 1)
        _, F = grid(np.arange(n), np.arange(mm + 1))
        V = R.reshape(-1, 3)
        i = (n // 2) * (mm + 1) + mm // 4
        nn = np.cross(V[i + mm + 1] - V[i], V[i + 1] - V[i])
        if nn[2] < 0:
            F = F[:, ::-1]
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(cl, axis=0), axis=1))]
        UV = np.stack([np.repeat(L[:, None], mm + 1, 1), np.repeat((a / np.pi * .3)[None], n, 0)], -1)
        s.add('tongue', V, F, UV.reshape(-1, 2), 'tongue')
        s.tc = cl, Nn, hw, th, k
        # woven label with the wordmark (uv 0..1 => decal)
        nl, ml = 12, 14
        ks = np.linspace(.845, .945, nl)
        at = lambda A: np.stack([np.interp(ks, k, A[:, i]) for i in range(3)], 1)
        cc, nl_ = at(cl), at(Nn)
        hws, ths = np.interp(ks, k, hw), np.interp(ks, k, th * np.maximum(endk, .02))
        rows = []
        for w in np.linspace(-.62, .62, ml):
            arch = -.095 * w * w - .02 * w ** 6
            # follow the same super-ellipse as the tongue top
            sn = np.sqrt(max(0, 1 - abs(w) ** (2 / .55))) ** .5
            rows.append(cc + side * (w * hws)[:, None] + nl_ * (arch * hws / .2 + sn * ths + .004)[:, None])
        R = np.stack(rows, 1)
        _, F = grid(np.arange(nl), np.arange(ml))
        V = R.reshape(-1, 3)
        if np.cross(V[ml] - V[0], V[1] - V[0])[2] < 0:
            F = F[:, ::-1]
        kk, ww = np.meshgrid(np.linspace(0, 1, nl), np.linspace(0, 1, ml), indexing='ij')
        s.add('tongue', V, F, np.c_[1 - ww.ravel(), 1 - kk.ravel()], 'label')

    def laces(s):
        p = s.p
        rows = p['rows']
        hi = p['collar']
        u = np.linspace(0, 1, 1600)
        T = s.Txyz(u)
        x0, x1 = (1.93, 1.30) if not hi else (1.90, 1.12)
        L, M = u < s.halfway, u >= s.halfway
        kx = np.linspace(x0, x1, rows)
        if hi:                                       # rows climb the ankle: space them by arc length instead
            sel = L & (T[:, 0] > 1.02) & (T[:, 0] < 1.95)
            tt, uu = T[sel], u[sel]
            al = np.r_[0, np.cumsum(np.linalg.norm(np.diff(tt, axis=0), axis=1))]
            q = np.linspace(al[-1] - .02, .06, rows)
            kx = np.interp(q, al, tt[:, 0])
        o, o2 = np.argsort(T[L, 0]), np.argsort(T[M, 0])
        ul, um = np.interp(kx, T[L, 0][o], u[L][o]), np.interp(kx, T[M, 0][o2], u[M][o2])
        ed = .058
        vv = np.linspace(0, 1, 400)
        pos = []
        for uu in (ul, um):
            P = []
            for q in uu:
                dt = s.I(s.G['dt'])(np.c_[np.full(400, q), vv])
                P.append(np.interp(-ed, -dt, vv))
            uv = np.c_[uu, P]
            pos.append((s.surf(uv, np.full(rows, .024)), s.iN(uv)))
        (El, Nl), (Em, Nm) = pos
        # eyelets
        for E_, N_ in pos:
            for c, n in zip(E_, N_):
                t1 = nrm(np.cross(n, [0, 1, .1]))
                t2 = np.cross(n, t1)
                a, b = np.meshgrid(np.linspace(0, 2 * np.pi, 19), np.linspace(0, 2 * np.pi, 9), indexing='ij')
                R, r = .0225, .0075
                V = c + (t1 * np.cos(a)[..., None] + t2 * np.sin(a)[..., None]) * (R + r * np.cos(b))[..., None] + n * (r * np.sin(b) * .9)[..., None]
                _, F = grid(np.arange(19), np.arange(9))
                s.add('eyelets', V.reshape(-1, 3), F, np.zeros((V.size // 3, 2)), 'eyelet')
        cl = s.tc[0]
        ot = np.argsort(cl[:, 0])

        def over(A, Bp, nA, nB, lift, wide=.036):
            m = (A + Bp) / 2
            zt = np.interp(m[0], cl[ot, 0], cl[ot, 2])
            up = nrm(np.interp(m[0], cl[ot, 0], s.tc[1][ot, 0]) * np.array([1., 0, 0]) + np.array([0, 0, 1.]))
            m = m.copy()
            m[2] = max(zt + .062, m[2]) + lift
            a_in, b_in = A - nA * .03 + (Bp - A) * -.02, Bp - nB * .03 + (A - Bp) * -.02
            q1, q2 = A * .72 + m * .28 + [0, 0, .022 + lift], Bp * .72 + m * .28 + [0, 0, .022 + lift]
            P = spl([a_in, A + nA * .012, q1, m, q2, Bp + nB * .012, b_in], int(34 * s.q))
            t = np.linspace(-1, 1, len(P))[:, None]
            ups = nrm(np.where(t < 0, nA * -t + up * (1 + t), nB * t + up * (1 - t)))
            s.add('laces', *sweep(P, wide, .0088, ups), 'laces')
        over(El[0], Em[0], Nl[0], Nm[0], 0)
        for i in range(rows - 1):
            hi_ = i % 2 == 0
            over(El[i], Em[i + 1], Nl[i], Nm[i + 1], .016 if hi_ else 0)
            over(Em[i], El[i + 1], Nm[i], Nl[i + 1], 0 if hi_ else .016)
        K = (El[-1] + Em[-1]) / 2
        K[2] = np.interp(K[0], cl[ot, 0], cl[ot, 2]) + .075
        fwd = nrm(np.array([1., 0, np.interp(K[0] + .1, cl[ot, 0], cl[ot, 2]) - np.interp(K[0], cl[ot, 0], cl[ot, 2])]) / np.array([1, 1, .1]))
        up = nrm(np.cross(fwd, [0, 1., 0]))
        up *= np.sign(up[2])
        over(El[-1], Em[-1], Nl[-1], Nm[-1], .01)
        L3 = lambda f, y, z: K + fwd * f + np.array([0, y, 0]) + up * z
        if p['bow']:
            s.add('laces', *sweep(spl([L3(-.035, .012, .005), L3(-.02, .0, .035), L3(.015, -.006, .04), L3(.04, -.01, .012), L3(.03, 0, -.01)], 18), .03, .012, np.array([0, 1., 0])), 'laces')
            for sg, dr in ((1, 0), (-1, .02)):
                loop = [L3(0, .01 * sg, .012), L3(-.03, .10 * sg, .050), L3(-.01, .24 * sg, .035), L3(.05, .355 * sg, -.045 - dr), L3(.125, .385 * sg, -.115 - dr),
                        L3(.155, .335 * sg, -.10 - dr), L3(.12, .22 * sg, .0), L3(.05, .09 * sg, .030), L3(.0, .01 * sg, .012)]
                P = spl(loop, int(60 * s.q))
                s.add('laces', *sweep(P, .033, .0085, nrm(up + np.array([0, .15 * sg, 0]))), 'laces')
                tail = [L3(.01, .01 * sg, .012), L3(.07, .06 * sg, .045), L3(.17, .14 * sg, .038), L3(.28, .235 * sg, -.015 - dr), L3(.37, .305 * sg, -.085 - dr), L3(.43, .335 * sg, -.16 - dr)]
                P = spl(tail, int(44 * s.q))
                s.add('laces', *sweep(P, .033, .0085, nrm(up + np.array([.1, .45 * sg, 0]))), 'laces')
                e = P[-1] - P[-3]
                e = nrm(e)
                s.add('laces', *sweep([P[-1] - e * .012, P[-1] + e * .04, P[-1] + e * .078], .0155, .0125, nrm(up + np.array([.1, .45 * sg, 0]))), 'aglet')
        else:                                        # trail: speed-lace toggle
            s.add('eyelets', *sweep([L3(.02, 0, .02), L3(.05, 0, .03), L3(.13, 0, .03), L3(.16, 0, .02)], np.array([.045, .06, .055, .035]), np.array([.02, .032, .03, .018]), up, k=16), 'aglet')
            for sg in (1, -1):
                s.add('laces', *sweep(spl([L3(.0, .06 * sg, .0), L3(.04, .03 * sg, .02), L3(.14, .012 * sg, .025), L3(.24, .02 * sg, .02), L3(.31, .06 * sg, -.01), L3(.33, .0, -.02)], 30), .016, .012, up), 'laces')
        if p['strap']:                               # ankle strap for the high silhouette
            G = s.G
            f = np.minimum(.075 - np.abs(G['h'] - (.80 + .10 * (G['X'] - .8))), G['X'] - .30)
            f = np.minimum(f, G['dt'] - .012)
            s.panel('strap', f, t=.026, o0=.024, r=.024, stitch=(.02,), u0=(0., 1.), zone='strap')

    def pull(s):
        S = lambda u, v, o: s.surf(np.array([[u, v]]), np.array([o]))[0]
        a, b = S(0, .80, .012), S(0, .93, .035)
        top = S(0, 1., 0)
        P = spl([S(0, .62, .012), S(0, .76, .016), S(0, .90, .045), top + [-.035, 0, .085], top + [.035, 0, .115], top + [.085, 0, .055], top + [.10, 0, -.06]], int(36 * s.q))
        t = nrm(np.gradient(P, axis=0))
        s.add('pull', *sweep(P, .062, .009, np.cross(t, [0, 1., 0]), k=12), 'pull')

    def build(s):
        s.soles(), s.upper(), s.lining(), s.tongue(), s.laces(), s.pull()
        return s.parts


if __name__ == '__main__':
    import sys, time
    for n in VARIANTS:
        t = time.time()
        P = Shoe(n, float(sys.argv[1]) if len(sys.argv) > 1 else 1).build()
        print(n, round(time.time() - t, 1), 's', {k: sum(len(f) for _, f, _, _ in v) for k, v in P.items()}, 'tris', sum(len(f) for v in P.values() for _, f, _, _ in v))
