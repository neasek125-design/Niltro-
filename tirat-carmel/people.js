// בני אדם: גוף אנטומי (MakeHuman, CC0) עם בגדים, שלד ומחזורי הליכה/ריצה לפי עקומות מפרקים אמיתיות
import * as THREE from 'three';
import { mulberry, tex, lerp, clamp } from './core.js';

// joint angles (degrees) over one gait cycle, starting at heel strike
const WALK = { hip: [30, 28, 23, 16, 9, 3, -3, -8, -11, -10, -5, 4, 15, 25, 31, 34, 34, 32, 31, 30], knee: [4, 11, 17, 18, 15, 11, 8, 6, 7, 12, 22, 38, 54, 61, 58, 46, 29, 13, 4, 2], ankle: [0, -5, -3, 2, 5, 7, 8, 10, 11, 8, -3, -15, -17, -9, -2, 1, 2, 2, 1, 0] };
const RUN = { hip: [38, 34, 27, 18, 8, -2, -9, -12, -9, 0, 12, 25, 37, 46, 51, 52, 50, 46, 42, 40], knee: [16, 32, 40, 38, 30, 20, 15, 18, 34, 58, 82, 98, 102, 94, 76, 54, 34, 20, 14, 14], ankle: [4, 12, 20, 22, 16, 2, -14, -22, -18, -10, -4, 0, 2, 4, 5, 5, 5, 4, 4, 4] };
const at = (a, p) => { p = ((p % 1) + 1) % 1 * 20; const i = Math.floor(p), t = p - i; return lerp(a[i % 20], a[(i + 1) % 20], t * t * (3 - 2 * t)); };
const X = new THREE.Vector3(1, 0, 0), rad = Math.PI / 180, q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
export const SKIN = [[1, 1, 1], [.86, .8, .76], [.68, .58, .52], [1.06, 1.03, 1.02], [.5, .4, .35]];
const HAIR = [[.018, .012, .009], [.05, .028, .015], [.012, .01, .01], [.12, .07, .035], [.32, .31, .30]];
const TOPS = [[.03, .05, .09], [.42, .41, .38], [.12, .025, .025], [.03, .09, .06], [.35, .22, .08], [.06, .06, .07], [.10, .17, .30], [.55, .5, .42], [.25, .08, .16]], PANTS = [[.035, .055, .11], [.02, .02, .025], [.18, .15, .11], [.07, .09, .13], [.10, .10, .10]];

export async function loadPeople(pack, T) {
  const skins = { male: await tex('skin_male', true, { rep: false }), female: await tex('skin_female', true, { rep: false }) };
  return pack.people.map((d, i) => {
    const p = pack.get('p' + i), n = pack.get('n' + i), uv = pack.get('u' + i), r = pack.get('r' + i), g = new THREE.BufferGeometry(), P = new Float32Array(p.length), N = new Float32Array(n.length), Uv = new Float32Array(uv.length); for (let k = 0; k < p.length; k++) { P[k] = p[k] / 10000; N[k] = n[k] / 127; } for (let k = 0; k < uv.length; k++) Uv[k] = uv[k] / 16000;
    const R = new Float32Array(r.length); for (let k = 0; k < r.length; k++) R[k] = r[k] / 20;
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(Uv, 2)); g.setAttribute('aR', new THREE.BufferAttribute(R, 1)); g.setAttribute('skinIndex', new THREE.BufferAttribute(pack.get('j' + i).slice(), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(pack.get('w' + i).slice(), 4, true)); g.setIndex(new THREE.BufferAttribute(pack.get('f' + i).slice(), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 1.3);
    return { d, g, map: skins[d.sex], T };
  });
}
function bodyMat(B, look) {
  const m = new THREE.MeshStandardMaterial({ map: B.map, roughness: .7, side: THREE.DoubleSide }); const u = { cSkin: { value: new THREE.Vector3(...look.skin) }, cTop: { value: new THREE.Vector3(...look.top) }, cPant: { value: new THREE.Vector3(...look.pant) }, cHair: { value: new THREE.Vector3(...look.hair) }, cShoe: { value: new THREE.Vector3(...look.shoe) }, tN: { value: B.T.plaster_n }, tC: { value: B.T.conc_d } }; m.userData.u = u; m.userData.key = 'body';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aR; varying float vR; varying vec3 vO; varying vec3 vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = aR; vO = position; vON = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
      varying float vR; varying vec3 vO; varying vec3 vON; uniform vec3 cSkin, cTop, cPant, cHair, cShoe; uniform sampler2D tN, tC; float hs( vec2 p ){ return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); } float bodyRough; vec3 clothN;`)
      .replace('#include <map_fragment>', /* glsl */`bodyRough = 0.62; clothN = vec3( 0.0 ); vec2 cuv = vec2( atan( vO.x, vO.z ) * 0.18, vO.y );
        if ( vR < 0.5 ) { diffuseColor.rgb = texture2D( map, vec2( vMapUv.x, ( vMapUv.y * 1024.0 + 128.0 ) / 1152.0 ) ).rgb * cSkin; bodyRough = 0.5; }
        else if ( vR < 4.6 ) { float wv = texture2D( tC, cuv * 3.1 ).g; clothN = texture2D( tN, cuv * vec2( 2.2, 1.5 ) ).xyz * 2.0 - 1.0; clothN = clothN * 1.5 + ( texture2D( tN, cuv * vec2( 0.9, 0.55 ) + 0.6 ).xyz * 2.0 - 1.0 ) * 2.4 + ( texture2D( tN, cuv * vec2( 6.0, 3.0 ) + 0.3 ).xyz * 2.0 - 1.0 ) * 0.8;
          vec3 c = vR < 1.5 ? cTop : vR < 2.5 ? cPant : vR < 3.5 ? cShoe : vec3( 0.62, 0.61, 0.58 ); float th = hs( floor( cuv * vec2( 900.0, 1100.0 ) ) ); c *= 0.8 + 0.25 * th + 0.35 * ( wv - 0.25 );
          if ( vR > 1.5 && vR < 2.5 ) { c *= 1.0 + 0.7 * smoothstep( 0.10, 0.0, abs( vO.y - 0.72 ) - 0.12 ) * wv * 1.6; float seam = smoothstep( 0.004, 0.0, abs( vO.z + 0.005 ) ) * step( 0.1, abs( vO.x ) ); c *= 1.0 - 0.4 * seam; }
          if ( vR < 1.5 ) { c *= abs( vO.x ) < 0.0028 && vO.z > 0.02 && vO.y > 0.9 ? 0.45 : 1.0; }
          if ( vR > 2.6 && vR < 3.5 ) { if ( vO.z > 0.06 && abs( fract( vO.z * 62.0 ) - 0.5 ) < 0.17 && vO.y > 0.057 && vO.z < 0.13 ) c = mix( c, vec3( 0.7 ), 0.7 ); clothN *= 0.4; }
          diffuseColor.rgb = c; bodyRough = vR > 2.6 ? 0.6 : 0.94; }
        else if ( vR < 6.5 ) { diffuseColor.rgb = texture2D( map, vec2( vMapUv.x, 128.0 / 1152.0 + vMapUv.y * 1024.0 / 1152.0 ) ).rgb; bodyRough = 0.12; }
        else if ( vR < 8.2 ) { float t = clamp( vR - 7.0, 0.0, 1.0 ); vec2 q = vMapUv * vec2( 1500.0, 420.0 ); vec2 id = floor( q ); float len = hs( id ); vec2 c2 = fract( q ) - 0.5; float cl = texture2D( tC, vMapUv * 9.0 ).g; if ( t > 0.06 && len * 0.55 + cl * 1.3 + 0.12 < t ) discard; diffuseColor.rgb = cHair * ( 0.5 + 0.7 * t ) * ( 0.85 + 0.35 * hs( vec2( id.x, 3.0 ) ) ) * ( 0.7 + cl * 1.1 ); bodyRough = 0.78; clothN = vec3( ( hs( vec2( id.x, 9.0 ) ) - 0.5 ) * 0.45, ( cl - 0.25 ) * 1.2, 0.0 ); }
        else { float a = hs( vec2( floor( vMapUv.x * 520.0 ), 1.0 ) ), b2 = hs( vec2( floor( vMapUv.x * 90.0 ), 4.0 ) ); if ( vMapUv.y > 0.3 * ( 0.72 + 0.28 * a ) || a < 0.03 ) discard; diffuseColor.rgb = cHair * ( 0.55 + 0.6 * a + 0.35 * b2 ); bodyRough = 0.42; clothN = vec3( ( a - 0.5 ) * 1.2, 0.0, 0.0 ); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = bodyRough;').replace('#include <normal_fragment_maps>', '{ vec3 T_ = normalize( vec3( normal.z, 0.0, -normal.x ) + 1e-4 ); normal = normalize( normal + ( T_ * clothN.x + cross( normal, T_ ) * clothN.y ) * 0.55 ); }')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n if ( vR < 0.5 ) reflectedLight.indirectDiffuse *= vec3( 1.10, 1.0, 0.95 );');
  };
  return m;
}
export class Human {
  constructor(B, look) {
    this.B = B; this.bones = B.d.bones.map(([n]) => { const b = new THREE.Bone(); b.name = n; return b; }); this.by = {}; B.d.bones.forEach(([n, p, pos], i) => { this.by[n] = this.bones[i]; const q = p >= 0 ? B.d.bones[p][2] : [0, 0, 0]; this.bones[i].position.set(pos[0] - q[0], pos[1] - q[1], pos[2] - q[2]); if (p >= 0) this.bones[p].add(this.bones[i]); });
    this.mat = bodyMat(B, look); this.mesh = new THREE.SkinnedMesh(B.g, this.mat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.add(this.bones[0]); this.mesh.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(this.bones)); this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    this.root = new THREE.Group(); this.root.add(this.mesh); const J = {}; for (const [n, , p] of B.d.bones) J[n] = new THREE.Vector3(...p); this.J = J; this.phase = Math.random(); this.v = 0; this.t = Math.random() * 100; this.pelY = this.by.pelvis.position.y; this.L1 = J.thigh_l.y - J.calf_l.y; this.L2 = J.calf_l.y - J.foot_l.y; this.ank = J.foot_l.y; this.hipD = J.pelvis.y - J.thigh_l.y;
    this.legZ = {}; this.arm = {}; for (const s of ['_l', '_r']) { const sg = s === '_l' ? 1 : -1; this.legZ[s] = -Math.atan((J['foot' + s].x - J['thigh' + s].x) * .86 / (this.L1 + this.L2)); const d0 = J['lowerarm' + s].clone().sub(J['upperarm' + s]).normalize(), c = new THREE.Quaternion().setFromUnitVectors(d0, new THREE.Vector3(sg * .15, -1, -.03).normalize()), ax = X.clone().applyQuaternion(c.clone().invert()); this.arm[s] = { c, ax, sg }; }
    this.air = 0; this.sit = 0;
  }
  update(dt, speed, { air = false, sit = false, turn = 0 } = {}) {
    this.t += dt; this.v = lerp(this.v, speed, 1 - Math.exp(-dt * 9)); this.air = lerp(this.air, air ? 1 : 0, 1 - Math.exp(-dt * 10)); this.sit = sit ? 1 : 0; const v = this.v, run = clamp((v - 2.2) / 2, 0, 1), k = clamp(v / 1.25, 0, 1), stride = lerp(1.38, 2.75, run) * (v > 5 ? v / 5 * .9 + .1 : 1) * (v < 1.2 ? .7 + .3 * v / 1.2 : 1); this.phase += v / stride * dt; const p = this.phase, b = this.by, A = (n, ph) => lerp(at(WALK[n], ph), at(RUN[n], ph), run) * k; let drop = 0;
    for (const [s, off] of [['_l', 0], ['_r', .5]]) {
      let hip = A('hip', p + off), kn = A('knee', p + off), an = A('ankle', p + off); if (k < .99) { hip += (1 - k) * 1.5; kn += (1 - k) * 3; } hip = lerp(hip, s === '_l' ? 42 : 8, this.air); kn = lerp(kn, s === '_l' ? 70 : 32, this.air); if (sit) { hip = 86; kn = 78; an = 5; }
      drop = Math.max(drop, this.L1 * Math.cos(hip * rad) + this.L2 * Math.cos((hip - kn) * rad) + (an < 0 ? -an * .0016 : 0));
      b['thigh' + s].quaternion.copy(q1.setFromAxisAngle(X, -hip * rad)).multiply(q2.setFromAxisAngle(AX.z, this.legZ[s] * (sit ? .3 : 1))); b['calf' + s].quaternion.setFromAxisAngle(X, kn * rad); b['foot' + s].quaternion.setFromAxisAngle(X, (-an + (hip - kn) * (1 - k) * 1) * rad); b['ball' + s].quaternion.setFromAxisAngle(X, -Math.max(0, -an - 6) * 1.3 * rad);
      const a = this.arm[s], sw = -at(WALK.hip, p + off) * k * lerp(.62, .85, run) + lerp(6, 2, run) * k + Math.sin(this.t * .9 + off * 4) * (1 - k) * 1.2, fl = lerp(10, 74, run) * lerp(.75, 1, k) + (sw > 0 ? sw * .35 : 0); let up = sw, el = fl; if (this.air > .02) { up = lerp(up, 25, this.air); el = lerp(el, 55, this.air); } if (sit) { up = 52; el = 34; }
      b['upperarm' + s].quaternion.copy(q1.setFromAxisAngle(X, -up * rad)).multiply(q2.setFromAxisAngle(AX.z, a.sg * (.05 * run + this.air * .5))).multiply(a.c); b['lowerarm' + s].quaternion.setFromAxisAngle(a.ax, -el * rad); b['fing' + s].quaternion.setFromAxisAngle(AX.z, -a.sg * lerp(.32, .75, run)); b['fing2' + s].quaternion.setFromAxisAngle(AX.z, -a.sg * lerp(.4, 1.0, run));
    }
    const tw = Math.cos(p * 6.283) * k; b.pelvis.position.y = sit ? .42 : drop + this.ank + this.hipD - .004 + run * k * Math.max(0, Math.sin(p * 12.566 - .6)) * .055; b.pelvis.rotation.set(0, tw * lerp(.07, .12, run), Math.sin(p * 6.283) * .035 * k); b.spine_01.rotation.set(lerp(.015, .15, run) * k + (sit ? -.12 : 0), -tw * .05, -Math.sin(p * 6.283) * .02 * k); b.spine_02.rotation.set(Math.sin(this.t * 1.5) * .008 + .02, -tw * .07, turn * -.05); b.spine_03.rotation.set(Math.sin(this.t * 1.5 + .5) * .01, -tw * .06, 0); b.neck_01.rotation.set(-.04 - .07 * run * k, tw * .04, 0); b.head.rotation.set(-.02 - .06 * run * k, Math.sin(this.t * .37) * .16 * (1 - k) + turn * .12, 0);
  }
}
const AX = { z: new THREE.Vector3(0, 0, 1) };
export function randomLook(r, sex) { const pick = (a) => a[Math.floor(r() * a.length)]; return { skin: pick(SKIN), top: pick(TOPS), pant: pick(PANTS), hair: sex === 'old' ? HAIR[4] : pick(HAIR.slice(0, 4)), shoe: pick([[.5, .5, .48], [.03, .03, .035], [.12, .07, .04], [.3, .05, .05]]) }; }
export const HERO = { skin: [1, .97, .95], top: [.085, .115, .15], pant: [.045, .075, .14], hair: [.022, .014, .01], shoe: [.55, .54, .51] };

// ---------------------------------------------------------------- pedestrians on the real pavements
export class Crowd {
  constructor(bodies, net, G, scene, n, B) { this.net = net; this.G = G; this.B = B; this.p = []; const r = this.r = mulberry(99); for (let i = 0; i < n; i++) { const b = bodies[[0, 2, 1, 3, 2, 0][i % 6]], h = new Human(b, randomLook(r, b.d.bones && (i % 6 === 2 || i % 6 === 3) ? 'old' : '')); const sc = .94 + r() * .1; h.root.scale.setScalar(sc); scene.add(h.root); this.p.push({ h, on: false, sp: 1.0 + r() * .5, x: 0, z: 0, a: 0, idle: 0 }); } }
  spawn(o, x, z, any) { const c = this.net.pick(x, z, any ? 8 : 45, 95, this.r, (e) => e.cls !== 'trunk' && e.cls !== 'motorway'); if (!c) return; o.e = c.e; o.dir = this.r() < .5 ? 1 : -1; o.s = c.s; o.side = this.r() < .5 ? 1 : -1; const q = this.net.at(o.e, o.s); o.off = o.e.w / 2 + 1.15; o.x = q.x - q.tz * o.side * o.off; o.z = q.z + q.tx * o.side * o.off; if (this.G.surf(o.x, o.z) !== 2) return; o.y = undefined; o.on = true; o.h.root.visible = true; }
  update(dt, x, z) { let first = !this.init; this.init = true; for (const o of this.p) { if (!o.on) { o.h.root.visible = false; if (first || this.r() < .05) this.spawn(o, x, z, first); continue; } const d = Math.hypot(o.x - x, o.z - z); if (d > 110) { o.on = false; continue; }
      o.s += o.dir * o.sp * dt; if (o.s < 1 || o.s > o.e.len - 1) { const node = o.dir > 0 ? o.e.b : o.e.a, nx = this.net.next(node, o.e, this.r, true); if (!nx || !nx.e.walk) o.dir *= -1; else { o.e = nx.e; o.dir = nx.dir; o.s = o.dir > 0 ? 1.1 : o.e.len - 1.1; } o.s = clamp(o.s, 1.05, Math.max(1.05, o.e.len - 1.05)); }
      const q = this.net.at(o.e, clamp(o.s + o.dir * 1.5, 0, o.e.len)), off = o.e.w / 2 + 1.15, tx = q.x - q.tz * o.side * off, tz = q.z + q.tx * o.side * off, dx = tx - o.x, dz = tz - o.z, l = Math.hypot(dx, dz) || 1; let sp = Math.min(o.sp * (l > 3 ? 1.25 : 1), l * 2); if (d < 1.1) sp *= .15; const a = Math.atan2(dx, dz); let da = (a - o.a + Math.PI * 3) % (Math.PI * 2) - Math.PI; o.a += da * Math.min(1, dt * 5); const vx = dx / l * sp * dt, vz = dz / l * sp * dt; if (!this.B.hit(o.x + vx, o.z + vz, .25)) { o.x += vx; o.z += vz; } else sp = .2; o.h.root.position.set(o.x, lerp(o.y ?? this.G.walkY(o.x, o.z), this.G.walkY(o.x, o.z), Math.min(1, dt * 10)), o.z); o.y = o.h.root.position.y; o.h.root.rotation.y = o.a; o.h.mesh.castShadow = d < 45; o.h.update(dt, sp); } }
}
