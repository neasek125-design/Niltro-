// שמיים, שמש ותאורת סביבה לארבע שעות ביממה
import * as THREE from 'three';
import { RGBELoader } from './lib/addons/loaders/RGBELoader.js';
import { U, tex, loadBytes } from './core.js';

const D = Math.PI / 180;
// el/u: the sun inside the sky photograph. az: where it is put above the city (200 = SSW, 243 = over the sea)
export const TIMES = {
  day: { sky: 'day', name: 'צהריים', el: 48, u: .5952, az: 205, sun: [1, .955, .87], sunI: 5.2, env: 1.3, bg: 2.15, fog: [.80, .88, .96], dens: .00030, night: 0, exp: .69, glow: [1, .95, .85], glowK: .5, gnd: [.20, .18, .14] },
  dusk: { sky: 'dusk', name: 'שעת זהב', el: 11, u: .6001, az: 238, sun: [1, .66, .36], sunI: 5.4, env: .62, bg: 1.15, fog: [.74, .62, .50], dens: .00033, night: 0, exp: .74, glow: [1, .7, .35], glowK: 1.1, gnd: [.16, .12, .08] },
  sunset: { sky: 'sunset', name: 'שקיעה', el: 4.5, u: .605, az: 243, sun: [1, .48, .22], sunI: 2.2, env: .36, bg: .6, fog: [.36, .29, .30], dens: .00036, night: .75, exp: 1.05, glow: [1, .5, .2], glowK: .8, gnd: [.06, .05, .05] },
  night: { sky: 'night', name: 'לילה', el: 58, u: .7827, az: 160, sun: [.55, .68, 1], sunI: .45, env: .12, bg: .05, fog: [.018, .022, .034], dens: .00036, night: 1, exp: 1.75, glow: [.6, .7, 1], glowK: 0, gnd: [.012, .012, .014] },
};
export class Sky {
  constructor(renderer, scene, Q) {
    Object.assign(this, { renderer, scene, Q }); this.cache = {}; this.pm = new THREE.PMREMGenerator(renderer); scene.fog = new THREE.FogExp2(0xffffff, .0003);
    this.near = new THREE.DirectionalLight(0xffffff, 1); this.far = new THREE.DirectionalLight(0xffffff, 1); this.R = Q.shR;
    for (const [l, r, s] of [[this.near, Q.shR, Q.shadow], [this.far, 1750, Q.shadowFar]]) { l.castShadow = true; l.shadow.mapSize.set(s, s); const c = l.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = l === this.near ? 900 : 7000; c.updateProjectionMatrix(); scene.add(l, l.target); }
    this.near.shadow.bias = -.0002; this.near.shadow.normalBias = .035; this.near.shadow.radius = Q.low ? 1.5 : 1.8; this.far.shadow.bias = -.0006; this.far.shadow.normalBias = 1.1; this.far.shadow.radius = 1.2; this.far.shadow.autoUpdate = false;
    this.u = { t: { value: null }, sh: { value: 0 }, k: { value: 1 }, fogC: { value: new THREE.Color() }, sun: U.sunW, gl: { value: new THREE.Color() }, gk: { value: 0 }, moon: { value: 0 } };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, uniforms: this.u, vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 ); gl_Position = p.xyww; }',
      fragmentShader: /* glsl */`varying vec3 d; uniform sampler2D t; uniform float sh, k, gk, moon; uniform vec3 fogC, sun, gl;
      void main(){ vec3 n = normalize( d ); float u = atan( n.z, n.x ) / 6.2831853 + 0.5 + sh; float v = acos( clamp( n.y, -1.0, 1.0 ) ) / 3.14159265; vec2 q = vec2( u, 1.0 - clamp( v * 2048.0 / 1088.0, 0.0, 0.998 ) ); vec2 dx = dFdx( q ), dy = dFdy( q ); if ( abs( dx.x ) > 0.5 ) dx.x = 0.0; if ( abs( dy.x ) > 0.5 ) dy.x = 0.0;
        vec3 c = textureGrad( t, q, dx, dy ).rgb * k; c = mix( vec3( dot( c, vec3( 0.3, 0.55, 0.15 ) ) ), c, 0.86 ); float cs = dot( n, sun ); float hz = exp( -max( n.y, 0.0 ) * 13.0 ); c = mix( c, fogC, hz * 0.82 ); if ( n.y < 0.0 ) c = mix( c, fogC, smoothstep( 0.0, -0.02, n.y ) );
        if ( moon > 0.5 ) c = dot( c, vec3( 0.333 ) ) * vec3( 0.75, 0.95, 1.45 ); c += gl * gk * ( pow( max( cs, 0.0 ), 3500.0 ) * 12.0 + pow( max( cs, 0.0 ), 60.0 ) * 0.35 + pow( max( cs, 0.0 ), 8.0 ) * 0.09 );
        if ( moon > 0.5 ) { float m = smoothstep( 0.99990, 0.99993, cs ); c = mix( c, vec3( 1.5, 1.45, 1.3 ), m ); c += vec3( 0.05, 0.06, 0.08 ) * pow( max( cs, 0.0 ), 400.0 ); }
        gl_FragColor = vec4( c, 1.0 ); }` })); this.dome.frustumCulled = false; this.dome.renderOrder = 5; scene.add(this.dome);
  }
  async load(k) {
    if (this.cache[k]) return this.cache[k]; const T = TIMES[k], [bg, hdr] = await Promise.all([tex('sky_' + T.sky, true, { rep: false, half: this.Q.low }), loadBytes(`assets/sky_${T.sky}_env.json`).then((b) => new RGBELoader().setDataType(THREE.FloatType).parse(b))]); bg.wrapS = THREE.RepeatWrapping;
    const w = hdr.width, h = hdr.height, s = hdr.data, o = new Float32Array(w * h * 4), dir = this.dir(T), u = Math.atan2(dir.z, dir.x) / 6.2831853 + .5, sh = T.u - u, off = Math.round(sh * w); let m = 0, wt = 0;
    // rotate the sky so its sun matches ours, replace the ground half, normalise mean radiance
    for (let j = 0; j < h / 2; j++) { const cw = Math.sin((j + .5) / h * Math.PI); for (let i = 0; i < w; i++) { const a = (j * w + i) * 4; m += (s[a] * .25 + s[a + 1] * .65 + s[a + 2] * .1) * cw; wt += cw; } } const g = 1 / (m / wt); this.lastNorm = g;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const b = (j * w + i) * 4, a = (j * w + (((i + off) % w) + w) % w) * 4; if (j < h * .505) for (let q = 0; q < 3; q++) o[b + q] = Math.min(s[a + q] * g, 14); else { const f = Math.min(1, (j / h - .505) * 8); for (let q = 0; q < 3; q++) o[b + q] = (T.gnd[q] / T.env) * (1 - f * .25); } o[b + 3] = 1; }
    const t = new THREE.DataTexture(o, w, h, THREE.RGBAFormat, THREE.FloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.flipY = true; t.needsUpdate = true; const env = this.pm.fromEquirectangular(t).texture; t.dispose(); return this.cache[k] = { bg, env, sh };
  }
  dir(T) { return new THREE.Vector3(Math.sin(T.az * D) * Math.cos(T.el * D), Math.sin(T.el * D), -Math.cos(T.az * D) * Math.cos(T.el * D)); }
  async set(k) {
    const T = TIMES[k], c = await this.load(k); this.key = k; this.T = T; U.sunW.value.copy(this.dir(T)); U.night.value = T.night; this.u.t.value = c.bg; this.u.sh.value = c.sh; this.u.k.value = T.bg; this.u.gl.value.setRGB(...T.glow); this.u.gk.value = T.glowK; this.u.moon.value = k === 'night' ? 1 : 0; this.u.fogC.value.setRGB(...T.fog); this.scene.fog.color.setRGB(...T.fog); this.scene.fog.density = T.dens; this.scene.environment = c.env; this.scene.environmentIntensity = T.env;
    for (const l of [this.near, this.far]) { l.color.setRGB(...T.sun); l.intensity = T.sunI; } this.far.target.position.set(150, 60, -150); this.far.position.copy(this.far.target.position).addScaledVector(U.sunW.value, 3500); this.far.target.updateMatrixWorld(); this.far.shadow.needsUpdate = true; this.farDirty = true;
  }
  // near shadow box follows the camera, snapped to shadow texels so edges don't crawl
  follow(p) {
    const l = this.near, d = U.sunW.value, st = this.R * 2 / this.Q.shadow, x = new THREE.Vector3(0, 1, 0).cross(d).normalize(), y = d.clone().cross(x), a = Math.round(p.dot(x) / st) * st, b = Math.round(p.dot(y) / st) * st, c = p.dot(d); l.target.position.copy(x).multiplyScalar(a).addScaledVector(y, b).addScaledVector(d, c); l.position.copy(l.target.position).addScaledVector(d, 450); l.target.updateMatrixWorld(); l.updateMatrixWorld();
  }
}
