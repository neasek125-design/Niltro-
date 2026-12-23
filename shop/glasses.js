// בניית משקפי השמש בקוד: כל דגם הוא גיאומטריה פרוצדורלית, בלי קבצי מודלים.
// החזית פונה ל-z+, הזרועות נמשכות ל-z-. חצי ימין נבנה פעם אחת ומשוכפל במראה.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { lensMaterials } from './stage.js';

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);

// נקודות קו המתאר של עדשה ימנית, עם כיוון השעון, סביב מרכז העדשה
const OUTLINES = {
  aviator: [[-.42, .28], [-.12, .4], [.28, .39], [.52, .22], [.5, -.08], [.3, -.38], [.02, -.5], [-.24, -.38], [-.41, -.06]],
  round: Array.from({ length: 16 }, (_, i) => [Math.sin(i / 16 * Math.PI * 2) * .46, Math.cos(i / 16 * Math.PI * 2) * .46]),
  angular: [[-.46, .18], [-.38, .29], [0, .33], [.42, .39], [.57, .35], [.56, .08], [.42, -.25], [.1, -.35], [-.24, -.31], [-.41, -.1]],
};

export const SHAPES = {
  aviator: { cx: .64, bend: .12, edge: .52, hingeY: .24 },
  round: { cx: .62, bend: .1, edge: .46, hingeY: .1 },
  angular: { cx: .64, bend: .13, edge: .6, hingeY: .27, acetate: true },
  shield: { bend: .28, edge: 1.2, hingeY: .15, acetate: true },
};

function sample(kind, n = 120) {
  const c = new THREE.CatmullRomCurve3(OUTLINES[kind].map(p => V(...p)), true, 'centripetal');
  return c.getSpacedPoints(n).slice(0, n);
}

function offset(pts, d) {
  const n = pts.length;
  return pts.map((p, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy);
    return V(p.x - dy / l * d, p.y + dx / l * d);
  });
}

function mesh(pos, idx, col) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// מוט בחתך סופר-אליפטי לאורך עקומה. w ו-h הם פונקציות של t.
function sweep(points, w, h, n = 60, m = 20) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const pos = [], idx = [], S = V(), U = V(), up = V(0, 1);
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = curve.getPointAt(t), T = curve.getTangentAt(t);
    const cap = i === 0 || i === n ? .0001 : i === 1 || i === n - 1 ? .85 : 1;
    S.crossVectors(up, T).normalize(); U.crossVectors(T, S);
    for (let j = 0; j < m; j++) {
      const a = j / m * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const cs = Math.sign(c) * Math.abs(c) ** .6 * w(t) / 2 * cap;
      const sn = Math.sign(s) * Math.abs(s) ** .6 * h(t) / 2 * cap;
      pos.push(p.x + S.x * cs + U.x * sn, p.y + S.y * cs + U.y * sn, p.z + S.z * cs + U.z * sn);
      if (i < n) {
        const k = i * m + j, k1 = i * m + (j + 1) % m;
        idx.push(k, k1, k + m, k1, k1 + m, k + m);
      }
    }
  }
  return mesh(pos, idx);
}

const tube = (pts, r, closed = false) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed, 'centripetal'), closed ? 200 : 40, r, 12, closed);

// עדשה עגולה-כלשהי: טבעות מהמרכז לקו המתאר, עם קימור עדין
function lensGeometry(outline, cx, bend) {
  const rings = 18, n = outline.length, pos = [], idx = [], col = [];
  for (let i = 0; i <= rings; i++) {
    const r = i / rings;
    outline.forEach((p, j) => {
      const x = cx + p.x * r, y = p.y * r, shade = .7 + .5 * (.5 - y);
      pos.push(x, y, -bend * x * x + .07 * (1 - r * r));
      col.push(shade, shade, shade);
      if (i < rings) {
        const k = i * n + j, k1 = i * n + (j + 1) % n;
        idx.push(k, k1, k + n, k1, k1 + n, k + n);
      }
    });
  }
  return mesh(pos, idx, col);
}

const shieldTop = x => .38 - .1 * (x / 1.2) ** 2;
const shieldBottom = x => -.42 + .32 * Math.exp(-((x / .19) ** 2)) + .42 * Math.abs(x / 1.2) ** 4;

function shieldLens(bend) {
  const nx = 120, ny = 18, pos = [], idx = [], col = [];
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
    const x = -1.2 + 2.4 * i / nx, b = shieldBottom(x), y = b + (shieldTop(x) - b) * j / ny;
    pos.push(x, y, -bend * x * x + .07 * (1 - (y / .42) ** 2));
    const shade = .7 + .5 * (.5 - y); col.push(shade, shade, shade);
    if (i < nx && j < ny) { const k = i * (ny + 1) + j, r = k + ny + 1; idx.push(k, r, k + 1, r, r + 1, k + 1); }
  }
  return mesh(pos, idx, col);
}

function acetateRim(outline, cx, bend) {
  const shape = new THREE.Shape(offset(outline, .075).map(p => new THREE.Vector2(p.x + cx, p.y)));
  shape.holes.push(new THREE.Path(offset(outline, .012).map(p => new THREE.Vector2(p.x + cx, p.y))));
  const g = new THREE.ExtrudeGeometry(shape, { depth: .08, bevelSize: .022, bevelThickness: .022, bevelSegments: 4, curveSegments: 1 });
  const a = g.attributes.position;
  for (let i = 0; i < a.count; i++) a.setZ(i, a.getZ(i) - .05 - bend * a.getX(i) ** 2);
  return toCreasedNormals(g, .7);
}

// אצטט "קוניאק": כתמי צב בנפח החומר, לפי מיקום ולא לפי טקסטורה
const TORT = `
float th(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float tn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(th(i),th(i+vec3(1,0,0)),f.x),mix(th(i+vec3(0,1,0)),th(i+vec3(1,1,0)),f.x),f.y),mix(mix(th(i+vec3(0,0,1)),th(i+vec3(1,0,1)),f.x),mix(th(i+vec3(0,1,1)),th(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

export function createMaterials() {
  const { tint, coat, depth } = lensMaterials();
  const frame = new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: .04, ior: 1.5, envMapIntensity: 1.35 });
  const tort = { value: 0 };
  frame.onBeforeCompile = s => {
    s.uniforms.uTort = tort;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vObj; uniform float uTort;${TORT}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      if(uTort>0.){ float n=tn(vObj*vec3(7.,8.,5.))*.6+tn(vObj*17.)*.3+tn(vObj*41.)*.1;
        diffuseColor.rgb=mix(vec3(.42,.13,.025),vec3(.018,.006,.003),smoothstep(.36,.54,n)); }`);
  };
  frame.userData.tort = tort;
  return {
    frame, lens: tint, coat, lensDepth: depth,
    tip: new THREE.MeshPhysicalMaterial({ color: '#0b0b0d', roughness: .32, clearcoat: .7, clearcoatRoughness: .1 }),
    pad: new THREE.MeshPhysicalMaterial({ color: '#f0e7de', roughness: .18, transparent: true, opacity: .42, clearcoat: 1 }),
    screw: new THREE.MeshStandardMaterial({ color: '#d8d8dc', metalness: 1, roughness: .2 }),
  };
}

export function applyFinish(mats, frame, lens) {
  mats.frame.color.set(frame.color);
  mats.frame.metalness = frame.metal;
  mats.frame.roughness = frame.rough;
  mats.frame.clearcoat = frame.metal > .5 ? 0 : 1;
  mats.frame.userData.tort.value = frame.tortoise ? 1 : 0;
  const c = new THREE.Color(lens.through).convertLinearToSRGB(); // הכפלה נעשית בצבעי תצוגה
  mats.lens.uniforms.uTint.value.set(c.r, c.g, c.b);
  mats.coat.uniforms.uMirror.value.set(lens.mirror);
  mats.coat.uniforms.uR0.value = lens.reflect;
}

// מחזיר Group עם userData.explode(0..1) ו-userData.anchors לתוויות
export function buildGlasses(kind, mats) {
  const s = SHAPES[kind], root = new THREE.Group(), moving = [];
  const part = (parent, dir) => {
    const g = new THREE.Group(); parent.add(g); moving.push([g, V(...dir)]); return g;
  };
  const add = (g, geo, mat) => {
    const m = new THREE.Mesh(geo, mats[mat]); m.name = mat; g.add(m); m.castShadow = m.receiveShadow = true;
    if (mat === 'lens') {
      m.renderOrder = 2; m.customDepthMaterial = mats.lensDepth;
      const c = new THREE.Mesh(geo, mats.coat); c.name = 'coat'; c.renderOrder = 3; g.add(c);
    }
    return m;
  };
  const bent = (x, y, z = 0) => V(x, y, z - s.bend * x * x);

  if (kind === 'shield') {
    add(part(root, [0, 0, .75]), shieldLens(s.bend), 'lens');
    const xs = Array.from({ length: 25 }, (_, i) => -1.23 + 2.46 * i / 24);
    add(root, sweep(xs.map(x => bent(x, shieldTop(x), 0)), () => .09, () => .085, 120), 'frame');
    add(root, tube([bent(-.13, -.1, -.02), bent(-.07, .02, -.03), bent(0, .05, -.03), bent(.07, .02, -.03), bent(.13, -.1, -.02)], .028), 'tip');
  } else {
    const y = kind === 'angular' ? .12 : .08, inner = s.cx - (kind === 'round' ? .46 : .42);
    if (s.acetate) {
      add(root, sweep([bent(-.17, y + .02, -.01), bent(-.09, y + .05, -.005), bent(0, y + .06, 0), bent(.09, y + .05, -.005), bent(.17, y + .02, -.01)], () => .085, () => .13), 'frame');
    } else {
      add(root, tube([bent(-inner, y, 0), bent(-.09, y + .09, .03), bent(.09, y + .09, .03), bent(inner, y, 0)], .02), 'frame');
      if (kind === 'aviator') add(root, tube([bent(-.4, .375), bent(-.15, .345, .02), bent(.15, .345, .02), bent(.4, .375)], .018), 'frame');
    }
  }

  const right = new THREE.Group();
  if (kind !== 'shield') {
    const outline = sample(kind);
    if (s.acetate) add(right, acetateRim(outline, s.cx, s.bend), 'frame');
    else add(right, tube(outline.map(p => bent(p.x + s.cx, p.y)), .019, true), 'frame');
    add(part(right, [0, 0, .75]), lensGeometry(outline, s.cx, s.bend), 'lens');
  }

  // אפים
  const nose = part(right, [0, -.38, -.12]);
  const pad = add(nose, new THREE.SphereGeometry(.09, 24, 16), 'pad');
  pad.scale.set(.32, 1, .6); pad.position.set(.15, -.16, -.13); pad.rotation.set(.2, .5, .28);
  if (!s.acetate) add(nose, tube([V(.22, -.05, -.02), V(.2, -.07, -.12), V(.165, -.15, -.14)], .009), 'screw');

  // זרוע, קצה וציר
  const ex = (s.cx ?? 0) + s.edge + (s.acetate && kind !== 'shield' ? .05 : 0), hy = s.hingeY, z0 = -s.bend * ex * ex;
  const arm = part(right, [.22, 0, -.65]);
  const h0 = s.acetate ? .17 : .07, h1 = s.acetate ? .085 : .04, w = s.acetate ? .065 : .034;
  add(arm, sweep([V(ex - .05, hy, z0), V(ex + .035, hy, z0 - .05), V(ex + .05, hy, z0 - .25), V(ex + .05, hy, -1.3), V(ex + .01, hy - .05, -1.85), V(ex - .05, hy - .34, -2.3)],
    () => w, t => h0 + (h1 - h0) * Math.min(1, t * 1.6), 90), 'frame');
  if (!s.acetate) add(arm, sweep([V(ex + .05, hy, -1.45), V(ex + .035, hy - .015, -1.68), V(ex + .01, hy - .05, -1.85), V(ex - .055, hy - .37, -2.33)], () => .07, t => .075 + t * .035), 'tip');

  const hinge = part(right, [.1, 0, -.28]);
  for (const d of [-1, 0, 1]) {
    const c = add(hinge, new THREE.CylinderGeometry(.026, .026, .032, 20), d ? 'screw' : 'frame');
    c.position.set(ex - .02, hy + d * .036, z0 - .1);
  }
  const head = add(hinge, new THREE.SphereGeometry(.02, 16, 8), 'screw');
  head.position.set(ex - .02, hy + .054, z0 - .1); head.scale.y = .5;

  const left = right.clone();
  left.scale.x = -1;
  root.add(right, left);
  // לשכפול יש קבוצות משלו: מוצאים אותן לפי סדר הילדים
  for (const [g, d] of [...moving]) {
    const i = right.children.indexOf(g);
    if (i >= 0) moving.push([left.children[i], d]);
  }

  const lensX = kind === 'shield' ? .55 : s.cx;
  const local = { lens: V(lensX, .1, .05), frame: V(-(kind === 'shield' ? .6 : s.cx), kind === 'shield' ? .36 : kind === 'round' ? -.46 : kind === 'aviator' ? -.49 : -.4, 0), hinge: V(ex, hy, z0 - .1), arm: V(-ex - .05, hy, -1.1) };
  const dirs = { lens: V(0, 0, .75), frame: V(), hinge: V(.1, 0, -.28), arm: V(-.22, 0, -.65) };
  root.userData.explode = e => moving.forEach(([g, d]) => g.position.copy(d).multiplyScalar(e));
  root.userData.anchor = (name, e, out) => root.localToWorld(out.copy(dirs[name]).multiplyScalar(e).add(local[name]));
  root.userData.lensX = kind === 'shield' ? .5 : s.cx;
  root.userData.dispose = () => root.traverse(o => o.geometry?.dispose());
  return root;
}
