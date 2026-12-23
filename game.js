// אי הקריסטלים — משחק עולם פתוח פרוצדורלי ב-Three.js
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { Water } from 'three/addons/objects/Water.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { planCity, cityBlend, inCity, lotLift, hitBuilding, pushOutOfBuildings, buildCity, drawCityOnMap } from './city.js';
import { Vehicles } from './vehicles.js';
import { loadTextures } from './textures.js';
import { loadFace, makeCharacter } from './character.js';
import * as menu from './menu.js';
let character = null, thirdPerson = true;
let TEX = {};

// ---------------------------------------------------------------- settings
const QUALITY = {
  '8k':   { label: '8K',        seg: 640, grass: 320000, grassR: 85, trees: 10000, rocks: 2600, shadow: 4096, water: 1024, bloomScale: 0.35, traffic: 40, parked: 45 },
  ultra:  { label: '4K אולטרה', seg: 512, grass: 260000, grassR: 75, trees: 9000, rocks: 2200, shadow: 4096, water: 1024, bloomScale: 0.5, traffic: 36, parked: 40 },
  high:   { label: 'גבוה',      seg: 384, grass: 150000, grassR: 60, trees: 6500, rocks: 1600, shadow: 2048, water: 512,  bloomScale: 0.5, traffic: 28, parked: 32 },
  medium: { label: 'בינוני',    seg: 320, grass: 70000,  grassR: 45, trees: 4500, rocks: 1100, shadow: 2048, water: 512,  bloomScale: 0.5, traffic: 18, parked: 22 },
  low:    { label: 'נמוך',      seg: 256, grass: 25000,  grassR: 32, trees: 2800, rocks: 700,  shadow: 1024, water: 256,  bloomScale: 0.5, traffic: 10, parked: 14 },
};
const params = new URLSearchParams(location.search);
// device version: 'mobile' or 'desktop' — chosen on the first screen (or carried in the URL)
let device = params.get('device') === 'mobile' || params.get('device') === 'desktop' ? params.get('device') : null;
let qualityKey = 'high';
function applyDevice(d) {
  device = d;
  document.body.classList.toggle('mobile', d === 'mobile');
  const q = params.get('q');
  qualityKey = q && QUALITY[q] ? q : d === 'mobile' ? 'low' : 'high';
  if (d === 'mobile' && (qualityKey === '8k' || qualityKey === 'ultra')) qualityKey = 'medium';
}
const Q = () => QUALITY[qualityKey];

const SIZE = 1800;           // world size in meters
const WATER = 0;             // sea level
const STONES = [
  { name: 'אבן החלל',    emoji: '🔵', color: 0x2f7bff, beam: [0.2, 0.45, 1.0],  desc: 'טלפורט 80 מטר קדימה',          cd: 3 },
  { name: 'אבן העוצמה',  emoji: '🟣', color: 0xa040ff, beam: [0.65, 0.25, 1.0], desc: 'גל הדף שמעיף את הרכבים',       cd: 6 },
  { name: 'אבן המציאות', emoji: '🔴', color: 0xff2a3a, beam: [1.0, 0.15, 0.2],  desc: 'הופכת יום ללילה ולהפך',        cd: 4 },
  { name: 'אבן הזמן',    emoji: '🟢', color: 0x22ff77, beam: [0.15, 1.0, 0.45], desc: 'הילוך איטי לכל העולם',         cd: 20, dur: 8 },
  { name: 'אבן התודעה',  emoji: '🟡', color: 0xffd21a, beam: [1.0, 0.85, 0.1],  desc: 'מקפיאה את כל התנועה בעיר',     cd: 20, dur: 10 },
  { name: 'אבן הנשמה',   emoji: '🟠', color: 0xff7a1a, beam: [1.0, 0.5, 0.1],   desc: 'קפיצת על ורחיפה',              cd: 20, dur: 15 },
];
const CRYSTALS = STONES.length;
const EYE = 1.7;
const SEED = params.has('seed') ? Number(params.get('seed')) : Math.floor(Math.random() * 1e9);

// ---------------------------------------------------------------- rng + noise
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(SEED);
const perm = new Uint8Array(512);
{
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
}
const GRAD = [[1,1],[-1,1],[1,-1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]];
const F2 = 0.5 * (Math.sqrt(3) - 1), G2 = (3 - Math.sqrt(3)) / 6;
function noise2(xin, yin) {
  const s = (xin + yin) * F2;
  const i = Math.floor(xin + s), j = Math.floor(yin + s);
  const t = (i + j) * G2;
  const x0 = xin - (i - t), y0 = yin - (j - t);
  const i1 = x0 > y0 ? 1 : 0, j1 = x0 > y0 ? 0 : 1;
  const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2;
  const x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
  const ii = i & 255, jj = j & 255;
  let n = 0, tt, g;
  tt = 0.5 - x0 * x0 - y0 * y0;
  if (tt > 0) { g = GRAD[perm[ii + perm[jj]] & 7]; tt *= tt; n += tt * tt * (g[0] * x0 + g[1] * y0); }
  tt = 0.5 - x1 * x1 - y1 * y1;
  if (tt > 0) { g = GRAD[perm[ii + i1 + perm[jj + j1]] & 7]; tt *= tt; n += tt * tt * (g[0] * x1 + g[1] * y1); }
  tt = 0.5 - x2 * x2 - y2 * y2;
  if (tt > 0) { g = GRAD[perm[ii + 1 + perm[jj + 1]] & 7]; tt *= tt; n += tt * tt * (g[0] * x2 + g[1] * y2); }
  return 70 * n; // -1..1
}
function fbm(x, y, oct) {
  let v = 0, a = 0.5, f = 1, norm = 0;
  for (let i = 0; i < oct; i++) { v += a * noise2(x * f, y * f); norm += a; a *= 0.5; f *= 2.02; }
  return v / norm;
}
function ridged(x, y, oct) {
  let v = 0, a = 0.5, f = 1, norm = 0, w = 1;
  for (let i = 0; i < oct; i++) {
    let n = 1 - Math.abs(noise2(x * f, y * f));
    n *= n; n *= w; w = Math.min(1, n * 1.6);
    v += a * n; norm += a; a *= 0.5; f *= 2.05;
  }
  return v / norm;
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// height function: rolling hills + ridged mountains + island falloff
function baseHeight(x, z) {
  const hills = fbm(x * 0.0016, z * 0.0016, 6) * 38;
  const mMask = smooth(-0.15, 0.55, fbm(x * 0.0007 + 31.7, z * 0.0007 - 12.3, 3));
  const mtn = Math.pow(ridged(x * 0.0021 + 100, z * 0.0021 - 50, 6), 1.6) * 230 * mMask;
  const detail = fbm(x * 0.012, z * 0.012, 3) * 1.6;
  let h = hills + mtn + detail + 14;
  const d = Math.hypot(x, z) / (SIZE * 0.5);
  const warp = fbm(x * 0.002 + 7, z * 0.002 + 3, 3) * 0.12;
  const fall = smooth(0.62, 0.96, d + warp);
  h = h * (1 - fall) - fall * 35;
  // gentle beaches: flatten close to sea level
  if (h > -2 && h < 3) h = lerp(h, 0.6 + h * 0.35, 0.6);
  return h;
}

let city = null;
function rawHeight(x, z) {
  const h = baseHeight(x, z);
  if (!city) return h;
  const m = cityBlend(city, x, z);
  return m > 0 ? lerp(h, city.h, m) : h;
}
// ground including raised sidewalks in the city
function getGround(x, z) { return getHeight(x, z) + (city ? lotLift(city, x, z) : 0); }
function isBlocked(x, z, r) {
  if (city && hitBuilding(city, x, z, r)) return true;
  const cx = Math.floor(x / 10), cz = Math.floor(z / 10);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const list = treeGrid.get(`${cx + i},${cz + j}`); if (!list) continue;
    for (const [tx, tz, tr] of list) if (Math.hypot(x - tx, z - tz) < tr + r) return true;
  }
  return false;
}

// ---------------------------------------------------------------- loading UI
const $ = (id) => document.getElementById(id);
const setLoad = menu.setProgress;
const tick = () => new Promise((r) => setTimeout(r, 0));

// ---------------------------------------------------------------- renderer
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.55;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xbcd0e0, 0.00085);
const GAME_FOV = 70;
const setFov = (f) => { camera.fov = f; camera.updateProjectionMatrix(); };
const camera = new THREE.PerspectiveCamera(GAME_FOV, innerWidth / innerHeight, 0.25, 7000);
camera.rotation.order = 'YXZ';

let pixelRatio = 1;
function computePixelRatio() {
  const dpr = window.devicePixelRatio || 1;
  switch (qualityKey) {
    case '8k': return Math.min(5, Math.max(dpr, 7680 / Math.max(1, innerWidth)));    // 7680px-wide internal render
    case 'ultra': return Math.min(3, Math.max(dpr, 3840 / Math.max(1, innerWidth))); // true 3840px-wide internal render (supersampled if screen is smaller)
    case 'high': return Math.min(dpr, 1.5);
    case 'medium': return Math.min(dpr, 1);
    default: return Math.min(dpr, 0.75);
  }
}
function renderRes() { return [Math.round(innerWidth * pixelRatio), Math.round(innerHeight * pixelRatio)]; }

// ---------------------------------------------------------------- terrain
let SEG, CELL, N, heights;
function getHeight(x, z) {
  const fx = (x + SIZE / 2) / CELL, fz = (z + SIZE / 2) / CELL;
  let ix = Math.floor(fx), iz = Math.floor(fz);
  if (ix < 0 || iz < 0 || ix >= SEG || iz >= SEG) return -35;
  const tx = fx - ix, tz = fz - iz;
  const a = heights[iz * N + ix], b = heights[(iz + 1) * N + ix], c = heights[(iz + 1) * N + ix + 1], d = heights[iz * N + ix + 1];
  if (tx + tz <= 1) return a + (d - a) * tx + (b - a) * tz;
  return c + (b - c) * (1 - tx) + (d - c) * (1 - tz);
}
function getSlope(x, z) {
  const e = 2;
  const dx = getHeight(x + e, z) - getHeight(x - e, z);
  const dz = getHeight(x, z + e) - getHeight(x, z - e);
  return Math.hypot(dx, dz) / (2 * e);
}

// tileable value-noise texture for ground detail
function makeDetailTexture(size = 512) {
  const lat = (period) => { const g = new Float32Array(period * period); for (let i = 0; i < g.length; i++) g[i] = rand(); return g; };
  const octs = [4, 8, 16, 32, 64, 128].map((p) => ({ p, g: lat(p) }));
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const ctx = cv.getContext('2d'); const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let v = 0, amp = 0.5, tot = 0;
    for (const { p, g } of octs) {
      const fx = (x / size) * p, fy = (y / size) * p;
      const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const a = g[(y0 % p) * p + (x0 % p)], b = g[(y0 % p) * p + ((x0 + 1) % p)];
      const c = g[((y0 + 1) % p) * p + (x0 % p)], d = g[((y0 + 1) % p) * p + ((x0 + 1) % p)];
      v += amp * lerp(lerp(a, b, sx), lerp(c, d, sx), sy); tot += amp; amp *= 0.6;
    }
    v /= tot;
    const c = Math.round(255 * (0.72 + v * 0.42));
    const i = (y * size + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.min(255, c); img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

const C = (hex) => new THREE.Color(hex);
const COL = {
  sand: C(0xcdb98f), wetSand: C(0x8f7d5d), grass1: C(0x4f7a2a), grass2: C(0x6c8a33), dry: C(0x8f8a4a),
  forest: C(0x35561f), rock: C(0x6f6a64), rock2: C(0x55524f), snow: C(0xf2f5f8), seabed: C(0x6b6150), concrete: C(0x77746e),
};
let grassMaskArr;

async function buildTerrain() {
  SEG = Q().seg; N = SEG + 1; CELL = SIZE / SEG;
  heights = new Float32Array(N * N);
  for (let iz = 0; iz < N; iz++) {
    for (let ix = 0; ix < N; ix++) heights[iz * N + ix] = rawHeight(-SIZE / 2 + ix * CELL, -SIZE / 2 + iz * CELL);
    if (iz % 32 === 0) { setLoad(0.3 + 0.2 * iz / N); await tick(); }
  }
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, heights[i]);
  geo.computeVertexNormals();
  const nrm = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const tints = new Float32Array(pos.count * 3);
  const splat = new Float32Array(pos.count * 4);
  grassMaskArr = new Float32Array(pos.count);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = heights[i];
    const slope = 1 - nrm.getY(i); // 0 flat .. 1 vertical
    const n1 = fbm(x * 0.01, z * 0.01, 3) * 0.5 + 0.5;
    const n2 = noise2(x * 0.05, z * 0.05) * 0.5 + 0.5;
    const forest = fbm(x * 0.004 + 40, z * 0.004 + 40, 3);
    let grassAmt = 0;
    if (h < -1) c.copy(COL.seabed).lerp(COL.wetSand, smooth(-8, -1, h));
    else if (h < 2.8 + n2 * 1.5) c.copy(COL.wetSand).lerp(COL.sand, smooth(-1, 1.2, h));
    else {
      c.copy(COL.grass1).lerp(COL.grass2, n1).lerp(COL.dry, smooth(0.55, 0.85, n2) * 0.4 + smooth(60, 120, h) * 0.5);
      c.lerp(COL.forest, smooth(0.05, 0.35, forest) * 0.6);
      grassAmt = 1;
      const sandBlend = 1 - smooth(2.8, 5, h);
      c.lerp(COL.sand, sandBlend);
      grassAmt *= 1 - sandBlend;
    }
    if (city) {
      const cm = cityBlend(city, x, z);
      if (cm > 0.01) { c.lerp(COL.concrete, smooth(0.6, 0.98, cm)); grassAmt *= 1 - smooth(0.3, 0.7, cm); }
    }
    const rockT = Math.max(smooth(0.18, 0.32, slope + n2 * 0.06), smooth(130, 170, h + n1 * 25) * 0.9);
    if (h > -1) { c.lerp(n2 > 0.5 ? COL.rock : COL.rock2, rockT); grassAmt *= 1 - rockT; }
    const snowT = smooth(165, 195, h + n1 * 30) * (1 - smooth(0.35, 0.55, slope));
    c.lerp(COL.snow, snowT); grassAmt *= 1 - snowT;
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
    // texture weights (sand, grass, rock, snow) + a gentle colour tint for variety
    const beach = h < 2.8 + n2 * 1.5 ? 1 : 1 - smooth(2.8, 5, h);
    let w = [beach, 1 - beach, 0, 0];
    const rk = h > -1 ? rockT : 0;
    w = w.map((v, k) => v * (1 - rk) + (k === 2 ? rk : 0));
    w = w.map((v, k) => v * (1 - snowT) + (k === 3 ? snowT : 0));
    splat.set(w, i * 4);
    const dryT = smooth(0.55, 0.85, n2) * 0.5 + smooth(60, 120, h) * 0.5, shade = 1 - smooth(0.05, 0.35, forest) * 0.3;
    let tr = lerp(1, 1.25, dryT * 0.6) * shade, tg = lerp(1, 1.0, dryT) * shade, tb = lerp(1, 0.85, dryT) * shade;
    if (h < -1) { const d = lerp(0.55, 0.9, smooth(-10, -1, h)); tr *= d; tg *= d; tb *= d; }
    if (city) { const cm = smooth(0.6, 0.98, cityBlend(city, x, z)); tr = lerp(tr, 0.6, cm); tg = lerp(tg, 0.6, cm); tb = lerp(tb, 0.62, cm); }
    tints[i * 3] = tr; tints[i * 3 + 1] = tg; tints[i * 3 + 2] = tb;
    grassMaskArr[i] = Math.max(0, grassAmt * (0.55 + 0.45 * smooth(0.25, 0.7, n1 + n2 * 0.3)));
  }
  let mat;
  if (TEX.grass_diff && TEX.grass_nor) {
    geo.setAttribute('color', new THREE.BufferAttribute(tints, 3));
    geo.setAttribute('splat', new THREE.BufferAttribute(splat, 4));
    const rep = SIZE / 5; // grass photo tile = 5 m
    TEX.grass_diff.repeat.set(rep, rep); TEX.grass_nor.repeat.set(rep, rep);
    mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: TEX.grass_diff, normalMap: TEX.grass_nor, normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.95, metalness: 0 });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, {
        tSand: { value: TEX.sand_diff }, tRock: { value: TEX.rock_diff }, tSnow: { value: TEX.snow_diff },
        nSand: { value: TEX.sand_nor }, nRock: { value: TEX.rock_nor }, nSnow: { value: TEX.snow_nor },
      });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 splat;\nvarying vec4 vSplat;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSplat = splat;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec4 vSplat;\nuniform sampler2D tSand, tRock, tSnow, nSand, nRock, nSnow;')
        .replace('#include <map_fragment>', `
          vec4 sw = vSplat / max(vSplat.x + vSplat.y + vSplat.z + vSplat.w, 1e-3);
          vec2 tuv = vMapUv;
          // two scales per layer hide the tiling
          vec3 cG = mix(texture2D(map, tuv).rgb, texture2D(map, tuv * 0.173 + 0.31).rgb, 0.45) * vec3(0.72, 1.08, 0.42);
          vec3 cS = mix(texture2D(tSand, tuv * 0.7).rgb, texture2D(tSand, tuv * 0.13).rgb, 0.4);
          vec3 cR = mix(texture2D(tRock, tuv * 0.3).rgb, texture2D(tRock, tuv * 0.071).rgb, 0.45);
          vec3 cW = texture2D(tSnow, tuv * 0.5).rgb;
          diffuseColor.rgb *= cS * sw.x + cG * sw.y + cR * sw.z + cW * sw.w;`)
        .replace('#include <normal_fragment_maps>', `
          vec3 mG = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0;
          vec3 mS = texture2D(nSand, vNormalMapUv * 0.7).xyz * 2.0 - 1.0;
          vec3 mR = texture2D(nRock, vNormalMapUv * 0.3).xyz * 2.0 - 1.0;
          vec3 mW = texture2D(nSnow, vNormalMapUv * 0.5).xyz * 2.0 - 1.0;
          vec3 mapN = mS * sw.x + mG * sw.y + mR * sw.z + mW * sw.w;
          mapN.xy *= normalScale;
          normal = normalize(tbn * mapN);`);
    };
  } else {
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const detail = makeDetailTexture();
    detail.repeat.set(SIZE / 7, SIZE / 7);
    mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: detail, bumpMap: detail, bumpScale: 2.0, roughness: 0.95, metalness: 0 });
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true; mesh.castShadow = true;
  scene.add(mesh);
  return { mesh, colors };
}

// ---------------------------------------------------------------- water
function makeWaterNormals(size = 256) {
  const hgt = new Float32Array(size * size);
  const waves = [];
  for (let i = 0; i < 28; i++) {
    const kx = Math.round((rand() * 2 - 1) * (2 + i)), ky = Math.round((rand() * 2 - 1) * (2 + i));
    waves.push([kx, ky || 1, rand() * Math.PI * 2, 1 / (1 + i * 0.6)]);
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let v = 0;
    for (const [kx, ky, ph, a] of waves) v += a * Math.sin((2 * Math.PI * (kx * x + ky * y)) / size + ph);
    hgt[y * size + x] = v;
  }
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const ctx = cv.getContext('2d'); const img = ctx.createImageData(size, size);
  const H = (x, y) => hgt[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const nx = (H(x - 1, y) - H(x + 1, y)) * 0.6, ny = (H(x, y - 1) - H(x, y + 1)) * 0.6, nz = 1;
    const l = Math.hypot(nx, ny, nz); const i = (y * size + x) * 4;
    img.data[i] = (nx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[i + 2] = (nz / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
let water;
function buildWater() {
  water = new Water(new THREE.PlaneGeometry(12000, 12000), {
    textureWidth: Q().water, textureHeight: Q().water,
    waterNormals: makeWaterNormals(),
    sunDirection: new THREE.Vector3(0, 1, 0), sunColor: 0xffffff,
    waterColor: 0x0a3a4a, distortionScale: 3.2, fog: true,
  });
  water.rotation.x = -Math.PI / 2;
  water.position.y = WATER;
  water.material.uniforms.size.value = 2.5;
  scene.add(water);
}

// ---------------------------------------------------------------- sky, lights, clouds, stars
const sky = new Sky(); sky.scale.setScalar(5000); scene.add(sky);
const skyU = sky.material.uniforms;
skyU.turbidity.value = 3.2; skyU.rayleigh.value = 1.1; skyU.mieCoefficient.value = 0.003; skyU.mieDirectionalG.value = 0.82;
// night darkening + horizon haze that blends the sky into the fog (hides the sea's far edge)
skyU.uNight = { value: 0 };
skyU.uFogCol = { value: scene.fog.color };
sky.material.fragmentShader = sky.material.fragmentShader
  .replace('void main() {', 'uniform float uNight;\nuniform vec3 uFogCol;\nvoid main() {')
  .replace('gl_FragColor = vec4( retColor, 1.0 );',
    'vec3 skyCol = mix( retColor, vec3( 0.006, 0.011, 0.028 ), uNight );\n' +
    'skyCol = mix( skyCol, uFogCol, smoothstep( 0.10, -0.01, direction.y ) );\n' +
    'gl_FragColor = vec4( skyCol, 1.0 );');
const envScene = new THREE.Scene();
const envSky = new Sky(); envSky.scale.setScalar(50); envScene.add(envSky);
envSky.material.uniforms = skyU; // shared uniforms
envSky.material.fragmentShader = sky.material.fragmentShader;
const pmrem = new THREE.PMREMGenerator(renderer);
let envRT = null;

const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = true;
scene.add(sun); scene.add(sun.target);
const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x4a5a30, 0.4);
scene.add(hemi);

const cloudMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
  uniforms: { uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Color() }, uDay: { value: 1 }, uCam: { value: new THREE.Vector3() } },
  vertexShader: /* glsl */`
    varying vec3 vW;
    void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */`
    uniform float uTime; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uDay; uniform vec3 uCam;
    varying vec3 vW;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
    float vn(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),u.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x), u.y); }
    float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<6;i++){ v+=a*vn(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return v; }
    void main(){
      vec2 p = vW.xz*0.0009 + vec2(uTime*0.006, uTime*0.002);
      float base = fbm(p);
      float c = smoothstep(0.48, 0.78, base);
      float dens = fbm(p*2.0 + 4.0);
      float dist = length(vW.xz - uCam.xz);
      float a = c * (1.0 - smoothstep(1800.0, 3800.0, dist)) * 0.9;
      if (a < 0.003) discard;
      vec3 lit = mix(vec3(0.55,0.6,0.7), vec3(1.0), 0.5+0.5*uSunDir.y) * mix(vec3(1.0), uSunCol, 0.5);
      vec3 shade = vec3(0.45,0.5,0.6);
      vec3 col = mix(lit, shade, smoothstep(0.4,0.8,dens)*0.6);
      col *= mix(0.025, 1.0, uDay);
      gl_FragColor = vec4(col*1.6, a * mix(0.6, 1.0, uDay));
    }`,
});
const clouds = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), cloudMat);
clouds.rotation.x = -Math.PI / 2; clouds.position.y = 620; clouds.renderOrder = -1;
scene.add(clouds);

const stars = (() => {
  const n = 3000, p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = rand() * 2 - 1, th = rand() * Math.PI * 2, r = 3000, s = Math.sqrt(1 - u * u);
    p[i * 3] = Math.cos(th) * s * r; p[i * 3 + 1] = Math.abs(u) * r; p[i * 3 + 2] = Math.sin(th) * s * r;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, color: 0xffffff, transparent: true, opacity: 0, fog: false, depthWrite: false });
  const s = new THREE.Points(g, m); scene.add(s); return s;
})();

// ---------------------------------------------------------------- grass (GPU, follows the camera)
let grass, grassMat;
function buildGrass() {
  const data = new Float32Array(N * N * 4);
  for (let i = 0; i < N * N; i++) { data[i * 4] = heights[i]; data[i * 4 + 1] = grassMaskArr[i]; }
  const hTex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.FloatType);
  hTex.needsUpdate = true;

  const blade = new THREE.InstancedBufferGeometry();
  const w = 0.055;
  blade.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, -w * 0.7, 0.45, 0, w * 0.7, 0.45, 0, -w * 0.3, 0.8, 0, w * 0.3, 0.8, 0, 0, 1, 0], 3));
  blade.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6]);
  const count = Q().grass, R = Q().grassR;
  const offs = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { offs[i * 3] = (rand() * 2 - 1) * R; offs[i * 3 + 1] = rand(); offs[i * 3 + 2] = (rand() * 2 - 1) * R; }
  blade.setAttribute('offset', new THREE.InstancedBufferAttribute(offs, 3));
  blade.instanceCount = count;

  grassMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uH: { value: hTex }, uN: { value: N }, uSize: { value: SIZE }, uCam: { value: new THREE.Vector3() }, uR: { value: R },
      uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() },
      uAmb: { value: new THREE.Color() }, uFogCol: { value: scene.fog.color }, uFogDen: { value: 0.0016 },
    },
    vertexShader: /* glsl */`
      uniform sampler2D uH; uniform float uN; uniform float uSize; uniform vec3 uCam; uniform float uR; uniform float uTime;
      attribute vec3 offset;
      varying float vT; varying float vRand; varying vec3 vW; varying float vFade;
      vec2 hAt(ivec2 c){ c = clamp(c, ivec2(0), ivec2(int(uN)-1)); return texelFetch(uH, c, 0).rg; }
      vec2 sampleH(vec2 p){
        float cell = uSize/(uN-1.0);
        vec2 f = (p + uSize*0.5)/cell; ivec2 i = ivec2(floor(f)); vec2 t = fract(f);
        vec2 a=hAt(i), b=hAt(i+ivec2(0,1)), c=hAt(i+ivec2(1,1)), d=hAt(i+ivec2(1,0));
        if (t.x+t.y<=1.0) return a + (d-a)*t.x + (b-a)*t.y;
        return c + (b-c)*(1.0-t.x) + (d-c)*(1.0-t.y);
      }
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
      float vn(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),u.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x), u.y); }
      void main(){
        vec2 p = uCam.xz + mod(offset.xz - uCam.xz + uR, 2.0*uR) - uR;
        vec2 hs = sampleH(p);
        float r1 = offset.y, r2 = hash(offset.xz*0.37);
        float dist = length(p - uCam.xz);
        float fade = 1.0 - smoothstep(uR*0.55, uR, dist);
        float show = step(r2, hs.g) * step(0.6, hs.x);
        float hgt = (0.28 + r1*0.6) * (0.6 + 0.4*vn(p*0.08)) * show * fade;
        float ang = r2*6.2831 + r1*3.0;
        vec3 lp = position;
        float t = lp.y;
        vec2 dir = vec2(cos(ang), sin(ang));
        vec3 off = vec3(lp.x*dir.x, t*hgt, lp.x*dir.y) * vec3(fade*(0.8+r1*0.5), 1.0, fade*(0.8+r1*0.5));
        off.xz += vec2(-dir.y, dir.x) * t*t*0.15*hgt;
        float gust = vn(p*0.03 + vec2(uTime*0.35, uTime*0.12));
        float sway = sin(uTime*2.1 + p.x*0.25 + p.y*0.18 + r1*2.0)*0.12 + gust*0.55;
        off.xz += vec2(0.8, 0.45) * sway * t*t*hgt;
        vec3 w = vec3(p.x, hs.x - 0.04, p.y) + off;
        vT = t; vRand = r1; vW = w; vFade = fade;
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uAmb; uniform vec3 uFogCol; uniform float uFogDen;
      varying float vT; varying float vRand; varying vec3 vW; varying float vFade;
      void main(){
        vec3 base = mix(vec3(0.03,0.07,0.012), vec3(0.20,0.34,0.06), vT);
        base = mix(base, vec3(0.32,0.32,0.10)*(0.4+vT*0.6), smoothstep(0.65,1.0,vRand)*0.6);
        vec3 V = normalize(cameraPosition - vW);
        float diff = clamp(uSunDir.y, 0.0, 1.0)*0.7 + 0.3;
        float trans = pow(clamp(dot(-V, uSunDir), 0.0, 1.0), 4.0) * vT * 0.8;
        vec3 col = base * (uAmb + uSunCol * (diff * (0.35 + 0.65*vT) + trans));
        float d = length(vW - cameraPosition);
        float f = 1.0 - exp(-uFogDen*uFogDen*d*d);
        gl_FragColor = vec4(mix(col, uFogCol, f), 1.0);
      }`,
  });
  grass = new THREE.Mesh(blade, grassMat);
  grass.frustumCulled = false;
  scene.add(grass);
}

// ---------------------------------------------------------------- trees + rocks
function displace(geo, amt, freq, keepUV = false) {
  if (!keepUV) { geo.deleteAttribute('normal'); geo.deleteAttribute('uv'); geo = mergeVertices(geo, 1e-3); }
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = noise2(x * freq + y * 0.7, z * freq - y * 0.5);
    const n2 = noise2(z * freq * 2 + 9, y * freq * 2 + x);
    p.setXYZ(i, x + n * amt, y + n2 * amt * 0.6, z + n2 * amt);
  }
  geo.computeVertexNormals();
  return geo;
}
function colorByHeight(geo, y0, y1, dark, light) {
  const p = geo.attributes.position, c = new Float32Array(p.count * 3), col = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const t = smooth(y0, y1, p.getY(i));
    const r = Math.hypot(p.getX(i), p.getZ(i));
    col.copy(dark).lerp(light, t * 0.8 + Math.min(1, r / 3) * 0.2);
    c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geo;
}
function pineGeometry() {
  const trunk = new THREE.CylinderGeometry(0.16, 0.34, 7, 8, 4); trunk.translate(0, 3.5, 0);
  colorByHeight(trunk, 0, 7, C(0x2e2219), C(0x5a4433));
  const parts = [];
  for (let i = 0; i < 5; i++) {
    const r = 2.7 - i * 0.48, h = 3.4 - i * 0.35;
    const cone = new THREE.ConeGeometry(r, h, 10, 4, true);
    cone.translate(0, 2.4 + i * 1.55 + h / 2, 0);
    parts.push(cone);
  }
  const fol = displace(mergeGeometries(parts), 0.28, 0.9);
  colorByHeight(fol, 2.2, 11, C(0x0f2410), C(0x3c6a2c));
  return { trunk, fol };
}
function broadleafGeometry() {
  let trunk = new THREE.CylinderGeometry(0.22, 0.42, 5, 8, 4); trunk.translate(0, 2.5, 0);
  trunk = displace(trunk, 0.08, 1.4, true);
  colorByHeight(trunk, 0, 5, C(0x30261c), C(0x6a5a48));
  const parts = [];
  const blobs = [[0, 6.2, 0, 2.6], [1.5, 5.4, 0.6, 1.8], [-1.4, 5.6, -0.4, 1.9], [0.3, 5.2, -1.5, 1.7], [-0.4, 5.3, 1.5, 1.7], [0.2, 7.5, 0.2, 1.7]];
  for (const [x, y, z, r] of blobs) { const g = new THREE.IcosahedronGeometry(r, 3); g.translate(x, y, z); parts.push(g); }
  const fol = displace(mergeGeometries(parts), 0.45, 0.8);
  colorByHeight(fol, 3.5, 8.5, C(0x1a3010), C(0x6b8f34));
  return { trunk, fol };
}
function rockGeometry() {
  let g = new THREE.IcosahedronGeometry(1, 3);
  g = displace(g, 0.35, 1.1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * 0.65);
  g.computeVertexNormals();
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = Math.atan2(p.getZ(i), p.getX(i)) / (Math.PI * 2) + 0.5; uv[i * 2 + 1] = p.getY(i) * 0.5 + 0.5; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  colorByHeight(g, -0.6, 0.6, C(0x8a8680), C(0xd0ccc4));
  return g;
}

const treeGrid = new Map();
const gridKey = (x, z) => `${Math.floor(x / 10)},${Math.floor(z / 10)}`;
function addCollider(x, z, r) { const k = gridKey(x, z); if (!treeGrid.has(k)) treeGrid.set(k, []); treeGrid.get(k).push([x, z, r]); }

async function buildVegetation() {
  const bark = TEX.bark_diff ? { map: TEX.bark_diff, normalMap: TEX.bark_nor } : {};
  if (TEX.bark_diff) { TEX.bark_diff.repeat.set(2, 3); TEX.bark_nor.repeat.set(2, 3); }
  const barkMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, ...bark });
  const leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  const kinds = [pineGeometry(), broadleafGeometry()];
  const total = Q().trees;
  const lists = [[], []];
  let tries = 0;
  while (lists[0].length + lists[1].length < total && tries < total * 30) {
    tries++;
    const x = (rand() * 2 - 1) * SIZE * 0.47, z = (rand() * 2 - 1) * SIZE * 0.47;
    const h = getHeight(x, z);
    if (h < 4 || h > 150) continue;
    if (inCity(city, x, z, 10)) continue;
    const slope = getSlope(x, z);
    if (slope > 0.55) continue;
    const forest = fbm(x * 0.004 + 40, z * 0.004 + 40, 3);
    const p = smooth(-0.1, 0.3, forest) * 0.95 + 0.05;
    if (rand() > p) continue;
    const pine = h > 55 ? rand() < 0.9 : rand() < 0.45;
    lists[pine ? 0 : 1].push([x, h, z]);
  }
  for (const pk of city.parks) {
    for (let k = 0; k < 7; k++) {
      const x = lerp(pk.x0 + 4, pk.x1 - 4, rand()), z = lerp(pk.z0 + 4, pk.z1 - 4, rand());
      lists[1].push([x, city.h + 0.2, z]);
    }
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), e = new THREE.Euler(), col = new THREE.Color();
  kinds.forEach((k, ki) => {
    const list = lists[ki];
    const trunks = new THREE.InstancedMesh(k.trunk, barkMat, list.length);
    const fols = new THREE.InstancedMesh(k.fol, leafMat, list.length);
    list.forEach(([x, h, z], i) => {
      const sc = 0.7 + rand() * 0.8;
      e.set((rand() - 0.5) * 0.08, rand() * Math.PI * 2, (rand() - 0.5) * 0.08); q.setFromEuler(e);
      s.set(sc * (0.9 + rand() * 0.2), sc * (0.85 + rand() * 0.4), sc * (0.9 + rand() * 0.2));
      m.compose(v.set(x, h - 0.25, z), q, s);
      trunks.setMatrixAt(i, m); fols.setMatrixAt(i, m);
      col.setHSL(0.24 + (rand() - 0.5) * 0.08, 0.5 + rand() * 0.3, 0.75 + rand() * 0.3);
      fols.setColorAt(i, col);
      addCollider(x, z, 0.45 * sc);
    });
    for (const im of [trunks, fols]) { im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); }
  });
  setLoad(0.8); await tick();

  const rockTex = TEX.rock_diff ? { map: TEX.rock_diff.clone(), normalMap: TEX.rock_nor.clone() } : {};
  if (rockTex.map) for (const t of [rockTex.map, rockTex.normalMap]) { t.repeat.set(3, 1.5); t.needsUpdate = true; }
  const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, ...rockTex });
  const rg = rockGeometry();
  const rocks = new THREE.InstancedMesh(rg, rockMat, Q().rocks);
  let n = 0; tries = 0;
  while (n < Q().rocks && tries < Q().rocks * 20) {
    tries++;
    const x = (rand() * 2 - 1) * SIZE * 0.47, z = (rand() * 2 - 1) * SIZE * 0.47;
    const h = getHeight(x, z);
    if (h < -3 || inCity(city, x, z, 6)) continue;
    const slope = getSlope(x, z);
    const pr = 0.15 + smooth(0.2, 0.6, slope) * 0.7 + smooth(80, 160, h) * 0.4;
    if (rand() > pr) continue;
    const sc = Math.pow(rand(), 2.5) * 4 + 0.4;
    e.set(rand() * 6, rand() * 6, rand() * 6); q.setFromEuler(e);
    s.set(sc * (0.8 + rand() * 0.6), sc * (0.6 + rand() * 0.6), sc * (0.8 + rand() * 0.6));
    m.compose(v.set(x, h - sc * 0.2, z), q, s);
    rocks.setMatrixAt(n, m);
    col.setHSL(0.08, 0.05 + rand() * 0.1, 0.6 + rand() * 0.4); rocks.setColorAt(n, col);
    if (sc > 1.2) addCollider(x, z, sc * 0.75);
    n++;
  }
  rocks.count = n;
  rocks.castShadow = true; rocks.receiveShadow = true; rocks.computeBoundingSphere();
  scene.add(rocks);
}

// ---------------------------------------------------------------- crystals
const crystals = [], beamMats = [];
const beamMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
  uniforms: { uTime: { value: 0 }, uNight: { value: 0 }, uColor: { value: new THREE.Vector3(0.25, 0.9, 1.0) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform float uTime; uniform float uNight; uniform vec3 uColor; varying vec2 vUv;
    void main(){ float a = (1.0 - vUv.y) * (0.5 + 0.5*sin(vUv.y*40.0 - uTime*3.0)*0.3 + 0.35);
      gl_FragColor = vec4(uColor * a * mix(0.35, 0.9, uNight), 1.0); }`,
});
function buildCrystals() {
  const geo = new THREE.OctahedronGeometry(0.7, 0); geo.scale(1, 1.6, 1);
  const beamGeo = new THREE.CylinderGeometry(0.6, 0.6, 260, 12, 1, true); beamGeo.translate(0, 130, 0);
  const placed = [];
  let tries = 0;
  while (placed.length < CRYSTALS && tries < 20000) {
    tries++;
    const x = (rand() * 2 - 1) * SIZE * 0.42, z = (rand() * 2 - 1) * SIZE * 0.42;
    const h = getHeight(x, z);
    if (h < 4 || h > 200 || getSlope(x, z) > 0.6) continue;
    if (Math.hypot(x - spawn.x, z - spawn.z) < 90 || hitBuilding(city, x, z, 3)) continue;
    if (placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < 160 - tries / 400)) continue;
    placed.push([x, z, getGround(x, z)]);
  }
  placed.forEach(([x, z, h], idx) => {
    const st = STONES[idx];
    const mat = new THREE.MeshPhysicalMaterial({ color: st.color, emissive: st.color, emissiveIntensity: 7, roughness: 0.08, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.93 });
    const bm = beamMat.clone(); bm.uniforms.uColor.value.set(...st.beam); beamMats.push(bm);
    const g = new THREE.Group();
    const core = new THREE.Mesh(geo, mat); core.castShadow = true; g.add(core);
    for (let i = 0; i < 4; i++) {
      const sh = new THREE.Mesh(geo, mat); const a = (i / 4) * Math.PI * 2 + rand();
      sh.scale.setScalar(0.35 + rand() * 0.2); sh.position.set(Math.cos(a) * 0.9, -1.0, Math.sin(a) * 0.9); sh.rotation.z = Math.cos(a) * 0.5; sh.rotation.x = Math.sin(a) * 0.5;
      g.add(sh);
    }
    const beam = new THREE.Mesh(beamGeo, bm); beam.position.y = -1.5; g.add(beam);
    const light = new THREE.PointLight(st.color, 0, 30, 2); light.position.y = 0.5; g.add(light);
    g.position.set(x, h + 1.8, z);
    g.userData = { base: h + 1.8, beam, light, core, collected: false, phase: rand() * 6, stone: idx };
    scene.add(g); crystals.push(g);
  });
  $('crystalTotal').textContent = crystals.length;
}

// ---------------------------------------------------------------- post processing
let composer, bloom;
function buildComposer() {
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: ['low', 'ultra', '8k'].includes(qualityKey) ? 0 : 4 });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.45, 0.45, 2.2);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
}
function resize() {
  pixelRatio = computePixelRatio();
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  if (composer) {
    composer.setPixelRatio(pixelRatio); composer.setSize(innerWidth, innerHeight);
    bloom.setSize(innerWidth * pixelRatio * Q().bloomScale, innerHeight * pixelRatio * Q().bloomScale);
  }
  const [w, h] = renderRes();
  $('resInfo').textContent = `Render: ${w}×${h}${w >= 7600 ? '  (8K)' : w >= 3800 ? '  (4K)' : ''}`;
}
addEventListener('resize', resize);

// ---------------------------------------------------------------- day / night
const START_TIME = 9.5, MENU_TIME = 21; // the opening shot is at night, the game starts in the morning
let timeOfDay = MENU_TIME; // hours
const sunDir = new THREE.Vector3();
const moonDir = new THREE.Vector3();
let lastEnvUpdate = -999, lastEnvSunY = 99;
const FOG_DAY = C(0xb5c9d9), FOG_SET = C(0xd09a72), FOG_NIGHT = C(0x0a1220);
function updateSky(force = false) {
  const ang = ((timeOfDay - 6) / 24) * Math.PI * 2;
  sunDir.set(Math.cos(ang), Math.sin(ang) * 0.92 + 0.1, 0.38).normalize();
  skyU.sunPosition.value.copy(sunDir);
  const day = smooth(-0.12, 0.12, sunDir.y);
  const golden = 1 - smooth(0.05, 0.35, Math.abs(sunDir.y));
  // sun / moon light
  const lightDir = sunDir.y > -0.05 ? sunDir : moonDir.copy(sunDir).negate();
  const sunCol = C(0xfff3e3).lerp(C(0xff9a55), golden * 0.85);
  sun.color.copy(day > 0.01 ? sunCol : C(0x8fa6d8));
  sun.intensity = day > 0.01 ? 3.2 * smooth(-0.02, 0.2, sunDir.y) : 0.7 * smooth(0.0, 0.25, -sunDir.y);
  sun.userData.dir = lightDir;
  hemi.intensity = lerp(0.16, 0.45, day);
  hemi.color.copy(C(0x8098c8)).lerp(C(0xc4dcff), day);
  scene.environmentIntensity = lerp(0.08, 0.9, day);
  renderer.toneMappingExposure = lerp(1.25, 0.6, day);
  // fog
  scene.fog.color.copy(FOG_NIGHT).lerp(FOG_DAY, day).lerp(FOG_SET, golden * day * 0.55);
  stars.material.opacity = 1 - smooth(-0.15, 0.05, sunDir.y);
  cloudMat.uniforms.uSunDir.value.copy(sunDir); cloudMat.uniforms.uSunCol.value.copy(sunCol); cloudMat.uniforms.uDay.value = day;
  for (const bm of beamMats) bm.uniforms.uNight.value = 1 - day;
  nightF = 1 - day;
  if (cityFx) cityFx.setNight(nightF);
  skyU.uNight.value = 1 - smooth(-0.2, 0.02, sunDir.y);
  if (water) {
    water.material.uniforms.sunDirection.value.copy(lightDir);
    water.material.uniforms.sunColor.value.copy(sun.color).multiplyScalar(day > 0.01 ? 1 : 0.3);
    water.material.uniforms.waterColor.value.copy(C(0x02101a)).lerp(C(0x0a3a4a), day);
  }
  if (grassMat) {
    grassMat.uniforms.uSunDir.value.copy(lightDir);
    grassMat.uniforms.uSunCol.value.copy(sun.color).multiplyScalar(sun.intensity * 0.42);
    grassMat.uniforms.uAmb.value.copy(hemi.color).multiplyScalar(0.12 + 0.3 * day);
  }
  for (const c of crystals) c.userData.light.intensity = c.userData.collected ? 0 : lerp(25, 4, day);
  // env map (sky reflections) — refresh when the sun moved enough
  const now = performance.now();
  if (force || (Math.abs(sunDir.y - lastEnvSunY) > 0.02 && now - lastEnvUpdate > 1500)) {
    if (envRT) envRT.dispose();
    envRT = pmrem.fromScene(envScene, 0, 0.1, 100);
    scene.environment = envRT.texture;
    lastEnvUpdate = now; lastEnvSunY = sunDir.y;
  }
}

// ---------------------------------------------------------------- player + input
const player = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, pitch: 0, onGround: false, fly: false, swim: false, bob: 0, stride: 0 };
const spawn = new THREE.Vector3();
let spawnYaw = null;
function findSpawn() {
  if (city) {
    const L = city.lots.find((l) => !l.park && Math.hypot((l.x0 + l.x1) / 2 - city.x, (l.z0 + l.z1) / 2 - city.z) > city.half * 0.5) || city.lots[0];
    const x = L.x1 - 1.5, z = (L.z0 + L.z1) / 2;
    spawn.set(x, getGround(x, z), z); spawnYaw = Math.PI; return;
  }
  for (let r = 0; r < 600; r += 6) {
    for (let a = 0; a < Math.PI * 2; a += 0.3) {
      const x = Math.cos(a) * r, z = Math.sin(a) * r, h = getHeight(x, z);
      if (h > 6 && h < 40 && getSlope(x, z) < 0.15) { spawn.set(x, h, z); return; }
    }
  }
  spawn.set(0, Math.max(getHeight(0, 0), 2), 0);
}

const keys = {};
let running = false, started = false, bigMap = false, collected = 0, startTime = 0, winTime = 0, timeWarp = 1;
let isTouch = false;
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (!running) return;
  if (e.code === 'KeyE') toggleCar();
  if (e.code === 'KeyV') thirdPerson = !thirdPerson;
  if (/^Digit[1-6]$/.test(e.code)) usePower(Number(e.code[5]) - 1);
  if (e.code === 'KeyF' && !vehicles?.driven) { player.fly = !player.fly; player.vel.set(0, 0, 0); $('modeTag').textContent = player.fly ? '✈ מצב תעופה' : ''; }
  if (e.code === 'KeyM') { bigMap = !bigMap; $('minimap').classList.toggle('big', bigMap); }
  if (e.code === 'Space') e.preventDefault();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('mousemove', (e) => {
  if (!running || document.pointerLockElement !== renderer.domElement) return;
  player.yaw -= e.movementX * 0.0022; player.pitch -= e.movementY * 0.0022;
  player.pitch = Math.max(-1.5, Math.min(1.5, player.pitch));
});
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement !== renderer.domElement && running && !isTouch) pause();
});

// touch: left half joystick area on the right side, drag elsewhere to look
const touch = { move: new THREE.Vector2(), stickId: null, lookId: null, lx: 0, ly: 0, jump: false };
function setupTouch() {
  const stick = $('stick'), knob = $('knob');
  stick.addEventListener('touchstart', (e) => { touch.stickId = e.changedTouches[0].identifier; e.preventDefault(); }, { passive: false });
  addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === touch.stickId) {
        const r = stick.getBoundingClientRect();
        let dx = (t.clientX - (r.left + r.width / 2)) / (r.width / 2), dy = (t.clientY - (r.top + r.height / 2)) / (r.height / 2);
        const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
        touch.move.set(dx, dy); knob.style.transform = `translate(${dx * 40}px, ${dy * 40}px)`;
      } else if (t.identifier === touch.lookId) {
        player.yaw -= (t.clientX - touch.lx) * 0.005; player.pitch -= (t.clientY - touch.ly) * 0.005;
        player.pitch = Math.max(-1.5, Math.min(1.5, player.pitch)); touch.lx = t.clientX; touch.ly = t.clientY;
      }
    }
  }, { passive: true });
  renderer.domElement.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; touch.lookId = t.identifier; touch.lx = t.clientX; touch.ly = t.clientY; }, { passive: true });
  addEventListener('touchend', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === touch.stickId) { touch.stickId = null; touch.move.set(0, 0); knob.style.transform = ''; }
      if (t.identifier === touch.lookId) touch.lookId = null;
    }
  });
  $('jumpBtn').addEventListener('touchstart', (e) => { touch.jump = true; touch.held = true; e.preventDefault(); }, { passive: false });
  $('jumpBtn').addEventListener('touchend', () => { touch.held = false; });
  $('carBtn').addEventListener('touchstart', (e) => { toggleCar(); e.preventDefault(); }, { passive: false });
  $('viewBtn').addEventListener('touchstart', (e) => { thirdPerson = !thirdPerson; e.preventDefault(); }, { passive: false });
}

function collide(p) {
  const cx = Math.floor(p.x / 10), cz = Math.floor(p.z / 10);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const list = treeGrid.get(`${cx + i},${cz + j}`); if (!list) continue;
    for (const [x, z, r] of list) {
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), min = r + 0.35;
      if (d < min && d > 1e-4) { p.x = x + (dx / d) * min; p.z = z + (dz / d) * min; }
    }
  }
  if (city) pushOutOfBuildings(city, p, 0.4);
  if (vehicles) {
    for (const c of vehicles.cars) {
      const h = c.userData.heading, fx = Math.cos(h), fz = Math.sin(h);
      if (Math.abs(c.position.x - p.x) > 5 || Math.abs(c.position.z - p.z) > 5 || p.y > c.position.y + 1.4) continue;
      for (const o of [-1.25, 0, 1.25]) {
        const cx = c.position.x + fx * o, cz = c.position.z + fz * o, dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz), min = 1.25;
        if (d < min && d > 1e-4) { p.x = cx + (dx / d) * min; p.z = cz + (dz / d) * min; }
      }
    }
  }
}

// ---------------------------------------------------------------- cars: enter / exit / drive
let vehicles = null, cityFx = null, nightF = 0, engine = null;
function headingToYaw(h) { return Math.atan2(-Math.cos(h), -Math.sin(h)); }
function toggleCar() {
  if (!vehicles || !running) return;
  if (vehicles.driven) {
    const h = vehicles.driven.userData.heading;
    const out = vehicles.exit();
    player.pos.copy(out); player.vel.set(0, 0, 0); player.yaw = headingToYaw(h); player.pitch = 0;
    $('speed').classList.add('hidden');
    if (engine) engine.gain.gain.value = 0;
  } else {
    const c = vehicles.nearest(player.pos, 4.5);
    if (!c) return;
    vehicles.enter(c); player.fly = false; $('modeTag').textContent = '';
    $('speed').classList.remove('hidden');
    initEngine();
    toast(isTouch ? 'ג׳ויסטיק: גז ובלם / היגוי · ⤒ בלם' : 'W/S גז ורוורס · A/D היגוי · Shift טורבו · רווח בלם · E יציאה', 3500);
  }
}
function initEngine() {
  if (engine || !actx) return;
  const o = actx.createOscillator(), o2 = actx.createOscillator(), f = actx.createBiquadFilter(), g = actx.createGain();
  o.type = 'sawtooth'; o2.type = 'square'; o2.detune.value = -1200;
  f.type = 'lowpass'; f.frequency.value = 520; f.Q.value = 2;
  g.gain.value = 0;
  o.connect(f); o2.connect(f); f.connect(g).connect(master); o.start(); o2.start();
  engine = { o, o2, f, gain: g };
}
function updateDriving(dt) {
  const car = vehicles.driven, u = car.userData;
  const h = u.heading, fx = Math.cos(h), fz = Math.sin(h);
  player.pos.copy(car.position); player.yaw = headingToYaw(h);
  const desired = new THREE.Vector3(car.position.x - fx * 9, car.position.y + 3.4, car.position.z - fz * 9);
  desired.y = Math.max(desired.y, getGround(desired.x, desired.z) + 1.2);
  camera.position.lerp(desired, 1 - Math.exp(-6 * dt));
  camera.lookAt(car.position.x + fx * 5, car.position.y + 1.3, car.position.z + fz * 5);
  const kmh = Math.round(Math.abs(u.speed) * 3.6);
  $('speed').textContent = `${kmh} km/h`;
  touch.jump = false;
  if (engine) {
    const sp = Math.abs(u.speed), gear = sp < 12 ? sp / 12 : sp < 24 ? (sp - 12) / 12 : (sp - 24) / 28;
    const f = 45 + gear * 70 + sp * 1.2;
    engine.o.frequency.value = f; engine.o2.frequency.value = f;
    engine.gain.gain.value = 0.05 + Math.min(0.06, sp * 0.002);
  }
}
function carInput() {
  if (!vehicles?.driven) return { throttle: 0, steer: 0, brake: false, boost: false };
  let throttle = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  let steer = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  if (touch.move.lengthSq() > 0.01) { throttle = -touch.move.y; steer = touch.move.x; }
  return { throttle, steer, brake: !!(keys.Space || touch.held), boost: !!(keys.ShiftLeft || keys.ShiftRight) };
}

const fwd = new THREE.Vector3(), right = new THREE.Vector3(), wish = new THREE.Vector3();
function updatePlayer(dt) {
  fwd.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  right.set(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
  wish.set(0, 0, 0);
  if (keys.KeyW || keys.ArrowUp) wish.add(fwd);
  if (keys.KeyS || keys.ArrowDown) wish.sub(fwd);
  if (keys.KeyD || keys.ArrowRight) wish.add(right);
  if (keys.KeyA || keys.ArrowLeft) wish.sub(right);
  if (touch.move.lengthSq() > 0.01) { wish.addScaledVector(fwd, -touch.move.y).addScaledVector(right, touch.move.x); }
  const moving = wish.lengthSq() > 0.001;
  if (wish.lengthSq() > 1) wish.normalize();
  const run = keys.ShiftLeft || keys.ShiftRight;
  timeWarp = keys.KeyT ? 60 : 1;
  const p = player.pos;

  if (player.fly) {
    const sp = run ? 90 : 30;
    const look = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
    const f3 = moving ? look.multiplyScalar(-wish.dot(fwd) < 0 ? 1 : -1) : look.set(0, 0, 0);
    p.addScaledVector(f3, sp * dt * Math.abs(wish.dot(fwd)));
    p.addScaledVector(right, sp * dt * wish.dot(right));
    if (keys.Space) p.y += sp * dt;
    if (keys.KeyC || keys.ControlLeft) p.y -= sp * dt;
    p.y = Math.max(p.y, Math.max(getHeight(p.x, p.z), WATER) + 0.5);
  } else {
    const ground = getGround(p.x, p.z);
    player.swim = ground < WATER - 1.3 && p.y <= WATER - 1.2;
    const speed = player.swim ? 3.2 : run ? 11 : 5.2;
    const accel = player.onGround || player.swim ? 10 : 2.5;
    player.vel.x = lerp(player.vel.x, wish.x * speed, Math.min(1, accel * dt));
    player.vel.z = lerp(player.vel.z, wish.z * speed, Math.min(1, accel * dt));
    const nx = p.x + player.vel.x * dt, nz = p.z + player.vel.z * dt;
    const nh = getGround(nx, nz);
    const step = Math.hypot(nx - p.x, nz - p.z);
    const climb = step > 1e-5 && nh - ground > 0.3 ? (nh - ground) / step : 0;
    if (player.onGround && climb > 1.25) { player.vel.x *= 0.2; player.vel.z *= 0.2; } // too steep
    else { p.x = nx; p.z = nz; }
    collide(p);
    const g = getGround(p.x, p.z);
    if (player.swim) {
      p.y = lerp(p.y, WATER - 1.35 + Math.sin(performance.now() * 0.002) * 0.08, Math.min(1, 4 * dt));
      player.vel.y = 0; player.onGround = false;
      if (keys.Space || touch.jump) p.y = Math.max(p.y, g);
    } else {
      player.vel.y -= 24 * dt;
      p.y += player.vel.y * dt;
      if (p.y <= g) { p.y = g; if (player.vel.y < -2) footstep(0.6); player.vel.y = 0; player.onGround = true; }
      else if (p.y > g + 0.3) player.onGround = false;
      if (player.onGround && p.y < g + 0.3 && player.vel.y <= 0) p.y = g;
      if ((keys.Space || touch.jump) && player.onGround) { player.vel.y = powerT[5] > 0 ? 26 : 8.5; player.onGround = false; }
      if (powerT[5] > 0 && !player.onGround && (keys.Space || touch.held) && player.vel.y < -3) player.vel.y = -3; // glide
      if (ground < WATER - 1.3 && p.y < WATER - 1.2) player.swim = true;
    }
    touch.jump = false;
    // head bob + footsteps
    const hs = Math.hypot(player.vel.x, player.vel.z);
    if (player.onGround && hs > 0.5) {
      player.bob += dt * hs * 1.6; player.stride += hs * dt;
      if (player.stride > (run ? 2.3 : 1.7)) { player.stride = 0; footstep(run ? 0.45 : 0.3, p.y < 3.5); }
    } else player.bob = lerp(player.bob, Math.round(player.bob / Math.PI) * Math.PI, Math.min(1, dt * 6));
  }
  const lim = SIZE * 0.49;
  p.x = Math.max(-lim, Math.min(lim, p.x)); p.z = Math.max(-lim, Math.min(lim, p.z));
  placeCamera(dt);
}

// first person, or third person behind the character (over the shoulder)
const camLook = new THREE.Vector3(), camRight = new THREE.Vector3();
function placeCamera(dt) {
  const p = player.pos;
  const tp = thirdPerson && !player.fly && character;
  if (character) {
    character.root.visible = !!tp;
    character.root.position.copy(p);
    character.root.rotation.y = player.yaw;
    character.update(dt, Math.hypot(player.vel.x, player.vel.z), player.onGround, player.swim);
  }
  $('crosshair').classList.toggle('hidden', !!tp);
  if (!tp) {
    const bob = player.fly ? 0 : Math.sin(player.bob * 2) * 0.045;
    camera.position.set(p.x, p.y + EYE + bob, p.z);
    camera.rotation.set(player.pitch, player.yaw, 0);
    return;
  }
  const cp = Math.cos(player.pitch);
  camLook.set(-Math.sin(player.yaw) * cp, Math.sin(player.pitch), -Math.cos(player.yaw) * cp);
  camRight.set(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
  let dist = 3.4;
  const tx = p.x + camRight.x * 0.5, ty = p.y + 1.65, tz = p.z + camRight.z * 0.5;
  // pull the camera in when a wall or tree is behind the player
  while (dist > 0.8 && isBlocked(tx - camLook.x * dist, tz - camLook.z * dist, 0.25)) dist -= 0.2;
  let cx = tx - camLook.x * dist, cy = ty - camLook.y * dist, cz = tz - camLook.z * dist;
  cy = Math.max(cy, getGround(cx, cz) + 0.3);
  camera.position.set(cx, cy, cz);
  camera.rotation.set(player.pitch, player.yaw, 0);
}

// ---------------------------------------------------------------- audio (procedural)
let actx, windGain, master;
function initAudio() {
  if (actx) return;
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    master = actx.createGain(); master.gain.value = 0.7; master.connect(actx.destination);
    const buf = actx.createBuffer(1, actx.sampleRate * 4, actx.sampleRate), d = buf.getChannelData(0);
    let last = 0; for (let i = 0; i < d.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
    const src = actx.createBufferSource(); src.buffer = buf; src.loop = true;
    const lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
    windGain = actx.createGain(); windGain.gain.value = 0.15;
    src.connect(lp).connect(windGain).connect(master); src.start();
  } catch { actx = null; }
}
function noiseBurst(dur, freq, q, vol) {
  if (!actx) return;
  const n = Math.floor(actx.sampleRate * dur), b = actx.createBuffer(1, n, actx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
  const s = actx.createBufferSource(); s.buffer = b;
  const f = actx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = actx.createGain(); g.gain.value = vol;
  s.connect(f).connect(g).connect(master); s.start();
}
function footstep(v, sand) { noiseBurst(0.12, sand ? 1400 : 650 + Math.random() * 300, 0.9, v); }
function chime() {
  if (!actx) return;
  [0, 4, 7, 12].forEach((st, i) => {
    const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + i * 0.09;
    o.type = 'sine'; o.frequency.value = 660 * Math.pow(2, st / 12);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.18, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
    o.connect(g).connect(master); o.start(t); o.stop(t + 1.3);
  });
}
function bird() {
  if (!actx) return;
  const t0 = actx.currentTime, n = 2 + Math.floor(Math.random() * 4), base = 2600 + Math.random() * 1800;
  for (let i = 0; i < n; i++) {
    const o = actx.createOscillator(), g = actx.createGain(), t = t0 + i * 0.13;
    o.frequency.setValueAtTime(base, t); o.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * 0.4), t + 0.08);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.03, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.1);
    o.connect(g).connect(master); o.start(t); o.stop(t + 0.12);
  }
}

// ---------------------------------------------------------------- HUD + minimap
let mapImg;
function buildMinimap(colors) {
  const S = 400, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const wx = -SIZE / 2 + (x / S) * SIZE, wz = -SIZE / 2 + (y / S) * SIZE;
    const h = getHeight(wx, wz), hx = getHeight(wx + 4, wz), hz = getHeight(wx, wz + 4);
    const shade = Math.max(0.45, Math.min(1.3, 1 + (h - hx) * 0.06 + (h - hz) * 0.06));
    const ix = Math.min(SEG, Math.round(((wx + SIZE / 2) / SIZE) * SEG)), iz = Math.min(SEG, Math.round(((wz + SIZE / 2) / SIZE) * SEG));
    const ci = (iz * N + ix) * 3;
    let r = colors[ci], g = colors[ci + 1], b = colors[ci + 2];
    if (h < WATER) { const t = smooth(-25, 0, h); r = lerp(0.02, 0.1, t); g = lerp(0.12, 0.35, t); b = lerp(0.25, 0.45, t); }
    const i = (y * S + x) * 4;
    img.data[i] = Math.min(255, Math.pow(r, 1 / 2.2) * 255 * shade);
    img.data[i + 1] = Math.min(255, Math.pow(g, 1 / 2.2) * 255 * shade);
    img.data[i + 2] = Math.min(255, Math.pow(b, 1 / 2.2) * 255 * shade);
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  if (city) drawCityOnMap(city, ctx, S, SIZE);
  mapImg = cv;
}
const mctx = $('minimap').getContext('2d');
function drawMinimap() {
  const S = 400, toM = (v) => ((v + SIZE / 2) / SIZE) * S;
  mctx.drawImage(mapImg, 0, 0);
  for (const c of crystals) {
    if (c.userData.collected) continue;
    mctx.fillStyle = '#5ff2ff'; mctx.strokeStyle = '#003040'; mctx.lineWidth = 2;
    mctx.beginPath(); mctx.arc(toM(c.position.x), toM(c.position.z), 6, 0, Math.PI * 2); mctx.fill(); mctx.stroke();
  }
  const px = toM(player.pos.x), pz = toM(player.pos.z);
  mctx.save(); mctx.translate(px, pz); mctx.rotate(-player.yaw);
  mctx.fillStyle = '#ffffff'; mctx.strokeStyle = '#000'; mctx.lineWidth = 2;
  mctx.beginPath(); mctx.moveTo(0, -12); mctx.lineTo(8, 9); mctx.lineTo(0, 4); mctx.lineTo(-8, 9); mctx.closePath(); mctx.fill(); mctx.stroke();
  mctx.restore();
}
const bearing = (x, z) => Math.atan2(x, -z);
const CARD = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
let fpsAcc = 0, fpsFrames = 0, fps = 0;
function updateHUD(dt) {
  const hdg = bearing(-Math.sin(player.yaw), -Math.cos(player.yaw));
  const deg = ((hdg * 180) / Math.PI + 360) % 360;
  $('heading').textContent = CARD[Math.round(deg / 45) % 8];
  let best = null, bd = Infinity;
  for (const c of crystals) {
    if (c.userData.collected) continue;
    const d = Math.hypot(c.position.x - player.pos.x, c.position.z - player.pos.z);
    if (d < bd) { bd = d; best = c; }
  }
  if (best) {
    const rel = bearing(best.position.x - player.pos.x, best.position.z - player.pos.z) - hdg;
    $('arrow').style.transform = `rotate(${rel}rad)`;
    $('targetDist').textContent = `${Math.round(bd)}m`;
  } else { $('targetDist').textContent = '✓'; }
  const hh = Math.floor(timeOfDay), mm = Math.floor((timeOfDay - hh) * 60);
  $('clock').textContent = `${timeOfDay >= 6 && timeOfDay < 19 ? '☀️' : '🌙'} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}${timeWarp > 1 ? ' ⏩' : ''}`;
  fpsAcc += dt; fpsFrames++;
  if (fpsAcc > 0.5) {
    fps = Math.round(fpsFrames / fpsAcc); fpsAcc = 0; fpsFrames = 0;
    const [w, h] = renderRes();
    $('stats').textContent = `${fps} FPS\n${w}×${h} · ${Q().label}\n${Math.round(player.pos.y)}m גובה`;
  }
  drawMinimap();
}
let toastTimer;
function toast(msg, ms = 2500) {
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

function updateCrystals(dt, t) {
  for (const c of crystals) {
    const u = c.userData;
    if (u.collected) {
      if (c.visible) { c.scale.multiplyScalar(1 - dt * 4); c.position.y += dt * 6; if (c.scale.x < 0.03) c.visible = false; }
      continue;
    }
    c.rotation.y += dt * 0.8;
    u.core.position.y = Math.sin(t * 1.5 + u.phase) * 0.25;
    if (running) {
      const dx = c.position.x - player.pos.x, dz = c.position.z - player.pos.z, dy = c.position.y - (player.pos.y + 1);
      if (Math.hypot(dx, dz) < 2.6 && Math.abs(dy) < 4) {
        u.collected = true; u.light.intensity = 0; collected++;
        $('crystalCount').textContent = collected; chime();
        const st = STONES[u.stone];
        owned[u.stone] = true; flash(st.color); renderStones();
        if (collected >= crystals.length) { legendary = true; renderStones(); win(); }
        else toast(`${st.emoji} ${st.name}! ${st.desc} · ${isTouch ? 'הקש על האבן למטה' : 'מקש ' + (u.stone + 1)}`, 4000);
      }
    }
  }
}

// ---------------------------------------------------------------- game flow
function pause() {
  running = false;
  menu.showPaused(owned); $('hud').classList.add('hidden'); $('touch').classList.add('hidden');
}
function resume() {
  initAudio(); if (actx && actx.state === 'suspended') actx.resume();
  if (flying) return;
  menu.hideMenu(!started); $('win').classList.add('hidden');
  if (isTouch) {
    try { const r = document.documentElement.requestFullscreen?.(); if (r) r.then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); } catch {}
  }
  else renderer.domElement.requestPointerLock();
  if (!started) {
    started = true;
    player.pos.copy(spawn); player.yaw = spawnYaw ?? Math.atan2(spawn.x, spawn.z);
    if (menu.reducedMotion()) { timeOfDay = START_TIME; updateSky(true); play(); } else flyToPlayer();
  } else play();
}
// from the opening shot, over the roofs, down to the player, while the clock runs from night to morning
let flying = false;
const flyFrom = new THREE.Vector3(), flyQ = new THREE.Quaternion(), flyTo = new THREE.Vector3(), flyToQ = new THREE.Quaternion();
function flyToPlayer() {
  flying = true;
  flyFrom.copy(camera.position); flyQ.copy(camera.quaternion);
  const fov0 = camera.fov;
  let locked = false;
  const roof = city.h + 110; // clears the tallest towers
  menu.flight((k) => {
    locked ||= !!document.pointerLockElement;
    timeOfDay = lerp(MENU_TIME, START_TIME, k);
    placeCamera(0);
    flyTo.copy(camera.position); flyToQ.copy(camera.quaternion);
    camera.position.lerpVectors(flyFrom, flyTo, k);
    camera.position.y += Math.sin(k * Math.PI) * roof;
    camera.quaternion.slerpQuaternions(flyQ, flyToQ, k);
    setFov(lerp(fov0, GAME_FOV, k));
  }, () => {
    flying = false; timeOfDay = START_TIME; setFov(GAME_FOV); updateSky(true);
    if (locked && !document.pointerLockElement) { startTime = performance.now(); pause(); } else play();
  });
}
function play() {
  $('hud').classList.remove('hidden');
  if (isTouch) $('touch').classList.remove('hidden');
  if (!startTime) {
    startTime = performance.now(); setFov(GAME_FOV);
    setTimeout(() => toast('מצא את 6 אבני הכוח! לכל אבן יש כוח משלה. עקוב אחרי קרני האור הצבעוניות', 5000), 600);
  }
  running = true;
}
function win() {
  winTime = (performance.now() - startTime) / 1000;
  running = false;
  if (document.pointerLockElement) document.exitPointerLock();
  $('winStats').textContent = `כל 6 האבנים שלך! מעכשיו אתה במצב אגדי: זוהר זהב וכוחות פי 2 מהר יותר. זמן: ${Math.floor(winTime / 60)}:${String(Math.floor(winTime % 60)).padStart(2, '0')}`;
  $('win').classList.remove('hidden'); $('hud').classList.add('hidden');
}
$('againBtn').onclick = () => { location.search = `?device=${device}&q=${qualityKey}&seed=${Math.floor(Math.random() * 1e9)}`; };
$('exploreBtn').onclick = () => { $('win').classList.add('hidden'); resume(); };
$('startBtn').onclick = resume;
$('switchDevice').onclick = () => { location.search = `?seed=${SEED}`; };
function initQualityButtons() { document.querySelectorAll('#quality button').forEach((b) => {
  b.classList.toggle('sel', b.dataset.q === qualityKey);
  b.onclick = () => {
    if (b.dataset.q === qualityKey) return;
    // geometry density depends on quality, so regenerate the same world (same seed)
    location.search = `?device=${device}&q=${b.dataset.q}&seed=${SEED}`;
  };
}); }

// ---------------------------------------------------------------- stone powers
const owned = STONES.map(() => false), cooldown = STONES.map(() => 0), powerT = STONES.map(() => 0);
let legendary = false, worldScale = 1, worldTime = 0, aura = null;
const effects = [];
function renderStones() {
  const bar = $('stones');
  if (!bar.children.length) {
    STONES.forEach((st, i) => {
      const b = document.createElement('button');
      b.className = 'stone'; b.dataset.i = i; b.title = `${st.name}: ${st.desc}`;
      b.style.setProperty('--c', '#' + st.color.toString(16).padStart(6, '0'));
      b.innerHTML = `<span class="gem"></span><span class="k">${i + 1}</span><span class="cd"></span>`;
      const fire = (e) => { e.preventDefault(); usePower(i); };
      b.addEventListener('touchstart', fire, { passive: false }); b.addEventListener('click', fire);
      bar.appendChild(b);
    });
  }
  [...bar.children].forEach((b, i) => { b.classList.toggle('owned', owned[i]); });
  bar.classList.toggle('legend', legendary);
  if (legendary && character && !aura) {
    aura = new THREE.PointLight(0xffc640, 6, 9, 2); aura.position.y = 1.2; character.root.add(aura);
  }
}
function flash(color) {
  const f = $('flash'); f.style.background = '#' + new THREE.Color(color).getHexString();
  f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
}
function whoosh(freq = 300) {
  if (!actx) return;
  const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
  o.type = 'sine'; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 4, t + 0.35);
  g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
  o.connect(g).connect(master); o.start(t); o.stop(t + 0.55);
}
function usePower(i) {
  if (!running || !owned[i] || cooldown[i] > 0) return;
  const st = STONES[i];
  cooldown[i] = st.cd * (legendary ? 0.5 : 1);
  if (st.dur) powerT[i] = st.dur;
  flash(st.color);
  const driven = vehicles?.driven;
  const here = driven ? driven.position : player.pos;
  if (i === 0) { // teleport
    const h = driven ? driven.userData.heading : null;
    const fx = driven ? Math.cos(h) : -Math.sin(player.yaw), fz = driven ? Math.sin(h) : -Math.cos(player.yaw);
    for (let d = 80; d > 5; d -= 5) {
      const x = here.x + fx * d, z = here.z + fz * d;
      if (Math.abs(x) > SIZE * 0.47 || Math.abs(z) > SIZE * 0.47 || getHeight(x, z) < WATER - 1 || isBlocked(x, z, driven ? 1.5 : 0.5)) continue;
      here.set(x, getGround(x, z), z);
      if (!driven) player.vel.set(0, 0, 0);
      break;
    }
    whoosh(220);
  } else if (i === 1) { // shockwave
    const n = vehicles ? vehicles.fling(here, 28, 22) : 0;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 64), new THREE.MeshBasicMaterial({ color: st.color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(here.x, here.y + 0.6, here.z); scene.add(ring);
    effects.push({ mesh: ring, t: 0, life: 0.7, grow: 30 });
    noiseBurst(0.6, 90, 0.4, 1.4);
    if (n) toast(`💥 ${n} רכבים עפו!`, 1500);
  } else if (i === 2) { // day <-> night
    timeOfDay = sunDir.y > 0 ? 22.5 : 9.5; updateSky(true); whoosh(500);
  } else if (i === 3) { whoosh(120); toast('🟢 הזמן מאט…', 1500); }
  else if (i === 4) { if (vehicles) vehicles.frozen = true; whoosh(700); toast('🟡 כל התנועה קפאה', 1500); }
  else if (i === 5) { whoosh(400); toast('🟠 קפיצת על! החזק קפיצה כדי לרחף', 2000); }
}
function updatePowers(dt) {
  for (let i = 0; i < STONES.length; i++) {
    cooldown[i] = Math.max(0, cooldown[i] - dt);
    if (powerT[i] > 0) { powerT[i] -= dt; if (powerT[i] <= 0 && i === 4 && vehicles) vehicles.frozen = false; }
  }
  worldScale = powerT[3] > 0 ? 0.15 : 1;
  renderer.domElement.style.filter = powerT[3] > 0 ? 'saturate(0.55) hue-rotate(25deg) contrast(1.08)' : '';
  const bar = $('stones');
  [...bar.children].forEach((b, i) => {
    const full = STONES[i].cd * (legendary ? 0.5 : 1);
    b.style.setProperty('--p', owned[i] && cooldown[i] > 0 ? (cooldown[i] / full).toFixed(3) : 0);
    b.classList.toggle('active', powerT[i] > 0);
  });
  for (let k = effects.length - 1; k >= 0; k--) {
    const e = effects[k]; e.t += dt;
    const f = e.t / e.life;
    e.mesh.scale.setScalar(1 + f * e.grow); e.mesh.material.opacity = 1 - f;
    if (f >= 1) { scene.remove(e.mesh); e.mesh.geometry.dispose(); e.mesh.material.dispose(); effects.splice(k, 1); }
  }
  if (aura) aura.intensity = 5 + Math.sin(performance.now() * 0.006) * 2;
}

// ---------------------------------------------------------------- opening shot
// The world is different every time, so look for a spot low over open water with a clear view of the city.
let menuShot = null, beamAspect = 0;
function findMenuShot() {
  const Y = 9;
  let best = null;
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a);
    for (let r = city.half + 70; r < SIZE * 0.62; r += 20) {
      const x = city.x + cx * r, z = city.z + cz * r;
      // open water all around the camera, including where it drifts
      let clear = true;
      for (let k = 0; k < 8 && clear; k++) for (const d of [25, 60]) {
        if (getHeight(x + Math.cos(k * 0.785) * d, z + Math.sin(k * 0.785) * d) > (d === 25 ? -0.5 : 3)) { clear = false; break; }
      }
      if (!clear) continue;
      // nothing between the camera and the lower floors, and as much water as possible in front
      let lowest = Infinity, wet = 0;
      for (let d = 30; d < r - city.half * 0.9; d += 15) {
        const h = getHeight(x - cx * d, z - cz * d);
        if (h < WATER) wet += 15;
        lowest = Math.min(lowest, lerp(Y, city.h + 22, d / r) - h);
      }
      const score = Math.min(wet, 140) - Math.abs(r - 430) * 0.45 + Math.min(lowest, 0) * 12 + cx * 25;
      if (!best || score > best.score) best = { score, a, r, y: Y, lowest };
    }
  }
  // no good spot over water: look down at the city from above
  menuShot = best && best.lowest > -6 ? best : { a: 0.6, r: city.half + 150, y: null };
}
function placeMenuCamera() {
  const s = menuShot, a = s.a + (menu.reducedMotion() ? 0 : Math.sin(elapsed * 0.08) * 0.035);
  const x = city.x + Math.cos(a) * s.r, z = city.z + Math.sin(a) * s.r;
  const wide = camera.aspect > 1;
  camera.position.set(x, s.y ?? Math.max(getHeight(x, z), city.h) + 75, z);
  camera.lookAt(city.x, city.h + (s.y ? (wide ? 34 : 10) : 20), city.z);
  // wide enough to hold the skyline; on wide screens the city sits left of the title
  const half = Math.atan((city.half * (wide ? 1.5 : 0.62)) / s.r);
  const fov = Math.min(75, Math.max(30, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(half) / camera.aspect))));
  const refit = fov !== camera.fov || camera.aspect !== beamAspect;
  if (refit) setFov(fov);
  if (wide) camera.rotation.y -= Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * camera.aspect) * 0.32;
  if (refit) { beamAspect = camera.aspect; placeMenuBeams(); }
}
// One beam above each stone on the screen. The real ones stay hidden until the game starts,
// so the opening shot doesn't give away where the stones are.
let menuBeams = [], litBeam = -1;
const highlightBeam = (i) => { litBeam = i; };
function buildMenuBeams() {
  menuBeams = crystals.map((c) => {
    const src = c.userData.beam, m = src.material.clone();
    beamMats.push(m); src.visible = false;
    const b = new THREE.Mesh(src.geometry, m); b.scale.set(2, 1, 2);
    scene.add(b); return b;
  });
}
function placeMenuBeams() {
  const depth = menuShot.r - city.half * 0.75;
  const yaw = camera.rotation.y, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const hw = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect * depth;
  menu.gemCentres().forEach((u, i) => {
    const off = (u * 2 - 1) * hw;
    const x = camera.position.x + fx * depth - fz * off, z = camera.position.z + fz * depth + fx * off;
    menuBeams[i].position.set(x, Math.max(getHeight(x, z), WATER) - 2, z);
  });
}
function updateMenuBeams(dt) {
  if (!menuBeams.length) return;
  const k = Math.min(1, dt * 6);
  menuBeams.forEach((b, i) => {
    const w = started ? 0.01 : i === litBeam ? 6 : 2;
    b.scale.x = b.scale.z = lerp(b.scale.x, w, k);
  });
  if (!started || menuBeams[0].scale.x > 0.05) return;
  for (const b of menuBeams) { scene.remove(b); beamMats.splice(beamMats.indexOf(b.material), 1); b.material.dispose(); }
  menuBeams = [];
  for (const c of crystals) c.userData.beam.visible = true;
}

// ---------------------------------------------------------------- main loop
const clock = new THREE.Clock();
let elapsed = 0, birdTimer = 3;
const shadowSnap = new THREE.Vector3();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;
  worldTime += dt * worldScale;
  if (vehicles) vehicles.update(dt * worldScale, { night: nightF, playerPos: vehicles.driven ? null : player.pos, input: running ? carInput() : { throttle: 0, steer: 0 } });
  if (running) {
    if (vehicles?.driven) { updateDriving(dt); if (character) character.root.visible = false; } else updatePlayer(dt);
    timeWarp = keys.KeyT ? 60 : 1;
    const near = !vehicles?.driven && vehicles?.nearest(player.pos, 4.5);
    $('carBtn').classList.toggle('hidden', !(isTouch && (near || vehicles?.driven)));
    $('carBtn').textContent = vehicles?.driven ? 'יציאה' : '🚗';
    if (!player.fly) $('modeTag').textContent = near && !isTouch ? 'E · כניסה לרכב' : '';
    timeOfDay = (timeOfDay + (dt * worldScale * timeWarp * 24) / 900) % 24; // full day = 15 minutes
    updateHUD(dt);
    updatePowers(dt);
    if (windGain) windGain.gain.value = lerp(windGain.gain.value, 0.1 + smooth(20, 200, player.pos.y) * 0.35, dt);
    birdTimer -= dt;
    if (birdTimer < 0) { birdTimer = 2 + Math.random() * 7; if (sunDir.y > 0.1 && player.pos.y < 120) bird(); }
  } else if (!started) placeMenuCamera();
  updateSky();
  updateCrystals(dt * worldScale, worldTime);
  updateMenuBeams(dt);
  // shadow camera follows the viewer, snapped to texels to avoid shimmering
  const d = sun.userData.dir || sunDir, ext = 90;
  const texel = (ext * 2) / Q().shadow;
  shadowSnap.set(Math.round(camera.position.x / texel) * texel, Math.round(camera.position.y / texel) * texel, Math.round(camera.position.z / texel) * texel);
  sun.target.position.copy(shadowSnap);
  sun.position.copy(shadowSnap).addScaledVector(d, 400);
  grassMat.uniforms.uTime.value = worldTime;
  grassMat.uniforms.uCam.value.copy(camera.position);
  grassMat.uniforms.uFogDen.value = scene.fog.density;
  water.material.uniforms.time.value = worldTime * 0.6;
  cloudMat.uniforms.uTime.value = worldTime; cloudMat.uniforms.uCam.value.copy(camera.position);
  clouds.position.x = camera.position.x; clouds.position.z = camera.position.z;
  stars.position.copy(camera.position);
  for (const bm of beamMats) bm.uniforms.uTime.value = worldTime;
  composer.render();
}

// ---------------------------------------------------------------- boot
(async function boot() {
  menu.initMenu(STONES);
  applyDevice(device || await menu.chooseDevice());
  menu.startLoading();
  isTouch = device === 'mobile';
  if (isTouch) setupTouch();
  initQualityButtons();
  await tick();
  setLoad(0.02);
  menu.setLoadText('טוען טקסטורות…');
  TEX = await loadTextures(renderer, (p) => setLoad(p * 0.3));
  menu.setLoadText('יוצר את העולם…');
  city = planCity(baseHeight, SIZE, rand);
  const { colors } = await buildTerrain();
  findSpawn();
  cityFx = buildCity(city, scene, renderer, rand, TEX);
  setLoad(0.45); await tick();
  buildWater();
  buildGrass();
  setLoad(0.55); await tick();
  await buildVegetation();
  buildCrystals();
  character = makeCharacter(await loadFace(), rand);
  renderStones();
  character.root.visible = false;
  scene.add(character.root);
  vehicles = new Vehicles({ scene, city, getGround, getHeight, water: WATER, rand, traffic: Q().traffic, parked: Q().parked, isBlocked });
  vehicles.onCrash = (v) => noiseBurst(0.35, 180, 0.6, Math.min(1.2, v / 15));
  setLoad(0.9); await tick();
  buildMinimap(colors);
  const sh = sun.shadow;
  sh.mapSize.set(Q().shadow, Q().shadow);
  Object.assign(sh.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 900 });
  sh.bias = -0.0004; sh.normalBias = 0.6; sh.camera.updateProjectionMatrix();
  findMenuShot();
  buildMenuBeams();
  buildComposer();
  resize();
  updateSky(true);
  setLoad(1);
  window.__game = { owned, usePower, STONES, renderStones, player, crystals, getHeight, getGround, vehicles, city, toggleCar, camera, character, menuShot, isRunning: () => running, freeze: () => { running = false; }, setTime: (t) => { timeOfDay = t; updateSky(true); }, resume, renderer };
  animate();
  requestAnimationFrame(() => menu.revealWorld(highlightBeam));
})();
