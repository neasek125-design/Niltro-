import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// Rounded, subdivided box that can be bent into cushions. UVs are in metres.
export function soft(w, h, d, r = 0.03, { k = r < .016 ? 1 : 2, m = 1, deform } = {}) {
  r = Math.min(r, w / 2, h / 2, d / 2);
  const g = new THREE.BoxGeometry(1, 1, 1, 2 * k + m, 2 * k + m, 2 * k + m);
  const p = g.attributes.position, nr = g.attributes.normal, uv = g.attributes.uv, n = 2 * k + m;
  const map = (t, size) => {
    const i = Math.round((t + 0.5) * n), half = size / 2;
    if (i <= k) return -half + r * (1 - Math.tan((1 - i / k) * Math.PI / 4));
    if (i >= n - k) return half - r * (1 - Math.tan((1 - (n - i) / k) * Math.PI / 4));
    return -half + r + (size - 2 * r) * (i - k) / m;
  };
  const v = new THREE.Vector3(), c = new THREE.Vector3(), key = [];
  for (let i = 0; i < p.count; i++) {
    v.set(map(p.getX(i), w), map(p.getY(i), h), map(p.getZ(i), d));
    c.set(THREE.MathUtils.clamp(v.x, -w / 2 + r, w / 2 - r), THREE.MathUtils.clamp(v.y, -h / 2 + r, h / 2 - r), THREE.MathUtils.clamp(v.z, -d / 2 + r, d / 2 - r));
    const e = v.clone().sub(c);
    if (e.lengthSq() > 1e-12) v.copy(c).add(e.setLength(r));
    const ax = Math.abs(nr.getX(i)), ay = Math.abs(nr.getY(i));
    if (ax > 0.5) uv.setXY(i, v.z, v.y); else if (ay > 0.5) uv.setXY(i, v.x, v.z); else uv.setXY(i, v.x, v.y);
    if (deform) deform(v, w, h, d);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  // Smooth normals across the box edges, while keeping the per-face UVs.
  const bare = new THREE.BufferGeometry();
  bare.setAttribute('position', p.clone()); bare.setIndex(g.index.clone());
  const s = mergeVertices(bare, 1e-5); s.computeVertexNormals();
  const table = new Map(), hash = (a, i) => `${a.getX(i).toFixed(4)},${a.getY(i).toFixed(4)},${a.getZ(i).toFixed(4)}`;
  for (let i = 0; i < s.attributes.position.count; i++) table.set(hash(s.attributes.position, i), i);
  for (let i = 0; i < p.count; i++) {
    const j = table.get(hash(p, i));
    if (j !== undefined) nr.setXYZ(i, s.attributes.normal.getX(j), s.attributes.normal.getY(j), s.attributes.normal.getZ(j));
  }
  return g;
}
export const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) =>
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
export const cyl = (r0, r1, h, s = 20) => new THREE.CylinderGeometry(r0, r1, h, s);
export const merge = list => {
  const l = list.map(g => { const n = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(a)) n.deleteAttribute(a); return n; });
  return mergeVertices(mergeGeometries(l), 1e-5);
};
// Grid surface from fn(u, v) -> [x, y, z].
export function surface(nu, nv, fn, flip = false) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...fn(i / nu, j / nv)); uv.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
export function extrudeZ(points, z0, z1) {
  const g = surface(points.length - 1, 1, (u, v) => { const p = points[Math.round(u * (points.length - 1))]; return [p[0], p[1], z0 + (z1 - z0) * v]; });
  return g;
}

// ---- procedural textures ----
export function canvasTex(w, h, draw, { srgb = true, repeat } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  return t;
}
function fromHeight(n, height, strength) {
  const f = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) f[y * n + x] = height(x, y);
  return canvasTex(n, n, ctx => {
    const im = ctx.createImageData(n, n), H = (x, y) => f[((y + n) % n) * n + ((x + n) % n)];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = (H(x - 1, y) - H(x + 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength, l = 1 / Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
      im.data[i] = (dx * l * .5 + .5) * 255; im.data[i + 1] = (dy * l * .5 + .5) * 255; im.data[i + 2] = (l * .5 + .5) * 255; im.data[i + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
  }, { srgb: false });
}
let seed = 7; export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export function valueNoise(n, cells) {
  const g = Float32Array.from({ length: cells * cells }, rnd), s = t => t * t * (3 - 2 * t);
  return (x, y) => {
    const fx = x / n * cells, fy = y / n * cells, ix = Math.floor(fx), iy = Math.floor(fy), u = s(fx - ix), v = s(fy - iy);
    const G = (a, b) => g[((b % cells + cells) % cells) * cells + ((a % cells + cells) % cells)];
    return (G(ix, iy) * (1 - u) + G(ix + 1, iy) * u) * (1 - v) + (G(ix, iy + 1) * (1 - u) + G(ix + 1, iy + 1) * u) * v;
  };
}
export function weave(base, accent, mix = .35) {
  const n = 256, c = 32, ya = Float32Array.from({ length: c * c }, rnd), a = new THREE.Color(base).convertLinearToSRGB(), b = new THREE.Color(accent).convertLinearToSRGB();
  const cell = n / c, H = (x, y) => {
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell), u = (x % cell) / cell - .5, v = (y % cell) / cell - .5;
    return (cx + cy) % 2 ? Math.sqrt(Math.max(0, 1 - 3.6 * v * v)) * (1 - .6 * u * u) : Math.sqrt(Math.max(0, 1 - 3.6 * u * u)) * (1 - .6 * v * v);
  };
  const map = canvasTex(n, n, ctx => {
    const im = ctx.createImageData(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const t = ya[Math.floor(y / cell) * c + Math.floor(x / cell)], q = t < mix ? 1 : t * .25, h = .62 + .38 * H(x, y), i = (y * n + x) * 4;
      im.data[i] = (a.r + (b.r - a.r) * q) * h * 255; im.data[i + 1] = (a.g + (b.g - a.g) * q) * h * 255; im.data[i + 2] = (a.b + (b.b - a.b) * q) * h * 255; im.data[i + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
  }, { repeat: [26, 26] });
  const normalMap = fromHeight(n, H, 1.6); normalMap.repeat.set(26, 26);
  return { map, normalMap };
}
export function leatherNormal() {
  const n = 256, a = valueNoise(n, 40), b = valueNoise(n, 90);
  const t = fromHeight(n, (x, y) => Math.abs(a(x, y) - .5) * 2 + b(x, y) * .5, 1.4); t.repeat.set(7, 7); return t;
}
export function carpet() {
  const n = 512, a = valueNoise(n, 128), b = valueNoise(n, 12);
  return canvasTex(n, n, ctx => {
    const im = ctx.createImageData(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const line = Math.sin((x + Math.sin(y / n * Math.PI * 4) * 14) / n * Math.PI * 16) > .93 ? 26 : 0, v = .7 + .5 * a(x, y) + .12 * b(x, y), i = (y * n + x) * 4;
      im.data[i] = 38 * v + line; im.data[i + 1] = 46 * v + line; im.data[i + 2] = 62 * v + line * .7; im.data[i + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
  });
}
export function veneer() {
  const n = 512, a = valueNoise(n, 5), b = valueNoise(n, 64);
  return canvasTex(n, n, ctx => {
    const im = ctx.createImageData(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const g = .5 + .5 * Math.sin(y / n * Math.PI * 28 + a(x, y) * 9), v = .72 + .2 * g + .16 * b(x / 6, y), i = (y * n + x) * 4;
      im.data[i] = 118 * v; im.data[i + 1] = 84 * v; im.data[i + 2] = 58 * v; im.data[i + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
  }, { repeat: [1.4, 1.4] });
}
