// חצרות: מדרכת היקף, דשא, גדרות חיות גזומות ועצים סביב כל בית, ועמודי חשמל מעץ ברחובות המגורים
import * as THREE from 'three';
import { mulberry, Mesher } from './core.js';

const STY = ['house', 'shikun', 'tower', 'apart', 'industrial', 'office', 'public', 'mall', 'shed'], K = 1.5, X0 = -1500, Z0 = -1950, MW = 1800, MH = 2300; // 2.7 km x 3.45 km

export function planYards(city, G, T, Q, SP) {
  const pts = city.get('bpts'), polys = []; let o = 0;
  for (const [si, floors, ring] of city.buildings) { const P = []; (Array.isArray(ring) ? ring : [ring]).forEach((n, k) => { for (let i = 0; i < n; i++, o++) if (!k) P.push([pts[o * 2] / 10, pts[o * 2 + 1] / 10]); }); polys.push([STY[si], floors, P]); }
  // the lawn mask
  const c = document.createElement('canvas'); c.width = MW; c.height = MH; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, MW, MH); x.lineJoin = 'round';
  for (const [st, , P] of polys) { const w = { house: 9, shikun: 26, apart: 24, tower: 26, public: 26, office: 16, mall: 10 }[st]; if (!w) continue; x.beginPath(); P.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo']((a - X0) / K, (b - Z0) / K)); x.closePath(); for (const [k, al] of [[1, .4], [.62, .55], [.3, .7]]) { x.strokeStyle = `rgba(255,255,255,${al})`; x.lineWidth = w * k / K * 1.3; x.stroke(); } }
  x.strokeStyle = '#000'; x.lineCap = 'butt'; x.lineWidth = 9 / K; for (const f of SP.fronts) { x.beginPath(); for (const s of [f.s0 - 1, f.s1 + 1]) x[s < f.s1 ? 'moveTo' : 'lineTo']((f.ax + f.tx * s + f.nx * 4 - X0) / K, (f.az + f.tz * s + f.nz * 4 - Z0) / K); x.stroke(); } // no lawn before the shops
  const im = x.getImageData(0, 0, MW, MH).data, m = new Uint8Array(MW * MH); for (let i = 0; i < m.length; i++) m[i] = im[i * 4]; c.width = c.height = 1;
  const t = new THREE.DataTexture(m, MW, MH, THREE.RedFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; T.yard = t; T.yardBox = new THREE.Vector4(X0, Z0, MW * K, MH * K);
  T.yardAt = (px, pz) => { const i = Math.floor((px - X0) / K), j = Math.floor((pz - Z0) / K); return i < 0 || j < 0 || i >= MW || j >= MH ? 0 : m[j * MW + i] / 255; };
  // hedges and trees
  const r = mulberry(4401), hedges = [], trees = [], used = new Set(), key = (a, b, s) => Math.floor(a / s) + ',' + Math.floor(b / s), free = (a, b, e) => [[0, 0], [e, 0], [-e, 0], [0, e], [0, -e]].every(([u, v]) => { const s = G.surf(a + u, b + v); return s === 0 || s === 4; }) && !SP.clear(a, b);
  const near = (a, b) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (used.has((Math.floor(a / 3) + i) + ',' + (Math.floor(b / 3) + j))) return true; return false; };
  for (const [st, , P] of polys) {
    const cfg = { house: [2.9, .42, 1], shikun: [5, .7, 3], apart: [4.6, .7, 2], tower: [6, .6, 3], public: [5, .55, 3], office: [4, .5, 2] }[st]; if (!cfg || P.length < 3 || Math.abs(P[0][0]) > 1300) continue; const [d, pr, nt] = cfg;
    let A = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; A += a[0] * b[1] - b[0] * a[1]; } const mine = [];
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 5 || r() > pr) continue; const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, s = A > 0 ? 1 : -1, nx = uz * s, nz = -ux * s, n = Math.ceil((L + d) / 2); let run = null; const flush = () => { if (run && Math.hypot(run[1][0] - run[0][0], run[1][1] - run[0][1]) > 2.5) hedges.push([run[0], run[1], st === 'house' ? 1.25 + r() * .5 : .75 + r() * .35]); run = null; }, gap = L * (.3 + r() * .4);
      for (let k = 0; k <= n; k++) { const q = -d / 2 + (L + d) * k / n, px = a[0] + ux * q + nx * d, pz = a[1] + uz * q + nz * d; if (Math.abs(q - gap) < 1.6 || !free(px, pz, .8) || near(px, pz)) { flush(); continue; } mine.push([px, pz]); if (run) run[1] = [px, pz]; else run = [[px, pz], [px, pz]]; } flush();
    }
    for (const q of mine) used.add(key(...q, 3));
    for (let k = 0; k < nt; k++) for (let tr = 0; tr < 6; tr++) { const i = Math.floor(r() * P.length), a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, s = A > 0 ? 1 : -1, q = r(), e = 3.6 + r() * 5, px = a[0] + (b[0] - a[0]) * q + (b[1] - a[1]) / L * s * e, pz = a[1] + (b[1] - a[1]) * q - (b[0] - a[0]) / L * s * e; if (!free(px, pz, 2.6) || T.yardAt(px, pz) > .97 && e < 3) continue; const h = r(); trees.push([px, pz, h < .42 ? 0 : h < .56 ? 1 : h < .74 ? 2 : h < .84 ? 4 : 5, (st === 'house' ? .5 : .62) + r() * .35]); break; }
  }
  T.hedges = hedges; T.trees = trees;
  // timber poles with overhead wires: the older residential streets
  const E = city.get('epts'), poles = city.pts.pole; let q = 0; for (const [, , n, cl, , w] of city.edges) { const S = []; for (let i = 0; i < n; i++, q++) S.push([E[q * 2] / 10, E[q * 2 + 1] / 10]); if (city.classes[cl] !== 'residential' || Math.abs(S[0][0]) > 1150 || (S[0][0] < -150)) continue; let acc = 20; for (let i = 0; i < n - 1; i++) { const a = S[i], b = S[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); while (acc < L) { const u = acc / L, nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, e = w / 2 + 2.1, px = a[0] + (b[0] - a[0]) * u + nx * e, pz = a[1] + (b[1] - a[1]) * u + nz * e; acc += 36; if (G.surf(px, pz) !== 1 && G.surf(px, pz) !== 3 && !poles.some((p) => Math.hypot(p[0] - px, p[1] - pz) < 24)) poles.push([+px.toFixed(1), +pz.toFixed(1)]); } acc -= L; } } void Q;
}

// a strip of concrete paving round every block
export function aprons(list, G, T, scene) {
  const by = new Map(), mat = new THREE.MeshStandardMaterial({ map: T.pave_d, vertexColors: true, roughness: .95, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -2 });
  for (const b of list) {
    if (b.style === 'shed' || Math.abs(b.x) > 1300) continue; const k = Math.floor(b.x / 260) + ',' + Math.floor(b.z / 260), M = by.get(k) || by.set(k, new Mesher()).get(k), P = b.P, w = b.style === 'house' ? 1.2 : 1.9, g = .78 + (b.i % 7) * .05, col = b.i % 3 ? [1.9 * g, 1.8 * g, 1.6 * g] : [1.9 * g, 1.25 * g, 1.0 * g];
    for (let i = 0; i < P.length; i++) { const a = P[i], q = P[(i + 1) % P.length], L = Math.hypot(q[0] - a[0], q[1] - a[1]); if (L < .4) continue; const ux = (q[0] - a[0]) / L, uz = (q[1] - a[1]) / L, nx = uz, nz = -ux, n = Math.max(1, Math.ceil(L / 3)), e = w; for (let j = 0; j < n; j++) { const s0 = j ? L * j / n : -e, s1 = j === n - 1 ? L + e : L * (j + 1) / n, V = (s, t) => { const x = a[0] + ux * s + nx * t, z = a[1] + uz * s + nz * t; return [x, G.y(x, z) + .035, z]; }, A = V(s0, 0), B = V(s1, 0), C = V(s1, w), D = V(s0, w); M.quad(A, D, C, B, [0, 1, 0], [A, D, C, B].flatMap((p) => [p[0] * .9, p[2] * .9]), col); } }
  }
  mat.side = THREE.DoubleSide; mat.userData.flatN = 1; for (const M of by.values()) if (M.v) { const m = new THREE.Mesh(M.geo(), mat); m.receiveShadow = true; m.userData.range = 420; scene.add(m); }
}
