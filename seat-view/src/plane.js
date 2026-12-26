import * as THREE from 'three';
import { surface, cyl, canvasTex } from './geo.js';
import { BRAND } from './brand.js';
import { CY, TOP, Z0, Z1 } from './cabin.js';
import { DOORS } from './layout.js';

// An original livery on a 787-9 sized airframe: 62.8 m long, 60.1 m span.
export function buildPlane() {
  const plane = new THREE.Group(), roof = new THREE.Group(), lower = new THREE.Group();
  const paint = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .32, clearcoat: .6, clearcoatRoughness: .15, side: THREE.DoubleSide, envMapIntensity: .8, ...o });
  const lines = canvasTex(1024, 1024, (c, w, h) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(60,75,95,.22)'; c.lineWidth = 1.2;
    for (let i = 0; i < 24; i++) { c.beginPath(); c.moveTo(0, i * h / 24); c.lineTo(w, i * h / 24); c.stroke(); }
    for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(i * w / 8, 0); c.lineTo(i * w / 8, h); c.stroke(); }
  });
  const white = paint(BRAND.body, { map: lines }), belly = paint('#c9ced3', { map: lines }), ink = paint(BRAND.tail), coral = paint(BRAND.stripe);
  const black = new THREE.MeshPhysicalMaterial({ color: '#070b10', roughness: .08, clearcoat: 1, side: THREE.DoubleSide });
  // radius and centre height along the body
  const prof = z => {
    const RR = 2.9;
    if (z < 9.5) { const t = Math.max(0, (z - 1) / 8.5), k = Math.pow(1 - (1 - t) ** 2.15, .56); return [RR * k, CY - 1.05 * (1 - t) ** 2.2]; }
    if (z > 46) { const t = (z - 46) / 17.8, k = 1 - t ** 1.75 * .93; return [RR * k, CY + 1.75 * t ** 1.8]; }
    return [RR, CY];
  };
  const patch = (z0, z1, a0, a1, nu, nv, off = 0) => surface(nu, nv, (u, v) => { const z = z0 + (z1 - z0) * v, a = a0 + (a1 - a0) * u, [r, y] = prof(z); return [Math.cos(a) * (r + off), y + Math.sin(a) * (r + off), z]; });
  const M = (g, m, p, sh = true) => { const x = new THREE.Mesh(g, m); x.castShadow = sh; x.receiveShadow = true; p.add(x); return x; };
  const cut = Math.asin((TOP - CY) / 2.9), be = -.62;
  M(patch(1.001, Z0, 0, Math.PI * 2, 64, 40), white, plane);
  M(patch(Z1, 63.8, 0, Math.PI * 2, 64, 30), white, plane);
  M(patch(Z0, Z1, cut, Math.PI - cut, 40, 90), white, roof);
  M(patch(Z0, Z1, be, cut, 14, 90), white, lower); M(patch(Z0, Z1, Math.PI - cut, Math.PI - be, 14, 90), white, lower);
  M(patch(Z0, Z1, Math.PI - be, Math.PI * 2 + be, 40, 60), belly, lower);
  // coral cheat line rising into the tail
  for (const s of [0, 1]) M(surface(2, 120, (u, v) => { const z = 9 + v * 52, [r, y] = prof(z), a0 = -.36 + .95 * Math.max(0, (v - .62) / .38) ** 1.7, a = a0 + u * (.035 + .16 * v ** 3), q = s ? Math.PI - a : a; return [Math.cos(q) * (r + .012), y + Math.sin(q) * (r + .012), z]; }), coral, lower, false);
  // cockpit glazing
  const cp = [[.12, .62, 3.25, 4.75], [.68, 1.52, 2.75, 3.85]];
  for (const [a0, a1, z0, z1] of cp) for (const s of [0, 1]) M(surface(12, 8, (u, v) => { const a = a0 + (a1 - a0) * u, z = z0 + (z1 - z0) * v + (a0 < .5 ? (1 - u) * .35 : (1 - u) * .45), [r, y] = prof(z), q = s ? Math.PI - a : a; return [Math.cos(q) * (r + .015), y + Math.sin(q) * (r + .015), z]; }), black, plane, false);
  // cabin windows and door outlines on the skin
  const spots = [];
  for (let z = Z0 + .305 + .61 * 3; z < 49; z += .61) if (!DOORS.some(d => Math.abs(d - z) < .75)) for (const s of [-1, 1]) spots.push([s * (Math.cos(Math.asin((1.14 - CY) / 2.9)) * 2.9 + .004), 1.14, z]);
  const ov = new THREE.InstancedMesh(cyl(1, 1, .02, 28).rotateZ(Math.PI / 2).scale(1, .235, .142), black, spots.length), mt = new THREE.Matrix4();
  spots.forEach((p, i) => ov.setMatrixAt(i, mt.makeTranslation(...p))); ov.frustumCulled = false; lower.add(ov);
  const seam = new THREE.MeshStandardMaterial({ color: '#8c98a4', roughness: .6 });
  for (const d of DOORS) for (const s of [-1, 1]) for (const e of [-.55, .55]) M(surface(1, 14, (u, v) => { const y = -.05 + v * 1.9, [r, c] = prof(d); return [s * (Math.sqrt(r * r - (y - c) ** 2) + .006), y, d + e + (u - .5) * .025]; }), Object.assign(seam, { side: THREE.DoubleSide }), lower, false);
  // rim that caps the opened fuselage
  for (const s of [-1, 1]) M(surface(1, 40, (u, v) => { const z = Z0 + (Z1 - Z0) * v, [r, c] = prof(z); return [s * (2.56 + u * (Math.sqrt(r * r - (TOP - c) ** 2) - 2.56)), TOP + .001, z]; }), coral, lower, false);

  // lifting surfaces, st = [span, lead, chord, rise, thickness]
  const foil = (st, mat, map, nv = 40) => {
    const lerpSt = v => { const q = v * (st.length - 1), i = Math.min(st.length - 2, Math.floor(q)), f = q - i; return st[i].map((a, k) => a + (st[i + 1][k] - a) * f); };
    return new THREE.Mesh(surface(44, nv, (u, v) => {
      const [sp, le, ch, ri, th] = lerpSt(v), a = u * Math.PI * 2, x = (1 + Math.cos(a)) / 2;
      const y = 5 * th * ch * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1036 * x ** 4) * (a < Math.PI ? 1 : -.75);
      return map(sp, ri + y, le + ch * x);
    }), mat);
  };
  const wingTex = canvasTex(1024, 1024, (c, w, h) => {
    c.fillStyle = '#a9b1b8'; c.fillRect(0, 0, w, h);
    // u runs trailing edge -> leading edge -> trailing edge
    const band = (x, l, col) => { c.fillStyle = col; c.fillRect(x * w, 0, l * w, h); };
    band(.41, .18, '#c3c9ce');
    c.strokeStyle = 'rgba(50,62,78,.5)'; c.lineWidth = 2;
    for (const x of [.17, .245, .405, .595, .83]) { c.beginPath(); c.moveTo(x * w, 0); c.lineTo(x * w, h * .93); c.stroke(); }
    c.lineWidth = 2.5; for (const y of [.12, .3, .33, .47, .63, .8, .92]) { c.beginPath(); c.moveTo(0, y * h); c.lineTo(.17 * w, y * h); c.stroke(); }
    c.strokeStyle = 'rgba(50,62,78,.35)'; for (let i = 1; i < 8; i++) { c.beginPath(); c.moveTo(.17 * w, (i / 9 + .05) * h); c.lineTo(.245 * w, (i / 9 + .05) * h); c.stroke(); }
    c.strokeStyle = 'rgba(50,62,78,.16)'; for (let i = 1; i < 22; i++) { c.beginPath(); c.moveTo(.245 * w, i / 22 * h); c.lineTo(.405 * w, i / 22 * h); c.stroke(); }
    c.fillStyle = 'rgba(60,72,88,.4)'; for (let i = 0; i < 9; i++) c.fillRect(.31 * w, (i + .6) / 10 * h, 9, 4);
    c.strokeStyle = 'rgba(200,70,40,.55)'; c.strokeRect(.26 * w, .01 * h, .13 * w, .84 * h);
  });
  const wingM = new THREE.MeshStandardMaterial({ map: wingTex, roughness: .42, metalness: .1, side: THREE.DoubleSide, envMapIntensity: .8 });
  const rise = x => -1.15 + .05 * x + .0036 * x * x;
  const wst = [];
  for (let i = 0; i <= 20; i++) {
    const x = 1.8 + (30.05 - 1.8) * i / 20, tip = Math.max(0, (x - 25.8) / 4.25);
    const le = 22 + (x - 1.8) * .655 + tip * tip * 2.3, te = x < 10 ? 34.8 + (x - 1.8) * .13 : 35.87 + (x - 10) * .43 + tip * tip * 1.5;
    wst.push([x, le, Math.max(.35, te - le), rise(x), .12 - .035 * i / 20]);
  }
  const lamps = [], fans = [];
  for (const s of [-1, 1]) {
    const w = foil(wst, wingM, (a, b, c) => [s * a, b, c], 60); w.castShadow = w.receiveShadow = true; plane.add(w);
    for (const [x, l] of [[6.2, 3.6], [12.5, 3.2], [17, 2.7], [21.5, 2.2]]) {
      const te = x < 10 ? 35.4 : 35.87 + (x - 10) * .43; M(new THREE.SphereGeometry(1, 20, 14).scale(.2, .26, l / 2).translate(s * x, rise(x) - .22, te - l * .22), wingM, plane);
    }
    const hs = foil([[.4, 55.2, 5.6, 2.1, .1], [5, 58.9, 3.6, 2.5, .1], [9.4, 62.1, 1.9, 2.95, .09], [9.9, 62.9, .9, 3, .08]], white, (a, b, c) => [s * a, b, c]); hs.castShadow = true; plane.add(hs);
    // engine
    const e = new THREE.Group(); e.position.set(s * 9.75, -2.35, 21.2); plane.add(e);
    const lathe = (pts, m) => M(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 64).rotateX(Math.PI / 2), m, e);
    lathe([[1.42, .35], [1.45, .12], [1.55, 0], [1.68, .06], [1.8, .35]], paint('#c9cdd1', { metalness: .85, roughness: .22 }));
    lathe([[1.8, .35], [1.9, .9], [1.93, 1.8], [1.86, 3], [1.66, 4.2]], ink);
    lathe([[1.42, .35], [1.4, .9], [1.4, 1.4], [1.36, 4.2], [1.64, 4.2]], new THREE.MeshStandardMaterial({ color: '#4a5058', roughness: .5, side: THREE.DoubleSide }));
    lathe([[1.0, 3], [.98, 4.6], [.72, 5.5], [.7, 5.5], [.45, 5.3], [.02, 6.3]], paint('#6b6660', { metalness: .8, roughness: .4 }));
    M(patchChevron(), ink, e);
    const fan = new THREE.Group(); fan.position.z = 1.1; e.add(fan); fans.push(fan);
    const blade = surface(4, 10, (u, v) => { const r = .36 + v * 1.03, tw = .5 + v * .75, c = (u - .5) * (.3 + .14 * v), b = .12 * Math.sin(v * 3); return [r, Math.sin(tw) * c + b * .5, Math.cos(tw) * c]; });
    const bm = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ color: '#23272d', roughness: .35, metalness: .6, side: THREE.DoubleSide }), 18);
    for (let i = 0; i < 18; i++) bm.setMatrixAt(i, mt.makeRotationZ(i / 18 * Math.PI * 2)); fan.add(bm);
    M(new THREE.SphereGeometry(.38, 28, 16, 0, 7, 0, Math.PI / 2).scale(1, 1.5, 1).rotateX(-Math.PI / 2), ink, fan);
    M(new THREE.CircleGeometry(1.4, 40).translate(0, 0, .35), new THREE.MeshBasicMaterial({ color: '#05070a', side: THREE.DoubleSide }), fan, false);
    const py = foil([[-.45, 3.1, 5.5, 0, .055], [1.1, 4.2, 6.4, 0, .05], [2.1, 5.6, 6.5, 0, .05]], white, (a, b, c) => [b, a + .9, c], 6); e.add(py);
    lamps.push([s * 30, rise(30), 42.3, s < 0 ? '#ff2a1c' : '#28ff6a']);
  }
  function patchChevron() { return surface(128, 3, (u, v) => { const a = u * Math.PI * 2, c = Math.abs(((u * 16) % 1) - .5) * 2, z = 4.2 + v * (.42 * (1 - c) + .02), r = 1.66 - v * .1; return [Math.cos(a) * r, Math.sin(a) * r, z]; }); }
  // tail fin
  const tail = canvasTex(1024, 1024, (c, w, h) => {
    c.fillStyle = BRAND.tail; c.fillRect(0, 0, w, h);
    for (const [y, t, col] of [[.2, .1, BRAND.stripe], [.36, .055, BRAND.stripeSoft], [.47, .03, '#dfe6ea']]) { c.fillStyle = col; for (const m of [0, 1]) { c.beginPath(); const X = u => (m ? w - u : u); c.moveTo(X(0), (y + .18) * h); c.quadraticCurveTo(X(w * .3), y * h, X(w * .5), y * h); c.lineTo(X(w * .5), (y + t) * h); c.quadraticCurveTo(X(w * .3), (y + t) * h, X(0), (y + t + .24) * h); c.fill(); } }
  });
  if (BRAND.tailLogo) { const im = new Image(); im.onload = () => { const c = tail.image.getContext('2d'), k = Math.min(330 / im.width, 420 / im.height), w = im.width * k, h = im.height * k; for (const x of [256, 768]) { c.save(); c.translate(x, 500); c.scale(x < 512 ? 1 : -1, -1); c.drawImage(im, -w / 2, -h / 2, w, h); c.restore(); } tail.needsUpdate = true; }; im.src = BRAND.tailLogo; }
  const fin = foil([[2.4, 51.5, 9.2, 0, .09], [4, 53.6, 7.6, 0, .1], [8, 57.6, 5.1, 0, .1], [11, 60.7, 3.1, 0, .09], [11.6, 61.7, 2, 0, .06]], paint('#ffffff', { map: tail }), (a, b, c) => [b, a, c]); fin.castShadow = true; plane.add(fin);
  const glow = new THREE.Group();
  for (const [x, y, z, c] of [...lamps, [0, 3.72, 30, '#ff3b22'], [0, 2.7, 63.9, '#ffffff']]) { const m = new THREE.Mesh(new THREE.SphereGeometry(.09, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(5) })); m.position.set(x, y, z); glow.add(m); if (y === 3.72) { m.userData.beacon = true; roof.add(m); m.position.y = 3.7; } }
  plane.add(roof, lower, glow);
  return { plane, roof, lower, fans, beacon: roof.children.find(o => o.userData.beacon) };
}
