import * as THREE from 'three';
import { seats, DOORS, LAVS, GALLEYS, WALLS } from './layout.js';
import { soft, at, cyl, merge, surface, extrudeZ, canvasTex, weave, leatherNormal, carpet, veneer } from './geo.js';

export const R = 2.745, CY = 0.75, TOP = 1.72, Z0 = 6.2, Z1 = 51.1;
const wallX = y => Math.sqrt(R * R - (y - CY) ** 2);
const STEP = 0.61, WIN_Y = 1.14, WIN_H = 0.235, WIN_W = 0.142;

export function makeMaterials(screenTex) {
  const std = o => new THREE.MeshStandardMaterial({ roughness: .8, envMapIntensity: .35, ...o });
  const leather = leatherNormal();
  const lam = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#d9d6d0'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(120,112,104,.28)'; c.lineWidth = 1;
    for (let i = -8; i < 24; i++) { c.beginPath(); c.moveTo(i * 16, 0); c.bezierCurveTo(i * 16 + 40, 90, i * 16 - 40, 170, i * 16, 256); c.stroke(); }
  });
  return {
    ecoFabric: std({ ...weave('#4f6379', '#7f93a6', .3), roughness: .95 }),
    premFabric: std({ ...weave('#46586c', '#a08f7c', .22), roughness: .95 }),
    bizFabric: std({ ...weave('#6b7c8d', '#98a4ae', .4), roughness: .95 }),
    leather: std({ color: '#8a6a50', normalMap: leather, normalScale: new THREE.Vector2(.5, .5), roughness: .55 }),
    leatherDark: std({ color: '#33404f', normalMap: leather, normalScale: new THREE.Vector2(.5, .5), roughness: .6 }),
    shell: std({ color: '#7d6b5c', roughness: .42, envMapIntensity: .5 }),
    plastic: std({ color: '#8d9298', roughness: .5 }),
    dark: std({ color: '#1b2027', roughness: .5 }),
    metal: std({ color: '#a9adb0', metalness: .9, roughness: .35, envMapIntensity: .8 }),
    wood: std({ map: veneer(), roughness: .35, envMapIntensity: .6 }),
    screen: new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: true }),
    wall: std({ color: '#d2ccc3', roughness: .62, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }),
    laminate: std({ map: lam, roughness: .55, side: THREE.DoubleSide }),
    ceiling: std({ color: '#dbd7d0', roughness: .7, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }),
    carpet: std({ map: carpet(), roughness: 1, envMapIntensity: .1 }),
    trim: std({ color: '#c4c0b9', roughness: .55 }),
    vinyl: std({ color: '#4b4f55', roughness: .6 }),
    led: new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }),
    lamp: new THREE.MeshBasicMaterial({ color: '#ffd9a0' }),
    sign: new THREE.MeshBasicMaterial({ color: '#ffa42b' }),
    linen: std({ color: '#f1f0ec', normalMap: leather, normalScale: new THREE.Vector2(.25, .25), roughness: .95 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: .22, roughness: .05, envMapIntensity: 1.2, side: THREE.DoubleSide, depthWrite: false }),
  };
}

// ---- seats ----
const P = (m, p, g) => ({ m, p, g });
function shellU(w, back, fwd, h, t = .03) {
  const s = new THREE.Shape(), a = w / 2, r = .1, i = r - t;
  s.moveTo(-a, -fwd); s.lineTo(-a, -back + r); s.absarc(-a + r, -back + r, r, Math.PI, Math.PI * 1.5); s.lineTo(a - r, -back);
  s.absarc(a - r, -back + r, r, Math.PI * 1.5, Math.PI * 2); s.lineTo(a, -fwd); s.lineTo(a - t, -fwd); s.lineTo(a - t, -back + r);
  s.absarc(a - r, -back + r, i, 0, -Math.PI / 2, true); s.lineTo(-a + r, -back + t); s.absarc(-a + r, -back + r, i, -Math.PI / 2, -Math.PI, true); s.lineTo(-a + t, -fwd);
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 2, curveSegments: 6 });
  return g.rotateX(-Math.PI / 2);
}
const cushionBend = (v, w, h, d) => {
  const u = v.x / (w / 2), q = v.z / (d / 2);
  if (v.y > 0) v.y += .022 * u * u * u * u + .012 * (1 - u * u) * (1 - q * q) - .02 * Math.max(0, -q) ** 3;
};
const backBend = (v, w, h) => {
  const u = v.x / (w / 2), q = v.y / (h / 2);
  v.z += -.022 * Math.cos((q + .35) * 2.1) - .03 * u * u * u * u * (v.z < 0 ? 1 : 0);
  v.x *= 1 - .07 * Math.max(0, q) ** 2;
};
const tilt = .2;
const onBack = (g, y, z, pivot) => { // place in the tilted back frame, y along the back
  at(g, 0, y, z); at(g, 0, 0, 0, tilt); return at(g, 0, pivot[0], pivot[1]);
};
function coachSeat(c) {
  const { w, sp, fab, big } = c, pv = [.43, .17], L = [];
  const B = (m, g, y, z) => L.push(P(m, 'back', onBack(g, y, z, pv)));
  L.push(P(fab, 'cushion', at(soft(w, .13, .5, .05, { m: 5, deform: cushionBend }), 0, .44, -.06, .06)));
  L.push(P('dark', 'fixed', at(soft(w - .02, .05, .42, .02), 0, .35, -.03)));
  B(fab, soft(w, .66, .1, .045, { m: 6, deform: backBend }), .32, 0);
  B('leather', soft(big ? .4 : .34, .19, .05, .024, { m: 5, deform: (v, W) => { v.z -= (big ? .09 : .05) * (v.x / (W / 2)) ** 4; } }), .67, -.035);
  B('plastic', soft(w - .005, .76, .05, .024), .37, .065);
  B('dark', soft(w - .07, .235, .014, .006), .605, .094);
  B('dark', soft(w - .05, .2, .02, .009), .1, .096);
  B('plastic', soft(w - .06, .22, .018, .008), .345, .098);
  B('metal', soft(.05, .02, .012, .005), .465, .108);
  B('screen', new THREE.PlaneGeometry(w - .12, (w - .12) * .58), .612, .1025);
  for (const s of [-1, 1]) {
    L.push(P('plastic', 'fixed', at(soft(.05, .05, .4, .02), s * sp / 2, .625, -.03)));
    L.push(P('dark', 'fixed', at(soft(.03, .2, .3, .012), s * sp / 2, .51, .02)));
  }
  for (const s of [-1, 1]) {
    L.push(P('metal', 'fixed', at(soft(.03, .33, .035, .008), s * .15, .17, .1, .25)));
    L.push(P('metal', 'fixed', at(soft(.03, .33, .035, .008), s * .15, .17, -.14, -.2)));
    L.push(P('metal', 'fixed', at(soft(.035, .02, .5, .006), s * .15, .012, 0)));
  }
  L.push(P('dark', 'fixed', at(soft(.16, .09, .28, .02), .06, .28, 0)));
  if (big) L.push(P(fab, 'leg', at(soft(w - .06, .3, .06, .028, { m: 4 }), 0, .25, -.3, .1)));
  for (const s of [-1, 1]) L.push(P('metal', 'cushion', at(soft(.05, .008, .035, .003), s * .035, .525, -.12)));
  L.push(P('dark', 'cushion', at(soft(w - .05, .006, .045, .002), 0, .519, -.12)));
  return { list: L, pivot: { back: [0, pv[0], pv[1]], leg: [0, .4, -.3] } };
}
function bizSeat() {
  const pv = [.44, .2], L = [], w = .53;
  const B = (m, g, y, z) => L.push(P(m, 'back', onBack(g, y, z, pv)));
  L.push(P('bizFabric', 'cushion', at(soft(w, .15, .58, .06, { m: 6, deform: cushionBend }), 0, .44, -.08, .05)));
  B('bizFabric', soft(w, .34, .12, .05, { m: 6, deform: cushionBend && ((v, W) => { v.z -= .03 * (v.x / (W / 2)) ** 4 * (v.z < 0 ? 1 : 0); }) }), .16, 0);
  B('bizFabric', soft(w, .4, .12, .05, { m: 6, deform: (v, W) => { v.z -= .035 * (v.x / (W / 2)) ** 4 * (v.z < 0 ? 1 : 0); } }), .53, 0);
  B('leather', soft(.38, .19, .08, .036, { m: 5, deform: (v, W) => { v.z -= .06 * (v.x / (W / 2)) ** 4; } }), .7, -.06);
  L.push(P('shell', 'fixed', shellU(.62, .5, .1, 1.18)));
  for (const s of [-1, 1]) {
    L.push(P('shell', 'fixed', at(soft(.035, .6, .62, .014), s * .292, .3, -.18)));
    L.push(P('leatherDark', 'fixed', at(soft(.055, .05, .5, .022), s * .28, .62, -.16)));
  }
  L.push(P('dark', 'fixed', at(soft(.5, .32, .5, .03), 0, .18, 0)));
  L.push(P('metal', 'fixed', at(soft(.006, .006, .38, .002), .312, .92, .3)));
  L.push(P('lamp', 'fixed', at(soft(.02, .06, .02, .008), -.265, 1.02, .2)));
  for (const s of [-1, 1]) L.push(P('metal', 'cushion', at(soft(.05, .008, .04, .003), s * .035, .535, -.12)));
  L.push(P('dark', 'cushion', at(soft(w - .05, .006, .05, .002), 0, .53, -.12)));
  return { list: L, pivot: { back: [0, pv[0], pv[1]], leg: [0, 0, 0] } };
}
function consoleUnit(w, screen) {
  const L = [], t = .03, z0 = -1.72, z1 = -.74, len = z1 - z0, zc = (z0 + z1) / 2;
  for (const s of [-1, 1]) L.push(['shell', at(soft(t, .66, len, .012), s * (w / 2 - t / 2), .33, zc)]);
  L.push(['dark', at(soft(w - .05, .62, .02, .005), 0, .32, z0 + .02)]);
  L.push(['wood', at(soft(w, .03, len, .013), 0, .675, zc)]);
  L.push(['bizFabric', at(soft(w - .08, .12, .52, .045, { m: 4 }), 0, .4, -1.16)]);
  L.push(['dark', at(soft(w - .08, .3, .5, .01), 0, .18, -1.16)]);
  L.push(['lamp', at(soft(w * .5, .006, .01, .002), 0, .648, z1 - .06)]);
  if (screen) {
    const sw = Math.min(.46, w - .05), sh = sw * .58, zp = -1.24;
    L.push(['shell', at(soft(w, .56, .045, .02), 0, .95, zp)]);
    L.push(['dark', at(soft(sw + .025, sh + .03, .016, .007), 0, 1.02, zp + .026)]);
    L.push(['screen', at(new THREE.PlaneGeometry(sw, sh), 0, 1.02, zp + .036)]);
    L.push(['metal', at(cyl(.012, .012, .012, 12), w * .3, .8, zp + .026, Math.PI / 2)]);
  }
  return L;
}
function instanced(geo, mat, places, shadow = true) {
  const m = new THREE.InstancedMesh(geo, mat, places.length), M = new THREE.Matrix4();
  places.forEach((p, i) => m.setMatrixAt(i, M.makeTranslation(p[0], p[1] || 0, p[2])));
  m.castShadow = m.receiveShadow = shadow; m.frustumCulled = false;
  return m;
}
const byMat = pairs => { const o = {}; for (const [m, g] of pairs) (o[m] ||= []).push(g); return Object.entries(o).map(([m, l]) => [m, merge(l)]); };

export function buildCabin(mats) {
  const cabin = new THREE.Group(), ceiling = new THREE.Group();
  const models = {
    eco: coachSeat({ w: .44, sp: .485, fab: 'ecoFabric' }),
    prem: coachSeat({ w: .49, sp: .56, fab: 'premFabric', big: true }),
    biz: bizSeat(),
  };
  const fabric = { eco: 'ecoFabric', prem: 'premFabric', biz: 'bizFabric' }, sets = {};
  for (const cls in models) {
    const list = seats.filter(s => s.cls === cls);
    list.forEach((s, i) => { s.k = i; });
    sets[cls] = byMat(models[cls].list.map(p => [p.m, p.g.clone()])).map(([m, g]) => {
      const im = instanced(g, mats[m], list.map(s => [s.x, 0, s.z]));
      if (m === fabric[cls]) { im.userData.fabric = true; const c = new THREE.Color(1, 1, 1); list.forEach((s, i) => im.setColorAt(i, c)); }
      cabin.add(im); return im;
    });
  }
  // Business consoles sit in the row ahead of the seat they serve: footwell, screen and side table.
  const wide = [], slim = [], wideT = [], slimT = [];
  for (const s of seats.filter(s => s.cls === 'biz')) {
    const g = Math.sign(s.x);
    s.wall ? wide.push([g * (s.even ? 2.345 : 1.72), 0, s.z]) : slim.push([g * (s.even ? .815 : .19), 0, s.z]);
  }
  const zb = 10.2 + 8 * 1.08;
  for (const g of [-1, 1]) { wideT.push([g * 1.72, 0, zb]); slimT.push([g * .19, 0, zb]); }
  for (const [w, sc, pl] of [[.54, 1, wide], [.36, 1, slim], [.54, 0, wideT], [.36, 0, slimT]])
    for (const [m, g] of byMat(consoleUnit(w, sc))) cabin.add(instanced(g, mats[m], pl));

  // ---- side walls with real window openings, so sunlight comes through them ----
  const win = [], blank = [], n = Math.floor((Z1 - Z0) / STEP), noWin = {};
  for (const s of seats) if (s.wall && !s.window) noWin[Math.sign(s.x) + ':' + Math.round((s.z - Z0) / STEP - .5)] = 1;
  for (const side of [-1, 1]) for (let i = 0; i < n; i++) {
    const z = Z0 + (i + .5) * STEP;
    (DOORS.some(d => Math.abs(d - z) < .75) || noWin[side + ':' + i] ? blank : win).push([side, z]);
  }
  const angles = [];
  for (let i = 0; i < 48; i++) angles.push(i / 48 * Math.PI * 2);
  for (const [a, b] of [[STEP / 2, TOP - WIN_Y], [-STEP / 2, TOP - WIN_Y], [-STEP / 2, -WIN_Y], [STEP / 2, -WIN_Y]]) angles.push((Math.atan2(b, a) + Math.PI * 2) % (Math.PI * 2));
  angles.sort((a, b) => a - b); angles.push(angles[0] + Math.PI * 2);
  const oval = a => { const c = Math.cos(a), s = Math.sin(a), e = 3.2; const k = (Math.abs(c / WIN_W) ** e + Math.abs(s / WIN_H) ** e) ** (-1 / e); return [c * k, s * k]; };
  const rings = [[.8, .13], [.86, .06], [.94, .02], [1, .004], [1.05, -.006], [1.12, -.004], [1.2, 0]];
  const winGeo = side => surface(angles.length - 1, rings.length - 1 + 6, (u, v) => {
    const a = angles[Math.round(u * (angles.length - 1))], j = Math.round(v * (rings.length + 5)), [ox, oy] = oval(a);
    let x, y, d = 0;
    if (j < rings.length) { x = ox * rings[j][0]; y = oy * rings[j][0]; d = rings[j][1]; }
    else {
      const c = Math.cos(a), s = Math.sin(a), k = Math.min(Math.abs(c) < 1e-9 ? 1e9 : STEP / 2 / Math.abs(c), Math.abs(s) < 1e-9 ? 1e9 : (s > 0 ? TOP - WIN_Y : WIN_Y) / Math.abs(s));
      const t = (j - rings.length + 1) / 6; x = ox * 1.2 + (c * k - ox * 1.2) * t; y = oy * 1.2 + (s * k - oy * 1.2) * t;
    }
    return [side * (wallX(y + WIN_Y) + d), y + WIN_Y, x];
  }, side > 0);
  const blankGeo = side => surface(4, 14, (u, v) => [side * wallX(v * TOP), v * TOP, (u - .5) * STEP], side < 0);
  const paneGeo = side => surface(12, 12, (u, v) => { // superelliptic disc
    const a = u * Math.PI * 2, [x, y] = oval(a); return [side * (wallX(WIN_Y) + .1), y * v * .9 + WIN_Y, x * v * .9];
  });
  const paneMat = new THREE.MeshBasicMaterial({ color: '#04101f', transparent: true, opacity: .06, side: THREE.DoubleSide, depthWrite: false });
  const walls = new THREE.Group(); cabin.add(walls);
  for (const side of [-1, 1]) {
    walls.add(instanced(winGeo(side), mats.wall, win.filter(w => w[0] === side).map(w => [0, 0, w[1]])));
    walls.add(instanced(blankGeo(side), mats.wall, blank.filter(w => w[0] === side).map(w => [0, 0, w[1]])));
    const panes = instanced(paneGeo(side), paneMat, win.filter(w => w[0] === side).map(w => [0, 0, w[1]]), false); panes.renderOrder = 5; walls.add(panes);
    // dado rail along the floor
    walls.add(new THREE.Mesh(extrudeZ([[side * 2.56, .16], [side * 2.6, .17], [side * 2.68, .2]], Z0, Z1), mats.wall));
    walls.add(new THREE.Mesh(extrudeZ([[side * 2.56, 0], [side * 2.56, .16]], Z0, Z1), mats.laminate));
    for (const d of DOORS) {
      const slab = surface(12, 16, (u, v) => {
        const e = Math.min(u, 1 - u, v, 1 - v), y = .03 + v * 1.66; return [side * (wallX(y) - .1 * Math.min(1, e * 9) ** .5), y, d + (u - .5) * 1.08];
      }, side < 0);
      const m = new THREE.Mesh(slab, mats.wall); m.castShadow = m.receiveShadow = true; walls.add(m);
      walls.add(new THREE.Mesh(at(soft(.2, .34, .84, .08), side * 2.5, .42, d), mats.plastic));
      walls.add(new THREE.Mesh(at(soft(.03, .05, .34, .012), side * 2.6, .98, d + .1), mats.metal));
      walls.add(new THREE.Mesh(at(soft(.02, .16, .12, .05), side * 2.63, 1.32, d), mats.dark));
    }
  }
  // ---- floor ----
  const carpetG = new THREE.PlaneGeometry(5.36, Z1 - Z0); carpetG.rotateX(-Math.PI / 2); carpetG.translate(0, 0, (Z0 + Z1) / 2);
  { const u = carpetG.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 5.36, u.getY(i) * (Z1 - Z0)); }
  const floor = new THREE.Mesh(carpetG, mats.carpet); floor.receiveShadow = true; cabin.add(floor);
  for (const d of DOORS) { const m = new THREE.Mesh(new THREE.PlaneGeometry(5.36, 1.5).rotateX(-Math.PI / 2).translate(0, .004, d), mats.vinyl); m.receiveShadow = true; cabin.add(m); }

  // ---- lavatories, galleys, partitions ----
  const box = (x0, x1, y0, y1, z0, z1, mat, r = .02) => { const m = new THREE.Mesh(at(soft(x1 - x0, y1 - y0, z1 - z0, r), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat); m.castShadow = m.receiveShadow = true; cabin.add(m); return m; };
  for (const [a, b, c, d] of LAVS) {
    box(Math.max(a, -2.5), Math.min(b, 2.5), 0, 1.98, c, d, mats.laminate, .04);
    const inner = Math.abs(a) < Math.abs(b) ? a : b, s = Math.sign(inner) * (Math.abs(a) > 1 || Math.abs(b) > 1 ? -1 : 1), mid = (c + d) / 2, w = Math.min(.62, d - c - .1);
    box(inner + s * .012 - .012, inner + s * .012 + .012, .06, 1.86, mid - w / 2, mid + w / 2, mats.wall, .01);
    box(inner + s * .03 - .01, inner + s * .03 + .01, .92, 1.02, mid + w / 2 - .12, mid + w / 2 - .05, mats.metal, .005);
    box(inner + s * .03 - .004, inner + s * .03 + .004, 1.55, 1.62, mid - .05, mid + .05, mats.sign, .002);
  }
  for (const [a, b, c, d] of GALLEYS) {
    box(a, b, 0, 1.98, c, d, mats.plastic);
    for (const f of [c - .008, d + .008]) for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) {
      const w = (b - a) / 4; box(a + q * w + .015, a + (q + 1) * w - .015, [.06, .96, 1.32, 1.65][r], [.9, 1.28, 1.61, 1.94][r], f - .012, f + .012, r ? mats.metal : mats.wall, .008);
    }
  }
  for (const [a, b, z] of WALLS) { box(Math.max(a, -2.5), Math.min(b, 2.5), 0, 1.98, z - .02, z + .02, mats.laminate, .015); }
  // Wall-mounted screens for the first row of each section
  const bulk = seats.filter(s => s.row === 10 || s.row === 21 || (s.row === 37 && 'DFG'.includes(s.letter)));
  const bz = s => (s.row === 10 ? 20.42 : s.row === 21 ? 26.07 : 37.35);
  cabin.add(instanced(soft(.36, .24, .02, .009), mats.dark, bulk.map(s => [s.x, 1.12, bz(s) + .012])));
  cabin.add(instanced(new THREE.PlaneGeometry(.32, .186), mats.screen, bulk.map(s => [s.x, 1.12, bz(s) + .024]), false));

  // ---- ceiling, bins and light coves ----
  const add = (pts, z0, z1, mat, sh = true) => { const m = new THREE.Mesh(extrudeZ(pts, z0, z1), mat); m.castShadow = m.receiveShadow = sh; ceiling.add(m); };
  const curve = (pts, k = 40) => new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0)), false, 'centripetal').getPoints(k).map(p => [p.x, p.y]);
  for (const s of [-1, 1]) {
    const f = l => l.map(([x, y]) => [x * s, y]);
    add(f([[2.57, 1.7], [2.6, 1.735], [2.45, 1.75], [2.2, 1.752]]), Z0, Z1, mats.ceiling);
    add(f(curve([[2.2, 1.752], [1.85, 1.76], [1.66, 1.8], [1.56, 1.93], [1.56, 2.08], [1.62, 2.2], [1.7, 2.25]])), Z0, Z1, mats.ceiling);
    add(f([[2.46, 1.742], [2.38, 1.744]]), Z0, Z1, mats.led, false);
    add(f([[1.7, 2.26], [1.62, 2.275]]), Z0, Z1, mats.led, false);
    // open arch over business, centre bins further back
    add(f(curve([[1.75, 2.25], [1.5, 2.36], [1.0, 2.46], [.5, 2.51], [0, 2.52]])), Z0, 20.4, mats.ceiling);
    add(f(curve([[1.75, 2.25], [1.5, 2.33], [1.2, 2.35], [.98, 2.3], [.92, 2.24]])), 20.4, Z1, mats.ceiling);
    add(f(curve([[.92, 2.24], [.9, 2.1], [.84, 1.95], [.68, 1.87], [.4, 1.85], [0, 1.85]])), 20.4, Z1, mats.ceiling);
  }
  // Closes the space above the bins so no sunlight leaks in.
  add([[-2.75, 1.7], [-2.6, 2.3], [-1.6, 2.62], [0, 2.7], [1.6, 2.62], [2.6, 2.3], [2.75, 1.7]], Z0, Z1, mats.ceiling);
  // Fillers above partitions and lavatories, plus the two end bulkheads
  for (const [a, b, c, d] of [...LAVS, ...GALLEYS, ...WALLS.map(w => [w[0], w[1], w[2] - .02, w[2] + .02])]) {
    const m = new THREE.Mesh(at(soft(Math.min(b, 2.4) - Math.max(a, -2.4), .6, d - c, .01), (Math.max(a, -2.4) + Math.min(b, 2.4)) / 2, 2.26, (c + d) / 2), mats.ceiling); m.receiveShadow = true; ceiling.add(m);
  }
  for (const z of [Z0 + .03, Z1 - .03]) {
    box(-2.55, 2.55, 0, 1.98, z - .02, z + .02, mats.laminate, .01);
    ceiling.add(new THREE.Mesh(at(soft(4.6, .62, .04, .01), 0, 2.28, z), mats.ceiling));
  }
  const seams = [], plates = [], lights = [], signs = [];
  for (let z = 9; z < 49; z += 1.12) for (const s of [-1, 1]) seams.push([s * 1.553, 2.02, z]);
  const rows = {}; for (const s of seats) (rows[s.row + (s.x < -.8 ? 'l' : s.x > .8 ? 'r' : 'c')] ||= []).push(s);
  for (const k in rows) {
    const r = rows[k]; if (r[0].cls === 'biz' && k.endsWith('c')) continue;
    const x = k.endsWith('c') ? 0 : Math.sign(r[0].x) * 2.13, y = k.endsWith('c') ? 1.846 : 1.746, z = r[0].z - .12;
    plates.push([x, y, z]); for (const q of [-1, 0, 1]) lights.push([x + q * .09, y - .012, z - .03]); signs.push([x + .2, y - .013, z]);
  }
  ceiling.add(instanced(soft(.006, .2, .005, .002), mats.trim, seams, false));
  ceiling.add(instanced(soft(.56, .018, .17, .008), mats.trim, plates, false));
  ceiling.add(instanced(cyl(.017, .017, .006, 14), mats.lamp, lights, false));
  ceiling.add(instanced(soft(.05, .004, .05, .002), mats.sign, signs, false));
  cabin.add(ceiling);

  // Invisible boxes for picking seats from above
  const hit = instanced(new THREE.BoxGeometry(1, 1.2, 1), new THREE.MeshBasicMaterial(), seats.map(s => [s.x, .6, s.z]), false);
  { const M = new THREE.Matrix4(); for (const s of seats) { const w = s.cls === 'eco' ? .485 : s.cls === 'prem' ? .58 : .7; hit.setMatrixAt(s.i, M.makeScale(w, 1, s.cls === 'biz' ? 1 : .76).setPosition(s.x, .6, s.z)); } }
  hit.visible = false; hit.computeBoundingSphere(); cabin.add(hit);

  // ---- API ----
  const tint = (s, c) => { const im = sets[s.cls].find(m => m.userData.fabric); im.setColorAt(s.k, c); im.instanceColor.needsUpdate = true; };
  const show = (s, on) => { const M = new THREE.Matrix4(); on ? M.makeTranslation(s.x, 0, s.z) : M.makeScale(0, 0, 0); for (const im of sets[s.cls]) { im.setMatrixAt(s.k, M); im.instanceMatrix.needsUpdate = true; } };
  const partGeo = {};
  for (const cls in models) {
    const o = {}, { list, pivot } = models[cls];
    for (const p of list) (o[p.p + '|' + p.m] ||= []).push(p.g.clone());
    partGeo[cls] = Object.entries(o).map(([k, l]) => { const [part, m] = k.split('|'), g = merge(l), pv = pivot[part] || [0, 0, 0]; g.translate(-pv[0], -pv[1], -pv[2]); return { part, m, g, pv }; });
  }
  // Swaps one instanced seat for a jointed copy that can recline.
  function articulate(s) {
    show(s, false);
    const root = new THREE.Group(), parts = {}; root.position.set(s.x, 0, s.z);
    for (const { part, m, g, pv } of partGeo[s.cls]) {
      const h = parts[part] ||= root.add(new THREE.Group()).children.at(-1); h.position.set(...pv); h.userData.pv = pv;
      const me = new THREE.Mesh(g, mats[m]); me.castShadow = me.receiveShadow = true; h.add(me);
    }
    let duvet;
    if (s.cls === 'biz') {
      duvet = new THREE.Group();
      const b = new THREE.Mesh(at(soft(.5, .055, 1.5, .026, { m: 14, deform: v => { if (v.y > 0) v.y += .006 * Math.sin(v.x * 19 + v.z * 7) + .005 * Math.sin(v.z * 23 - v.x * 8); } }), 0, .545, -.92), mats.linen);
      const pl = new THREE.Mesh(at(soft(.44, .13, .3, .06, { m: 6 }), 0, .56, .24), mats.linen);
      for (const m of [b, pl]) { m.castShadow = m.receiveShadow = true; duvet.add(m); } root.add(duvet);
    }
    cabin.add(root);
    const pose = t => {
      const b = parts.back, c = parts.cushion;
      if (s.cls === 'biz') {
        b.rotation.x = t * (Math.PI / 2 - tilt); b.position.z = b.userData.pv[2] - .5 * t; b.position.y = b.userData.pv[1] - .01 * t; c.position.z = -.48 * t;
        duvet.visible = t > .55; duvet.scale.y = Math.min(1, Math.max(.01, (t - .55) / .35)); duvet.position.y = .5 * (1 - duvet.scale.y);
      } else {
        b.rotation.x = t * (s.cls === 'prem' ? .24 : .15); if (parts.leg) parts.leg.rotation.x = -t * 1;
        c.position.z = -.04 * t;
      }
    };
    pose(0);
    return { s, pose, free() { cabin.remove(root); show(s, true); } };
  }
  const showClass = (c, on) => { for (const im of sets[c]) im.visible = on; };
  return { showClass, cabin, ceiling, walls, hit, tint, articulate, paneMat };
}

// ---- meal, served on a tray ----
export function buildMeal(cls, mats) {
  const g = new THREE.Group(), add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const mk = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .6, envMapIntensity: .4, ...o });
  const china = mk('#f6f5f2', { roughness: .2, envMapIntensity: .8, side: THREE.DoubleSide }), biz = cls === 'biz', W = biz ? .5 : .4, D = biz ? .36 : .25;
  const plate = (r, x, z) => add(new THREE.LatheGeometry([[0, .004], [r * .62, .004], [r * .72, .009], [r, .018], [r, .021], [r * .7, .013], [r * .6, .008], [0, .008]].map(p => new THREE.Vector2(...p)), 48).translate(x, 0, z), china);
  add(at(soft(W, .018, D, .008), 0, -.012, 0), biz ? mats.wood : mats.plastic);
  if (biz) add(at(soft(W - .03, .003, D - .03, .001), 0, -.001, 0), mk('#5d7186', { roughness: .95 }));
  else add(at(soft(W - .05, .012, D - .03, .005), 0, .003, 0), mk('#2c3a4b'));
  const y = biz ? 0 : .01, food = (geo, c, r = .7) => { geo.translate(0, y, 0); add(geo, mk(c, { roughness: r })); };
  const px = biz ? -.03 : -.06, R0 = biz ? .125 : .085; plate(R0, px, .03).position.y = y;
  food(at(soft(.1, .026, .05, .012, { m: 5, deform: v => { v.y += .006 * Math.sin(v.x * 60); } }), px - .015, .024, .02, 0, .5), '#d9825b', .4); // salmon
  for (let i = 0; i < 7; i++) food(at(cyl(.004, .003, .075, 8), px + .035 + (i % 3) * .008, .014 + (i > 3 ? .007 : 0), .05 + i * .003, 0, .4 + i * .1, Math.PI / 2), '#5c8a3a', .5);
  for (let i = 0; i < 16; i++) { const a = i * 2.4, r = .006 * Math.sqrt(i) * 1.6; food(new THREE.SphereGeometry(.009, 10, 8).translate(px - .045 + Math.cos(a) * r, .017 + (i % 3) * .004, .065 + Math.sin(a) * r), '#e8d8ac'); }
  const sx = biz ? .17 : .1; plate(biz ? .058 : .045, sx, -.08).position.y = y;
  food(new THREE.SphereGeometry(.03, 20, 12, 0, 7, 0, 1.6).scale(1.15, .9, .85).translate(sx, .012, -.08), '#b98245');
  plate(biz ? .06 : .045, biz ? -.19 : -.1, biz ? -.1 : -.08).position.y = y;
  for (let i = 0; i < 9; i++) food(at(soft(.016, .012, .016, .004), (biz ? -.19 : -.1) + Math.cos(i * 2.4) * .006 * Math.sqrt(i) * 1.7, .017 + (i % 2) * .008, (biz ? -.1 : -.08) + Math.sin(i * 2.4) * .006 * Math.sqrt(i) * 1.7, i, i), ['#c8402f', '#7fa650', '#efe9dc'][i % 3], .45);
  const gx = biz ? .19 : .14, gz = biz ? .06 : .04;
  if (biz) {
    add(new THREE.LatheGeometry([[.03, .001], [.004, .004], [.0035, .07], [.02, .085], [.034, .115], [.031, .16], [.028, .165]].map(p => new THREE.Vector2(...p)), 32).translate(gx, y, gz), mats.glass);
    add(new THREE.LatheGeometry([[0, .087], [.019, .088], [.031, .112], [0, .112]].map(p => new THREE.Vector2(...p)), 32).translate(gx, y, gz), mk('#5a0f1c', { roughness: .1 }));
  } else {
    add(new THREE.LatheGeometry([[0, .002], [.024, .002], [.03, .08]].map(p => new THREE.Vector2(...p)), 28).translate(gx, y, gz), mats.glass);
    add(cyl(.0275, .0245, .05, 28).translate(gx, y + .03, gz), mk('#e39a2c', { roughness: .15 }));
  }
  for (const [i, x] of (biz ? [-.2, -.183, .115] : [.045, .058]).entries()) { add(at(soft(.004, .0025, .15, .001), x, y + .004, .05), mats.metal); add(at(soft(i ? .014 : .018, .003, .045, .0014), x, y + .004, -.03), mats.metal); }
  return g;
}
