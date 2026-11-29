// העיר: תכנון רשת רחובות, בניינים, מדרכות, פנסי רחוב ופארקים
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- planning (pure data)
export function planCity(baseHeight, SIZE, rand, n = 8, block = 48, road = 12) {
  const half = (n * block) / 2;
  let best = null;
  const lim = SIZE * 0.3;
  for (let gx = -lim; gx <= lim; gx += 40) {
    for (let gz = -lim; gz <= lim; gz += 40) {
      let sum = 0, sum2 = 0, minH = Infinity, cnt = 0;
      for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
        const h = baseHeight(gx + (i * (half + 40)) / 3, gz + (j * (half + 40)) / 3);
        sum += h; sum2 += h * h; minH = Math.min(minH, h); cnt++;
      }
      if (minH < 2.5) continue;
      const mean = sum / cnt, variance = sum2 / cnt - mean * mean;
      const score = variance + Math.max(0, mean - 40) * 25 + Math.hypot(gx, gz) * 0.05;
      if (!best || score < best.score) best = { gx, gz, mean, score };
    }
  }
  if (!best) best = { gx: 0, gz: 0, mean: 10 };
  const city = {
    x: best.gx, z: best.gz, h: Math.max(6, best.mean), n, block, road, half,
    buildings: [], parks: [], lots: [],
  };
  const top = city.h + 0.2; // sidewalk / lot surface
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const x0 = city.x - half + i * block + road / 2, z0 = city.z - half + j * block + road / 2;
      const x1 = x0 + block - road, z1 = z0 + block - road;
      const cdist = Math.hypot(i - (n - 1) / 2, j - (n - 1) / 2) / ((n / 2) * 1.414);
      const core = 1 - cdist; // 1 = downtown
      const r = rand();
      if (r < 0.1 && cdist > 0.25) { city.parks.push({ x0, z0, x1, z1 }); city.lots.push({ x0, z0, x1, z1, park: true }); continue; }
      city.lots.push({ x0, z0, x1, z1, park: false });
      if (r < 0.1 + 0.6 * core * core + 0.08) {
        // tower
        const inset = 3 + rand() * 3;
        const h = 28 + core * core * 120 * (0.5 + rand() * 0.6) + rand() * 15;
        const style = rand() < 0.65 ? 'glass' : 'concrete';
        city.buildings.push({ x0: x0 + inset, z0: z0 + inset, x1: x1 - inset, z1: z1 - inset, y0: top - 0.4, y1: top + h, style });
        if (rand() < 0.6) {
          const w = (x1 - x0 - 2 * inset) * 0.35, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
          city.buildings.push({ x0: cx - w, z0: cz - w * 0.8, x1: cx + w, z1: cz + w * 0.8, y0: top + h, y1: top + h + 4 + rand() * 6, style: 'concrete', roofOnly: true });
        }
      } else {
        // 2x2 low/mid-rise
        const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, g = 0.8, inset = 2;
        const cells = [[x0 + inset, z0 + inset, mx - g, mz - g], [mx + g, z0 + inset, x1 - inset, mz - g], [x0 + inset, mz + g, mx - g, z1 - inset], [mx + g, mz + g, x1 - inset, z1 - inset]];
        for (const [a, b, c, d] of cells) {
          if (rand() < 0.12) continue;
          const h = 7 + rand() * (14 + core * 30);
          const style = rand() < 0.5 ? 'brick' : rand() < 0.6 ? 'concrete' : 'glass';
          city.buildings.push({ x0: a, z0: b, x1: c, z1: d, y0: top - 0.4, y1: top + h, style });
        }
      }
    }
  }
  return city;
}

export function cityBlend(city, x, z) {
  const d = Math.max(Math.abs(x - city.x), Math.abs(z - city.z));
  return 1 - smooth(city.half + 14, city.half + 110, d);
}
export function inCity(city, x, z, margin = 0) {
  return Math.abs(x - city.x) < city.half + city.road / 2 + margin && Math.abs(z - city.z) < city.half + city.road / 2 + margin;
}
// extra height of raised lots/sidewalks
export function lotLift(city, x, z) {
  const lx = x - (city.x - city.half), lz = z - (city.z - city.half), span = city.n * city.block;
  if (lx < 0 || lz < 0 || lx > span || lz > span) return 0;
  const mx = lx % city.block, mz = lz % city.block, r = city.road / 2;
  return mx > r && mx < city.block - r && mz > r && mz < city.block - r ? 0.2 : 0;
}
export function hitBuilding(city, x, z, r) {
  if (!inCity(city, x, z, 10)) return null;
  for (const b of city.buildings) {
    if (b.roofOnly) continue;
    if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) return b;
  }
  return null;
}
// push a point (Vector3) out of any building it overlaps
export function pushOutOfBuildings(city, p, r) {
  const b = hitBuilding(city, p.x, p.z, r);
  if (!b) return false;
  const dl = p.x - (b.x0 - r), dr = b.x1 + r - p.x, dt = p.z - (b.z0 - r), db = b.z1 + r - p.z;
  const m = Math.min(dl, dr, dt, db);
  if (m === dl) p.x = b.x0 - r; else if (m === dr) p.x = b.x1 + r; else if (m === dt) p.z = b.z0 - r; else p.z = b.z1 + r;
  return true;
}

// ---------------------------------------------------------------- textures
function canvasTex(size, draw, srgb = true, rep = true) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  draw(cv.getContext('2d'), size);
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function speckle(ctx, s, rand, n, colors, size = 2) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
    ctx.globalAlpha = 0.15 + rand() * 0.35;
    ctx.fillRect(rand() * s, rand() * s, size * rand() + 0.5, size * rand() + 0.5);
  }
  ctx.globalAlpha = 1;
}
// 8x8 window cells per texture; one cell = 4 m wide x 3.5 m tall
function facadeTextures(style, rand) {
  const S = 512, C = 64;
  const lit = [];
  for (let i = 0; i < 64; i++) lit.push(rand() < 0.38 ? 0.45 + rand() * 0.55 : 0);
  const warm = ['#ffd49a', '#ffe3b8', '#fff0d0', '#d8e8ff', '#ffc47a'];
  const litCol = lit.map(() => warm[Math.floor(rand() * warm.length)]);
  const win = { glass: [2, 3, 60, 56], concrete: [12, 14, 40, 34], brick: [16, 12, 32, 38] }[style];
  const map = canvasTex(S, (ctx) => {
    if (style === 'glass') {
      ctx.fillStyle = '#1c2a36'; ctx.fillRect(0, 0, S, S);
      for (let cy = 0; cy < 8; cy++) for (let cx = 0; cx < 8; cx++) {
        const g = ctx.createLinearGradient(0, cy * C, 0, cy * C + C);
        const b = 0.8 + rand() * 0.4;
        g.addColorStop(0, `rgb(${70 * b},${100 * b},${125 * b})`); g.addColorStop(1, `rgb(${28 * b},${44 * b},${58 * b})`);
        ctx.fillStyle = g; ctx.fillRect(cx * C + win[0], cy * C + win[1], win[2], win[3]);
      }
      ctx.fillStyle = '#8e9aa3';
      for (let i = 0; i <= 8; i++) { ctx.fillRect(i * C - 1, 0, 2, S); ctx.fillRect(0, i * C - 2, S, 4); }
    } else if (style === 'concrete') {
      ctx.fillStyle = '#b9b5ac'; ctx.fillRect(0, 0, S, S);
      speckle(ctx, S, rand, 9000, ['#9d998f', '#cfcbc2', '#8a877f']);
      for (let cy = 0; cy < 8; cy++) for (let cx = 0; cx < 8; cx++) {
        const x = cx * C + win[0], y = cy * C + win[1];
        ctx.fillStyle = '#7d7a73'; ctx.fillRect(x - 2, y - 2, win[2] + 4, win[3] + 6);
        const g = ctx.createLinearGradient(0, y, 0, y + win[3]);
        g.addColorStop(0, '#3a4a58'); g.addColorStop(1, '#1b232b');
        ctx.fillStyle = g; ctx.fillRect(x, y, win[2], win[3]);
        ctx.fillStyle = '#d8d4cb'; ctx.fillRect(x - 3, y + win[3] + 2, win[2] + 6, 3);
        ctx.fillStyle = '#555'; ctx.fillRect(x + win[2] / 2 - 1, y, 2, win[3]);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      for (let i = 0; i < 8; i++) ctx.fillRect(0, i * C + C - 3, S, 3);
    } else {
      ctx.fillStyle = '#8b4c37'; ctx.fillRect(0, 0, S, S);
      for (let y = 0; y < S; y += 6) {
        ctx.fillStyle = '#a89482'; ctx.fillRect(0, y, S, 1);
        for (let x = (y / 6) % 2 ? 0 : 7; x < S; x += 14) {
          ctx.fillRect(x, y, 1, 6);
          ctx.fillStyle = `rgba(${90 + rand() * 60},${40 + rand() * 25},${30 + rand() * 15},0.5)`; ctx.fillRect(x + 1, y + 1, 13, 5);
          ctx.fillStyle = '#a89482';
        }
      }
      for (let cy = 0; cy < 8; cy++) for (let cx = 0; cx < 8; cx++) {
        const x = cx * C + win[0], y = cy * C + win[1];
        ctx.fillStyle = '#e8e2d6'; ctx.fillRect(x - 3, y - 3, win[2] + 6, win[3] + 6);
        const g = ctx.createLinearGradient(0, y, 0, y + win[3]);
        g.addColorStop(0, '#41505c'); g.addColorStop(1, '#1a2026');
        ctx.fillStyle = g; ctx.fillRect(x, y, win[2], win[3]);
        ctx.fillStyle = '#e8e2d6'; ctx.fillRect(x, y + win[3] / 2 - 1, win[2], 2); ctx.fillRect(x + win[2] / 2 - 1, y, 2, win[3]);
        ctx.fillStyle = '#cfc6b5'; ctx.fillRect(x - 5, y + win[3] + 3, win[2] + 10, 4);
      }
    }
  });
  const emissive = canvasTex(S, (ctx) => {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, S, S);
    for (let cy = 0; cy < 8; cy++) for (let cx = 0; cx < 8; cx++) {
      const l = lit[cy * 8 + cx]; if (!l) continue;
      ctx.globalAlpha = l; ctx.fillStyle = litCol[cy * 8 + cx];
      ctx.fillRect(cx * C + win[0], cy * C + win[1], win[2], win[3]);
      ctx.globalAlpha = l * 0.5; ctx.fillStyle = '#000';
      if (rand() < 0.5) ctx.fillRect(cx * C + win[0], cy * C + win[1], win[2] * (0.2 + rand() * 0.5), win[3]); // blinds
    }
    ctx.globalAlpha = 1;
  });
  return { map, emissive };
}

// windows drawn over a photo wall texture: rgb = window colour, alpha = window mask
function windowOverlay(style, rand) {
  const S = 1024, C = 128;
  const win = style === 'brick' ? [32, 24, 64, 78] : [22, 26, 84, 70];
  const lit = [];
  for (let i = 0; i < 64; i++) lit.push(rand() < 0.38 ? 0.45 + rand() * 0.55 : 0);
  const warm = ['#ffd49a', '#ffe3b8', '#fff0d0', '#d8e8ff', '#ffc47a'];
  const overlay = canvasTex(S, (ctx) => {
    ctx.clearRect(0, 0, S, S);
    for (let cy = 0; cy < 8; cy++) for (let cx = 0; cx < 8; cx++) {
      const x = cx * C + win[0], y = cy * C + win[1], w = win[2], h = win[3];
      ctx.fillStyle = style === 'brick' ? '#e6e0d4' : '#5d6266';            // frame
      ctx.fillRect(x - 5, y - 5, w + 10, h + 10);
      ctx.fillStyle = style === 'brick' ? '#d2cabb' : '#9a9a96';            // sill
      ctx.fillRect(x - 9, y + h + 4, w + 18, 7);
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      const b = 0.85 + rand() * 0.3;
      g.addColorStop(0, `rgb(${52 * b},${66 * b},${80 * b})`); g.addColorStop(1, `rgb(${16 * b},${21 * b},${27 * b})`);
      ctx.fillStyle = g; ctx.fillRect(x, y, w, h);                           // glass
      ctx.fillStyle = style === 'brick' ? '#e6e0d4' : '#5d6266';
      ctx.fillRect(x + w / 2 - 2, y, 4, h);                                   // mullion
      if (style === 'brick') ctx.fillRect(x, y + h * 0.42, w, 4);
    }
  });
  const emissive = canvasTex(S, (ctx) => {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, S, S);
    for (let cy = 0; cy < 8; cy++) for (let cx = 0; cx < 8; cx++) {
      const l = lit[cy * 8 + cx]; if (!l) continue;
      ctx.globalAlpha = l; ctx.fillStyle = warm[Math.floor(rand() * warm.length)];
      ctx.fillRect(cx * C + win[0], cy * C + win[1], win[2], win[3]);
      ctx.globalAlpha = l * 0.55; ctx.fillStyle = '#000';
      if (rand() < 0.5) ctx.fillRect(cx * C + win[0], cy * C + win[1], win[2] * (0.2 + rand() * 0.5), win[3]);
    }
    ctx.globalAlpha = 1;
  });
  return { overlay, emissive };
}
function photoWallMaterial(style, T, rand, aniso) {
  const base = style === 'brick' ? T.brick_diff : T.concrete_diff, nor = style === 'brick' ? T.brick_nor : T.concrete_nor;
  if (!base || !nor) return null;
  // one facade texture spans 32 m x 28 m; repeat the photo at its real-world size
  const rep = style === 'brick' ? [26, 22] : [12, 10.5];
  base.repeat.set(...rep); nor.repeat.set(...rep);
  const { overlay, emissive } = windowOverlay(style, rand);
  overlay.anisotropy = aniso; emissive.anisotropy = aniso;
  const mat = new THREE.MeshStandardMaterial({
    map: base, normalMap: nor, emissiveMap: emissive, emissive: 0xffffff, emissiveIntensity: 0,
    roughness: 0.9, metalness: 0,
  });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.tWin = { value: overlay };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D tWin;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec4 winS = texture2D(tWin, vEmissiveMapUv);
        float glassF = winS.a * step(dot(winS.rgb, vec3(0.333)), 0.3);
        diffuseColor.rgb = mix(diffuseColor.rgb, winS.rgb, winS.a);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.05, glassF);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.55, glassF);')
      .replace('#include <normal_fragment_maps>', `
        vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0;
        mapN.xy *= normalScale;
        mapN = mix(mapN, vec3(0.0, 0.0, 1.0), winS.a);
        normal = normalize(tbn * mapN);`);
  };
  return mat;
}

// ---------------------------------------------------------------- geometry helpers
class GeoBuilder {
  constructor() { this.p = []; this.n = []; this.uv = []; this.i = []; }
  quad(a, b, c, d, nrm, uvs) {
    const base = this.p.length / 3;
    for (const v of [a, b, c, d]) this.p.push(v[0], v[1], v[2]);
    for (let k = 0; k < 4; k++) this.n.push(nrm[0], nrm[1], nrm[2]);
    this.uv.push(...uvs);
    this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.i);
    g.computeBoundingSphere();
    return g;
  }
}
const UW = 32, UH = 28; // meters covered by one facade texture
function addWalls(gb, b, u0, v0) {
  const { x0, z0, x1, z1, y0, y1 } = b, w = x1 - x0, d = z1 - z0, hv = (y1 - y0) / UH;
  const uv = (len, off) => [off, v0, off + len / UW, v0, off + len / UW, v0 + hv, off, v0 + hv];
  gb.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], uv(w, u0));
  gb.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], uv(d, u0 + 0.37));
  gb.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], uv(w, u0 + 0.61));
  gb.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], uv(d, u0 + 0.13));
}
function addRoof(gb, b) {
  const { x0, z0, x1, z1, y1 } = b;
  gb.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], [x0 / 8, z1 / 8, x1 / 8, z1 / 8, x1 / 8, z0 / 8, x0 / 8, z0 / 8]);
}

// ---------------------------------------------------------------- build meshes
export function buildCity(city, scene, renderer, rand, T = {}) {
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const top = city.h + 0.2;
  const span = city.n * city.block + city.road;

  // asphalt
  const asphalt = canvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#3a3b3d'; ctx.fillRect(0, 0, s, s);
    speckle(ctx, s, rand, 26000, ['#2a2b2d', '#505255', '#46474a', '#1f2022'], 2.5);
    for (let i = 0; i < 6; i++) { ctx.strokeStyle = 'rgba(20,20,20,0.35)'; ctx.lineWidth = 1 + rand() * 2; ctx.beginPath(); let x = rand() * s, y = rand() * s; ctx.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (rand() - 0.5) * 60; y += (rand() - 0.5) * 60; ctx.lineTo(x, y); } ctx.stroke(); }
  });
  asphalt.repeat.set(span / 10, span / 10); asphalt.anisotropy = aniso;
  const roadOpts = { map: asphalt, roughness: 0.92 };
  if (T.asphalt_diff) {
    for (const t of [T.asphalt_diff, T.asphalt_nor, T.asphalt_arm]) t.repeat.set(span / 5, span / 5);
    Object.assign(roadOpts, { map: T.asphalt_diff, normalMap: T.asphalt_nor, roughnessMap: T.asphalt_arm, aoMap: T.asphalt_arm, roughness: 1 });
  }
  const roadMat = new THREE.MeshStandardMaterial({ ...roadOpts, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const roadGeo = new THREE.PlaneGeometry(span, span); roadGeo.rotateX(-Math.PI / 2);
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.position.set(city.x, city.h + 0.03, city.z); roadMesh.receiveShadow = true;
  scene.add(roadMesh);

  // lane markings
  const dashGeo = new THREE.BoxGeometry(3, 0.02, 0.16);
  const dashMat = new THREE.MeshStandardMaterial({ color: 0xe8e4d8, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const dashes = [];
  for (let k = 0; k <= city.n; k++) {
    const line = -city.half + k * city.block;
    for (let t = -city.half; t <= city.half; t += 6) {
      const m = ((t + city.half) % city.block + city.block) % city.block;
      if (m < city.road / 2 + 2 || m > city.block - city.road / 2 - 2) continue;
      dashes.push([city.x + t, city.z + line, 0], [city.x + line, city.z + t, Math.PI / 2]);
    }
  }
  // crosswalk stripes at every intersection approach
  const zebra = [];
  for (let i = 0; i <= city.n; i++) for (let j = 0; j <= city.n; j++) {
    const ix = city.x - city.half + i * city.block, iz = city.z - city.half + j * city.block;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const cx = ix + dx * (city.road / 2 + 1.6), cz = iz + dz * (city.road / 2 + 1.6);
      if (!inCity(city, cx, cz, -1)) continue;
      for (let s = -4.5; s <= 4.5; s += 1.2) zebra.push([cx + (dz ? s : 0), cz + (dx ? s : 0), dx ? 0 : Math.PI / 2]);
    }
  }
  const zebraGeo = new THREE.BoxGeometry(2.6, 0.02, 0.55);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s1 = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  for (const [list, geo] of [[dashes, dashGeo], [zebra, zebraGeo]]) {
    const im = new THREE.InstancedMesh(geo, dashMat, list.length);
    list.forEach(([x, z, r], i) => { q.setFromEuler(e.set(0, r, 0)); im.setMatrixAt(i, m4.compose(v.set(x, city.h + 0.045, z), q, s1)); });
    im.receiveShadow = true; scene.add(im);
  }

  // sidewalks / lots
  const pave = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#a9a59d'; ctx.fillRect(0, 0, s, s);
    speckle(ctx, s, rand, 5000, ['#97938b', '#bbb7af', '#8c8880']);
    ctx.strokeStyle = '#7f7b74'; ctx.lineWidth = 2;
    for (let i = 0; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(i * s / 4, 0); ctx.lineTo(i * s / 4, s); ctx.moveTo(0, i * s / 4); ctx.lineTo(s, i * s / 4); ctx.stroke(); }
  });
  pave.repeat.set((city.block - city.road) / 6, (city.block - city.road) / 6); pave.anisotropy = aniso;
  const lawn = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#4c6e2c'; ctx.fillRect(0, 0, s, s);
    speckle(ctx, s, rand, 12000, ['#3b5a20', '#5d8236', '#6b8a3c', '#2f4a18'], 2);
  });
  lawn.repeat.set(8, 8);
  const slabGeos = [], parkGeos = [];
  for (const L of city.lots) {
    const g = new THREE.BoxGeometry(L.x1 - L.x0, 0.6, L.z1 - L.z0);
    g.translate((L.x0 + L.x1) / 2, top - 0.3, (L.z0 + L.z1) / 2);
    (L.park ? parkGeos : slabGeos).push(g);
  }
  const paveOpts = { map: pave, roughness: 0.9 };
  if (T.pavers_diff) {
    const r = (city.block - city.road) / 2.2;
    T.pavers_diff.repeat.set(r, r); T.pavers_nor.repeat.set(r, r);
    Object.assign(paveOpts, { map: T.pavers_diff, normalMap: T.pavers_nor, color: 0xd8d4cc });
  }
  const slabs = new THREE.Mesh(mergeGeometries(slabGeos), new THREE.MeshStandardMaterial(paveOpts));
  slabs.receiveShadow = true; scene.add(slabs);
  if (parkGeos.length) {
    let lawnMap = lawn;
    if (T.grass_diff) { lawnMap = T.grass_diff.clone(); lawnMap.repeat.set(8, 8); lawnMap.needsUpdate = true; }
    const parks = new THREE.Mesh(mergeGeometries(parkGeos), new THREE.MeshStandardMaterial({ map: lawnMap, roughness: 1 }));
    parks.receiveShadow = true; scene.add(parks);
  }

  // buildings, merged per facade style
  const styles = {};
  const roofGB = new GeoBuilder();
  for (const b of city.buildings) {
    if (!styles[b.style]) styles[b.style] = new GeoBuilder();
    addWalls(styles[b.style], b, Math.floor(rand() * 8) / 8, Math.floor(rand() * 8) / 8);
    addRoof(roofGB, b);
  }
  const windowMats = [];
  for (const [style, gb] of Object.entries(styles)) {
    const photo = style !== 'glass' && photoWallMaterial(style, T, rand, aniso);
    if (photo) {
      const mesh = new THREE.Mesh(gb.build(), photo);
      mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
      windowMats.push(photo);
      continue;
    }
    const { map, emissive } = facadeTextures(style, rand);
    map.anisotropy = aniso; emissive.anisotropy = aniso;
    const mat = new THREE.MeshStandardMaterial({
      map, emissiveMap: emissive, emissive: 0xffffff, emissiveIntensity: 0,
      roughness: style === 'glass' ? 0.08 : style === 'brick' ? 0.88 : 0.8,
      metalness: style === 'glass' ? 0.75 : 0.02,
      envMapIntensity: style === 'glass' ? 1.4 : 1,
    });
    const mesh = new THREE.Mesh(gb.build(), mat);
    mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
    windowMats.push(mat);
  }
  const roofTex = canvasTex(256, (ctx, s) => { ctx.fillStyle = '#5b5d5f'; ctx.fillRect(0, 0, s, s); speckle(ctx, s, rand, 8000, ['#4a4c4e', '#6e7072', '#3d3f41']); });
  let roofMap = roofTex;
  if (T.concrete_diff) { roofMap = T.concrete_diff.clone(); roofMap.repeat.set(0.4, 0.4); roofMap.needsUpdate = true; }
  const roofs = new THREE.Mesh(roofGB.build(), new THREE.MeshStandardMaterial({ map: roofMap, color: 0x9a9894, roughness: 0.95 }));
  roofs.castShadow = true; roofs.receiveShadow = true; scene.add(roofs);

  // street lamps + light pools
  const lamps = [];
  const off = city.road / 2 + 1.0;
  for (let k = 0; k <= city.n; k++) {
    const line = -city.half + k * city.block;
    for (let t = -city.half; t <= city.half; t += 24) {
      const m = ((t + city.half) % city.block + city.block) % city.block;
      if (m < city.road / 2 + 3 || m > city.block - city.road / 2 - 3) continue;
      for (const side of [-1, 1]) {
        if (Math.abs(line + side * off) > city.half) continue;
        lamps.push([city.x + t, city.z + line + side * off, side > 0 ? Math.PI / 2 : -Math.PI / 2]);   // along x roads, arm toward road
        lamps.push([city.x + line + side * off, city.z + t, side > 0 ? Math.PI : 0]);                   // along z roads
      }
    }
  }
  const pole = new THREE.CylinderGeometry(0.07, 0.12, 7.5, 8); pole.translate(0, 3.75, 0);
  const arm = new THREE.BoxGeometry(2.2, 0.08, 0.08); arm.translate(1.1, 7.4, 0);
  const poleGeo = mergeGeometries([pole, arm]);
  const headGeo = new THREE.BoxGeometry(0.7, 0.14, 0.32); headGeo.translate(2.1, 7.3, 0);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3a3d40, roughness: 0.5, metalness: 0.7 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xdddddd, emissive: 0xffd9a0, emissiveIntensity: 0, roughness: 0.3 });
  const poolTex = canvasTex(128, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,214,150,1)'); g.addColorStop(0.5, 'rgba(255,190,120,0.35)'); g.addColorStop(1, 'rgba(255,180,110,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
  }, true, false);
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  const poolGeo = new THREE.PlaneGeometry(16, 16); poolGeo.rotateX(-Math.PI / 2);
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, lamps.length);
  const heads = new THREE.InstancedMesh(headGeo, headMat, lamps.length);
  const pools = new THREE.InstancedMesh(poolGeo, poolMat, lamps.length);
  lamps.forEach(([x, z, r], i) => {
    q.setFromEuler(e.set(0, r, 0));
    m4.compose(v.set(x, top, z), q, s1); poles.setMatrixAt(i, m4); heads.setMatrixAt(i, m4);
    const hx = x + Math.cos(r) * 2.1, hz = z - Math.sin(r) * 2.1;
    pools.setMatrixAt(i, m4.compose(v.set(hx, city.h + 0.06, hz), new THREE.Quaternion(), s1));
  });
  poles.castShadow = true; scene.add(poles, heads, pools);
  city.lampColliders = lamps.map(([x, z]) => [x, z, 0.25]);

  return {
    setNight(night) {
      for (const m of windowMats) m.emissiveIntensity = 0.15 + night * 2.6;
      headMat.emissiveIntensity = night * 8;
      poolMat.opacity = night * 0.55;
    },
  };
}

// draw the city on the minimap canvas context (S = canvas size, world SIZE)
export function drawCityOnMap(city, ctx, S, SIZE) {
  const toM = (v) => ((v + SIZE / 2) / SIZE) * S;
  const span = city.n * city.block + city.road;
  ctx.fillStyle = '#55585c';
  ctx.fillRect(toM(city.x - span / 2), toM(city.z - span / 2), (span / SIZE) * S, (span / SIZE) * S);
  for (const L of city.lots) {
    ctx.fillStyle = L.park ? '#4f7a32' : '#a5a29b';
    ctx.fillRect(toM(L.x0), toM(L.z0), ((L.x1 - L.x0) / SIZE) * S, ((L.z1 - L.z0) / SIZE) * S);
  }
  ctx.fillStyle = '#3b4149';
  for (const b of city.buildings) if (!b.roofOnly) ctx.fillRect(toM(b.x0), toM(b.z0), ((b.x1 - b.x0) / SIZE) * S, ((b.z1 - b.z0) / SIZE) * S);
}
