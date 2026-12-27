// חזיתות בתלת־ממד: חלונות שקועים, תריסים, סורגים, מרפסות עם כביסה, מזגנים, צנרת, עמודים וכניסות.
// קרוב לשחקן כל תא בחזית הוא גאומטריה אמיתית; רחוק ממנו מוצגת תמונה שנאפית מאותו מודול עצמו.
import * as THREE from 'three';
import { mulberry, U } from './core.js';

export const FIRST = 16; const W = 3.2, H = 3.05;
// parts: 0 wall 1 alu frame 2 glass 3 roller slats 4 iron 5 accent wall 6 concrete 7 laundry 8 ac body 9 interior 10 wood 11 pipe 12 plant 13 floor tile 14 louvre 15 white board
class MB {
  constructor(seed) { this.p = []; this.n = []; this.c = []; this.i = []; this.v = 0; this.r = mulberry(seed); }
  q(a, b, c, d, part, ao = 1, aux = 0) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n) || 1; n = n.map((x) => x / l); [a, b, c, d].forEach((k, i) => { this.p.push(...k); this.n.push(...n); this.c.push(part, Array.isArray(ao) ? ao[i] : ao, aux); }); const v = this.v; this.i.push(v, v + 1, v + 2, v, v + 2, v + 3); this.v += 4; }
  front(x0, x1, y0, y1, z, part, ao, aux) { this.q([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], part, ao, aux); }
  box(x0, x1, y0, y1, z0, z1, part, ao = 1, aux = 0) { this.front(x0, x1, y0, y1, z1, part, ao, aux); this.q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], part, ao, aux); this.q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], part, ao, aux); this.q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], part, ao, aux); this.q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], part, ao * .75, aux); }
  // wall sheet with rectangular openings [x0,x1,y0,y1,depth]
  wall(holes = [], part = 0, z = 0) {
    const xs = [...new Set([-W / 2, W / 2, ...holes.flatMap((h) => [h[0], h[1]])])].sort((a, b) => a - b), ys = [...new Set([0, H, ...holes.flatMap((h) => [h[2], h[3]])])].sort((a, b) => a - b);
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) { const mx = (xs[i] + xs[i + 1]) / 2, my = (ys[j] + ys[j + 1]) / 2; if (!holes.some((h) => mx > h[0] && mx < h[1] && my > h[2] && my < h[3])) this.front(xs[i], xs[i + 1], ys[j], ys[j + 1], z, part); }
    for (const [a, b, c, d, e] of holes) { const k = e > .5 ? .5 : .72, ii = e > .5 ? 0 : part; this.q([a, c, z], [a, c, z - e], [a, d, z - e], [a, d, z], ii, [1, k, k, 1]); this.q([b, c, z - e], [b, c, z], [b, d, z], [b, d, z - e], ii, [k, 1, 1, k]); this.q([a, d, z - e], [b, d, z - e], [b, d, z], [a, d, z], ii, [k * .8, k * .8, .9, .9]); this.q([a, c, z], [b, c, z], [b, c, z - e], [a, c, z - e], e > .5 ? 13 : 6, [1, 1, k, k]); }
  }
  window(a, b, c, d, z, panes = 2) { const f = .045; this.front(a, b, c, d, z - .02, 2, .9, this.r()); for (const [x0, x1, y0, y1] of [[a, b, c, c + f], [a, b, d - f, d], [a, a + f, c, d], [b - f, b, c, d]]) this.box(x0, x1, y0, y1, z - .03, z + .03, 1, .92); for (let i = 1; i < panes; i++) { const x = a + (b - a) * i / panes; this.box(x - .035, x + .035, c, d, z - .02, z + .045, 1, .95); } }
  sill(a, b, c) { this.box(a - .07, b + .07, c - .045, c + .005, -.02, .07, 6, 1); }
  roller(a, b, c, d, z, t) { this.box(a, b, d - .2, d, z, z + .13, 1, .85); if (t > 0) this.front(a + .02, b - .02, d - .2 - (d - .2 - c) * t, d - .2, z + .06, 3, .95); }
  bars(a, b, c, d, z, step = .115, belly = 0) { const n = Math.round((b - a) / step), t = .008; for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n; if (belly) { this.box(x - t, x + t, c, c + (d - c) * .45, z + belly - t, z + belly + t, 4); this.box(x - t, x + t, c + (d - c) * .45, d, z - t, z + t, 4); this.box(x - t, x + t, c + (d - c) * .45 - t, c + (d - c) * .45 + t, z, z + belly, 4); } else this.box(x - t, x + t, c, d, z - t, z + t, 4); } for (const y of [c, (c + d) / 2, d]) this.box(a, b, y - .014, y + .014, z - .012, z + .012, 4); if (belly) this.box(a, b, c - .01, c + .02, z, z + belly, 4); }
  ac(x, y) { this.box(x - .39, x + .39, y, y + .56, .12, .4, 8); this.box(x - .3, x - .27, y - .05, y, .0, .42, 4); this.box(x + .27, x + .3, y - .05, y, .0, .42, 4); this.box(x + .42, x + .45, y - .5, y + .3, .0, .035, 11); }
  pipe(x, r = .055) { const s = 8; for (let i = 0; i < s; i++) { const a = i / s * 6.2832, b = (i + 1) / s * 6.2832, P = (t, y) => [x + Math.sin(t) * r, y, r + .03 + Math.cos(t) * r]; this.q(P(a, 0), P(b, 0), P(b, H), P(a, H), 11, .9 + .1 * Math.cos(a)); } for (const y of [.7, 2.2]) this.box(x - r - .015, x + r + .015, y, y + .04, 0, r * 2 + .045, 11, .8); }
  cloth(a, b, y, z) { let x = a; while (x < b - .2) { const w = .22 + this.r() * .38, h = .35 + this.r() * .6, id = this.r(), s = (this.r() - .5) * .07; this.q([x, y - h, z + s], [x + w, y - h * (.93 + this.r() * .1), z - s], [x + w, y, z], [x, y, z], 7, [.85, .85, 1, 1], id); x += w + .02 + this.r() * .12; } this.box(a - .05, b + .05, y, y + .008, z - .004, z + .004, 4); }
  plant(x, y, z, s) { this.box(x - s * .35, x + s * .35, y, y + s * .5, z - s * .35, z + s * .35, 6, .9); for (let i = 0; i < 16; i++) { const a = this.r() * 6.28, l = s * (.5 + this.r() * .7), h = y + s * (.5 + this.r()), dx = Math.cos(a) * l, dz = Math.sin(a) * l; this.q([x - dz * .12, y + s * .45, z + dx * .12], [x + dz * .12, y + s * .45, z - dx * .12], [x + dx + dz * .12, h, z + dz * .6 - dx * .12], [x + dx - dz * .12, h, z + dz * .6 + dx * .12], 12, [.6, .6, 1, 1], this.r()); } }
  slab() { this.box(-W / 2, W / 2, -.07, .07, 0, .012, 0, .93); } // the exposed floor beam of the old blocks
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g; }
}
const loggia = (m, v) => { const z = -1.35; m.wall([[-1.42, 1.42, .06, 2.72, 1.35]]); m.front(-1.42, 1.42, .06, 2.72, z, 0, [.42, .42, .3, .3]); m.window(-.55, .95, .1, 2.25, z + .05, 2); m.box(-1.42, 1.42, 0, .1, -.1, .06, 6); if (v === 2) m.bars(-1.42, 1.42, .1, 2.72, -.03, .125); else if (v === 3) { m.box(-1.42, 1.42, .06, .95, -.1, .0, 0); m.box(-1.45, 1.45, .95, 1.0, -.12, .03, 6); } else m.bars(-1.42, 1.42, .14, 1.05, -.03, .115); if (!v) { m.cloth(-1.2, .9, 1.32, .16); m.cloth(-.2, 1.1, 1.3, .28); for (const x of [-1.3, 1.3]) m.box(x - .01, x + .01, 1.02, 1.04, -.03, .34, 4); } if (v === 1) { m.cloth(-1.1, .2, 1.95, -.6); m.box(.2, .7, .4, .45, -.8, -.35, 15); m.box(.2, .7, .45, .9, -.84, -.8, 15); } if (v === 3) m.ac(-.8, 1.9); m.box(-1.3, -.95, .06, .8, -1.2, -.85, 8, .5); m.plant(1.12, .1, -.35, .42); };
const D = { // module id -> builder
  16: (m) => { m.wall(); },
  17: (m) => { const h = [-.8, .8, .95, 2.35, .2]; m.wall([h]); m.window(-.8, .8, .95, 2.35, -.17); m.roller(...h.slice(0, 4), -.14, .22); m.sill(-.8, .8, .95); },
  18: (m) => { const h = [-.8, .8, .95, 2.35, .2]; m.wall([h]); m.roller(...h.slice(0, 4), -.14, 1); m.sill(-.8, .8, .95); m.front(-.8, .8, .95, 1, -.08, 1); },
  19: (m) => { m.wall([[-.72, .72, .92, 2.3, .16]]); m.window(-.72, .72, .92, 2.3, -.13); m.sill(-.72, .72, .92); m.box(-1.45, 1.45, 2.3, 2.36, 0, .09, 1); m.box(-1.45, 1.45, .86, .9, 0, .07, 1); for (const [a, b] of [[-1.42, -.62], [.12, .92]]) { m.box(a, b, .9, 2.3, .03, .065, 14); for (const x of [a, b - .05]) m.box(x, x + .05, .9, 2.3, .03, .075, 1); m.box(a, b, 1.57, 1.62, .03, .075, 1); } },
  20: (m) => { const h = [-.7, .7, 1.0, 2.3, .18]; m.wall([h]); m.window(-.7, .7, 1.0, 2.3, -.15); m.roller(...h.slice(0, 4), -.12, .1); m.sill(-.7, .7, 1.0); m.bars(-.74, .74, .96, 2.3, .03, .12, .2); },
  21: (m) => { m.wall([[-.1, .5, 1.55, 2.2, .18]]); m.window(-.1, .5, 1.55, 2.2, -.15, 1); m.sill(-.1, .5, 1.55); m.pipe(-.75); m.pipe(-.55, .035); m.box(-.55, -.1, 1.2, 1.25, .01, .05, 11); },
  22: (m) => { const h = [-1.1, .25, .95, 2.35, .2]; m.wall([h]); m.window(-1.1, .25, .95, 2.35, -.17); m.roller(...h.slice(0, 4), -.14, .55); m.sill(-1.1, .25, .95); m.ac(.93, 1.15); },
  23: (m) => loggia(m, 0),
  24: (m) => { m.wall([[-1.42, 1.42, 1.02, 2.72, .09]]); m.box(-1.42, 1.42, .1, 1.0, -.02, .035, 5); m.box(-1.45, 1.45, .98, 1.04, -.05, .07, 6); for (let i = 0; i < 4; i++) { const a = -1.42 + i * .71, lv = i === 0 || i === 3; if (lv) { m.box(a, a + .71, 1.04, 2.72, -.09, -.045, 14); m.box(a, a + .04, 1.04, 2.72, -.08, -.02, 1); m.box(a + .67, a + .71, 1.04, 2.72, -.08, -.02, 1); } else m.window(a, a + .71, 1.04, 2.72, -.07, 1); } m.box(-1.42, 1.42, 2.14, 2.18, -.08, -.03, 1); },
  25: (m) => { m.wall([[-1.0, 1.0, .95, 2.6, .8]]); m.front(-1, 1, .95, 2.6, -.8, 9, .6); for (let y = 1.02; y < 2.55; y += .15) m.box(-1, 1, y, y + .085, -.09, -.02, 15, .95); for (const x of [-.35, .35]) m.box(x - .03, x + .03, .95, 2.6, -.12, -.09, 15, .8); m.cloth(-.9, .9, 1.1, .2); for (const x of [-.95, .95]) m.box(x - .01, x + .01, 1.08, 1.1, 0, .26, 4); m.pipe(1.32); },
  26: (m) => { m.wall([[-1.0, 1.0, .06, 2.4, .18]]); m.window(-1, 1, .08, 2.4, -.15, 2); m.roller(-1, 1, .08, 2.4, -.12, .15); m.box(-1.32, -1.24, 2.05, 2.25, 0, .12, 15); },
  27: (m) => { m.wall([[-1.25, .9, .06, 2.45, .2]]); m.window(-1.25, .9, .08, 2.45, -.17, 3); m.roller(-1.25, .9, .08, 2.45, -.14, .32); m.box(1.12, 1.24, 1.95, 2.2, 0, .12, 15); },
  29: (m) => { const z = -4.2; for (const s of [-1, 1]) { const a = s < 0 ? -W / 2 : W / 2 - .2; m.box(a, a + .2, 0, 2.62, -.42, 0, 0, .95); } m.box(-W / 2, W / 2, 2.62, H, -.35, 0, 0); m.q([-1.6, 2.72, z], [1.6, 2.72, z], [1.6, 2.72, -.3], [-1.6, 2.72, -.3], 6, [.22, .22, .6, .6]); m.q([-1.6, .01, 0], [1.6, .01, 0], [1.6, .01, z], [-1.6, .01, z], 13, [.95, .95, .3, .3]); m.front(-1.6, 1.6, 0, 2.72, z, 0, [.36, .36, .22, .22]); m.front(-.5, .45, 0, 2.1, z + .03, 10, .35); m.box(-1.5, -1.1, .9, 1.7, z, z + .2, 8, .4); },
  30: (m) => { const z = -.9; m.wall([[-1.05, 1.05, .02, 2.45, .9]], 5); m.front(-1.05, 1.05, .02, 2.45, z, 5, .5); m.window(-.6, .6, .05, 2.2, z + .06, 2); m.box(-1.35, 1.35, 2.52, 2.68, 0, 1.15, 6); m.box(-1.35, 1.35, -.32, .02, 0, .9, 6); m.box(-1.35, 1.35, -.32, -.15, .9, 1.25, 6, .95); for (let i = 0; i < 6; i++) m.box(.72 + (i % 2) * .14, .84 + (i % 2) * .14, 1.0 + (i >> 1) * .26, 1.22 + (i >> 1) * .26, z, z + .12, 8, .7); m.box(-.95, -.8, 1.3, 1.6, z, z + .04, 4, .7); for (const y of [.35, .75]) m.box(1.15, 1.18, y - .32, y - .28, 0, 1.2, 4); m.box(1.15, 1.18, -.3, .62, 1.17, 1.2, 4); m.plant(-1.2, .02, .6, .45); },
  31: (m) => { const h = [-.55, .55, .3, 2.35, .2]; m.wall([h]); m.window(-.55, .55, .3, 2.35, -.17, 2); m.roller(...h.slice(0, 4), -.14, .4); m.bars(-.6, .6, .32, 1.1, .06, .1); m.sill(-.55, .55, .3); },
  32: (m) => { m.wall([[-1.2, 1.2, .04, 2.4, .2]]); m.window(-1.2, 1.2, .06, 2.4, -.17, 3); m.roller(-1.2, 1.2, .06, 2.4, -.14, .1); for (const x of [-1.5, 1.5]) m.box(x - .05, x + .05, -.3, 2.55, 2.0, 2.1, 10); m.box(-1.6, 1.6, 2.55, 2.68, 1.98, 2.1, 10); m.box(-1.6, 1.6, 2.55, 2.68, .0, .08, 10); for (let i = 0; i < 9; i++) { const x = -1.5 + i * .375; m.box(x - .03, x + .03, 2.68, 2.78, 0, 2.3, 10); } m.plant(1.3, 0, .5, .5); },
  33: (m) => { m.wall([[-.6, .6, 1.0, 2.25, .2]]); m.window(-.6, .6, 1.0, 2.25, -.17); m.bars(-.6, .6, 1.02, 2.23, -.04, .15); m.sill(-.6, .6, 1.0); for (const [a, b] of [[-1.22, -.62], [.62, 1.22]]) { m.box(a, b, 1.0, 2.25, .01, .05, 14); for (const x of [a, b - .05]) m.box(x, x + .05, 1.0, 2.25, .01, .06, 1); for (const y of [1.0, 1.6, 2.2]) m.box(a, b, y, y + .05, .01, .06, 1); } },
};
D[28] = (m) => { m.wall([[-.62, .62, 0, H, .16]]); m.front(-.62, .62, 0, H, -.16, 5, .92); for (const y of [.5, 1.5, 2.5]) { m.box(-.42, .42, y, y + .36, -.15, -.13, 9, .7); m.front(-.4, .4, y + .02, y + .34, -.125, 2, .8, .1); m.box(-.46, .46, y - .05, y, -.16, -.06, 6); m.box(-.02, .02, y, y + .36, -.14, -.1, 1); } };
const shop = (m, open) => { m.wall([[-1.5, 1.5, .02, 2.42, .3]]); if (open) { m.front(-1.5, 1.5, .02, 2.42, -.28, 2, .95, 2); m.box(-1.5, 1.5, .02, .32, -.28, -.2, 1, .8); for (const x of [-1.48, -.5, .48, 1.48]) m.box(x - .03, x + .03, .02, 2.42, -.28, -.2, 1); m.box(-1.5, 1.5, 2.05, 2.11, -.28, -.2, 1); m.box(.56, .6, .95, 1.35, -.2, -.13, 4); } else { m.front(-1.5, 1.5, .02, 2.42, -.2, 3, .9); m.box(-1.5, 1.5, .02, .1, -.2, -.15, 1, .8); } m.box(-1.52, 1.52, 2.4, 2.98, 0, .17, 1, .9); m.front(-1.5, 1.5, 2.42, 2.95, .175, 16); };
D[34] = (m) => shop(m, 1);
D[35] = (m) => { shop(m, 1); const n = 10; for (let i = 0; i < n; i++) { const a = -1.5 + 3 * i / n, b = a + 3 / n; m.q([a, 2.0, 1.25], [b, 2.0, 1.25], [b, 2.4, .18], [a, 2.4, .18], 17, 1, i % 2); m.q([a, 1.8, 1.25], [b, 1.8, 1.25], [b, 2.0, 1.25], [a, 2.0, 1.25], 17, 1, i % 2); } };
D[36] = (m) => shop(m, 0);
D[37] = (m) => { m.wall([[-1.45, 1.45, 1.7, 2.6, .14]]); m.window(-1.45, 1.45, 1.7, 2.6, -.11, 4); m.sill(-1.45, 1.45, 1.7); };
D[38] = (m) => { m.wall([[-1.6, 1.6, .75, 2.75, .12]]); m.window(-1.6, 1.6, .75, 2.75, -.09, 3); m.box(-1.6, 1.6, 2.1, 2.15, -.1, -.03, 1); };
D[39] = (m) => { m.wall([[-1.45, 1.45, .0, 2.75, .25]]); m.front(-1.45, 1.45, 0, 2.75, -.2, 3, .9); m.box(-1.5, 1.5, 2.7, 2.85, 0, .12, 1); };
D[40] = (m) => { m.plant(-1.1, .02, .9, .5); m.plant(1.15, .02, 1.05, .38); m.cloth(-.7, .8, 1.35, 1.62); for (const x of [-.75, .85]) m.box(x - .01, x + .01, 1.0, 1.36, 1.6, 1.62, 4); m.box(.25, .7, .38, .43, .5, .95, 15); m.box(.25, .7, .43, .9, .5, .54, 15); for (const [x, z] of [[.27, .52], [.68, .52], [.27, .93], [.68, .93]]) m.box(x - .015, x + .015, .02, .38, z - .015, z + .015, 15); };
D[41] = (m) => loggia(m, 1); D[42] = (m) => loggia(m, 2); D[43] = (m) => loggia(m, 3);
D[44] = (m) => { m.plant(-1.1, .02, .9, .5); m.box(.25, .7, .38, .43, .5, .95, 15); m.box(.25, .7, .43, .9, .5, .54, 15); for (const [x, z] of [[.27, .52], [.68, .52], [.27, .93], [.68, .93]]) m.box(x - .015, x + .015, .02, .38, z - .015, z + .015, 15); m.box(-.5, .1, .5, .55, .5, 1.0, 10); m.box(-.22, -.18, 0, .5, .73, .77, 4); };
// families: neighbouring floors of the same column differ, because every tenant changed something
const FAM = [[17, 18, 22, 17, 20, 18, 22, 17], [23, 24, 41, 24, 42, 41, 24, 43], [22, 17, 20, 22, 18, 17, 22, 20], [19, 33, 19, 18, 33, 19, 17, 33], [27, 26, 27, 26, 27, 27, 26, 27], [17, 18, 26, 22, 17, 18, 17, 22]];
export const FAMG = `const int FAM[48] = int[48]( ${FAM.flat().join(', ')} ); int modOf( int m, int cs, int f ){ return m < 100 ? m : FAM[ ( m - 100 ) * 8 + ( ( cs * 5 + f * 3 + f * f ) & 7 ) ]; }`;
const modOf = (m, cs, f) => m < 100 ? m : FAM[m - 100][(cs * 5 + f * 3 + f * f) & 7];
export const IDS = Object.keys(D).map(Number), LAYERS = Math.max(...IDS) + 1 - FIRST;
const geos = {}; for (const k of IDS) { const m = new MB(k * 31 + 5); D[k](m); if (k !== 29 && k !== 30 && k < 34) m.slab(); geos[k] = m.geo(); }

export const ACCENT = /* glsl */`vec3 accentOf( float s ){ float k = fract( s * 7.31 ); return k < 0.36 ? vec3( 0.46, 0.285, 0.25 ) : k < 0.52 ? vec3( 0.52, 0.42, 0.31 ) : k < 0.68 ? vec3( 0.34, 0.33, 0.32 ) : k < 0.82 ? vec3( 0.62, 0.55, 0.44 ) : k < 0.92 ? vec3( 0.36, 0.23, 0.17 ) : vec3( 0.33, 0.39, 0.42 ); }`;
export const PLASTER = /* glsl */`vec3 wallTone( vec3 base, float stone, vec2 wp, float seed, float lowY ){
  vec3 plas = texture2D( tP, wp * 0.33 ).rgb / vec3( 0.27, 0.24, 0.19 ), stn = texture2D( tS, wp * 0.42 ).rgb / vec3( 0.40, 0.38, 0.355 ), rub = texture2D( tW, wp * 0.38 ).rgb / vec3( 0.25, 0.215, 0.16 );
  vec3 w = base * ( stone > 2.5 ? rub : stone > 0.5 ? stn : mix( vec3( 1.0 ), plas, 0.5 ) );
  float a = texture2D( tC, vec2( wp.x * 0.11, wp.y * 0.021 ) ).g, b = texture2D( tC, vec2( wp.x * 0.55, wp.y * 0.017 + seed ) ).g, c = texture2D( tC, wp * 0.043 + seed ).g;
  w *= mix( vec3( 0.66, 0.63, 0.58 ), vec3( 1.03 ), smoothstep( 0.12, 0.42, a * 0.6 + b * 0.5 ) );       // rain streaks, salt air
  w = mix( w, w * vec3( 1.12, 1.09, 1.02 ), smoothstep( 0.40, 0.44, c ) * 0.8 );                         // repainted patches
  return w * mix( vec3( 0.72, 0.66, 0.57 ), vec3( 1.0 ), smoothstep( -0.2, 0.9, lowY ) ); }`;

// the far-away version: every module photographed into the facade texture array
export function bakeModules(renderer, A, N, S) {
  const rt = new THREE.WebGLRenderTarget(S, S, { samples: 4 }), cam = new THREE.OrthographicCamera(-W / 2, W / 2, H, 0, .1, 20), sc = new THREE.Scene(), buf = new Uint8Array(S * S * 4), keep = [renderer.toneMapping, renderer.autoClear]; cam.position.z = 6; renderer.toneMapping = THREE.NoToneMapping;
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { pass: { value: 0 } }, vertexShader: 'attribute vec3 aP; varying vec3 c; varying vec3 n; varying vec3 p; void main(){ c = aP; n = normal; p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: /* glsl */`varying vec3 c; varying vec3 n; varying vec3 p; uniform float pass;
    void main(){ int k = int( c.x + 0.5 ); float ao = c.y; vec3 a = vec3( 0.9 ); float cl = 0.35; if ( k == 0 ) { a = vec3( 1.0 ); cl = 0.0; } else if ( k == 1 || k == 8 || k == 15 || k == 11 ) a = vec3( 0.62, 0.61, 0.58 ); else if ( k == 2 ) { a = vec3( 0.03 ); cl = 0.63; } else if ( k == 3 ) a = vec3( 0.60, 0.57, 0.50 ) * ( 0.8 + 0.2 * step( 0.25, fract( p.y * 18.0 ) ) ); else if ( k == 4 ) a = vec3( 0.05 ); else if ( k == 5 ) { a = vec3( 1.0 ); cl = 0.45; } else if ( k == 6 || k == 13 ) a = vec3( 0.42, 0.40, 0.36 ); else if ( k == 7 ) a = 0.15 + 0.6 * fract( c.z * vec3( 7.0, 13.0, 23.0 ) ); else if ( k == 9 ) a = vec3( 0.06 ); else if ( k == 10 ) a = vec3( 0.2, 0.11, 0.05 ); else if ( k == 12 ) a = vec3( 0.07, 0.15, 0.04 ); else if ( k == 16 ) { a = vec3( 0.8 ); cl = 0.95; } else if ( k == 17 ) a = c.z < 0.5 ? vec3( 0.7 ) : vec3( 0.12, 0.28, 0.2 ); else a = vec3( 0.55, 0.53, 0.48 ) * ( 0.55 + 0.45 * step( 0.4, fract( p.y * 14.0 ) ) );
      a *= ao * mix( 0.72, 1.0, clamp( n.z, 0.0, 1.0 ) ); if ( ao < 0.6 && k == 0 ) cl = 0.35; if ( ao < 0.6 && k == 0 ) a *= vec3( 0.8, 0.76, 0.68 ); gl_FragColor = pass < 0.5 ? vec4( pow( a, vec3( 0.4545 ) ), 1.0 ) : vec4( n.xy * 0.5 * 0.8 + 0.5, cl, 1.0 ); }` });
  const shot = (k, pass, out) => { sc.clear(); sc.add(new THREE.Mesh(geos[k], mat)); mat.uniforms.pass.value = pass; renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(sc, cam); renderer.readRenderTargetPixels(rt, 0, 0, S, S, buf); out.set(buf, (k - FIRST) * S * S * 4); };
  for (const k of IDS) { shot(k, 0, A); shot(k, 1, N); } renderer.setRenderTarget(null); [renderer.toneMapping, renderer.autoClear] = keep; rt.dispose(); mat.dispose();
}

export class NearFacades {
  constructor(B, T, scene, Q) {
    this.B = B; this.Q = Q; this.last = [1e9, 0]; this.tex = B.nearTex; this.flag = this.tex.image.data;
    const m = this.mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .9 }); 
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { tP: { value: T.plaster_d }, tS: { value: T.stone_d }, tW: { value: T.wall_d }, tC: { value: T.conc_d }, tSg: { value: T.signs }, nP: { value: T.plaster_n }, uN: U.night });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aP; attribute vec4 iA; varying vec3 vP; varying vec3 vL; varying vec3 vW; varying vec3 vWN; flat varying vec4 vI;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = aP; vL = position; vI = iA; vW = ( instanceMatrix * vec4( position, 1.0 ) ).xyz; vWN = normalize( mat3( instanceMatrix ) * normal );');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vP; varying vec3 vL; varying vec3 vW; varying vec3 vWN; flat varying vec4 vI; uniform sampler2D tP, tS, tW, tC, nP, tSg; uniform float uN; float pR, pM, pAO; vec3 pE, pN; ${ACCENT}\n${PLASTER}\nfloat hh( float x ){ return fract( sin( x * 78.233 ) * 43758.5453 ); }`)
        .replace('#include <color_fragment>', /* glsl */`
          int k = int( vP.x + 0.5 ); float s0 = vI.x, dist = length( vViewPosition ); pAO = vP.y; pR = 0.9; pM = 0.0; pE = vec3( 0.0 ); pN = vec3( 0.0 );
          vec3 tg = normalize( vec3( vWN.z, 0.0, -vWN.x ) + vec3( 1e-5 ) ); vec2 wp = vec2( dot( vW, tg ), vW.y ); if ( abs( vWN.y ) > 0.7 ) wp = vW.xz; vec3 wc = vColor.rgb; float nr = 1.0 - smoothstep( 12.0, 45.0, dist ); vec3 c;
          float white = hh( s0 + 1.0 ); vec3 alu = white < 0.72 ? vec3( 0.70, 0.695, 0.67 ) : white < 0.88 ? vec3( 0.20, 0.13, 0.085 ) : vec3( 0.36, 0.37, 0.38 );
          if ( k == 0 ) { c = wallTone( wc, vI.y, wp, vI.z, mod( vI.w, 2.0 ) > 0.5 ? vL.y : 9.0 ); pN = ( texture2D( nP, wp * 0.5 ).xyz * 2.0 - 1.0 ) * 0.5 * nr; }
          else if ( k == 5 ) { c = wallTone( accentOf( vI.z ), 0.0, wp, vI.z, 9.0 ); pN = ( texture2D( nP, wp * 0.5 ).xyz * 2.0 - 1.0 ) * 0.5 * nr; }
          else if ( k == 1 ) { c = alu; pR = 0.42; }
          else if ( k == 2 ) { // glass: a dim room, curtains, plastic blinds
            float cu = hh( s0 + 3.0 ), fold = 0.75 + 0.25 * sin( vL.x * 62.0 + sin( vL.x * 13.0 ) * 2.0 ); float side = smoothstep( 0.18, 0.24, abs( vL.x + 0.1 * cu ) ); vec3 room = vec3( 0.020, 0.022, 0.024 ) + vec3( 0.05, 0.045, 0.035 ) * smoothstep( 0.6, 2.4, vL.y ); vec3 cur = ( cu < 0.6 ? vec3( 0.42, 0.40, 0.36 ) : cu < 0.8 ? vec3( 0.33, 0.24, 0.17 ) : vec3( 0.22, 0.27, 0.32 ) ) * fold * 0.62; c = cu > 0.22 ? mix( room, cur, side * 0.85 ) : room; pR = 0.05; pM = 0.0;
            float on = step( hh( s0 + 5.0 ), 0.45 ); vec3 lc = hh( s0 + 6.0 ) < 0.6 ? vec3( 1.0, 0.72, 0.42 ) : hh( s0 + 6.0 ) < 0.85 ? vec3( 1.0, 0.86, 0.66 ) : vec3( 0.72, 0.85, 1.0 ); pE = lc * on * uN * ( cu > 0.22 ? mix( 1.0, 0.45 * fold, side ) : 0.9 ) * ( 0.35 + 0.25 * vL.y );
            if ( vP.z > 1.5 ) { // shop window: shelves a metre behind the pane
              vec3 rd = normalize( vW - cameraPosition ); float t = 1.1 / max( 0.15, -dot( rd, vWN ) ); vec3 hp = rd * t; vec2 sp = vec2( vL.x + dot( hp, vec3( vWN.z, 0.0, -vWN.x ) ) + s0 * 9.0, vL.y + hp.y ) * vec2( 6.5, 2.6 ); vec2 id = floor( sp ), fr = fract( sp ); float it = hh( id.x + id.y * 17.0 + s0 ); vec3 gd = 0.08 + 0.42 * mix( vec3( it ), vec3( it, hh( it + 1.0 ), hh( it + 2.0 ) ), 0.35 ) * vec3( 1.1, 0.95, 0.8 ); gd = mix( vec3( 0.30 ), gd, step( 0.08, fr.y ) * step( fr.y, 0.45 + 0.45 * it ) * step( 0.06, fr.x ) ); gd *= step( sp.y, 5.2 ); c = gd * 0.30 + 0.012; pE = ( gd + 0.10 ) * vec3( 1.0, 0.88, 0.7 ) * uN * 1.3; } }
          else if ( k == 16 ) { float id = floor( vI.w * 0.5 ); vec2 sf = vec2( ( vL.x + 1.5 ) / 3.0, ( vL.y - 2.42 ) / 0.53 ) * 0.97 + 0.015; c = texture2D( tSg, vec2( ( mod( id, 4.0 ) + sf.x ) / 4.0, 1.0 - ( floor( id / 4.0 ) + 1.0 - sf.y ) / 16.0 ) ).rgb * 0.9; pE = c * uN * 0.8; pR = 0.35; }
          else if ( k == 17 ) { float q = hh( vI.z + 4.0 ); vec3 aw = q < 0.35 ? vec3( 0.10, 0.25, 0.17 ) : q < 0.65 ? vec3( 0.42, 0.10, 0.08 ) : vec3( 0.10, 0.17, 0.32 ); c = vP.z < 0.5 ? vec3( 0.62, 0.60, 0.54 ) : aw; }
          else if ( k == 3 ) { float y = fract( vL.y * 19.0 ); c = ( hh( s0 + 2.0 ) < 0.75 ? vec3( 0.66, 0.63, 0.56 ) : vec3( 0.42, 0.34, 0.26 ) ) * mix( 1.0, mix( 0.45, 1.0, smoothstep( 0.0, 0.16, y ) ), nr ); pN.y = ( y - 0.5 ) * 0.9 * nr; pR = 0.6; }
          else if ( k == 4 ) { c = hh( s0 + 8.0 ) < 0.6 ? vec3( 0.03, 0.032, 0.035 ) : hh( s0 + 8.0 ) < 0.85 ? vec3( 0.55, 0.54, 0.5 ) : vec3( 0.18, 0.10, 0.06 ); c = mix( c, vec3( 0.16, 0.075, 0.035 ), smoothstep( 0.36, 0.5, texture2D( tC, wp * 1.7 ).g ) * 0.7 ); pR = 0.6; }
          else if ( k == 6 ) { c = texture2D( tC, wp * 0.3 ).rgb * 1.25 + 0.06; c *= vec3( 1.0, 0.96, 0.88 ); }
          else if ( k == 7 ) { float q = hh( vP.z + s0 * 3.0 ); c = q < 0.3 ? vec3( 0.68, 0.67, 0.65 ) : q < 0.45 ? vec3( 0.05, 0.07, 0.13 ) : q < 0.58 ? vec3( 0.42, 0.06, 0.07 ) : q < 0.7 ? vec3( 0.12, 0.27, 0.42 ) : q < 0.8 ? vec3( 0.55, 0.38, 0.45 ) : q < 0.9 ? vec3( 0.06, 0.06, 0.06 ) : vec3( 0.52, 0.45, 0.16 ); if ( hh( q * 9.0 ) > 0.7 ) c *= 0.75 + 0.25 * step( 0.5, fract( vL.y * 14.0 ) ); pN.x = sin( vL.x * 40.0 + vL.y * 5.0 ) * 0.35; }
          else if ( k == 8 ) { c = vec3( 0.66, 0.65, 0.60 ); vec2 g = vL.xy - vec2( 0.80, 1.43 ); float rr = length( g ); if ( vWN.y < 0.5 && rr < 0.23 && abs( pAO - 1.0 ) < 0.01 ) c = mix( c * 0.5, vec3( 0.05 ), step( 0.45, fract( rr * 26.0 ) ) ); c *= 0.8 + 0.6 * ( texture2D( tC, wp * 0.7 ).g - 0.1 ); pR = 0.6; }
          else if ( k == 9 ) c = vec3( 0.07, 0.065, 0.06 );
          else if ( k == 10 ) { float gr = texture2D( tC, vec2( wp.x * 3.0, wp.y * 0.2 ) ).g; c = vec3( 0.25, 0.135, 0.065 ) * ( 0.6 + gr * 1.3 ); pR = 0.7; }
          else if ( k == 11 ) { c = vec3( 0.55, 0.53, 0.48 ) * ( 0.7 + texture2D( tC, wp * 0.6 ).g ); pR = 0.6; }
          else if ( k == 12 ) c = mix( vec3( 0.045, 0.11, 0.025 ), vec3( 0.16, 0.24, 0.06 ), hh( vP.z ) );
          else if ( k == 13 ) { vec2 t = abs( fract( vW.xz * 3.0 ) - 0.5 ); c = vec3( 0.46, 0.43, 0.38 ) * mix( 0.7, 1.0, smoothstep( 0.49, 0.47, max( t.x, t.y ) ) ); pR = 0.55; }
          else if ( k == 14 ) { float y = fract( vL.y * 15.0 ); c = ( hh( s0 + 4.0 ) < 0.7 ? vec3( 0.68, 0.67, 0.63 ) : hh( s0 + 4.0 ) < 0.85 ? vec3( 0.36, 0.25, 0.16 ) : vec3( 0.20, 0.29, 0.27 ) ) * mix( 0.75, mix( 0.22, 1.0, smoothstep( 0.05, 0.42, y ) ), nr ); pN.y = 0.45 * nr; pR = 0.55; }
          else c = vec3( 0.66, 0.65, 0.61 );
          float dirt = texture2D( tC, vec2( wp.x * 0.7, wp.y * 0.05 + vI.z ) ).g; if ( k != 0 && k != 5 && k != 2 && k != 7 ) c *= mix( 0.72, 1.05, smoothstep( 0.1, 0.4, dirt ) );
          diffuseColor.rgb = c * mix( 1.0, pAO, 0.55 );`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = pR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = pM;')
        .replace('#include <normal_fragment_maps>', '{ vec3 wn = normalize( ( faceDirection > 0.0 ? vWN : -vWN ) + tg * pN.x + vec3( 0.0, 1.0, 0.0 ) * pN.y ); normal = normalize( ( viewMatrix * vec4( wn, 0.0 ) ).xyz ); }')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += pE;').replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= pAO; reflectedLight.indirectSpecular *= pAO; reflectedLight.directDiffuse *= mix( pAO, 1.0, 0.75 );');
    };
    this.cap = Q.facade; this.m = {}; for (const k of IDS) { const g = geos[k], I = new THREE.InstancedMesh(g, m, this.cap); I.count = 0; I.frustumCulled = false; I.castShadow = I.receiveShadow = true; I.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 3), 3); g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 4), 4)); scene.add(I); this.m[k] = I; }
  }
  // a column is [ground module, upper module, x, z, normal x, normal z, width, id, floors, sign + 1, clutter]
  cells(b) {
    if (b.cells) return b.cells; const out = b.cells = [];
    for (const [gr, up, x, z, nx, nz, w, cs, n, sg, bal] of b.cols) for (let f = 0; f < n; f++) { const seed = ((cs * 37 + f * 101 + b.i * 13) % 997) / 997, y = b.y0 + f * b.FH, sy = b.FH / H; out.push([modOf(f ? up : gr, cs, f), x, y, z, nx, nz, w / W, sy, seed, f ? 0 : 1 + 2 * Math.max(0, sg - 1)]); if (bal && f && seed < .8) out.push([seed < .3 ? 40 : 44, x, y + .1, z, nx, nz, w / W, 1, seed, 0]); }
    return out;
  }
  update(x, z) {
    if (Math.hypot(x - this.last[0], z - this.last[1]) < 6) return; this.last = [x, z]; const R = this.Q.facadeR, near = [];
    for (const b of this.B.list) { const d = Math.hypot(Math.max(b.x1 - x, 0, x - b.x2), Math.max(b.z1 - z, 0, z - b.z2)); if (d < R) near.push([d, b]); } near.sort((a, b) => a[0] - b[0]);
    this.flag.fill(0); const cnt = {}; for (const k of IDS) cnt[k] = 0; const M = new THREE.Matrix4();
    for (const [, b] of near) {
      const cs = this.cells(b), need = {}; for (const c of cs) need[c[0]] = (need[c[0]] || 0) + 1; if (Object.keys(need).some((k) => cnt[k] + need[k] > this.cap)) continue; this.flag[b.i] = 255;
      for (const [k, cx, cy, cz, s, c, sx, sy, seed, g] of cs) { if ((x - cx) * s + (z - cz) * c < -14) continue; const I = this.m[k], i = cnt[k]++; M.set(c * sx, 0, s, cx, 0, sy, 0, cy, -s * sx, 0, c, cz, 0, 0, 0, 1); I.setMatrixAt(i, M); I.instanceColor.setXYZ(i, ...b.col); I.geometry.attributes.iA.setXYZW(i, seed, b.stone, b.seed, g); }
    }
    for (const k of IDS) { const I = this.m[k]; I.count = cnt[k]; I.visible = cnt[k] > 0; for (const a of [I.instanceMatrix, I.instanceColor, I.geometry.attributes.iA]) { a.clearUpdateRanges(); a.addUpdateRange(0, cnt[k] * a.itemSize); a.needsUpdate = true; } } this.tex.needsUpdate = true;
  }
}
