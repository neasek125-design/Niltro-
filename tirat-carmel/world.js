// העולם: קרקע מצילום הלוויין, כבישים ומדרכות אמיתיים, מבנים וריהוט רחוב
import * as THREE from 'three';
import { mulberry, tex, U, Mesher, FA, clamp } from './core.js';
import { bakeModules, LAYERS, FAMG, ACCENT, PLASTER } from './houses.js';

const CHUNK = (city) => city.ch * city.cell;
const tick = () => new Promise((r) => setTimeout(r, 0));

export async function loadTextures(low, step, renderer) {
  const L = ['asphalt_d', 'asphalt_n', 'grass_d', 'grass_n', 'sand_d', 'rock_d', 'rock_n', 'dirt_d', 'dirt_n', 'pave_d', 'pave_n', 'plaster_d', 'plaster_n', 'stone_d', 'stone_n', 'roof_d', 'roof_n', 'conc_d', 'bark_d', 'wall_d', 'wall_n'];
  const T = {}; await Promise.all(L.map(async (n) => { T[n] = await tex(n, n.endsWith('_d'), { half: low }); step?.(1 / (L.length + 3)); }));
  for (const [k, u, s] of [['sat', 'data/ground_dec2026.jpg', 1], ['mix', 'data/ground_mix.png', 0]]) { T[k] = await new THREE.TextureLoader().loadAsync(u); if (s) T[k].colorSpace = THREE.SRGBColorSpace; T[k].anisotropy = 4; step?.(1 / (L.length + 3)); }
  T.leaves = await tex('leaves', true, { rep: false, half: low }); step?.(1 / (L.length + 3));
  const S = low ? 256 : 512, A = new Uint8Array(S * S * 4 * LAYERS), N = new Uint8Array(S * S * 4 * LAYERS); bakeModules(renderer, A, N, S);
  const arr = (d, srgb) => { const t = new THREE.DataArrayTexture(d, S, S, LAYERS); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
  T.facA = arr(A, true); T.facN = arr(N, false); T.signs = signAtlas(); return T;
}

const SIGNS = [['מסעדה', '#7a1f1f', '#fff1d6'], ['קפה', '#3a2a20', '#f3e2c4'], ['מאפייה', '#c98a2b', '#fff8e8'], ['מספרה', '#1d2a44', '#ffffff'], ['יופי וטיפוח', '#a34a6f', '#fff'], ['מכולת', '#1f7a3f', '#fff'], ['פירות וירקות', '#2f8f2f', '#fff7a8'], ['בית מרקחת', '#ffffff', '#12805a'], ['בנק', '#17406f', '#fff'], ['פיצה', '#b5261e', '#fff'], ['פלאפל ושווארמה', '#f1c232', '#7a1a10'], ['אופנה', '#22252a', '#f4f4f4'], ['סלולר ותיקונים', '#1769aa', '#fff'], ['פרחים', '#f3f0e6', '#2d6b3b'], ['חדר כושר', '#26262a', '#d8f04a'], ['חיות מחמד', '#e07b24', '#fff'], ['תיווך', '#f7f7f4', '#1d3557'], ['רהיטים ובית', '#5b4636', '#fff'], ['מוסך', '#2b3f52', '#ffd34d'], ['גלידה', '#f7c9d4', '#8c2f52'], ['צעצועים', '#3a7bd5', '#ffe14d'], ['תכשיטים', '#101418', '#d9bd7a']];
function signAtlas() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const x = c.getContext('2d');
  SIGNS.forEach(([t, bg, fg], i) => { const X = (i % 4) * 256, Y = Math.floor(i / 4) * 64; x.fillStyle = bg; x.fillRect(X, Y, 256, 64); x.fillStyle = fg; x.font = `${t.length > 11 ? 27 : 36}px "Secular One", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'rtl'; x.fillText(t, X + 128, Y + 34); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ================================================================ terrain
export function buildTerrain(city, G, T, scene) {
  const { nx, nz, ch, cell, x0, z0 } = city, S = ch * cell, W = nx * cell, H = nz * cell, N = nx + 1;
  const mat = new THREE.MeshStandardMaterial({ map: T.sat, roughness: 1, metalness: 0 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tMix: { value: T.mix }, tG: { value: T.grass_d }, tD: { value: T.dirt_d }, tR: { value: T.rock_d }, tS: { value: T.sand_d }, nG: { value: T.grass_n }, nD: { value: T.dirt_n }, nR: { value: T.rock_n }, tY: { value: T.yard }, yB: { value: T.yardBox } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vWN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN; uniform sampler2D tMix,tG,tD,tR,tS,nG,nD,nR,tY; uniform vec4 yB; vec4 gW; float gNear;')
      .replace('#include <map_fragment>', /* glsl */`
        vec3 sat = texture2D( map, vMapUv ).rgb; vec3 mx = texture2D( tMix, vMapUv ).rgb; float dist = length( vViewPosition );
        gNear = 1.0 - smoothstep( 60.0, 420.0, dist );
        vec2 p = vW.xz;
        float br = texture2D( tD, p * 0.021 ).g + texture2D( tR, p * 0.0063 ).g; br = ( br - 0.75 ) * 1.6;
        float rock = clamp( mx.g * 1.25 + ( br - 0.25 ) * step( 0.02, mx.g ), 0.0, 1.0 ); rock = smoothstep( 0.35, 0.75, rock );
        float sand = mx.b, grass = clamp( mx.r * 1.5 + br * 0.6 - 0.1, 0.0, 1.0 );
        vec2 yu = ( p - yB.xy ) / yB.zw; float yd = yu.x > 0.0 && yu.x < 1.0 && yu.y > 0.0 && yu.y < 1.0 ? texture2D( tY, yu ).r : 0.0; float wear = texture2D( tD, p * 0.037 + 0.3 ).g + texture2D( tR, p * 0.011 ).g;
        float lawn = smoothstep( 0.18, 0.42, yd ) * smoothstep( 0.47, 0.36, wear * 0.62 ); grass = max( grass, lawn ); rock *= 1.0 - yd;
        gW = vec4( grass * ( 1.0 - rock ), ( 1.0 - grass ) * ( 1.0 - rock ), rock, 0.0 ) * ( 1.0 - sand ); gW.w = sand;
        vec3 g = mix( texture2D( tG, p * 0.42 ).rgb, texture2D( tG, p * 0.071 ).rgb, 0.4 ) * mix( vec3( 0.72, 0.90, 0.44 ), vec3( 0.42, 0.60, 0.27 ), lawn );
        vec3 d = mix( texture2D( tD, p * 0.26 ).rgb, texture2D( tD, p * 0.047 ).rgb, 0.45 ) * vec3( 0.92, 0.95, 0.98 );
        vec3 r = mix( texture2D( tR, p * 0.21 ).rgb, texture2D( tR, p * 0.043 ).rgb, 0.4 ) * 1.02;
        vec3 sa = mix( texture2D( tS, p * 0.3 ).rgb, texture2D( tS, p * 0.05 ).rgb, 0.4 ) * vec3( 1.75, 1.6, 1.42 );
        vec3 c = g * gW.x + d * gW.y + r * gW.z + sa * gW.w;
        float lum = dot( c, vec3( 0.3, 0.6, 0.1 ) ) / 0.16;                       // photo detail modulates the real satellite colour in the distance
        vec3 far = sat * mix( 1.0, clamp( lum, 0.5, 1.7 ), 0.55 ) * 1.02;
        diffuseColor.rgb = mix( far, mix( c, sat * clamp( lum, 0.3, 2.2 ), 0.30 ), gNear * 0.85 );
        diffuseColor.rgb = mix( diffuseColor.rgb, c * clamp( lum * 0.5 + 0.6, 0.6, 1.4 ), max( lawn * 0.85, yd * 0.5 ) );
        diffuseColor.rgb *= mix( 1.0, 0.45, smoothstep( 0.55, -0.1, vW.y ) );     // wet sand`)
      .replace('#include <normal_fragment_maps>', /* glsl */`
        { vec2 q = vW.xz; vec3 a = ( texture2D( nG, q * 0.42 ).xyz * 2.0 - 1.0 ) * gW.x + ( texture2D( nD, q * 0.26 ).xyz * 2.0 - 1.0 ) * ( gW.y + gW.w * 0.4 ) + ( texture2D( nR, q * 0.21 ).xyz * 2.0 - 1.0 ) * gW.z * 1.8;
          vec3 wn = normalize( vWN + vec3( a.x, 0.0, -a.y ) * 1.1 * gNear ); normal = normalize( ( viewMatrix * vec4( wn, 0.0 ) ).xyz ); }`);
  };
  // smooth normals for the whole grid
  const h = G.h, nrm = new Float32Array(N * (nz + 1) * 3);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const a = h[j * N + Math.max(0, i - 1)], b = h[j * N + Math.min(nx, i + 1)], c = h[Math.max(0, j - 1) * N + i], d = h[Math.min(nz, j + 1) * N + i]; const x = (a - b) / (2 * cell), z = (c - d) / (2 * cell), l = Math.hypot(x, 1, z), k = (j * N + i) * 3; nrm[k] = x / l; nrm[k + 1] = 1 / l; nrm[k + 2] = z / l; }
  G.nrm = nrm;
  const idx = []; for (let j = 0; j < ch; j++) for (let i = 0; i < ch; i++) { const a = j * (ch + 1) + i, d = a + 1, b = a + ch + 1, c = b + 1; idx.push(a, b, d, c, d, b); }
  const index = new THREE.Uint16BufferAttribute(idx, 1), group = new THREE.Group();
  for (let cz = 0; cz < nz / ch; cz++) for (let cx = 0; cx < nx / ch; cx++) {
    const p = new Float32Array((ch + 1) ** 2 * 3), n = new Float32Array(p.length), u = new Float32Array((ch + 1) ** 2 * 2); let k = 0;
    for (let j = 0; j <= ch; j++) for (let i = 0; i <= ch; i++, k++) { const gi = (cz * ch + j) * N + cx * ch + i; p[k * 3] = x0 + (cx * ch + i) * cell; p[k * 3 + 1] = h[gi]; p[k * 3 + 2] = z0 + (cz * ch + j) * cell; n.set(nrm.subarray(gi * 3, gi * 3 + 3), k * 3); u[k * 2] = (cx * ch + i) * cell / W; u[k * 2 + 1] = 1 - (cz * ch + j) * cell / H; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setIndex(index); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = x0 + cx * S > 500; group.add(m);
  }
  scene.add(group);
  // sea
  const hd = new Uint16Array(h.length); for (let i = 0; i < h.length; i++) hd[i] = THREE.DataUtils.toHalfFloat(h[i]);
  const hT = new THREE.DataTexture(hd, N, nz + 1, THREE.RedFormat, THREE.HalfFloatType); hT.magFilter = hT.minFilter = THREE.LinearFilter; hT.needsUpdate = true; city.hT = hT;
  const wn = waterNormals(); const sea = new THREE.Mesh(new THREE.PlaneGeometry(9000, 14000, 1, 1).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0x0b3b4a, roughness: 0.16, metalness: 0, normalMap: wn, normalScale: new THREE.Vector2(0.55, 0.55), transparent: true, opacity: 0.93, envMapIntensity: 1.1 }));
  sea.material.onBeforeCompile = (s) => {
    s.uniforms.uT = U.time; s.uniforms.hT = { value: hT }; s.uniforms.hR = { value: new THREE.Vector4(x0 - cell / 2, z0 - cell / 2, 1 / (N * cell), 1 / ((nz + 1) * cell)) }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = ( modelMatrix * vec4( position, 1.0 ) ).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float uT; uniform sampler2D hT; uniform vec4 hR;')
      .replace('#include <normal_fragment_maps>', `{ vec2 q = vW.xz; float fd = 1.0 / ( 1.0 + length( vViewPosition ) * 0.0016 ); vec3 a = texture2D( normalMap, q * 0.021 + vec2( uT * 0.011, uT * 0.004 ) ).xyz + texture2D( normalMap, q * 0.0067 - vec2( uT * -0.004, uT * 0.002 ) ).xyz + texture2D( normalMap, q * 0.09 + vec2( uT * 0.03, -uT * 0.011 ) ).xyz * 0.7 - 1.35; normal = normalize( ( viewMatrix * vec4( normalize( vec3( a.x * 0.55 * fd, 1.0, a.y * 0.55 * fd ) ), 0.0 ) ).xyz ); }`)
      .replace('#include <color_fragment>', /* glsl */`float dp = -texture2D( hT, clamp( ( vW.xz - hR.xy ) * hR.zw, 0.0, 1.0 ) ).r; if ( vW.x < hR.x + 30.0 ) dp = 9.0;
        float n1 = texture2D( normalMap, vW.xz * 0.03 + uT * 0.01 ).x, n2 = texture2D( normalMap, vW.xz * 0.11 - uT * 0.02 ).y; float ph = dp * 2.6 + uT * 0.55 + n1 * 3.0 + sin( vW.z * 0.012 ) * 1.5; float brk = pow( max( 0.0, sin( ph ) ), 6.0 ) * smoothstep( 3.2, 0.9, dp );
        float foam = clamp( smoothstep( 0.42, 0.75, brk * ( 0.45 + n2 ) ) + smoothstep( 0.32, 0.05, dp + ( n2 - 0.5 ) * 0.35 + sin( uT * 0.5 + vW.z * 0.02 ) * 0.12 ) * 0.8, 0.0, 1.0 );
        diffuseColor.rgb = mix( mix( vec3( 0.035, 0.24, 0.25 ), vec3( 0.008, 0.075, 0.13 ), smoothstep( 0.5, 6.5, dp ) ), vec3( 0.8, 0.84, 0.85 ), foam ); diffuseColor.a = mix( smoothstep( -0.1, 1.6, dp ) * 0.55 + 0.42, 1.0, foam );`);
  };
  sea.position.set(x0 - 3000 + 1500, 0, 0); scene.add(sea);
  return { mat, group, sea };
}
function waterNormals(S = 256) {
  const r = mulberry(5), w = Array.from({ length: 34 }, (_, i) => [Math.round((r() * 2 - 1) * (2 + i * 0.8)), Math.round((r() * 2 - 1) * (2 + i * 0.8)) || 1, r() * 6.28, 1 / (1 + i * 0.5)]), h = new Float32Array(S * S), c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), im = x.createImageData(S, S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { let v = 0; for (const [a, b, p, k] of w) { const s = Math.sin(6.28318 * (a * i + b * j) / S + p); v += k * (1 - Math.abs(s)) * 1.3; } h[j * S + i] = v; }
  const H = (i, j) => h[((j + S) % S) * S + ((i + S) % S)];
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const a = (H(i - 1, j) - H(i + 1, j)) * 1.2, b = (H(i, j - 1) - H(i, j + 1)) * 1.2, l = Math.hypot(a, b, 1), k = (j * S + i) * 4; im.data[k] = (a / l * .5 + .5) * 255; im.data[k + 1] = (b / l * .5 + .5) * 255; im.data[k + 2] = (1 / l * .5 + .5) * 255; im.data[k + 3] = 255; }
  x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

// ================================================================ roads, pavements, markings, curbs
function surfaceMat(o, code, near = 1) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, polygonOffset: true, ...o });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, o.userData?.u || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vWN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN; uniform sampler2D tA, tN, tB; float roughK = 1.0; vec3 dN = vec3(0.0);')
      .replace('#include <map_fragment>', `vec2 p = vW.xz; float dist = length( vViewPosition );\n${code}`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * roughK;')
      .replace('#include <normal_fragment_maps>', `normal = normalize( ( viewMatrix * vec4( normalize( vWN + vec3( dN.x, 0.0, -dN.y ) * ( 1.0 - smoothstep( 30.0, 120.0, dist ) ) ), 0.0 ) ).xyz );`);
  };
  return m;
}
export function buildSurfaces(city, G, T, scene) {
  const { ch, cell, x0, z0, nx } = city, S = ch * cell, cols = nx / ch, N = nx + 1;
  const u = (a, n, b) => ({ u: { tA: { value: T[a] }, tN: { value: T[n] }, tB: { value: T[b] } } });
  const mats = {
    asphalt: surfaceMat({ polygonOffsetFactor: -2, polygonOffsetUnits: -2, userData: u('asphalt_d', 'asphalt_n', 'conc_d') }, /* glsl */`
      vec3 a = mix( texture2D( tA, p * 0.24 ).rgb, texture2D( tA, p * 0.057 + 0.37 ).rgb, 0.4 ); float blot = texture2D( tB, p * 0.031 ).g, fine = texture2D( tB, p * 0.19 + 0.2 ).g;
      a *= mix( 0.62, 1.15, smoothstep( 0.2, 0.65, blot ) ); a = mix( a, vec3( dot( a, vec3( 0.333 ) ) ), 0.75 ) * 1.5; a = mix( a, vec3( 0.135, 0.124, 0.110 ), 0.6 );
      vec2 cell_ = floor( p / 11.0 ); float hh = fract( sin( dot( cell_, vec2( 12.98, 78.23 ) ) ) * 43758.5 ); vec2 cf = abs( fract( p / 11.0 ) - vec2( 0.3 + hh * 0.4, 0.5 ) );
      if ( hh > 0.86 && cf.x < 0.1 && cf.y < 0.2 ) a *= 0.68;                       // repair patches
      diffuseColor.rgb = a; roughK = mix( 0.82, 1.0, fine ); dN = ( texture2D( tN, p * 0.24 ).xyz * 2.0 - 1.0 ) * 0.9;`),
    sidewalk: surfaceMat({ polygonOffsetFactor: -1, polygonOffsetUnits: -1, userData: u('pave_d', 'pave_n', 'conc_d') }, /* glsl */`
      vec3 a = texture2D( tA, p * 0.9 ).rgb; float l = dot( a, vec3( 0.333 ) ) / 0.10; float zone = texture2D( tB, floor( p / 90.0 ) * 0.137 ).g; float dirt = texture2D( tB, p * 0.043 ).g;
      vec3 tone = zone > 0.24 ? vec3( 0.34, 0.31, 0.27 ) : vec3( 0.36, 0.215, 0.165 );   // grey or red interlocking pavers, like in the city
      diffuseColor.rgb = tone * mix( 1.0, l, 1.0 - smoothstep( 25.0, 90.0, dist ) * 0.8 ) * mix( 0.78, 1.12, smoothstep( 0.15, 0.6, dirt ) ); dN = ( texture2D( tN, p * 0.9 ).xyz * 2.0 - 1.0 ) * 0.8;`),
    mark: surfaceMat({ polygonOffsetFactor: -4, polygonOffsetUnits: -4, roughness: 0.7, userData: u('asphalt_d', 'asphalt_n', 'conc_d') }, /* glsl */`
      float w = texture2D( tB, p * 0.35 ).g * 0.6 + texture2D( tA, p * 0.9 ).g * 1.1; float worn = smoothstep( 0.14, 0.30, w ); if ( worn < 0.3 && dist < 60.0 ) discard; diffuseColor.rgb = vec3( 0.66, 0.655, 0.62 ) * ( 0.6 + 0.4 * worn );`),
    dirt: surfaceMat({ polygonOffsetFactor: -1, polygonOffsetUnits: -1, userData: u('dirt_d', 'dirt_n', 'conc_d') }, `diffuseColor.rgb = mix( texture2D( tA, p * 0.3 ).rgb, texture2D( tA, p * 0.06 ).rgb, 0.4 ) * vec3( 1.25, 1.3, 1.35 ); dN = ( texture2D( tN, p * 0.3 ).xyz * 2.0 - 1.0 );`),
    pitch: surfaceMat({ polygonOffsetFactor: -1, polygonOffsetUnits: -1, userData: u('grass_d', 'grass_n', 'conc_d') }, `float l = texture2D( tA, p * 0.6 ).g; float st = step( 0.5, fract( p.x / 10.0 ) ); diffuseColor.rgb = vec3( 0.05, 0.16, 0.035 ) * ( 0.7 + l * 1.6 ) * ( 0.88 + 0.2 * st ); dN = ( texture2D( tN, p * 0.6 ).xyz * 2.0 - 1.0 ) * 0.5;`),
  };
  const lift = { asphalt: 0.03, sidewalk: 0.17, mark: 0.042, dirt: 0.025, pitch: 0.03 }, group = new THREE.Group();
  for (const [name, list] of Object.entries(city.layers)) for (const k of list) {
    const v = city.get(`${name}${k}v`), I = city.get(`${name}${k}i`), n = v.length / 2, ox = x0 + (k % cols) * S, oz = z0 + Math.floor(k / cols) * S, p = new Float32Array(n * 3), nn = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const x = ox + v[i * 2] / 100, z = oz + v[i * 2 + 1] / 100; p[i * 3] = x; p[i * 3 + 1] = G.y(x, z) + lift[name]; p[i * 3 + 2] = z; const gi = (Math.round((z - z0) / cell) * N + Math.round((x - x0) / cell)) * 3; nn[i * 3] = G.nrm[gi]; nn[i * 3 + 1] = G.nrm[gi + 1]; nn[i * 3 + 2] = G.nrm[gi + 2]; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setIndex(new THREE.BufferAttribute(I.slice(), 1)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mats[name]); m.receiveShadow = true; m.userData.range = name === 'mark' ? 900 : name === 'dirt' ? 2500 : 0; group.add(m);
  }
  // curbs, painted in the Israeli red-white / blue-white / black-white pattern near the junctions
  const P = city.get('curbP'), C = city.get('curbN'), by = new Map(); let o = 0;
  for (let q = 0; q < C.length; q++) {
    const n = C[q], x_ = P[o * 2] / 10, z_ = P[o * 2 + 1] / 10, key = Math.floor((x_ - x0) / S) + Math.floor((z_ - z0) / S) * cols; if (!by.has(key)) by.set(key, new Mesher()); const M = by.get(key); let along = 0; const style = (q * 7919) % 10;
    for (let i = 0; i < n - 1; i++) {
      let ax = P[(o + i) * 2] / 10, az = P[(o + i) * 2 + 1] / 10, bx = P[(o + i + 1) * 2] / 10, bz = P[(o + i + 1) * 2 + 1] / 10; const L = Math.hypot(bx - ax, bz - az); if (L < 0.05) continue; const nxv = -(bz - az) / L, nzv = (bx - ax) / L; // towards the pavement or road
      const ya = G.y(ax, az), yb = G.y(bx, bz), w = 0.15, kind = style < 3 ? 1 : style < 5 ? 2 : style < 6 ? 3 : 0;
      const col = [kind, 0, 0]; const A = [ax, ya + 0.0, az], B = [bx, yb, bz], At = [ax, ya + 0.18, az], Bt = [bx, yb + 0.18, bz];
      M.quad(A, B, Bt, At, [nxv, 0, nzv], [along, 0, along + L, 0, along + L, 1, along, 1], col); M.quad(At, Bt, [bx - nxv * w, yb + 0.18, bz - nzv * w], [ax - nxv * w, ya + 0.18, az - nzv * w], [0, 1, 0], [along, 1, along + L, 1, along + L, 2, along, 2], col); along += L;
    }
    o += n;
  }
  const cm = new THREE.MeshStandardMaterial({ roughness: 0.85, vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 });
  cm.onBeforeCompile = (s) => { s.uniforms.tB = { value: T.conc_d }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vC; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC = uv; vW = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vC; varying vec3 vW; uniform sampler2D tB;').replace('#include <color_fragment>', /* glsl */`
      float k = floor( vColor.r + 0.5 ); float on = step( 0.5, fract( vC.x / 2.0 ) ); float wr = texture2D( tB, vW.xz * 0.5 + vW.y ).g; vec3 stone = vec3( 0.43, 0.42, 0.39 );
      vec3 paint = k < 0.5 ? stone : on > 0.5 ? vec3( 0.68, 0.67, 0.64 ) : k < 1.5 ? vec3( 0.42, 0.045, 0.035 ) : k < 2.5 ? vec3( 0.045, 0.13, 0.36 ) : vec3( 0.045 );
      float joint = smoothstep( 0.0, 0.02, abs( fract( vC.x ) - 0.5 ) * 0.5 ) ; diffuseColor.rgb = mix( stone, paint, smoothstep( 0.12, 0.3, wr ) ) * mix( 0.6, 1.0, smoothstep( 0.485, 0.47, abs( fract( vC.x ) - 0.5 ) ) ) * ( 0.7 + wr * 0.8 );`); };
  for (const M of by.values()) { const m = new THREE.Mesh(M.geo(), cm); m.receiveShadow = true; m.userData.range = 600; group.add(m); }
  // coastal railway
  const rg = new Mesher(), bal = new Mesher(); for (const r of city.rails) for (let i = 0; i < r.length - 3; i += 2) {
    const L0 = Math.hypot(r[i + 2] - r[i], r[i + 3] - r[i + 1]), st = Math.ceil(L0 / 12); for (let k = 0; k < st; k++) { const f = (t) => { const x = r[i] + (r[i + 2] - r[i]) * t, z = r[i + 1] + (r[i + 3] - r[i + 1]) * t; return [x, G.y(x, z), z]; }, a = f(k / st), b = f((k + 1) / st), L = L0 / st, dx = (b[0] - a[0]) / L, dz = (b[2] - a[2]) / L, off = (q, s, y) => [q[0] - dz * s, q[1] + y, q[2] + dx * s];
      bal.quad(off(a, 1.9, .1), off(b, 1.9, .1), off(b, -1.9, .1), off(a, -1.9, .1), [0, 1, 0], [0, 0, L, 0, L, 3, 0, 3], [.42, .38, .34]); for (const s of [-.72, .72]) { rg.quad(off(a, s + .04, .28), off(b, s + .04, .28), off(b, s - .04, .28), off(a, s - .04, .28), [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], [.5, .47, .44]); rg.quad(off(a, s + .04, .1), off(b, s + .04, .1), off(b, s + .04, .28), off(a, s + .04, .28), [-dz, 0, dx], [0, 0, 1, 0, 1, 1, 0, 1], [.25, .16, .1]); } }
  }
  if (bal.v) { group.add(new THREE.Mesh(bal.geo(), new THREE.MeshStandardMaterial({ vertexColors: true, map: T.dirt_d, roughness: 1, side: THREE.DoubleSide })), new THREE.Mesh(rg.geo(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .6, roughness: .5, side: THREE.DoubleSide }))); }
  scene.add(group); return group;
}

// ================================================================ buildings
const STY = ['house', 'shikun', 'tower', 'apart', 'industrial', 'office', 'public', 'mall', 'shed'];
const PAL = {
  house: [[.74, .66, .52], [.82, .77, .67], [.70, .58, .43], [.79, .71, .58], [.86, .83, .77], [.72, .57, .48], [.80, .70, .50]], shikun: [[.74, .68, .57], [.66, .60, .49], [.79, .74, .65], [.68, .58, .45], [.60, .56, .50], [.73, .62, .53], [.80, .77, .71]],
  tower: [[.88, .87, .84], [.84, .81, .75], [.90, .89, .87], [.80, .77, .71]], apart: [[.85, .82, .75], [.80, .74, .65], [.88, .87, .83], [.78, .72, .64]], industrial: [[.70, .71, .71], [.78, .77, .73], [.62, .67, .72], [.80, .78, .74]], office: [[.55, .58, .60]], public: [[.84, .80, .71], [.78, .67, .61], [.86, .85, .81]], mall: [[.82, .78, .70]], shed: [[.62, .60, .56], [.72, .69, .62], [.55, .52, .48]],
};
const FLOOR = 3.05, BAY = 3.2;

export async function buildBuildings(city, G, T, scene, step) {
  const pts = city.get('bpts'), { x0, z0, ch, cell, nx } = city, S = ch * cell, cols = nx / ch, chunks = new Map(), list = []; let o = 0;
  const nearTex = new THREE.DataTexture(new Uint8Array(128 * 64), 128, 64, THREE.RedFormat), wallMat = facadeMat(T, nearTex), wallDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), flatMat = new THREE.MeshStandardMaterial({ map: T.conc_d, vertexColors: true, roughness: .95 }), tileMat = new THREE.MeshStandardMaterial({ map: T.roof_d, normalMap: T.roof_n, vertexColors: true, roughness: .85, normalScale: new THREE.Vector2(1.6, 1.6) }), smallMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 });
  const slabGeo = balconyGeo(0), glassGeo = balconyGeo(1), railGeo = balconyGeo(2), tankGeo = roofTank(), balcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), solarGeo = solarHeater(), solarMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .15 });
  const get = (x, z) => { const k = Math.floor((x - x0) / S) + Math.floor((z - z0) / S) * cols; if (!chunks.has(k)) chunks.set(k, { w: newWall(), f: new Mesher(), t: new Mesher(), s: new Mesher(), b0: [], b1: [], b2: [], tank: [], sol: [], cx: x0 + ((k % cols) + .5) * S, cz: z0 + (Math.floor(k / cols) + .5) * S }); return chunks.get(k); };
  nearTex.needsUpdate = true; wallDepth.onBeforeCompile = (s) => hideNear(s, nearTex); const grid = new Map(), GS = 24;
  for (let bi = 0; bi < city.buildings.length; bi++) {
    if (bi % 500 === 0) { step?.(500 / city.buildings.length); await tick(); }
    const [si, floors, ring, shop] = city.buildings[bi], rings = Array.isArray(ring) ? ring : [ring], style = STY[si], R = rings.map((n) => { const r = []; for (let i = 0; i < n; i++, o++) r.push([pts[o * 2] / 10, pts[o * 2 + 1] / 10]); return r; }), P = R[0], r = mulberry(bi * 7919 + 13);
    let lo = 1e9, hi = -1e9, mx = 0, mz = 0, x1 = 1e9, x2 = -1e9, z1 = 1e9, z2 = -1e9; for (const [x, z] of P) { const y = G.y(x, z); lo = Math.min(lo, y); hi = Math.max(hi, y); mx += x / P.length; mz += z / P.length; x1 = Math.min(x1, x); x2 = Math.max(x2, x); z1 = Math.min(z1, z); z2 = Math.max(z2, z); }
    if (city.crop && Math.hypot(mx, mz) > city.crop && (style === 'house' || style === 'shed' || style === 'industrial')) continue;
    const C = get(mx, mz), col = PAL[style][Math.floor(r() * PAL[style].length)].map((v) => clamp(v * (.94 + r() * .1), 0, 1)), y0 = Math.min(hi, lo + 3) + .12, big = style === 'industrial' || style === 'mall', FH = big ? 4.2 : style === 'shed' ? 2.7 : FLOOR, top = y0 + floors * FH, area = Math.abs(THREE.ShapeUtils.area(P.map((p) => new THREE.Vector2(...p))));
    const b = { P, R, x: mx, z: mz, y0, top, style, floors, x1, x2, z1, z2, i: bi, FH, col, cols: [], seed: (bi % 97) / 100 }; list.push(b);
    for (let gx = Math.floor((x1 - 1) / GS); gx <= Math.floor((x2 + 1) / GS); gx++) for (let gz = Math.floor((z1 - 1) / GS); gz <= Math.floor((z2 + 1) / GS); gz++) { const k = gx + ',' + gz; (grid.get(k) || grid.set(k, []).get(k)).push(b); }
    const obb = rectOf(P), fill = area / (obb.w * obb.d), hip = (style === 'house' || (style === 'apart' && floors <= 4 && r() < .3)) && fill > .62 && obb.w < 24 && r() < (mx > 250 || mx < -760 ? .72 : .5), stone = style === 'tower' ? (r() < .55 ? 1 : 0) : style === 'apart' ? (r() < .5 ? 1 : 0) : style === 'office' || style === 'mall' ? 1 : style === 'house' ? (r() < .18 ? 1 : 0) : 0;
    b.stone = stone; let front = null;
    const parapet = hip ? 0 : style === 'shed' ? .15 : big ? .9 : .95, near = mx > -1100 && mx < 1150 && mz > -1600 && mz < 1400;
    // longest walls get the living-room side
    const edges = []; for (const ringP of R) for (let i = 0; i < ringP.length; i++) { const a = ringP[i], q = ringP[(i + 1) % ringP.length]; edges.push([a, q, Math.hypot(q[0] - a[0], q[1] - a[1])]); }
    const longest = Math.max(...edges.map((e) => e[2])); let shops = Array.isArray(shop) ? shop.slice() : 0, entry = false; const pil = style === 'shikun' && floors > 2 && r() < .45;
    for (const [a, q, L] of edges) {
      if (L < .12) continue; const dx = (q[0] - a[0]) / L, dz = (q[1] - a[1]) / L, n = [dz, 0, -dx]; // ring is counter-clockwise in x,z -> outward normal
      const cn = L < 2 ? 1 : Math.max(1, Math.round(L / BAY)), cw = L / cn, liv = L > longest * .62 && L > 6; const W = C.w;
      wq(W, a, dx, dz, 0, L, lo - .6, y0, n, 16, 0, 1, 0, 1, [.70, .66, .58], 3, 0); // stone plinth on the slope
      if (liv && !front) front = n; const face = front && n[0] * front[0] + n[2] * front[2] > .5, pick = (arr, k) => arr[k % arr.length], off = bi % 6;
      for (let k = 0; k < cn; k++) {
        const s0 = k * cw, h = r(); let up = 16, gr = 16, bal = 0; const blank = L < 2 || cw < 1.7, side = !liv, cs = Math.floor(r() * 256), ent = () => { if (entry || !face || k < Math.floor(cn / 2) - 1) return false; entry = true; return true; };
        if (!blank) {
          if (style === 'house') { up = side ? pick([103, 21, 16, 103], k + off) : pick([103, 27, 103, 23, 31], k + off); bal = up === 27; gr = ent() ? 30 : !side && h < .3 ? 32 : h < .5 ? 20 : h < .75 ? 103 : h < .85 ? 21 : 16; }
          else if (style === 'shikun') { // two flats around each stairwell, exactly as in the old blocks by the flower roundabout
            up = side ? pick([16, 100, 21, 100], k + off) : face ? pick([100, 101, 28, 101, 100, 102], k + off) : pick([100, 25, 21, 102, 100, 25], k + off);
            gr = pil ? (up === 28 && face ? 30 : 29) : up === 28 && face ? 30 : up === 101 ? (h < .5 ? 24 : 32) : up === 100 || up === 102 ? (h < .6 ? 20 : up) : up; if (!pil && !entry && face && k === cn - 1) gr = 30; if (gr === 30) entry = true; }
          else if (style === 'apart') { up = side ? pick([105, 21, 105, 16], k + off) : face ? pick([104, 105, 28, 105, 104], k + off) : pick([105, 25, 21, 105], k + off); bal = up === 104; gr = ent() ? 30 : up === 104 ? 32 : up; }
          else if (style === 'tower') { up = side ? pick([105, 25, 104, 21], k + off) : pick([104, 104, 105, 31], k + off); bal = up === 104; gr = ent() ? 30 : h < .5 ? 16 : 29; }
          else if (style === 'industrial') { up = 37; gr = h < .3 ? 39 : h < .8 ? 37 : 16; } else if (style === 'office') { up = 38; gr = ent() ? 30 : 38; } else if (style === 'mall') { up = h < .5 ? 38 : 16; gr = 34; }
          else if (style === 'public') { up = h < .75 ? 38 : 33; gr = ent() ? 30 : h < .45 ? 38 : h < .8 ? 33 : 16; } else gr = h < .3 ? 33 : h < .45 ? 39 : 16;
        }
        let sg = 0; if (!blank && (shops || style === 'mall') && L > 5) { const t = style === 'mall' ? Math.floor(r() * 22) : shops[k % shops.length]; if (style === 'mall' || k < shops.length * 2.2) { gr = pick([34, 35, 34, 36, 35], cs); sg = 1 + t; bal = 0; } }
        wq(W, a, dx, dz, s0, s0 + cw, y0, y0 + FH, n, gr, 0, 1, 0, 1, col, stone, sg + b.seed, cs, bi);
        if (floors > 1) wq(W, a, dx, dz, s0, s0 + cw, y0 + FH, top, n, up, 0, 1, 1, floors, col, stone, b.seed, cs, bi);
        b.cols.push([gr, up, a[0] + dx * (s0 + cw / 2), a[1] + dz * (s0 + cw / 2), n[0], n[2], cw, cs, floors, sg, bal]);
        if (near && bal && floors > 1) { const l2 = (style === 'tower' && bi % 3 === 0) || (style !== 'tower' && bi % 5 === 0) ? C.b1 : style === 'tower' || bi % 3 ? C.b0 : C.b2; for (let f = 1; f < floors; f++) l2.push([a[0] + dx * (s0 + cw / 2), y0 + f * FH, a[1] + dz * (s0 + cw / 2), Math.atan2(-n[0], -n[2]), cw * .97, col]); }
      }
      if (parapet) { wq(W, a, dx, dz, 0, L, top, top + parapet, n, 16, 0, 1, 1, 1.9, col, stone, b.seed); C.f.quad([q[0], top + parapet, q[1]], [a[0], top + parapet, a[1]], [a[0] - n[0] * .18, top + parapet, a[1] - n[2] * .18], [q[0] - n[0] * .18, top + parapet, q[1] - n[2] * .18], [0, 1, 0], [0, 0, L / 3, 0, L / 3, .1, 0, .1], [.95, .93, .88]);
        C.f.quad([q[0] - n[0] * .18, top, q[1] - n[2] * .18], [q[0] - n[0] * .18, top + parapet, q[1] - n[2] * .18], [a[0] - n[0] * .18, top + parapet, a[1] - n[2] * .18], [a[0] - n[0] * .18, top, a[1] - n[2] * .18], [-n[0], 0, -n[2]], [0, 0, 0, .3, L / 3, .3, L / 3, 0], [.8, .78, .74]); }
    }
    // roof
    const yR = top + .02, flat = () => { const cts = R.map((q) => q.map((p) => new THREE.Vector2(p[0], p[1]))), tri = THREE.ShapeUtils.triangulateShape(cts[0], cts.slice(1)), all = cts.flat(), base = C.f.v, shade = big ? [.78, .79, .80] : r() < .5 ? [1.5, 1.48, 1.42] : [.95, .92, .86]; for (const v of all) { C.f.p.push(v.x, yR, v.y); C.f.nrm(0, 1, 0); C.f.u.push(v.x / 4, v.y / 4); C.f.c.push(...shade); } C.f.v += all.length; for (const t of tri) { const [i, j, k] = t, cr = (all[j].x - all[i].x) * (all[k].y - all[i].y) - (all[j].y - all[i].y) * (all[k].x - all[i].x); C.f.i.push(base + i, base + (cr > 0 ? k : j), base + (cr > 0 ? j : k)); } };
    if (hip) hipRoof(C.t, obb, top - .05, .5, r() < .15 ? [.62, .60, .58] : [.92 + r() * .2, .80 + r() * .1, .80], C.f); else flat();
    if (near || mx < 2400) {
      const inR = (t = 1) => { for (let k = 0; k < 12; k++) { const u = (r() - .5) * (obb.w - 2.4) * t, v = (r() - .5) * (obb.d - 2.4) * t, x = obb.x + obb.c * u - obb.s * v, z = obb.z + obb.s * u + obb.c * v; if (inside(P, x, z)) return [x, z]; } return null; };
      if (!hip && area > 60 && style !== 'shed') {
        if (style !== 'house' && area > 130) { const p = inR(.3); if (p) { C.s.box(p[0], top + 1.25, p[1], 3, 2.5, 4.4, obb.a, col.map((v) => v * .96)); C.s.box(p[0], top + 2.55, p[1], 3.3, .12, 4.7, obb.a, [.8, .78, .74]); if (r() < .6) { C.s.box(p[0] + .9, top + 4.2, p[1], .05, 3.4, .05, obb.a, [.45, .45, .45]); C.s.box(p[0] + .9, top + 5.5, p[1], 1, .03, .03, obb.a, [.45, .45, .45]); } } }
        if (big) for (let k = 0; k < Math.min(7, area / 260); k++) { const p = inR(); if (p) C.s.box(p[0], top + .75, p[1], 1.6 + r() * 1.4, 1.5, 1.5 + r(), obb.a, [.68, .69, .69]); }
        else { const n = Math.min(style === 'tower' ? 8 : 14, Math.max(1, Math.round(area / 48 * Math.min(1, floors / 3)))); for (let k = 0; k < n; k++) { const p = inR(); if (p) (style !== 'house' && r() < .55 ? C.tank : C.sol).push([p[0], top, p[1], r()]); } }
      } else if (hip) { const s = obb.w > obb.d ? 1 : 0; C.sol.push([obb.x + (s ? 0 : obb.c * obb.w * .3), top + .75, obb.z + (s ? obb.c * obb.d * .28 : 0), r()]); }
    }
  }
  const group = new THREE.Group(), lod = [], dummy = new THREE.Object3D(), cc = new THREE.Color();
  for (const C of chunks.values()) {
    const add = (g, m, range, cast = true) => { const q = new THREE.Mesh(g, m); q.castShadow = cast; q.receiveShadow = true; q.userData.range = range; group.add(q); return q; };
    add(wallGeo(C.w), wallMat, 0).customDepthMaterial = wallDepth; if (C.f.v) add(C.f.geo(), flatMat, 0); if (C.t.v) add(C.t.geo(), tileMat, 0); if (C.s.v) add(C.s.geo(), smallMat, 1600);
    const inst = (arr, g, m, range, fn) => { if (!arr.length) return; const I = new THREE.InstancedMesh(g, m, arr.length); arr.forEach((a, i) => { fn(a, i, I); dummy.updateMatrix(); I.setMatrixAt(i, dummy.matrix); }); I.castShadow = I.receiveShadow = true; I.userData.range = range; I.computeBoundingSphere(); group.add(I); };
    const bf = (a, i, I) => { dummy.position.set(a[0], a[1], a[2]); dummy.rotation.set(0, a[3], 0); dummy.scale.set(a[4], 1, 1); I.setColorAt(i, cc.setRGB(...a[5])); }; inst(C.b0, slabGeo, balcMat, 1100, bf); inst(C.b1, glassGeo, balcMat, 1100, bf); inst(C.b2, railGeo, balcMat, 1100, bf);
    inst(C.tank, tankGeo, solarMat, 620, (a) => { dummy.position.set(a[0], a[1], a[2]); dummy.rotation.set(0, a[3] * 6, 0); dummy.scale.setScalar(.9 + a[3] * .25); });
    inst(C.sol, solarGeo, solarMat, 520, (a) => { dummy.position.set(a[0], a[1], a[2]); dummy.rotation.set(0, (a[3] - .5) * .2, 0); dummy.scale.setScalar(.92 + a[3] * .2); });
  }
  scene.add(group); return { group, list, grid, GS, nearTex };
}
export const inside = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
function rectOf(P) { let best = null; for (let i = 0; i < P.length; i++) { const q = P[(i + 1) % P.length], a = Math.atan2(q[1] - P[i][1], q[0] - P[i][0]), c = Math.cos(a), s = Math.sin(a); let u1 = 1e9, u2 = -1e9, v1 = 1e9, v2 = -1e9; for (const [x, z] of P) { const u = x * c + z * s, v = -x * s + z * c; u1 = Math.min(u1, u); u2 = Math.max(u2, u); v1 = Math.min(v1, v); v2 = Math.max(v2, v); } const w = u2 - u1, d = v2 - v1; if (!best || w * d < best.w * best.d) { const u = (u1 + u2) / 2, v = (v1 + v2) / 2; best = { w, d, a, c, s, x: u * c - v * s, z: u * s + v * c }; } } return best; }
function hipRoof(M, o, y, e, col, F) {
  const lw = o.w >= o.d, L = (lw ? o.w : o.d) / 2 + e, D = (lw ? o.d : o.w) / 2 + e, a = lw ? o.a : o.a + Math.PI / 2, c = Math.cos(a), s = Math.sin(a), h = D * .52, rl = Math.max(.01, L - D), P = (u, v, k) => [o.x + u * c - v * s, y + k, o.z + u * s + v * c], sl = Math.hypot(D, h);
  const nf = (u, v) => { const x = u * h / sl, z = v * h / sl; return [x * c - z * s, D / sl, x * s + z * c]; }, t = 2.5;
  M.quad(P(-L, D, 0), P(L, D, 0), P(rl, 0, h), P(-rl, 0, h), nf(0, 1), [-L / t, 0, L / t, 0, rl / t, sl / t, -rl / t, sl / t], col); M.quad(P(L, -D, 0), P(-L, -D, 0), P(-rl, 0, h), P(rl, 0, h), nf(0, -1), [-L / t, 0, L / t, 0, rl / t, sl / t, -rl / t, sl / t], col);
  M.quad(P(L, D, 0), P(L, -D, 0), P(rl, -.005, h), P(rl, .005, h), nf(1, 0), [-D / t, 0, D / t, 0, .01, sl / t, 0, sl / t], col); M.quad(P(-L, -D, 0), P(-L, D, 0), P(-rl, .005, h), P(-rl, -.005, h), nf(-1, 0), [-D / t, 0, D / t, 0, .01, sl / t, 0, sl / t], col);
  F.quad(P(-L, -D, 0), P(L, -D, 0), P(L, D, 0), P(-L, D, 0), [0, -1, 0], [0, 0, 1, 0, 1, 1, 0, 1], [1.3, 1.25, 1.15]);
}
// --- walls: compact attributes, one quad per bay column
const newWall = () => ({ p: new FA(), n: new FA(Int8Array), u: new FA(), c: new FA(Uint8Array), m: new FA(), b: new FA(), i: new FA(Uint32Array), v: 0 });
function hideNear(s, t) { s.uniforms.tNear = { value: t }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aB; uniform sampler2D tNear;').replace('#include <project_vertex>', '#include <project_vertex>\nif ( aB >= 0.0 && texelFetch( tNear, ivec2( int( aB ) % 128, int( aB ) / 128 ), 0 ).r > 0.5 ) gl_Position = vec4( 0.0, 0.0, 3.0, 1.0 );'); }
function wq(W, a, dx, dz, s0, s1, y0, y1, n, mod, u0, u1, v0, v1, col, mat, seed, cs = 0, bi = -1) {
  if (y1 - y0 < .02) return; const ax = a[0] + dx * s0, az = a[1] + dz * s0, bx = a[0] + dx * s1, bz = a[1] + dz * s1; W.p.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y1, az); v0 += .0012; v1 -= .0012; W.u.push(u1, v0, u0, v0, u0, v1, u1, v1);
  for (let i = 0; i < 4; i++) { W.n.push(n[0] * 127, 0, n[2] * 127, 0); W.c.push(col[0] * 255, col[1] * 255, col[2] * 255, 255); W.m.push(mod, mat, seed, cs); W.b.push(bi); } const v = W.v; W.i.push(v, v + 2, v + 1, v, v + 3, v + 2); W.v += 4;
}
function wallGeo(W) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(W.p.take(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(W.n.take(), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(W.u.take(), 2)); g.setAttribute('aCol', new THREE.BufferAttribute(W.c.take(), 4, true)); g.setAttribute('aMod', new THREE.BufferAttribute(W.m.take(), 4)); g.setAttribute('aB', new THREE.BufferAttribute(W.b.take(), 1)); g.setIndex(new THREE.BufferAttribute(W.i.take(), 1)); g.computeBoundingSphere(); return g; }

function facadeMat(T, nearTex) {
  const m = new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { fA: { value: T.facA }, fN: { value: T.facN }, tP: { value: T.plaster_d }, tS: { value: T.stone_d }, tW: { value: T.wall_d }, tC: { value: T.conc_d }, tSg: { value: T.signs }, nP: { value: T.plaster_n }, uNight: U.night });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aCol; attribute vec4 aMod; varying vec3 vCol; centroid varying vec2 vF; varying vec3 vW; varying vec3 vWN; flat varying vec4 vMod;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCol = aCol.rgb; vF = uv; vW = position; vWN = normal; vMod = aMod;');
    hideNear(s, nearTex);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
      precision highp sampler2DArray; uniform sampler2DArray fA, fN; uniform sampler2D tP, tS, tW, tC, tSg, nP; uniform float uNight; varying vec3 vCol; centroid varying vec2 vF; varying vec3 vW; varying vec3 vWN; flat varying vec4 vMod;
      float h21( vec2 p ){ p = fract( p * vec2( 123.34, 345.45 ) ); p += dot( p, p + 34.345 ); return fract( p.x * p.y ); }
      float kGlass, kLit; vec3 fNrm; vec3 litC;
      ${FAMG}
${ACCENT}
${PLASTER}`)
      .replace('#include <map_fragment>', /* glsl */`
        vec2 cl = floor( vF ), f = vec2( vF.x, fract( vF.y ) ); vec3 tg_ = normalize( vec3( vWN.z, 0.0, -vWN.x ) + vec3( 1e-5 ) ); vec2 wp = vec2( dot( vW, tg_ ), vW.y ); float dist = length( vViewPosition );
        vec2 cid = vec2( vMod.w * 0.917, cl.y + fract( vMod.z ) * 97.0 ); float h = h21( cid ), h2 = h21( cid + 17.3 ); int mi = modOf( int( vMod.x + 0.5 ), int( vMod.w + 0.5 ), int( cl.y ) ); float mod_ = float( mi ) - 16.0;
        vec2 gx = dFdx( vF ), gy = dFdy( vF ); vec4 fa = textureGrad( fA, vec3( f, mod_ ), gx, gy ); vec4 fn = textureGrad( fN, vec3( f, mod_ ), gx, gy );
        float isW = 1.0 - smoothstep( 0.08, 0.25, fn.b ), isG = smoothstep( 0.55, 0.6, fn.b ) * ( 1.0 - smoothstep( 0.72, 0.85, fn.b ) ), isS = smoothstep( 0.85, 0.95, fn.b ), isA = smoothstep( 0.39, 0.43, fn.b ) * ( 1.0 - smoothstep( 0.47, 0.52, fn.b ) );
        float sd = fract( vMod.z ); vec3 wall = wallTone( vCol, vMod.y, wp, sd, cl.y < 0.5 ? f.y * 3.05 : 9.0 );
        diffuseColor.rgb = mix( mix( fa.rgb, fa.rgb * wall, isW ), fa.rgb * accentOf( sd ), isA );
        if ( mi == 29 && isW < 0.5 ) { // open pilotis floor: trace into the space behind the columns
          vec3 rd = normalize( vW - cameraPosition ); float dn = max( 0.05, -dot( rd, vWN ) ), tb = 5.5 / dn, ty = rd.y < 0.0 ? f.y * 3.0 / max( 1e-4, -rd.y ) : ( 1.0 - f.y ) * 3.0 / max( 1e-4, rd.y ), th_ = min( tb, ty ); vec3 hp = vW + rd * th_; float dep = th_ * dn; float al = dot( hp.xz, vec2( -vWN.z, vWN.x ) );
          vec3 ic = tb < ty ? vCol * ( abs( fract( al / 5.0 ) - 0.5 ) < 0.12 && hp.y - ( vW.y - f.y * 3.0 ) < 2.1 ? vec3( 0.22, 0.14, 0.08 ) : vec3( 0.55 ) ) : rd.y < 0.0 ? texture2D( tC, hp.xz * 0.2 ).rgb * 1.3 : vCol * 0.5;
          float colm = smoothstep( 0.17, 0.15, abs( fract( al / 3.4 ) - 0.5 ) * 3.4 ) * step( tb, ty ); diffuseColor.rgb = ic * mix( 1.0, 0.8, colm ) * ( 0.10 + 0.55 * exp( -dep * 0.34 ) ); }
        if ( isS > 0.01 ) { float id = floor( vMod.z ) - 1.0; vec2 sf = clamp( vec2( ( vF.x * 3.2 - 0.1 ) / 3.0, ( f.y - 0.793 ) / 0.174 ), 0.0, 1.0 ); vec2 so = vec2( mod( id, 4.0 ), floor( id / 4.0 ) ); vec3 sg = textureGrad( tSg, vec2( ( so.x + 0.01 + sf.x * 0.98 ) / 4.0, 1.0 - ( so.y + 1.0 - sf.y ) / 16.0 ), gx * 0.25, gy * 0.3 ).rgb; diffuseColor.rgb = mix( diffuseColor.rgb, sg * 0.92, isS ); }
        kGlass = isG; fNrm = vec3( ( fn.rg * 2.0 - 1.0 ) * ( 1.0 - isW * 0.3 ), 0.0 ); if ( length( fn.rg - 0.5 ) < 0.03 ) fNrm = vec3( 0.0 );
        // glass: curtains and depth behind it
        float cur = step( 0.35, h2 ) * smoothstep( 0.02, 0.0, abs( fract( f.x * 9.0 ) - 0.5 ) - 0.42 ); diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( 0.018, 0.024, 0.03 ), vec3( 0.20, 0.19, 0.17 ) * ( 0.6 + 0.4 * sin( f.x * 90.0 ) ), h2 > 0.45 && ( f.x < 0.38 || f.x > 0.66 ) ? 0.55 : 0.0 ), isG );
        bool shopM = mi == 34 || mi == 35; float on = shopM ? 0.92 : mi == 30 ? 0.9 : mi == 38 ? 0.25 : 0.46; kLit = uNight * step( h2, on ); litC = shopM ? vec3( 1.0, 0.9, 0.72 ) : h < 0.6 ? vec3( 1.0, 0.72, 0.42 ) : h < 0.85 ? vec3( 1.0, 0.86, 0.66 ) : vec3( 0.72, 0.85, 1.0 );
        litC *= 0.45 + 0.55 * smoothstep( 0.2, 0.8, f.y ); if ( shopM ) { vec2 sh_ = vec2( f.x * 26.0 + vMod.w * 30.0, f.y * 11.0 ); float it = h21( floor( sh_ ) + 5.0 ); vec3 goods = 0.35 + 0.65 * vec3( it, fract( it * 7.3 ), fract( it * 13.7 ) ); float lay = step( 0.16, fract( sh_.y ) ) * step( f.y, 0.62 ); litC *= mix( vec3( 0.6 ), goods * 0.28, lay * step( 0.2, it ) ); } litC *= 0.42; if ( isS > 0.5 ) { kLit = uNight; litC = diffuseColor.rgb * 1.3; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( vMod.y > 0.5 ? 0.72 : 0.92, 0.06, kGlass );').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = kGlass * 0.35;')
      .replace('#include <normal_fragment_maps>', /* glsl */`{ vec3 t = normalize( vec3( -vWN.z, 0.0, vWN.x ) ) * -1.0; vec3 pn = ( texture2D( nP, wp * 0.5 ).xyz * 2.0 - 1.0 ) * ( 1.0 - smoothstep( 15.0, 60.0, dist ) ) * ( 1.0 - kGlass );
          vec3 wn = normalize( vWN + ( t * ( fNrm.x + pn.x * 0.35 ) + vec3( 0.0, 1.0, 0.0 ) * ( fNrm.y + pn.y * 0.35 ) ) * 1.1 + kGlass * ( vec3( h, h2, h ) - 0.5 ) * 0.02 ); normal = normalize( ( viewMatrix * vec4( wn, 0.0 ) ).xyz ); }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += litC * kLit * max( kGlass, isS * 0.6 ) * 1.5;');
  };
  return m;
}
function balconyGeo(kind) { // unit width, 1.45 m deep, faces +z after rotation
  const M = new Mesher(), D = 1.45, w = [1, 1, 1], sl = [.93, .92, .9]; M.box(0, -.08, -D / 2, 1, .18, D, 0, sl, false);
  if (!kind) { M.box(0, .5, -D + .06, 1, 1, .12, 0, w); for (const s of [-1, 1]) M.box(s * .48, .5, -D / 2, .035, 1, D, 0, w); M.box(0, 1.02, -D + .06, 1.01, .05, .18, 0, [.8, .78, .74]); }
  else if (kind === 2) { const I = [.05, .05, .055]; M.box(0, 1.03, -D + .05, 1, .05, .05, 0, I); M.box(0, .16, -D + .05, 1, .03, .03, 0, I); for (let i = 0; i <= 24; i++) M.box(-.49 + i * .98 / 24, .58, -D + .05, .006, .9, .018, 0, I); for (const s of [-1, 1]) { M.box(s * .49, 1.03, -D / 2, .015, .05, D, 0, I); for (let i = 0; i < 11; i++) M.box(s * .49, .58, -D + .16 + i * .125, .006, .9, .018, 0, I); } }
  else { M.box(0, .52, -D + .04, .97, .92, .025, 0, [.36, .43, .45]); M.box(0, 1.03, -D + .04, 1, .05, .06, 0, [.3, .31, .32]); for (const s of [-1, 1]) M.box(s * .485, .52, -D / 2, .012, .92, D - .08, 0, [.36, .43, .45]); }
  return M.geo();
}
function solarHeater() { // דוד שמש
  const parts = new Mesher(), W = [.94, .94, .92], P = [.035, .05, .085];
  const cyl = new THREE.CylinderGeometry(.29, .29, 1.25, 14).toNonIndexed(), p = cyl.attributes.position, n = cyl.attributes.normal; for (let i = 0; i < p.count; i += 3) { for (let k = 0; k < 3; k++) { parts.p.push(p.getX(i + k), p.getY(i + k) + 1.35, p.getZ(i + k) - .3); parts.nrm(n.getX(i + k), n.getY(i + k), n.getZ(i + k)); parts.u.push(0, 0); parts.c.push(...W); parts.i.push(parts.v++); } }
  const a = .72, c = Math.cos(a), s = Math.sin(a), Q = (x, u, k) => [x, .2 + u * s + k * c, .95 - u * c + k * s]; parts.quad(Q(-1, 0, 0), Q(1, 0, 0), Q(1, 1.45, 0), Q(-1, 1.45, 0), [0, c, s], [0, 0, 1, 0, 1, 1, 0, 1], P); parts.quad(Q(1, 0, -.08), Q(-1, 0, -.08), Q(-1, 1.45, -.08), Q(1, 1.45, -.08), [0, -c, -s], [0, 0, 1, 0, 1, 1, 0, 1], [.6, .6, .6]);
  parts.quad(Q(-1, 0, -.08), Q(1, 0, -.08), Q(1, 0, 0), Q(-1, 0, 0), [0, -s, c], [0, 0, 1, 0, 1, 1, 0, 1], [.7, .7, .7]); for (const x of [-.6, .6]) parts.box(x, .6, -.3, .05, 1.2, .05, 0, [.6, .6, .6]); return parts.geo();
}
function roofTank() { // a pair of upright white boilers on an iron stand, a flat collector, a dish - the skyline of every old block
  const M = new Mesher(), put = (g, x, y, z, c, rx = 0) => { const q = g.toNonIndexed(); q.rotateX(rx); q.translate(x, y, z); const p = q.attributes.position, n = q.attributes.normal; for (let i = 0; i < p.count; i++) { M.p.push(p.getX(i), p.getY(i), p.getZ(i)); M.nrm(n.getX(i), n.getY(i), n.getZ(i)); M.u.push(0, 0); M.c.push(...c); M.i.push(M.v++); } };
  for (const x of [-.42, .42]) { put(new THREE.CylinderGeometry(.3, .3, 1.35, 14), x, 1.55, 0, [.9, .9, .87]); put(new THREE.CylinderGeometry(.1, .3, .1, 14), x, 2.27, 0, [.8, .8, .77]); for (const s of [-1, 1]) for (const t of [-1, 1]) M.box(x + s * .22, .44, t * .22, .04, .88, .04, 0, [.42, .38, .33]); M.box(x, .88, 0, .55, .04, .55, 0, [.42, .38, .33]); }
  const a = .72, c = Math.cos(a), s = Math.sin(a), Q = (x, u) => [x, .15 + u * s, 1.75 - u * c]; for (const x of [-.98, .02]) { M.quad(Q(x, 0), Q(x + .94, 0), Q(x + .94, 1.8), Q(x, 1.8), [0, c, s], [0, 0, 1, 0, 1, 1, 0, 1], [.03, .045, .08]); M.quad(Q(x + .94, 0), Q(x, 0), Q(x, 1.8), Q(x + .94, 1.8), [0, -c, -s], [0, 0, 1, 0, 1, 1, 0, 1], [.55, .55, .55]); }
  M.box(1.25, .7, -.2, .04, 1.4, .04, 0, [.5, .5, .5]); put(new THREE.SphereGeometry(.42, 12, 5, 0, 6.2832, 0, .75), 1.25, 1.25, .1, [.82, .82, .8], -1.9); return M.geo();
}
export { SIGNS };
