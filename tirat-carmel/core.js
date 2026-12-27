// כלים משותפים: טעינת נתונים, טקסטורות, גובה קרקע ותיקון הצללים/ערפל של three
import * as THREE from 'three';

export const mulberry = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

// uniforms shared by every material
export const U = { time: { value: 0 }, night: { value: 0 }, wind: { value: 1 }, sunFog: { value: new THREE.Color(0, 0, 0) }, sunW: { value: new THREE.Vector3(0, 1, 0) }, lamp: { value: null }, sunDirV: { value: new THREE.Vector3(0, 1, 0) } };

const TYPES = { int16: Int16Array, uint16: Uint16Array, uint8: Uint8Array, int8: Int8Array, uint32: Uint32Array };
// binary files travel as gzip in base64 inside .json, a type every host serves
export async function loadBytes(url, onProgress) {
  const res = await fetch(url); if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const total = Number(res.headers.get('content-length')) || 0; const parts = []; let got = 0; const rd = res.body.getReader();
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onProgress?.(got, total); }
  const s = atob(JSON.parse(await new Blob(parts).text()).b64), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
export async function loadPack(url, onProgress) {
  const buf = await loadBytes(url, onProgress);
  const n = new DataView(buf).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n;
  meta.get = (k) => { const a = meta.arrays[k]; return a ? new TYPES[a[2]](buf, base + a[0], a[1]) : null; };
  return meta;
}

const texLoader = new THREE.TextureLoader(); let busy = 0; const line = [];
const turn = (f) => new Promise((ok, no) => { const run = () => { busy++; f().then(ok, no).finally(() => { busy--; line.shift()?.(); }); }; busy < 4 ? run() : line.push(run); }); // a few pictures at a time
export let maxAniso = 8;
export const setAniso = (n) => { maxAniso = n; };
export const tex = (name, srgb, { rep = true, half = false } = {}) => turn(() => new Promise((ok, no) => texLoader.load(`assets/${name}.webp`, (t) => {
  if (half) { const c = document.createElement('canvas'); c.width = t.image.width / 2; c.height = t.image.height / 2; c.getContext('2d').drawImage(t.image, 0, 0, c.width, c.height); t.image.src = ''; t.image = c; }
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; ok(t);
}, undefined, () => no(new Error('texture ' + name)))));

// ---- one sun, two shadow maps: a sharp one that follows the player and a static one for the whole city
export function patchChunks() {
  const C = THREE.ShaderChunk;
  C.lights_fragment_begin = C.lights_fragment_begin.replace(/#if \( NUM_DIR_LIGHTS > 0 \) && defined\( RE_Direct \)[\s\S]*?#pragma unroll_loop_end\s*#endif/, /* glsl */`
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
  DirectionalLight directionalLight = directionalLights[ 0 ];
  getDirectionalLightInfo( directionalLight, directLight );
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
  if ( receiveShadow ) {
    DirectionalLightShadow s0 = directionalLightShadows[ 0 ], s1 = directionalLightShadows[ 1 ];
    vec3 q = abs( vDirectionalShadowCoord[ 0 ].xyz / vDirectionalShadowCoord[ 0 ].w - 0.5 );
    float edge = smoothstep( 0.42, 0.49, max( q.x, q.y ) );
    float sh = 1.0;
    if ( edge < 1.0 ) sh = getShadow( directionalShadowMap[ 0 ], s0.shadowMapSize, s0.shadowIntensity, s0.shadowBias, s0.shadowRadius, vDirectionalShadowCoord[ 0 ] );
    if ( edge > 0.0 ) sh = mix( sh, getShadow( directionalShadowMap[ 1 ], s1.shadowMapSize, s1.shadowIntensity, s1.shadowBias, s1.shadowRadius, vDirectionalShadowCoord[ 1 ] ), edge );
    directLight.color *= sh;
  }
  #endif
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`);
  // street-lamp pools, looked up from a map of the real lamp positions
  C.lights_fragment_end += /* glsl */`
#ifdef USE_LAMPS
  if ( lampNight > 0.0 ) { vec3 lw = cameraPosition - vViewPosition * mat3( viewMatrix ), ln = normal * mat3( viewMatrix ); vec2 lm = texture2D( tLamp, ( lw.xz + vec2( 1500.0, 1800.0 ) ) / vec2( 3000.0, 3300.0 ) ).rg; float lh = lw.y - lm.g; float la = ( 1.0 + 0.10 * clamp( lh, 0.0, 5.0 ) ) * ( 1.0 - 0.94 * smoothstep( 5.0, 9.5, lh ) ); reflectedLight.directDiffuse += diffuseColor.rgb * vec3( 1.0, 0.74, 0.46 ) * lm.r * la * ( 0.22 + 0.78 * max( ln.y, 0.0 ) ) * lampNight * 2.0; }
#endif`;
  // haze: thinner with height, warmer towards the sun
  C.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogP;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\nvFogP = mvPosition.xyz;\n#endif';
  C.fog_pars_fragment = '#ifdef USE_FOG\nuniform vec3 fogColor; varying vec3 vFogP; uniform float fogDensity;\n#endif';
  C.fog_fragment = `#ifdef USE_FOG
  { float fd = length( vFogP ); vec3 fdir = vFogP / fd; vec3 upV = ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz;
    float hy = dot( vFogP, upV ) + cameraPosition.y; float dens = fogDensity * ( 0.35 + 0.65 * exp( -max( 0.0, 0.5 * ( hy + cameraPosition.y ) ) * 0.006 ) );
    float f = 1.0 - exp( -pow( fd * dens, 1.35 ) );
    gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, f ); }
#endif`;
}

export class Ground {
  constructor(city) { Object.assign(this, { x0: city.x0, z0: city.z0, cell: city.cell, nx: city.nx, nz: city.nz }); this.N = city.nx + 1; const h = city.get('height'); this.h = new Float32Array(h.length); for (let i = 0; i < h.length; i++) this.h[i] = h[i] / 50; this.mask = city.get('mask'); [this.mx, this.mz, this.mw, this.mh] = city.mask; }
  y(x, z) {
    const fx = clamp((x - this.x0) / this.cell, 0, this.nx - 1e-3), fz = clamp((z - this.z0) / this.cell, 0, this.nz - 1e-3), ix = fx | 0, iz = fz | 0, tx = fx - ix, tz = fz - iz, i = iz * this.N + ix, h = this.h;
    const a = h[i], d = h[i + 1], b = h[i + this.N], c = h[i + this.N + 1];
    return tx + tz <= 1 ? a + (d - a) * tx + (b - a) * tz : c + (b - c) * (1 - tx) + (d - c) * (1 - tz);
  }
  surf(x, z) { const i = Math.floor(x) - this.mx, j = Math.floor(z) - this.mz; return i < 0 || j < 0 || i >= this.mw || j >= this.mh ? 0 : this.mask[j * this.mw + i]; } // 1 asphalt 2 sidewalk 3 building 4 dirt 5 pitch
  walkY(x, z) { const s = this.surf(x, z); return this.y(x, z) + (s === 2 ? 0.17 : s === 1 ? 0.03 : 0.02); }
  normal(x, z, o = new THREE.Vector3()) { const e = 1.5; return o.set(this.y(x - e, z) - this.y(x + e, z), 2 * e, this.y(x, z - e) - this.y(x, z + e)).normalize(); }
}

// every lit material gets the lamp map; the cache key keeps differently patched shaders apart
export function finish(m) {
  if (!m || m.userData.done || !(m.isMeshStandardMaterial)) return; m.userData.done = 1; const f = m.onBeforeCompile, key = m.userData.key || m.uuid; m.defines = { ...m.defines, USE_LAMPS: '' };
  m.onBeforeCompile = (s, r) => { f.call(m, s, r); s.uniforms.tLamp = U.lamp; s.uniforms.lampNight = U.night; s.fragmentShader = 'uniform sampler2D tLamp; uniform float lampNight;\n' + s.fragmentShader; if (m.userData.glow) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3( 1.0, 0.8, 0.55 ) * 7.0 * lampNight * step( 0.95, vColor.r ) * step( 0.85, vColor.b );'); };
  if (m.userData.flatN) { const g = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { g(s, r); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize( vNormal ); nonPerturbedNormal = normal;'); }; }
  m.customProgramCacheKey = () => key;
}

// growing buffers for merged geometry: typed, because plain arrays of millions of numbers are what kills a phone browser
export class FA {
  constructor(T = Float32Array) { this.a = new T(96); this.length = 0; }
  push(...v) { const n = this.length + v.length; if (n > this.a.length) { const b = new this.a.constructor(Math.max(n, Math.ceil(this.a.length * 1.6))); b.set(this.a); this.a = b; } for (let i = 0; i < v.length; i++) this.a[this.length + i] = v[i]; this.length = n; return n; }
  take() { const r = this.a.slice(0, this.length); this.a = null; return r; }
}
// once a static mesh or a picture is on the graphics card, its copy in page memory is dead weight
const drop = function () { this.array = null; };
export function freeAfterUpload(roots, T) {
  for (const g of roots) g.traverse((o) => { const q = o.geometry; if (!q || o.isSkinnedMesh || (o.isInstancedMesh && !o.frustumCulled)) return; if (o.isInstancedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); o.instanceMatrix.onUpload(drop); o.instanceColor?.onUpload(drop); } if (!q.boundingSphere) q.computeBoundingSphere(); for (const a of [...Object.values(q.attributes), q.index]) if (a && !a.isInterleavedBufferAttribute) a.onUpload(drop); });
  for (const t of Object.values(T)) if (t?.isTexture) t.onUpdate = () => { const im = t.source.data; if (im?.getContext) im.width = im.height = 1; t.source.data = null; t.onUpdate = null; };
}
export class Mesher {
  constructor() { this.p = new FA(); this.n = new FA(Int8Array); this.u = new FA(); this.c = new FA(); this.i = new FA(Uint32Array); this.v = 0; }
  quad(a, b, c, d, n, uv, col) { for (const q of [a, b, c, d]) { this.p.push(q[0], q[1], q[2]); this.nrm(n[0], n[1], n[2]); if (col) this.c.push(col[0], col[1], col[2]); } this.u.push(...uv); const v = this.v; this.i.push(v, v + 1, v + 2, v, v + 2, v + 3); this.v += 4; }
  box(cx, cy, cz, sx, sy, sz, rot, col, skipBottom = true) {
    const c = Math.cos(rot), s = Math.sin(rot), P = (x, y, z) => [cx + x * c - z * s, cy + y, cz + x * s + z * c], X = sx / 2, Y = sy / 2, Z = sz / 2, N = (x, z) => [x * c - z * s, 0, x * s + z * c];
    this.quad(P(-X, -Y, Z), P(X, -Y, Z), P(X, Y, Z), P(-X, Y, Z), N(0, 1), [0, 0, sx, 0, sx, sy, 0, sy], col); this.quad(P(X, -Y, -Z), P(-X, -Y, -Z), P(-X, Y, -Z), P(X, Y, -Z), N(0, -1), [0, 0, sx, 0, sx, sy, 0, sy], col);
    this.quad(P(X, -Y, Z), P(X, -Y, -Z), P(X, Y, -Z), P(X, Y, Z), N(1, 0), [0, 0, sz, 0, sz, sy, 0, sy], col); this.quad(P(-X, -Y, -Z), P(-X, -Y, Z), P(-X, Y, Z), P(-X, Y, -Z), N(-1, 0), [0, 0, sz, 0, sz, sy, 0, sy], col);
    this.quad(P(-X, Y, Z), P(X, Y, Z), P(X, Y, -Z), P(-X, Y, -Z), [0, 1, 0], [0, 0, sx, 0, sx, sz, 0, sz], col); if (!skipBottom) this.quad(P(-X, -Y, -Z), P(X, -Y, -Z), P(X, -Y, Z), P(-X, -Y, Z), [0, -1, 0], [0, 0, sx, 0, sx, sz, 0, sz], col);
  }
  nrm(x, y, z) { const l = 127 / Math.max(1, Math.abs(x), Math.abs(y), Math.abs(z)); this.n.push(Math.round(x * l), Math.round(y * l), Math.round(z * l), 0); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p.take(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.n.take(), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(this.u.take(), 2)); if (this.c.length) g.setAttribute('color', new THREE.BufferAttribute(this.c.take(), 3)); const ix = this.i.take(); g.setIndex(new THREE.BufferAttribute(this.v > 65535 ? ix : new Uint16Array(ix), 1)); g.computeBoundingSphere(); return g; }
}
